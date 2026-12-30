import { enregistrerPartition, idPartition, type ErreurEcriture, type PartitionDeChant } from "@/lib/firebase/partitions";

// File d'attente locale des partitions (docs/spec-ma-partition.md, « Enregistrement fiable », absorbe AN-1).
//
// Une entrée est un CHANGEMENT, pas un document : ma partition d'avant, celle que je veux, et l'heure (n° 203 et 204,
// docs/spec-corrections-audit-lot-6.md). Au rejeu il se repose sur le document relu (`rebaser`), qui a pu changer sur un
// autre appareil. L'entrée est posée avant l'envoi et retirée une fois l'écriture faite : une page fermée en cours de
// route ne perd rien. Rangée par compte (`gcc-partitions-en-attente:{uid}`, une entrée par id de document) ; rejouée au
// retour du réseau et au chargement. Un refus (403, 4xx hors 408 et 429) n'y reste pas : il remonte à l'appelant ;
// rencontré au rejeu, il retire l'entrée (elle ne passera jamais). Les écritures d'un compte passent l'une après l'autre
// (`chaine`). La file est effacée à la déconnexion et au changement de compte (`effacerToutesLesCopies`,
// src/lib/setlist/copieHorsLigne.ts). Sans stockage, l'écriture en ligne marche ; hors ligne elle LÈVE (n° 248).

import { rebaser } from "@/lib/partition/rebaser";
import { PREFIXE_FILE } from "@/lib/setlist/copieHorsLigne";

export { PREFIXE_FILE };

type Changement = { avant: PartitionDeChant | null; p: PartitionDeChant; le: number };
type File = Record<string, Changement>;

const cle = (uid: string) => PREFIXE_FILE + uid;

function lireFile(uid: string): File {
  try {
    const brut = localStorage.getItem(cle(uid));
    const f = brut ? (JSON.parse(brut) as unknown) : null;
    if (!f || typeof f !== "object" || Array.isArray(f)) return {};
    // Entrée d'avant le 30/12/2026 : le document seul, sans son point de départ ni sa date (la base prime sur elle).
    return Object.fromEntries(Object.entries(f as Record<string, Changement | PartitionDeChant>).map(([id, e]) => [id, "p" in e ? e : { avant: null, p: e, le: 0 }]));
  } catch {
    return {};
  }
}

/** Faux si l'appareil n'a pas pu la garder (stockage plein ou refusé). */
function ecrireFile(uid: string, file: File): boolean {
  try {
    if (Object.keys(file).length) localStorage.setItem(cle(uid), JSON.stringify(file));
    else localStorage.removeItem(cle(uid));
    return true;
  } catch {
    return false;
  }
}
/** Pose ou retire (`null`) l'entrée d'un document, sur la file relue. */
function poser(uid: string, id: string, e: Changement | null): boolean {
  const file = lireFile(uid);
  if (e) file[id] = e;
  else if (id in file) delete file[id];
  else return true;
  return ecrireFile(uid, file);
}

/** La version de ce chant qui attend dans la file, ou `null` : plus récente que celle de la base, elle prime sur elle. */
export function partitionEnFile(uid: string, slug: string): PartitionDeChant | null {
  return lireFile(uid)[idPartition(uid, slug)] ?.p ?? null;
}

/** Échec passager (réseau, délai, limitation de débit, 5xx) : à garder en file. Un autre 4xx est un refus. */
function passager(e: unknown): boolean {
  const status = (e as ErreurEcriture).status;
  return status === undefined || status >= 500 || status === 408 || status === 429;
}

// Une chaîne de promesses par compte : enregistrements et rejeux d'un même compte ne se chevauchent jamais.
const chaine = new Map<string, Promise<unknown>>();
function aLaSuite<T>(uid: string, f: () => Promise<T>): Promise<T> {
  const suite = (chaine.get(uid) ?? Promise.resolve()).catch(() => {}).then(f);
  chaine.set(uid, suite.catch(() => {}));
  return suite;
}

/** Enregistre mon changement `avant` → `p` ; sur un échec passager, le garde en file et rend `"en-attente"`. Rend aussi ma
 *  partition telle qu'elle est ensuite (réunie avec ce qu'un autre appareil a écrit). Un refus LÈVE, de même qu'un échec
 *  passager que l'appareil n'a pas pu garder. */
export function enregistrerOuMettreEnFile(p: PartitionDeChant, avant: PartitionDeChant | null): Promise<{ etat: "enregistre" | "en-attente"; p: PartitionDeChant }> {
  const le = Date.now();
  return aLaSuite(p.ownerUid, async () => {
    const id = idPartition(p.ownerUid, p.slug);
    const deja = lireFile(p.ownerUid)[id];
    // Un changement attend déjà : les deux n'en font qu'un, depuis le point de départ du premier.
    const e: Changement = deja ? { avant: deja.avant, p: rebaser(avant, p, { ...deja.p, updatedAt: undefined }, le), le } : { avant, p, le };
    const garde = poser(p.ownerUid, id, e);
    try {
      const ecrite = await enregistrerPartition(e.avant, e.p, le);
      poser(p.ownerUid, id, null);
      return { etat: "enregistre" as const, p: ecrite };
    } catch (err) {
      if (!passager(err)) {
        poser(p.ownerUid, id, deja ?? null);
        throw err;
      }
      if (!garde) throw err;
      return { etat: "en-attente" as const, p: { ...e.p, updatedAt: new Date(le) } };
    }
  });
}

/** Réessaie chaque entrée de la file de ce compte ; retire celles qui passent et celles qui sont refusées. Ne lève
 *  jamais. */
export function rejouerFile(uid: string): Promise<void> {
  return aLaSuite(uid, async () => {
    for (const [id, e] of Object.entries(lireFile(uid))) {
      try {
        await enregistrerPartition(e.avant, e.p, e.le);
      } catch (err) {
        if (passager(err)) continue;
      }
      // Un autre onglet a pu y ajouter un changement pendant l'envoi : il reste, pour le rejeu suivant.
      if (lireFile(uid)[id]?.le === e.le) poser(uid, id, null);
    }
  });
}
/** Rejeu automatique : tout de suite (chargement) et à chaque évènement `online`. Rend le désabonnement. */
export function suivreLaFile(uid: string): () => void {
  const rejouer = () => { void rejouerFile(uid); };
  rejouer();
  window.addEventListener("online", rejouer);
  return () => window.removeEventListener("online", rejouer);
}

/** Pour l'indicateur « Enregistré » / « En attente ». */
export function etatEnregistrement(uid: string): { etat: "enregistre" | "en-attente"; enAttente: number } {
  const enAttente = Object.keys(lireFile(uid)).length;
  return { etat: enAttente ? "en-attente" : "enregistre", enAttente };
}

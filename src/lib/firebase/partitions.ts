import { delaiMax } from "@/lib/delaiMax";
import { auth } from "@/lib/firebase/config";
import { ErreurFirestore, FS_BASE, authHeader, checkRest, fromFsValue, toFsFields, type RawDoc } from "@/lib/firebase/setlists";
import { garderTraits, reprendreTraits } from "@/lib/partition/copieTraits";
import { traitsAplatis, traitsValides } from "@/lib/annotations/ancres";
import { rebaser } from "@/lib/partition/rebaser";
import { distinguerPassages, repairCopyIds } from "@/lib/setlist/sectionOrigins";
import type { ChoixPartitions, Partition } from "@/types/partition";

// Ma partition (docs/spec-ma-partition.md, « Rangement ») : `partitions/{uid}__{songSlug}`, un document par personne
// et par chant, et `partitions/{uid}__choix` pour le choix de lecture. Lu par son propriétaire ou les personnes de
// `sharedWith`, écrit par son propriétaire seul (firestore.rules ; miroir client : canLirePartition /
// canEcrirePartition dans src/lib/access.ts).

/** Id d'une partition (propriétaire + chant). */
export function idPartition(uid: string, slug: string): string {
  return `${uid}__${slug}`;
}

const idChoix = (uid: string) => idPartition(uid, "choix");

function fieldsToObject(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromFsValue(v)]));
}

/** Une partition avec le chant qu'elle range (le `songSlug` vient de l'id du document, il n'y est pas écrit). */
export type PartitionDeChant = Partition & { slug: string };

function versPartition(doc: RawDoc): PartitionDeChant {
  const id = decodeURIComponent(doc.name.split("/").pop()!);
  const d = fieldsToObject(doc.fields);
  const content = (d.content as string | null) ?? null;
  const sectionOrigins = (d.sectionOrigins as Record<string, string> | null) ?? undefined;
  const jianpuChords = (d.jianpuChords as Partition["jianpuChords"] | null) ?? undefined;
  return {
    slug: id.slice(id.indexOf("__") + 2),
    ownerUid: String(d.ownerUid ?? ""),
    ownerName: String(d.ownerName ?? ""),
    base: (d.base as string | null) ?? null,
    // Même réparation à la lecture que les versions perso (« Seulement ce passage »).
    content: content && sectionOrigins ? repairCopyIds(content, sectionOrigins) : content,
    structure: distinguerPassages((d.structure as string[] | null) ?? null),
    ...(sectionOrigins ? { sectionOrigins } : {}),
    ...(jianpuChords ? { jianpuChords } : {}),
    key: (d.key as string | null) ?? null,
    traits: traitsValides(d.traits),
    sharedWith: (d.sharedWith as string[] | null) ?? [],
    sharedTraits: d.sharedTraits === true,
    ...(d.updatedAt ? { updatedAt: d.updatedAt as Date } : {}),
  };
}

// Copie sur l'appareil (`copieTraits.ts`) : écrite à chaque lecture et à chaque écriture réussies, ici et nulle part
// ailleurs. Rien pour un compte qui vient de se déconnecter : l'effacement est déjà passé.
const garder = (uid: string, cle: string, valeur: unknown, aDire = false): Promise<boolean> =>
  auth.currentUser?.uid === uid ? garderTraits(uid, cle, valeur, aDire) : Promise.resolve(false);
const garderMienne = (uid: string, slug: string, p: PartitionDeChant | null) => garder(uid, `mienne/${slug}`, p, !!p?.traits.length);
/** Les traits que leur auteur ne partage pas ne se gardent pas. */
const garderPartagees = (uid: string, l: PartitionDeChant[]) => garder(uid, "partagees", l.map((p) => (p.sharedTraits ? p : { ...p, traits: [] })));

export type CopieDe = { mienne: PartitionDeChant | null; partagees: PartitionDeChant[]; choix: ChoixPartitions | null };
/** Après une lecture qui a levé `e` : ce que l'appareil en a gardé, si la base n'a pas répondu (réseau, délai, 5xx).
 *  Un refus (4xx) est une réponse : pas de copie. `null` = aucune copie. */
export async function copieApres<K extends keyof CopieDe>(e: unknown, uid: string, quoi: K, slug = ""): Promise<{ valeur: CopieDe[K] } | null> {
  if (e instanceof ErreurFirestore && e.statut < 500) return null;
  return reprendreTraits<CopieDe[K]>(uid, quoi === "mienne" ? `mienne/${slug}` : quoi);
}

/** Garde mes traits, ceux qu'on partage avec moi et mon choix de lecture pour des chants pas encore ouverts : la copie
 *  d'une setlist l'appelle (Outils, services à venir). Faux si quelque chose manque. */
export async function garderTraitsDesChants(uid: string, slugs: string[]): Promise<boolean> {
  const faits = await Promise.all([
    ...[...new Set(slugs)].map((s) => lirePartitionEnLigne(uid, s).then((p) => garderMienne(uid, s, p))),
    lirePartitionsPartageesAvecMoi(uid).then(() => true),
    lireChoix(uid).then(() => true),
  ].map((p) => p.catch(() => false)));
  return faits.every(Boolean);
}

/** Ma partition de ce chant ; `null` = document absent (404). Une lecture impossible (réseau, 5xx, refus) LÈVE :
 *  l'appelant n'initialise pas à vide et n'enregistre rien, sinon la première retouche écraserait les anciennes. */
export async function lirePartition(uid: string, slug: string): Promise<PartitionDeChant | null> {
  const p = await lirePartitionEnLigne(uid, slug);
  void garderMienne(uid, slug, p);
  return p;
}

async function lirePartitionEnLigne(uid: string, slug: string): Promise<PartitionDeChant | null> {
  const res = await fetch(`${FS_BASE}/partitions/${encodeURIComponent(idPartition(uid, slug))}`, {
    headers: await authHeader(),
    signal: delaiMax(10_000),
  });
  if (res.status === 404) return null;
  await checkRest(res);
  return versPartition((await res.json()) as RawDoc);
}

/** Les partitions où mon uid figure dans `sharedWith`. Lève si la requête échoue. */
export async function lirePartitionsPartageesAvecMoi(uid: string): Promise<PartitionDeChant[]> {
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "partitions" }],
        where: { fieldFilter: { field: { fieldPath: "sharedWith" }, op: "ARRAY_CONTAINS", value: { stringValue: uid } } },
      },
    }),
    signal: delaiMax(10_000),
  });
  await checkRest(res);
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  const partagees = rows.filter((r) => r.document).map((r) => versPartition(r.document!));
  void garderPartagees(uid, partagees);
  return partagees;
}

/** Toutes mes partitions (`ownerUid == uid`) ; le document de choix n'a pas de `ownerUid`, il n'en est pas. Lève si la requête échoue. */
export async function lireMesPartitions(uid: string): Promise<PartitionDeChant[]> {
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "partitions" }],
        where: { fieldFilter: { field: { fieldPath: "ownerUid" }, op: "EQUAL", value: { stringValue: uid } } },
      },
    }),
    signal: delaiMax(10_000),
  });
  await checkRest(res);
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  return rows.filter((r) => r.document).map((r) => versPartition(r.document!));
}

/** Erreur d'écriture portant le statut HTTP (absent = le réseau a échoué avant toute réponse) : la file hors ligne
 *  distingue ainsi un 5xx, qui se rejoue, d'un refus, qui se remonte. */
export type ErreurEcriture = Error & { status?: number };

async function verifier(res: Response): Promise<void> {
  try {
    await checkRest(res);
  } catch (e) {
    throw Object.assign(e as Error, { status: res.status });
  }
}

/** Écrit mon changement (`avant` → `apres`, fait à l'instant `le`) sur le document tel qu'il est maintenant : relu juste
 *  avant, réuni (`rebaser`), puis écrit seulement s'il n'a pas bougé entre les deux ; sinon on recommence. Rend le document
 *  écrit. `updatedAt` est l'heure du changement, pas celle de l'envoi : rejoué plus tard, il ne passe pas pour plus récent
 *  qu'une retouche faite entre-temps sur un autre appareil. Lève si la lecture ou l'écriture échoue. */
export async function enregistrerPartition(avant: PartitionDeChant | null, apres: PartitionDeChant, le: number): Promise<PartitionDeChant> {
  const adresse = `${FS_BASE}/partitions/${encodeURIComponent(idPartition(apres.ownerUid, apres.slug))}`;
  for (let essai = 1; ; essai++) {
    const lu = await fetch(adresse, { headers: await authHeader(), signal: delaiMax(10_000) });
    if (lu.status !== 404) await verifier(lu);
    const doc = lu.status === 404 ? null : ((await lu.json()) as RawDoc);
    const p = rebaser(avant, apres, doc && versPartition(doc), le);
    const { slug: _slug, updatedAt: _ignore, ...brut } = p;
    void _slug; void _ignore;
    const propres = Object.fromEntries(Object.entries({ ...brut, traits: traitsAplatis(brut.traits) }).filter(([, v]) => v !== undefined));
    const garde = doc ? (doc.updateTime ? `?currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}` : "") : "?currentDocument.exists=false";
    const date = new Date(Math.max(le, doc ? new Date(versPartition(doc).updatedAt ?? 0).getTime() : 0));
    const res = await fetch(adresse + garde, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ fields: { ...toFsFields(propres), updatedAt: { timestampValue: date.toISOString() } } }),
      signal: delaiMax(10_000),
    });
    // Le document a bougé depuis la relecture (autre appareil, autre onglet) : on relit.
    if (res.status === 409 || res.status === 404 || (res.status === 400 && (await res.clone().text()).includes("FAILED_PRECONDITION"))) {
      if (essai < 4) continue;
      throw new Error("partition : le document change sans cesse"); // sans statut : passager, le changement reste en file
    }
    await verifier(res);
    const ecrite = { ...p, updatedAt: date };
    void garderMienne(apres.ownerUid, apres.slug, ecrite);
    return ecrite;
  }
}

export async function supprimerPartition(uid: string, slug: string): Promise<void> {
  const res = await fetch(`${FS_BASE}/partitions/${encodeURIComponent(idPartition(uid, slug))}`, {
    method: "DELETE",
    headers: await authHeader(),
    signal: delaiMax(10_000),
  });
  await checkRest(res);
}

/** Mon choix de lecture ; `null` = pas encore de document. Lève si la lecture échoue. */
export async function lireChoix(uid: string): Promise<ChoixPartitions | null> {
  const res = await fetch(`${FS_BASE}/partitions/${encodeURIComponent(idChoix(uid))}`, {
    headers: await authHeader(),
    signal: delaiMax(10_000),
  });
  if (res.status === 404) { void garder(uid, "choix", null); return null; }
  await checkRest(res);
  const d = fieldsToObject(((await res.json()) as RawDoc).fields);
  const choix: ChoixPartitions = {
    choices: (d.choices as ChoixPartitions["choices"] | null) ?? {},
    partageTout: (d.partageTout as string[] | null) ?? [],
  };
  void garder(uid, "choix", choix);
  return choix;
}

export async function enregistrerChoix(uid: string, choix: ChoixPartitions): Promise<void> {
  const res = await fetch(`${FS_BASE}/partitions/${encodeURIComponent(idChoix(uid))}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      fields: { ...toFsFields({ choices: choix.choices, partageTout: choix.partageTout }), updatedAt: { timestampValue: new Date().toISOString() } },
    }),
    signal: delaiMax(10_000),
  });
  await checkRest(res);
  void garder(uid, "choix", choix);
}

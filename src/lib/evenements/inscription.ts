import { authHeader } from "@/lib/firebase/setlists";
import { EVENEMENTS_CHANGED } from "@/lib/firebase/evenements";
import { ErreurDite } from "@/lib/refus";
import { messageTraduit } from "@/lib/messageTraduit";
import type { Inscription, Invite } from "@/types/evenement";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";

// Inscriptions (lot 6) : toujours par le serveur, qui tient le compteur.
// Avec compte, le jeton part dans l'en-tête ; sans compte, le nom dans le corps.
// Le serveur renvoie un `code` de refus (evenements.refus.<code>), traduit ici selon la langue de la page.

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const headers = await authHeader();
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  viderGardesTableau(); // le serveur a pu écrire : « À faire » relit (lot LF, docs/spec-lectures-firestore.md)
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    const cle = json.code ? `evenements.refus.${json.code}` : "";
    const traduit = cle ? messageTraduit(cle) : "";
    throw new ErreurDite(traduit || messageTraduit("evenements.inscriptionError"));
  }
  // Les pages qui montrent « Inscrit » et le compteur se relisent (audit, n° 98).
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENEMENTS_CHANGED));
  return json;
}

/** Inscription : avec compte, `ajouter` = les noms des invités à ajouter (lot BA) ; sans compte, `sansCompte`
 *  porte le nom et le nombre d'invités (chemin fermé par l'interrupteur du lot AY). */
export function inscrire(evenementId: string, ajouter: string[] = [], sansCompte?: { nom: string; invites: number }) {
  return call<{ ok: true; inscrits: number; mine: Inscription; invites: Invite[] }>(
    "/api/evenements/inscription",
    sansCompte ? { evenementId, nom: sansCompte.nom, invites: sansCompte.invites } : { evenementId, ajouter },
  );
}

/** Désinscription : la mienne, ou `inscriptionId` pour qui gère ; `inviteId` retire un seul invité (lot BA), et `nombre`
 *  dit combien il en reste, avec et sans nom (audit, n° 408). */
export function desinscrire(evenementId: string, inscriptionId?: string, inviteId?: string) {
  return call<{ ok: true; inscrits: number; invites: Invite[]; nombre?: number }>("/api/evenements/desinscription", {
    evenementId,
    ...(inscriptionId ? { inscriptionId } : {}),
    ...(inviteId ? { inviteId } : {}),
  });
}

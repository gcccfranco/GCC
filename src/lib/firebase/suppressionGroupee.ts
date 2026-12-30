// Supprimer un document et ce qui en dépend d'un seul coup (audit, lot 4) : tout part, ou rien. Firestore ne supprime
// pas les sous-collections, et des suppressions l'une après l'autre s'arrêtent parfois en route.

import { authHeader, checkRest, FS_BASE } from "./setlists";

const NOM_BASE = FS_BASE.slice(FS_BASE.indexOf("projects/"));

/** Rend `false`, sans rien supprimer, si les règles refusent l'un d'eux ; lève sur toute autre erreur. */
export async function supprimerEnsemble(chemins: string[]): Promise<boolean> {
  const res = await fetch(`${FS_BASE}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ writes: chemins.map((c) => ({ delete: `${NOM_BASE}/${c}` })) }),
  });
  if (res.status === 403) return false;
  await checkRest(res);
  return true;
}

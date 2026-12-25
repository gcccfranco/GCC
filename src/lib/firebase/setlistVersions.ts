import { delaiMax } from "@/lib/delaiMax";
import { checkSetlistsApi, fetchSetlistsApi } from "@/lib/firebase/setlists";
import type { SetlistVersions } from "@/types/setlistVersions";
import { repairCopyIds } from "@/lib/setlist/sectionOrigins";

// Versions perso d'un chant dans une setlist (docs/spec-version-perso.md) :
// sous-collection setlists/{id}/versions, un document par personne. Lu par
// tout connecté (les versions partagées), écrit par son propriétaire seul
// (firestore.rules). Ni historique ni notification : ce n'est pas une
// modification de la setlist.

/** Toutes les versions d'une setlist, par uid de leur auteur. */
export async function getSetlistVersions(setlistId: string): Promise<Record<string, SetlistVersions>> {
  const res = await fetchSetlistsApi(`/${encodeURIComponent(setlistId)}/versions`, {
    // Réseau qui traîne : une erreur au bout de 10 s plutôt qu'une page qui attend (la présidence seule s'affiche).
    signal: delaiMax(10_000),
  });
  await checkSetlistsApi(res);
  const rows = await res.json() as Record<string, SetlistVersions>;
  return Object.fromEntries(Object.entries(rows).map(([uid, data]) => [
    uid,
    {
      authorUid: String(data.authorUid ?? uid),
      authorName: String(data.authorName ?? ""),
      items: Object.fromEntries(
        Object.entries(data.items ?? {}).map(([slug, item]) => [
          slug,
          item.content && item.sectionOrigins ? { ...item, content: repairCopyIds(item.content, item.sectionOrigins) } : item,
        ]),
      ),
      choices: data.choices ?? {},
    },
  ]));
}

/** Réécrit mon document en entier (petit document). */
export async function saveSetlistVersions(setlistId: string, uid: string, doc: SetlistVersions): Promise<void> {
  const res = await fetchSetlistsApi(`/${encodeURIComponent(setlistId)}/versions/${encodeURIComponent(uid)}`, {
    method: "PATCH",
    body: JSON.stringify(doc),
  });
  await checkSetlistsApi(res);
}

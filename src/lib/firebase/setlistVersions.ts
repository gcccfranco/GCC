import { delaiMax } from "@/lib/delaiMax";
import { checkSetlistsApi, fetchSetlistsApi } from "@/lib/firebase/setlists";
import type { JianpuChords } from "@/types/setList";
import { repairCopyIds } from "@/lib/setlist/sectionOrigins";

// Versions perso d'un chant dans une setlist (docs/spec-version-perso.md) :
// sous-collection setlists/{id}/versions, un document par personne. Lu par
// tout connecté (les versions partagées), écrit par son propriétaire seul
// (firestore.rules). Ni historique ni notification : ce n'est pas une
// modification de la setlist.

export type VersionItem = {
  /** Source ChordPro complet, tonalité d'origine (comme `contentOverride`) ;
   *  `null` = accords et paroles de la présidence. */
  content: string | null;
  /** Même forme que `structureOverride` ; `null` = structure de la présidence. */
  structure: string[] | null;
  /** Mes accords et paroles sont proposés aux autres. */
  shared: boolean;
  /** Sections matérialisées pour ne retoucher qu'une occurrence (« Seulement
   *  ce passage », lot 9) : id de la copie → id de la section d'origine. Même
   *  forme et même mécanisme que sur `SetlistItem` (mode Adapter). */
  sectionOrigins?: Record<string, string>;
  /** Accords retouchés sur le scan 简谱 (lot 9) : index d'étiquette de
   *  `public/jianpu/chords.json` → texte en tonalité d'origine (« » = effacé),
   *  et accords ajoutés en coordonnées du scan. `chords.json` n'est jamais écrit. */
  jianpuChords?: JianpuChords;
};

export type SetlistVersions = {
  authorUid: string;
  authorName: string;
  /** Par chant (`songSlug`). */
  items: Record<string, VersionItem>;
  /** Version choisie par chant : `"presidence"` ou l'uid de son auteur ;
   *  absent = la mienne si j'en ai une, sinon la présidence. */
  choices: Record<string, string>;
};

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

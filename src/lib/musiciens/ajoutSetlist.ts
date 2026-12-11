import { getSetlist, updateSetlist } from "@/lib/firebase/setlists";
import type { FSSetlist, SetlistItem } from "@/types/setList";

/** Ligne d'un chant ajouté en fin de setlist par l'app Musiciens : tonalité recommandée, réglages par défaut. */
export function itemDeChant(slug: string, cle: string | null | undefined, items: SetlistItem[]): SetlistItem {
  return {
    songSlug: slug, position: Math.max(0, ...items.map((it) => it.position)) + 1, keyOverride: cle ?? null, showChords: true,
    showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "",
  };
}

/** Ajoute le chant à la fin de la setlist relue en base ; « deja » s'il y est déjà. Lève si elle manque, ou si la lecture
 *  ou l'écriture échoue. */
export async function ajouterChantASetlist(id: string, slug: string, cle?: string | null): Promise<"fait" | "deja"> {
  const s: FSSetlist | null = await getSetlist(id);
  if (!s) throw new Error("setlist introuvable");
  if (s.items.some((it) => it.songSlug === slug)) return "deja";
  await updateSetlist(id, { items: [...s.items, itemDeChant(slug, cle, s.items)] });
  return "fait";
}

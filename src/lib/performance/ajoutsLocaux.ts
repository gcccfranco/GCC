import type { SetlistItem } from "@/types/setList";

/** Chant ajouté depuis « Tous les chants » : local à cet appareil, le temps du mode louange (docs/spec-louange-tous-les-chants.md, Q1). */
export type AjoutLocal = { slug: string; position: number; jianpu: boolean };

/** Entre la position courante et la suivante plus grande, jamais un nombre entier : c'est ce qui dit « ajouté » (un chant
 *  ajouté après le dernier de la setlist recevait un entier et passait pour un des siens). */
export function positionApres(items: SetlistItem[], positionCourante: number): number {
  const suivantes = items.map((i) => i.position).filter((p) => p > positionCourante);
  return (positionCourante + Math.min(...suivantes, Math.floor(positionCourante) + 1)) / 2;
}

export function itemsAvecAjouts(items: SetlistItem[], ajouts: AjoutLocal[]): SetlistItem[] {
  if (!ajouts.length) return items;
  return [
    ...items,
    ...ajouts.map((a): SetlistItem => ({
      songSlug: a.slug,
      position: a.position,
      keyOverride: null,
      showChords: true,
      showPinyin: true,
      useJianpu: false,
      jianpuSheet: a.jianpu,
      structureOverride: null,
      sectionNotes: {},
      notes: "",
    })),
  ];
}

export function choixScanDesAjouts(ajouts: AjoutLocal[]): Record<string, boolean> {
  return Object.fromEntries(ajouts.map((a) => [a.slug, a.jianpu]));
}

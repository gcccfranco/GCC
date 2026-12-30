import type { FormItem, FormListItem, FormSectionItem } from "@/lib/setlist/formItems";
import { isFormFusion, isFormInconnu, isFormProposition, isFormTransition } from "@/lib/setlist/formItems";
import type { SetlistItem, FusionSong, SectionNuance } from "@/types/setList";

/** Sérialise les nuances non vides des sections, keyées par uid. */
function buildSectionNuances(
  sectionItems: FormSectionItem[]
): Record<string, SectionNuance> {
  const entries = sectionItems.flatMap((s): [string, SectionNuance][] => {
    const tags = s.nuanceTags ?? [];
    const note = s.nuanceNote?.trim() ?? "";
    if (tags.length === 0 && !note) return [];
    return [[s.uid, { tags, ...(note ? { note } : {}) }]];
  });
  return Object.fromEntries(entries);
}

/** La structure à écrire, et les étapes sous l'identifiant qui portera leurs réglages. `null` : la structure du chant,
 *  dans l'ordre ; les réglages se lisent alors sous `<id>-<rang>` (une section retirée puis remise a un autre uid ici).
 *  Jamais `null` pour une version adaptée — sa structure par défaut serait la sienne, Dernière phrase comprise, et une
 *  Dp retirée de la structure se jouerait encore. */
function structureEtEtapes(item: FormItem): { structureOverride: string[] | null; etapes: FormSectionItem[] } {
  const etapes = item.sectionItems;
  const sections = item.song.sections ?? [];
  const parDefaut = !item.contentOverride && etapes.length === sections.length && etapes.every((e, i) => e.sectionId === sections[i].id);
  if (parDefaut) return { structureOverride: null, etapes: etapes.map((e, i) => ({ ...e, uid: `${e.sectionId}-${i}` })) };
  return { structureOverride: etapes.map((e) => e.uid), etapes };
}

function formItemToFusionSong(item: FormItem): FusionSong {
  const { structureOverride, etapes } = structureEtEtapes(item);
  const sectionNotes = Object.fromEntries(
    etapes.filter((s) => s.note.trim()).map((s) => [s.uid, s.note.trim()])
  );
  const sectionNuances = buildSectionNuances(etapes);
  const sectionKeys = Object.fromEntries(
    etapes.filter((s) => s.keyChange?.trim()).map((s) => [s.uid, s.keyChange.trim()])
  );
  return {
    songSlug: item.song.slug,
    keyOverride: item.keyOverride,
    structureOverride,
    sectionNotes,
    ...(Object.keys(sectionNuances).length > 0 ? { sectionNuances } : {}),
    ...(Object.keys(sectionKeys).length > 0 ? { sectionKeys } : {}),
    // Version adaptée (sa Dernière phrase) : reconduite telle quelle.
    ...(item.contentOverride ? { contentOverride: item.contentOverride } : {}),
    ...(item.sectionOrigins ? { sectionOrigins: item.sectionOrigins } : {}),
  };
}

export function buildSetlistItems(items: FormListItem[]): SetlistItem[] {
  return items.map((item, idx) => {
    // Chant inconnu de l'index : tel qu'en base, à sa nouvelle place.
    if (isFormInconnu(item)) return { ...item.item, position: idx + 1 };
    if (isFormTransition(item)) {
      return {
        type: "transition" as const,
        songSlug: "",
        position: idx + 1,
        keyOverride: null,
        showChords: false,
        showPinyin: false,
        useJianpu: false,
        structureOverride: null,
        sectionNotes: {},
        notes: "",
        transitionText: item.text,
      };
    }
    if (isFormProposition(item)) {
      return {
        type: "proposition" as const,
        songSlug: "",
        position: idx + 1,
        keyOverride: null,
        showChords: false,
        showPinyin: false,
        useJianpu: false,
        structureOverride: null,
        sectionNotes: {},
        notes: "",
        proposition: { id: item.id, titre: item.titre },
      };
    }
    if (isFormFusion(item)) {
      return {
        type: "fusion" as const,
        songSlug: "",
        position: idx + 1,
        keyOverride: null,
        showChords: true,
        showPinyin: false,
        useJianpu: false,
        structureOverride: null,
        sectionNotes: {},
        notes: "",
        fusionSongs: item.songs.map((song) => formItemToFusionSong(song)),
        mixedStructure: item.mixedStructure?.map((ms) => {
          const nuanceTags = ms.nuanceTags ?? [];
          const nuanceNote = ms.nuanceNote?.trim() ?? "";
          const hasNuance = nuanceTags.length > 0 || nuanceNote;
          return {
            songSlug: ms.songSlug,
            sectionId: ms.sectionId,
            ...(ms.note?.trim() ? { note: ms.note.trim() } : {}),
            ...(ms.transition?.trim() ? { transition: ms.transition.trim() } : {}),
            ...(hasNuance ? { nuance: { tags: nuanceTags, ...(nuanceNote ? { note: nuanceNote } : {}) } } : {}),
            ...(ms.keyChange?.trim() ? { keyChange: ms.keyChange.trim() } : {}),
          };
        }) ?? null,
      };
    }
    const { structureOverride, etapes } = structureEtEtapes(item);
    const sectionNotes = Object.fromEntries(
      etapes.filter((s) => s.note.trim()).map((s) => [s.uid, s.note.trim()])
    );
    const sectionTransitions = Object.fromEntries(
      etapes.filter((s) => s.transition.trim()).map((s) => [s.uid, s.transition.trim()])
    );
    const sectionNuances = buildSectionNuances(etapes);
    const sectionKeys = Object.fromEntries(
      etapes.filter((s) => s.keyChange?.trim()).map((s) => [s.uid, s.keyChange.trim()])
    );
    return {
      songSlug: item.song.slug,
      position: idx + 1,
      keyOverride: item.keyOverride,
      showChords: true,
      showPinyin: item.song.language === "zh",
      useJianpu: false,
      ...(item.jianpuSheet !== undefined ? { jianpuSheet: item.jianpuSheet } : {}),
      structureOverride,
      sectionNotes,
      sectionTransitions,
      ...(Object.keys(sectionNuances).length > 0 ? { sectionNuances } : {}),
      ...(Object.keys(sectionKeys).length > 0 ? { sectionKeys } : {}),
      // Version adaptée du chant (mode Adapter) : reconduite telle quelle, le
      // formulaire ne touche qu'à la structure et aux réglages par section.
      ...(item.contentOverride ? { contentOverride: item.contentOverride } : {}),
      ...(item.sectionOrigins ? { sectionOrigins: item.sectionOrigins } : {}),
      // Accords retouchés sur le scan 简谱 : même chose, sinon tout enregistrement
      // de l'éditeur les effaçait (updateSetlist réécrit les items en entier).
      ...(item.jianpuChords ? { jianpuChords: item.jianpuChords } : {}),
      notes: item.notes,
    };
  });
}

export function detectSetlistLanguage(items: FormListItem[]): "fr" | "zh" | "mixed" {
  const langs = new Set(
    items.flatMap((i) => {
      if (isFormTransition(i) || isFormProposition(i) || isFormInconnu(i)) return [];
      if (isFormFusion(i)) return i.songs.map((s) => s.song.language);
      return [i.song.language];
    })
  );
  if (langs.size === 0) return "fr";
  if (langs.size === 1) return [...langs][0] as "fr" | "zh";
  return "mixed";
}

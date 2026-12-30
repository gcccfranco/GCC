import { nextUid } from "@/lib/uid";
import { ordreJoue } from "@/lib/chordpro/structure";
import { distinguerPassages } from "@/lib/setlist/sectionOrigins";
import { parseChordPro } from "@/lib/chordpro/parser";
import { decalerModulations } from "@/lib/transpose";
import type { JianpuChords, SetlistItem, SectionNuance } from "@/types/setList";
import type { SongIndexEntry, SectionSummary } from "@/types/song";

export interface FormSectionItem {
  uid: string;
  sectionId: string;
  name: string;
  note: string;
  transition: string;
  nuanceTags: string[];
  nuanceNote: string;
  /** Modulation (升调) : tonalité cible de cette section, "" = aucune. */
  keyChange: string;
}

export interface FormItem {
  uid: string;
  song: SongIndexEntry;
  keyOverride: string | null;
  notes: string;
  sectionItems: FormSectionItem[];
  /** Choix du responsable pour un chant qui a un scan : `true` = partition
   *  简谱, `false` = paroles, absent = non réglé (le scan, par défaut). La
   *  structure définie ci-dessus reste affichée dans la setlist, mais ne
   *  découpe pas la partition (le scan est indivisible). */
  jianpuSheet?: boolean;
  /** Version adaptée du chant pour cette setlist (mode Adapter, accords et
   *  paroles) : l'éditeur ne la modifie pas, il la reconduit telle quelle. */
  contentOverride?: string | null;
  /** Provenance des sections matérialisées, reconduite avec le contenu. */
  sectionOrigins?: Record<string, string>;
  /** Accords retouchés sur le scan 简谱 (mode Adapter, lot 9) : reconduits tels
   *  quels, comme `contentOverride` — l'éditeur ne les modifie pas. */
  jianpuChords?: JianpuChords;
}

export interface FusionMixedSectionForm {
  uid: string;
  songSlug: string;
  sectionId: string;
  sectionName: string;
  songTitle: string;
  note: string;
  transition: string;
  nuanceTags: string[];
  nuanceNote: string;
  /** Modulation (升调) : tonalité cible de cette section, "" = aucune. */
  keyChange: string;
}

export interface FormFusionItem {
  uid: string;
  kind: "fusion";
  songs: FormItem[];
  mixedStructure: FusionMixedSectionForm[] | null;
  /** Le mélange éteint par « Mélanger », rendu au rallumage : dans l'éditeur seulement, jamais écrit. */
  melangeGarde?: FusionMixedSectionForm[];
}

export interface FormTransitionItem {
  uid: string;
  kind: "transition";
  text: string;
}

/** Chant hors répertoire d'une setlist de fête, en attente de son `.cho` (docs/spec-chants-fetes.md, CF20, CF21). */
export interface FormPropositionItem {
  uid: string;
  kind: "proposition";
  /** Identifiant de `songProposals/{id}`. */
  id: string;
  titre: string;
}

/** Un élément dont un chant manque à l'index lu (ajouté depuis par un autre, renommé, retiré du recueil) : gardé tel
 *  qu'il est en base et réécrit tel quel, seule sa place change. */
export interface FormInconnuItem {
  uid: string;
  kind: "inconnu";
  item: SetlistItem;
  /** Ce qu'on en sait : le nom de fichier du chant, ou les titres connus de la fusion. */
  titre: string;
}

export type FormListItem = FormItem | FormFusionItem | FormTransitionItem | FormPropositionItem | FormInconnuItem;

export function isFormFusion(item: FormListItem): item is FormFusionItem {
  return (item as FormFusionItem).kind === "fusion";
}

export function isFormTransition(item: FormListItem): item is FormTransitionItem {
  return (item as FormTransitionItem).kind === "transition";
}

export function isFormProposition(item: FormListItem): item is FormPropositionItem {
  return (item as FormPropositionItem).kind === "proposition";
}

export function isFormInconnu(item: FormListItem): item is FormInconnuItem {
  return (item as FormInconnuItem).kind === "inconnu";
}

/** Un chant seul (ni fusion, ni transition, ni proposition, ni inconnu). */
export function isFormChant(item: FormListItem): item is FormItem {
  return !isFormFusion(item) && !isFormTransition(item) && !isFormProposition(item) && !isFormInconnu(item);
}

/** La nouvelle tonalité d'un chant de l'éditeur ; ses modulations suivent du même écart. */
export function changerTonalite(item: FormItem, keyOverride: string | null): Partial<FormItem> {
  const [de, vers] = [item.keyOverride ?? item.song.originalKey, keyOverride ?? item.song.originalKey];
  return { keyOverride, sectionItems: item.sectionItems.map((s) => ({ ...s, ...decalerModulations({ keyChange: s.keyChange }, de, vers) })) };
}

/** Même chose dans une fusion : les passages de ce chant dans le mélange suivent aussi. */
export function changerTonaliteFusion(fusion: FormFusionItem, songUid: string, keyOverride: string | null): FormFusionItem {
  const chant = fusion.songs.find((s) => s.uid === songUid);
  if (!chant) return fusion;
  const [de, vers] = [chant.keyOverride ?? chant.song.originalKey, keyOverride ?? chant.song.originalKey];
  const suivre = (melange: FusionMixedSectionForm[]) => melange.map((m) =>
    m.songSlug === chant.song.slug ? { ...m, ...decalerModulations({ keyChange: m.keyChange }, de, vers) } : m);
  return {
    ...fusion,
    songs: fusion.songs.map((s) => (s === chant ? { ...s, ...changerTonalite(s, keyOverride) } : s)),
    mixedStructure: fusion.mixedStructure ? suivre(fusion.mixedStructure) : null,
    ...(fusion.melangeGarde ? { melangeGarde: suivre(fusion.melangeGarde) } : {}),
  };
}

export function makeDefaultSections(sections: SectionSummary[]): FormSectionItem[] {
  return sections.map((s, index) => ({
    uid: `${s.id}-${index}`,
    sectionId: s.id,
    name: s.name,
    note: "",
    transition: "",
    nuanceTags: [],
    nuanceNote: "",
    keyChange: "",
  }));
}

/** Résout la nuance d'une section depuis un Record keyé par uid/clé/id. */
function resolveNuance(
  nuances: Record<string, SectionNuance> | undefined,
  uid: string,
  key: string,
  id: string
): SectionNuance | undefined {
  return nuances?.[uid] ?? nuances?.[key] ?? nuances?.[id];
}

/** Sections proposées par l'éditeur : celles de la version adaptée pour cette
 *  setlist si elle existe (elle peut contenir des sections matérialisées,
 *  absentes de l'index des chants), sinon celles du chant. L'uid reprend la
 *  convention de toFormItem — `<id>-<rang>` — pour les sections de l'index. */
export function itemSections(song: SongIndexEntry, contentOverride?: string | null): SectionSummary[] {
  if (!contentOverride) return song.sections ?? [];
  return parseChordPro(contentOverride).sections.map((s, index) => ({
    id: s.id,
    name: s.name || s.type,
    type: s.type,
    uid: `${s.id}-${index}`,
    number: s.number,
    suffix: s.suffix,
  }));
}

function toFormItem(
  song: SongIndexEntry,
  keyOverride: string | null,
  notes: string,
  structureOverride: string[] | null,
  sectionNotes: Record<string, string>,
  sectionTransitions: Record<string, string> = {},
  sectionNuances: Record<string, SectionNuance> = {},
  sectionKeys: Record<string, string> = {},
  jianpuSheet?: boolean,
  adapted: { contentOverride?: string | null; sectionOrigins?: Record<string, string>; jianpuChords?: JianpuChords } = {}
): FormItem {
  const allSections = itemSections(song, adapted.contentOverride);
  const orderedSections: SectionSummary[] = ordreJoue(allSections, distinguerPassages(structureOverride));
  const occ: Record<string, number> = {};
  return {
    uid: nextUid(),
    song,
    keyOverride,
    notes,
    // Jamais de « Paroles » inventé pour un item non réglé.
    ...(jianpuSheet !== undefined ? { jianpuSheet } : {}),
    sectionItems: orderedSections.map((s, index) => {
      const uid = s.uid ?? `${s.id}-${index}`;
      const idx = occ[s.id] ?? 0;
      occ[s.id] = idx + 1;
      const key = idx === 0 ? s.id : `${s.id}:${idx}`;
      const nuance = resolveNuance(sectionNuances, uid, key, s.id);
      return {
        uid,
        sectionId: s.id,
        name: s.name || s.type,
        note: sectionNotes?.[uid] ?? sectionNotes?.[key] ?? sectionNotes?.[s.id] ?? "",
        transition: sectionTransitions?.[uid] ?? sectionTransitions?.[key] ?? sectionTransitions?.[s.id] ?? "",
        nuanceTags: nuance?.tags ?? [],
        nuanceNote: nuance?.note ?? "",
        keyChange: sectionKeys?.[uid] ?? sectionKeys?.[key] ?? sectionKeys?.[s.id] ?? "",
      };
    }),
    contentOverride: adapted.contentOverride ?? null,
    ...(adapted.sectionOrigins ? { sectionOrigins: adapted.sectionOrigins } : {}),
    ...(adapted.jianpuChords ? { jianpuChords: adapted.jianpuChords } : {}),
  };
}

/** Les chants d'une setlist que l'index ne connaît pas. */
export function slugsInconnus(items: SetlistItem[], songsMap: Record<string, SongIndexEntry>): string[] {
  return items.flatMap((i) => (i.type === "fusion" ? (i.fusionSongs ?? []).map((f) => f.songSlug) : i.songSlug ? [i.songSlug] : []))
    .filter((slug) => !songsMap[slug]);
}

export function buildFormItems(
  items: SetlistItem[],
  songsMap: Record<string, SongIndexEntry>
): FormListItem[] {
  return [...items]
    .sort((a, b) => a.position - b.position)
    .flatMap((item): FormListItem[] => {
      if (item.type === "transition") {
        return [{ uid: nextUid(), kind: "transition", text: item.transitionText ?? "" }];
      }
      if (item.type === "proposition") {
        return item.proposition ? [{ uid: nextUid(), kind: "proposition", id: item.proposition.id, titre: item.proposition.titre }] : [];
      }
      if (slugsInconnus([item], songsMap).length > 0) {
        const slugs = item.type === "fusion" ? item.fusionSongs!.map((f) => f.songSlug) : [item.songSlug];
        return [{ uid: nextUid(), kind: "inconnu", item, titre: slugs.map((s) => songsMap[s]?.title ?? s).join(" / ") }];
      }
      if (item.type === "fusion" && item.fusionSongs) {
        const songs: FormItem[] = item.fusionSongs.flatMap((fs) => {
          const song = songsMap[fs.songSlug];
          return [toFormItem(song, fs.keyOverride, "", fs.structureOverride, fs.sectionNotes, {}, fs.sectionNuances, fs.sectionKeys, undefined, { contentOverride: fs.contentOverride, sectionOrigins: fs.sectionOrigins })];
        });
        if (songs.length === 0) return [];

        let mixedStructure: FusionMixedSectionForm[] | null = null;
        if (item.mixedStructure && item.mixedStructure.length > 0) {
          mixedStructure = item.mixedStructure.flatMap((ms): FusionMixedSectionForm[] => {
            const song = songsMap[ms.songSlug];
            if (!song) return [];
            const fusionSong = item.fusionSongs!.find((fs) => fs.songSlug === ms.songSlug);
            // Une Dernière phrase n'existe que dans la version adaptée du chant.
            const section = itemSections(song, fusionSong?.contentOverride).find((s) => s.id === ms.sectionId);
            const nuance = ms.nuance ?? fusionSong?.sectionNuances?.[ms.sectionId];
            return [{
              uid: nextUid(),
              songSlug: ms.songSlug,
              sectionId: ms.sectionId,
              // Section renommée ou retirée du chant depuis : le passage reste, sous son identifiant.
              sectionName: section?.name || section?.type || ms.sectionId,
              songTitle: song.title,
              note: ms.note ?? fusionSong?.sectionNotes?.[ms.sectionId] ?? "",
              transition: ms.transition ?? "",
              nuanceTags: nuance?.tags ?? [],
              nuanceNote: nuance?.note ?? "",
              keyChange: ms.keyChange ?? fusionSong?.sectionKeys?.[ms.sectionId] ?? "",
            }];
          });
        }

        return [{ uid: nextUid(), kind: "fusion", songs, mixedStructure }];
      }

      const song = songsMap[item.songSlug];
      if (!song) return [];
      return [toFormItem(song, item.keyOverride, item.notes, item.structureOverride, item.sectionNotes, item.sectionTransitions, item.sectionNuances, item.sectionKeys, item.jianpuSheet, { contentOverride: item.contentOverride, sectionOrigins: item.sectionOrigins, jianpuChords: item.jianpuChords })];
    });
}

/** Place un élément à `index` (0 = avant le premier, `items.length` = à la fin) :
 *  le « + » entre deux éléments de la bibliothèque (docs/spec-editeur-setlist.md, Q8). */
export function insererA(items: FormListItem[], index: number, nouveau: FormListItem): FormListItem[] {
  return [...items.slice(0, index), nouveau, ...items.slice(index)];
}

/** Le mélange de départ d'une fusion : les sections de ses chants, dans l'ordre. */
export function melangeDepuis(songs: FormItem[]): FusionMixedSectionForm[] {
  return songs.flatMap((song) =>
    song.sectionItems.map((si) => ({
      uid: nextUid(),
      songSlug: song.song.slug,
      sectionId: si.sectionId,
      sectionName: si.name,
      songTitle: song.song.title,
      note: si.note,
      keyChange: si.keyChange ?? "",
      transition: si.transition ?? "",
      nuanceTags: si.nuanceTags ?? [],
      nuanceNote: si.nuanceNote ?? "",
    })),
  );
}

/** Fusionne les chants seuls dont l'uid est donné, dans l'ordre de la setlist,
 *  à la place du premier ; transitions et fusions ne se fusionnent pas. Moins
 *  de deux chants seuls : la liste est rendue telle quelle. */
export function fusionner(items: FormListItem[], uids: string[]): FormListItem[] {
  const choisis = new Set(uids);
  const songs = items.filter(
    (i): i is FormItem => isFormChant(i) && choisis.has(i.uid)
  );
  if (songs.length < 2) return items;
  const fusion: FormFusionItem = { uid: nextUid(), kind: "fusion", songs, mixedStructure: null };
  const fusionnes = new Set(songs.map((s) => s.uid));
  return items.flatMap((i) => (i.uid === songs[0].uid ? [fusion] : fusionnes.has(i.uid) ? [] : [i]));
}

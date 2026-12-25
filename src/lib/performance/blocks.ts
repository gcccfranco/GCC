import type { SetlistItem, SectionNuance } from "@/types/setList";
import type { ChordProSection, ChordProAST } from "@/types/chordPro";
import type { SongContent } from "@/lib/api/songs";
import { transposeAST, transposeSection, transposerVers } from "@/lib/transposeAST";
import { semitonesTo, getTransposedKey } from "@/lib/transpose";
import { ordreJoue } from "@/lib/chordpro/structure";
import { itemAst } from "@/lib/chordpro/itemContent";
import type { JianpuEntry, JianpuManifest } from "@/lib/jianpu/images";
import { sheetEnabled, type JianpuPref } from "@/lib/jianpu/preference";
import { resolveSectionOccurrences, type SectionOccurrence } from "@/lib/setlist/sectionSteps";
import { uniqueSections } from "@/lib/setlist/uniqueSections";
import type { Disposition } from "@/lib/dispositionPref";
import type { PartitionLayout } from "@/lib/partitionLayoutPref";
import { isDp } from "@/lib/setlist/dp";
import { copiesSousOrigine, passagesRetouches } from "@/lib/setlist/passages";

/** UP-7 : un passage retouché seul (section copiée) : sa section d'origine et son rang dans la structure. */
export type PassageRetouche = { origine: ChordProSection; rang: number };

export type SongHeaderBlock = {
  kind: "song-header";
  uid: string;
  title: string;
  titlePinyin?: string | null;
  artist: string;
  songKey: string;
  position: number;
  language?: "fr" | "zh";
  /** Tempo du chant (♩ = …) : l'en-tête de la disposition Partition l'affiche sous le titre. */
  tempo?: number;
  time?: string;
  /** Slug du chant (absent pour les fusions) — cible du réglage capo */
  songSlug?: string;
  /** Capo appliqué (frets) : les accords des sections sont déjà transposés */
  capo?: number;
  /** Tonalité de la setlist, quand une autre a été choisie sur cet appareil
   *  (page du chant) : `songKey` est alors la tonalité choisie. */
  setlistKey?: string;
  /** Fusion en structure mixte : titres + tonalités des chants fusionnés */
  fusionSongs?: { title: string; key: string; language: "fr" | "zh" }[];
  /** Déroulé joué, pour le bandeau de structure en tête du chant ; une
   *  modulation vers la tonalité jouée n'en est pas une. */
  steps?: SectionOccurrence[];
  /** UP-7 : passages retouchés seuls de `steps` (uid de l'étape → origine et rang), pour le badge des pastilles. */
  retouches?: Map<string, PassageRetouche>;
};

export type SectionBlock = {
  kind: "section";
  uid: string;
  section: ChordProSection;
  language: "fr" | "zh";
  chordsEnabled: boolean;
  showPinyin: boolean;
  note?: string;
  nuance?: SectionNuance;
  /** Modulation (升调) : tonalité cible de cette section (tonalité jouée). */
  keyChange?: string;
  songTitle: string;
  songKey: string;
  /** Lot CV : le chant de la section, pour ses exceptions de mots chinois (motsChinois.ts). */
  songSlug?: string;
  songSourceLabel?: string;
  /** Tempo du `.cho` (♩), repris par la barre haute. */
  tempo?: number;
  time?: string;
  /** Occurrences de la structure jouée que ce bloc représente (une en ordre
   *  joué, toutes les reprises en sections uniques). */
  occurrenceUids?: string[];
  /** Ordre joué : le même Dp joué plusieurs fois de suite n'est imprimé qu'une
   *  fois, « ×n » à côté du nom (le bloc garde les uids de tous ses passages). */
  repeat?: number;
  /** Capo du chant (frets) : `songKey` et `keyChange` sont sonores, les accords de `section` sont déjà transposés de −capo. */
  capo?: number;
  /** UP-7 : passage retouché seul (section copiée) : libellé « Refrain · 2ᵉ fois » en Sections uniques. */
  retouche?: PassageRetouche;
};

export type TransitionIntraBlock = {
  kind: "transition-intra";
  uid: string;
  text: string;
};

export type TransitionInterBlock = {
  kind: "transition-inter";
  uid: string;
  text: string;
};

export type JianpuSheetBlock = {
  kind: "jianpu-sheet";
  uid: string;
  entry: JianpuEntry;
  songTitle: string;
  songSlug: string;
  /** Tonalité affichée dans la barre du Mode Louange. */
  songKey: string;
  /** Tonalité jouée, si elle diffère de celle du chant : le calque
   *  d'accords s'y transpose. */
  playedKey: string | null;
  /** Tonalité du `.cho`, jouée quand `playedKey` est nul. */
  originalKey: string;
  /** Page du scan rendue par ce bloc : une page de partition = une page
   *  d'écran, un scan de deux pages en occupe donc deux. */
  pageIndex: number;
  /** Capo du chant : le calque affiche alors les positions. */
  capo?: number;
  /** Tonalité de la setlist, quand une autre a été choisie sur cet appareil. */
  setlistKey?: string;
  /** Rang du chant dans la setlist, repris par l'en-tête au-dessus du scan. */
  position: number;
  /** Tempo du `.cho` (♩), repris par l'en-tête au-dessus du scan. */
  tempo?: number;
  time?: string;
  /** Structure jouée : le scan ne la porte pas (il ignore l'ordre et les
   *  reprises décidés pour ce dimanche), le bandeau au-dessus l'affiche. */
  steps: SectionOccurrence[];
};

export type PerformanceBlock =
  | SongHeaderBlock
  | SectionBlock
  | JianpuSheetBlock
  | TransitionIntraBlock
  | TransitionInterBlock;

function resolveSections(ast: ChordProAST, structureOverride: string[] | null): ChordProSection[] {
  return ordreJoue(ast.sections, structureOverride);
}

/** Déroulé pour le bandeau : une modulation vers la tonalité jouée n'en est pas une. */
function bandeau(occurrences: SectionOccurrence[], key: string): SectionOccurrence[] {
  return occurrences.map((o) => (o.targetKey && o.targetKey !== key ? o : { ...o, targetKey: undefined }));
}

// Capo N = accords affichés N demi-tons sous la tonalité jouée (shapes).
function applyCapo(ast: ChordProAST, playedKey: string, capo: number): ChordProAST {
  if (!capo) return ast;
  return transposeAST(ast, -capo, getTransposedKey(playedKey, -capo));
}

/** Ordre joué : le même Dp (même section) joué de suite n'est imprimé qu'une fois.
 *  Le bloc garde la nuance de son 1er passage et les uids de tous ; une
 *  transition entre deux passages (bloc à part) coupe la suite. */
function fusionnerDp(blocks: PerformanceBlock[]): PerformanceBlock[] {
  const out: PerformanceBlock[] = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    if (
      b.kind === "section" && prev?.kind === "section" &&
      isDp(b.section) && isDp(prev.section) &&
      b.section.id === prev.section.id && b.songTitle === prev.songTitle && b.keyChange === prev.keyChange
    ) {
      prev.occurrenceUids = [...(prev.occurrenceUids ?? [prev.section.uid]), ...(b.occurrenceUids ?? [b.section.uid])];
      prev.repeat = (prev.repeat ?? 1) + 1;
      continue;
    }
    out.push(b);
  }
  return out;
}

export function buildPerformanceBlocks(
  items: SetlistItem[],
  contents: Record<string, SongContent>,
  showChordsGlobal: boolean,
  capos?: Record<string, number>,
  jianpuSheets?: JianpuManifest,
  jianpuPref: JianpuPref = "auto",
  /** Tonalités choisies sur cet appareil (page du chant), par slug. */
  personalKeys?: Record<string, string>,
  /** Affichage (même préférence que la setlist, `partition-layout`) :
   *  ordre joué ; chaque section une fois, notes et transitions laissées au
   *  bandeau ; ou structure seule, où un chant à scan donne ses sections. */
  { affichage = "played", choixScan }: { affichage?: PartitionLayout; choixScan?: Record<string, boolean> } = {},
): PerformanceBlock[] {
  const blocks: PerformanceBlock[] = [];
  const unique = affichage === "unique";
  // Le responsable coche le 简谱 par chant ; la préférence de l'appareil peut
  // le suivre, l'imposer partout, ou ne jamais l'utiliser.
  // `choixScan` : choix fait à l'ajout d'un chant (mode louange), plus fort que la préférence.
  const wantsSheet = (item: SetlistItem) => choixScan?.[item.songSlug] ?? sheetEnabled(jianpuPref);
  let c = 0;
  const uid = () => `pb-${c++}`;

  for (const item of [...items].sort((a, b) => a.position - b.position)) {
    // ── Transition inter-chant ──
    if (item.type === "transition") {
      if (item.transitionText) blocks.push({ kind: "transition-inter", uid: uid(), text: item.transitionText });
      continue;
    }

    // Chant hors répertoire en attente : rien à jouer.
    if (item.type === "proposition") continue;

    // ── Fusion ──
    if (item.type === "fusion" && item.fusionSongs) {
      const asts: Record<string, ChordProAST> = {};
      for (const fs of item.fusionSongs) {
        const ast = itemAst(fs, contents[fs.songSlug]);
        if (ast) asts[fs.songSlug] = transposerVers(ast, fs.keyOverride);
      }

      if (item.mixedStructure?.length) {
        const multiSong = item.fusionSongs.length > 1;
        const fusionMeta = item.fusionSongs.flatMap((fs) => {
          const ast = asts[fs.songSlug];
          return ast
            ? [{
                title: ast.metadata.title,
                key: fs.keyOverride ?? ast.metadata.key,
                language: ast.metadata.language,
              }]
            : [];
        });
        const passages = item.mixedStructure.flatMap((ms) => {
          const ast = asts[ms.songSlug];
          const section = ast?.sections.find((s) => s.uid === ms.sectionId || s.id === ms.sectionId);
          if (!ast || !section) return [];
          const fs = item.fusionSongs!.find((f) => f.songSlug === ms.songSlug);
          const fusionKey = fs?.keyOverride ?? ast.metadata.key;
          // Modulation (升调) : section transposée dans sa tonalité cible.
          const msTarget = ms.keyChange ?? fs?.sectionKeys?.[ms.sectionId];
          const msKeyChange = msTarget && msTarget !== fusionKey ? msTarget : undefined;
          return [{ ms, ast, section, fs, fusionKey, msKeyChange }];
        }).map((p, index) => ({
          ...p,
          // Deux chants peuvent porter le même `section.uid` (« chorus-3-2 » dans
          // chacun) : chaque passage a donc son identifiant, que les cercles du
          // rappel retrouvent sans se tromper de pastille.
          occId: `${p.ms.songSlug}:${index}`,
        }));
        if (fusionMeta.length > 0) {
          blocks.push({
            kind: "song-header",
            uid: uid(),
            title: fusionMeta.map((m) => m.title).join(" + "),
            artist: "",
            songKey: fusionMeta.map((m) => m.key).join(" / "),
            position: item.position,
            fusionSongs: fusionMeta,
            steps: passages.map(({ ms, section, fs, msKeyChange, occId }) => ({
              // StructureStrip ne se sert de l'uid que pour les cercles ; le bloc
              // section garde le sien (clé des annotations, computePageKey).
              section: { ...section, uid: occId },
              note: ms.note ?? fs?.sectionNotes?.[ms.sectionId] ?? "",
              transition: ms.transition ?? "",
              nuance: ms.nuance ?? fs?.sectionNuances?.[ms.sectionId],
              targetKey: msKeyChange,
            })),
          });
        }
        // Sections uniques : chaque section une fois par chant et par
        // tonalité, comme la vue Partitions.
        const memeImpression = (p: (typeof passages)[number], q: (typeof passages)[number]) =>
          q.ms.songSlug === p.ms.songSlug && q.section.id === p.section.id && q.msKeyChange === p.msKeyChange;
        const shown = unique ? passages.filter((p, i) => passages.findIndex((q) => memeImpression(p, q)) === i) : passages;
        for (const passage of shown) {
          const { ms, ast, section, fs, fusionKey, msKeyChange, occId } = passage;
          blocks.push({
            kind: "section",
            uid: uid(),
            songSlug: ms.songSlug,
            section: msKeyChange
              ? transposeSection(section, semitonesTo(fusionKey, msKeyChange), msKeyChange)
              : section,
            language: ast.metadata.language,
            chordsEnabled: showChordsGlobal && item.showChords,
            showPinyin: ast.metadata.language === "zh",
            note: unique ? undefined : ms.note ?? fs?.sectionNotes?.[ms.sectionId],
            nuance: unique ? undefined : ms.nuance ?? fs?.sectionNuances?.[ms.sectionId],
            keyChange: msKeyChange,
            songTitle: ast.metadata.title,
            songKey: fusionKey,
            songSourceLabel: multiSong ? ast.metadata.title : undefined,
            occurrenceUids: unique ? passages.filter((q) => memeImpression(passage, q)).map((q) => q.occId) : [occId],
          });
          if (ms.transition && !unique) blocks.push({ kind: "transition-intra", uid: uid(), text: ms.transition });
        }
      } else {
        for (let i = 0; i < item.fusionSongs.length; i++) {
          const fs = item.fusionSongs[i];
          const ast = asts[fs.songSlug];
          if (!ast) continue;
          if (i > 0) blocks.push({ kind: "transition-inter", uid: uid(), text: "" });
          const fusionKey = fs.keyOverride ?? ast.metadata.key;
          const occurrences = resolveSectionOccurrences(resolveSections(ast, fs.structureOverride), fs);
          blocks.push({
            kind: "song-header",
            uid: uid(),
            title: ast.metadata.title,
            titlePinyin: ast.metadata.titlePinyin,
            artist: ast.metadata.artist,
            songKey: fusionKey,
            position: item.position,
            language: ast.metadata.language,
            tempo: ast.metadata.tempo ?? undefined,
            time: ast.metadata.time ?? undefined,
            steps: bandeau(occurrences, fusionKey),
          });
          const shown = unique
            ? uniqueSections(occurrences, fusionKey)
            : occurrences.map((step) => ({ step, uids: [step.section.uid] }));
          for (const { step: { section: sec, note, nuance, targetKey }, uids } of shown) {
            // Modulation (升调) : section transposée dans sa tonalité cible.
            const secKeyChange = targetKey && targetKey !== fusionKey ? targetKey : undefined;
            blocks.push({
              kind: "section",
              uid: uid(),
              songSlug: item.songSlug,
              section: secKeyChange
                ? transposeSection(sec, semitonesTo(fusionKey, secKeyChange), secKeyChange)
                : sec,
              language: ast.metadata.language,
              chordsEnabled: showChordsGlobal && item.showChords,
              showPinyin: ast.metadata.language === "zh",
              note: unique ? undefined : note || undefined,
              nuance: unique ? undefined : nuance,
              keyChange: secKeyChange,
              songTitle: ast.metadata.title,
              songKey: fusionKey,
              occurrenceUids: uids,
            });
          }
        }
      }
      continue;
    }

    // ── Chant normal ──
    const content = contents[item.songSlug];
    const baseAst = itemAst(item, content);
    if (!baseAst) continue;
    // Tonalité jouée (affichée) — après capo, ast.metadata.key devient la
    // tonalité des shapes, on fige donc la clé d'affichage ici. Une tonalité
    // choisie sur cet appareil remplace celle de la setlist ; les modulations
    // suivent le même écart.
    const setlistKey = item.keyOverride ?? baseAst.metadata.key;
    const chosenKey = personalKeys?.[item.songSlug];
    const personalKey = chosenKey && chosenKey !== setlistKey ? chosenKey : undefined;
    const playedKey = personalKey ?? setlistKey;
    const personalShift = personalKey ? semitonesTo(setlistKey, personalKey) : 0;
    const capo = capos?.[item.songSlug] ?? 0;
    const ast = applyCapo(transposerVers(baseAst, personalKey ?? item.keyOverride), playedKey, capo);
    const sections = resolveSections(ast, item.structureOverride);
    const occurrences = resolveSectionOccurrences(sections, item).map((o) =>
      personalShift && o.targetKey ? { ...o, targetKey: getTransposedKey(o.targetKey, personalShift) } : o,
    );
    const steps = bandeau(occurrences, playedKey);
    const retouches = new Map(
      [...passagesRetouches(steps, item.sectionOrigins)].flatMap(([u, r]) => {
        const origine = ast.sections.find((s) => s.id === r.origine);
        return origine ? [[u, { origine, rang: r.rang }] as const] : [];
      }),
    );
    blocks.push({
      kind: "song-header",
      uid: uid(),
      title: ast.metadata.title,
      titlePinyin: ast.metadata.titlePinyin,
      artist: ast.metadata.artist,
      songKey: playedKey,
      position: item.position,
      language: ast.metadata.language,
      tempo: ast.metadata.tempo ?? undefined,
      time: ast.metadata.time ?? undefined,
      songSlug: item.songSlug,
      capo: capo || undefined,
      setlistKey: personalKey ? setlistKey : undefined,
      steps,
      retouches: retouches.size ? retouches : undefined,
    });
    // ── Partition 简谱 : la page entière remplace les sections ──
    // La structure de l'item reste décrite (elle sert à la liste de la
    // setlist) mais ne découpe pas la partition, qui est un scan indivisible.
    // Structure seule : pas de scan, la structure en grand (D13).
    const sheet = wantsSheet(item) && affichage !== "structure" ? jianpuSheets?.[item.songSlug] : undefined;
    if (sheet) {
      // Avec un capo, la tonalité jouée est passée même si elle est celle du
      // chant : le calque doit descendre les accords en positions.
      const overlayKey =
        playedKey !== baseAst.metadata.key || capo ? playedKey : null;
      sheet.pages.forEach((_, pageIndex) => {
        blocks.push({
          kind: "jianpu-sheet",
          uid: uid(),
          entry: sheet,
          pageIndex,
          songTitle: ast.metadata.title,
          songSlug: item.songSlug,
          songKey: playedKey,
          playedKey: overlayKey,
          originalKey: baseAst.metadata.key,
          capo: capo || undefined,
          setlistKey: personalKey ? setlistKey : undefined,
          position: item.position,
          tempo: ast.metadata.tempo ?? undefined,
          time: ast.metadata.time ?? undefined,
          steps,
        });
      });
      continue;
    }

    // Sections uniques : une impression par section (et par tonalité de
    // 升调) ; notes, nuances et transitions passent au bandeau.
    const shown = unique
      ? copiesSousOrigine(uniqueSections(occurrences, playedKey), item.sectionOrigins).map(({ step, uids }) => ({ ...step, note: "", transition: "", nuance: undefined, uids }))
      : occurrences.map((step) => ({ ...step, uids: [step.section.uid] }));
    for (const { section: sec, note, transition, nuance, targetKey, uids } of shown) {
      // Modulation (升调) : section transposée dans sa tonalité cible. Avec un
      // capo, les accords de l'AST sont en tonalité de shapes → même écart de
      // demi-tons, mais l'orthographe suit la tonalité cible décalée du capo.
      const keyChange = targetKey && targetKey !== playedKey ? targetKey : undefined;
      const shownSec = keyChange
        ? transposeSection(
            sec,
            semitonesTo(playedKey, keyChange),
            capo ? getTransposedKey(keyChange, -capo) : keyChange
          )
        : sec;
      blocks.push({
        kind: "section",
        uid: uid(),
        songSlug: item.songSlug,
        section: shownSec,
        language: ast.metadata.language,
        chordsEnabled: showChordsGlobal && item.showChords,
        showPinyin: item.showPinyin,
        note: note || undefined,
        nuance,
        keyChange,
        songTitle: ast.metadata.title,
        songKey: playedKey,
        tempo: ast.metadata.tempo ?? undefined,
        time: ast.metadata.time ?? undefined,
        occurrenceUids: uids,
        capo: capo || undefined,
        retouche: unique ? retouches.get(sec.uid) : undefined,
      });
      if (transition) blocks.push({ kind: "transition-intra", uid: uid(), text: transition });
    }
  }

  return affichage === "played" ? fusionnerDp(blocks) : blocks;
}

/** Signature de mise en page d'une page du mode louange, partie de la clé de
 *  ses annotations : accords, transitions, paroles, disposition (rien en
 *  Classique, s1 en Couleurs par section, dR Repères, dS Scène, dP Partition),
 *  capo (kN), tonalité choisie sur l'appareil (p…) et taille du texte.
 *  L'affichage y entre aussi (O12) : rien en Ordre joué, pour que les clés
 *  d'aujourd'hui ne changent pas ; « au » en Sections uniques ; Structure
 *  seule s'écrit comme la vue ossature qu'elle rend (accords coupés, paroles
 *  masquées) — la vue structure du batteur garde ainsi ses traits, par quelque
 *  chemin qu'on y arrive. */
/** Marque de la vue Structure (FS-D) : la feuille de route a remplacé la mise en page d'avant, les traits posés sur les anciennes cartes ne se chargent plus ici (ils restent dans Firestore). */
export const SUFFIXE_FEUILLE = "f2";

export function signatureAffichage({
  showChords,
  showTransitions,
  hideLyrics,
  disposition,
  capo,
  personalKey,
  fontScale,
  affichage = "played",
}: {
  showChords: boolean;
  showTransitions: boolean;
  hideLyrics: boolean;
  disposition: Disposition;
  capo?: number;
  personalKey?: string;
  fontScale: number;
  affichage?: PartitionLayout;
}): string {
  const ossature = affichage === "structure";
  const accords = showChords && !ossature;
  const paroles = !hideLyrics && !ossature;
  const suffixeDisposition = disposition === "sections" ? "s1" : disposition === "reperes" ? "dR" : disposition === "scene" ? "dS" : disposition === "partition" ? "dP" : "";
  return `c${accords ? 1 : 0}t${showTransitions ? 1 : 0}l${paroles ? 0 : 1}${suffixeDisposition}${capo ? `k${capo}` : ""}${personalKey ? `p${personalKey}` : ""}z${Math.round(fontScale * 100)}${affichage === "unique" ? "au" : ""}${ossature ? SUFFIXE_FEUILLE : ""}`;
}

/** Identité stable d'un bloc d'une mise en page à l'autre : les indices ne le
 *  sont pas (changer d'affichage reconstruit les blocs). Le chant par la
 *  position de l'item et le rang de son en-tête (une fusion hors structure
 *  mixte en a un par chant) ; une section par les occurrences qu'elle joue. */
export type AncreLecture = { position: number; rang: number; uids: string[] | null; pageScan?: number };

/** Chant de chaque bloc : position de l'item et rang de l'en-tête parmi ceux de
 *  même position. */
function chantsDesBlocs(blocks: PerformanceBlock[]): ({ position: number; rang: number } | null)[] {
  const rangs = new Map<number, number>();
  let courant: { position: number; rang: number } | null = null;
  return blocks.map((b) => {
    if (b.kind === "song-header") {
      const rang = rangs.get(b.position) ?? 0;
      rangs.set(b.position, rang + 1);
      courant = { position: b.position, rang };
    }
    return courant;
  });
}

export function ancreDeLecture(blocks: PerformanceBlock[], index: number): AncreLecture | null {
  const b = blocks[index];
  const chant = chantsDesBlocs(blocks)[index];
  if (!b || !chant) return null;
  return {
    ...chant,
    uids: b.kind === "section" && b.occurrenceUids?.length ? b.occurrenceUids : null,
    pageScan: b.kind === "jianpu-sheet" ? b.pageIndex : undefined, // la page d'un scan n'a ni section ni uid
  };
}

/** Blocs de la nouvelle mise en page où reprendre la lecture, du plus précis au
 *  plus large : la section du même chant qui joue l'une des occurrences lues,
 *  ou la même page de son scan, puis l'en-tête de ce chant. Vide quand le chant n'existe plus. */
export function retrouverAncre(blocks: PerformanceBlock[], ancre: AncreLecture): number[] {
  const chants = chantsDesBlocs(blocks);
  const memeChant = (i: number) => chants[i]?.position === ancre.position && chants[i]?.rang === ancre.rang;
  const trouves: number[] = [];
  const section = ancre.uids
    ? blocks.findIndex((b, i) => b.kind === "section" && memeChant(i) && !!b.occurrenceUids?.some((u) => ancre.uids!.includes(u)))
    : -1;
  if (section >= 0) trouves.push(section);
  const scan = ancre.pageScan == null ? -1 : blocks.findIndex((b, i) => b.kind === "jianpu-sheet" && memeChant(i) && b.pageIndex === ancre.pageScan);
  if (scan >= 0) trouves.push(scan);
  const entete = blocks.findIndex((b, i) => b.kind === "song-header" && memeChant(i));
  if (entete >= 0) trouves.push(entete);
  return trouves;
}

export function computePageKey(
  blocks: PerformanceBlock[],
  indices: number[],
  layoutSig = "",
): string {
  // `blocks` peut se reconstruire sous la mise en page (affichage changé,
  // manifeste 简谱 arrivé) : la page porte alors des indices trop grands.
  const uids = indices
    .map((i) => blocks[i])
    .filter((b): b is SectionBlock => b?.kind === "section")
    .map((b) => b.section.uid);
  let h = 0;
  // Repli sur les indices quand la page n'a aucune section (page 100 % transitions) :
  // évite que toutes ces pages partagent la clé "0" (annotations mélangées).
  const str = uids.length ? uids.join(",") : `idx:${indices.join(",")}`;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  const base = (h >>> 0).toString(36);
  return layoutSig ? `${base}-${layoutSig}` : base;
}

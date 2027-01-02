"use client";

import { memo, useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, useEffectEvent, useInsertionEffect } from "react";
import { useTranslation } from "react-i18next";
import { BarreHaut, ICONES_ROLE } from "./BarreHaut";
import { BarreBas } from "./BarreBas";
import { Ilots, type BoutonIlot } from "@/components/musiciens/Ilots";
import { BarrePoints } from "@/components/musiciens/BarrePoints";
import { LARGEUR_PANNEAU, useCoquille, useCouche } from "@/components/musiciens/contexteCoquille";
import { BAS_PASTILLES, PLACE_PASTILLES, usePlacePastilles } from "@/components/musiciens/pastilles";
import { poserFondApp, retirerFondApp } from "@/lib/musiciens/fondApp";
import { FournisseurPhase, Presence, SORTIE_PANNEAU } from "@/components/musiciens/Presence";
import { PanneauSections } from "@/components/musiciens/PanneauSections";
import { MenuChant, type AjoutSetlist } from "@/components/musiciens/MenuChant";
import { Rechercher } from "@/components/musiciens/Rechercher";
import { PopoverMetronome, type OngletMetronome } from "@/components/musiciens/PopoverMetronome";
import { PanneauOutils } from "@/components/musiciens/PanneauOutils";
import { basculerPageMarquee, pagesMarquees } from "@/lib/musiciens/pagesMarquees";
import { ajouterChantASetlist } from "@/lib/musiciens/ajoutSetlist";
import { OptionsAffichage, type ThemeLecteur } from "@/components/musiciens/OptionsAffichage";
import { ecrirePageDernier, lireDerniereSetlist, lirePageDernier, noterRecent } from "@/lib/musiciens/memoire";
import { BarreAnnotation } from "./BarreAnnotation";
import type { CibleCrayon } from "@/components/partition/BarreCrayon";
import type { ChordProLine } from "@/types/chordPro";
import { MenuLouange, type MenuId } from "./MenuLouange";
import { LigneFeuilleDeRoute } from "./FeuilleDeRoute";
import { OngletsSetlist, ContenuTousLesChants } from "./TousLesChants";
import { useJouerChant } from "./useJouerChant";
import { BoutonRond, ContenuOutils, ContenuReperes, ContenuSetlist, TitreRubrique, VALEUR, type ListeSetlistsMenu } from "./ContenusMenus";
import { CercleChromatique } from "./CercleChromatique";
import { PageScan } from "./PageScan";
import { MARGES_COLONNE, PageTexte } from "./PageTexte";
import { DemiPage } from "./DemiPage";
import { getDemiPagePref, getDemiPart, setDemiPagePref, setDemiPart as setDemiPartPref } from "@/lib/performance/demiPage";
import { useThemeScene } from "./hooks/useThemeScene";
import { useWakeLock } from "./hooks/useWakeLock";
import { useTempoChant } from "./hooks/useTempoChant";
import { useAnnotationsPage } from "./hooks/useAnnotationsPage";
import { AvisTraitsNonGardes } from "./AvisTraitsNonGardes";
import { ancrerSurPremiereLigne, ancrerTrace, uniteProche, useTraitsAncres, type TraitsParChant } from "./hooks/useTraitsAncres";
import { deleteAnnotation } from "@/lib/firebase/annotations";
import { Check, SlidersHorizontal, Link2, MessageSquare, Sun, Moon, X } from "lucide-react";
import type { PerformanceBlock, SectionBlock, JianpuSheetBlock, SongHeaderBlock } from "@/lib/performance/blocks";
import type { Tranche } from "@/lib/performance/tranchesScan";
import type { TrancheFenetre } from "@/components/jianpu/JianpuSheet";
import { ecouterCoupure, versionCoupure } from "@/lib/song/coupureSignal";
import { ConteneurCoupure } from "@/components/song/LargeurCoupure";
import { ancreDeLecture, buildPerformanceBlocks, computePageKey, signatureAffichage, SUFFIXE_FEUILLE, type AncreLecture } from "@/lib/performance/blocks";
import { PASTILLE_SUIVANT_H, coupesDeSection, indicesDePage, suffixeColonnes, twoColumnsPossible, type Coupe, type NiveauSuite, type PerfPage } from "@/lib/performance/columns";
import { layoutFeuilleDeRoute, lireEcran, pageAncree, pageDeRang, paginer, replisStructure, sansTransitions, splitSheetPages } from "@/lib/performance/pagination";
import { useJianpuManifest, useJianpuMargesToutes, useJianpuSections, useJianpuSystemes } from "@/lib/jianpu/images";
import { bornesX, sectionsDeTranche, trancheDeSection } from "@/lib/performance/tranchesScan";
import { interrupteurAllume, prefDepuisInterrupteur, type JianpuPref } from "@/lib/jianpu/preference";
import { JianpuSheet } from "@/components/jianpu/JianpuSheet";
import { SectionView, StructureStrip, rangLibelle, TransitionNote, KaiTiFont, gelasio_font, zh_lyric_font } from "@/components/song/SongView";
import { TempoPartition } from "@/components/song/NoteNoire";
import { pinyin_font } from "@/components/song/pinyinFont";
import type { SectionOccurrence } from "@/lib/setlist/sectionSteps";
import { dpOrigin, paletteKeyOf } from "@/lib/setlist/dp";
import { AnnotationCanvas, StrokesLayer, MAX_ZOOM, ZOOM_STEP, clampPan } from "./AnnotationCanvas";
import { ANCIEN_RAPPEL, type AnnotationData, type Stroke } from "@/lib/annotations/strokes";
import { INDICES_TELEPHONE, ecrirePrereglages, lirePrereglages, type Prereglage } from "@/lib/annotations/prereglages";
import { estSigne, estTrait } from "@/lib/annotations/ancres";
import { SIGNES } from "@/lib/annotations/tampons";
import { annuler as annulerHistorique, historiqueVide, noter, oublier, peutAnnuler, peutRetablir, retablir as retablirHistorique, suivreAilleurs, type Historique } from "@/lib/annotations/historique";
import { memesTraits, reposerListe } from "@/lib/partition/rebaser";
import { useConfirmer } from "@/components/layout/Confirmer";
import { libelleLecture } from "@/components/partition/MenuJeLis";
import type { Lecture, Marques } from "@/lib/partition/lecture";
import type { ElementTrait, Signe, Trait } from "@/types/partition";
import { getDispositionPref, setDispositionPref, type Disposition } from "@/lib/dispositionPref";
import { ChoixDisposition } from "@/components/song/ChoixDisposition";
import { ChoixCouleurAccords } from "@/components/song/ChoixCouleurAccords";
import { getPersonalKeys, setPersonalKey } from "@/lib/setlist/personalKeys";
import { getTransposedKey, noteToIndex } from "@/lib/transpose";
import { Armure, CarreTonalite, FenetreTonalite } from "@/components/song/Armure";
import { MargeAffichage, usePlace } from "@/components/song/MargeAffichage";
import { Switch } from "@/components/ui/switch";
import { itemAst } from "@/lib/chordpro/itemContent";
import { formatSectionName } from "@/lib/chordpro/parser";
import type { PartitionLayout } from "@/lib/partitionLayoutPref";
import { getPinyinPref, setPinyinPref } from "@/lib/pinyinPref";
import { APPUI_ANNEAU_MS, APPUI_CRAYON_MS, classerAppui, classerGeste, largeurZoneLaterale } from "@/lib/performance/gestes";
import { BandeTemps } from "@/components/performance/BandeTemps";
import { PanneauMetronome } from "./PanneauMetronome";
import { useMetronome } from "@/components/performance/hooks/useMetronome";
import { useEntrainement } from "@/components/performance/hooks/useEntrainement";
import { useTaper } from "@/components/performance/hooks/useTaper";
import { TEMPO_DEPART } from "@/lib/performance/tempo";
import { getTailleAnnotee } from "@/lib/performance/tailleAnnotee";
import { ROLE_IDS, getRole, noterVueAppliquee, roleDemande, setRole, vueDejaAppliquee, type RolePreset } from "@/lib/performance/roleCompte";
import { VUES_MUSICIEN } from "@/lib/planning/rolePlanning";
import { barreDejaVue, marquerBarreVue } from "@/lib/performance/barreVue";
import { useCouleursAccords } from "@/lib/couleurAccords";
import { FOND_CLAIR, FOND_SOMBRE, SURFACE_MENU_CLAIRE, SURFACE_MENU_SOMBRE, TEINTES, garderContraste, getCouleurIcones, setCouleurIcones } from "@/lib/performance/couleurIcones";
import { getMetronomePref, setMetronomePref } from "@/lib/performance/tempo";
import { getFontScalePref, setFontScalePref, MIN_FONT_SCALE, MAX_FONT_SCALE } from "@/lib/fontScalePref";
import { useAuth } from "@/lib/firebase/auth";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { AccordsProvider } from "@/components/accords/AccordsProvider";
import { ecrireAccordsToucher, ecrireReglageIdees, FournisseurIcis, FournisseurNoms, lireAccordsToucher, lireReglageIdees, NomsTouchables, ScanTouchable, useIcisDuLouange, VoletHarmonieLouange, type IdeeEssayee, type VoletOuvert } from "./VoletHarmonie";
import { NotationAccordsProvider } from "@/components/song/NotationAccordsProvider";
import { tonaliteDesEtiquettes } from "@/lib/harmonie/suites";
import type { JianpuChords, SetlistItem } from "@/types/setList";
import type { SongContent } from "@/lib/api/songs";
import { compter } from "@/lib/usage";
import { policeEnRetard, policesPretes, retenirLaMiseEnPage } from "@/lib/polices";

/** Marque de la pastille cochée dans la palette de couleur : double anneau, le même pour les sept. */
const PASTILLE_CHOISIE = "ring-2 ring-foreground ring-offset-2 ring-offset-background";
/** Lot BC, BC-4 : la ligne d'aide des outils Accord et Paroles a déjà été montrée sur cet appareil. */
const CLE_AIDE_RETOUCHE = "perf-retouche-aide-vue";

// ─── TransitionBanner (local copy — same style as PartitionView) ──────────────

function TransitionBanner({ text }: { text: string }) {
  if (!text) {
    // Empty text = fusion separator
    return (
      <div className="flex items-center gap-2 my-3">
        <div className="flex-1 border-t border-dashed border-primary/30" />
        <Link2 className="h-3 w-3 text-foreground/50 shrink-0" />
        <div className="flex-1 border-t border-dashed border-primary/30" />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="flex-1 border-t border-dashed border-amber-300/60 dark:border-amber-700/40" />
      <div className="flex items-start gap-2 px-3 py-2 bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 rounded-xl max-w-sm">
        <MessageSquare className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{text}</p>
      </div>
      <div className="flex-1 border-t border-dashed border-amber-300/60 dark:border-amber-700/40" />
    </div>
  );
}

// ─── BlockRenderer ────────────────────────────────────────────────────────────

function BlockRenderer({
  block,
  showChordsGlobal,
  showTransitions,
  hideLyrics,
  disposition,
  showPinyinGlobal,
  fit = false,
  repeat,
  bandeau = "simple",
  couleurDe,
  feuilleRoute = false,
  reserveTitre,
  transitionApres,
  tempoChant,
  tranche,
  marques,
  onLigne,
  onJianpu,
  onPaveScan,
  onConflit,
  reserverConflit,
  plage,
}: {
  block: PerformanceBlock;
  showChordsGlobal: boolean;
  showTransitions: boolean;
  hideLyrics: boolean;
  disposition: Disposition;
  showPinyinGlobal: boolean;
  /** Page 简谱 : le scan se met à l'échelle de la hauteur disponible. */
  fit?: boolean;
  /** Vue structure : nombre de passages repliés sur cette section (« ×2 »). */
  repeat?: number;
  /** Bandeau de structure de l'en-tête de chant (D11, D12). */
  bandeau?: Bandeau;
  /** Structure seule : sorte de section dont un Dp emprunte la couleur (son origine). */
  couleurDe?: string;
  /** Vue structure : les sections se rendent en lignes de la feuille de route (FS-D). */
  feuilleRoute?: boolean;
  /** Vue structure dans l'app Musiciens : hauteur minimale de la ligne du titre, pour que « Tonalité » paraisse sous les îlots. */
  reserveTitre?: string;
  /** Vue structure : transition qui suit cette section, rendue dans sa ligne (le bloc transition ne rend rien). */
  transitionApres?: string;
  /** Vue structure : tempo du chant, en tête de page avec la tonalité. */
  tempoChant?: number;
  /** Page de scan 简谱 certifié : la tranche de la page de partition à montrer (lot JP-B). */
  tranche?: TrancheFenetre;
  /** Ma partition : signes des lignes du chant (MP-2), comme sur la page de setlist. */
  marques?: Marques;
  /** Lot BC : Crayon, outil Accord ou Paroles : chaque ligne devient touchable (jamais dans la copie de mesure). */
  onLigne?: (ligne: ChordProLine, sectionUid?: string) => void;
  /** BC-7b : Crayon, outil Accord, sur un scan 简谱 : un accord du calque touché ouvre le pavé ; la retouche va à ma partition. */
  onJianpu?: (next: JianpuChords) => Promise<boolean> | undefined;
  /** Le pavé du scan vient de s'ouvrir : l'aide de la première prise se range, comme au toucher d'une ligne. */
  onPaveScan?: () => void;
  /** BC-7c : Crayon, outil Accord ou Paroles : « Garder la mienne » / « Prendre celle du chant » sous un conflit. */
  onConflit?: (index: number, choix: "mienne" | "chant") => void;
  /** BC-7c : la mention de conflit garde la place de ses boutons (lecteur qui sait régler un conflit). */
  reserverConflit?: boolean;
  /** Téléphone couché : les lignes à montrer d'une section qui passe d'une colonne à l'autre. */
  plage?: [number, number];
}) {
  const { t } = useTranslation();
  if (block.kind === "song-header") {
    return <SongHeader block={block} bandeau={bandeau} showTransitions={showTransitions} feuilleRoute={feuilleRoute} reserveTitre={reserveTitre} tempo={tempoChant} disposition={disposition} />;
  }
  if (block.kind === "transition-intra") {
    if (!showTransitions || feuilleRoute) return null;
    return <TransitionNote text={block.text} />;
  }
  if (block.kind === "transition-inter") {
    if (!showTransitions) return null;
    return <TransitionBanner text={block.text} />;
  }
  if (block.kind === "jianpu-sheet") {
    return (
      <ScanTouchable block={block}>
      <JianpuSheet
        entry={block.entry}
        title={block.songTitle}
        slug={block.songSlug}
        playedKey={block.playedKey}
        originalKey={block.originalKey}
        capo={block.capo}
        pageIndex={block.pageIndex}
        layout={fit ? "fit" : "flow"}
        tranche={fit ? tranche : undefined}
        chordEdits={block.chordEdits}
        onEditChords={onJianpu}
        onPaveOuvert={onPaveScan}
        surLecteur
      />
      </ScanTouchable>
    );
  }
  if (feuilleRoute) return <LigneFeuilleDeRoute block={block} repeat={repeat} couleurDe={couleurDe} disposition={disposition} transition={transitionApres} />;
  return (
    <NotationAccordsProvider tonalite={tonaliteDesEtiquettes(block.keyChange ?? block.songKey, block.capo)}>
    <NomsTouchables block={block}>
    <SectionView
      section={block.section}
      language={block.language}
      showChords={block.chordsEnabled && showChordsGlobal}
      showPinyin={block.showPinyin && showPinyinGlobal}
      useJianpu={false}
      hideLyrics={hideLyrics}
      note={block.note}
      nuance={block.nuance}
      keyChange={block.keyChange}
      songSourceLabel={block.songSourceLabel}
      disposition={disposition}
      nuanceSize="lg"
      repeat={repeat ?? block.repeat}
      occurrenceUids={block.occurrenceUids}
      couleurDe={couleurDe}
      // Lot CV : les exceptions de mots chinois du chant (motsChinois.ts) s'appliquent au pupitre comme sur la page du chant.
      slug={block.songSlug}
      marques={marques}
      onLineSelect={onLigne}
      onConflit={onConflit}
      reserverConflit={reserverConflit}
      plage={plage}
      libelle={block.retouche ? t("maPartition.passage.note", { nom: formatSectionName(block.retouche.origine, t), rang: rangLibelle(block.retouche.rang, t) }) : undefined}
    />
    </NomsTouchables>
    </NotationAccordsProvider>
  );
}


/** Bandeau de pastilles en tête de chant : sans détails en Ordre joué (D12),
 *  avec notes et transitions en Sections uniques (D11), aucun en Structure
 *  seule (la structure est déjà en grand). */
type Bandeau = "aucun" | "simple" | "details";


function SongHeader({ block, bandeau, showTransitions, feuilleRoute, reserveTitre, tempo, disposition }: { block: SongHeaderBlock; bandeau: Bandeau; showTransitions: boolean; feuilleRoute?: boolean; reserveTitre?: string; tempo?: number; disposition?: Disposition }) {
  const { t } = useTranslation();
  // Vue structure (FS-D) : la barre du haut porte le titre ; l'en-tête montre en grand le tempo et la tonalité, toujours
  // visibles (pas de bande vide ni de filet orphelin sous la barre ouverte).
  if (feuilleRoute) {
    const titres = block.fusionSongs?.length ? block.fusionSongs.map((s) => s.title).join(" / ") : block.title;
    return (
      <div data-entete-chant className="mx-auto mb-3 w-full max-w-[880px] pb-3 border-b border-border">
        {/* Titre du chant : la barre est fermée à l'ouverture, le batteur doit voir quel chant il joue. Masqué barre ouverte (qu'elle le répète), sans changer de place. */}
        <div data-entete-titre style={reserveTitre ? { minHeight: reserveTitre } : undefined} className="mb-0.5 flex flex-wrap items-baseline content-start gap-x-3 [[data-barre-ouverte]_&]:invisible [[data-barre-ouverte]_&]:opacity-0 transition-[opacity,visibility] duration-150">
          <h2 className="text-lg font-bold text-foreground leading-tight tracking-tight">{titres}</h2>
          {!block.fusionSongs?.length && block.artist ? <p className="text-xs text-muted-foreground">{block.artist}</p> : null}
        </div>
        <p data-entete-tempo-tonalite className="text-[22px] font-bold leading-tight text-foreground">
          {tempo ? <span data-entete-tempo>♩ = {tempo}</span> : null}
          {tempo ? " · " : null}
          <span data-entete-tonalite>{t("performance.key")} {block.songKey}</span>
        </p>
      </div>
    );
  }
  // Mesuré avec l'en-tête : en deux colonnes, il reste en pleine largeur au-dessus.
  const strip = bandeau !== "aucun" && block.steps?.length ? (
    <StructureStrip steps={sansTransitions(block.steps, showTransitions)} retouches={block.retouches} details={bandeau === "details"} disposition={disposition} className="mt-3" />
  ) : null;
  if (block.fusionSongs?.length) {
    // Partition : l'en-tête d'un chant fusionné prend l'apparence de l'autre (titres en serif centrés, structure dessous).
    if (disposition === "partition") {
      return (
        <div data-entete-chant data-entete-partition className="mb-3 border-b border-border pb-3 [[data-page-deux-colonnes]_&]:max-w-[calc(50%-1rem)]">
          <div className="space-y-0.5 [[data-barre-ouverte]_&]:invisible [[data-barre-ouverte]_&]:opacity-0 transition-[opacity,visibility] duration-150">
            {block.fusionSongs.map((s, i) => (
              <h2 key={i} data-titre-partition className={`text-center text-[26px] font-bold leading-[1.15] text-foreground ${s.language === "zh" ? KaiTiFont.className : gelasio_font.className}`}>
                {s.title}
                <small className="ml-1.5 text-sm font-normal text-muted-foreground">{s.key}</small>
              </h2>
            ))}
          </div>
          {strip}
        </div>
      );
    }
    return (
      <div data-entete-chant className="mb-3 pb-3 border-b border-border">
        {/* Barre de titre ouverte : ces lignes (qu'elle répète) sont masquées sans changer de place, jamais coupées à mi-hauteur. */}
        <div className="flex items-start gap-2 [[data-barre-ouverte]_&]:invisible [[data-barre-ouverte]_&]:opacity-0 transition-[opacity,visibility] duration-150">
          <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            {Number.isInteger(block.position) ? block.position : "+"}
          </span>
          <Link2 className="h-3.5 w-3.5 text-foreground shrink-0 mt-1" />
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 min-w-0">
            {block.fusionSongs.map((s, i) => (
              <span
                key={i}
                className="text-[17px] font-bold text-foreground leading-tight tracking-tight"
              >
                {s.title}
                <CarreTonalite petit k={s.key} langue={s.language === "zh" ? "zh" : "fr"} className="ml-1.5 align-middle" />
              </span>
            ))}
          </div>
        </div>
        {strip}
      </div>
    );
  }
  // Partition (lot DP-D, compacté en DP-F) : titre centré en serif, puis une seule rangée : tempo et tonalité à gauche, compositeur à droite.
  if (disposition === "partition") {
    const zh = block.language === "zh";
    return (
      <div data-entete-chant data-entete-partition className="mb-3 border-b border-border pb-2 [[data-page-deux-colonnes]_&]:max-w-[calc(50%-1rem)]">
        <div className="[[data-barre-ouverte]_&]:invisible [[data-barre-ouverte]_&]:opacity-0 transition-[opacity,visibility] duration-150">
          <h2 data-titre-partition className={`text-center text-[22px] font-bold leading-[1.15] text-foreground md:text-[26px] ${zh ? KaiTiFont.className : gelasio_font.className}`}>
            {block.title}
          </h2>
          {block.titlePinyin && <p className={`text-center text-xs text-muted-foreground mt-0.5 ${pinyin_font.className}`}>{block.titlePinyin}</p>}
          <div className="mt-1 flex items-baseline justify-between gap-4">
            <div data-partition-tempo data-testid={block.tempo ? "ligne-tempo" : undefined} className="min-w-0 whitespace-nowrap text-sm leading-[1.3]">
              {block.tempo ? <span className="font-bold"><TempoPartition tempo={block.tempo} /></span> : null}
              {block.tempo ? <span aria-hidden="true" className="text-muted-foreground"> · </span> : null}
              <span className="text-muted-foreground">{t("performance.key")} {block.songKey}</span>
            </div>
            <p data-partition-compositeur data-testid="auteur" title={block.artist} className={`min-w-0 max-w-[55%] truncate pr-[0.2em] text-right text-sm leading-[1.3] text-foreground/80 ${zh ? zh_lyric_font.className : `italic ${gelasio_font.className}`}`}>{block.artist}</p>
          </div>
        </div>
        {strip}
      </div>
    );
  }
  return (
    <div data-entete-chant className="mb-3 pb-3 border-b border-border">
      {/* Barre de titre ouverte : titre, pinyin, crédits et tonalité (qu'elle répète) sont masqués sans changer de place, jamais coupés à mi-hauteur ; la structure reste. */}
      <div className="flex items-start justify-between gap-4 [[data-barre-ouverte]_&]:invisible [[data-barre-ouverte]_&]:opacity-0 transition-[opacity,visibility] duration-150">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0">
              {Number.isInteger(block.position) ? block.position : "+"}
            </span>
            <h2 className="text-[22px] font-bold text-foreground leading-tight tracking-tight truncate">
              {block.title}
            </h2>
          </div>
          {block.titlePinyin && (
            <p className={`text-xs text-muted-foreground mt-0.5 ml-7 ${pinyin_font.className}`}>{block.titlePinyin}</p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5 ml-7">{block.artist}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 mt-1">
          {block.capo ? (
            <span className="text-xs font-bold font-mono border-2 border-border rounded-full px-2.5 py-0.5 text-muted-foreground">
              {t("performance.capoBadge", { n: block.capo })}
            </span>
          ) : null}
          <CarreTonalite k={block.songKey} langue={block.language === "zh" ? "zh" : "fr"} plein={!!block.setlistKey} />
          {block.setlistKey && (
            <span className="text-xs font-semibold text-muted-foreground">
              {t("performance.personalKey", { key: block.setlistKey })}
            </span>
          )}
        </div>
      </div>
      {strip}
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────
// Pages en une et en deux colonnes (`PerfPage`) : src/lib/performance/columns.ts.

// Sections uniques et Ordre joué : place du rappel de structure (pastille de 30 px, nuance de
// 12 px dessous, 8 px de marge) en haut des pages 2 et suivantes d'un chant (D11, RS-B).
const RAPPEL_RESERVE = 50;
/** Téléphone couché : largeurs où les sections se mesurent en colonne (le vers le plus long d'une colonne y tient plus ou
 *  moins sur une rangée) ; une de plus sous 760 px. */
const LARGEURS_SUITE = [1, 0.9, 0.8];
const LARGEURS_SUITE_ETROIT = [1, 0.9, 0.8, 0.7];
/** « (suite) » au-dessus des vers de la colonne de droite, où le nom de la section n'est pas écrit : 16 px et 4 de marge. */
const HAUTEUR_SUITE = 20;
/** Téléphone couché : les blocs mesurés en colonne, à chaque largeur où une page peut se poser avant d'être réduite. Mémoïsé :
 *  tourner une page ou déplacer la loupe ne re-rend pas ces copies de toute la setlist. */
const CopiesSuite = memo(function CopiesSuite({ refs, largeurs, blocks, caches, lectures, fontScale, paddingGauche, paddingDroit, ...rendu }: {
  refs: React.RefObject<Record<number, (HTMLDivElement | null)[]>>;
  largeurs: number[];
  blocks: PerformanceBlock[];
  caches: Set<number>;
  lectures?: Record<string, Lecture>;
  fontScale: number;
  paddingGauche: string;
  paddingDroit: string;
} & Pick<React.ComponentProps<typeof BlockRenderer>, "showChordsGlobal" | "showTransitions" | "hideLyrics" | "disposition" | "showPinyinGlobal" | "reserverConflit">) {
  return largeurs.map((largeur) => (
    <div key={largeur} className="absolute top-0 left-0" data-bord-coupure data-colonnes-suite style={{ width: `calc(100% / ${fontScale})`, paddingLeft: paddingGauche, paddingRight: paddingDroit, ...MARGES_COLONNE }}>
      <div style={{ width: `calc(${50 / largeur}% - 1rem)` }}>
        <ConteneurCoupure mesure>
          {blocks.map((block, i) => (
            <div key={block.uid} ref={(el) => { (refs.current[largeur] ??= [])[i] = el; }}>
              {block.kind !== "song-header" && block.kind !== "jianpu-sheet" && !caches.has(i) && (
                <BlockRenderer block={block} marques={block.kind === "section" ? lectures?.[block.songSlug ?? ""]?.marques : undefined} {...rendu} />
              )}
            </div>
          ))}
        </ConteneurCoupure>
      </div>
    </div>
  ));
});
/** La page hors de la mise en page : toujours le même tableau, pour ne pas relancer ce qui en dépend. */
const SANS_INDICE: number[] = [];
/** Rappel de structure d'une page 2 ou suivante (Sections uniques) : titre du chant
 *  en tête dès 640 px, puis les pastilles (toute la structure, à toutes les tailles). */
function RappelRangee({ titre, steps, retouches, pleines, rappel, cle }: { titre?: string; steps: SectionOccurrence[]; retouches?: SongHeaderBlock["retouches"]; pleines: ReadonlySet<string>; rappel: "joue" | "unique"; cle?: React.ReactNode }) {
  // A12, CI-22 : barre escamotée, la rangée porte aussi le carré de tonalité (`cle`) à droite ; titre, structure et
  // carré sur une seule ligne, centrés, le titre visible à toutes les tailles.
  return (
    <div className="flex items-start gap-3">
      {titre && (
        // Sur une ligne, c'est le titre qui cède la place (tronqué, au moins 5 em), puis la structure passe à la ligne.
        <span data-rappel-titre className={`${cle ? "block min-w-[5em] shrink-[8] leading-[26px] sm:leading-[30px]" : "hidden shrink-0 leading-[30px] sm:block"} max-w-[16rem] truncate text-[13px] font-semibold text-muted-foreground`}>
          {titre}
        </span>
      )}
      <StructureStrip className={cle ? "min-w-0 shrink" : "min-w-0 flex-1"} steps={steps} retouches={retouches} compacte pleines={pleines} rappel={rappel} />
      {/* Centré sur la première ligne de la rangée (la hauteur des ronds : 26 px, 30 dès 640 px), même si la structure
          passe à la ligne ; le titre a la même hauteur de ligne. */}
      {cle && <div className="ml-auto flex h-[26px] shrink-0 items-center sm:h-[30px]">{cle}</div>}
    </div>
  );
}
// Aperçu de la page suivante (lot L6), retiré le 13/11/2026 sur demande de Timothée. Sa bande (tablette portrait,
// ≤ 25 % de la hauteur) réduisait la page de 96 px : la pagination « avec bande » est refaite pour relire les traits
// posés alors (clé « ap »), jamais effacés.
const APERCU_H = 96;
const APERCU_PART_MAX = 0.25;



// ─── Main component ───────────────────────────────────────────────────────────

/** Un réglage oui/non retenu sur l'appareil (et sur le compte par reglagesCompte.ts) ; `defaut` sans valeur retenue. */
function lireRetenu(cle: string, defaut: boolean): boolean {
  try { const v = localStorage.getItem(cle); return v === null ? defaut : v === "1"; } catch { return defaut; }
}
function ecrireRetenu(cle: string, v: boolean) {
  try { localStorage.setItem(cle, v ? "1" : "0"); } catch { /* stockage indisponible : réglage pour la séance */ }
}

// Presets de rôle : raccourcis vers une combinaison accords/paroles, plus l'ordre et la disposition posés au
// choix du rôle (null = rien d'imposé). Rôle retenu par compte (roleCompte.ts). Les interrupteurs Accords et Paroles
// ne changent que ce qu'ils nomment : l'instrument reste, et le capo du guitariste avec lui (F2 n° 1 et 2, 17/12/2026).
const ROLE_PRESETS: Record<RolePreset, { chords: boolean; hideLyrics: boolean; ordre: PartitionLayout | null; disposition: Disposition | null }> = {
  pianiste: { chords: true, hideLyrics: false, ordre: "played", disposition: "classique" },
  guitariste: { chords: true, hideLyrics: false, ordre: "played", disposition: "classique" },
  batteur: { chords: false, hideLyrics: true, ordre: "structure", disposition: null },
};

interface PerformanceModeProps {
  /** Compte connecté (null hors connexion) : le rôle et la taille annotée sont retenus par compte. */
  uid: string | null;
  items: SetlistItem[];
  contents: Record<string, SongContent>;
  /** Accords changés sur la page setlist juste avant (absent sinon) : ils
   *  l'emportent sur le rôle mémorisé, qui est alors désélectionné. */
  initialShowChords?: boolean;
  setlistId: string;
  setlistTitle: string;
  /** Date de la setlist (AAAA-MM-JJ), affichée en tête du menu Setlist ; absente = pas de date. */
  setlistDate?: string;
  /** Affichage (D15) : la préférence `partition-layout`, tenue par la page
   *  setlist pour que son menu Affichage soit à jour en sortant du mode. */
  affichage: PartitionLayout;
  onAffichageChange: (v: PartitionLayout) => void;
  /** Préférence « Partition 简谱 » de l'appareil : l'état de la page setlist,
   *  pour que son menu soit à jour en sortant du mode louange. */
  jianpuPref: JianpuPref;
  onJianpuPrefChange: (v: JianpuPref) => void;
  /** La setlist vient de la copie hors ligne : « Annoter » est masqué et rien ne s'enregistre. */
  horsLigne?: boolean;
  /** Lot RP : rôle d'après le planning pour le service de cette setlist ; proposé, jamais appliqué seul. */
  rolePlanning?: RolePreset | null;
  /** Ouverture sur le chant de cet item (sa `position`, celle de son en-tête), une seule fois ; absent ou sans en-tête : page 0. */
  chantInitial?: number;
  /** App Musiciens : reçoit la `position` du chant lu à chaque changement de chant. */
  onChantCourant?: (position: number) => void;
  /** App Musiciens (docs/spec-app-musiciens.md) : le lecteur est l'écran racine, ses barres sont les trois îlots.
   *  `chantSeul` : un chant joué seul, hors setlist (D12). */
  app?: { chantSeul?: boolean; vue?: RolePreset; vueDuPlanning?: boolean };
  /** App Musiciens, menu du chant, « Ma version » : ouvre la feuille de ma structure de ce chant (absent : pas d'entrée). */
  onMaVersion?: (slug: string) => void;
  /** Ma partition (docs/spec-ma-partition.md) : quelle partition se lit, par chant ; sert aux signes et à la rubrique « Partition » de « Je joue ». */
  lectures?: Record<string, Lecture>;
  onChoisirLecture?: (slug: string, valeur: string) => void;
  /** Lot BC : le Crayon retouche aussi les accords et les paroles, dans ma partition (outils Accord et Paroles de sa
   *  barre). Absent : la barre n'a pas ces outils. */
  retouche?: RetoucheLecteur;
  /** GCC Louange (lot BC, BC-3) : « Partager ma partition… » d'Options › Version lue ; la page ouvre la feuille de partage. */
  onPartager?: (slug: string) => void;
  /** « Changer pour toute l'équipe » (armure) : la tonalité de la setlist change pour ce chant ; absent = pas de bouton (seuls les éditeurs l'ont). */
  onChangerEquipe?: (slug: string, k: string, position?: number) => void;
  /** Traits accrochés au texte, par chant : les miens, et ceux de la partition partagée que je lis (si son auteur les partage). */
  traits?: TraitsParChant;
  /** Mes traits d'un chant ont changé : à écrire dans ma partition (regroupé par le parent). */
  onTraitsChange?: (slug: string, traits: ElementTrait[], immediat?: boolean) => Promise<boolean> | void;
  /** Chants dont ma partition est lue : le Crayon n'est offert qu'alors (sinon l'écriture écraserait le document existant). */
  chantsCharges?: Record<string, boolean>;
  /** Chants dont la lecture de ma partition a échoué (relue seule) : le Crayon reste visible mais désactivé. */
  partitionsEnEchec?: string[];
  /** Change quand une écriture de traits échoue : l'écran revient à l'état enregistré. */
  echecTraits?: number;
  /** Change quand une ligne insérée ou supprimée a déplacé mes traits : les traits locaux et leur historique, posés sur
   *  les anciennes lignes, s'effacent. */
  traitsDeplaces?: number;
  /** Des traits n'ont pas pu s'écrire et attendent le retour du réseau (file locale) : la barre du Crayon dit « En attente ». */
  traitsEnAttente?: boolean;
  /** Setlist créée quand les annotations par page ne s'écrivaient plus : elle n'en a pas, rien à lire ni à annoncer. */
  sansAnciennesAnnotations?: boolean;
  /** Menu Setlist, « ‹ Toutes mes setlists » : lit les setlists à venir (appelée à l'ouverture du menu) ; absente = pas de ligne. */
  chargerToutesSetlists?: () => Promise<ListeSetlistsMenu>;
  /** Ouvre cette setlist en mode louange (la page change de setlist). */
  onOuvrirSetlist?: (id: string) => void;
  /** Menu Setlist, « Tous les chants » : ajoute le chant (après le chant en cours) ; faux si son contenu n'a pas pu être lu. */
  onJouerChant?: (slug: string, avecJianpu: boolean, positionCourante: number) => Promise<boolean>;
  /** Retire un chant ajouté (menu Setlist, « Retirer »). */
  onRetirerChant?: (slug: string) => void;
  /** Chants ajoutés : scan ou paroles, choisi à l'ajout (plus fort que la préférence). */
  choixScan?: Record<string, boolean>;
  onClose: () => void;
}

/** Lot BC (docs/spec-ma-version-gcc-louange.md) : une ligne touchée avec l'outil Accord ou Paroles du Crayon. `position` :
 *  celle de l'item du chant ; `unique` : chaque section n'est montrée qu'une fois (le passage se demande dans la feuille). */
export type LigneTouchee = { slug: string; position: number; sectionUid?: string; unique: boolean; cible: CibleCrayon; /** Tonalité des accords affichés (capo et modulation compris). */ cle: string };
export type RetoucheLecteur = {
  onLigne: (ou: LigneTouchee, ligne: ChordProLine) => void;
  /** Je lis la partition d'un autre : en garder une copie, qui devient la mienne (elle seule se retouche). */
  onGarderCopie: (slug: string) => void;
  /** BC-7b : les accords du calque 简谱 retouchés (outil Accord sur un scan), à écrire dans ma partition. */
  onJianpu?: (ou: { slug: string; position: number }, next: JianpuChords) => Promise<boolean> | undefined;
  /** BC-7c : régler le conflit `index` de ma partition de ce chant (« Garder la mienne » / « Prendre celle du chant »). */
  onConflit?: (slug: string, index: number, choix: "mienne" | "chant") => void;
  /** BC-8 : « Essayer dans Ma version » du volet Harmonie : l'idée se pose dans ma partition. */
  onEssayer?: (idee: IdeeEssayee) => void;
};

/** Hauteur / largeur de la page de scan d'un bloc 简谱 (C8, scan couché au téléphone). */
function rapportPage(b: PerformanceBlock | undefined): number | undefined {
  const p = b?.kind === "jianpu-sheet" ? b.entry.pages[b.pageIndex] : undefined;
  return p && p.w > 0 ? p.h / p.w : undefined;
}

/** Hors de l'app Musiciens, pas de panneau de gauche. */
const RIEN = () => {};

/** App Musiciens (D17) : C Chants, S Sections, L Setlists, O Outils, / Rechercher. */
const RACCOURCIS_APP: Record<string, BoutonIlot> = { c: "chants", s: "sections", l: "setlists", o: "outils", "/": "rechercher" };

/** Le bouton Affichage de la barre : le focus lui revient à la fermeture de la marge. */
const RETOUR_AFFICHAGE = { get current() { return document.querySelector<HTMLElement>('[data-menu-declencheur="affichage"]'); } };

/** Capos de l'appareil (chant → frettes) ; `null` : stockage illisible. */
function lireCapos(): Record<string, number> | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("perf-capos") ?? "{}");
    if (typeof raw !== "object" || raw === null) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "number" && v >= 1 && v <= 11));
  } catch { return null; }
}

export function PerformanceMode({
  uid,
  items,
  contents,
  initialShowChords,
  setlistId,
  setlistTitle,
  setlistDate,
  affichage,
  onAffichageChange,
  jianpuPref,
  onJianpuPrefChange,
  onJouerChant,
  onRetirerChant,
  choixScan,
  horsLigne = false,
  rolePlanning = null,
  chantInitial,
  onChantCourant,
  app,
  onMaVersion,
  lectures,
  onChoisirLecture,
  retouche,
  onPartager,
  onChangerEquipe,
  traits,
  onTraitsChange,
  chantsCharges,
  partitionsEnEchec,
  echecTraits = 0,
  traitsDeplaces = 0,
  traitsEnAttente = false,
  sansAnciennesAnnotations = false,
  chargerToutesSetlists,
  onOuvrirSetlist,
  onClose,
}: PerformanceModeProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [storedRole] = useState<RolePreset | null>(() => getRole(uid));
  // Rôle contredit par les accords choisis juste avant sur la page setlist :
  // désélectionné, et l'affichage reprend celui de la page (paroles comprises).
  // L'ordre n'y entre plus : un Batteur qui a choisi un autre ordre garde son rôle (accords et paroles affichés).
  const roleOverridden =
    storedRole !== null && initialShowChords !== undefined && ROLE_PRESETS[storedRole].chords !== initialShowChords;
  const batteurHorsPlan = storedRole === "batteur" && !roleOverridden && affichage !== "structure";
  const [rolePreset, setRolePreset] = useState<RolePreset | null>(roleOverridden ? null : storedRole);
  // Accords, Transitions et Annotations retenus comme Paroles (F2 n° 4, 17/12/2026), par compte ; les accords choisis sur
  // la page setlist juste avant l'emportent toujours. Sans valeur retenue : celle de l'instrument.
  const cleCompte = (cle: string) => (uid ? `${cle}-${uid}` : cle);
  const [showChords, setShowChordsEtat] = useState(() =>
    initialShowChords ?? (batteurHorsPlan ? lireRetenu(cleCompte("perf-show-chords-hors-plan"), true) : lireRetenu(cleCompte("perf-show-chords"), storedRole && !roleOverridden ? ROLE_PRESETS[storedRole].chords : true)),
  );
  const setShowChords = useCallback((v: boolean) => { setShowChordsEtat(v); ecrireRetenu(uid ? `perf-show-chords-${uid}` : "perf-show-chords", v); }, [uid]);
  const [showTransitions, setShowTransitionsEtat] = useState(() => lireRetenu(cleCompte("perf-show-transitions"), true));
  const setShowTransitions = useCallback((v: boolean) => { setShowTransitionsEtat(v); ecrireRetenu(uid ? `perf-show-transitions-${uid}` : "perf-show-transitions", v); }, [uid]);
  const [hideLyrics, setHideLyrics] = useState(() => {
    if (roleOverridden) return false;
    if (batteurHorsPlan) return lireRetenu(cleCompte("perf-hide-lyrics-hors-plan"), false);
    return lireRetenu("perf-hide-lyrics", rolePreset ? ROLE_PRESETS[rolePreset].hideLyrics : false);
  });
  // Disposition de la partition (cf. SectionView). Préférence par appareil
  // partagée avec la fiche chant et la vue setlist (dispositionPref).
  const [disposition, setDisposition] = useState<Disposition>(() => getDispositionPref());
  // Pinyin (chants zh) : masquable pour qui lit les caractères. Même
  // préférence que la vue setlist (pinyinPref). Défaut : affiché.
  const [showPinyin, setShowPinyin] = useState(() => getPinyinPref());
  const toggleShowPinyin = (v: boolean) => {
    setShowPinyin(v);
    setPinyinPref(v);
  };
  // Capo par chant (slug → frets), mémorisé sur l'appareil. Appliqué aux
  // accords uniquement quand le preset Guitariste est actif.
  const [capos, setCapos] = useState<Record<string, number>>(() => lireCapos() ?? {});
  // « Crayon » (ex-« Annoter ») : l'état garde son nom, il porte les traits accrochés au texte (MP-5).
  const [annotateMode, setAnnotateMode] = useState(false);
  // Lot BC : outil de retouche pris dans la barre du Crayon (Accord ou Paroles) ; `null` : on trace.
  const [outilRetouche, setOutilRetouche] = useState<CibleCrayon | null>(null);
  const [aideRetouche, setAideRetouche] = useState(false);
  const outilRetoucheRef = useRef(outilRetouche);
  useInsertionEffect(() => { outilRetoucheRef.current = outilRetouche; });
  const dernierOutilRetouche = useRef<CibleCrayon>("accord");
  const marquesDe = (b: PerformanceBlock) => (b.kind === "section" ? lectures?.[b.songSlug ?? ""]?.marques : undefined);
  // Loupe du mode annotation : grossissement (≠ taille du texte, ne re-pagine pas)
  // + déplacement. Possédée ici car elle agrandit aussi le texte (transform CSS).
  const [annotZoom, setAnnotZoom] = useState(1);
  const [annotPan, setAnnotPan] = useState({ x: 0, y: 0 });
  // Outils du Crayon (barre d'annotation) : la gomme est un interrupteur à part, le préréglage pris (AN-4) se garde dessous.
  // Préréglages lus par compte (à l'entrée en Crayon et au changement de compte), écrits à chaque réglage.
  const [prereglagesDe, setPrereglagesDe] = useState(() => ({ uid, liste: lirePrereglages(uid) }));
  if (prereglagesDe.uid !== uid) setPrereglagesDe({ uid, liste: lirePrereglages(uid) });
  const prereglages = prereglagesDe.liste;
  const [prereglageBrut, setPrereglageActif] = useState(0);
  const modifierPrereglage = (i: number, pr: Prereglage) => {
    const liste = prereglages.map((x, k) => (k === i ? pr : x));
    setPrereglagesDe({ uid, liste });
    ecrirePrereglages(uid, liste);
  };
  const [gommeCrayon, setGommeCrayon] = useState(false);
  // AN-5 : clé du signe pris dans « Texte, tampons et formes » (`tampons.ts`) ; un préréglage ou la gomme le quitte.
  const [signeCle, setSigneCle] = useState<string | null>(null);
  const [tailleGomme, setTailleGomme] = useState(1);
  // Barre visible à la toute première ouverture du mode sur l'appareil, masquée ensuite (drapeau posé par l'effet ci-dessous).
  const [showChrome, setShowChrome] = useState(() => !barreDejaVue());
  // FS-B : un seul menu ouvert à la fois ; lu par les trois gardes (toucher, clavier, Échap). `popoverRef` : la valeur
  // à jour pour les gestionnaires de pointeur, qui ne se recréent pas à chaque rendu.
  const [popoverOuvert, setPopoverOuvert] = useState<MenuId | null>(null);
  const popoverRef = useRef<MenuId | null>(null);
  useInsertionEffect(() => { popoverRef.current = popoverOuvert; });
  // Le menu était ouvert au pointerdown en cours : le pointerup qui suit ne tourne pas la page et ne bascule pas la barre.
  // On garde l'évènement (`t` = horodatage du pointerdown) : le pointerdown suivant, menu fermé, remet le drapeau à zéro,
  // il n'avale donc qu'UN toucher (un pointerdown sans pointerup, ou un pointerup du stylet, ne le laisse pas collé).
  const menuAuToucher = useRef<{ t: number } | null>(null);
  const basculerMenu = useCallback((id: MenuId) => setPopoverOuvert((cur) => (cur === id ? null : id)), []);
  const fermerMenu = useCallback((id: MenuId) => setPopoverOuvert((cur) => (cur === id ? null : cur)), []);
  // R3 (21/11/2026) : la page derrière ne défile pas tant que le mode louange est monté.
  // App Musiciens : la coquille s'en charge (deux lecteurs sont montés le temps d'un changement de chant).
  const coquille = useCoquille();
  const couche = useCouche();
  const pastilles = usePlacePastilles();
  const dansCoquille = !!coquille;
  useEffect(() => {
    if (dansCoquille) return;
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = avant; };
  }, [dansCoquille]);
  // Un toucher hors du menu le ferme, y compris sur les barres (qui arrêtent la propagation et cachent le toucher à Radix,
  // écouté plus haut dans le document) : écoute en capture. Sur la page, il est marqué pour que son pointerup ne tourne rien.
  useEffect(() => {
    if (popoverOuvert === null) return;
    const hors = (e: PointerEvent) => {
      const cible = e.target instanceof Element ? e.target : null;
      if (e.pointerType === "pen") return;
      if (!cible || cible.closest("[data-menu-louange], [data-menu-declencheur], [data-vaul-overlay], [data-panneau-metronome], #marge-affichage")) return;
      // Marge en colonne : la racine reprendrait 320 px avant le pointerup ; c'est le bouton de la barre qui décide.
      if (popoverRef.current === "affichage" && cible.closest("[data-barre-haut]")) return;
      if (!cible.closest("[data-barre-haut], [data-barre-bas]")) menuAuToucher.current = { t: e.timeStamp };
      // La rangée de points (CurseurPage) change de page au pointerdown : menu ouvert, ce toucher ferme seulement le menu.
      if (cible.closest("[data-curseur-page]")) {
        e.stopPropagation();
        e.preventDefault();
      }
      setPopoverOuvert(null);
    };
    document.addEventListener("pointerdown", hors, true);
    return () => document.removeEventListener("pointerdown", hors, true);
  }, [popoverOuvert]);
  // Raccourcis clavier du menu Outils : sur ordinateur (pointeur précis) ou dès qu'une touche a été frappée dans le mode.
  const [clavierVu, setClavierVu] = useState(false);
  useEffect(() => {
    // Une touche de navigation ou un caractère : ni Échap, ni une touche de modification seule.
    const vu = (e: KeyboardEvent) => {
      // Un champ : c'est sans doute le clavier de l'écran (tempo saisi au téléphone), qui n'a pas de raccourcis (D2).
      if (e.target instanceof HTMLInputElement && e.target.type !== "range") return;
      const navigation = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key);
      if (!navigation && e.key.length !== 1) return;
      setClavierVu(true);
      window.removeEventListener("keydown", vu);
    };
    window.addEventListener("keydown", vu);
    return () => window.removeEventListener("keydown", vu);
  }, []);
  const [pointeurFin] = useState(() => {
    try { return window.matchMedia("(pointer: fine)").matches; } catch { return false; }
  });
  // Couleur des icônes (FS-A) : le choix de l'appareil, corrigé pour garder 4,5:1 contre le fond de la barre.
  const [couleurChoix, setCouleurChoix] = useState(() => getCouleurIcones(uid));
  const [cercleOuvert, setCercleOuvert] = useState(false);
  // Pastille cochée de la palette : « autre » quand le cercle est ouvert ou que la couleur n'est pas une teinte prête.
  const teinteChoisie = cercleOuvert ? "autre" : TEINTES.find((c) => c.hex === couleurChoix)?.id ?? "autre";
  const choisirCouleur = useCallback((hex: string) => {
    setCouleurChoix(hex);
    setCouleurIcones(uid, hex);
  }, [uid]);
  const [layout, setLayout] = useState<PerfPage[]>([]);
  // Nombre de paginations publiées (attribut de test : tourner la page ne doit pas la relancer).
  const [passesPagination, setPassesPagination] = useState(0);
  // Pagination d'avant le rappel refait (lot RS-C) : retrouve les annotations sous leurs anciennes clés.
  const [layoutAncien, setLayoutAncien] = useState<PerfPage[]>([]);
  // Téléphone couché : les pages qu'il y aurait sans les deux colonnes qui se suivent (vide ailleurs).
  const [layoutSansSuite, setLayoutSansSuite] = useState<PerfPage[]>([]);
  // A7 (docs/spec-corrections-interface.md) : place gardée en haut des pages 2 et suivantes d'un chant (px à l'échelle 1)
  // pour que la barre du haut, posée sur la page, ne cache ni le rappel ni la première section. La page 1 n'en a pas
  // besoin : son en-tête porte sous la barre le titre, masqué barre ouverte.
  const [reserveBarre, setReserveBarre] = useState(0);
  // Paginations qu'aurait eues la bande d'aperçu retirée (L6) : courante, puis d'avant le rappel (RS-C).
  const [layoutsBande, setLayoutsBande] = useState<{ courant: PerfPage[]; ancien: PerfPage[] } | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [remeasureKey, setRemeasureKey] = useState(0);
  // Même taille que la page du chant (fontScalePref).
  const [fontScale, setFontScale] = useState(() => getFontScalePref());
  // Métronome visuel (L4) : réglage par appareil, inactif par défaut ; tempo réglé par chant
  // relu du stockage à chaque rendu (`tempoTick` relance le rendu après une écriture).
  const [metronome, setMetronomeState] = useState(() => getMetronomePref());
  const setMetronome = (v: boolean) => { compter("cmd.louange.metronome"); setMetronomeState(v); setMetronomePref(v); };
  const [metroMarche, setMetroMarche] = useState(false);
  const bandeH = metronome ? 36 : 0; // la bande des temps (MT-1) : la page descend de cette hauteur

  // ── Thème scène (indépendant du thème du site, mémorisé) ──
  const { stageTheme, setTheme } = useThemeScene();
  // App Musiciens (D7) : Sépia, un thème clair au fond crème, dans le lecteur seulement (`perf-sepia`).
  const [sepia, setSepiaEtat] = useState(() => { try { return !!app && localStorage.getItem("perf-sepia") === "1"; } catch { return false; } });
  const themeLecteur: ThemeLecteur = stageTheme === "dark" ? "sombre" : sepia ? "sepia" : "clair";
  // Bandeau de l'heure de l'app installée (C6) : le fond de la page suit le thème du lecteur (fondApp.ts).
  // Dans le site aussi, le temps du mode louange ; l'app le retire elle-même en sortant (GardeMusiciens).
  useEffect(() => { poserFondApp(themeLecteur); }, [themeLecteur]);
  useEffect(() => { if (!app) return retirerFondApp; }, [app]);
  const choisirTheme = (th: ThemeLecteur) => {
    compter("cmd.louange.themeScene");
    setTheme(th === "sombre" ? "dark" : "light");
    setSepiaEtat(th === "sepia");
    try { localStorage.setItem("perf-sepia", th === "sepia" ? "1" : "0"); } catch { /* stockage indisponible */ }
  };
  const [optionsApp, setOptionsApp] = useState(false);
  // App Musiciens (T6) : popover ouvert sous un bouton des îlots ; pages marquées du chant lu ; ajout à une setlist.
  const [menuApp, setMenuApp] = useState<"menuChant" | "rechercher" | "metronome" | null>(null);
  const [outilsApp, setOutilsApp] = useState(false);
  const [ongletMetro, setOngletMetro] = useState<OngletMetronome>(() => {
    try { return localStorage.getItem("musiciens-metro-onglet") === "diapason" ? "diapason" : "metronome"; } catch { return "metronome"; }
  });
  const choisirOngletMetro = (o: OngletMetronome) => { setOngletMetro(o); try { localStorage.setItem("musiciens-metro-onglet", o); } catch { /* stockage refusé */ } };
  const [marques, setMarques] = useState<{ slug: string; pages: number[] } | null>(null);
  const [ajoutApp, setAjoutApp] = useState<{ slug: string; etat: AjoutSetlist["etat"]; dedans: boolean } | null>(null);
  // La couleur affichée : le choix, corrigé pour garder 4,5:1 contre le fond. Posée sur la racine du mode et sur chaque menu (Portal).
  const couleursAccords = useCouleursAccords(uid, stageTheme, disposition);
  // Fond de la page : garde de lisibilité des traits (AN-4) et aperçu des préréglages.
  const fondTrait = stageTheme === "dark" ? FOND_SOMBRE : FOND_CLAIR;
  const couleurIcones = garderContraste(couleurChoix, fondTrait);
  // Dans les menus (popover, feuille du bas) la surface n'est pas le fond de la barre : la couleur y est corrigée contre elle.
  const couleurMenus = garderContraste(couleurChoix, stageTheme === "dark" ? SURFACE_MENU_SOMBRE : SURFACE_MENU_CLAIRE);

  const horsPlan = rolePreset === "batteur" && affichage !== "structure";
  const toggleHideLyrics = useCallback((v: boolean) => {
    setHideLyrics(v);
    try { localStorage.setItem("perf-hide-lyrics", v ? "1" : "0"); } catch { /* ignore */ }
  }, []);

  const changeDisposition = useCallback((d: Disposition) => {
    setDisposition(d);
    setDispositionPref(d);
  }, []);

  // Choisir ou retirer un rôle vaut réponse à la question de la première
  // ouverture : un appareil qui retire son rôle n'est pas réinterrogé.
  const clearRolePreset = useCallback(() => {
    setRolePreset(null);
    setRole(uid, null);
  }, [uid]);

  // Compté dans les gestes qui choisissent un rôle, pas dans applyRolePreset (que « Annuler » rappelle aussi).
  const compterRole = (id: RolePreset) => {
    compter("cmd.chant.jeJoue");
    if (id === "batteur") compter("cmd.louange.feuilleDeRoute");
  };
  /** Accords et Paroles réglés à la main : hors plan, le batteur a sa propre mémoire (celle du rôle est « éteint »). */
  const reglerAccords = (v: boolean) => { setShowChords(v); if (horsPlan) ecrireRetenu(uid ? `perf-show-chords-hors-plan-${uid}` : "perf-show-chords-hors-plan", v); };
  const reglerSansParoles = (v: boolean) => { toggleHideLyrics(v); if (horsPlan) ecrireRetenu(uid ? `perf-hide-lyrics-hors-plan-${uid}` : "perf-hide-lyrics-hors-plan", v); };
  const applyRolePreset = useCallback((id: RolePreset, auto = false) => {
    const p = ROLE_PRESETS[id];
    setShowChords(p.chords);
    toggleHideLyrics(p.hideLyrics);
    setRolePreset(id);
    // Un batteur qui lit « Tout le chant » voit tout, sauf ce qu'il éteint ensuite lui-même (n° 340).
    try { for (const c of ["perf-show-chords-hors-plan", "perf-hide-lyrics-hors-plan"]) localStorage.removeItem(uid ? `${c}-${uid}` : c); } catch { /* stockage refusé */ }
    // Ordre et disposition du rôle s'il en impose.
    if (p.ordre) onAffichageChange(p.ordre);
    else if (affichage === "structure") onAffichageChange("played");
    if (p.disposition) changeDisposition(p.disposition);
    setRole(uid, id, auto);
  }, [toggleHideLyrics, setShowChords, affichage, onAffichageChange, changeDisposition, uid]);

  // Lot RP : le rôle du planning à l'ouverture du mode, figé : un planning arrivé après n'ajoute pas l'étiquette de Je joue.
  const [rolePlanningOuverture] = useState<RolePreset | null>(rolePlanning);
  // Pastille « Planning : … » : proposée, puis acceptée (« Annuler » pendant 6 s), puis finie (croix, tour de page, délai).
  const [etatPastille, setEtatPastille] = useState<"propose" | "accepte" | "fini">("propose");
  const [avantPlanning, setAvantPlanning] = useState<{ role: RolePreset | null; affichage: PartitionLayout; disposition: Disposition; accords: boolean; sansParoles: boolean } | null>(null);
  const [pageDePastille, setPageDePastille] = useState<number | null>(null);
  const pastilleProposee =
    // Comparée au rôle retenu à l'ouverture (figé) : un choix fait ensuite dans Je joue ne la fait jamais surgir.
    etatPastille === "propose" && rolePlanning !== null && storedRole !== null && rolePreset === storedRole && !roleOverridden &&
    initialShowChords === undefined && rolePlanning !== storedRole && !horsLigne;
  // Première entrée : la question du rôle n'a jamais reçu de réponse (un « Aucun » en est une) et le planning
  // désigne un rôle : il s'applique à l'ouverture, avec une ligne « Réglé pour… / Changer » au lieu du popover.
  // Figé à l'ouverture, comme le rôle du planning ci-dessus.
  const [premiereEntree] = useState<RolePreset | null>(() =>
    !app && !roleDemande(uid) && initialShowChords === undefined && !horsLigne ? rolePlanning : null);
  const [ligneEntree, setLigneEntree] = useState(premiereEntree !== null);
  const ligneVisible = ligneEntree && !annotateMode && popoverOuvert === null;
  // Sous un menu ouvert, la pastille s'efface : un toucher ne doit pas à la fois fermer le menu et choisir un rôle.
  const pastilleVisible = (pastilleProposee || etatPastille === "accepte") && !annotateMode && popoverOuvert === null;
  useEffect(() => {
    // Le premier tour de page depuis son apparition la clôt (la ligne de première entrée aussi), même fait pendant qu'un menu ou l'annotation la cache.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- suivi de la page où la pastille est apparue : réglé quand la page tourne
    if (pageDePastille === null) { if (pastilleVisible || ligneVisible) setPageDePastille(currentPage); return; }
    if (currentPage !== pageDePastille) {
      if (etatPastille !== "fini") setEtatPastille("fini");
      if (ligneEntree) setLigneEntree(false);
    }
  }, [pastilleVisible, ligneVisible, ligneEntree, currentPage, pageDePastille, etatPastille]);
  useEffect(() => {
    if (etatPastille !== "accepte") return;
    const minuteur = setTimeout(() => setEtatPastille("fini"), 6000);
    return () => clearTimeout(minuteur);
  }, [etatPastille]);
  const accepterRolePlanning = () => {
    if (!rolePlanning) return;
    setAvantPlanning({ role: rolePreset, affichage, disposition, accords: showChords, sansParoles: hideLyrics });
    applyRolePreset(rolePlanning);
    compterRole(rolePlanning);
    setEtatPastille("accepte");
  };
  const annulerRolePlanning = () => {
    if (avantPlanning) {
      if (avantPlanning.role) applyRolePreset(avantPlanning.role);
      else clearRolePreset();
      // Sans comparer : rappeler le rôle d'avant vient de reposer son ordre, sa disposition, ses accords et ses paroles.
      onAffichageChange(avantPlanning.affichage);
      changeDisposition(avantPlanning.disposition);
      setShowChords(avantPlanning.accords);
      toggleHideLyrics(avantPlanning.sansParoles);
    }
    setEtatPastille("fini");
  };

  // Première ouverture de ce compte : « Je joue » s'ouvre seul avec la phrase d'accueil ; le rôle choisi (ou « Aucun »)
  // est retenu ensuite. Fermer sans répondre reporte la question à la prochaine ouverture.
  // App Musiciens : jamais de question, le lecteur s'ouvre sur la vue du musicien (ci-dessous).
  const [accueilRole, setAccueilRole] = useState(() => !app && !roleDemande(uid));

  // L'ouverture automatique ancre le popover sous son icône : la barre de titre doit être visible.
  useEffect(() => {
    // App Musiciens : jamais de question ni de pastille. La vue de l'instrument s'applique la première fois, ou quand
    // l'instrument a changé depuis (F2 n° 3, 17/12/2026 ; jusque-là, à chaque ouverture, règle du 11/12) ; sinon le
    // lecteur garde les choix retenus. Vue encore inconnue (profil ou planning en route) : l'effet suivant s'en charge.
    if (app) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- une fois, à l'ouverture
      setEtatPastille("fini");
      const source = app.vueDuPlanning ? "planning" : "profil";
      if (app.vue && !vueDejaAppliquee(uid, app.vue, source)) {
        applyRolePreset(app.vue, true);
        noterVueAppliquee(uid, app.vue, source);
      }
      return;
    }
    if (premiereEntree) {
      applyRolePreset(premiereEntree, true);
      compterRole(premiereEntree);
      setAccueilRole(false);
      return;
    }
    if (!accueilRole) return;
    setShowChrome(true);
    setPopoverOuvert("affichage");
    // Une seule fois, à l'ouverture du mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // App Musiciens : la vue du musicien arrive après l'ouverture quand le profil ou le planning arrive derrière (le compte
  // reconnu entre sans l'attendre, docs/spec-corrections-app-installee.md, A2). Elle s'applique si l'instrument a changé
  // (F2 n° 3). Un choix fait à la main dans « Je joue » ne la change pas, il reste.
  const vueApp = app?.vue;
  const sourceVue = app?.vueDuPlanning ? "planning" : "profil";
  // Elle refait la mise en page sous les yeux du musicien : pendant 3 s (la mesure se fait en plusieurs fois), il garde son
  // rang de page dans le chant. Le bloc lu, lui, a pu passer sur la page d'avant : le lecteur reculait.
  const vueTardive = useRef(0);
  const vueAppliquee = useRef(vueApp && `${sourceVue}:${vueApp}`);
  useEffect(() => {
    if (!vueApp || vueAppliquee.current === `${sourceVue}:${vueApp}`) return;
    vueAppliquee.current = `${sourceVue}:${vueApp}`;
    if (vueDejaAppliquee(uid, vueApp, sourceVue)) return;
    vueTardive.current = Date.now();
    noterVueAppliquee(uid, vueApp, sourceVue);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la vue arrivée après l'ouverture, appliquée une fois
    applyRolePreset(vueApp, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `applyRolePreset` est recréée à chaque rendu ; seule la vue compte
  }, [vueApp, sourceVue]);

  const capoActive = rolePreset === "guitariste";
  const jianpuPrefVu = jianpuPref;

  const setCapo = useCallback((slug: string, frets: number) => {
    compter("cmd.chant.capo");
    setCapos((prev) => {
      // Relu : le compte a pu poser les capos d'un autre appareil depuis l'ouverture du lecteur.
      const next = { ...(lireCapos() ?? prev) };
      if (frets <= 0) delete next[slug];
      else next[slug] = Math.min(frets, 11);
      try { localStorage.setItem("perf-capos", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  // Vue ossature : Structure seule, choisie dans « Ordre » seulement (F2 n° 6, 17/12/2026 : éteindre Accords puis
  // Paroles y passait sans prévenir, le chemin O7). Un chant par page, structure en colonnes adaptatives, texte réduit
  // au besoin pour tout faire tenir. Hors de cette vue, paroles et accords ne sont jamais éteints ensemble : le dernier
  // interrupteur éteint rallume l'autre (`poserAccords`, `poserParoles`), et un état ancien où les deux le sont montre
  // les accords.
  const structureMode = affichage === "structure";
  const affichageVu: PartitionLayout = affichage;
  const bandeau: Bandeau = affichageVu === "structure" ? "aucun" : affichageVu === "unique" ? "details" : "simple";
  // En vue ossature, ni paroles ni accords.
  const lyricsHidden = hideLyrics || structureMode;
  const chordsShown = (showChords || hideLyrics) && !structureMode;
  const poserAccords = (v: boolean) => {
    quitterStructureSeule();
    if (!v && lyricsHidden) reglerSansParoles(false);
    reglerAccords(v);
  };
  const poserParoles = (v: boolean) => {
    quitterStructureSeule();
    if (!v && !(showChords && !structureMode)) reglerAccords(true);
    reglerSansParoles(!v);
  };

  // Toucher Affichage garde le rôle. Quitter la vue ossature rend paroles et
  // accords : sinon le chemin d'O7 la ramènerait aussitôt.
  const changeAffichage = useCallback((v: PartitionLayout) => {
    if (v !== affichageVu) compter(`cmd.louange.affichage.${v}`);
    if (v !== "structure" && structureMode) {
      toggleHideLyrics(false);
      setShowChords(true);
    }
    onAffichageChange(v);
  }, [structureMode, toggleHideLyrics, setShowChords, onAffichageChange, affichageVu]);
  // « Accords » et « Masquer les paroles » portent sur le corps : les toucher
  // depuis Structure seule ramène l'ordre joué, comme le faisait « Accords »
  // pour le batteur avant l'Affichage.
  const quitterStructureSeule = () => {
    if (affichage === "structure") onAffichageChange("played");
  };

  // Deux colonnes (lot U5, docs/spec-deux-volets.md Q2–Q3) : sur tablette couchée
  // et sur ordinateur, si la largeur de mise en page le permet, hors vue structure.
  // Automatique ; l'interrupteur « 2 colonnes » est retenu par appareil
  // (`perf-two-columns` : "1", "0", absent = automatique).
  const [ecran, setEcran] = useState(lireEcran);
  const [twoColumnsPref, setTwoColumnsPref] = useState<string | null>(() => {
    try {
      return localStorage.getItem("perf-two-columns");
    } catch {
      return null;
    }
  });
  // Marge « Affichage » (RU-5) : en colonne (≥ 1 024 px) elle repousse la musique de 320 px à droite ; en dessous, la feuille recouvre
  // la page sans repaginer. La zone de lecture (mesure, pagination, deux colonnes) est l'écran moins la réserve de droite.
  const placeMarge = usePlace();
  const margeOuverte = popoverOuvert === "affichage";
  const reserveD = margeOuverte && placeMarge === "colonne" ? 320 : 0;
  // App Musiciens (D15) : un panneau de gauche (Chants, Sections, Setlists) est épinglé en paysage et à l'ordinateur ; il
  // pousse alors la page de 323 px. La coquille le tient (Coquille.tsx) : il reste en place d'un chant à l'autre.
  const panneauEpingle = !!coquille?.epingle;
  const panneauG = coquille?.panneau ?? null;
  const setPanneauG = coquille?.setPanneau ?? RIEN;
  const reserveG = panneauG && panneauEpingle ? LARGEUR_PANNEAU : 0;
  const reserveGRef = useRef(0);
  useInsertionEffect(() => { reserveGRef.current = reserveG; });
  const zoneL = ecran.largeur - reserveD - reserveG;
  const zoneH = ecran.hauteur;
  // App Musiciens : la zone de la pagination affichée. Un panneau s'épingle : la page garde sa largeur jusqu'à la nouvelle
  // pagination (quelques images), sinon ses colonnes se serrent un instant ; la copie de mesure, elle, a déjà la nouvelle.
  const [zonePubliee, setZonePubliee] = useState<{ ecran: number; zone: number } | null>(null);
  const zoneAttente = coquille && zonePubliee && zonePubliee.ecran === ecran.largeur && zonePubliee.zone !== zoneL ? zonePubliee.zone : null;
  // shortcut: deux colonnes repliées sous 960 px de zone (le seuil d'avant), pas sous 340 px par colonne comme la spec ; à reprendre si le 1 080 px marge ouverte le demande.
  // L'interrupteur de la marge se juge sur l'écran entier (il doit rester là marge ouverte) ; la mise en page, sur la zone qui reste.
  // Téléphone couché (docs/spec-louange-iphone-couche.md) : deux colonnes qui se suivent, même interrupteur.
  const twoColumnsAvailable = (ecran.telephoneCouche || twoColumnsPossible(ecran.grand, ecran.largeur, fontScale)) && !structureMode;
  const suiteColonnes = ecran.telephoneCouche && twoColumnsAvailable && twoColumnsPref !== "0";
  const largeursSuite = ecran.largeur < 760 ? LARGEURS_SUITE_ETROIT : LARGEURS_SUITE;
  const twoColumns = twoColumnsAvailable && twoColumnsPref !== "0" && twoColumnsPossible(ecran.grand, zoneL, fontScale);
  const [demiOn, setDemiOn] = useState(getDemiPagePref);
  const [demiPart, setDemiPartEtat] = useState(getDemiPart);
  // Demi-page en cours : la page lue est `currentPage`, le haut de l'écran montre déjà le début de la suivante.
  const [demi, setDemi] = useState(false);
  const demiSens = useRef<1 | -1>(1);
  const refDemiRappel = useRef<HTMLDivElement>(null);
  const refDemiRappelHaut = useRef<HTMLDivElement>(null);
  const [zonesDemi, setZonesDemi] = useState<{ haut: Array<[number, number, number, number]>; bas: Array<[number, number, number, number]>; decalage: number } | null>(null);
  const [rappelSuivantEcran, setRappelSuivantEcran] = useState(0);
  const refDemiCorps = useRef<HTMLDivElement>(null);
  // Là où la bande d'aperçu (retirée) s'affichait : ses anciennes clés « ap » se relisent.
  const apercuPlace = ecran.tabletteVerticale && !structureMode && APERCU_H * fontScale <= ecran.hauteur * APERCU_PART_MAX;
  const basculerDemi = () => {
    compter("cmd.louange.demiPage");
    const next = !demiOn;
    setDemiOn(next);
    setDemiPagePref(next);
    setDemi(false);
  };
  const toggleTwoColumns = useCallback(() => {
    const next = twoColumnsPref === "0" ? "1" : "0";
    setTwoColumnsPref(next);
    try { localStorage.setItem("perf-two-columns", next); } catch { /* ignore */ }
  }, [twoColumnsPref]);
  // Indices à plat par page (navigation, sommaire, clé d'annotations).
  const pages = useMemo(
    () => layout.map(indicesDePage),
    [layout],
  );

  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blockColRefs = useRef<(HTMLDivElement | null)[]>([]);
  /** Téléphone couché : les blocs de chaque copie de mesure en colonne, par largeur. */
  const blockSuiteRefs = useRef<Record<number, (HTMLDivElement | null)[]>>({});
  // Page lue et son premier bloc : ancre de la lecture quand la mise en page change.
  // Un indice ne survit pas à une reconstruction des blocs (changement
  // d'affichage) : l'ancre porte aussi l'identité du bloc (chant, occurrences)
  // et les blocs de la mise en page où elle a été prise.
  const readingRef = useRef<{ page: number; block: number | undefined; blocks?: PerformanceBlock[]; ancre?: AncreLecture | null; chant?: { position: number; rang: number } }>({
    page: 0,
    block: undefined,
  });
  const layoutBlocksRef = useRef<PerformanceBlock[] | null>(null);
  // Hauteur du rappel de chaque chant (Sections uniques, Ordre joué), mesurée en copie.
  const rappelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const measureInnerRef = useRef<HTMLDivElement | null>(null);
  // Hauteur des barres, pour qu'une page de scan tienne entre elles (K1).
  const barreHautRef = useRef<HTMLDivElement>(null);
  const barreBasRef = useRef<HTMLDivElement>(null);
  const [barres, setBarres] = useState({ haut: 0, bas: 0 });
  // Pastille « Ensuite » dans le flux (dimanche-11) : barre du bas affichée, si la barre (opaque) la couvre, elle
  // s'efface et la pastille flottante se pose au-dessus de la barre, comme avant ; barre escamotée, elle reste dans le flux.
  const refPastilleFlux = useRef<HTMLButtonElement>(null);
  const [pastilleCouverte, setPastilleCouverte] = useState(false);
  // Lot CV : les lignes affichées posent leur coupure après le contrôle de la pastille (effets des enfants) : on le refait.
  const [coupureEcran, setCoupureEcran] = useState(0);
  useLayoutEffect(() => {
    const haut = barreHautRef.current;
    const bas = barreBasRef.current;
    if (!haut || !bas) return;
    const mesurer = () => setBarres({ haut: haut.offsetHeight, bas: bas.offsetHeight });
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(haut, { box: "border-box" });
    ro.observe(bas, { box: "border-box" });
    return () => ro.disconnect();
    // Le Crayon remplace les barres (autres éléments, mêmes refs) : on les observe de nouveau.
  }, [annotateMode, ecran.largeur < 768]); // eslint-disable-line react-hooks/exhaustive-deps
  const tapStart = useRef<{ x: number; y: number; time: number; pastille?: boolean } | null>(null);

  // Annotations vectorielles de la page courante (toujours chargées, pas
  // seulement en mode annotation) + visibilité (œil dans les réglages)
  // Hauteur du rappel de la page affichée (px d'écran, marge comprise) : les traits
  // se replacent selon le rappel qu'il y avait à leur tracé (lot RS-C).
  const rappelRef = useRef<HTMLDivElement>(null);
  // null : la page n'a pas de rappel. Une hauteur négative est possible (barre escamotée au grand écran : la bande se
  // replie sans que le rappel grandisse) et dit quand même qu'il y a un rappel.
  const [rappelEcran, setRappelEcran] = useState<number | null>(null);
  const [showAnnotations, setShowAnnotationsEtat] = useState(() => lireRetenu(cleCompte("perf-show-annotations"), true));
  const setShowAnnotations = useCallback((v: boolean) => { setShowAnnotationsEtat(v); ecrireRetenu(uid ? `perf-show-annotations-${uid}` : "perf-show-annotations", v); }, [uid]);

  // Build flat block list (memoised — only changes when content changes)
  const jianpuManifest = useJianpuManifest();
  // Lot JP-B : lignes des scans certifiés et marges blanches, pour couper un scan en tranches (tant qu'ils ne
  // sont pas chargés, ou si un chant n'y figure pas : un scan par page d'écran, comme avant).
  const jianpuSystemes = useJianpuSystemes();
  const jianpuMarges = useJianpuMargesToutes();
  // Feuille de route allumée et menu Repères sur un scan certifié : début de chaque section (page, ligne).
  const jianpuSections = useJianpuSections();
  // Le réglage 简谱 n'apparaît que si un chant de la setlist a un scan.
  const hasJianpuSheets = useMemo(
    () => items.some((it) => it.songSlug && jianpuManifest?.[it.songSlug]),
    [items, jianpuManifest],
  );
  // Tonalités choisies sur la page du chant, pour cette setlist et cet appareil.
  const [personalKeys, setPersonalKeysState] = useState(() => getPersonalKeys(setlistId));
  const resetPersonalKey = useCallback((slug: string) => {
    setPersonalKey(setlistId, slug, null);
    setPersonalKeysState((prev) => {
      const next = { ...prev };
      delete next[slug];
      return next;
    });
  }, [setlistId]);

  const choisirCle = useCallback((slug: string, cle: string) => {
    setPersonalKey(setlistId, slug, cle);
    setPersonalKeysState((prev) => ({ ...prev, [slug]: cle }));
  }, [setlistId]);

  const blocks = useMemo(
    // always build with chords=true for stable UIDs (le capo et la tonalité ne
    // changent ni le nombre ni l'ordre des blocs : les UIDs restent stables)
    () => buildPerformanceBlocks(items, contents, true, capoActive ? capos : undefined, jianpuManifest, jianpuPrefVu, personalKeys, { affichage: affichageVu, choixScan }),
    [items, contents, capoActive, capos, jianpuManifest, jianpuPrefVu, personalKeys, affichageVu, choixScan],
  );

  // JV-5b : le nom d'une section ouvre le volet Harmonie par-dessus la page (réglage « Idées d'harmonie », un seul avec les pages, allumé par défaut ; accès comme la porte 2).
  const { peut: peutHarmonie } = useAccesHarmonie();
  const [reglageIdees, setReglageIdees] = useState(() => lireReglageIdees(uid));
  const ideesActives = reglageIdees && peutHarmonie;
  // Toucher un accord ouvre son panneau : réglage à part, allumé par défaut, avec ou sans accès Harmonie.
  const [accordsToucher, setAccordsToucher] = useState(() => lireAccordsToucher(uid));
  const reglageAccords = { on: accordsToucher, set: (v: boolean) => { ecrireAccordsToucher(uid, v); setAccordsToucher(v); } };
  const [voletHarmonie, setVoletHarmonie] = useState<VoletOuvert | null>(null);
  const icisDuLouange = useIcisDuLouange(blocks, contents, ideesActives && !annotateMode, setVoletHarmonie);
  // La fenêtre des idées d'harmonie se ferme comme un menu : un toucher dehors la ferme sans tourner la page (même drapeau).
  // La feuille du téléphone a son fond, que Radix écoute : rien à faire pour elle.
  const voletOuvert = voletHarmonie !== null;
  useEffect(() => {
    if (!voletOuvert) return;
    const hors = (e: PointerEvent) => {
      const cible = e.target instanceof Element ? e.target : null;
      if (e.pointerType === "pen" || !cible) return;
      if (cible.closest("[data-idees-harmonie], [data-accord-panneau], [data-vaul-overlay], [data-vaul-drawer], [data-menu-louange], [data-menu-declencheur]")) return;
      if (!cible.closest("[data-barre-haut], [data-barre-bas]")) menuAuToucher.current = { t: e.timeStamp };
      setVoletHarmonie(null);
    };
    document.addEventListener("pointerdown", hors, true);
    return () => document.removeEventListener("pointerdown", hors, true);
  }, [voletOuvert]);

  // AL-2 : un toucher hors du panneau d'accord le ferme (la bulle écoute après nous) sans tourner la page ni basculer la barre.
  useEffect(() => {
    const hors = (e: PointerEvent) => {
      const cible = e.target instanceof Element ? e.target : null;
      if (e.pointerType === "pen" || !cible || !document.querySelector("[data-accord-panneau]")) return;
      if (cible.closest("[data-accord-panneau], [data-vaul-overlay], [data-barre-haut], [data-barre-bas]")) return;
      menuAuToucher.current = { t: e.timeStamp };
    };
    document.addEventListener("pointerdown", hors, true);
    return () => document.removeEventListener("pointerdown", hors, true);
  }, []);

  const { repeatCount, repeatHidden } = useMemo(
    () => replisStructure(blocks, structureMode, showTransitions, t),
    [blocks, structureMode, showTransitions, t],
  );
  // Parcours du 13/11, constat 4 : accords non montrés (choriste, présidence, « Accords » éteint), une section sans
  // paroles ni note, nuance ou modulation (intro, interlude) n'a rien à montrer : ni rendue ni comptée en hauteur,
  // comme un passage replié, au lieu d'un cadre titré vide.
  const blocsCaches = useMemo(() => {
    if (structureMode) return repeatHidden;
    const caches = new Set(repeatHidden);
    blocks.forEach((b, i) => {
      if (b.kind !== "section" || (b.chordsEnabled && chordsShown) || b.note || b.keyChange) return;
      if (b.nuance && (b.nuance.tags.length > 0 || b.nuance.note)) return;
      if (!b.section.lines.some((l) => l.tokens.some((tk) => tk.type === "lyric" && tk.value.trim() !== ""))) caches.add(i);
    });
    return caches;
  }, [blocks, structureMode, repeatHidden, chordsShown]);

  // Vue structure (FS-D) : la transition qui suit une section (ou le groupe de passages repliés dont elle est la tête)
  // se rend dans sa ligne ; le tempo d'un chant vient de sa première section (l'en-tête ne le porte pas).
  const transitionApres = (i: number): string | undefined => {
    if (!showTransitions) return undefined;
    let j = i + 1;
    while (repeatHidden.has(j)) j++;
    const b = blocks[j];
    return b?.kind === "transition-intra" ? b.text : undefined;
  };
  const tempoDuChant = (i: number): number | undefined => {
    for (let j = i + 1; j < blocks.length && blocks[j].kind !== "song-header"; j++) {
      const b = blocks[j];
      if (b.kind === "section" && b.tempo) return b.tempo;
    }
    return undefined;
  };

  // Re-measure when a setting affecting heights changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- relance de la mesure après un réglage qui change les hauteurs : la mesure lit le DOM rendu
    setRemeasureKey((k) => k + 1);
  }, [showChords, showTransitions, hideLyrics, fontScale, disposition, showPinyin]);

  // Re-measure on viewport resize / orientation change
  useEffect(() => {
    const onResize = () => {
      setEcran(lireEcran());
      setRemeasureKey((k) => k + 1);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Lot CV : les lignes recalculent leur coupure après les polices, un changement de largeur ou de corps ;
  // la pagination lit des hauteurs qui en dépendent. Quand une coupure change, on remesure (regroupé à
  // l'image suivante ; sans boucle : une coupure ne change que si sa largeur, son corps ou son contenu ont changé).
  useEffect(() => {
    let raf = 0;
    const off = ecouterCoupure((mesure) => {
      // Une ligne affichée qui se coupe ne change pas la pagination, seulement la place de la pastille (plus bas).
      if (!mesure) {
        setCoupureEcran((n) => n + 1);
        return;
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setRemeasureKey((k) => k + 1));
    });
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);

  // Une police arrivée après la mesure (réseau lent ou muet) : on remesure. Crayon ouvert, à sa fermeture.
  useEffect(() => policeEnRetard(() => setRemeasureKey((k) => k + 1)), []);
  useEffect(() => (annotateMode ? retenirLaMiseEnPage() : undefined), [annotateMode]);

  // Measure block heights → compute pages
  useEffect(() => {
    let annule = false;
    const run = async () => {
      await policesPretes();
      // Lot CV-3 : les lignes posent leur coupure après les polices ; on attend qu'elle ne bouge plus (au plus 6
      // tours de deux images) avant de lire les hauteurs, pour ne publier qu'une pagination et une clé de page.
      for (let n = 0; n < 6; n++) {
        const v = versionCoupure();
        await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
        if (v === versionCoupure()) break;
      }
      if (annule) return;
      // Budget de hauteur en px CSS à l'échelle 1 (la mesure se fait hors
      // échelle) : hauteur visible ÷ fontScale, moins les paddings RÉELS du
      // conteneur de mesure (py-4 + safe areas), et une marge de sécurité pour
      // la marge haute du 1er bloc d'une page. Les paddings sont lus calculés
      // (px résolus) : fiable sur tout appareil, contrairement au parseFloat
      // d'une variable CSS env() dont la résolution dépend du navigateur.
      const safety = 24;
      const mcs = measureInnerRef.current ? getComputedStyle(measureInnerRef.current) : null;
      const padTop = mcs ? parseFloat(mcs.paddingTop) || 0 : 16;
      const padBottom = mcs ? parseFloat(mcs.paddingBottom) || 0 : 16;
      const viewportH = zoneH / fontScale - padTop - padBottom - safety;
      // Hauteur réellement occupée par chaque bloc, marges verticales comprises :
      // delta entre le haut du bloc et le haut du bloc suivant dans le flux.
      const flowHeights = (rects: (DOMRect | null)[]) =>
        rects.map((r, i) => {
          if (!r) return 0;
          const next = rects[i + 1];
          return next ? Math.max(0, next.top - r.top) : r.height;
        });
      const rects = blocks.map((_, i) => blockRefs.current[i]?.getBoundingClientRect() ?? null);
      const heights = flowHeights(rects);
      // Deux colonnes : hauteurs à la largeur d'une colonne (seconde copie de
      // mesure). Absente : une colonne.
      const colRects = twoColumns ? blocks.map((_, i) => blockColRefs.current[i]?.getBoundingClientRect() ?? null) : [];
      const heightsColumn = colRects.some(Boolean) ? flowHeights(colRects) : [];
      const kindOf = (i: number) => blocks[i]?.kind;
      // Sections uniques : la réserve de chaque chant est la hauteur de son
      // rappel (marge comprise), au moins la rangée de nuances (RAPPEL_RESERVE). Il passe à la
      // ligne quand le texte grossit (huit pastilles ≈ 249 px de large).
      const reserves = new Map<number, number>();
      if (affichageVu === "unique" || affichageVu === "played") {
        blocks.forEach((b, i) => {
          if (b.kind !== "song-header") return;
          const mesuree = rappelRefs.current[i]?.getBoundingClientRect().height ?? 0;
          reserves.set(i, Math.max(RAPPEL_RESERVE, Math.ceil(mesuree)));
        });
      }
      // A7 : la barre ouverte descend jusqu'à `barres.haut` (encoche comprise) ; la page commence à `padTop` (échelle 1).
      const barre = structureMode || !barres.haut ? 0 : Math.max(0, Math.ceil((barres.haut + bandeH + 8) / fontScale - padTop));
      if (barre > 0) blocks.forEach((b, i) => { if (b.kind === "song-header") reserves.set(i, (reserves.get(i) ?? 0) + barre); });
      const enteteDe = new Map<number, number>();
      let courant = -1;
      blocks.forEach((b, i) => {
        if (b.kind === "song-header") courant = i;
        enteteDe.set(i, courant);
      });
      // CL-1 (docs/spec-corrections-louange.md) : un scan 简谱 ne se découpe plus, chaque page de partition tient entière sur une page d'écran (rendu `fit` sans tranche).
      const ctxPagination = { blocks, heights, heightsColumn, viewportH, twoColumns, enteteDe, pastille: PASTILLE_SUIVANT_H };
      const niveaux: NiveauSuite[] = !suiteColonnes ? [] : largeursSuite.flatMap((largeur) => {
        const els = blocks.map((_, i) => blockSuiteRefs.current[largeur]?.[i] ?? null);
        if (!els.some(Boolean)) return [];
        const boites = els.map((el) => el?.getBoundingClientRect() ?? null);
        const hauteurs = flowHeights(boites);
        const coupes = new Map<number, Coupe[]>();
        blocks.forEach((b, i) => {
          const el = els[i];
          // Un conflit garde ses deux versions ensemble : pas de coupe dans sa section.
          if (b.kind !== "section" || !el || el.querySelector("[data-conflit-mention]")) return;
          const lignes: Parameters<typeof coupesDeSection>[0] = b.section.lines.map(() => null);
          for (const l of el.querySelectorAll<HTMLElement>("[data-trait-ligne]")) {
            const n = Number(l.dataset.traitLigne);
            const r = l.getBoundingClientRect();
            const seule = !b.section.lines[n]?.tokens.some((tk) => tk.type === "lyric" && tk.value.trim() !== "");
            lignes[n] = { haut: r.top - boites[i]!.top, bas: r.bottom - boites[i]!.top, seule, muette: seule && !(b.chordsEnabled && chordsShown) };
          }
          // Section sans paroles : chaque ligne d'accords se suffit.
          if (lignes.every((l) => !l || l.seule)) lignes.forEach((l) => { if (l) l.seule = false; });
          coupes.set(i, coupesDeSection(lignes, hauteurs[i], disposition === "reperes" || disposition === "scene" ? HAUTEUR_SUITE : 0));
        });
        return [{ largeur, heights: hauteurs, coupes }];
      });
      // Page 1 : la rangée de rappel remplace l'en-tête, sauf s'il dit ce qu'elle ne dit pas (capo, ma tonalité, chants
      // enchaînés, notes et transitions des Sections uniques).
      const tetesReduites = new Set(blocks.flatMap((b, i) =>
        b.kind === "song-header" && reserves.has(i) && b.steps?.length && !b.capo && !b.setlistKey && !b.fusionSongs?.length
          && !(affichageVu === "unique" && b.steps.some((st) => st.note || st.nuance || (showTransitions && st.transition))) ? [i] : []));
      const suite = niveaux.length ? { niveaux, tetesReduites } : null;
      let ancienne: PerfPage[] = [];
      let bande: { courant: PerfPage[]; ancien: PerfPage[] } | null = null;
      let computed: PerfPage[];
      let sansSuite: PerfPage[] = [];
      if (structureMode) {
        // Un chant par page : on regroupe l'en-tête et ses lignes, puis layoutFeuilleDeRoute.
        // Un chant joué sur son 简谱 n'a pas de section à mettre en ossature :
        // sa partition occupe la page, comme en mode normal.
        const groups: number[][] = [];
        blocks.forEach((b, i) => {
          if (b.kind === "song-header" || groups.length === 0) groups.push([]);
          groups[groups.length - 1].push(i);
        });
        computed = groups.flatMap((group) =>
          splitSheetPages(group, kindOf, (flow) => {
            const headerIdx = blocks[flow[0]].kind === "song-header" ? flow[0] : null;
            const body = headerIdx != null ? flow.slice(1) : flow;
            return layoutFeuilleDeRoute(headerIdx, body, heights, viewportH);
          }),
        );
      } else {
        computed = paginer(reserves, { ...ctxPagination, suite });
        // Téléphone couché : les pages d'avant, pour annoncer les annotations posées sur elles.
        if (suite) sansSuite = paginer(reserves, ctxPagination);
        // Lot RS-C : la pagination d'avant le rappel refait (Sections uniques : 32 px ; Ordre joué : rien),
        // pour retrouver les annotations posées sous les anciennes clés de page.
        const anciennes = new Map<number, number>();
        if (affichageVu === "unique") reserves.forEach((_, i) => anciennes.set(i, ANCIEN_RAPPEL));
        ancienne = paginer(anciennes, ctxPagination);
        if (apercuPlace) {
          const ctxBande = { ...ctxPagination, viewportH: viewportH - APERCU_H };
          bande = { courant: paginer(reserves, ctxBande), ancien: paginer(anciennes, ctxBande) };
        }
      }
      // Lot CV : une page dont une ligne n'est pas posée en une rangée (lue dans la copie de mesure, à la largeur
      // où la page est posée) a une autre composition qu'avant : sa clé de page porte « v2 ».
      const ligneCoupee = (i: number, colonne: boolean, largeur?: number) => {
        const el = (largeur ? blockSuiteRefs.current[largeur]?.[i] : colonne ? blockColRefs.current[i] : blockRefs.current[i]) ?? blockRefs.current[i];
        return !!el && Array.from(el.querySelectorAll("[data-coupe]")).some((n) => !(n.getAttribute("data-coupe") ?? "une").startsWith("une"));
      };
      const marquerCoupe = (p: PerfPage) => {
        const colonne = !!p.twoColumns && heightsColumn.length > 0;
        const coupe = !p.fit && indicesDePage(p).some((i) => ligneCoupee(i, colonne && i !== p.header, i !== p.header ? p.suite?.mesure : undefined));
        return coupe ? { ...p, coupe } : p;
      };
      computed = computed.map(marquerCoupe);
      if (bande) bande = { ...bande, courant: bande.courant.map(marquerCoupe) };
      layoutBlocksRef.current = blocks;
      setLayout(computed);
      setZonePubliee({ ecran: ecran.largeur, zone: zoneL });
      setLayoutAncien(ancienne);
      setLayoutSansSuite(sansSuite.map(marquerCoupe));
      setReserveBarre(barre);
      setLayoutsBande(bande);
      setPassesPagination((n) => n + 1);
      // La lecture reste à l'écran quand la mise en page change (« 2 colonnes »,
      // rotation, taille du texte) : la page qui contient le premier bloc de la
      // page lue. Une page tournée entre-temps n'est pas déplacée. Si les blocs
      // ont été reconstruits (changement d'affichage), l'indice ne désigne plus
      // le même bloc : on retrouve la section du même chant qui joue les mêmes
      // occurrences, sinon l'en-tête de ce chant.
      setCurrentPage((prev) => {
        const lue = readingRef.current;
        const garde = Date.now() - vueTardive.current < 3_000 && lue.page === prev && lue.chant
          ? pageDeRang(computed, blocks, lue.chant.position, lue.chant.rang) : null;
        return garde ?? pageAncree(computed, blocks, prev, lue);
      });
    };
    run();
    return () => {
      annule = true;
    };
  }, [blocks, remeasureKey, fontScale, structureMode, twoColumns, suiteColonnes, largeursSuite, showTransitions, chordsShown, disposition, affichageVu, apercuPlace, jianpuSystemes, jianpuMarges, barres.haut, barres.bas, ecran.largeur, ecran.hauteur, zoneL, zoneH, metronome, bandeH, ideesActives, reglageIdees, icisDuLouange, jianpuSections]);

  const contentAreaRef = useRef<HTMLDivElement>(null);
  const scaledBodyRef = useRef<HTMLDivElement>(null);

  const changeFontScale = useCallback((delta: number) => {
    setFontScale((s) => {
      const next = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, Math.round((s + delta) * 10) / 10));
      setFontScalePref(next);
      return next;
    });
  }, []);

  // L5 : applique une taille de texte précise (retour à la taille d'annotation d'un chant).
  const appliquerTaille = useCallback((v: number) => {
    setFontScale(v);
    setFontScalePref(v);
  }, []);

  // Wake lock
  useWakeLock();

  // Barre : pas de minuterie, elle reste jusqu'au toucher au centre (lot L1).
  const annotateModeRef = useRef(annotateMode);
  useInsertionEffect(() => { annotateModeRef.current = annotateMode; });

  useEffect(() => { marquerBarreVue(); }, []);

  // Entrée et sortie du mode annotation : la barre est visible. Rien au montage (barre masquée dès la 2ᵉ ouverture).
  const annotatePrec = useRef(annotateMode);
  useEffect(() => {
    if (annotatePrec.current === annotateMode) return;
    annotatePrec.current = annotateMode;
    setShowChrome(true);
  }, [annotateMode]);

  // Loupe : retour à 100 % à chaque changement de page et à l'entrée/sortie du
  // mode annotation (vue prévisible, on ne reste pas zoomé sur la page suivante).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loupe remise à 100 % au changement de page ou de mode
    setAnnotZoom(1);
    setAnnotPan({ x: 0, y: 0 });
  }, [currentPage, annotateMode]);

  // ── Annotation persistence ──────────────────────────────────────────────────

  const currentPageIndices = pages[currentPage] ?? SANS_INDICE;
  useEffect(() => {
    // `pages` répond aux blocs de la dernière mise en page, pas forcément à ceux
    // du rendu en cours (reconstruits avant que la pagination ne soit refaite).
    const lus = layoutBlocksRef.current;
    const block = pages[currentPage]?.[0];
    const tete = lus && block !== undefined ? lus.findLastIndex((b, i) => i <= block && b.kind === "song-header") : -1;
    const enTete = lus?.[tete];
    readingRef.current = {
      page: currentPage,
      block,
      blocks: lus ?? undefined,
      ancre: lus && block !== undefined ? ancreDeLecture(lus, block) : null,
      chant: enTete?.kind === "song-header" ? { position: enTete.position, rang: Math.max(0, currentPage - pages.findIndex((p) => p.includes(tete))) } : undefined,
    };
  }, [pages, currentPage]);
  // Sommaire : un en-tête de chant par entrée, avec sa page de départ
  const songEntries = useMemo(
    () => blocks.flatMap((b, i) => (b.kind === "song-header" ? [{ block: b, index: i }] : [])),
    [blocks],
  );
  // Ouverture sur un chant (« Mon prochain service ») : une fois, dès que la mise en page répond aux blocs en cours.
  // App Musiciens (D13, § 8 n° 14) : rouvert sur le chant où l'on s'était arrêté, le lecteur reprend aussi à sa page. Lue
  // une fois, avant que ce lecteur n'écrive la sienne.
  const [pageRetenue] = useState(() => (app ? lirePageDernier() : null));
  const chantInitialFait = useRef(false);
  useEffect(() => {
    const seul = !!app?.chantSeul && !!pageRetenue;
    if (chantInitialFait.current || (chantInitial == null && !seul) || !pages.length || layoutBlocksRef.current !== blocks) return;
    chantInitialFait.current = true;
    const rang = chantInitial == null ? 0 : songEntries.findIndex((e) => e.block.position === chantInitial);
    const entree = songEntries[rang];
    let page = entree ? pages.findIndex((p) => p.includes(entree.index)) : -1;
    if (entree && page >= 0 && pageRetenue?.cle === `${setlistId}|${entree.block.position}`) {
      // Pas plus loin que la dernière page de ce chant (la mise en page a pu changer depuis).
      const suivant = songEntries[rang + 1];
      const debutSuivant = suivant ? pages.findIndex((p) => p.includes(suivant.index)) : -1;
      const derniere = Math.max(page, debutSuivant < 0 ? pages.length - 1 : debutSuivant - 1);
      page = Math.min(page + pageRetenue.page, derniere);
    }
    // Ouverture sur un chant : une fois, quand la mise en page répond aux blocs.
    if (page > 0) setCurrentPage(page);
  }, [pages, blocks, songEntries, chantInitial, app, pageRetenue, setlistId]);
  const firstBlockIdx = currentPageIndices[0] ?? 0;
  const currentSongEntryIdx = songEntries.reduce(
    (acc, e, i) => (e.index <= firstBlockIdx ? i : acc),
    0,
  );
  const currentEntry = songEntries[currentSongEntryIdx];
  const nextEntry = songEntries[currentSongEntryIdx + 1];
  const positionLue = currentEntry?.block.position;
  useEffect(() => {
    if (positionLue != null && Number.isInteger(positionLue)) onChantCourant?.(positionLue);
    if (app && currentEntry?.block.songSlug) noterRecent(currentEntry.block.songSlug);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement au changement de chant
  }, [positionLue]);
  // App Musiciens : la page où l'on est dans ce chant, pour la reprise (ci-dessus). Écrite une fois le placement
  // d'ouverture fait : avant lui, la page 1 effacerait celle qu'on vient de lire.
  const pageDuChant = currentEntry ? pages.findIndex((p) => p.includes(currentEntry.index)) : -1;
  useEffect(() => {
    if (!app || positionLue == null || pageDuChant < 0 || currentPage < pageDuChant || !chantInitialFait.current && (chantInitial != null || (app.chantSeul && pageRetenue))) return;
    ecrirePageDernier({ cle: `${setlistId}|${positionLue}`, page: currentPage - pageDuChant });
  }, [app, positionLue, pageDuChant, currentPage, setlistId, chantInitial, pageRetenue]);
  // App Musiciens : la couche de ce chant prend l'écran quand sa page d'ouverture est prête : mise en page faite pour les
  // blocs en cours, scans lus s'il y en a, images de la page chargées. Au plus 2,5 s après la première pagination.
  const onPret = couche && !couche.active ? couche.onPret : undefined;
  const aPages = pages.length > 0;
  const avecScan = items.some((it) => it.songSlug && jianpuManifest?.[it.songSlug]);
  const scansLus = !!jianpuManifest && (!avecScan || (!!jianpuSystemes && !!jianpuMarges));
  useEffect(() => {
    if (!onPret || !aPages) return;
    const minuterie = setTimeout(onPret, 2500);
    return () => clearTimeout(minuterie);
  }, [onPret, aPages]);
  useEffect(() => {
    if (!onPret || !aPages || !scansLus || layoutBlocksRef.current !== blocks || (chantInitial != null && !chantInitialFait.current)) return;
    let vivant = true;
    // À l'image suivante : la page du chant demandé (`chantInitial`) est alors rendue.
    const image = requestAnimationFrame(() => {
      const images = Array.from(contentAreaRef.current?.querySelectorAll("img") ?? []).filter((i) => !i.complete);
      void Promise.all(images.map((i) => i.decode().catch(() => {}))).then(() => { if (vivant) onPret(); });
    });
    return () => { vivant = false; cancelAnimationFrame(image); };
  }, [onPret, aPages, scansLus, pages, blocks, chantInitial, currentPage]);
  // Capo du chant courant — une page ne chevauche jamais deux chants
  const currentCapo = capoActive ? capos[currentEntry?.block.songSlug ?? ""] ?? 0 : 0;
  const currentPersonalKey = currentEntry?.block.setlistKey ? currentEntry.block.songKey : "";
  // Les annotations sont liées à la mise en page (signatureAffichage) : une
  // page en Sections uniques a sa propre clé (O12).
  const layoutSig = signatureAffichage({
    showChords,
    showTransitions,
    hideLyrics,
    disposition,
    capo: currentCapo,
    personalKey: currentPersonalKey,
    fontScale,
    affichage: affichageVu,
  });
  // « x2 » seulement sur une page posée en deux colonnes : une page en une
  // colonne garde sa clé, et ses traits ne se mêlent pas à ceux d'une autre mise en page.
  // « j2 » sur une page de scan : le scan a bougé (L3-T2b, L3-T5a) et les traits sont en
  // coordonnées d'écran ; ceux d'avant ne s'y chargent plus plutôt que tomber à côté des
  // notes (gardés dans Firestore). « j3 » en paysage sur grand écran : la structure y passe
  // en colonne et le scan glisse à droite en grandissant (L3-T5b). À incrémenter si le scan
  // bouge encore.
  // « j4-<y0> » sur une tranche d'un scan certifié (lot JP-B) : deux tranches d'un même scan ont deux clés ;
  // un scan non certifié garde « j2 » / « j3 ». « j5-<y0> » sur une page en demi-lignes (lot JP-C, téléphone en portrait) :
  // la mise en page diffère, les traits d'une feuille en lignes entières ne se reposent pas dessus. « j6-<y0> » : deux colonnes
  // de demi-lignes (lot JV, JV-4, « 2 colonnes » allumé).
  // shortcut: CL-1 (docs/spec-corrections-louange.md) — découpe sans appelant, gardée tant que Timothée n'a pas vu la page entière
  const trancheCourante = layout[currentPage]?.fit ? layout[currentPage].tranche : undefined;
  const cleScan = layout[currentPage]?.fit ? (trancheCourante ? `${trancheCourante.demi ? (trancheCourante.demi.colonne2 !== undefined ? "j6" : "j5") : "j4"}-${trancheCourante.y0}` : ecran.grand ? "j3" : "j2") : "";
  // Scan certifié : le chant a ses lignes dans `systemes.json` pour cette page de partition (tête de feuille, demi-page).
  const scanCertifie = useCallback(
    (b: PerformanceBlock | undefined) => b?.kind === "jianpu-sheet" && (jianpuSystemes?.[b.songSlug]?.pages[b.pageIndex]?.lignes.length ?? 0) > 0,
    [jianpuSystemes],
  );
  // FS-E : la demi-page entre les pages `n` et `n + 1` (ni annotation, ni loupe) : deux pages de texte, ou (lot JP-B) deux
  // écrans successifs du MÊME scan 简谱 certifié (deux tranches, ou la dernière d'une page de scan et la première de la
  // suivante) ; un scan non certifié (page sans tranche) n'en a jamais, ni un texte suivi d'un scan.
  const demiPossible = useCallback(
    (n: number) => {
      const a = layout[n];
      const b = layout[n + 1];
      if (!demiOn || annotateMode || annotZoom !== 1 || !a || !b) return false;
      // Page en cours en deux colonnes qui se suivent : la demi-page la coupe dans la gouttière (la droite reste entière), ce
      // qui demande deux colonnes sans en-tête à la suivante. Sinon le haut de la droite, pas encore lu, serait caché.
      if (!a.fit && a.suite && a.cols.length > 1) return !b.fit && !!b.suite && b.cols.length > 1 && (b.header == null || !!b.suite.sansEntete);
      if (!a.fit && !b.fit) return true;
      if (!a.fit || !b.fit) return false;
      const ba = blocks[a.cols[0][0]];
      const bb = blocks[b.cols[0][0]];
      return ba?.kind === "jianpu-sheet" && bb?.kind === "jianpu-sheet" && scanCertifie(ba) && scanCertifie(bb) && ba.songSlug === bb.songSlug && ba.position === bb.position;
    },
    [demiOn, annotateMode, annotZoom, layout, blocks, scanCertifie],
  );
  const demiActif = demi && demiPossible(currentPage);
  // FS-D : en vue Structure, la clé sans « f2 » est celle d'avant la feuille de route (même page, mêmes réglages) : lue pour le seul bandeau.
  const cleAvantFeuille = affichageVu === "structure"
    ? computePageKey(blocks, currentPageIndices, `${layoutSig.slice(0, -SUFFIXE_FEUILLE.length)}${suffixeColonnes(layout[currentPage])}${cleScan}`)
    : null;
  const cleSansV2 = computePageKey(blocks, currentPageIndices, `${layoutSig}${suffixeColonnes(layout[currentPage])}${cleScan}`);
  // Lot CV : « v2 » seulement sur une page dont une ligne est coupée (la composition a changé). La clé sans « v2 »
  // est alors l'ancienne clé de composition : ses traits ne s'affichent pas ici, ils ne sont jamais supprimés.
  const pageV2 = !!layout[currentPage]?.coupe;
  const currentPageKey = pageV2
    ? computePageKey(blocks, currentPageIndices, `${layoutSig}${suffixeColonnes(layout[currentPage])}${cleScan}v2`)
    : cleSansV2;

  // Demi-page : clé qu'aurait la page suivante en page entière (même formule que `currentPageKey`).
  const demiSuivante = layout[currentPage + 1];
  const clePageSuivante = demiActif && demiSuivante
    ? computePageKey(blocks, pages[currentPage + 1] ?? [], `${layoutSig}${suffixeColonnes(demiSuivante)}${demiSuivante.fit ? (demiSuivante.tranche ? `${demiSuivante.tranche.demi ? (demiSuivante.tranche.demi.colonne2 !== undefined ? "j6" : "j5") : "j4"}-${demiSuivante.tranche.y0}` : ecran.grand ? "j3" : "j2") : ""}${demiSuivante.coupe ? "v2" : ""}`)
    : undefined;
  useLayoutEffect(() => {
    const el = demiActif ? refDemiRappelHaut.current : null;
    if (!el) { setRappelSuivantEcran((prev) => (prev === 0 ? prev : 0)); return; }
    const mesurer = () => {
      const h = (el.offsetHeight + (parseFloat(getComputedStyle(el).marginBottom) || 0)) * fontScale;
      setRappelSuivantEcran((prev) => (Math.abs(prev - h) < 0.5 ? prev : h));
    };
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, [demiActif, currentPage, fontScale, zonesDemi]);

  // Lot RS-C : le rappel plus haut déplace les fins de page (pages 2 et suivantes d'un chant). Une page dont la
  // composition a changé a une nouvelle clé : on garde la clé qu'aurait eue, dans l'ancienne pagination, la page
  // qui commence par la même section — l'annotation d'avant s'y retrouve.
  const cleAncienne = useMemo(() => {
    if (affichageVu !== "unique" && affichageVu !== "played") return null;
    const cur = layout[currentPage];
    // Téléphone couché en deux colonnes : les traits d'avant n'y sont plus à leur place (bandeau seulement, plus bas).
    if (!cur || cur.fit || cur.suite || !currentEntry || firstBlockIdx <= currentEntry.index) return null;
    const premiereSection = currentPageIndices.find((i) => blocks[i]?.kind === "section");
    if (premiereSection === undefined) return null;
    for (const p of layoutAncien) {
      const idx = indicesDePage(p);
      if (p.fit || idx.find((i) => blocks[i]?.kind === "section") !== premiereSection) continue;
      const cle = computePageKey(blocks, idx, `${layoutSig}${suffixeColonnes(p)}`);
      // Sur une page « v2 », la clé sans « v2 » est l'ancienne clé de composition (bandeau), pas une clé RS-C.
      return cle === currentPageKey || cle === cleSansV2 ? null : cle;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutAncien, layout, currentPage, blocks, layoutSig, affichageVu, currentPageKey, cleSansV2]);

  // Aperçu retiré (13/11/2026) : la page qui commence au même bloc dans la pagination avec bande a eu la clé « ap » ;
  // ses traits s'affichent (même haut de page, la page va seulement plus bas). Sinon, la même règle que RS-C dans la
  // pagination d'avant le rappel avec bande. Les pages avec bande qui recouvrent celle-ci sans commencer au même
  // bloc n'alimentent que le bandeau « ancienne composition ».
  const clesBande = useMemo(() => {
    const cur = layout[currentPage];
    if (!layoutsBande || !cur || cur.fit || (affichageVu !== "unique" && affichageVu !== "played")) return { lues: [] as string[], bandeau: [] as string[] };
    const idxDe = indicesDePage;
    const cleDe = (p: PerfPage, idx: number[], v2: boolean) => computePageKey(blocks, idx, `${layoutSig}${p.twoColumns ? "x2" : ""}ap${v2 && p.coupe ? "v2" : ""}`);
    const ici = new Set(currentPageIndices);
    // D'abord la page telle qu'elle est (mêmes sections), comme la demi-page (FS-E) le faisait.
    const lues: string[] = [computePageKey(blocks, currentPageIndices, `${layoutSig}${cur.twoColumns ? "x2" : ""}ap${cur.coupe ? "v2" : ""}`)];
    const bandeau: string[] = [];
    for (const p of layoutsBande.courant) {
      const idx = idxDe(p);
      if (p.fit || !idx.some((i) => ici.has(i))) continue;
      (idx[0] === currentPageIndices[0] ? lues : bandeau).push(cleDe(p, idx, true));
    }
    const premiereSection = currentPageIndices.find((i) => blocks[i]?.kind === "section");
    if (currentEntry && firstBlockIdx > currentEntry.index && premiereSection !== undefined) {
      const p = layoutsBande.ancien.find((q) => !q.fit && idxDe(q).find((i) => blocks[i]?.kind === "section") === premiereSection);
      if (p) lues.push(cleDe(p, idxDe(p), false));
    }
    return { lues: [...new Set(lues)], bandeau: bandeau.filter((c) => !lues.includes(c)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutsBande, layout, currentPage, blocks, layoutSig, affichageVu]);
  const clesAnciennes = useMemo(() => [...(cleAncienne ? [cleAncienne] : []), ...clesBande.lues], [cleAncienne, clesBande]);

  // L5 : chant de la page courante, et taille à laquelle il a été annoté sur cet appareil.
  const slugAnnote = currentEntry?.block.songSlug;
  const tailleAnnotee = slugAnnote ? getTailleAnnotee(uid, setlistId, slugAnnote) : null;
  const alerteAnnotations =
    !!user && !annotateMode && showAnnotations && tailleAnnotee !== null &&
    Math.round(tailleAnnotee * 100) !== Math.round(fontScale * 100);

  // Hauteur du rappel : mesure initiale, puis suivie par un ResizeObserver (chargement des polices, retour
  // à la ligne) sans forcer une mise en page à chaque rendu.
  const sansEntete = !!layout[currentPage]?.suite?.sansEntete;
  const rappelPresent = (affichageVu === "unique" || affichageVu === "played") && !!layout[currentPage] && !layout[currentPage].fit;
  useLayoutEffect(() => {
    // En demi-page, le rappel de la page en cours est celui de sa moitié basse : les traits restent à leur place.
    const el = rappelRef.current ?? (demiActif && rappelPresent ? refDemiRappel.current : null);
    if (!el) {
      setRappelEcran(null);
      return;
    }
    // La hauteur retenue est celle du rappel sous la barre (sens des traits enregistrés, lot RS-C). Barre escamotée
    // (A12, CI-22), la bande gardée se replie et le rappel prend le titre et la tonalité : il grandit sans que le contenu
    // descende d'autant. On mesure donc (bande + rappel) et on retire la bande que la page garde barre ouverte : sans
    // cela, une annotation de page sautait de la hauteur de la bande quand la barre s'escamotait (relevé le 17/12/2026).
    const bandePage = currentEntry && ((currentPageIndices[0] ?? -1) > currentEntry.index || sansEntete) ? reserveBarre : 0;
    const mesurer = () => {
      const avant = el.previousElementSibling;
      const bande = avant instanceof HTMLElement && avant.hasAttribute("data-reserve-barre") ? avant.offsetHeight : 0;
      const h = (bande + el.offsetHeight + (parseFloat(getComputedStyle(el).marginBottom) || 0) - bandePage) * fontScale;
      setRappelEcran((prev) => (prev !== null && Math.abs(prev - h) < 0.5 ? prev : h));
    };
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, [rappelPresent, currentPage, fontScale, currentPageKey, demiActif, currentEntry, currentPageIndices, sansEntete, reserveBarre]);
  // Ordre de lecture des traits (lot CV) : 1. la clé courante ; 2. si elle est vide, la clé de la pagination d'avant
  // le rappel (RS-C, ci-dessus) ; 3. sur une page « v2 » seulement, si rien n'a été trouvé, l'ancienne clé de
  // composition (la même sans « v2 »), lue pour le seul bandeau : ses traits ne s'affichent pas (ils ne sont plus à
  // leur place) et ne sont jamais supprimés. La clé RS-C n'est jamais l'ancienne clé de composition (écartée dans
  // `cleAncienne`).
  const anciennesCompositions = useMemo(() => {
    const l: string[] = [];
    if (cleAvantFeuille) l.push(cleAvantFeuille);
    if (pageV2) l.push(cleSansV2);
    // JP-B : une page de scan découpée en tranches (« j4-<y0> ») a eu, avant, la clé de la page entière (« j2 » / « j3 », sans « ap » : une page fit n'a pas d'aperçu).
    // shortcut: CL-1 (docs/spec-corrections-louange.md) — découpe sans appelant, gardée tant que Timothée n'a pas vu la page entière
    if (trancheCourante) l.push(computePageKey(blocks, currentPageIndices, `${layoutSig}${suffixeColonnes(layout[currentPage])}${ecran.grand ? "j3" : "j2"}`));
    l.push(...clesBande.bandeau);
    // Téléphone couché : les pages d'avant qui portaient une section de celle-ci, sous une autre clé.
    // En « x3 », s'y ajoutent leurs clés sans « v2 », celles d'avant le rappel (RS-C) et l'ancienne page d'en-tête seul.
    const enSuite = !!layout[currentPage]?.suite;
    const ici = new Set(currentPageIndices.filter((i) => enSuite || blocks[i]?.kind === "section"));
    for (const p of layoutSansSuite.length ? [...layoutSansSuite, ...(enSuite ? layoutAncien : [])] : []) {
      const idx = indicesDePage(p);
      if (p.fit || !idx.some((i) => ici.has(i))) continue;
      const nue = computePageKey(blocks, idx, `${layoutSig}${suffixeColonnes(p)}`);
      for (const cle of [p.coupe ? `${nue}v2` : nue, ...(enSuite ? [nue] : [])]) if (cle !== currentPageKey && !l.includes(cle)) l.push(cle);
    }
    return l;
  }, [cleAvantFeuille, pageV2, cleSansV2, trancheCourante, blocks, currentPageIndices, layoutSig, ecran.grand, layout, currentPage, clesBande, layoutSansSuite, layoutAncien, currentPageKey]);
  const { annotationsIndispo, annotations, annotationsSuivante, ancienneCompositionTraits, cleLue, viderAnciennes, autreEcran } = useAnnotationsPage({
    user: sansAnciennesAnnotations ? null : user, setlistId, currentPageKey, clesAnciennes, anciennesCompositions, rappelEcran, affichageVu, fontScale, clePageSuivante, rappelSuivantEcran,
  });
  // ── Traits accrochés au texte (MP-5, docs/spec-ma-partition.md, § Traits) ──
  // Mes traits écrits ici l'emportent sur ceux des props tant que le parent n'a pas fini d'enregistrer.
  const [miensLocaux, setMiensLocaux] = useState<Record<string, ElementTrait[]>>({});
  // Une entrée locale s'efface dès que les props apportent la même liste (écriture faite, plus bas), au changement de compte, après un échec d'écriture ou une ligne insérée.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- traits locaux effacés au changement de compte ou après un échec d'écriture
  useEffect(() => { setMiensLocaux({}); }, [uid, echecTraits, traitsDeplaces]);
  const traitsChants = useMemo<TraitsParChant>(() => {
    const out: TraitsParChant = {};
    for (const slug of new Set([...Object.keys(traits ?? {}), ...Object.keys(miensLocaux)])) {
      out[slug] = { miens: miensLocaux[slug] ?? traits?.[slug]?.miens ?? [], autres: traits?.[slug]?.autres ?? [] };
    }
    return out;
  }, [traits, miensLocaux]);
  // La loupe d'AO translate et agrandit le texte : les mesures sont ramenées à l'espace sans loupe.
  const loupe = useMemo(() => ({ zoom: annotateMode ? annotZoom : 1, pan: annotateMode ? annotPan : { x: 0, y: 0 } }), [annotateMode, annotZoom, annotPan]);
  const racineTexte = useCallback(() => contentAreaRef.current, []);
  const racineDemiHaut = useCallback(() => contentAreaRef.current?.querySelector<HTMLElement>("[data-demi-haut]") ?? null, []);
  const racineDemiBas = useCallback(() => contentAreaRef.current?.querySelector<HTMLElement>("[data-demi-bas]") ?? null, []);
  const projection = useTraitsAncres({ racine: racineTexte, traits: traitsChants, actif: !!user && !demiActif, loupe });
  const projectionHaut = useTraitsAncres({ racine: racineDemiHaut, traits: traitsChants, actif: !!user && demiActif, loupe });
  const projectionBas = useTraitsAncres({ racine: racineDemiBas, traits: traitsChants, actif: !!user && demiActif, loupe });
  const donnees = (strokes: Stroke[]): AnnotationData => ({ w: window.innerWidth, h: window.innerHeight, strokes });
  const tracesMiens = useMemo(() => projection.strokes.filter((st) => projection.origines.get(st)?.mien), [projection]);
  const tracesAutres = useMemo(() => projection.strokes.filter((st) => !projection.origines.get(st)?.mien), [projection]);
  /* eslint-disable react-hooks/exhaustive-deps -- la taille de la fenêtre se relit à chaque rendu */
  const donneesMiens = useMemo(() => donnees(tracesMiens), [tracesMiens, window.innerWidth, window.innerHeight]);
  const donneesAutres = useMemo(() => donnees(tracesAutres), [tracesAutres, window.innerWidth, window.innerHeight]);
  const donneesTout = useMemo(() => donnees(projection.strokes), [projection, window.innerWidth, window.innerHeight]);
  const donneesHaut = useMemo(() => donnees(projectionHaut.strokes), [projectionHaut, window.innerWidth, window.innerHeight]);
  const donneesBas = useMemo(() => donnees(projectionBas.strokes), [projectionBas, window.innerWidth, window.innerHeight]);
  /* eslint-enable react-hooks/exhaustive-deps */
  // Table tracé → traits qu'il représente : un tracé projeté, ou un tracé écran déjà ancré. L'annulation d'AO remet des
  // tracés d'avant (même identité d'objet) : leurs traits reviennent sans être ancrés une seconde fois.
  const tableTraits = useRef(new WeakMap<Stroke, { slug: string; trait: Trait | Signe }[]>());
  useEffect(() => {
    for (const [st, o] of projection.origines) tableTraits.current.set(st, [{ slug: o.slug, trait: o.trait }]);
  }, [projection]);
  const traitsChantsRef = useRef(traitsChants);
  const miensLocauxRef = useRef(miensLocaux);
  useInsertionEffect(() => { traitsChantsRef.current = traitsChants; miensLocauxRef.current = miensLocaux; });
  /** Le canvas du Crayon a changé : un tracé neuf s'ancre (découpé par ligne), un tracé projeté disparu (gomme, effacer
   *  tout, annuler) retire son trait, un tracé d'avant revenu (annuler) le remet. Les autres traits restent intacts. */
  const surTracesCrayon = (nouveau: AnnotationData) => {
    const racine = contentAreaRef.current;
    if (!racine) return;
    // Une section jouée plusieurs fois montre le même trait à chaque passage : il est retiré dès qu'un de ses passages
    // manque (gomme), pas quand l'annulation d'AO rend des tracés d'avant (autres objets, mêmes traits).
    const voulus: { slug: string; trait: Trait | Signe }[] = [];
    let neufs = 0;
    for (const st of nouveau.strokes) {
      let traits = tableTraits.current.get(st);
      if (!traits) {
        // Page sans ligne ni scan : rien où s'accrocher, le tracé se perd.
        traits = ancrerTrace(st, racine, loupe);
        tableTraits.current.set(st, traits);
        neufs++;
      }
      voulus.push(...traits);
    }
    const denombrer = (traits: (Trait | Signe)[]) => traits.reduce((m, tr) => m.set(tr, (m.get(tr) ?? 0) + 1), new Map<ElementTrait, number>());
    const presents = denombrer(tracesMiens.map((st) => projection.origines.get(st)!.trait));
    const restants = denombrer(voulus.map((v) => v.trait));
    const retires = new Set<ElementTrait>([...presents].filter(([tr, n]) => (restants.get(tr) ?? 0) < n).map(([tr]) => tr));
    const suivants: Record<string, ElementTrait[]> = {};
    const touches = new Set<string>();
    const actuels = traitsChantsRef.current;
    for (const slug of Object.keys(actuels)) {
      const gardes = actuels[slug].miens.filter((tr) => !retires.has(tr));
      if (gardes.length !== actuels[slug].miens.length) touches.add(slug);
      suivants[slug] = gardes;
    }
    for (const { slug, trait } of voulus) {
      if (!slug || retires.has(trait)) continue;
      suivants[slug] ??= [];
      if (!suivants[slug].includes(trait)) { suivants[slug].push(trait); touches.add(slug); }
    }
    if (!touches.size) return;
    if (neufs && user && !horsLigne) for (let k = 0; k < neufs; k++) compter("cmd.chant.annoter");
    // Une gomme qui glisse est une seule action par chant : un chant atteint plus tard dans le même geste est noté à son tour.
    const aNoter = gommeCrayon ? [...touches].filter((slug) => !gesteNote.current.has(slug)) : [...touches];
    if (aNoter.length) poserHistorique(noter(historiqueRef.current, Object.fromEntries(aNoter.map((slug) => [slug, actuels[slug]?.miens ?? []]))));
    for (const slug of touches) gesteNote.current.add(slug);
    setDernierSlugTrace([...touches][0]);
    appliquerTraits(Object.fromEntries([...touches].map((slug) => [slug, suivants[slug]])));
  };
  /** Un texte rouvert puis validé : son trait garde sa place (écrit dans la marge d'un autre écran, il y reste). */
  const modifierTexteCrayon = (origine: unknown, texte: string) => {
    const { slug, trait } = origine as { slug: string; trait: ElementTrait };
    const actuels = traitsChantsRef.current[slug]?.miens ?? [];
    if (!actuels.includes(trait)) return;
    poserHistorique(noter(historiqueRef.current, { [slug]: actuels }));
    setDernierSlugTrace(slug);
    appliquerTraits({ [slug]: texte ? actuels.map((tr) => (tr === trait ? { ...tr, texte } as ElementTrait : tr)) : actuels.filter((tr) => tr !== trait) });
  };
  // Annuler / Rétablir / Tout effacer (AN-3a) : un historique par chant (src/lib/annotations/historique.ts), gardé tant que le mode louange est ouvert.
  const confirmer = useConfirmer();
  const [historique, setHistorique] = useState<Historique>(historiqueVide);
  const historiqueRef = useRef(historique);
  const poserHistorique = (h: Historique) => { historiqueRef.current = h; setHistorique(h); };
  // Un échec d'écriture ou un autre compte efface mes traits locaux : leur historique part avec eux.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- historique remis à zéro avec les traits locaux
  useEffect(() => { historiqueRef.current = historiqueVide(); setHistorique(historiqueVide()); }, [uid, echecTraits, traitsDeplaces]);
  // Les props changent : une écriture est revenue, avec ce qu'un autre appareil avait fait (n° 204). Mes traits locaux se
  // reposent dessus, sinon le trait suivant effacerait les siens ; l'historique suit.
  const traitsVus = useRef(traits);
  useEffect(() => {
    const vus = traitsVus.current;
    traitsVus.current = traits;
    if (vus === traits) return;
    const locaux = miensLocauxRef.current;
    const reste = { ...locaux };
    const ailleurs: [string, ElementTrait[], ElementTrait[]][] = [];
    for (const [slug, { miens }] of Object.entries(traits ?? {})) {
      const avant = vus?.[slug]?.miens ?? [];
      const montres = locaux[slug] ?? avant;
      const suite = locaux[slug] ? reposerListe(avant, locaux[slug], miens) : miens;
      if (locaux[slug]) {
        if (memesTraits(suite, miens)) delete reste[slug];
        else reste[slug] = suite;
      }
      if (!memesTraits(montres, suite)) ailleurs.push([slug, montres, suite]);
    }
    if (ailleurs.length) setHistorique((h) => { const suivi = ailleurs.reduce((x, c) => suivreAilleurs(x, ...c), h); historiqueRef.current = suivi; return suivi; });
    if (Object.keys(locaux).length) setMiensLocaux(reste);
  }, [traits]);
  const [dernierSlugTrace, setDernierSlugTrace] = useState<string | null>(null);
  const gesteNote = useRef(new Set<string>());
  const appliquerTraits = (suivants: Record<string, ElementTrait[]>, immediat?: boolean) => {
    // Mis à jour tout de suite : deux ⌘Z avant le rendu suivant lisent le bon état.
    const avant = traitsChantsRef.current;
    traitsChantsRef.current = { ...avant, ...Object.fromEntries(Object.entries(suivants).map(([slug, l]) => [slug, { miens: l, autres: avant[slug]?.autres ?? [] }])) };
    miensLocauxRef.current = { ...miensLocauxRef.current, ...suivants };
    setMiensLocaux((m) => ({ ...m, ...suivants }));
    return Promise.all(Object.entries(suivants).map(async ([slug, l]) => (await onTraitsChange?.(slug, l, immediat)) !== false));
  };
  /** « Recopier dans ma partition » (MP-6) : les anciennes annotations de la page s'ajoutent à mes traits, ancrées à la première ligne ; l'ancien document part. */
  const recopieEnCours = useRef(false);
  const recopierAnciennes = async () => {
    const racine = contentAreaRef.current;
    if (recopieEnCours.current || !user || !racine || !annotations?.strokes.length || !cleLue || !onTraitsChange) return;
    const elements = ancrerSurPremiereLigne(annotations, racine, loupe);
    const slugs = [...new Set(elements.map((e) => e.slug))];
    // Ma partition pas encore lue : l'écriture écraserait le document existant (comme le Crayon).
    if (!slugs.length || slugs.some((slug) => chantsCharges?.[slug] === false)) return;
    recopieEnCours.current = true;
    // L'ancien document ne dit pas son chant : une autre page de la setlist, d'un autre chant aux mêmes sections, le lit
    // aussi. On prévient, et il reste (n° 255).
    const memeCle = computePageKey(blocks, currentPageIndices, "");
    const partagee = pages.some((idx, k) => k !== currentPage && computePageKey(blocks, idx, "") === memeCle && !idx.some((i) => { const b = blocks[i]; return !!b && "songSlug" in b && !!b.songSlug && slugs.includes(b.songSlug); }));
    if (partagee && !(await confirmer({ titre: t("performance.recopier"), texte: t("performance.recopierAutreChant"), action: t("performance.recopierAction") }))) {
      recopieEnCours.current = false;
      return;
    }
    // L'ancien document va partir : ni Annuler ni Rétablir ne doivent rendre un état d'avant la recopie, ces annotations y manquent.
    poserHistorique(oublier(historiqueRef.current, slugs));
    try {
      const ecrit = await appliquerTraits(Object.fromEntries(slugs.map((slug) => [slug, [...(traitsChantsRef.current[slug]?.miens ?? []), ...elements.filter((e) => e.slug === slug).map((e) => e.trait)]])), true);
      // Écriture refusée : rien n'est supprimé, l'ancien calque reste (le parent a dit l'échec).
      if (!ecrit.every(Boolean)) return;
      const cle = cleLue;
      viderAnciennes(cle);
      if (partagee) return;
      // shortcut: un échec de suppression se tait ; l'ancien calque reviendrait à la prochaine ouverture de la page (traits en double), à reprendre si on s'en plaint.
      deleteAnnotation(user.uid, setlistId, cle).catch(() => {});
    } finally {
      recopieEnCours.current = false;
    }
  };
  const peutChoisirLecture = !!onChoisirLecture && (lectures?.[slugAnnote ?? ""]?.options.length ?? 0) > 1;
  const peutRecopier = !!onTraitsChange && !!cleLue && showAnnotations && (annotations?.strokes.length ?? 0) > 0 && chantsCharges?.[slugAnnote ?? ""] !== false;
  const slugsPage = [...new Set(currentPageIndices.map((i) => { const b = blocks[i]; return b && "songSlug" in b ? b.songSlug : undefined; }).filter((x): x is string => !!x))];
  // Le chant visé : celui où l'on a tracé en dernier s'il est sur la page affichée (deux chants à l'écran), sinon celui de la page.
  const slugVise = dernierSlugTrace && slugsPage.includes(dernierSlugTrace) ? dernierSlugTrace : slugAnnote ?? slugsPage[0];
  // Les chants que le Crayon écrit sur cette page : celui de l'en-tête, ou ceux de l'enchaînement affichés.
  const slugsCrayon = slugAnnote ? [slugAnnote] : slugsPage;
  const defaireCrayon = (sens: "annuler" | "retablir") => {
    if (!slugVise) return;
    const miens = Object.fromEntries(Object.entries(traitsChantsRef.current).map(([slug, v]) => [slug, v.miens]));
    const r = (sens === "annuler" ? annulerHistorique : retablirHistorique)(historiqueRef.current, slugVise, miens);
    if (!r) return;
    poserHistorique(r.h);
    appliquerTraits(r.rendus);
  };
  const toutEffacer = async () => {
    const avecTraits = (slugs: string[]) => slugs.filter((slug) => (traitsChantsRef.current[slug]?.miens.filter((e) => estTrait(e) || estSigne(e)).length ?? 0) > 0);
    const vises = avecTraits(slugsPage);
    if (!vises.length) return;
    if (!(await confirmer({ titre: vises.length > 1 ? t("performance.tools.clearConfirmTitlePlusieurs", { nombre: vises.length }) : t("performance.tools.clearConfirmTitle"), texte: t("performance.tools.clearConfirmBody"), action: t("performance.tools.clearAll"), destructif: true }))) return;
    const concernes = avecTraits(slugsPage);
    if (!concernes.length) return;
    poserHistorique(noter(historiqueRef.current, Object.fromEntries(concernes.map((slug) => [slug, traitsChantsRef.current[slug].miens]))));
    setDernierSlugTrace(concernes[0]);
    // Tout effacer retire les traits, textes et tampons ; les éléments inconnus (d'une version plus récente) restent.
    appliquerTraits(Object.fromEntries(concernes.map((slug) => [slug, traitsChantsRef.current[slug].miens.filter((e) => !estTrait(e) && !estSigne(e))])));
  };
  // Loupe par les boutons de la barre (le pincer reste au canvas) : zoom autour du centre de l'écran.
  const zoomerPar = (delta: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, Math.round((annotZoom + delta * ZOOM_STEP) * 10) / 10));
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    setAnnotZoom(z);
    setAnnotPan(clampPan(z, { x: x - ((x - annotPan.x) / annotZoom) * z, y: y - ((y - annotPan.y) / annotZoom) * z }));
  };
  // Un seul bandeau : celui de la taille (il a un bouton qui règle le problème) passe avant.
  const alerteComposition = !!user && !annotateMode && showAnnotations && ancienneCompositionTraits && !alerteAnnotations;
  // S1 : l'ancienne annotation de la page vient d'un écran d'une autre taille. Dit barres affichées seulement : la
  // partition reste dégagée pendant qu'on joue (décision déléguée, 18/12).
  const alerteAutreEcran = !!user && !annotateMode && showAnnotations && showChrome && !alerteAnnotations && !alerteComposition ? autreEcran : null;

  // L5 : à l'entrée en annotation, la taille mémorisée du chant revient avant qu'on dessine.
  const surAjout = !!currentEntry && !Number.isInteger(currentEntry.block.position);
  const crayonPret = !surAjout && slugsCrayon.every((slug) => chantsCharges?.[slug] !== false);
  // Lecture de ma partition en échec : le Crayon se montre désactivé et dit pourquoi au toucher (stylet et appui long ne font rien).
  const crayonIndispo = !crayonPret && !surAjout && slugsCrayon.some((slug) => partitionsEnEchec?.includes(slug));
  // Un chant ajouté n'a pas de ma partition lue ici : ce n'est pas une lecture en route, même quand il partage la page.
  const ajoutSurPage = surAjout || songEntries.some((e) => !Number.isInteger(e.block.position) && slugsCrayon.includes(e.block.songSlug ?? ""));
  const etatTraits = ajoutSurPage || crayonIndispo ? "indisponible" : slugsCrayon.some((slug) => chantsCharges?.[slug] === false) ? "chargement" : traitsEnAttente ? "en-attente" : "enregistre";
  const basculerAnnotation = () => {
    setPopoverOuvert(null);
    // Annotations éteintes : ce qu'on trace disparaîtrait à « Terminé ».
    if (!annotateMode && !showAnnotations) setShowAnnotations(true);
    if (!annotateMode) { setPrereglagesDe({ uid, liste: lirePrereglages(uid) }); setPrereglageActif(0); setSigneCle(null); setGommeCrayon(false); }
    if (!annotateMode && slugAnnote) {
      const memo = getTailleAnnotee(uid, setlistId, slugAnnote);
      if (memo !== null && Math.round(memo * 100) !== Math.round(fontScale * 100)) appliquerTaille(memo);
    }
    setDemi(false);
    setEntreeStylet(false);
    setRangeeGardee(false);
    setContactInitial(null);
    setOutilRetouche(null);
    setAideRetouche(false);
    setAnnotateMode((v) => !v);
  };
  /** Lot BC : prendre Accord ou Paroles (les lignes deviennent touchables), ou revenir aux traits (`null`). La loupe
   *  revient à 100 % : sans le canvas, rien ne la déplacerait. */
  const prendreOutilRetouche = (o: CibleCrayon | null) => {
    if (o) { dernierOutilRetouche.current = o; setAnnotZoom(1); setAnnotPan({ x: 0, y: 0 }); }
    // BC-4 : la première fois sur cet appareil, une ligne dit ce que font Accord et Paroles.
    try {
      if (o && !localStorage.getItem(CLE_AIDE_RETOUCHE)) { localStorage.setItem(CLE_AIDE_RETOUCHE, "1"); setAideRetouche(true); }
    } catch { /* stockage refusé : pas d'aide */ }
    if (!o) setAideRetouche(false);
    // Le trait d'entrée du stylet est fait : le canvas, remonté au retour, ne doit pas le reprendre.
    setContactInitial(null);
    setOutilRetouche(o);
  };
  // AN-2 : entrée par le stylet (premier trait repris par le canvas, sortie automatique), réglage « le doigt ne dessine pas »
  // (par appareil : absent = le doigt dessine, "1" allumé, "0" éteint à la main), appui long, avis.
  const [entreeStylet, setEntreeStylet] = useState(false);
  const [rangeeGardee, setRangeeGardee] = useState(false);
  const rangeeRef = useRef(false);
  const [contactInitial, setContactInitial] = useState<{ x: number; y: number; id: number } | null>(null);
  const [doigtLibre, setDoigtLibre] = useState(() => { try { return localStorage.getItem("annot-doigt-libre") === "1"; } catch { return false; } });
  const doigtLibreRef = useRef(doigtLibre);
  useInsertionEffect(() => { doigtLibreRef.current = doigtLibre; });
  const [avisDoigt, setAvisDoigt] = useState<false | "doigt" | "indispo">(false);
  const reglerDoigtLibre = (v: boolean) => {
    try { localStorage.setItem("annot-doigt-libre", v ? "1" : "0"); } catch { /* stockage refusé : réglage pour la séance seulement */ }
    setDoigtLibre(v);
  };
  const surTraitStylet = () => {
    setRangeeGardee(false);
    let absent = false;
    try { absent = localStorage.getItem("annot-doigt-libre") === null; } catch { /* stockage refusé : ni réglage ni avis */ }
    if (absent) { reglerDoigtLibre(true); setAvisDoigt("doigt"); }
  };
  const signalerCrayonIndispo = () => { setPopoverOuvert(null); setAvisDoigt("indispo"); };
  useEffect(() => {
    if (!avisDoigt) return;
    const t = setTimeout(() => setAvisDoigt(false), 4000);
    return () => clearTimeout(t);
  }, [avisDoigt]);
  // Condition d'entrée du bouton Crayon, relue par les gestionnaires de pointeur (qui ne se recréent pas).
  const entrerCrayonRef = useRef<(() => void) | null>(null);
  useInsertionEffect(() => { entrerCrayonRef.current = user && !horsLigne && crayonPret ? basculerAnnotation : null; });
  const sortieAuto = useEffectEvent(() => basculerAnnotation());
  // Entré au stylet : 8 s sans aucun toucher, on sort comme par Terminé.
  useEffect(() => {
    // Lot BC : pas de sortie pendant une retouche (la feuille d'une ligne s'ouvre hors du lecteur).
    if (!annotateMode || !entreeStylet || outilRetouche) return;
    // Pas de sortie tant qu'un pointeur est posé (trait en cours) ni qu'une boîte de confirmation ou le champ de texte est ouvert.
    let t: ReturnType<typeof setTimeout> | undefined;
    const poses = new Set<number>();
    const bloque = () => poses.size > 0 || !!document.querySelector("[role=alertdialog], [data-champ-crayon]");
    const armer = () => { clearTimeout(t); t = undefined; if (!bloque()) t = setTimeout(() => { t = undefined; sortieAuto(); }, 8000); };
    const evt = (e: Event) => {
      if (e instanceof PointerEvent) { if (e.type === "pointerdown") poses.add(e.pointerId); else if (e.type !== "pointermove") poses.delete(e.pointerId); }
      armer();
    };
    const evts = ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "keydown"] as const;
    // La boîte s'ouvre ou se ferme sans toucher de notre part : on suit le DOM.
    const obs = new MutationObserver(() => { if (bloque()) { clearTimeout(t); t = undefined; } else if (t === undefined) armer(); });
    armer();
    for (const n of evts) document.addEventListener(n, evt, true);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => { clearTimeout(t); obs.disconnect(); for (const n of evts) document.removeEventListener(n, evt, true); };
  }, [annotateMode, entreeStylet, outilRetouche]);
  // Appui long (hors Crayon) : anneau à 200 ms, Crayon à 500 ms.
  const appui = useRef<{ id: number; x: number; y: number; t0: number; minuteries: ReturnType<typeof setTimeout>[] } | null>(null);
  const [anneau, setAnneau] = useState<{ x: number; y: number } | null>(null);
  const annulerAppui = useCallback(() => {
    if (!appui.current) return;
    appui.current.minuteries.forEach(clearTimeout);
    appui.current = null;
    setAnneau(null);
  }, []);
  useEffect(() => annulerAppui, [annulerAppui]);

  // ── Navigation ──────────────────────────────────────────────────────────────

  const goToPage = useCallback((p: number, pgCount: number) => {
    if (p < 0 || p >= pgCount) return;
    setDemi(false);
    setCurrentPage(p);
  }, []);
  const [avisChant, setAvisChant] = useState(false);
  useEffect(() => {
    if (!avisChant) return;
    const id = setTimeout(() => setAvisChant(false), 4000);
    return () => clearTimeout(id);
  }, [avisChant]);
  const { ongletSetlist, setOngletSetlist, focusRecherche, jouer, oublierAttente, retirer, retour } = useJouerChant({
    onEchec: useCallback(() => setAvisChant(true), []),
    // App Musiciens : « / » ouvre Rechercher (D17), pas le menu « Tous les chants » du mode louange.
    songEntries, pages, goToPage, positionCourante: currentEntry?.block.position ?? 0, onJouerChant: app ? undefined : onJouerChant, popoverOuvert, setPopoverOuvert, annotateMode,
    onRetirerChant, slugCourant: currentEntry?.block.songSlug, pageDansChant: currentPage - (currentEntry ? pages.findIndex((p) => p.includes(currentEntry.index)) : 0),
    misEnPage: () => layoutBlocksRef.current === blocks,
  });

  // Lot FS-E : tous les tours de page relatifs (zones, balayage, flèches, PageUp/PageDown, Espace, pédale) passent ici.
  // Demi-page allumée : page n entière → (n, demi) → page n + 1 entière ; et dans l'autre sens, sans toucher à la pagination.
  // L'état (demi, page) se lit dans des refs, écrites aussi au tour même : une pédale qui répète envoie deux tours avant que
  // React ait rendu le premier.
  const demiRef = useRef(false);
  useInsertionEffect(() => { demiRef.current = demi; });
  const pageRef = useRef(currentPage);
  useInsertionEffect(() => { pageRef.current = currentPage; });
  const tourner = useCallback((sens: 1 | -1) => {
    oublierAttente();
    const n = pageRef.current;
    if (demiOn && !annotateModeRef.current) {
      if (demiRef.current && demiPossible(n)) {
        if (sens === 1) {
          demiRef.current = false;
          pageRef.current = n + 1;
          goToPage(n + 1, pages.length);
        } else {
          demiRef.current = false;
          setDemi(false);
        }
        return;
      }
      if (sens === 1 && demiPossible(n)) {
        demiSens.current = 1;
        demiRef.current = true;
        setDemi(true);
        return;
      }
      if (sens === -1 && n > 0 && demiPossible(n - 1)) {
        demiSens.current = -1;
        demiRef.current = true;
        pageRef.current = n - 1;
        setCurrentPage(n - 1);
        setDemi(true);
        return;
      }
    }
    if (n + sens >= 0 && n + sens < pages.length) pageRef.current = n + sens;
    demiRef.current = false;
    goToPage(n + sens, pages.length);
  }, [demiOn, demiPossible, pages.length, goToPage, oublierAttente]);
  // Aucune coupe ne convient entre les deux pages : tour normal.
  const echecDemi = useCallback(() => {
    setDemi(false);
    if (demiSens.current === 1) goToPage(currentPage + 1, pages.length);
  }, [currentPage, pages.length, goToPage]);
  // Une demi-page ne survit ni à un changement de mise en page ni à une pagination qui la rend impossible.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- la demi-page ne survit pas à un changement de mise en page
  useEffect(() => { setDemi(false); }, [showChords, showTransitions, hideLyrics, disposition, fontScale, twoColumns, suiteColonnes, structureMode, affichageVu]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- la demi-page ne survit pas à une pagination qui la rend impossible
  useEffect(() => { if (demi && !demiPossible(currentPage)) setDemi(false); }, [demi, demiPossible, currentPage]);

  // Dernier moyen de déplacer le focus : le pointeur (clic, toucher) ou le clavier (Tab, Échap). Chromium marque
  // :focus-visible dès qu'une touche est pressée, Espace compris : la pédale ne peut pas s'y fier.
  const focusAuPointeur = useRef(false);
  useEffect(() => {
    // `data-focus-pointeur` (globals.css) : après une saisie au clavier de l'écran, le navigateur croit à un clavier et cernait
    // de bleu la feuille puis le bouton qui reprend le focus ; tant qu'on touche, pas d'anneau (D2, 17/12/2026).
    const racine = document.documentElement;
    const auPointeur = () => { focusAuPointeur.current = true; racine.setAttribute("data-focus-pointeur", ""); };
    const auClavier = (e: KeyboardEvent) => { if (e.key === "Tab" || e.key === "Escape") { focusAuPointeur.current = false; racine.removeAttribute("data-focus-pointeur"); } };
    window.addEventListener("pointerdown", auPointeur, true);
    window.addEventListener("keydown", auClavier, true);
    return () => {
      window.removeEventListener("pointerdown", auPointeur, true);
      window.removeEventListener("keydown", auClavier, true);
      racine.removeAttribute("data-focus-pointeur");
    };
  }, []);

  // Keyboard navigation (flèches, PageUp/Down — pédales Bluetooth, Échap pour quitter)
  // useEffectEvent + inscription unique : un écouteur réinscrit pendant un dispatch (rendu synchrone après setClavierVu)
  // perd la première flèche.
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
      // App Musiciens : un chant qui se prépare derrière n'écoute pas le clavier.
      if (couche && !couche.active) return;
      const cible = e.target instanceof HTMLElement ? e.target : null;
      // Champs de texte : toutes les touches leur reviennent. Le curseur de page (range) garde Échap.
      if (cible instanceof HTMLTextAreaElement || (cible instanceof HTMLInputElement && cible.type !== "range")) return;
      // Crayon : ⌘Z / Ctrl+Z annule, ⇧⌘Z / Ctrl+Y rétablit (les deux combinaisons partout). Pas avec l'outil Accord ou
      // Paroles : les flèches y sont grisées, le raccourci ne défait pas un trait non plus.
      if (annotateMode && !outilRetoucheRef.current && !cible?.closest("[role=alertdialog], [role=dialog]") && (e.metaKey || e.ctrlKey) && !e.altKey && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")) {
        e.preventDefault();
        defaireCrayon(e.key.toLowerCase() === "z" && !e.shiftKey ? "annuler" : "retablir");
        return;
      }
      // App Musiciens (D17) : touches simples, hors champ de saisie, sans ⌘ ni Ctrl ; rien quand une fenêtre est ouverte.
      if (app && !e.ctrlKey && !e.metaKey && !e.altKey && !annotateMode && !popoverOuvert && !optionsApp && !cible?.closest("[role=dialog], select, [contenteditable]")) {
        const b = RACCOURCIS_APP[e.key.toLowerCase()];
        if (b) {
          e.preventDefault();
          // eslint-disable-next-line react-hooks/immutability -- déclarée plus bas ; appelée à la frappe, jamais pendant le rendu
          boutonIlot(b);
          return;
        }
      }
      const metroOuvert = popoverOuvert === "metronome" || (menuApp === "metronome" && ongletMetro === "metronome");
      // Métronome (MT-4) : Espace = Marche / Arrêt, T = Taper, quand la bande est affichée ou la fenêtre Métronome ouverte
      // (sinon Espace garde son rôle). Rien dans un champ ; un bouton qui a le focus au clavier garde Espace (natif).
      if ((e.key === " " || e.key.toLowerCase() === "t") && !e.ctrlKey && !e.metaKey && !e.altKey && (metronome || metroOuvert)
        && (!popoverOuvert || popoverOuvert === "metronome") && (metroOuvert || !cible?.closest("[role=dialog]"))
        && !cible?.closest("select, [contenteditable]")
        && !(e.key === " " && !focusAuPointeur.current && cible?.closest("button, a[href], summary, [role=button], [role=link], [role=slider], [role=radio], [role=switch], [role=checkbox], [role=tab], [role^=menuitem], [role=option]"))) {
        e.preventDefault();
        if (e.repeat) return;
        // eslint-disable-next-line react-hooks/immutability -- déclarée plus bas ; appelée à la frappe, jamais pendant le rendu
        if (e.key === " ") basculerMarche();
        // eslint-disable-next-line react-hooks/immutability -- déclarée plus bas ; appelée à la frappe, jamais pendant le rendu
        else taper();
        return;
      }
      if (e.key !== "Escape") {
        // Curseur de page, feuilles et sommaire ouverts : flèches, PageUp/Down et Espace leur appartiennent.
        if (cible instanceof HTMLInputElement) return;
        if (popoverOuvert) {
          // A8 : une pédale (flèche gauche / droite, PageUp / PageDown) ferme le menu et tourne la page, sauf dans la marge
          // Affichage et sur un contrôle qui se règle aux flèches. Espace et les autres touches restent au menu.
          const pedale = ["ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.key);
          if (!pedale || popoverOuvert === "affichage" || cible?.closest("select, [role=slider], [role=radio], [role=tab], [role=option], [role=listbox], [role^=menuitem]")) return;
          setPopoverOuvert(null);
        } else if (cible?.closest("[role=dialog], [role=alertdialog]")) return;
        // Espace active le bouton, le lien, le curseur ou l'élément de menu qui a le focus (comportement natif)
        // seulement si le focus y est venu au clavier (pas de pointerdown depuis le dernier Tab / Échap) ; un focus resté après un clic, un toucher ou
        // rendu par la fermeture d'un menu ouvert à la souris laisse Espace (pédale) tourner la page.
        // Flèches et PageUp/PageDown (pédales) gardent leur effet.
        if (e.key === " " && !focusAuPointeur.current && cible?.closest("button, a[href], select, summary, [contenteditable], [role=button], [role=link], [role=slider], [role=radio], [role=switch], [role=checkbox], [role=tab], [role^=menuitem], [role=option]")) return;
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        tourner(-1);
      } else if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        tourner(1);
      } else if (e.key === "Escape") {
        // Échap déjà consommé par une feuille (Radix le marque en la fermant) :
        // il ne doit pas aussi quitter le mode louange.
        if (e.defaultPrevented) return;
        if (popoverOuvert) {
          setPopoverOuvert(null);
          return;
        }
        if (annotateMode) { basculerAnnotation(); return; }
        // App Musiciens : le lecteur est l'écran racine, Échap ne le quitte pas ; il ferme le panneau épinglé.
        if (app) { setPanneauG(null); return; }
        onClose();
      }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // Touch/pointer tap handling
  // Pointeurs actifs. Un second doigt qui descend annule le geste en cours (zoom à deux doigts).
  const pointeursActifs = useRef<Set<number>>(new Set());
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Fond d'une feuille : React fait remonter ses évènements jusqu'ici, ce n'est pas un toucher sur la page.
    // (Pas de stopPropagation sur le fond : Radix y détecte le toucher extérieur qui ferme la feuille.)
    if ((e.target as HTMLElement).closest("[data-vaul-overlay]")) return;
    // Hors barres, menus et feuilles (leurs évènements remontent jusqu'ici) : le stylet et l'appui long peuvent ouvrir le Crayon.
    const surPage = popoverRef.current === null && !annotateModeRef.current && !!entrerCrayonRef.current
      && !(e.target as HTMLElement).closest("[data-barre-haut], [data-barre-bas], [data-menu-louange], [data-menu-declencheur], [data-accord-panneau], [role=dialog], button, a[href], input, select, textarea, [role=button]:not([data-accord-touchable]), [role=switch], [role^=menuitem], [data-repere-pastille], [data-scene-bouton]");
    if (e.pointerType === "pen") {
      // Le stylet ne tourne jamais la page ; sur la page, il ouvre le Crayon et son premier trait est repris par le canvas.
      if (!surPage) return;
      annulerAppui(); // un doigt posé juste avant : son appui long refermerait le Crayon
      // La barre qui revient ferait descendre la page sous la pointe : la page garde sa place jusqu'au bout du premier trait.
      const garder = rangeeRef.current;
      // Demi-page : la moitié du haut montre déjà la page suivante, c'est elle qu'on annote.
      const enHaut = !!(e.target as HTMLElement).closest("[data-demi-haut]");
      entrerCrayonRef.current!();
      setRangeeGardee(garder);
      if (enHaut) setCurrentPage(pageRef.current + 1);
      setEntreeStylet(true);
      setContactInitial({ x: e.clientX, y: e.clientY, id: e.pointerId });
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointeur simulé : le canvas reprendra la capture */ }
      return;
    }
    annulerAppui();
    // Un menu est ouvert : ce toucher le ferme (Radix), il ne tourne pas la page et ne bascule pas la barre.
    if (popoverRef.current !== null) menuAuToucher.current = { t: e.nativeEvent.timeStamp };
    else if (menuAuToucher.current && menuAuToucher.current.t !== e.nativeEvent.timeStamp) menuAuToucher.current = null;
    if (e.pointerType === "mouse") pointeursActifs.current.clear();
    pointeursActifs.current.add(e.pointerId);
    if (pointeursActifs.current.size > 1) {
      tapStart.current = null;
      return;
    }
    // Clic sur une barre de défilement (colonne du scan, barres toujours affichées) : pas un toucher.
    const el = e.target as HTMLElement;
    if (el.clientWidth > 0 && el.scrollHeight > el.clientHeight && e.nativeEvent.offsetX >= el.clientWidth) return;
    if (surPage) {
      const { clientX: x, clientY: y, pointerId: id } = e;
      appui.current = {
        id, x, y, t0: Date.now(),
        minuteries: [
          setTimeout(() => setAnneau({ x, y }), APPUI_ANNEAU_MS),
          setTimeout(() => {
            annulerAppui();
            tapStart.current = null; // le lever qui suit ne tourne pas la page ni ne bascule la barre
            if (!annotateModeRef.current) entrerCrayonRef.current?.();
          }, APPUI_CRAYON_MS),
        ],
      };
    }
    // Pastille des Repères, lettre de Scène : leur TOUCHER ouvre le nom de la section (ni page tournée, ni barre) ; un balayage parti d'elles tourne la page.
    tapStart.current = { x: e.clientX, y: e.clientY, time: Date.now(), pastille: !!el.closest("[data-repere-pastille], [data-scene-bouton]") };
  }, [annulerAppui]);

  const handlePointerCancel = useCallback((e: React.PointerEvent) => {
    pointeursActifs.current.delete(e.pointerId);
    menuAuToucher.current = null;
    tapStart.current = null;
    annulerAppui();
    if (e.pointerType === "pen") setContactInitial(null); // annulé avant le montage du canvas : pas de trait figé
  }, [annulerAppui]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const a = appui.current;
    if (a && a.id === e.pointerId && classerAppui(Math.hypot(e.clientX - a.x, e.clientY - a.y), Date.now() - a.t0) === "annule") annulerAppui();
  }, [annulerAppui]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === "pen") { setContactInitial(null); return; } // levé avant le montage du canvas : pas de trait figé
    annulerAppui();
    pointeursActifs.current.delete(e.pointerId);
    if ((e.target as HTMLElement).closest("[data-vaul-overlay], [data-accord-panneau]")) { tapStart.current = null; return; }
    if (menuAuToucher.current || popoverRef.current !== null) {
      menuAuToucher.current = null;
      tapStart.current = null;
      return;
    }
    if (!tapStart.current) return;
    const dx = e.clientX - tapStart.current.x;
    const dy = e.clientY - tapStart.current.y;
    const dt = Date.now() - tapStart.current.time;
    const departPastille = tapStart.current.pastille;
    tapStart.current = null;

    const geste = classerGeste(dx, dy, dt);
    if (geste === null || (geste === "toucher" && departPastille)) return;
    // En Crayon, seul un doigt qui ne dessine pas arrive ici (le canvas arrête les autres) : il tourne la page par les côtés
    // et le balayage, mais le centre ne cache pas la barre.
    // Lot BC : avec Accord ou Paroles il n'y a pas de canvas ; un balayage tourne la page, un toucher vise une ligne.
    if (annotateModeRef.current && !doigtLibreRef.current && !outilRetoucheRef.current) return;
    if (geste !== "toucher") {
      // Un balayage tourne la page et ne bascule jamais la barre.
      tourner(geste === "balayage-gauche" ? 1 : -1);
      return;
    }
    if (annotateModeRef.current && outilRetoucheRef.current) return;
    // CL-4 : un accord (réglage « Toucher un accord », allumé par défaut) ouvre son panneau par son click, bandes latérales comprises : ni page tournée ni barre basculée.
    if ((e.target as HTMLElement).closest("[data-accord-touchable]")) return;
    let grossier = false;
    try { grossier = window.matchMedia("(pointer: coarse)").matches; } catch { /* sans matchMedia : zones par défaut */ }
    // App Musiciens : un panneau épinglé à gauche décale la page (`reserveGRef`).
    const largeurMusique = window.innerWidth - reserveGRef.current;
    const x = e.clientX - reserveGRef.current;
    const zone = largeurZoneLaterale(largeurMusique, window.innerHeight, grossier);

    if (x < largeurMusique * zone) {
      tourner(-1);
    } else if (x > largeurMusique * (1 - zone)) {
      tourner(1);
    } else if (!annotateModeRef.current) {
      setShowChrome(!showChrome);
    }
  }, [showChrome, tourner, annulerAppui]);

  // Current page song info for chrome
  // Un chant joué sur sa partition 简谱 n'a pas de bloc « section » : la barre
  // tire alors son titre et sa tonalité du bloc partition.
  const currentSong = currentPageIndices
    .map((i) => blocks[i])
    .find(
      (b): b is SectionBlock | JianpuSheetBlock =>
        b?.kind === "section" || b?.kind === "jianpu-sheet",
    );

  // Métronome visuel : tempo réglé sur l'appareil pour ce chant, sinon celui du fichier.
  const tempoChantId = currentEntry?.block.songSlug ?? currentEntry?.block.cleTempo;
  const { tempoAppareil, tempoFichier, tempoLiseret, fixerTempo, effacerTempo, mesure: mesureBande, mesureTexte, changerMesure, accents, tournerAccent, subdivision, changerSubdivision, decompte, changerDecompte, sonType, changerSonType, volume, changerVolume } = useTempoChant(tempoChantId, currentSong?.tempo ?? currentEntry?.block.tempo, currentSong?.time ?? currentEntry?.block.time);
  // Son du métronome (MT-3) : jamais retenu allumé ; se coupe seul (avis « Son coupé »), ne se rallume jamais seul.
  const [son, setSon] = useState(false);
  const [avisSon, setAvisSon] = useState(false);
  const sonRef = useRef(false);
  useInsertionEffect(() => { sonRef.current = son; });
  const couperSon = () => { if (sonRef.current) { setSon(false); setAvisSon(true); } };
  const couperSonRef = useRef(couperSon);
  useInsertionEffect(() => { couperSonRef.current = couperSon; });
  // S'entraîner (MT-4) : ouvert, changer de chant n'arrête ni la marche ni le son (Q5) ; replié, arrêt comme en MT-3.
  const { valeurs: valeursEntr, changerValeurs: changerValeursEntr, cases: casesEntr, changerCase: changerCaseEntr, ouvert: entrOuvert, setOuvert: setEntrOuvert, ouvertRef: entrOuvertRef, entr } = useEntrainement();
  const [tempoPasse, setTempoPasse] = useState<number | null>(null); // tempo joué par l'accélération, passager : jamais écrit
  const taper = useTaper(fixerTempo);
  // Ni son ni bande : le métronome tournerait sans rien montrer. La bande s'allume avec la marche.
  const basculerMarche = () => {
    if (!metroMarche && !son && !metronome) setMetronome(true);
    setMetroMarche(!metroMarche);
  };
  const tempoAffiche = tempoPasse ?? tempoLiseret ?? TEMPO_DEPART;
  useEffect(() => { if (entrOuvertRef.current) return; setMetroMarche(false); couperSonRef.current(); }, [tempoChantId, entrOuvertRef]); // arrêt au changement de chant
  useEffect(() => {
    const cache = () => { if (document.visibilityState === "hidden") couperSonRef.current(); };
    document.addEventListener("visibilitychange", cache);
    return () => document.removeEventListener("visibilitychange", cache);
  }, []);
  useEffect(() => {
    if (!avisSon) return;
    const id = setTimeout(() => setAvisSon(false), 3000);
    return () => clearTimeout(id);
  }, [avisSon]);
  const { pos: posMetro, appui: appuiMetro } = useMetronome(metroMarche, son, { tempo: tempoLiseret ?? TEMPO_DEPART, mesure: mesureBande, accents, subdivision, type: sonType, volume, decompte, entr, onTempoJoue: setTempoPasse, onFin: () => setMetroMarche(false) });

  // Progression dans le chant courant + chant suivant
  const songStartPage = currentEntry ? pages.findIndex((p) => p.includes(currentEntry.index)) : -1;
  const nextSongPage = nextEntry ? pages.findIndex((p) => p.includes(nextEntry.index)) : -1;
  const songEndPage = nextSongPage > 0 ? nextSongPage - 1 : pages.length - 1;
  const songPageCount = songStartPage >= 0 ? songEndPage - songStartPage + 1 : 0;
  const songPageIdx = currentPage - songStartPage;
  const isLastPageOfSong = pages.length > 0 && currentPage === songEndPage;
  // Repères du curseur de page (L7) : première page de chaque chant à en-tête.
  const reperesChants = songEntries
    .map(({ block, index }) => ({ page: pages.findIndex((p) => p.includes(index)), titre: block.title, ajout: !Number.isInteger(block.position) }))
    .filter((r) => r.page >= 0);

  // Repères (FS-B) : les sections du chant en cours, dans l'ordre de la page (un scan seul n'en a pas).
  const reperesTexte = currentEntry
    ? blocks.flatMap((b, i) => {
        if (b.kind !== "section" || i <= currentEntry.index || (nextEntry && i >= nextEntry.index) || blocsCaches.has(i)) return [];
        const page = pages.findIndex((p) => p.includes(i));
        return page >= 0 ? [{ uid: b.uid, section: b.section, page }] : [];
      })
    : [];
  // Un scan certifié : chaque section saute à la page d'écran du scan qui porte sa page (`sections.json`) ;
  // sans donnée, le menu reste comme avant (rien).
  const reperesScan = (() => {
    const sections = currentEntry ? jianpuSections?.[currentEntry.block.songSlug ?? ""]?.sections : undefined;
    if (!currentEntry || !sections || songStartPage < 0) return [];
    const ecrans = layout.flatMap((pg, p) => {
      const b = p >= songStartPage && p <= songEndPage && pg.fit ? blocks[pg.cols[0][0]] : undefined;
      return b?.kind === "jianpu-sheet" ? [{ p, page: b.pageIndex + 1, tranche: pg.tranche, steps: b.steps }] : [];
    });
    return sections.flatMap((sec) => {
      const section = ecrans.flatMap((e) => e.steps).find((st) => st.section.id === sec.id)?.section;
      const dePage = ecrans.filter((e) => e.page === sec.page);
      // shortcut: CL-1 (docs/spec-corrections-louange.md) — découpe sans appelant, gardée tant que Timothée n'a pas vu la page entière
      // CL-1 : sans tranche, la page d'écran du scan qui porte la page de la section.
      const k = dePage.every((e) => e.tranche) ? trancheDeSection(sec, dePage.map((e) => e.tranche!)) : dePage.length > 0 ? 0 : -1;
      return section && k >= 0 ? [{ uid: section.uid, section, page: dePage[k].p }] : [];
    });
  })();
  const reperes = reperesTexte.length > 0 ? reperesTexte : reperesScan;
  // Tonalité (armure de la barre) : la personnelle de l'appareil, par setlist ; revenir à celle de la setlist l'oublie.
  const entreeSlug = currentEntry?.block.songSlug;
  const cleJouee = currentEntry?.block.songKey;
  const cleBase = currentEntry?.block.setlistKey ?? cleJouee;
  const cleModifiable = !!entreeSlug && !!cleJouee && !!cleBase && noteToIndex(cleJouee) !== -1 && noteToIndex(cleBase) !== -1;
  const poserCle = (k: string) => {
    if (!cleModifiable || !entreeSlug) return;
    compter("cmd.chant.transposer");
    if (noteToIndex(k) === noteToIndex(cleBase!)) resetPersonalKey(entreeSlug);
    else choisirCle(entreeSlug, k);
  };
  const astArmure = entreeSlug ? itemAst(items.find((it) => it.songSlug === entreeSlug) ?? {}, contents[entreeSlug]) : undefined;
  const armure = cleModifiable && astArmure?.metadata.key && currentEntry ? (
    <Armure
      titre={currentEntry.block.title}
      langue={currentEntry.block.language === "zh" ? "zh" : "fr"}
      tonaliteOrigine={astArmure.metadata.key}
      tonaliteReco={astArmure.metadata.recommendedKey}
      tonaliteEquipe={cleBase}
      tonalite={cleJouee!}
      onChange={poserCle}
      // Dans l'app, les tonalités personnelles partent sur le compte (D19) : le texte le dit.
      portee={app ? "compte" : "appareil"}
      capo={capoActive ? currentCapo : undefined}
      onCapo={capoActive ? (n) => setCapo(entreeSlug!, Math.min(11, n)) : undefined}
      onChangerEquipe={onChangerEquipe && !surAjout ? (k) => onChangerEquipe(entreeSlug!, k, currentEntry?.block.position) : undefined}
    />
  ) : undefined;
  // Barre cachée : l'armure flotte dans le coin seulement quand l'en-tête du chant n'est pas sur la page affichée.
  const armureFlottante = !showChrome && !!armure && !!currentEntry && (sansEntete || !currentPageIndices.includes(currentEntry.index)) && !currentPageIndices.some((i) => blocks[i]?.kind === "jianpu-sheet");
  // A12, CI-22 : barre escamotée, page 2 et suivantes d'un chant en texte, la bande gardée en haut (A7) montre le titre
  // du chant en titre courant, sur la rangée du carré de tonalité flottant et centré sur lui (la tonalité une seule fois).
  // Page avec rappel de structure (Timothée, 16/11) : titre, structure et carré sur une seule ligne, le rappel, tout en
  // haut ; la bande gardée se replie (la page remonte, et redescend sous la barre revenue). Voir `rangeeUnique`.
  const titreCourant = !showChrome && reserveBarre > 0 && !!currentEntry && ((currentPageIndices[0] ?? -1) > currentEntry.index || sansEntete) && !currentPageIndices.some((i) => blocks[i]?.kind === "jianpu-sheet") ? currentEntry.block : null;
  const aPinyin = blocks.some((b) => b.kind === "section" && b.showPinyin);
  // Sous md la barre n'a que Setlist, Repères, Outils, Affichage : Annoter et le tempo passent dans Outils.
  const telephone = ecran.largeur < 768;
  // App Musiciens (T2) : boutons des îlots. En attendant leurs panneaux (T3 à T8), ils ouvrent les menus du mode louange.
  const titreIlot = currentSong?.songTitle ?? currentEntry?.block.title ?? setlistTitle;
  const chantsJoues = songEntries.filter((e) => Number.isInteger(e.block.position));
  const rangJoue = currentEntry ? chantsJoues.indexOf(currentEntry) : -1;
  // Ligne 2 : « p. X de Y » au téléphone ; l'auteur d'un chant seul ; sinon la position dans la setlist (planche, Q6).
  const ligne2Ilot = telephone
    ? (songPageCount > 1 ? t("appMusiciens.ilots.pageDe", { n: songPageIdx + 1, total: songPageCount }) : undefined)
    : app?.chantSeul || rangJoue < 0
      ? currentEntry?.block.artist || undefined
      : `${t("appMusiciens.ilots.positionSetlist", { n: rangJoue + 1, total: chantsJoues.length })} · ${setlistTitle}`;
  const boutonOuvert: BoutonIlot | null = annotateMode ? "annoter"
    : optionsApp ? "options"
    : outilsApp ? "outils"
    : menuApp ?? (panneauG === "chants" ? "chants"
    : panneauG === "sections" ? "sections"
    : panneauG === "setlists" ? "setlists"
    : popoverOuvert === "reperes" ? "sections"
    : popoverOuvert === "metronome" ? "metronome"
    : popoverOuvert === "outils" ? "outils"
    : popoverOuvert === "setlist" ? (ongletSetlist === "chants" ? "chants" : "setlists")
    : null);
  const boutonIlot = (b: BoutonIlot) => {
    // Un autre îlot (ou son raccourci) ferme le tiroir Outils : deux tiroirs ne s'empilent pas (relecture de fin de lot).
    if (b !== "outils" && b !== "annoter") setOutilsApp(false);
    switch (b) {
      case "annoter": if (crayonIndispo) signalerCrayonIndispo(); else basculerAnnotation(); return;
      case "options": setPopoverOuvert(null); setMenuApp(null); setOptionsApp((o) => !o); return;
      case "sections": setPopoverOuvert(null); setMenuApp(null); setPanneauG(panneauG === "sections" ? null : "sections"); return;
      case "menuChant": case "rechercher": setPopoverOuvert(null); setMenuApp(menuApp === b ? null : b); return;
      case "metronome": setPopoverOuvert(null); setMenuApp(menuApp === "metronome" ? null : "metronome"); return;
      case "outils": setPopoverOuvert(null); setMenuApp(null); setOutilsApp((o) => !o); return;
      case "chants": setPopoverOuvert(null); setMenuApp(null); setPanneauG(panneauG === "chants" ? null : "chants"); return;
      case "setlists": setPopoverOuvert(null); setMenuApp(null); coquille?.setAAjouter(null); setPanneauG(panneauG === "setlists" ? null : "setlists"); return;
    }
  };
  // Panneau Sections, Rechercher, menu du chant (T6). Les pages se comptent dans le chant lu.
  // Métronome : le panneau du mode louange ; dans l'app, l'onglet Métronome du popover de l'îlot (T7).
  const panneauMetronome = (
  <PanneauMetronome
    sansCadre={!!app}
    ouvert={popoverOuvert === "metronome"}
    onFermer={() => fermerMenu("metronome")}
    tempo={tempoLiseret ?? TEMPO_DEPART}
    tempoAppareil={tempoAppareil}
    tempoFichier={tempoFichier}
    fixerTempo={fixerTempo}
    effacerTempo={effacerTempo}
    mesure={mesureBande}
    mesureTexte={mesureTexte}
    changerMesure={changerMesure}
    accents={accents}
    tournerAccent={tournerAccent}
    subdivision={subdivision}
    changerSubdivision={changerSubdivision}
    decompte={decompte}
    changerDecompte={changerDecompte}
    marche={metroMarche}
    onMarche={basculerMarche}
    bande={metronome}
    setBande={setMetronome}
    couleur={couleurMenus}
    son={son}
    setSon={setSon}
    sonType={sonType}
    changerSonType={changerSonType}
    volume={volume}
    changerVolume={changerVolume}
    taper={taper}
    clavier={clavierVu || pointeurFin}
    entrOuvert={entrOuvert}
    setEntrOuvert={setEntrOuvert}
    cases={casesEntr}
    changerCase={changerCaseEntr}
    valeursEntr={valeursEntr}
    changerValeursEntr={changerValeursEntr}
    appui={appuiMetro}
  />
  );
  // Le lecteur affiché dit aux panneaux de la coquille quel chant il joue, et y va quand ils le demandent.
  const slugLu = currentEntry?.block.songSlug;
  const setlistLue = app && !app.chantSeul ? setlistId : undefined;
  const direSlugLu = couche?.active ? coquille?.setSlugLu : undefined;
  useEffect(() => { direSlugLu?.(slugLu); }, [direSlugLu, slugLu]);
  useEffect(() => {
    if (!couche?.active) return;
    if (!coquille) return;
    coquille.poserAllerChant((id, rang, slug) => {
      const cible = id === setlistLue ? chantsJoues[rang - 1] : undefined;
      const page = cible && (!slug || cible.block.songSlug === slug) ? pages.findIndex((p) => p.includes(cible.index)) : -1;
      if (page >= 0) goToPage(page, pages.length);
      return page >= 0;
    });
    // Lecteur retiré (chant suivant en erreur) : le panneau doit rouvrir la setlist, pas parler à un lecteur absent.
    return () => coquille.poserAllerChant(() => false);
  });
  const allerApp = (page: number) => { goToPage(page, pages.length); if (!panneauEpingle && panneauG !== null) setPanneauG(null); };
  const sectionsApp = reperes.map((r) => ({ uid: r.uid, nom: formatSectionName(r.section, t), cle: paletteKeyOf(r.section), page: r.page }));
  const marquesChant = entreeSlug && marques?.slug === entreeSlug ? marques.pages : entreeSlug && app ? pagesMarquees(entreeSlug) : [];
  const reperesApp = marquesChant.map((rang) => songStartPage + rang).filter((p) => p >= songStartPage && p <= songEndPage)
    .map((page) => ({ page, nom: [...sectionsApp].reverse().find((s) => s.page <= page)?.nom }));
  const sommaireApp = app?.chantSeul ? undefined : songEntries.map(({ block, index }, i) => ({
    uid: block.uid, titre: block.title, sous: block.titlePinyin || block.artist || undefined, cle: block.songKey,
    rang: Number.isInteger(block.position) ? songEntries.slice(0, i + 1).filter((e) => Number.isInteger(e.block.position)).length : undefined, page: pages.findIndex((p) => p.includes(index)), courant: i === currentSongEntryIdx,
  })).filter((c) => c.page >= 0);
  const sectionsCherchables = currentEntry ? blocks.flatMap((b, i) => {
    if (b.kind !== "section" || i <= currentEntry.index || (nextEntry && i >= nextEntry.index)) return [];
    const page = pages.findIndex((p) => p.includes(i));
    const texte = b.section.lines.map((l) => [l.tokens.filter((tk) => tk.type === "lyric").map((tk) => tk.value).join("").trim(), l.pinyin].filter(Boolean).join(" ")).filter(Boolean).join(" / ");
    return page >= 0 ? [{ uid: b.uid, nom: formatSectionName(b.section, t), cle: paletteKeyOf(b.section), texte, page }] : [];
  }) : [];
  const basculerMarque = () => {
    if (!entreeSlug || songStartPage < 0) return;
    setMarques({ slug: entreeSlug, pages: basculerPageMarquee(entreeSlug, currentPage - songStartPage) });
  };
  // « Ajouter à « … » » : la setlist lue, sinon (chant joué seul) la dernière setlist vue.
  const vueAvant = app?.chantSeul ? lireDerniereSetlist() : null;
  const cibleAjout = !app ? null : app.chantSeul ? (vueAvant?.par && vueAvant.par === uid ? vueAvant : null) : { id: setlistId, titre: setlistTitle };
  const dansSetlistLue = !app?.chantSeul && !!currentEntry && Number.isInteger(currentEntry.block.position);
  const ajoutMenu: AjoutSetlist | undefined = cibleAjout && entreeSlug ? {
    titre: cibleAjout.titre,
    dedans: dansSetlistLue || (ajoutApp?.slug === entreeSlug && ajoutApp.dedans),
    etat: ajoutApp?.slug === entreeSlug ? ajoutApp.etat : "",
    onAjouter: () => {
      const slug = entreeSlug;
      setAjoutApp({ slug, etat: "enCours", dedans: false });
      // Ma tonalité personnelle ne va pas à l'équipe : la recommandée, sinon celle du chant.
      ajouterChantASetlist(cibleAjout.id, slug, astArmure?.metadata.recommendedKey ?? null)
        .then((r) => setAjoutApp({ slug, etat: r === "fait" ? "fait" : "", dedans: r === "deja" }))
        .catch(() => setAjoutApp({ slug, etat: "echec", dedans: false }));
    },
  } : undefined;
  // Préréglage pris, replié au 1er si l'écran est celui d'un téléphone et que le pris n'y est pas affiché.
  const prereglageActif = telephone && !INDICES_TELEPHONE.includes(prereglageBrut) ? 0 : prereglageBrut;

  // Padding interne des conteneurs mis à l'échelle : px-6 py-4 + safe areas.
  // Les insets sont divisés par le facteur d'échelle pour rester exacts en
  // pixels physiques (16px + inset une fois multipliés par fontScale) — 0 hors
  // encoche.
  // « --marge-bande » : la bande de la disposition Scène sort de cette marge pour couvrir toute la largeur de la page (rien en deux colonnes : elle resterait dans sa colonne).
  const contentPadding = {
    "--marge-bande": twoColumns ? "0px" : "1.5rem",
    // Mêmes termes que le padding : la bande va jusqu'au bord de l'écran, encoche comprise.
    "--marge-bande-g": twoColumns ? "0px" : `calc(1.5rem + var(--sal, 0px) / ${fontScale})`,
    "--marge-bande-d": twoColumns ? "0px" : `calc(1.5rem + var(--sar, 0px) / ${fontScale})`,
    // Partition : les repères se suspendent dans la marge HORS encoche (l'air se compte depuis le bord de la zone sûre).
    "--marge-rep": twoColumns ? "0px" : "1.5rem",
    paddingTop: `calc(1rem + var(--sat, 0px) / ${fontScale} + ${bandeH / fontScale}px)`,
    paddingBottom: `calc(1rem + var(--sab, 0px) / ${fontScale})`,
    paddingLeft: `calc(1.5rem + var(--sal, 0px) / ${fontScale})`,
    paddingRight: `calc(1.5rem + var(--sar, 0px) / ${fontScale})`,
  } as React.CSSProperties;
  // Page 简谱 : marges resserrées. Le scan est déjà recadré au plus juste et se
  // met à l'échelle de la place disponible — chaque pixel de marge est un pixel
  // de partition en moins. Seul le conteneur de rendu change : la mesure garde
  // le padding de référence, sinon la largeur de mise en page des blocs
  // dépendrait de la page affichée et les hauteurs mesurées bougeraient à
  // chaque passage sur une partition.
  const fitPage = layout[currentPage]?.fit ?? false;
  // Lot BC : ce qui empêche de retoucher un chant avec Accord ou Paroles. Le scan 简谱 et le plan n'ont pas de ligne ;
  // la partition d'un autre se copie d'abord ; ma partition, si j'en lis une autre, se rouvre d'abord (la retouche
  // partirait du texte lu et remplacerait la mienne).
  const blocageRetouche = (slug: string | undefined): null | "scan" | "plan" | "partagee" | "autre" | "indispo" | "pasIci" => {
    if (structureMode) return "plan";
    // Un enchaînement de chants (fusion) n'a pas de partition à moi.
    if (!slug) return "pasIci";
    // Ma partition de ce chant n'est pas lue (en cours, ou refusée) : une retouche l'écraserait.
    if (chantsCharges?.[slug] === false) return "indispo";
    const l = lectures?.[slug];
    const lu = l?.options.find((o) => o.valeur === l.valeur)?.type;
    if (lu === "partagee") return "partagee";
    // Je lis autre chose que ma partition (culte, origine, ancienne version) alors que j'en ai une : le texte lu l'écraserait.
    if (lu && lu !== "mienne" && l!.options.some((o) => o.type === "mienne")) return "autre";
    return null;
  };
  // BC-7b : sur un scan, l'outil Accord retouche les accords du calque (si le lecteur sait les écrire) ; Paroles reste
  // sans objet (« scan »). Ce qui bloque le chant (partition d'un autre, la mienne pas lue…) passe d'abord.
  const accordsDuScan = fitPage && !!retouche?.onJianpu;
  const blocagePage = !retouche || !outilRetouche ? null
    : fitPage ? blocageRetouche(slugAnnote) ?? (outilRetouche === "paroles" || !accordsDuScan ? "scan" : null)
    : blocageRetouche(slugAnnote);
  /** « Garder une copie » de la partition partagée que je lis. J'en ai déjà une : la copie la remplace, on le demande. */
  const garderCopieLue = async (slug: string) => {
    const l = lectures?.[slug];
    if (!l) return;
    if (l.options.some((o) => o.type === "mienne") && !(await confirmer({ titre: t("maPartition.partage.remplacerTitre"), texte: t("maPartition.partage.remplacerTexte"), action: t("maPartition.partage.garderCopie") }))) return;
    // Ma partition est remplacée : « Annuler » rendrait mes traits d'avant et retirerait ceux de la copie.
    setHistorique((h) => { const suite = oublier(h, [slug]); historiqueRef.current = suite; return suite; });
    retouche?.onGarderCopie(slug);
  };
  /** « Ordre de mes sections » règle ma partition : si j'en lis une autre, on le dit et on propose d'y revenir (ou d'en
   *  garder une copie). Réglé sur le texte d'un autre, l'ordre perdait mes passages retouchés, ou les siens. */
  const ouvrirMaVersion = async (slug: string) => {
    const b = blocageRetouche(slug);
    if (b !== "partagee" && b !== "autre") { onMaVersion?.(slug); return; }
    if (b === "autre") {
      if (await confirmer({ titre: t("appMusiciens.menuChant.maVersion"), texte: t("performance.retouche.autre"), action: t("performance.retouche.lireLaMienne") })) onChoisirLecture?.(slug, "mienne");
      return;
    }
    const nom = lectures?.[slug]?.options.find((o) => o.valeur === lectures[slug].valeur)?.nom ?? "";
    if (await confirmer({ titre: t("appMusiciens.menuChant.maVersion"), texte: t("performance.retouche.partagee", { nom }), action: t("maPartition.partage.garderCopie") })) await garderCopieLue(slug);
  };
  const noteRetouche = ((): { texte: string; action?: string; agir?: () => void } | null => {
    if (blocagePage === "indispo") return { texte: t("performance.crayonIndispo") };
    if (blocagePage === "pasIci") return { texte: t("performance.retouche.pasIci") };
    if (blocagePage === "scan") return { texte: t(accordsDuScan ? "performance.retouche.scanParoles" : "performance.retouche.scan"), action: t("performance.retouche.afficherParoles"), agir: () => onJianpuPrefChange(prefDepuisInterrupteur(false)) };
    if (blocagePage === "plan") return { texte: t("performance.retouche.plan"), action: t("performance.retouche.afficherParoles"), agir: () => changeAffichage("played") };
    // BC-4 : rien ne bloque, c'est la première fois : ce que font les deux outils. Sur un scan, on touche un accord, pas une ligne.
    if (!blocagePage) return aideRetouche && outilRetouche ? { texte: t(fitPage ? "performance.retouche.aideScan" : "performance.retouche.aide"), action: t("performance.retouche.compris"), agir: () => setAideRetouche(false) } : null;
    const l = lectures?.[slugAnnote ?? ""];
    if (!slugAnnote || !l) return null;
    if (blocagePage === "autre") return { texte: t("performance.retouche.autre"), action: t("performance.retouche.lireLaMienne"), agir: () => onChoisirLecture?.(slugAnnote, "mienne") };
    return {
      texte: t("performance.retouche.partagee", { nom: l.options.find((o) => o.valeur === l.valeur)?.nom || t("maPartition.quelquUn") }),
      action: t("maPartition.partage.garderCopie"),
      agir: () => void garderCopieLue(slugAnnote),
    };
  })();
  /** Position de l'item du chant d'un bloc de section (son en-tête le précède) ; `null` pour un chant d'une fusion. */
  const positionDuChant = (i: number, slug: string | undefined): number | null => {
    for (let k = i; k >= 0; k--) {
      const b = blocks[k];
      if (b?.kind === "song-header") return slug && b.songSlug === slug ? b.position : null;
    }
    return null;
  };
  // C8 (docs/spec-corrections-app-installee.md, B6) : téléphone couché, une page de scan entière ne prend qu'un cinquième
  // de la largeur. Elle prend la largeur de l'écran et se lit en défilant vers le bas (`PageScan`, `defile`). Pas en
  // annotation ni en demi-page : les traits et la coupe sont posés sur la page entière.
  const scanDefile = fitPage && !annotateMode && !demiActif && ecran.hauteur <= 500 && ecran.largeur > ecran.hauteur;
  // Sections uniques : sur les pages 2 et suivantes d'un chant, rappel de sa
  // structure collé en haut de la page (pas dans la barre : il ne s'escamote
  // pas) ; chaque passage d'une section imprimée sur la page est plein (D11, RS-B).
  const rappel =
    (affichageVu === "unique" || affichageVu === "played") && !fitPage && currentEntry && ((currentPageIndices[0] ?? -1) > currentEntry.index || sansEntete)
      ? currentEntry.block.steps
      : undefined;
  // A12, CI-22 : barre escamotée, page avec rappel, hors demi-page : une seule ligne (voir `titreCourant`).
  const rangeeUnique = (!!titreCourant || rangeeGardee) && !!rappel && !demiActif;
  useInsertionEffect(() => { rangeeRef.current = rangeeUnique; });
  const sectionsDeLaPage = new Set(
    currentPageIndices.flatMap((i) => {
      const b = blocks[i];
      return b?.kind === "section" ? (b.occurrenceUids ?? []) : [];
    }),
  );
  // L3-T5b : page de scan en paysage sur grand écran, structure en colonne à gauche.
  // Un scan certifié (tranches) est une seule feuille large : plus de colonne de structure (lot JP-B).
  const pageCertifiee = fitPage && scanCertifie(blocks[layout[currentPage].cols[0][0]]);
  const colonneScan = fitPage && ecran.grand && !pageCertifiee;
  // K1 : le scan tient entre les deux barres, mesurées (encoche comprise). Elles
  // s'escamotent sans changer de taille : la page ne bouge pas avec elles.
  const renderPadding: React.CSSProperties = fitPage
    ? {
        // Page de scan certifié : la tête de feuille occupe la place de la barre du haut, le scan commence dessous.
        paddingTop: pageCertifiee ? 0 : barres.haut ? `calc(0.25rem + ${barres.haut / fontScale}px + ${bandeH / fontScale}px)` : `calc(0.25rem + var(--sat, 0px) / ${fontScale} + ${bandeH / fontScale}px)`,
        paddingBottom: barres.bas ? `calc(0.25rem + ${barres.bas / fontScale}px)` : `calc(0.25rem + var(--sab, 0px) / ${fontScale})`,
        paddingLeft: `calc(0.25rem + var(--sal, 0px) / ${fontScale})`,
        paddingRight: `calc(0.25rem + var(--sar, 0px) / ${fontScale})`,
      }
    : contentPadding;

  // Pastille « Ensuite : … » (titre + tonalité du chant suivant) ; `classes` en règle la place et le fond.
  const pastilleSuivant = (classes: string, ref?: React.Ref<HTMLButtonElement>, cachee = false) =>
    nextEntry ? (
      <button
        ref={ref}
        type="button"
        data-suivant={cachee ? undefined : ""}
        aria-hidden={cachee || undefined}
        tabIndex={cachee ? -1 : undefined}
        onClick={() => { compter("cmd.louange.chantSuivant"); goToPage(nextSongPage, pages.length); }}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-sm text-muted-foreground ${classes}`}
      >
        <span>{t("performance.next")}</span>{" "}
        <span className="min-w-0 truncate font-semibold text-foreground">{nextEntry.block.title}</span>{" "}
        <CarreTonalite petit k={nextEntry.block.songKey} langue={nextEntry.block.language === "zh" ? "zh" : "fr"} />
      </button>
    ) : null;

  useLayoutEffect(() => {
    const el = refPastilleFlux.current;
    // Demi-page (FS-E) : la pastille du flux n'est pas rendue, la flottante la remplace (rien à recouvrir).
    const couverte = !demiActif && !!el && showChrome && el.getBoundingClientRect().bottom > zoneH - barres.bas;
    setPastilleCouverte(couverte);
  }, [showChrome, currentPage, layout, barres.bas, coupureEcran, demiActif, zoneH]);
  // Crayon : l'encre ne passe pas sur les repères de section (pastilles, lettres de Scène). Leurs rectangles écran
  // se mesurent au rendu de page, à la loupe et au redimensionnement.
  const [troues, setTroues] = useState<{ rects: number[][] }>({ rects: [] });
  useLayoutEffect(() => {
    const racine = contentAreaRef.current;
    if (!annotateMode || !racine) { setTroues((v) => (v.rects.length ? { rects: [] } : v)); return; }
    const mesurer = () => {
      const rects = Array.from(racine.querySelectorAll("[data-repere-pastille], [data-scene-bouton]"))
        .map((el) => el.getBoundingClientRect())
        .filter((b) => b.width > 0 && b.height > 0)
        .map((b) => [Math.floor(b.left) - 2, Math.floor(b.top) - 2, Math.ceil(b.right) + 2, Math.ceil(b.bottom) + 2]);
      setTroues((v) => (JSON.stringify(v) === JSON.stringify({ rects }) ? v : { rects }));
    };
    mesurer();
    const mo = new MutationObserver(mesurer);
    mo.observe(racine, { childList: true, subtree: true });
    window.addEventListener("resize", mesurer);
    return () => { mo.disconnect(); window.removeEventListener("resize", mesurer); };
  }, [annotateMode, currentPage, annotZoom, annotPan, fontScale]);
  // shortcut: deux repères qui se chevauchent se re-remplissent (evenodd), à reprendre si on les voit se toucher.
  const clipEncre = annotateMode && troues.rects.length
    ? `path(evenodd, "M0 0H${window.innerWidth}V${window.innerHeight}H0Z ${troues.rects.map(([a, b, c, d]) => `M${a} ${b}H${c}V${d}H${a}Z`).join(" ")}")`
    : undefined;

  // Le contenu d'Outils (transitions, plein écran, métronome, annotations, idées d'harmonie, raccourcis).
  // « Je joue » et « Partition » : dans la feuille « Affichage » du site, et dans les Options de l'app Musiciens.
  const choixRole = (
    <div>
      {accueilRole && (
        <p className="mb-3 border-b border-border px-2 pb-3 text-base font-semibold text-foreground">
          {t(uid ? "performance.rolePrompt.welcome" : "performance.rolePrompt.welcomeDevice")}
        </p>
      )}
      <div className="flex flex-col">
        {ROLE_IDS.filter((id) => !app || (VUES_MUSICIEN as readonly string[]).includes(id)).map((id) => {
          const Icone = ICONES_ROLE[id];
          const actif = rolePreset === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={actif}
              onClick={() => {
                if (actif) clearRolePreset();
                else { applyRolePreset(id); compterRole(id); }
                setAccueilRole(false);
                if (etatPastille !== "fini") setEtatPastille("fini"); // choisi à la main : plus de proposition, plus rien à annuler
              }}
              className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${actif ? "" : "hover:bg-muted/60 active:bg-muted"}`}
              // Rôle retenu : fond léger de la couleur personnelle (décision 23), comme la planche.
              style={actif ? { background: "color-mix(in srgb, var(--couleur-icones) 12%, transparent)" } : undefined}
            >
              <Icone className="h-5 w-5 shrink-0 text-[color:var(--couleur-icones)]" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-foreground">{t(`performance.roles.${id}`)}</span>
                <span className="block text-[13px] text-muted-foreground">{t(`performance.rolePrompt.hints.${id}`)}</span>
              </span>
              {id === rolePlanningOuverture && (
                <span data-role-planning className="shrink-0 rounded-full px-2 py-1 text-[12.5px] font-semibold leading-none text-[color:var(--couleur-icones)]" style={{ background: "color-mix(in srgb, var(--couleur-icones) 14%, transparent)" }}>{t("performance.planning.label")}</span>
              )}
              {actif && <Check className="h-5 w-5 shrink-0 text-[color:var(--couleur-icones)]" aria-hidden="true" />}
            </button>
          );
        })}
        {/* « Aucun » : un sixième choix comme les rôles, coché quand aucun rôle n'est retenu (après réponse). */}
        <button
          type="button"
          aria-pressed={rolePreset === null && !accueilRole}
          onClick={() => { clearRolePreset(); setAccueilRole(false); if (etatPastille !== "fini") setEtatPastille("fini"); }}
          className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${rolePreset === null && !accueilRole ? "" : "hover:bg-muted/60 active:bg-muted"}`}
          style={rolePreset === null && !accueilRole ? { background: "color-mix(in srgb, var(--couleur-icones) 12%, transparent)" } : undefined}
        >
          <SlidersHorizontal className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-foreground">{t("performance.rolePrompt.none")}</span>
            <span className="block text-[13px] text-muted-foreground">{t("performance.rolePrompt.hints.none")}</span>
          </span>
          {rolePreset === null && !accueilRole && <Check className="h-5 w-5 shrink-0 text-[color:var(--couleur-icones)]" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
  // GCC Louange (BC-3) : partager la mienne, garder une copie de celle d'un autre. Les Options se ferment d'abord : la
  // feuille de partage et la confirmation s'ouvrent sur le lecteur, pas sous leur voile.
  const lectureAnnotee = lectures?.[slugAnnote ?? ""];
  const peutPartager = !!app && !!onPartager && !!lectureAnnotee?.options.some((o) => o.type === "mienne");
  // Ma partition pas encore lue : « Garder une copie » l'écraserait sans le demander.
  const peutGarderCopie = !!app && !!retouche && chantsCharges?.[slugAnnote ?? ""] !== false && lectureAnnotee?.options.find((o) => o.valeur === lectureAnnotee.valeur)?.type === "partagee";
  const classeActionPartition = "flex min-h-11 w-full items-center rounded-lg px-2 py-2 text-left text-base font-medium text-[color:var(--couleur-icones)] transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted";
  const choixPartition = user && !horsLigne && slugAnnote && (peutChoisirLecture || peutRecopier) ? (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="px-1">
        <TitreRubrique id="perf-partition">{t("performance.partition")}</TitreRubrique>
        {/* Sur le site, le groupe dit « Retenu sur cet appareil » : ce choix-ci suit le compte. L'app le dit déjà en bas de ses Options. */}
        {!app && <p data-mention-compte className="px-1 pb-1 text-xs text-muted-foreground">{t("margeAffichage.retenuCompte")}</p>}
      </div>
      {peutChoisirLecture && <div role="radiogroup" aria-labelledby="perf-partition" data-je-joue-partition className="flex flex-col">
        {lectures![slugAnnote].options.map((o) => {
          const actif = lectures![slugAnnote].valeur === o.valeur;
          return (
            <button
              key={o.valeur}
              type="button"
              role="radio"
              aria-checked={actif}
              onClick={() => onChoisirLecture?.(slugAnnote, o.valeur)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-base font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${actif ? "" : "hover:bg-muted/60 active:bg-muted"}`}
              style={actif ? { background: "color-mix(in srgb, var(--couleur-icones) 12%, transparent)" } : undefined}
            >
              <span className="min-w-0 flex-1">{libelleLecture(t, o)}</span>
              {actif && <Check className="h-5 w-5 shrink-0 text-[color:var(--couleur-icones)]" aria-hidden="true" />}
            </button>
          );
        })}
      </div>}
      {peutChoisirLecture && (peutPartager || peutGarderCopie) && (
        // Deux actions, pas deux versions : un filet les sépare de la liste.
        <div className="flex flex-col border-t border-border pt-1">
          {peutPartager && (
            <button type="button" data-partager-partition onClick={() => { compter("cmd.chant.partagerPartition"); setOptionsApp(false); onPartager?.(slugAnnote); }} className={classeActionPartition}>
              {t("maPartition.partage.entree")}
            </button>
          )}
          {peutGarderCopie && (
            <button type="button" data-garder-copie onClick={() => { setOptionsApp(false); void garderCopieLue(slugAnnote); }} className={classeActionPartition}>
              {t("maPartition.partage.garderCopie")}
            </button>
          )}
        </div>
      )}
      {peutRecopier && (
        <div className="space-y-1">
          <button
            type="button"
            data-recopier-annotations
            onClick={recopierAnciennes}
            className="flex min-h-11 w-full items-center rounded-lg px-2 py-2 text-left text-base font-medium text-[color:var(--couleur-icones)] transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
          >
            {t("performance.recopier")}
          </button>
          <p className="px-2 text-xs text-muted-foreground">{t("performance.recopierAide")}</p>
        </div>
      )}
    </div>
  ) : null;
  const contenuOutils = (
    <ContenuOutils
      showTransitions={showTransitions}
      setShowTransitions={setShowTransitions}
      annotations={user ? { allume: showAnnotations, set: setShowAnnotations } : undefined}
      idees={peutHarmonie ? { allume: reglageIdees, set: (v) => { ecrireReglageIdees(uid, v); setReglageIdees(v); } } : undefined}
      onAnnoter={telephone && user && !horsLigne && (crayonPret || crayonIndispo) ? (crayonIndispo ? signalerCrayonIndispo : basculerAnnotation) : undefined}
      annoterIndispo={crayonIndispo}
      onMetronome={tempoChantId ? () => basculerMenu("metronome") : undefined}
      onReperes={telephone && reperes.length > 0 ? () => basculerMenu("reperes") : undefined}
      raccourcis={pointeurFin || clavierVu}
    />
  );

  // Couleur des boutons (FS-A) : dans la marge Affichage et, dans l'app Musiciens, dans les Options (D3).
  const paletteIcones = (
    <div className="space-y-2">
      <TitreRubrique id="perf-couleur-icones">{t("performance.iconColor")}</TitreRubrique>
      <div
        role="radiogroup"
        aria-labelledby="perf-couleur-icones"
        className="grid grid-cols-4 justify-items-center gap-1"
        onKeyDown={(e) => {
          // Radiogroup standard : ← ↑ et → ↓ passent à la teinte voisine en la choisissant (« Autre couleur » en dernier).
          const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (d === 0) return;
          e.preventDefault();
          e.stopPropagation();
          const ids = [...TEINTES.map((c) => c.id), "autre"];
          const suivant = ids[(ids.indexOf(teinteChoisie) + d + ids.length) % ids.length];
          if (suivant === "autre") setCercleOuvert(true);
          else {
            setCercleOuvert(false);
            choisirCouleur(TEINTES.find((c) => c.id === suivant)!.hex);
          }
          e.currentTarget.querySelector<HTMLElement>(`[data-teinte="${suivant}"]`)?.focus();
        }}
      >
        {TEINTES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={teinteChoisie === c.id}
            aria-label={t(`performance.iconColors.${c.id}`)}
            data-teinte={c.id}
            tabIndex={teinteChoisie === c.id ? 0 : -1}
            onClick={() => { setCercleOuvert(false); choisirCouleur(c.hex); }}
            className={`h-11 w-11 rounded-full border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              teinteChoisie === c.id ? PASTILLE_CHOISIE : ""
            }`}
            // La pastille montre la couleur telle qu'elle sera dans la barre, sur le thème courant.
            style={{ background: garderContraste(c.hex, stageTheme === "dark" ? FOND_SOMBRE : FOND_CLAIR) }}
          />
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={teinteChoisie === "autre"}
          aria-label={t("performance.iconColors.autre")}
          data-teinte="autre"
          tabIndex={teinteChoisie === "autre" ? 0 : -1}
          onClick={() => setCercleOuvert((o) => !o)}
          className={`h-11 w-11 rounded-full border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            teinteChoisie === "autre" ? PASTILLE_CHOISIE : ""
          }`}
          style={{ background: "conic-gradient(hsl(0 70% 50%), hsl(60 70% 50%), hsl(120 70% 50%), hsl(180 70% 50%), hsl(240 70% 50%), hsl(300 70% 50%), hsl(360 70% 50%))" }}
        />
      </div>
      {cercleOuvert && <CercleChromatique valeur={couleurChoix} fond={stageTheme === "dark" ? FOND_SOMBRE : FOND_CLAIR} onChange={choisirCouleur} />}
    </div>
  );

  // Vue Structure dans l'app Musiciens (§ 8 n° 18) : les îlots sont plus hauts que la barre du site, la ligne « Tonalité »
  // passait dessous. La ligne du titre (cachée tant que les îlots le répètent) s'allonge jusqu'à leur bas. Mêmes termes que
  // le `paddingTop` de la page : 1rem, l'encoche et la bande, à l'échelle du texte.
  const reserveTitreStructure = app && structureMode && barres.haut
    ? `calc(${(barres.haut + 6 - bandeH) / fontScale}px - 1rem - var(--sat, 0px) / ${fontScale})`
    : undefined;
  const variablesRacine = {
    // iPad, app en fenêtre : les pastilles d'iPadOS comptent comme une encoche (C11, pastilles.ts), dans GCC à toute
    // largeur, dans GCC Louange en fenêtre étroite (plus large, ses îlots se décalent).
    "--sat": pastilles && (telephone || !app) ? `max(env(safe-area-inset-top, 0px), ${BAS_PASTILLES}px)` : "env(safe-area-inset-top, 0px)",
    // Fenêtre plus large : elles ne mordent que le début du titre, qui se décale (globals.css) ; 1.5rem, la marge de la page.
    "--place-pastilles": app && pastilles && !telephone ? `calc(${PLACE_PASTILLES / fontScale}px - 1.5rem)` : "0px",
    "--sab": "max(env(safe-area-inset-bottom, 0px), var(--sab-retenue, 0px))",
    "--sal": "env(safe-area-inset-left, 0px)",
    "--sar": "env(safe-area-inset-right, 0px)",
    "--couleur-icones": couleurIcones,
    ...couleursAccords,
  };
  const sepiaVu = sepia && stageTheme !== "dark" ? "" : undefined;
  // Un panneau s'épingle ou se retire : la page glisse avec lui (globals.css, `page-poussee`, `page-rendue`).
  const glissement = !panneauEpingle ? "" : coquille?.phase === "entre" ? " page-poussee" : coquille?.phase === "sort" ? " page-rendue" : "";

  return (
    <FournisseurIcis value={icisDuLouange}>
    <FournisseurNoms value={ideesActives && !annotateMode}>
    <AccordsProvider actif={accordsToucher && !annotateMode} louange>
    {/* App Musiciens : fond opaque, pour que rien de la page setlist ne se voie quand la page glisse. */}
    {app && <div aria-hidden="true" data-fond-lecteur data-sepia={sepiaVu} className="fixed inset-0 z-[9998] bg-background" />}
    <div
      data-performance-mode
      data-disposition={disposition}
      data-deux-colonnes={twoColumns || undefined}
      data-barre-ouverte={showChrome ? "" : undefined}
      data-demi-page={demiActif ? "" : undefined}
      data-sepia={sepiaVu}
      data-annotation={annotateMode ? "" : undefined}
      data-cle-ancienne={cleAncienne ?? undefined}
      data-cle-page={currentPageKey}
      data-passes-pagination={passesPagination}
      // En annotation, les repères de section et les lettres de Scène passent au-dessus de l'encre et ne répondent plus au toucher.
      // `cadres-lecteur` (globals.css) : les cadres des lignes à retoucher, dessinés sans toucher à la mise en page.
      className={`fixed inset-0 z-[9999] bg-background overflow-hidden select-none [-webkit-touch-callout:none] [&[data-annotation]_[data-repere-pastille]]:pointer-events-none [&[data-annotation]_[data-scene-bouton]]:pointer-events-none cadres-lecteur${glissement}`}
      style={{
        ...variablesRacine,
        ...(reserveD ? { right: reserveD } : {}),
        ...(reserveG ? { left: reserveG } : {}),
        ...(zoneAttente !== null ? { right: "auto", width: zoneAttente } : {}),
      } as React.CSSProperties}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* ── Hidden measurement container ── */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{ opacity: 0, zIndex: -1, ...(zoneAttente !== null ? { right: "auto", width: zoneL } : {}) }}
        aria-hidden="true"
      >
        {/* Mesure à l'échelle 1, à la largeur de mise en page du contenu
            (100%/fontScale) : mêmes conditions de layout que le rendu (qui est
            agrandi par transform, sans reflow) → hauteurs exactes au pixel. */}
        <div ref={measureInnerRef} data-bord-coupure style={{ width: `calc(100% / ${fontScale})`, ...contentPadding }}>
          <ConteneurCoupure mesure>
          {blocks.map((block, i) => (
            <div
              key={block.uid}
              ref={(el) => { blockRefs.current[i] = el; }}
            >
              {!blocsCaches.has(i) && (
                <BlockRenderer
                  block={block}
                  showChordsGlobal={chordsShown}
                  showTransitions={showTransitions}
                  hideLyrics={lyricsHidden}
                  disposition={disposition}
                  showPinyinGlobal={showPinyin}
                  repeat={repeatCount.get(i)}
                  bandeau={bandeau}
                  couleurDe={structureMode && block.kind === "section" ? dpOrigin(block.section) ?? undefined : undefined}
                  feuilleRoute={structureMode}
                  reserveTitre={reserveTitreStructure}
                  transitionApres={structureMode ? transitionApres(i) : undefined}
                  tempoChant={structureMode ? tempoDuChant(i) : undefined}
                  marques={marquesDe(block)}
                  reserverConflit={!!retouche?.onConflit}
                />
              )}
            </div>
          ))}
          </ConteneurCoupure>
        </div>
        {/* Sections uniques : le rappel de chaque chant, à la largeur de la page, pour
            réserver sa vraie hauteur (il passe à la ligne quand le texte grossit). */}
        {(affichageVu === "unique" || affichageVu === "played") && (
          <div className="absolute top-0 left-0" style={{ width: `calc(100% / ${fontScale})`, ...contentPadding }}>
            {blocks.map((block, i) =>
              block.kind === "song-header" && block.steps?.length ? (
                <div key={block.uid} ref={(el) => { rappelRefs.current[i] = el; }} className="flow-root">
                  {/* Pire cas : tous les passages pleins, avec leur nuance. */}
                  <div className="mb-2">
                    <RappelRangee titre={block.title} steps={block.steps} retouches={block.retouches} pleines={new Set(block.steps.map((st) => st.section.uid))} rappel={affichageVu === "played" ? "joue" : "unique"} />
                  </div>
                </div>
              ) : null,
            )}
          </div>
        )}
        {/* Deux colonnes : la même mesure à la largeur d'une colonne (gouttière
            de 2rem, comme le rendu). Seuls les blocs qui vont en colonne y sont
            rendus : l'en-tête reste en pleine largeur, un scan 简谱 sur sa page. */}
        {twoColumns && (
          <div className="absolute top-0 left-0" data-bord-coupure style={{ width: `calc(100% / ${fontScale})`, ...contentPadding }}>
            <div style={{ width: "calc(50% - 1rem)" }}>
              <ConteneurCoupure mesure>
              {blocks.map((block, i) => (
                <div key={block.uid} ref={(el) => { blockColRefs.current[i] = el; }}>
                  {block.kind !== "song-header" && block.kind !== "jianpu-sheet" && !blocsCaches.has(i) && (
                    <BlockRenderer
                      block={block}
                      showChordsGlobal={chordsShown}
                      showTransitions={showTransitions}
                      hideLyrics={lyricsHidden}
                      disposition={disposition}
                      showPinyinGlobal={showPinyin}
                      marques={marquesDe(block)}
                      reserverConflit={!!retouche?.onConflit}
                    />
                  )}
                </div>
              ))}
              </ConteneurCoupure>
            </div>
          </div>
        )}
        {/* Téléphone couché : la même mesure en colonne, à chaque largeur où une page peut se poser avant d'être réduite. */}
        {suiteColonnes && (
          <CopiesSuite
            refs={blockSuiteRefs}
            largeurs={largeursSuite}
            blocks={blocks}
            caches={blocsCaches}
            lectures={lectures}
            fontScale={fontScale}
            paddingGauche={contentPadding.paddingLeft as string}
            paddingDroit={contentPadding.paddingRight as string}
            showChordsGlobal={chordsShown}
            showTransitions={showTransitions}
            hideLyrics={lyricsHidden}
            disposition={disposition}
            showPinyinGlobal={showPinyin}
            reserverConflit={!!retouche?.onConflit}
          />
        )}
      </div>

      {/* ── Content area ── */}
      {/* Taille de police via transform: scale + largeur/hauteur compensées,
          PAS `zoom` : zoom re-calcule la mise en page avec des arrondis propres
          au moteur (WebKit surtout) → retours à la ligne différents de la
          mesure → sections coupées en bas de page. transform ne re-met pas en
          page : le rendu est l'agrandissement exact du layout mesuré, sur tout
          appareil. La loupe d'annotation (translate + scale) se compose avec le
          même facteur, en miroir exact du canvas d'annotation (origine (0,0)). */}
      <div
        ref={contentAreaRef}
        data-bord-coupure
        className="absolute top-0 left-0 overflow-hidden"
        style={{
          zIndex: 1,
          width: `${100 / fontScale}%`,
          height: `${100 / fontScale}%`,
          transform: `scale(${fontScale})`,
          transformOrigin: "top left",
          ...renderPadding,
          ...(annotateMode && annotZoom !== 1
            ? { transform: `translate(${annotPan.x}px, ${annotPan.y}px) scale(${annotZoom * fontScale})` }
            : null),
        }}
      >
        {pages.length === 0 || !layout[currentPage] ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-sm text-muted-foreground animate-pulse">{t("performance.layout")}</p>
          </div>
        // eslint-disable-next-line react-hooks/refs -- `refPastilleFlux` est seulement transmise à `ref=` du bouton par `pastilleSuivant`, jamais lue
        ) : (() => {
          const page = layout[currentPage];
          // `blocks` peut se reconstruire sous la mise en page : le manifeste
          // 简谱 arrive en asynchrone et un chant joué sur sa partition passe
          // de N sections à un seul bloc. Le temps que la pagination se
          // recalcule, `pages` porte encore des indices trop grands.
          // shortcut: CL-1 (docs/spec-corrections-louange.md) — découpe sans appelant, gardée tant que Timothée n'a pas vu la page entière
          const renderBlock = (i: number, fit = false, tranche?: Tranche, plage?: [number, number]) => {
            const block = blocks[i];
            if (!block || blocsCaches.has(i)) return null;
            return (
              <BlockRenderer
                key={block.uid}
                block={block}
                showChordsGlobal={chordsShown}
                showTransitions={showTransitions}
                hideLyrics={lyricsHidden}
                disposition={disposition}
                showPinyinGlobal={showPinyin}
                fit={fit}
                repeat={repeatCount.get(i)}
                bandeau={bandeau}
                couleurDe={structureMode && block.kind === "section" ? dpOrigin(block.section) ?? undefined : undefined}
                feuilleRoute={structureMode}
                reserveTitre={reserveTitreStructure}
                transitionApres={structureMode ? transitionApres(i) : undefined}
                tempoChant={structureMode ? tempoDuChant(i) : undefined}
                marques={marquesDe(block)}
                onLigne={(() => {
                  if (!annotateMode || !outilRetouche || !retouche || block.kind !== "section" || blocageRetouche(block.songSlug)) return undefined;
                  const position = positionDuChant(i, block.songSlug);
                  if (position === null) return undefined;
                  const jouee = block.keyChange ?? block.songKey;
                  const cle = block.capo ? getTransposedKey(jouee, -block.capo) : jouee;
                  return (ligne: ChordProLine, sectionUid?: string) => {
                    setAideRetouche(false);
                    retouche.onLigne({ slug: block.songSlug!, position, sectionUid, unique: affichageVu === "unique", cible: outilRetouche, cle }, ligne);
                  };
                })()}
                reserverConflit={!!retouche?.onConflit}
                plage={plage}
                onConflit={(() => {
                  // BC-7c : seulement Crayon ouvert sur Accord ou Paroles (un toucher de travers en jouant ne décide rien).
                  if (!annotateMode || !outilRetouche || !retouche?.onConflit || block.kind !== "section" || !block.songSlug || blocageRetouche(block.songSlug)) return undefined;
                  const slug = block.songSlug;
                  return (index: number, choix: "mienne" | "chant") => retouche.onConflit!(slug, index, choix);
                })()}
                onJianpu={(() => {
                  // BC-7b : outil Accord sur un scan, mêmes gardes que les lignes (ma partition lue, je lis la mienne).
                  if (!annotateMode || outilRetouche !== "accord" || !retouche?.onJianpu || block.kind !== "jianpu-sheet" || blocageRetouche(block.songSlug)) return undefined;
                  const ou = { slug: block.songSlug, position: block.position };
                  return (next: JianpuChords) => { setAideRetouche(false); return retouche.onJianpu!(ou, next); };
                })()}
                onPaveScan={() => setAideRetouche(false)}
                tranche={tranche && block.kind === "jianpu-sheet" ? { ...tranche, ...bornesX(block.entry.pages[block.pageIndex]?.w ?? 0, jianpuMarges?.[block.songSlug]?.[block.pageIndex]) } : undefined}
              />
            );
          };
          // Tête de feuille d'un scan certifié : hauteur exacte de la barre de titre, repères des sections de la page allumés.
          const teteFeuille = (b: PerformanceBlock | undefined, tr: Pick<Tranche, "premiere" | "derniere">) => ({
            // La bande des temps (MT-1) se pose en haut de la tête, sous l'encoche (A13) : le contenu de la tête commence dessous.
            hauteur: barres.haut ? `${(barres.haut + bandeH) / fontScale}px` : `calc(var(--sat, 0px) / ${fontScale} + ${bandeH / fontScale}px)`,
            encoche: `calc(var(--sat, 0px) / ${fontScale} + ${bandeH / fontScale}px)`,
            allumes: b?.kind === "jianpu-sheet" ? sectionsDeTranche(jianpuSections?.[b.songSlug]?.sections ?? [], b.pageIndex + 1, tr) : new Set<string>(),
          });
          const lignesDePage = (b: PerformanceBlock | undefined) => (b?.kind === "jianpu-sheet" ? jianpuSystemes?.[b.songSlug]?.pages[b.pageIndex]?.lignes.length ?? 0 : 0);
          // L'écran de scan de la page `p` (la page courante, ou l'une des deux de la demi-page).
          const scanDePage = (p: number) => {
            const pg = layout[p];
            const sheetIdx = pg.cols[0][0];
            const dernierDuChant = pages.length > 0 && p === songEndPage;
            return (
              <PageScan
                sheet={blocks[sheetIdx]}
                showTransitions={showTransitions}
                colonneScan={colonneScan}
                isLastPageOfSong={dernierDuChant}
                nextEntry={nextEntry}
                onSuivant={() => goToPage(nextSongPage, pages.length)}
                // La pastille flottante (44 px, à 8 px au-dessus de la barre du bas) ne recouvre plus le scan : sa place est gardée dessous.
                reserveBas={dernierDuChant && nextEntry && !colonneScan ? 56 / fontScale : 0}
                tete={scanCertifie(blocks[sheetIdx]) ? teteFeuille(blocks[sheetIdx], { premiere: 0, derniere: lignesDePage(blocks[sheetIdx]) - 1 }) : undefined}
                defile={scanDefile ? rapportPage(blocks[sheetIdx]) : undefined}
                pastilleTourne={!!jianpuSystemes && !jianpuSystemes[(blocks[sheetIdx] as Extract<typeof blocks[number], { kind: "jianpu-sheet" }>).songSlug] && ecran.largeur < 768 && ecran.hauteur > ecran.largeur}
              >
                {renderBlock(sheetIdx, true, pg.tranche)}
              </PageScan>
            );
          };
          if (demiActif) {
            // Lot FS-E : le haut de la page suivante au-dessus du filet, la fin de la page en cours dessous.
            // Deux écrans d'un même scan (lot JP-B) : chaque calque est un écran de scan (tête de feuille comprise, celle de
            // l'écran suivant en haut) ; la coupe tombe entre deux lignes du scan, mesurées sur `data-jianpu-lignes`.
            const surScan = page.fit;
            const texteDePage = (p: number) => {
              const idx = pages[p] ?? [];
              const entree = songEntries.reduce((acc, e) => (e.index <= (idx[0] ?? 0) ? e : acc), songEntries[0]);
              const avecRappel = !!entree && ((idx[0] ?? -1) > entree.index || !!layout[p].suite?.sansEntete);
              const r = (affichageVu === "unique" || affichageVu === "played") && avecRappel ? entree.block.steps : undefined;
              const pleines = new Set(idx.flatMap((i) => {
                const b = blocks[i];
                return b?.kind === "section" ? (b.occurrenceUids ?? []) : [];
              }));
              return (
                <ConteneurCoupure className={layout[p].etire ? "h-full" : undefined}>
                  <PageTexte
                    page={layout[p]}
                    rappel={r}
                    rappelRef={p === currentPage ? refDemiRappel : refDemiRappelHaut}
                    rappelTrame={r ? <RappelRangee titre={entree?.block.title} steps={r} retouches={entree?.block.retouches} pleines={pleines} rappel={affichageVu === "played" ? "joue" : "unique"} /> : null}
                    affichageVu={affichageVu}
                    currentPage={p}
                    scaledBodyRef={refDemiCorps}
                    renderBlock={(i, plage) => renderBlock(i, false, undefined, plage)}
                    reserveHaut={avecRappel ? reserveBarre : 0}
                    sansIndice
                  />
                </ConteneurCoupure>
              );
            };
            return (
              <DemiPage
                clePage={`${currentPage}|${fontScale}|${showChords}${showTransitions}${hideLyrics}${disposition}|${affichageVu}|${twoColumns}${suiteColonnes}|${passesPagination}|${coupureEcran}`}
                rendreHaut={() => (surScan ? scanDePage(currentPage + 1) : texteDePage(currentPage + 1))}
                rendreBas={() => (surScan ? scanDePage(currentPage) : texteDePage(currentPage))}
                part={demiPart}
                onPart={setDemiPartEtat}
                onPartFin={(v) => { setDemiPartEtat(v); setDemiPartPref(v); }}
                fontScale={fontScale}
                contentPadding={surScan ? renderPadding : contentPadding}
                nom={t("performance.halfPageHandle")}
                onEchec={echecDemi}
                onZones={setZonesDemi}
              />
            );
          }
          if (page.fit) return scanDePage(currentPage);
          return (
            <ConteneurCoupure className={page.etire ? "h-full" : undefined}>
            <PageTexte
              page={page}
              rappel={rappel}
              rappelRef={rappelRef}
              rappelTrame={rappel ? (
                <RappelRangee
                  titre={currentEntry?.block.title}
                  steps={rappel}
                  retouches={currentEntry?.block.retouches}
                  pleines={sectionsDeLaPage}
                  rappel={affichageVu === "played" ? "joue" : "unique"}
                  cle={!rangeeUnique ? undefined : armure ? (
                    <div data-armure-flottante className="shrink-0" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>{armure}</div>
                  ) : <span aria-hidden />}
                />
              ) : null}
              affichageVu={affichageVu}
              currentPage={currentPage}
              scaledBodyRef={scaledBodyRef}
              renderBlock={(i, plage) => renderBlock(i, false, undefined, plage)}
              reserveHaut={currentEntry && ((currentPageIndices[0] ?? -1) > currentEntry.index || sansEntete) && !rangeeUnique ? reserveBarre : 0}
              pastille={isLastPageOfSong && nextEntry && !colonneScan ? pastilleSuivant(`pointer-events-auto max-w-full border-border/60 ${pastilleCouverte ? "invisible" : ""}`, refPastilleFlux, pastilleCouverte) : null}
            />
            </ConteneurCoupure>
          );
        })()}
      </div>

      {(armureFlottante || titreCourant) && !rangeeUnique && (
        <div
          className="pointer-events-none absolute flex items-center justify-end gap-3"
          style={{ zIndex: 25, top: "calc(var(--sat, 0px) + 24px)", left: "calc(var(--sal, 0px) + 24px)", right: "calc(var(--sar, 0px) + 24px)" }}
        >
          {titreCourant && (
            <p
              data-titre-courant
              className={`min-w-0 flex-1 truncate text-[15px] font-semibold leading-tight text-muted-foreground ${titreCourant.language === "zh" ? KaiTiFont.className : gelasio_font.className}`}
            >
              {titreCourant.title}
            </p>
          )}
          {armureFlottante && (
            <div
              data-armure-flottante
              className="pointer-events-auto"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
            >
              {armure}
            </div>
          )}
        </div>
      )}

      {ligneVisible && premiereEntree && (
        <div
          data-premiere-entree
          role="status"
          className="fixed left-1/2 flex w-max max-w-[min(420px,calc(100vw-16px))] -translate-x-1/2 items-center gap-1 rounded-2xl border border-border bg-popover/90 py-1 pl-4 pr-1 text-foreground shadow-[0_8px_28px_rgba(28,28,30,.22)] backdrop-blur-xl dark:shadow-[0_8px_28px_rgba(0,0,0,.5)] max-[430px]:w-[calc(100vw-48px)] max-[430px]:bg-popover"
          style={{ "--couleur-icones": couleurMenus, zIndex: 25, top: showChrome ? `${barres.haut + 4}px` : "calc(var(--sat, 0px) + 4px)" } as React.CSSProperties}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onPointerCancel={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="min-w-0 flex-1 text-[15px] leading-snug text-foreground">
            {t(`performance.planning.regle.${premiereEntree}`)}
          </span>
          <button
            type="button"
            data-premiere-entree-changer
            onClick={() => { setLigneEntree(false); setShowChrome(true); if (app) setOptionsApp(true); else setPopoverOuvert("affichage"); }}
            className="min-h-11 shrink-0 rounded-lg px-3 text-[15px] font-semibold text-[color:var(--couleur-icones)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("performance.planning.changer")}
          </button>
        </div>
      )}

      {pastilleVisible && rolePlanning && (
        <div
          data-pastille-planning
          role="status"
          className="fixed left-1/2 flex w-[304px] max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-1 rounded-2xl border border-border bg-popover/90 py-1 pl-4 pr-1 text-foreground shadow-[0_8px_28px_rgba(28,28,30,.22)] backdrop-blur-xl dark:shadow-[0_8px_28px_rgba(0,0,0,.5)] max-[430px]:w-[calc(100vw-48px)] max-[430px]:bg-popover"
          style={{ "--couleur-icones": couleurMenus, zIndex: 25, top: showChrome ? `${barres.haut + 4}px` : "calc(var(--sat, 0px) + 4px)" } as React.CSSProperties}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onPointerCancel={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {etatPastille === "accepte" ? (
            <>
              <span className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-foreground">
                {t("performance.planning.done", { role: t(`performance.roles.${rolePlanning}`) })}
              </span>
              <button
                type="button"
                data-pastille-annuler
                onClick={annulerRolePlanning}
                className="min-h-11 shrink-0 rounded-lg px-3 text-[15px] font-semibold text-[color:var(--couleur-icones)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("performance.planning.undo")}
              </button>
            </>
          ) : (
            <button
              type="button"
              data-pastille-accepter
              onClick={accepterRolePlanning}
              className="min-h-11 min-w-0 flex-1 rounded-lg py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="block text-[13.5px] leading-snug text-muted-foreground">
                {t("performance.planning.today", { instrument: t(`performance.planning.instrument.${rolePlanning}`) })}
              </span>
              <span className="block text-[15px] font-bold leading-snug text-[color:var(--couleur-icones)]">
                {t("performance.planning.switch", { role: t(`performance.roles.${rolePlanning}`) })}
              </span>
            </button>
          )}
          <button
            type="button"
            data-pastille-fermer
            aria-label={t("performance.planning.dismiss")}
            onClick={() => setEtatPastille("fini")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}

      {annotationsIndispo && (
        <div
          data-annotations-indisponibles
          role="status"
          className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ zIndex: 5, top: "calc(0.5rem + env(safe-area-inset-top, 0px))" }}
        >
          <span className="text-xs text-muted-foreground bg-background/85 backdrop-blur px-3 py-1 rounded-full border border-border/60">
            {t("performance.annotationsIndisponibles")}
          </span>
        </div>
      )}

      {/* ── L5 : des annotations existent à une autre taille de texte ── */}
      {alerteAnnotations && tailleAnnotee !== null && (
        <div
          data-alerte-annotations
          className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ zIndex: 6, top: showChrome ? `${barres.haut + 8}px` : "calc(var(--sat, 0px) + 0.5rem)" }}
        >
          <div className="flex max-w-[92%] flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-border/60 bg-background/90 px-4 py-1 text-sm text-muted-foreground backdrop-blur">
            <span>{t("performance.annotAutreTaille", { taille: Math.round(tailleAnnotee * 100) })}</span>
            <button
              type="button"
              onClick={() => appliquerTaille(tailleAnnotee)}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="pointer-events-auto min-h-11 px-2 font-semibold text-foreground underline underline-offset-2"
            >
              {t("performance.annotRevenir")}
            </button>
          </div>
        </div>
      )}

      {/* ── Lot CV : des traits existent sous l'ancienne composition de la page (vers coupés depuis) ── */}
      {alerteComposition && (
        <div
          data-alerte-composition
          className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ zIndex: 6, top: showChrome ? `${barres.haut + 8}px` : "calc(var(--sat, 0px) + 0.5rem)" }}
        >
          <div className="flex max-w-[92%] flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-border/60 bg-background/90 px-4 py-1 text-sm text-muted-foreground backdrop-blur">
            <span>{t("performance.annotAncienneMiseEnPage")}</span>
          </div>
        </div>
      )}

      {/* ── S1 : l'ancienne annotation de la page a été dessinée sur un écran d'une autre taille (elle ne s'affiche pas) ── */}
      {alerteAutreEcran && (
        <div
          data-alerte-autre-ecran
          className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ zIndex: 6, top: `${barres.haut + 8}px` }}
        >
          <div className="max-w-[92%] rounded-2xl border border-border/60 bg-background/90 px-4 py-1 text-center text-sm text-muted-foreground backdrop-blur">
            {t("performance.annotAutreEcran", { w: alerteAutreEcran.w, h: alerteAutreEcran.h })}
          </div>
        </div>
      )}

      {/* ── « Ensuite : … » sur la dernière page d'un chant : touchable, sans confirmation.
          Dans le flux (PageTexte) quand la pagination lui a gardé la place ; posée en absolu sinon (vue structure),
          ou quand la barre du bas, affichée, couvre la pastille du flux. ── */}
      {isLastPageOfSong && nextEntry && !colonneScan && (layout[currentPage]?.suivant === undefined || pastilleCouverte || demiActif) && (
        <div
          className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ zIndex: 5, bottom: showChrome ? `${barres.bas + 8}px` : "calc(0.625rem + var(--sab, 0px))" }}
        >
          {pastilleSuivant("pointer-events-auto max-w-[92%] border-border/60 bg-background/85 backdrop-blur")}
        </div>
      )}

      {/* ── Anciennes annotations par page (lecture seule, jusqu'à MP-6) ── */}
      {showAnnotations && !scanDefile && !demiActif && (!annotateMode || annotZoom === 1) && annotations && annotations.strokes.length > 0 && (
        <StrokesLayer data={annotations} fond={fondTrait} />
      )}
      {/* ── Traits accrochés au texte : lecture (les miens, et ceux de la partition partagée que je lis) ── */}
      {showAnnotations && !scanDefile && !annotateMode && !demiActif && projection.strokes.length > 0 && (
        <StrokesLayer data={donneesTout} fond={fondTrait} />
      )}
      {/* Demi-page : les anciennes annotations en lecture seule, la page suivante dans la zone haute, la page en cours dans la zone basse (rognés et décalés comme leur texte) ; les traits accrochés suivent le texte de chaque zone (rognés à la zone). */}
      {showAnnotations && !annotateMode && demiActif && zonesDemi && (() => {
        const clip = (zs: Array<[number, number, number, number]>) => `path("${zs.map(([x0, y0, x1, y1]) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`).join("")}")`;
        return (
          <>
            {annotationsSuivante && annotationsSuivante.strokes.length > 0 && <StrokesLayer data={annotationsSuivante} clip={clip(zonesDemi.haut)} fond={fondTrait} />}
            {annotations && annotations.strokes.length > 0 && <StrokesLayer data={annotations} clip={clip(zonesDemi.bas)} decalage={zonesDemi.decalage} fond={fondTrait} />}
            {projectionHaut.strokes.length > 0 && <StrokesLayer data={donneesHaut} clip={clip(zonesDemi.haut)} fond={fondTrait} />}
            {projectionBas.strokes.length > 0 && <StrokesLayer data={donneesBas} clip={clip(zonesDemi.bas)} fond={fondTrait} />}
          </>
        );
      })()}
      {/* Crayon : le canvas édite mes traits seulement ; ceux d'un autre restent dessous, en lecture (hors loupe). */}
      {annotateMode && showAnnotations && annotZoom === 1 && tracesAutres.length > 0 && (
        <StrokesLayer data={donneesAutres} clipPath={clipEncre} fond={fondTrait} />
      )}
      {/* Lot BC : avec Accord ou Paroles on ne trace plus ; mes traits restent visibles, les lignes reçoivent le toucher. */}
      {annotateMode && outilRetouche && <StrokesLayer data={donneesMiens} clipPath={clipEncre} fond={fondTrait} />}
      {annotateMode && !outilRetouche && (
        <AnnotationCanvas
          data={donneesMiens}
         
          clipPath={clipEncre}
          cle={currentPage}
          signe={signeCle ? SIGNES.find((e) => e.cle === signeCle) : null}
          unite={(x, y) => (contentAreaRef.current ? uniteProche(contentAreaRef.current, loupe, x, y) : 16)}
          tool={gommeCrayon ? "eraser" : prereglages[prereglageActif].outil}
          color={prereglages[prereglageActif].couleur}
          size={prereglages[prereglageActif].taille}
          alpha={prereglages[prereglageActif].alpha}
          fond={fondTrait}
          tailleGomme={tailleGomme}
          inerte={etatTraits === "chargement" || etatTraits === "indisponible"}
          doigtLibre={doigtLibre}
          contactInitial={contactInitial}
          onTraitStylet={surTraitStylet}
          // Une paume posée avant le stylet ne tourne pas la page en se levant.
          onDebutGeste={() => { gesteNote.current = new Set(); tapStart.current = null; }}
          origineDe={(s) => projection.origines.get(s)}
          onTexteModifie={modifierTexteCrayon}
          onChange={surTracesCrayon}
          zoom={annotZoom}
          pan={annotPan}
          onZoomPanChange={(z, p) => { setAnnotZoom(z); setAnnotPan(p); }}
        />
      )}

      {/* Doigt qui dessine : deux onglets de 44 px aux bords tournent la page (le stylet n'y tourne rien) ; sinon les zones latérales. */}
      {annotateMode && (!doigtLibre || outilRetouche) && (["prec", "suiv"] as const).map((sens) => (
        <OngletPage
          key={sens}
          sens={sens}
          label={t(sens === "prec" ? "performance.tools.prevPage" : "performance.tools.nextPage")}
          onTourner={() => tourner(sens === "prec" ? -1 : 1)}
        />
      ))}
      {anneau && (
        <svg data-anneau-appui aria-hidden="true" viewBox="0 0 44 44" className="pointer-events-none absolute h-11 w-11" style={{ left: anneau.x - 22, top: anneau.y - 22, zIndex: 30, color: "var(--couleur-icones)" }}>
          <circle ref={remplirAnneau} cx="22" cy="22" r="19" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={CIRCONFERENCE_ANNEAU} strokeDashoffset={CIRCONFERENCE_ANNEAU} transform="rotate(-90 22 22)" />
        </svg>
      )}
      {/* Lot BC : pourquoi Accord et Paroles ne répondent pas sur cette page, et ce qui les rend ; ou, la première fois, ce qu'ils font. Sous la barre du haut ; au téléphone, au-dessus de celle du bas. */}
      {annotateMode && noteRetouche && (
        <div
          data-note-retouche={blocagePage ?? "aide"}
          className="pointer-events-none absolute inset-x-2 flex justify-center"
          style={{ zIndex: 30, ...(telephone ? { bottom: `${barres.bas + 8}px` } : { top: `${barres.haut + 8}px` }) }}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className="pointer-events-auto material-panel flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-4 py-2 text-sm text-foreground [box-shadow:var(--shadow-flottant)]"
          >
            <span role="status" className={noteRetouche.action ? "" : "flex min-h-11 items-center"}>{noteRetouche.texte}</span>
            {noteRetouche.action && (
              <button type="button" onClick={noteRetouche.agir} className="min-h-11 rounded-lg px-2 font-semibold text-[color:var(--couleur-icones)] underline underline-offset-2 hover:bg-muted/60">
                {noteRetouche.action}
              </button>
            )}
          </div>
        </div>
      )}
      {/* Conteneur live toujours présent : son texte change à l'affichage, les lecteurs d'écran l'annoncent. */}
      <div role="status" data-avis-doigt className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ zIndex: 30, bottom: "calc(5rem + var(--sab, 0px))" }}>
        {avisDoigt && (
          <div onPointerDown={(e) => { e.stopPropagation(); setAvisDoigt(false); }} className="pointer-events-auto material-panel rounded-xl px-4 py-2 text-sm text-foreground [box-shadow:var(--shadow-flottant)]">
            {t(avisDoigt === "indispo" ? "performance.crayonIndispo" : "performance.tools.fingerNotice")}
          </div>
        )}
      </div>

      <div role="status" data-avis-son className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ zIndex: 30, bottom: "calc(5rem + var(--sab, 0px))" }}>
        {avisSon && (
          <div className="material-panel rounded-xl px-4 py-2 text-sm text-foreground [box-shadow:var(--shadow-flottant)]">{t("panneauMetronome.sonCoupe")}</div>
        )}
      </div>

      <div role="status" data-avis-chant className="pointer-events-none absolute inset-x-2 flex justify-center" style={{ zIndex: 30, bottom: "calc(5rem + var(--sab, 0px))" }}>
        <AvisTraitsNonGardes />
        {avisChant && (
          <div className="material-panel rounded-xl px-4 py-2 text-sm text-foreground [box-shadow:var(--shadow-flottant)]">{t("performance.songOpenError")}</div>
        )}
      </div>

      {/* ── Métronome visuel : liseré silencieux, sous le chrome ── */}
      {metronome ? (
        <BandeTemps
          tempo={tempoAffiche}
          mesure={mesureBande}
          accents={accents}
          marche={metroMarche}
          pos={posMetro}
          onMarche={basculerMarche}
          onOuvrir={() => { if (!app) { basculerMenu("metronome"); return; } choisirOngletMetro("metronome"); setPopoverOuvert(null); setMenuApp((m) => (m === "metronome" ? null : "metronome")); }}
          top={showChrome ? `${barres.haut}px` : "var(--sat, 0px)"}
          telephone={telephone}
        />
      ) : null}

      {/* ── Chrome (auto-hide overlay) ── */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{ opacity: showChrome ? 1 : 0, zIndex: 20 }}
        aria-hidden={!showChrome}
        inert={!showChrome}
      >
        {annotateMode ? (
          <BarreAnnotation
            barreRef={barreHautRef}
            barreBasRef={barreBasRef}
            showChrome={showChrome}
            disposition={telephone ? "telephone" : ecran.largeur >= 1024 ? "large" : "tablette"}
            prereglages={prereglages}
            actif={prereglageActif}
            fond={fondTrait}
            gomme={gommeCrayon}
            tailleGomme={tailleGomme}
            signe={signeCle}
            onSigne={(cle) => { setSigneCle(cle); setGommeCrayon(false); }}
            onPrendre={(i) => { setPrereglageActif(i); setGommeCrayon(false); setSigneCle(null); }}
            onModifier={modifierPrereglage}
            onGomme={(actif) => { setGommeCrayon(actif); if (actif) setSigneCle(null); }}
            onTailleGomme={setTailleGomme}
            onAnnuler={() => defaireCrayon("annuler")}
            onRetablir={() => defaireCrayon("retablir")}
            peutAnnuler={!!slugVise && peutAnnuler(historique, slugVise)}
            peutRetablir={!!slugVise && peutRetablir(historique, slugVise)}
            onPagePrec={() => goToPage(currentPage - 1, pages.length)}
            onPageSuiv={() => goToPage(currentPage + 1, pages.length)}
            peutPrec={currentPage > 0}
            peutSuiv={currentPage < pages.length - 1}
            page={currentPage}
            pages={pages.length}
            zoom={annotZoom}
            onZoom={zoomerPar}
            onZoom100={() => { setAnnotZoom(1); setAnnotPan({ x: 0, y: 0 }); }}
            onToutEffacer={toutEffacer}
            onTermine={basculerAnnotation}
            doigtLibre={doigtLibre}
            onDoigtLibre={reglerDoigtLibre}
            etat={etatTraits}
            retouche={retouche ? { outil: outilRetouche, onOutil: (o) => prendreOutilRetouche(o === "dernier" ? dernierOutilRetouche.current : o), bloque: !!blocagePage && !(blocagePage === "scan" && accordsDuScan), sansParoles: accordsDuScan } : undefined}
          />
        ) : app ? (
          <Ilots
            barreRef={barreHautRef}
            visible={showChrome}
            telephone={telephone}
            etroit={telephone || reserveG > 0}
            ligne1={<>{titreIlot}{!telephone && songPageCount > 0 && <span className="font-normal">, {t("appMusiciens.ilots.pageDe", { n: songPageIdx + 1, total: songPageCount })}</span>}</>}
            ligne2={ligne2Ilot}
            ouvert={boutonOuvert}
            annoter={!!(user && !horsLigne && (crayonPret || crayonIndispo))}
            iconeMetronome={ongletMetro}
            onBouton={boutonIlot}
          />
        ) : (
        <BarreHaut
          barreRef={barreHautRef}
          showChrome={showChrome}
          currentSong={currentSong}
          setlistTitle={currentSong ? setlistTitle : currentEntry?.block.title ?? setlistTitle}
          compositeur={currentEntry?.block.artist || undefined}
          armure={showChrome ? armure : undefined}
          annotateMode={annotateMode}
          menuOuvert={popoverOuvert}
          avecReperes={reperes.length > 0}
          onAnnoter={user && !horsLigne && (crayonPret || crayonIndispo) ? (crayonIndispo ? signalerCrayonIndispo : basculerAnnotation) : undefined}
          annoterIndispo={crayonIndispo}
          onMenu={basculerMenu}
          onQuitter={onClose}
          bande={metronome}
          tempoRegle={tempoPasse ?? tempoLiseret}
          marche={metroMarche}
          onMarche={basculerMarche}
        />
        )}

        {app && !(annotateMode && telephone) ? <BarrePoints
          barreRef={barreBasRef}
          visible={showChrome}
          pageCount={pages.length}
          currentPage={currentPage}
          reperesChants={reperesChants}
          goToPage={goToPage}
        /> : !(annotateMode && telephone) && <BarreBas
          barreRef={barreBasRef}
          showChrome={showChrome}
          pageCount={pages.length}
          currentPage={currentPage}
          reperesChants={reperesChants}
          goToPage={goToPage}
        />}
      </div>

      {/* ── Menus du mode (FS-B) : popover sous l'icône à partir de md, feuille du bas au téléphone ── */}
      <MenuLouange id="setlist" titre={t("performance.songList")} ouvert={popoverOuvert === "setlist"} onOuvertChange={(o) => !o && fermerMenu("setlist")} align="start" couleur={couleurMenus} titreVisible={setlistTitle}>
        <ContenuSetlist
          setlistDate={setlistDate}
          songEntries={songEntries}
          pages={pages}
          currentSongEntryIdx={currentSongEntryIdx}
          goToPage={goToPage}
          onFermer={() => fermerMenu("setlist")}
          chargerToutesSetlists={chargerToutesSetlists}
          onOuvrirSetlist={onOuvrirSetlist}
          onRetirer={retirer}
          retour={retour}
          onglets={onJouerChant ? <OngletsSetlist onglet={ongletSetlist} onChange={setOngletSetlist} /> : undefined}
          tousLesChants={onJouerChant && ongletSetlist === "chants"
            ? <ContenuTousLesChants slugsDansSetlist={new Set(songEntries.flatMap((e) => e.block.songSlug && Number.isInteger(e.block.position) ? [e.block.songSlug] : []))} onJouer={jouer} slugsCharges={Object.keys(contents)} onFermer={() => fermerMenu("setlist")} autoFocus={focusRecherche} />
            : undefined}
        />
      </MenuLouange>

      <MenuLouange id="reperes" titre={t("performance.reperes")} ouvert={popoverOuvert === "reperes"} onOuvertChange={(o) => !o && fermerMenu("reperes")} align="start" couleur={couleurMenus}>
        <ContenuReperes reperes={reperes} currentPage={currentPage} goToPage={goToPage} pageCount={pages.length} onFermer={() => fermerMenu("reperes")} />
      </MenuLouange>

      {/* Panneau Métronome : remplace la feuille Tempo ; il remplacera la marge « Affichage » quand elle sera montée en louange (RU-5). */}
      {!app && panneauMetronome}
      <MenuLouange id="outils" titre={t("performance.toolsMenu")} ouvert={popoverOuvert === "outils"} onOuvertChange={(o) => !o && fermerMenu("outils")} couleur={couleurMenus}>
        {contenuOutils}
      </MenuLouange>

      <VoletHarmonieLouange
        volet={peutHarmonie && !annotateMode ? voletHarmonie : null}
        onClose={() => setVoletHarmonie(null)}
        // BC-8 : mêmes gardes que le Crayon (ma partition lue, je lis la mienne) ; le volet se ferme, les accords changés se voient.
        onEssayer={retouche?.onEssayer && voletHarmonie && !blocageRetouche(voletHarmonie.slug) ? (idee) => { retouche.onEssayer!(idee); setVoletHarmonie(null); } : undefined}
      />
    </div>
    {/* App Musiciens : les calques sont hors de la racine, que l'épinglage d'un panneau fait glisser et qui ne couvre pas
        les panneaux de la coquille. */}
    {app && <div className="select-none" style={{ display: "contents", ...variablesRacine } as React.CSSProperties}>
      <Presence ouvert={menuApp === "metronome"}>{() => (
        <PopoverMetronome onglet={ongletMetro} setOnglet={choisirOngletMetro} cle={cleJouee} couleur={garderContraste(couleurChoix, SURFACE_MENU_SOMBRE)} metronome={panneauMetronome} onFermer={() => setMenuApp(null)} />
      )}</Presence>
      <Presence ouvert={optionsApp}>{() => (
        <OptionsAffichage
          onFermer={() => setOptionsApp(false)}
          sombre={stageTheme === "dark"}
          deuxColonnes={twoColumnsAvailable ? { on: twoColumnsPref !== "0", basculer: toggleTwoColumns } : undefined}
          demi={{ on: demiOn, basculer: basculerDemi }}
          theme={themeLecteur}
          choisirTheme={choisirTheme}
          ordre={affichageVu}
          choisirOrdre={changeAffichage}
          jianpu={hasJianpuSheets && !structureMode ? { on: interrupteurAllume(jianpuPrefVu), set: (v) => onJianpuPrefChange(prefDepuisInterrupteur(v)) } : undefined}
          accords={{ on: chordsShown, set: poserAccords }}
          accordsToucher={reglageAccords}
          paroles={{ on: !lyricsHidden, set: poserParoles }}
          pinyin={aPinyin ? { on: showPinyin, set: toggleShowPinyin } : undefined}
          couleurIcones={garderContraste(couleurChoix, SURFACE_MENU_SOMBRE)}
          jeJoue={{ choisi: t(rolePreset ? `performance.roles.${rolePreset}` : "performance.rolePrompt.none"), choix: choixRole }}
          notation
          uid={uid}
          lecture={choixPartition ?? undefined}
          taille={{ valeur: fontScale, plus: () => changeFontScale(0.1), moins: () => changeFontScale(-0.1), min: fontScale <= MIN_FONT_SCALE || annotateMode, max: fontScale >= MAX_FONT_SCALE || annotateMode }}
          couleurAccords={<ChoixCouleurAccords variante="panneau" theme={stageTheme} sansMention surSombre />}
          couleurBoutons={paletteIcones}
          // Sur la surface sombre des Options : la couleur des icônes, noire sur un thème clair, y était illisible (§ 8 n° 9).
          disposition={<ChoixDisposition variante="panneau" souple langue={currentEntry?.block.language === "zh" ? "zh" : "fr"} couleur={garderContraste(couleurChoix, SURFACE_MENU_SOMBRE)} disposition={disposition} changeDisposition={changeDisposition} />}
        />
      )}</Presence>
      {coquille?.rendu === "sections" && (
        <FournisseurPhase value={coquille.phase}>
        <PanneauSections
          epingle={panneauEpingle}
          sections={sectionsApp}
          reperes={reperesApp}
          sommaire={sommaireApp}
          pageCourante={currentPage}
          debutChant={Math.max(0, songStartPage)}
          onAller={allerApp}
          onRetirerRepere={(page) => { if (entreeSlug) setMarques({ slug: entreeSlug, pages: basculerPageMarquee(entreeSlug, page - songStartPage) }); }}
          onFermer={() => setPanneauG(null)}
        />
        </FournisseurPhase>
      )}
      <Presence ouvert={menuApp === "menuChant"}>{() => (
        <MenuChant
          cle={cleModifiable ? cleJouee : undefined}
          tonalite={armure && astArmure?.metadata.key && currentEntry ? (
            <FenetreTonalite
              titre={currentEntry.block.title}
              langue={currentEntry.block.language === "zh" ? "zh" : "fr"}
              tonaliteOrigine={astArmure.metadata.key}
              tonaliteReco={astArmure.metadata.recommendedKey}
              tonaliteEquipe={cleBase}
              tonalite={cleJouee!}
              onChange={poserCle}
              // Menu du chant de l'app : la tonalité personnelle part sur le compte (D19).
              portee="compte"
              capo={capoActive ? currentCapo : undefined}
              onCapo={capoActive ? (n) => setCapo(entreeSlug!, Math.min(11, n)) : undefined}
              onChangerEquipe={onChangerEquipe && !surAjout ? (k) => onChangerEquipe(entreeSlug!, k, currentEntry?.block.position) : undefined}
            />
          ) : undefined}
          onMaVersion={onMaVersion && entreeSlug && (dansSetlistLue || app?.chantSeul) && chantsCharges?.[entreeSlug] !== false ? () => void ouvrirMaVersion(entreeSlug) : undefined}
          marquee={songStartPage >= 0 && marquesChant.includes(currentPage - songStartPage)}
          onMarquer={basculerMarque}
          ajout={ajoutMenu}
          onAjouterAutre={entreeSlug ? () => { coquille?.setAAjouter({ slug: entreeSlug, titre: currentEntry?.block.title ?? entreeSlug, cle: astArmure?.metadata.recommendedKey ?? null }); setPanneauG("setlists"); } : undefined}
          onSections={telephone || reserveG > 0 ? () => setPanneauG("sections") : undefined}
          onAfficherDansChants={() => coquille?.montrerDansChants()}
          onFermer={() => setMenuApp(null)}
        />
      )}</Presence>
      <Presence ouvert={outilsApp} sortie={SORTIE_PANNEAU}>{() => (
        <PanneauOutils
          epingle={false}
          onAnnoter={user && !horsLigne && (crayonPret || crayonIndispo) ? (crayonIndispo ? signalerCrayonIndispo : basculerAnnotation) : undefined}
          onMaVersion={onMaVersion && entreeSlug && (dansSetlistLue || app?.chantSeul) && chantsCharges?.[entreeSlug] !== false ? () => void ouvrirMaVersion(entreeSlug) : undefined}
          idees={peutHarmonie ? { allume: reglageIdees, set: (v) => { ecrireReglageIdees(uid, v); setReglageIdees(v); } } : undefined}
          onMetronome={() => { choisirOngletMetro("metronome"); setMenuApp("metronome"); }}
          onDiapason={() => { choisirOngletMetro("diapason"); setMenuApp("metronome"); }}
          onReglages={() => setOptionsApp(true)}
          onFermer={() => setOutilsApp(false)}
        />
      )}</Presence>
      <Presence ouvert={menuApp === "rechercher"}>{() => (
        <Rechercher
          sections={sectionsCherchables}
          debutChant={Math.max(0, songStartPage)}
          slugCourant={entreeSlug}
          onAller={allerApp}
          onFermer={() => setMenuApp(null)}
        />
      )}</Presence>
    </div>}
    {/* Marge « Affichage » (RU-5) : Je joue et Options fusionnés. Hors de la racine du mode, qui se raccourcit de sa place
        (320 px à droite dès 1 024 px, sinon 40 % en bas) : rien de la musique dessous. */}
    <div style={{ display: "contents", "--couleur-icones": couleurMenus, ...couleursAccords } as React.CSSProperties}>
      {/* L'app Musiciens a ses Options : un seul panneau pour les mêmes réglages (Timothée, 16/12/2026). */}
      {!app && <MargeAffichage
        ouvert={margeOuverte}
        onFermer={() => fermerMenu("affichage")}
        zh={aPinyin || hasJianpuSheets}
        avecPinyin={aPinyin}
        aJianpu={hasJianpuSheets && !structureMode}
        uid={uid}
        mode="louange"
        retourFocus={RETOUR_AFFICHAGE}
        reglages={{
          accords: chordsShown,
          setAccords: poserAccords,
          pinyin: showPinyin,
          setPinyin: toggleShowPinyin,
          jianpu: interrupteurAllume(jianpuPrefVu),
          setJianpu: (v) => onJianpuPrefChange(prefDepuisInterrupteur(v)),
          ordre: affichageVu,
          setOrdre: changeAffichage,
          role: rolePreset,
        }}
        accordsToucher={reglageAccords}
        groupeRole={choixRole}
        groupeLecture={
          <>
            <div className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sm">{t("performance.lyrics")}</span>
              <Switch
                checked={!lyricsHidden}
                onCheckedChange={poserParoles}
                aria-label={t("performance.lyrics")}
              />
            </div>
            {/* Partition (MP-5) : les choix « Je lis » du chant affiché ; ni « Partager… » ni « Garder une copie » (page de setlist). */}
            {choixPartition}
          </>
        }
        groupePage={
          <div className="space-y-3">
            <div className="space-y-1">
              <p id="perf-disposition" className="text-sm">{t("dispositions.titre")}</p>
              {/* Reste d'A5 (CI-4) : dans la colonne de 320 px (dès 1 024 px), la grille souple de la marge (3 + 2, libellés entiers) ; ailleurs cinq de front. */}
              <ChoixDisposition variante="panneau" souple={ecran.largeur >= 1024} langue={currentEntry?.block.language === "zh" ? "zh" : "fr"} labelledBy="perf-disposition" couleur="var(--couleur-icones)" disposition={disposition} changeDisposition={changeDisposition} />
            </div>
            <SettingRow label={t("performance.text")}>
              <div className="flex items-center gap-1.5">
                <BoutonRond label={t("performance.textSmaller")} onClick={() => changeFontScale(-0.1)} disabled={fontScale <= MIN_FONT_SCALE || annotateMode}>
                  <span aria-hidden="true" className="text-xs font-bold">A−</span>
                </BoutonRond>
                <span className={VALEUR}>{Math.round(fontScale * 100)}%</span>
                <BoutonRond label={t("performance.textLarger")} onClick={() => changeFontScale(0.1)} disabled={fontScale >= MAX_FONT_SCALE || annotateMode}>
                  <span aria-hidden="true" className="text-sm font-bold">A+</span>
                </BoutonRond>
              </div>
            </SettingRow>
            <div className="space-y-1">
              <p className="text-sm">{t("couleurAccords.titre")}</p>
              <ChoixCouleurAccords variante="panneau" theme={stageTheme} sansMention />
            </div>
            {twoColumnsAvailable && (
              <SettingRow label={t("performance.twoColumns")}>
                <Switch checked={twoColumnsPref !== "0"} onCheckedChange={toggleTwoColumns} aria-label={t("performance.twoColumns")} />
              </SettingRow>
            )}
            <SettingRow label={t("performance.halfPage")}>
              <Switch checked={demiOn} onCheckedChange={basculerDemi} aria-label={t("performance.halfPage")} />
            </SettingRow>
            <SettingRow label={t("performance.theme")}>
              <div className="flex rounded-lg border border-border overflow-hidden">
                <button
                  onClick={() => { compter("cmd.louange.themeScene"); setTheme("light"); }}
                  aria-pressed={stageTheme === "light"}
                  className={`h-11 px-4 flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                    stageTheme === "light" ? SEGMENT_CHOISI : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" /> {t("performance.light")}
                </button>
                <button
                  onClick={() => { compter("cmd.louange.themeScene"); setTheme("dark"); }}
                  aria-pressed={stageTheme === "dark"}
                  className={`h-11 px-4 flex items-center gap-1.5 text-xs font-semibold border-l border-border transition-colors ${
                    stageTheme === "dark" ? SEGMENT_CHOISI : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" /> {t("performance.dark")}
                </button>
              </div>
            </SettingRow>

            {paletteIcones}
          </div>
        }
      />}
    </div>
    </AccordsProvider>
    </FournisseurNoms>
    </FournisseurIcis>
  );
}

/** Choix sélectionné d'un segmenté : le même langage que les ronds allumés (couleur des icônes, texte contrasté). */
const SEGMENT_CHOISI = "bg-[color:var(--couleur-icones)] text-background";

// ─── Petits composants de la barre ────────────────────────────────────────────

const CIRCONFERENCE_ANNEAU = 2 * Math.PI * 19;
/** L'anneau de l'appui long se remplit de 200 à 500 ms (animation du navigateur, fonction stable : un rendu ne la relance pas). */
const remplirAnneau = (c: SVGCircleElement | null) => {
  c?.animate?.([{ strokeDashoffset: CIRCONFERENCE_ANNEAU }, { strokeDashoffset: 0 }], { duration: APPUI_CRAYON_MS - APPUI_ANNEAU_MS, fill: "forwards", easing: "linear" });
};

/** Onglet de 44 px au bord de la page, en Crayon quand le doigt dessine : un toucher ou un clic tourne la page, le stylet non.
 *  shortcut: un stylet posé sur les 44 px du bord ne dessine pas (l'onglet est au-dessus du canvas), à reprendre si l'essai sur iPad le gêne. */
function OngletPage({ sens, label, onTourner }: { sens: "prec" | "suiv"; label: string; onTourner: () => void }) {
  const type = useRef("");
  return (
    <button
      type="button"
      data-onglet-page={sens}
      aria-label={label}
      className={`absolute top-0 bottom-0 w-11 bg-transparent ${sens === "prec" ? "left-0" : "right-0"}`}
      style={{ zIndex: 15 }}
      onPointerDown={(e) => { e.stopPropagation(); type.current = e.pointerType; }}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={() => { const stylet = type.current === "pen"; type.current = ""; if (!stylet) onTourner(); }}
    />
  );
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </div>
  );
}

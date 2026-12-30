"use client";

import { Fragment, useMemo, useState, type CSSProperties } from "react";
import { Trans, useTranslation } from "react-i18next";
import Image from "next/image";
import type { JianpuEntry } from "@/lib/jianpu/images";
import { cleJouee, jianpuImageUrl, useJianpuCadrage, useJianpuChords, useJianpuMarges, useJianpuSections, useJianpuSystemes } from "@/lib/jianpu/images";
import { etiquettesDuScan, passageDeSection } from "@/lib/jianpu/etiquettesSections";
import { ECART_MOITIES, ECART_SYSTEMES, echelleFenetre, LARGEUR_FEUILLE_MAX, MARGE_Y_MAX, type Demi, type FenetreDemi, type Volets } from "@/lib/performance/tranchesScan";
import { aDesRetouches, cibleRetouche, type CibleRetouche } from "@/lib/jianpu/retouches";
import { JianpuChordSheet } from "@/components/jianpu/JianpuChordSheet";
import { AccordTouchable, etiquetteAffichee } from "@/components/accords/AccordTouchable";
import { useNotationDuCompte } from "@/components/song/NotationAccordsProvider";
import { NotationAccordsContext } from "@/lib/notationAccords";
import { useIciDesAccords, useIciDuChant, useOuvrirAccord, useReperesDuScan } from "@/components/accords/AccordsProvider";
import type { JianpuChords } from "@/types/setList";
import { altSpellingKey, getTransposedKey, semitonesTo, transposeLabel } from "@/lib/transpose";

/** Les étiquettes du scan sont mesurées en **hauteur d'encre** (le haut d'une
 *  capitale au-dessus de la ligne de base), pas en corps de fonte. Passer
 *  `labelH` tel quel en `font-size` donnait donc des accords réécrits ~30 %
 *  plus petits que ceux gravés à côté. On divise par la hauteur de capitale
 *  de la fonte pour retrouver la taille imprimée. */
const CAP_HEIGHT = 0.714;
/** Part du corps sous la ligne de base dans la boîte de ligne à
 *  `line-height: 1` (ascendante 0,952 / descendante 0,213 → demi-interligne
 *  négatif). Le texte est collé en bas de sa boîte : c'est donc cette valeur
 *  qui pose la ligne de base. */
const LINE_BOX_DROP = 0.13;
/** Descendante réelle de la fonte. Le fond blanc doit descendre jusque-là,
 *  sinon la jambe du « j » de `Dmaj9` (ou une parenthèse) dépasse du masque et
 *  retombe sur la partition. L'écart avec `LINE_BOX_DROP` est repris en marge
 *  basse, pour que le fond descende sans entraîner le texte avec lui. */
const DESCENDER = 0.22;
/** Les accords gravés sont en **sans-serif grasse** sur 82 des 87 pages dont
 *  la fonte a été identifiée (verdana-bold, helvetica-bold, helvetica-neue,
 *  din-bold ; cinq pages seulement en times). Le calque les réécrivait en
 *  Times New Roman — la fonte la plus éloignée du corpus.
 *
 *  Les familles chinoises ferment la pile : depuis que le calque réécrit
 *  l'étiquette **entière** (`transposeLabel`), un accord peut porter un
 *  hanzi — « F或F/Eb », « Gm代替Bb ». Sans elles, le repli dépend du système
 *  et le hanzi peut tomber dans une fonte à empattements au milieu d'une
 *  linéale. */
const CHORD_FONT =
  '"Helvetica Neue", Helvetica, Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
/** Le libellé de tonalité, lui, est gravé en romaine sur presque toute la
 *  collection — c'est une mention d'appareil, pas un accord. */
const KEY_FONT = '"Times New Roman", Georgia, serif';
/** Sous ce facteur, un accord devient moins lisible qu'il n'est gênant : on
 *  préfère alors le laisser déborder de la place mesurée. */
const MIN_SHRINK = 0.8;

/** Largeur du texte pour un corps de 1 px, mesurée dans un canvas. On ne
 *  mesure pas dans le DOM : tout le calque est exprimé en pixels image puis
 *  mis à l'échelle en `cqw`, donc une largeur relative suffit et ne dépend
 *  pas de la taille à laquelle la page est affichée. */
const chordWidths = new Map<string, number>();
let measureCtx: CanvasRenderingContext2D | null | undefined;

function unitWidth(text: string, font: string): number {
  const cle = `${font}|${text}`;
  const known = chordWidths.get(cle);
  if (known !== undefined) return known;
  if (typeof document === "undefined") return 0;
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  measureCtx.font = `700 100px ${font}`;
  const w = measureCtx.measureText(text).width / 100;
  chordWidths.set(cle, w);
  return w;
}

/** Place qu'un voisin **du calque** laisse à une étiquette, en pixels image.
 *
 *  `sp` mesure l'encre du **scan** : ce qu'une étiquette efface en débordant.
 *  Le déborder y est assumé depuis l'itération 38 — sous 0,80× un accord
 *  devient moins lisible qu'il n'est gênant. Cette place-ci est autre chose :
 *  les fonds sont opaques et les `<span>` se peignent dans l'ordre du DOM,
 *  donc le voisin de droite **efface la fin de l'accord**, et ce qui reste
 *  peut se lire comme un autre accord — « Gb/Bb » affiché « Gb/B ». Ici le
 *  débordement ne coûte pas de l'encre gravée, il coûte l'accord lui-même :
 *  il n'y a donc pas de plancher (itération 56).
 *
 *  Le repère est le bord gauche des boîtes (`x - 3` pour toutes), d'où la
 *  simple différence des `x`. */
function voisinCalque(
  boites: { x: number; y: number; h: number }[],
  i: number
): number | undefined {
  const l = boites[i];
  let libre: number | undefined;
  for (let j = i + 1; j < boites.length; j++) {
    const o = boites[j];
    if (o.x <= l.x) continue;
    // Recouvrement vertical, jamais égalité de haut : le découpage coupe
    // parfois une rangée au milieu de ses lettres (itération 54).
    if (Math.min(l.y + l.h, o.y + o.h) <= Math.max(l.y, o.y)) continue;
    if (libre === undefined || o.x - l.x < libre) libre = o.x - l.x;
  }
  return libre;
}

/** Corps réduit pour que l'étiquette tienne dans la place que la gravure lui
 *  laisse (`sp`). Sans `sp` — donnée d'avant la mesure — rien ne change. */
function fitFont(
  text: string,
  fontPx: number,
  sp: number | undefined,
  font = CHORD_FONT,
  plancher = MIN_SHRINK
): number {
  if (!sp) return fontPx;
  const unit = unitWidth(text, font);
  if (!unit || unit * fontPx <= sp) return fontPx;
  return Math.max(fontPx * plancher, sp / unit);
}

/** Marge blanche laissée autour de l'encre quand le scan a été rogné
 *  (`PAD` de `scripts/jianpu/build-images.py`, en pixels de l'image). La
 *  fenêtre la fait déborder de la colonne, pour que le bord de l'encre tombe
 *  sur celui des paroles (piste A, P5). */
export const MARGE_SOURCE = 14;

/** JV-5c : largeur du rail des étiquettes de section (`RAIL_ETROIT`, `RAIL_LARGE` de `etiquettesSections.ts`, même seuil)
 *  et hauteur d'une pastille (26 px au téléphone, 30 px dès 640 px : la variante `petit` de l'en-tête du chant). */
const RAIL_VAR = "[--rail-etiquettes:32px] sm:[--rail-etiquettes:56px] [--pastille-h:26px] sm:[--pastille-h:30px]";
const RAIL_CLS = "pl-[var(--rail-etiquettes)] print:pl-0";
/** Zone de toucher de 44 × 44 px au téléphone sans agrandir le dessin (`TOUCHER_44` poserait `relative` sur un bouton
 *  placé) : 14 px de plus à gauche, 4 px à droite. Deux pastilles empilées partagent leurs bords de zone (accepté). */
const TOUCHER_ETIQUETTE = "[@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:content-[''] [@media(pointer:coarse)]:after:-inset-y-[9px] sm:[@media(pointer:coarse)]:after:-inset-y-[7px] [@media(pointer:coarse)]:after:-left-[14px] [@media(pointer:coarse)]:after:-right-1";
/** Pastille pleine à la couleur de la section ; encre ≥ 4,5:1 sans toucher aux tons `--sec-*` (même règle que
 *  `PASTILLE_FONCEE` de SongView) : #0e0e10 sur intro, couplet, pré-refrain, refrain (refrain #e0560a ≈ 5:1, couplet ≈ 4,6:1),
 *  `--rep-encre-claire` sur les tons foncés (pont blanc ≈ 5:1 en clair ; #0e0e10 en sombre). */
const PASTILLE_CLAIRE = new Set(["intro", "verse", "prechorus", "chorus"]);

/** Une pastille de section dans le rail, à la hauteur de la ligne où la section commence (`top`, % de la fenêtre),
 *  la k-ième d'une ligne empilée sous la précédente. Jamais sur l'encre. */
const PASTILLE = "absolute right-full z-10 mr-1 inline-flex h-[var(--pastille-h)] min-w-[var(--pastille-h)] max-w-[calc(var(--rail-etiquettes)-6px)] items-center justify-center whitespace-nowrap rounded-full px-[3px] text-[13px] font-bold leading-none tracking-[0.02em] print:hidden sm:px-1.5 sm:text-[14px]";
function EtiquetteSection({ id, abbr, nom, cle, k, top, onOuvrir }: { id: string; abbr: string; nom: string; cle: string; k: number; top: number; /** Absent : simple repère (« Idées d'harmonie » éteint). */ onOuvrir?: (el: HTMLElement) => void }) {
  const { t } = useTranslation();
  const style = { top: `calc(${top}% + ${k} * (var(--pastille-h) + 4px))`, color: PASTILLE_CLAIRE.has(cle) ? "#0e0e10" : "var(--rep-encre-claire)", background: `var(--sec-${cle}, var(--sec-other))` };
  if (!onOuvrir) return (
    <span data-jianpu-repere={id} className={`${PASTILLE} select-none`} style={style}>
      <abbr title={nom} className="block min-w-0 overflow-hidden text-ellipsis no-underline">{abbr}</abbr>
    </span>
  );
  return (
    <button
      type="button"
      data-jianpu-etiquette={id}
      aria-label={t("harmonie.ideesDe", { nom })}
      onClick={(ev) => onOuvrir(ev.currentTarget)}
      className={`${TOUCHER_ETIQUETTE} ${PASTILLE} cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-ring`}
      style={style}
    >
      {/* Ellipse sur le texte, pas sur le bouton : son `::after` (zone de toucher) déborde. */}
      <abbr title={nom} className="block min-w-0 overflow-hidden text-ellipsis no-underline">{abbr}</abbr>
    </button>
  );
}

/** Les messages au-dessus du scan (piste A, P7) : jetons du site, surface
 *  `--secondary`, texte à l'encre du scan, rayon 12 px. */
const MESSAGE = "w-full max-w-2xl rounded-[12px] bg-secondary px-3 py-2 text-xs";
const ENCRE: CSSProperties = { color: "hsl(var(--jianpu-encre))" };

/** Les deux filtres « luminance → alpha » du scan (piste A) : RVB = l'encre, A =
 *  alpha − luminance (le papier blanc devient transparent, l'encre reste), puis un
 *  seuil (`slope 2.33`, `intercept −0.28`) qui efface la trame et le gris clair.
 *  Les deux encres sont codées en dur, comme `--jianpu-encre` dans `globals.css` :
 *  #1c1c1e en clair, #e4e4e7 en sombre. `globals.css` choisit le filtre selon `.dark`. */
const ENCRES = [
  { id: "jianpu-encre-clair", rvb: "0.1098 0.1098 0.1176" },
  { id: "jianpu-encre-sombre", rvb: "0.8941 0.8941 0.9059" },
];

function JianpuFiltres() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        {ENCRES.map(({ id, rvb }) => {
          const [r, g, b] = rvb.split(" ");
          return (
            <filter key={id} id={id} colorInterpolationFilters="sRGB">
              <feColorMatrix
                type="matrix"
                values={`0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  -0.2126 -0.7152 -0.0722 1 0`}
              />
              <feComponentTransfer>
                <feFuncA type="linear" slope="2.33" intercept="-0.28" />
              </feComponentTransfer>
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}

/** AL-1 : la section d'un accord du scan = dernière pastille de la dernière ligne à étiquettes commencée à sa ligne ou avant.
 *  Rien sans étiquettes (scan non certifié, sans accès Harmonie, retouche) : le panneau s'ouvre sans « Ici ». */
function sectionDeLaBoite(etiquettes: { page: number; ligne: number; pastilles: { uid: string }[] }[], lignes: { y0: number; y1: number }[] | undefined, page: number, y?: number): string[] | undefined {
  const ligne = y === undefined ? -1 : (lignes?.findIndex((l) => y >= l.y0 && y <= l.y1) ?? -1);
  if (ligne < 0) return undefined;
  const e = etiquettes.filter((x) => x.page < page || (x.page === page && x.ligne <= ligne)).at(-1);
  const uid = e?.pastilles.at(-1)?.uid;
  return uid ? [uid] : undefined;
}

/** Tranche d'une page de scan certifié (lot JP-B) : le rectangle `x0..x1` × `y0..y1` (px image) que la fenêtre
 *  montre, et les lignes (`premiere`..`derniere`, indices dans `systemes.json`) qu'il contient. */
export type TrancheFenetre = { y0: number; y1: number; x0: number; x1: number; premiere: number; derniere: number; demi?: Demi };

type JianpuSheetProps = {
  entry: JianpuEntry;
  title: string;
  /** Slug du chant — sert à retrouver les coordonnées du calque d'accords. */
  slug?: string;
  /** `fit` : la page entière tient dans la hauteur disponible, sans
   *  défilement (Mode Louange sur tablette). `flow` : largeur pleine, la
   *  page défile normalement (page chant). */
  layout?: "fit" | "flow";
  /** Tonalité à jouer. Si le chant a un calque, les accords sont réécrits
   *  dedans ; sinon un bandeau prévient que ceux du scan ne suivent pas. */
  playedKey?: string | null;
  /** Tonalité du `.cho`, jouée quand `playedKey` est absent (voir `cleJouee`).
   *  Obligatoire : l'oublier rendrait un scan gravé ailleurs dans sa tonalité. */
  originalKey: string | null | undefined;
  /** Capo (frets) : les accords du calque passent en positions, comme les
   *  grilles ChordPro du Mode Louange. Le « 1=X » et la tonalité du titre
   *  décrivent le son produit et ne bougent donc pas. */
  capo?: number;
  /** N'afficher que cette page du scan. Le Mode Louange donne une page
   *  d'écran par page de partition ; ailleurs, tout le scan défile. */
  pageIndex?: number;
  /** Accords retouchés sur ce scan (lot 9) : ils remplacent l'accord gravé,
   *  sont écrits dans la tonalité de la gravure et suivent la transposition
   *  comme lui. `public/jianpu/chords.json` n'est jamais écrit. */
  chordEdits?: JianpuChords;
  /** Donné : toucher un accord le change ou l'efface, toucher une ligne
   *  d'accords en ajoute un (modes « Adapter » et « Ma version »). Faux à l'arrivée : pas enregistré. */
  onEditChords?: (next: JianpuChords) => Promise<boolean> | undefined;
  /** Un toucher vient d'ouvrir le pavé (le lecteur range alors son aide de la première prise). */
  onPaveOuvert?: () => void;
  // shortcut: CL-1 (docs/spec-corrections-louange.md) — découpe sans appelant, gardée tant que Timothée n'a pas vu la page entière
  /** Mode `fit` d'un scan certifié : montrer cette tranche de la page, pleine largeur (bornée à 1 040 px), au lieu de
   *  la page entière. Image et calque se décalent ensemble ; aucune coordonnée du calque ne change. */
  tranche?: TrancheFenetre;
  /** Flux d'un scan certifié, vue Partitions : deux colonnes de demi-lignes (`voletsDemiLignes`) au lieu des pages. Ignoré en `fit`. */
  volets?: Volets;
  /** Dans le lecteur de GCC Louange (BC-7b) : le pavé d'accord s'ouvre au-dessus de lui. */
  surLecteur?: boolean;
};

/** Mêmes retouches, quel que soit l'ordre des clés (la base relue les range autrement). */
function memesRetouches(a: JianpuChords | undefined, b: JianpuChords | undefined): boolean {
  const canon = (r: JianpuChords | undefined) =>
    JSON.stringify({ changed: Object.entries(r?.changed ?? {}).sort(([x], [y]) => Number(x) - Number(y)), added: (r?.added ?? []).map((x) => [x.page, x.x, x.y, x.c]) });
  return canon(a) === canon(b);
}

/** Partition 简谱 en image. Les chiffres, durées, points d'octave et
 *  liaisons viennent du scan d'origine : ils sont justes par construction
 *  et le restent dans toutes les tonalités (le 简谱 est invariant par
 *  transposition). Seuls les accords sont masqués et redessinés.
 *
 *  Le calque est en HTML positionné en pourcentage de l'image, pas en
 *  PNG pré-rendu : 124 chants × 12 tonalités serait intenable, et la
 *  transposition doit rester instantanée. */
export function JianpuSheet({ entry, title, slug, layout = "flow", playedKey: demandee, originalKey, capo = 0, pageIndex, chordEdits: chordEditsRecus, onEditChords, onPaveOuvert, tranche, volets, surLecteur }: JianpuSheetProps) {
  const { t, i18n } = useTranslation();
  const fit = layout === "fit";
  const chords = useJianpuChords(slug);
  const cadrage = useJianpuCadrage(slug);
  const marges = useJianpuMarges(slug);
  const systemes = useJianpuSystemes();
  const playedKey = cleJouee(demandee, originalKey, chords?.printedKey);
  // CL-3 : le calque suit la bascule Lettres | Chiffres du compte ; en retouche, les lettres (édition).
  const notationCompte = useNotationDuCompte();
  const notation = onEditChords ? "lettres" : notationCompte;
  // BC-7b : la dernière retouche envoyée vaut tant que les props ne l'ont pas rattrapée (écriture lente, file hors
  // ligne) : la suivante part d'elle, sinon un accord changé juste avant reviendrait.
  const [envoyee, setEnvoyee] = useState<JianpuChords | undefined>(undefined);
  if (envoyee && (!onEditChords || memesRetouches(envoyee, chordEditsRecus))) setEnvoyee(undefined);
  const chordEdits = envoyee ?? chordEditsRecus;
  // Retouches (lot 9) : l'accord retouché remplace le gravé partout où le
  // calque parle de lui, y compris dans l'ordre de peinture.
  const retouches = chordEdits?.changed ?? {};
  const ajouts = chordEdits?.added ?? [];
  // Accord visé par le doigt, tant que la feuille du pavé est ouverte.
  const [cible, setCible] = useState<CibleRetouche | null>(null);
  // Une seule page en Mode Louange, tout le scan ailleurs. L'index d'origine
  // est conservé : le calque ne concerne que la première page du scan.
  const shownPages = pageIndex == null ? entry.pages : entry.pages.slice(pageIndex, pageIndex + 1);
  const firstShown = pageIndex ?? 0;

  // Le décalage se calcule depuis la tonalité IMPRIMÉE sur le PDF, pas
  // depuis celle du .cho : 32 chants ont un 简谱 dans une autre tonalité.
  const semitones =
    chords && playedKey ? semitonesTo(chords.printedKey, playedKey) : 0;
  // Capo : les accords descendent d'autant de demi-tons et s'orthographient
  // dans la tonalité des positions, pas dans celle qui sonne.
  const chordSemitones = semitones - capo;
  const chordKey = getTransposedKey(playedKey ?? chords?.printedKey ?? "C", -capo);
  const chordFontPx = chords ? chords.labelH / CAP_HEIGHT : 0;
  const contexteNotation = useMemo(() => ({ notation, tonalite: chordKey }), [notation, chordKey]);
  /** Corps des accords gravés à cette hauteur : une ligne d'intro est gravée
   *  plus petite que le corps de la page, un accord ajouté sur elle la suit. */
  const corpsALaHauteur = (y: number) => {
    const voisin = chords?.labels.find((l) => y < l.y + l.h && l.y < y + chords.labelH);
    return voisin?.fh ? voisin.fh / CAP_HEIGHT : chordFontPx;
  };
  // **L'ordre de peinture du calque.** Les fonds sont opaques : ce qui se
  // dessine après efface la fin de ce qui précède. Trois rangs, et le
  // premier est une règle, pas un détail de rendu — un **masque** (boîte
  // sans accord) efface le *gravé*, jamais ce que le calque écrit. Sur
  // 我们成为一家人 le masque du bémol exposant de « 1= ♭B » recouvrait la
  // lettre réécrite : la page affichait « 1= » tout court, dans onze
  // tonalités sur douze (itération 56). C'est la règle de l'itération 54 —
  // « poser les deux empilerait un pavé blanc muet sur un accord lisible » —
  // portée sur l'ordre plutôt que sur le contenu.
  //
  // Entre le cadre « 1=X » et les accords, rien ne change : un accord publié
  // sous le cadre continue de se dessiner par-dessus lui (itération 44).
  const { boites, rangDe, rangCadre } = useMemo(() => {
    if (!chords) return { boites: [], rangDe: [] as number[], rangCadre: -1 };
    // `source` : −1 pour le cadre « 1=X », l'index de l'étiquette sinon.
    const ordre = [
      ...chords.labels.map((l, n) => ({ l, n, rang: (chordEdits?.changed?.[n] ?? l.c).trim() ? 1 : 0 })),
      ...(chords.keyLabel ? [{ l: chords.keyLabel, n: -1, rang: 1 }] : []),
    ].sort((a, b) => a.rang - b.rang || a.n - b.n);
    const rangDe: number[] = new Array(chords.labels.length);
    let rangCadre = -1;
    ordre.forEach((o, i) => {
      if (o.n < 0) rangCadre = i;
      else rangDe[o.n] = i;
    });
    return { boites: ordre.map(({ l }) => ({ x: l.x, y: l.y, h: l.h })), rangDe, rangCadre };
  }, [chords, chordEdits]);
  const overlayOn = Boolean(chords && (playedKey || notation === "chiffres"));
  // Sans transposition, le calque reste éteint : seules les retouches se
  // dessinent, pour ne pas redessiner par-dessus une gravure intacte.
  const retouchesOn = Boolean(chords && aDesRetouches(chordEdits));
  const retouchable = Boolean(chords && onEditChords);
  // Lecture sous un fournisseur d'accords actif : les accords écrits s'ouvrent au toucher (DA-3).
  // Jamais en retouche, ni en mode louange (pas de fournisseur actif).
  const accordsTouchables = useOuvrirAccord().actif && !retouchable;
  // JV-5c : étiquettes de section dans un rail à gauche du scan (`etiquettesSections.ts`) ; chacune ouvre le volet
  // Harmonie au bloc du passage, comme le nom de section (`NomSection`, SongView). Seulement avec l'accès Harmonie
  // (`ici`), hors retouche, pour un scan certifié dont les sections sont connues (`sections.json`, `systemes.json`).
  const ici = useIciDuChant();
  const iciAccords = useIciDesAccords(); // AL-2 : les étiquettes se calculent aussi réglage éteint (« Ici » du panneau), sans rail
  const reperes = useReperesDuScan(); // « Idées d'harmonie » éteint : les pastilles restent des repères, sans rien ouvrir
  const sectionsLues = iciAccords?.sections ?? reperes;
  const sectionsScan = useJianpuSections();
  const zh = (i18n.language ?? "").startsWith("zh");
  const etiquettes = useMemo(() => {
    const chant = slug ? systemes?.[slug] : undefined;
    const debuts = slug ? sectionsScan?.[slug]?.sections : undefined;
    if (!sectionsLues || retouchable || !chant || !debuts) return [];
    const uids = sectionsLues.map((x) => x.uid);
    return etiquettesDuScan(debuts, zh).flatMap((e) => {
      const l = chant.pages[e.page]?.lignes[e.ligne];
      const jouees = e.pastilles.flatMap((p) => { const uid = passageDeSection(p.id, uids); return uid ? [{ ...p, uid }] : []; });
      return l && jouees.length ? [{ page: e.page, ligne: e.ligne, y: l.y0, pastilles: jouees }] : [];
    });
  }, [sectionsLues, retouchable, slug, systemes, sectionsScan, zh]);
  const rail = (!!ici || !!reperes) && etiquettes.length > 0;
  /** Les pastilles des lignes de la page `i` qui commencent entre `y0` et `y1` (px image), placées en % de la fenêtre. */
  const rendreEtiquettes = (i: number, y0: number, y1: number, lignes?: [number, number]) =>
    etiquettes
      .filter((e) => e.page === i && (lignes ? e.ligne >= lignes[0] && e.ligne <= lignes[1] : e.y >= y0 && e.y < y1))
      .flatMap((e) => e.pastilles.map((p, k) => <EtiquetteSection key={p.id} {...p} k={k} top={((Math.max(e.y, y0) - y0) / (y1 - y0)) * 100} onOuvrir={ici ? (el) => ici.ouvrir(p.uid, undefined, { depuisNom: true, element: el }) : undefined} />));
  const staleChords = Boolean(playedKey && !chords);
  // Calque partiel : une partie des accords n'a pas été relevée et reste
  // donc dans la tonalité imprimée. On le dit, et on met en évidence ceux
  // qui ont été réécrits — montrer où l'on est sûr vaut mieux que laisser
  // croire que toute la page est convertie.
  const partial = Boolean(overlayOn && chords?.complete === false);
  // **K4.** Le calque ne couvre que la première page : une page suivante garde
  // ses accords gravés. Quand le calque transpose (tonalité jouée ≠ gravée, ou
  // capo), on le dit au-dessus d'elle.
  const pageNonTransposee = (i: number) => Boolean(chords && i > 0 && chordSemitones !== 0);
  const avertissementPage = (i: number) => (
    <div key={`k4-${i}`} data-jianpu-accords-origine={i} className={MESSAGE} style={ENCRE}>
      {t("jianpu.accordsOriginePage", { n: i + 1, key: chords?.printedKey ?? "" })}
    </div>
  );
  // **Le sélecteur de tonalité.** Certaines gravures portent deux jeux
  // d'accords pour la même musique : des positions de capo empilées
  // au-dessus des accords réels. Les publier tous les deux ferait une page
  // à deux tonalités ; n'en publier qu'un jetterait ce que la gravure dit.
  // On publie donc les deux et l'on demande — la lecture alternative est
  // masquée par défaut, et ce bouton la montre.
  const altKeys = chords
    ? [...new Set(chords.labels.filter((l) => l.opt && l.c).map((l) => l.alt ?? 0))]
    : [];
  const [showAlt, setShowAlt] = useState(false);
  const selector = overlayOn && altKeys.length > 0;
  // Les deux tonalités **jouées**, pour que le bouton dise ce qu'il montre
  // plutôt que « l'autre ». On les nomme depuis la tonalité choisie et non
  // depuis `chordKey`, qui est celle des *positions* : avec un capo les
  // deux montent du même intervalle, et c'est le son que l'utilisateur a
  // demandé. Au-delà d'une alternative, on ne les nomme pas.
  const sounding = playedKey ?? chords?.printedKey ?? "C";
  const altKeyName =
    altKeys.length === 1 ? altSpellingKey(sounding, altKeys[0]) : null;

  // ── Retouches : saisies dans la tonalité jouée, stockées dans celle de la
  // gravure — comme le `c` du calque, pour que la transposition continue de
  // s'appliquer telle quelle.
  const accordVise =
    !chords || !cible
      ? ""
      : cible.kind === "etiquette"
        ? retouches[cible.index] ?? chords.labels[cible.index].c
        : cible.kind === "ajout"
          ? ajouts[cible.index].c
          : "";
  const accordAffiche = accordVise.trim() ? transposeLabel(accordVise, chordSemitones, chordKey) : "";

  function poser(next: JianpuChords) {
    setEnvoyee(next);
    setCible(null);
    // Écriture refusée : l'accord ne reste pas affiché comme posé, sauf si une retouche plus récente est partie depuis.
    void onEditChords?.(next)?.then((ecrit) => { if (!ecrit) setEnvoyee((cur) => (cur === next ? undefined : cur)); });
  }

  function enregistrer(accord: string) {
    if (!chords || !cible) return;
    // Accord validé sans y toucher : il garde l'écriture de la gravure, sans aller et retour de transposition.
    const grave = accord === accordAffiche ? accordVise : transposeLabel(accord, -chordSemitones, chords.printedKey).trim();
    if (!grave) return setCible(null);
    if (cible.kind === "nouveau") {
      poser({ ...chordEdits, added: [...ajouts, { page: 0, x: cible.x, y: cible.y, c: grave }] });
      return;
    }
    if (cible.kind === "ajout") {
      poser({ ...chordEdits, added: ajouts.map((a, i) => (i === cible.index ? { ...a, c: grave } : a)) });
      return;
    }
    // Retrouver l'accord gravé, c'est retirer la retouche : le calque reprend
    // la main et l'accord suit de nouveau la gravure.
    const changed = { ...retouches };
    if (grave === chords.labels[cible.index].c) delete changed[cible.index];
    else changed[cible.index] = grave;
    poser({ ...chordEdits, changed });
  }

  /** Effacer : un accord gravé devient un simple masque (« »), un accord
   *  ajouté disparaît. */
  function effacer() {
    if (!cible || cible.kind === "nouveau") return;
    if (cible.kind === "ajout") {
      poser({ ...chordEdits, added: ajouts.filter((_, i) => i !== cible.index) });
      return;
    }
    poser({ ...chordEdits, changed: { ...retouches, [cible.index]: "" } });
  }

  /** Une boîte du calque, décrite une fois. Elle sort deux fois, des mêmes
   *  coordonnées : en **gomme** (fond blanc dans le groupe filtré, que le filtre
   *  rend transparent : elle efface l'accord gravé) et en **écriture** (au-dessus,
   *  sans fond, à l'encre). La gomme n'a pas de texte dans le DOM : le même texte,
   *  transparent, vient d'un pseudo-élément (`data-jianpu-gomme`) et donne à la boîte
   *  la même largeur. */
  type Boite = {
    key: string;
    /** Attributs de l'écriture seule : les gommes n'en portent aucun. */
    attrs?: Record<string, string | number | undefined>;
    classe?: string;
    style: CSSProperties;
    texte: string;
    /** Ordonnée de l'étiquette (px image), pour retrouver sa ligne. */
    y?: number;
    /** Écriture en bleu (calque partiel) plutôt qu'à l'encre. */
    bleu?: boolean;
    /** Accord ajouté sur une ligne : écriture seule, pas de gomme. */
    ajout?: boolean;
  };

  function boitesCalque(i: number): Boite[] {
    if (!chords) return [];
    const out: Boite[] = [];
    const kl = chords.keyLabel;
    if (overlayOn && kl) {
      const keyShown = kl.c
        ? transposeLabel(kl.c, chordSemitones, chordKey)
        : `1=${playedKey ?? chords.printedKey}`;
      // `h` est la hauteur de **capitale** du libellé gravé, pas un
      // corps : le prendre pour tel rendait le cadre 0,71× trop
      // petit sur les 87 pages qui en portent un — la leçon de
      // l'itération 38 (« le corps se mesure, il ne se devine
      // pas ») que le cadre n'avait jamais reçue. Rendu au bon
      // corps il heurte le chiffrage voisin sur 3 pages, d'où le
      // même rétrécissement que les étiquettes, mesuré dans **sa**
      // fonte : celle des accords, plus large, le réduirait pour
      // rien.
      // Sans plancher, contrairement aux accords : le cadre est
      // seul en haut de page, et le rétrécir reste lisible, alors
      // que le chiffrage « 4/4 » qu'il efface en débordant est une
      // information perdue — c'est le défaut qu'on avait dû
      // réparer sur 齐来赞美 (itération 35).
      const keyFontPx = Math.min(
        fitFont(keyShown, kl.h / CAP_HEIGHT, kl.sp, KEY_FONT, 0),
        fitFont(keyShown, kl.h / CAP_HEIGHT, voisinCalque(boites, rangCadre), KEY_FONT, 0)
      );
      out.push({
        key: "cadre",
        // Le cadre de tonalité porte un fond opaque comme les
        // étiquettes, mais il n'avait pas leur marqueur : ni le
        // balayage géométrique ni les cadres rouges de la planche
        // ne le voyaient (itération 41). Marqueur distinct, pour
        // que le banc de transposition, lui, garde son périmètre.
        attrs: { "data-jianpu-keylabel": kl.c ?? "" },
        style: {
          left: `${((kl.x - 3) / chords.w) * 100}%`,
          top: `${((kl.y - 4) / chords.h) * 100}%`,
          height: `${((kl.h + 6) / chords.h) * 100}%`,
          minWidth: `${((kl.w + 7) / chords.w) * 100}%`,
          fontSize: `${(keyFontPx / chords.w) * 100}cqw`,
          lineHeight: 1,
          fontFamily: KEY_FONT,
          zIndex: 1,
        },
        texte: keyShown,
      });
    }
    if (overlayOn && chords.titleKey) {
      out.push({
        key: "titre",
        classe: "font-bold",
        style: {
          left: `${((chords.titleKey.x - 3) / chords.w) * 100}%`,
          top: `${((chords.titleKey.y - 4) / chords.h) * 100}%`,
          height: `${((chords.titleKey.h + 7) / chords.h) * 100}%`,
          minWidth: `${((chords.titleKey.w + 7) / chords.w) * 100}%`,
          fontSize: `${((chords.titleKey.h * 0.78) / chords.w) * 100}cqw`,
          lineHeight: 1,
        },
        texte: `（${playedKey ?? chords.printedKey}调）`,
      });
    }
    chords.labels.forEach((l, n) => {
      // Calque éteint (pas de transposition) : seules les étiquettes
      // retouchées se dessinent, les autres restent telles qu'elles
      // sont gravées.
      const retouche = retouches[n];
      if (!overlayOn && retouche === undefined) return;
      // L'accord retouché prend la place du gravé — « » l'efface et
      // laisse un simple masque.
      const grave = retouche ?? l.c;
      // `fh` : le corps propre à l'étiquette, quand elle n'est pas
      // gravée au corps de la page (ligne d'intro, mention entre
      // parenthèses). Absent, c'est `labelH` — donc rien ne bouge
      // pour les étiquettes déjà publiées.
      // Une lecture alternative que l'on n'a pas demandée reste un
      // masque : la boîte blanche couvre l'accord gravé, mais rien
      // n'est réécrit. C'est exactement ce que `mask_rows` faisait
      // avant que le calque sache porter les deux jeux.
      const hidden = Boolean(l.opt) && !showAlt;
      // `alt` ne change pas le décalage — les deux jeux montent
      // ensemble — mais la tonalité d'orthographe : une rangée de
      // capo en ré reste écrite en ré au-dessus d'accords en fa.
      const shown = hidden
        ? ""
        : transposeLabel(grave, chordSemitones, altSpellingKey(chordKey, l.alt ?? 0));
      const corps = l.fh ? l.fh / CAP_HEIGHT : chordFontPx;
      const affiche = etiquetteAffichee(shown, notation, chordKey);
      const fontPx = Math.min(
        fitFont(affiche, corps, l.sp),
        fitFont(affiche, corps, voisinCalque(boites, rangDe[n]), CHORD_FONT, 0)
      );
      out.push({
        key: `etiquette-${n}`,
        y: l.y,
        attrs: {
          "data-jianpu-label": l.c,
          // Retouchée : l'accord affiché n'est plus celui de la
          // gravure, et les contrôles de transposition ne peuvent
          // plus le comparer au `c` du calque.
          "data-jianpu-retouche": retouche !== undefined ? n : undefined,
          // L'oracle de transposition tient une étiquette écrite qui
          // sort vide pour un accord disparu. Une lecture alternative
          // masquée par le sélecteur en est une, et légitimement :
          // sans ce marqueur le banc ne peut pas les distinguer.
          "data-jianpu-alt": l.alt ?? undefined,
          "data-jianpu-opt": l.opt ? (showAlt ? "shown" : "hidden") : undefined,
        },
        bleu: partial,
        style: {
          // Le masque déborde de l'amas détecté : le crénage et
          // l'anticrénelage du glyphe d'origine dépassent de deux
          // ou trois pixels, et ce qui dépasse reste visible à
          // côté de l'accord réécrit.
          left: `${((l.x - 3) / chords.w) * 100}%`,
          top: `${((l.y - 6) / chords.h) * 100}%`,
          // Le fond blanc descend de la descendante entière ; la
          // marge basse rend au texte les 0,09 em de trop, pour que
          // la ligne de base retombe sur celle du texte gravé.
          height: `${((l.h + 6 + DESCENDER * fontPx) / chords.h) * 100}%`,
          paddingBottom: `${DESCENDER - LINE_BOX_DROP}em`,
          minWidth: `${((l.w + 7) / chords.w) * 100}%`,
          fontSize: `${(fontPx / chords.w) * 100}cqw`,
          fontWeight: 700,
          lineHeight: 1,
          // Le rang de peinture : les masques dessous, tout ce qui
          // porte un accord dessus (gardé dans chaque couche).
          zIndex: grave.trim() ? 1 : 0,
          fontFamily: CHORD_FONT,
        },
        texte: shown,
      });
    });
    // Accords ajoutés sur une ligne : écrits après tout le reste, donc au-dessus.
    // Pas de gomme — ils se posent dans la place libre de la ligne, pas sur une
    // gravure à masquer.
    ajouts.forEach((a, n) => {
      if (a.page !== i) return;
      const fontPx = corpsALaHauteur(a.y);
      out.push({
        key: `ajout-${n}`,
        ajout: true,
        attrs: { "data-jianpu-ajout": n },
        style: {
          left: `${((a.x - 3) / chords.w) * 100}%`,
          top: `${((a.y - 6) / chords.h) * 100}%`,
          height: `${((chords.labelH + 6 + DESCENDER * fontPx) / chords.h) * 100}%`,
          paddingBottom: `${DESCENDER - LINE_BOX_DROP}em`,
          fontSize: `${(fontPx / chords.w) * 100}cqw`,
          fontWeight: 700,
          lineHeight: 1,
          zIndex: 1,
          fontFamily: CHORD_FONT,
        },
        texte: transposeLabel(a.c, chordSemitones, chordKey),
      });
    });
    return out;
  }

  const rendreBoite = (b: Boite, ecriture: boolean, page = 0) => {
    const touchable = ecriture && accordsTouchables && b.texte.trim() !== "" && (b.key.startsWith("etiquette-") || b.key.startsWith("ajout-"));
    return (
    <span
      key={b.key}
      {...(ecriture ? b.attrs : { "data-jianpu-gomme": b.texte, "aria-hidden": true })}
      className={
        "absolute flex items-end whitespace-nowrap " +
        (touchable ? "pointer-events-auto " : "") +
        (b.classe ? b.classe + " " : "") +
        (ecriture
          ? b.bleu
            ? "text-blue-700 dark:text-blue-400"
            : ""
          : "bg-white after:content-[attr(data-jianpu-gomme)]")
      }
      style={{
        ...b.style,
        // L'encre du scan est un jeton (`--jianpu-encre`), pas un noir : clair #1c1c1e, sombre #e4e4e7.
        color: ecriture ? (b.bleu ? undefined : "hsl(var(--jianpu-encre))") : "transparent",
      }}
    >
      {ecriture ? (touchable ? <AccordTouchable etiquette={b.texte} capo={capo || undefined} sectionUids={sectionDeLaBoite(etiquettes, slug ? systemes?.[slug]?.pages[page]?.lignes : undefined, page, b.y)} /> : b.key.startsWith("etiquette-") || b.key.startsWith("ajout-") ? etiquetteAffichee(b.texte, notation, chordKey) : b.texte) : null}
    </span>
    );
  };

  return (
    <div className={(fit ? "flex h-full w-full flex-col items-center justify-center gap-2" : "flex flex-col items-center gap-6") + (rail ? " " + RAIL_VAR : "")}>
      <JianpuFiltres />

      {staleChords && (
        <div className={MESSAGE} style={ENCRE}>
          <span className="font-semibold">{t("jianpu.jouerEn", { key: playedKey })}</span>{" "}
          {t("jianpu.accordsOrigine")}
        </div>
      )}

      {partial && (
        <div className={MESSAGE} style={ENCRE}>
          <span className="font-semibold">{t("jianpu.jouerEn", { key: playedKey ?? chords?.printedKey })}</span>{" "}
          <Trans
            i18nKey={chords?.keyLabel ? "jianpu.partiel" : "jianpu.partielIndication"}
            values={{ key: chords?.printedKey ?? "" }}
            components={{ bleu: <span className="font-semibold text-blue-700 dark:text-blue-400" /> }}
          />
        </div>
      )}

      {selector && (
        <div className="flex w-full max-w-2xl items-center justify-center gap-2 text-xs">
          <span className="text-muted-foreground" aria-hidden>{t("jianpu.accords")}</span>
          <div role="radiogroup" aria-label={t("jianpu.accords")} className="inline-flex rounded-full bg-secondary p-1">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                data-jianpu-altkey={v ? "on" : "off"}
                aria-checked={showAlt === v}
                onClick={() => setShowAlt(v)}
                className={
                  "h-8 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                  (showAlt === v ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")
                }
              >
                {v
                  ? altKeyName
                    ? t("jianpu.deuxTonalites", { a: sounding, b: altKeyName })
                    : t("jianpu.toutesTonalites")
                  : t("jianpu.seule", { key: sounding })}
              </button>
            ))}
          </div>
        </div>
      )}

      {(fit || volets) && shownPages.map((_, n) => firstShown + n).filter(pageNonTransposee).map(avertissementPage)}

      {/* `fit` : la zone restante devient un conteneur de taille, ce qui permet
          de borner la page en hauteur (100cqh) autant qu'en largeur (100%).
          Borner la seule hauteur suffisait pour un scan portrait, mais un scan
          large débordait alors des deux côtés. Calée en haut : bornée par la
          largeur (téléphone), la page commence sous le bandeau (L3-T5a). */}
      <div
        className={(fit ? (tranche?.demi ? "flex min-h-0 w-full flex-1 flex-col items-start" : "flex min-h-0 w-full flex-1 items-start justify-center") : rail && !volets ? "flex w-full flex-col items-center gap-6" : "contents") + (rail && !volets && tranche?.demi?.colonne2 === undefined ? " " + RAIL_CLS : "")}
        style={fit && !tranche?.demi ? { containerType: "size" } : undefined}
      >
      {/* Corps d'une fenêtre : `demi` + `echelleDemi` (px CSS par px image) pour une demi-ligne de `fit` ou de volet. */}
      {(() => {
      const fenetre = (page: (typeof shownPages)[number], i: number, key: string, prioritaire: boolean, tr: TrancheFenetre | null, demi: FenetreDemi | null, nf: number, echelleDemi: number | null) => {
        const calque = (overlayOn || retouchesOn || retouchable) && i === 0 && chords;
        // Masques (décision 24) : le masque d'une ligne cache l'encre d'une ligne VOISINE qui déborde dans la tranche.
        // Si cette voisine est elle-même dans la tranche, son encre doit rester : le masque ne s'applique pas
        // quand il est contenu (en y) dans l'intervalle [y0, y1] d'une autre ligne de la tranche.
        const lignesTranche = tr ? (systemes?.[slug ?? ""]?.pages[i]?.lignes.slice(tr.premiere, tr.derniere + 1) ?? []) : [];
        const masques = lignesTranche.flatMap((l) =>
          (l.masques ?? []).filter(([, b, , d]) => !lignesTranche.some((autre) => autre !== l && b >= autre.y0 && d <= autre.y1)),
        );
        const dansMasque = (l: { x: number; y: number; w?: number; h?: number }) => {
          const cx = l.x + (l.w ?? 0) / 2;
          const cy = l.y + (l.h ?? 0) / 2;
          return masques.some(([a, b, c, d]) => cx >= a && cx <= c + 1 && cy >= b && cy <= d + 1);
        };
        // Une étiquette ou un accord ajouté dont le centre tombe dans un masque n'est pas rendu dans cette tranche
        // (le fond blanc d'une étiquette comprise).
        // Une étiquette n'est rendue que dans la moitié qui contient son centre (largeur inconnue : ≈ 2/3 de la hauteur de ligne).
        const horsMoitie = (l: { x: number; w?: number }) => {
          const cx = l.x + (l.w ?? ((chords?.labelH ?? 0) * 2) / 3) / 2;
          return (demi?.moitie === "g" && cx >= demi.x1) || (demi?.moitie === "d" && cx < demi.x0);
        };
        const cal = (calque ? boitesCalque(i) : []).filter((b) => {
          if (b.key.startsWith("etiquette-") && horsMoitie(chords!.labels[Number(b.key.slice("etiquette-".length))])) return false;
          if (b.key.startsWith("ajout-") && horsMoitie(ajouts[Number(b.key.slice("ajout-".length))])) return false;
          if (!masques.length) return true;
          if (b.key.startsWith("etiquette-")) return !dansMasque(chords!.labels[Number(b.key.slice("etiquette-".length))]);
          if (b.key.startsWith("ajout-")) return !dansMasque(ajouts[Number(b.key.slice("ajout-".length))]);
          return true;
        }).map((b) => {
          // Demi-ligne : une étiquette qui chevauche la coupe se décale dans la fenêtre au lieu d'être rognée
          // (un accord sur la barre appartient à la mesure qui suit).
          if (!demi?.moitie || !chords) return b;
          const l = b.key.startsWith("etiquette-") ? chords.labels[Number(b.key.slice("etiquette-".length))]
            : b.key.startsWith("ajout-") ? ajouts[Number(b.key.slice("ajout-".length))] : null;
          if (!l) return b;
          const w = ((l as { w?: number }).w ?? (chords.labelH * 2) / 3) + 7;
          const gauche = demi.moitie === "d" ? Math.max(l.x - 3, demi.x0) : Math.min(l.x - 3, demi.x1 - w);
          return gauche === l.x - 3 ? b : { ...b, style: { ...b.style, left: `${(gauche / chords.w) * 100}%` } };
        });
        // La fenêtre (piste A, P3) : la page et son calque remontent ensemble de
        // `top` pixels image, l'en-tête gravé passe au-dessus du bord et
        // disparaît. Aucune coordonnée du calque ne change. Tant que le
        // recadrage n'est pas chargé (premier scan de la visite), la page
        // s'affiche entière : un fichier lent ne doit jamais cacher le scan.
        const lignesPage = fit && !tr ? (systemes?.[slug ?? ""]?.pages[i]?.lignes ?? []) : [];
        // Scan certifié en page entière : la fenêtre ne rogne pas les étiquettes qui débordent au-dessus de la première ligne.
        const top = lignesPage.length > 0 ? Math.max(0, Math.min(cadrage?.[i] ?? 0, lignesPage[0].y0 - MARGE_Y_MAX)) : cadrage?.[i] ?? 0;
        const visible = page.h - top;
        const decalage = marges?.[i] ? (marges[i][1] - marges[i][0]) / 2 : 0;
        return (
        <Fragment key={key}>
        {!fit && !volets && pageNonTransposee(i) && avertissementPage(i)}
        <div
          data-jianpu-fenetre={tr ? tr.y0 : top}
          data-jianpu-tranche={tr ? `${tr.y0}-${tr.y1}` : undefined}
          data-jianpu-moitie={demi ? (demi.moitie ?? "entiere") : undefined}
          // Bornes (px image) des lignes de la tranche : la demi-page ne coupe qu'entre deux d'entre elles.
          data-jianpu-lignes={tr ? lignesTranche.map((l) => `${l.y0}-${l.y1}`).join(",") : lignesPage.length > 0 ? lignesPage.map((l) => `${l.y0}-${l.y1}`).join(",") : undefined}
          // Page entière (sans tranche) : plage image montrée, d'où la demi-page tire son échelle.
          data-jianpu-plage={!tr && lignesPage.length > 0 ? `${top}-${page.h}` : undefined}
          className={(demi && echelleDemi != null ? "relative shrink-0" : fit ? "relative mx-auto" : "relative") + (rail ? "" : " overflow-hidden")}
          style={{
            aspectRatio: tr ? `${tr.x1 - tr.x0} / ${tr.y1 - tr.y0}` : `${page.w} / ${visible}`,
            ...(tr && demi && echelleDemi != null
              ? { width: `${(tr.x1 - tr.x0) * echelleDemi}px`, marginTop: nf === 0 ? 0 : demi.moitie === "d" ? ECART_MOITIES : ECART_SYSTEMES }
              : tr
              ? { width: `min(100%, ${LARGEUR_FEUILLE_MAX}px, calc(100cqh * ${tr.x1 - tr.x0} / ${tr.y1 - tr.y0}))` }
              : fit
              ? { width: `min(100%, calc(100cqh * ${page.w} / ${visible}))` }
              : {
                  // Page chant, vue Partitions : la marge blanche déborde de la colonne.
                  // V6 (validation du 07/11/2026) : la page glisse de d = (droite − gauche) / 2
                  // pixels image vers la droite pour centrer l'encre (d = 0 tant que les marges
                  // ne sont pas chargées ou si la page n'y figure pas). Seule la boîte de page
                  // bouge, image et calque ensemble : aucune coordonnée du calque ne change.
                  width: `calc(100% * ${page.w} / ${page.w - 2 * MARGE_SOURCE})`,
                  marginLeft: `calc(-100% * ${MARGE_SOURCE - decalage} / ${page.w - 2 * MARGE_SOURCE})`,
                  marginRight: `calc(-100% * ${MARGE_SOURCE + decalage} / ${page.w - 2 * MARGE_SOURCE})`,
                }),
          }}
        >
        {/* JV-5c : avec le rail, la fenêtre ne rogne plus elle-même (les étiquettes sortent à sa gauche) : un cadre intérieur rogne la page. */}
        <div className={rail ? "absolute inset-0 overflow-hidden" : "contents"}>
        <div
          data-jianpu-page={i}
          data-trait-scan={i}
          data-trait-slug={slug}
          className="relative w-full"
          // `containerType: inline-size` permet d'exprimer la taille du texte du
          // calque en cqw : il suit l'échelle de l'image sans mesure JS.
          style={{
            containerType: "inline-size",
            // Tranche : la page, élargie de w / (x1 − x0), glisse de −x0 et −y0 ; la fenêtre coupe le reste.
            ...(tr ? { width: `${(page.w / (tr.x1 - tr.x0)) * 100}%` } : null),
            transform: tr
              ? `translate(${(-tr.x0 / page.w) * 100}%, ${(-tr.y0 / page.h) * 100}%)`
              : top ? `translateY(${(-top / page.h) * 100}%)` : undefined,
          }}
        >
          {/* Le groupe filtré (piste A) : l'image et les gommes. Le filtre « luminance
              → alpha » rend le papier transparent ; une gomme, blanche, devient
              transparente et efface l'accord gravé au lieu de le couvrir. */}
          <div data-jianpu-filtre className="relative w-full">
            <Image
              src={jianpuImageUrl(page.file)}
              alt={
                entry.pages.length > 1
                  ? `${title} — 简谱 (page ${i + 1}/${entry.pages.length})`
                  : `${title} — 简谱`
              }
              width={page.w}
              height={page.h}
              priority={prioritaire}
              className="h-auto w-full"
              sizes={fit ? "100vw" : "(min-width: 1024px) 900px, 100vw"}
            />
            {masques.map(([a, b, c, d], n) => (
              <div
                key={`masque-${n}`}
                data-jianpu-masque
                aria-hidden
                className="pointer-events-none absolute bg-white"
                style={{
                  left: `${(a / page.w) * 100}%`,
                  top: `${(b / page.h) * 100}%`,
                  width: `${((c - a + 1) / page.w) * 100}%`,
                  height: `${((d - b + 1) / page.h) * 100}%`,
                }}
              />
            ))}
            {calque && (
              <div data-jianpu-calque className="pointer-events-none absolute inset-0" aria-hidden>
                {cal.filter((b) => !b.ajout).map((b) => rendreBoite(b, false))}
              </div>
            )}
          </div>

          {/* Écritures : au-dessus du groupe filtré, sans fond, à l'encre. Mêmes
              coordonnées que les gommes (tout est en % de l'image pour suivre son
              échelle). */}
          {calque && (
            <>
            <NotationAccordsContext.Provider value={contexteNotation}>
            <div data-jianpu-calque className="pointer-events-none absolute inset-0" aria-hidden={accordsTouchables ? undefined : true}>
              {cal.map((b) => rendreBoite(b, true, i))}
            </div>
            </NotationAccordsContext.Provider>

            {/* Retouche : toute la page est tactile. Un accord touché s'ouvre
                dans le pavé, une ligne d'accords touchée à côté de ses accords
                en reçoit un nouveau (`cibleRetouche`). */}
            {retouchable && (
              <button
                type="button"
                data-jianpu-retouche-zone
                aria-label={t("setlists.contentEdit.addChord", { defaultValue: "Accord" })}
                className="absolute inset-0 z-10 cursor-crosshair"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const visee = cibleRetouche(
                    chords.labels,
                    chords.labelH,
                    chordEdits,
                    ((e.clientX - r.left) / r.width) * chords.w,
                    ((e.clientY - r.top) / r.height) * chords.h,
                  );
                  setCible(visee);
                  if (visee) onPaveOuvert?.();
                }}
              />
            )}
            </>
          )}
        </div>
        </div>
        {rail && demi?.moitie !== "d" && rendreEtiquettes(i, tr ? tr.y0 : top, tr ? tr.y1 : page.h, tr ? [tr.premiere, tr.derniere] : undefined)}
        </div>
        </Fragment>
        );
      };
      if (!fit && volets) {
        const page0 = entry.pages;
        return (
          <div data-jianpu-volets className="grid w-full grid-cols-2 items-start gap-x-6 print:block">
            {volets.colonnes.map((col, c) => (
              <div key={c} data-jianpu-volet={c} className={`flex min-w-0 flex-col items-start${rail ? " " + RAIL_CLS : ""}`}>
                {col.map((f, nf) => {
                  const tr = { y0: f.y0, y1: f.y1, x0: f.x0, x1: f.x1, premiere: f.ligne, derniere: f.ligne };
                  return fenetre(page0[f.page], f.page, `${f.page}-${f.ligne}-${f.moitie ?? "e"}`, c === 0 && nf === 0, tr, f, nf, volets.echelle);
                })}
              </div>
            ))}
          </div>
        );
      }
      // Mode louange, « 2 colonnes » (lot JV, JV-4) : les demi-lignes de la tranche en deux colonnes de même largeur.
      const d2 = fit && tranche?.demi?.colonne2 !== undefined ? tranche.demi : null;
      if (d2 && shownPages[0]) {
        const largeurCol = Math.max(...d2.fenetres.map((f) => (f.x1 - f.x0) * echelleFenetre(f, d2.echelle, d2.largeurCol)));
        const cols = [d2.fenetres.slice(0, d2.colonne2), d2.fenetres.slice(d2.colonne2)];
        return (
          // Avec le rail, chaque colonne a sa marge d'étiquettes à gauche : la grille centrée laisserait plus de blanc
          // à gauche de l'encre qu'à droite. Un retrait à droite égal au rail (borné par la place libre) rééquilibre.
          <div data-jianpu-volets className="mx-auto grid items-start gap-x-6" style={rail ? { gridTemplateColumns: `repeat(2, calc(${largeurCol}px + var(--rail-etiquettes)))`, paddingRight: `clamp(0px, calc(100% - ${2 * largeurCol + 24}px - 2 * var(--rail-etiquettes)), var(--rail-etiquettes))` } : { gridTemplateColumns: `repeat(2, ${largeurCol}px)` }}>
            {cols.map((col, c) => (
              <div key={c} data-jianpu-volet={c} className={`flex min-w-0 flex-col items-start${rail ? " " + RAIL_CLS : ""}`}>
                {col.map((demi, nf) => fenetre(shownPages[0], firstShown, `${shownPages[0].file}-${c}-${nf}`, c === 0 && nf === 0, { ...tranche!, ...demi, premiere: demi.ligne, derniere: demi.ligne }, demi, nf, echelleFenetre(demi, d2.echelle, d2.largeurCol)))}
              </div>
            ))}
          </div>
        );
      }
      return shownPages.flatMap((page, n) => (fit && tranche?.demi ? tranche.demi.fenetres : [null]).map((demi, nf) => {
        // Tranche (lot JP-B) : seulement en `fit`, sur la page montrée.
        // Demi-ligne (lot JP-C, téléphone en portrait) : la fenêtre d'une moitié, sur la seule ligne `demi.ligne`.
        const tr = fit && tranche ? (demi ? { ...tranche, ...demi, premiere: demi.ligne, derniere: demi.ligne } : tranche) : null;
        return fenetre(page, firstShown + n, `${page.file}-${nf}`, n === 0, tr, demi, nf, tranche?.demi?.echelle ?? null);
      }));
      })()}
      </div>

      {cible && (
        <JianpuChordSheet
          accord={accordAffiche || undefined}
          tonalite={chordSemitones !== 0 ? chordKey : undefined}
          onValider={enregistrer}
          onEffacer={accordAffiche ? effacer : undefined}
          onFermer={() => setCible(null)}
          surLecteur={surLecteur}
        />
      )}
    </div>
  );
}

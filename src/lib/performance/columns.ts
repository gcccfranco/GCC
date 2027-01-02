import type { Tranche } from "@/lib/performance/tranchesScan";

// Pagination du mode louange (PerformanceMode.tsx) — pur, sans DOM.
// Une colonne : les pages d'aujourd'hui. Deux colonnes (lot U5, T1,
// docs/spec-deux-volets.md Q2 à Q5) : sur tablette couchée et sur ordinateur,
// quand la largeur le permet.

/** Une page de rendu : en-tête de chant éventuel (pleine largeur), une ou deux
 *  colonnes de blocs, et un facteur d'échelle ≤ 1 (ajustement automatique pour
 *  faire tenir la page). `fit` : page occupée par une partition 简谱, qui se met
 *  à l'échelle de la hauteur disponible au lieu d'être paginée (une image ne se
 *  coupe pas). `twoColumns` : page posée en deux colonnes hors vue structure ;
 *  ses annotations ont leur propre clé (« x2 »). */
export type PerfPage = { header: number | null; cols: number[][]; scale: number; fit?: boolean; twoColumns?: boolean;
  /** Lot CV : au moins une ligne de la page n'est pas posée en une seule rangée (coupure des vers). Sa clé de
   *  page porte « v2 » ; une page dont tous les vers tiennent sur une rangée garde sa clé d'avant CV. */
  coupe?: boolean;
  /** Page de scan 简谱 certifié (lot JP-B) : la tranche de la page de partition qu'elle montre (lignes entières,
   *  y en px image). Absent : le scan entier, comme avant. Sa clé de page est « j4-<y0> » (« j5-<y0> » en demi-lignes, téléphone en portrait, lot JP-C). */
  tranche?: Tranche;
  /** Dernière page d'un chant suivi d'un autre : indice de la colonne qui porte la pastille « Ensuite »
   *  (posée à la fin de cette colonne, dans le flux). Absent : pas de pastille dans le flux. */
  suivant?: number;
  /** Vue structure (FS-D) : les lignes de la feuille de route grossissent puis s'étirent pour remplir la page. */
  etire?: boolean;
  /** Avec `etire` : somme des hauteurs naturelles (échelle 1) des lignes de la page. */
  naturel?: number;
  /** Téléphone couché (docs/spec-louange-iphone-couche.md) : page en deux colonnes qui se suivent ; sa clé de page porte « x3 ». */
  suite?: PageSuite };

/** `mesure` : la copie de mesure retenue (`NiveauSuite.largeur`) ; absente sur une page en une colonne. La page en colonnes se pose à `1 / scale` fois la largeur de l'écran,
 *  au moins celle de la mesure (un vers n'y est jamais plus haut), et `scale` la ramène à l'écran : elle le remplit. `coupure` : le bloc qui finit la colonne de gauche (lignes 0 à `fin` exclue) et ouvre celle de droite
 *  (à partir de la ligne `debut`). `sansEntete` : page 1 d'un chant, la rangée de rappel remplace l'en-tête. */
export type PageSuite = { mesure?: number; coupure?: { bloc: number; fin: number; debut: number }; sansEntete?: boolean };

/** Blocs d'une page, en-tête compris, chacun une fois (une section coupée est dans les deux colonnes). */
export const indicesDePage = (p: PerfPage): number[] => [...new Set([...(p.header != null ? [p.header] : []), ...p.cols.flat()])];

/** Ce que la disposition en colonnes ajoute à la clé des annotations d'une page. */
export const suffixeColonnes = (p: PerfPage | undefined): string => (p?.suite ? "x3" : p?.twoColumns ? "x2" : "");

/** Place gardée à la pastille « Ensuite » dans le flux (44 px de bouton + marge). */
export const PASTILLE_SUIVANT_H = 64;

/** Dispositions « ordinateur » et « tablette paysage » de U4
 *  (spec-navigation-grand-ecran.md Q1, globals.css bloc « Lot U4 ») : les mêmes
 *  requêtes, relues par le code. Le mode louange est plein écran : la barre
 *  latérale n'y compte pas. */
export const GRAND_ECRAN =
  "(pointer: fine) and (min-width: 1024px), (pointer: coarse) and (orientation: landscape) and (min-width: 1024px)";

/** Largeur de mise en page minimale pour deux colonnes : 440 px chacune, marges
 *  et gouttière comprises. */
const MIN_TWO_COLUMNS_WIDTH = 960;

/** Deux colonnes possibles : grand écran, et `largeur ÷ taille du texte ≥ 960 px`
 *  (la mise en page se fait à cette largeur, PerformanceMode.tsx). */
export function twoColumnsPossible(grandEcran: boolean, width: number, fontScale: number): boolean {
  return grandEcran && width / fontScale >= MIN_TWO_COLUMNS_WIDTH;
}

/** Hauteur d'une page qui ne commence pas un chant : `reserveSuite` y est
 *  gardé pour le rappel de structure (Sections uniques, 32 px ; 0 sinon). */
const hauteurDePage = (premier: number | undefined, breakBefore: Set<number>, pageHeight: number, reserveSuite: number) =>
  premier !== undefined && breakBefore.has(premier) ? pageHeight : pageHeight - reserveSuite;

// Mode normal : une colonne par page. Chaque chant commence sur une nouvelle page
// (breakBefore = en-têtes de chant) ; à l'intérieur d'un chant, remplissage glouton.
function paginateBlocks(
  idxs: number[],
  heights: number[],
  viewportH: number,
  breakBefore: Set<number>,
  reserveSuite = 0,
): number[][] {
  const pages: number[][] = [];
  let current: number[] = [];
  let used = 0;
  let room = viewportH;
  for (const i of idxs) {
    const h = heights[i];
    if ((breakBefore.has(i) && current.length > 0) || (current.length > 0 && used + h > room)) {
      pages.push(current);
      current = [];
      used = 0;
    }
    if (current.length === 0) room = hauteurDePage(i, breakBefore, viewportH, reserveSuite);
    current.push(i);
    used += h;
  }
  if (current.length > 0) pages.push(current);
  return pages.length > 0 ? pages : [[]];
}

/** Les pages d'aujourd'hui, une colonne. Jamais de section coupée : une page qui
 *  déborde quand même (bloc seul plus haut que l'écran) est réduite pour tenir. */
export function pagesUneColonne(
  flow: number[],
  heights: number[],
  pageHeight: number,
  breakBefore: Set<number>,
  reserveSuite = 0,
  pastille = 0,
): PerfPage[] {
  const pages = paginateBlocks(flow, heights, pageHeight, breakBefore, reserveSuite);
  return pages.map((idxs, p) => {
    // Dernière page d'un chant suivi d'un autre : la pastille « Ensuite » compte comme un bloc de plus,
    // sous le dernier ; si elle n'a pas la place, la page est réduite d'autant (repli A).
    const avecPastille = pastille > 0 && p === pages.length - 1;
    const pageH = idxs.reduce((s, i) => s + heights[i], 0) + (avecPastille ? pastille : 0);
    const room = Math.max(1, hauteurDePage(idxs[0], breakBefore, pageHeight, reserveSuite));
    const page: PerfPage = { header: null, cols: [idxs], scale: Math.min(1, room / Math.max(1, pageH)) };
    if (avecPastille) page.suivant = 0;
    return page;
  });
}

/**
 * Un chant (hors scan 简谱) en deux colonnes. Il tient sur une page en une
 * colonne, ou la mesure à la largeur d'une colonne manque : les pages
 * d'aujourd'hui. Sinon : l'en-tête en pleine largeur au-dessus des colonnes de
 * la première page, colonne de gauche puis de droite, pages suivantes ; aucun
 * bloc coupé ; la dernière page s'équilibre (la plus haute colonne la plus
 * courte possible) ; une colonne plus haute que la page réduit la page.
 */
export function paginateColumns({
  flow,
  header,
  heightsFull,
  heightsColumn,
  pageHeight,
  reserveSuite = 0,
  pastille = 0,
}: {
  /** Blocs du chant hors en-tête, dans l'ordre joué. */
  flow: number[];
  header: number | null;
  /** Hauteurs mesurées pleine largeur / à la largeur d'une colonne. */
  heightsFull: number[];
  heightsColumn: number[];
  pageHeight: number;
  /** Place gardée en haut des pages suivantes pour le rappel de structure. */
  reserveSuite?: number;
  /** Hauteur de la pastille « Ensuite » à poser sur la dernière page (chant suivi d'un autre) ; 0 : aucune. */
  pastille?: number;
}): PerfPage[] {
  const all = header != null ? [header, ...flow] : flow;
  const sum = (idxs: number[], h: number[]) => idxs.reduce((s, i) => s + h[i], 0);
  if (heightsColumn.length === 0 || flow.length < 2 || sum(all, heightsFull) <= pageHeight) {
    return pagesUneColonne(all, heightsFull, pageHeight, new Set(header != null ? [header] : []), reserveSuite, pastille);
  }

  const headerH = header != null ? heightsFull[header] : 0;
  const room = (page: number) => Math.max(1, pageHeight - (page === 0 ? headerH : reserveSuite));

  // Remplissage glouton : gauche, droite, page suivante ; au moins un bloc par colonne.
  const pages: number[][][] = [];
  let cols: number[][] = [[]];
  let used = 0;
  for (const i of flow) {
    if (cols[cols.length - 1].length > 0 && used + heightsColumn[i] > room(pages.length)) {
      if (cols.length === 1) cols.push([]);
      else {
        pages.push(cols);
        cols = [[]];
      }
      used = 0;
    }
    cols[cols.length - 1].push(i);
    used += heightsColumn[i];
  }
  pages.push(cols);

  // Dernière page : coupure qui rend la plus haute colonne la plus courte ; à
  // égalité, la colonne de gauche prend le bloc de plus.
  const last = pages[pages.length - 1].flat();
  if (last.length > 1) {
    const total = sum(last, heightsColumn);
    let best = { k: 1, maxH: Infinity };
    for (let k = 1; k < last.length; k++) {
      const left = sum(last.slice(0, k), heightsColumn);
      const maxH = Math.max(left, total - left);
      if (maxH <= best.maxH) best = { k, maxH };
    }
    pages[pages.length - 1] = [last.slice(0, best.k), last.slice(best.k)];
  } else {
    pages[pages.length - 1] = [last, []];
  }

  return pages.map((c, p) => {
    const hauteurs = c.map((col) => sum(col, heightsColumn));
    // Pastille « Ensuite » : à la fin de la dernière colonne qui porte du texte, après la dernière section
    // (R7). Sans place dans cette colonne, la page est réduite d'autant (repli A).
    const dernier = p === pages.length - 1 && pastille > 0;
    const colPastille = dernier ? (c[1]?.length > 0 ? 1 : 0) : -1;
    if (dernier) hauteurs[colPastille] += pastille;
    const tallest = Math.max(...hauteurs);
    return {
      header: p === 0 ? header : null,
      cols: c,
      scale: Math.min(1, room(p) / Math.max(1, tallest)),
      twoColumns: true,
      ...(dernier ? { suivant: colPastille } : {}),
    };
  });
}

/** Endroit où une section peut passer d'une colonne à l'autre : hauteur de chaque partie, `vide` à une ligne vide. */
export type Coupe = { fin: number; debut: number; gauche: number; droite: number; vide: boolean };

/** Une mesure des blocs en colonne, pour une page posée à `1 / largeur` fois la largeur de l'écran. */
export type NiveauSuite = { largeur: number; heights: number[]; coupes: Map<number, Coupe[]> };

/** En dessous, deux sections ne se réunissent pas sur une page (D2). */
export const TAILLE_REUNIE = 0.8;
/** Taille cédée pour couper entre deux sections, ou à une ligne vide, plutôt qu'au milieu des vers. */
const PREFERENCE_COUPE = 0.03;

/** Coupes possibles d'une section mesurée. `lignes` : haut et bas de chaque ligne (null : ligne vide), depuis le haut du
 *  bloc ; `hauteur` : celle du bloc dans le flux ; `seule` : ligne d'accords seuls, qui reste avec la suivante ; `muette` :
 *  rien ne s'y voit (accords éteints), elle ne compte pas ; `marque` : hauteur ajoutée à la suite par « (suite) » quand le nom
 *  de la section n'est pas écrit (Repères, Scène). Deux lignes au moins de chaque côté. */
export function coupesDeSection(lignes: ({ haut: number; bas: number; seule?: boolean; muette?: boolean } | null)[], hauteur: number, marque = 0): Coupe[] {
  const pleines = lignes.flatMap((l, i) => (l ? [{ ...l, i }] : []));
  const visibles = (l: typeof pleines) => l.filter((x) => !x.muette).length;
  if (visibles(pleines) < 4) return [];
  const tete = pleines[0].haut;
  const dernier = pleines[pleines.length - 1].bas;
  const pied = Math.max(0, hauteur - dernier);
  return pleines.flatMap((l, n) => {
    if (visibles(pleines.slice(0, n)) < 2 || visibles(pleines.slice(n)) < 2) return [];
    const avant = pleines[n - 1];
    if (avant.seule) return [];
    const vide = l.i - avant.i > 1;
    return [{ fin: avant.i + 1, debut: l.i, gauche: (vide ? avant.bas : l.haut) + pied, droite: tete + marque + dernier - l.haut + pied, vide }];
  });
}

/**
 * Un chant (hors scan 简谱) sur un téléphone couché (docs/spec-louange-iphone-couche.md) : une colonne tant que la page y
 * tient à 100 % ; sinon deux colonnes qui se suivent, une section pouvant passer de l'une à l'autre, jamais d'une page à
 * l'autre. On ajoute la section suivante tant que la page reste à `TAILLE_REUNIE` ; une section trop haute à elle seule
 * prend la disposition où elle est la plus grande. Un bloc caché (hauteur nulle) suit la section qu'il suit, jamais seul.
 */
export function paginateSuite({
  flow, header, heightsFull, niveaux, pageHeight, reserveSuite = 0, pastille = 0, teteReduite = false,
}: {
  flow: number[];
  header: number | null;
  heightsFull: number[];
  niveaux: NiveauSuite[];
  pageHeight: number;
  reserveSuite?: number;
  pastille?: number;
  /** La rangée de rappel peut remplacer l'en-tête sur la page 1 en deux colonnes (D3). */
  teteReduite?: boolean;
}): PerfPage[] {
  const somme = (idxs: number[], h: number[]) => idxs.reduce((s, i) => s + h[i], 0);
  const enTete = header != null ? [header] : [];

  const uneColonne = (idxs: number[], premiere: boolean, fin: number): PerfPage => {
    const cols = [premiere ? [...enTete, ...idxs] : idxs];
    const room = Math.max(1, premiere && header != null ? pageHeight : pageHeight - reserveSuite);
    return { header: null, cols, scale: Math.min(1, room / Math.max(1, somme(cols[0], heightsFull) + fin)), ...(fin ? { suivant: 0 } : {}) };
  };

  const deuxColonnes = (idxs: number[], premiere: boolean, fin: number): PerfPage | null => {
    const sansEntete = premiere && header != null && teteReduite;
    const room = Math.max(1, pageHeight - (premiere && header != null && !sansEntete ? heightsFull[header] : reserveSuite));
    type Essai = { rang: number; scale: number; haute: number; largeur: number; cols: number[][]; coupure?: PageSuite["coupure"] };
    // Une coupe, à chaque largeur mesurée : on garde celle où le texte est le plus grand.
    const essais = new Map<string, Essai>();
    const noter = (cle: string, e: Omit<Essai, "scale" | "haute">, gauche: number, droite: number) => {
      if (gauche <= 0 || droite <= 0) return;
      const haute = Math.max(gauche, droite + fin);
      const scale = Math.min(e.largeur, room / haute);
      const deja = essais.get(cle);
      if (!deja || scale > deja.scale) essais.set(cle, { ...e, scale, haute: haute * scale });
    };
    for (const { largeur, heights, coupes } of niveaux) {
      const total = somme(idxs, heights);
      let avant = 0;
      idxs.forEach((i, k) => {
        if (k > 0) noter(`${i}`, { rang: 0, largeur, cols: [idxs.slice(0, k), idxs.slice(k)] }, avant, total - avant);
        for (const c of coupes.get(i) ?? []) {
          noter(`${i}-${c.debut}`, {
            rang: c.vide ? 1 : 2, largeur, cols: [idxs.slice(0, k + 1), idxs.slice(k)], coupure: { bloc: i, fin: c.fin, debut: c.debut },
          }, avant + c.gauche, c.droite + total - avant - heights[i]);
        }
        avant += heights[i];
      });
    }
    const liste = [...essais.values()];
    if (liste.length === 0) return null;
    const plusGrande = Math.max(...liste.map((e) => e.scale));
    const proches = liste.filter((e) => e.scale >= plusGrande - PREFERENCE_COUPE);
    const rang = Math.min(...proches.map((e) => e.rang));
    // Même taille : les colonnes les plus égales, puis la gauche la plus pleine.
    const choix = proches.filter((e) => e.rang === rang).reduce((a, b) => (b.scale > a.scale + 1e-6 || (b.scale > a.scale - 1e-6 && b.haute <= a.haute) ? b : a));
    return {
      header: premiere ? header : null,
      cols: choix.cols,
      scale: choix.scale,
      twoColumns: true,
      suite: { mesure: choix.largeur, ...(choix.coupure ? { coupure: choix.coupure } : {}), ...(sansEntete ? { sansEntete } : {}) },
      ...(fin ? { suivant: 1 } : {}),
    };
  };

  const poser = (idxs: number[], premiere: boolean, fin: number): PerfPage => {
    const une = uneColonne(idxs, premiere, fin);
    if (une.scale === 1) return une;
    const deux = deuxColonnes(idxs, premiere, fin);
    if (deux && deux.scale > une.scale) return deux;
    // Réduite sans la pastille, une page de plusieurs blocs en faisait plusieurs avant : `suite` lui donne sa propre clé, pour ne
    // pas relire les traits posés sur l'une d'elles.
    const neuve = [...(premiere ? enTete : []), ...idxs].filter((i) => heightsFull[i] > 0).length > 1 && uneColonne(idxs, premiere, 0).scale < 1;
    const seule = neuve ? { ...une, suite: {} } : une;
    if (!premiere || header == null || idxs.length === 0) return seule;
    // Page 1 réduite en une colonne : sous la petite rangée de repères si le texte y est plus grand.
    const place = Math.max(1, pageHeight - reserveSuite);
    const petite = Math.min(1, place / Math.max(1, somme(idxs, heightsFull) + fin));
    if (teteReduite && petite > une.scale) return { ...une, header, cols: [idxs], scale: petite, suite: { sansEntete: true } };
    return seule;
  };

  const groupes: number[][] = [];
  for (const i of flow) {
    const dernier = groupes[groupes.length - 1];
    if (dernier && (heightsFull[i] <= 0 || somme(dernier, heightsFull) <= 0)) dernier.push(i);
    else groupes.push([i]);
  }
  const pages: PerfPage[] = [];
  let reste = groupes;
  do {
    const premiere = pages.length === 0;
    let n = Math.min(1, reste.length);
    while (n < reste.length) {
      const idxs = reste.slice(0, n + 1).flat();
      // Ce qui tenait déjà en une colonne reste réuni, même si la pastille « Ensuite » réduit un peu la page.
      const tient = uneColonne(idxs, premiere, 0).scale === 1 || poser(idxs, premiere, n + 1 === reste.length ? pastille : 0).scale >= TAILLE_REUNIE;
      if (!tient) break;
      n++;
    }
    const fin = n === reste.length ? pastille : 0;
    const page = poser(reste.slice(0, n).flat(), premiere, fin);
    // L'en-tête rapetisserait sa première section plus que la page d'avant, où elle était seule : il garde sa page.
    if (premiere && header != null && n === 1 && page.scale < TAILLE_REUNIE && uneColonne(reste[0], false, fin).scale > page.scale) {
      pages.push(uneColonne([], true, 0));
      continue;
    }
    pages.push(page);
    reste = reste.slice(n);
  } while (reste.length > 0);
  return pages;
}

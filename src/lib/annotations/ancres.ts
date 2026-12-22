// Traits accrochés au texte (docs/spec-ma-partition.md, § Traits) : calcul pur, sans DOM.
// Un tracé écran (px) est découpé par ligne, puis exprimé dans l'unité de la ligne : em pour un texte, largeur de
// l'image pour un scan 简谱. `Repere` = coin haut-gauche (px écran) du caractère ou de l'image, et l'unité en px écran.

import type { ElementTrait, GenreTampon, Signe, TexteAncre, Tampon, Trait } from "@/types/partition";
import { boiteSigne, type Stroke, type StrokeTool } from "./strokes";

export type Rect = { left: number; top: number; right: number; bottom: number };
/** Une ligne de paroles, la colonne de la page qui la porte (absente : une seule colonne) et le cadre de sa section. */
export type LigneEcran = Rect & { colonne?: Pick<Rect, "left" | "right">; cadre?: Rect };
export type Repere = { x: number; y: number; unite: number };
type Point = [number, number];

const dedans = ([x, y]: Point, r: Rect) => x > r.left && x < r.right && y > r.top && y < r.bottom;

/** Découpe un tracé écran par ligne : chaque point va d'abord à la colonne où il est (à défaut, la plus proche), puis à
 *  la section dont le cadre le contient (sinon toutes), puis à la ligne qui le contient verticalement (à défaut, la plus
 *  proche). La colonne passe devant : écrit dans le vide de la colonne de droite, un trait s'accrochait à la ligne de
 *  même hauteur de la colonne de gauche. Au changement de ligne, le point de jonction est repris dans les deux morceaux
 *  pour que le trait reste continu. */
export function decouper(points: Point[], lignes: LigneEcran[]): { ligne: number; points: Point[] }[] {
  if (!lignes.length) return [];
  const dist = (v: number, a: number, b: number) => (v < a ? a - v : v > b ? v - b : 0);
  const choisir = ([x, y]: Point) => {
    let best = 0;
    let bd = [Infinity, Infinity, Infinity, Infinity];
    lignes.forEach((r, i) => {
      const d = [r.colonne ? dist(x, r.colonne.left, r.colonne.right) : 0, r.cadre && !dedans([x, y], r.cadre) ? 1 : 0, dist(y, r.top, r.bottom), dist(x, r.left, r.right)];
      const k = d.findIndex((v, j) => v !== bd[j]);
      if (k >= 0 && d[k] < bd[k]) { best = i; bd = d; }
    });
    return best;
  };
  const out: { ligne: number; points: Point[] }[] = [];
  for (const p of points) {
    const l = choisir(p);
    const dernier = out[out.length - 1];
    if (dernier && dernier.ligne === l) dernier.points.push(p);
    else {
      if (dernier) dernier.points.push(p);
      out.push({ ligne: l, points: [p] });
    }
  }
  return out;
}

const arrondir = (n: number, d: number) => Math.round(n * d) / d;

/** Écran → ancré. 2 décimales en em (texte) ; 4 en fraction de largeur (scan), où une unité vaut tout l'écran. */
export function ancrer(s: Pick<Stroke, "size" | "color" | "points" | "alpha"> & { tool: StrokeTool }, ancre: Trait["ancre"], r: Repere): Trait {
  const d = "scan" in ancre ? 1e4 : 1e2;
  return {
    ancre,
    outil: s.tool,
    couleur: s.color,
    epaisseur: arrondir(s.size / r.unite, d),
    ...(s.alpha !== undefined && { alpha: s.alpha }),
    points: s.points.map(([x, y]) => [arrondir((x - r.x) / r.unite, d), arrondir((y - r.y) / r.unite, d)]),
  };
}

/** Ancré → écran. */
export function projeter(t: Trait, r: Repere): Stroke {
  return {
    tool: t.outil,
    size: t.epaisseur * r.unite,
    color: t.couleur,
    alpha: t.alpha,
    points: t.points.map(([x, y]) => [r.x + x * r.unite, r.y + y * r.unite]),
  };
}

/** Écran → ancré, pour un texte ou un tampon (AN-5) : un point, une taille en px écran → em (mêmes arrondis qu'`ancrer`). */
export function ancrerSigne(s: Pick<Stroke, "tool" | "size" | "color" | "points" | "texte" | "genre">, ancre: Trait["ancre"], r: Repere): Signe {
  const d = "scan" in ancre ? 1e4 : 1e2;
  const base = { ancre, couleur: s.color, taille: arrondir(s.size / r.unite, d), points: s.points.slice(0, 1).map(([x, y]) => [arrondir((x - r.x) / r.unite, d), arrondir((y - r.y) / r.unite, d)] as Point) };
  return s.tool === "text" ? { ...base, outil: "text", texte: s.texte ?? "" } : { ...base, outil: "stamp", genre: s.genre ?? "p" };
}

/** Ancré → écran, pour un texte ou un tampon. */
export function projeterSigne(t: Signe, r: Repere): Stroke {
  return {
    tool: t.outil,
    ...(t.outil === "text" ? { texte: t.texte } : { genre: t.genre }),
    size: t.taille * r.unite,
    color: t.couleur,
    points: t.points.slice(0, 1).map(([x, y]) => [r.x + x * r.unite, r.y + y * r.unite]),
  };
}

/** Écrit à côté du texte (marge, vide sous la section) et non dessus : son premier point est à plus d'un em du caractère
 *  le plus proche en largeur, ou à plus de deux en hauteur (au-delà de l'accord et de la rangée voisine). Lu sur le trait
 *  enregistré, donc vrai là où il a été écrit, quelle que soit la page où il s'affiche. */
export const ecritEnMarge = ({ points: [[x, y]] }: Pick<Trait, "points">): boolean => Math.abs(x) > 1 || Math.abs(y) > 2;

/** Le tracé a-t-il pu être écrit là où il s'affiche ? Jusqu'au 21/12/2026, un tracé s'accrochait à la ligne de même hauteur,
 *  même dans l'autre colonne, à `portee` px au plus (2 em ; sans limite pour un texte ou un tampon) : un titre entouré dans
 *  la colonne de droite tient à une ligne de gauche. Vrai si cette règle donne `lignes[propre]` à chaque point (sauf le
 *  dernier, partagé avec le morceau suivant), à 2 px près. Toujours vrai sur la page où il a été écrit. */
export function ecritIci(points: Point[], lignes: Rect[], propre: number, portee: number): boolean {
  const jeu = 2;
  const dist = (v: number, a: number, b: number) => (v < a ? a - v : v > b ? v - b : 0);
  const moi = lignes[propre];
  const siens = points.length > 1 ? points.slice(0, -1) : points;
  if (Math.min(...points.map(([, y]) => dist(y, moi.top, moi.bottom))) > portee + jeu) return false;
  return siens.every(([x, y]) => {
    const [dy, dx] = [dist(y, moi.top - jeu, moi.bottom + jeu), dist(x, moi.left - jeu, moi.right + jeu)];
    return lignes.every((r, i) => {
      const autre = dist(y, r.top + jeu, r.bottom - jeu);
      return i === propre || autre > dy || (autre === dy && (dy > 0 || dist(x, r.left, r.right) >= dx));
    });
  });
}

/** Un passage de section à l'écran (px sans loupe) : ce qu'il faut pour garder une note de marge chez elle. */
export type Passage = {
  /** Étendue de ses lignes ; `right` = bord droit de la place où écrire. */
  lignes: Rect;
  /** Bord gauche de la colonne suivante (`Infinity` sans colonne à droite). */
  limite: number;
  ecran: Rect;
  /** Les cadres des autres sections de la page. */
  autres: Rect[];
  /** Le tracé `i` a-t-il pu être écrit là où il s'affiche (`ecritIci`) ? Demandé seulement s'il tombe ailleurs. */
  ecrit: (i: number) => boolean;
  /** Boîtes du texte du passage (paroles, accords, intitulé), mesurées seulement s'il faut ramener une note. */
  textes: () => Rect[];
  /** Em des paroles. */
  unite: number;
};

/** Garde les notes de marge d'un passage chez elles (`notes` : tracé par tracé, note de marge ou non). Une note écrite à
 *  côté ou en dessous du texte suit sa ligne à la même distance ; sur une page plus étroite ou composée autrement, elle
 *  tombait sur une autre section, sur la colonne voisine ou hors de l'écran. Celle-là seule est ramenée d'un bloc à droite
 *  du texte de son passage, réduite si la place manque (de moitié au plus, sauf note plus large que la colonne ; un texte
 *  ou un tampon garde sa taille, qui s'enregistrerait quand on le déplace). Un trait posé sur le texte ne bouge jamais, et
 *  rien ne bouge sur la page où la note a été écrite. Affichage seulement : le trait enregistré ne change pas. */
export function tenirEnMarge(strokes: Stroke[], notes: boolean[], { lignes, limite, ecran, autres, ecrit, textes, unite }: Passage): Stroke[] {
  const signe = (s: Stroke) => s.tool === "text" || s.tool === "stamp";
  const boites = strokes.map((s): Rect => {
    if (signe(s)) return boiteSigne(s);
    const [xs, ys] = [s.points.map((p) => p[0]), s.points.map((p) => p[1])];
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  });
  const horsEcran = (i: number) => {
    // Un texte peut dépasser du bord là où il a été tapé : seul son point compte. Des lignes hors de l'écran gardent leurs notes.
    const [[x, y]] = strokes[i].points;
    const b = signe(strokes[i]) ? { left: x, top: y, right: x, bottom: y } : boites[i];
    return b.right > Math.max(ecran.right, lignes.right) + 2 || b.bottom > Math.max(ecran.bottom, lignes.bottom) + 2 || b.left < Math.min(ecran.left, lignes.left) - 2 || b.top < Math.min(ecran.top, lignes.top) - 2;
  };
  const loin = strokes.map(({ points: [[x, y]] }, i) => notes[i] && (horsEcran(i) || x >= limite || autres.some((r) => dedans([x, y], r))));
  const dehors = loin.map((l, i) => l && (horsEcran(i) || !ecrit(i)));
  if (!dehors.includes(true)) return strokes;
  // Les tracés sont dans l'ordre d'écriture : un tracé plus récent que tous ceux qui tombent ailleurs vient d'être écrit
  // chez lui ; il ne bouge pas avec eux et ne les pousse pas (on écrit à côté sans que rien ne saute).
  const dernier = loin.lastIndexOf(true);
  const ecart = (a0: number, a1: number, b0: number, b1: number) => Math.max(b0 - a1, a0 - b1);
  // Une note = des traits à la même hauteur et proches.
  const voisins = (i: number, j: number) => {
    const [a, b] = [boites[i], boites[j]];
    return ecart(a.top, a.bottom, b.top, b.bottom) <= 0.5 * unite && ((dehors[i] && dehors[j]) || ecart(a.left, a.right, b.left, b.right) <= 6 * unite);
  };
  const restants = new Set(strokes.map((_, i) => i).filter((i) => notes[i] && i <= dernier));
  const ramenees: number[][] = [];
  for (const depart of [...restants]) {
    if (!restants.delete(depart)) continue;
    const note = [depart];
    for (const i of note) for (const j of [...restants]) if (voisins(i, j)) { restants.delete(j); note.push(j); }
    if (note.some((i) => dehors[i])) ramenees.push(note);
  }
  const bougent = new Set(ramenees.flat());
  const occupe = [...textes(), ...boites.filter((b, i) => i <= dernier && !bougent.has(i) && b.left < lignes.right)];
  const poser = (note: number[]) => {
    const [left, top] = [Math.min(...note.map((i) => boites[i].left)), Math.min(...note.map((i) => boites[i].top))];
    const [l, h] = [Math.max(...note.map((i) => boites[i].right)) - left || 1, Math.max(...note.map((i) => boites[i].bottom)) - top || 1];
    const haut = Math.max(lignes.top, Math.min(top, lignes.bottom - h));
    const debut = Math.max(lignes.left, ...occupe.filter((m) => m.bottom > haut && m.top < haut + h).map((m) => m.right + unite / 2));
    const k = note.length === 1 && signe(strokes[note[0]]) ? 1 : Math.min(1, Math.max(0.5, Math.min((lignes.right - debut) / l, (lignes.bottom - lignes.top) / h)), (lignes.right - lignes.left) / l);
    const x0 = Math.max(lignes.left, Math.min(Math.max(left, debut), lignes.right - l * k));
    const y0 = Math.max(lignes.top, Math.min(haut + (h * (1 - k)) / 2, lignes.bottom - h * k));
    return { note, left, top, k, x0, y0, x1: x0 + l * k, y1: y0 + h * k };
  };
  // Deux notes qui se poseraient l'une sur l'autre reviennent ensemble, dans leur disposition d'origine.
  let poses = ramenees.map(poser);
  for (let a = 0; a < poses.length; a++) {
    const b = poses.findIndex((q, i) => i > a && ecart(poses[a].x0, poses[a].x1, q.x0, q.x1) < 0 && ecart(poses[a].y0, poses[a].y1, q.y0, q.y1) < 0);
    if (b < 0) continue;
    poses = [poser([...poses[a].note, ...poses[b].note]), ...poses.filter((_, i) => i !== a && i !== b)];
    a = -1;
  }
  const out = [...strokes];
  for (const { note, left, top, k, x0, y0 } of poses) {
    for (const i of note) out[i] = { ...strokes[i], size: signe(strokes[i]) ? strokes[i].size : strokes[i].size * k, points: strokes[i].points.map(([x, y]) => [x0 + (x - left) * k, y0 + (y - top) * k] as Point) };
  }
  return out;
}

const ancreConnue = (a: Record<string, unknown> | null | undefined): boolean => !!a && (a.scan === true ? typeof a.image === "number" : typeof a.section === "string" && typeof a.ligne === "number" && typeof a.car === "number");

/** Un vrai trait (ancre, outil et points en paires connus) ; les autres éléments de la liste ne font que passer. */
export const estTrait = (e: ElementTrait): e is Trait => {
  const t = e as Trait;
  return ancreConnue(t.ancre) && (t.outil === "pen" || t.outil === "highlighter") && typeof t.couleur === "string" && typeof t.epaisseur === "number" && Array.isArray(t.points) && t.points.every((p) => Array.isArray(p) && p.length === 2);
};

export const GENRES_TAMPON: GenreTampon[] = ["p", "mf", "f", "ff", "x2", "seul", "tutti"];
const enPaires = (p: unknown) => Array.isArray(p) && p.length > 0 && p.every((q) => Array.isArray(q) && q.length === 2);
/** Un texte posé (AN-5) : ancre, texte, taille, couleur et au moins un point en paire connus. */
export const estTexte = (e: ElementTrait): e is TexteAncre => {
  const t = e as TexteAncre;
  return ancreConnue(t.ancre) && t.outil === "text" && typeof t.texte === "string" && typeof t.taille === "number" && typeof t.couleur === "string" && enPaires(t.points);
};
/** Un tampon posé (AN-5) : comme un texte, avec un genre connu (un genre inconnu reste opaque). */
export const estTampon = (e: ElementTrait): e is Tampon => {
  const t = e as Tampon;
  return ancreConnue(t.ancre) && t.outil === "stamp" && GENRES_TAMPON.includes(t.genre) && typeof t.taille === "number" && typeof t.couleur === "string" && enPaires(t.points);
};
export const estSigne = (e: ElementTrait): e is Signe => estTexte(e) || estTampon(e);

/** Firestore refuse un tableau directement dans un tableau : à l'écriture, `points` d'un vrai trait devient [x0, y0, x1, y1, …] ;
 *  un élément inconnu repart tel quel. */
export function traitsAplatis(traits: ElementTrait[]): unknown[] {
  return traits.map((t) => (estTrait(t) || estSigne(t) ? { ...t, points: t.points.flat() } : t));
}

/** Relecture : accepte les points à plat (Firestore) ou en paires. Un trait, un texte ou un tampon connu garde ses champs inconnus ; tout autre
 *  objet (ancre, outil ou genre inconnus, ou élément abîmé) est gardé tel quel et réécrit ; le reste est ignoré. */
export function traitsValides(brut: unknown): ElementTrait[] {
  if (!Array.isArray(brut)) return [];
  const out: ElementTrait[] = [];
  for (const t of brut) {
    if (!t || typeof t !== "object" || Array.isArray(t)) continue;
    let points: Point[] | null = null;
    const connu = (t.outil === "pen" || t.outil === "highlighter") ? typeof t.epaisseur === "number"
      : t.outil === "text" ? typeof t.texte === "string" && typeof t.taille === "number"
      : t.outil === "stamp" && GENRES_TAMPON.includes(t.genre) && typeof t.taille === "number";
    if (ancreConnue(t.ancre) && connu && typeof t.couleur === "string" && Array.isArray(t.points)) {
      const pts: unknown[] = t.points;
      if (pts.every((n) => typeof n === "number") && pts.length % 2 === 0) {
        points = Array.from({ length: pts.length / 2 }, (_, i) => [pts[2 * i], pts[2 * i + 1]] as Point);
      } else if (pts.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number"))) points = pts as Point[];
    }
    out.push(points ? { ...t, points } : t);
  }
  return out;
}

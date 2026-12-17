// Modèle vectoriel des annotations du Mode Louange.
//
// On stocke des TRAITS (outil, taille, couleur, points) plutôt qu'une image :
// netteté parfaite à toute résolution (redessin au devicePixelRatio), gomme
// trait par trait, annuler, et stockage léger. Les coordonnées sont
// normalisées par la taille du viewport au moment du dessin, pour résister
// aux petites variations d'écran.

import { FOND_CLAIR, FOND_SOMBRE, contraste, garderContraste } from "@/lib/performance/couleurIcones";
import type { GenreTampon } from "@/types/partition";
import { glyphesTampon, texteTampon } from "./tampons";

export type StrokeTool = "pen" | "highlighter";

export interface Stroke {
  /** `text` et `stamp` (AN-5) : un seul point ; `size` = corps du texte en px ; `texte` ou `genre` selon l'outil. */
  tool: StrokeTool | "text" | "stamp";
  texte?: string;
  genre?: GenreTampon;
  /** Épaisseur en px CSS (à l'échelle du viewport d'origine) */
  size: number;
  color: string;
  /** Transparence (AN-4) ; absent = 1 pour le stylo, 0,35 pour le surligneur. */
  alpha?: number;
  /** Points [x, y] en px CSS dans le viewport d'origine */
  points: [number, number][];
}

export interface AnnotationData {
  /** Dimensions du viewport au moment du dessin */
  w: number;
  h: number;
  strokes: Stroke[];
  /** Hauteur (px d'écran, marge comprise) occupée en haut de la page par le rappel
   *  de structure au moment du tracé. Absent : annotation d'avant le rappel
   *  refait (lot RS) — voir `recaler`. */
  rappel?: number;
}

/** Une ancienne annotation est en pixels de l'écran où elle a été dessinée (`w` × `h`). Sur un écran d'une autre
 *  taille le texte se met en page autrement : étirée, elle tombe à côté (S1, docs/spec-corrections-app-installee.md).
 *  Même écran = chaque côté à 2 % près (barre d'adresse, arrondis), décision déléguée du 18/12. */
export function memeEcran(dessin: { w: number; h: number }, largeur: number, hauteur: number): boolean {
  const proche = (a: number, b: number) => !a || Math.abs(b / a - 1) <= 0.02;
  return proche(dessin.w, largeur) && proche(dessin.h, hauteur);
}

/** Ancienne réserve du rappel (px de mise en page) : Sections uniques avant le lot RS. */
export const ANCIEN_RAPPEL = 32;

/** Remet les traits dans l'espace de la page telle qu'elle est maintenant : le
 *  contenu a descendu de (rappel actuel − rappel au tracé), en px d'écran. Sans
 *  champ `rappel`, l'annotation date d'avant le lot : l'ancienne réserve en
 *  Sections uniques quand la page a un rappel, rien sinon. */
export function recaler(
  data: AnnotationData,
  actuel: number,
  ancien: number,
  hEcran: number,
): AnnotationData {
  // `rappel` est dans l'espace de `data.h` ; `actuel` et `ancien` en px d'écran courants.
  const echelle = (data.h || hEcran) / hEcran;
  const enregistre = data.rappel ?? ancien * echelle;
  const actuelStocke = actuel * echelle;
  const dy = actuelStocke - enregistre;
  if (Math.abs(dy) < 0.01) return data.rappel === actuelStocke ? data : { ...data, rappel: actuelStocke };
  return {
    ...data,
    rappel: actuelStocke,
    strokes: data.strokes.map((s) => ({ ...s, points: s.points.map(([x, y]) => [x, y + dy] as [number, number]) })),
  };
}

export function serializeAnnotations(data: AnnotationData): string {
  // Arrondir les coordonnées pour alléger le document Firestore
  return JSON.stringify({
    w: Math.round(data.w),
    h: Math.round(data.h),
    ...(typeof data.rappel === "number" ? { rappel: Math.round(data.rappel * 10) / 10 } : null),
    strokes: data.strokes.map((s) => ({
      ...s,
      points: s.points.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
    })),
  });
}

export function deserializeAnnotations(raw: string): AnnotationData | null {
  try {
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.strokes)) return null;
    if (typeof d.rappel !== "number") delete d.rappel;
    return d as AnnotationData;
  } catch {
    return null;
  }
}

/** Simplification légère : supprime les points quasi colinéaires/trop proches. */
export function simplifyStroke(points: [number, number][], minDist = 1.5): [number, number][] {
  if (points.length <= 2) return points;
  const out: [number, number][] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = out[out.length - 1];
    const [x, y] = points[i];
    if (Math.hypot(x - px, y - py) >= minDist) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Distance d'un point à un segment. */
function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Ce que chaque texte et tampon affiche (lu par les tests, et par la boîte de la gomme). */
export const textesSignes = (strokes: Stroke[], langue: string): string[] =>
  strokes.filter((s) => s.tool === "text" || s.tool === "stamp").map((s) => (s.tool === "text" ? (s.texte ?? "") : texteTampon(s.genre ?? "p", langue)));

/** Boîte englobante approchée d'un texte ou d'un tampon (px de ses points). */
// shortcut: largeur estimée au nombre de caractères (0,6 em, 1 em en han), sans mesure de la police ; à reprendre si la gomme rate des signes larges.
export function boiteSigne(s: Stroke): { left: number; top: number; right: number; bottom: number } {
  const [x, y] = s.points[0];
  if (s.tool === "text") {
    const w = [...(s.texte ?? "")].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.6), 0) * s.size;
    return { left: x, right: x + w, top: y - s.size / 2, bottom: y + s.size / 2 };
  }
  const w = Math.max(1, [...texteTampon(s.genre ?? "p", "fr")].length) * s.size * 0.7;
  return { left: x - w / 2, right: x + w / 2, top: y - s.size / 2, bottom: y + s.size / 2 };
}

/** Le point (x,y) touche-t-il le trait (gomme par trait) ? Un texte ou un tampon : sa boîte englobante. */
export function strokeHitTest(stroke: Stroke, x: number, y: number, radius: number): boolean {
  if (stroke.tool === "text" || stroke.tool === "stamp") {
    const b = boiteSigne(stroke);
    return x >= b.left - radius && x <= b.right + radius && y >= b.top - radius && y <= b.bottom + radius;
  }
  const r = radius + stroke.size / 2;
  const pts = stroke.points;
  if (pts.length === 1) return Math.hypot(x - pts[0][0], y - pts[0][1]) <= r;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= r) return true;
  }
  return false;
}

/**
 * Dessine les traits sur un canvas. Le canvas doit être dimensionné en
 * pixels physiques (width = cssW * dpr) ; `scaleX/scaleY` convertissent les
 * coordonnées d'origine vers le viewport actuel. `zoom`/`panX`/`panY` (loupe
 * d'annotation) agrandissent et déplacent le rendu par-dessus, sans perte de
 * netteté (le trait est rasterisé à la résolution finale).
 */
/** Rendu d'un trait (AN-4, garde de lisibilité, jamais à l'enregistrement) : un stylo à moins de 3:1 contre `fond` est
 *  éclairci ou assombri ; en sombre, le surligneur se fond en « screen » à 0,45 par défaut. */
export function styleTrait(s: Stroke, fond?: string): { color: string; alpha: number; composite: GlobalCompositeOperation } {
  const sombre = fond === FOND_SOMBRE;
  if (s.tool === "highlighter") {
    const alpha = s.alpha ?? 0.35;
    // En sombre : « screen », la transparence réglée garde son effet relatif (0,35 → 0,45), même rendu pour un ancien et un neuf.
    return sombre ? { color: s.color, alpha: Math.min(1, (alpha * 0.45) / 0.35), composite: "screen" } : { color: s.color, alpha, composite: "source-over" };
  }
  const seuil = s.tool === "text" || s.tool === "stamp" ? 4.5 : 3; // texte à lire : 4,5:1 ; traits et formes : 3:1
  const lisible = fond && contraste(s.color, fond) < seuil ? garderContraste(s.color, fond, seuil) : s.color;
  return { color: lisible, alpha: s.alpha ?? 1, composite: "source-over" };
}

const POLICE_MUSIQUE = '16px "Noto Music"';
const NUANCES = "\u{1D18F}\u{1D190}\u{1D191}";
// Un seul chargement de la police pour tous les calques ; si elle échoue, les nuances se disent en lettres (p, mf, f, ff).
let chargePolice: Promise<void> | null = null;
let policeEnPanne = false;
const attendrePolice = (redessiner?: () => void) => {
  chargePolice ??= document.fonts.load(POLICE_MUSIQUE, NUANCES).then(
    () => { policeEnPanne = !document.fonts.check(POLICE_MUSIQUE, NUANCES); },
    () => { policeEnPanne = true; },
  );
  chargePolice.then(() => redessiner?.());
};

/** Texte ou tampon (AN-5) : liseré de 3 px de la couleur du fond dessous, puis la couleur, passée par une garde 4,5:1 (3:1 pour le stylo). */
function dessinerSigne(ctx: CanvasRenderingContext2D, s: Stroke, couleur: string, corps: number, [x, y]: [number, number], fond: string, langue: string, redessiner?: () => void): void {
  let texte = s.tool === "text" ? (s.texte ?? "") : texteTampon(s.genre ?? "p", langue);
  if (!texte) return;
  let musique = s.tool === "stamp" && glyphesTampon(s.genre ?? "p");
  if (musique && document.fonts) {
    if (policeEnPanne) { musique = false; texte = s.genre!; }
    else if (!document.fonts.check(POLICE_MUSIQUE, NUANCES)) { attendrePolice(redessiner); return; } // attendue avant de dessiner une nuance
  }
  const secours = s.tool === "stamp" && glyphesTampon(s.genre ?? "p") && !musique;
  ctx.font = musique ? `${corps}px "Noto Music"` : secours ? `italic 700 ${corps}px serif` : `${s.tool === "text" ? 600 : 700} ${corps}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = s.tool === "text" ? "left" : "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6; // 3 px hors du glyphe
  ctx.strokeStyle = fond;
  ctx.strokeText(texte, x, y);
  ctx.fillStyle = couleur;
  ctx.fillText(texte, x, y);
}

export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  opts: { dpr: number; scaleX: number; scaleY: number; zoom?: number; panX?: number; panY?: number; fond?: string; langue?: string; redessiner?: () => void },
): void {
  const { dpr, scaleX, scaleY, zoom = 1, panX = 0, panY = 0, fond } = opts;
  const langue = opts.langue ?? document.documentElement.lang;
  ctx.save();
  // Effacer toute la surface (espace pixels physiques), indépendamment du zoom/pan
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // Loupe : zoom + déplacement appliqués par-dessus le devicePixelRatio
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const s of strokes) {
    const st = styleTrait(s, fond);
    if (s.tool === "text" || s.tool === "stamp") {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      dessinerSigne(ctx, s, st.color, s.size * ((scaleX + scaleY) / 2), [s.points[0][0] * scaleX, s.points[0][1] * scaleY], fond ?? FOND_CLAIR, langue, opts.redessiner);
      continue;
    }
    ctx.beginPath();
    ctx.strokeStyle = st.color;
    ctx.lineWidth = s.size * ((scaleX + scaleY) / 2);
    ctx.globalAlpha = st.alpha;
    ctx.globalCompositeOperation = st.composite;
    const pts = s.points;
    if (pts.length === 1) {
      // point isolé → petit disque
      ctx.fillStyle = st.color;
      ctx.arc(pts[0][0] * scaleX, pts[0][1] * scaleY, (s.size / 2) * scaleX, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(pts[0][0] * scaleX, pts[0][1] * scaleY);
    for (let i = 1; i < pts.length; i++) {
      // courbe quadratique vers le milieu des points pour lisser le trait
      const mx = ((pts[i - 1][0] + pts[i][0]) / 2) * scaleX;
      const my = ((pts[i - 1][1] + pts[i][1]) / 2) * scaleY;
      ctx.quadraticCurveTo(pts[i - 1][0] * scaleX, pts[i - 1][1] * scaleY, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] * scaleX, last[1] * scaleY);
    ctx.stroke();
  }
  ctx.restore();
}

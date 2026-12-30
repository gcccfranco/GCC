"use client";

// Annotations vectorielles du Mode Louange.
// - dessin doigt/stylet/souris : 1 pointeur = tracé, 2 pointeurs = pincer (zoom)
//   + déplacement. Marche partout (tablette au stylet, téléphone doigt+stylet)
//   sans détection d'appareil, et sans jamais entrer en conflit avec le trait.
// - rendu au devicePixelRatio → traits nets, jamais pixelisés (même zoomés)
// - gomme TRAIT par trait ; outil, couleur, tailles et annuler vivent dans BarreAnnotation et PerformanceMode
// - le zoom/déplacement (loupe) est possédé par le parent (PerformanceMode), qui
//   l'applique aussi au texte ; ici on s'en sert pour le rendu et la conversion
//   écran→données. Le parent possède aussi les données (AnnotationData).

import { useRef, useEffect, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { TAILLE_NUANCE, polylignes, type EntreeSigne } from "@/lib/annotations/tampons";
import {
  type AnnotationData,
  type Stroke,
  type StrokeTool,
  drawStrokes,
  simplifyStroke,
  styleTrait,
  strokeHitTest,
  textesSignes,
} from "@/lib/annotations/strokes";

// Stylo et surligneur : épaisseur, couleur et transparence viennent des préréglages (`src/lib/annotations/prereglages.ts`).
export const SIZES = { eraser: [12, 24, 40] };
/** Corps d'un texte posé (AN-5), en px à la loupe 100 %. */
const TAILLE_TEXTE = 17;
const LONGUEUR_MAX_TEXTE = 80;

export type Tool = StrokeTool | "eraser";

export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.5;

export type Pan = { x: number; y: number };
const dist = (a: Pan, b: Pan) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Pan, b: Pan): Pan => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
// Borne le déplacement pour que le contenu couvre toujours le viewport
// (à 100 %, force le pan à 0 → la loupe se réinitialise d'elle-même).
export function clampPan(zoom: number, p: Pan): Pan {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return {
    x: Math.min(0, Math.max(w * (1 - zoom), p.x)),
    y: Math.min(0, Math.max(h * (1 - zoom), p.y)),
  };
}

/** Calque de LECTURE : affiche les traits, sans interaction. */
// clip-path garde les coordonnées intactes et retire aussi les touchers de la bande.
// `clipPath` (px écran) : le Crayon y ajoute des trous (repères de section, au-dessus de l'encre).
// Demi-page : `clip` (clip-path en px écran, sur un cadre fixe) et `decalage` (px écran) rognent et descendent les traits comme le texte.
export function StrokesLayer({ data, clip, decalage, clipPath, fond }: { data: AnnotationData; clip?: string; decalage?: number; clipPath?: string; fond?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { i18n } = useTranslation();
  const w = window.innerWidth;
  const h = window.innerHeight;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dessiner = () => drawStrokes(ctx, data.strokes, {
      dpr,
      scaleX: w / (data.w || w),
      scaleY: h / (data.h || h),
      fond,
      langue: i18n.language,
      redessiner: dessiner, // la police des nuances est arrivée
    });
    dessiner();
  }, [data, w, h, fond, i18n.language]);

  const canvas = (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      // Boîtes englobantes des tracés (px écran) : lues par les tests, qui comparent un trait à son mot.
      data-strokes-boites={JSON.stringify(data.strokes.map((s) => {
        const xs = s.points.map((p) => p[0] * w / (data.w || w));
        const ys = s.points.map((p) => p[1] * h / (data.h || h));
        return [Math.round(Math.min(...xs)), Math.round(Math.min(...ys)), Math.round(Math.max(...xs)), Math.round(Math.max(...ys))];
      }))}
      // Couleurs réellement dessinées (garde de lisibilité comprise) : lues par les tests.
      data-strokes-couleurs={JSON.stringify(data.strokes.map((s) => styleTrait(s, fond).color))}
      // Texte affiché de chaque texte et tampon (AN-5) : lu par les tests.
      data-strokes-signes={JSON.stringify(textesSignes(data.strokes, i18n.language))}
      style={{ zIndex: clip ? undefined : 5, clipPath, transform: decalage ? `translateY(${decalage}px)` : undefined }}
      aria-hidden="true"
    />
  );
  return clip ? <div data-strokes-demi className="absolute inset-0 pointer-events-none" style={{ zIndex: 5, clipPath: clip }}>{canvas}</div> : canvas;
}

// ─── Canvas d'édition ─────────────────────────────────────────────────────────

interface Props {
  data: AnnotationData;
  onChange: (data: AnnotationData) => void;
  /** Loupe (possédée par le parent) : facteur de zoom et déplacement en px écran. */
  zoom: number;
  pan: Pan;
  onZoomPanChange: (zoom: number, pan: Pan) => void;
  /** Clip-path en px écran (, avec des trous : repères de section au-dessus de l'encre). */
  clipPath?: string;
  /** Outil, couleur, épaisseur (px), transparence et taille de gomme : possédés par le parent, qui porte la barre d'outils. */
  tool: Tool;
  color: string;
  size: number;
  alpha: number;
  /** Fond de la page (garde de lisibilité au rendu, AN-4). */
  fond: string;
  tailleGomme: number;
  /** Aucun tracé ni gomme (partition pas encore lue) ; la loupe reste. */
  inerte?: boolean;
  /** Un tracé ou un passage de gomme commence (le parent regroupe ce qui suit en une action à annuler). */
  onDebutGeste?: () => void;
  /** AN-2 : « le doigt ne dessine pas » : un doigt seul ne trace pas, ses évènements remontent à la page (deux doigts gardent la loupe). */
  doigtLibre?: boolean;
  /** AN-2 : contact du stylet qui a ouvert le Crayon ; le premier trait commence là, repris au montage. */
  contactInitial?: { x: number; y: number; id: number } | null;
  /** AN-2 : un trait vient d'être fini au stylet. */
  onTraitStylet?: () => void;
  /** AN-5 : signe pris dans « Texte, tampons et formes » ; il remplace le trait libre (la gomme reste prioritaire). */
  signe?: EntreeSigne | null;
  /** AN-5 : em (px sans loupe) de la ligne la plus proche du point (espace des données), pour la taille des signes. */
  unite?: (x: number, y: number) => number;
  /** AN-5 : page affichée ; un champ de texte encore ouvert à son changement est fermé, jamais posé sur la nouvelle page. */
  cle?: number;
  /** Ce que représente un texte affiché (son trait) : il survit à une rotation, pas le tracé, redessiné à neuf. */
  origineDe?: (s: Stroke) => unknown;
  /** Un texte rouvert est validé : seul son texte change (vide : il est retiré), pas sa place. */
  onTexteModifie?: (origine: unknown, texte: string) => void;
}

export function AnnotationCanvas({ data, onChange, zoom, pan, onZoomPanChange, clipPath, tool, color, size, alpha, fond, tailleGomme, inerte, onDebutGeste, doigtLibre, contactInitial, onTraitStylet, signe, unite, cle, origineDe, onTexteModifie }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { t, i18n } = useTranslation();

  // Pointeurs actifs sur le canvas (multi-touch). 1 = tracé, 2 = pincer/déplacer.
  const pointers = useRef<Map<number, Pan & { doigt?: boolean }>>(new Map());
  // Gomme au doigt : rien ne s'efface tant que le doigt n'a pas bougé ou n'est pas levé (un second doigt = la loupe).
  const gommeEnAttente = useRef<[number, number] | null>(null);
  const drawingPointer = useRef<number | null>(null);
  // Geste pince/déplacement en cours (figé au démarrage du 2e pointeur)
  const gesture = useRef<null | { startDist: number; startZoom: number; startPan: Pan; startMid: Pan }>(null);
  // Après un geste à 2 doigts, ignorer le(s) pointeur(s) restant(s) pour le tracé
  // jusqu'à relâchement complet (évite un trait parasite en levant un doigt).
  const suppressDraw = useRef(false);
  const livePoints = useRef<[number, number][]>([]);
  // Cercle de prévisualisation qui suit le pointeur (position pilotée hors React)
  const cursorRef = useRef<HTMLDivElement>(null);

  // Conversion écran → espace d'origine des données : on annule d'abord la loupe
  // (déplacement puis zoom), puis l'échelle viewport↔données.
  const toOrig = useCallback(
    (x: number, y: number): [number, number] => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return [
        ((x - pan.x) / zoom) * ((data.w || w) / w),
        ((y - pan.y) / zoom) * ((data.h || h) / h),
      ];
    },
    [data.w, data.h, zoom, pan.x, pan.y],
  );

  const redraw = useCallback((strokes: Stroke[] = data.strokes) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    drawStrokes(ctx, strokes, {
      dpr,
      scaleX: w / (data.w || w),
      scaleY: h / (data.h || h),
      zoom,
      panX: pan.x,
      panY: pan.y,
      fond,
      langue: i18n.language,
      redessiner: () => redraw(),
    });
  }, [data, zoom, pan.x, pan.y, fond, i18n.language]);

  // Dimensionner au devicePixelRatio (et au resize)
  useEffect(() => {
    const setup = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      redraw();
    };
    setup();
    window.addEventListener("resize", setup);
    return () => window.removeEventListener("resize", setup);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { redraw(); }, [redraw]);

  // ── AN-5 : texte, tampons et formes ──
  const toEcran = ([x, y]: [number, number]): [number, number] => [x * (window.innerWidth / (data.w || window.innerWidth)) * zoom + pan.x, y * (window.innerHeight / (data.h || window.innerHeight)) * zoom + pan.y];
  // Champ de saisie d'un texte : à l'endroit touché (px écran) ; `cible` = texte rouvert en modification.
  const [champ, setChamp] = useState<null | { x: number; y: number; texte: string; cible?: Stroke; origine?: unknown }>(null);
  const champRef = useRef(champ);
  const champEl = useRef<HTMLInputElement>(null);
  useEffect(() => { champRef.current = null; setChamp(null); }, [cle]); // eslint-disable-line react-hooks/set-state-in-effect -- ferme le champ au changement de page
  const ouvrirChamp = (c: NonNullable<typeof champ>) => { champRef.current = c; setChamp(c); };
  // Texte déplacé au glisser : le texte touché, l'écart du doigt à son point, et sa nouvelle place.
  const deplacement = useRef<null | { cible: Stroke; dx: number; dy: number; nouveau?: [number, number] }>(null);
  /** Entrée, perte du focus ou toucher ailleurs : le texte est posé (vide : rien ; vide sur un texte rouvert : il est retiré). */
  const validerChamp = (texte: string) => {
    const c = champRef.current;
    if (!c) return;
    champRef.current = null;
    setChamp(null);
    const v = texte.trim().slice(0, LONGUEUR_MAX_TEXTE);
    if (c.cible) {
      if (v === c.cible.texte) return;
      onDebutGeste?.();
      if (c.origine !== undefined && onTexteModifie) { onTexteModifie(c.origine, v); return; }
      onChange({ ...data, strokes: v ? data.strokes.map((s) => (s === c.cible ? { ...s, texte: v } : s)) : data.strokes.filter((s) => s !== c.cible) });
    } else if (v) {
      onDebutGeste?.();
      onChange({ ...data, strokes: [...data.strokes, { tool: "text", texte: v, size: TAILLE_TEXTE, color, points: [toOrig(c.x, c.y)] }] });
    }
  };

  const eraseAt = useCallback(
    (...points: [number, number][]) => {
      const o = points.map(([x, y]) => toOrig(x, y));
      // Gomme de taille fixe à l'écran → rayon en espace données = rayon écran
      // ramené par l'échelle viewport↔données et par le zoom de la loupe.
      const w = window.innerWidth;
      const radius = (SIZES.eraser[tailleGomme] * ((data.w || w) / w)) / zoom;
      const remaining = data.strokes.filter((s) => !o.some(([ox, oy]) => strokeHitTest(s, ox, oy, radius)));
      if (remaining.length !== data.strokes.length) {
        onChange({ ...data, strokes: remaining });
      }
    },
    [data, onChange, tailleGomme, toOrig, zoom],
  );

  // ── Cercle indicateur de taille (suit le pointeur, piloté hors React) ──
  const showCursorAt = (x: number, y: number) => {
    const el = cursorRef.current;
    if (!el) return;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.opacity = "1";
  };
  const hideCursor = () => {
    if (cursorRef.current) cursorRef.current.style.opacity = "0";
  };

  // ── Dessin live (segment incrémental, sans re-render React) ──
  const drawLiveSegment = (x: number, y: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const pts = livePoints.current;
    const prev = pts[pts.length - 1];
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const st = tool === "eraser" ? null : styleTrait({ tool, size, color, alpha, points: [] }, fond);
    ctx.strokeStyle = st?.color ?? color;
    // Le segment live est tracé en coordonnées écran (sans la matrice de zoom) :
    // on multiplie donc l'épaisseur par le zoom pour coller au rendu final.
    ctx.lineWidth = size * zoom;
    ctx.globalAlpha = st?.alpha ?? 1;
    if (st) ctx.globalCompositeOperation = st.composite;
    ctx.beginPath();
    ctx.moveTo(prev[0], prev[1]);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  };

  // Abandonne le trait en cours (ex. l'utilisateur pose un 2e doigt pour zoomer)
  const cancelStroke = () => {
    drawingPointer.current = null;
    livePoints.current = [];
    deplacement.current = null;
    gommeEnAttente.current = null;
    hideCursor();
    redraw(); // efface le segment live partiel
  };

  // Un doigt seul qui ne dessine pas : ses évènements remontent à la page (tourner la page).
  const doigtSeul = (e: React.PointerEvent) => !!doigtLibre && e.pointerType === "touch";

  // Premier trait du stylet qui a ouvert le Crayon : il commence au point de contact.
  useEffect(() => {
    if (!contactInitial) return;
    pointers.current.set(contactInitial.id, { x: contactInitial.x, y: contactInitial.y });
    try { canvasRef.current?.setPointerCapture(contactInitial.id); } catch { /* pointeur simulé : refusé */ }
    debuterTrace(contactInitial.id, contactInitial.x, contactInitial.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La page change pendant un trait (pédale, flèches) : le trait commencé est abandonné, pas posé sur la nouvelle page.
  const cleVue = useRef(cle);
  useEffect(() => {
    if (cleVue.current === cle) return;
    cleVue.current = cle;
    if (drawingPointer.current !== null) cancelStroke();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  function debuterTrace(id: number, x: number, y: number, doigt = false) {
    drawingPointer.current = id;
    onDebutGeste?.();
    showCursorAt(x, y);
    if (tool === "eraser") {
      if (doigt) gommeEnAttente.current = [x, y];
      else eraseAt([x, y]);
      return;
    }
    livePoints.current = [[x, y]];
    deplacement.current = null;
    if (signe?.nature === "texte") {
      // Un texte touché se déplace au glisser, se rouvre au toucher.
      const [ox, oy] = toOrig(x, y);
      const cible = [...data.strokes].reverse().find((s) => s.tool === "text" && strokeHitTest(s, ox, oy, 4 / zoom));
      if (cible) deplacement.current = { cible, dx: cible.points[0][0] - ox, dy: cible.points[0][1] - oy };
    }
  }

  // Forme en cours de glisser (flèche, cercle, trait) : aperçu par-dessus le dessin.
  function apercuForme(a: [number, number], b: [number, number]) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!signe || !ctx || tool === "eraser") return;
    redraw();
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = (tool === "pen" ? size : 3.5) * zoom;
    for (const pl of polylignes(signe.cle, a, b, 0)) {
      ctx.beginPath();
      pl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fin du geste d'un signe : texte (champ ou déplacement), tampon (un toucher) ou forme (de `a` à `b`).
  function poserSigne(sg: EntreeSigne, a: [number, number], b: [number, number]) {
    const d = deplacement.current;
    deplacement.current = null;
    if (sg.nature === "texte") {
      if (d?.nouveau) onChange({ ...data, strokes: data.strokes.map((s) => (s === d.cible ? { ...s, points: [d.nouveau!] } : s)) });
      else if (d) { const [x, y] = toEcran(d.cible.points[0]); ouvrirChamp({ x, y, texte: d.cible.texte ?? "", cible: d.cible, origine: origineDe?.(d.cible) }); }
      else ouvrirChamp({ x: a[0], y: a[1], texte: "" });
      return;
    }
    const [oa, ob] = [toOrig(...a), toOrig(...b)];
    if (sg.glisser && Math.hypot(b[0] - a[0], b[1] - a[1]) < 6) return;
    const u = unite?.(oa[0], oa[1]) ?? 16;
    if (sg.nature === "stamp") {
      onChange({ ...data, strokes: [...data.strokes, { tool: "stamp", genre: sg.genre, size: TAILLE_NUANCE * u, color, points: [oa] }] });
    } else {
      const epais = tool === "pen" ? size : 3.5; // sur le surligneur, les signes se tracent au stylo
      onChange({ ...data, strokes: [...data.strokes, ...polylignes(sg.cle, oa, ob, u).map((points): Stroke => ({ tool: "pen", size: epais, color, alpha: tool === "pen" ? alpha : 1, points }))] });
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    // Un champ de texte ouvert : ce toucher le valide, sans poser autre chose.
    if (champRef.current) {
      e.preventDefault();
      e.stopPropagation();
      validerChamp(champEl.current?.value ?? "");
      return;
    }
    // Un doigt posé pendant un trait au stylet est une paume : ignorée, sans tourner la page.
    const paume = doigtSeul(e) && drawingPointer.current !== null;
    if (!doigtSeul(e) || paume) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (paume) return;
    // Main posée avant le stylet : quand le doigt ne dessine pas, c'est le stylet qui compte. La paume est oubliée, sa loupe aussi.
    if (e.pointerType === "pen" && doigtLibre) {
      for (const [id, p] of pointers.current) if (p.doigt) pointers.current.delete(id);
      if (pointers.current.size < 2) gesture.current = null;
      if (pointers.current.size === 0) suppressDraw.current = false;
    }
    try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch { /* pointeur simulé : refusé */ }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, doigt: e.pointerType === "touch" });

    // 2e pointeur → bascule en geste pincer + déplacement
    if (pointers.current.size === 2) {
      cancelStroke();
      const [a, b] = [...pointers.current.values()];
      gesture.current = { startDist: dist(a, b), startZoom: zoom, startPan: { ...pan }, startMid: mid(a, b) };
      return;
    }
    if (pointers.current.size > 2) return; // geste à 2 prioritaire

    // 1 pointeur = tracé (sauf juste après un geste : attendre le relâchement total)
    if (suppressDraw.current || inerte || doigtSeul(e)) return;
    debuterTrace(e.pointerId, e.clientX, e.clientY, e.pointerType === "touch");
  }

  function onPointerMove(e: React.PointerEvent) {
    const tracked = pointers.current.get(e.pointerId);
    if (tracked) { tracked.x = e.clientX; tracked.y = e.clientY; }

    // Geste pincer + déplacement
    if (gesture.current && pointers.current.size >= 2) {
      e.preventDefault();
      const [a, b] = [...pointers.current.values()];
      const g = gesture.current;
      const newZoom = Math.min(MAX_ZOOM, Math.max(1, g.startZoom * (g.startDist > 0 ? dist(a, b) / g.startDist : 1)));
      // Le point sous le milieu de départ reste sous le milieu courant
      // (= zoom autour des doigts ET déplacement à deux doigts).
      const curMid = mid(a, b);
      const p0x = (g.startMid.x - g.startPan.x) / g.startZoom;
      const p0y = (g.startMid.y - g.startPan.y) / g.startZoom;
      onZoomPanChange(newZoom, clampPan(newZoom, { x: curMid.x - p0x * newZoom, y: curMid.y - p0y * newZoom }));
      return;
    }

    if (!doigtSeul(e)) showCursorAt(e.clientX, e.clientY); // survol + dessin : le cercle suit toujours
    if (e.pointerId !== drawingPointer.current) return;
    e.preventDefault();
    if (tool === "eraser") {
      const a = gommeEnAttente.current;
      if (a && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 6) return;
      gommeEnAttente.current = null;
      eraseAt(...(a ? [a] : []), [e.clientX, e.clientY]);
      return;
    }
    if (signe) {
      const d = deplacement.current;
      const [a] = livePoints.current;
      if (d) {
        if (!d.nouveau && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 6) return;
        const [ox, oy] = toOrig(e.clientX, e.clientY);
        d.nouveau = [ox + d.dx, oy + d.dy];
        redraw(data.strokes.map((s) => (s === d.cible ? { ...s, points: [d.nouveau!] } : s)));
      } else if (signe.glisser) apercuForme(a, [e.clientX, e.clientY]);
      livePoints.current = [a, [e.clientX, e.clientY]];
      return;
    }
    drawLiveSegment(e.clientX, e.clientY);
    livePoints.current.push([e.clientX, e.clientY]);
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!doigtSeul(e)) e.stopPropagation();
    pointers.current.delete(e.pointerId);

    // Fin (ou allègement) d'un geste à 2 pointeurs
    if (gesture.current) {
      if (pointers.current.size < 2) {
        gesture.current = null;
        suppressDraw.current = pointers.current.size > 0; // un doigt encore posé ⇒ pas de tracé
      }
      if (pointers.current.size === 0) suppressDraw.current = false;
      return;
    }
    if (pointers.current.size === 0) suppressDraw.current = false;

    if (e.pointerId !== drawingPointer.current) return;
    drawingPointer.current = null;
    if (e.pointerType === "touch") hideCursor(); // au doigt, pas de survol après le lever
    if (tool === "eraser") {
      const a = gommeEnAttente.current;
      gommeEnAttente.current = null;
      if (a) eraseAt(a);
      return;
    }
    const pts = livePoints.current;
    livePoints.current = [];
    if (pts.length === 0) return;
    if (signe) {
      poserSigne(signe, pts[0], pts[pts.length - 1]);
      if (e.pointerType === "pen") onTraitStylet?.();
      return;
    }
    const stroke: Stroke = {
      tool,
      size,
      color,
      alpha,
      points: simplifyStroke(pts.map(([x, y]) => toOrig(x, y))),
    };
    onChange({ ...data, strokes: [...data.strokes, stroke] });
    if (e.pointerType === "pen") onTraitStylet?.();
  }

  // Geste repris par le système (bord de l'écran, notification) : comme un lever, sans rien enregistrer.
  function onPointerCancel(e: React.PointerEvent) {
    if (e.pointerId === drawingPointer.current) cancelStroke();
    onPointerUp(e);
  }

  // Diamètre du cercle qui suit le pointeur : empreinte de la gomme (= 2× son rayon,
  // taille fixe à l'écran), ou épaisseur du trait stylo/surligneur — qui suit le zoom.
  const cursorDiameter = tool === "eraser" ? SIZES.eraser[tailleGomme] * 2 : size * zoom;

  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 touch-none"
        style={{
          zIndex: 10,
          cursor: tool === "eraser" ? "cell" : "crosshair",
          clipPath,
        }}
        data-reperes-dessus={clipPath?.includes("Z M") ? "" : undefined}
        data-strokes-signes={JSON.stringify(textesSignes(data.strokes, i18n.language))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={hideCursor}
      />

      {champ && (
        <input
          ref={champEl}
          data-champ-crayon
          autoFocus
          defaultValue={champ.texte}
          maxLength={LONGUEUR_MAX_TEXTE}
          aria-label={t("performance.signes.champ")}
          className="absolute rounded-md border border-border bg-background px-2 py-1 text-foreground shadow-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ zIndex: 11, left: champ.x, top: champ.y - 18, width: Math.min(256, window.innerWidth - champ.x - 8), minWidth: 120, fontSize: TAILLE_TEXTE, fontWeight: 600 }}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.nativeEvent.isComposing) return; // saisie en cours (pinyin) : Entrée et Échap sont à la méthode de saisie
            if (e.key === "Enter") { e.preventDefault(); validerChamp(e.currentTarget.value); }
            else if (e.key === "Escape") { e.preventDefault(); champRef.current = null; setChamp(null); }
          }}
          onBlur={(e) => validerChamp(e.currentTarget.value)}
        />
      )}

      {/* Cercle qui suit le pointeur : montre la taille réelle de l'outil.
          Position/visibilité pilotées hors React (style.transform / opacity). */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className="absolute top-0 left-0 rounded-full pointer-events-none opacity-0"
        style={{
          zIndex: 10,
          display: signe && tool !== "eraser" ? "none" : undefined,
          width: cursorDiameter,
          height: cursorDiameter,
          marginLeft: -cursorDiameter / 2,
          marginTop: -cursorDiameter / 2,
          border: `1.5px solid ${tool === "eraser" ? "var(--muted-foreground)" : color}`,
          background: tool === "eraser" ? "rgba(120,120,120,0.15)" : "transparent",
          boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
        }}
      />
    </>
  );
}

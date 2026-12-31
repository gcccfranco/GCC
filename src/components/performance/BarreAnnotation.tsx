"use client";

import { DessinInterrupteur, INTERRUPTEUR_LOUANGE } from "@/components/ui/switch";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PointerReact, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Eraser, GripVertical, Highlighter, Pencil, ChevronLeft, ChevronRight, MoreHorizontal, Redo2, Shapes, SquarePen, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import type { CibleCrayon } from "@/components/partition/BarreCrayon";
import { styleTrait } from "@/lib/annotations/strokes";
import { SIGNES, glyphesTampon, polylignes, texteTampon } from "@/lib/annotations/tampons";
import { BORNES, INDICES_TELEPHONE, TEINTES_PRETES, type Prereglage } from "@/lib/annotations/prereglages";
import { CercleChromatique } from "./CercleChromatique";
import { FOND_SOMBRE, SURFACE_MENU_CLAIRE, SURFACE_MENU_SOMBRE, contraste } from "@/lib/performance/couleurIcones";
import { SIZES } from "./AnnotationCanvas";
import { accrocheSuivante, lirePosition, normaliser, placerBarre, poserBarre, type PositionBarre, type Zone } from "@/lib/performance/barreAnnotation";

export type EtatTraits = "indisponible" | "chargement" | "enregistre" | "en-attente";
export type DispositionBarre = "telephone" | "tablette" | "large";
type MenuId = "reglage" | "gomme" | "signes" | "plus";
const CLE_POSITION = "annot-barre-position";

/** Zone permise : l'écran moins les marges sûres et 8 px ; au téléphone, sous la barre du haut (sa hauteur mesurée) ;
 *  sur tablette et ordinateur, au-dessus de la barre du bas (page) que `barreBasRef` désigne alors. */
function mesurerZone(ancre: HTMLElement | null, tel: boolean, hauteurBas: number): Zone {
  const sonde = document.createElement("div");
  sonde.style.cssText = "position:fixed;visibility:hidden;padding:var(--sat,0px) var(--sar,0px) var(--sab,0px) var(--sal,0px)";
  (ancre ?? document.body).appendChild(sonde);
  const c = getComputedStyle(sonde);
  const [t, r, b, l] = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map((v) => parseFloat(v) || 0);
  sonde.remove();
  return { left: l + 8, top: (tel ? ancre?.offsetHeight ?? 0 : t) + 8, right: window.innerWidth - r - 8, bottom: window.innerHeight - (tel ? b : Math.max(b, hauteurBas)) - 8 };
}

/** Barre d'annotation (forScore piste A). AN-3a, attachée : elle prend la place de la barre de titre (`BarreHaut`) à partir
 *  de 768 px, ou, au téléphone, se partage entre le haut (Annuler, Rétablir, pages, Terminé, toujours fixe) et le bas
 *  (Outils, Gomme, ⋯). AN-3b, détachable : la poignée la glisse (suivi 1:1) ; au lâcher elle s'accroche à un bord (en colonne
 *  contre un bord latéral) ou reste libre ; attachée = haut (tablette, ordinateur) ou bas (téléphone). Détachée, son ancienne
 *  place reste une bande vide de même hauteur (`barreRef` / `barreBasRef`), pour que la mise en page ne bouge pas.
 *  Aucune animation (AN-Q1). Icônes et Terminé à `--couleur-icones` ; l'outil actif a le fond plein de cette couleur.
 *  AN-4 : cinq préréglages en traits témoins (trois au téléphone) remplacent le popover d'outils ; un second toucher ou un appui long ouvre le réglage. */
export function BarreAnnotation(p: {
  barreRef: RefObject<HTMLDivElement | null>;
  /** Téléphone seulement : la barre du bas, mesurée comme `BarreBas`. */
  barreBasRef: RefObject<HTMLDivElement | null>;
  showChrome: boolean;
  disposition: DispositionBarre;
  prereglages: Prereglage[];
  /** Rang du préréglage pris. */
  actif: number;
  /** Fond de la page : l'aperçu et la garde de lisibilité du trait témoin. */
  fond: string;
  gomme: boolean;
  tailleGomme: number;
  /** Prendre le préréglage (sort de la gomme). */
  onPrendre: (i: number) => void;
  onModifier: (i: number, pr: Prereglage) => void;
  onGomme: (actif: boolean) => void;
  /** AN-5 : clé du signe pris dans « Texte, tampons et formes » (`tampons.ts`), ou `null`. Prendre un préréglage ou la gomme le quitte. */
  signe: string | null;
  onSigne: (cle: string) => void;
  onTailleGomme: (i: number) => void;
  onAnnuler: () => void;
  onRetablir: () => void;
  peutAnnuler: boolean;
  peutRetablir: boolean;
  onPagePrec: () => void;
  onPageSuiv: () => void;
  peutPrec: boolean;
  peutSuiv: boolean;
  page: number;
  pages: number;
  zoom: number;
  onZoom: (delta: number) => void;
  onZoom100: () => void;
  onToutEffacer: () => void;
  onTermine: () => void;
  /** AN-2 : « le doigt ne dessine pas » (réglage par appareil). */
  doigtLibre: boolean;
  onDoigtLibre: (v: boolean) => void;
  etat: EtatTraits;
  /** Lot BC (docs/spec-ma-version-gcc-louange.md) : retoucher les accords et les paroles de ma partition. Un bouton
   *  échange les outils de trait contre « Accord » et « Paroles » : la barre n'a pas la place des trois ensemble
   *  (24 px libres au téléphone, 29 sur tablette, mesurés le 18/12/2026). `outil` : celui qui est pris, `null` quand on
   *  trace ; « dernier » reprend le dernier pris ; `bloque` : la page ne se retouche pas (le lecteur dit pourquoi). */
  retouche?: { outil: CibleCrayon | null; onOutil: (o: CibleCrayon | null | "dernier") => void; bloque: boolean; /** BC-7b : page de scan, seul Accord s'y prend. */ sansParoles?: boolean };
}) {
  const { t } = useTranslation();
  const { barreRef, barreBasRef } = p;
  const tel = p.disposition === "telephone";
  const [ouvert, setOuvert] = useState<MenuId | null>(null);
  // Un toucher hors du menu ouvert le ferme (les barres arrêtent les évènements React, d'où l'écouteur du document).
  useEffect(() => {
    if (!ouvert) return;
    const ferme = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("[data-menu-annotation]")) return;
      setOuvert(null);
      // Ce toucher ferme le menu, rien d'autre : ni point d'encre, ni gomme, ni tampon sur la page.
      if ((e.target as HTMLElement).tagName === "CANVAS") { e.preventDefault(); e.stopPropagation(); }
    };
    // Échap ferme d'abord le menu : marqué, il ne sort pas du Crayon (PerformanceMode ignore un Échap déjà consommé).
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setOuvert(null); } };
    document.addEventListener("pointerdown", ferme, true);
    document.addEventListener("keydown", echap);
    return () => { document.removeEventListener("pointerdown", ferme, true); document.removeEventListener("keydown", echap); };
  }, [ouvert]);
  const basculer = (m: MenuId) => setOuvert((o) => (o === m ? null : m));

  // AN-3b : position retenue par appareil, zone permise, taille mesurée de la barre détachée.
  const [position, setPosition] = useState<PositionBarre>(() => {
    try { return lirePosition(localStorage.getItem(CLE_POSITION)); } catch { return { accroche: "attachee" }; }
  });
  const [glisse, setGlisse] = useState<{ left: number; top: number; colonne: boolean } | null>(null);
  const [zone, setZone] = useState<Zone | null>(null);
  const [taille, setTaille] = useState({ largeur: 0, hauteur: 0 });
  const [rotation, rafraichir] = useState(0);
  const flottRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<Zone | null>(null);
  const attachee = !glisse && position.accroche === "attachee";
  // Zone : à l'ouverture, à la rotation et au redimensionnement seulement.
  useLayoutEffect(() => {
    const z = mesurerZone(barreRef.current, tel, barreBasRef.current?.offsetHeight ?? 0);
    setZone((o) => (o && o.left === z.left && o.top === z.top && o.right === z.right && o.bottom === z.bottom ? o : z));
  }, [barreRef, barreBasRef, tel, rotation]);
  useLayoutEffect(() => { zoneRef.current = zone; });
  useEffect(() => {
    const f = () => rafraichir((n) => n + 1);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  // Taille de la capsule : mesurée dès qu'elle est montée, puis à chaque changement (colonne, texte d'état).
  useLayoutEffect(() => {
    const el = flottRef.current;
    if (!el) return;
    const mesurer = () => setTaille((o) => (o.largeur === el.offsetWidth && o.hauteur === el.offsetHeight ? o : { largeur: el.offsetWidth, hauteur: el.offsetHeight }));
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, [attachee, tel]); // `tel` : la capsule est un autre nœud d'une disposition à l'autre
  const poser = (pos: PositionBarre) => {
    setPosition(pos);
    try { localStorage.setItem(CLE_POSITION, JSON.stringify(pos)); } catch { /* stockage refusé : position pour la séance seulement */ }
  };
  const place = zone && !attachee ? placerBarre(position, taille, zone) : null;
  const lieu = glisse ?? place ?? { left: 0, top: 0, colonne: false };
  const colonne = lieu.colonne;
  const aDroite = !!zone && lieu.left + taille.largeur / 2 > (zone.left + zone.right) / 2;
  const enBas = !!zone && lieu.top + taille.hauteur / 2 > (zone.top + zone.bottom) / 2;
  const sous = attachee ? undefined : !enBas;
  const accAffichee = glisse ? "libre" : position.accroche;
  const glisser = (e: PointerReact<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    // Capture sur la bande d'origine, nœud stable : la poignée se démonte quand la barre se détache.
    try { (tel ? barreBasRef : barreRef).current?.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    const r = flottRef.current?.getBoundingClientRect();
    // Attachée, la capsule apparaît sous le pointeur, poignée au centre de son coin (4 px + 22 px).
    const g = { x0: e.clientX, y0: e.clientY, offX: r ? e.clientX - r.left : 26, offY: r ? e.clientY - r.top : 26, actif: false, detachee: !attachee, colonne: r ? colonne : false, dernier: { left: 0, top: 0 }, hist: [] as { t: number; x: number; y: number }[] };
    const fin = () => { window.removeEventListener("pointermove", bouge); window.removeEventListener("pointerup", leve); window.removeEventListener("pointercancel", annule); };
    const bouge = (m: PointerEvent) => {
      if (!g.actif && Math.hypot(m.clientX - g.x0, m.clientY - g.y0) < 6) return;
      g.actif = true;
      const z = zoneRef.current;
      const c = flottRef.current;
      const [w, h] = c ? [c.offsetWidth, c.offsetHeight] : [0, 0];
      const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
      g.dernier = z ? { left: clamp(m.clientX - g.offX, z.left, z.right - w), top: clamp(m.clientY - g.offY, z.top, z.bottom - h) } : { left: m.clientX - g.offX, top: m.clientY - g.offY };
      const t = performance.now();
      g.hist = [...g.hist, { t, x: m.clientX, y: m.clientY }].filter((p) => t - p.t <= 80);
      setGlisse({ ...g.dernier, colonne: g.colonne });
    };
    const leve = () => {
      const z = zoneRef.current;
      const c = flottRef.current;
      if (g.actif && z && c) {
        const t = performance.now();
        const h = g.hist.filter((p) => t - p.t <= 80);
        const dt = h.length > 1 ? h[h.length - 1].t - h[0].t : 0;
        const v = dt > 0 ? { x: (h[h.length - 1].x - h[0].x) / dt, y: (h[h.length - 1].y - h[0].y) / dt } : { x: 0, y: 0 };
        const b = c.getBoundingClientRect(); // la boîte réelle de la capsule
        poser(normaliser(poserBarre({ left: b.left, top: b.top, width: b.width, height: b.height }, z, v), tel));
      } else if (!g.actif && g.detachee) poser({ accroche: "attachee" }); // un toucher simple rattache
      setGlisse(null);
      fin();
    };
    const annule = () => { setGlisse(null); fin(); };
    window.addEventListener("pointermove", bouge);
    window.addEventListener("pointerup", leve);
    window.addEventListener("pointercancel", annule);
  };
  const dessous = tel ? "bottom-full mb-2" : "top-full mt-2";
  // Popover : vers l'intérieur de l'écran quand la barre est détachée.
  const pop = (cote: "g" | "d") =>
    attachee ? `${cote === "d" && !tel ? "right-0" : "left-0"} ${dessous}`
    : colonne ? `${aDroite ? "right-full mr-2" : "left-full ml-2"} ${enBas ? "bottom-0" : "top-0"}`
    : `${enBas ? "bottom-full mb-2" : "top-full mt-2"} ${aDroite ? "right-0" : "left-0"}`;

  // Outil Accord ou Paroles pris (lot BC) : les flèches ne défont que des traits, pas une retouche ; elles se grisent
  // (décision déléguée, 18/12/2026) plutôt que d'effacer un trait qu'on ne visait pas.
  const enRetouche = !!p.retouche?.outil;
  const annuler = (
    <Btn label={t("performance.tools.undo")} onClick={p.onAnnuler} disabled={!p.peutAnnuler || enRetouche} sousBulle={sous ?? true}>
      <Undo2 className="h-5 w-5" />
    </Btn>
  );
  const retablir = (
    <Btn label={t("performance.tools.redo")} onClick={p.onRetablir} disabled={!p.peutRetablir || enRetouche} sousBulle={sous ?? true}>
      <Redo2 className="h-5 w-5" />
    </Btn>
  );
  const precedent = (
    <Btn label={t("performance.tools.prevPage")} onClick={p.onPagePrec} disabled={!p.peutPrec} sousBulle={sous ?? true}>
      <ChevronLeft className="h-5 w-5" />
    </Btn>
  );
  const suivant = (
    <Btn label={t("performance.tools.nextPage")} onClick={p.onPageSuiv} disabled={!p.peutSuiv} sousBulle={sous ?? true}>
      <ChevronRight className="h-5 w-5" />
    </Btn>
  );
  const termine = (
    <button
      type="button"
      onClick={p.onTermine}
      className={`flex h-11 min-w-11 items-center justify-center rounded-lg font-bold text-[color:var(--couleur-icones)] hover:bg-muted/60 active:bg-muted ${colonne ? "px-0 text-[11px]" : "px-2.5 text-sm"}`}
    >
      {t("performance.tools.done")}
    </button>
  );
  const texteEtat = p.etat === "indisponible" ? t("performance.tools.unavailable") : t(`performance.tools.${p.etat === "chargement" ? "loading" : p.etat === "en-attente" ? "pending" : "saved"}`);
  // Un mot, pas une icône : une icône seule se lisait comme une seconde sortie. Colonne de 52 px et téléphone (rangée de
  // 396 px avec le bouton des signes) : petit mot, sur deux lignes au besoin, coupé n'importe où plutôt que de déborder.
  // Barre du téléphone : « Enregistré » et « En attente » tiennent sur une ligne (sous 400 px, la rangée se resserre).
  const court = p.etat === "enregistre" || p.etat === "en-attente";
  const etat = (
    <span data-etat-traits={p.etat} className={tel && !colonne && court ? "block whitespace-nowrap px-0.5 text-[11px] leading-tight text-muted-foreground max-[399px]:px-0 max-[374px]:w-11 max-[374px]:whitespace-normal max-[374px]:text-center max-[374px]:[overflow-wrap:anywhere]" : colonne || tel ? `${tel && !colonne ? "block w-12" : ""} px-0.5 text-center text-[11px] leading-tight text-muted-foreground [overflow-wrap:anywhere]` : `px-1 text-xs text-muted-foreground ${p.etat === "indisponible" ? "w-16 text-center leading-tight" : "whitespace-nowrap"}`}>{texteEtat}</span>
  );

  const rangs = tel ? INDICES_TELEPHONE : p.prereglages.map((_, i) => i);
  const menuPrereglages = (
    <div className={`relative flex items-center gap-0.5 ${colonne ? "flex-col" : "max-[399px]:gap-0"}`} data-menu-annotation data-prereglages>
      {rangs.map((i) => (
        <Temoin
          key={i}
          pr={p.prereglages[i]}
          fond={p.fond}
          label={t("performance.tools.preset", { n: i + 1, outil: t(p.prereglages[i].outil === "pen" ? "performance.tools.penName" : "performance.tools.highlighter") })}
          pris={!p.gomme && !p.signe && p.actif === i}
          onToucher={() => (!p.gomme && !p.signe && p.actif === i ? basculer("reglage") : (setOuvert(null), p.onPrendre(i)))}
          onAppuiLong={() => { p.onPrendre(i); setOuvert("reglage"); }}
        />
      ))}
      {ouvert === "reglage" && (
        <Popover className={`${pop("g")} w-56`}>
          <Reglage pr={p.prereglages[p.actif]} n={p.actif + 1} fond={p.fond} onChange={(pr) => p.onModifier(p.actif, pr)} />
        </Popover>
      )}
    </div>
  );

  const menuGomme = (
    <div className="relative" data-menu-annotation>
      <Btn
        label={t("performance.tools.eraser")}
        actif={p.gomme}
        sousBulle={sous ?? !tel}
        onClick={() => (p.gomme ? basculer("gomme") : (setOuvert(null), p.onGomme(true)))}
        menuOuvert={ouvert === "gomme"}
      >
        <Eraser className="h-5 w-5" />
      </Btn>
      {ouvert === "gomme" && (
        <Popover className={pop("g")}>
          <Epaisseurs etiquette={t("performance.tools.eraserSize")} valeur={p.tailleGomme} onChoix={p.onTailleGomme} />
        </Popover>
      )}
    </div>
  );

  const menuSignes = (
    <div className="relative" data-menu-annotation>
      <Btn label={t("performance.signes.menu")} actif={!!p.signe} sousBulle={sous ?? !tel} onClick={() => basculer("signes")} menuOuvert={ouvert === "signes"}>
        {p.signe ? <Pictogramme cle={p.signe} /> : <Shapes className="h-5 w-5" />}
      </Btn>
      {ouvert === "signes" && (
        <Popover className={`${pop("g")} w-64`}>
          {(["texte", "tampons", "formes"] as const).map((g) => (
            <Rubrique key={g} titre={t(`performance.signes.groupe${g === "texte" ? "Texte" : g === "tampons" ? "Tampons" : "Formes"}`)}>
              <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-1">
                {SIGNES.filter((e) => e.groupe === g).map((e) => (
                  <button
                    key={e.cle}
                    type="button"
                    aria-pressed={p.signe === e.cle}
                    data-signe={e.cle}
                    onClick={() => { setOuvert(null); p.onSigne(e.cle); }}
                    className={`flex min-h-14 min-w-0 flex-col items-center justify-start gap-0.5 rounded-lg px-0.5 py-1 text-foreground hover:bg-muted ${p.signe === e.cle ? "bg-muted" : ""}`}
                  >
                    <span className="flex h-6 items-center"><Pictogramme cle={e.cle} /></span>
                    <span className="w-full text-center text-[11px] leading-tight [overflow-wrap:anywhere]">{t(`performance.signes.${e.cle}`)}</span>
                  </button>
                ))}
              </div>
            </Rubrique>
          ))}
        </Popover>
      )}
    </div>
  );

  const loupe = (vertical: boolean) => (
    <div data-loupe className={`flex items-center ${vertical ? "flex-col" : ""}`}>
      <Btn label={t("performance.tools.zoomOut")} onClick={() => p.onZoom(-1)} sousBulle={sous ?? !tel}>
        <ZoomOut className="h-5 w-5" />
      </Btn>
      <button
        type="button"
        aria-label={t("performance.tools.resetZoom")}
        onClick={p.onZoom100}
        disabled={p.zoom === 1}
        className="h-11 min-w-11 rounded-lg px-1 text-xs font-semibold tabular-nums text-[color:var(--couleur-icones)] hover:bg-muted/60 disabled:opacity-40 disabled:hover:bg-transparent"
      >
        {Math.round(p.zoom * 100)}%
      </button>
      <Btn label={t("performance.tools.zoomIn")} onClick={() => p.onZoom(1)} sousBulle={sous ?? !tel}>
        <ZoomIn className="h-5 w-5" />
      </Btn>
    </div>
  );

  const apple = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const menuPlus = (
    <div className="relative" data-menu-annotation>
      <Btn label={t("performance.tools.more")} onClick={() => basculer("plus")} sousBulle={sous ?? !tel} menuOuvert={ouvert === "plus"}>
        <MoreHorizontal className="h-5 w-5" />
      </Btn>
      {ouvert === "plus" && (
        <Popover className={`${pop("d")} min-w-56`}>
          <button type="button" onClick={() => { if (p.retouche?.outil) p.retouche.onOutil(null); setOuvert("reglage"); }} className="flex h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-foreground hover:bg-muted">
            <Pencil className="h-5 w-5" />
            {t("performance.tools.editPresets")}
          </button>
          <button type="button" role="switch" aria-checked={p.doigtLibre} onClick={() => p.onDoigtLibre(!p.doigtLibre)} className="flex h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-sm text-foreground hover:bg-muted">
            {t("performance.tools.fingerFree")}
            <DessinInterrupteur allume={p.doigtLibre} className={INTERRUPTEUR_LOUANGE} />
          </button>
          {(p.disposition !== "large" || colonne) && !p.retouche?.outil && (
            <Rubrique titre={t("performance.tools.loupe")}>{loupe(false)}</Rubrique>
          )}
          {!tel && (
            <Rubrique titre={t("performance.tools.shortcuts")}>
              <ul className="space-y-0.5 px-1 text-sm">
                <li className="flex justify-between gap-4"><span>{t("performance.tools.undo")}</span><kbd className="font-mono text-xs text-muted-foreground">{apple ? "⌘Z" : "Ctrl+Z"}</kbd></li>
                <li className="flex justify-between gap-4"><span>{t("performance.tools.redo")}</span><kbd className="font-mono text-xs text-muted-foreground">{apple ? "⇧⌘Z" : "Ctrl+Y"}</kbd></li>
              </ul>
            </Rubrique>
          )}
          <button type="button" onClick={() => { setOuvert(null); p.onToutEffacer(); }} className="flex h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-destructive hover:bg-muted">
            <Trash2 className="h-5 w-5" />
            {t("performance.tools.clearAll")}…
          </button>
        </Popover>
      )}
    </div>
  );

  // Lot BC : le bouton qui passe des traits à la retouche (et en revient), et les deux outils qui remplacent alors ceux du trait.
  const r = p.retouche;
  // Même place dans les deux états ; l'icône dit où le bouton mène (retoucher, ou revenir aux traits) : seul l'outil pris est plein.
  const bascule = r && (
    <span data-retouche-bascule className="inline-flex">
      <Btn label={t(r.outil ? "performance.retouche.tracer" : "performance.retouche.bouton")} sousBulle={sous ?? true} onClick={() => { setOuvert(null); r.onOutil(r.outil ? null : "dernier"); }}>
        {r.outil ? <Pencil className="h-5 w-5" /> : <SquarePen className="h-5 w-5" />}
      </Btn>
    </span>
  );
  const outilsRetouche = r?.outil && (
    <div role="group" aria-label={t("performance.retouche.bouton")} data-outils-retouche className={`flex items-center gap-0.5 ${colonne ? "flex-col" : ""}`}>
      {(["accord", "paroles"] as const).map((o) => (
        <button
          key={o}
          type="button"
          data-outil-retouche={o}
          aria-pressed={r.outil === o}
          disabled={r.bloque || (o === "paroles" && !!r.sansParoles)}
          onClick={() => r.onOutil(o)}
          className={`flex h-11 min-w-11 items-center justify-center rounded-lg font-semibold disabled:opacity-40 ${colonne ? "px-0 text-[11px]" : "px-3 text-sm"} ${
            r.outil === o ? "bg-[color:var(--couleur-icones)] text-background" : `text-[color:var(--couleur-icones)] ${r.bloque || (o === "paroles" && r.sansParoles) ? "" : "hover:bg-muted/60 active:bg-muted"}`
          }`}
        >
          {t(`maPartition.crayon.${o}`)}
        </button>
      ))}
    </div>
  );
  const outilsTrait = outilsRetouche || <>{menuPrereglages}{menuGomme}{menuSignes}</>;

  const poignee = (
    <span data-poignee className="inline-flex touch-none" onPointerDown={glisser} onClick={(e) => { if (e.detail === 0) poser({ accroche: accrocheSuivante(position.accroche, tel) }); }} onDoubleClick={() => poser({ accroche: "attachee" })}>
      <Btn label={t("performance.tools.deplacerBarre")} aide={t("performance.tools.deplacerBarreAide")} glisse={glisse !== null} onClick={() => {}} sousBulle={sous ?? !tel}>
        <GripVertical className="h-5 w-5" />
      </Btn>
    </span>
  );
  const evtsBarre = { onPointerDown: (e: PointerReact) => e.stopPropagation(), onPointerUp: (e: PointerReact) => e.stopPropagation() };
  const pointeurs = p.showChrome ? "pointer-events-auto" : "pointer-events-none";
  // Barre détachée : capsule posée en `left`/`top` (suivi 1:1, aucune transition), même contenu, même ordre.
  const capsule = (contenu: ReactNode) => (
    <div
      ref={flottRef}
      {...(tel ? { "data-crayon-barre-bas": true } : { "data-crayon-barre": "haut" })}
      data-accroche={accAffichee}
      data-colonne={colonne ? "" : undefined}
      className={`absolute ${pointeurs} material-chrome material-steady [box-shadow:var(--shadow-flottant)] rounded-[14px] p-1 flex items-center gap-0.5 ${colonne ? "w-[52px] flex-col" : "h-[52px] w-max max-[399px]:gap-0"}`}
      style={{ left: lieu.left, top: lieu.top, visibility: zone ? undefined : "hidden" }}
      {...evtsBarre}
    >
      {contenu}
    </div>
  );
  // La bande d'origine porte la ref de mesure et reste montée au même endroit, attachée ou non : attachée elle contient
  // la barre, détachée elle est vide mais de même hauteur (mêmes marges, un corps de 44 px).
  const bande = (cls: string, vide: { cls: string; style: React.CSSProperties }, ref: RefObject<HTMLDivElement | null>, barreAttachee: ReactNode) => (
    <div ref={ref} className={`absolute left-0 right-0 pointer-events-none ${cls}`}>
      {attachee ? barreAttachee : (
        <div aria-hidden="true" className={vide.cls} style={vide.style}>
          <div className="h-11" />
        </div>
      )}
    </div>
  );

  if (tel) {
    return (
      <>
        <div
          ref={barreRef}
          data-crayon-barre="haut"
          className={`absolute top-0 left-0 right-0 ${pointeurs} material-chrome material-steady shadow-[0_1px_0_hsl(var(--border))] py-3 flex items-center justify-between gap-1`}
          style={{ paddingTop: "calc(0.75rem + var(--sat, 0px))", paddingLeft: "calc(0.5rem + var(--sal, 0px))", paddingRight: "calc(0.5rem + var(--sar, 0px))" }}
          {...evtsBarre}
        >
          <div className="flex items-center gap-0.5">{annuler}{retablir}{bascule}</div>
          <div className="flex items-center">
            {precedent}
            <span data-page-courte className="whitespace-nowrap px-1 text-sm font-semibold tabular-nums text-[color:var(--couleur-icones)]">
              {t("performance.tools.pageCourte", { n: p.page + 1, total: p.pages })}
            </span>
            {suivant}
          </div>
          {termine}
        </div>
        {bande("bottom-0", { cls: "py-1", style: { paddingBottom: "calc(0.25rem + var(--sab, 0px))" } }, barreBasRef, (
          <div
            data-crayon-barre-bas
            data-accroche={accAffichee}
            className={`${pointeurs} material-chrome material-steady shadow-[0_-1px_0_hsl(var(--border))] py-1 flex items-center gap-0.5 [--bord:0.5rem] max-[399px]:gap-0 max-[399px]:[--bord:0.25rem]`}
            style={{ paddingBottom: "calc(0.25rem + var(--sab, 0px))", paddingLeft: "calc(var(--bord) + var(--sal, 0px))", paddingRight: "calc(var(--bord) + var(--sar, 0px))" }}
            {...evtsBarre}
          >
            {poignee}
            {outilsTrait}
            {menuPlus}
            <span className="ml-auto">{etat}</span>
          </div>
        ))}
        {!attachee && capsule(<>{poignee}{outilsTrait}{menuPlus}<span className={colonne ? "" : "ml-1"}>{etat}</span></>)}
      </>
    );
  }

  const contenu = (
    <>
      {poignee}
      {precedent}
      {suivant}
      {annuler}
      {retablir}
      {/* Tablette debout : le séparateur cède sa place au bouton de retouche (la rangée est pleine à 810 px). */}
      {!(r && p.disposition === "tablette" && !colonne) && <Separateur colonne={colonne} />}
      {bascule}
      {outilsTrait}
      {p.disposition === "large" && !colonne && !r?.outil && loupe(false)}
      {menuPlus}
      {colonne ? <>{termine}{etat}</> : <div className="ml-auto flex items-center gap-1">{etat}{termine}</div>}
    </>
  );
  return (
    <>
      {bande("top-0", { cls: "py-3", style: { paddingTop: "calc(0.75rem + var(--sat, 0px))" } }, barreRef, (
        <div
          data-crayon-barre="haut"
          data-accroche={accAffichee}
          className={`${pointeurs} material-chrome material-steady shadow-[0_1px_0_hsl(var(--border))] py-3 ${r && p.disposition === "tablette" ? "[--marge-barre:0.75rem]" : "[--marge-barre:1rem]"}`}
          style={{ paddingTop: "calc(0.75rem + var(--sat, 0px))", paddingLeft: "calc(var(--marge-barre) + var(--sal, 0px))", paddingRight: "calc(var(--marge-barre) + var(--sar, 0px))" }}
          {...evtsBarre}
        >
          <div className="mx-auto flex w-full max-w-[1440px] items-center gap-0.5">{contenu}</div>
        </div>
      ))}
      {!attachee && capsule(contenu)}
    </>
  );
}

const Separateur = ({ colonne }: { colonne?: boolean }) => <div aria-hidden="true" className={colonne ? "my-1 h-px w-6 bg-border" : "mx-1 h-6 w-px bg-border"} />;

function Popover({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Gardé dans l'écran (barre détachée près d'un bord) : hauteur bornée à l'écran disponible (défilement), puis décalé d'un coup,
  // sans animation. Refait quand le contenu change de taille (ex. le cercle chromatique qui s'ouvre).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ajuster = () => {
      el.style.maxHeight = "";
      el.style.overflowY = "";
      el.style.transform = "";
      let r = el.getBoundingClientRect();
      const max = r.top < 8 ? r.bottom - 8 : r.bottom > window.innerHeight - 8 ? window.innerHeight - r.top - 8 : Infinity;
      if (max < r.height) {
        el.style.maxHeight = `${Math.max(max, 120)}px`;
        el.style.overflowY = "auto";
        r = el.getBoundingClientRect();
      }
      const dx = r.right > window.innerWidth - 8 ? window.innerWidth - 8 - r.right : Math.max(0, 8 - r.left);
      const dy = r.bottom > window.innerHeight - 8 ? window.innerHeight - 8 - r.bottom : Math.max(0, 8 - r.top);
      if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    ajuster();
    const ro = new ResizeObserver(ajuster);
    for (const c of Array.from(el.children)) ro.observe(c);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`absolute z-30 flex flex-col gap-1 rounded-xl p-2 material-panel [box-shadow:var(--shadow-flottant)] ${className}`}>
      {children}
    </div>
  );
}

/** Cadre (début, fin, em en px) dans lequel `polylignes` dessine le signe `pen` sur un pictogramme de 32 × 24. */
const CADRES: Record<string, [[number, number], [number, number], number]> = {
  crescendo: [[16, 12], [0, 0], 8], decrescendo: [[16, 12], [0, 0], 8], respiration: [[16, 14], [0, 0], 10], orgue: [[16, 12], [0, 0], 10],
  fleche: [[4, 20], [28, 4], 0], cercle: [[4, 3], [28, 21], 0], trait: [[4, 20], [28, 4], 0],
};

/** Le signe d'une entrée du menu : glyphe ou texte du tampon, ou la forme dessinée ; sa couleur est celle du texte (`currentColor`). */
function Pictogramme({ cle }: { cle: string }) {
  const { i18n } = useTranslation();
  const e = SIGNES.find((x) => x.cle === cle);
  if (!e) return null;
  if (e.nature === "texte") return <span aria-hidden="true" className="text-base font-semibold leading-none">Aa</span>;
  if (e.nature === "stamp") {
    const glyphes = glyphesTampon(e.genre!);
    return <span aria-hidden="true" className={`leading-none ${glyphes ? "text-xl" : "text-base font-bold"}`} style={glyphes ? { fontFamily: '"Noto Music", sans-serif' } : undefined}>{texteTampon(e.genre!, i18n.language)}</span>;
  }
  const [a, b, u] = CADRES[cle];
  return (
    <svg width={32} height={24} viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {polylignes(cle, a, b, u).map((pl, i) => (
        <path key={i} d={(pl.length === 1 ? [pl[0], pl[0]] : pl).map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")} />
      ))}
    </svg>
  );
}

const Rubrique = ({ titre, children }: { titre: string; children: ReactNode }) => (
  <div className="mb-1">
    <p className="px-1 pb-0.5 text-xs font-semibold text-muted-foreground">{titre}</p>
    {children}
  </div>
);

/** Les trois tailles de la gomme (disque à son diamètre, plafonné). */
function Epaisseurs({ etiquette, valeur, onChoix }: { etiquette?: string; valeur: number; onChoix: (i: number) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={etiquette} className="flex gap-1">
      {([0, 1, 2] as const).map((i) => (
        <button
          key={i}
          type="button"
          aria-label={[t("performance.tools.small"), t("performance.tools.medium"), t("performance.tools.large")][i]}
          aria-pressed={valeur === i}
          onClick={() => onChoix(i)}
          className={`flex h-9 w-11 items-center justify-center rounded-lg ${valeur === i ? "bg-[color-mix(in_srgb,var(--couleur-icones)_16%,transparent)]" : "hover:bg-muted"}`}
        >
          <span className="rounded-full" style={{ width: Math.min(SIZES.eraser[i], 30), height: Math.min(SIZES.eraser[i], 30), background: "hsl(var(--muted-foreground))" }} />
        </button>
      ))}
    </div>
  );
}

/** Trait témoin : le trait qu'on va faire, à sa couleur (corrigée comme au rendu), son épaisseur (plafonnée pour tenir) et sa transparence. */
function TraitTemoin({ pr, fond, l, h }: { pr: Prereglage; fond: string; l: number; h: number }) {
  const { color, alpha } = styleTrait({ tool: pr.outil, size: pr.taille, color: pr.couleur, alpha: pr.alpha, points: [] }, fond);
  return (
    <svg width={l} height={h} viewBox={`0 0 ${l} ${h}`} aria-hidden="true" className="overflow-visible">
      <path d={`M5 ${h * 0.7} C ${l * 0.35} ${h * 0.1}, ${l * 0.55} ${h * 0.95}, ${l - 5} ${h * 0.3}`} fill="none" stroke={color} strokeOpacity={alpha} strokeWidth={Math.min(pr.taille, h - 8)} strokeLinecap="round" />
    </svg>
  );
}

/** Préréglage : bouton de 44 px au trait témoin. Un toucher le prend ; sur le préréglage pris, il ouvre le réglage ; un appui
 *  long (500 ms, sans animation) le prend et ouvre le réglage, le clic du lâcher est alors ignoré. */
function Temoin({ pr, fond, label, pris, onToucher, onAppuiLong }: { pr: Prereglage; fond: string; label: string; pris: boolean; onToucher: () => void; onAppuiLong: () => void }) {
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const long = useRef(false);
  const fin = () => clearTimeout(minuterie.current);
  useEffect(() => fin, []);
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pris}
      data-prereglage
      onClick={() => { if (long.current) { long.current = false; return; } onToucher(); }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        long.current = false;
        fin();
        if (e.button === 0) minuterie.current = setTimeout(() => { long.current = true; onAppuiLong(); }, 500);
      }}
      onPointerUp={fin}
      onPointerLeave={() => { fin(); long.current = false; }}
      onPointerCancel={() => { fin(); long.current = false; }}
      className={`flex h-11 w-11 select-none items-center justify-center rounded-lg [-webkit-touch-callout:none] ${pris ? "bg-[color-mix(in_srgb,var(--couleur-icones)_16%,transparent)]" : "hover:bg-muted/60 active:bg-muted"}`}
    >
      <TraitTemoin pr={pr} fond={fond} l={28} h={24} />
    </button>
  );
}

const defautDe = (o: Prereglage["outil"]) => (o === "pen" ? { taille: 3.5, alpha: 1 } : { taille: 20, alpha: 0.35 });

/** Réglage d'un préréglage : outil, teintes prêtes et « Autre couleur » (cercle de FS-A), épaisseur, transparence, aperçu.
 *  Chaque changement s'applique et s'écrit tout de suite. Changer d'outil reprend l'épaisseur et la transparence usuelles de l'outil. */
function Reglage({ pr, n, fond, onChange }: { pr: Prereglage; n: number; fond: string; onChange: (pr: Prereglage) => void }) {
  const { t } = useTranslation();
  const [cercle, setCercle] = useState(false);
  const [min, max] = BORNES[pr.outil];
  const surface = fond === FOND_SOMBRE ? SURFACE_MENU_SOMBRE : SURFACE_MENU_CLAIRE;
  return (
    <div role="group" aria-label={t("performance.tools.presetSettings", { n })} className="flex flex-col gap-1">
      <div className="flex gap-1">
        {(["pen", "highlighter"] as const).map((o) => {
          const I = o === "pen" ? Pencil : Highlighter;
          return (
            <button key={o} type="button" aria-pressed={pr.outil === o} onClick={() => pr.outil !== o && onChange({ ...pr, outil: o, ...defautDe(o) })} className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm ${pr.outil === o ? "bg-[color:var(--couleur-icones)] text-background" : "text-foreground hover:bg-muted"}`}>
              <I className="h-5 w-5" />
              {t(o === "pen" ? "performance.tools.penName" : "performance.tools.highlighter")}
            </button>
          );
        })}
      </div>
      <Rubrique titre={t("performance.tools.tint")}>
        <div className="grid grid-cols-4">
          {TEINTES_PRETES.map((c) => (
            <button key={c} type="button" aria-label={c} aria-pressed={pr.couleur === c} onClick={() => onChange({ ...pr, couleur: c })} className="flex h-11 w-11 items-center justify-center">
              <span className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: c, borderColor: pr.couleur === c ? "var(--couleur-icones)" : contraste(c, surface) < 3 ? "hsl(var(--muted-foreground))" : "hsl(var(--border))" }} />
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={cercle} onClick={() => setCercle((v) => !v)} className={`flex h-11 w-full items-center rounded-lg px-2 text-sm ${cercle ? "bg-[color-mix(in_srgb,var(--couleur-icones)_16%,transparent)]" : "text-foreground hover:bg-muted"}`}>
          {t("performance.iconColors.autre")}
        </button>
        {cercle && <CercleChromatique valeur={pr.couleur} fond={fond} onChange={(c) => onChange({ ...pr, couleur: c })} />}
      </Rubrique>
      <label className="px-1 text-xs font-semibold text-muted-foreground">
        {t("performance.tools.thickness")}
        <input type="range" min={min} max={max} step={0.5} value={pr.taille} onChange={(e) => onChange({ ...pr, taille: Number(e.target.value) })} className="block h-11 w-full accent-[color:var(--couleur-icones)]" />
      </label>
      <label className="px-1 text-xs font-semibold text-muted-foreground">
        {t("performance.tools.opacity")}
        <input type="range" min={BORNES.alpha[0]} max={BORNES.alpha[1]} step={0.05} value={pr.alpha} onChange={(e) => onChange({ ...pr, alpha: Number(e.target.value) })} className="block h-11 w-full accent-[color:var(--couleur-icones)]" />
      </label>
      <div data-apercu-prereglage className="flex justify-center rounded-lg border border-border py-1">
        <TraitTemoin pr={pr} fond={fond} l={160} h={36} />
      </div>
    </div>
  );
}

/** Bouton à icône : `aria-label` plutôt que `title`, et une bulle d'aide au survol souris (400 ms) ou à l'appui long
 *  au doigt ou au stylet (500 ms, le clic du lâcher est alors ignoré). `sousBulle` : bulle sous le bouton, sinon au-dessus. */
function Btn({ label, aide, glisse, actif = false, disabled = false, menuOuvert, sousBulle, onClick, children }: {
  label: string;
  /** Texte de la bulle, si différent de `label`. */
  aide?: string;
  /** Poignée seulement : `true` pendant un glisser ; la bulle et l'appui long s'effacent au début du glisser et au lâcher. */
  glisse?: boolean;
  actif?: boolean;
  disabled?: boolean;
  menuOuvert?: boolean;
  sousBulle: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const [bulle, setBulle] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const appuiLong = useRef(false);
  const armer = (ms: number) => { clearTimeout(minuterie.current); minuterie.current = setTimeout(() => setBulle(true), ms); };
  const effacer = () => { clearTimeout(minuterie.current); setBulle(false); };
  useEffect(() => () => clearTimeout(minuterie.current), []);
  useEffect(() => {
    if (glisse === undefined) return;
    window.addEventListener("pointerup", effacer);
    window.addEventListener("pointercancel", effacer);
    return () => { window.removeEventListener("pointerup", effacer); window.removeEventListener("pointercancel", effacer); };
  }, [glisse]);
  useEffect(() => { if (glisse) effacer(); }, [glisse]); // eslint-disable-line react-hooks/set-state-in-effect -- efface la bulle au début du glisser
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-haspopup={menuOuvert !== undefined ? "true" : undefined}
        aria-expanded={menuOuvert}
        disabled={disabled}
        onClick={(e) => {
          if (appuiLong.current) { appuiLong.current = false; e.preventDefault(); return; }
          onClick();
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") armer(400); }}
        onPointerLeave={effacer}
        onPointerDown={(e) => {
          appuiLong.current = false;
          if (e.pointerType === "mouse") { clearTimeout(minuterie.current); setBulle(false); return; }
          clearTimeout(minuterie.current);
          minuterie.current = setTimeout(() => { appuiLong.current = true; setBulle(true); }, 500);
        }}
        onPointerUp={() => { clearTimeout(minuterie.current); if (appuiLong.current) minuterie.current = setTimeout(effacer, 1500); }}
        onPointerCancel={effacer}
        className={`flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2.5 disabled:opacity-40 ${
          actif ? "bg-[color:var(--couleur-icones)] text-background" : `text-[color:var(--couleur-icones)] ${disabled ? "" : "hover:bg-muted/60 active:bg-muted"}`
        }`}
      >
        {children}
      </button>
      {bulle && (
        <span role="tooltip" data-bulle className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background ${sousBulle ? "top-full mt-1" : "bottom-full mb-1"}`}>
          {aide ?? label}
        </span>
      )}
    </span>
  );
}

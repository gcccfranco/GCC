"use client";

import type { ReactNode, RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Icone, type NomIcone } from "./Icones";
import { usePlacePastilles } from "./pastilles";

/** Ce qu'ouvre chaque bouton des îlots (docs/spec-app-musiciens.md, D1). */
export type BoutonIlot = "chants" | "sections" | "setlists" | "options" | "menuChant" | "annoter" | "rechercher" | "metronome" | "outils";

/** Verre des îlots et de la barre de points (planche, « Matières » (1)) : clair sur une page claire, sombre en thème sombre. */
/** Repère lu par le lecteur (`data-menu-declencheur`) : un toucher sur ce bouton ne ferme pas le menu qu'il ouvre. */
const DECLENCHEUR: Partial<Record<BoutonIlot, string>> = { options: "affichage" };

/** Raccourcis clavier (D17), montrés dans les infobulles. */
const TOUCHE: Partial<Record<BoutonIlot, string>> = { chants: "C", sections: "S", setlists: "L", outils: "O", rechercher: "/" };

export const VERRE_ILOT = "border border-[color:hsl(var(--foreground)/0.12)] bg-[color:hsl(var(--background)/0.72)] backdrop-blur-xl backdrop-saturate-150 text-foreground";

/** Barre du haut de l'app Musiciens (D1, D15) : trois îlots en pilule. Gauche Chants · Sections · Setlists ; centre
 *  Options d'affichage, « Titre, p. X de Y » et sa ligne 2, chevron du menu du chant ; droite Annoter · Rechercher ·
 *  Métronome · Outils. `etroit` (téléphone, panneau épinglé) : Sections et Annoter quittent la barre.
 *  `barreRef` : mesurée par le lecteur, la page réserve sa hauteur. Le bouton ouvert est en noir plein (D8). */
export function Ilots({
  barreRef,
  visible,
  telephone,
  etroit,
  ligne1,
  ligne2,
  ouvert,
  annoter,
  iconeMetronome = "metronome",
  onBouton,
}: {
  barreRef: RefObject<HTMLDivElement | null>;
  visible: boolean;
  telephone: boolean;
  etroit: boolean;
  ligne1: ReactNode;
  ligne2?: ReactNode;
  /** Le bouton dont le panneau, le menu ou le mode est ouvert. */
  ouvert: BoutonIlot | null;
  /** Annoter offert (connecté, en ligne, partition lue) ; absent = bouton masqué. */
  annoter: boolean;
  iconeMetronome?: "metronome" | "diapason";
  onBouton: (b: BoutonIlot) => void;
}) {
  const { t } = useTranslation();
  // iPad, app en fenêtre : les pastilles d'iPadOS couvraient le bouton Chants, et un second toucher fermait l'app (C11).
  const pastilles = usePlacePastilles();
  const bouton = (b: BoutonIlot, icone: NomIcone, label: string, popup: "dialog" | "menu" = "dialog") => (
    <button
      key={b}
      type="button"
      data-ilot-bouton={b}
      data-menu-declencheur={DECLENCHEUR[b] ?? b}
      aria-label={label}
      title={TOUCHE[b] ? `${label} (${TOUCHE[b]})` : label}
      aria-keyshortcuts={TOUCHE[b]}
      aria-haspopup={b === "annoter" ? undefined : popup}
      aria-expanded={b === "annoter" ? undefined : ouvert === b}
      aria-pressed={b === "annoter" ? ouvert === b : undefined}
      onClick={() => onBouton(b)}
      // Zone touchable de 44 px de haut (§ 8 n° 15) : le dessin garde ses 32 px, le pseudo-élément déborde de 6 px en
      // haut et en bas. En largeur les boutons se touchent : 36 px au téléphone, la barre d'un iPhone étroit n'a pas plus.
      className={`relative grid h-8 place-items-center rounded-full before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${telephone ? "w-9" : "w-[42px]"} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        ouvert === b ? "bg-foreground text-background" : "text-[color:var(--couleur-icones)] hover:bg-foreground/10 active:bg-foreground/15"
      }`}
    >
      <Icone nom={icone} />
    </button>
  );
  const gauche = [
    bouton("chants", "chants", t("appMusiciens.ilots.chants")),
    !etroit && bouton("sections", "sections", t("appMusiciens.ilots.sections")),
    bouton("setlists", "setlists", t("appMusiciens.ilots.setlists")),
  ];
  const droite = [
    !etroit && annoter && bouton("annoter", "annoter", t("appMusiciens.ilots.annoter")),
    bouton("rechercher", "rechercher", t("appMusiciens.ilots.rechercher")),
    bouton("metronome", iconeMetronome, t(iconeMetronome === "diapason" ? "appMusiciens.ilots.diapason" : "appMusiciens.ilots.metronome")),
    bouton("outils", "outils", t("appMusiciens.ilots.outils")),
  ];
  // Ronds des deux bouts de l'îlot du centre : zone touchable de 44 × 44 px, qui déborde sur le titre (inerte) du côté
  // intérieur et jusqu'au bord de l'îlot de l'autre.
  const rond = (b: BoutonIlot, icone: NomIcone, label: string, popup: "dialog" | "menu", bout: "debut" | "fin") => (
    <button
      type="button"
      data-ilot-bouton={b}
      data-menu-declencheur={DECLENCHEUR[b] ?? b}
      aria-label={label}
      title={label}
      aria-haspopup={popup}
      aria-expanded={ouvert === b}
      onClick={() => onBouton(b)}
      className={`relative grid h-[34px] shrink-0 place-items-center rounded-full before:absolute before:-inset-y-[5px] before:content-[''] ${bout === "debut" ? "before:-left-[3px]" : "before:-right-[3px]"} ${telephone ? (bout === "debut" ? "before:-right-[13px]" : "before:-left-[13px]") : (bout === "debut" ? "before:-right-[7px]" : "before:-left-[7px]")} ${telephone ? "w-7" : "w-[34px]"} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        ouvert === b ? "bg-foreground text-background" : "text-[color:var(--couleur-icones)] hover:bg-foreground/10 active:bg-foreground/15"
      }`}
    >
      <Icone nom={icone} />
    </button>
  );
  return (
    <div
      ref={barreRef}
      data-barre-haut
      data-ilots
      className={`absolute left-0 right-0 top-0 ${visible ? "pointer-events-auto" : "pointer-events-none"} ${telephone ? "flex items-center gap-1.5 px-2" : "grid grid-cols-[1fr_minmax(0,400px)_1fr] items-center gap-3 px-3.5"} pb-2`}
      data-place-pastilles={pastilles ? (telephone ? "dessous" : "gauche") : undefined}
      style={{
        // Fenêtre étroite : tout le lecteur passe sous les pastilles (`--sat`, PerformanceMode) ; plus large : la barre
        // leur laisse la gauche.
        paddingTop: "calc(0.5rem + var(--sat, 0px))",
        paddingLeft: telephone ? undefined : `calc(0.875rem + max(var(--sal, 0px), ${pastilles}px))`,
        paddingRight: telephone ? undefined : "calc(0.875rem + var(--sar, 0px))",
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div data-ilot="gauche" className={`flex h-10 shrink-0 items-center justify-self-start rounded-full px-1 ${VERRE_ILOT}`}>{gauche}</div>
      <div data-ilot="centre" className={`flex h-10 min-w-0 items-center gap-0.5 rounded-full px-[3px] ${VERRE_ILOT} ${telephone ? "flex-1" : "w-full"}`}>
        {rond("options", "options", t("appMusiciens.ilots.options"), "dialog", "debut")}
        {/* Toucher le nom du chant ouvre son menu, comme le chevron (D2, 17/12/2026) ; au clavier et au lecteur d'écran,
            c'est le chevron, seul bouton nommé. */}
        <div data-ilot-nom onClick={() => onBouton("menuChant")} className="flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-center px-0.5 text-center leading-[1.15]">
          <p data-ilot-titre className="truncate text-[15px] font-semibold tracking-[-0.01em]">{ligne1}</p>
          {ligne2 && <p data-ilot-ligne2 className="flex items-center justify-center gap-1 truncate text-xs text-muted-foreground">{ligne2}</p>}
        </div>
        {rond("menuChant", "chevron", t("appMusiciens.ilots.menuChant"), "menu", "fin")}
      </div>
      <div data-ilot="droite" className={`flex h-10 shrink-0 items-center justify-self-end rounded-full px-1 ${VERRE_ILOT}`}>{droite}</div>
    </div>
  );
}

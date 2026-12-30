"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFocusModal } from "./focusModal";
import { Icone } from "./Icones";
import { usePlacePastilles } from "./pastilles";
import { useMaPhase } from "./Presence";

/** Surface sombre des panneaux, popovers et Outils (D7) : même sur une page claire. */
export const SOMBRE = "bg-[#1c1c1e] text-[#f2f2f7] [color-scheme:dark]";

// Rendu dans le lecteur : ses touchers ne doivent ni tourner la page ni basculer les barres.
const arreter = (e: React.PointerEvent) => e.stopPropagation();

/** Cadre d'un panneau latéral de l'app Musiciens (D15, planche « Matières » (3)) : 323 px (280 pour Outils), surface
 *  sombre. `epingle` (paysage, ordinateur) : il pousse la page, sans voile ; sinon tiroir sur voile noir à 35 %, jamais
 *  plus large que l'écran moins 48 px, fermé par un toucher sur le voile ou par Échap. Il entre sur un ressort sans
 *  rebond (D16) et ressort de même, sans mouvement si l'appareil le demande ; pendant sa sortie il est inerte. */
export function PanneauLateral({
  id,
  cote = "gauche",
  largeur = 323,
  epingle,
  plein = false,
  titre,
  actions,
  onFermer,
  labelFermer,
  children,
}: {
  id: string;
  cote?: "gauche" | "droite";
  largeur?: number;
  epingle: boolean;
  /** Écran d'accueil (D13) : le panneau seul, sur toute la largeur au téléphone, sans voile ni bouton Fermer. */
  plein?: boolean;
  titre: ReactNode;
  /** Boutons à droite du titre. */
  actions?: ReactNode;
  onFermer?: () => void;
  labelFermer: string;
  children: ReactNode;
}) {
  const racine = useRef<HTMLElement>(null);
  const pastilles = usePlacePastilles();
  const phase = useMaPhase();
  const sort = phase === "sort";
  useFocusModal(racine, !epingle && !plein && !sort);
  const fermerRef = useRef(onFermer ?? (() => {}));
  useEffect(() => { fermerRef.current = onFermer ?? (() => {}); }, [onFermer]);
  // Échap ferme le panneau, avant le lecteur (capture), et le marque traité : le lecteur ne le relit pas.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || plein || sort) return;
      const dans = racine.current?.contains(document.activeElement);
      if (epingle && !dans) return;
      e.preventDefault();
      e.stopPropagation();
      fermerRef.current();
    };
    document.addEventListener("keydown", h, true);
    return () => document.removeEventListener("keydown", h, true);
  }, [epingle, plein, sort]);
  return (
    <>
      {!epingle && !plein && <div data-voile-panneau aria-hidden="true" inert={sort} onClick={onFermer} onPointerDown={arreter} onPointerUp={arreter} className={`fixed inset-0 z-[10000] bg-black/35 ${phase === "entre" ? "voile-entre" : sort ? "voile-sort" : ""}`} />}
      <aside
        ref={racine}
        tabIndex={-1}
        id={id}
        data-panneau-musiciens={id}
        inert={sort}
        data-epingle={epingle ? "" : undefined}
        role={epingle ? "complementary" : "dialog"}
        aria-modal={epingle ? undefined : true}
        aria-labelledby={`${id}-titre`}
        onPointerDown={arreter}
        onPointerUp={arreter}
        className={`panneau-musiciens fixed bottom-0 top-0 z-[10001] flex flex-col outline-none ${SOMBRE} ${cote === "gauche" ? "left-0" : "right-0"} ${phase === "pose" ? "" : `panneau-${phase}-${cote}`} ${epingle ? "" : "shadow-[0_0_40px_rgba(0,0,0,0.4)]"} ${plein ? "w-screen md:w-[var(--largeur-panneau)]" : ""}`}
        // iPhone couché (§ 8 n° 7) : le panneau s'élargit de la zone sûre de son bord et la laisse libre, sinon son titre et ses
        // lignes passaient sous l'encoche. `--sal`, `--sar` : globals.css.
        style={{
          width: plein ? undefined : `min(calc(${largeur}px + var(${cote === "gauche" ? "--sal" : "--sar"}, 0px)), calc(100vw - 48px))`,
          "--largeur-panneau": `${largeur}px`,
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingBottom: "var(--sab)",
          paddingLeft: cote === "gauche" || plein ? "var(--sal, 0px)" : undefined,
          paddingRight: cote === "droite" || plein ? "var(--sar, 0px)" : undefined,
        } as React.CSSProperties}
      >
        {/* iPad, app en fenêtre : le titre d'un panneau de gauche commence après les pastilles d'iPadOS (C11, pastilles.ts). */}
        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 pl-4 pr-3" style={pastilles && (cote === "gauche" || plein) ? { paddingLeft: pastilles } : undefined}>
          <h2 id={`${id}-titre`} className="flex min-w-0 items-center gap-2 truncate text-[17px] font-bold tracking-[-0.01em]">{titre}</h2>
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            {onFermer && !plein && <button type="button" onClick={onFermer} aria-label={labelFermer} title={labelFermer} className="relative grid h-9 w-9 place-items-center rounded-full bg-[#2c2c2e] text-[#f2f2f7] before:absolute before:-inset-1 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
              <Icone nom="fermer" taille={18} />
            </button>}
          </div>
        </div>
        {children}
      </aside>
    </>
  );
}

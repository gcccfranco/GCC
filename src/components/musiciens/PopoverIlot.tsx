"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SOMBRE } from "./PanneauLateral";
import { useMaPhase } from "./Presence";

const arreter = (e: React.PointerEvent) => e.stopPropagation();

/** Popover sombre (D7) né sous un bouton des îlots (planche bande 5 : menu du chant, métronome). Un voile transparent
 *  le ferme au toucher sans tourner la page ; Échap le ferme avant le lecteur. Il entre comme les autres popovers
 *  (`popover-entre`, `popover-sort`, rien sous « mouvement réduit »). Le focus va à son premier bouton, et revient à l'ancre. */
export function PopoverIlot({ id, ancre, largeur, label, onFermer, children }: {
  id: string;
  /** Le bouton sous lequel il naît (`data-ilot-bouton`). */
  ancre: string;
  largeur: number;
  label: string;
  onFermer: () => void;
  children: ReactNode;
}) {
  const racine = useRef<HTMLDivElement>(null);
  const sort = useMaPhase() === "sort";
  const [pos, setPos] = useState<{ left: number; top: number; fleche: number } | null>(null);
  const fermerRef = useRef(onFermer);
  useEffect(() => { fermerRef.current = onFermer; }, [onFermer]);

  useLayoutEffect(() => {
    const placer = () => {
      const b = document.querySelector<HTMLElement>(`[data-ilot-bouton="${ancre}"]`)?.getBoundingClientRect();
      const l = Math.min(largeur, window.innerWidth - 16);
      if (!b) { setPos({ left: (window.innerWidth - l) / 2, top: 64, fleche: l / 2 }); return; }
      const centre = b.left + b.width / 2;
      const left = Math.max(8, Math.min(window.innerWidth - 8 - l, centre - l / 2));
      setPos({ left, top: b.bottom + 10, fleche: centre - left });
    };
    placer();
    window.addEventListener("resize", placer);
    return () => window.removeEventListener("resize", placer);
  }, [ancre, largeur]);

  // Dès la fermeture (avant la fin de l'animation), il n'écoute plus Échap et rend le focus.
  useEffect(() => {
    if (sort) return;
    const retour = document.querySelector<HTMLElement>(`[data-ilot-bouton="${ancre}"]`);
    const boite = racine.current;
    boite?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Saisie du tempo : Échap annule la saisie, le panneau reste.
      if ((e.target as HTMLElement).closest?.("[data-panneau-tempo-saisie]")) return;
      e.preventDefault();
      e.stopPropagation();
      fermerRef.current();
    };
    document.addEventListener("keydown", h, true);
    return () => {
      document.removeEventListener("keydown", h, true);
      // Le popover est déjà inerte ou retiré quand ce nettoyage passe : le focus est alors sur `body`.
      const a = document.activeElement;
      if (retour?.isConnected && (!a || a === document.body || boite?.contains(a))) retour.focus({ preventScroll: true });
    };
  }, [ancre, sort]);

  // Clavier de l'iPhone ouvert (Rechercher) : `100dvh` ne rétrécit pas, le bas de la liste passait dessous (§ 8, groupe 5).
  // La hauteur vraiment visible vient de `visualViewport` ; 0 = pas de clavier, la règle CSS suffit.
  const sousClavier = useSyncExternalStore(suivreHauteurVisible, hauteurSousClavier, () => 0);

  return (
    <>
      <div
        data-voile-popover
        aria-hidden="true"
        inert={sort}
        // Le voile couvre aussi la barre : toucher un autre bouton d'îlot ne faisait que fermer, il fallait deux touchers
        // (D2, 17/12/2026). Le toucher passe au bouton qu'il visait ; le bouton de ce popover, lui, ferme.
        onClick={(e) => {
          const vise = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest<HTMLElement>("[data-ilot-bouton]")).find(Boolean);
          onFermer();
          if (vise && vise.dataset.ilotBouton !== ancre) vise.click();
        }}
        onPointerDown={arreter} onPointerUp={arreter}
        className="fixed inset-0 z-[10002]"
      />
      <div
        ref={racine}
        id={id}
        data-popover-ilot={id}
        inert={sort}
        role="dialog"
        aria-label={label}
        onPointerDown={arreter}
        onPointerUp={arreter}
        className={`${sort ? "popover-sort" : "popover-entre"} fixed z-[10003] max-h-[calc(100dvh-80px)] overflow-y-auto overscroll-contain rounded-[14px] p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.35)] ${SOMBRE}`}
        style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, width: `min(${largeur}px, calc(100vw - 16px))`, transformOrigin: pos ? `${pos.fleche}px 0` : undefined, maxHeight: sousClavier && pos ? Math.max(160, sousClavier - pos.top - 8) : undefined }}
      >
        {children}
      </div>
    </>
  );
}

function suivreHauteurVisible(maj: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", maj);
  return () => vv?.removeEventListener("resize", maj);
}
/** Hauteur visible quand un clavier en mange plus de 100 px, sinon 0. */
function hauteurSousClavier(): number {
  const vv = window.visualViewport;
  return vv && vv.height < window.innerHeight - 100 ? Math.round(vv.height) : 0;
}

/** Ligne d'un menu sombre : libellé à gauche, valeur grisée à droite. */
export function EntreeMenu({ libelle, valeur, onClick, desactive, ...data }: { libelle: ReactNode; valeur?: ReactNode; onClick?: () => void; desactive?: boolean } & Record<`data-${string}`, unknown>) {
  return (
    <button
      type="button"
      {...data}
      disabled={desactive}
      onClick={onClick}
      className="flex min-h-11 w-full items-center gap-3 rounded-[9px] px-3 text-left text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 enabled:active:bg-[#3a3a3c] disabled:text-[#98989f]"
    >
      <span className="min-w-0 flex-1 truncate">{libelle}</span>
      {valeur != null && <span className="shrink-0 text-[14px] text-[#98989f]">{valeur}</span>}
    </button>
  );
}

export const SEPARATEUR = <hr className="mx-3 my-1 border-[#3a3a3c]" />;

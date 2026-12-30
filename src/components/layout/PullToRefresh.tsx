"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { compter } from "@/lib/usage";

/**
 * Tirer-vers-le-bas pour actualiser (téléphone/tablette, utile surtout en PWA
 * installée où il n'y a pas de bouton recharger). Écoute passive : on n'altère
 * jamais le défilement — on arme le geste quand la page est déjà tout en haut
 * et que l'utilisateur tire d'au moins 70 px, puis on recharge au relâchement. La pastille suit le doigt avec
 * résistance dès les premiers pixels, et son anneau se remplit jusqu'au seuil (audit, lot 5, n° 174).
 * À monter uniquement sur les pages de données (planning, setlists). Pas armé quand une
 * feuille ou un menu est ouvert, ni quand le geste défile une zone qui n'est pas en haut (défaut du 17/11/2026).
 */
const THRESHOLD = 70;
const TOUR = 2 * Math.PI * 9;

export function PullToRefresh() {
  const { t } = useTranslation();
  const [state, setState] = useState<"idle" | "armed" | "refreshing">("idle");
  /** Pixels tirés sous le point de départ (0 : pas de geste). */
  const [tire, setTire] = useState(0);
  const startY = useRef<number | null>(null);
  const compte = useRef(false);

  useEffect(() => {
    // Le système a repris le toucher (appel, geste de bord) : rien n'est lâché, rien ne reste armé.
    const onCancel = () => { startY.current = null; setTire(0); setState("idle"); };
    const onStart = (e: TouchEvent) => {
      setState("idle");
      startY.current = window.scrollY <= 0 ? e.touches[0].clientY : null;
      if (startY.current === null) return;
      // Les feuilles (vaul = dialogue Radix) portent role="dialog" : le défilement de la page y est verrouillé à 0.
      let enDefilement = false;
      for (let n = e.target instanceof Element ? e.target : null; n && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 0) { enDefilement = true; break; }
      }
      if (
        enDefilement ||
        document.querySelector('[role="dialog"], [role="alertdialog"]') ||
        (e.target as Element).closest?.('[role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]')
      ) startY.current = null;
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      if (window.scrollY > 0) { startY.current = null; setTire(0); setState("idle"); return; }
      const dy = e.touches[0].clientY - startY.current;
      // Sous 8 px, un toucher tremblé ; la pastille ne paraît pas.
      setTire(dy > 8 ? dy : 0);
      setState(dy > THRESHOLD ? "armed" : "idle");
    };
    const onEnd = () => {
      if (startY.current !== null && window.scrollY <= 0) {
        setState((s) => {
          if (s === "armed") {
            // Une mise à jour d'état peut être rejouée (mode strict) : un seul compte avant le rechargement.
            if (!compte.current) { compte.current = true; compter("cmd.general.rafraichir"); }
            window.location.reload();
            return "refreshing";
          }
          return "idle";
        });
      }
      setTire(0);
      startY.current = null;
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, []);

  if (state === "idle" && tire === 0) return null;

  const part = Math.min(1, tire / THRESHOLD);
  // La résistance : la pastille ralentit, et ne descend jamais de plus de 36 px.
  const descente = state === "refreshing" ? 0 : 36 * (1 - Math.exp(-tire / 90));
  return (
    <div
      data-tirer
      className="fixed top-[calc(var(--nav-h)+10px)] left-[calc(50%+var(--barre-laterale)/2)] z-40 flex items-center gap-2 rounded-full bg-foreground px-3.5 py-2 text-xs font-semibold text-background [box-shadow:var(--shadow-flottant)] print:hidden"
      style={{ transform: `translate(-50%, ${descente}px)`, opacity: state === "idle" ? 0.35 + 0.65 * part : 1 }}
    >
      {state === "idle" ? (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 -rotate-90" fill="none" stroke="currentColor" strokeWidth={4} aria-hidden>
          <circle cx="12" cy="12" r="9" opacity={0.3} />
          <circle data-tirer-part={Math.round(part * 100)} cx="12" cy="12" r="9" strokeDasharray={TOUR} strokeDashoffset={TOUR * (1 - part)} />
        </svg>
      ) : (
        <RefreshCw className={`h-3.5 w-3.5 ${state === "refreshing" ? "animate-spin" : ""}`} aria-hidden />
      )}
      {t(state === "refreshing" ? "common.pull.refreshing" : state === "armed" ? "common.pull.release" : "common.pull.tirer")}
    </div>
  );
}

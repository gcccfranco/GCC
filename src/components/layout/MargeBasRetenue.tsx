"use client";

import { useEffect, useRef } from "react";

/** App installée sur iPhone et iPad : au retour d'une fenêtre Safari ouverte par-dessus l'app (« Ouvrir GCC »), iOS rend 0
 *  pour la zone sûre du bas, jusqu'à la fermeture de l'app ; les barres passent alors sous l'indicateur d'accueil (relevé
 *  au simulateur le 17/12/2026, 34 → 0 px ; C5, docs/spec-corrections-app-installee.md B8). La plus grande valeur vue pour
 *  cette taille de fenêtre est retenue, et `--sab` (globals.css) la reprend quand iOS rend 0. */
export function MargeBasRetenue() {
  const sonde = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sonde.current;
    if (!el || (navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
    const lire = () => {
      const cle = `marge-bas-${window.innerWidth}x${window.innerHeight}`;
      const vue = el.offsetHeight;
      let retenue = 0;
      try {
        retenue = Number(sessionStorage.getItem(cle)) || 0;
        if (vue > retenue) sessionStorage.setItem(cle, String(vue));
      } catch { /* stockage refusé */ }
      const racine = document.documentElement.style;
      if (!vue && retenue) racine.setProperty("--sab-retenue", `${retenue}px`);
      else racine.removeProperty("--sab-retenue");
    };
    const observateur = new ResizeObserver(lire);
    observateur.observe(el);
    window.addEventListener("resize", lire);
    return () => { observateur.disconnect(); window.removeEventListener("resize", lire); };
  }, []);
  return <div ref={sonde} data-sonde-bas aria-hidden="true" className="pointer-events-none invisible fixed left-0 top-0 w-px" style={{ height: "env(safe-area-inset-bottom, 0px)" }} />;
}

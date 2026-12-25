"use client";

import { useEffect } from "react";

/**
 * App installée sur iOS/iPadOS (display-mode: standalone) : après la fermeture du clavier, une rotation ou un
 * retour sur l'app, WebKit laisse parfois la couche `fixed` décalée (`visualViewport.offsetTop` > 0) : la barre
 * d'onglets « flotte » au milieu de l'écran, le texte passe sous l'heure. Le micro-défilement déjà éprouvé dans
 * `useStandaloneScrollLock` la ré-ancre ; ici il n'a lieu que si le décalage est constaté, 450 ms après
 * l'évènement (le temps que le clavier ou la rotation finissent). Hors app installée, le hook ne fait rien.
 */
const DELAI = 450;

export function useReancrageFixes() {
  useEffect(() => {
    if (!window.matchMedia("(display-mode: standalone)").matches) return;
    const vv = window.visualViewport;
    let minuterie: number | undefined;

    const verifier = () => {
      window.clearTimeout(minuterie);
      minuterie = window.setTimeout(() => {
        if (!window.visualViewport || window.visualViewport.offsetTop === 0) return;
        const y = window.scrollY;
        window.scrollTo(0, y + 1);
        window.scrollTo(0, Math.max(y, 0));
      }, DELAI);
    };
    const auRetour = () => {
      if (document.visibilityState === "visible") verifier();
    };

    document.addEventListener("focusout", verifier);
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("orientationchange", verifier);
    window.addEventListener("pageshow", verifier);
    vv?.addEventListener("resize", verifier);
    return () => {
      window.clearTimeout(minuterie);
      document.removeEventListener("focusout", verifier);
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("orientationchange", verifier);
      window.removeEventListener("pageshow", verifier);
      vv?.removeEventListener("resize", verifier);
    };
  }, []);
}

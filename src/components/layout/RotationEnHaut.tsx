"use client";

import { useEffect } from "react";

/** App installée sur iPhone et iPad : la page couchée commence en haut de l'écran, debout sous la bande de l'heure. En
 *  tournant, iOS garde l'écart et la page se retrouve défilée de 62 px (relevé au simulateur le 17/12/2026 ; D3,
 *  docs/spec-corrections-app-installee.md). Une page qui était en haut y revient ; une page défilée n'est pas touchée. */
export function RotationEnHaut() {
  useEffect(() => {
    if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
    const ECART = 80; // l'écart d'iOS au plus ; au-delà, c'est la personne qui a défilé
    let haut = window.scrollY <= 1, avant = haut, change = -Infinity;
    const defile = () => {
      const h = window.scrollY <= 1;
      if (h === haut) return;
      avant = haut; haut = h; change = performance.now();
    };
    let minuteurs: ReturnType<typeof setTimeout>[] = [];
    const tourne = () => {
      // Le glissement peut arriver juste avant l'évènement : on lit alors l'état d'avant lui.
      if (!(performance.now() - change < 700 ? avant : haut)) return;
      minuteurs.forEach(clearTimeout);
      minuteurs = [0, 150, 400, 800].map((ms) => setTimeout(() => {
        if (window.scrollY > 0 && window.scrollY <= ECART) window.scrollTo({ top: 0, behavior: "instant" });
      }, ms));
    };
    const m = window.matchMedia("(orientation: portrait)");
    window.addEventListener("scroll", defile, { passive: true });
    m.addEventListener("change", tourne);
    return () => { window.removeEventListener("scroll", defile); m.removeEventListener("change", tourne); minuteurs.forEach(clearTimeout); };
  }, []);
  return null;
}

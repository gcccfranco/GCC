import { useEffect, useState, useRef } from "react";

const HIDE_THRESHOLD = 40;
/** Vers le haut : un petit retour du doigt ne ramène pas les barres (audit, lot 5, n° 175). */
const SHOW_THRESHOLD = 10;

export function useScrollDirection() {
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);
  const accumulated = useRef(0);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      // Le rebond d'iOS au bas de la page dépasse la fin puis y revient : ce n'est pas un défilement vers le haut.
      const fin = document.documentElement.scrollHeight - window.innerHeight;
      const currentY = Math.min(window.scrollY, Math.max(0, fin));
      const delta = currentY - lastY.current;
      lastY.current = currentY;

      // Défilement de compensation (repli de l'en-tête, rien ne bouge à l'écran) : la barre ne réagit pas.
      if (document.documentElement.hasAttribute("data-defilement-compense")) return;

      // Défilement piloté (index A–Z sous le doigt) : les barres restent en
      // place, sinon elles se cachent et reviennent à chaque changement de sens.
      if (document.documentElement.hasAttribute("data-nav-lock")) {
        accumulated.current = 0;
        setVisible(true);
        return;
      }

      // Page chant : les barres restent tant que la place qu'elles réservent en haut est à l'écran,
      // sinon cette bande reste vide (bug du 12/11/2026). `offsetTop` ignore le `transform` qui les cache.
      const barre = document.querySelector<HTMLElement>(".barre-chant");
      const seuil = barre && getComputedStyle(barre).position === "fixed" ? barre.offsetTop + barre.offsetHeight : 10;
      if (currentY < seuil) {
        setVisible(true);
        accumulated.current = 0;
      } else if (delta > 0) {
        accumulated.current = Math.max(0, accumulated.current) + delta;
        if (accumulated.current >= HIDE_THRESHOLD) {
          setVisible(false);
        }
      } else if (delta < 0) {
        accumulated.current = Math.min(0, accumulated.current) + delta;
        if (accumulated.current <= -SHOW_THRESHOLD) setVisible(true);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return visible;
}

"use client";

import { useLayoutEffect } from "react";

/** La page derrière une feuille, ou derrière deux feuilles qui s'enchaînent (la ligne, puis « Pour moi / Pour tout le
 *  culte »), revient où elle était. Sur iPhone et iPad, le clavier fait défiler la page pour montrer le champ des
 *  paroles et l'y laisse (BC-5, vu au simulateur le 18/12/2026). La position se lit à la première feuille seulement
 *  (la suivante s'ouvre sur une page déjà déplacée) et se rend 400 ms après la dernière fermée : le clavier a fini de
 *  descendre, et une feuille qui en remplace une autre a eu le temps d'annuler. */
let retenue: number | null = null;
let ouvertes = 0;
let minuteur = 0;

export function usePositionRendue(ouverte: boolean) {
  useLayoutEffect(() => {
    if (!ouverte) return;
    window.clearTimeout(minuteur);
    ouvertes++;
    // Page déjà figée par un autre verrou (app installée) : son défilement se lit 0, rien à retenir.
    if (retenue === null && document.body.style.position !== "fixed") retenue = window.scrollY;
    const page = location.pathname;
    return () => {
      ouvertes--;
      minuteur = window.setTimeout(() => {
        if (ouvertes > 0) return;
        const y = retenue;
        retenue = null;
        // Une autre page entre-temps (retour arrière, feuille ouverte) : rien à rendre.
        if (y !== null && location.pathname === page && Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
      }, 400);
    };
  }, [ouverte]);
}

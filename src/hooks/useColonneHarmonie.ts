"use client";

// Porte 2 en colonne (docs/spec-harmonie-accords.md, H4-2) : grand écran = tablette en paysage et ordinateur.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const GRAND = "(min-width: 1024px)";
const CLE = "gcc-harmonie-colonne";

function suivre(changement: () => void) {
  const m = window.matchMedia(GRAND);
  m.addEventListener("change", changement);
  return () => m.removeEventListener("change", changement);
}

/** Vrai dès 1 024 px de fenêtre ; faux côté serveur. */
export function useGrandEcranHarmonie(): boolean {
  return useSyncExternalStore(suivre, () => window.matchMedia(GRAND).matches, () => false);
}

/** La zone de lecture (partition + colonne) mesure-t-elle au moins `seuil` px (400 de colonne, 24 d'écart, 400 de partition) ? Sinon la colonne écraserait la
 *  partition (deux volets, rail de la setlist) : c'est la feuille, comme au téléphone. */
export function useZoneAssezLarge(seuil = 824) {
  const [zone, setZone] = useState<HTMLElement | null>(null);
  // La mesure vaut pour la zone qu'elle a mesurée : sans zone, ou devant une zone neuve pas encore mesurée, pas assez.
  const [mesure, setMesure] = useState<{ zone: HTMLElement; assez: boolean } | null>(null);
  useEffect(() => {
    if (!zone) return;
    const ro = new ResizeObserver(([e]) => setMesure({ zone, assez: e.contentRect.width >= seuil }));
    ro.observe(zone);
    return () => ro.disconnect();
  }, [zone, seuil]);
  return [setZone, !!zone && mesure?.zone === zone && mesure.assez] as const;
}

/** Colonne ouverte ou fermée, mémorisé par appareil ; lu après le montage (pas d'écart d'hydratation). */
export function useColonneHarmonie(): [boolean, (ouverte: boolean) => void] {
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du stockage après le montage (pas d'écart d'hydratation), puis réglé par la personne
    try { if (localStorage.getItem(CLE) === "1") setOuverte(true); } catch { /* stockage indisponible : fermée */ }
  }, []);
  const poser = useCallback((o: boolean) => {
    setOuverte(o);
    try { localStorage.setItem(CLE, o ? "1" : "0"); } catch { /* ignore */ }
  }, []);
  return [ouverte, poser];
}

/** Réglage « Idées d'harmonie » des pages de lecture (chant, setlist), par appareil ; allumé par défaut. Éteint, plus rien
 *  n'ouvre Harmonie sur ces pages. Le mode louange garde le sien (`perf-idees-harmonie`, éteint par défaut : le culte). */
export function useIdeesHarmonie(): [boolean, (allume: boolean) => void] {
  const [allume, setAllume] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du stockage après le montage (pas d'écart d'hydratation), puis réglé par la personne
    try { if (localStorage.getItem("gcc-harmonie-idees") === "0") setAllume(false); } catch { /* stockage indisponible : allumé */ }
  }, []);
  const poser = useCallback((a: boolean) => {
    setAllume(a);
    try { localStorage.setItem("gcc-harmonie-idees", a ? "1" : "0"); } catch { /* ignore */ }
  }, []);
  return [allume, poser];
}

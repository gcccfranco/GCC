"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Moment d'un panneau ou d'un popover de l'app Musiciens : il entre, il est posé, il sort (encore monté, inerte). */
export type Phase = "entre" | "pose" | "sort";

/** Durées (ms), les mêmes que dans globals.css (`panneau-*`, `page-*`, `popover-*`, `voile-*`). */
const ENTREE = 380;
export const SORTIE_PANNEAU = 280;
const SORTIE_POPOVER = 160;

const mouvementReduit = () => {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
};

/** Garde `voulu` à l'écran le temps de sa sortie. Passer d'une valeur à une autre ne rejoue rien ; ouvert dès le montage :
 *  posé, sans entrée ; « mouvement réduit » ou `immediat` : aucun mouvement. */
export function usePhase<T>(voulu: T | null, sortie: number, immediat = false): { rendu: T | null; phase: Phase } {
  const [e, setE] = useState<{ voulu: T | null; rendu: T | null; phase: Phase }>(() => ({ voulu, rendu: voulu, phase: "pose" }));
  // Ajusté pendant le rendu : la page poussée et le panneau changent dans la même image.
  if (e.voulu !== voulu) {
    const anime = !immediat && !mouvementReduit();
    setE(voulu !== null
      ? { voulu, rendu: voulu, phase: e.rendu === null || e.phase === "sort" ? (anime ? "entre" : "pose") : e.phase }
      : { voulu, rendu: anime ? e.rendu : null, phase: anime ? "sort" : "pose" });
  }
  useEffect(() => {
    if (e.phase === "pose") return;
    const minuterie = setTimeout(() => setE((p) => (p === e ? { ...p, rendu: p.voulu, phase: "pose" } : p)), e.phase === "entre" ? ENTREE : sortie);
    return () => clearTimeout(minuterie);
  }, [e, sortie]);
  return { rendu: e.rendu, phase: e.phase };
}

const ContextePhase = createContext<Phase>("entre");
export const FournisseurPhase = ContextePhase.Provider;
export const useMaPhase = () => useContext(ContextePhase);

/** Monte `children` tant que c'est ouvert, plus le temps de l'animation de fermeture. */
export function Presence({ ouvert, sortie = SORTIE_POPOVER, children }: { ouvert: boolean; sortie?: number; children: () => ReactNode }) {
  const { rendu, phase } = usePhase(ouvert ? true : null, sortie);
  return rendu ? <FournisseurPhase value={phase}>{children()}</FournisseurPhase> : null;
}

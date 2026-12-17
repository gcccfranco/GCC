"use client";

import { useEffect } from "react";
import { BAS_PASTILLES, usePlacePastilles } from "@/components/musiciens/pastilles";

/** GCC installée sur iPad, en fenêtre : les pastilles d'iPadOS se posent sur le titre ou le bouton de retour (C11, relevé
 *  au simulateur le 17/12/2026). La page commence dessous, comme sous une encoche (`--sat`, globals.css). GCC Louange
 *  fait sa place elle-même (PerformanceMode, Ilots, PanneauLateral). */
export function PlacePastilles() {
  const pastilles = usePlacePastilles();
  useEffect(() => {
    if (!pastilles) return;
    const racine = document.documentElement.style;
    racine.setProperty("--sat", `${BAS_PASTILLES}px`);
    return () => { racine.removeProperty("--sat"); };
  }, [pastilles]);
  return null;
}

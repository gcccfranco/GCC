import { useEffect, useEffectEvent } from "react";

/** Un réseau muet qui se remet à répondre n'envoie pas d'évènement `online` : une lecture ratée se refait donc aussi
 *  seule, 10 s, 30 s, 1 min, puis toutes les 2 min après chaque échec. `echecs` : échecs de suite, 0 = lue. */
const DELAIS_MS = [10_000, 30_000, 60_000, 120_000];

export function useReessai(echecs: number, refaire: () => void): void {
  const relancer = useEffectEvent(refaire);
  useEffect(() => {
    if (!echecs) return;
    const minuterie = setTimeout(() => relancer(), DELAIS_MS[Math.min(echecs, DELAIS_MS.length) - 1]);
    return () => clearTimeout(minuterie);
  }, [echecs]);
}

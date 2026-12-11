"use client";

import { usePathname } from "next/navigation";

/** App Musiciens (T8) : Accords et Harmonie s'ouvrent aussi sous `/musiciens/...`, avec les mêmes composants. Leurs liens
 *  et la lecture de l'adresse passent par ces deux fonctions, pour rester dans l'app quand on y est. */
export const PREFIXE_MUSICIENS = "/musiciens";

/** `"/musiciens"` dans l'app, `""` sur le site principal : à mettre devant `/accords` et `/harmonie…`. */
export function usePrefixeMusiciens(): string {
  const p = usePathname() ?? "";
  return p === PREFIXE_MUSICIENS || p.startsWith(`${PREFIXE_MUSICIENS}/`) ? PREFIXE_MUSICIENS : "";
}

/** L'adresse sans le préfixe de l'app (`/musiciens/harmonie/x` → `/harmonie/x`), pour la lire comme sur le site. */
export function sansPrefixe(chemin: string): string {
  return chemin === PREFIXE_MUSICIENS || chemin.startsWith(`${PREFIXE_MUSICIENS}/`) ? chemin.slice(PREFIXE_MUSICIENS.length) || "/" : chemin;
}

/** `usePathname()` lu comme sur le site principal. */
export function useCheminSansPrefixe(): string | null {
  const p = usePathname();
  return p === null ? null : sansPrefixe(p);
}

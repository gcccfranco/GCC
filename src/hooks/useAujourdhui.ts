"use client";

import { useSyncExternalStore } from "react";
import { isoLocal, maintenant } from "@/lib/accueil/horloge";

const lire = () => isoLocal(maintenant());
const suivre = (change: () => void) => {
  const id = setInterval(change, 60_000);
  document.addEventListener("visibilitychange", change);
  return () => { clearInterval(id); document.removeEventListener("visibilitychange", change); };
};

/** Le jour de l'appareil (AAAA-MM-JJ), relu chaque minute et au retour au premier plan : une page laissée ouverte la
 *  nuit passe au lendemain. */
export const useAujourdhui = (): string => useSyncExternalStore(suivre, lire, lire);

"use client";

import { createContext, useContext } from "react";
import type { FSSetlist } from "@/types/setList";
import type { PlanningData } from "@/lib/planning/names";
import type { ServiceGroupe } from "@/lib/planning/mesServices";
import type { SongIndexEntry } from "@/types/song";

export type Valeur = {
  /** Tous les services de la personne, dans l'ordre des dates. */
  services: ServiceGroupe[];
  aujourdhui: string;
  planning: PlanningData;
  songs: Record<string, SongIndexEntry>;
  monNom: string;
  /** La setlist liée à un service, si la personne peut l'ouvrir. */
  setlistDe: (s: ServiceGroupe) => FSSetlist | undefined;
  /** Les setlists ont été lues : sans setlist, « pas encore de setlist » est vrai. */
  setlistsLues: boolean;
  /** Leur lecture a échoué : la refaire. */
  relireSetlists?: () => void;
};

const Contexte = createContext<Valeur | null>(null);

export const FournirMesServices = Contexte.Provider;

export function useMesServices(): Valeur {
  const v = useContext(Contexte);
  if (!v) throw new Error("useMesServices hors de SectionMesServices");
  return v;
}

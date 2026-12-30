"use client";

import { createContext, useContext, useEffect } from "react";
import type { PanneauGauche } from "@/lib/musiciens/memoire";
import type { Phase } from "./Presence";

// À part de Coquille.tsx : le mode louange du site lit ces contextes (absents chez lui) sans charger l'app Musiciens.

/** Largeur d'un panneau de gauche épinglé : la page est poussée d'autant (D15). */
export const LARGEUR_PANNEAU = 323;

/** Va au n-ième chant de cette setlist si le lecteur la joue déjà et que ce chant est bien `slug` ; rend faux sinon. */
export type AllerChant = (id: string, rang: number, slug?: string) => boolean;
export type AAjouter = { slug: string; titre: string; cle?: string | null };
type ValeurCoquille = {
  panneau: PanneauGauche | null;
  phase: Phase;
  /** Le panneau encore à l'écran (fermeture comprise). */
  rendu: PanneauGauche | null;
  epingle: boolean;
  setPanneau: (p: PanneauGauche | null) => void;
  setAAjouter: (a: AAjouter | null) => void;
  /** Le chant lu, dit par le lecteur affiché : surligné dans le panneau Chants. */
  setSlugLu: (slug: string | undefined) => void;
  /** Le lecteur y pose sa fonction. */
  poserAllerChant: (f: AllerChant) => void;
  /** « Afficher dans les chants » : ouvre le panneau Chants sur le chant lu, même s'il était déjà ouvert ailleurs. */
  montrerDansChants: () => void;
};
export const ContexteCoquille = createContext<ValeurCoquille | null>(null);
/** `null` hors de l'app Musiciens (mode louange du site). */
export const useCoquille = () => useContext(ContexteCoquille);

/** La couche d'un chant : affichée, ou cachée le temps de se préparer ; `onPret` la met à l'écran. */
type Couche = { active: boolean; onPret: () => void };
export const ContexteCouche = createContext<Couche | null>(null);
export const useCouche = () => useContext(ContexteCouche);

/** Un écran sans lecteur (erreur, chant introuvable, accueil) est prêt dès qu'il est monté. */
export function SignalPret() {
  const onPret = useCouche()?.onPret;
  useEffect(() => { onPret?.(); }, [onPret]);
  return null;
}

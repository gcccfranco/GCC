"use client";

import { useSyncExternalStore } from "react";

/** Place laissée aux pastilles de fenêtre d'iPadOS (fermer, réduire, agrandir), en px. Elles se posent en haut à gauche
 *  de toute app en fenêtre, sur la page : mesurées sur la capture du 16/12 (docs/app-installee-2026-12-16/
 *  19-ipad-pastilles.png), elles vont de 14 à 53 pt du bord. iPadOS ne donne aucune variable CSS pour elles. */
export const PLACE_PASTILLES = 72;
/** Leur bas, depuis le haut de la fenêtre (41 à 63 pt sur la même capture). En fenêtre étroite, où 72 px de moins ne
 *  laissent plus de place au titre, le lecteur les traite comme une encoche plus haute : tout descend dessous (la
 *  barre, la tête de page, la frise), comme iPadOS le fait lui-même pour une fenêtre flottante. */
export const BAS_PASTILLES = 60;

/** App installée sur iPad (`navigator.standalone`, écran d'au moins 700 pt de petit côté) dont la fenêtre est plus
 *  étroite que l'écran : les pastilles sont là. En plein écran, sur iPhone, dans un navigateur : 0. */
function mesurer(): number {
  const installee = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!installee) return 0;
  const cotes = [window.screen.width, window.screen.height];
  if (Math.min(...cotes) < 700) return 0;
  const couche = window.screen.orientation?.type.startsWith("landscape") ?? window.innerWidth > window.innerHeight;
  const largeurEcran = couche ? Math.max(...cotes) : Math.min(...cotes);
  return window.innerWidth < largeurEcran - 1 ? PLACE_PASTILLES : 0;
}

// La mesure est gardée d'un évènement à l'autre : pendant une rotation, WebKit rend deux largeurs différentes à deux
// lectures de suite, et React le reproche à un instantané qui change sans évènement (« getSnapshot should be cached »,
// relevé au simulateur le 18/12/2026). Le retour au premier plan remesure aussi : iPadOS ne prévient pas toujours une
// app couverte par une autre fenêtre (« Ouvrir GCC ») que l'écran a tourné.
let mesure: number | null = null;
const lire = () => (mesure ??= mesurer());

function abonner(prevenir: () => void) {
  const remesurer = () => { mesure = mesurer(); prevenir(); };
  window.addEventListener("resize", remesurer);
  window.screen.orientation?.addEventListener("change", remesurer);
  document.addEventListener("visibilitychange", remesurer);
  return () => {
    window.removeEventListener("resize", remesurer);
    window.screen.orientation?.removeEventListener("change", remesurer);
    document.removeEventListener("visibilitychange", remesurer);
    mesure = null;
  };
}

/** Place à laisser à gauche, en haut de l'écran, pour les pastilles d'iPadOS (C11) ; 0 quand il n'y en a pas. */
export function usePlacePastilles(): number {
  return useSyncExternalStore(abonner, lire, () => 0);
}

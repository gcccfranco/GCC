import { useSyncExternalStore } from "react";

const rienASuivre = () => () => {};

/** Faux au serveur et pendant l'hydratation, vrai ensuite : pour ce qui ne se décide qu'au navigateur. */
export function useMonte() {
  return useSyncExternalStore(rienASuivre, () => true, () => false);
}

/** Une valeur lue du navigateur (stockage, adresse, agent) sans écart d'hydratation : `serveur` d'abord, puis `lire()`.
 *  `lire` est rappelée à chaque rendu : elle rend une valeur simple (chaîne, nombre, booléen), pas un objet neuf. */
export function useLuAuNavigateur<T extends string | number | boolean | null>(lire: () => T, serveur: T) {
  return useSyncExternalStore(rienASuivre, lire, () => serveur);
}

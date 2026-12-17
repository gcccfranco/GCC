/** « Idées d'harmonie » : un seul réglage pour les pages de lecture et le lecteur (F2 n° 5, 17/12/2026). Il y en avait
 *  deux : `gcc-harmonie-idees` (pages, par appareil, allumé par défaut) et `perf-idees-harmonie-<uid>` (lecteur, par
 *  compte, éteint par défaut). Allumé par défaut ; la valeur du compte l'emporte, sinon celle des pages. Écrire pose
 *  les deux clés, qui restent d'accord. */
const PAGES = "gcc-harmonie-idees";
const cle = (uid: string | null) => (uid ? `perf-idees-harmonie-${uid}` : "perf-idees-harmonie");

export function lireReglageIdees(uid: string | null): boolean {
  try {
    const compte = localStorage.getItem(cle(uid));
    if (compte !== null) return compte === "1";
    return localStorage.getItem(PAGES) !== "0";
  } catch { return true; }
}

export function ecrireReglageIdees(uid: string | null, v: boolean) {
  try {
    localStorage.setItem(cle(uid), v ? "1" : "0");
    localStorage.setItem(PAGES, v ? "1" : "0");
  } catch { /* stockage refusé : réglage pour la séance seulement */ }
}

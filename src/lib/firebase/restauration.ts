/** La session au lancement, sur un réseau muet (docs/spec-corrections-verification-finale.md, n° 1).
 *
 *  Firebase Auth relit le compte sur le réseau avant de rendre celui de l'appareil, et attend 30 s une réponse qui ne
 *  vient pas. Passé `DELAI_MS`, ces deux requêtes-là sont abandonnées : pour Firebase c'est une coupure de réseau, et il
 *  garde le compte de l'appareil, comme hors ligne. Une attente trop longue ne déconnecte donc personne. Le jeton se
 *  renouvelle ensuite normalement, à la première lecture. Seulement pendant la restauration. */
import { delaiMax } from "@/lib/delaiMax";

const DELAI_MS = 2_000;
/** Le lancement d'avant, dans la même fenêtre, vient de ne rien recevoir : GCC Louange relancée passe par son accueil avant
 *  la setlist, deux pages à la suite. */
const DELAI_MUET_MS = 300;
/** Relire le compte, renouveler le jeton : les seules requêtes de la restauration. */
const RESTAURATION = /^https:\/\/(identitytoolkit\.googleapis\.com\/v1\/accounts:lookup|securetoken\.googleapis\.com\/v1\/token)\b/;
/** Le réseau qui vient de se taire est tenu pour muet ce temps-là. */
const MUET_MS = 10_000;

/** L'heure de la dernière coupure, gardée d'une page à l'autre de la fenêtre. */
const CLE = "reseau-muet";
const lireCoupure = (): number => { try { return Number(sessionStorage.getItem(CLE)) || 0; } catch { return 0; } };
let coupeeLe = typeof window === "undefined" ? 0 : lireCoupure();
function noterCoupure(quand: number) {
  coupeeLe = quand;
  try { if (quand) sessionStorage.setItem(CLE, String(quand)); else sessionStorage.removeItem(CLE); } catch { /* stockage refusé */ }
}

/** Le réseau vient de ne pas répondre au lancement : l'écran montre ce que l'appareil a sans l'attendre de nouveau. Les
 *  lectures partent quand même, et leur réponse remplace la copie. */
export const reseauMuet = (): boolean => Date.now() - coupeeLe < MUET_MS;

/** À appeler avant de créer Firebase Auth. Rend de quoi remettre le `fetch` du navigateur, la session restaurée. */
export function bornerLaRestauration(): () => void {
  const natif = window.fetch;
  let finie = false;
  const borne: typeof fetch = (entree, options) => {
    if (finie || typeof entree !== "string" || !RESTAURATION.test(entree)) return natif.call(window, entree, options);
    const court = reseauMuet();
    const signal = delaiMax(court ? DELAI_MUET_MS : DELAI_MS);
    return natif.call(window, entree, { ...options, signal }).then((res) => { noterCoupure(0); return res; }, (e: unknown) => {
      // Abandonnée sans réponse. Le délai court ne prouve rien de neuf : il ne prolonge pas les 10 s.
      if (signal.aborted && !court) noterCoupure(Date.now());
      throw e;
    });
  };
  window.fetch = borne;
  return () => {
    finie = true;
    if (window.fetch === borne) window.fetch = natif;
  };
}

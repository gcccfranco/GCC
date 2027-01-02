/** « Je joue » suit le compte dans GCC aussi (docs/spec-corrections-simulateur-31-12.md, n° 3). Dans GCC Louange,
 *  `synchroniser` recopie déjà tous les réglages ; GCC n'échange que le rôle, dans le même document. Le choix le plus
 *  récent l'emporte (`perf-role-le`) ; à dates égales ou sans date (réglé avant le 31/12/2026, ou rôle appliqué sans geste
 *  dans GCC Louange), chaque côté garde le sien jusqu'au prochain choix. */
import { ecrireCompte, lireCompte, premiersReglages, type Reglages } from "@/lib/performance/reglagesCompte";
import { EVENEMENT_ROLE } from "@/lib/performance/roleCompte";

const PRESET = "perf-role-preset", ASKED = "perf-role-asked", LE = "perf-role-le";
type Choix = { role: string; le: number };

/** « Aucun » s'est longtemps noté par la seule question répondue, sans rôle. */
const choix = (preset: string | null | undefined, asked: string | null | undefined, le: string | null | undefined): Choix | null =>
  preset || asked ? { role: preset || "aucun", le: Number(le) || 0 } : null;

/** Le choix de ce compte sur l'appareil ; jamais la clé sans suffixe, qui peut être celle d'un autre. */
function choixIci(uid: string): Choix | null {
  try { return choix(localStorage.getItem(`${PRESET}-${uid}`), localStorage.getItem(`${ASKED}-${uid}`), localStorage.getItem(`${LE}-${uid}`)); } catch { return null; }
}

async function echanger(uid: string, recu: () => void): Promise<void> {
  const compte = await lireCompte(uid);
  // Lu après la réponse : un choix fait pendant l'attente compte.
  const ici = choixIci(uid);
  const la = choix(compte?.[PRESET], compte?.[ASKED], compte?.[LE]);
  if (la && ici && la.le === ici.le) return;
  if (la && (!ici || la.le > ici.le)) {
    try {
      localStorage.setItem(`${PRESET}-${uid}`, la.role);
      localStorage.setItem(`${ASKED}-${uid}`, "1");
      localStorage.setItem(`${LE}-${uid}`, String(la.le));
    } catch { return; }
    recu();
  } else if (ici) {
    const role: Reglages = { [PRESET]: ici.role, [ASKED]: "1", [LE]: String(ici.le) };
    // Compte encore sans réglages : ceux de l'appareil partent avec le rôle (comme `noterSurCompte`).
    await ecrireCompte(uid, { ...(compte ?? premiersReglages(uid)), ...role });
  }
}

/** Un échange à la fois : un choix fait pendant un envoi part après lui. */
let file: Promise<void> = Promise.resolve();
/** L'échange du compte suivi ; absent hors de GCC ou sans compte. */
let relancer: (() => void) | null = null;
const RELECTURE_MS = 60_000;

/** Suit le rôle du compte tant que GCC est ouvert : au départ, à chaque choix, au retour dans l'app et au retour du
 *  réseau. Un échange en échec (hors ligne) se refait au suivant. Rend la fonction d'arrêt. */
export function suivreRole(uid: string, recu: () => void): () => void {
  let dernier = 0;
  const lancer = () => {
    dernier = Date.now();
    file = file.then(() => echanger(uid, recu)).catch(() => { dernier = 0; });
  };
  const revient = () => { if (document.visibilityState === "visible" && Date.now() - dernier > RELECTURE_MS) lancer(); };
  lancer();
  relancer = lancer;
  window.addEventListener(EVENEMENT_ROLE, lancer);
  window.addEventListener("online", lancer);
  document.addEventListener("visibilitychange", revient);
  return () => {
    if (relancer === lancer) relancer = null;
    window.removeEventListener(EVENEMENT_ROLE, lancer);
    window.removeEventListener("online", lancer);
    document.removeEventListener("visibilitychange", revient);
  };
}

/** Avant de poser la question du rôle : relit le compte (l'autre appareil a pu y répondre depuis), `ms` au plus. */
export const attendreRole = (ms: number): Promise<void> => {
  relancer?.();
  return Promise.race([file, new Promise<void>((r) => setTimeout(r, ms))]);
};

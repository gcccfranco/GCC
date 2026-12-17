/** Réglages du lecteur gardés sur le compte (docs/spec-app-musiciens.md, D19, § 4.3) : un seul module lit et écrit
 *  tous les réglages du mode louange dans `users/{uid}/reglages/louange` (un champ `valeurs`, texte JSON clé → valeur).
 *  Le `localStorage` reste le cache de chaque réglage (ouverture hors ligne, premier affichage) : chaque module de
 *  réglage continue d'y lire et d'y écrire, et ce module recopie les clés suivies dans les deux sens.
 *  C'est le seul point à changer quand la migration de la base (branche `database_migration`) sera fusionnée. */
import { authHeader, FS_BASE } from "@/lib/firebase/setlists";

/** Clés suivies, sans le suffixe de compte (`-<uid>`), relevées dans le code le 11/12/2026 (§ 7, T5). */
export const CLES_REGLAGES = [
  "perf-theme", "perf-sepia", "perf-couleur-icones", "accords-couleurs", "accords-notation", "disposition", "perf-font-scale",
  "perf-two-columns", "perf-demi-page", "perf-demi-page-part", "perf-hide-lyrics", "gcc.showPinyin", "partition-layout",
  "jianpu-sheet-pref", "perf-capos", "perf-personal-keys", "perf-role-preset", "perf-role-asked", "perf-idees-harmonie", "perf-accords-toucher",
  "perf-metronome", "perf-metro-decompte", "perf-metro-son", "perf-metro-volume", "perf-metro-entrainement",
  "annot-doigt-libre", "annot-barre-position", "perf-pages-marquees",
  // Dernier chant ouvert de l'app Musiciens (memoire.ts) : GCC le pose avant d'envoyer vers l'app installée (T9).
  "musiciens-dernier",
  // F2 n° 3 et 4 (17/12/2026) : la vue d'instrument déjà appliquée ; Accords, Transitions et Annotations retenus.
  "musiciens-vue", "musiciens-vue-planning", "perf-show-chords", "perf-show-transitions", "perf-show-annotations",
] as const;

export type Reglages = Record<string, string>;

/** Clés que leur module ne lit que suffixées du compte (`<clé>-<uid>`) : sur un appareil neuf (l'app Musiciens sur son
 *  sous-domaine), `appliquer` doit les poser suffixées, sinon le lecteur ne les voit pas. */
const PAR_COMPTE = new Set(["accords-couleurs", "accords-notation", "perf-idees-harmonie", "perf-accords-toucher", "partition-layout", "perf-couleur-icones", "perf-role-preset", "perf-role-asked",
  "musiciens-vue", "musiciens-vue-planning", "perf-show-chords", "perf-show-transitions", "perf-show-annotations"]);
/** Clés de F2 (17/12/2026), lues seulement suffixées : jamais reprises de la clé de l'appareil, qu'un autre compte a pu
 *  poser (relecture de F2). */
const SANS_REPLI = new Set(["musiciens-vue", "musiciens-vue-planning", "perf-show-chords", "perf-show-transitions", "perf-show-annotations"]);

/** Les valeurs de l'appareil pour ce compte : la clé suffixée `-<uid>` l'emporte sur la clé de l'appareil. */
export function instantane(uid: string): Reglages {
  const r: Reglages = {};
  try {
    for (const k of CLES_REGLAGES) {
      const v = localStorage.getItem(`${k}-${uid}`) ?? (SANS_REPLI.has(k) ? null : localStorage.getItem(k));
      if (v !== null) r[k] = v;
    }
  } catch { /* stockage indisponible */ }
  return r;
}

/** Recopie les valeurs du compte dans le cache de l'appareil (clé de l'appareil et clé du compte, là où elle existe). */
export function appliquer(uid: string, r: Reglages) {
  try {
    for (const [k, v] of Object.entries(r)) {
      if (!(CLES_REGLAGES as readonly string[]).includes(k)) continue;
      if (!SANS_REPLI.has(k)) localStorage.setItem(k, v);
      if (PAR_COMPTE.has(k) || localStorage.getItem(`${k}-${uid}`) !== null) localStorage.setItem(`${k}-${uid}`, v);
    }
  } catch { /* stockage indisponible */ }
}

const chemin = (uid: string) => `${FS_BASE}/users/${encodeURIComponent(uid)}/reglages/louange`;

/** Réglages du compte ; `null` : aucun document ; lève si la lecture échoue (réseau, règle). */
export async function lireCompte(uid: string): Promise<Reglages | null> {
  const res = await fetch(chemin(uid), { headers: await authHeader() });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`reglages : HTTP ${res.status}`);
  const doc = await res.json() as { fields?: { valeurs?: { stringValue?: string } } };
  try { return JSON.parse(doc.fields?.valeurs?.stringValue ?? "{}") as Reglages; } catch { return {}; }
}

export async function ecrireCompte(uid: string, r: Reglages): Promise<void> {
  const res = await fetch(chemin(uid), {
    method: "PATCH",
    keepalive: true, // la poussée au passage en arrière-plan survit à la fermeture de l'app
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ fields: { valeurs: { stringValue: JSON.stringify(r) }, majLe: { timestampValue: new Date().toISOString() } } }),
  });
  if (!res.ok) throw new Error(`reglages : HTTP ${res.status}`);
}

/** Pose une seule valeur sur le compte, sans toucher aux autres. Échec silencieux (hors ligne, règle). */
export async function noterSurCompte(uid: string, cle: (typeof CLES_REGLAGES)[number], valeur: string) {
  try { await ecrireCompte(uid, { ...((await lireCompte(uid)) ?? {}), [cle]: valeur }); } catch { /* rien de plus à faire */ }
}

const ENVOYES = "reglages-compte-envoyes";

/** Dernières valeurs du compte connues de cet appareil (lues ou envoyées), gardées d'un lancement à l'autre : ce qui
 *  en diffère a été réglé ici sans avoir pu partir (hors ligne, envoi en échec) et ne doit pas être écrasé. */
const CONNUES = "reglages-compte-connues";
function lireConnues(uid: string): Reglages | null {
  try {
    const r = JSON.parse(localStorage.getItem(`${CONNUES}-${uid}`) ?? "null");
    return r && typeof r === "object" ? r as Reglages : null;
  } catch { return null; }
}
function garderConnues(uid: string, r: Reglages) {
  try { localStorage.setItem(`${CONNUES}-${uid}`, JSON.stringify(r)); } catch { /* stockage indisponible */ }
}
/** Délai avant un nouvel essai après un envoi en échec (pas d'essai toutes les 3 s hors ligne). */
const REESSAI_MS = 30_000;

/** GCC (site principal), à la première ouverture qui suit T5 : envoie sur le compte les valeurs de l'appareil, si le
 *  compte n'en a pas encore. Une seule fois par compte et par appareil. */
export async function envoyerDepuisGcc(uid: string) {
  try { if (localStorage.getItem(`${ENVOYES}-${uid}`)) return; } catch { return; }
  try {
    if ((await lireCompte(uid)) === null) await ecrireCompte(uid, instantane(uid));
    localStorage.setItem(`${ENVOYES}-${uid}`, "1");
  } catch { /* hors ligne : on réessaiera à la prochaine ouverture */ }
}

/** App Musiciens : lit le compte (il l'emporte sur l'appareil) puis renvoie chaque changement. Rend la fonction d'arrêt.
 *  `pret` est appelé une fois les valeurs du compte posées dans le cache (ou après l'échec de la lecture). */
export function synchroniser(uid: string, pret: () => void): () => void {
  let arrete = false;
  // Dernières valeurs connues du compte (lues ou envoyées) : seules les clés qui en diffèrent partent, posées sur le
  // compte relu, pour ne pas écraser ce qu'un autre appareil a réglé entre-temps (le dernier qui écrit une clé gagne).
  // Elle n'avance qu'après un envoi réussi : un envoi en échec repart au prochain passage.
  const depart = instantane(uid);
  let base: Reglages = lireConnues(uid) ?? depart;
  let enEnvoi = false;
  let pasAvant = 0;
  let minuterie: ReturnType<typeof setInterval> | undefined;
  const pousser = (maintenant = false) => {
    if (arrete || enEnvoi || (!maintenant && Date.now() < pasAvant)) return;
    const r = instantane(uid);
    const change = Object.fromEntries(Object.entries(r).filter(([k, v]) => base[k] !== v));
    if (!Object.keys(change).length) return;
    enEnvoi = true;
    void lireCompte(uid).then((c) => ecrireCompte(uid, { ...(c ?? {}), ...change }))
      .then(() => { base = { ...base, ...change }; garderConnues(uid, base); pasAvant = 0; })
      // Échec (hors ligne, règle) : nouvel essai dans 30 s au plus tôt, ou au passage en arrière-plan.
      .catch(() => { pasAvant = Date.now() + REESSAI_MS; })
      .finally(() => { enEnvoi = false; });
  };
  const cache = () => { if (document.visibilityState === "hidden") pousser(true); };
  void lireCompte(uid)
    .then((r) => {
      if (arrete) return;
      if (!r) { base = {}; return; } // compte sans réglages : l'appareil les donne (premier passage de la minuterie)
      // Le compte l'emporte, sauf sur ce que cet appareil a réglé sans avoir pu l'envoyer : depuis les dernières
      // valeurs connues (lancement précédent hors ligne) ou depuis ce lancement (compte lu après les 4 s d'attente).
      const ici = instantane(uid);
      const enAttente = new Set(Object.keys(ici).filter((k) => ici[k] !== base[k]));
      appliquer(uid, Object.fromEntries(Object.entries(r).filter(([k]) => !enAttente.has(k))));
      // La base : l'appareil une fois le compte posé ; pour une clé en attente, la valeur du compte (elle diffère
      // de l'appareil, donc elle partira).
      base = instantane(uid);
      for (const k of enAttente) { if (r[k] === undefined) delete base[k]; else base[k] = r[k]; }
      garderConnues(uid, base);
    })
    // Lecture en échec : l'appareil sert ; seul ce qui diffère des dernières valeurs connues du compte partira.
    .catch(() => {})
    .finally(() => {
      if (arrete) return;
      pret();
      pousser(true);
      minuterie = setInterval(pousser, 3000);
      document.addEventListener("visibilitychange", cache);
    });
  return () => {
    if (minuterie) pousser(true); // dernier changement, à la sortie
    arrete = true;
    clearInterval(minuterie);
    document.removeEventListener("visibilitychange", cache);
  };
}

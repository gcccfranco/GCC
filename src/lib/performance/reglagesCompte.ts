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
  "jianpu-sheet-pref", "perf-capos", "perf-personal-keys", "perf-role-preset", "perf-role-asked", "perf-idees-harmonie",
  "perf-metronome", "perf-metro-decompte", "perf-metro-son", "perf-metro-volume", "perf-metro-entrainement",
  "annot-doigt-libre", "annot-barre-position", "perf-pages-marquees",
  // Dernier chant ouvert de l'app Musiciens (memoire.ts) : GCC le pose avant d'envoyer vers l'app installée (T9).
  "musiciens-dernier",
] as const;

export type Reglages = Record<string, string>;

/** Clés que leur module ne lit que suffixées du compte (`<clé>-<uid>`) : sur un appareil neuf (l'app Musiciens sur son
 *  sous-domaine), `appliquer` doit les poser suffixées, sinon le lecteur ne les voit pas. */
const PAR_COMPTE = new Set(["accords-couleurs", "accords-notation", "perf-idees-harmonie", "partition-layout", "perf-couleur-icones", "perf-role-preset", "perf-role-asked"]);

/** Les valeurs de l'appareil pour ce compte : la clé suffixée `-<uid>` l'emporte sur la clé de l'appareil. */
export function instantane(uid: string): Reglages {
  const r: Reglages = {};
  try {
    for (const k of CLES_REGLAGES) {
      const v = localStorage.getItem(`${k}-${uid}`) ?? localStorage.getItem(k);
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
      localStorage.setItem(k, v);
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
  let base: Reglages = {};
  let minuterie: ReturnType<typeof setInterval> | undefined;
  const pousser = () => {
    if (arrete) return;
    const r = instantane(uid);
    const change = Object.fromEntries(Object.entries(r).filter(([k, v]) => base[k] !== v));
    if (!Object.keys(change).length) return;
    base = r;
    // Échec (hors ligne, règle) : pas de nouvel essai en boucle ; le prochain changement repartira.
    void lireCompte(uid).then((c) => ecrireCompte(uid, { ...(c ?? {}), ...change })).catch(() => {});
  };
  const cache = () => { if (document.visibilityState === "hidden") pousser(); };
  void lireCompte(uid)
    .then((r) => {
      if (arrete) return;
      if (r) { appliquer(uid, r); base = instantane(uid); }
      else pousser(); // compte sans réglages : l'appareil les donne
    })
    // Lecture en échec : l'appareil sert, et son état ne part pas sur le compte (il écraserait celui d'un autre appareil).
    .catch(() => { base = instantane(uid); })
    .finally(() => {
      if (arrete) return;
      pret();
      minuterie = setInterval(pousser, 3000);
      document.addEventListener("visibilitychange", cache);
    });
  return () => {
    if (minuterie) pousser(); // dernier changement, à la sortie
    arrete = true;
    clearInterval(minuterie);
    document.removeEventListener("visibilitychange", cache);
  };
}

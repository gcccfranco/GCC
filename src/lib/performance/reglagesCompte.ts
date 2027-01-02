/** Réglages du lecteur gardés sur le compte (docs/spec-app-musiciens.md, D19, § 4.3) : un seul module lit et écrit
 *  tous les réglages du mode louange dans `users/{uid}/reglages/louange` (un champ `valeurs`, texte JSON clé → valeur).
 *  Le `localStorage` reste le cache de chaque réglage (ouverture hors ligne, premier affichage) : chaque module de
 *  réglage continue d'y lire et d'y écrire, et ce module recopie les clés suivies dans les deux sens.
 *  C'est le seul point à changer quand la migration de la base (branche `database_migration`) sera fusionnée. */
import { delaiMax } from "@/lib/delaiMax";
import { authHeader, DELAI_LECTURE_MS, FS_BASE, withTimeout } from "@/lib/firebase/setlists";
import { porteurMarque } from "@/lib/performance/roleCompte";

/** Clés suivies, sans le suffixe de compte (`-<uid>`), relevées dans le code le 11/12/2026 (§ 7, T5). */
export const CLES_REGLAGES = [
  "perf-theme", "perf-sepia", "perf-couleur-icones", "accords-couleurs", "accords-notation", "disposition", "perf-font-scale",
  "perf-two-columns", "perf-demi-page", "perf-demi-page-part", "perf-hide-lyrics", "gcc.showPinyin", "partition-layout",
  "jianpu-sheet-pref", "perf-capos", "perf-personal-keys", "perf-role-preset", "perf-role-asked", "perf-role-le", "perf-idees-harmonie", "perf-accords-toucher",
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
  "musiciens-vue", "musiciens-vue-planning", "perf-show-chords", "perf-show-transitions", "perf-show-annotations", "perf-role-le"]);
/** Clés de F2 (17/12/2026), lues seulement suffixées : jamais reprises de la clé de l'appareil, qu'un autre compte a pu
 *  poser (relecture de F2). */
const SANS_REPLI = new Set(["perf-role-le", "musiciens-vue", "musiciens-vue-planning", "perf-show-chords", "perf-show-transitions", "perf-show-annotations"]);

/** Les valeurs de l'appareil pour ce compte : la clé suffixée `-<uid>` l'emporte sur la clé de l'appareil. */
export function instantane(uid: string): Reglages {
  const r: Reglages = {};
  // Le rôle de l'appareil revient au premier compte seulement (roleCompte.ts), pas aux suivants.
  const roleDAutrui = ![null, uid].includes(porteurMarque());
  try {
    for (const k of CLES_REGLAGES) {
      const v = localStorage.getItem(`${k}-${uid}`) ?? (SANS_REPLI.has(k) || (roleDAutrui && CLES_ROLE.includes(k)) ? null : localStorage.getItem(k));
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

/** Réglages du compte ; `null` : aucun document ; lève si la lecture échoue (réseau, règle, pas de réponse). */
export async function lireCompte(uid: string): Promise<Reglages | null> {
  const res = await fetch(chemin(uid), { headers: await withTimeout(authHeader(), DELAI_LECTURE_MS, "Délai dépassé (jeton)"), signal: delaiMax(DELAI_LECTURE_MS) });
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

/** Pose une seule valeur sur le compte, sans toucher aux autres ; rend faux si l'écriture a échoué (hors ligne, règle).
 *  Compte encore sans réglages : ceux de l'appareil partent avec elle, sinon `envoyerDepuisGcc` croirait que c'est fait. */
export async function noterSurCompte(uid: string, cle: (typeof CLES_REGLAGES)[number], valeur: string): Promise<boolean> {
  try { await ecrireCompte(uid, { ...((await lireCompte(uid)) ?? premiersReglages(uid)), [cle]: valeur }); return true; } catch { return false; }
}

/** Réglages rangés par chant (« capo », tonalité, pages marquées) : réunis chant par chant, deux appareils ne s'effacent pas. */
const TABLES = new Set(["perf-capos", "perf-personal-keys", "perf-pages-marquees"]);
type Table = Record<string, unknown>;
const table = (v: unknown): Table | null => (v && typeof v === "object" && !Array.isArray(v) ? v as Table : null);
/** Ce qui a changé de `avant` à `apres`, reposé sur `cible`. */
function reunir(avant: Table, apres: Table, cible: Table): Table {
  const r = { ...cible };
  for (const k of new Set([...Object.keys(avant), ...Object.keys(apres)])) {
    if (JSON.stringify(avant[k]) === JSON.stringify(apres[k])) continue;
    const [a, b, c] = [table(avant[k]), table(apres[k]), table(cible[k])];
    const v = b && (a || c) ? reunir(a ?? {}, b, c ?? {}) : apres[k];
    if (v === undefined) delete r[k]; else r[k] = v;
  }
  return r;
}
/** La valeur d'une clé une fois le changement `avant` → `apres` reposé sur `cible` : entière, sauf pour une table. */
function reposer(cle: string, avant: string | undefined, apres: string, cible: string | undefined): string {
  if (!TABLES.has(cle)) return apres;
  const lire = (s: string | undefined) => { try { return table(JSON.parse(s ?? "{}")) ?? {}; } catch { return {}; } };
  return JSON.stringify(reunir(lire(avant), lire(apres), lire(cible)));
}

/** « Je joue » : ces clés vont ensemble, et le choix le plus récent l'emporte (31/12/2026) ; un appareil resté hors ligne
 *  ne remet pas son ancien rôle par-dessus un rôle choisi depuis ailleurs. */
const CLES_ROLE = ["perf-role-preset", "perf-role-asked", "perf-role-le"];
const rolePlusRecent = (compte: Reglages | null, ici: Reglages) => Number(compte?.["perf-role-le"] ?? 0) > Number(ici["perf-role-le"] ?? 0);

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
/** Dernier compte dont les réglages ont été posés sur cet appareil : les clés sans suffixe sont les siennes. */
const DERNIER_COMPTE = "reglages-compte-dernier";
/** Un autre compte s'est servi de l'appareil depuis (marque absente, avant le 30/12/2026 : dès qu'un autre compte y est connu). */
function autreCompte(uid: string): boolean {
  try {
    const dernier = localStorage.getItem(DERNIER_COMPTE);
    if (dernier !== null) return dernier !== uid;
    return Object.keys(localStorage).some((k) => k.startsWith(`${CONNUES}-`) && k !== `${CONNUES}-${uid}`);
  } catch { return false; }
}
/** Ce que l'appareil donne à un compte encore sans réglages : rien de ce qu'un autre compte y a laissé (clés sans suffixe). */
export function premiersReglages(uid: string): Reglages {
  const r = instantane(uid);
  if (!autreCompte(uid)) return r;
  return Object.fromEntries(Object.entries(r).filter(([k]) => localStorage.getItem(`${k}-${uid}`) !== null));
}
/** Retire les réglages sans suffixe de l'autre compte : son compte les a déjà.
 *  shortcut: un réglage qu'il a fait hors ligne juste avant de se déconnecter part avec eux, à reprendre si on s'en plaint. */
function oublierAutreCompte() {
  try { for (const k of CLES_REGLAGES) localStorage.removeItem(k); } catch { /* stockage indisponible */ }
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
  // Appareil laissé par un autre compte : ses réglages ne sont pas des changements de celui-ci.
  const autre = autreCompte(uid);
  let base: Reglages = (autre ? null : lireConnues(uid)) ?? depart;
  let enEnvoi = false;
  let pasAvant = 0;
  let minuterie: ReturnType<typeof setInterval> | undefined;
  const pousser = (maintenant = false) => {
    if (arrete || enEnvoi || (!maintenant && Date.now() < pasAvant)) return;
    const r = instantane(uid);
    const change = Object.fromEntries(Object.entries(r).filter(([k, v]) => base[k] !== v));
    if (!Object.keys(change).length) return;
    enEnvoi = true;
    void lireCompte(uid).then(async (c) => {
      if (c && CLES_ROLE.some((k) => k in change) && rolePlusRecent(c, r)) {
        const role = Object.fromEntries(CLES_ROLE.filter((k) => c[k] !== undefined).map((k) => [k, c[k]]));
        appliquer(uid, role);
        base = { ...base, ...role };
        for (const k of CLES_ROLE) delete change[k];
      }
      const pose = Object.fromEntries(Object.entries(change).map(([k, v]) => [k, reposer(k, base[k], v, c?.[k])]));
      await ecrireCompte(uid, { ...(c ?? {}), ...pose });
      // Une table revient avec les chants réglés sur l'autre appareil, sous ce qui a été réglé ici pendant l'envoi.
      const ici = instantane(uid);
      appliquer(uid, Object.fromEntries(Object.keys(pose).filter((k) => TABLES.has(k)).map((k) => [k, reposer(k, change[k], ici[k] ?? "{}", pose[k])])));
      base = { ...base, ...pose };
      garderConnues(uid, base);
      pasAvant = 0;
    })
      // Échec (hors ligne, règle) : nouvel essai dans 30 s au plus tôt, ou au passage en arrière-plan.
      .catch(() => { pasAvant = Date.now() + REESSAI_MS; })
      .finally(() => { enEnvoi = false; });
  };
  const cache = () => { if (document.visibilityState === "hidden") pousser(true); };
  void lireCompte(uid)
    .then((r) => {
      if (arrete) return;
      if (autre) { oublierAutreCompte(); base = instantane(uid); }
      try { localStorage.setItem(DERNIER_COMPTE, uid); } catch { /* stockage indisponible */ }
      if (!r) { base = {}; return; } // compte sans réglages : l'appareil les donne (premier passage de la minuterie)
      // Le compte l'emporte, sauf sur ce que cet appareil a réglé sans avoir pu l'envoyer : depuis les dernières
      // valeurs connues (lancement précédent hors ligne) ou depuis ce lancement (compte lu après les 4 s d'attente).
      const ici = instantane(uid);
      const enAttente = new Set(Object.keys(ici).filter((k) => ici[k] !== base[k] && !(CLES_ROLE.includes(k) && rolePlusRecent(r, ici))));
      appliquer(uid, Object.fromEntries(Object.entries(r).flatMap(([k, v]) => (
        !enAttente.has(k) ? [[k, v]] : TABLES.has(k) ? [[k, reposer(k, base[k], ici[k], v)]] : []))));
      // La base : l'appareil une fois le compte posé ; pour une clé en attente, la valeur du compte (elle diffère
      // de l'appareil, donc elle partira).
      base = instantane(uid);
      for (const k of enAttente) { if (r[k] === undefined) delete base[k]; else base[k] = r[k]; }
      garderConnues(uid, base);
    })
    // Lecture en échec : l'appareil sert ; seul ce qui diffère des dernières valeurs connues du compte partira.
    // Appareil laissé par un autre compte : les siens s'en vont aussi, et l'appareil devient celui de ce compte. Sinon ce
    // qu'il règle hors ligne partirait sur le compte de l'autre à son retour.
    .catch(() => {
      if (arrete || !autre) return;
      const connues = lireConnues(uid) ?? {};
      oublierAutreCompte();
      appliquer(uid, connues);
      base = instantane(uid);
      try { localStorage.setItem(DERNIER_COMPTE, uid); } catch { /* stockage indisponible */ }
    })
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

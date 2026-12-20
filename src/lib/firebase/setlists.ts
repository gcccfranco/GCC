<<<<<<< HEAD
import { delaiMax } from "@/lib/delaiMax";
import { auth } from "@/lib/firebase/config";
=======
import { auth, FIREBASE_PROJECT_ID } from "@/lib/firebase/config";
>>>>>>> 45ebfbdb (feat: add Docker support and Firebase configuration for GCCLouange application)
import { SERVICE_LIEUX } from "@/types/user";
import { BACK_OFFICE } from "@/lib/backOffice";
import type { FSSetlist } from "@/types/setList";
import { effacerCopie, lireCopie } from "@/lib/setlist/copieHorsLigne";
import type { SetlistVersions } from "@/types/setlistVersions";

// ─── Categories ───────────────────────────────────────────────────────────────

// Catégories à accès restreint = les lieux de service (source unique : SERVICE_LIEUX).
export const RESTRICTED_CATEGORIES = SERVICE_LIEUX;

export const FREE_CATEGORIES = [
  "Groupe Paix",
  "Groupe Fidélité",
  "Groupe Bonté",
  "中班",
  "大班",
  "高班",
] as const;

export const ALL_CATEGORIES = [...RESTRICTED_CATEGORIES, ...FREE_CATEGORIES];

/** Catégories des setlists de fête (docs/spec-chants-fetes.md, décision 32). Hors de `ALL_CATEGORIES` :
 *  on ne crée jamais une setlist de fête depuis « Nouvelle setlist », et les écrans qui parcourent
 *  `ALL_CATEGORIES` (statistiques, prochaines setlists, profil) ne changent pas. */
export const FETE_CATEGORIES = ["Noël", "Pâques"] as const;

// ─── Firestore REST helpers for collections not yet migrated ──────────────────

export const FS_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

export async function authHeader(): Promise<Record<string, string>> {
  if (!auth.currentUser) return {};
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

/** Une requête structurée (`:runQuery`) sous `parent` (« » = racine) : les documents rendus, dans l'ordre de la
 *  réponse. `null` = la requête a échoué (réponse en erreur) ; à l'appelant de choisir `[]`, `null` ou de lever. */
export async function lireRequete(parent: string, structuredQuery: Record<string, unknown>): Promise<RawDoc[] | null> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}${parent ? `/${parent}` : ""}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ structuredQuery }),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  return rows.filter((r) => r.document).map((r) => r.document!);
}

// ─── Value conversion: JS → Firestore REST ────────────────────────────────────

function toFsValue(v: unknown): unknown {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === "object") {
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(v as Record<string, unknown>).map(([k, val]) => [k, toFsValue(val)])
        ),
      },
    };
  }
  return { nullValue: null };
}

export function toFsFields(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsValue(v)]));
}

// ─── Value conversion: Firestore REST → JS ────────────────────────────────────

export function fromFsValue(v: unknown): unknown {
  if (typeof v !== "object" || v === null) return null;
  const val = v as Record<string, unknown>;
  if ("nullValue" in val) return null;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return parseInt(val.integerValue as string, 10);
  if ("doubleValue" in val) return val.doubleValue;
  if ("stringValue" in val) return val.stringValue;
  if ("timestampValue" in val) {
    return new Date(val.timestampValue as string);
  }
  if ("arrayValue" in val) {
    const arr = val.arrayValue as { values?: unknown[] };
    return (arr.values ?? []).map(fromFsValue);
  }
  if ("mapValue" in val) {
    const map = val.mapValue as { fields?: Record<string, unknown> };
    return Object.fromEntries(
      Object.entries(map.fields ?? {}).map(([k, v2]) => [k, fromFsValue(v2)])
    );
  }
  return null;
}

export type RawDoc = { name: string; fields: Record<string, unknown>; createTime?: string };

export async function checkRest(res: Response): Promise<void> {
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(
      (json as { error?: { message?: string } }).error?.message ??
        `Erreur Firestore (HTTP ${res.status})`
    );
  }
}

const API_SETLISTS = "/api_test/setlists";

export async function fetchSetlistsApi(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  for (const [name, value] of Object.entries(await authHeader())) headers.set(name, value);
  return fetch(`${API_SETLISTS}${path}`, { ...init, headers });
}

export async function checkSetlistsApi(res: Response): Promise<void> {
  if (!res.ok) {
    const payload = await res.json().catch(() => null) as { error?: unknown } | null;
    throw new Error(
      typeof payload?.error === "string" ? payload.error : `Erreur API setlists (HTTP ${res.status})`,
    );
  }
}

function dateApiValue(value: unknown): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new Error("Date de setlist invalide reçue de l'API");
  return date;
}

function fromApiSetlist(value: unknown): FSSetlist {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Setlist invalide reçue de l'API");
  }
  const data = value as Record<string, unknown>;
  if (typeof data.id !== "string" || !Array.isArray(data.items)) {
    throw new Error("Setlist incomplète reçue de l'API");
  }
  return {
    ...data,
    id: data.id,
    createdAt: dateApiValue(data.createdAt),
    ...(data.updatedAt != null ? { updatedAt: dateApiValue(data.updatedAt) ?? undefined } : {}),
  } as FSSetlist;
}

async function setlistsFromApi(res: Response): Promise<FSSetlist[]> {
  const payload: unknown = await res.json();
  if (!Array.isArray(payload)) throw new Error("Liste de setlists invalide reçue de l'API");
  return payload.map(fromApiSetlist);
}

const CLIENT_SETLIST_FIELDS = [
  "title", "leader", "category", "date", "language", "notes", "moment", "items", "isDraft",
  "isPrivate", "editeurs", "rolesPartage",
] as const;

function setlistClientFields(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(CLIENT_SETLIST_FIELDS.flatMap((field) =>
    Object.prototype.hasOwnProperty.call(data, field) ? [[field, data[field]]] : [],
  ));
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

/** Sans l'interrupteur du back-office, une setlist de fête n'existe pas : local et en ligne partagent le même
 *  Firestore (docs/spec-chants-fetes.md, CF24). Un seul endroit pour toutes les lectures. */
const sansFetes = (s: FSSetlist): boolean => BACK_OFFICE || !s.fete;

/** Une setlist à la corbeille (`supprimeeLe`) n'apparaît dans aucune lecture ordinaire (SC2.2). */
const horsCorbeille = (s: FSSetlist): boolean => !s.supprimeeLe;

// ─── CRUD ─────────────────────────────────────────────────────────────────────

// En mémoire : la promesse, 60 s, propre au compte (uid courant), jamais pour un échec ; vidée par toute
// écriture de ce module. Pas de borne par date : les appelants (historique, statistiques, catalogue)
// lisent toute la liste.
const CACHE_SETLISTS_MS = 60_000;
let cacheSetlists: { uid: string | null; at: number; promesse: Promise<FSSetlist[] | null> } | null = null;

function viderCacheSetlists(): void {
  cacheSetlists = null;
}

async function lireSetlists(): Promise<FSSetlist[] | null> {
  const res = await fetchSetlistsApi("");
  if (!res.ok) return null;
  return (await setlistsFromApi(res))
    .filter((s) => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

export async function getSetlists(strict = false): Promise<FSSetlist[]> {
  const uid = auth.currentUser?.uid ?? null;
  const c = cacheSetlists;
  if (c && c.uid === uid && Date.now() - c.at < CACHE_SETLISTS_MS) {
    const memoire = await c.promesse;
    if (!memoire && strict) throw new Error("lecture des setlists impossible");
    return memoire ? [...memoire] : [];
  }
  const entree = { uid, at: Date.now(), promesse: lireSetlists() };
  cacheSetlists = entree;
  const clear = () => { if (cacheSetlists === entree) cacheSetlists = null; };
  try {
    const liste = await entree.promesse;
    if (!liste) { clear(); if (strict) throw new Error("lecture des setlists impossible"); return []; }
    return [...liste]; // une copie par appelant : un tri sur place ne touche pas les autres
  } catch (e) {
    clear();
    throw e;
  }
}

/** Setlists datées de `today` (AAAA-MM-JJ) ou après, par date, `max` au plus : la lecture
 *  bornée des « Prochaines setlists » de Chants (lot U5, docs/spec-deux-volets.md, Q17).
 *  Un seul champ, donc un index simple. Rien n'est filtré ici : brouillons, privées et
 *  visibilité se trient côté client (`upcomingSetlists`). Hors ligne : rien.
 *  `strict` : un refus (jeton expiré, règle) lève au lieu de rendre `[]` — « Pour quel
 *  service ? » (lot U5 bis) ne doit pas re-proposer un service déjà préparé. */
export async function getSetlistsFrom(today: string, max = 30, { strict = false } = {}): Promise<FSSetlist[]> {
  const query = new URLSearchParams({ from: today, max: String(max) });
  const res = await fetchSetlistsApi(`?${query}`);
  if (!res.ok) {
    if (strict) await checkSetlistsApi(res);
    return [];
  }
  return (await setlistsFromApi(res)).filter((s) => sansFetes(s) && horsCorbeille(s));
}

/** Setlists datées de `depuis` (« AAAA-MM-JJ ») ou après, ni privées ni brouillons : celles du
 *  tableau de bord du Back-Office (lot U6). Filtre mono-champ, pas d'index composite. Contrairement
 *  à `getSetlists`, lève si la lecture échoue : un widget dit alors « Lecture impossible »,
 *  jamais « Pas de setlist ». */
export async function getSetlistsDepuis(depuis: string): Promise<FSSetlist[]> {
  const res = await fetchSetlistsApi(`?${new URLSearchParams({ depuis })}`);
  await checkSetlistsApi(res);
  return (await setlistsFromApi(res))
    .filter((s) => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

/** Setlists récentes pour le badge de notifications (cloche). Deux requêtes
 *  mono-champ fusionnées : `createdAt` (toutes les setlists) capte les créations,
 *  `updatedAt` (présent seulement sur les setlists éditées) capte les mises à
 *  jour. Si `sinceMs > 0`, ne lit que ce qui est postérieur (incrémental →
 *  ~0 lecture quand rien de neuf). Chaque requête est mono-champ → pas d'index
 *  composite requis. */
export async function getSetlistsSince(sinceMs: number, max: number): Promise<FSSetlist[]> {
  const query = new URLSearchParams({ since: String(sinceMs), max: String(max) });
  const res = await fetchSetlistsApi(`?${query}`);
  if (!res.ok) return [];
  return (await setlistsFromApi(res)).filter((s) => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

/** Les setlists dont `uid` est de l'équipe (`editeurs`), brouillons écartés. Refiltrée par
 *  l'appelant : la requête n'est pas crue sur parole. */
export async function getSetlistsPartagees(uid: string): Promise<FSSetlist[]> {
  const res = await fetchSetlistsApi("/partagees");
  if (!res.ok) return [];
  return (await setlistsFromApi(res))
    .filter((s) => !s.isDraft && !!s.editeurs?.includes(uid) && sansFetes(s) && horsCorbeille(s));
}

/** Les setlists d'une édition de fête (`fete.programme`), brouillons écartés, refiltrées côté client
 *  (la requête n'est pas crue sur parole). Sans l'interrupteur du back-office : rien (CF24). */
export async function getSetlistsDeFete(programme: string): Promise<FSSetlist[]> {
  if (!BACK_OFFICE) return [];
  const res = await fetchSetlistsApi(`?${new URLSearchParams({ fete: programme })}`);
  if (!res.ok) return [];
  return (await setlistsFromApi(res))
    .filter((s) => !s.isDraft && s.fete?.programme === programme && horsCorbeille(s));
}

export async function getMySetlists(uid: string, strict = false): Promise<FSSetlist[]> {
  const res = await fetchSetlistsApi("/mine");
  if (!res.ok) {
    if (strict) await checkSetlistsApi(res);
    return [];
  }
  return (await setlistsFromApi(res))
    .filter((s) => s.ownerId === uid && s.isPrivate === true && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

/** Échec de lecture dû au réseau (fetch qui lève, réponse 5xx, délai dépassé) : le seul cas où la copie hors ligne sert. */
class ErreurReseau extends Error {}

/** Délai d'une lecture de setlist : au-delà, c'est une ErreurReseau (un réseau qui traîne ne bloque plus la page). */
const DELAI_LECTURE_MS = 10_000;

export async function getSetlist(id: string): Promise<FSSetlist | null> {
  let res: Response;
  try {
    const headers = await withTimeout(authHeader(), DELAI_LECTURE_MS, "Délai dépassé (jeton)");
    res = await fetch(`${API_SETLISTS}/${encodeURIComponent(id)}`, { headers, signal: delaiMax(DELAI_LECTURE_MS) });
  } catch (e) {
    throw new ErreurReseau(e instanceof Error ? e.message : "réseau");
  }
  // 404/403 = inexistante ou inaccessible → null. Toute erreur réseau/5xx est
  // levée pour que l'appelant puisse proposer de réessayer au lieu d'afficher « introuvable ».
  if (res.status === 404 || res.status === 403) return null;
  if (res.status >= 500) throw new ErreurReseau(`Erreur API setlists (HTTP ${res.status})`);
  await checkSetlistsApi(res);
  const setlist = fromApiSetlist(await res.json());
  return sansFetes(setlist) && horsCorbeille(setlist) ? setlist : null;
}

/** Lecture de la page d'une setlist (D1, décision C2) : si la lecture échoue par le réseau, sert la copie
 *  locale (`copieLueLe` = date de sa lecture). Setlist introuvable ou refusée : la copie est effacée, jamais
 *  servie. La copie ne s'écrit pas ici : c'est la page qui la garde, une fois l'accès établi (canSeeSetlist). */
export async function getSetlistOuCopie(id: string): Promise<{
  setlist: FSSetlist | null;
  copieLueLe: number | null;
  /** Versions perso gardées avec la copie (null quand la setlist vient d'être lue en ligne). */
  copieVersions: Record<string, SetlistVersions> | null;
}> {
  try {
    const setlist = await getSetlist(id);
    if (!setlist) void effacerCopie(id);
    return { setlist, copieLueLe: null, copieVersions: null };
  } catch (e) {
    if (e instanceof ErreurReseau) {
      const copie = await lireCopieDuCompte(id);
      if (copie) return { setlist: copie.setlist, copieLueLe: copie.lueLe, copieVersions: copie.versions };
    }
    throw e;
  }
}

/** La copie de cette setlist si elle a été lue par le compte connecté (le SDK a déjà restauré la session, le profil
 *  n'est pas attendu) ; la copie d'un autre compte est effacée. */
export async function lireCopieDuCompte(id: string) {
  await auth.authStateReady().catch(() => {});
  return lireCopie(id, auth.currentUser?.uid);
}

export async function createSetlist(
  data: Omit<FSSetlist, "id" | "createdAt">
): Promise<string> {
  const res = await withTimeout(
    fetchSetlistsApi("", {
      method: "POST",
      body: JSON.stringify(setlistClientFields(data as Record<string, unknown>)),
      signal: delaiMax(20_000),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie.",
  );

  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkSetlistsApi(res);
  const result = await res.json() as { id?: unknown };
  if (typeof result.id !== "string") throw new Error("L'API n'a pas renvoyé l'identifiant de la setlist");
  return result.id;
}

export async function updateSetlist(
  id: string,
  data: Partial<Omit<FSSetlist, "id" | "createdAt">>
): Promise<void> {
<<<<<<< HEAD
  const headers = await authHeader();
  const fields = {
    ...toFsFields(data as Record<string, unknown>),
    updatedAt: { timestampValue: new Date().toISOString() },
    majLe: { timestampValue: new Date().toISOString() },
  };
<<<<<<< HEAD
  const docName = `projects/gcclouange/databases/(default)/documents/setlists/${id}`;
  const mask = [...Object.keys(data), "updatedAt", "majLe"]
=======
  const docName = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/setlists/${id}`;
  const mask = [...Object.keys(data), "updatedAt"]
>>>>>>> 45ebfbdb (feat: add Docker support and Firebase configuration for GCCLouange application)
    .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
    .join("&");
=======
>>>>>>> df5223d5 (Ton message de commit)
  const res = await withTimeout(
    fetchSetlistsApi(`/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(setlistClientFields(data as Record<string, unknown>)),
      signal: delaiMax(20_000),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie.",
  );

  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkSetlistsApi(res);
}

/** Met une setlist à la corbeille (SC2.1) : deux champs, pas de `updatedAt` (la setlist n'a pas été
 *  modifiée, et la cloche ne doit pas la signaler). Se défait par `restaurerSetlist`. */
export async function mettreALaCorbeille(id: string, uid: string): Promise<void> {
  void uid;
  const res = await withTimeout(
    fetchSetlistsApi(`/${encodeURIComponent(id)}/corbeille`, {
      method: "POST",
      signal: delaiMax(20_000),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie.",
  );
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkSetlistsApi(res);
}

/** Comme `deleteSetlists` : séquentiel, continue après un échec, rend les réussies et les ratées. */
export async function mettreALaCorbeilleGroupe(ids: string[], uid: string): Promise<{ ok: string[]; ko: string[] }> {
  const ok: string[] = [];
  const ko: string[] = [];
  for (const id of ids) {
    try {
      await mettreALaCorbeille(id, uid);
      ok.push(id);
    } catch {
      ko.push(id);
    }
  }
  return { ok, ko };
}

/** Sort une setlist de la corbeille (SC2.4) : le masque nomme les deux champs, le corps n'en porte
 *  aucun, Firestore les retire ; seul `majLe` est écrit. */
export async function restaurerSetlist(id: string): Promise<void> {
  const res = await withTimeout(
    fetchSetlistsApi(`/${encodeURIComponent(id)}/corbeille`, {
      method: "DELETE",
      signal: delaiMax(20_000),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie.",
  );
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkSetlistsApi(res);
}

/** Les setlists à la corbeille, la plus récemment supprimée d'abord. Même requête que `getSetlists` ;
 *  l'appelant garde celles que la personne pourrait supprimer. */
export async function getCorbeille(): Promise<FSSetlist[]> {
  const res = await fetchSetlistsApi("/corbeille");
  if (!res.ok) return [];
  return (await setlistsFromApi(res))
    .filter((s) => !!s.supprimeeLe && !s.isDraft && sansFetes(s))
    .sort((a, b) => (b.supprimeeLe ?? "").localeCompare(a.supprimeeLe ?? ""));
}

export async function deleteSetlist(id: string): Promise<void> {
  const res = await fetchSetlistsApi(`/${encodeURIComponent(id)}`, { method: "DELETE" });
  // Sans ce contrôle, un refus des règles (403) se résolvait comme une
  // réussite : la fiche redirigeait vers une liste où la setlist était encore
  // là (docs/spec-suppression-groupee.md, R2).
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkSetlistsApi(res);
}

/** Supprime plusieurs setlists l'une après l'autre, et **continue après un
 *  échec** : une suppression Firestore ne s'annule pas, seule la réussite
 *  partielle est honnête (docs/spec-suppression-groupee.md, R2). Séquentiel
 *  pour garder l'ordre de la liste et ne pas lancer dix DELETE d'un coup. */
export async function deleteSetlists(ids: string[]): Promise<{ ok: string[]; ko: string[] }> {
  const ok: string[] = [];
  const ko: string[] = [];
  for (const id of ids) {
    try {
      await deleteSetlist(id);
      ok.push(id);
    } catch {
      ko.push(id);
    }
  }
  return { ok, ko };
}

/** Duplique une setlist en copie privée appartenant au duplicateur.
 *  Il peut ensuite la republier via l'édition (isPrivate → false). */
export async function duplicateSetlist(
  source: FSSetlist,
  uid: string,
  title: string
): Promise<string> {
  void uid;
  const res = await fetchSetlistsApi(`/${encodeURIComponent(source.id)}/duplicate`, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
  viderCacheSetlists();
  await checkSetlistsApi(res);
  const result = await res.json() as { id?: unknown };
  if (typeof result.id !== "string") throw new Error("L'API n'a pas renvoyé l'identifiant de la copie");
  return result.id;
}

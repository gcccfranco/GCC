import { delaiMax } from "@/lib/delaiMax";
import { auth } from "@/lib/firebase/config";
import { SERVICE_LIEUX } from "@/types/user";
import { BACK_OFFICE } from "@/lib/backOffice";
import type { FSSetlist } from "@/types/setList";
import { effacerCopie, lireCopie } from "@/lib/setlist/copieHorsLigne";
import { ecrireCopieListe, lireCopieListe } from "@/lib/setlist/copieListe";
import { repairCopyIds } from "@/lib/setlist/sectionOrigins";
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

// ─── Firestore REST API ───────────────────────────────────────────────────────
// Using the REST API instead of the Firebase SDK to avoid WebChannel
// connectivity issues in certain browser environments.

export const FS_BASE = "https://firestore.googleapis.com/v1/projects/gcclouange/databases/(default)/documents";

export async function authHeader(): Promise<Record<string, string>> {
  if (!auth.currentUser) return {};
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

/** Une liste sans réponse passé ce délai est un échec, que l'écran peut dire et refaire. */
const DELAI_REQUETE_MS = 20_000;

/** Une requête structurée (`:runQuery`) sous `parent` (« » = racine) : les documents rendus, dans l'ordre de la
 *  réponse. `null` = la requête a échoué (réponse en erreur) ; à l'appelant de choisir `[]`, `null` ou de lever. */
export async function lireRequete(parent: string, structuredQuery: Record<string, unknown>): Promise<RawDoc[] | null> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}${parent ? `/${parent}` : ""}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ structuredQuery }),
    signal: delaiMax(DELAI_REQUETE_MS),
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

export type RawDoc = { name: string; fields: Record<string, unknown>; createTime?: string; updateTime?: string };

function fromFsDoc(raw: RawDoc): FSSetlist {
  const id = raw.name.split("/").pop()!;
  const data = Object.fromEntries(
    Object.entries(raw.fields).map(([k, v]) => [k, fromFsValue(v)])
  );
  const setlist = { id, ...data } as FSSetlist;
  if (!Array.isArray(setlist.items)) return setlist;
  // Copies d'Adapter enregistrées avec l'id de leur original (11-25/10/2026) :
  // réparées à la lecture, jamais réécrites ici.
  return {
    ...setlist,
    items: setlist.items.map((item) =>
      item.contentOverride && item.sectionOrigins
        ? { ...item, contentOverride: repairCopyIds(item.contentOverride, item.sectionOrigins) }
        : item
    ),
  };
}

/** Une réponse d'erreur de Firestore ; `statut` distingue un refus (401, 403) d'une panne. */
export class ErreurFirestore extends Error {
  constructor(message: string, readonly statut: number) { super(message); }
}

export async function checkRest(res: Response): Promise<void> {
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new ErreurFirestore(
      (json as { error?: { message?: string } }).error?.message ??
        `Erreur Firestore (HTTP ${res.status})`,
      res.status,
    );
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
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

// Lecture de `getSetlists` (lot LF, LF1, docs/spec-lectures-firestore.md) : une copie de la liste sur
// l'appareil (`copieListe.ts`), mise à jour par une requête delta sur `majLe` plutôt que par une relecture de
// toute la collection. Lecture complète sans copie, ou si la dernière a plus de 24 h (elle rattrape les
// suppressions définitives faites ailleurs). En mémoire : la promesse, 60 s, propre au compte (uid courant),
// jamais pour un échec (refus ou exception) ; vidée par toute écriture de ce module (la copie reste, la delta
// suivante part sans attendre). Pas de borne par date : les appelants (historique, statistiques, catalogue)
// lisent toute la liste.
const CACHE_SETLISTS_MS = 60_000;
const COMPLETE_MAX_MS = 24 * 60 * 60_000;
const MARGE_DELTA_MS = 10 * 60_000; // horloges des appareils
let cacheSetlists: { uid: string | null; at: number; promesse: Promise<FSSetlist[] | null> } | null = null;

function viderCacheSetlists(): void {
  cacheSetlists = null;
}

const gardee = (s: FSSetlist): boolean => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s);
const parCreation = (a: FSSetlist, b: FSSetlist): number => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);

/** Une requête sur `setlists` : les documents et le `readTime` (celui de la première ligne qui en a un ; à défaut
 *  l'heure de l'appareil notée juste avant l'envoi). Null si la réponse est refusée. */
async function requeteSetlists(
  structuredQuery: Record<string, unknown>,
  headers: Record<string, string>,
): Promise<{ docs: FSSetlist[]; readTime: number } | null> {
  const avant = Date.now();
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ structuredQuery }),
    signal: delaiMax(DELAI_REQUETE_MS),
  });
  if (!res.ok) return null;
  const rows = await res.json() as Array<{ document?: RawDoc; readTime?: string }>;
  const lu = rows.find((r) => r.readTime)?.readTime;
  const readTime = lu && !Number.isNaN(Date.parse(lu)) ? Date.parse(lu) : avant;
  return { docs: rows.filter((r) => r.document).map((r) => fromFsDoc(r.document!)), readTime };
}

/** Une lecture partie avant une déconnexion ou un changement de compte ne réécrit pas la copie qui vient
 *  d'être effacée. */
const memeCompte = (uid: string | null): boolean => !!uid && auth.currentUser?.uid === uid;

async function lireSetlists(uid: string | null): Promise<FSSetlist[] | null> {
  const headers = await authHeader();
  // IndexedDB en échec : on retombe sur la lecture complète, sans rien montrer.
  const copie = uid ? await lireCopieListe(uid).catch(() => null) : null;

  if (copie && Date.now() - copie.completeLe < COMPLETE_MAX_MS) {
    const delta = await requeteSetlists({
      from: [{ collectionId: "setlists" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "majLe" },
          op: "GREATER_THAN",
          value: { timestampValue: new Date(copie.lueLe - MARGE_DELTA_MS).toISOString() },
        },
      },
    }, headers);
    if (!delta) return null;
    const parId = new Map(copie.setlists.map((s) => [s.id, s]));
    for (const s of delta.docs) {
      if (gardee(s)) parId.set(s.id, s);
      else parId.delete(s.id);
    }
    const liste = [...parId.values()].sort(parCreation);
    if (memeCompte(uid)) await ecrireCopieListe({ uid: uid!, lueLe: delta.readTime, completeLe: copie.completeLe, setlists: liste }).catch(() => {});
    return liste;
  }

  const complete = await requeteSetlists({
    from: [{ collectionId: "setlists" }],
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
  }, headers);
  if (!complete) return null;
  const liste = complete.docs.filter(gardee);
  if (memeCompte(uid)) await ecrireCopieListe({ uid: uid!, lueLe: complete.readTime, completeLe: complete.readTime, setlists: liste }).catch(() => {});
  return liste;
}

export async function getSetlists(strict = false): Promise<FSSetlist[]> {
  const uid = auth.currentUser?.uid ?? null;
  const c = cacheSetlists;
  if (c && c.uid === uid && Date.now() - c.at < CACHE_SETLISTS_MS) {
    const memoire = await c.promesse;
    if (!memoire && strict) throw new Error("lecture des setlists impossible");
    return memoire ? [...memoire] : [];
  }
  const entree = { uid, at: Date.now(), promesse: lireSetlists(uid) };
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
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "setlists" }],
        where: {
          fieldFilter: { field: { fieldPath: "date" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: today } },
        },
        orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
        limit: max,
      },
    }),
    signal: delaiMax(DELAI_REQUETE_MS),
  });
  if (!res.ok) {
    if (strict) await checkRest(res);
    return [];
  }
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  return rows.filter((r) => r.document).map((r) => fromFsDoc(r.document!)).filter((s) => sansFetes(s) && horsCorbeille(s));
}

/** Setlists datées de `depuis` (« AAAA-MM-JJ ») ou après, ni privées ni brouillons : celles du
 *  tableau de bord du Back-Office (lot U6). Filtre mono-champ, pas d'index composite. Contrairement
 *  à `getSetlists`, lève si la lecture échoue : un widget dit alors « Lecture impossible »,
 *  jamais « Pas de setlist ». */
export async function getSetlistsDepuis(depuis: string): Promise<FSSetlist[]> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "setlists" }],
        where: { fieldFilter: { field: { fieldPath: "date" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: depuis } } },
      },
    }),
  });
  await checkRest(res);
  const rows = await res.json() as Array<{ document?: RawDoc }>;
  return rows
    .filter((r) => r.document)
    .map((r) => fromFsDoc(r.document!))
    .filter((s) => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

/** Setlists récentes pour le badge de notifications (cloche). Deux requêtes
 *  mono-champ fusionnées : `createdAt` (toutes les setlists) capte les créations,
 *  `updatedAt` (présent seulement sur les setlists éditées) capte les mises à
 *  jour. Si `sinceMs > 0`, ne lit que ce qui est postérieur (incrémental →
 *  ~0 lecture quand rien de neuf). Chaque requête est mono-champ → pas d'index
 *  composite requis. */
export async function getSetlistsSince(sinceMs: number, max: number): Promise<FSSetlist[]> {
  const headers = await authHeader();
  const queryByField = async (field: "createdAt" | "updatedAt"): Promise<FSSetlist[]> => {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: "setlists" }],
      orderBy: [{ field: { fieldPath: field }, direction: "DESCENDING" }],
      limit: max,
    };
    if (sinceMs > 0) {
      structuredQuery.where = {
        fieldFilter: {
          field: { fieldPath: field },
          op: "GREATER_THAN",
          value: { timestampValue: new Date(sinceMs).toISOString() },
        },
      };
    }
    const res = await fetch(`${FS_BASE}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ structuredQuery }),
    signal: delaiMax(DELAI_REQUETE_MS),
    });
    // Une lecture ratée lève (BUG-03, lot AY) : rendre [] ferait avancer le curseur de la cloche au-delà des setlists
    // non lues, perdues ensuite.
    await checkRest(res);
    const rows = (await res.json()) as Array<{ document?: RawDoc }>;
    return rows.filter((r) => r.document).map((r) => fromFsDoc(r.document!));
  };

  const [created, updated] = await Promise.all([
    queryByField("createdAt"),
    queryByField("updatedAt"),
  ]);
  const byId = new Map<string, FSSetlist>();
  for (const s of [...created, ...updated]) byId.set(s.id, s);
  return [...byId.values()].filter((s) => !s.isPrivate && !s.isDraft && sansFetes(s) && horsCorbeille(s));
}

/** Les setlists dont `uid` est de l'équipe (`editeurs`), brouillons écartés. Refiltrée par
 *  l'appelant : la requête n'est pas crue sur parole. Lève si la lecture est refusée. */
export async function getSetlistsPartagees(uid: string): Promise<FSSetlist[]> {
  const docs = await lireRequete("", {
    from: [{ collectionId: "setlists" }],
    where: {
      fieldFilter: { field: { fieldPath: "editeurs" }, op: "ARRAY_CONTAINS", value: { stringValue: uid } },
    },
  });
  if (!docs) throw new Error("Setlists partagées illisibles");
  return docs
    .map(fromFsDoc)
    .filter((s) => !s.isDraft && !!s.editeurs?.includes(uid) && sansFetes(s) && horsCorbeille(s));
}

/** Les setlists d'une édition de fête (`fete.programme`), brouillons écartés, refiltrées côté client
 *  (la requête n'est pas crue sur parole). Sans l'interrupteur du back-office : rien (CF24).
 *  `strict` : une lecture refusée lève au lieu de rendre une liste vide. */
export async function getSetlistsDeFete(programme: string, strict = false): Promise<FSSetlist[]> {
  if (!BACK_OFFICE) return [];
  const docs = await lireRequete("", {
    from: [{ collectionId: "setlists" }],
    where: {
      fieldFilter: { field: { fieldPath: "fete.programme" }, op: "EQUAL", value: { stringValue: programme } },
    },
  });
  if (!docs && strict) throw new Error("Setlists de la fête illisibles");
  return (docs ?? [])
    .map(fromFsDoc)
    .filter((s) => !s.isDraft && s.fete?.programme === programme && horsCorbeille(s));
}

export async function getMySetlists(uid: string, strict = false): Promise<FSSetlist[]> {
  // No orderBy to avoid requiring a composite index on (ownerId, createdAt).
  // Sorting is done client-side instead.
  const docs = await lireRequete("", {
    from: [{ collectionId: "setlists" }],
    where: {
      fieldFilter: {
        field: { fieldPath: "ownerId" },
        op: "EQUAL",
        value: { stringValue: uid },
      },
    },
  });
  if (!docs && strict) throw new Error("lecture des setlists impossible");
  return (docs ?? [])
    .map(fromFsDoc)
    .filter((s) => s.isPrivate === true && !s.isDraft && sansFetes(s) && horsCorbeille(s))
    .sort((a, b) => {
      const aTs = a.createdAt?.getTime() ?? 0;
      const bTs = b.createdAt?.getTime() ?? 0;
      return bTs - aTs;
    });
}

/** Échec de lecture dû au réseau (fetch qui lève, réponse 5xx, délai dépassé) : le seul cas où la copie hors ligne sert. */
class ErreurReseau extends Error {}

/** Délai d'une lecture de setlist : au-delà, c'est une ErreurReseau (un réseau qui traîne ne bloque plus la page). */
export const DELAI_LECTURE_MS = 10_000;

export async function getSetlist(id: string): Promise<FSSetlist | null> {
  return (await getSetlistAvecVersion(id))?.setlist ?? null;
}

/** La setlist et sa version (`updateTime`), à rendre à `updateSetlist` pour ne pas écrire par-dessus un changement
 *  fait ailleurs entre-temps. */
export async function getSetlistAvecVersion(id: string): Promise<{ setlist: FSSetlist; version: string | null } | null> {
  let res: Response;
  try {
    const headers = await withTimeout(authHeader(), DELAI_LECTURE_MS, "Délai dépassé (jeton)");
    res = await fetch(`${FS_BASE}/setlists/${id}`, { headers, signal: delaiMax(DELAI_LECTURE_MS) });
  } catch (e) {
    throw new ErreurReseau(e instanceof Error ? e.message : "réseau");
  }
  // 404 = inexistante, 403 = accès refusé par les rules (setlist privée d'un
  // autre) → null. Toute autre erreur (réseau, 5xx) est levée pour que
  // l'appelant puisse proposer de réessayer au lieu d'afficher « introuvable ».
  if (res.status === 404 || res.status === 403) return null;
  // 429 (quota) et 408 passent : la copie gardée sert en attendant, comme pour une panne.
  if (res.status >= 500 || res.status === 429 || res.status === 408) throw new ErreurReseau(`Erreur Firestore (HTTP ${res.status})`);
  await checkRest(res);
  const raw = await res.json() as RawDoc;
  const setlist = fromFsDoc(raw);
  return sansFetes(setlist) && horsCorbeille(setlist) ? { setlist, version: raw.updateTime ?? null } : null;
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
  const headers = await authHeader();
  const fields = {
    ...toFsFields(data as Record<string, unknown>),
    createdAt: { timestampValue: new Date().toISOString() },
    majLe: { timestampValue: new Date().toISOString() },
  };

  const res = await withTimeout(
    fetch(`${FS_BASE}/setlists`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ fields }),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie."
  );

  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkRest(res);
  const doc = await res.json() as RawDoc;
  return doc.name.split("/").pop()!;
}

/** La setlist a changé en base depuis la version donnée à `updateSetlist` : rien n'a été écrit. */
export class SetlistModifiee extends Error {
  constructor() {
    super("Setlist modifiée entre-temps");
  }
}

/** Écrit les champs donnés, eux seuls. Avec `version` (`getSetlistAvecVersion`), seulement si la setlist n'a pas changé
 *  depuis : sinon `SetlistModifiee`. Rend la nouvelle version. */
export async function updateSetlist(
  id: string,
  data: Partial<Omit<FSSetlist, "id" | "createdAt">>,
  version?: string | null,
): Promise<string | null> {
  const headers = await authHeader();
  const fields = {
    ...toFsFields(data as Record<string, unknown>),
    updatedAt: { timestampValue: new Date().toISOString() },
    majLe: { timestampValue: new Date().toISOString() },
  };
  const docName = `projects/gcclouange/databases/(default)/documents/setlists/${id}`;
  const mask = [...Object.keys(data), "updatedAt", "majLe"]
    .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
    .join("&");
  const precondition = version ? `&currentDocument.updateTime=${encodeURIComponent(version)}` : "";
  const res = await withTimeout(
    fetch(`${FS_BASE}/setlists/${id}?${mask}${precondition}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ name: docName, fields }),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie."
  );

  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  if (version && (res.status === 400 || res.status === 409)) {
    const json = (await res.clone().json().catch(() => ({}))) as { error?: { status?: string } };
    if (res.status === 409 || json.error?.status === "FAILED_PRECONDITION") throw new SetlistModifiee();
  }
  await checkRest(res);
  return ((await res.json().catch(() => ({}))) as { updateTime?: string }).updateTime ?? null;
}

/** Relit la setlist, calcule ce qu'il faut écrire et l'écrit sur cette version-là ; changée entre la lecture et
 *  l'écriture, elle est relue et recalculée (trois fois au plus). `calcul` rend `null` : rien à écrire. Rend la setlist
 *  lue, avec ce qui a été écrit. Lève si elle manque. */
export async function modifierSetlist(
  id: string,
  calcul: (frais: FSSetlist) => Partial<Omit<FSSetlist, "id" | "createdAt">> | null,
): Promise<{ setlist: FSSetlist; ecrit: boolean }> {
  for (let essai = 1; ; essai++) {
    const lu = await getSetlistAvecVersion(id);
    if (!lu) throw new Error("setlist introuvable");
    const data = calcul(lu.setlist);
    if (!data) return { setlist: lu.setlist, ecrit: false };
    try {
      await updateSetlist(id, data, lu.version);
      return { setlist: { ...lu.setlist, ...data }, ecrit: true };
    } catch (e) {
      if (!(e instanceof SetlistModifiee) || essai >= 3) throw e;
    }
  }
}

const MASQUE_CORBEILLE = ["supprimeeLe", "supprimeePar", "majLe"]
  .map((f) => `updateMask.fieldPaths=${f}`)
  .join("&");

/** Met une setlist à la corbeille (SC2.1) : deux champs et `majLe` (synchro de la liste), pas de `updatedAt` (la
 *  setlist n'a pas été modifiée, et la cloche ne doit pas la signaler). Se défait par `restaurerSetlist`. */
export async function mettreALaCorbeille(id: string, uid: string): Promise<void> {
  const headers = await authHeader();
  const docName = `projects/gcclouange/databases/(default)/documents/setlists/${id}`;
  const res = await withTimeout(
    fetch(`${FS_BASE}/setlists/${id}?${MASQUE_CORBEILLE}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        name: docName,
        fields: { ...toFsFields({ supprimeeLe: new Date().toISOString(), supprimeePar: uid }), majLe: { timestampValue: new Date().toISOString() } },
      }),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie."
  );
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkRest(res);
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
  const headers = await authHeader();
  const docName = `projects/gcclouange/databases/(default)/documents/setlists/${id}`;
  const res = await withTimeout(
    fetch(`${FS_BASE}/setlists/${id}?${MASQUE_CORBEILLE}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ name: docName, fields: { majLe: { timestampValue: new Date().toISOString() } } }),
    }),
    20_000,
    "Délai dépassé — vérifie ta connexion internet et réessaie."
  );
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkRest(res);
}

/** Les setlists à la corbeille, la plus récemment supprimée d'abord. Même requête que `getSetlists` ;
 *  l'appelant garde celles que la personne pourrait supprimer. Lève si la lecture est refusée. */
export async function getCorbeille(): Promise<FSSetlist[]> {
  const docs = await lireRequete("", {
    from: [{ collectionId: "setlists" }],
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
  });
  if (!docs) throw new Error("Corbeille illisible");
  return docs
    .map(fromFsDoc)
    .filter((s) => !!s.supprimeeLe && !s.isDraft && sansFetes(s))
    .sort((a, b) => (b.supprimeeLe ?? "").localeCompare(a.supprimeeLe ?? ""));
}

export async function deleteSetlist(id: string): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/setlists/${id}`, { method: "DELETE", headers });
  // Sans ce contrôle, un refus des règles (403) se résolvait comme une
  // réussite : la fiche redirigeait vers une liste où la setlist était encore
  // là (docs/spec-suppression-groupee.md, R2).
  viderCacheSetlists(); // même en cas d'échec : l'écriture a pu passer
  await checkRest(res);
  // Suppression définitive : l'id sort de la copie de la liste (best effort ; sinon la lecture complète de 24 h).
  const uid = auth.currentUser?.uid;
  if (uid) {
    try {
      const copie = await lireCopieListe(uid);
      if (copie) await ecrireCopieListe({ ...copie, setlists: copie.setlists.filter((s) => s.id !== id) });
    } catch { /* la copie est un confort */ }
  }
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
  return createSetlist({
    title,
    leader: source.leader,
    category: source.category,
    date: source.date,
    moment: source.moment,
    language: source.language,
    notes: source.notes,
    items: source.items,
    isDraft: false,
    isPrivate: true,
    ownerId: uid,
  });
}

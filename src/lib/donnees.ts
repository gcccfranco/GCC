// Accès aux données depuis le navigateur : /api/donnees, avec le jeton Firebase.
// Chaque fonction rend la `Response`, comme les anciens appels à Firestore.
import { auth } from "@/lib/firebase/config";
import type { Doc, Donnees, Modification, Requete } from "./donneesTypes";

export type { Doc, Donnees, Modification, Requete };

export async function authHeader(): Promise<Record<string, string>> {
  if (!auth.currentUser) return {};
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function checkRest(res: Response): Promise<void> {
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(
      (json as { error?: { message?: string } }).error?.message ??
        `Erreur du serveur (HTTP ${res.status})`
    );
  }
}

type Options = {
  signal?: AbortSignal;
  /** En-têtes déjà préparés (sinon `authHeader()`). */
  entetes?: Record<string, string>;
};

async function appel(
  methode: string,
  params: Record<string, string>,
  corps?: unknown,
  options: Options = {},
): Promise<Response> {
  const entetes = options.entetes ?? (await authHeader());
  return fetch(`/api/donnees?${new URLSearchParams(params)}`, {
    method: methode,
    headers: corps === undefined ? entetes : { "Content-Type": "application/json", ...entetes },
    // Comme avant avec Firestore, une valeur `undefined` s'enregistre `null`.
    body: corps === undefined ? undefined : JSON.stringify(corps, (_, v) => (v === undefined ? null : v)),
    cache: "no-store",
    signal: options.signal,
  });
}

/** Un document (`setlists/abc`). 404 = absent. */
export const lire = (chemin: string, options?: Options) => appel("GET", { chemin }, undefined, options);

/** Les documents d'une collection (`setlists`, `setlists/abc/history`). */
export const lister = (chemin: string, requete?: Requete, options?: Options) =>
  appel("GET", { chemin, ...(requete ? { q: JSON.stringify(requete) } : {}) }, undefined, options);

/** Toute une sous-collection, tous parents confondus (`users/absences`). */
export const listerGroupe = (groupe: string) => appel("GET", { groupe });

/** Nouveau document ; avec `id`, répond 409 s'il existe déjà. */
export const creer = (chemin: string, donnees: object, id?: string) =>
  appel("POST", { chemin, ...(id ? { id } : {}) }, { donnees });

/** Crée ou remplace le document entier. `version` périmée → 409. */
export const remplacer = (chemin: string, donnees: object, version?: string) =>
  appel("PUT", { chemin }, { donnees, ...(version ? { version } : {}) });

/** Ne change que les champs nommés ; crée le document s'il manque. `version` périmée → 409. */
export const modifier = (chemin: string, modification: Modification) =>
  appel("PATCH", { chemin }, modification);

export const supprimer = (chemin: string) => appel("DELETE", { chemin });

export const unDocument = async (res: Response) => (await res.json()) as Doc;
export const desDocuments = async (res: Response) => ((await res.json()) as { documents: Doc[] }).documents;

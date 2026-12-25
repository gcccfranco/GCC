// Traduction de firestore.rules : outils et rôles partagés.

/** Un document comme dans Firestore : champ absent = clé absente (pas null). */
export type Donnees = Record<string, unknown>;

export type Contexte = {
  auth: { uid: string; email: string } | null;
  profil: Donnees | null;
};

// À synchroniser avec ADMIN_EMAILS (src/lib/access.ts).
const ADMINS = ["tc328829@gmail.com", "gcccfranco@gmail.com", "david.code999@gmail.com"];

// ─── Équivalents des opérateurs des règles ──────────────────────────────────

export const contient = (d: Donnees, cle: string) => Object.hasOwn(d, cle);
/** get(cle, defaut) : le défaut seulement si la clé est absente. */
export const lire = (d: Donnees, cle: string, defaut: unknown): unknown =>
  contient(d, cle) ? d[cle] : defaut;
export const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const objet = (v: unknown): Donnees =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Donnees) : {};

export function egal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Donnees;
  const y = b as Donnees;
  const cles = Object.keys(x);
  return cles.length === Object.keys(y).length && cles.every((k) => contient(y, k) && egal(x[k], y[k]));
}

/** Le champ existe des deux côtés avec la même valeur. */
export const inchange = (avant: Donnees, apres: Donnees, cle: string) =>
  contient(avant, cle) && contient(apres, cle) && egal(avant[cle], apres[cle]);

/** diff().affectedKeys() : champs ajoutés, retirés ou changés. */
export const champsModifies = (avant: Donnees, apres: Donnees): string[] =>
  [...new Set([...Object.keys(avant), ...Object.keys(apres)])].filter((k) => !inchange(avant, apres, k));
export const changeSeulement = (avant: Donnees, apres: Donnees, permis: string[]) =>
  champsModifies(avant, apres).every((k) => permis.includes(k));
export const touche = (avant: Donnees, apres: Donnees, champs: string[]) =>
  champsModifies(avant, apres).some((k) => champs.includes(k));

/** matches() porte sur la chaîne entière : toujours écrire ^...$ */
export const correspond = (v: unknown, motif: RegExp) => typeof v === "string" && motif.test(v);
export const texte = (v: unknown, min: number, max: number) =>
  typeof v === "string" && [...v].length >= min && [...v].length <= max;
export const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const jamais = (): boolean => false;
export const toujours = (): boolean => true;

// ─── Rôles ──────────────────────────────────────────────────────────────────

export const connecte = (c: Contexte) => c.auth !== null;
export const estMoi = (c: Contexte, uid: unknown) => c.auth !== null && c.auth.uid === uid;
export const isAdmin = (c: Contexte) => c.auth !== null && ADMINS.includes(c.auth.email);
export const hasProfile = (c: Contexte) => c.auth !== null && c.profil !== null;

/** La liste `champ` de mon profil contient-elle `valeur` ? */
export const dansMonProfil = (c: Contexte, champ: string, valeur: unknown) =>
  hasProfile(c) && liste(c.profil![champ]).includes(valeur);

const PLANNING_PAR_GRILLE: Record<string, string> = {
  culte: "culte", intergroupe: "intergroupe", interfranco: "interfranco",
  campusMatin: "campus", campusSoir: "campus", table: "table",
  eddZhongban: "edd", eddDaban: "edd", eddGaoban: "edd",
  paix: "paix", fidelite: "fidelite", fideliteMusiciens: "fidelite", bonte: "bonte",
};

export const gerePlanning = (c: Contexte, grille: string) =>
  Object.hasOwn(PLANNING_PAR_GRILLE, grille) &&
  dansMonProfil(c, "responsabilites", `planning:${PLANNING_PAR_GRILLE[grille]}`);

export const gereUnPlanning = (c: Contexte) =>
  Object.keys(PLANNING_PAR_GRILLE).some((g) => gerePlanning(c, g));

export const peutEcrirePlanning = (c: Contexte, grille: string) => isAdmin(c) || gerePlanning(c, grille);
export const faitDesPlannings = (c: Contexte) => isAdmin(c) || gereUnPlanning(c);
export const isCoordination = (c: Contexte) => isAdmin(c) || dansMonProfil(c, "responsabilites", "orga");

export const estReferentDe = (c: Contexte, equipe: unknown) =>
  isAdmin(c) || dansMonProfil(c, "referentDe", equipe);

export function estDeLEquipe(c: Contexte, equipe: unknown): boolean {
  if (isAdmin(c)) return true;
  if (!hasProfile(c)) return false;
  const p = c.profil!;
  // Écart voulu avec les règles : `groupe: null` ne compte pas comme un groupe.
  const groupe = p.groupe;
  return (
    liste(p.dansEquipes).includes(equipe) ||
    (equipe === "louange" &&
      (Object.keys(objet(p.serviceRoles)).length > 0 ||
        (typeof groupe === "string" && groupe !== "")))
  );
}

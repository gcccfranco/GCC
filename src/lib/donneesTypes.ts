// Formes échangées entre le navigateur et /api/donnees.
export type Donnees = Record<string, unknown>;

export type Doc = {
  id: string;
  /** Identifiants des documents parents, joints par « / ». */
  parent: string;
  donnees: Donnees;
  version: string;
  creeLe: string;
  modifieLe: string;
};

export type Requete = {
  /** Filtres cumulés. « contient » : le champ est une liste qui contient la valeur. */
  ou?: [champ: string, op: "==" | ">" | ">=" | "contient", valeur: string | number | boolean][];
  /** Comme Firestore : les documents sans ce champ sont écartés. */
  tri?: [champ: string, sens: "asc" | "desc"];
  limite?: number;
};

/** Modification partielle : seuls les champs nommés changent. */
export type Modification = {
  /** Champs remplacés. */
  champs?: Donnees;
  /** Clés fusionnées dans un champ objet : `{ fini: { chapitre: date } }`. */
  sous?: Record<string, Donnees>;
  /** Champs retirés, chacun donné par son chemin : `[["fini", "chapitre"]]`. */
  oter?: string[][];
  /** N'écrire que si le document a encore cette version. */
  version?: string;
};

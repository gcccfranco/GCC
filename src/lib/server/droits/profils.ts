// users/{uid}, users/{uid}/absences, config/app
import {
  type Contexte, type Donnees, DATE, connecte, contient, correspond, egal, estMoi,
  faitDesPlannings, isAdmin, lire, texte, toujours,
} from "./commun";

/** Ce que l'intéressé ne peut pas s'attribuer à la création (absent ou valeur vide). */
const VERROUILLES: [string, unknown][] = [
  ["annonces", []], ["notify", []], ["coordination", false], ["equipes", false], ["plannings", []],
  ["dansEquipes", []], ["referentDe", []], ["groupe", null], ["remplitParRole", []],
  ["publieParRole", []], ["notifieParRole", []], ["serviceRoles", {}], ["sousEquipes", []],
  ["referentSous", []], ["lieuxLouange", []], ["lieuxRegie", []], ["joue", []], ["responsabilites", []],
];

export const users = {
  lire: (c: Contexte) => connecte(c),
  creer(c: Contexte, uid: string, apres: Donnees, config: Donnees | null): boolean {
    if (!connecte(c)) return false;
    if (isAdmin(c)) return true;
    const email = lire(apres, "email", "");
    return (
      estMoi(c, uid) &&
      (config === null || lire(config, "registrationOpen", true) !== false) &&
      c.auth!.email !== "" &&
      typeof email === "string" &&
      email.toLowerCase() === c.auth!.email.toLowerCase() &&
      VERROUILLES.every(([champ, vide]) => egal(lire(apres, champ, vide), vide))
    );
  },
  modifier: (c: Contexte) => isAdmin(c),
  supprimer: (c: Contexte) => isAdmin(c),
};

function absenceValide(d: Donnees): boolean {
  return (
    Object.keys(d).every((k) => ["du", "au", "motif"].includes(k)) &&
    correspond(d.du, DATE) &&
    correspond(d.au, DATE) &&
    (d.du as string) <= (d.au as string) &&
    (!contient(d, "motif") || texte(d.motif, 0, 200))
  );
}

const sesAbsences = (c: Contexte, uid: string) =>
  connecte(c) && (estMoi(c, uid) || faitDesPlannings(c));

export const absences = {
  lire: sesAbsences,
  /** Toutes les absences d'un coup (ancien collection group). */
  lireToutes: (c: Contexte) => connecte(c) && faitDesPlannings(c),
  /** Création et modification. */
  ecrire: (c: Contexte, uid: string, apres: Donnees) => sesAbsences(c, uid) && absenceValide(apres),
  supprimer: sesAbsences,
};

export const configApp = {
  lire: toujours,
  ecrire: (c: Contexte) => isAdmin(c),
};

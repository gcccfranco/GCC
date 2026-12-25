// annonces, songProposals, reports, notifications, notifLog, usage
import {
  type Contexte, type Donnees, connecte, correspond, dansMonProfil, estMoi, isAdmin, jamais,
} from "./commun";

const auteurOuAdmin = (c: Contexte, avant: Donnees) =>
  connecte(c) && (isAdmin(c) || estMoi(c, avant.authorId));

export const annonces = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, apres: Donnees) =>
    connecte(c) &&
    (isAdmin(c) || (dansMonProfil(c, "annonces", apres.section) && estMoi(c, apres.authorId))),
  modifier: auteurOuAdmin,
  supprimer: auteurOuAdmin,
};

export const songProposals = {
  lire: (c: Contexte) => isAdmin(c),
  creer: (c: Contexte, apres: Donnees) => estMoi(c, apres.authorId) && apres.status === "pending",
  modifier: (c: Contexte) => isAdmin(c),
  supprimer: (c: Contexte) => isAdmin(c),
};

export const reports = {
  lire: (c: Contexte) => isAdmin(c),
  creer: jamais, // le serveur seul (/api/report)
  modifier: (c: Contexte) => isAdmin(c),
  supprimer: (c: Contexte) => isAdmin(c),
};

export const notifications = { lire: (c: Contexte) => connecte(c), ecrire: jamais };
export const notifLog = { lire: jamais, ecrire: jamais };

export const usage = {
  lire: (c: Contexte) => isAdmin(c),
  /** Création et modification. */
  ecrire: (c: Contexte, mois: string) => connecte(c) && correspond(mois, /^[0-9]{4}-[0-9]{2}$/),
  supprimer: jamais,
};

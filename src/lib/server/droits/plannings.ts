// plannings, .../dimanches, .../history, planningReleases, petitDej
import {
  type Contexte, type Donnees, DATE, connecte, correspond, estMoi, inchange, jamais,
  peutEcrirePlanning, texte, toujours,
} from "./commun";

export const plannings = { lire: toujours, ecrire: jamais };
export const planningReleases = { lire: toujours, ecrire: jamais };

const DATES_RETIRABLES = ["interfranco", "intergroupe", "campusMatin", "campusSoir"];

export const dimanches = {
  lire: toujours,
  /** Création et modification. `apres` = le document complet après écriture. */
  ecrire: (c: Contexte, grille: string, date: string, apres: Donnees) =>
    peutEcrirePlanning(c, grille) && apres.date === date,
  supprimer: (c: Contexte, grille: string) =>
    peutEcrirePlanning(c, grille) && DATES_RETIRABLES.includes(grille),
};

export const historiquePlanning = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, grille: string, apres: Donnees) =>
    peutEcrirePlanning(c, grille) && estMoi(c, apres.authorUid),
  modifier: (c: Contexte, grille: string, avant: Donnees, apres: Donnees) =>
    peutEcrirePlanning(c, grille) && estMoi(c, avant.authorUid) && estMoi(c, apres.authorUid),
  supprimer: jamais,
};

export const petitDej = {
  lire: toujours,
  creer: (c: Contexte, apres: Donnees) =>
    estMoi(c, apres.auteurUid) &&
    correspond(apres.dimanche, DATE) &&
    texte(apres.nom, 1, 80) &&
    (estMoi(c, apres.uid) || (apres.uid === "" && peutEcrirePlanning(c, "table"))),
  modifier: (c: Contexte, avant: Donnees, apres: Donnees) =>
    connecte(c) &&
    inchange(avant, apres, "dimanche") &&
    inchange(avant, apres, "uid") &&
    inchange(avant, apres, "auteurUid") &&
    texte(apres.nom, 1, 80) &&
    (estMoi(c, avant.uid) || peutEcrirePlanning(c, "table")),
  supprimer: (c: Contexte, avant: Donnees) =>
    connecte(c) && (estMoi(c, avant.uid) || peutEcrirePlanning(c, "table")),
};

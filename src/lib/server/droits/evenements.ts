// evenements, .../inscriptions, .../sujets
import {
  type Contexte, type Donnees, changeSeulement, connecte, contient, correspond, estDeLEquipe,
  estMoi, estReferentDe, inchange, isAdmin, isCoordination, jamais, lire, objet,
} from "./commun";
import { salleValide } from "./reservations";

const PUBLIC_EQUIPE = /^equipe:[a-z0-9-]+$/;

function estDeLaReunion(c: Contexte, e: Donnees): boolean {
  return (
    isAdmin(c) ||
    estMoi(c, e.organisateurUid) ||
    (correspond(e.pour, PUBLIC_EQUIPE) && estDeLEquipe(c, (e.pour as string).split(":")[1]))
  );
}

const organise = (c: Contexte, reunion: Donnees | null) =>
  isAdmin(c) || (reunion !== null && estMoi(c, reunion.organisateurUid));

function pourCreable(c: Contexte, pour: unknown): boolean {
  if (typeof pour !== "string") return false;
  return (
    (PUBLIC_EQUIPE.test(pour) && estReferentDe(c, pour.split(":")[1])) ||
    (!/^(pole|equipe):[^\n]*$/.test(pour) && isCoordination(c))
  );
}

const evenementSalleValide = (avant: Donnees | null, apres: Donnees) => {
  const salle = lire(apres, "salle", null);
  return salle === null || salleValide(avant, salle);
};

export const evenements = {
  /** Sans compte, filtrer la requête sur pour = "eglise". */
  lire: (c: Contexte, e: Donnees) => e.pour === "eglise" || connecte(c),
  creer: (c: Contexte, apres: Donnees) =>
    estMoi(c, apres.organisateurUid) &&
    apres.inscrits === 0 &&
    pourCreable(c, apres.pour) &&
    evenementSalleValide(null, apres),
  modifier(c: Contexte, avant: Donnees, apres: Donnees): boolean {
    if (!connecte(c)) return false;
    const edition =
      inchange(avant, apres, "inscrits") &&
      inchange(avant, apres, "organisateurUid") &&
      (inchange(avant, apres, "pour") || pourCreable(c, apres.pour)) &&
      (isCoordination(c) || estMoi(c, avant.organisateurUid)) &&
      evenementSalleValide(avant, apres);
    if (edition) return true;
    const compteRendu = objet(apres.compteRendu);
    return (
      estDeLaReunion(c, avant) &&
      changeSeulement(avant, apres, ["compteRendu"]) &&
      contient(apres, "compteRendu") &&
      (apres.compteRendu === null ||
        (estMoi(c, compteRendu.parUid) && correspond(compteRendu.url, /^https:\/\/.+$/)))
    );
  },
  supprimer: (c: Contexte, avant: Donnees) =>
    connecte(c) && (isCoordination(c) || estMoi(c, avant.organisateurUid)),
};

export const inscriptionsEvenement = {
  lire: (c: Contexte) => connecte(c),
  ecrire: jamais, // le serveur seul (/api/evenements/*)
};

export const sujets = {
  lire: (c: Contexte, reunion: Donnees | null) =>
    connecte(c) && reunion !== null && estDeLaReunion(c, reunion),
  creer: (c: Contexte, reunion: Donnees | null, apres: Donnees) =>
    reunion !== null && estDeLaReunion(c, reunion) &&
    estMoi(c, apres.auteurUid) && apres.traite === false && apres.reprisDans === null,
  /** `cible` = la réunion désignée par apres.reprisDans (null si elle n'existe pas). */
  modifier: (c: Contexte, reunion: Donnees | null, cible: Donnees | null, avant: Donnees, apres: Donnees) =>
    connecte(c) &&
    ((organise(c, reunion) && changeSeulement(avant, apres, ["ordre", "traite"])) ||
      (reunion !== null && estDeLaReunion(c, reunion) &&
        avant.reprisDans === null &&
        changeSeulement(avant, apres, ["reprisDans"]) &&
        cible !== null && inchange(reunion, cible, "pour"))),
  supprimer: (c: Contexte, reunion: Donnees | null, avant: Donnees) =>
    connecte(c) && (organise(c, reunion) || estMoi(c, avant.auteurUid)),
};

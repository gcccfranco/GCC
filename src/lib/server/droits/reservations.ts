// programmes, programmes/{id}/creneaux, reservations
import {
  type Contexte, type Donnees, DATE, connecte, contient, correspond, egal, estMoi,
  gereUnPlanning, isCoordination, lire, texte,
} from "./commun";

const SALLES: unknown[] = ["grande", "fidelite", "paix", "amour", "bonte", "zhongban", "imprimante", "reunion"];

/** Salle permise ; « scene » seulement si le document l'avait déjà. `avant` = null à la création. */
export const salleValide = (avant: Donnees | null, salle: unknown) =>
  SALLES.includes(salle) || (salle === "scene" && avant?.salle === "scene");

/** Saison ouverte, non fermée à la main, groupe autorisé. */
export function reservable(programme: Donnees | null, qui: unknown): boolean {
  if (programme === null) return false;
  const autorises = lire(programme, "quiAutorises", []);
  if (!Array.isArray(autorises)) return false;
  return (
    lire(programme, "ouvert", true) === true &&
    lire(programme, "fermees", false) !== true &&
    (autorises.length === 0 || (Array.isArray(qui) && qui.every((q) => autorises.includes(q))))
  );
}

export const programmes = {
  lire: (c: Contexte) => connecte(c),
  ecrire: (c: Contexte) => isCoordination(c),
};

export const creneaux = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, programme: Donnees | null, apres: Donnees) =>
    estMoi(c, apres.auteurUid) &&
    (isCoordination(c) || gereUnPlanning(c) ||
      (contient(apres, "qui") && reservable(programme, apres.qui))),
  modifier: (c: Contexte, programme: Donnees | null, avant: Donnees, apres: Donnees) =>
    connecte(c) &&
    (isCoordination(c) ||
      (estMoi(c, avant.auteurUid) &&
        (gereUnPlanning(c) || (contient(apres, "qui") && reservable(programme, apres.qui))))),
  supprimer: (c: Contexte, avant: Donnees) =>
    connecte(c) && (isCoordination(c) || estMoi(c, avant.auteurUid)),
};

const CHAMPS = [
  "salle", "date", "debut", "fin", "pour", "quoi", "auteurUid", "auteurNom", "createdAt",
  "updatedAt", "fete", "qui", "note", "libre", "personnes",
];
const HEURE = /^[0-9]{2}:[0-9]{2}$/;

function reservationValide(avant: Donnees | null, r: Donnees): boolean {
  return (
    Object.keys(r).every((k) => CHAMPS.includes(k)) &&
    (!contient(r, "fete") ||
      (typeof r.fete === "string" && Array.isArray(r.qui) && typeof lire(r, "note", "") === "string")) &&
    (!contient(r, "libre") || typeof r.libre === "boolean") &&
    (!contient(r, "personnes") || (Array.isArray(r.personnes) && r.personnes.length <= 20)) &&
    salleValide(avant, r.salle) &&
    correspond(r.date, DATE) &&
    correspond(r.debut, HEURE) &&
    correspond(r.fin, HEURE) &&
    (r.debut as string) < (r.fin as string) &&
    texte(r.pour, 0, 200) &&
    texte(r.quoi, 1, 80) &&
    typeof r.auteurUid === "string" &&
    typeof r.auteurNom === "string"
  );
}

/** `programme` = le programme désigné par apres.fete (null s'il n'y en a pas). */
const feteReservable = (c: Contexte, programme: Donnees | null, apres: Donnees) =>
  !contient(apres, "fete") || isCoordination(c) || gereUnPlanning(c) || reservable(programme, apres.qui);

export const reservations = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, programme: Donnees | null, apres: Donnees) =>
    estMoi(c, apres.auteurUid) && reservationValide(null, apres) && feteReservable(c, programme, apres),
  modifier: (c: Contexte, programme: Donnees | null, avant: Donnees, apres: Donnees) =>
    connecte(c) && (isCoordination(c) || estMoi(c, avant.auteurUid)) &&
    reservationValide(avant, apres) &&
    apres.auteurUid === avant.auteurUid &&
    egal(lire(apres, "fete", null), lire(avant, "fete", null)) &&
    feteReservable(c, programme, apres),
  supprimer: (c: Contexte, avant: Donnees) =>
    connecte(c) && (isCoordination(c) || estMoi(c, avant.auteurUid)),
};

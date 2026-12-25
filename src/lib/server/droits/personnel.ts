// Documents propres à une personne, et harmonie
import {
  type Contexte, type Donnees, connecte, contient, estMoi, isAdmin, jamais, liste,
} from "./commun";

export const coursProgres = {
  lire: (c: Contexte, uid: string) => estMoi(c, uid) || isAdmin(c),
  ecrire: (c: Contexte, uid: string) => estMoi(c, uid),
};

export const surveyResponses = {
  lire: (c: Contexte, uid: string) => isAdmin(c) || estMoi(c, uid),
  /** Création et modification. */
  ecrire: (c: Contexte, uid: string, apres: Donnees) => estMoi(c, uid) && apres.uid === uid,
  supprimer: (c: Contexte) => isAdmin(c),
};

/** Identifiant de la forme {uid}__... */
const estAMoi = (c: Contexte, id: string) => estMoi(c, id.split("__")[0]);

export const annotations = { lire: estAMoi, ecrire: estAMoi };
export const pushSubscriptions = { lire: estAMoi, ecrire: estAMoi };

export const partitions = {
  lire: (c: Contexte, id: string, doc: Donnees | null) =>
    connecte(c) &&
    (estAMoi(c, id) || (doc !== null && liste(doc.sharedWith).includes(c.auth!.uid))),
  /** Création et modification. */
  ecrire: (c: Contexte, id: string, apres: Donnees) =>
    estAMoi(c, id) &&
    (id === `${c.auth!.uid}__choix` ? !contient(apres, "sharedWith") : estMoi(c, apres.ownerUid)),
  supprimer: estAMoi,
};

export const notifPrefs = {
  lire: (c: Contexte) => connecte(c),
  ecrire: (c: Contexte, uid: string) => estMoi(c, uid),
};

const soiSeul = (c: Contexte, uid: string) => estMoi(c, uid);
export const onboarding = { lire: soiSeul, ecrire: soiSeul };
export const backOffice = { lire: soiSeul, ecrire: soiSeul };

export const harmonie = { lire: (c: Contexte) => connecte(c), ecrire: jamais };

/** Règles communes à harmonie/{chant}/rejets et .../idees */
const contribution = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, apres: Donnees) => estMoi(c, apres.uid),
  modifier: (c: Contexte, avant: Donnees, apres: Donnees) => estMoi(c, avant.uid) && apres.uid === avant.uid,
  supprimer: (c: Contexte, avant: Donnees) => estMoi(c, avant.uid) || isAdmin(c),
};
export const rejetsHarmonie = contribution;
export const ideesHarmonie = contribution;

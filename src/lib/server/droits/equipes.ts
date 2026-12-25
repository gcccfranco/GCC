// equipes, equipes/{e}/taches, .../fois, groupes
import {
  type Contexte, type Donnees, connecte, dansMonProfil, egal, estDeLEquipe, estMoi,
  estReferentDe, hasProfile, isAdmin, jamais, lire, liste,
} from "./commun";

const isEquipier = (c: Contexte) =>
  isAdmin(c) || (hasProfile(c) && c.profil!.equipes === true) || dansMonProfil(c, "dansEquipes", "orga");

const peutEcrireEquipe = (c: Contexte, id: string) =>
  dansMonProfil(c, "referentDe", id) ||
  (id === "louange" && hasProfile(c) && liste(c.profil!.referentSous).length > 0);

export const equipes = {
  lire: (c: Contexte) => connecte(c),
  /** Création, modification, suppression. */
  ecrire: (c: Contexte, id: string) => connecte(c) && (isEquipier(c) || peutEcrireEquipe(c, id)),
};

export const taches = {
  lire: (c: Contexte, equipe: string) => connecte(c) && estDeLEquipe(c, equipe),
  creer: (c: Contexte, equipe: string, apres: Donnees) =>
    connecte(c) && estReferentDe(c, equipe) && estMoi(c, apres.auteurUid) && apres.equipe === equipe,
  modifier: (c: Contexte, equipe: string, apres: Donnees) =>
    connecte(c) && estReferentDe(c, equipe) && apres.equipe === equipe,
  supprimer: (c: Contexte, equipe: string) => connecte(c) && estReferentDe(c, equipe),
};

export const fois = {
  lire: (c: Contexte, equipe: string) => connecte(c) && estDeLEquipe(c, equipe),
  /** Requête sur toutes les tâches (ancien collection group) : filtrer sur le champ `equipe`. */
  lireGroupe: (c: Contexte, f: Donnees) => connecte(c) && estDeLEquipe(c, f.equipe),
  ecrire: (c: Contexte, equipe: string, tache: Donnees | null) =>
    connecte(c) &&
    (estReferentDe(c, equipe) ||
      (estDeLEquipe(c, equipe) && tache !== null && estMoi(c, lire(tache, "responsableUid", null)))),
};

const GROUPES = ["paix", "fidelite", "bonte", "amour", "joie"];

const tientGroupe = (c: Contexte, g: string) =>
  isAdmin(c) || dansMonProfil(c, "referentDe", `comite-${g}`);

function vpDansLePlafond(apres: Donnees): boolean {
  const max = lire(apres, "maxVp", 2);
  const vp = lire(apres, "vp", []);
  return (
    typeof max === "number" && Number.isInteger(max) && max >= 1 && max <= 9 &&
    Array.isArray(vp) && vp.length <= max
  );
}

export const groupes = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, g: string, apres: Donnees) =>
    isAdmin(c) && GROUPES.includes(g) && vpDansLePlafond(apres),
  modifier: (c: Contexte, g: string, avant: Donnees, apres: Donnees) =>
    connecte(c) && tientGroupe(c, g) && vpDansLePlafond(apres) &&
    (isAdmin(c) ||
      (egal(lire(apres, "president", null), lire(avant, "president", null)) &&
        egal(lire(apres, "vp", []), lire(avant, "vp", [])) &&
        egal(lire(apres, "maxVp", null), lire(avant, "maxVp", null)))),
  supprimer: jamais,
};

// setlists, setlists/{id}/history, setlists/{id}/versions
import {
  type Contexte, type Donnees, connecte, dansMonProfil, egal, estMoi, hasProfile,
  inchange, isAdmin, isCoordination, lire, liste, objet, touche,
} from "./commun";

const EDD = ["中班", "大班", "高班"];
const CATEGORIE_DU_GROUPE: Record<string, string> = {
  paix: "Groupe Paix", fidelite: "Groupe Fidélité", bonte: "Groupe Bonté",
};
const CATEGORIES_DU_PLANNING: Record<string, string[]> = {
  culte: ["Culte Francophone"], intergroupe: ["Intergroupe"], interfranco: ["Interfranco"],
  campus: ["Campus"], edd: EDD, paix: ["Groupe Paix"], fidelite: ["Groupe Fidélité"], bonte: ["Groupe Bonté"],
};
const FETES = ["Noël", "Pâques"];

export function peutCreerSetlistDans(c: Contexte, categorie: unknown): boolean {
  if (!hasProfile(c) || typeof categorie !== "string") return false;
  const p = c.profil!;
  const services = objet(p.serviceRoles);
  const roles = liste(lire(services, categorie, []));
  const groupe = lire(p, "groupe", "");
  return (
    roles.some((r) => ["chanteur", "musicien", "presidence"].includes(r as string)) ||
    ((Object.values(CATEGORIE_DU_GROUPE).includes(categorie) || EDD.includes(categorie)) &&
      Object.hasOwn(services, categorie)) ||
    (dansMonProfil(c, "dansEquipes", "louange") && dansMonProfil(c, "lieuxLouange", categorie)) ||
    (typeof groupe === "string" && Object.hasOwn(CATEGORIE_DU_GROUPE, groupe) &&
      CATEGORIE_DU_GROUPE[groupe] === categorie) ||
    (dansMonProfil(c, "dansEquipes", "edd") && EDD.includes(categorie)) ||
    Object.entries(CATEGORIES_DU_PLANNING).some(
      ([cle, cats]) => cats.includes(categorie) && dansMonProfil(c, "responsabilites", `planning:${cle}`),
    )
  );
}

export function peutSupprimerSetlist(c: Contexte, s: Donnees): boolean {
  return (
    connecte(c) &&
    (estMoi(c, lire(s, "ownerId", "")) ||
      (lire(s, "isPrivate", false) === false && isAdmin(c)) ||
      (lire(s, "fete", null) !== null && isCoordination(c)))
  );
}

export function peutModifierSetlist(c: Contexte, s: Donnees): boolean {
  return (
    connecte(c) &&
    (peutSupprimerSetlist(c, s) || liste(lire(s, "editeurs", [])).includes(c.auth!.uid))
  );
}

export const setlists = {
  /** Tout connecté ; le filtrage par service reste côté client, comme avant. */
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, apres: Donnees) =>
    connecte(c) &&
    estMoi(c, lire(apres, "ownerId", null)) &&
    !Object.hasOwn(apres, "fete") &&
    !FETES.includes(lire(apres, "category", "") as string) &&
    (lire(apres, "isPrivate", false) === true ||
      isAdmin(c) ||
      peutCreerSetlistDans(c, lire(apres, "category", ""))),

  modifier(c: Contexte, avant: Donnees, apres: Donnees): boolean {
    if (!peutModifierSetlist(c, avant)) return false;
    const proprietaireOuAdmin = estMoi(c, lire(avant, "ownerId", "")) || isAdmin(c);
    const memeCategorie = egal(lire(apres, "category", ""), lire(avant, "category", ""));
    const memeVisibilite = egal(lire(apres, "isPrivate", false), lire(avant, "isPrivate", false));
    const equipeTouchee = touche(avant, apres, ["editeurs", "rolesPartage"]);
    return (
      egal(lire(apres, "ownerId", null), lire(avant, "ownerId", null)) &&
      (proprietaireOuAdmin || inchange(avant, apres, "category")) &&
      (lire(apres, "isPrivate", false) === true ||
        isAdmin(c) ||
        (memeCategorie && memeVisibilite) ||
        peutCreerSetlistDans(c, lire(apres, "category", ""))) &&
      (proprietaireOuAdmin || !equipeTouchee) &&
      (peutSupprimerSetlist(c, avant) || !touche(avant, apres, ["isPrivate"])) &&
      egal(lire(apres, "fete", null), lire(avant, "fete", null)) &&
      (!FETES.includes(lire(apres, "category", "") as string) || memeCategorie) &&
      (lire(avant, "fete", null) === null ||
        (memeCategorie && !equipeTouchee && lire(apres, "isPrivate", false) === false)) &&
      (!touche(avant, apres, ["supprimeeLe", "supprimeePar"]) ||
        (peutSupprimerSetlist(c, avant) && estMoi(c, lire(apres, "supprimeePar", c.auth!.uid))))
    );
  },
  supprimer: peutSupprimerSetlist,
};

export const historiqueSetlist = {
  lire: (c: Contexte) => connecte(c),
  creer: (c: Contexte, setlist: Donnees | null, apres: Donnees) =>
    setlist !== null && estMoi(c, apres.authorUid) && peutModifierSetlist(c, setlist),
  modifier: (c: Contexte, setlist: Donnees | null, avant: Donnees, apres: Donnees) =>
    setlist !== null && estMoi(c, avant.authorUid) && estMoi(c, apres.authorUid) &&
    peutModifierSetlist(c, setlist),
};

export const versionsChant = {
  lire: (c: Contexte) => connecte(c),
  /** Création et modification. */
  ecrire: (c: Contexte, uid: string, apres: Donnees) => estMoi(c, uid) && apres.authorUid === uid,
  supprimer: (c: Contexte, uid: string) => estMoi(c, uid),
};

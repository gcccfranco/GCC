// Une demande sur /api/donnees : chemin, droits, écriture. Sans dépendance à Next ni à Postgres.
import type { Modification } from "@/lib/donneesTypes";
import type { Contexte } from "../droits";
import { ACCES, type Acces } from "./acces";
import { executer, lireRequete } from "./requete";
import type { CleCollection, Depot, Doc, Donnees } from "./types";

export type Demande = { methode: string; params: URLSearchParams; corps: unknown };
export type Reponse = { status: number; corps: unknown };

const erreur = (status: number, message: string): Reponse => ({ status, corps: { error: { message } } });
const refus = () => erreur(403, "Accès refusé");
const perime = () => erreur(409, "Document modifié entre-temps");

const objet = (v: unknown): v is Donnees => v !== null && typeof v === "object" && !Array.isArray(v);
const INTERDITES = ["__proto__", "constructor", "prototype"];
const cleSure = (k: unknown) => typeof k === "string" && k !== "" && !INTERDITES.includes(k);
const idSur = (id: string) => id !== "" && id !== "." && id !== ".." && !id.includes("/");
const estCollection = (cle: string): cle is CleCollection => Object.hasOwn(ACCES, cle);

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const nouvelId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) => ALPHABET[n % ALPHABET.length]).join("");

/** null/absent = pas de condition. */
const versionDe = (corps: Donnees) => (typeof corps.version === "string" ? corps.version : undefined);

function lireModification(corps: Donnees): Modification | null {
  const champs = corps.champs ?? {};
  const sous = corps.sous ?? {};
  const oter = corps.oter ?? [];
  if (!objet(champs) || !objet(sous) || !Array.isArray(oter)) return null;
  const sousValide = Object.entries(sous).every(
    ([k, v]) => cleSure(k) && objet(v) && Object.keys(v).every(cleSure),
  );
  const oterValide = oter.every((c) => Array.isArray(c) && c.length > 0 && c.every(cleSure));
  return sousValide && oterValide ? { champs, sous: sous as Record<string, Donnees>, oter } : null;
}

function modifie(avant: Donnees, { champs, sous = {}, oter = [] }: Modification): Donnees {
  const apres: Donnees = { ...avant, ...champs };
  for (const [cle, ajouts] of Object.entries(sous)) {
    const actuel = Object.hasOwn(apres, cle) ? apres[cle] : undefined;
    apres[cle] = { ...(objet(actuel) ? actuel : {}), ...ajouts };
  }
  for (const chemin of oter) {
    let cible = apres;
    let trouve = true;
    for (const cle of chemin.slice(0, -1)) {
      const suivant = Object.hasOwn(cible, cle) ? cible[cle] : undefined;
      if (!objet(suivant)) { trouve = false; break; }
      cible = cible[cle] = { ...suivant }; // copie : `avant` reste intact
    }
    if (trouve) delete cible[chemin[chemin.length - 1]];
  }
  return apres;
}

const voirDans = (depot: Depot): Acces["voir"] => {
  const lus = new Map<string, Promise<Donnees | null>>();
  return (cle, parent, id) => {
    const nom = JSON.stringify([cle, parent, id]);
    let lu = lus.get(nom);
    if (!lu) lus.set(nom, (lu = depot.lire(cle, parent, id).then((d) => d?.donnees ?? null)));
    return lu;
  };
};

export async function traiter(c: Contexte, depot: Depot, { methode, params, corps }: Demande): Promise<Reponse> {
  if (methode !== "GET" && !c.auth) return refus();

  // Collection group : tous les parents à la fois.
  const groupe = params.get("groupe");
  if (groupe !== null) {
    if (methode !== "GET") return erreur(405, "Méthode non permise");
    if (!estCollection(groupe) || !ACCES[groupe].groupe) return erreur(400, "Requête inconnue");
    if (!ACCES[groupe].groupe(c)) return refus();
    return { status: 200, corps: { documents: executer(await depot.lister(groupe, null), {}) } };
  }

  const segments = (params.get("chemin") ?? "").split("/");
  if (!segments.every(idSur)) return erreur(400, "Chemin invalide");
  const estDocument = segments.length % 2 === 0;
  const cle = segments.filter((_, i) => i % 2 === 0).join("/");
  if (!estCollection(cle)) return erreur(400, "Collection inconnue");
  const regle = ACCES[cle];
  const ids = segments.filter((_, i) => i % 2 === 1);
  const parents = estDocument ? ids.slice(0, -1) : ids;
  const parent = parents.join("/");
  const acces = (d: Depot, id: string, doc: Doc | null): Acces =>
    ({ parents, id, avant: doc?.donnees ?? null, voir: voirDans(d) });

  // ─── Collection : requête ou création ─────────────────────────────────────
  if (!estDocument) {
    if (methode === "GET") {
      const requete = lireRequete(params.get("q"));
      if (!requete) return erreur(400, "Requête invalide");
      const base = acces(depot, "", null);
      if (!(await regle.lister(c, base))) return refus();
      const lisibles: Doc[] = [];
      for (const doc of await depot.lister(cle, parent)) {
        if (await regle.lire(c, { ...base, id: doc.id, avant: doc.donnees })) lisibles.push(doc);
      }
      return { status: 200, corps: { documents: executer(lisibles, requete) } };
    }
    if (methode !== "POST") return erreur(405, "Méthode non permise");
    const donnees = objet(corps) ? corps.donnees : null;
    const id = params.get("id") ?? nouvelId();
    if (!objet(donnees) || !idSur(id)) return erreur(400, "Corps invalide");
    return depot.verrouiller(cle, parent, id, async (d) => {
      if (!(await regle.creer(c, acces(d, id, null), donnees))) return refus();
      if (await d.lire(cle, parent, id)) return erreur(409, "Le document existe déjà");
      return { status: 201, corps: await d.ecrire(cle, parent, id, donnees) };
    });
  }

  // ─── Document ─────────────────────────────────────────────────────────────
  const id = ids[ids.length - 1];
  if (methode === "GET") {
    const doc = await depot.lire(cle, parent, id);
    if (!(await regle.lire(c, acces(depot, id, doc)))) return refus();
    return doc ? { status: 200, corps: doc } : erreur(404, "Document absent");
  }

  if (methode === "DELETE") {
    return depot.verrouiller(cle, parent, id, async (d) => {
      const doc = await d.lire(cle, parent, id);
      if (!(await regle.supprimer(c, acces(d, id, doc)))) return refus();
      if (doc) await d.supprimer(cle, parent, id);
      return { status: 204, corps: null };
    });
  }

  if (methode !== "PUT" && methode !== "PATCH") return erreur(405, "Méthode non permise");
  if (!objet(corps)) return erreur(400, "Corps invalide");
  const remplacement = methode === "PUT" && objet(corps.donnees) ? corps.donnees : null;
  const modification = methode === "PATCH" ? lireModification(corps) : null;
  if (!remplacement && !modification) return erreur(400, "Corps invalide");

  return depot.verrouiller(cle, parent, id, async (d) => {
    const doc = await d.lire(cle, parent, id);
    const apres = remplacement ?? modifie(doc?.donnees ?? {}, modification!);
    const base = acces(d, id, doc);
    // Version périmée : dit avant les droits d'écriture (ils ont pu changer avec le document), à qui peut le lire.
    const version = versionDe(corps);
    if (version !== undefined && doc?.version !== version) {
      return (await regle.lire(c, base)) ? perime() : refus();
    }
    const permis = doc
      ? await regle.modifier(c, { ...base, avant: doc.donnees }, apres)
      : await regle.creer(c, base, apres);
    if (!permis) return refus();
    return { status: 200, corps: await d.ecrire(cle, parent, id, apres) };
  });
}

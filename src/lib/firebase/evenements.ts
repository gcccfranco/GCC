import {
  FS_BASE,
  authHeader,
  lireRequete,
  checkRest,
  toFsFields,
  fromFsValue,
  type RawDoc,
} from "./setlists";
import { supprimerEnsemble } from "./suppressionGroupee";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";
import type { CompteRendu, Deplacement, Evenement, Inscription, Invite, InvitesDuMembre } from "@/types/evenement";
import { modeInscriptions } from "@/lib/evenements/agenda";
import { estReunion } from "@/lib/access";
import { estSalleId, salleLue } from "@/lib/salles/salles";

// Évènements (lot 6) : evenements/{id} et evenements/{id}/inscriptions/{iid},
// en REST. Sans compte, seule la requête filtrée « pour = eglise » est
// autorisée par les règles ; connecté, on lit tout et on filtre par profil
// (src/lib/access.ts, canSeeEvenement). Les inscriptions et le compteur
// `inscrits` ne s'écrivent que par le serveur (/api/evenements/*).

/** Événement `window` émis après toute écriture : cloche et pages se rechargent. */
export const EVENEMENTS_CHANGED = "evenements-changed";

function docData(raw: RawDoc): { id: string; data: Record<string, unknown> } {
  return {
    id: raw.name.split("/").pop()!,
    data: Object.fromEntries(Object.entries(raw.fields ?? {}).map(([k, v]) => [k, fromFsValue(v)])),
  };
}

function fromFsEvenement(raw: RawDoc): Evenement {
  const { id, data } = docData(raw);
  return {
    id,
    titre: (data.titre as string) ?? "",
    type: (data.type as Evenement["type"]) ?? "loisir",
    pour: (data.pour as Evenement["pour"]) ?? "eglise",
    date: (data.date as string) ?? "",
    heure: (data.heure as string) ?? "",
    heureFin: (data.heureFin as string) ?? "",
    dateFin: (data.dateFin as string) ?? "",
    lieu: (data.lieu as string) ?? "",
    ...(estSalleId(data.salle) ? { salle: salleLue(data.salle) } : {}),
    description: (data.description as string) ?? "",
    liens: (data.liens as Evenement["liens"]) ?? [],
    images: (data.images as string[]) ?? [],
    placesMax: typeof data.placesMax === "number" ? data.placesMax : null,
    inscriptions: modeInscriptions({
      inscriptions: data.inscriptions as Evenement["inscriptions"],
      inscriptionOuverte: (data.inscriptionOuverte as boolean) ?? false,
    }),
    inscriptionDebut: (data.inscriptionDebut as string) ?? "",
    inscriptionFin: (data.inscriptionFin as string) ?? "",
    sansCompte: (data.sansCompte as boolean) ?? false,
    ...(typeof data.invitesParMembre === "number" ? { invitesParMembre: data.invitesParMembre } : {}),
    lienExterne: (data.lienExterne as string) ?? "",
    contact: (data.contact as string) ?? "",
    organisateurUid: (data.organisateurUid as string) ?? "",
    organisateurNom: (data.organisateurNom as string) ?? "",
    epingle: (data.epingle as boolean) ?? false,
    expiresAt: (data.expiresAt as string | null) ?? null,
    inscrits: typeof data.inscrits === "number" ? data.inscrits : 0,
    ...(typeof data.reunion === "boolean" ? { reunion: data.reunion } : {}),
    ...(data.compteRendu ? { compteRendu: data.compteRendu as CompteRendu } : {}),
    ...(data.deplacement ? { deplacement: data.deplacement as Deplacement } : {}),
    createdAt: (data.createdAt as string) ?? "",
    updatedAt: (data.updatedAt as string) ?? "",
  };
}

function fromFsInscription(raw: RawDoc): Inscription {
  const { id, data } = docData(raw);
  return {
    id,
    uid: (data.uid as string | null) ?? null,
    nom: (data.nom as string) ?? "",
    invites: typeof data.invites === "number" ? data.invites : 0,
    createdAt: (data.createdAt as string) ?? "",
  };
}

async function runQuery(parent: string, structuredQuery: Record<string, unknown>): Promise<RawDoc[]> {
  // Une lecture refusée lève (audit, lot 2) : une liste vide ferait croire une salle libre ou un évènement disparu.
  const docs = await lireRequete(parent, structuredQuery);
  if (!docs) throw new Error("Évènements illisibles");
  return docs;
}

/** Tous les évènements lisibles : `publicOnly` (sans compte) = « pour = eglise » seulement. Une lecture
 *  refusée lève : ce n'est pas une liste vide. */
export async function listEvenements(publicOnly: boolean): Promise<Evenement[]> {
  const query: Record<string, unknown> = {
    from: [{ collectionId: "evenements" }],
    orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
  };
  if (publicOnly) {
    query.where = { fieldFilter: { field: { fieldPath: "pour" }, op: "EQUAL", value: { stringValue: "eglise" } } };
  }
  return (await runQuery("", query)).map(fromFsEvenement);
}

/** Réunions d'un même public (`equipe:da`…), dans le désordre (lot U6, R2) : une
 *  égalité seule, sans tri, ne demande pas d'index composite. Le filtre est
 *  rejoué ici : le reste du code ne dépend pas de celui de la requête. Les
 *  évènements de la même équipe qui ne sont pas des réunions (lot E) sont écartés. Une lecture refusée lève :
 *  « Aucune réunion » ne se dit que si c'est vrai. */
export async function listReunionsDu(pour: string): Promise<Evenement[]> {
  const docs = await lireRequete("", {
    from: [{ collectionId: "evenements" }],
    where: { fieldFilter: { field: { fieldPath: "pour" }, op: "EQUAL", value: { stringValue: pour } } },
  });
  if (!docs) throw new Error("Lecture des réunions impossible");
  return docs.map(fromFsEvenement).filter((e) => e.pour === pour && estReunion(e));
}

/** Évènements créés après `sinceMs` (cloche), les plus récents d'abord, bornés à `max`.
 *  `createdAt` est une chaîne ISO : la comparaison de texte suit l'ordre du temps. */
export async function getEvenementsSince(sinceMs: number, max: number): Promise<Evenement[]> {
  const query: Record<string, unknown> = {
    from: [{ collectionId: "evenements" }],
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
    limit: max,
  };
  if (sinceMs > 0) {
    query.where = { fieldFilter: { field: { fieldPath: "createdAt" }, op: "GREATER_THAN", value: { stringValue: new Date(sinceMs).toISOString() } } };
  }
  // Une lecture ratée lève (BUG-03, lot AY) : rendre [] ferait avancer le curseur de la cloche (`useNotifications`).
  const docs = await lireRequete("", query);
  if (!docs) throw new Error("Lecture des évènements impossible");
  return docs.map(fromFsEvenement);
}

/** Un évènement ; `null` s'il n'existe pas (ou n'est pas visible sans compte). Lecture en échec : une erreur. */
export async function getEvenement(id: string): Promise<Evenement | null> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/evenements/${id}`, { headers });
  // 403 : sans compte, un évènement réservé (ou disparu) ne se lit pas.
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Évènement illisible (${res.status})`);
  return fromFsEvenement((await res.json()) as RawDoc);
}

/** Ma place à un évènement (document inscriptions/{uid}), ou null. Lecture en échec : une erreur. */
export async function getInscription(evenementId: string, uid: string): Promise<Inscription | null> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/evenements/${evenementId}/inscriptions/${uid}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Inscription illisible (${res.status})`);
  return fromFsInscription((await res.json()) as RawDoc);
}

/** Inscriptions d'un évènement — lisibles par l'organisateur et la coordination (règles). */
export async function listInscriptions(evenementId: string): Promise<Inscription[]> {
  return (await runQuery(`evenements/${evenementId}`, {
    from: [{ collectionId: "inscriptions" }],
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "ASCENDING" }],
  })).map(fromFsInscription);
}

function fromFsInvites(raw: RawDoc): InvitesDuMembre {
  const { id, data } = docData(raw);
  const liste = Array.isArray(data.liste) ? (data.liste as Partial<Invite>[]) : [];
  return {
    id,
    parUid: (data.parUid as string) ?? id,
    parNom: (data.parNom as string) ?? "",
    liste: liste.filter((i) => typeof i?.id === "string").map((i) => ({ id: i.id!, nom: i.nom ?? "", le: i.le ?? "" })),
  };
}

/** Mes invités nommés à un évènement (lot BA, document invites/{uid}) ; liste vide sans document. Lève une
 *  erreur si la lecture échoue : un échec ne doit pas se lire « invités sans nom » (relecture de fin de lot). */
export async function getInvites(evenementId: string, uid: string): Promise<Invite[]> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/evenements/${evenementId}/invites/${uid}`, { headers });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`invites ${res.status}`);
  return fromFsInvites((await res.json()) as RawDoc).liste;
}

/** Les invités nommés de tous les membres (lot BA), par uid du membre — lisibles par qui gère l'évènement
 *  (règles, canSeeNomsInvites). Lève une erreur si la requête est refusée ou échoue. */
export async function listInvites(evenementId: string): Promise<Map<string, Invite[]>> {
  const docs = await lireRequete(`evenements/${evenementId}`, { from: [{ collectionId: "invites" }] });
  if (!docs) throw new Error("invites illisibles");
  return new Map(docs.map(fromFsInvites).map((d) => [d.id, d.liste]));
}

function changed(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENEMENTS_CHANGED));
}

export async function createEvenement(data: Omit<Evenement, "id">): Promise<string> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/evenements`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ fields: toFsFields(data as unknown as Record<string, unknown>) }),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  await checkRest(res);
  changed();
  return ((await res.json()) as RawDoc).name.split("/").pop()!;
}

/** Modification limitée aux champs donnés (updateMask) ; `inscrits` n'en fait jamais partie. */
export async function updateEvenement(id: string, data: Partial<Omit<Evenement, "id" | "inscrits">>): Promise<void> {
  await ecrireEvenement(id, data);
}

/** `version` (l'`updateTime` lu) : le document a changé depuis → `false`, rien n'est écrit. */
async function ecrireEvenement(id: string, data: Partial<Omit<Evenement, "id" | "inscrits">>, version?: string): Promise<boolean> {
  const fields = { ...data, updatedAt: new Date().toISOString() };
  const headers = await authHeader();
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  const precondition = version ? `&currentDocument.updateTime=${encodeURIComponent(version)}` : "";
  const res = await fetch(`${FS_BASE}/evenements/${id}?${mask}${precondition}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ fields: toFsFields(fields) }),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  if (version && res.status === 400) {
    const json = (await res.clone().json().catch(() => ({}))) as { error?: { status?: string } };
    if (json.error?.status === "FAILED_PRECONDITION") return false;
  }
  await checkRest(res);
  changed();
  return true;
}

type Champs = Partial<Omit<Evenement, "id" | "inscrits">>;

/** Le moment et la salle d'un évènement : ce qui se vérifie ensemble avant de s'écrire. */
export type MomentEvenement = Pick<Evenement, "date" | "heure" | "heureFin" | "dateFin" | "salle">;
const memeMoment = (a: MomentEvenement, b: MomentEvenement) =>
  a.date === b.date && a.heure === b.heure && a.heureFin === b.heureFin && a.dateFin === b.dateFin && (a.salle ?? null) === (b.salle ?? null);

/** L'évènement a été déplacé ou supprimé depuis qu'on l'a lu : rien n'est écrit (audit, lot 2). */
export class EvenementChange extends Error {
  constructor() { super("Évènement modifié entre-temps"); }
}

/** Écrit un nouveau moment seulement si celui qu'on a lu (`attendu`) est encore en base : le document se relit, puis
 *  s'écrit sur cette version. Une inscription arrivée entre les deux ne compte pas : on relit et on recommence. `data` : les
 *  champs, ou leur calcul sur l'évènement tel qu'il est au moment d'écrire. */
export async function deplacerEvenement(
  id: string,
  attendu: MomentEvenement,
  data: Champs | ((e: Evenement) => Champs),
): Promise<void> {
  for (let essai = 0; ; essai++) {
    const res = await fetch(`${FS_BASE}/evenements/${id}`, { headers: await authHeader() });
    if (res.status === 404) throw new EvenementChange();
    await checkRest(res);
    const raw = (await res.json()) as RawDoc;
    const e = fromFsEvenement(raw);
    if (!memeMoment(e, attendu)) throw new EvenementChange();
    if (await ecrireEvenement(id, typeof data === "function" ? data(e) : data, raw.updateTime)) return;
    if (essai >= 2) throw new EvenementChange();
  }
}

/** Le compte rendu a changé depuis l'affichage ; `actuel` est celui de la base. */
export class CompteRenduChange extends Error {
  constructor(readonly actuel: CompteRendu | null) { super("Compte rendu changé entre-temps"); }
}

/** Compte rendu d'une réunion (lot U6, R3), collé ou retiré (null) : ce seul
 *  champ, ni `updatedAt` — la règle n'accepte que lui d'une personne de la réunion. `vu` : celui que l'écran
 *  montre ; la base en a un autre (relue juste avant, version en précondition) : `CompteRenduChange`, rien n'est écrit. */
export async function majCompteRendu(id: string, compteRendu: CompteRendu | null, vu: CompteRendu | null): Promise<void> {
  const headers = await authHeader();
  const lu = await fetch(`${FS_BASE}/evenements/${id}`, { headers });
  await checkRest(lu);
  const brut = (await lu.json()) as RawDoc;
  const actuel = fromFsEvenement(brut).compteRendu ?? null;
  if (actuel?.url !== vu?.url || actuel?.le !== vu?.le) throw new CompteRenduChange(actuel);
  const version = brut.updateTime ? `&currentDocument.updateTime=${encodeURIComponent(brut.updateTime)}` : "";
  const res = await fetch(`${FS_BASE}/evenements/${id}?updateMask.fieldPaths=compteRendu${version}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ fields: toFsFields({ compteRendu }) }),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  await checkRest(res);
  changed();
}

/** Supprime une réunion et ses sujets ensemble : une coupure ne laisse pas la réunion sans son ordre du jour. Qui peut
 *  supprimer la réunion mais pas tous ses sujets (coordination) : les siens d'abord, au mieux, puis la réunion. */
export async function deleteReunion(id: string, sujets: string[]): Promise<void> {
  if (!(await supprimerEnsemble([...sujets.map((s) => `evenements/${id}/sujets/${s}`), `evenements/${id}`]))) {
    const headers = await authHeader();
    await Promise.allSettled(sujets.map((s) => fetch(`${FS_BASE}/evenements/${id}/sujets/${s}`, { method: "DELETE", headers })));
    return deleteEvenement(id);
  }
  viderGardesTableau();
  changed();
}

export async function deleteEvenement(id: string): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/evenements/${id}`, { method: "DELETE", headers });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  await checkRest(res);
  changed();
}

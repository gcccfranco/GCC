import { expect, test } from "@playwright/test";
import { canSeeNomsInvites } from "../src/lib/access";
import { invitesParMembre } from "../src/lib/evenements/agenda";
import { SANS_NOM, desinscrire, inscrire, nomsInvitesPerimes, nomsInvitesValides } from "../src/lib/evenements/serveur";
import type { Evenement } from "../src/types/evenement";

// Lot BA (docs/spec-inscription-invites.md) : un membre inscrit ses invités, nommés, rattachés à lui.
// Noms inventés.

/** Repas du 10 octobre 2099 : la période d'inscription ne refuse rien, quel que soit le jour du test. */
const REPAS = {
  titre: "Repas de Noël", type: "eglise", pour: "eglise", date: "2099-10-10", heure: "12:30", heureFin: "", dateFin: "",
  lieu: "Salle polyvalente", description: "", liens: [], images: [], placesMax: 30, inscriptions: "ouvertes",
  inscriptionDebut: "", inscriptionFin: "", sansCompte: false, lienExterne: "", contact: "",
  organisateurUid: "uid-orga", organisateurNom: "Odile P.", epingle: false, expiresAt: null, inscrits: 0,
  createdAt: "2099-09-01T10:00:00Z", updatedAt: "2099-09-01T10:00:00Z",
};
const CAMILLE = { uid: "uid-camille", email: "camille@example.com" };
const HUGO = { uid: "uid-hugo", email: "hugo@example.com" };
const ODILE = { uid: "uid-orga", email: "odile@example.com" };

/** Une base Firestore simulée : les écritures s'appliquent aux documents (un appel voit le précédent). */
function base(docs: Record<string, Record<string, unknown>>) {
  let n = 0;
  const lire = async (chemin: string) => ({ exists: chemin in docs, data: () => docs[chemin] });
  type Ref = { path: string; id: string; get: () => ReturnType<typeof lire>; collection: (c: string) => { doc: (id?: string) => Ref } };
  const ref = (chemin: string): Ref => ({
    path: chemin,
    id: chemin.split("/").pop()!,
    get: () => lire(chemin),
    collection: (c) => ({ doc: (id) => ref(`${chemin}/${c}/${id ?? `auto-${++n}`}`) }),
  });
  const db = {
    collection: (c: string) => ({ doc: (id: string) => ref(`${c}/${id}`) }),
    runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>) => fn({
      get: (r: Ref) => lire(r.path),
      set: (r: Ref, d: Record<string, unknown>) => { docs[r.path] = d; },
      update: (r: Ref, d: Record<string, unknown>) => { docs[r.path] = { ...docs[r.path], ...d }; },
      delete: (r: Ref) => { delete docs[r.path]; },
    }),
  };
  return db as unknown as Parameters<typeof inscrire>[0];
}

const profils = {
  "users/uid-camille": { firstName: "Camille", lastName: "Bernard" },
  "users/uid-hugo": { firstName: "Hugo", lastName: "Lambert" },
  "users/uid-orga": { firstName: "Odile", lastName: "P." },
};
const ins = (db: Parameters<typeof inscrire>[0], user: typeof CAMILLE, ajouter: string[] = [], evenementId = "repas") =>
  inscrire(db, user, { evenementId, invites: 0, nomLibre: "", ajouter });

test("BA1 : un membre s'inscrit avec deux invités nommés ; chacun prend une place, les noms vont à part", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  const r = await ins(db, CAMILLE, ["Léa Martin", "  Paul   Durand "].map((n) => nomsInvitesValides([n])![0]));
  expect(r.inscrits).toBe(3);
  expect(docs["evenements/repas"].inscrits).toBe(3);
  // L'inscription garde sa forme : le nombre seulement, lu par tout membre.
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ uid: "uid-camille", nom: "Camille Bernard", invites: 2 });
  expect(docs["evenements/repas/inscriptions/uid-camille"]).not.toHaveProperty("liste");
  const invites = docs["evenements/repas/invites/uid-camille"] as { parUid: string; parNom: string; liste: { id: string; nom: string; le: string }[] };
  expect(invites).toMatchObject({ parUid: "uid-camille", parNom: "Camille Bernard" });
  expect(invites.liste.map((i) => i.nom)).toEqual(["Léa Martin", "Paul Durand"]);
  expect(new Set(invites.liste.map((i) => i.id)).size).toBe(2);
});

test("BA1 : plus tard, un ajout s'ajoute aux autres ; sans ajout, rien ne change", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin"]);
  const avant = docs["evenements/repas/inscriptions/uid-camille"].createdAt;
  const r = await ins(db, CAMILLE, ["Paul Durand"]);
  expect(r.inscrits).toBe(3);
  expect(r.invites.map((i) => i.nom)).toEqual(["Léa Martin", "Paul Durand"]);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 2, createdAt: avant });
  // Un second appel sans ajout (double appui) ne touche à rien.
  const r2 = await ins(db, CAMILLE);
  expect(r2.inscrits).toBe(3);
  expect(docs["evenements/repas"].inscrits).toBe(3);
  expect(r2.invites).toHaveLength(2);
});

test("BA1 : plafond par membre (5 par défaut, réglage de l'évènement, 0 = membres seulement)", async () => {
  expect(invitesParMembre({})).toBe(5);
  expect(invitesParMembre({ invitesParMembre: 0 })).toBe(0);
  expect(invitesParMembre({ invitesParMembre: 3 })).toBe(3);
  expect(invitesParMembre({ invitesParMembre: 99 })).toBe(10);
  const docs: Record<string, Record<string, unknown>> = {
    "evenements/repas": { ...REPAS, invitesParMembre: 2 },
    "evenements/membres": { ...REPAS, invitesParMembre: 0 },
    ...profils,
  };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Paul Durand"]);
  await expect(ins(db, CAMILLE, ["Inès Roux"])).rejects.toMatchObject({ status: 409, code: "tropDInvites" });
  expect(docs["evenements/repas"].inscrits).toBe(3);
  await expect(ins(db, HUGO, ["Inès Roux"], "membres")).rejects.toMatchObject({ status: 409, code: "tropDInvites" });
  await expect(ins(db, HUGO, [], "membres")).resolves.toMatchObject({ inscrits: 1 });
});

test("BA1 : ajout refusé complet, fermé ou commencé ; le retrait reste permis tant que ce n'est pas commencé", async () => {
  const docs: Record<string, Record<string, unknown>> = {
    "evenements/repas": { ...REPAS, placesMax: 3 },
    // Période automatique : commencé, il refuse (« Ouvertes » forcées ignorent le début, comme avant le lot).
    "evenements/passe": { ...REPAS, date: "2000-01-01", inscriptions: "auto" },
    ...profils,
  };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Paul Durand"]);
  // Complet : 3 sur 3.
  await expect(ins(db, CAMILLE, ["Inès Roux"])).rejects.toMatchObject({ status: 409, code: "complet" });
  // Fermé par le responsable : l'ajout est refusé, le retrait passe.
  docs["evenements/repas"] = { ...docs["evenements/repas"], inscriptions: "fermees" };
  await expect(ins(db, CAMILLE, ["Inès Roux"])).rejects.toMatchObject({ status: 409, code: "fermee" });
  const lea = (docs["evenements/repas/invites/uid-camille"].liste as { id: string; nom: string }[]).find((i) => i.nom === "Léa Martin")!;
  const r = await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: lea.id });
  expect(r.inscrits).toBe(2);
  expect(r.invites.map((i) => i.nom)).toEqual(["Paul Durand"]);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 1 });
  // Commencé : le membre ne retire plus rien ; le responsable si.
  docs["evenements/passe"] = { ...docs["evenements/passe"], inscrits: 2 };
  docs["evenements/passe/inscriptions/uid-camille"] = { uid: "uid-camille", nom: "Camille Bernard", invites: 1, createdAt: "1999-12-01T10:00:00Z" };
  docs["evenements/passe/invites/uid-camille"] = { parUid: "uid-camille", parNom: "Camille Bernard", liste: [{ id: "i1", nom: "Léa Martin", le: "1999-12-01T10:00:00Z" }] };
  await expect(desinscrire(db, CAMILLE, { evenementId: "passe", inscriptionId: null, inviteId: "i1" })).rejects.toMatchObject({ status: 409, code: "commencee" });
  await expect(ins(db, CAMILLE, ["Inès Roux"], "passe")).rejects.toMatchObject({ status: 409 });
  await expect(desinscrire(db, ODILE, { evenementId: "passe", inscriptionId: "uid-camille", inviteId: "i1" })).resolves.toMatchObject({ inscrits: 1 });
  expect(docs["evenements/passe/invites/uid-camille"]).toBeUndefined();
});

test("BA1 : se désinscrire retire aussi ses invités ; un autre membre ne retire rien", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Paul Durand"]);
  await ins(db, HUGO, ["Inès Roux"]);
  expect(docs["evenements/repas"].inscrits).toBe(5);
  const lea = (docs["evenements/repas/invites/uid-camille"].liste as { id: string }[])[0];
  await expect(desinscrire(db, HUGO, { evenementId: "repas", inscriptionId: "uid-camille", inviteId: lea.id })).rejects.toMatchObject({ status: 403 });
  await expect(desinscrire(db, HUGO, { evenementId: "repas", inscriptionId: null, inviteId: "inconnu" })).rejects.toMatchObject({ status: 404, code: "inviteIntrouvable" });
  const r = await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: null });
  expect(r.inscrits).toBe(2);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toBeUndefined();
  expect(docs["evenements/repas/invites/uid-camille"]).toBeUndefined();
  // Le responsable retire l'inscription entière d'Hugo, invitée comprise.
  await expect(desinscrire(db, ODILE, { evenementId: "repas", inscriptionId: "uid-hugo", inviteId: null })).resolves.toMatchObject({ inscrits: 0 });
  expect(docs["evenements/repas/invites/uid-hugo"]).toBeUndefined();
});

test("BA1 : les anciens invités sans nom restent comptés et se retirent un par un", async () => {
  const docs: Record<string, Record<string, unknown>> = {
    "evenements/repas": { ...REPAS, inscrits: 3 },
    "evenements/repas/inscriptions/uid-camille": { uid: "uid-camille", nom: "Camille Bernard", invites: 2, createdAt: "2099-09-02T10:00:00Z" },
    ...profils,
  };
  const db = base(docs);
  // Un ajout nommé s'ajoute aux deux sans nom.
  const r = await ins(db, CAMILLE, ["Léa Martin"]);
  expect(r.inscrits).toBe(4);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 3 });
  await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: SANS_NOM });
  await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: SANS_NOM });
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 1 });
  expect(docs["evenements/repas"].inscrits).toBe(2);
  // Plus aucun sans nom : le suivant est introuvable, Léa reste.
  await expect(desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: SANS_NOM })).rejects.toMatchObject({ status: 404 });
  expect((docs["evenements/repas/invites/uid-camille"].liste as { nom: string }[]).map((i) => i.nom)).toEqual(["Léa Martin"]);
});

test("BA1 : un client resté en cache (nombre d'invités sans noms) est refusé ; noms vides ou trop longs refusés", async () => {
  const db = base({ "evenements/repas": { ...REPAS }, ...profils });
  await expect(inscrire(db, CAMILLE, { evenementId: "repas", invites: 2, nomLibre: "" })).rejects.toMatchObject({ status: 409, code: "nomsInvites" });
  await expect(inscrire(db, CAMILLE, { evenementId: "repas", invites: 0, nomLibre: "" })).resolves.toMatchObject({ inscrits: 1 });
  expect(nomsInvitesValides(["Léa Martin", "王明"])).toEqual(["Léa Martin", "王明"]);
  expect(nomsInvitesValides([" "])).toBeNull();
  expect(nomsInvitesValides(["L"])).toBeNull();
  expect(nomsInvitesValides(["x".repeat(61)])).toBeNull();
  expect(nomsInvitesValides(Array(11).fill("Léa Martin"))).toBeNull();
  expect(nomsInvitesValides("Léa Martin")).toBeNull();
});

test("BA1 : les routes refusent un ajout sans jeton (401) et des noms invalides (400)", async ({ request }) => {
  const a = await request.post("/api/evenements/inscription", { data: { evenementId: "repas", ajouter: ["Léa Martin"] } });
  expect(a.status()).toBe(401);
  const b = await request.post("/api/evenements/inscription", { data: { evenementId: "repas", ajouter: [""] } });
  expect(b.status()).toBe(400);
  const c = await request.post("/api/evenements/desinscription", { data: { evenementId: "repas", inviteId: "x" } });
  expect(c.status()).toBe(401);
});

test("BA1 : les noms des invités se lisent par le membre qui invite et par qui gère (miroir de la règle)", () => {
  const e = { ...REPAS, id: "repas" } as unknown as Evenement;
  expect(canSeeNomsInvites(null, null, e, "uid-camille")).toBe(false);
  expect(canSeeNomsInvites(CAMILLE, null, e, "uid-camille")).toBe(true);
  expect(canSeeNomsInvites(HUGO, null, e, "uid-camille")).toBe(false);
  expect(canSeeNomsInvites(ODILE, null, e, "uid-camille")).toBe(true);
  expect(canSeeNomsInvites(HUGO, { responsabilites: ["orga"] }, e, "uid-camille", true)).toBe(true);
});

test("BA1 : les noms s'effacent 30 jours après l'évènement, ou quand il n'existe plus", () => {
  expect(nomsInvitesPerimes(null, "2026-12-12")).toBe(true);
  expect(nomsInvitesPerimes({ date: "2026-11-12", dateFin: "" }, "2026-12-12")).toBe(false);
  expect(nomsInvitesPerimes({ date: "2026-11-11", dateFin: "" }, "2026-12-12")).toBe(true);
  // Un camp sur plusieurs jours compte de sa fin.
  expect(nomsInvitesPerimes({ date: "2026-11-01", dateFin: "2026-11-20" }, "2026-12-12")).toBe(false);
  expect(nomsInvitesPerimes({ date: "", dateFin: "" }, "2026-12-12")).toBe(false);
});

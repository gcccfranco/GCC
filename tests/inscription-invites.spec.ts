import { expect, test } from "@playwright/test";
import { fenetreDuSite, repondreDansLeSite } from "./helpers/agencement";
import { coordination, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { canSeeNomsInvites } from "../src/lib/access";
import zh from "../src/locales/zh-CN.json";
import { invitesParMembre } from "../src/lib/evenements/agenda";
import { SANS_NOM, desinscrire, inscrire, nomsInvitesPerimes, nomsInvitesValides, purgerNomsInvites } from "../src/lib/evenements/serveur";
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
  const r = await ins(db, CAMILLE, ["Léa Martin", "  Tancrède   Durand "].map((n) => nomsInvitesValides([n])![0]));
  expect(r.inscrits).toBe(3);
  expect(docs["evenements/repas"].inscrits).toBe(3);
  // L'inscription garde sa forme : le nombre seulement, lu par tout membre.
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ uid: "uid-camille", nom: "Camille Bernard", invites: 2 });
  expect(docs["evenements/repas/inscriptions/uid-camille"]).not.toHaveProperty("liste");
  const invites = docs["evenements/repas/invites/uid-camille"] as { parUid: string; parNom: string; liste: { id: string; nom: string; le: string }[] };
  expect(invites).toMatchObject({ parUid: "uid-camille", parNom: "Camille Bernard" });
  expect(invites.liste.map((i) => i.nom)).toEqual(["Léa Martin", "Tancrède Durand"]);
  expect(new Set(invites.liste.map((i) => i.id)).size).toBe(2);
});

test("BA1 : plus tard, un ajout s'ajoute aux autres ; sans ajout, rien ne change", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin"]);
  const avant = docs["evenements/repas/inscriptions/uid-camille"].createdAt;
  const r = await ins(db, CAMILLE, ["Tancrède Durand"]);
  expect(r.inscrits).toBe(3);
  expect(r.invites.map((i) => i.nom)).toEqual(["Léa Martin", "Tancrède Durand"]);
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
  await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  await expect(ins(db, CAMILLE, ["Ombeline Roux"])).rejects.toMatchObject({ status: 409, code: "tropDInvites" });
  expect(docs["evenements/repas"].inscrits).toBe(3);
  await expect(ins(db, HUGO, ["Ombeline Roux"], "membres")).rejects.toMatchObject({ status: 409, code: "tropDInvites" });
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
  await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  // Complet : 3 sur 3.
  await expect(ins(db, CAMILLE, ["Ombeline Roux"])).rejects.toMatchObject({ status: 409, code: "complet" });
  // Fermé par le responsable : l'ajout est refusé, le retrait passe.
  docs["evenements/repas"] = { ...docs["evenements/repas"], inscriptions: "fermees" };
  await expect(ins(db, CAMILLE, ["Ombeline Roux"])).rejects.toMatchObject({ status: 409, code: "fermee" });
  const lea = (docs["evenements/repas/invites/uid-camille"].liste as { id: string; nom: string }[]).find((i) => i.nom === "Léa Martin")!;
  const r = await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: lea.id });
  expect(r.inscrits).toBe(2);
  expect(r).toMatchObject({ nombre: 1 }); // le nombre exact, pour l'écran du membre (audit, n° 408)
  expect(r.invites.map((i) => i.nom)).toEqual(["Tancrède Durand"]);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 1 });
  // Commencé : le membre ne retire plus rien ; le responsable si.
  docs["evenements/passe"] = { ...docs["evenements/passe"], inscrits: 2 };
  docs["evenements/passe/inscriptions/uid-camille"] = { uid: "uid-camille", nom: "Camille Bernard", invites: 1, createdAt: "1999-12-01T10:00:00Z" };
  docs["evenements/passe/invites/uid-camille"] = { parUid: "uid-camille", parNom: "Camille Bernard", liste: [{ id: "i1", nom: "Léa Martin", le: "1999-12-01T10:00:00Z" }] };
  await expect(desinscrire(db, CAMILLE, { evenementId: "passe", inscriptionId: null, inviteId: "i1" })).rejects.toMatchObject({ status: 409, code: "commencee" });
  await expect(ins(db, CAMILLE, ["Ombeline Roux"], "passe")).rejects.toMatchObject({ status: 409 });
  await expect(desinscrire(db, ODILE, { evenementId: "passe", inscriptionId: "uid-camille", inviteId: "i1" })).resolves.toMatchObject({ inscrits: 1 });
  expect(docs["evenements/passe/invites/uid-camille"]).toBeUndefined();
});

// Relecture du 12/12 : « Ouvertes » forcées, le serveur acceptait après le début un invité que l'écran n'offre plus et
// que le membre ne pouvait plus retirer.
test("relecture du 12/12 : « Ouvertes » forcées, un membre déjà inscrit n'ajoute plus d'invité une fois l'évènement commencé", async () => {
  const docs: Record<string, Record<string, unknown>> = {
    "evenements/ouvert": { ...REPAS, date: "2000-01-01", inscriptions: "ouvertes", inscrits: 1 },
    "evenements/ouvert/inscriptions/uid-camille": { uid: "uid-camille", nom: "Camille Bernard", invites: 0, createdAt: "1999-12-01T10:00:00Z" },
    ...profils,
  };
  const db = base(docs);
  await expect(ins(db, CAMILLE, ["Léa Martin"], "ouvert")).rejects.toMatchObject({ status: 409, code: "commencee" });
  expect(docs["evenements/ouvert"].inscrits).toBe(1);
  expect(docs["evenements/ouvert/invites/uid-camille"]).toBeUndefined();
  // Une inscription nouvelle reste possible (« Ouvertes » forcées ignorent le début, comme avant le lot).
  await expect(ins(db, HUGO, [], "ouvert")).resolves.toMatchObject({ inscrits: 2 });
});

test("relecture du 12/12 : un retrait d'invité rejoué (réponse perdue) rend l'état du moment, sans rien retirer de plus", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  const lea = (docs["evenements/repas/invites/uid-camille"].liste as { id: string }[])[0];
  await expect(desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: lea.id })).resolves.toMatchObject({ inscrits: 2 });
  const rejoue = await desinscrire(db, CAMILLE, { evenementId: "repas", inscriptionId: null, inviteId: lea.id });
  expect(rejoue.inscrits).toBe(2);
  expect(rejoue.invites.map((i) => i.nom)).toEqual(["Tancrède Durand"]);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 1 });
});

test("BA1 : se désinscrire retire aussi ses invités ; un autre membre ne retire rien", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  await ins(db, HUGO, ["Ombeline Roux"]);
  expect(docs["evenements/repas"].inscrits).toBe(5);
  const lea = (docs["evenements/repas/invites/uid-camille"].liste as { id: string }[])[0];
  await expect(desinscrire(db, HUGO, { evenementId: "repas", inscriptionId: "uid-camille", inviteId: lea.id })).rejects.toMatchObject({ status: 403 });
  // Un invité qui n'est pas (ou plus) dans la liste : rien ne s'écrit, l'état du moment est rendu (retrait rejouable).
  await expect(desinscrire(db, HUGO, { evenementId: "repas", inscriptionId: null, inviteId: "inconnu" })).resolves.toMatchObject({ inscrits: 5 });
  expect(docs["evenements/repas/inscriptions/uid-hugo"]).toMatchObject({ invites: 1 });
  expect((docs["evenements/repas/invites/uid-hugo"].liste as unknown[]).length).toBe(1);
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

// ─── BA3 : côté responsable, export, et ce qu'un autre membre voit ───────────

const LEA = { id: "i1", nom: "Léa Martin", le: "2099-09-02T10:00:00Z" };
const PAUL = { id: "i2", nom: "Tancrède Durand", le: "2099-09-03T22:30:00Z" };
/** Le repas avec Camille (deux invités nommés), Hugo (un invité d'avant le lot, sans nom) et Sophie (seule). */
const AVEC_INVITES: Record<string, Record<string, unknown>> = {
  "evenements/repas": { ...REPAS, inscrits: 6 },
  "evenements/repas/inscriptions/uid-camille": { uid: "uid-camille", nom: "Camille Bernard", invites: 2, createdAt: "2099-09-02T10:00:00Z" },
  "evenements/repas/invites/uid-camille": { parUid: "uid-camille", parNom: "Camille Bernard", liste: [LEA, PAUL] },
  "evenements/repas/inscriptions/uid-hugo": { uid: "uid-hugo", nom: "Hugo Lambert", invites: 1, createdAt: "2099-09-04T10:00:00Z" },
  "evenements/repas/inscriptions/uid-sophie": { uid: "uid-sophie", nom: "Sophie Girard", invites: 0, createdAt: "2099-09-05T10:00:00Z" },
};
const ORGA: FakeProfile = { uid: "uid-orga", email: "odile@example.com", firstName: "Odile", lastName: "P." };
/** Odile, de la coordination : le Back-Office lui est ouvert. */
const ORGA_BO: FakeProfile = { ...ORGA, ...coordination() };
const SOPHIE: FakeProfile = { uid: "uid-sophie", email: "sophie@example.com", firstName: "Sophie", lastName: "Girard" };
const DESINSCRIPTION = "**/api/evenements/desinscription";

test("BA3 : au Back-Office, chaque invité est sous son membre, « invité par », et se retire seul", async ({ page }) => {
  const db = await signInAs(page, ORGA_BO, AVEC_INVITES, "/back-office/evenements/repas");
  const inscrits = page.getByRole("region", { name: "Inscrits" });
  const camille = inscrits.getByRole("listitem").filter({ hasText: "Camille Bernard" }).first();
  await expect(camille.getByTestId("invites-de")).toContainText("Léa Martin · invité par Camille Bernard");
  await expect(camille.getByTestId("invites-de")).toContainText("Tancrède Durand · invité par Camille Bernard");
  await expect(inscrits.getByRole("listitem").filter({ hasText: "Hugo Lambert" })).toContainText("1 invité sans nom");
  // Sophie, venue seule : une rangée simple, sans accolade.
  await expect(inscrits.getByRole("listitem").filter({ hasText: "Sophie Girard" }).locator(".accolade")).toHaveCount(0);
  await expect(inscrits).toContainText("6sur 30 places · 3 inscrits, 3 invités");

  let sent: Record<string, string> | null = null;
  await page.route(DESINSCRIPTION, (route) => {
    sent = route.request().postDataJSON();
    // Ce que fait le serveur : la base relue par la carte suit.
    db.set("evenements/repas/inscriptions/uid-camille", { ...AVEC_INVITES["evenements/repas/inscriptions/uid-camille"], invites: 1 });
    db.set("evenements/repas/invites/uid-camille", { ...AVEC_INVITES["evenements/repas/invites/uid-camille"], liste: [PAUL] });
    return route.fulfill({ json: { ok: true, inscrits: 5, invites: [PAUL] } });
  });
  await camille.getByTestId("invites-de").getByText("Léa Martin").locator("xpath=..").getByRole("button", { name: "Retirer" }).click();
  await expect(fenetreDuSite(page)).toContainText("Retirer Léa Martin ?");
  await repondreDansLeSite(page, "Retirer");
  await expect(camille.getByTestId("invites-de")).not.toContainText("Léa Martin");
  await expect(camille.getByTestId("invites-de")).toContainText("Tancrède Durand");
  expect(sent).toEqual({ evenementId: "repas", inscriptionId: "uid-camille", inviteId: "i1" });
});

test("BA3 : retirer un membre qui a des invités le dit ; l'export a une ligne par personne et « Invité par »", async ({ page }) => {
  await signInAs(page, ORGA_BO, AVEC_INVITES, "/back-office/evenements/repas");
  const inscrits = page.getByRole("region", { name: "Inscrits" });
  await expect(inscrits.getByTestId("invites-de").first()).toBeVisible();
  const [fichier] = await Promise.all([page.waitForEvent("download"), inscrits.getByRole("button", { name: "Exporter" }).click()]);
  const texte = await (await fichier.createReadStream()).toArray().then((b) => Buffer.concat(b).toString("utf8"));
  const lignes = texte.replace(/^﻿/, "").split("\n");
  expect(lignes[0]).toBe("Nom;Invité par;Inscrit le");
  expect(lignes).toEqual(expect.arrayContaining([
    "Camille Bernard;;2099-09-02",
    "Léa Martin;Camille Bernard;2099-09-02",
    // Ajouté à 22:30 UTC : le lendemain à Paris.
    "Tancrède Durand;Camille Bernard;2099-09-04",
    "Hugo Lambert;;2099-09-04",
    "1 invité sans nom;Hugo Lambert;2099-09-04",
    "Sophie Girard;;2099-09-05",
  ]));
  expect(lignes).toHaveLength(7);

  // La route est simulée (la base du test ne change pas) : on vérifie la demande envoyée.
  let sent: Record<string, string> | null = null;
  await page.route(DESINSCRIPTION, (route) => { sent = route.request().postDataJSON(); return route.fulfill({ json: { ok: true, inscrits: 3, invites: [] } }); });
  await inscrits.getByRole("listitem").filter({ hasText: "Camille Bernard" }).getByRole("button", { name: "Retirer" }).first().click();
  await expect(fenetreDuSite(page)).toContainText("Ses 2 invités seront aussi retirés.");
  await repondreDansLeSite(page, "Retirer");
  await expect.poll(() => sent).toEqual({ evenementId: "repas", inscriptionId: "uid-camille" });
});

test("BA3 : un autre membre voit le nombre d'invités, jamais leurs noms, et ne demande aucun document d'invités", async ({ page }) => {
  const demandes: string[] = [];
  page.on("request", (r) => { if (/\/invites(\/|:)|collectionId.{0,4}invites/.test(decodeURIComponent(r.url()) + (r.postData() ?? ""))) demandes.push(r.url()); });
  await signInAs(page, SOPHIE, AVEC_INVITES, "/evenements/repas");
  await expect(page.getByTestId("fiche-carte").getByText("Inscrit", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Voir les inscrits (6)" }).click();
  const liste = page.getByRole("list", { name: "Inscrits" });
  await expect(liste).toContainText("Camille Bernard · 2 invités");
  await expect(liste).toContainText("Hugo Lambert · 1 invité");
  await expect(liste).not.toContainText("Léa Martin");
  await expect(page.getByTestId("invites-de")).toHaveCount(0);
  expect(demandes, "aucune lecture des invités d'un autre").toEqual([]);
});

test("BA3 : sur la fiche, l'organisateur voit les invités de chacun et en retire un", async ({ page }) => {
  await signInAs(page, ORGA, AVEC_INVITES, "/evenements/repas");
  let corps: unknown = null;
  await page.route(DESINSCRIPTION, (route) => {
    corps = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true, inscrits: 5, invites: [] } });
  });
  const panneau = page.getByRole("region", { name: "Inscriptions", exact: true });
  await panneau.getByRole("button", { name: "Voir les inscrits (6)" }).click();
  await expect(panneau.getByRole("listitem").filter({ hasText: "Camille Bernard" }).first()).toContainText("Léa Martin");
  await expect(panneau.getByRole("listitem").filter({ hasText: "Camille Bernard" }).first()).toContainText("Tancrède Durand");
  const hugo = panneau.getByRole("listitem").filter({ hasText: "Hugo Lambert" });
  await expect(hugo).toContainText("1 invité sans nom");
  await hugo.getByRole("button", { name: "Retirer un invité sans nom de Hugo Lambert", exact: true }).click();
  await expect(fenetreDuSite(page)).toContainText("Retirer un invité sans nom ?");
  await repondreDansLeSite(page, "Retirer");
  await expect(hugo.getByTestId("invites-de")).toHaveCount(0);
  await expect(hugo).not.toContainText("invité");
  expect(corps).toEqual({ evenementId: "repas", inscriptionId: "uid-hugo", inviteId: SANS_NOM });
  // Les noms se sont lus : aucun message d'erreur.
  await expect(panneau.getByRole("alert")).toHaveCount(0);
});

// Relecture du 12/12 : l'assertion ci-dessus ne pouvait pas échouer (la lecture des noms réussissait toujours).
for (const [cas, docs, attendu] of [
  ["des inscrits ont des invités : le message le dit", AVEC_INVITES, 1],
  ["aucun inscrit n'a d'invité : rien à dire", { "evenements/repas": { ...REPAS, inscrits: 1 }, "evenements/repas/inscriptions/uid-sophie": AVEC_INVITES["evenements/repas/inscriptions/uid-sophie"] }, 0],
] as const) {
  test(`relecture du 12/12 : sur la fiche, noms des invités illisibles pour l'organisateur, ${cas}`, async ({ page }) => {
    await signInAs(page, ORGA, docs, "/evenements/repas");
    await page.route("**:runQuery", (route) => {
      const corps = route.request().postDataJSON() as { structuredQuery?: { from?: { collectionId: string }[] } };
      return corps.structuredQuery?.from?.[0]?.collectionId === "invites" ? route.fulfill({ status: 403, json: {} }) : route.fallback();
    });
    await page.reload();
    const panneau = page.getByRole("region", { name: "Inscriptions", exact: true });
    await panneau.getByRole("button", { name: /^Voir les inscrits/ }).click();
    await expect(panneau.getByRole("listitem").first()).toBeVisible();
    await expect(panneau.getByText("Les noms des invités n'ont pas pu être lus. Recharge la page.")).toHaveCount(attendu);
    await expect(panneau).not.toContainText("sans nom");
  });
}

// ─── BA4 : « Invités par membre » au formulaire, repris par « Dupliquer » ────

test("BA4 : le formulaire règle « Invités par membre » à la place de la case ; « sans compte » d'avant reste en base", async ({ page }) => {
  const docs = { "evenements/repas": { ...REPAS, sansCompte: true, invitesParMembre: 2 } };
  const db = await signInAs(page, ORGA_BO, docs, "/back-office/evenements/repas/modifier");
  await page.getByText("Plus d'options").click();
  const menu = page.getByLabel("Invités par membre");
  await expect(menu).toHaveValue("2");
  await expect(menu.locator("option")).toHaveCount(11);
  await expect(menu.locator("option").first()).toHaveText("0 — membres seulement");
  await expect(page.getByText("Chaque invité est nommé et prend une place.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Les personnes sans compte peuvent s'inscrire" })).toHaveCount(0);
  await menu.selectOption("0");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => db.writes.find((w) => w.method === "PATCH" && w.path === "evenements/repas")?.data)
    .toMatchObject({ invitesParMembre: 0 });
  // Seul ce qui a changé s'écrit (audit, n° 97) : « sans compte » reste tel qu'il était.
  expect(db.doc("evenements/repas")).toMatchObject({ invitesParMembre: 0, sansCompte: true });
});

test("BA4 : « Dupliquer » reprend « Invités par membre » ; sans réglage, 5", async ({ page }) => {
  const docs = { "evenements/repas": { ...REPAS, invitesParMembre: 2 }, "evenements/fete": { ...REPAS, titre: "Fête" } };
  await signInAs(page, ORGA_BO, docs, "/back-office/evenements/nouveau?from=repas");
  await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Repas de Noël");
  await page.getByText("Plus d'options").click();
  await expect(page.getByLabel("Invités par membre")).toHaveValue("2");
  await page.goto("/back-office/evenements/nouveau?from=fete");
  await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Fête");
  await page.getByText("Plus d'options").click();
  await expect(page.getByLabel("Invités par membre")).toHaveValue("5");
});

test("relecture BA : « Dupliquer » un évènement « sans compte » d'avant le lot crée un évènement sans « sans compte »", async ({ page }) => {
  const docs = { "evenements/repas": { ...REPAS, sansCompte: true, invitesParMembre: 2 } };
  const db = await signInAs(page, ORGA_BO, docs, "/back-office/evenements/nouveau?from=repas");
  await page.route("**/api/push/notify-evenement", (route) => route.fulfill({ json: { ok: true } }));
  await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Repas de Noël");
  await page.getByLabel("Date", { exact: true }).fill("2099-12-24");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await expect.poll(() => db.writes.find((w) => w.method === "POST" && /^evenements\/[^/]+$/.test(w.path))?.data)
    .toMatchObject({ titre: "Repas de Noël", sansCompte: false, invitesParMembre: 2 });
  expect(db.doc("evenements/repas")).toMatchObject({ sansCompte: true });
});


// ─── Relecture de fin de lot : appels rejoués, lectures ratées, parcours du membre ─

test("relecture BA : un ajout rejoué (réponse perdue) n'ajoute pas deux fois les mêmes invités", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  // « Confirmer » renvoyé tel quel, puis « Ajouter » renvoyé avec une autre casse : rien ne double.
  const r = await ins(db, CAMILLE, ["Léa Martin", "Tancrède Durand"]);
  await ins(db, CAMILLE, ["léa martin"]);
  expect(r.inscrits).toBe(3);
  expect(docs["evenements/repas"].inscrits).toBe(3);
  expect(docs["evenements/repas/inscriptions/uid-camille"]).toMatchObject({ invites: 2 });
  expect((docs["evenements/repas/invites/uid-camille"].liste as { nom: string }[]).map((i) => i.nom)).toEqual(["Léa Martin", "Tancrède Durand"]);
  // Un nom nouveau parmi des anciens s'ajoute seul.
  await ins(db, CAMILLE, ["Tancrède Durand", "Ombeline Roux"]);
  expect(docs["evenements/repas"].inscrits).toBe(4);
});

test("relecture BA : un même nom deux fois dans une requête ne compte qu'une fois", async () => {
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS }, ...profils };
  const db = base(docs);
  const r = await ins(db, CAMILLE, ["Léa Martin", "LÉA MARTIN", "Tancrède Durand"]);
  expect(r.inscrits).toBe(3);
  expect(r.invites.map((i) => i.nom)).toEqual(["Léa Martin", "Tancrède Durand"]);
});

test("relecture BA : deux lignes du même nom dans la feuille, ou un nom déjà dans sa liste, sont signalés sans rien envoyer", async ({ page }) => {
  await signInAs(page, SOPHIE, { "evenements/repas": { ...REPAS } }, "/evenements/repas");
  const envois: unknown[] = [];
  await page.route(INSCRIPTION, (route) => { envois.push(route.request().postDataJSON()); return route.fulfill({ status: 500, json: {} }); });
  await page.getByRole("button", { name: "S'inscrire", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter un invité" }).click();
  await page.getByRole("textbox", { name: "Prénom et nom" }).last().fill("Léa Martin");
  await page.getByRole("button", { name: "Ajouter un invité" }).click();
  await page.getByRole("textbox", { name: "Prénom et nom" }).last().fill("léa  martin");
  await page.getByRole("button", { name: "Confirmer · 3 places" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "« léa martin » est déjà dans ta liste." })).toBeVisible();
  expect(envois).toEqual([]);
});

test("relecture BA : « Ajouter » un nom déjà dans sa liste le dit, sans rien envoyer", async ({ page }) => {
  await signInAs(page, CAMILLE_P, AVEC_INVITES, "/evenements/repas");
  const envois: unknown[] = [];
  await page.route(INSCRIPTION, (route) => { envois.push(route.request().postDataJSON()); return route.fulfill({ status: 500, json: {} }); });
  const mesInvites = page.getByTestId("mes-invites");
  await expect(mesInvites.getByRole("listitem")).toHaveCount(2);
  await mesInvites.getByRole("button", { name: "Ajouter un invité" }).click();
  await mesInvites.getByRole("textbox", { name: "Prénom et nom" }).fill("Tancrède Durand");
  await mesInvites.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "« Tancrède Durand » est déjà dans ta liste." })).toBeVisible();
  expect(envois).toEqual([]);
});

test("relecture BA : un invité sans nom d'une inscription sans compte rend sa place au plafond sans compte", async () => {
  const docs: Record<string, Record<string, unknown>> = {
    "evenements/repas": { ...REPAS, inscrits: 3, inscritsSansCompte: 3, sansCompte: true },
    "evenements/repas/inscriptions/anonyme1": { uid: null, nom: "Noé R.", invites: 2, createdAt: "2099-09-02T10:00:00Z" },
    ...profils,
  };
  const db = base(docs);
  await desinscrire(db, ODILE, { evenementId: "repas", inscriptionId: "anonyme1", inviteId: SANS_NOM });
  expect(docs["evenements/repas"]).toMatchObject({ inscrits: 2, inscritsSansCompte: 2 });
  await desinscrire(db, ODILE, { evenementId: "repas", inscriptionId: "anonyme1", inviteId: null });
  expect(docs["evenements/repas"]).toMatchObject({ inscrits: 0, inscritsSansCompte: 0 });
});

test("relecture BA : un inviteId ou un inscriptionId mal formé est refusé (400), jamais lu « tout désinscrire »", async ({ request }) => {
  for (const data of [{ evenementId: "repas", inviteId: "a/b" }, { evenementId: "repas", inviteId: 3 }, { evenementId: "repas", inscriptionId: "../x" }]) {
    expect((await request.post("/api/evenements/desinscription", { data })).status(), JSON.stringify(data)).toBe(400);
  }
});

test("relecture BA : la purge efface les noms d'un évènement fini depuis plus de 30 jours ou disparu, et rien d'autre", async () => {
  const effaces: string[] = [];
  const lectures: string[] = [];
  const evenements: Record<string, Record<string, unknown> | undefined> = {
    ancien: { date: "2026-10-01", dateFin: "" }, recent: { date: "2026-12-01", dateFin: "" }, disparu: undefined,
  };
  const invite = (collection: string, id: string) => ({
    ref: {
      parent: { parent: { path: `${collection}/${id}`, parent: { id: collection }, get: async () => { lectures.push(`${collection}/${id}`); return { exists: !!evenements[id], data: () => evenements[id] }; } } },
      delete: async () => { effaces.push(`${collection}/${id}`); },
    },
  });
  const db = { collectionGroup: (c: string) => ({ get: async () => ({ docs: c === "invites"
    ? [invite("evenements", "ancien"), invite("evenements", "ancien"), invite("evenements", "recent"), invite("evenements", "recent"), invite("evenements", "disparu"), invite("fetes", "ancien")] : [] }) }) };
  const n = await purgerNomsInvites(db as unknown as Parameters<typeof purgerNomsInvites>[0], "2026-12-12");
  expect(n).toBe(3);
  expect(effaces).toEqual(["evenements/ancien", "evenements/ancien", "evenements/disparu"]);
  // Relecture du 12/12 : un évènement se lit une fois, pas une fois par membre qui a des invités.
  expect(lectures).toEqual(["evenements/ancien", "evenements/recent", "evenements/disparu"]);
});

const CAMILLE_P: FakeProfile = { ...CAMILLE, firstName: "Camille", lastName: "Bernard" };
const INSCRIPTION = "**/api/evenements/inscription";

test("relecture BA, critère 2 : le membre ajoute un invité en place, puis en retire un nommé après confirmation", async ({ page }) => {
  await signInAs(page, CAMILLE_P, AVEC_INVITES, "/evenements/repas");
  const mesInvites = page.getByTestId("mes-invites");
  await expect(mesInvites.getByRole("listitem")).toHaveText([/Léa Martin/, /Tancrède Durand/]);
  let ajout: unknown = null;
  await page.route(INSCRIPTION, (route) => {
    ajout = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true, inscrits: 7, mine: { id: "uid-camille", uid: "uid-camille", nom: "Camille Bernard", invites: 3 },
      invites: [LEA, PAUL, { id: "i3", nom: "Ombeline Roux", le: "2099-09-06T10:00:00Z" }] } });
  });
  await mesInvites.getByRole("button", { name: "Ajouter un invité" }).click();
  await mesInvites.getByRole("textbox", { name: "Prénom et nom" }).fill("Ombeline Roux");
  await mesInvites.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(mesInvites.getByRole("listitem")).toHaveText([/Léa Martin/, /Tancrède Durand/, /Ombeline Roux/]);
  expect(ajout).toEqual({ evenementId: "repas", ajouter: ["Ombeline Roux"] });

  let retrait: unknown = null;
  await page.route(DESINSCRIPTION, (route) => {
    retrait = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true, inscrits: 6, invites: [PAUL, { id: "i3", nom: "Ombeline Roux", le: "2099-09-06T10:00:00Z" }] } });
  });
  await mesInvites.getByRole("button", { name: "Retirer Léa Martin" }).click();
  await expect(fenetreDuSite(page)).toContainText("Retirer Léa Martin ?");
  await repondreDansLeSite(page, "Retirer");
  await expect(mesInvites.getByRole("listitem")).toHaveText([/Tancrède Durand/, /Ombeline Roux/]);
  expect(retrait).toEqual({ evenementId: "repas", inviteId: "i1" });
});

test("relecture BA : « 0 — membres seulement », la feuille n'offre que « Confirmer · 1 place », sans accolade", async ({ page }) => {
  await signInAs(page, SOPHIE, { "evenements/repas": { ...REPAS, invitesParMembre: 0 } }, "/evenements/repas");
  await page.getByRole("button", { name: "S'inscrire", exact: true }).click();
  await expect(page.getByText("Je viens")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter un invité" })).toHaveCount(0);
  await expect(page.locator("form .accolade")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Confirmer · 1 place" })).toBeVisible();
});

test("relecture BA : au plafond, « N invités au plus » remplace « Ajouter un invité »", async ({ page }) => {
  await signInAs(page, CAMILLE_P, { ...AVEC_INVITES, "evenements/repas": { ...REPAS, inscrits: 6, invitesParMembre: 2 } }, "/evenements/repas");
  const mesInvites = page.getByTestId("mes-invites");
  await expect(mesInvites.getByRole("listitem")).toHaveCount(2);
  await expect(mesInvites).toContainText("2 invités au plus");
  await expect(mesInvites.getByRole("button", { name: "Ajouter un invité" })).toHaveCount(0);
});

test("relecture BA, 中文 : la fiche montre « 我的同行 », les noms et « 移除 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await signInAs(page, CAMILLE_P, AVEC_INVITES, "/evenements/repas");
  const liste = page.getByRole("list", { name: zh.evenements.mesInvites });
  await expect(liste.getByRole("listitem")).toHaveText([/Léa Martin/, /Tancrède Durand/]);
  await expect(liste.getByRole("button", { name: zh.evenements.retirerNom.replace("{{nom}}", "Léa Martin") })).toBeVisible();
  await expect(page.getByRole("button", { name: zh.evenements.ajouterInvite })).toBeVisible();
});

test("relecture BA : noms illisibles (règle refusée) → le nombre seul, un message, pas d'export ; jamais « sans nom »", async ({ page }) => {
  await signInAs(page, ORGA_BO, AVEC_INVITES, "/back-office/evenements/repas");
  // Posée après la session simulée : la requête des invités est refusée, les autres passent.
  await page.route("**:runQuery", (route) => {
    const corps = route.request().postDataJSON() as { structuredQuery?: { from?: { collectionId: string }[] } };
    return corps.structuredQuery?.from?.[0]?.collectionId === "invites" ? route.fulfill({ status: 403, json: {} }) : route.fallback();
  });
  await page.reload();
  const inscrits = page.getByRole("region", { name: "Inscrits" });
  await expect(inscrits.getByRole("alert")).toHaveText("Les noms des invités n'ont pas pu être lus. Recharge la page.");
  await expect(inscrits).toContainText("Camille Bernard · 2 invités");
  await expect(inscrits).not.toContainText("sans nom");
  await expect(inscrits.getByTestId("invites-de")).toHaveCount(0);
  await expect(inscrits.getByRole("button", { name: "Exporter" })).toHaveCount(0);
});

test("relecture BA : côté membre, une lecture ratée de ses invités le dit, sans « sans nom » à retirer", async ({ page }) => {
  await signInAs(page, CAMILLE_P, AVEC_INVITES, "/evenements/repas");
  await page.route("**/evenements/repas/invites/uid-camille", (route) => route.fulfill({ status: 500, json: {} }));
  await page.reload();
  const mesInvites = page.getByTestId("mes-invites");
  await expect(mesInvites.getByRole("alert")).toHaveText("Les noms des invités n'ont pas pu être lus. Recharge la page.");
  await expect(mesInvites).not.toContainText("sans nom");
  await expect(page.getByText("Inscrit · 2 invités")).toBeVisible();
});

// Relecture du 12/12 : la branche « ajout refusé » de la fiche n'avait pas de test.
test("relecture du 12/12 : complet, « Ajouter un invité » laisse place à « Complet · Tu peux encore retirer un invité. »", async ({ page }) => {
  await signInAs(page, CAMILLE_P, { ...AVEC_INVITES, "evenements/repas": { ...REPAS, inscrits: 6, placesMax: 6 } }, "/evenements/repas");
  const mesInvites = page.getByTestId("mes-invites");
  await expect(mesInvites.getByRole("listitem")).toHaveCount(2);
  await expect(mesInvites).toContainText("Complet · Tu peux encore retirer un invité.");
  await expect(mesInvites.getByRole("button", { name: "Ajouter un invité" })).toHaveCount(0);
  await expect(mesInvites.getByRole("button", { name: "Retirer Léa Martin" })).toBeVisible();
});

// Relecture du 12/12 : un nom fait d'espaces passait le champ, et le serveur le refusait sans dire pourquoi.
test("relecture du 12/12 : un nom d'invité fait d'espaces est signalé sans rien envoyer, à l'inscription comme à l'ajout", async ({ page }) => {
  let envois = 0;
  await signInAs(page, CAMILLE_P, AVEC_INVITES, "/evenements/repas");
  await page.route(INSCRIPTION, (route) => { envois++; return route.fulfill({ status: 400, json: { error: "Requête incomplète" } }); });
  const mesInvites = page.getByTestId("mes-invites");
  await mesInvites.getByRole("button", { name: "Ajouter un invité" }).click();
  await mesInvites.getByRole("textbox", { name: "Prénom et nom" }).fill("    ");
  await mesInvites.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText("Écris le prénom et le nom de chaque invité.")).toBeVisible();
  expect(envois).toBe(0);
});

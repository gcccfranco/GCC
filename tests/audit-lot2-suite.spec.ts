import "./helpers/cleFirebase";
import { expect, test, type Page, type Request } from "@playwright/test";
import { coordination, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { interdireDialoguesNatifs, repondreDansLeSite } from "./helpers/agencement";
import { cheminDe, collectionLue, panne, retenir } from "./helpers/pannes";

// Audit, lot 2, suite (docs/spec-corrections-audit-lot-2.md) : les défauts du second passage et ceux vus sur iPad.
// Firestore, planning, routes et date simulés ; personnes fictives.

const LE = "2026-10-01T10:00:00Z";
const LEANDRE: FakeProfile = { uid: "uid-leandre", email: "leandre@example.com", firstName: "Léandre", lastName: "Mazurier" };
const COORD: FakeProfile = { uid: "uid-sidonie", email: "sidonie@example.com", firstName: "Sidonie", lastName: "Arnaud", ...coordination() };
type Docs = Record<string, Record<string, unknown>>;

const alerte = (page: Page, texte: string) => page.getByRole("alert").filter({ hasText: texte });

// ─── Salles ──────────────────────────────────────────────────────────────────

const reservation = (r: Record<string, unknown>) => ({ salle: "paix", pour: "", quoi: "Sketch", auteurUid: "uid-oriane", auteurNom: "Oriane", createdAt: LE, updatedAt: LE, ...r });
const MIENNE = reservation({ salle: "reunion", date: "2026-11-15", debut: "19:00", fin: "20:30", quoi: "Préparation", auteurUid: "uid-leandre", auteurNom: "Léandre" });
const NOEL = {
  nom: "Noël 2026", fete: "noel", annee: 2026, jourJ: "2026-12-24", debut: "2026-10-01", ouvert: true, plages: [{ jour: 0, debut: "14:00", fin: "19:00" }], duree: 60,
  passages: [], createdBy: "uid-ines", updatedAt: LE,
};

/** Dimanche 15 novembre 2026, 14:00 à Paris. */
async function salles(page: Page, { docs = {}, adresse = "/evenements/salles", vue = "liste" }: { docs?: Docs; adresse?: string; vue?: string } = {}): Promise<FakeDb> {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-11-15T14:00:00+01:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript((v) => { try { localStorage.setItem("gcc-salles-vue", v); } catch {} }, vue);
  return signInAs(page, LEANDRE, { "reservations/r-leandre": MIENNE, ...docs }, adresse);
}
const feuille = (page: Page) => page.getByRole("dialog", { name: /^(Réserver une salle|Modifier la réservation)$/ });
const reserver = async (page: Page) => { await page.getByRole("button", { name: "Réserver une salle" }).click(); return feuille(page); };
/** Salle Amour ce soir, libre. */
async function remplir(f: ReturnType<typeof feuille>) {
  await f.getByLabel("De", { exact: true }).fill("20:00");
  await f.getByLabel("À", { exact: true }).fill("21:00");
  await f.getByLabel("Pour quoi").fill("Chorale");
  await f.getByRole("radio", { name: /Salle Amour/ }).click();
}
const bloc = (page: Page, id: string, debut: string) => page.locator(`[data-grille-salles] [data-colonne="${id}"] [data-bloc][data-debut="${debut}"]`);
async function modifier(page: Page, id: string, debut: string) {
  await bloc(page, id, debut).click();
  await page.getByRole("dialog").filter({ has: page.getByText(/Inscrit par/) }).getByRole("button", { name: "Modifier", exact: true }).click();
  return feuille(page);
}
const ecritures = (db: FakeDb, debut: string) => db.writes.filter((w) => w.path.startsWith(debut));
const illisible = /n'ont pas pu être lus : l'état peut être incomplet/;

test("n° 273 : une réservation déplacée par un autre depuis l'ouverture de la page n'est pas remise en place ; on le dit", async ({ page }) => {
  const db = await salles(page, { vue: "grille" });
  const f = await modifier(page, "reunion", "19:00");
  await f.getByLabel("Pour quoi").fill("Répétition");
  db.set("reservations/r-leandre", { ...MIENNE, debut: "16:00", fin: "17:00", updatedAt: "2026-11-15T12:59:00Z" });
  await f.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(f.getByRole("alert")).toContainText("modifiée ou annulée entre-temps");
  expect(ecritures(db, "reservations/")).toEqual([]);
  // Rouverte, la feuille part de ce qui est en base.
  await page.keyboard.press("Escape");
  await expect(f).toBeHidden();
  const g = await modifier(page, "reunion", "16:00");
  await g.getByLabel("Pour quoi").fill("Répétition");
  await g.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(g).toBeHidden();
  expect(db.doc("reservations/r-leandre")).toMatchObject({ debut: "16:00", fin: "17:00", quoi: "Répétition" });
});

test("n° 273 : changée entre la relecture et l'écriture, la version lue l'emporte : rien ne s'écrit", async ({ page }) => {
  const db = await salles(page, { vue: "grille" });
  const f = await modifier(page, "reunion", "19:00");
  await f.getByLabel("Pour quoi").fill("Répétition");
  const envoi = await retenir(page, (r) => r.method() === "PATCH" && cheminDe(r) === "reservations/r-leandre");
  await f.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect.poll(envoi.retenues).toBe(1);
  db.set("reservations/r-leandre", { ...MIENNE, debut: "16:00", fin: "17:00", updatedAt: "2026-11-15T12:59:00Z" });
  envoi.lacher();
  await expect(f.getByRole("alert")).toContainText("modifiée ou annulée entre-temps");
  expect(db.doc("reservations/r-leandre")).toMatchObject({ debut: "16:00", quoi: "Préparation" });
});

test("n° 380 : fêtes illisibles à l'ouverture, la Grande salle ne se réserve pas comme libre le jour J", async ({ page }) => {
  await salles(page, { docs: { "programmes/noel-2026": { ...NOEL, jourJ: "2026-11-20" } }, adresse: "/moi" });
  const p = await panne(page, (r) => collectionLue(r) === "programmes");
  await page.goto("/evenements/salles");
  await expect(alerte(page, "l'état peut être incomplet")).toBeVisible();
  const f = await reserver(page);
  await f.getByLabel("Date").fill("2026-11-20");
  await expect(f.getByText("Les salles de ce jour n'ont pas pu être lues.")).toBeVisible();
  await expect(f.getByRole("button", { name: "Réserver", exact: true })).toBeDisabled();
  p.active = false;
  await f.getByRole("button", { name: "Réessayer" }).click();
  await expect(f.locator('[data-salle="grande"] input')).toBeDisabled();
});

test("n° 381 : modifier une réservation de la Grande salle en saison ne dit pas « réservé à » à qui y a droit", async ({ page }) => {
  await salles(page, { vue: "grille", docs: { "programmes/noel-2026": NOEL, "reservations/r-grande": reservation({ salle: "grande", date: "2026-11-15", debut: "20:00", fin: "21:00", quoi: "Chorale", auteurUid: "uid-leandre", auteurNom: "Léandre" }) } });
  const f = await modifier(page, "grande", "20:00");
  await expect(f.getByRole("radio", { name: /Grande salle/ })).toBeChecked();
  await expect(f.getByText(/réservé à/)).toHaveCount(0);
  await expect(f.locator("[data-fete-question]")).toHaveCount(0);
});

test("n° 382 : au retour au premier plan, « maintenant » avance ; le lendemain, la page est à aujourd'hui", async ({ page }) => {
  await salles(page, { docs: { "reservations/r-paix": reservation({ date: "2026-11-15", debut: "20:00", fin: "21:00" }), "reservations/r-demain": reservation({ date: "2026-11-16", debut: "09:00", fin: "11:00", quoi: "Ménage" }) } });
  const etat = page.locator('li[data-salle="paix"] [data-etat]');
  const revenir = async (a: string) => {
    await page.clock.setFixedTime(new Date(a));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  await expect(etat).toContainText("jusqu'à 14:30");
  await revenir("2026-11-15T20:30:00+01:00");
  await expect(etat).toContainText("jusqu'à 21:00");
  await revenir("2026-11-16T10:00:00+01:00");
  await expect(page.locator("[data-contexte-salles]")).toContainText(/lundi 16 novembre/i);
  await expect(page.getByLabel("Heure").first()).toHaveValue("maintenant");
  await expect(etat).toContainText("Ménage jusqu'à 11:00");
});

test("n° 383 : l'avertissement part quand la lecture réussit, par « Réessayer » comme après une réservation", async ({ page }) => {
  await salles(page, { adresse: "/moi" });
  const p = await panne(page, (r) => collectionLue(r) === "reservations");
  await page.goto("/evenements/salles");
  await expect(alerte(page, "l'état peut être incomplet")).toBeVisible();
  p.active = false;
  await alerte(page, "l'état peut être incomplet").getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText(illisible)).toHaveCount(0);
  await expect(page.locator('li[data-salle="reunion"]')).toContainText("Préparation");
  p.active = true;
  await page.reload();
  await expect(page.getByText(illisible)).toBeVisible();
  p.active = false;
  const f = await reserver(page);
  await remplir(f);
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(f).toBeHidden();
  await expect(page.locator('li[data-salle="reunion"]')).toContainText("Préparation");
  await expect(page.getByText(illisible)).toHaveCount(0);
});

test("n° 384 : « Des personnes… », comptes refusés : dit, et « Réessayer » les lit", async ({ page }) => {
  await salles(page, { docs: { "users/uid-oriane": { email: "oriane@example.com", firstName: "Oriane", lastName: "Vasseur" } } });
  const f = await reserver(page);
  const p = await panne(page, (r) => collectionLue(r) === "users");
  await f.getByLabel("Pour qui").selectOption({ label: "Des personnes…" });
  const a = f.getByRole("alert").filter({ has: page.getByRole("button", { name: "Réessayer" }) });
  await expect(a).toBeVisible();
  p.active = false;
  await a.getByRole("button", { name: "Réessayer" }).click();
  await f.getByLabel(/Chercher/).fill("Oriane");
  await expect(f.getByText(/Oriane/).first()).toBeVisible();
});

test("n° 416 : l'échec d'une réservation se lit au-dessus du bouton, sans faire défiler", async ({ page }) => {
  await salles(page);
  const f = await reserver(page);
  await remplir(f);
  await panne(page, (r) => r.method() === "POST" && cheminDe(r) === "reservations");
  const bouton = f.getByRole("button", { name: "Réserver", exact: true });
  await bouton.click();
  const a = f.getByRole("alert");
  await expect(a).toContainText("n'a pas pu être enregistrée");
  await expect(a).toBeInViewport({ ratio: 1 });
  const [ba, bb] = [(await a.boundingBox())!, (await bouton.boundingBox())!];
  expect(ba.y + ba.height).toBeLessThanOrEqual(bb.y);
  // Rien ne le recouvre : le point au milieu du message est le message.
  expect(await a.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
});

test("n° 422 : la fin suit le début et garde la durée ; choisie, elle ne bouge que si le début la dépasse", async ({ page }) => {
  await salles(page);
  const f = await reserver(page);
  const [de, a] = [f.getByLabel("De", { exact: true }), f.getByLabel("À", { exact: true })];
  await expect(a).toHaveValue("15:00");
  await de.fill("18:00");
  await expect(a).toHaveValue("19:00");
  await a.fill("20:30");
  await de.fill("19:00");
  await expect(a).toHaveValue("20:30");
  await de.fill("21:00");
  await expect(a).toHaveValue("23:30");
  // Au clavier, l'heure arrive avant les minutes : la durée se garde quand même.
  await de.fill("18:00");
  await a.fill("19:00");
  await de.fill("20:00");
  await de.fill("20:30");
  await expect(a).toHaveValue("21:30");
  await de.fill("23:45");
  await expect(a).toHaveValue("23:59");
});

// ─── Fêtes ───────────────────────────────────────────────────────────────────

const PASSAGES = [
  { id: "p1aaaaaa", titre: "Ouverture", quoi: "Chant", qui: ["Gp Paix"] },
  { id: "p2bbbbbb", titre: "Les bergers", quoi: "Danse", qui: ["Gp Joie"] },
];
const setlist = (passage: string) => ({
  title: `Noël 2026 · ${passage}`, leader: "Ruth K.", category: "Noël", date: "2026-12-24", language: "fr", notes: "", isDraft: false, isPrivate: false, ownerId: null, createdAt: LE, editeurs: [],
  fete: { programme: "noel-2026", passage, qui: "Gp Paix" },
  items: [{ songSlug: "a-jamais-tu-es-saint", position: 1, keyOverride: null, showChords: true, showPinyin: false, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }],
});
const FETE = { "programmes/noel-2026": { ...NOEL, passages: PASSAGES }, "setlists/noel-2026-p1aaaaaa": setlist("p1aaaaaa"), "setlists/noel-2026-p2bbbbbb": setlist("p2bbbbbb") };
/** La lecture des setlists d'une fête, et elle seule. */
const setlistsDeFete = (r: Request) => collectionLue(r) === "setlists" && (r.postData() ?? "").includes("fete.programme");

test("n° 318 : setlists des autres passages refusées : dit, et « Réessayer » rend les liens", async ({ page }) => {
  await salles(page, { docs: FETE, adresse: "/moi" });
  const p = await panne(page, setlistsDeFete);
  await page.goto("/setlists/noel-2026-p1aaaaaa");
  const carte = page.getByRole("region", { name: "L'ordre de passage" });
  const a = carte.getByRole("alert").filter({ hasText: "Les setlists des autres passages n'ont pas pu être lues." });
  await expect(a).toBeVisible();
  await expect(carte.getByRole("navigation")).toHaveCount(0);
  p.active = false;
  await a.getByRole("button", { name: "Réessayer" }).click();
  await expect(carte.getByRole("link", { name: /Passage 2|Les bergers/ })).toHaveAttribute("href", /noel-2026-p2bbbbbb/);
  await expect(a).toHaveCount(0);
});

const DROITS = PASSAGES.map((p) => ({ id: p.id, chants: false, musiques: true, mien: false }));
const ordre = (page: Page) => page.getByRole("list", { name: "Ordre de Passage jour J" });

test("n° 321 : chants refusés dans l'ordre de passage : « Réessayer », jamais « Pas de chant »", async ({ page }) => {
  await page.route("**/api/fetes/droits", (route) => route.fulfill({ json: { passages: DROITS } }));
  await salles(page, { docs: FETE, adresse: "/moi" });
  const p = await panne(page, setlistsDeFete);
  await page.goto("/evenements/scene/noel?vue=ordre");
  await expect(alerte(page, "Les chants des passages n'ont pas pu être lus.")).toBeVisible();
  await expect(ordre(page)).toContainText("Ouverture");
  await expect(page.getByText("Pas de chant")).toHaveCount(0);
  p.active = false;
  await alerte(page, "Les chants des passages").getByRole("button", { name: "Réessayer" }).click();
  await expect(ordre(page)).toContainText("À jamais Tu es saint");
  await expect(alerte(page, "Les chants des passages")).toHaveCount(0);
});

test("n° 322 : pendant l'envoi d'une musique, la feuille ne se ferme pas ; un refus s'y lit", async ({ page }) => {
  await page.route("**/api/fetes/droits", (route) => route.fulfill({ json: { passages: DROITS } }));
  let repondre = () => {};
  const attente = new Promise<void>((r) => { repondre = r; });
  await page.route("**/api/fetes/musiques", async (route) => { await attente; await route.fulfill({ status: 500, json: { error: "Erreur serveur" } }); });
  await salles(page, { docs: FETE, adresse: "/evenements/scene/noel?vue=ordre" });
  await ordre(page).getByRole("button", { name: "+ Musique ou danse" }).first().click();
  const f = page.getByRole("dialog", { name: "Musique ou danse" });
  await f.getByLabel("Titre").fill("Entrée des bergers");
  await f.getByRole("button", { name: "Enregistrer" }).click();
  await expect(f.getByRole("button", { name: "Annuler" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800); // le temps d'une fermeture animée
  await expect(f).toBeVisible();
  // Glissée vers le bas, elle ne reste pas à mi-chemin. L'heure avance : à peine ouverte, elle ne se glisse pas.
  await page.clock.setFixedTime(new Date("2026-11-15T14:01:00+01:00"));
  const avant = (await f.boundingBox())!;
  await page.mouse.move(avant.x + avant.width / 2, avant.y + 30);
  await page.mouse.down();
  await page.mouse.move(avant.x + avant.width / 2, avant.y + avant.height * 0.7, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  expect(Math.abs((await f.boundingBox())!.y - avant.y)).toBeLessThan(2);
  repondre();
  await expect(f.getByRole("alert")).toBeVisible();
  await expect(f.getByLabel("Titre")).toHaveValue("Entrée des bergers");
  await f.getByRole("button", { name: "Annuler" }).click();
  await expect(f).toBeHidden();
});

test("n° 320 : depuis la page de la fête, sources pas encore lues : on attend, et rien de saisi ne se perd", async ({ page }) => {
  await salles(page, { docs: FETE, adresse: "/moi" });
  const lecture = await retenir(page, (r) => collectionLue(r) === "evenements");
  await page.goto("/evenements/scene/noel?semaine=2026-11-16");
  await page.getByRole("region", { name: "Dimanche 22 novembre", exact: true }).getByRole("button", { name: /Réserver/ }).last().click();
  const f = feuille(page);
  await expect(f.getByText("Lecture des salles de ce jour…")).toBeVisible();
  await expect(f.locator('[data-champ="quoi"]')).toHaveCount(0);
  await expect(f.locator('button[type="submit"]')).toBeDisabled();
  lecture.lacher();
  await expect(f.locator("[data-fete-question]")).toBeVisible();
  await expect(f.locator('[data-champ="quoi"]').getByRole("radio").first()).toBeVisible();
});

test("n° 319 : retirée, une réservation de fête dont la relecture rate n'est pas un retrait raté", async ({ page }) => {
  const db = await salles(page, { docs: { ...FETE, "reservations/r-fete": reservation({ salle: "grande", date: "2026-11-22", debut: "17:00", fin: "18:00", fete: "noel-2026", qui: ["Gp Paix"], note: "", auteurUid: "uid-leandre", auteurNom: "Léandre M." }) }, adresse: "/evenements/scene/noel?semaine=2026-11-16" });
  const jour = page.getByRole("region", { name: "Dimanche 22 novembre", exact: true });
  await jour.getByRole("button", { name: /Plus d'actions|Autres actions/ }).click();
  await page.getByRole("menuitem", { name: "Retirer" }).click();
  await panne(page, (r) => collectionLue(r) === "reservations" || collectionLue(r) === "programmes");
  await repondreDansLeSite(page, "Retirer");
  await expect(alerte(page, "C'est enregistré, mais la page n'a pas pu se relire.")).toBeVisible();
  await expect(alerte(page, "Enregistrement impossible")).toHaveCount(0);
  expect(db.doc("reservations/r-fete")).toBeUndefined();
});

// ─── Évènements ──────────────────────────────────────────────────────────────

const REPAS = {
  titre: "Repas d'automne", type: "loisir", pour: "eglise", date: "2099-10-10", heure: "12:30", heureFin: "14:00", dateFin: "", lieu: "Parc",
  description: "", liens: [], images: [], placesMax: 30, inscriptions: "ouvertes", inscriptionDebut: "", inscriptionFin: "", sansCompte: false, invitesParMembre: 3,
  lienExterne: "", contact: "", organisateurUid: "uid-odile", organisateurNom: "Odile P.", epingle: false, expiresAt: null, inscrits: 3, createdAt: LE, updatedAt: LE,
};
const HUGO: FakeProfile = { uid: "uid-hugo", email: "hugo@example.com", firstName: "Hugo", lastName: "Lambert" };
const PLACE = { "evenements/repas/inscriptions/uid-hugo": { uid: "uid-hugo", nom: "Hugo Lambert", invites: 2, createdAt: LE } };
const INVITES = { "evenements/repas/invites/uid-hugo": { parUid: "uid-hugo", parNom: "Hugo Lambert", liste: [{ id: "i1", nom: "Léa Martin", le: LE }, { id: "i2", nom: "Tancrède Durand", le: LE }] } };
async function evenement(page: Page, qui: FakeProfile, adresse: string, docs: Docs = {}): Promise<FakeDb> {
  interdireDialoguesNatifs(page);
  await page.route("**/api/push/notify-evenement", (route) => route.fulfill({ json: { ok: true } }));
  return signInAs(page, qui, { "evenements/repas": REPAS, ...docs }, adresse);
}
const crees = (db: FakeDb) => db.writes.filter((w) => w.method === "POST" && /^evenements\/[^/]+$/.test(w.path));

test("n° 407 : désinscription réussie, liste relue sans succès : pas d'erreur d'inscription en rouge", async ({ page }) => {
  await evenement(page, HUGO, "/evenements/repas", { ...PLACE, ...INVITES });
  await page.route("**/api/evenements/desinscription", (route) => route.fulfill({ json: { ok: true, inscrits: 0, invites: [] } }));
  await expect(page.getByRole("button", { name: "Me désinscrire" })).toBeVisible();
  await page.route(/firestore\.googleapis\.com/, (route) => (collectionLue(route.request()) === "inscriptions" ? route.abort() : route.fallback()));
  await page.getByRole("button", { name: "Me désinscrire" }).click();
  await repondreDansLeSite(page, "Me désinscrire");
  await expect(page.getByRole("button", { name: "S'inscrire" })).toBeVisible();
  await expect(page.getByText(/Failed to fetch|Load failed/)).toHaveCount(0);
});

test("n° 408 : un invité retiré des deux côtés ne laisse pas d'« invité sans nom »", async ({ page }) => {
  await evenement(page, HUGO, "/evenements/repas", { ...PLACE, ...INVITES });
  // L'organisateur a déjà retiré l'autre : le serveur n'a plus aucun invité.
  await page.route("**/api/evenements/desinscription", (route) => route.fulfill({ json: { ok: true, inscrits: 1, invites: [], nombre: 0 } }));
  const mes = page.getByTestId("mes-invites");
  await mes.getByRole("button", { name: /Tancrède Durand/ }).click();
  await repondreDansLeSite(page, "Retirer");
  await expect(mes.getByText("Tancrède Durand")).toHaveCount(0);
  await expect(page.getByText(/sans nom/)).toHaveCount(0);
});

test("n° 409 : pendant l'envoi de l'inscription, « Annuler » et les croix attendent", async ({ page }) => {
  await evenement(page, HUGO, "/evenements/repas");
  let repondre = () => {};
  const attente = new Promise<void>((r) => { repondre = r; });
  await page.route("**/api/evenements/inscription", async (route) => {
    await attente;
    await route.fulfill({ json: { ok: true, inscrits: 5, mine: { id: "uid-hugo", uid: "uid-hugo", nom: "Hugo Lambert", invites: 1, createdAt: LE }, invites: [{ id: "i1", nom: "Léa Martin", le: LE }] } });
  });
  await page.getByRole("button", { name: "S'inscrire" }).click();
  await page.getByRole("button", { name: "Ajouter un invité" }).click();
  await page.getByLabel("Prénom et nom").fill("Léa Martin");
  await page.getByRole("button", { name: /^Confirmer/ }).click();
  await expect(page.getByRole("button", { name: "Annuler", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Retirer cette ligne" })).toBeDisabled();
  repondre();
  await expect(page.getByTestId("mes-invites")).toContainText("Léa Martin");
});

test("n° 410 : « Retirer » lent puis « Fermées » : la réponse tardive ne rouvre pas les inscriptions à l'écran", async ({ page }) => {
  const db = await evenement(page, COORD, "/back-office/evenements/repas", { ...PLACE, ...INVITES });
  let repondre = () => {};
  const attente = new Promise<void>((r) => { repondre = r; });
  await page.route("**/api/evenements/desinscription", async (route) => {
    await attente;
    db.supprimer("evenements/repas/inscriptions/uid-hugo"); // la liste se relit après la réponse
    db.supprimer("evenements/repas/invites/uid-hugo");
    await route.fulfill({ json: { ok: true, inscrits: 0, invites: [] } });
  });
  const inscrits = page.getByRole("region", { name: "Inscrits" });
  await inscrits.getByRole("button", { name: /^Retirer/ }).first().click();
  await repondreDansLeSite(page, "Retirer");
  await page.getByRole("radio", { name: "Fermées", exact: true }).click();
  await expect(page.getByTestId("etat-inscriptions")).toHaveText("Fermées");
  repondre();
  await expect(inscrits.getByText("Hugo Lambert")).toHaveCount(0);
  await expect(page.getByTestId("etat-inscriptions")).toHaveText("Fermées");
});

const TACHE = {
  titre: "Installer la salle", detail: "", equipe: "evenementiel", recurrence: "aucune", jour: null, echeance: "2099-10-09", assignees: [], evenement: { id: "repas", titre: "Repas d'automne" },
  creePar: "uid-sidonie", createdAt: LE, updatedAt: LE,
};

test("n° 411 : dupliquer, tâches illisibles : on le dit avant de créer ; lues ensuite, la copie se propose", async ({ page }) => {
  const db = await evenement(page, { ...COORD, dansEquipes: ["evenementiel"], referentDe: ["evenementiel"] }, "/moi", { "equipes/evenementiel/taches/t1": TACHE });
  const p = await panne(page, (r) => collectionLue(r) === "taches");
  await page.goto("/back-office/evenements/nouveau?from=repas");
  await page.getByLabel("Date", { exact: true }).fill("2099-11-10");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await expect(page.getByRole("heading", { name: "Les tâches de l'évènement d'origine n'ont pas pu être lues." })).toBeVisible();
  await repondreDansLeSite(page, "Annuler");
  await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Repas d'automne");
  expect(crees(db)).toEqual([]);
  p.active = false;
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await repondreDansLeSite(page, "Copier les tâches");
  await expect.poll(() => db.writes.filter((w) => w.method === "POST" && w.path.startsWith("equipes/evenementiel/taches/")).length).toBe(1);
  expect(crees(db)).toHaveLength(1);
});

test("n° 412 : dupliquer une info expirée repart sans expiration ; une date passée est refusée à la création", async ({ page }) => {
  const db = await evenement(page, COORD, "/back-office/evenements/nouveau?from=info", { "evenements/info": { ...REPAS, titre: "Vestiaire", type: "info", date: "", heure: "", heureFin: "", inscriptions: "fermees", expiresAt: "2020-01-31" } });
  const expire = page.locator("#ev-expires");
  await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Vestiaire");
  await expect(expire).toHaveValue("");
  await expire.fill("2020-02-01");
  await page.getByRole("button", { name: /^Créer/ }).click();
  await expect(page.getByText("La date d'expiration est déjà passée : l'info ne se verrait pas.")).toBeVisible();
  expect(crees(db)).toEqual([]);
  await expire.fill("");
  await page.getByRole("button", { name: /^Créer/ }).click();
  await expect.poll(() => crees(db).length).toBe(1);
  expect(crees(db)[0].data).toMatchObject({ titre: "Vestiaire", expiresAt: null });
});

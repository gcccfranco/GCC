import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { ADMIN_EMAILS } from "../src/lib/access";
import { signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { cheminDe, collectionLue, panne, retenir } from "./helpers/pannes";

// Audit, lot 2 (docs/spec-corrections-audit-lot-2.md), Calendrier : ce qui se déplace se relit avant de s'écrire ; ce qui a
// changé entre-temps se dit ; une source refusée se nomme. Horloge au jeudi 1er octobre 2026 ; tout est simulé et inventé.

const LE = "2026-09-01T10:00:00Z";
const ADMIN: FakeProfile = { uid: "u-admin", email: ADMIN_EMAILS[0], firstName: "Admin", lastName: "T." };
const PING = {
  titre: "Tournoi de ping", type: "loisir", pour: "eglise", date: "2026-10-22", heure: "19:00", heureFin: "", dateFin: "", lieu: "Gymnase",
  inscrits: 0, inscriptions: "auto", inscriptionDebut: "", inscriptionFin: "2026-10-10", organisateurUid: "u-orga", organisateurNom: "Orane G.",
  createdAt: LE, updatedAt: LE,
};
const TACHE = {
  titre: "Chants de Noël", equipe: "da", responsableUid: null, responsableNom: "", echeance: "2026-10-15", repetition: null, lien: "", note: "",
  prevenir: null, evenement: null, auteurUid: "u-autre", createdAt: LE, updatedAt: LE,
};
const creneau = (r: Record<string, unknown>) => ({ salle: "grande", fete: "noel", pour: "jeunes", quoi: "Chant", qui: ["Jeunes"], note: "", auteurUid: "u-autre", auteurNom: "Autre", createdAt: LE, updatedAt: LE, ...r });
const DOCS: Record<string, Record<string, unknown>> = {
  "evenements/ping": PING,
  "equipes/da/taches/noel": TACHE,
  "equipes/da/taches/noel/fois/2026-10-15": { equipe: "da", date: "2026-10-15", parUid: "u-autre", parNom: "Autre", le: LE, etat: "encours", debutLe: LE },
  "programmes/noel": { nom: "Noël", jourJ: "2026-12-20", debut: "2026-09-27", visible: true, passages: [], createdBy: "u-autre", updatedAt: LE },
  "reservations/c25": creneau({ date: "2026-10-25", debut: "17:00", fin: "18:00" }),
};
const FOIS = "equipes/da/taches/noel/fois";

async function ouvrir(page: Page, { docs = {}, adresse = "/back-office/calendrier" }: { docs?: Record<string, Record<string, unknown>>; adresse?: string } = {}): Promise<FakeDb> {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, ADMIN, { ...DOCS, ...docs }, adresse);
  await lu(page);
  return db;
}
const lu = (page: Page) => expect(page.getByTestId("calendrier")).not.toHaveAttribute("aria-busy", "true");
const estTelephone = (info: TestInfo) => info.project.name === "telephone";
const fenetre = (page: Page) => page.getByRole("alertdialog");
const deplacer = (page: Page) => fenetre(page).getByRole("button", { name: "Déplacer", exact: true });
const ecritures = (db: FakeDb) => db.writes.filter((w) => /^(evenements|equipes|reservations)\//.test(w.path));

/** « Déplacer… » (feuille de l'entrée sur téléphone, jour touché ailleurs), puis la nouvelle date. */
async function demander(page: Page, info: TestInfo, date: string, nom: RegExp, vers: string) {
  if (estTelephone(info)) await page.getByTestId("agenda").getByRole("button", { name: nom }).click();
  else await page.getByTestId("grille-mois").locator(`[data-jour="${date}"]`).click();
  await page.getByRole("button", { name: "Déplacer…" }).filter({ visible: true }).click();
  await fenetre(page).getByLabel("Nouvelle date").fill(vers);
}

test("n° 26 : un créneau de fête ne se pose pas sur une salle prise entre-temps ; l'occupant est nommé", async ({ page }, info) => {
  const db = await ouvrir(page);
  // Une réservation de Salles enregistrée après l'ouverture du calendrier : sa place n'est pas proposée, ni celles de
  // l'emploi du temps fixe du dimanche.
  db.set("reservations/r1", creneau({ date: "2026-10-18", debut: "17:00", fin: "17:30", fete: undefined, quoi: "Chorale" }));
  await demander(page, info, "2026-10-25", /Jeunes/, "2026-10-18");
  await expect(fenetre(page).getByRole("radio")).toHaveCount(1);
  await fenetre(page).getByRole("radio", { name: "17:30 – 18:30" }).check();
  // Un évènement enregistré pendant que la confirmation est ouverte.
  db.set("evenements/reu", { ...PING, titre: "Assemblée", date: "2026-10-18", heure: "18:00", heureFin: "19:00", salle: "grande" });
  await deplacer(page).click();
  await expect(fenetre(page).locator("[data-refus-salle]")).toHaveText("Grande salle est prise : Assemblée, 18:00 – 19:00.");
  await expect(deplacer(page)).toBeDisabled();
  expect(ecritures(db)).toEqual([]);
  // Un autre jour, libre à la même heure, passe.
  await fenetre(page).getByLabel("Nouvelle date").fill("2026-11-01");
  await expect(fenetre(page).locator("[data-refus-salle]")).toHaveCount(0);
  await deplacer(page).click();
  await expect(fenetre(page)).toHaveCount(0);
  expect(db.doc("reservations/c25")).toMatchObject({ date: "2026-11-01", debut: "17:00", fin: "18:00", fete: "noel" });
});

test("n° 26 : les salles illisibles, rien ne s'écrit ; un créneau « autre moment » posé dans une plage redevient ordinaire", async ({ page }, info) => {
  const db = await ouvrir(page, { docs: { "reservations/c25": creneau({ date: "2026-10-25", debut: "17:00", fin: "18:00", libre: true }) } });
  await demander(page, info, "2026-10-25", /Jeunes/, "2026-10-18");
  const refusee = await panne(page, (r) => collectionLue(r) === "reservations");
  await deplacer(page).click();
  await expect(fenetre(page).locator("[data-refus-salle]")).toContainText("Les salles n'ont pas pu être vérifiées");
  expect(ecritures(db)).toEqual([]);
  refusee.active = false;
  await deplacer(page).click();
  await expect(fenetre(page)).toHaveCount(0);
  expect(db.doc("reservations/c25")).toMatchObject({ date: "2026-10-18" });
  expect(db.doc("reservations/c25")).not.toHaveProperty("libre");
});

test("n° 26 : un créneau annulé entre-temps n'est pas recréé", async ({ page }, info) => {
  const db = await ouvrir(page);
  await demander(page, info, "2026-10-25", /Jeunes/, "2026-10-18");
  db.set("reservations/c25", creneau({ date: "2026-11-08", debut: "15:00", fin: "16:00" }));
  await deplacer(page).click();
  await expect(fenetre(page).getByRole("alert")).toContainText("a changé entre-temps");
  expect(ecritures(db)).toEqual([]);
});

test("n° 27 : les dates décalées partent de l'évènement tel qu'il est, pas de la copie de l'ouverture", async ({ page }, info) => {
  const db = await ouvrir(page);
  await demander(page, info, "2026-10-22", /Tournoi/, "2026-10-29");
  // Changés pendant que la confirmation est ouverte.
  db.set("evenements/ping", { ...PING, inscriptionFin: "2026-10-18", dateFin: "2026-10-24" });
  await deplacer(page).click();
  await expect(fenetre(page)).toHaveCount(0);
  expect(db.doc("evenements/ping")).toMatchObject({ date: "2026-10-29", dateFin: "2026-10-31", inscriptionFin: "2026-10-25" });
});

test("n° 27 : un évènement déjà déplacé par un autre n'est pas déplacé ; on le dit et le calendrier se relit", async ({ page }, info) => {
  const db = await ouvrir(page);
  await demander(page, info, "2026-10-22", /Tournoi/, "2026-10-29");
  db.set("evenements/ping", { ...PING, date: "2026-10-23" });
  await deplacer(page).click();
  await expect(fenetre(page).getByRole("alert")).toContainText("a changé entre-temps");
  await expect(deplacer(page)).toHaveCount(0);
  expect(ecritures(db)).toEqual([]);
  await fenetre(page).getByRole("button", { name: "OK" }).click();
  await lu(page);
  if (!estTelephone(info)) await expect(page.getByTestId("grille-mois").locator('[data-jour="2026-10-23"]')).toContainText("Tournoi de ping");
});

test("n° 115 : des inscrits arrivés après l'ouverture du calendrier ont leur case, et sont prévenus", async ({ page }, info) => {
  const db = await ouvrir(page);
  db.set("evenements/ping", { ...PING, inscrits: 3 });
  await demander(page, info, "2026-10-22", /Tournoi/, "2026-10-23");
  await expect(fenetre(page).getByRole("checkbox", { name: "Prévenir les inscrits (3)" })).toBeChecked();
  await deplacer(page).click();
  await expect(fenetre(page)).toHaveCount(0);
  expect(db.doc("evenements/ping")).toMatchObject({ date: "2026-10-23", deplacement: { de: "2026-10-22", vers: "2026-10-23" } });
});

for (const [source, vise] of [
  ["Évènements", "evenements"], ["Scène", "programmes"], ["Tâches", "taches"], ["Setlists", "setlists"],
] as const) {
  test(`n° 28 : lecture refusée (429), le bandeau nomme la source : ${source}`, async ({ page }) => {
    await ouvrir(page);
    // La copie des setlists gardée en mémoire ne doit pas répondre à la place de la base.
    await panne(page, (r) => collectionLue(r) === vise);
    await page.reload();
    await lu(page);
    await expect(page.getByText(/Lecture impossible/)).toContainText(source);
  });
}

test("n° 116 : fois non lues au chargement, la tâche se déplace avec son état", async ({ page }, info) => {
  const db = await ouvrir(page);
  const p = await panne(page, (r) => collectionLue(r) === "fois");
  await page.reload();
  await lu(page);
  await demander(page, info, "2026-10-15", /Chants de Noël/, "2026-10-14");
  p.active = false;
  await deplacer(page).click();
  await expect(fenetre(page)).toHaveCount(0);
  expect(db.doc("equipes/da/taches/noel")).toMatchObject({ echeance: "2026-10-14", titre: "Chants de Noël" });
  expect(db.list(FOIS)).toEqual([`${FOIS}/2026-10-14`]);
  expect(db.doc(`${FOIS}/2026-10-14`)).toMatchObject({ etat: "encours", date: "2026-10-14" });
});

test("n° 117 : une coupure pendant le déplacement d'une tâche n'en laisse pas la moitié ; le calendrier se relit à la fermeture", async ({ page }, info) => {
  const db = await ouvrir(page);
  await demander(page, info, "2026-10-15", /Chants de Noël/, "2026-10-14");
  // Tout ce qui s'écrit sous les fois échoue ; un envoi groupé aussi.
  await panne(page, (r) => (r.method() !== "GET" && cheminDe(r).includes("/fois/")) || (r.url().includes(":commit") && !(r.postData() ?? "").includes("updateTransforms")));
  await deplacer(page).click();
  await expect(fenetre(page).getByRole("alert")).toHaveText("Le déplacement n'est pas confirmé. Réessaie.");
  expect(db.doc("equipes/da/taches/noel")).toMatchObject({ echeance: "2026-10-15" });
  expect(db.list(FOIS)).toEqual([`${FOIS}/2026-10-15`]);
  const relecture = page.waitForRequest((r) => collectionLue(r) === "taches");
  await fenetre(page).getByRole("button", { name: "Annuler" }).click();
  await relecture;
});

test("n° 118 : pendant l'envoi d'une nouvelle tâche, le formulaire ne se ferme pas ; un échec s'y lit", async ({ page }, info) => {
  await ouvrir(page);
  if (estTelephone(info)) {
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: /tâche/i }).click();
  } else {
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByRole("menuitem", { name: /Tâche/ }).click();
  }
  const f = page.getByRole("dialog", { name: "Nouvelle tâche" });
  await f.getByLabel("Titre").fill("Ranger les câbles");
  const refusee = await panne(page, (r) => r.method() === "POST" && /equipes\/[^/]+\/taches$/.test(cheminDe(r)), false);
  const envoi = await retenir(page, (r) => r.method() === "POST" && /equipes\/[^/]+\/taches$/.test(cheminDe(r)));
  await f.getByRole("button", { name: "Créer la tâche" }).click();
  await expect(f.getByRole("button", { name: "Annuler" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(f).toBeVisible();
  refusee.active = true;
  envoi.lacher();
  await expect(f.getByRole("button", { name: "Annuler" })).toBeEnabled();
  await f.getByRole("button", { name: "Annuler" }).click();
  await expect(f).toHaveCount(0);
});

test("n° 119 : Agenda en grand, une autre entrée du même jour garde le volet ouvert ; la même le ferme", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ouvrir(page, { adresse: "/back-office/calendrier?vue=agenda", docs: { "evenements/gouter": { ...PING, titre: "Goûter", heure: "15:00" } } });
  const volet = page.getByRole("complementary", { name: "Jeudi 22 octobre" });
  const ligne = (nom: RegExp) => page.getByTestId("agenda").getByRole("button", { name: nom });
  await ligne(/Goûter/).click();
  await expect(volet).toBeVisible();
  await ligne(/Tournoi/).click();
  await expect(volet).toBeVisible();
  await ligne(/Tournoi/).click();
  await expect(volet).toBeHidden();
});

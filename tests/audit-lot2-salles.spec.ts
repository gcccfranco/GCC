import { expect, test, type Page } from "@playwright/test";
import { coordination, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { interdireDialoguesNatifs, repondreDansLeSite } from "./helpers/agencement";
import { cheminDe, collectionLue, panne, retenir } from "./helpers/pannes";

// Audit, lot 2 (docs/spec-corrections-audit-lot-2.md), Salles : un jour hors de la fenêtre lue se lit avant de se dire
// libre ; ce qui a pris la place se nomme ; un échec se voit ; la feuille ne se ferme pas pendant l'envoi.
// Firestore, planning et date simulés ; personnes fictives.

const MAINTENANT = "2026-11-01T10:00:00Z";
const reservation = (r: Record<string, unknown>) => ({ salle: "paix", pour: "", quoi: "Sketch", auteurUid: "uid-oriane", auteurNom: "Oriane", createdAt: MAINTENANT, updatedAt: MAINTENANT, ...r });
const LEANDRE: FakeProfile = { uid: "uid-leandre", email: "leandre@example.com", firstName: "Léandre", lastName: "Mazurier" };
const COORD: FakeProfile = { uid: "uid-sidonie", email: "sidonie@example.com", firstName: "Sidonie", lastName: "Arnaud", ...coordination() };
const DOCS: Record<string, Record<string, unknown>> = {
  "reservations/r-oriane": reservation({ salle: "fidelite", date: "2026-11-15", debut: "18:30", fin: "19:30" }),
  "reservations/r-leandre": reservation({ salle: "reunion", date: "2026-11-15", debut: "19:00", fin: "20:30", quoi: "Préparation", auteurUid: "uid-leandre", auteurNom: "Léandre" }),
  // Mardi 15 décembre : trente jours plus tard, hors des vingt jours lus par la page.
  "reservations/r-loin": reservation({ salle: "paix", date: "2026-12-15", debut: "18:00", fin: "20:00", quoi: "Veillée" }),
};

async function ouvrir(page: Page, { qui = LEANDRE, vue = "liste", docs = {} }: { qui?: FakeProfile; vue?: "liste" | "grille"; docs?: Record<string, Record<string, unknown>> } = {}): Promise<FakeDb> {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-11-15T14:00:00+01:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript((v) => { try { localStorage.setItem("gcc-salles-vue", v); } catch {} }, vue);
  return signInAs(page, qui, { ...DOCS, ...docs }, "/evenements/salles");
}
const feuille = (page: Page) => page.getByRole("dialog", { name: /^(Réserver une salle|Modifier la réservation)$/ });
const refus = (page: Page) => feuille(page).locator("[data-refus]");
const bloc = (page: Page, id: string, debut: string) => page.locator(`[data-grille-salles] [data-colonne="${id}"] [data-bloc][data-debut="${debut}"]`);
const detail = (page: Page) => page.getByRole("dialog").filter({ has: page.getByText(/Inscrit par/) });
const ecrites = (db: FakeDb) => db.writes.filter((w) => w.path.startsWith("reservations"));

async function remplir(page: Page, date: string, de: string, a: string, salle: RegExp) {
  await page.getByRole("button", { name: "Réserver une salle" }).click();
  const f = feuille(page);
  await f.getByLabel("Date").fill(date);
  await f.getByLabel("De", { exact: true }).fill(de);
  await f.getByLabel("À", { exact: true }).fill(a);
  await f.getByLabel("Pour quoi").fill("Chorale");
  await f.getByRole("radio", { name: salle }).click();
  return f;
}

test("n° 5 : un mois plus tard, la salle prise est dite prise, jamais libre avant d'être lue", async ({ page }) => {
  await ouvrir(page);
  await page.getByRole("button", { name: "Réserver une salle" }).click();
  const f = feuille(page);
  const lecture = await retenir(page, (r) => collectionLue(r) === "reservations");
  await f.getByLabel("De", { exact: true }).fill("18:30");
  await f.getByLabel("À", { exact: true }).fill("19:30");
  await f.getByLabel("Date").fill("2026-12-15");
  await expect(f.getByText("Lecture des salles de ce jour…")).toBeVisible();
  await expect(f.locator('[data-salle="paix"]')).not.toContainText("Libre");
  lecture.lacher();
  await expect(f.locator('[data-salle="paix"]')).toContainText("Veillée jusqu'à 20:00");
  await expect(f.locator('[data-salle="paix"] input')).toBeDisabled();
  await expect(f.locator('[data-salle="amour"]')).toContainText("Libre");
});

test("n° 5 : un mois plus tard, prise entre-temps : le refus nomme l'occupant ; un jour illisible ne s'enregistre pas", async ({ page }) => {
  const db = await ouvrir(page);
  const f = await remplir(page, "2026-12-16", "18:00", "19:00", /Salle Amour/);
  db.set("reservations/r-course", reservation({ salle: "amour", date: "2026-12-16", debut: "18:30", fin: "19:30", quoi: "Danse" }));
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(refus(page)).toContainText("Danse, 18:30 – 19:30");
  const p = await panne(page, (r) => collectionLue(r) === "reservations");
  await f.getByLabel("Date").fill("2026-12-17");
  await expect(f.getByText("Les salles de ce jour n'ont pas pu être lues.")).toBeVisible();
  await expect(f.getByRole("button", { name: "Réserver", exact: true })).toBeDisabled();
  p.active = false;
  await f.getByRole("button", { name: "Réessayer" }).click();
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(f).toBeHidden();
  expect(ecrites(db)).toHaveLength(1);
});

test("n° 73 : la réservation d'une fête reste dans la Grande salle", async ({ page }) => {
  const NOEL = { nom: "Noël", jourJ: "2026-12-24", debut: "2026-10-01", ouvert: true, plages: [{ jour: 0, debut: "14:00", fin: "19:00" }], passages: [], createdBy: "uid-ines", updatedAt: MAINTENANT };
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-11-15T14:00:00+01:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, LEANDRE, { "programmes/noel": NOEL,
    "reservations/r-fete": reservation({ salle: "grande", date: "2026-11-22", debut: "17:00", fin: "18:00", fete: "noel", qui: ["Gp Paix"], note: "", auteurUid: "uid-leandre", auteurNom: "Léandre M." }) }, "/evenements/scene/noel?semaine=2026-11-16");
  const jour = page.getByRole("region", { name: "Dimanche 22 novembre", exact: true });
  await jour.getByRole("button", { name: /Plus d'actions|Autres actions/ }).click();
  await page.getByRole("menuitem", { name: "Modifier" }).click();
  const f = feuille(page);
  await expect(f.getByRole("radio", { name: /Grande salle/ })).toBeChecked();
  await expect(f.locator('[data-champ="salle"] [data-salle]')).toHaveCount(1);
});

test("n° 74 : un évènement posé entre-temps refuse l'envoi, et la feuille le nomme", async ({ page }) => {
  const db = await ouvrir(page);
  const f = await remplir(page, "2026-11-17", "18:00", "19:00", /Salle Amour/);
  db.set("evenements/ev-concert", { titre: "Concert de poche", type: "loisir", pour: "eglise", date: "2026-11-17", heure: "18:00", heureFin: "20:00", salle: "amour", lieu: "Salle Amour", organisateurUid: "uid-oriane", organisateurNom: "Oriane" });
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(refus(page)).toContainText("Concert de poche, 18:00 – 20:00");
  expect(ecrites(db)).toHaveLength(0);
});

test("n° 159 : évènements illisibles, la réservation ne s'enregistre pas", async ({ page }) => {
  const db = await ouvrir(page);
  const f = await remplir(page, "2026-11-17", "18:00", "19:00", /Salle Amour/);
  await panne(page, (r) => collectionLue(r) === "evenements");
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(f.getByRole("alert")).toContainText("n'a pas pu être enregistrée");
  expect(ecrites(db)).toHaveLength(0);
});

test("n° 75 : une suppression refusée se dit ; réussie, elle ôte le bloc même si la relecture rate", async ({ page }) => {
  await ouvrir(page, { vue: "grille" });
  const supprimer = async () => {
    await bloc(page, "reunion", "19:00").click();
    await detail(page).getByRole("button", { name: "Supprimer", exact: true }).click();
    await repondreDansLeSite(page, "Supprimer");
  };
  const p = await panne(page, (r) => r.method() === "DELETE" && cheminDe(r).startsWith("reservations/"));
  await supprimer();
  await expect(page.getByRole("alert").filter({ hasText: "n'a pas pu être supprimée" })).toBeVisible();
  await expect(bloc(page, "reunion", "19:00")).toBeVisible();
  p.active = false;
  await panne(page, (r) => collectionLue(r) === "reservations");
  await supprimer();
  await expect(bloc(page, "reunion", "19:00")).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: "supprimée" })).toHaveCount(0);
});

test("n° 160 : annulée, la relecture ratée n'est pas une annulation ratée ; déjà annulée (404) compte comme annulée", async ({ page }) => {
  await ouvrir(page, { qui: COORD, vue: "grille" });
  const annuler = async (id: string, debut: string) => {
    await bloc(page, id, debut).click();
    await detail(page).getByRole("button", { name: "Annuler la réservation…", exact: true }).click();
    const f = page.getByRole("alertdialog");
    await f.getByLabel("Motif (envoyé à l'auteur)").fill("Travaux");
    await f.getByRole("button", { name: "Annuler la réservation", exact: true }).click();
    await expect(f).toHaveCount(0);
    await expect(bloc(page, id, debut)).toHaveCount(0);
  };
  await expect(bloc(page, "fidelite", "18:30")).toBeVisible();
  await panne(page, (r) => collectionLue(r) === "reservations");
  let statut = 200;
  await page.route("**/api/salles/annulation", (route) => route.fulfill({ status: statut, json: statut === 200 ? { ok: true } : { error: "Réservation introuvable" } }));
  await annuler("fidelite", "18:30");
  statut = 404;
  await annuler("reunion", "19:00");
});

test("n° 161 : pendant l'envoi, Échap ne ferme pas la feuille", async ({ page }) => {
  await ouvrir(page);
  const f = await remplir(page, "2026-11-17", "18:00", "19:00", /Salle Amour/);
  const envoi = await retenir(page, (r) => r.method() === "POST" && cheminDe(r) === "reservations");
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect.poll(envoi.retenues).toBe(1);
  await page.keyboard.press("Escape");
  // Le temps d'une fermeture animée : une feuille qui se ferme est encore visible juste après la touche.
  await page.waitForTimeout(800);
  await expect(f).toBeVisible();
  envoi.lacher();
  await expect(f).toBeHidden();
});

test("n° 162 : bouton relâché hors de la colonne, la souris qui revient ne dessine plus de plage", async ({ page }) => {
  await ouvrir(page, { vue: "grille" });
  const col = page.locator('[data-grille-salles] [data-colonne="grande"]');
  const case_ = col.locator('[data-case="20:00"]'); // libre : le dimanche, l'emploi du temps fixe tient la journée
  await case_.scrollIntoViewIfNeeded();
  const b = (await case_.boundingBox())!;
  const x = b.x + 3;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Moins de six points de chemin vertical : pas encore un glisser ; le bouton se relâche sur la colonne des heures.
  await page.mouse.move(b.x - 20, y);
  await page.mouse.up();
  await page.mouse.move(x, y + 20, { steps: 3 });
  await page.waitForTimeout(300);
  await expect(page.locator("[data-plage]")).toHaveCount(0);
  // Le même chemin, bouton tenu, dessine bien une plage.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 20, { steps: 3 });
  await expect(page.locator("[data-plage]")).toHaveCount(1);
  await page.mouse.up();
});

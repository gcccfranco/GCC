import { expect, test, type Page } from "@playwright/test";
import { coordination, musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Audit du 30/12/2026, lot 5 (docs/spec-corrections-audit-lot-5.md), vitesse : le planning ne se relit pas à chaque page pour
// savoir qui est musicien (90), un évènement passé ne se demande qu'une fois montré (188). Tout est simulé ; personnes fictives.

const CHORISTE: FakeProfile = { uid: "uid-vitesse", email: "aurele@example.com", firstName: "Aurèle", lastName: "V.", planningName: "Aurèle V." };
const PIANISTE: FakeProfile = { ...CHORISTE, uid: "uid-vitesse-piano", ...musicien("piano") };
const CHANT = "/songs/abba-pere";

/** Compte les onglets du Google Sheet demandés. */
async function onglets(page: Page): Promise<string[]> {
  const lus: string[] = [];
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    lus.push(new URL(route.request().url()).searchParams.get("sheet") ?? "");
    return route.fulfill({ status: 200, contentType: "text/csv", body: "" });
  });
  return lus;
}

test("90 : le planning se lit une fois, puis la réponse est gardée sur l'appareil", async ({ page }) => {
  await signInAs(page, CHORISTE, {}, "/guide");
  const lus = await onglets(page);
  const cle = `gcc-roles-planning:${CHORISTE.uid}`;
  // La lecture de cette première page finie, on repart de rien.
  await expect.poll(() => page.evaluate((c) => localStorage.getItem(c), cle), { timeout: 15_000 }).toContain('"roles"');
  await page.evaluate((c) => localStorage.removeItem(c), cle);
  await page.goto(CHANT);
  await expect.poll(() => page.evaluate((c) => localStorage.getItem(c), cle), { timeout: 15_000 }).toContain('"roles"');
  expect(lus.length).toBeGreaterThan(5);
  lus.length = 0;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Abba Père" }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(lus).toEqual([]);
  // Six heures plus tard, il se relit.
  await page.evaluate((c) => localStorage.setItem(c, JSON.stringify({ ...JSON.parse(localStorage.getItem(c)!), le: Date.now() - 7 * 3600_000 })), cle);
  await page.reload();
  await expect.poll(() => lus.length, { timeout: 15_000 }).toBeGreaterThan(5);
});

test("90 : un musicien de l'organigramme ne lit pas le planning pour le savoir", async ({ page }) => {
  await signInAs(page, PIANISTE, {}, "/guide");
  const lus = await onglets(page);
  await page.goto(CHANT);
  await expect(page.getByRole("heading", { name: "Abba Père" }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(lus).toEqual([]);
});

test("90 : à la porte de GCC Louange, un « pas musicien » gardé se revérifie : tout juste inscrit au piano, on entre", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-10T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const franco = new URL(route.request().url()).searchParams.get("sheet") === "Franco_Louange";
    return route.fulfill({ status: 200, contentType: "text/csv", body: franco ? `"DATE"\n"15/11","Quelqu'un","","","${CHORISTE.planningName}","",""` : "" });
  });
  await page.addInitScript(([cle, nom]) => localStorage.setItem(cle, JSON.stringify({ nom, roles: ["Choriste"], le: Date.now() })), [`gcc-roles-planning:${CHORISTE.uid}`, CHORISTE.planningName!]);
  await signInAs(page, CHORISTE, {}, "/musiciens");
  await expect(page.locator('[data-panneau-musiciens="panneau-setlists"]').getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 20_000 });
});

const evenement = (titre: string, date: string) => ({
  titre, type: "loisir", pour: "eglise", date, heure: "12:30", heureFin: "", dateFin: "", lieu: "", description: "", liens: [], images: [], placesMax: null,
  inscriptions: "ouvertes", inscriptionDebut: "", inscriptionFin: "", sansCompte: false, lienExterne: "", contact: "", organisateurUid: "uid-x", organisateurNom: "X.",
  epingle: false, expiresAt: null, inscrits: 0, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z",
});

test("188 : mon inscription à un évènement passé ne se demande qu'en ouvrant les passés", async ({ page }) => {
  const demandes: string[] = [];
  page.on("request", (r) => { const m = /evenements\/([^/]+)\/inscriptions\//.exec(r.url()); if (m) demandes.push(m[1]); });
  await page.clock.setFixedTime(new Date("2027-03-10T10:00:00"));
  await signInAs(page, { ...CHORISTE, ...coordination() }, { "evenements/pique-nique": evenement("Pique-nique", "2027-04-10"), "evenements/veillee": evenement("Veillée", "2027-02-10") }, "/evenements");
  await expect.poll(() => demandes).toContain("pique-nique");
  expect(demandes).not.toContain("veillee");
  await page.getByRole("button", { name: /passés/i }).click();
  await expect.poll(() => demandes).toContain("veillee");
});

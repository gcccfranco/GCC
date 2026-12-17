import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { planningsARemplir } from "../src/lib/accueil/aRemplir";
import { GRILLE_CULTE } from "../src/lib/planning/grilles";

// Lot AY, N2 (docs/spec-navigation-2.md § 3.2) : le Profil à l'adresse de Moi, Mes applis selon les droits, le point
// rouge du cercle pour un responsable qui a des plannings à remplir (Q5 : quatre prochains dimanches).
test.use({ baseURL: BASE_URL_NAV2 });

const SERVITEUR: FakeProfile = { uid: "u-gaspard", email: "gaspard.test@example.com", firstName: "Gaspard", lastName: "V.", planningName: "Gaspard V." };
const PIANISTE: FakeProfile = { uid: "u-loanne", email: "loanne.test@example.com", firstName: "Loanne", lastName: "B.", planningName: "Loanne B.", ...musicien("piano") };
const RESPONSABLE: FakeProfile = { uid: "u-firmin", email: "firmin.test@example.com", firstName: "Firmin", lastName: "D.", planningName: "Firmin D.", responsabilites: ["planning:culte"] };

/** Aucun Google Sheet réel : des plannings vides (les dimanches de 2027 ont tous une ligne, vide). */
async function sheetsVides(page: Page) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
}

test("un serviteur : carte, Mon église, Réglages, Aide ; ni Mes applis ni droits de gestion", async ({ page }) => {
  await sheetsVides(page);
  await signInAs(page, SERVITEUR, {}, "/moi");
  await expect(page.getByRole("heading", { level: 1, name: "Profil" })).toBeVisible();
  await expect(page.getByTestId("outils-compte")).toBeVisible();
  const eglise = page.getByRole("region", { name: "Mon église" });
  await expect(eglise.getByRole("link", { name: /Mes dates/ })).toHaveAttribute("href", /^\/mes-services\/?\?depuis=moi$/);
  await expect(eglise.getByRole("link", { name: "Mes absences" })).toHaveAttribute("href", /^\/profil\/?#absences$/);
  await expect(eglise.getByRole("link", { name: "Mes équipes" })).toBeVisible();
  await expect(page.getByTestId("mes-applis")).toHaveCount(0);
  await expect(page.getByText("Ce que tu peux faire")).toHaveCount(0);
  await expect(page.getByTestId("point-a-remplir")).toHaveCount(0);
  // Aide : une ligne qui ouvre ses quatre entrées.
  await page.getByRole("button", { name: "Aide" }).click();
  await expect(page.getByRole("link", { name: "Guide" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Revoir la visite" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ton avis" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Signaler un problème" })).toBeVisible();
  // Réglages : la langue bascule, Apparence aussi.
  await page.getByRole("button", { name: /Langue/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "个人资料" })).toBeVisible();
  await page.getByRole("button", { name: /语言/ }).click();
  await expect(page.getByRole("button", { name: /Apparence/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Déconnexion" })).toBeVisible();
});

test("un musicien : Mes applis › GCC Louange ouvre /musiciens sur le même site", async ({ page }) => {
  await sheetsVides(page);
  await signInAs(page, PIANISTE, {}, "/moi");
  const applis = page.getByTestId("mes-applis");
  await expect(applis.getByRole("link", { name: "GCC Louange" })).toHaveAttribute("href", /^\/musiciens\/?$/);
  await expect(applis.getByRole("link", { name: /Back-Office/ })).toHaveCount(0);
});

// D1 (docs/spec-corrections-app-installee.md) : GCC Louange ouverte depuis le Profil n'avait pas de retour visible.
test("GCC Louange ouverte depuis le Profil : « ‹ GCC » ramène au Profil ; ouverte seule, rien", async ({ page }) => {
  await sheetsVides(page);
  await signInAs(page, PIANISTE, {}, "/musiciens");
  const panneau = page.locator("#panneau-setlists");
  await expect(panneau).toBeVisible({ timeout: 30_000 });
  await expect(panneau.locator("[data-retour-gcc]")).toHaveCount(0);
  await page.goto("/moi");
  await page.getByTestId("mes-applis").getByRole("link", { name: "GCC Louange" }).click();
  const retour = panneau.getByRole("link", { name: "GCC", exact: true });
  await expect(retour).toBeVisible({ timeout: 30_000 });
  expect((await retour.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await retour.click();
  await expect(page.getByRole("heading", { level: 1, name: "Profil" })).toBeVisible({ timeout: 30_000 });
});

test("un responsable : Back-Office dans Mes applis, nombre à remplir et point rouge sur le cercle", async ({ page }) => {
  await sheetsVides(page);
  // Un lundi de fin décembre : les quatre prochains dimanches sont en 2027, lignes vides.
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await signInAs(page, RESPONSABLE, {}, "/moi");
  const applis = page.getByTestId("mes-applis");
  await expect(applis.getByRole("link", { name: /Back-Office/ })).toHaveAttribute("href", /^\/back-office\/?$/);
  await expect(applis.getByTestId("badge-a-remplir")).toHaveText("1");
  await expect(page.getByTestId("point-a-remplir")).toBeVisible();
  await expect(page.getByText("Ce que tu peux faire")).toBeVisible();
});

test("les pages empilées ramènent au Profil", async ({ page }) => {
  await sheetsVides(page);
  await signInAs(page, SERVITEUR, {}, "/profil");
  await expect(page.getByRole("link", { name: "Profil" }).first()).toHaveAttribute("href", /^\/moi\/?$/);
  // D2 (docs/spec-corrections-app-installee.md) : Mes tâches, et Mes équipes sur un groupe, n'avaient pas de retour.
  for (const [chemin, titre] of [["/taches", "Tâches"], ["/equipes?groupe=paix", "Équipes"]]) {
    await page.goto(chemin);
    await expect(page.getByRole("heading", { level: 1, name: titre })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("main").getByRole("link", { name: "Profil", exact: true }).filter({ visible: true }).first()).toHaveAttribute("href", /^\/moi\/?$/);
  }
});

test.describe("planningsARemplir (module pur)", () => {
  test("compte les dimanches à remplir parmi les quatre prochains, et rien quand tout est rempli", () => {
    const vide = planningsARemplir({ culte: [] }, ["culte"], "2026-12-28");
    expect(vide).toEqual([{ cle: "culte", libelle: GRILLE_CULTE.label, dimanches: 4 }]);
    const plein = GRILLE_CULTE.colonnes.reduce((r, c) => { r[c.index] = "Nom"; return r; }, [] as string[]);
    const rows = ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"].map((d) => { const r = [...plein]; r[0] = d; return r; });
    expect(planningsARemplir({ culte: rows }, ["culte"], "2026-12-28")).toEqual([]);
    expect(planningsARemplir({}, ["culte"], "2026-12-28"), "planning illisible : rien").toEqual([]);
  });
});

// Bug de fin de lot AY : la visite décrivait l'ancienne navigation (Chants, Setlists, Évènements, Moi, sélecteur).
test("la visite décrit les quatre onglets et le profil en cercle, plus Moi ni le sélecteur", async ({ page }) => {
  await sheetsVides(page);
  await signInAs(page, RESPONSABLE, {}, "/moi");
  await page.getByRole("button", { name: "Aide" }).click();
  await page.getByRole("button", { name: "Revoir la visite" }).click();
  const visite = page.getByRole("dialog", { name: "Bienvenue dans GCC" });
  await expect(visite).toBeVisible();
  await visite.getByRole("button", { name: "Suivant" }).click();
  await expect(visite.getByRole("heading", { name: "Où trouver quoi" })).toBeVisible();
  const noms = await visite.locator("li .font-semibold").allTextContents();
  expect(noms).toEqual(["Accueil", "Planning", "Louange", "Église", "Profil", "Back-Office"]);
  await expect(visite).toContainText("Mes applis");
  await expect(visite).not.toContainText("sélecteur");
  await expect(visite).not.toContainText("Moi");
  // Dernier écran : la visite se revoit depuis Profil › Aide.
  while (await visite.getByRole("button", { name: "Suivant" }).isVisible()) await visite.getByRole("button", { name: "Suivant" }).click();
  await expect(visite).toContainText("Profil › Aide › Revoir la visite");
});

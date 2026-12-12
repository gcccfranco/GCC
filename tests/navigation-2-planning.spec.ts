import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Lot AY, E2 (docs/spec-navigation-2.md § 8 E2) : le Planning. Pastilles à point de couleur, « Seulement mes dates »
// (n sur m, retenu par planning, éteint seul sans date), « À remplir » en rouge, menu « … » (période, Signaler une
// absence, Comment ça marche). Sheets simulés, noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const SERVITEUR: FakeProfile = { uid: "u-leandre", email: "leandre.test@example.com", firstName: "Léandre", lastName: "V.", planningName: "Léandre V." };

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([
    ["6/12", "Odile T.", "Basile N.", "", "Ilian M.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""],
    ["13/12", "Odile T.", "Basile N.", "", "Léandre V.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""],
    ["20/12", "Léandre V.", "Basile N.", "Ysé D.", "Ilian M.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""],
  ]),
};

async function ouvrir(page: Page, chemin: string) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[new URL(route.request().url()).searchParams.get("sheet") ?? ""] ?? "" }));
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SERVITEUR, {}, chemin);
}

/** Les cases visibles d'un dimanche (grille en grand, cartes sur téléphone). */
const date = (page: Page, iso: string) => page.locator(`[data-grille="culte"] [data-case="${iso}|presidence"]`).filter({ visible: true });

test("pastilles : une rangée de liens à point de couleur, l'active à l'encre", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  const pastilles = page.getByRole("navigation", { name: "Plannings" });
  await expect(pastilles.getByRole("link")).toHaveText(["Culte Franco", "Prépa. Table", "Groupes", "EDD", "Campus", "Intergroupe", "Interfranco"]);
  await expect(pastilles.getByRole("link", { name: "Culte Franco" })).toHaveAttribute("aria-current", "page");
  await pastilles.getByRole("link", { name: "Groupes" }).click();
  await expect(page).toHaveURL(/\/planning\/groupes/);
  // Les vues du planning restent dans la rangée, hors du menu.
  await expect(page.getByRole("tab", { name: "Fidélité" }).filter({ visible: true })).toBeVisible();
});

test("Seulement mes dates : n sur m, masque les autres dates, se retient par planning", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  const bloc = page.getByTestId("seulement-mes-dates");
  await expect(bloc).toContainText("2 sur 3 ce trimestre");
  await expect(date(page, "2026-12-06")).toHaveCount(1);
  await bloc.getByRole("switch").click();
  await expect(date(page, "2026-12-06")).toHaveCount(0);
  await expect(date(page, "2026-12-13")).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId("seulement-mes-dates").getByRole("switch")).toBeChecked();
  await expect(date(page, "2026-12-06")).toHaveCount(0);
  // Un autre planning ne le retient pas : la Table n'a aucune de mes dates, la bascule s'éteint seule.
  await page.getByRole("navigation", { name: "Plannings" }).getByRole("link", { name: "Prépa. Table" }).click();
  await expect(page).toHaveURL(/\/planning\/table/);
  await expect(page.getByTestId("seulement-mes-dates")).toHaveCount(0);
});

test("« À remplir » en rouge pour un dimanche à venir, jamais pour un passé", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  await expect(date(page, "2026-12-13")).toHaveCount(1);
  // 13/12 : choriste 2 vide → à remplir ; 6/12 (passé) : choriste 2 vide aussi, rien.
  const rouges = page.locator("[data-a-remplir]").filter({ visible: true });
  await expect(rouges).toHaveCount(1);
  await expect(rouges.first()).toHaveText("À remplir");
});

test("menu … : la période, Signaler une absence en feuille, Comment ça marche", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  await expect(page.getByText(/4e trimestre 2026/)).toBeVisible();
  await page.getByTestId("menu-planning").click();
  await page.getByRole("tab", { name: "T3", exact: true }).click();
  await expect(page.getByText(/3e trimestre 2026/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByTestId("menu-planning").click();
  await expect(page.getByRole("link", { name: "Comment ça marche ?" })).toHaveAttribute("href", /^\/guide\/?#planning$/);
  await page.getByRole("button", { name: "Signaler une absence" }).click();
  const feuille = page.getByTestId("feuille-absence");
  await expect(feuille.getByRole("heading", { name: "Signaler une absence" })).toBeVisible();
  await expect(feuille.getByRole("heading", { name: "Mes absences" })).toBeVisible();
});

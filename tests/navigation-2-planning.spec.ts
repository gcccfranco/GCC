import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { remplit, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Lot AY, E2 (docs/spec-navigation-2.md § 8 E2) : le Planning. Pastilles à point de couleur, « Seulement mes dates »
// (n sur m, retenu par planning, éteint seul sans date), « À remplir » en rouge, menu « … » (période, Signaler une
// absence, Comment ça marche). Sheets simulés, noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const SERVITEUR: FakeProfile = { uid: "u-leandre", email: "leandre.test@example.com", firstName: "Léandre", lastName: "V.", planningName: "Léandre V." };

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const FEUILLES: Record<string, string> = {
  Campus_Louange: csv([["DATE", "MOMENT", "PRESIDENT"], ["15/12/2026", "Matin", "Léandre V.", "Ysé D."], ["16/12/2026", "Matin", "Ysé D.", ""]]),
  Paix_T4: csv([["DATE", "Présidence", "Musiciens", "Orateur"], ["13/12", "Clara B.", "Ysé D.", "Orateur Z."]]),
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

test("Seulement mes dates : allumé au départ, n sur m, se retient par planning, s'éteint seul sans date", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  const bloc = page.getByTestId("seulement-mes-dates");
  await expect(bloc).toContainText("2 sur 3 ce trimestre");
  // V4 : allumé au départ, mes dates seules.
  await expect(bloc.getByRole("switch")).toBeChecked();
  await expect(date(page, "2026-12-06")).toHaveCount(0);
  await expect(date(page, "2026-12-13")).toHaveCount(1);
  await bloc.getByRole("switch").click();
  await expect(date(page, "2026-12-06")).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId("seulement-mes-dates").getByRole("switch")).not.toBeChecked();
  await expect(date(page, "2026-12-06")).toHaveCount(1);
  // Le Groupe Paix a des lignes mais aucune des miennes : la bascule est là, éteinte et grisée.
  await page.goto("/planning/groupes?groupe=paix");
  const table = page.getByTestId("seulement-mes-dates");
  await expect(table).toContainText("Aucune de tes dates ce trimestre");
  await expect(table.getByRole("switch")).not.toBeChecked();
  await expect(table.getByRole("switch")).toBeDisabled();
  // Campus est à l'année : le décompte ne dit pas « ce trimestre ».
  await page.goto("/planning/campus");
  await page.getByRole("tab", { name: "Grille" }).filter({ visible: true }).click();
  await expect(page.getByTestId("seulement-mes-dates").first()).toContainText("1 sur 2");
  await expect(page.getByTestId("seulement-mes-dates").first()).not.toContainText("trimestre");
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

// C9 (docs/spec-corrections-app-installee.md, B5) : le Planning s'ouvrait au début du trimestre (le 4 octobre un
// 16 décembre), même depuis « Voir dans le planning » d'un dimanche précis.
const DIMANCHES_T4 = ["4/10", "11/10", "18/10", "25/10", "1/11", "8/11", "15/11", "22/11", "29/11", "6/12", "13/12", "20/12", "27/12"];
const equipe = (presidence: string) => [presidence, "Basile N.", "", "Ilian M.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""];
/** Un trimestre entier ; Léandre préside le 11/10 et le 22/11 seulement. */
const TRIMESTRE = csv(DIMANCHES_T4.map((d) => [d, ...equipe(d === "11/10" || d === "22/11" ? "Léandre V." : "Odile T.")]));
/** La ligne (grille) ou la carte (téléphone) d'une date, celle qu'on voit. */
const ligne = (page: Page, iso: string) => page.locator(`[data-grille="culte"] [data-ligne-date="${iso}"], [data-grille="culte"] [data-date-carte="${iso}"]`).filter({ visible: true });
/** La ligne est à l'écran en hauteur (en largeur, la grille défile de côté sur un écran étroit : ce n'est pas le sujet). */
async function aLEcran(page: Page, iso: string) {
  await expect.poll(async () => {
    const b = await ligne(page, iso).boundingBox();
    const h = page.viewportSize()!.height;
    return !!b && b.y >= 0 && b.y + b.height <= h;
  }, { timeout: 30_000 }).toBe(true);
}
async function ouvrirTrimestre(page: Page, chemin: string, profil: FakeProfile = SERVITEUR) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: new URL(route.request().url()).searchParams.get("sheet") === "Franco_Louange" ? TRIMESTRE : "" }));
  await page.clock.setFixedTime(new Date("2026-12-16T10:00:00"));
  await signInAs(page, profil, {}, chemin);
}

test("C9 : le Planning s'ouvre sur le prochain dimanche, pas sur le début du trimestre", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gcc-nav2-mes-dates:/planning/culte", "0"));
  await ouvrirTrimestre(page, "/planning/culte");
  await expect(ligne(page, "2026-12-20")).toHaveAttribute("data-placee", "", { timeout: 30_000 });
  await aLEcran(page, "2026-12-20");
  // Sur un petit écran, la page a défilé : elle ne commence plus au 4 octobre.
  if (page.viewportSize()!.height < 800) expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("C9 : « Voir dans le planning » d'un dimanche où je ne sers pas : la date est à l'écran, « Seulement mes dates » levé pour cette visite", async ({ page }) => {
  await ouvrirTrimestre(page, "/planning/culte?date=2026-12-20");
  const interrupteur = page.getByTestId("seulement-mes-dates").getByRole("switch");
  await expect(ligne(page, "2026-12-20")).toHaveAttribute("data-placee", "", { timeout: 30_000 });
  await aLEcran(page, "2026-12-20");
  // Le filtre est levé, le réglage retenu (allumé par défaut) n'a pas changé.
  await expect(interrupteur).not.toBeChecked();
  await expect(ligne(page, "2026-10-04")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("gcc-nav2-mes-dates:/planning/culte"))).toBeNull();
  // Un toucher le reprend : mes deux dates seules.
  await interrupteur.click();
  await expect(interrupteur).toBeChecked();
  await expect(ligne(page, "2026-12-20")).toHaveCount(0);
  await expect(ligne(page, "2026-11-22")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("gcc-nav2-mes-dates:/planning/culte"))).toBeNull();
});

test("C9 : « Voir dans le planning » d'un dimanche où je sers : le filtre reste, la date est à l'écran", async ({ page }) => {
  await ouvrirTrimestre(page, "/planning/culte?date=2026-11-22");
  await aLEcran(page, "2026-11-22");
  await expect(page.getByTestId("seulement-mes-dates").getByRole("switch")).toBeChecked();
  await expect(ligne(page, "2026-12-20")).toHaveCount(0);
});

test("C9 : au Back-Office, le planning s'ouvre sur le prochain dimanche et « Mes dates » est éteint au départ", async ({ page }) => {
  await ouvrirTrimestre(page, "/back-office/planning/culte", { ...SERVITEUR, ...remplit("culte") });
  await expect(ligne(page, "2026-12-20")).toHaveAttribute("data-placee", "", { timeout: 30_000 });
  await aLEcran(page, "2026-12-20");
  await expect(ligne(page, "2026-10-04")).toHaveCount(1);
});

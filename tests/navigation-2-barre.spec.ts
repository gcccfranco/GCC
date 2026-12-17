import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs } from "./helpers/fakeSession";

// Lot AY, N1 (docs/spec-navigation-2.md) : l'interrupteur allumé, la barre à quatre onglets, l'en-tête des pages
// principales (cloche et cercle), la porte de connexion (§ 2.5) et les anciennes adresses (§ 3.1, § 4).
test.use({ baseURL: BASE_URL_NAV2 });

const MEMBRE = { uid: "u-ysaline", email: "ysaline.test@example.com", firstName: "Ysaline", lastName: "K.", planningName: "Ysaline K." };

/** La barre qui porte les onglets à cette taille : latérale dès 1 024 px (ordinateur, tablette couchée), du bas ailleurs. */
const barre = (page: Page) => page.getByTestId((page.viewportSize()?.width ?? 0) >= 1024 ? "barre-laterale" : "barre-du-bas");

test("sans session, une page de l'app ouvre la connexion, puis y revient", async ({ page }) => {
  await page.goto("/setlists");
  await expect(page).toHaveURL(/\/login\/?\?from=%2Fsetlists/);
  // La porte d'entrée : le logo, le nom de l'église, la langue (§ 2.5).
  await expect(page.getByText("Grace Church")).toBeVisible();
  await page.getByRole("button", { name: "中文" }).click();
  await expect(page.getByRole("button", { name: "中文" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "FR" }).click();
  // Ni barre d'onglets ni barre du haut pour qui n'a pas de session.
  await expect(page.getByTestId("barre-du-bas")).toHaveCount(0);
  await expect(page.locator("header.barre-haut")).toBeHidden();
});

// D2 (docs/spec-corrections-app-installee.md) : une adresse inconnue demandait la connexion, sans dire qu'elle n'existe pas.
test("sans session, une adresse inconnue le dit", async ({ page }) => {
  await page.goto("/adresse-inconnue");
  await expect(page.getByText("Page introuvable")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/\/adresse-inconnue\/?$/);
});

test("les chants et les évènements ne s'ouvrent plus sans session", async ({ page }) => {
  for (const adresse of ["/songs", "/evenements", "/"]) {
    await page.goto(adresse);
    await expect(page).toHaveURL(/\/login\/?/);
  }
});

test("quatre onglets, Accueil · Planning · Louange · Église ; ni barre du haut ni sélecteur", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/accueil");
  // E1 : le titre de l'Accueil est la salutation ; l'onglet garde son nom.
  await expect(page.getByRole("heading", { level: 1, name: /^(Bonjour|Bonsoir|Bon dimanche)/ })).toBeVisible();
  // La barre du bas est elle-même la navigation ; dans la barre latérale, la navigation suit le logo.
  const liens = page.getByRole("navigation", { name: "Navigation principale" }).filter({ visible: true }).getByRole("link");
  await expect(liens).toHaveText(["Accueil", "Planning", "Louange", "Église"].map((n) => new RegExp(n)));
  await expect(page.locator("header.barre-haut")).toBeHidden();
  await expect(page.getByTestId("place-selecteur")).toHaveCount(0);
  // Cloche et cercle du profil dans l'en-tête, à toutes les tailles.
  await expect(page.getByTestId("outils-compte")).toBeVisible();
  await expect(page.getByRole("link", { name: "Profil" })).toHaveAttribute("href", /^\/moi\/?$/);
  await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible();
});

test("l'onglet actif suit chaque adresse (§ 3.1)", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/accueil");
  const cas: [string, string][] = [
    ["/setlists", "Louange"], ["/songs", "Louange"], ["/planning/culte", "Planning"],
    ["/evenements", "Église"], ["/mes-services", "Accueil"], ["/accueil", "Accueil"],
  ];
  for (const [adresse, onglet] of cas) {
    await page.goto(adresse);
    await expect(barre(page).locator('a[aria-current="page"]'), adresse).toHaveText(new RegExp(onglet));
  }
});

test("Louange : Setlists · Chants en tête, et l'onglet rouvre le dernier vu", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/songs");
  await expect(page.getByRole("heading", { level: 1, name: "Louange" })).toBeVisible();
  const segments = page.getByRole("navigation", { name: "Louange" });
  await expect(segments.getByRole("link", { name: "Chants" })).toHaveAttribute("aria-current", "page");
  await page.goto("/accueil");
  await expect(barre(page).getByRole("link", { name: "Louange" })).toHaveAttribute("href", /^\/songs\/?$/);
  await page.goto("/setlists");
  await expect(page.getByRole("heading", { level: 1, name: "Louange" })).toBeVisible();
  await page.goto("/accueil");
  await expect(barre(page).getByRole("link", { name: "Louange" })).toHaveAttribute("href", /^\/setlists\/?$/);
});

test("Église : Évènements · Salles en contrôle segmenté", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/evenements");
  await expect(page.getByRole("heading", { level: 1, name: "Église" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Salles" })).toBeVisible();
  await expect(page.getByTestId("outils-compte")).toBeVisible();
});

test("anciennes adresses : / mène à l'Accueil, /planning au dernier planning vu (Culte au départ)", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/accueil");
  await page.goto("/");
  await expect(page).toHaveURL(/\/accueil\/?$/);
  await page.goto("/planning");
  await expect(page).toHaveURL(/\/planning\/culte\/?$/);
  await page.goto("/planning/edd");
  await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
  await page.goto("/planning");
  await expect(page).toHaveURL(/\/planning\/edd\/?$/);
});

test("une page empilée n'a ni cloche ni cercle", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/profil");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("outils-compte")).toHaveCount(0);
});

test("la barre d'onglets reste visible au défilement (BUG-11)", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/songs");
  await page.getByRole("searchbox").waitFor();
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(500);
  await expect(barre(page)).toBeInViewport();
});

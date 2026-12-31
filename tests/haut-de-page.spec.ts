import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// D1 (docs/spec-corrections-app-installee.md) : une page ouverte depuis le bas d'une autre s'ouvre en haut. Dans l'app
// installée (iPhone, iPad), `100vh` compte la bande de l'heure : toute page courte défilait d'autant (62 px), et y
// restait calée. Sheets simulés, noms inventés.

const SERVITEUR: FakeProfile = { uid: "u-solene", email: "solene.test@example.com", firstName: "Solène", lastName: "A.", planningName: "Solène A." };

async function enBasDuProfil(page: Page) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, SERVITEUR, {}, "/moi");
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  // La page du Profil tient dans un grand écran : on l'allonge, c'est le défilement qui compte ici.
  // Sans l'ancrage du navigateur : une carte lue après coup, plus haut, décalait la position de 14 px sous charge.
  await page.evaluate(() => { document.documentElement.style.overflowAnchor = "none"; document.querySelector<HTMLElement>("main")!.style.minHeight = "3000px"; window.scrollTo(0, 600); });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(600);
}

for (const chemin of ["/songs", "/setlists", "/evenements", "/planning"]) {
  test(`du bas du Profil, ${chemin} s'ouvre en haut`, async ({ page }) => {
    await enBasDuProfil(page);
    // La navigation du site, sans viser la barre : elle change de forme d'une disposition à l'autre.
    await page.locator(`a[href="${chemin}"], a[href="${chemin}/"]`).first().evaluate((a: HTMLElement) => a.click());
    await page.waitForURL(new RegExp(`${chemin}/?$`));
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true }).first()).toBeInViewport({ timeout: 30_000 });
    if (chemin === "/songs") await expect(page.locator('li[id^="song-li-"]').first()).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("la hauteur d'écran du site est la hauteur visible, pas 100vh", async ({ page }) => {
  await page.goto("/login");
  // Le navigateur de test donne la même mesure aux deux unités : on lit la règle elle-même.
  const regles = await page.evaluate(() => [...document.styleSheets].flatMap((f) => {
    const lire = (l: CSSRuleList): string[] => [...l].flatMap((r) => r instanceof CSSStyleRule
      ? /(^|\\:)\.?(min-)?h-screen$/.test(r.selectorText) ? [r.style.minHeight || r.style.height] : []
      : "cssRules" in r ? lire((r as CSSGroupingRule).cssRules) : []);
    return lire(f.cssRules);
  }));
  expect(regles.length).toBeGreaterThan(0);
  expect([...new Set(regles)]).toEqual(["100svh"]);
});

test("le retour du navigateur rend la position de la page quittée", async ({ page }) => {
  await enBasDuProfil(page);
  await page.locator('a[href="/evenements"], a[href="/evenements/"]').first().evaluate((a: HTMLElement) => a.click());
  await page.waitForURL(/\/evenements\/?$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await page.waitForURL(/\/moi\/?$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(600);
});

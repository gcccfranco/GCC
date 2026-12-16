import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Lot AY, E4 (docs/spec-navigation-2.md § 8 E4) : Louange et Église. Setlists : une rangée de filtres courts qui
// défile (BUG-06), ligne « point et nom du service, présidence · n chants » ; page d'une setlist : une rangée de
// boutons libellés au téléphone. Église : « + » dans l'en-tête. 320 px sans libellé coupé. Noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const MEMBRE: FakeProfile = {
  uid: "u-leandre", email: "leandre@example.com", firstName: "Léandre", lastName: "V.", planningName: "Léandre V.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const COORD: FakeProfile = {
  uid: "u-coord", email: "coord@example.org", firstName: "Lison", lastName: "R.",
  dansEquipes: ["evenementiel"], referentDe: ["evenementiel"], responsabilites: ["orga"],
};
const item = (songSlug: string, position: number) => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false,
  structureOverride: null, sectionNotes: {}, notes: "",
});
const DOCS = {
  "setlists/sl-1": {
    title: "Culte du 13 décembre", leader: "Odile T.", category: "Culte Francophone", date: "2026-12-13",
    language: "mixed", notes: "", ownerId: "u-leandre", isPrivate: false, items: [item("hosanna", 1), item("abba-pere", 2)],
  },
};

async function ouvrir(page: Page, chemin: string, p: FakeProfile = MEMBRE) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, p, DOCS, chemin);
}
const sansDefilementLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("Setlists : la ligne dit le service, la présidence et le nombre de chants", async ({ page }) => {
  await ouvrir(page, "/setlists");
  const ligne = page.getByRole("link", { name: /Culte Francophone/ }).filter({ visible: true }).first();
  await expect(ligne).toContainText("Odile T. · 2 chants");
});

test("Setlists à 320 px : les filtres tiennent sur une rangée qui défile, rien ne déborde de la page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await ouvrir(page, "/setlists");
  const mesServices = page.getByRole("button", { name: "Mes services" });
  const categorie = page.getByRole("button", { name: /Tous les services/ }).filter({ visible: true });
  await expect(mesServices).toBeVisible();
  const [a, b] = [await mesServices.boundingBox(), await categorie.boundingBox()];
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(4);
  expect(await sansDefilementLateral(page)).toBe(true);
  // Aucun libellé de bouton coupé : chaque texte tient dans sa boîte.
  // Le texte mesuré lui-même (les zones de toucher de 44 px débordent exprès de leur bouton).
  const coupes = await page.locator("main button, main a").filter({ visible: true }).evaluateAll((els) =>
    els.filter((el) => {
      if (!el.textContent?.trim()) return false;
      // Un libellé réservé aux lecteurs d'écran (rond « + » au téléphone) n'est pas un libellé coupé.
      if ([...el.querySelectorAll(".sr-only")].map((x) => x.textContent).join("") === el.textContent) return false;
      const r = document.createRange();
      r.selectNodeContents(el);
      const texte = r.getBoundingClientRect();
      const boite = el.getBoundingClientRect();
      return texte.left < boite.left - 1 || texte.right > boite.right + 1;
    }).map((el) => el.textContent?.trim()));
  expect(coupes).toEqual([]);
});

test("page d'une setlist, à la largeur d'un téléphone : Louange, Accords, Modifier, Partager, libellés", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page, "/setlists/sl-1");
  const rangee = page.getByTestId("actions-setlist");
  await expect(rangee.getByRole("button", { name: "Louange" })).toBeVisible();
  const accords = rangee.getByRole("button", { name: "Accords" });
  const avant = await accords.getAttribute("aria-pressed");
  await accords.click();
  await expect(accords).not.toHaveAttribute("aria-pressed", avant ?? "");
  await expect(rangee.getByRole("link", { name: "Modifier" })).toHaveAttribute("href", /\/setlists\/sl-1\/edit/);
  await expect(rangee.getByRole("button", { name: "Partager" })).toBeAttached();
});

test("Église : « + Nouvel évènement » dans l'en-tête, à toutes les tailles", async ({ page }) => {
  await ouvrir(page, "/evenements", COORD);
  const plus = page.getByRole("link", { name: "Nouvel évènement" });
  await expect(plus).toHaveCount(1);
  await expect(plus).toBeVisible();
  await expect(plus).toHaveAttribute("href", /\/back-office\/evenements\/nouveau/);
});

// C10 (docs/spec-corrections-app-installee.md, B7) : l'index A–Z passait sur l'avatar et sur le sélecteur
// Setlists | Chants au téléphone ; en deux volets, il commençait au-dessus de la carte, où Safari le coupait.
const boiteIndex = (page: Page) => page.evaluate(() => {
  const r = (e: Element | null | undefined) => { const b = e!.getBoundingClientRect(); return { x0: Math.round(b.left), y0: Math.round(b.top), x1: Math.round(b.right), y1: Math.round(b.bottom) }; };
  const index = document.querySelector('nav[aria-label="Index alphabétique"]');
  return { index: r(index), a: r(index?.querySelector("button")), entete: r(document.querySelector(".chants-entete")), carte: r(document.querySelector(".chants-liste")) };
});
test("Chants : l'index A–Z commence sous l'en-tête (avatar, sélecteur), reste dans la carte et ne bouge pas au défilement", async ({ page }) => {
  await ouvrir(page, "/songs");
  const index = page.getByRole("navigation", { name: "Index alphabétique" });
  await expect(index).toBeVisible({ timeout: 30_000 });
  await expect(index.getByRole("button")).toHaveCount(26);
  const haut = await boiteIndex(page);
  // Sous l'en-tête : rien de ce qu'il porte n'est recouvert, à aucune taille.
  expect(haut.index.y0).toBeGreaterThanOrEqual(haut.entete.y1);
  for (const cible of [page.getByRole("navigation", { name: "Louange" }), page.getByRole("link", { name: /^Profil/ }).filter({ visible: true }).first()]) {
    const b = (await cible.boundingBox())!;
    const recouvre = b.x < haut.index.x1 && b.x + b.width > haut.index.x0 && b.y < haut.index.y1 && b.y + b.height > haut.index.y0;
    expect(recouvre).toBe(false);
  }
  // Dans la carte de la liste (en deux volets, Safari coupe ce qui en sort), « A » entier et de taille lisible.
  expect(haut.a.y0).toBeGreaterThanOrEqual(haut.carte.y0);
  expect(haut.a.y1 - haut.a.y0).toBeGreaterThanOrEqual(14);
  expect(haut.index.y1).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.screenshot({ path: test.info().outputPath("index-az.png") });
  // Même boîte une fois la liste défilée (décision du 16/11/2026 : l'index ne change ni de taille ni de place).
  await page.locator(".chants-liste-contenu a[href*='/songs/']").nth(3).hover();
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(400);
  expect((await boiteIndex(page)).index).toEqual(haut.index);
});

test("Chants sur un iPad mini couché (1 133 × 744) : l'index est entier, de A à Z, dans la carte", async ({ page }, info) => {
  test.skip(info.project.name !== "tablette-paysage", "propre à la tablette couchée");
  await page.setViewportSize({ width: 1133, height: 744 });
  await ouvrir(page, "/songs");
  const index = page.getByRole("navigation", { name: "Index alphabétique" });
  await expect(index.getByRole("button")).toHaveCount(26, { timeout: 30_000 });
  const b = await boiteIndex(page);
  expect(b.a.y0).toBeGreaterThanOrEqual(b.carte.y0);
  const z = (await index.getByRole("button", { name: /Z$/ }).boundingBox())!;
  expect(z.y + z.height).toBeLessThanOrEqual(744);
});

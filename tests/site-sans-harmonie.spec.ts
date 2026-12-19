import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { ouvrirApp } from "./helpers/musiciens";
import { ouvrirPartitions } from "./helpers/setlist";

// Lot BC, BC-7a (docs/spec-ma-version-gcc-louange.md) : Harmonie quitte le site GCC (Timothée, 18/12/2026 : « sur GCC
// l'harmonie tu peux la supprimer et juste laisser harmonie pour les musiciens »). Sur la page d'un chant et la page d'une
// setlist : ni bouton ni puce « Harmonie », ni colonne ni feuille des idées, ni ligne « Idées d'harmonie » dans la marge
// Affichage, ni « Ici » sur un accord touché, ni nom de section touchable, ni étiquette de section sur le scan 简谱.
// « Accords » reste : toucher un accord ouvre sa fiche. Dans GCC Louange, rien ne change : le nom d'une section ouvre
// toujours les idées du chant joué. Navigation 2.0, base simulée, noms fictifs. Spec d'agencement (cinq projets).

test.use({ baseURL: BASE_URL_NAV2 });

const ID = "setlist-site-sans-harmonie";
/** Pianiste : avant BC-7a, elle avait tout Harmonie sur le site. Elle a créé la setlist (le Crayon le montre). */
const PIANISTE: FakeProfile = { uid: "uid-sans-harmonie", email: "sans-harmonie@example.com", firstName: "Bérangère", lastName: "Z.", planningName: "Bérangère Z.", ...musicien("piano", "guitare") };
const FR = "abba-pere";
const ZH = "一切歌颂赞美";
const SCAN = "为我而来";

const item = (slug: string, position: number, keyOverride: string | null = null): SetlistItem =>
  ({ songSlug: slug, position, keyOverride, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const setlist = (slugs: string[], cle: string | null = null) => ({
  [`setlists/${ID}`]: {
    title: "Culte sans harmonie", leader: "Bérangère Z.", category: "Culte Francophone", date: "2099-06-07", language: "mixed", notes: "",
    ownerId: PIANISTE.uid, isPrivate: false, items: slugs.map((s, i) => item(s, i + 1, cle)),
  },
});

const touchables = (page: Page) => page.locator("[data-accord-touchable]").filter({ visible: true });
const panneau = (page: Page) => page.locator("[data-accord-panneau]");
const reglageIdees = (page: Page) => page.getByRole("switch", { name: /^(Idées d'harmonie|和声提示)$/ });
const etiquettes = (page: Page) => page.locator("[data-jianpu-etiquette]");
/** Tout ce qu'Harmonie montrait sur une page du site. */
const HARMONIE = ".bouton-harmonie, [data-puce-harmonie], button[data-section-nom-bouton], [data-idees-harmonie], [data-harmonie-colonne], #harmonie-colonne";

async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // fin des fondus
  await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}
async function preparer(page: Page, { zh = false, scan = false } = {}) {
  await page.addInitScript(({ uid, zh, scan }) => {
    localStorage.setItem("jianpu-sheet-pref", scan ? "always" : "never");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem(`perf-idees-harmonie-${uid}`, "1"); // le réglage allumé : l'ancien code montrait tout
    if (zh) localStorage.setItem("i18nextLng", "zh-CN");
  }, { uid: PIANISTE.uid, zh, scan });
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
}
/** Le compte lu et les accords touchables à l'écran : l'ancien code montrait Harmonie à ce moment-là, les absences
 *  vérifiées ensuite ont donc un sens. */
async function compteEtAccords(page: Page, ouvrir: () => Promise<unknown>) {
  const compte = page.waitForResponse((r) => decodeURIComponent(r.url()).includes(`users/${PIANISTE.uid}`), { timeout: 30_000 });
  await ouvrir();
  await compte;
  await expect(touchables(page).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(500); // l'accès Harmonie se calculait juste après la lecture du compte
}
/** « Accords » reste : la fiche de l'accord touché s'ouvre, sans la ligne « Ici ». */
async function accordSansIci(page: Page, accord = touchables(page).first()) {
  await accord.click();
  await expect(panneau(page)).toBeVisible();
  await expect(panneau(page).locator("[data-accord-nom]").first()).not.toBeEmpty();
  await expect(panneau(page).locator("[data-ici]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(panneau(page)).toBeHidden();
}
/** La marge Affichage s'ouvre sans la ligne « Idées d'harmonie ». */
async function margeSansIdees(page: Page) {
  await page.locator('button[aria-controls="marge-affichage"]').filter({ visible: true }).first().click();
  const marge = page.locator("#marge-affichage");
  await expect(marge.getByRole("radio").first()).toBeVisible();
  await expect(reglageIdees(page)).toHaveCount(0);
  await capture(page, "bc7a-marge");
  await page.locator('button[aria-controls="marge-affichage"]').filter({ visible: true }).first().click();
}

for (const [langue, slug] of [["fr", FR], ["zh", ZH]] as const) {
  test(`page d'un chant ${langue.toUpperCase()} : ni Harmonie ni idées, « Accords » ouvre toujours la fiche`, async ({ page }) => {
    await preparer(page, { zh: langue === "zh" });
    await compteEtAccords(page, () => signInAs(page, PIANISTE, {}, `/songs/${encodeURIComponent(slug)}`));
    await expect(page.locator(HARMONIE)).toHaveCount(0);
    await capture(page, `bc7a-chant-${langue}`);
    await margeSansIdees(page);
    await accordSansIci(page);
    await expect(page.locator(HARMONIE)).toHaveCount(0);
  });

  test(`page d'une setlist, chant ${langue.toUpperCase()} : ni puce Harmonie ni idées, « Accords » ouvre toujours la fiche`, async ({ page }) => {
    await preparer(page, { zh: langue === "zh" });
    await compteEtAccords(page, async () => {
      await signInAs(page, PIANISTE, setlist([slug]), `/setlists/${ID}`);
      await ouvrirPartitions(page);
    });
    await expect(page.locator(HARMONIE)).toHaveCount(0);
    await capture(page, `bc7a-setlist-${langue}`);
    await margeSansIdees(page);
    await accordSansIci(page);
    await expect(page.locator(HARMONIE)).toHaveCount(0);
  });
}

test("scan 简谱, page du chant et page de la setlist : aucune étiquette de section, l'accord du calque ouvre sa fiche", async ({ page }) => {
  await preparer(page, { scan: true });
  const scanCharge = async () => {
    await page.locator("[data-jianpu-page] img").first().waitFor();
    await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLImageElement>("[data-jianpu-page] img")).every((i) => i.complete && i.naturalWidth > 0));
  };
  // En ré (le scan est gravé en do) : le calque transpose, ses accords sont touchables.
  await compteEtAccords(page, async () => { await signInAs(page, PIANISTE, setlist([SCAN], "D"), `/songs/${encodeURIComponent(SCAN)}?key=%22D%22`); await scanCharge(); });
  await expect(etiquettes(page)).toHaveCount(0);
  await expect(page.locator(HARMONIE)).toHaveCount(0);
  await accordSansIci(page, page.locator("[data-jianpu-page] [data-accord-touchable]").filter({ visible: true }).first());

  await compteEtAccords(page, async () => { await page.goto(`/setlists/${ID}`); await ouvrirPartitions(page); await scanCharge(); });
  await expect(etiquettes(page)).toHaveCount(0);
  await expect(page.locator(HARMONIE)).toHaveCount(0);
  await accordSansIci(page, page.locator("[data-jianpu-page] [data-accord-touchable]").filter({ visible: true }).first());
});

for (const [langue, slug] of [["fr", FR], ["zh", ZH]] as const) {
  test(`GCC Louange, chant ${langue.toUpperCase()} : Harmonie reste, le nom d'une section ouvre les idées du chant joué`, async ({ page }) => {
    await preparer(page, { zh: langue === "zh" });
    await page.addInitScript(() => localStorage.setItem("perf-role-preset", "pianiste"));
    await ouvrirApp(page, PIANISTE, setlist([slug]), `/musiciens/setlists/${ID}?chant=1`);
    const nom = onStage(page, "button[data-section-nom-bouton]").first();
    await expect(nom).toBeVisible({ timeout: 15_000 });
    await nom.click();
    await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
    await capture(page, `bc7a-app-${langue}`);
  });
}

import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreCompteur, attendreMiseEnPage, lireCompteur, toucherCentre } from "./helpers/louange";

// C7 (docs/spec-corrections-app-installee.md, B4) : au mode louange du site, le geste de retour (bord gauche d'iOS,
// bouton du navigateur) quittait le mode louange ET la setlist. Il ferme maintenant le mode louange et laisse sur la
// setlist ; « Quitter » retire l'entrée d'historique du mode. Firestore simulé, noms fictifs.

const ID = "setlist-retour-louange";
const JOUEUSE: FakeProfile = { uid: "uid-retour", email: "retour@example.com", firstName: "Apolline", lastName: "N.", planningName: "Apolline N.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const item = (slug: string, position: number): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte du retour", leader: "Présidence", category: "Culte Francophone", date: "2099-04-04", language: "mixed", notes: "",
    ownerId: JOUEUSE.uid, isPrivate: false, items: [item("abba-pere", 1), item("一切歌颂赞美", 2)],
  },
};
const mode = (page: Page) => page.locator("[data-performance-mode]");

/** La liste des setlists, puis la setlist (une page d'avant dans l'historique), puis le mode louange. */
async function ouvrirMode(page: Page) {
  await page.addInitScript((uid) => { localStorage.setItem("perf-role-preset", "pianiste"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, JOUEUSE.uid);
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, JOUEUSE, docs, "/setlists");
  await page.goto(`/setlists/${ID}/`);
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await expect(mode(page)).toBeVisible({ timeout: 30_000 });
  await attendreMiseEnPage(page);
}

test("mode louange du site : le retour du navigateur ferme le mode et laisse sur la setlist", async ({ page }) => {
  await ouvrirMode(page);
  await page.goBack();
  await expect(mode(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/setlists/${ID}/$`));
  await expect(page.getByRole("button", { name: /Mode Louange/ })).toBeVisible();
  // Le mode se rouvre, et le retour suivant, mode fermé, quitte bien la setlist.
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await expect(mode(page)).toBeVisible();
  await page.goBack();
  await expect(mode(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/setlists/${ID}/$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/setlists\/$/);
});

test("mode louange du site : « Quitter » retire l'entrée du mode, le retour suivant mène à la page d'avant", async ({ page }) => {
  await ouvrirMode(page);
  const quitter = page.locator("[data-barre-haut]").getByRole("button", { name: "Quitter" });
  if (!(await quitter.isVisible())) await toucherCentre(page);
  await quitter.click();
  await expect(mode(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/setlists/${ID}/$`));
  await expect.poll(() => page.evaluate(() => !!window.history.state?.louange)).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/\/setlists\/$/);
});

// D2 (docs/spec-corrections-app-installee.md, famille 12) : quitter sur le chant 2 ramenait au chant 1 de la setlist.
test("mode louange du site : quitter sur le chant 2 laisse la setlist sur le chant 2", async ({ page }) => {
  await ouvrirMode(page);
  await page.goBack();
  await expect(mode(page)).toHaveCount(0);
  if (!(await page.locator("[data-outline-item]").count())) await page.getByTestId("bascule-vues").getByText("Partitions").click();
  await expect(page.locator('[data-outline-item="2"]')).toHaveCount(1);
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  // La dernière page est dans le dernier chant.
  const pages = Number((await lireCompteur(page)).match(/(\d+)\D*$/)![1]);
  for (let i = 1; i < pages; i++) await page.keyboard.press("ArrowRight");
  await attendreCompteur(page, new RegExp(`^${pages}\\D+${pages}$`));
  await page.goBack();
  await expect(mode(page)).toHaveCount(0);
  await expect(page).toHaveURL(/chant=2/);
  await expect.poll(() => page.locator('[data-outline-item="2"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight / 2 && r.bottom > 0;
  })).toBe(true);
});

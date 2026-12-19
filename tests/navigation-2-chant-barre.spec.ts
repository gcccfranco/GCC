import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { marge, ouvrirMarge } from "./helpers/marge";

// La barre de la page d'un chant dans la version que l'église utilise (Navigation 2.0 allumée) : à la taille de l'iPad Pro 13 pouces
// tenu en portrait : la colonne « Affichage » y pousse le chant et la barre d'onglets est affichée.
const MUSICIEN: FakeProfile = { uid: "uid-banc", email: "banc@example.com", firstName: "Camille", lastName: "B." };
const CHANTS = [
  { slug: "abba-pere", zh: false },
  { slug: "一生爱你", zh: true },
] as const;
const musique = (page: Page) => page.locator("main.song-zoom");

// Timothée, 18/12/2026, sur ses captures de l'iPad : la barre du chant restait centrée sur tout l'écran quand la marge
// poussait le chant, « Harmonie » touchait « ‹ Chants », et la barre d'onglets couvrait la fin de la marge.
test.describe("Navigation 2.0 — page d'un chant sur iPad Pro en portrait (1 032 × 1 376, tactile)", () => {
  test.use({ baseURL: BASE_URL_NAV2, viewport: { width: 1032, height: 1376 }, hasTouch: true, isMobile: true });
  for (const chant of CHANTS) {
    test(`${chant.slug} : la barre du chant reste au-dessus du chant, Retour ne touche pas la première action, la fin de la marge se lit au-dessus de la barre d'onglets`, async ({ page }, info) => {
      // Un pianiste, comme sur les captures (BC-7a : le bouton « Harmonie » a quitté le site, la rangée est complète
      // une fois le compte lu).
      const compte = page.waitForResponse((r) => decodeURIComponent(r.url()).includes(`users/${MUSICIEN.uid}`), { timeout: 30_000 });
      await signInAs(page, { ...MUSICIEN, ...musicien("piano") }, {}, `/songs/${encodeURIComponent(chant.slug)}`);
      await expect(musique(page)).toBeVisible();
      const rangee = page.locator(".rangee-chant");
      await compte;
      await expect(rangee.locator(".bouton-harmonie")).toHaveCount(0);
      const ecart = async () => {
        const r = (await rangee.boundingBox())!;
        const z = (await musique(page).boundingBox())!;
        return Math.abs(r.x - z.x) + Math.abs(r.x + r.width - (z.x + z.width));
      };
      expect(await ecart(), "marge fermée : la rangée est au-dessus du chant").toBeLessThanOrEqual(2);
      const retour = (await rangee.locator(".retour-chant").boundingBox())!;
      const premiere = (await rangee.locator(".actions-chant button").first().boundingBox())!;
      expect(premiere.x - (retour.x + retour.width), "Retour et la première action sont séparés").toBeGreaterThanOrEqual(12);

      await ouvrirMarge(page);
      await expect(marge(page)).toHaveAttribute("data-place", "colonne");
      await expect.poll(ecart, { message: "marge ouverte : la rangée suit le chant" }).toBeLessThanOrEqual(2);
      const m = (await marge(page).boundingBox())!;
      const dernier = (await rangee.locator("button").last().boundingBox())!;
      expect(dernier.x + dernier.width, "aucun bouton de la barre au-dessus de la marge").toBeLessThanOrEqual(m.x);

      const onglets = page.locator(".barre-onglets");
      test.skip(!(await onglets.isVisible()), "pas de barre d'onglets sur ce projet (pointeur fin)");
      const corps = page.getByTestId("marge-corps");
      await corps.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      const fin = await corps.evaluate((el) => {
        const feuilles = [...el.querySelectorAll<HTMLElement>("p, button, a, span")].filter((e) => e.offsetParent && e.textContent?.trim());
        return Math.max(...feuilles.map((e) => e.getBoundingClientRect().bottom));
      });
      expect(fin, "la dernière ligne de la marge est au-dessus de la barre d'onglets").toBeLessThanOrEqual((await onglets.boundingBox())!.y);
      await page.screenshot({ path: info.outputPath(`ipad-pro-portrait-marge-${chant.zh ? "zh" : "fr"}.png`) });
    });
  }
});

// iPhone, chant 中文 avec vidéo, pianiste : la rangée la plus pleine. Elle débordait de 7 px même sans libellé, et
// « ‹ Chants » touchait « Harmonie ».
test.describe("Navigation 2.0 — page d'un chant sur iPhone (402 × 812, tactile)", () => {
  test.use({ baseURL: BASE_URL_NAV2, viewport: { width: 402, height: 812 }, hasTouch: true, isMobile: true });
  for (const chant of CHANTS) {
    test(`${chant.slug} : rien ne dépasse de la rangée, le retour est séparé de la première action et garde son nom`, async ({ page }) => {
      const compte = page.waitForResponse((r) => decodeURIComponent(r.url()).includes(`users/${MUSICIEN.uid}`), { timeout: 30_000 });
      await signInAs(page, { ...MUSICIEN, ...musicien("piano") }, {}, `/songs/${encodeURIComponent(chant.slug)}`);
      await compte;
      await expect(musique(page)).toBeVisible();
      const rangee = page.locator(".rangee-chant");
      await expect(rangee.locator(".bouton-harmonie")).toHaveCount(0);
      await expect(rangee).toHaveAttribute("data-libelles", /[0-3]/);
      const mesure = () => rangee.evaluate((el) => {
        const fin = el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight);
        const retour = el.querySelector(".retour-chant")!.getBoundingClientRect();
        const premiere = el.querySelector(".actions-chant button")!.getBoundingClientRect();
        return { depasse: Math.max(...[...el.children].map((c) => c.getBoundingClientRect().right)) - fin, ecart: premiere.left - retour.right };
      });
      await expect.poll(async () => (await mesure()).depasse, { message: "rien ne mord sur la marge de droite" }).toBeLessThanOrEqual(0.5);
      expect((await mesure()).ecart, "le retour et la première action sont séparés").toBeGreaterThanOrEqual(12);
      // Flèche seule ou non, le lien garde son nom pour les lecteurs d'écran.
      await expect(rangee.locator(".retour-chant")).toHaveAccessibleName(/\S/);
    });
  }
});

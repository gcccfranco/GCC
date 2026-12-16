import { expect, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./fakeSession";
import { attendreMiseEnPage } from "./louange";

/** App Musiciens (docs/spec-app-musiciens.md) : ouvre `adresse` en musicien, barre déjà vue (elle s'ouvre masquée) et
 *  rôle déjà demandé (sinon « Je joue » s'ouvre seul), puis attend le lecteur mis en page et montre les îlots. */
export async function ouvrirApp(page: Page, profil: FakeProfile, docs: Parameters<typeof signInAs>[2], adresse: string) {
  const db = await entrerApp(page, profil, docs, adresse);
  await attendreLecteur(page);
  await montrerIlots(page);
  return db;
}

/** Comme `ouvrirApp`, sans attendre le lecteur (accueil de l'app, panneau Setlists). */
export async function entrerApp(page: Page, profil: FakeProfile, docs: Parameters<typeof signInAs>[2], adresse: string) {
  await page.addInitScript((uid) => { localStorage.setItem("perf-barre-vue", "1"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, profil.uid);
  return signInAs(page, profil, docs, adresse);
}

/** D'un chant à l'autre, deux lecteurs sont montés un instant (le nouveau, caché, se prépare) : on attend l'échange. */
export async function attendreLecteur(page: Page) {
  await expect(page.locator("[data-couche][data-prete]").first()).toBeAttached({ timeout: 30_000 });
  await expect(page.locator("[data-couche]")).toHaveCount(1, { timeout: 30_000 });
  await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
  await attendreMiseEnPage(page);
}

/** Les îlots masqués (opacité 0, `pointer-events-none`) : un toucher au centre de la page les montre. */
export async function montrerIlots(page: Page) {
  const ilots = page.locator("[data-ilots]");
  if ((await ilots.getAttribute("class"))?.includes("pointer-events-none")) {
    const zone = (await page.locator("[data-performance-mode]").boundingBox())!;
    await page.mouse.click(zone.x + zone.width / 2, zone.y + zone.height / 2);
  }
  await expect(ilots).toHaveClass(/pointer-events-auto/);
}

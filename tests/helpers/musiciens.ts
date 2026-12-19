import { expect, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./fakeSession";
import { attendreMiseEnPage, onStage, toucherCentre } from "./louange";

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
    await toucherCentre(page, zone);
  }
  await expect(ilots).toHaveClass(/pointer-events-auto/);
}

/** BC-7a : Harmonie a quitté les pages du site ; ses idées d'un chant se lisent dans GCC Louange, ouvertes par le nom d'une
 *  section du chant joué (réglage « Idées d'harmonie » allumé, rôle pianiste). `section` : le nom touché (la première
 *  sinon) ; `adresse` : une setlist de l'app plutôt que le chant seul. Le volet (`[data-idees-harmonie]`) a un bloc par passage
 *  comme l'ancienne feuille du site. Rend la base simulée. */
export async function ouvrirIdeesApp(page: Page, profil: FakeProfile, slug: string, docs: Parameters<typeof signInAs>[2] = {}, o: { section?: string | RegExp; adresse?: string } = {}) {
  await page.addInitScript((uid) => {
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem(`perf-idees-harmonie-${uid}`, "1");
    localStorage.setItem("accords-aide-vue", "1");
    if (!localStorage.getItem("jianpu-sheet-pref")) localStorage.setItem("jianpu-sheet-pref", "never"); // les paroles, où sont les noms
  }, profil.uid);
  const db = await ouvrirApp(page, profil, docs, o.adresse ?? `/musiciens/chants/${encodeURIComponent(slug)}`);
  const noms = onStage(page, "button[data-section-nom-bouton]");
  const nom = o.section ? noms.filter({ hasText: o.section }).first() : noms.first();
  await expect(noms.first()).toBeVisible({ timeout: 15_000 });
  // La section cherchée peut être plus loin : on tourne les pages (flèche droite) jusqu'à elle.
  for (let n = 0; n < 12 && !(await nom.isVisible()); n++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
  }
  await expect(nom).toBeVisible();
  await nom.click();
  await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
  return db;
}

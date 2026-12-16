import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreCompteur } from "./helpers/louange";

// C8 (docs/spec-corrections-app-installee.md, B6) : sur un téléphone couché, une page de scan 简谱 tenait entière en
// hauteur, sur un cinquième de la largeur, illisible. Elle prend la largeur de l'écran et se lit en défilant vers le
// bas ; l'image et son calque d'accords ne changent pas. Firestore simulé, noms fictifs.

const SCAN = "恒久恒久以前"; // un scan d'une page (le chant du rapport), transposé de B en A : le calque d'accords est posé
const FR = "abba-pere"; // un chant en texte
const JOUEUR: FakeProfile = { uid: "uid-couche", email: "couche@example.com", firstName: "Timéo", lastName: "G.", planningName: "Timéo G.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const item = { showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", keyOverride: null };

async function ouvrir(page: Page) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript((uid) => { localStorage.setItem("perf-role-preset", "pianiste"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, JOUEUR.uid);
  await signInAs(page, JOUEUR, {
    "setlists/setlist-couche": {
      title: "Culte couché", leader: "Présidence", category: "Culte Francophone", date: "2099-06-06", language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false,
      items: [{ ...item, songSlug: SCAN, position: 1, jianpuSheet: true, keyOverride: "A" }, { ...item, songSlug: FR, position: 2, jianpuSheet: false }],
    },
  }, "/setlists/setlist-couche");
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreCompteur(page, /^\d+ \/ \d+$/, 30_000);
  await expect(page.getByText("Mise en page…")).toHaveCount(0, { timeout: 20_000 });
}
const scan = (page: Page) => page.locator("[data-performance-mode] [data-jianpu-fenetre]").filter({ visible: true }).first();
/** L'image du scan et son calque d'accords occupent la même boîte (le calque est calé sur l'image). */
const calage = (page: Page) => page.evaluate(() => {
  const f = [...document.querySelectorAll<HTMLElement>("[data-performance-mode] [data-jianpu-fenetre]")].find((e) => e.getClientRects().length && !e.closest('[aria-hidden="true"]'))!;
  const img = f.querySelector("img")!.getBoundingClientRect();
  const accords = [...f.querySelectorAll<HTMLElement>("[data-jianpu-calque] *, [data-jianpu-label], [data-jianpu-masque]")].filter((a) => a.getClientRects().length).map((a) => a.getBoundingClientRect());
  const r = f.getBoundingClientRect();
  // Position de chaque accord en fraction de la boîte du scan : elle ne doit pas dépendre de la taille affichée.
  return { rapport: +(img.width / img.height).toFixed(3), accords: accords.slice(0, 12).map((a) => [+((a.left - r.left) / r.width).toFixed(3), +((a.top - r.top) / r.height).toFixed(3)]) };
});

/** Une page de téléphone tenu couché, dans son propre contexte (le plein écran du mode louange interdit de
 *  retourner la fenêtre en cours de test). */
async function pageCouchee(browser: Browser, info: TestInfo, debout: { width: number; height: number }) {
  const contexte = await browser.newContext({ ...info.project.use, viewport: { width: debout.height, height: debout.width } });
  return contexte.newPage();
}

test("téléphone couché : le scan 简谱 prend la largeur de l'écran et défile vers le bas, calque inchangé ; debout et en texte, rien ne change", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "telephone", "propre au téléphone");
  const debout = page.viewportSize()!;
  // Debout : la page entière, pas de défilement.
  await ouvrir(page);
  await expect(scan(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-scan-defile]")).toHaveCount(0);
  const avant = await calage(page);
  expect(avant.accords.length).toBeGreaterThan(0);

  // Couché.
  const couche = await pageCouchee(browser, info, debout);
  await ouvrir(couche);
  const zone = couche.locator("[data-performance-mode] [data-scan-defile]");
  await expect(zone).toBeVisible({ timeout: 30_000 });
  const image = zone.locator("[data-jianpu-fenetre] img").first();
  await expect.poll(async () => (await image.boundingBox())!.width / debout.height, { timeout: 15_000 }).toBeGreaterThan(0.9);
  const defilement = await zone.evaluate((z) => ({ contenu: z.scrollHeight, vue: z.clientHeight }));
  expect(defilement.contenu).toBeGreaterThan(defilement.vue * 1.5);
  // Image et calque : mêmes proportions, mêmes positions relatives qu'à la verticale.
  const apres = await calage(couche);
  expect(apres.rapport).toBeCloseTo(avant.rapport, 2);
  expect(apres.accords.length).toBe(avant.accords.length);
  apres.accords.forEach((a, i) => { expect(Math.abs(a[0] - avant.accords[i][0])).toBeLessThan(0.02); expect(Math.abs(a[1] - avant.accords[i][1])).toBeLessThan(0.02); });
  await couche.screenshot({ path: info.outputPath("scan-couche-haut.png") });
  // Le bas du scan s'atteint en défilant.
  await zone.evaluate((z) => z.scrollTo(0, z.scrollHeight));
  await expect.poll(async () => { const b = (await image.boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(debout.width + 1);
  await couche.screenshot({ path: info.outputPath("scan-couche-bas.png") });
  // Le chant en texte, couché : pas de zone de défilement.
  await couche.keyboard.press("ArrowRight");
  await expect(couche.locator("[data-performance-mode] [data-copy-line]").filter({ visible: true }).first()).toBeVisible();
  await expect(couche.locator("[data-scan-defile]")).toHaveCount(0);
  // De retour sur le scan : la zone revient, en haut de page.
  await couche.keyboard.press("ArrowLeft");
  await expect(zone).toBeVisible();
  expect(await zone.evaluate((z) => z.scrollTop)).toBe(0);
  await couche.context().close();
});

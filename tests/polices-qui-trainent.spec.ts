import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots } from "./helpers/musiciens";

// Dans Safari, `document.fonts.ready` ne se termine pas tant que la page charge encore (une requête sans réponse suffit,
// docs/spec-corrections-verification-finale.md, § 5). Chromium ne montre pas ce défaut : on y rend l'attente sans fin.
// Base simulée, noms fictifs.
test.use({ baseURL: BASE_URL_NAV2, serviceWorkers: "block" });
test.setTimeout(90_000);

const MOI: FakeProfile = { uid: "uid-polices", email: "polices@example.com", firstName: "Ondine", lastName: "M.", planningName: "Ondine M.", ...musicien("guitare") };
const item = (songSlug: string, position: number) => ({ type: "song", songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const DOCS = { "setlists/sl-polices": { title: "Culte des polices", leader: "Présidence", category: "Culte Francophone", date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), language: "mixed", notes: "", ownerId: MOI.uid, isPrivate: false, items: [item("abba-pere", 1), item("你是我的一切", 2)] } };

/** `ready` ne se termine jamais, comme dans Safari sur un réseau muet. */
const attenteSansFin = (page: Page) => page.addInitScript(() => {
  Object.defineProperty(FontFaceSet.prototype, "ready", { configurable: true, get: () => new Promise(() => {}) });
});
/** Connecté, déjà passé par l'app une fois ; les chants en paroles. */
async function entrer(page: Page) {
  await page.addInitScript((uid) => {
    for (const [c, v] of [["jianpu-sheet-pref", "never"], ["perf-retouche-aide-vue", "1"], ["perf-barre-vue", "1"], [`perf-role-asked-${uid}`, "1"]]) localStorage.setItem(c, v);
  }, MOI.uid);
  return signInAs(page, MOI, DOCS, "/songs");
}
/** Ouvre une page sans attendre la fin de son chargement (une police muette la retient). */
const ouvrir = (page: Page, adresse: string) => page.goto(adresse, { waitUntil: "commit" });
const appOuverte = async (page: Page, chant: number) => {
  await ouvrir(page, `/musiciens/setlists/sl-polices/?chant=${chant}`);
  await attendreLecteur(page);
};
/** Les polices du texte ne répondent qu'à `rendre()`. */
async function policesMuettes(page: Page) {
  const suites: (() => void)[] = [];
  let muet = true;
  await page.route(/\.woff2/, async (route) => {
    if (muet) await new Promise<void>((ok) => suites.push(ok));
    await route.continue().catch(() => {});
  });
  return { rendre: () => { muet = false; suites.forEach((f) => f()); }, combien: () => suites.length };
}
const lecteur = (page: Page) => page.locator("[data-performance-mode]");
const enTete = (page: Page) => onStage(page, "[data-entete-chant]").first();
const passes = async (page: Page) => Number(await lecteur(page).getAttribute("data-passes-pagination"));

for (const [langue, chant] of [["français", 1], ["chinois", 2]] as const) {
  test(`GCC Louange, chant ${langue} : la partition s'affiche sans la fin de l'attente des polices`, async ({ page }) => {
    await entrer(page);
    await attenteSansFin(page);
    await appOuverte(page, chant);
    await expect(enTete(page)).toBeVisible();
  });
}

test("mode louange du site : la partition s'affiche sans la fin de l'attente des polices", async ({ page }) => {
  await entrer(page);
  await attenteSansFin(page);
  await ouvrir(page, "/setlists/sl-polices/");
  await page.getByRole("button", { name: /^(Mode Louange|Louange)$/i }).first().click();
  await expect(lecteur(page)).toBeVisible();
  await expect.poll(() => passes(page), { timeout: 15_000 }).toBeGreaterThan(0);
});

for (const navigateur of ["Chromium", "Safari"]) test(`une police en retard (${navigateur}) : la page s'affiche, puis se remesure sans changer de page`, async ({ page }) => {
  await entrer(page);
  // Safari annonce « error » pour une police en `swap` qui charge encore (vu dans le simulateur, 02/01/2027).
  if (navigateur === "Safari") await page.addInitScript(() => {
    const lire = Object.getOwnPropertyDescriptor(FontFace.prototype, "status")!.get!;
    Object.defineProperty(FontFace.prototype, "status", { configurable: true, get() { const s = lire.call(this); return s === "loading" ? "error" : s; } });
  });
  const polices = await policesMuettes(page);
  await appOuverte(page, 2);
  expect(polices.combien(), "des polices sont attendues").toBeGreaterThan(0);
  await page.waitForTimeout(1_000);
  const avant = await passes(page);
  const page1 = await enTete(page).innerText();
  polices.rendre();
  await expect.poll(() => passes(page), { timeout: 10_000 }).toBeGreaterThan(avant);
  await page.waitForTimeout(500);
  expect(await enTete(page).innerText(), "le même chant, la même page").toBe(page1);
});

test("une police en retard, Crayon ouvert : les pages attendent la fermeture, le trait reste", async ({ page }) => {
  const db = await entrer(page);
  const polices = await policesMuettes(page);
  await appOuverte(page, 1);
  await montrerIlots(page);
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
  await page.waitForTimeout(1_500);
  const ligne = (await onStage(page, "[data-trait-section]").first().boundingBox())!;
  const y = ligne.y + ligne.height / 2;
  const avant = await passes(page);
  const texte = await enTete(page).innerText();
  await page.mouse.move(ligne.x + ligne.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(ligne.x + ligne.width * 0.45, y + 2, { steps: 5 });
  polices.rendre(); // pendant le trait
  await page.waitForTimeout(800);
  expect(await passes(page), "les pages ne bougent pas sous le trait").toBe(avant);
  await page.mouse.move(ligne.x + ligne.width * 0.6, y, { steps: 5 });
  await page.mouse.up();
  const traits = () => (db.doc(`partitions/${MOI.uid}__abba-pere`)?.traits as { ancre: unknown }[] | undefined) ?? [];
  await expect.poll(() => traits().length, { timeout: 15_000 }).toBe(1);
  const ancre = JSON.stringify(traits()[0].ancre);
  const pendant = await passes(page); // le trait fini relance un calcul, police ou pas
  await page.locator("[data-crayon-barre]").getByRole("button", { name: "Terminé" }).click();
  await expect.poll(() => passes(page), { timeout: 10_000 }).toBeGreaterThan(pendant);
  await page.waitForTimeout(500);
  expect(await enTete(page).innerText()).toBe(texte);
  expect(traits().map((t) => JSON.stringify(t.ancre)), "le trait, à sa place").toEqual([ancre]);
});

import { expect, test, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, lireCompteur, onStage, ouvrirJeJoue, ouvrirMenu, ouvrirMetronome, ouvrirOptions } from "./helpers/louange";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : le mode louange du site hors Crayon, n° 250 à
// 254, 336 à 340, 350 à 356, 358, 359 et 361. Base et planning simulés, noms fictifs.

const NOM = "Odile V.";
const MOI: FakeProfile = { uid: "uid-lot6-louange", email: "lot6-louange@example.com", firstName: "Odile", lastName: "V.", planningName: NOM, ...musicien("guitare") };
const SL = "lot6-louange";
const item = (songSlug: string, position: number, keyOverride: string | null = null) => ({ songSlug, position, keyOverride, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
type Item = ReturnType<typeof item>;
const setlist = (items: Item[], date = "2099-05-03") => ({ title: "Culte du lot six", leader: "Présidence", category: "Culte Francophone", date, language: "fr", notes: "", ownerId: MOI.uid, isPrivate: false, items });
const DEUX = [item("a-jamais-tu-es-saint", 1), item("abba-pere", 2)];

type Ouverture = { items?: Item[]; init?: Record<string, string>; date?: string; feuille?: string; avant?: () => Promise<void>; entrer?: boolean };
async function ouvrir(page: Page, o: Ouverture = {}) {
  await page.addInitScript((init) => {
    if (sessionStorage.getItem("pw-init")) return;
    sessionStorage.setItem("pw-init", "1");
    for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
  }, { "perf-role-preset": "pianiste", "accords-aide-vue": "1", "perf-theme": "light", ...o.init });
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: new URL(r.request().url()).searchParams.get("sheet") === "Franco_Louange" ? o.feuille ?? "" : "" }));
  const db = await signInAs(page, MOI, { [`setlists/${SL}`]: setlist(o.items ?? DEUX, o.date) }, `/setlists/${SL}`);
  if (o.entrer !== false) await entrer(page);
  return db;
}
async function entrer(page: Page) {
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
}
const barre = (page: Page) => page.locator("[data-performance-mode] [data-barre-haut]");
const compteur = (page: Page) => expect.poll(() => lireCompteur(page));
const lire = (page: Page, cle: string) => page.evaluate((c) => localStorage.getItem(c), cle);
const quitter = async (page: Page) => { await page.keyboard.press("Escape"); if (await page.locator("[data-performance-mode]").count()) await page.keyboard.press("Escape"); await expect(page.locator("[data-performance-mode]")).toHaveCount(0); };
const bande = (page: Page) => page.locator("[data-bande-temps]");
const panneau = (page: Page) => page.getByTestId("panneau-metronome");
async function ouvrirChants(page: Page) {
  const d = await ouvrirMenu(page, "setlist");
  await d.locator('[role=tab][data-onglet="chants"]').click();
  await expect(d.locator("[data-tous-les-chants]")).toBeVisible();
  return d;
}
const toucherChant = async (page: Page, slug: string, q: string) => {
  const d = await ouvrirChants(page);
  await d.locator("input[data-recherche-chants]").fill(q);
  await d.locator(`[data-chant-slug="${slug}"]`).click();
  await expect(d).toHaveCount(0);
};
/** Retient la lecture d'un chant jusqu'à l'appel rendu. */
async function retenir(page: Page, slug: string, statut?: number) {
  let libre = () => {};
  const attente = new Promise<void>((f) => { libre = f; });
  await page.route(`**/api/song/${slug}`, async (r) => { await attente; await (statut ? r.fulfill({ status: statut, body: "{}" }) : r.continue()); });
  return () => libre();
}

test("n° 250 : corriger les minutes du minuteur en marche n'arrête pas le métronome", async ({ page }) => {
  await page.clock.install();
  await ouvrir(page, { init: { "perf-metronome": "1" } });
  await ouvrirMetronome(page);
  await panneau(page).locator("[data-entr-entete]").click();
  await panneau(page).getByRole("switch", { name: /^S'arrêter après \d+ minutes$/ }).click();
  await panneau(page).locator("[data-panneau-marche]").click();
  await expect(bande(page).locator("[data-actif]")).toHaveCount(1);
  await page.clock.fastForward(125_000);
  const champ = panneau(page).locator('[data-entr-champ="minutes"]');
  await champ.click();
  await champ.fill("1");
  await page.clock.runFor(2_000);
  await expect(bande(page).locator("[data-actif]"), "« 1 » n'est qu'un début de saisie").toHaveCount(1);
  await champ.fill("15");
  await champ.press("Enter");
  await page.clock.runFor(2_000);
  await expect(bande(page).locator("[data-actif]")).toHaveCount(1);
  await expect(panneau(page).getByRole("switch", { name: "S'arrêter après 15 minutes" })).toBeVisible();
});

test("n° 251 : « Tous les chants » : un ajout qui échoue le dit", async ({ page }) => {
  await page.route("**/api/song/lumiere-du-monde", (r) => r.fulfill({ status: 500, body: "{}" }));
  await ouvrir(page);
  await toucherChant(page, "lumiere-du-monde", "lum");
  await expect(page.locator("[data-avis-chant]")).toContainText("Ce chant n'a pas pu s'ouvrir", { timeout: 15_000 });
});

test("n° 252 : un chant de la setlist qui n'avait pas chargé s'ouvre une fois le réseau revenu", async ({ page }) => {
  let panne = true;
  await page.route("**/api/song/abba-pere", (r) => (panne ? r.fulfill({ status: 500, body: "{}" }) : r.continue()));
  await ouvrir(page, { entrer: false });
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await page.locator("[data-chants-manquants]").getByRole("button", { name: "Continuer quand même" }).click();
  await attendreMiseEnPage(page);
  panne = false;
  await toucherChant(page, "abba-pere", "abba");
  await expect(barre(page)).toContainText("Abba", { timeout: 15_000 });
});

test("n° 253 : une réponse tardive ne ramène pas sur un chant qu'on ne veut plus", async ({ page }) => {
  const libre = await retenir(page, "lumiere-du-monde");
  await ouvrir(page);
  await toucherChant(page, "lumiere-du-monde", "lum");
  await toucherChant(page, "abba-pere", "abba");
  await expect(barre(page)).toContainText("Abba");
  libre();
  await page.waitForTimeout(2_000);
  await attendreMiseEnPage(page);
  await expect(barre(page)).toContainText("Abba");
  await expect(barre(page)).not.toContainText("Lumière du monde");
});

test("n° 253 : l'échec d'un premier chant n'empêche pas d'aller au second", async ({ page }) => {
  const libreA = await retenir(page, "lumiere-du-monde", 500);
  const libreB = await retenir(page, "avec-nous");
  await ouvrir(page);
  await toucherChant(page, "lumiere-du-monde", "lum");
  await toucherChant(page, "avec-nous", "avec nous");
  libreA();
  await expect(page.locator("[data-avis-chant]")).not.toBeEmpty();
  libreB();
  await expect(barre(page)).toContainText("Avec nous", { timeout: 15_000 });
});

test("n° 254 : « Marche » sans son ni bande allume la bande", async ({ page }) => {
  await ouvrir(page, { init: { "perf-metronome": "0" } });
  await ouvrirMetronome(page);
  await expect(bande(page)).toHaveCount(0);
  await panneau(page).locator("[data-panneau-marche]").click();
  await expect(bande(page).locator("[data-actif]")).toHaveCount(1);
});

test("n° 336 et 339 : la page reprend la tonalité et la taille choisies dans le mode louange", async ({ page }) => {
  await ouvrir(page, { items: [item("abba-pere", 1)] });
  await onStage(page, '[data-testid="armure"]').or(barre(page).getByTestId("armure")).first().click();
  await page.getByTestId("fenetre-armure").getByRole("radio", { name: /^E(?![♭♯m])/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("fenetre-armure")).toHaveCount(0);
  const marge = await ouvrirOptions(page);
  for (let i = 0; i < 3; i++) await marge.getByRole("button", { name: "Agrandir le texte" }).click();
  await expect.poll(() => lire(page, "perf-font-scale")).toBe("1.3");
  await quitter(page);
  const vue = page.getByTestId("armure").first();
  if (!(await vue.isVisible())) await page.getByRole("button", { name: /^Partitions/ }).or(page.getByRole("tab", { name: /^Partitions/ })).or(page.getByRole("radio", { name: /^Partitions/ })).first().click();
  await expect(vue).toContainText("E");
  await page.getByRole("button", { name: "Affichage", exact: true }).first().click();
  await expect(page.locator('[data-testid="marge-affichage"][data-mode="page"]')).toContainText("130");
});

test("n° 337 : « Continuer quand même » pendant un nouvel essai garde le mode louange ouvert", async ({ page }) => {
  let retenu = false;
  let libre = () => {};
  const attente = new Promise<void>((f) => { libre = f; });
  await page.route("**/api/song/abba-pere", async (r) => { if (retenu) await attente; await r.fulfill({ status: 500, body: "{}" }); });
  await ouvrir(page, { entrer: false });
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  const bandeau = page.locator("[data-chants-manquants]");
  await expect(bandeau).toBeVisible();
  retenu = true;
  await bandeau.getByRole("button", { name: "Réessayer" }).click();
  await bandeau.getByRole("button", { name: "Continuer quand même" }).click();
  await attendreMiseEnPage(page);
  libre();
  await page.waitForTimeout(1_500);
  await quitter(page);
  await expect(bandeau, "l'essai dépassé ne ramène pas le bandeau").toHaveCount(0);
});

test("n° 338 : quitter la page pendant la préparation ne laisse ni plein écran ni retour en trop", async ({ page }) => {
  const libre = await retenir(page, "abba-pere");
  await ouvrir(page, { entrer: false });
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await page.getByRole("link", { name: /Setlists/ }).first().click();
  await expect(page).toHaveURL(/\/setlists\/?$/);
  const pas = await page.evaluate(() => history.length);
  libre();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => history.length)).toBe(pas);
});

test("n° 340 : un batteur qui lit « Tout le chant » garde ses accords éteints", async ({ page }) => {
  const init = { "perf-role-migre": "uid-autre", [`perf-role-preset-${MOI.uid}`]: "batteur", [`partition-layout-${MOI.uid}`]: "played", "partition-layout": "played" };
  await ouvrir(page, { items: [item("abba-pere", 1)], init });
  const accords = (m: Awaited<ReturnType<typeof ouvrirOptions>>) => m.getByRole("switch", { name: "Accords", exact: true });
  const m = await ouvrirOptions(page);
  await expect(accords(m)).toHaveAttribute("aria-checked", "true");
  await accords(m).click();
  await expect(accords(m)).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await entrer(page);
  await expect(accords(await ouvrirOptions(page))).toHaveAttribute("aria-checked", "false");
});

test("n° 350 : un chant touché deux fois pendant le chargement n'est ajouté qu'une fois", async ({ page }) => {
  const libre = await retenir(page, "lumiere-du-monde");
  await ouvrir(page);
  await toucherChant(page, "lumiere-du-monde", "lum");
  await toucherChant(page, "lumiere-du-monde", "lum");
  libre();
  await expect(barre(page)).toContainText("Lumière du monde", { timeout: 15_000 });
  await page.waitForTimeout(500);
  const d = await ouvrirMenu(page, "setlist");
  await d.locator('[role=tab][data-onglet="setlist"]').click();
  await expect(d.locator("ol > li")).toHaveCount(3);
});

test("n° 351 : retoucher la bande des temps ferme le panneau Métronome", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 768, "au téléphone, le fond de la feuille couvre la bande");
  await ouvrir(page, { init: { "perf-metronome": "1" } });
  await bande(page).locator("[data-bande-ouvrir]").click();
  await expect(panneau(page)).toBeVisible();
  await page.waitForTimeout(400);
  await bande(page).locator("[data-bande-ouvrir]").click({ position: { x: 12, y: 18 } }); // à côté du panneau
  await page.waitForTimeout(600);
  await expect(panneau(page)).toHaveCount(0);
});

test("n° 352 : Espace sur le curseur de page tourne la page sans lancer le métronome", async ({ page }) => {
  await ouvrir(page, { init: { "perf-metronome": "1" } });
  const curseur = page.locator("[data-performance-mode] [data-curseur-page] :is(input, [role=slider])").first();
  await page.keyboard.press("Tab");
  await curseur.focus();
  await page.keyboard.press("Space");
  await compteur(page).toMatch(/^2 \//);
  await page.waitForTimeout(400);
  await expect(bande(page).locator("[data-actif]")).toHaveCount(0);
});

test("n° 353 : index A–Z : le premier chant de la lettre se voit sous les onglets", async ({ page }) => {
  await ouvrir(page);
  const d = await ouvrirChants(page);
  await d.locator("[data-index-tlc] button", { hasText: /^M$/ }).click();
  await page.waitForTimeout(800);
  // Les chants chinois se rangent par leur pinyin : « Mǎn » vient avant « Ma passion ».
  const vu = await d.locator('[data-chant-slug="满有能力"]').evaluate((el) => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.left + 40, b.top + 8));
  });
  expect(vu).toBe(true);
});

test("n° 354 : « Sans » 简谱 s'applique à un chant déjà ajouté", async ({ page }) => {
  await ouvrir(page);
  await toucherChant(page, "你的同在", "你的");
  await expect(onStage(page, "[data-jianpu-page]").first()).toBeVisible({ timeout: 15_000 });
  const d = await ouvrirChants(page);
  await d.locator("[data-jianpu-ajout=sans]").click();
  await d.locator("input[data-recherche-chants]").fill("你的");
  await d.locator('[data-chant-slug="你的同在"]').click();
  await expect(onStage(page, "[data-jianpu-page]")).toHaveCount(0, { timeout: 15_000 });
  await expect(barre(page)).toContainText("你的同在");
});

test("n° 355 : en 6/8, la subdivision n'est pas offerte ; en 4/4 elle l'est", async ({ page }) => {
  await ouvrir(page, { items: [item("十字架", 1)], init: { "jianpu-sheet-pref": "never" } });
  await ouvrirMetronome(page);
  await expect(panneau(page)).toContainText("6/8");
  await expect(panneau(page).locator("[data-panneau-subdivisions]")).toHaveCount(0);
  await page.goto("about:blank");
  await ouvrir(page, { items: [item("a-jamais-tu-es-saint", 1)] });
  await ouvrirMetronome(page);
  await expect(panneau(page).locator("[data-panneau-subdivisions]")).toBeVisible();
});

test("n° 356 : bouger la luminosité garde un gris gris", async ({ page }) => {
  await ouvrir(page);
  const m = await ouvrirOptions(page);
  const choix = m.locator("[aria-labelledby=perf-couleur-icones]");
  await choix.getByRole("radio", { name: "Autre couleur" }).click();
  await m.getByRole("slider", { name: "Luminosité" }).fill("60");
  const hex = await expect.poll(() => lire(page, `perf-couleur-icones-${MOI.uid}`)).toMatch(/^#/).then(() => lire(page, `perf-couleur-icones-${MOI.uid}`));
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex!.slice(i, i + 2), 16));
  expect(Math.max(r, g, b) - Math.min(r, g, b), `${hex} est presque sans couleur`).toBeLessThan(40);
});

const equipe = (page: Page) => page.getByTestId("fenetre-armure").getByRole("button", { name: "Changer pour toute l'équipe" });
const armure = (page: Page) => barre(page).getByTestId("armure").or(onStage(page, '[data-testid="armure"]')).first();

test("n° 358 : « Changer pour toute l'équipe » change le passage qu'on lit, pas le premier", async ({ page }) => {
  const db = await ouvrir(page, { items: [item("abba-pere", 1, "A"), item("avec-nous", 2), item("abba-pere", 3, "G")] });
  await page.keyboard.press("End");
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
  await expect(barre(page)).toContainText("Abba");
  await armure(page).click();
  await page.getByTestId("fenetre-armure").getByRole("radio", { name: /^E(?![♭♯m])/ }).click();
  await equipe(page).click();
  await expect.poll(() => (db.doc(`setlists/${SL}`)!.items as Item[]).map((i) => i.keyOverride)).toEqual(["A", null, "E"]);
});

test("n° 359 : sur un chant ajouté, « Changer pour toute l'équipe » n'est pas offert", async ({ page }) => {
  await ouvrir(page);
  await toucherChant(page, "lumiere-du-monde", "lum");
  await expect(barre(page)).toContainText("Lumière du monde", { timeout: 15_000 });
  await armure(page).click();
  await page.getByTestId("fenetre-armure").getByRole("radio").nth(3).click();
  await page.waitForTimeout(300);
  await expect(equipe(page)).toHaveCount(0);
});

test("n° 361 : un rôle choisi à la main après la pastille ferme la pastille", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-09T10:00:00"));
  const feuille = [["DATE"], ["09/11", "Présidence", "", "", "", "", NOM]].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  await ouvrir(page, { date: "2026-11-09", feuille, init: { "perf-role-migre": "uid-autre", [`perf-role-preset-${MOI.uid}`]: "pianiste" } });
  const pastille = page.locator("[data-pastille-planning]");
  await pastille.locator("[data-pastille-accepter]").click();
  await expect.poll(() => lire(page, `perf-role-preset-${MOI.uid}`)).toBe("batteur");
  const m = await ouvrirJeJoue(page);
  await m.getByRole("button", { name: /^Guitariste/ }).click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  // Sans attendre : la pastille part seule au bout de 6 s.
  expect(await pastille.locator("[data-pastille-annuler]").count()).toBe(0);
  expect(await lire(page, `perf-role-preset-${MOI.uid}`)).toBe("guitariste");
});

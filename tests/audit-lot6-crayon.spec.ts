import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, basculerAnnoter, fermerBarre, lireCompteur, onStage, ouvrirJeJoue, ouvrirMenu } from "./helpers/louange";
import { montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : le Crayon, n° 244 à 249, 255 à 260, 341 à 349
// et 360. Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-crayon", email: "lot6-crayon@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("guitare") };
const AUTRE = { uid: "uid-lot6-autre", nom: "Fulbert N." };
const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const SL = "lot6-crayon";
const PARTITIONS = /firestore\.googleapis\.com.*partitions/;
const MIENNE = (slug = "abba-pere") => `partitions/${MOI.uid}__${slug}`;
const item = (songSlug: string, position: number) => ({ songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const setlist = (slugs: string[]) => ({ title: "Culte du crayon", leader: "Présidence", category: "Culte Francophone", date: "2099-05-03", language: "fr", notes: "", ownerId: MOI.uid, isPrivate: false, items: slugs.map((s, i) => item(s, i + 1)) });
const partition = (plus: Record<string, unknown> = {}) => ({ slug: "abba-pere", ownerUid: MOI.uid, ownerName: "Odile V.", base: ABBA, content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2098-01-01"), ...plus });
const trait = (section: string, ligne: number, couleur = "#dc2626") => ({ ancre: { section, ligne, car: 0 }, outil: "pen", couleur, epaisseur: 0.1, points: [[0, -0.3], [2, -0.3]] });
type Lu = { ancre: { section: string; ligne: number; car: number }; outil: string; texte?: string; points: number[][] };
const traits = (db: FakeDb, slug = "abba-pere") => (db.doc(MIENNE(slug))?.traits as Lu[] | undefined) ?? [];

async function ouvrir(page: Page, o: { slugs?: string[]; docs?: Record<string, Record<string, unknown>>; init?: Record<string, string> } = {}) {
  await page.addInitScript((init) => {
    if (sessionStorage.getItem("pw-init")) return;
    sessionStorage.setItem("pw-init", "1");
    for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
  }, { "perf-role-preset": "pianiste", "accords-aide-vue": "1", "perf-theme": "light", ...o.init });
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, MOI, { [`setlists/${SL}`]: setlist(o.slugs ?? ["abba-pere"]), ...o.docs }, `/setlists/${SL}`);
  await entrer(page);
  return db;
}
async function entrer(page: Page) {
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
}
const barres = (page: Page) => page.locator('[data-performance-mode] [data-crayon-barre="haut"], [data-performance-mode] [data-crayon-barre-bas]');
const bouton = (page: Page, nom: string | RegExp) => barres(page).getByRole("button", { name: nom, exact: true });
const gomme = (page: Page) => page.getByRole("button", { name: /^Gomme/ });
const pageLue = (page: Page) => page.locator("[data-performance-mode]").getAttribute("data-cle-page");
const boites = (page: Page) => page.evaluate(() => [...document.querySelectorAll("[data-performance-mode] canvas[data-strokes-boites]")].flatMap((c) => JSON.parse(c.getAttribute("data-strokes-boites")!) as number[][]));

type Genre = "pointerdown" | "pointermove" | "pointerup" | "pointercancel";
/** Un doigt ou un stylet, envoyé à ce qui est sous le point. */
const pointeur = (page: Page, sorte: "touch" | "pen", id: number, type: Genre, x: number, y: number) =>
  page.evaluate(([s, i, t, px, py]) => {
    document.elementFromPoint(px as number, py as number)?.dispatchEvent(new PointerEvent(t as string, {
      pointerType: s as string, pointerId: i as number, isPrimary: true, button: 0, buttons: t === "pointerup" ? 0 : 1, clientX: px as number, clientY: py as number, bubbles: true, cancelable: true,
    }));
  }, [sorte, id, type, x, y] as const);
/** La `n`-ième ligne de texte de la page. */
async function ligne(page: Page, n = 0) {
  const b = (await onStage(page, "[data-trait-section]").nth(n).boundingBox())!;
  return { x: b.x + b.width * 0.3, y: b.y + b.height / 2 };
}
async function tracer(page: Page, n = 0) {
  const { x, y } = await ligne(page, n);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 2, { steps: 5 });
  await page.mouse.move(x + 80, y, { steps: 5 });
  await page.mouse.up();
}
async function traitStylet(page: Page, x: number, y: number) {
  await pointeur(page, "pen", 7, "pointerdown", x, y);
  for (let i = 1; i <= 8; i++) await pointeur(page, "pen", 7, "pointermove", x + i * 8, y + (i % 2));
  await pointeur(page, "pen", 7, "pointerup", x + 64, y);
}
/** Le délai de regroupement des écritures est passé (800 ms). */
const laisserEcrire = (page: Page) => page.waitForTimeout(1_300);
const signe = async (page: Page, cle: string) => {
  await bouton(page, "Texte, tampons et formes").click();
  await page.locator(`[data-menu-annotation] [data-signe="${cle}"]`).click();
};

test("n° 244 : la gomme n'est plus prise quand on rouvre le Crayon", async ({ page }) => {
  const db = await ouvrir(page);
  await basculerAnnoter(page);
  await tracer(page);
  await expect.poll(() => traits(db).length).toBe(1);
  await gomme(page).click();
  await bouton(page, "Terminé").click();
  const { x, y } = await ligne(page);
  await traitStylet(page, x, y);
  await laisserEcrire(page);
  expect(traits(db), "le premier trait est là, et le nouveau").toHaveLength(2);
});

test("n° 246 : une main posée avant le stylet n'empêche pas d'écrire", async ({ page }) => {
  const db = await ouvrir(page, { init: { "annot-doigt-libre": "1" } });
  await basculerAnnoter(page);
  const { x, y } = await ligne(page);
  await pointeur(page, "touch", 9, "pointerdown", x + 60, y + 200);
  await traitStylet(page, x, y);
  await pointeur(page, "touch", 9, "pointerup", x + 60, y + 200);
  await expect.poll(() => traits(db).length).toBe(1);
});

test("n° 247 : pincer avec la gomme prise n'efface rien ; un toucher efface toujours", async ({ page }) => {
  const db = await ouvrir(page);
  await basculerAnnoter(page);
  await tracer(page);
  await expect.poll(() => traits(db).length).toBe(1);
  await gomme(page).click();
  const { x, y } = await ligne(page);
  await pointeur(page, "touch", 9, "pointerdown", x + 40, y + 2);
  await pointeur(page, "touch", 10, "pointerdown", x + 40, y + 150);
  await pointeur(page, "touch", 10, "pointerup", x + 40, y + 150);
  await pointeur(page, "touch", 9, "pointerup", x + 40, y + 2);
  await laisserEcrire(page);
  expect(traits(db)).toHaveLength(1);
  await pointeur(page, "touch", 9, "pointerdown", x + 40, y + 2);
  await pointeur(page, "touch", 9, "pointerup", x + 40, y + 2);
  await expect.poll(() => traits(db).length).toBe(0);
});

test("n° 341 : corriger le texte d'une note ramenée de la marge ne la déplace pas pour de bon", async ({ page }) => {
  // Écrite très à droite du texte : hors de l'écran ici, l'app la ramène le temps de l'affichage.
  const note = { ancre: { section: "verse-2", ligne: 0, car: 0 }, outil: "text", texte: "Doux", points: [[90, 0]], taille: 1, couleur: "#111827" };
  const db = await ouvrir(page, { docs: { [MIENNE()]: partition({ traits: [note] }) } });
  await expect.poll(async () => (await boites(page)).length).toBeGreaterThan(0);
  const [[x0, y0, x1, y1]] = await boites(page);
  await basculerAnnoter(page);
  await signe(page, "texte");
  await page.mouse.click((x0 + x1) / 2, (y0 + y1) / 2);
  await expect(page.getByLabel("Texte à poser")).toHaveValue("Doux");
  await page.getByLabel("Texte à poser").fill("Doux !");
  await page.getByLabel("Texte à poser").press("Enter");
  await expect.poll(() => traits(db)[0]?.texte).toBe("Doux !");
  expect(traits(db)[0]).toMatchObject({ ancre: note.ancre, points: note.points.flat() });
});

test("n° 342 : tourner l'écran pendant la correction d'un texte garde la correction", async ({ page }) => {
  const db = await ouvrir(page);
  await basculerAnnoter(page);
  await signe(page, "texte");
  const { x, y } = await ligne(page);
  await page.mouse.click(x, y);
  await page.getByLabel("Texte à poser").fill("Doux");
  await page.getByLabel("Texte à poser").press("Enter");
  await expect.poll(() => traits(db).length).toBe(1);
  await page.mouse.click(x + 3, y);
  await page.getByLabel("Texte à poser").fill("Doux puis fort");
  const v = page.viewportSize()!;
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); // une fenêtre en plein écran ne se redimensionne pas
  await page.setViewportSize({ width: v.height, height: v.width });
  await page.waitForTimeout(600);
  await page.getByLabel("Texte à poser").press("Enter");
  await expect.poll(() => traits(db).map((tr) => tr.texte)).toEqual(["Doux puis fort"]);
});

test("n° 343 : tourner la page à la pédale pendant un trait abandonne le trait", async ({ page }) => {
  const db = await ouvrir(page, { init: { "perf-font-scale": "1.5" } });
  await basculerAnnoter(page);
  const cle = await pageLue(page);
  const { x, y } = await ligne(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 4, { steps: 5 });
  await page.keyboard.press("PageDown");
  await expect.poll(() => pageLue(page)).not.toBe(cle);
  await page.mouse.move(x + 80, y, { steps: 5 });
  await page.mouse.up();
  await laisserEcrire(page);
  expect(traits(db)).toHaveLength(0);
});

test("n° 344 : toucher la page pour fermer un menu du Crayon ne trace rien", async ({ page }) => {
  const db = await ouvrir(page);
  await basculerAnnoter(page);
  await bouton(page, "Plus").click();
  await expect(page.getByRole("switch", { name: "Le doigt ne dessine pas" })).toBeVisible();
  // Une ligne de paroles que le menu ne couvre pas : un point y serait accroché, donc enregistré.
  const point = await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-performance-mode] [data-trait-section]:not([aria-hidden=true] *)")) {
      const b = el.getBoundingClientRect();
      const [x, y] = [b.left + 20, b.top + b.height / 2];
      if (document.elementFromPoint(x, y)?.tagName === "CANVAS") return { x, y };
    }
    return null;
  });
  await page.mouse.click(point!.x, point!.y);
  await expect(page.getByRole("switch", { name: "Le doigt ne dessine pas" })).toHaveCount(0);
  await laisserEcrire(page);
  expect(traits(db)).toHaveLength(0);
  await tracer(page); // le toucher d'après trace
  await expect.poll(() => traits(db).length).toBe(1);
});

test("n° 347 : un geste repris par le système n'est pas enregistré", async ({ page }) => {
  const db = await ouvrir(page);
  await basculerAnnoter(page);
  const { x, y } = await ligne(page);
  await pointeur(page, "touch", 9, "pointerdown", x, y);
  for (let i = 1; i < 6; i++) await pointeur(page, "touch", 9, "pointermove", x + i * 10, y);
  await pointeur(page, "touch", 9, "pointercancel", x + 50, y);
  await laisserEcrire(page);
  expect(traits(db)).toHaveLength(0);
});

test("n° 345 : Crayon ouvert, un chant ajouté se dit indisponible, pas « Chargement… »", async ({ page }) => {
  const db = await ouvrir(page, { init: { "perf-font-scale": "1.5" } });
  const d = await ouvrirMenu(page, "setlist");
  await d.locator('[role=tab][data-onglet="chants"]').click();
  await d.locator("input[data-recherche-chants]").fill("lum");
  await d.locator('[data-chant-slug="lumiere-du-monde"]').click();
  await expect(page.locator("[data-performance-mode] [data-barre-haut]")).toContainText("Lumière du monde", { timeout: 15_000 });
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("[data-performance-mode] [data-barre-haut]")).toContainText("Abba");
  await basculerAnnoter(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-etat-traits]")).toHaveAttribute("data-etat-traits", "indisponible");
  // Le message ne pousse pas la sortie hors de l'écran (tablette debout) et n'est pas coupé.
  const fin = (await bouton(page, "Terminé").boundingBox())!;
  expect(fin.x + fin.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(await page.locator("[data-etat-traits]").evaluate((e) => e.scrollWidth <= e.clientWidth && e.clientHeight < 44)).toBe(true);
  const { x, y } = await ligne(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 5 });
  await page.mouse.up();
  await laisserEcrire(page);
  expect(traits(db), "rien ne se trace, rien ne s'écrit").toHaveLength(0);
});

test("n° 360 : fenêtre « Tout effacer » ouverte, la pédale et Espace ne tournent pas la page", async ({ page }) => {
  await ouvrir(page, { init: { "perf-font-scale": "1.5" } });
  await basculerAnnoter(page);
  await tracer(page);
  await bouton(page, "Plus").click();
  await page.getByRole("button", { name: /^Tout effacer/ }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  const cle = await pageLue(page);
  await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(400);
  expect(await pageLue(page)).toBe(cle);
});

test("n° 260 : un doigt posé juste avant le stylet ne referme pas le Crayon", async ({ page }) => {
  const db = await ouvrir(page);
  const { x, y } = await ligne(page);
  // Le Crayon n'est offert qu'une fois ma partition lue.
  await basculerAnnoter(page);
  await basculerAnnoter(page);
  await pointeur(page, "touch", 9, "pointerdown", x + 60, y + 150);
  await page.waitForTimeout(150);
  await pointeur(page, "pen", 7, "pointerdown", x, y);
  for (let i = 1; i <= 4; i++) await pointeur(page, "pen", 7, "pointermove", x + i * 8, y);
  await page.waitForTimeout(700);
  for (let i = 5; i <= 8; i++) await pointeur(page, "pen", 7, "pointermove", x + i * 8, y);
  await pointeur(page, "pen", 7, "pointerup", x + 64, y);
  await expect(barres(page).first()).toBeVisible();
  await expect.poll(() => traits(db).length).toBe(1);
});

test("n° 256 : barre cachée, le trait au stylet reste sur la ligne visée", async ({ page }) => {
  const db = await ouvrir(page, { init: { "perf-font-scale": "1.5", "perf-two-columns": "0" } });
  await basculerAnnoter(page);
  await basculerAnnoter(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => lireCompteur(page)).toMatch(/^2 \//);
  await fermerBarre(page);
  await page.waitForTimeout(400);
  const cible = onStage(page, "[data-trait-section]").nth(1);
  const vise = [await cible.getAttribute("data-trait-section"), Number(await cible.getAttribute("data-trait-ligne"))];
  const b = (await cible.boundingBox())!;
  await traitStylet(page, b.x + 20, b.y + b.height / 2);
  await expect.poll(() => traits(db).length).toBe(1);
  expect([traits(db)[0].ancre.section, traits(db)[0].ancre.ligne]).toEqual(vise);
});

test("n° 257 : demi-page, le stylet posé en haut annote le texte qu'on y voyait", async ({ page }) => {
  const db = await ouvrir(page, { slugs: ["avec-nous", "abba-pere"], init: { "perf-demi-page": "1", "perf-two-columns": "0" } });
  await basculerAnnoter(page);
  await basculerAnnoter(page);
  await page.keyboard.press("ArrowRight");
  const haut = page.locator("[data-performance-mode] [data-demi-haut]").first();
  await expect(haut).toBeVisible();
  await page.waitForTimeout(400);
  const cible = haut.locator("[data-trait-section]").first();
  const vise = [await cible.getAttribute("data-trait-slug"), await cible.getAttribute("data-trait-section")];
  const b = (await cible.boundingBox())!;
  const avant = await lireCompteur(page);
  await traitStylet(page, b.x + 20, b.y + b.height / 2);
  await expect.poll(async () => await lireCompteur(page)).not.toBe(avant);
  await expect.poll(() => [...traits(db, "abba-pere"), ...traits(db, "avec-nous")].length).toBe(1);
  expect(traits(db, vise[0]!)[0]?.ancre.section).toBe(vise[1]);
});

test("n° 258 : sur le site, un enregistrement refusé se dit devant le lecteur", async ({ page }) => {
  await ouvrir(page);
  await basculerAnnoter(page);
  await page.route(/firestore\.googleapis\.com.*(:commit|partitions)/, (r) => (r.request().method() === "GET" ? r.fallback() : r.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"status":"PERMISSION_DENIED"}}' })));
  await tracer(page);
  const message = page.getByText(/Échec de l'enregistrement|n'ont pas pu être|pas été enregistr/).first();
  await expect(message).toBeVisible({ timeout: 15_000 });
  expect(await message.evaluate((el) => { const b = el.getBoundingClientRect(); const dessus = document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2)[0]; return el.contains(dessus) || !!dessus?.contains(el); }), "devant, pas derrière").toBe(true);
});

const ancienneNote = (w: number, h: number) => ({ strokes: JSON.stringify({ w, h, strokes: [{ tool: "pen", size: 3.5, color: "#dc2626", points: [[w * 0.3, h * 0.4], [w * 0.6, h * 0.4]] }] }), updatedAt: new Date() });
const RECOPIER = "Recopier mes anciennes annotations dans ma partition";

test("n° 255 : une ancienne annotation que deux chants se partagent : on prévient, et l'original reste", async ({ page }) => {
  const slugs = ["aupres-de-dieu", "chaine-d-amour"];
  const init = { "perf-two-columns": "0", "perf-font-scale": "0.7" };
  // Chaque chant tient sur une page : à 720 px de haut, les deux se coupaient à des endroits différents.
  if (page.viewportSize()!.height < 800) await page.setViewportSize({ width: page.viewportSize()!.width, height: 900 });
  const db = await ouvrir(page, { slugs, init });
  const premiere = (await pageLue(page))!;
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-performance-mode] [data-barre-haut]")).toContainText("Chaîne");
  const cle1 = (await pageLue(page))!;
  // « v2 » dit seulement que la page est coupée (petit écran).
  expect(cle1.replace(/v2$/, ""), "les deux chants ont les mêmes sections, donc la même clé").toBe(premiere.replace(/v2$/, ""));
  const v = await page.evaluate(() => [innerWidth, innerHeight]);
  const ancien = `annotations/${MOI.uid}__${SL}__${cle1}`;
  db.set(ancien, ancienneNote(v[0], v[1]));
  await page.reload();
  await entrer(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-performance-mode] [data-barre-haut]")).toContainText("Chaîne");
  const recopier = async () => { const m = await ouvrirJeJoue(page); await m.getByRole("button", { name: RECOPIER }).click(); };
  await recopier();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText("Un autre chant de cette setlist a les mêmes sections");
  await question.getByRole("button", { name: "Annuler" }).click();
  await laisserEcrire(page);
  expect(traits(db, "chaine-d-amour")).toHaveLength(0);
  await recopier();
  await question.getByRole("button", { name: "Recopier", exact: true }).click();
  await expect.poll(() => traits(db, "chaine-d-amour").length).toBe(1);
  await laisserEcrire(page);
  expect(db.doc(ancien), "l'original n'est pas supprimé").toBeTruthy();
});

test("n° 346 : tourner la page pendant « Recopier » laisse voir les annotations de l'autre page", async ({ page }) => {
  const init = { "perf-font-scale": "1.5", "perf-two-columns": "0" };
  const db = await ouvrir(page, { init });
  const v = await page.evaluate(() => [innerWidth, innerHeight]);
  const cles = [(await pageLue(page))!];
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => pageLue(page)).not.toBe(cles[0]);
  cles.push((await pageLue(page))!);
  for (const c of cles) db.set(`annotations/${MOI.uid}__${SL}__${c}`, ancienneNote(v[0], v[1]));
  await page.reload();
  await entrer(page);
  await expect.poll(async () => (await boites(page)).length).toBeGreaterThan(0);
  let libre = () => {};
  const attente = new Promise<void>((f) => { libre = f; });
  await page.route(PARTITIONS, async (r) => { if (r.request().method() !== "GET") await attente; await r.fallback(); });
  await page.route(/:commit/, async (r) => { await attente; await r.fallback(); });
  const m = await ouvrirJeJoue(page);
  await m.getByRole("button", { name: RECOPIER }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => pageLue(page)).toBe(cles[1]);
  await expect.poll(async () => (await boites(page)).length).toBeGreaterThan(0);
  libre();
  await expect.poll(() => traits(db).length).toBe(1);
  await page.waitForTimeout(500);
  const m2 = await ouvrirJeJoue(page);
  await expect(m2.getByRole("button", { name: RECOPIER }), "celles de la page 2 sont encore là").toBeVisible();
});

test.describe("dans l'app", () => {
  const app = async (page: Page, docs: Record<string, Record<string, unknown>> = {}) => {
    await page.addInitScript(() => { localStorage.setItem("perf-retouche-aide-vue", "1"); localStorage.setItem("accords-aide-vue", "1"); });
    return ouvrirApp(page, MOI, { [`setlists/${SL}`]: setlist(["abba-pere"]), ...docs }, `/musiciens/setlists/${SL}?chant=1`);
  };
  const crayon = async (page: Page) => {
    const annoter = page.locator('[data-ilot-bouton="annoter"]');
    if (await annoter.count()) await annoter.click();
    else { await page.locator('[data-ilot-bouton="outils"]').click(); await page.locator('[data-outil="annoter"]').click(); }
    await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
  };
  const bascule = (page: Page) => page.locator("[data-retouche-bascule] button");
  const feuille = (page: Page) => page.locator("[data-vaul-drawer][role=dialog]");

  test("n° 245 : supprimer une ligne garde chaque trait sur sa ligne", async ({ page }) => {
    // « Abba Père » : le trait est sur la 2e ligne du couplet ; la 1re s'en va.
    const db = await app(page, { [MIENNE()]: partition({ traits: [trait("verse-2", 1), trait("chorus-3", 0, "#2563eb")] }) });
    await crayon(page);
    await bascule(page).click();
    await onStage(page, '[data-section-uids~="verse-2-1"] [data-ligne-crayon]').first().click();
    await feuille(page).getByRole("button", { name: "Supprimer la ligne" }).click();
    await feuille(page).locator("[data-confirmation-suppression]").getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(feuille(page)).toBeHidden();
    await expect.poll(() => db.doc(MIENNE())?.content).toBeTruthy();
    expect(traits(db).map((tr) => [tr.ancre.section, tr.ancre.ligne])).toEqual([["verse-2", 0], ["chorus-3", 0]]);
  });

  test("n° 245, relecture : après une ligne supprimée, « Annuler » ne remet pas les traits sur les anciennes lignes", async ({ page }) => {
    const db = await app(page, { [MIENNE()]: partition({ traits: [trait("verse-2", 1)] }) });
    await crayon(page);
    await tracer(page);
    await expect.poll(() => traits(db).length).toBe(2);
    const annuler = page.locator("[data-crayon-barre]").getByRole("button", { name: "Annuler", exact: true }).first();
    await expect(annuler).toBeEnabled();
    await bascule(page).click();
    await onStage(page, '[data-section-uids~="verse-2-1"] [data-ligne-crayon]').first().click();
    await feuille(page).getByRole("button", { name: "Supprimer la ligne" }).click();
    await feuille(page).locator("[data-confirmation-suppression]").getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(feuille(page)).toBeHidden();
    await expect.poll(() => db.doc(MIENNE())?.content).toBeTruthy();
    await bascule(page).click();
    await expect(annuler).toBeDisabled();
    expect(traits(db)).toHaveLength(2);
    expect(traits(db)[0].ancre.ligne).toBe(0);
  });

  test("n° 348 et 349 : pendant la retouche, « Modifier les préréglages » ouvre le réglage et la loupe n'est pas offerte", async ({ page }) => {
    await app(page);
    await crayon(page);
    await bascule(page).click();
    await expect(page.locator("[data-outils-retouche]")).toBeVisible();
    await bouton(page, "Plus").click();
    await expect(page.getByRole("button", { name: "Modifier les préréglages" })).toBeVisible();
    await expect(page.locator("[data-loupe]")).toHaveCount(0);
    await page.getByRole("button", { name: "Modifier les préréglages" }).click();
    await expect(page.locator("[data-apercu-prereglage]")).toBeVisible();
  });

  test("n° 259 : « Annuler » après « Garder une copie » ne retire pas les traits copiés", async ({ page }) => {
    const db = await app(page, {
      [MIENNE()]: partition(),
      [`partitions/${AUTRE.uid}__abba-pere`]: partition({ ownerUid: AUTRE.uid, ownerName: AUTRE.nom, content: ABBA.replace("planait", "voguait"), traits: [trait("verse-2", 0), trait("verse-2", 1)], sharedWith: [MOI.uid], sharedTraits: true }),
      [`partitions/${MOI.uid}__choix`]: { choices: { "abba-pere": "mienne" }, partageTout: [] },
    });
    await crayon(page);
    await tracer(page);
    await expect.poll(() => traits(db).length).toBe(1);
    await bouton(page, "Terminé").click();
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="options"]').click();
    await page.locator('[data-options-affichage] [data-option="lecture"]').click();
    await page.getByRole("radio", { name: `Partition de ${AUTRE.nom}` }).click();
    await page.getByRole("button", { name: "Garder une copie" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Garder une copie", exact: true }).click();
    await expect.poll(() => traits(db).length).toBe(2);
    await page.keyboard.press("Escape");
    await crayon(page);
    await expect(bouton(page, "Annuler")).toBeDisabled();
    await page.keyboard.press("Control+z");
    await laisserEcrire(page);
    expect(traits(db)).toHaveLength(2);
  });
});

test("simulateur du 31/12, téléphone : « Enregistré » tient sur une ligne dans la barre du Crayon, rien ne déborde", async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 768, "téléphone");
  // Comme sur iPhone, sans l'API plein écran : la fenêtre ne changerait plus de largeur.
  await page.addInitScript(() => { Object.defineProperty(Element.prototype, "requestFullscreen", { configurable: true, value: undefined }); });
  await ouvrir(page);
  await basculerAnnoter(page);
  const etat = page.locator('[data-etat-traits="enregistre"]');
  for (const width of [375, 390, 402, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(etat).toBeVisible();
    await expect.poll(() => etat.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length; }), `${width} px`).toBe(1);
    expect(await page.locator("[data-crayon-barre-bas]").evaluate((b) => b.scrollWidth - b.clientWidth), `${width} px`).toBeLessThanOrEqual(0);
  }
});

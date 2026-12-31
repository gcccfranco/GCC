import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { onStage } from "./helpers/louange";
import { loadChords, toucherScan } from "./helpers/jianpu";
import { basculerMode } from "./helpers/menuSetlist";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirApp, ouvrirIdeesApp } from "./helpers/musiciens";
import { cheminDe, collectionLue, panne } from "./helpers/pannes";
import { ouvrirPartitions } from "./helpers/setlist";

// Corrections de l'audit, suite du lot 4 (docs/spec-corrections-audit-lot-4.md) : pavé d'accord, panneau d'un accord,
// idées d'harmonie, catalogue, cours, sons, écoute. Base simulée, noms fictifs.

const PIANO: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V.", ...musicien("piano") };
const ID = "setlist-suite-accords";
const item = (songSlug: string, over: Record<string, unknown> = {}) => ({
  songSlug, position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
});
const setlist = (i: Record<string, unknown>) => ({
  [`setlists/${ID}`]: { title: "Culte des accords", leader: "Présidence", category: "Culte Francophone", date: "2099-04-05", language: "mixed", notes: "", ownerId: PIANO.uid, isPrivate: false, items: [i] },
});
const poser = (page: Page, cles: Record<string, string>) =>
  page.addInitScript((c) => { for (const [k, v] of Object.entries(c)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { "accords-aide-vue": "1", "perf-retouche-aide-vue": "1", ...cles });

// ── Pavé d'accord : 237, 323, 324, 333 ──────────────────────────────────────

/** Ouvre le Crayon sur la première ligne du passage et rend la feuille de la ligne. */
async function ouvrirLigne(page: Page, i: Record<string, unknown>, passage: string) {
  await poser(page, { "jianpu-sheet-pref": "never" });
  const db = await ouvrirApp(page, PIANO, setlist(i), `/musiciens/setlists/${ID}?chant=1`);
  const vu = onStage(page, `[data-section-uids~="${passage}"]`);
  for (let k = 0; k < 12 && !(await vu.count()); k++) await page.keyboard.press("ArrowRight");
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else { await page.locator('[data-ilot-bouton="outils"]').click(); await page.locator('[data-outil="annoter"]').click(); }
  await page.locator("[data-retouche-bascule] button").click();
  return { db, ligne: (n: number) => onStage(page, `[data-section-uids~="${passage}"] [data-ligne-crayon]`).nth(n), feuille: page.locator("[data-vaul-drawer][role=dialog]") };
}
const partition = (slug: string) => `partitions/${PIANO.uid}__${slug}`;

test("324 · un accord changé dans une ligne transposée : les autres gardent l'écriture du chant", async ({ page }) => {
  // Joué en C, C#dim s'affiche G#dim ; relu depuis C, il revenait en Dbdim.
  const slug = "我能给你什么";
  const { db, ligne, feuille } = await ouvrirLigne(page, item(slug, { keyOverride: "C" }), "chorus-4-3");
  await ligne(0).click();
  await feuille.getByRole("button", { name: "Am7", exact: true }).first().click();
  await feuille.getByRole("button", { name: "m", exact: true }).click();
  await feuille.getByRole("button", { name: "Valider l'accord" }).click();
  await feuille.getByRole("button", { name: "Valider", exact: true }).click();
  await expect.poll(() => db.doc(partition(slug))?.content).toBeTruthy();
  const ecrit = JSON.stringify(db.doc(partition(slug))!.content);
  expect(ecrit).toContain("我[C#dim]所有[Dm]一切");
  expect(ecrit).not.toContain("Dbdim");
});

const SCAN = "到各山岭去传扬";
const CALQUE = loadChords()[SCAN];
async function ouvrirScan(page: Page, over: Record<string, unknown> = {}) {
  await poser(page, {});
  const db = await signInAs(page, PIANO, setlist(item(SCAN, { jianpuSheet: true, ...over })), `/setlists/${ID}`);
  await ouvrirPartitions(page);
  await page.locator('[data-jianpu-page="0"] img').first().waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>("[data-jianpu-page] img")].every((i) => i.complete && i.naturalWidth > 0));
  await basculerMode(page);
  await toucherScan(page, 90, 356, CALQUE.w, CALQUE.h);
  return { db, feuille: page.getByRole("dialog") };
}
const calqueEcrit = (db: { writes: { path: string; data: Record<string, unknown> }[] }) =>
  ((db.writes.filter((w) => w.path === `setlists/${ID}`).at(-1)?.data.items as Record<string, unknown>[] | undefined)?.[0].jianpuChords as { changed?: Record<string, string> } | undefined)?.changed;

test("333 · le pavé d'un scan 简谱 n'offre pas de « colonne vide »", async ({ page }) => {
  const { feuille } = await ouvrirScan(page);
  await expect(feuille.getByRole("button", { name: "Valider l'accord" })).toBeVisible();
  await expect(feuille.getByRole("button", { name: /colonne vide/ })).toHaveCount(0);
});

test("237 · un accord entre parenthèses les garde quand on change sa qualité", async ({ page }) => {
  const { db, feuille } = await ouvrirScan(page, { jianpuChords: { changed: { "0": "(G)" } } });
  await feuille.getByRole("button", { name: "m7", exact: true }).click();
  await expect(feuille.getByText("(Gm7)", { exact: true })).toBeVisible();
  await feuille.getByRole("button", { name: "Valider l'accord" }).click();
  await expect.poll(() => calqueEcrit(db)).toEqual({ "0": "(Gm7)" });
});

test("323 · un texte que le pavé ne sait pas lire reste tel quel tant qu'on ne choisit rien", async ({ page }) => {
  const source = readFileSync("content/songs/abba-pere.cho", "utf8").replace("Abba [D]Père, je", "Abba [N.C.]Père, je");
  expect(source).toContain("[N.C.]");
  const { ligne, feuille } = await ouvrirLigne(page, item("abba-pere", { contentOverride: source }), "chorus-3-2");
  await ligne(0).click();
  await feuille.getByRole("button", { name: "N.C.", exact: true }).click();
  const apercu = feuille.locator("span.text-2xl");
  await expect(apercu).toHaveText("N.C.");
  await feuille.getByRole("button", { name: "/ basse" }).click();
  await expect(apercu, "ouvrir la basse ne remplace rien").toHaveText("N.C.");
  await feuille.getByRole("button", { name: "m7", exact: true }).click();
  await expect(apercu).toHaveText("Cm7");
});

// ── Panneau d'un accord : 239, 240, 241, 242, 334 ───────────────────────────

test("239, 334 · catalogue : un pianiste seul lit le piano, même si l'appareil a gardé la guitare", async ({ page }) => {
  await poser(page, { "harmonie-instrument": "guitare" });
  await signInAs(page, PIANO, {}, "/harmonie/substitutions/2m7-pour-4");
  await expect(page.getByRole("heading", { name: "Au piano" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "À la guitare" })).toHaveCount(0);
});

test("240 · du dictionnaire d'accords au chant : la tonalité choisie revient", async ({ page }) => {
  await poser(page, {});
  await page.goto(`/songs/abba-pere?key=${encodeURIComponent(JSON.stringify("Bb"))}`);
  const premier = page.locator("[data-accord-touchable]").first();
  await expect(premier).toHaveText("Gm");
  await premier.click();
  await page.locator("[data-accord-panneau]").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/accords/);
  await page.locator('a[href^="/songs/abba-pere"]').first().click();
  await expect(page).toHaveURL(/\/songs\/abba-pere/);
  await expect(page.locator("[data-accord-touchable]").first()).toHaveText("Gm");
});

const CHIFFRES = (page: Page) => page.locator("[data-accord-panneau]");
test("241 · section modulée : le panneau chiffre l'accord dans la tonalité de la section", async ({ page }) => {
  // Le refrain monte de A à B : son 1 est B, pas le 2 de A.
  await poser(page, { "jianpu-sheet-pref": "never" });
  await signInAs(page, PIANO, setlist(item("abba-pere", { sectionKeys: { "chorus-3-2": "B" } })), `/setlists/${ID}`);
  await ouvrirPartitions(page);
  const un = page.locator('[data-section-uids~="chorus-3-2"] [data-accord-touchable]').filter({ hasText: /^B$/ }).first();
  await un.click();
  await expect(CHIFFRES(page).locator("[data-accord-nom]")).toHaveText("B");
  await expect(CHIFFRES(page)).toContainText("1 dans B");
});

test("334 · page Accords : l'instrument choisi pendant que le profil se lit reste choisi", async ({ page }) => {
  await poser(page, {});
  await signInAs(page, PIANO, {}, "/mes-services");
  let lacher = () => {};
  const attente = new Promise<void>((r) => { lacher = r; });
  let lus = 0;
  await page.route(/\/documents\/users\/u-odile(\?|$)/, async (route) => { await attente; lus++; await route.fallback(); });
  await page.goto("/accords");
  const guitare = page.getByRole("radio", { name: "Guitare" }).first();
  await page.getByRole("radio", { name: "Piano" }).first().click();
  await guitare.click();
  await expect(guitare).toBeChecked();
  lacher();
  await expect.poll(() => lus).toBeGreaterThan(0);
  await page.waitForTimeout(800); // l'effet du profil arrivé : c'est lui qui remettait le piano
  await expect(guitare).toBeChecked();
});

test("242, 332 · guitariste, capo 2 : « Écouter » joue le son réel, le capo se dit ; un accord d'« Ensuite » garde « Ici »", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __freq: number[] };
    w.__freq = [];
    const d = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { w.__freq.push(this.frequency.value); return d.apply(this, a as [number]); };
  });
  await page.route("**/audio/piano/*.mp3", (r) => r.abort()); // l'onde de secours : ses fréquences se lisent
  await poser(page, { "jianpu-sheet-pref": "never", "perf-role-preset": "guitariste", "perf-capos": JSON.stringify({ "a-jamais-tu-es-saint": 2 }), [`perf-idees-harmonie-${PIANO.uid}`]: "1" });
  await ouvrirApp(page, { ...PIANO, ...musicien("guitare") }, setlist(item("a-jamais-tu-es-saint", { keyOverride: "C#" })), `/musiciens/setlists/${ID}?chant=1`);
  // C#, capo 2 : on lit des formes de B ; G# se joue F#. Première ouverture : le capo attend l'instrument du compte ; avant, un F# réel est à l'écran.
  await expect(onStage(page, '[data-accord-touchable="B"]').first()).toBeVisible({ timeout: 20_000 });
  const accord = onStage(page, '[data-section-uids~="chorus-4-3"] [data-accord-touchable="F#"]').first();
  for (let n = 0; n < 12 && !(await accord.isVisible()); n++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(400); }
  await accord.click();
  const panneau = page.locator("[data-accord-panneau]");
  await expect(panneau).toContainText("Capo 2");
  await panneau.getByRole("button", { name: /^Écouter/ }).first().click();
  const classes = () => page.evaluate(() => [...new Set((window as unknown as { __freq: number[] }).__freq.map((f) => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12))].sort((a, b) => a - b));
  await expect.poll(classes, "sol dièse majeur : sol#, si#, ré#").toEqual([0, 3, 8]);
  await expect(panneau.locator("[data-ici]")).toBeVisible();
  const ensuite = panneau.getByRole("button", { name: /Ensuite/ });
  if (await ensuite.count() && (await ensuite.first().getAttribute("aria-expanded")) === "false") await ensuite.first().click();
  await panneau.locator("[data-ensuite] [data-accord-touchable]").first().click();
  await expect(panneau.locator("[data-accord-nom]")).not.toHaveText("F#");
  await expect(panneau.locator("[data-ici]")).toBeVisible();
});

// ── Idées d'harmonie : 238, 326, 327, 328 ───────────────────────────────────

const idee = (over: Record<string, unknown> = {}) => ({ texte: "Tenir le 4", avant: "", apres: "", section: "", uid: PIANO.uid, auteur: "Odile Varenne", instrument: "piano", creeLe: "2026-10-01T10:00:00Z", ...over });
const volet = (page: Page) => page.locator("[data-idees-harmonie]");

test("238 · idées non lues : le volet le dit au lieu d'annoncer « aucune », puis se relit", async ({ page }) => {
  await ouvrirIdeesApp(page, PIANO, "hosanna", { "harmonie/hosanna/idees/i1": idee() });
  const etat = await panne(page, (r) => collectionLue(r) === "idees");
  await page.keyboard.press("Escape");
  await expect(volet(page)).toHaveCount(0);
  await onStage(page, "button[data-section-nom-bouton]").first().click();
  await expect(volet(page).getByText("Lecture impossible")).toBeVisible();
  await expect(volet(page).getByText(/Aucune idée/)).toHaveCount(0);
  etat.active = false;
  await volet(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(volet(page).getByText("Tenir le 4")).toBeVisible();
  await expect(volet(page).getByText("Lecture impossible")).toHaveCount(0);
});

test("326, 327 · une idée à moitié écrite survit à la fermeture du volet et ne se remplace pas sans le dire", async ({ page }) => {
  await ouvrirIdeesApp(page, PIANO, "hosanna", { "harmonie/hosanna/idees/i1": idee() });
  await page.getByRole("button", { name: "Ajouter une idée" }).click();
  const champ = page.getByLabel("L'idée");
  await champ.fill("Pont : monter");
  await champ.blur();
  await page.keyboard.press("Escape");
  await expect(volet(page)).toHaveCount(0);
  await onStage(page, "button[data-section-nom-bouton]").first().click();
  await expect(champ).toHaveValue("Pont : monter");
  await page.locator('[data-idee="i1"]').getByRole("button", { name: "Modifier" }).click();
  await expect(champ, "la saisie est encore là").toHaveValue("Pont : monter");
  await page.getByRole("button", { name: "Garder ma saisie" }).click();
  await expect(champ).toHaveValue("Pont : monter");
  await page.locator('[data-idee="i1"]').getByRole("button", { name: "Modifier" }).click();
  await page.getByRole("button", { name: "Remplacer", exact: true }).click();
  await expect(champ).toHaveValue("Tenir le 4");
});

test("328 · modifier le texte d'une idée lue transposée ne réécrit pas ses accords", async ({ page }) => {
  const db = await ouvrirIdeesApp(page, PIANO, "hosanna", {
    ...setlist(item("hosanna", { keyOverride: "F" })), "harmonie/hosanna/idees/i1": idee({ avant: "Db7", apres: "D#dim" }),
  }, { adresse: `/musiciens/setlists/${ID}?chant=1` });
  await page.locator('[data-idee="i1"]').getByRole("button", { name: "Modifier" }).click();
  await page.getByLabel("L'idée").fill("Tenir le 4, doucement");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => db.doc("harmonie/hosanna/idees/i1")?.texte).toBe("Tenir le 4, doucement");
  expect(db.doc("harmonie/hosanna/idees/i1")).toMatchObject({ avant: "Db7", apres: "D#dim" });
});

// ── Accès, catalogue, cours, sons : 243, 329, 330, 331 ──────────────────────

test("243 · profil non lu : Harmonie propose de relire au lieu de refuser l'accès", async ({ page }) => {
  await signInAs(page, PIANO, {}, "/songs");
  const etat = await panne(page, (r) => cheminDe(r).startsWith(`users/${PIANO.uid}`));
  await page.goto("/harmonie");
  const main = page.locator("main");
  await expect(main.getByText("Lecture impossible").first()).toBeVisible();
  etat.active = false;
  await main.getByRole("button", { name: "Réessayer" }).first().click();
  await expect(page.locator('a[href*="/harmonie/substitutions/"]').first()).toBeVisible();
});

for (const [nom, adresse, fichier, attendu] of [
  ["catalogue", "/harmonie", "harmonie-index.json", 'a[href*="/harmonie/"]'],
  ["sons", "/harmonie/rd2000", "rd2000.json", 'a[href*="/harmonie/rd2000/"]'],
  ["cours", "/harmonie/cours", "harmonie-cours/index.json", 'a[href*="/harmonie/cours/"]'],
] as const) {
  test(`329, 330 · ${nom} : un fichier qui ne vient pas se dit, puis se relit`, async ({ page }) => {
    let coupe = true;
    await page.route(`**/${fichier}*`, (r) => (coupe ? r.abort() : r.fallback()));
    await signInAs(page, PIANO, {}, adresse);
    const main = page.locator("main");
    await expect(main.getByText("Lecture impossible").first()).toBeVisible();
    await expect(page.getByText(/Tu as fini tous|Aucune fiche/)).toHaveCount(0);
    coupe = false;
    await main.getByRole("button", { name: "Réessayer" }).first().click();
    await expect(main.locator(attendu).first()).toBeVisible();
    await expect(main.getByText("Lecture impossible")).toHaveCount(0);
  });
}

const FICHES = (JSON.parse(readFileSync("public/harmonie-index.json", "utf8")) as { fiches: { id: string; instrument?: string; piano?: string; guitare?: string }[] }).fiches;
test("331 · une fiche propre à la guitare se lit à la guitare, même quand la liste est sur le piano", async ({ page }) => {
  const fiche = FICHES.find((f) => f.instrument === "guitare" && f.guitare);
  expect(fiche, "une fiche de guitare dans le catalogue").toBeTruthy();
  await poser(page, { "harmonie-instrument": "piano" });
  await signInAs(page, { ...PIANO, ...musicien("piano", "guitare") }, {}, `/harmonie/${fiche!.id}`);
  await expect(page.getByRole("heading", { name: "À la guitare" })).toBeVisible();
});

// ── Écoute : 335 ────────────────────────────────────────────────────────────

test("335 · « Écouter » joue l'onde de secours quand les notes de piano ne répondent jamais", async ({ page }) => {
  test.setTimeout(60_000);
  await page.route("**/audio/piano/*.mp3", () => { /* le réseau ne répond plus */ });
  await page.addInitScript(() => {
    const w = window as unknown as { __notes: number };
    w.__notes = 0;
    const d = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { w.__notes++; return d.apply(this, a as [number]); };
  });
  await poser(page, {});
  await signInAs(page, PIANO, {}, "/harmonie/substitutions/2m7-pour-4");
  await page.getByRole("button", { name: /Écouter/ }).first().click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __notes: number }).__notes), { timeout: 15_000 }).toBeGreaterThan(0);
});

import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { musicien, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";
import { semitonesTo, transposeChord } from "../src/lib/transpose";

// Lot BC, BC-2 (docs/spec-ma-version-gcc-louange.md) : un chant joué seul dans GCC Louange lit ma partition, propose
// « Version lue » dans les Options, et son Crayon a les outils Accord et Paroles ; « Ma version » (l'ordre de mes
// sections) est dans le menu du chant ; les traits du Crayon s'enregistrent. Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-chant-seul", email: "chant-seul@example.com", firstName: "Maëlys", lastName: "T.", planningName: "Maëlys T.", ...musicien("piano") };
const AUTRE: FakeProfile = { uid: "uid-chant-seul-autre", email: "chant-seul-autre@example.com", firstName: "Anselme", lastName: "R.", planningName: "Anselme R.", ...musicien("guitare") };
const FR = "abba-pere";
const ZH = "一切歌颂赞美";
const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const MA_PARTITION = (slug: string) => `partitions/${MOI.uid}__${slug}`;
const CHOIX = `partitions/${MOI.uid}__choix`;
const PARTITIONS = /firestore\.googleapis\.com.*partitions/;
const partition = (qui: FakeProfile, slug: string, p: Record<string, unknown>) =>
  ({ slug, ownerUid: qui.uid, ownerName: qui.planningName, base: ABBA, content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z"), ...p });

const feuille = (page: Page) => page.locator("[data-vaul-drawer][role=dialog]");
const bascule = (page: Page) => page.locator("[data-retouche-bascule] button");
const outil = (page: Page, o: "accord" | "paroles") => page.locator(`[data-outil-retouche="${o}"]`);
const lignes = (page: Page, dans = "") => onStage(page, `${dans} [data-ligne-crayon]`);
const versions = (page: Page) => page.locator("[data-je-joue-partition]");

/** Ouvre le chant seul dans l'app, en paroles (les scans 简谱 s'affichent par défaut). */
async function ouvrir(page: Page, slug = FR, docs: Record<string, Record<string, unknown>> = {}, zh = false, scan = false): Promise<FakeDb> {
  await page.addInitScript(([z, sc]) => {
    localStorage.setItem("jianpu-sheet-pref", sc ? "always" : "never");
    // La ligne d'aide de la première ouverture (BC-4) a son test dans app-musiciens-retouche.
    localStorage.setItem("perf-retouche-aide-vue", "1");
    if (z) localStorage.setItem("i18nextLng", "zh-CN");
  }, [zh, scan]);
  return ouvrirApp(page, MOI, docs, `/musiciens/chants/${encodeURIComponent(slug)}`);
}
async function entrerCrayon(page: Page) {
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
}
const termine = (page: Page) => page.locator("[data-crayon-barre]").getByRole("button", { name: /^(Terminé|完成)$/ }).click();
async function ouvrirVersionLue(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-options-affichage] [data-option="lecture"]').click();
  await expect(versions(page)).toBeVisible();
}
/** Tourne les pages jusqu'à celle qui montre ce passage. */
async function allerAuPassage(page: Page, uid: string) {
  const passage = onStage(page, `[data-section-uids~="${uid}"]`);
  for (let k = 0; k < 12 && !(await passage.count()); k++) await page.keyboard.press("ArrowRight");
  await expect(passage.first()).toBeVisible();
}

test.describe("GCC Louange, BC-2 : chant seul, lire et retoucher ma version", () => {
  test("chant FR, Accord : la retouche s'écrit dans ma partition, « Version lue » la propose, elle se relit en rouvrant le chant", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toHaveAttribute("aria-pressed", "true");
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    await expect(f).toBeVisible();
    // Chaque section n'est jouée qu'une fois : pas de choix de passage.
    await expect(f.getByRole("button", { name: "Seulement ce passage" })).toHaveCount(0);
    await f.getByRole("button", { name: "F#m", exact: true }).first().click();
    await f.getByRole("button", { name: "G", exact: true }).click();
    await f.getByRole("button", { name: "Valider l'accord" }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();

    await expect.poll(() => db.doc(MA_PARTITION(FR))).toBeTruthy();
    const ecrite = db.doc(MA_PARTITION(FR))!;
    expect(ecrite).toMatchObject({ ownerUid: MOI.uid, base: ABBA });
    expect(ecrite.structure ?? null).toBeNull();
    expect(String(ecrite.content)).not.toBe(ABBA);
    expect(String(ecrite.content).split("\n").filter((l, i) => l !== ABBA.split("\n")[i]), "une seule ligne changée").toHaveLength(1);
    await expect(onStage(page, '[data-marque="moi"]')).toHaveCount(1);
    await termine(page);
    await ouvrirVersionLue(page);
    await expect(versions(page).getByRole("radio")).toHaveText(["Ma partition", "Le chant d'origine"]);
    await expect(versions(page).getByRole("radio", { name: "Ma partition" })).toHaveAttribute("aria-checked", "true");

    // Rouvert (un autre appareil lit la même base) : ma retouche est là.
    await page.reload();
    await expect(onStage(page, '[data-marque="moi"]')).toHaveCount(1, { timeout: 20_000 });
  });

  test("une partition écrite ailleurs se lit dans le chant seul ; « Version lue » passe à l'originale ou à celle qu'on m'a partagée, et le retient", async ({ page }) => {
    const db = await ouvrir(page, FR, {
      [MA_PARTITION(FR)]: partition(MOI, FR, { content: ABBA.replace("planait", "voguait") }),
      [`partitions/${AUTRE.uid}__${FR}`]: partition(AUTRE, FR, { content: ABBA.replace("planait", "naviguait"), sharedWith: [MOI.uid] }),
    });
    const ligne = (mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot }).first();
    await expect(ligne("voguait"), "ma partition se lit d'office").toBeVisible({ timeout: 20_000 });
    await ouvrirVersionLue(page);
    await expect(versions(page).getByRole("radio")).toHaveText(["Ma partition", "Partition de Anselme R.", "Le chant d'origine"]);
    await versions(page).getByRole("radio", { name: "Le chant d'origine" }).click();
    await expect(ligne("planait")).toBeVisible();
    await expect.poll(() => (db.doc(CHOIX)?.choices as Record<string, string> | undefined)?.[FR]).toBe("origine");
    await versions(page).getByRole("radio", { name: "Partition de Anselme R." }).click();
    await expect(ligne("naviguait")).toBeVisible();
    await expect.poll(() => (db.doc(CHOIX)?.choices as Record<string, string> | undefined)?.[FR]).toBe(AUTRE.uid);
    expect(db.doc(MA_PARTITION(FR))!.content, "ma partition n'est pas touchée").toBe(ABBA.replace("planait", "voguait"));
  });

  test("chant ZH, Paroles : les caractères changent, le pinyin est gardé", async ({ page }) => {
    const db = await ouvrir(page, ZH);
    await expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await lignes(page).first().click();
    const f = feuille(page);
    const champ = f.locator("textarea");
    await expect(champ).toHaveValue(/我的神/);
    await champ.fill((await champ.inputValue()).replace("我的神", "我的主"));
    const pinyin = f.getByLabel("Pinyin");
    await pinyin.fill((await pinyin.inputValue()).replace("wǒ de shén", "wǒ de zhǔ"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(ZH))).toBeTruthy();
    const contenu = String(db.doc(MA_PARTITION(ZH))!.content);
    expect(contenu).toContain("我的[E]主");
    expect(contenu).toContain("wǒ de zhǔ");
    expect(contenu, "les autres lignes gardent leur pinyin").toContain("nǐ shì pèi dé gē sòng yǔ zàn měi");
    await expect(onStage(page, '[data-marque="moi"]')).toHaveCount(1);
  });

  test("ma structure joue le refrain deux fois : « Seulement ce passage » est choisi d'avance et la copie se range dans ma structure", async ({ page }) => {
    const structure = ["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "chorus-3-4"];
    const db = await ouvrir(page, FR, { [MA_PARTITION(FR)]: partition(MOI, FR, { structure }) });
    await allerAuPassage(page, "chorus-3-4");
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await lignes(page, '[data-section-uids~="chorus-3-4"]').first().click();
    const f = feuille(page);
    await expect(f.getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
    const champ = f.locator("textarea");
    await champ.fill((await champ.inputValue()).replace("Abba", "Papa"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("Papa [D]Père");
    const ecrite = db.doc(MA_PARTITION(FR))!;
    expect(ecrite.structure).toEqual([...structure.slice(0, 4), expect.stringMatching(/^chorus-\d+-4$/)]);
    expect(Object.values(ecrite.sectionOrigins as Record<string, string>)).toEqual(["chorus-3"]);
    expect(String(ecrite.content).match(/Papa \[D\]Père/g), "un seul refrain retouché").toHaveLength(1);
  });

  test("BC-4, libellé (中文) : le menu du chant dit 我的段落顺序", async ({ page }) => {
    await ouvrir(page, ZH, {}, true);
    await expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="menuChant"]').click();
    await expect(page.locator('[data-popover-ilot="menu-chant"] [data-entree="maVersion"]')).toHaveText("我的段落顺序");
  });

  test("« Ordre de mes sections » du menu du chant : il s'enregistre dans ma partition et le lecteur le suit", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="menuChant"]').click();
    await expect(page.locator('[data-popover-ilot="menu-chant"] [data-entree="maVersion"]'), "BC-4 : le nom dit ce que l'entrée ouvre").toHaveText("Ordre de mes sections");
    await page.locator('[data-popover-ilot="menu-chant"] [data-entree="maVersion"]').click();
    const sheet = page.getByRole("dialog", { name: "Sections" });
    await expect(sheet).toBeVisible();
    // BC-5 : un chant seul n'a ni culte ni présidence, l'aide n'en parle pas.
    await expect(sheet.getByText("Choisis les sections à voir et leur ordre, pour toi seul.", { exact: true })).toBeVisible();
    await expect(sheet.getByText(/présidence/)).toHaveCount(0);
    // Retirer « Interlude » : dernier bouton de sa ligne (corbeille).
    await sheet.locator("span", { hasText: /^Interlude$/ }).locator("..").locator("button").last().click();
    await sheet.getByRole("button", { name: "Enregistrer" }).click();
    await expect(sheet).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(FR))?.structure, "chaque passage garde son rang (audit, n° 214)").toEqual(["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "bridge-6-4"]);
    expect(db.doc(MA_PARTITION(FR))!.content).toBeNull();
    // Le lecteur suit : plus d'interlude, sur aucune page.
    await page.keyboard.press("Home");
    for (let k = 0; k < 8; k++) {
      await expect(onStage(page, '[data-section-uids*="interlude"]')).toHaveCount(0);
      await page.keyboard.press("ArrowRight");
    }
  });

  test("un trait du Crayon s'enregistre dans ma partition, sans toucher à mes accords et paroles", async ({ page }) => {
    const db = await ouvrir(page, FR, { [MA_PARTITION(FR)]: partition(MOI, FR, { content: ABBA.replace("planait", "voguait") }) });
    const ligne = onStage(page, "[data-copy-line]").filter({ hasText: "voguait" }).first();
    await expect(ligne).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    const b = (await ligne.boundingBox())!;
    const y = b.y + b.height / 2;
    await page.mouse.move(b.x + 20, y);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, y + 2, { steps: 5 });
    await page.mouse.move(b.x + 100, y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => (db.doc(MA_PARTITION(FR))?.traits as unknown[] | undefined)?.length ?? 0, { timeout: 10_000 }).toBe(1);
    expect(db.doc(MA_PARTITION(FR))!.content).toBe(ABBA.replace("planait", "voguait"));
  });

  test("relecture, réseau lent : un trait encore en route n'est pas perdu par la retouche qui suit", async ({ page }) => {
    const db = await ouvrir(page);
    const ligne = onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first();
    await expect(ligne).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await page.route(PARTITIONS, async (route) => {
      if (route.request().method() !== "GET") await new Promise((r) => setTimeout(r, 3000));
      await route.fallback();
    });
    const b = (await ligne.boundingBox())!;
    await page.mouse.move(b.x + 20, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, b.y + b.height / 2 + 2, { steps: 5 });
    await page.mouse.move(b.x + 100, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(1200); // l'écriture du trait est partie (800 ms) et n'est pas revenue
    await bascule(page).click();
    await outil(page, "paroles").click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    const champ = f.locator("textarea");
    await champ.fill((await champ.inputValue()).replace("planait", "flottait"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? ""), { timeout: 20_000 }).toContain("flottait");
    expect((db.doc(MA_PARTITION(FR))!.traits as unknown[]).length, "le trait est toujours dans ma partition").toBe(1);
  });

  test("relecture, ma partition n'a pas pu être lue : « Ordre de mes sections » n'est pas offert (il l'écraserait)", async ({ page }) => {
    const db = await ouvrir(page, FR, { [MA_PARTITION(FR)]: partition(MOI, FR, { content: ABBA.replace("planait", "voguait") }) });
    await page.route(PARTITIONS, (route) => (route.request().method() === "GET" && decodeURIComponent(route.request().url()).includes(`__${FR}`)
      ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refus" } }) })
      : route.fallback()));
    await page.reload();
    await attendreLecteur(page);
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first(), "sans ma partition, le chant d'origine").toBeVisible({ timeout: 20_000 });
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="menuChant"]').click();
    await expect(page.locator('[data-popover-ilot="menu-chant"]')).toBeVisible();
    await expect(page.locator('[data-popover-ilot="menu-chant"] [data-entree="maVersion"]')).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });

  test("relecture, deux choix de « Version lue » coup sur coup : le dernier touché est celui qui reste enregistré", async ({ page }) => {
    const db = await ouvrir(page, FR, {
      [MA_PARTITION(FR)]: partition(MOI, FR, { content: ABBA.replace("planait", "voguait") }),
      [`partitions/${AUTRE.uid}__${FR}`]: partition(AUTRE, FR, { content: ABBA.replace("planait", "naviguait"), sharedWith: [MOI.uid] }),
    });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "voguait" }).first()).toBeVisible({ timeout: 20_000 });
    // La première lecture du document des choix traîne : sans file, la première écriture arrivait après la seconde.
    let premiere = true;
    await page.route(/partitions\/[^/?]*__choix/, async (route) => {
      if (route.request().method() === "GET" && premiere) { premiere = false; await new Promise((r) => setTimeout(r, 1500)); }
      await route.fallback();
    });
    await ouvrirVersionLue(page);
    await versions(page).getByRole("radio", { name: "Le chant d'origine" }).click();
    await versions(page).getByRole("radio", { name: "Partition de Anselme R." }).click();
    await page.waitForTimeout(3000);
    expect((db.doc(CHOIX)?.choices as Record<string, string> | undefined)?.[FR]).toBe(AUTRE.uid);
  });

  test("relecture, supprimer une ligne dans le chant seul : la question parle de ma version, Entrée ne décide pas, « Supprimer » retire la ligne", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    await f.getByRole("button", { name: "Supprimer la ligne" }).click();
    await expect(f.locator("[data-confirmation-suppression]")).toContainText("Supprimer cette ligne de ta version ?");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await expect(f, "Entrée ne supprime ni n'enregistre").toBeVisible();
    expect(db.doc(MA_PARTITION(FR))).toBeUndefined();
    await f.locator("[data-confirmation-suppression]").getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(f).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(FR))).toBeTruthy();
    expect(String(db.doc(MA_PARTITION(FR))!.content)).not.toContain("planait");
  });

  test("réseau coupé : la retouche du chant seul attend dans la file et part au retour du réseau", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    const coupure = (route: { abort(): Promise<void> }) => route.abort();
    await page.route(PARTITIONS, coupure);
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    const champ = f.locator("textarea");
    await champ.fill((await champ.inputValue()).replace("planait", "flottait"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    await expect(onStage(page, '[data-marque="moi"]').filter({ hasText: "flottait" })).toHaveCount(1);
    expect(await page.evaluate((k) => localStorage.getItem(k), `gcc-partitions-en-attente:${MOI.uid}`)).toContain(FR);
    expect(db.doc(MA_PARTITION(FR))).toBeUndefined();
    await page.unroute(PARTITIONS, coupure);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("flottait");
  });
});

// BC-7b (docs/spec-ma-version-gcc-louange.md) : sur le scan 简谱 d'un chant joué seul, Accord retouche les accords du
// calque dans ma partition ; Paroles reste grisé. Mêmes gardes que les lignes : je lis la partition d'un autre, rien.
const CALQUE = (JSON.parse(readFileSync("public/jianpu/chords.json", "utf8")) as Record<string, { w: number; h: number; labels: { x: number; y: number; w: number; h: number }[] }>)[ZH];
/** Touche une étiquette du calque visible au milieu de la fenêtre lue ; rend son rang. */
async function toucherCalque(page: Page): Promise<number> {
  const zone = onStage(page, "[data-jianpu-retouche-zone]").first();
  await expect(zone).toBeVisible();
  const z = (await zone.boundingBox())!;
  const f = (await onStage(page, "[data-jianpu-fenetre]").first().boundingBox())!;
  const y = (l: { y: number; h: number }) => z.y + ((l.y + l.h / 2) / CALQUE.h) * z.height;
  const n = CALQUE.labels.findIndex((l) => y(l) > f.y + f.height * 0.3 && y(l) < f.y + f.height * 0.7);
  expect(n).toBeGreaterThanOrEqual(0);
  const l = CALQUE.labels[n];
  await page.mouse.click(z.x + ((l.x + l.w / 2) / CALQUE.w) * z.width, y(l));
  return n;
}

for (const zh of [false, true]) {
  test(`BC-7b, chant seul sur son scan (${zh ? "中文" : "FR"}) : un accord du calque se supprime pour moi, il reste effacé en rouvrant le chant`, async ({ page }) => {
    const db = await ouvrir(page, ZH, {}, zh, true);
    await expect(onStage(page, "[data-jianpu-fenetre]").first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeEnabled();
    await expect(outil(page, "paroles")).toBeDisabled();
    const n = await toucherCalque(page);
    const pave = page.getByRole("dialog");
    await pave.getByRole("button", { name: zh ? "删除和弦" : "Supprimer l'accord" }).click();
    await expect(pave).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(ZH))?.jianpuChords).toEqual({ changed: { [String(n)]: "" } });
    expect(db.writes.filter((w) => w.path.startsWith("setlists")), "aucune setlist").toEqual([]);
    await termine(page);
    await page.reload();
    await attendreLecteur(page);
    await expect(page.locator(`[data-performance-mode] [data-jianpu-retouche="${n}"]`).first()).toHaveText("");
  });
}

test("BC-7b, chant seul sur son scan : je lis la partition qu'on m'a partagée, Accord est grisé et rien ne s'écrit", async ({ page }) => {
  const db = await ouvrir(page, ZH, {
    [`partitions/${AUTRE.uid}__${ZH}`]: partition(AUTRE, ZH, { sharedWith: [MOI.uid] }),
    [CHOIX]: { choices: { [ZH]: AUTRE.uid }, partageTout: [] },
  }, false, true);
  await expect(onStage(page, "[data-jianpu-fenetre]").first()).toBeVisible({ timeout: 20_000 });
  await entrerCrayon(page);
  await bascule(page).click();
  await expect(outil(page, "accord")).toBeDisabled();
  await expect(page.locator('[data-note-retouche="partagee"]')).toBeVisible();
  await expect(onStage(page, "[data-jianpu-retouche-zone]")).toHaveCount(0);
  expect(db.writes.filter((w) => w.path.startsWith("partitions/" + MOI.uid))).toEqual([]);
});

// BC-7c : chant seul, le chant a changé (sa ligne n'est plus celle de ma base) là où j'avais changé la mienne.
for (const zh of [false, true]) {
  test(`BC-7c, chant seul (${zh ? "中文" : "FR"}) : le conflit se règle par ses deux boutons, Crayon › Paroles ; hors du Crayon, la mention seule`, async ({ page }) => {
    const YIQIE = readFileSync(`content/songs/${ZH}.cho`, "utf8");
    const docs = { [MA_PARTITION(ZH)]: partition(MOI, ZH, { base: YIQIE.replace("我们高声", "我们大声"), content: YIQIE.replace("我们高声", "我们同声") }) };
    const db = await ouvrir(page, ZH, docs, zh);
    const mention = onStage(page, "[data-conflit-mention]");
    await expect(mention).toContainText(zh ? "此处的诗歌已有更新" : "Le chant a changé ici");
    await expect(mention.getByRole("button")).toHaveCount(0);
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await expect(mention.getByRole("button")).toHaveCount(2);
    await mention.getByRole("button", { name: zh ? "采用诗歌的版本" : "Prendre celle du chant" }).click();
    await expect.poll(() => String(db.doc(MA_PARTITION(ZH))?.content ?? ""), { timeout: 15_000 }).toContain("我们高声");
    expect(String(db.doc(MA_PARTITION(ZH))!.content)).not.toContain("我们同声");
    await expect(mention).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("setlists"))).toEqual([]);
  });
}


// BC-8 : « Essayer dans Ma version », dans le volet Harmonie d'un chant seul.
test.describe("GCC Louange, BC-8 : Essayer dans Ma version, chant seul", () => {
  const volet = (page: Page) => page.locator("[data-idees-harmonie]");
  const essayer = (page: Page) => volet(page).getByRole("button", { name: "Essayer dans Ma version", exact: true });

  test("le bouton pose l'idée dans ma partition, paroles intactes, et le volet se ferme", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible({ timeout: 20_000 });
    await onStage(page, "[data-section-nom-bouton]").first().click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
    await essayer(page).first().click();
    await expect(volet(page)).toHaveCount(0);
    await expect.poll(() => typeof db.doc(MA_PARTITION(FR))?.content).toBe("string");
    const mienne = String(db.doc(MA_PARTITION(FR))!.content);
    const sansAccords = (source: string) => source.replace(/\[[^\]]*\]/g, "");
    expect(mienne).not.toBe(ABBA);
    expect(sansAccords(mienne)).toBe(sansAccords(ABBA));
  });

  test("chant ouvert dans sa tonalité recommandée (D, pour un chant écrit en C) : l'idée s'écrit dans la tonalité du chant", async ({ page }) => {
    const slug = "le-plus-grand";
    const origine = readFileSync(`content/songs/${slug}.cho`, "utf8");
    expect(origine).toContain("{key: C}");
    expect(origine).toContain("{recommended_key: D}");
    const accordsDe = (texte: string) => [...texte.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1]);
    const enC = (accords: string[]) => accords.map((c) => transposeChord(c, semitonesTo("D", "C"), "C"));
    const db = await ouvrir(page, slug);
    await onStage(page, "[data-section-nom-bouton]").first().click();
    // La carte dit son idée dans la tonalité jouée (D).
    const carte = volet(page).locator("[data-suggestion]").filter({ has: page.getByRole("button", { name: "Essayer dans Ma version", exact: true }) }).first();
    const lire = async (quoi: "avant" | "apres") => (await carte.locator(`[data-${quoi}] .font-chord`).innerText()).split("–").map((c) => c.trim());
    const avant = await lire("avant"), apres = await lire("apres");
    expect(enC(apres), "en D et en C, les accords ne s'écrivent pas pareil").not.toEqual(apres);
    await carte.getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
    await expect(volet(page)).toHaveCount(0);
    await expect.poll(() => typeof db.doc(MA_PARTITION(slug))?.content).toBe("string");
    const mienne = String(db.doc(MA_PARTITION(slug))!.content);
    const sansAccords = (source: string) => source.replace(/\[[^\]]*\]/g, "");
    expect(sansAccords(mienne), "les paroles ne bougent pas").toBe(sansAccords(origine));
    const o = origine.split("\n");
    const changees = mienne.split("\n").flatMap((ligne, i) => (ligne === o[i] ? [] : [{ ligne, etait: o[i] }]));
    expect(changees.length, "des accords ont changé").toBeGreaterThan(0);
    // La première ligne changée est l'endroit que montre la carte : « avant » puis « après », ramenés de D en C.
    expect(accordsDe(changees[0].etait).join(" ")).toContain(enC(avant).join(" "));
    expect(accordsDe(changees[0].ligne).join(" ")).toContain(enC(apres).join(" "));
    // Aucune ligne changée ne garde un accord de D que le chant en C n'a pas (l'idée n'est jamais écrite telle qu'affichée).
    for (const { ligne } of changees) for (const c of accordsDe(ligne)) expect(accordsDe(origine).includes(c) || enC(apres).includes(c), `« ${c} » est un accord du chant en C ou de l'idée ramenée en C`).toBe(true);
  });

  test("réseau lent : pas de « Essayer » tant que l'idée d'avant n'est pas écrite", async ({ page }) => {
    const db = await ouvrir(page);
    const nom = onStage(page, "[data-section-nom-bouton]").first();
    await nom.click();
    let lacher = () => {};
    const retenue = new Promise<void>((r) => { lacher = r; });
    await page.route(PARTITIONS, async (route) => { if (route.request().method() !== "GET") await retenue; await route.fallback(); });
    await essayer(page).first().click();
    await expect(volet(page)).toHaveCount(0);
    await nom.click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
    await expect(essayer(page)).toHaveCount(0);
    lacher();
    await expect(essayer(page).first()).toBeVisible();
    expect(typeof db.doc(MA_PARTITION(FR))?.content).toBe("string");
  });

  // BC-8, point 2 (Timothée, 20/12/2026 : « Go pour les deux premiers points ») : l'idée se voit tout de suite, sans
  // attendre le retour de l'écriture ; refusée, la page revient au texte d'avant.
  for (const refus of [false, true]) {
    test(`réseau lent, écriture ${refus ? "refusée (403) : l'idée se voit tout de suite, puis la page revient au texte d'avant" : "acceptée : l'idée se voit tout de suite, avant le retour de l'écriture"}`, async ({ page }) => {
      const db = await ouvrir(page);
      const dm = onStage(page, "[data-accord-touchable]").filter({ hasText: /^Dm$/ });
      await onStage(page, "[data-section-nom-bouton]").first().click();
      await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
      await expect(dm, "le chant n'a pas de Dm").toHaveCount(0);
      // L'idée de l'Intro (« [F#m]  [D]  [A] ») qui pose un Dm : « D – A → D – Dm – A ».
      const carte = volet(page).locator("[data-suggestion]").filter({ has: page.locator("[data-apres] .font-chord", { hasText: /^D\s*–\s*Dm\s*–\s*A$/ }) }).first();
      let lacher = () => {};
      const retenue = new Promise<void>((r) => { lacher = r; });
      await page.route(PARTITIONS, async (route) => {
        if (route.request().method() === "GET") return route.fallback();
        await retenue;
        return refus ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refus" } }) }) : route.fallback();
      });
      await carte.getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
      await expect(volet(page)).toHaveCount(0);
      // L'écriture est retenue : rien n'est écrit, et la page montre déjà l'idée.
      await expect(dm.first(), "l'idée se voit avant le retour de l'écriture").toBeVisible();
      expect(db.doc(MA_PARTITION(FR)), "rien n'est encore écrit").toBeUndefined();
      lacher();
      if (refus) {
        await expect(page.locator("[data-retour-chant]")).toContainText("Échec");
        await expect(dm, "refusée : la page revient au texte d'avant").toHaveCount(0);
        expect(db.doc(MA_PARTITION(FR)), "le refus n'a rien écrit").toBeUndefined();
      } else {
        await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("[F#m]  [D]  [Dm][A]");
        await expect(dm.first(), "écrite : l'idée reste à l'écran").toBeVisible();
      }
    });
  }

  test("chant lu sur son scan 简谱 : pas de « Essayer »", async ({ page }) => {
    await ouvrir(page, ZH, {}, false, true);
    await onStage(page, "[data-jianpu-etiquette]").first().click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
    await expect(essayer(page)).toHaveCount(0);
  });
});

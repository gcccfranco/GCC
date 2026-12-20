import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";
import { parseEditableLine, serializeEditableLine, setLyrics } from "../src/lib/chordpro/editSource";
import { semitonesTo, transposeChord } from "../src/lib/transpose";

// Lot BC, BC-1 (docs/spec-ma-version-gcc-louange.md) : dans une setlist de GCC Louange, le Crayon gagne les outils Accord
// et Paroles ; une ligne touchée ouvre la feuille d'une ligne au-dessus du lecteur ; la retouche va dans ma partition,
// jamais dans la setlist. Base simulée, noms fictifs. Spec d'agencement (cinq projets) : la barre et la feuille.

const ID = "setlist-retouche-musiciens";
const MOI: FakeProfile = { uid: "uid-retouche", email: "retouche@example.com", firstName: "Ysaline", lastName: "C.", planningName: "Ysaline C.", ...musicien("piano") };
const AUTRE: FakeProfile = { uid: "uid-retouche-autre", email: "retouche-autre@example.com", firstName: "Fulbert", lastName: "N.", planningName: "Fulbert N.", ...musicien("guitare") };
const FR = "abba-pere";
const ZH = "一切歌颂赞美";
const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
// Le refrain d'Abba Père joué deux fois : « Seulement ce passage » a un sens.
const STRUCTURE = ["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "chorus-3-4"];
const item = (slug: string, position: number, structure: string[] | null = null): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: structure, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des retouches", leader: "Présidence", category: "Culte Francophone", date: "2099-04-05", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item(FR, 1, STRUCTURE), item(ZH, 2)],
  },
};
const MA_PARTITION = (slug: string) => `partitions/${MOI.uid}__${slug}`;
const PARTITIONS = /firestore\.googleapis\.com.*partitions/;

const feuille = (page: Page) => page.locator("[data-vaul-drawer][role=dialog]");
const bascule = (page: Page) => page.locator("[data-retouche-bascule] button");
const outil = (page: Page, o: "accord" | "paroles") => page.locator(`[data-outil-retouche="${o}"]`);
const lignes = (page: Page, dans = "") => onStage(page, `${dans} [data-ligne-crayon]`);
/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // la feuille finit de monter
  await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}

/** Ouvre la setlist dans l'app au chant `n`, en paroles (les scans 简谱 s'affichent par défaut) sauf `scan`. */
async function ouvrir(page: Page, n = 1, o: { scan?: boolean; docs?: Record<string, Record<string, unknown>>; zh?: boolean; aide?: boolean } = {}): Promise<FakeDb> {
  await page.addInitScript(([scan, zh, aide]) => {
    if (!scan) localStorage.setItem("jianpu-sheet-pref", "never");
    if (zh) localStorage.setItem("i18nextLng", "zh-CN");
    // La ligne d'aide de la première ouverture (BC-4) : déjà vue, sauf dans son test.
    if (!aide) localStorage.setItem("perf-retouche-aide-vue", "1");
  }, [!!o.scan, !!o.zh, !!o.aide]);
  return ouvrirApp(page, MOI, { ...docs, ...o.docs }, `/musiciens/setlists/${ID}?chant=${n}`);
}
/** Tourne les pages jusqu'à celle qui montre ce passage (le nombre de pages dépend de l'appareil). */
async function allerAuPassage(page: Page, uid: string) {
  const passage = onStage(page, `[data-section-uids~="${uid}"]`);
  for (let k = 0; k < 12 && !(await passage.count()); k++) await page.keyboard.press("ArrowRight");
  await expect(passage.first()).toBeVisible();
}
/** Entre dans le Crayon : son bouton est dans l'îlot, ou dans Outils quand la place manque. */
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
const ecrituresSetlist = (db: FakeDb) => db.writes.filter((w) => w.path.startsWith("setlists"));
/** BC-7b : touche une étiquette du calque 简谱 de `slug` (positions de `public/jianpu/chords.json`) visible au milieu de la
 *  fenêtre lue (le téléphone n'en montre qu'une tranche ; le haut et le bas portent les îlots). Rend son rang. */
async function toucherCalque(page: Page, slug: string): Promise<number> {
  const calque = (JSON.parse(readFileSync("public/jianpu/chords.json", "utf8")) as Record<string, { w: number; h: number; labels: { x: number; y: number; w: number; h: number }[] }>)[slug];
  const zone = onStage(page, "[data-jianpu-retouche-zone]").first();
  await expect(zone).toBeVisible();
  const z = (await zone.boundingBox())!;
  const f = (await onStage(page, "[data-jianpu-fenetre]").first().boundingBox())!;
  const haut = f.y + f.height * 0.3, bas = f.y + f.height * 0.7;
  const n = calque.labels.findIndex((l) => {
    const y = z.y + ((l.y + l.h / 2) / calque.h) * z.height;
    return y > haut && y < bas;
  });
  expect(n, "une étiquette du calque au milieu de la fenêtre").toBeGreaterThanOrEqual(0);
  const l = calque.labels[n];
  await page.mouse.click(z.x + ((l.x + l.w / 2) / calque.w) * z.width, z.y + ((l.y + l.h / 2) / calque.h) * z.height);
  return n;
}

test("BC-5, paroles en chinois : un caractère ajouté ou retiré ne décale pas les accords posés après lui", () => {
  const ligne = parseEditableLine("[E]一切[B]歌颂赞美[A]都归我主", "zh");
  const apres = (texte: string) => serializeEditableLine(setLyrics(ligne, texte, "zh"));
  expect(apres("我一切歌颂赞美都归我主"), "ajouté au début").toBe("我[E]一切[B]歌颂赞美[A]都归我主");
  expect(apres("一切歌赞美都归我主"), "retiré au milieu").toBe("[E]一切[B]歌赞美[A]都归我主");
  expect(apres("一切歌颂赞美都归我主啊"), "ajouté à la fin").toBe("[E]一切[B]歌颂赞美[A]都归我主啊");
  expect(apres("新"), "tout remplacé : les accords restent, à la suite").toBe("[E]新[B][A]");
});

test.describe("GCC Louange, BC-1 : retoucher une ligne dans une setlist", () => {
  test("chant FR, Accord : un accord du 2e refrain remplacé, seul ce passage change, je lis la mienne, la setlist n'est pas écrite", async ({ page }) => {
    const db = await ouvrir(page);
    await allerAuPassage(page, "chorus-3-4");
    await entrerCrayon(page);
    await expect(lignes(page), "avant de prendre l'outil, aucune ligne ne se touche").toHaveCount(0);
    await bascule(page).click();
    await expect(page.locator("[data-outils-retouche]").getByRole("button")).toHaveText(["Accord", "Paroles"]);
    await expect(outil(page, "accord")).toHaveAttribute("aria-pressed", "true");
    await lignes(page, '[data-section-uids~="chorus-3-4"]').first().click();
    const f = feuille(page);
    await expect(f).toBeVisible();
    await expect(f.getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-choix-destination]"), "jamais « Pour moi / Pour tout le culte » dans l'app").toHaveCount(0);
    await f.getByRole("button", { name: "D", exact: true }).first().click();
    await f.getByRole("button", { name: "G", exact: true }).click();
    await f.getByRole("button", { name: "Valider l'accord" }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();

    await expect.poll(() => db.doc(MA_PARTITION(FR))).toBeTruthy();
    const ecrite = db.doc(MA_PARTITION(FR))!;
    const structure = ecrite.structure as string[];
    expect(structure).toEqual(["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", expect.stringMatching(/^chorus-\d+-4$/)]);
    expect(Object.values(ecrite.sectionOrigins as Record<string, string>)).toEqual(["chorus-3"]);
    expect(String(ecrite.content).match(/Abba \[G\]Père/g), "un seul refrain retouché").toHaveLength(1);
    expect(String(ecrite.content)).toContain("Abba [D]Père, je suis à To[A]i, Abba [D]Père, je suis à To[A]i,");
    expect(ecrituresSetlist(db), "aucune écriture de setlist").toEqual([]);
    expect(db.writes.filter((w) => w.path.includes("/versions/"))).toEqual([]);
    // La page se remet sur le passage retouché, marqué « moi » ; l'outil est toujours pris.
    // (La section copiée est neuve dans ma partition : ses lignes sont toutes « moi ».)
    await expect(onStage(page, `[data-section-uids~="${structure[4]}"]`)).toContainText("G");
    await expect(onStage(page, `[data-section-uids~="${structure[4]}"] [data-marque="moi"]`).first()).toBeVisible();
    await expect(outil(page, "accord")).toHaveAttribute("aria-pressed", "true");
    // Version lue : la mienne.
    await termine(page);
    await page.locator('[data-ilot-bouton="options"]').click();
    await page.locator('[data-options-affichage] [data-option="lecture"]').click();
    await expect(page.locator("[data-je-joue-partition]").getByRole("radio", { name: "Ma partition" })).toHaveAttribute("aria-checked", "true");
  });

  test("chant FR, Paroles : « Toutes les répétitions » change les deux refrains, sans copie de section", async ({ page }) => {
    const db = await ouvrir(page);
    await allerAuPassage(page, "chorus-3-4");
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await expect(outil(page, "paroles")).toHaveAttribute("aria-pressed", "true");
    await lignes(page, '[data-section-uids~="chorus-3-4"]').first().click();
    const f = feuille(page);
    await f.getByRole("button", { name: "Toutes les répétitions" }).click();
    const champ = f.locator("textarea");
    await champ.fill((await champ.inputValue()).replace("Abba", "Papa"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(FR))).toBeTruthy();
    const ecrite = db.doc(MA_PARTITION(FR))!;
    expect(ecrite.structure ?? null).toBeNull();
    expect(String(ecrite.content)).toContain("Papa [D]Père");
    expect(ecrite.base).toBe(ABBA);
    expect(ecrituresSetlist(db)).toEqual([]);
    await expect(onStage(page, '[data-section-uids~="chorus-3-4"] [data-marque="moi"]')).toHaveCount(1);
  });

  test("chant ZH, Paroles : les caractères changent, le pinyin est gardé", async ({ page }) => {
    const db = await ouvrir(page, 2);
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    // La première ligne du couplet : 一切歌颂赞美，都归我主我的神 (chaque caractère a sa case, avec son pinyin).
    await lignes(page).first().click();
    const f = feuille(page);
    const champ = f.locator("textarea");
    await expect(champ).toHaveValue(/我的神/);
    await champ.fill((await champ.inputValue()).replace("我的神", "我的主"));
    const pinyin = f.getByLabel("Pinyin");
    await expect(pinyin).toHaveValue(/wǒ de shén/);
    await pinyin.fill((await pinyin.inputValue()).replace("wǒ de shén", "wǒ de zhǔ"));
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    await expect.poll(() => db.doc(MA_PARTITION(ZH))).toBeTruthy();
    const contenu = String(db.doc(MA_PARTITION(ZH))!.content);
    expect(contenu, "l'accord reste à sa place").toContain("我的[E]主");
    expect(contenu).toContain("wǒ de zhǔ");
    expect(contenu, "les autres lignes gardent leur pinyin").toContain("nǐ shì pèi dé gē sòng yǔ zàn měi");
    expect(ecrituresSetlist(db)).toEqual([]);
    await expect(onStage(page, '[data-marque="moi"]')).toHaveCount(1);
  });

  test("hors du Crayon rien ne change : toucher un accord ouvre le dictionnaire, aucune ligne ne se touche, rien ne s'écrit", async ({ page }) => {
    const db = await ouvrir(page);
    await expect(lignes(page)).toHaveCount(0);
    const accords = onStage(page, "[data-accord-touchable]");
    await expect(accords.first()).toBeVisible({ timeout: 15_000 });
    const w = page.viewportSize()!.width;
    // Un accord au centre de la page, hors des bandes latérales qui tournent la page.
    const n = await accords.evaluateAll((els, l) => els.findIndex((el) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; return r.width > 0 && r.top > 120 && r.bottom < innerHeight - 120 && x > l * 0.3 && x < l * 0.7 && document.elementFromPoint(x, r.top + r.height / 2)?.closest("[data-accord-touchable]") === el; }), w);
    expect(n, "un accord au centre de la page").toBeGreaterThanOrEqual(0);
    await accords.nth(n).click();
    await expect(page.locator("[data-accord-panneau]")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Modifier la ligne" }), "le panneau de l'accord, pas la feuille d'une ligne").toHaveCount(0);
    expect(db.writes.filter((w2) => w2.path.startsWith("partitions") || w2.path.startsWith("setlists"))).toEqual([]);
  });

  // BC-7b (docs/spec-ma-version-gcc-louange.md) : sur un scan 简谱, Accord retouche les accords du calque, pour moi ;
  // Paroles reste grisé (le scan est une image).
  for (const zh of [false, true]) {
    test(`BC-7b, page de scan 简谱 (${zh ? "中文" : "FR"}) : Accord s'allume, Paroles reste grisé ; un accord du calque touché se change dans ma partition, la setlist n'est pas écrite`, async ({ page }) => {
      const db = await ouvrir(page, 2, { scan: true, zh });
      await expect(onStage(page, "[data-jianpu-fenetre]").first()).toBeVisible({ timeout: 20_000 });
      await entrerCrayon(page);
      await bascule(page).click();
      await expect(outil(page, "accord")).toBeEnabled();
      await expect(outil(page, "accord")).toHaveAttribute("aria-pressed", "true");
      await expect(outil(page, "paroles")).toBeDisabled();
      await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
      await capture(page, `bc7b-scan-${zh ? "zh" : "fr"}`);
      const n = await toucherCalque(page, ZH);
      const pave = page.getByRole("dialog");
      await expect(pave).toBeVisible();
      await capture(page, `bc7b-pave-${zh ? "zh" : "fr"}`);
      // « Supprimer l'accord » : l'accord gravé disparaît du scan, pour moi.
      await pave.getByRole("button", { name: zh ? "删除和弦" : "Supprimer l'accord" }).click();
      await expect(pave).toBeHidden();
      await expect.poll(() => db.doc(MA_PARTITION(ZH))?.jianpuChords).toEqual({ changed: { [String(n)]: "" } });
      await expect(page.locator(`[data-performance-mode] [data-jianpu-retouche="${n}"]`).first()).toHaveText("");
      expect(db.doc(MA_PARTITION(ZH))!.content ?? null, "le texte de ma partition n'est pas touché").toBeNull();
      expect(ecrituresSetlist(db), "aucune écriture de setlist").toEqual([]);
    });

    // Timothée, 19/12/2026 : sur un scan, l'aide de la première prise dit de toucher un accord (pas une ligne).
    test(`BC-7b, première ouverture sur un scan 简谱 (${zh ? "中文" : "FR"}) : l'aide dit de toucher un accord ; l'accord touché la range`, async ({ page }) => {
      await ouvrir(page, 2, { scan: true, zh, aide: true });
      await expect(onStage(page, "[data-jianpu-fenetre]").first()).toBeVisible({ timeout: 20_000 });
      await entrerCrayon(page);
      await bascule(page).click();
      const aide = page.locator('[data-note-retouche="aide"]');
      await expect(aide.getByRole("status")).toHaveText(zh ? "「和弦」和「歌词」只修改你自己的版本，别人看不到。点一个和弦来修改。" : "Accord et Paroles modifient ta version du chant, pour toi seul. Touche un accord.");
      await capture(page, `bc7b-aide-scan-${zh ? "zh" : "fr"}`);
      // Toucher un accord la range, comme toucher une ligne sur les paroles (Timothée, 19/12/2026).
      await toucherCalque(page, ZH);
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(page.locator("[data-note-retouche]"), "elle ne revient pas, pavé fermé sans rien changer").toHaveCount(0);
    });
  }

  test("BC-7b, Paroles pris puis page de scan : la note dit que seuls les accords se modifient, Accord ou « Afficher les paroles »", async ({ page }) => {
    const db = await ouvrir(page, 1, { scan: true });
    await expect(lignes(page).or(onStage(page, "[data-copy-line]")).first()).toBeVisible();
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await expect(outil(page, "paroles")).toHaveAttribute("aria-pressed", "true");
    const scan = onStage(page, "[data-jianpu-fenetre]");
    for (let k = 0; k < 12 && !(await scan.count()); k++) await page.keyboard.press("ArrowRight");
    await expect(scan.first()).toBeVisible();
    const note = page.locator('[data-note-retouche="scan"]');
    await expect(note).toContainText("Sur la 简谱, seuls les accords se modifient : prends Accord, ou affiche les paroles.");
    await expect(note.getByRole("button", { name: "Afficher les paroles" })).toBeVisible();
    await expect(outil(page, "paroles")).toBeDisabled();
    await outil(page, "accord").click();
    await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
    await expect(onStage(page, "[data-jianpu-retouche-zone]").first()).toBeVisible();
    expect(db.writes.filter((w) => w.path.startsWith("partitions") || w.path.startsWith("setlists"))).toEqual([]);
  });

  test("BC-7b, hors du Crayon : toucher un accord du scan n'ouvre pas le pavé et rien ne s'écrit", async ({ page }) => {
    const db = await ouvrir(page, 2, { scan: true });
    await expect(onStage(page, "[data-jianpu-fenetre]").first()).toBeVisible({ timeout: 20_000 });
    await expect(onStage(page, "[data-jianpu-retouche-zone]")).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });

  test("BC-5, vue Plan : Accord et Paroles sont grisés, la note le dit, « Afficher les paroles » rend les lignes", async ({ page }) => {
    await ouvrir(page);
    await page.locator('[data-ilot-bouton="options"]').click();
    await page.locator('[data-options-affichage] [data-option="structure"]').click();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-options-affichage]")).toHaveCount(0);
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(outil(page, "paroles")).toBeDisabled();
    const note = page.locator('[data-note-retouche="plan"]');
    await expect(note).toContainText("Affiche les paroles pour modifier.");
    await expect(lignes(page)).toHaveCount(0);
    await capture(page, "bc5-vue-plan");
    await note.getByRole("button", { name: "Afficher les paroles" }).click();
    await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
    await expect(outil(page, "accord")).toBeEnabled();
    await expect(lignes(page).first()).toBeVisible();
  });

  test("BC-5, enchaînement de deux chants : il n'a pas de partition à moi, les outils sont grisés et rien ne s'écrit", async ({ page }) => {
    const fusion = {
      type: "fusion", songSlug: "", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
      fusionSongs: [
        { songSlug: FR, keyOverride: null, structureOverride: null, sectionNotes: {} },
        { songSlug: "一生爱你", keyOverride: null, structureOverride: null, sectionNotes: {} },
      ],
      mixedStructure: [{ songSlug: FR, sectionId: "chorus-3" }, { songSlug: "一生爱你", sectionId: "chorus-3" }],
    };
    const db = await ouvrir(page, 1, { docs: { [`setlists/${ID}`]: { ...docs[`setlists/${ID}`], items: [fusion, item(ZH, 2)] } } });
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(outil(page, "paroles")).toBeDisabled();
    await expect(page.locator('[data-note-retouche="pasIci"]')).toContainText("Cette page ne se modifie pas ici.");
    await expect(lignes(page)).toHaveCount(0);
    await capture(page, "bc5-enchainement");
    expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
  });

  test("BC-5, thème sombre : les cadres et le pavé d'accord se lisent (capture à regarder)", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("perf-theme", "dark"));
    await ouvrir(page);
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(lignes(page).first()).toBeVisible();
    await capture(page, "bc5-sombre-cadres");
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    await f.getByRole("button", { name: "F#m", exact: true }).first().click();
    await f.getByRole("button", { name: "/ basse" }).click();
    const valider = f.getByRole("button", { name: "Valider l'accord" });
    await expect(valider).toBeInViewport({ ratio: 1 });
    // Les boutons collés ont le fond de la feuille : rien du pavé ne se lit au travers.
    const fonds = await valider.evaluate((el) => [getComputedStyle(el.parentElement!).backgroundColor, getComputedStyle(el.closest("[data-vaul-drawer]")!).backgroundColor]);
    expect(fonds[0], "fond des boutons collés : opaque, celui de la feuille").toMatch(/^rgb\(/);
    expect(fonds[0]).toBe(fonds[1]);
    await capture(page, "bc5-sombre-pave");
  });

  test("BC-5, texte agrandi (réglage de l'app) : à 140 % le filet reste dans l'interligne, le cadre autour de la section", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("perf-font-scale", "1.4"));
    await ouvrir(page);
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(lignes(page).first()).toBeVisible();
    // Le filet d'une ligne : 1 px, posé 2 px au-dessus d'elle, dans le blanc laissé sous la ligne d'avant.
    await allerAuPassage(page, "verse-2-1"); // à 140 % le téléphone ne garde que l'Intro en première page
    const filet = await lignes(page).filter({ hasText: "planait" }).first().evaluate((el) => { const f = getComputedStyle(el, "::after"); return [f.top, f.height, f.backgroundImage.startsWith("repeating-linear-gradient"), getComputedStyle(el.parentElement!, "::after").borderTopStyle]; });
    expect(filet).toEqual(["-2px", "1px", true, "dashed"]);
    await capture(page, "bc5-texte-agrandi");
  });

  test("BC-5, relecture : une ligne déjà retouchée garde son filet de marge quand l'outil est pris", async ({ page }) => {
    const mienne = { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: ABBA.replace("planait", "flottait"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
    await ouvrir(page, 1, { docs: { [MA_PARTITION(FR)]: mienne } });
    await entrerCrayon(page);
    const marquee = onStage(page, '[data-marque="moi"]').filter({ hasText: "flottait" }).first();
    const signe = () => marquee.evaluate((el) => { const s = getComputedStyle(el, "::before"); return [s.borderLeftStyle, s.borderLeftWidth, s.left, Math.round(parseFloat(s.height)) === Math.round(el.getBoundingClientRect().height)]; });
    await expect(marquee).toBeVisible();
    expect(await signe(), "avec les traits").toEqual(["solid", "2px", "-8px", true]);
    await bascule(page).click();
    await expect(marquee).toHaveAttribute("data-ligne-crayon");
    expect(await signe(), "outil Accord pris : le filet de marge tient toute la ligne").toEqual(["solid", "2px", "-8px", true]);
  });

  test("BC-5, relecture : deux lignes d'accords seuls qui se suivent gardent chacune leur touche", async ({ page }) => {
    const mienne = { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: ABBA.replace("[F#m]  [D]  [A]\n", "[F#m]  [D]  [A]\n[Bm]  [E]\n"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
    expect(mienne.content).toContain("[Bm]  [E]");
    await ouvrir(page, 1, { docs: { [MA_PARTITION(FR)]: mienne } });
    await entrerCrayon(page);
    await bascule(page).click();
    const intro = lignes(page, '[data-section-uids~="intro-1-0"]');
    await expect(intro).toHaveCount(2);
    const [a, b] = [(await intro.nth(0).boundingBox())!, (await intro.nth(1).boundingBox())!];
    const texte = (y: number) => page.evaluate(([x, yy]) => document.elementFromPoint(x, yy)?.closest("[data-ligne-accords]")?.textContent ?? "", [a.x + 40, y]);
    expect(await texte(a.y + a.height - 3), "le bas de la première ligne reste à elle").toContain("F#m");
    expect(await texte(b.y + 3), "le haut de la seconde reste à elle").toContain("Bm");
    await page.mouse.click(a.x + 40, a.y + a.height - 3);
    await expect(feuille(page).getByRole("button", { name: "F#m", exact: true }).first()).toBeVisible();
  });

  test("BC-5, ligne très longue : elle passe à la ligne dans son cadre, et la feuille montre tous ses mots sans déborder", async ({ page }) => {
    const longue = "Bien a[F#m]vant l'Esprit qui pla[D]nait sur la terre et sur les eaux, bien avant les montagnes, les [A]vallées, les fleuves et les mers, bien avant tout ce qui res[E]pire";
    const mienne = { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: ABBA.replace(/^.*planait.*$/m, longue), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
    expect(mienne.content).toContain("tout ce qui res[E]pire");
    await ouvrir(page, 1, { docs: { [MA_PARTITION(FR)]: mienne } });
    await entrerCrayon(page);
    await bascule(page).click();
    const ligne = lignes(page).filter({ hasText: "fleuves" }).first();
    await expect(ligne).toBeVisible();
    const largeur = page.viewportSize()!.width;
    const cadre = (await ligne.boundingBox())!;
    expect(cadre.x + cadre.width, "la ligne ne sort pas de l'écran").toBeLessThanOrEqual(largeur);
    await capture(page, "bc5-ligne-longue-lecteur");
    await ligne.click();
    const f = feuille(page);
    await expect(f.getByText("fleuves")).toBeVisible();
    await expect.poll(() => f.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), { message: "la feuille ne déborde pas en largeur" }).toBe(true);
    await expect(f.getByRole("button", { name: "Valider", exact: true })).toBeInViewport({ ratio: 1 });
    await capture(page, "bc5-ligne-longue-feuille");
  });

  test("je lis la partition d'un autre : « Garder une copie » d'abord, puis la ligne se touche", async ({ page }) => {
    const db = await ouvrir(page, 1, { docs: {
      [`partitions/${AUTRE.uid}__${FR}`]: { slug: FR, ownerUid: AUTRE.uid, ownerName: AUTRE.planningName, base: ABBA, content: ABBA.replace("planait", "voguait"), structure: null, key: null, traits: [], sharedWith: [MOI.uid], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
      [`partitions/${MOI.uid}__choix`]: { choices: { [FR]: AUTRE.uid }, partageTout: [] },
    } });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "voguait" }).first()).toBeVisible();
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(lignes(page)).toHaveCount(0);
    const note = page.locator('[data-note-retouche="partagee"]');
    await expect(note).toContainText("Tu lis la partition de Fulbert N.");
    await note.getByRole("button", { name: "Garder une copie" }).click();
    await expect.poll(() => db.doc(MA_PARTITION(FR))).toMatchObject({ ownerUid: MOI.uid, content: ABBA.replace("planait", "voguait") });
    await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
    await expect(outil(page, "accord")).toBeEnabled();
    await expect(lignes(page).first()).toBeVisible();
    expect(ecrituresSetlist(db)).toEqual([]);
  });

  test("BC-4, clavier : Échap ferme sans rien écrire, Suppr et ⌫ retirent l'accord choisi, Entrée valide l'accord puis enregistre", async ({ page }) => {
    const db = await ouvrir(page);
    await entrerCrayon(page);
    await bascule(page).click();
    const ligne = lignes(page).filter({ hasText: "planait" }).first();
    const f = feuille(page);
    const puce = (nom: string) => f.getByRole("button", { name: nom, exact: true });
    await ligne.click();
    await expect(f).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(f).toBeHidden();
    await expect(outil(page, "accord"), "le Crayon garde son outil").toHaveAttribute("aria-pressed", "true");
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);

    await ligne.click();
    await puce("F#m").first().click();
    await expect(f.getByRole("button", { name: "Valider l'accord" })).toBeVisible();
    // Ce qui entoure l'accord choisi se touche (44 px) : les deux flèches et « Supprimer l'accord ».
    for (const nom of ["◀", "▶", "Supprimer l'accord"]) {
      const b = (await f.getByRole("button", { name: nom }).boundingBox())!;
      expect(Math.min(b.width, b.height), `« ${nom} » : 44 px`).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press("Delete");
    await expect(puce("F#m"), "Suppr retire l'accord choisi").toHaveCount(0);
    await puce("D").first().click();
    await expect(f.getByRole("button", { name: "Valider l'accord" })).toBeVisible();
    await page.keyboard.press("Backspace");
    await expect(puce("D"), "⌫ fait la même chose").toHaveCount(0);
    await puce("A").first().click();
    await puce("G").click();
    // Entrée tenue (répétition du clavier) : une seule étape, la ligne ne s'enregistre pas dans la foulée.
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(f.getByRole("button", { name: "Valider l'accord" }), "Entrée valide l'accord").toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(f).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(f, "Entrée enregistre la ligne").toBeHidden();
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("Bien avant l'Esprit qui planait sur la [G]terre,");
  });

  test("BC-4, clavier des paroles : Entrée dans le champ valide les paroles sans retour à la ligne, Entrée encore enregistre ; Suppr y efface du texte", async ({ page }) => {
    const db = await ouvrir(page);
    await entrerCrayon(page);
    await bascule(page).click();
    await outil(page, "paroles").click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    const champ = f.locator("textarea");
    await expect(champ).toBeFocused();
    await expect(champ).toHaveAttribute("enterkeyhint", "done");
    const paroles = (await champ.inputValue()).replace("planait", "flottait");
    await champ.fill(`${paroles}X`);
    await page.keyboard.press("Backspace");
    await expect(champ, "⌫ dans le champ efface une lettre, rien d'autre").toHaveValue(paroles);
    await page.keyboard.press("Enter");
    await expect(champ, "Entrée valide les paroles").toHaveCount(0);
    await expect(f).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(f).toBeHidden();
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("Bien a[F#m]vant l'Esprit qui [D]flottait sur la [A]terre,");
    expect(String(db.doc(MA_PARTITION(FR))!.content).split("\n")).toHaveLength(ABBA.split("\n").length);
  });

  test("BC-5, cadres : en prenant l'outil rien ne bouge, aucun trait de cadre ne passe dans une ligne, l'Intro d'accords seuls se touche sur 44 px", async ({ page }) => {
    await ouvrir(page);
    await entrerCrayon(page);
    // Haut et hauteur : en largeur la ligne touchable déborde de 6 px de chaque côté depuis BC-1, le texte ne bouge pas.
    const boites = () => onStage(page, "[data-trait-ligne]").evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.y * 10), Math.round(r.height * 10)]; }));
    const avant = await boites();
    await bascule(page).click();
    await expect(lignes(page).first()).toBeVisible();
    expect(await boites(), "les lignes gardent leur place et leur taille : les pages ne se recoupent pas").toEqual(avant);
    const intro = lignes(page, '[data-section-uids~="intro-1-0"]').first();
    await expect(intro).toHaveAttribute("data-ligne-accords", "");
    const dessin = await intro.evaluate((el) => {
      const ligne = getComputedStyle(el);
      const cadre = getComputedStyle(el.parentElement!, "::after");
      return { dansLaLigne: [ligne.outlineStyle, ligne.borderTopWidth], cadre: [cadre.borderTopStyle, cadre.top, cadre.bottom], hauteur: el.getBoundingClientRect().height };
    });
    expect(dessin.dansLaLigne, "plus de cadre tracé dans la ligne, sur le haut des accords").toEqual(["none", "0px"]);
    expect(dessin.cadre, "le cadre de la section passe dans l'interligne, hors des lignes").toEqual(["dashed", "-3px", "-2px"]);
    expect(dessin.hauteur, "une ligne d'accords seuls est basse").toBeLessThan(24);
    // La cible déborde de la ligne : 44 px de haut pour une Intro d'une ligne, que rien ne borde.
    const b = (await intro.boundingBox())!;
    const touche = (y: number) => page.evaluate(([x, yy]) => !!document.elementFromPoint(x, yy)?.closest("[data-ligne-accords]"), [b.x + 40, y]);
    expect(await touche(b.y - 13), "13 px au-dessus").toBe(true);
    expect(await touche(b.y + b.height + 13), "13 px au-dessous").toBe(true);
    expect(await intro.evaluate((el) => parseFloat(getComputedStyle(el, "::after").height)), "hauteur de la cible").toBeGreaterThanOrEqual(44);
    expect(await touche(b.y - 20), "pas plus haut").toBe(false);
    await capture(page, "bc5-cadres-fr");
    await page.mouse.click(b.x + 40, b.y + b.height + 10);
    await expect(feuille(page)).toBeVisible();
    await expect(feuille(page).getByText("Ligne instrumentale")).toBeVisible();
  });

  test("BC-5, cadres (ZH) : un cadre par section, un filet entre deux lignes, rien dans les lignes", async ({ page }) => {
    await ouvrir(page, 2);
    await entrerCrayon(page);
    await bascule(page).click();
    const l = lignes(page);
    await expect(l.first()).toBeVisible();
    const dessin = await l.nth(1).evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el, "::after").top, getComputedStyle(el, "::after").height, getComputedStyle(el.parentElement!, "::after").borderTopStyle]);
    expect(dessin).toEqual(["none", "-2px", "1px", "dashed"]);
    await capture(page, "bc5-cadres-zh");
  });

  test("BC-5, pavé d'accord : « / basse » ouvert, « Valider l'accord » reste à l'écran ; les flèches ↶ ↷ sont grisées tant que l'outil est pris", async ({ page }) => {
    await ouvrir(page);
    const planait = onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first();
    await expect(planait).toBeVisible();
    await entrerCrayon(page);
    // Un trait, pour que « Annuler » ait quelque chose à défaire.
    const t = (await planait.boundingBox())!;
    await page.mouse.move(t.x + 20, t.y + t.height / 2);
    await page.mouse.down();
    await page.mouse.move(t.x + 80, t.y + t.height / 2 + 2, { steps: 6 });
    await page.mouse.up();
    const annuler = page.locator("[data-crayon-barre]").getByRole("button", { name: "Annuler", exact: true }).first();
    await expect(annuler).toBeEnabled();
    await bascule(page).click();
    await expect(annuler, "avec l'outil Accord, la flèche ne déferait qu'un trait").toBeDisabled();
    await bascule(page).click();
    await expect(annuler, "de retour aux traits").toBeEnabled();
    await bascule(page).click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    await f.getByRole("button", { name: "F#m", exact: true }).first().click();
    await f.getByRole("button", { name: "/ basse" }).click();
    const valider = f.getByRole("button", { name: "Valider l'accord" });
    await page.waitForTimeout(500); // la feuille finit de monter avant la mesure
    await expect(valider, "sans faire défiler la feuille").toBeInViewport({ ratio: 1 });
    await expect(f.getByRole("button", { name: "Annuler", exact: true })).toBeInViewport({ ratio: 1 });
    await capture(page, "bc5-pave-basse");
    // Les touches de la basse viennent d'elles-mêmes à l'écran, au-dessus des boutons : elle se choisit sans chercher.
    const basseE = f.getByRole("button", { name: "E", exact: true }).last();
    await expect(basseE).toBeInViewport({ ratio: 1 });
    expect((await basseE.boundingBox())!.y + (await basseE.boundingBox())!.height, "pas sous les boutons collés").toBeLessThanOrEqual((await valider.boundingBox())!.y);
    await basseE.click();
    await valider.click();
    await expect(f.getByRole("button", { name: "F#m/E", exact: true })).toBeVisible();
  });

  test("BC-4, zone sûre : les boutons de la feuille restent au-dessus de la barre d'accueil (simulée, 34 px)", async ({ page }) => {
    await ouvrir(page);
    await page.evaluate(() => document.documentElement.style.setProperty("--sab-retenue", "34px"));
    await entrerCrayon(page);
    await bascule(page).click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    const valider = f.getByRole("button", { name: "Valider", exact: true });
    await expect(valider).toBeVisible();
    await page.waitForTimeout(500); // la feuille finit de monter avant la mesure
    const b = (await valider.boundingBox())!;
    expect(page.viewportSize()!.height - (b.y + b.height), "marge sous « Valider »").toBeGreaterThanOrEqual(34 + 16);
  });

  test("relecture, tonalité : dans une setlist en Do, la feuille montre les accords affichés et enregistre l'accord ramené à la tonalité du chant", async ({ page }) => {
    const enDo = { ...docs[`setlists/${ID}`], items: [{ ...item(FR, 1, STRUCTURE), keyOverride: "C" }, item(ZH, 2)] };
    const db = await ouvrir(page, 1, { docs: { [`setlists/${ID}`]: enDo } });
    await entrerCrayon(page);
    await bascule(page).click();
    await lignes(page).filter({ hasText: "planait" }).first().click();
    const f = feuille(page);
    // La (du chant) → Do (de la setlist) : F#m, D, A se lisent Am, F, C.
    await expect(f).toContainText("Tonalité affichée : C");
    await f.getByRole("button", { name: "F", exact: true }).first().click();
    await f.getByRole("button", { name: "G", exact: true }).click();
    await f.getByRole("button", { name: "Valider l'accord" }).click();
    await f.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(f).toBeHidden();
    // Sol en Do = Mi en La : ma partition s'écrit dans la tonalité du chant, la page montre Sol.
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("Bien a[F#m]vant l'Esprit qui [E]planait sur la [A]terre,");
    await expect(onStage(page, '[data-marque="moi"]').filter({ hasText: "planait" })).toContainText("G");
  });

  test("relecture, je lis le chant d'origine alors que j'ai ma partition : les outils sont grisés, « Lire ma partition » les rend, rien n'est écrasé", async ({ page }) => {
    const mienne = ABBA.replace("planait", "voguait");
    const db = await ouvrir(page, 1, { docs: {
      [MA_PARTITION(FR)]: { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: mienne, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
      [`partitions/${MOI.uid}__choix`]: { choices: { [FR]: "origine" }, partageTout: [] },
    } });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible();
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(outil(page, "paroles")).toBeDisabled();
    await expect(lignes(page)).toHaveCount(0);
    const note = page.locator('[data-note-retouche="autre"]');
    await expect(note).toContainText("Tu ne lis pas ta partition");
    await note.getByRole("button", { name: "Lire ma partition" }).click();
    await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
    await expect(outil(page, "accord")).toBeEnabled();
    await expect(lignes(page).filter({ hasText: "voguait" }).first()).toBeVisible();
    expect(db.doc(MA_PARTITION(FR))!.content, "ma partition n'a pas bougé").toBe(mienne);
  });

  test("relecture, ma partition d'un chant n'a pas pu être lue : en y arrivant le Crayon ouvert, Accord et Paroles sont grisés et rien ne s'écrit par-dessus", async ({ page }) => {
    const db = await ouvrir(page);
    // La lecture de ma partition du chant chinois est refusée (réseau, règles) ; celle du chant français passe.
    await page.route(PARTITIONS, (route) => (route.request().method() === "GET" && decodeURIComponent(route.request().url()).includes(`__${ZH}`)
      ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refus" } }) })
      : route.fallback()));
    await page.reload();
    await attendreLecteur(page);
    await montrerIlots(page);
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(lignes(page).first()).toBeVisible();
    // Jusqu'au chant chinois, Crayon ouvert.
    const titre = onStage(page, "[data-copy-line]").filter({ hasText: "切" });
    for (let k = 0; k < 12 && !(await titre.count()); k++) await page.keyboard.press("ArrowRight");
    await expect(titre.first()).toBeVisible();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(page.locator('[data-note-retouche="indispo"]')).toContainText("Partition indisponible pour le moment");
    await expect(lignes(page)).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });

  test("relecture, réseau lent : un trait encore en route n'est pas perdu par la retouche qui suit", async ({ page }) => {
    const db = await ouvrir(page);
    const ligne = onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first();
    await expect(ligne).toBeVisible();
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

  test("réseau coupé : la retouche attend dans la file (« En attente ») et part au retour du réseau", async ({ page }) => {
    const db = await ouvrir(page);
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
    await expect(page.locator('[data-etat-traits="en-attente"]')).toBeVisible();
    await expect(onStage(page, '[data-marque="moi"]').filter({ hasText: "flottait" })).toHaveCount(1);
    expect(await page.evaluate((k) => localStorage.getItem(k), `gcc-partitions-en-attente:${MOI.uid}`)).toContain(FR);
    expect(db.doc(MA_PARTITION(FR))).toBeUndefined();
    await page.unroute(PARTITIONS, coupure);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("flottait");
    await expect(page.locator('[data-etat-traits="enregistre"]')).toBeVisible();
  });

  for (const langue of ["fr", "zh"] as const) {
    test(`BC-4, première ouverture (${langue.toUpperCase()}) : une ligne d'aide dit que Accord et Paroles modifient ma version ; elle se range et ne revient pas`, async ({ page }) => {
      const zh = langue === "zh";
      await ouvrir(page, zh ? 2 : 1, { zh, aide: true });
      await entrerCrayon(page);
      await expect(page.locator("[data-note-retouche]"), "rien tant qu'on trace").toHaveCount(0);
      await bascule(page).click();
      const aide = page.locator('[data-note-retouche="aide"]');
      await expect(aide.getByRole("status")).toHaveText(zh ? "「和弦」和「歌词」只修改你自己的版本，别人看不到。点一行来修改。" : "Accord et Paroles modifient ta version du chant, pour toi seul. Touche une ligne.");
      const b = (await aide.locator("> div").boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
      const compris = aide.getByRole("button", { name: zh ? "知道了" : "Compris" });
      expect((await compris.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await capture(page, `bc4-aide-${langue}`);
      if (zh) {
        // Toucher une ligne la range aussi.
        await lignes(page).last().click();
        await expect(feuille(page)).toBeVisible();
        await page.keyboard.press("Escape");
      } else await compris.click();
      await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
      // Revenir aux traits puis reprendre l'outil : elle ne revient pas, ni après un rechargement.
      await bascule(page).click();
      await bascule(page).click();
      await expect(lignes(page).first()).toBeVisible();
      await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("perf-retouche-aide-vue"))).toBe("1");
    });

    test(`agencement (${langue.toUpperCase()}) : la barre tient avec ses deux outils (44 px), la mise en page ne bouge pas, la feuille tient dans l'écran au-dessus du lecteur`, async ({ page }) => {
      const zh = langue === "zh";
      await ouvrir(page, zh ? 2 : 1, { zh });
      await entrerCrayon(page);
      const v = page.viewportSize()!;
      const dansLEcran = async (quoi: string) => {
        const boites = await page.locator("[data-crayon-barre] button, [data-crayon-barre-bas] button").evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { g: r.left, d: r.right, nom: b.getAttribute("aria-label") ?? b.textContent }; }));
        for (const b of boites) expect(b.g >= 0 && b.d <= v.width + 0.5, `${quoi} : « ${b.nom} » dans l'écran (${Math.round(b.g)}–${Math.round(b.d)})`).toBe(true);
      };
      await dansLEcran("traits");
      const premiere = onStage(page, "[data-trait-ligne]").first();
      const avant = (await premiere.boundingBox())!;
      const boiteBascule = (await bascule(page).boundingBox())!;
      expect(Math.min(boiteBascule.width, boiteBascule.height)).toBeGreaterThanOrEqual(44);
      await bascule(page).click();
      await dansLEcran("retouche");
      for (const o of ["accord", "paroles"] as const) {
        const b = (await outil(page, o).boundingBox())!;
        expect(Math.min(b.width, b.height), `outil ${o} : 44 px`).toBeGreaterThanOrEqual(44);
      }
      // Les lignes prennent un cadre sans changer de place : pas de nouvelle mise en page, les traits restent sur leurs mots.
      await expect(lignes(page).first()).toBeVisible();
      const apres = (await premiere.boundingBox())!;
      expect(Math.abs(apres.y - avant.y)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(apres.height - avant.height)).toBeLessThanOrEqual(0.5);
      // BC-5 : le cadre est celui de la section (un filet entre deux lignes), plus un contour dans chaque ligne.
      expect(await lignes(page).first().evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el.parentElement!, "::after").borderTopStyle])).toEqual(["none", "dashed"]);
      await capture(page, `bc1-outils-${langue}`);
      await outil(page, zh ? "paroles" : "accord").click();
      await lignes(page).nth(1).click();
      const f = feuille(page);
      await expect(f).toBeVisible();
      await page.waitForTimeout(500); // la feuille finit de monter avant la mesure
      const boite = (await f.boundingBox())!;
      expect(boite.x).toBeGreaterThanOrEqual(-0.5);
      expect(boite.x + boite.width).toBeLessThanOrEqual(v.width + 0.5);
      expect(boite.y).toBeGreaterThanOrEqual(-0.5);
      expect(boite.y + boite.height).toBeLessThanOrEqual(v.height + 0.5);
      // Au-dessus du lecteur : c'est bien la feuille qui est sous le doigt en son centre.
      expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[role=dialog]"), [boite.x + boite.width / 2, boite.y + boite.height / 2])).toBe(true);
      await capture(page, `bc1-feuille-${langue}`);
      // Échap ferme la feuille et laisse le Crayon ouvert.
      await page.keyboard.press("Escape");
      await expect(f).toBeHidden();
      await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
      await expect(outil(page, zh ? "paroles" : "accord")).toHaveAttribute("aria-pressed", "true");
    });
  }
});

// BC-7c (docs/spec-ma-version-gcc-louange.md) : sous « Le chant a changé ici », « Garder la mienne » et « Prendre celle
// du chant », Crayon ouvert sur « Modifier accords et paroles » seulement ; hors du Crayon, la mention sans boutons.
test.describe("GCC Louange, BC-7c : régler un conflit dans une setlist", () => {
  // Le culte et moi avons changé la même ligne (le chant dit « planait »).
  const CULTE = ABBA.replace("planait sur la", "glissait sur la");
  const MIENNE = ABBA.replace("planait sur la", "flottait sur la");
  const conflit = {
    [`setlists/${ID}`]: { ...docs[`setlists/${ID}`], items: [{ ...item(FR, 1), contentOverride: CULTE }, item(ZH, 2)] },
    [MA_PARTITION(FR)]: { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: MIENNE, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
  };
  const mention = (page: Page) => onStage(page, "[data-conflit-mention]");

  for (const [zh, bouton, garde] of [[false, "Garder la mienne", "flottait"], [true, "采用诗歌的版本", "glissait"]] as const) {
    test(`${zh ? "中文, « 采用诗歌的版本 »" : "FR, « Garder la mienne »"} : hors du Crayon la mention seule ; Crayon › Accord, le bouton règle le conflit dans ma partition, la setlist n'est pas écrite`, async ({ page }) => {
      const db = await ouvrir(page, 1, { docs: conflit, zh });
      await allerAuPassage(page, "verse-2-1");
      await expect(mention(page)).toContainText(zh ? "此处的诗歌已有更新" : "Le chant a changé ici");
      await expect(mention(page).getByRole("button"), "hors du Crayon, pas de boutons").toHaveCount(0);
      await entrerCrayon(page);
      await expect(mention(page).getByRole("button"), "Crayon, outil des traits : pas de boutons").toHaveCount(0);
      await bascule(page).click();
      await expect(mention(page).getByRole("button")).toHaveCount(2);
      await capture(page, `bc7c-conflit-${zh ? "zh" : "fr"}`);
      await mention(page).getByRole("button", { name: bouton }).click();
      // L'écriture se voit à la couche du dessous, qui devient celle du culte (« Garder la mienne » laisse mon texte tel quel).
      await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.base ?? ""), { timeout: 15_000, message: "la couche du dessous devient celle du culte" }).toContain("glissait sur la");
      expect(String(db.doc(MA_PARTITION(FR))!.content)).toContain(`qui [D]${garde} sur la`);
      await expect(mention(page)).toHaveCount(0);
      await expect(onStage(page, "[data-copy-line]").filter({ hasText: `${garde} sur la` }).first()).toBeVisible();
      expect(ecrituresSetlist(db), "aucune écriture de setlist").toEqual([]);
    });
  }
});


// BC-8 (docs/spec-ma-version-gcc-louange.md) : « Essayer dans Ma version » revient dans le volet Harmonie de l'app. L'idée
// se pose dans ma partition, pour moi ; mêmes gardes que le Crayon ; pas sur un scan 简谱.
test.describe("GCC Louange, BC-8 : Essayer dans Ma version, dans le volet Harmonie d'une setlist", () => {
  const volet = (page: Page) => page.locator("[data-idees-harmonie]");
  const essayer = (page: Page, zh = false) => volet(page).getByRole("button", { name: zh ? "在我的版本中试试" : "Essayer dans Ma version", exact: true });
  const sansAccords = (source: string) => source.replace(/\[[^\]]*\]/g, "");
  const ouvrirVolet = async (page: Page) => {
    await onStage(page, "[data-section-nom-bouton]").first().click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
  };
  /** Les cartes qui portent le bouton, dans tout le volet ou dans le bloc d'un passage. */
  const cartes = (page: Page, dans: Locator = volet(page)) => dans.locator("[data-suggestion]").filter({ has: page.getByRole("button", { name: "Essayer dans Ma version", exact: true }) });
  /** Les accords « Avant » ou « Après » d'une carte, tels qu'elle les dit (tonalité jouée). */
  const lire = async (carte: Locator, quoi: "avant" | "apres") => (await carte.locator(`[data-${quoi}] .font-chord`).innerText()).split("–").map((c) => c.trim());
  const accordsDe = (texte: string) => [...texte.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1]);
  /** L'accord `nom`, et lui seul (ni « F#m » pour « F#m7 », ni une lettre des paroles), dans les sections de la scène. */
  const accord = (page: Page, nom: string, dans = "[data-section-uids]") => onStage(page, `${dans} [data-accord-touchable]`).filter({ hasText: new RegExp(`^${nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
  /** Les lignes que ma partition change au chant d'origine. */
  const lignesChangees = (mienne: string) => { const o = ABBA.split("\n"); return mienne.split("\n").flatMap((ligne, i) => (ligne === o[i] ? [] : [{ ligne, etait: o[i] }])); };
  /** La carte « avant → après » de l'Intro (« [F#m]  [D]  [A] ») : « D – A → D – Dm – A » l'allonge ; « A → A2 » (l'accord
   *  « 2 », qui prend aussi le D) touche l'accord d'après. */
  const carteDe = async (page: Page, avant: string, apres: string) => {
    for (const c of await cartes(page, volet(page).locator('[data-passage-uids~="intro-1-0"]')).all()) if ((await lire(c, "avant")).join(" ") === avant && (await lire(c, "apres")).join(" ") === apres) return c;
    throw new Error(`pas de carte « ${avant} → ${apres} » dans l'Intro`);
  };
  const poser = async (page: Page, db: FakeDb, carte: Locator) => {
    await carte.getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
    await expect(volet(page)).toHaveCount(0);
    await expect.poll(() => typeof db.doc(MA_PARTITION(FR))?.content).toBe("string");
    return String(db.doc(MA_PARTITION(FR))!.content);
  };

  for (const zh of [false, true]) {
    test(`chant ${zh ? "中文" : "FR"} : le bouton pose l'idée dans ma partition, paroles intactes ; le volet se ferme, la setlist n'est pas écrite`, async ({ page }) => {
      const slug = zh ? ZH : FR;
      const origine = readFileSync(`content/songs/${slug}.cho`, "utf8");
      const db = await ouvrir(page, zh ? 2 : 1, { zh });
      await ouvrirVolet(page);
      const bouton = essayer(page, zh).first();
      await expect(bouton).toBeVisible();
      const b = (await bouton.boundingBox())!;
      expect(b.x, "le bouton tient dans l'écran").toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
      await capture(page, `bc8-essayer-${zh ? "zh" : "fr"}`);
      await bouton.click();
      await expect(volet(page)).toHaveCount(0);
      await expect.poll(() => typeof db.doc(MA_PARTITION(slug))?.content).toBe("string");
      const mienne = String(db.doc(MA_PARTITION(slug))!.content);
      expect(mienne, "des accords ont changé").not.toBe(origine);
      expect(sansAccords(mienne), "les paroles et le reste du chant ne bougent pas").toBe(sansAccords(origine));
      expect(db.doc(MA_PARTITION(slug))!.ownerUid).toBe(MOI.uid);
      expect(ecrituresSetlist(db), "aucune écriture de setlist").toEqual([]);
      await capture(page, `bc8-pose-${zh ? "zh" : "fr"}`);
    });
  }

  test("chant joué dans une autre tonalité (G au lieu de A), motif qui s'allonge : l'idée s'écrit dans la tonalité d'origine, paroles intactes", async ({ page }) => {
    const enA = (accords: string[]) => accords.map((c) => transposeChord(c, semitonesTo("G", "A"), "A"));
    const db = await ouvrir(page, 1, { docs: { [`setlists/${ID}`]: { ...docs[`setlists/${ID}`], items: [{ ...item(FR, 1, STRUCTURE), keyOverride: "G" }, item(ZH, 2)] } } });
    await ouvrirVolet(page);
    // La carte dit son idée dans la tonalité jouée (« C – G → C – Cm – G ») : on prend celle dont le motif s'allonge.
    let carte = cartes(page).first(), avant: string[] = [], apres: string[] = [];
    for (const c of await cartes(page).all()) {
      [carte, avant, apres] = [c, await lire(c, "avant"), await lire(c, "apres")];
      if (apres.length > avant.length) break;
    }
    expect(apres.length, "une idée dont le motif s'allonge").toBeGreaterThan(avant.length);
    expect(enA(apres), "en G et en A, les accords ne s'écrivent pas pareil").not.toEqual(apres);
    const mienne = await poser(page, db, carte);
    expect(sansAccords(mienne), "les paroles et le reste du chant ne bougent pas").toBe(sansAccords(ABBA));
    // Ma partition reste écrite en A : chaque ligne changée portait « avant » et porte « après », ramenés de G en A.
    const changees = lignesChangees(mienne);
    expect(changees.length, "des accords ont changé").toBeGreaterThan(0);
    for (const { ligne, etait } of changees) {
      expect(accordsDe(etait).join(" "), "l'endroit de l'idée, dans le chant en A").toContain(enA(avant).join(" "));
      expect(accordsDe(ligne).join(" "), "l'idée, écrite en A").toContain(enA(apres).join(" "));
      expect(accordsDe(ligne).length, "les accords en trop s'ajoutent, aucun n'est perdu").toBe(accordsDe(etait).length + apres.length - avant.length);
    }
    expect(ecrituresSetlist(db), "aucune écriture de setlist").toEqual([]);
  });

  test("section jouée deux fois (le refrain) : l'idée vaut pour ses deux passages, aucune section n'est copiée", async ({ page }) => {
    const db = await ouvrir(page);
    await ouvrirVolet(page);
    const refrain = volet(page).locator('[data-passage-uids~="chorus-3-2"]');
    await expect(refrain, "un seul bloc pour les deux passages").toHaveAttribute("data-passage-uids", /chorus-3-4/);
    const carte = cartes(page, refrain).first();
    const avant = await lire(carte, "avant");
    const neuf = (await lire(carte, "apres")).find((c) => !avant.includes(c))!;
    expect(neuf, "un accord que le refrain n'avait pas").toBeTruthy();
    const mienne = await poser(page, db, carte);
    expect(sansAccords(mienne), "paroles intactes, pas de section en plus").toBe(sansAccords(ABBA));
    expect(db.doc(MA_PARTITION(FR))!.sectionOrigins ?? {}, "aucune section copiée pour un seul passage").toEqual({});
    for (const uid of ["chorus-3-2", "chorus-3-4"]) {
      await allerAuPassage(page, uid);
      await expect(accord(page, neuf, `[data-section-uids~="${uid}"]`).first()).toBeVisible();
    }
    expect(ecrituresSetlist(db)).toEqual([]);
  });

  for (const n of [1, 3]) {
    test(`chant présent deux fois dans la même tonalité, ${n === 1 ? "la première" : "la seconde"} fois : pas de « Essayer » (un volet pour les deux, qui peuvent ne pas lire le même texte)`, async ({ page }) => {
      const deuxFois = { ...docs[`setlists/${ID}`], items: [item(FR, 1, STRUCTURE), item(ZH, 2), item(FR, 3)] };
      const db = await ouvrir(page, n, { docs: { [`setlists/${ID}`]: deuxFois } });
      await ouvrirVolet(page);
      await expect(essayer(page)).toHaveCount(0);
      expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
    });
  }

  test("chant présent deux fois, la seconde dans une autre tonalité (G) : chaque tonalité a son volet, « Essayer » écrit ma partition du chant, en A", async ({ page }) => {
    const enA = (accords: string[]) => accords.map((c) => transposeChord(c, semitonesTo("G", "A"), "A"));
    const deuxFois = { ...docs[`setlists/${ID}`], items: [item(FR, 1, STRUCTURE), item(ZH, 2), { ...item(FR, 3), keyOverride: "G" }] };
    const db = await ouvrir(page, 3, { docs: { [`setlists/${ID}`]: deuxFois } });
    await ouvrirVolet(page);
    const carte = cartes(page).first();
    const avant = await lire(carte, "avant"), apres = await lire(carte, "apres");
    const neuf = apres.find((c) => !avant.includes(c))!;
    const mienne = await poser(page, db, carte);
    const changees = lignesChangees(mienne);
    expect(changees.length, "des accords ont changé").toBeGreaterThan(0);
    expect(accordsDe(changees[0].ligne).join(" "), "l'idée, écrite en A").toContain(enA(apres).join(" "));
    expect(sansAccords(mienne)).toBe(sansAccords(ABBA));
    // La page lue (la seconde fois, en G) montre l'idée ; une seule écriture de ma partition, aucune de la setlist.
    await expect(accord(page, neuf).first()).toBeVisible();
    expect(db.writes.filter((w) => w.path === MA_PARTITION(FR))).toHaveLength(1);
    expect(ecrituresSetlist(db)).toEqual([]);
  });

  test("réseau lent : pas de « Essayer » tant que l'idée d'avant n'est pas écrite ; la suivante s'y ajoute, posée sur le texte du moment", async ({ page }) => {
    const db = await ouvrir(page);
    await ouvrirVolet(page);
    // Deux idées de la même ligne (l'Intro) : la première l'allonge, la seconde touche l'accord d'après.
    let lacher = () => {};
    const retenue = new Promise<void>((r) => { lacher = r; });
    await page.route(PARTITIONS, async (route) => { if (route.request().method() !== "GET") await retenue; await route.fallback(); });
    await (await carteDe(page, "D A", "D Dm A")).getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
    await expect(volet(page)).toHaveCount(0);
    // L'écriture est en route : le volet se rouvre, sans bouton.
    await ouvrirVolet(page);
    await expect(essayer(page)).toHaveCount(0);
    lacher();
    // Écrite : le bouton revient dans le volet resté ouvert, et « A → A2 » vise le A d'après le Dm, pas le Dm.
    await expect(essayer(page).first()).toBeVisible();
    await (await carteDe(page, "A", "A2")).getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
    await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("[F#m]  [D2]  [Dm][A2]");
    expect(ecrituresSetlist(db)).toEqual([]);
  });

  // BC-8, point 2 (Timothée, 20/12/2026 : « Go pour les deux premiers points ») : sur réseau lent, la page gardait les
  // anciens accords jusqu'au retour de l'écriture, volet fermé, sans rien dire. L'idée se voit tout de suite ; refusée,
  // la page revient au texte d'avant.
  for (const refus of [false, true]) {
    test(`réseau lent, écriture ${refus ? "refusée (403) : l'idée se voit tout de suite, puis la page revient au texte d'avant" : "acceptée : l'idée se voit tout de suite, avant le retour de l'écriture"}`, async ({ page }) => {
      const db = await ouvrir(page);
      await ouvrirVolet(page);
      await expect(accord(page, "Dm"), "le chant n'a pas de Dm").toHaveCount(0);
      const ecrites = () => db.writes.filter((w) => w.path.startsWith("partitions"));
      let lacher = () => {};
      const retenue = new Promise<void>((r) => { lacher = r; });
      await page.route(PARTITIONS, async (route) => {
        if (route.request().method() === "GET") return route.fallback();
        await retenue;
        return refus ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refus" } }) }) : route.fallback();
      });
      await (await carteDe(page, "D A", "D Dm A")).getByRole("button", { name: "Essayer dans Ma version", exact: true }).click();
      await expect(volet(page)).toHaveCount(0);
      // L'écriture est retenue : rien n'est écrit, et la page montre déjà l'idée.
      await expect(accord(page, "Dm").first(), "l'idée se voit avant le retour de l'écriture").toBeVisible();
      expect(ecrites(), "rien n'est encore écrit").toEqual([]);
      lacher();
      if (refus) {
        await expect(page.getByText("Échec de l'enregistrement")).toBeVisible();
        await expect(accord(page, "Dm"), "refusée : la page revient au texte d'avant").toHaveCount(0);
        expect(ecrites(), "le refus n'a rien écrit").toEqual([]);
      } else {
        await expect.poll(() => String(db.doc(MA_PARTITION(FR))?.content ?? "")).toContain("[F#m]  [D]  [Dm][A]");
        await expect(accord(page, "Dm").first(), "écrite : l'idée reste à l'écran").toBeVisible();
      }
      expect(ecrituresSetlist(db)).toEqual([]);
    });
  }

  for (const zh of [false, true]) {
    test(`écran de 320 px (${zh ? "中文" : "FR"}) : le bouton tient dans sa carte, la carte dans l'écran`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await ouvrir(page, zh ? 2 : 1, { zh });
      await ouvrirVolet(page);
      const boutons = essayer(page, zh);
      await expect(boutons.first()).toBeVisible();
      for (const bouton of await boutons.all()) {
        const b = (await bouton.boundingBox())!;
        const c = (await bouton.locator("xpath=ancestor::*[@data-suggestion][1]").boundingBox())!;
        expect(b.x, "le bouton ne sort pas de sa carte à gauche").toBeGreaterThanOrEqual(c.x);
        expect(b.x + b.width, "ni à droite").toBeLessThanOrEqual(c.x + c.width + 0.5);
        expect(c.x, "la carte tient dans l'écran").toBeGreaterThanOrEqual(0);
        expect(c.x + c.width).toBeLessThanOrEqual(320.5);
      }
      // La feuille à mi-hauteur a sa moitié basse sous l'écran : la première carte monte en haut, où elle se voit.
      await boutons.first().locator("xpath=ancestor::*[@data-suggestion][1]").evaluate((el) => el.scrollIntoView({ block: "start" }));
      await capture(page, `bc8-320-${zh ? "zh" : "fr"}`);
    });
  }

  test("chant lu sur son scan 简谱 : le volet montre les idées, sans « Essayer »", async ({ page }) => {
    const db = await ouvrir(page, 2, { scan: true });
    await onStage(page, "[data-jianpu-etiquette]").first().click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
    await expect(essayer(page)).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });

  // BC-8, vu au simulateur (恒久恒久以前, en B, joué en A) : sur un scan joué dans une autre tonalité que celle du chant, le
  // volet disait la grille dans la tonalité d'origine et la chiffrait dans la tonalité jouée : degrés faux, aucune idée.
  test("chant lu sur son scan 简谱, joué dans une autre tonalité : le volet dit la même grille que sur les paroles", async ({ page }) => {
    const enD = { [`setlists/${ID}`]: { ...docs[`setlists/${ID}`], items: [item(FR, 1, STRUCTURE), { ...item(ZH, 2), keyOverride: "D" }] } };
    await ouvrir(page, 2, { scan: true, docs: enD });
    await onStage(page, "[data-jianpu-etiquette]").first().click();
    await expect(volet(page).locator("[data-passage]").first()).toBeVisible();
    // Le bloc d'une section, retrouvé par son nom : le scan liste les sections du texte, les paroles celles qui sont jouées.
    const nom = (await volet(page).locator("[data-passage] h3").first().innerText()).replace(/\s*×\d+$/, "");
    const bloc = () => volet(page).locator("[data-passage]").filter({ has: page.locator("h3", { hasText: new RegExp(`^${nom}( ×\\d+)?$`) }) }).first();
    // Les idées arrivent après la grille (catalogue chargé à part) : on les attend, sinon la lecture les trouve vides une fois
    // sur trois sur ordinateur. Un volet sans idée, le défaut d'origine, fait échouer cette attente.
    const lire = async () => {
      await expect(bloc().locator("[data-suggestion]").first(), `des idées dans « ${nom} »`).toBeVisible();
      return { grille: await bloc().locator("p .font-chord").first().innerText(), idees: await bloc().locator("[data-suggestion] a").allInnerTexts() };
    };
    const surLeScan = await lire();
    // Le même chant, dans la même tonalité, lu sur ses paroles.
    await page.evaluate(() => localStorage.setItem("jianpu-sheet-pref", "never"));
    await page.goto(`/musiciens/setlists/${ID}?chant=2`); // un rechargement reviendrait au premier chant
    await ouvrirVolet(page);
    expect(surLeScan, `la grille et les idées de « ${nom} »`).toEqual(await lire());
    expect(surLeScan.idees.length, "des idées, pas un bloc vide").toBeGreaterThan(0);
    await expect(essayer(page).first(), "sur les paroles, « Essayer » est là").toBeVisible();
  });

  // BC-8, point 6 (lu dans le code le 19/12 en suivant le refus du relais) : une écriture refusée restait dans la mémoire
  // de la page ; le trait tracé ensuite, accepté, repartait d'elle et l'emportait dans ma partition, alors que la page
  // avait dit « Échec de l'enregistrement » et ne la montrait pas.
  test("« Essayer » refusé (403), puis un trait accepté : l'idée refusée ne part pas avec le trait", async ({ page }) => {
    const db = await ouvrir(page);
    await ouvrirVolet(page);
    // La première écriture de ma partition est refusée, les suivantes passent.
    let ecritures = 0;
    await page.route(PARTITIONS, (route) => (route.request().method() !== "GET" && ecritures++ === 0
      ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refus" } }) })
      : route.fallback()));
    await essayer(page).first().click();
    await expect(volet(page)).toHaveCount(0);
    await expect(page.getByText("Échec de l'enregistrement")).toBeVisible();
    expect(db.writes.filter((w) => w.path.startsWith("partitions")), "le refus n'a rien écrit").toEqual([]);
    // Un trait sur une ligne, au Crayon : cette écriture-là est acceptée.
    const ligne = onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first();
    await expect(ligne).toBeVisible();
    await entrerCrayon(page);
    const b = (await ligne.boundingBox())!;
    await page.mouse.move(b.x + 20, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, b.y + b.height / 2 + 2, { steps: 5 });
    await page.mouse.move(b.x + 100, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => (db.doc(MA_PARTITION(FR))?.traits as unknown[] | undefined)?.length, { timeout: 20_000 }).toBe(1);
    expect(db.doc(MA_PARTITION(FR))!.content ?? null, "le texte refusé n'est pas parti avec le trait").toBeNull();
  });

  test("je lis le chant d'origine alors que j'ai ma partition : pas de « Essayer » (le texte lu l'écraserait)", async ({ page }) => {
    const mienne = ABBA.replace("planait", "voguait");
    await ouvrir(page, 1, { docs: {
      [MA_PARTITION(FR)]: { ownerUid: MOI.uid, ownerName: MOI.planningName, base: ABBA, content: mienne, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
      [`partitions/${MOI.uid}__choix`]: { choices: { [FR]: "origine" }, partageTout: [] },
    } });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "planait" }).first()).toBeVisible();
    await ouvrirVolet(page);
    await expect(essayer(page)).toHaveCount(0);
  });

  test("je lis la partition d'un autre : pas de « Essayer »", async ({ page }) => {
    const db = await ouvrir(page, 1, { docs: {
      [`partitions/${AUTRE.uid}__${FR}`]: { slug: FR, ownerUid: AUTRE.uid, ownerName: AUTRE.planningName, base: ABBA, content: ABBA.replace("planait", "voguait"), structure: null, key: null, traits: [], sharedWith: [MOI.uid], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
      [`partitions/${MOI.uid}__choix`]: { choices: { [FR]: AUTRE.uid }, partageTout: [] },
    } });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "voguait" }).first()).toBeVisible();
    await ouvrirVolet(page);
    await expect(essayer(page)).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });

  test("setlist ouverte depuis sa copie hors ligne : pas de « Essayer » (les partitions ne sont pas chargées)", async ({ page }) => {
    const db = await ouvrir(page);
    // La copie s'écrit à la lecture ; puis la setlist devient injoignable, le profil reste lisible (Harmonie reste ouverte).
    const copies = () => page.evaluate(() => new Promise<number>((resolve) => {
      const r = indexedDB.open("gcc-copies-hors-ligne", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("setlists");
      r.onerror = () => resolve(0);
      r.onsuccess = () => { const c = r.result.transaction("setlists", "readonly").objectStore("setlists").count(); c.onsuccess = () => { r.result.close(); resolve(c.result); }; };
    }));
    await expect.poll(copies, { message: "la copie est écrite" }).toBe(1);
    await page.route(new RegExp(`firestore\\.googleapis\\.com/.*/setlists/${ID}(\\?|$)`), (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
    await page.reload();
    await attendreLecteur(page);
    await ouvrirVolet(page);
    await expect(essayer(page)).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions"))).toEqual([]);
  });
});

import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { ouvrirApp } from "./helpers/musiciens";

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
async function ouvrir(page: Page, n = 1, o: { scan?: boolean; docs?: Record<string, Record<string, unknown>>; zh?: boolean } = {}): Promise<FakeDb> {
  await page.addInitScript(([scan, zh]) => {
    if (!scan) localStorage.setItem("jianpu-sheet-pref", "never");
    if (zh) localStorage.setItem("i18nextLng", "zh-CN");
  }, [!!o.scan, !!o.zh]);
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

  test("page de scan 简谱 : Accord et Paroles sont grisés, la raison est écrite, un bouton passe la page en paroles", async ({ page }) => {
    await ouvrir(page, 2, { scan: true });
    await expect(onStage(page, "[data-jianpu-fenetre], [data-trait-scan]").first()).toBeVisible({ timeout: 20_000 });
    await entrerCrayon(page);
    await bascule(page).click();
    await expect(outil(page, "accord")).toBeDisabled();
    await expect(outil(page, "paroles")).toBeDisabled();
    const note = page.locator('[data-note-retouche="scan"]');
    await expect(note).toContainText("Passe en Paroles pour modifier.");
    await note.getByRole("button", { name: "Afficher les paroles" }).click();
    await expect(page.locator("[data-note-retouche]")).toHaveCount(0);
    await expect(outil(page, "accord")).toBeEnabled();
    await expect(lignes(page).first()).toBeVisible();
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
      expect(await lignes(page).first().evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("dashed");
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

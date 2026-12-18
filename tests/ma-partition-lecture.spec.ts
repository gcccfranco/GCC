import { readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { fusionner, resoudre } from "../src/lib/partition/fusion";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { ouvrirApp } from "./helpers/musiciens";
import { ouvrirPartitions } from "./helpers/setlist";

// Ma partition, tranche MP-2 (docs/spec-ma-partition.md, « Lecture » et « Signes ») : la fusion à trois sources (sans
// navigateur), puis la lecture, sur base simulée. Lot BC, BC-6 (docs/spec-ma-version-gcc-louange.md) : le site n'a plus
// le menu « Je lis » et lit toujours la version du culte, avec son signe ; ma partition, ses signes et la partition
// qu'on m'a partagée se lisent dans GCC Louange. Agencement : dans SPECS_GRAND_ECRAN. Noms fictifs.

/** Change de tonalité par l'armure (RU-1) : un toucher l'ouvre, un second choisit. */
async function choisirTonalite(page: Page, nom: string) {
  await page.getByTestId("armure").click();
  await page.getByTestId("fenetre-armure").getByRole("radio").filter({ has: page.getByText(nom, { exact: true }) }).first().click();
}

test.describe("fusion à trois sources (sans page)", () => {
  const base = "a\nb\nc\nd\ne";

  test("ligne que j'ai retouchée : gardée", () => {
    const f = fusionner(base, base, "a\nB\nc\nd\ne");
    expect(f.source).toBe("a\nB\nc\nd\ne");
    expect(f.origines).toEqual(["origine", "moi", "origine", "origine", "origine"]);
    expect(f.conflits).toBe(0);
  });

  test("ligne que je n'ai pas touchée : suit la couche du dessous, marquée « culte » si le culte l'a retouchée", () => {
    const f = fusionner(base, "a\nb\nc\nD\ne", "a\nB\nc\nd\ne", base);
    expect(f.source).toBe("a\nB\nc\nD\ne");
    expect(f.origines).toEqual(["origine", "moi", "origine", "culte", "origine"]);
  });

  test("lignes voisines changées chacune d'un côté : pas de conflit", () => {
    const f = fusionner(base, "a\nb\nC\nd\ne", "a\nB\nc\nd\ne");
    expect(f.source).toBe("a\nB\nC\nd\ne");
    expect(f.conflits).toBe(0);
  });

  test("ligne changée des deux côtés : conflit, mes lignes puis celles du chant", () => {
    const f = fusionner(base, "a\nX\nc\nd\ne", "a\nB\nc\nd\ne");
    expect(f.source).toBe("a\nB\nX\nc\nd\ne");
    expect(f.origines).toEqual(["origine", "conflit-moi", "conflit-chant", "origine", "origine", "origine"]);
    expect(f.conflits).toBe(1);
    expect(f.details[1].conflit).toEqual({ index: 0, debut: true });
    // « Garder la mienne » : ma ligne, base = la couche du dessous ; la partition relue n'a plus de conflit.
    const r = resoudre(f, 0, "mienne");
    expect(r).toEqual({ base: "a\nX\nc\nd\ne", content: "a\nB\nc\nd\ne" });
    const apres = fusionner(r.base, "a\nX\nc\nd\ne", r.content);
    expect(apres.conflits).toBe(0);
    expect(apres.origines[1]).toBe("moi");
    // « Prendre celle du chant » : plus aucune retouche sur cette ligne.
    const chant = resoudre(f, 0, "chant");
    expect(chant.content).toBe("a\nX\nc\nd\ne");
    expect(fusionner(chant.base, "a\nX\nc\nd\ne", chant.content).origines).not.toContain("moi");
  });

  test("retouche d'accords ou de paroles", () => {
    const f = fusionner("[C]un\n[C]deux", "[C]un\n[C]deux", "[D]un\n[C]deux autre");
    expect(f.details.map((d) => d.retouche)).toEqual(["accords", "paroles"]);
  });

  test("même changement des deux côtés : pas de conflit", () => {
    const f = fusionner(base, "a\nB\nc\nd\ne", "a\nB\nc\nd\ne");
    expect(f.source).toBe("a\nB\nc\nd\ne");
    expect(f.conflits).toBe(0);
  });

  test("ligne que j'ai supprimée : reste supprimée ; ligne supprimée par le chant : suit", () => {
    expect(fusionner(base, base, "a\nb\nd\ne").source).toBe("a\nb\nd\ne");
    const f = fusionner(base, "a\nb\nc\ne", "a\nB\nc\nd\ne");
    expect(f.source).toBe("a\nB\nc\ne");
    expect(f.conflits).toBe(0);
  });

  test("content null : pas de retouche de texte, on lit la couche du dessous", () => {
    const f = fusionner(base, "a\nX\nc\nd\ne", null, base);
    expect(f.source).toBe("a\nX\nc\nd\ne");
    expect(f.origines).toEqual(["origine", "culte", "origine", "origine", "origine"]);
  });
});

const ELODIE: FakeProfile = {
  uid: "uid-elodie",
  email: "elodie.fabre@example.invalid",
  firstName: "Élodie",
  lastName: "Fabre",
  planningName: "Élodie F.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const MATHIS = { uid: "uid-mathis", name: "Mathis Rey" };

const SETLIST_ID = "setlist-lecture";
const SETLIST_DOC = `setlists/${SETLIST_ID}`;
const item = (over: Record<string, unknown>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
  ...over,
});
const setlist = (items: Record<string, unknown>[]) => ({
  title: "Culte du 22 novembre", leader: "Jonas P.", category: "Culte Francophone", date: "2026-11-22", language: "mixed", notes: "",
  ownerId: ELODIE.uid, isPrivate: false, items,
});
const SETLIST = setlist([item({ songSlug: "abba-pere", position: 1 }), item({ songSlug: "一生爱你", position: 2 })]);

const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const ZH = readFileSync("content/songs/一生爱你.cho", "utf8");
const MA_LIGNE = ABBA.replace("Saisi par l'i[A]mmensité", "Rempli par l'i[A]mmensité");
const MES_ACCORDS = ABBA.replace("Abba [Bm]Père, je suis émervei", "Abba [Em]Père, je suis émervei");
const CULTE = ABBA.replace("planait sur la", "glissait sur la");
const MON_CONFLIT = ABBA.replace("planait sur la", "flottait sur la");
const MON_ZH = ZH.replace("宝", "寶");

const docPartition = (slug: string, base: string | null, content: string | null, extra: Record<string, unknown> = {}, owner = { uid: ELODIE.uid, name: "Élodie F." }) => [
  `partitions/${owner.uid}__${slug}`,
  { ownerUid: owner.uid, ownerName: owner.name, base, content, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z"), ...extra },
] as const;

const song = (page: Page, position: number) => page.locator(`[data-outline-item="${position}"]`);
const marque = (page: Page, position: number, marque: string, texte: string) =>
  song(page, position).locator(`[data-marque="${marque}"]`, { hasText: texte });
const menu = (page: Page) => page.getByRole("button", { name: /^Je lis/ });
const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
const capture = (page: Page, info: TestInfo, nom: string) => page.screenshot({ path: info.outputPath(`${nom}.png`) });

async function ouvrir(page: Page, docs: Record<string, Record<string, unknown>> = {}, items = SETLIST) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await enParoles(page);
  const db = await signInAs(page, ELODIE, { [SETLIST_DOC]: items, ...docs }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  return db;
}

test.describe("BC-6 : sur le site, la setlist se lit dans la version du culte", () => {
  test("chant FR : ma partition dans la base, ni menu « Je lis », ni ligne « moi », le texte du chant", async ({ page }, info) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MA_LIGNE);
    const db = await ouvrir(page, { [chemin]: doc });
    await expect(song(page, 1).getByText("Saisi par")).toHaveCount(1);
    await expect(song(page, 1).getByText("Rempli par")).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('[data-marque="moi"], [data-ma-partition-ligne]')).toHaveCount(0);
    await capture(page, info, "site-culte-fr");
    expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "ni choix ni partition écrits").toEqual([]);
  });

  test("chant ZH : ma partition dans la base, le site lit le chant, caractères et pinyin", async ({ page }, info) => {
    const [chemin, doc] = docPartition("一生爱你", ZH, MON_ZH);
    await ouvrir(page, { [chemin]: doc });
    await expect(song(page, 2).locator("[data-copy-line]", { hasText: "宝" }).first()).toBeVisible();
    await expect(song(page, 2).locator("[data-copy-line]", { hasText: "寶" })).toHaveCount(0);
    await expect(song(page, 2).locator('[data-ligne="pinyin"]').first()).toBeVisible();
    await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    await song(page, 2).scrollIntoViewIfNeeded();
    await capture(page, info, "site-culte-zh");
  });

  test("retouches du culte : la ligne se lit marquée « culte » ; ma partition ne passe plus par-dessus", async ({ page }, info) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MA_LIGNE);
    await ouvrir(page, { [chemin]: doc }, setlist([item({ songSlug: "abba-pere", position: 1, contentOverride: CULTE })]));
    await expect(marque(page, 1, "culte", "glissait sur la")).toHaveCount(1);
    await expect(song(page, 1).getByText("Saisi par")).toHaveCount(1);
    await expect(song(page, 1).locator('[data-marque="moi"]')).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    await capture(page, info, "site-culte-signe");
  });

  test("ma ligne et celle du culte se contredisent : pas de « Le chant a changé ici » sur le site, la ligne du culte se lit, ma partition n'est pas réécrite", async ({ page }) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MON_CONFLIT);
    const db = await ouvrir(page, { [chemin]: doc }, setlist([item({ songSlug: "abba-pere", position: 1, contentOverride: CULTE })]));
    await expect(marque(page, 1, "culte", "glissait sur la")).toHaveCount(1);
    await expect(song(page, 1).getByText("Le chant a changé ici")).toHaveCount(0);
    await expect(song(page, 1).getByText("flottait sur la")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Garder la mienne|Prendre celle du chant/ })).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
  });

  test("une partition partagée avec moi : rien de plus sur le site", async ({ page }) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MA_LIGNE, { sharedWith: [ELODIE.uid] }, { uid: MATHIS.uid, name: MATHIS.name });
    await ouvrir(page, { [chemin]: doc });
    await expect(song(page, 1).getByText("Saisi par")).toHaveCount(1);
    await expect(menu(page)).toHaveCount(0);
    await expect(page.getByText(`Partition de ${MATHIS.name}`)).toHaveCount(0);
  });
});

test.describe("BC-6 : sur le site, la page d'un chant se lit sans ma partition", () => {
  const ouvrirChant = async (page: Page, docs: Record<string, Record<string, unknown>>, url = "/songs/abba-pere") => {
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    return signInAs(page, ELODIE, docs, url);
  };

  test("ma partition (texte et tonalité) dans la base : ni menu, ni ma ligne, ni ma tonalité ; changer la tonalité n'écrit rien", async ({ page }, info) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MA_LIGNE, { key: "G" });
    const db = await ouvrirChant(page, { [chemin]: doc });
    await expect(page.locator("[data-copy-line]", { hasText: "Saisi par" }).first()).toBeVisible();
    await expect(page.locator("[data-copy-line]", { hasText: "Rempli par" })).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
    await expect(page.getByTestId("armure"), "la tonalité du chant, pas celle de ma partition").not.toHaveText("G");
    await capture(page, info, "site-page-chant");
    await choisirTonalite(page, "C");
    await expect(page.getByTestId("armure")).toHaveText("C");
    await page.waitForTimeout(1200); // l'ancien code écrivait la tonalité dans ma partition 800 ms plus tard
    expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
    expect(db.doc(`partitions/${ELODIE.uid}__abba-pere`)).toMatchObject({ key: "G", content: MA_LIGNE });
  });

  test("ouverte depuis une setlist adaptée : la version du culte, sa ligne marquée « culte »", async ({ page }) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MA_LIGNE);
    const docs = { [SETLIST_DOC]: setlist([item({ songSlug: "abba-pere", position: 1, contentOverride: CULTE })]), [chemin]: doc };
    await ouvrirChant(page, docs, `/songs/abba-pere?setlist=${encodeURIComponent(JSON.stringify(SETLIST_ID))}&item=1`);
    await expect(page.locator('[data-marque="culte"]', { hasText: "glissait sur la" })).toHaveCount(1);
    await expect(page.locator("[data-copy-line]", { hasText: "Rempli par" })).toHaveCount(0);
    await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
  });
});

// Les signes d'une ligne retouchée par moi (filet, souligné) : le site ne lit plus ma partition, ils se voient dans le
// lecteur de GCC Louange, qui rend les lignes par le même composant.
test.describe("Ma partition : les signes de mes lignes, dans GCC Louange", () => {
  const MUSICIENNE: FakeProfile = { ...ELODIE, ...musicien("piano") };
  /** Ouvre la setlist dans l'app au chant `n` et tourne les pages jusqu'à la ligne marquée « moi ». */
  async function ouvrirSurMaLigne(page: Page, n: number, docs: Record<string, Record<string, unknown>>, items = SETLIST) {
    await enParoles(page);
    await page.addInitScript(() => localStorage.setItem("perf-retouche-aide-vue", "1"));
    await ouvrirApp(page, MUSICIENNE, { [SETLIST_DOC]: items, ...docs }, `/musiciens/setlists/${SETLIST_ID}?chant=${n}`);
    const ligne = onStage(page, '[data-marque="moi"]');
    for (let k = 0; k < 12 && !(await ligne.count()); k++) await page.keyboard.press("ArrowRight");
    await expect(ligne.first()).toBeVisible();
    return ligne.first();
  }

  test("chant FR : un accord retouché porte data-retouche « accords »", async ({ page }) => {
    const [chemin, doc] = docPartition("abba-pere", ABBA, MES_ACCORDS);
    const ligne = await ouvrirSurMaLigne(page, 1, { [chemin]: doc });
    await expect(ligne).toHaveAttribute("data-retouche", "accords");
  });

  test("chant ZH : parole retouchée, le trait passe sous le pinyin affiché, pas sous les caractères", async ({ page }) => {
    const [chemin, doc] = docPartition("一生爱你", ZH, MON_ZH);
    const ligne = await ouvrirSurMaLigne(page, 2, { [chemin]: doc });
    await expect(ligne).toHaveAttribute("data-retouche", "paroles");
    const trait = (sel: string) => ligne.locator(sel).first().evaluate((e) => getComputedStyle(e).textDecorationLine);
    await expect.poll(() => trait("[data-car]")).toBe("none");
    expect(await trait('[data-ligne="pinyin"]')).toBe("underline");
  });

  test("chant ZH : pinyin masqué par la setlist, le trait reste sous les caractères retouchés", async ({ page }) => {
    const [chemin, doc] = docPartition("一生爱你", ZH, MON_ZH);
    const ligne = await ouvrirSurMaLigne(page, 2, { [chemin]: doc }, setlist([item({ songSlug: "abba-pere", position: 1 }), item({ songSlug: "一生爱你", position: 2, showPinyin: false })]));
    await expect(ligne.locator('[data-ligne="pinyin"]')).toHaveCount(0);
    await expect.poll(() => ligne.locator("[data-car]").first().evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe("underline");
  });
});

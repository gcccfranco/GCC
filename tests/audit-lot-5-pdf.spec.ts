// @ts-expect-error -- fontkit (celui de react-pdf) n'a pas de types
import { openSync } from "fontkit";
import { NUANCES } from "../src/lib/setlist/nuances";
import { existsSync, readFileSync } from "node:fs";
import { Font } from "@react-pdf/renderer";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirPartitions } from "./helpers/setlist";
import { parseChordPro } from "../src/lib/chordpro/parser";
import { SetlistFullPDF } from "../src/components/pdf/SetlistFullPDF";
import { SetlistOverviewPDF } from "../src/components/pdf/SetlistOverviewPDF";
import { policesReduitesSuffisent, preparerPolices } from "../src/lib/pdf/polices";

// Audit du 30/12/2026, lot 5, le PDF (docs/spec-corrections-audit-lot-5.md § PDF) : ce qui s'imprime, dans quelle
// police, et ce qui se dit quand le téléchargement échoue. Noms inventés.

const CHINOISES = ["SourceHanSansCN", "KaiTi"];
type Noeud = { type?: unknown; props?: { children?: unknown; style?: unknown } } | string | number | null | undefined | boolean | Noeud[];
type Morceau = { texte: string; police: string };

/** Les textes d'un document et la police de chacun, composants dépliés sans faire le fichier. */
function morceaux(n: Noeud, police = "", out: Morceau[] = []): Morceau[] {
  if (n == null || typeof n === "boolean") return out;
  if (typeof n === "string" || typeof n === "number") { out.push({ texte: String(n), police }); return out; }
  if (Array.isArray(n)) { n.forEach((c) => morceaux(c, police, out)); return out; }
  if (typeof n.type === "function") return morceaux((n.type as (p: unknown) => Noeud)(n.props), police, out);
  const styles = [n.props?.style].flat(3) as ({ fontFamily?: string } | undefined)[];
  const ici = styles.reduce((f, s) => s?.fontFamily ?? f, police);
  return morceaux(n.props?.children as Noeud, ici, out);
}
const texteDe = (m: Morceau[]) => m.map((x) => x.texte).join("");
const malEcrits = (m: Morceau[]) => m.filter((x) => /[\u3000-\u9fff\uff00-\uffef]/.test(x.texte) && !CHINOISES.includes(x.police));

const item = (over: Record<string, unknown>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
});
const setlist = (items: unknown[], over: Record<string, unknown> = {}) => ({
  title: "Culte d'essai", leader: "Gaëlle P.", category: "Culte Francophone", date: "2026-12-13", language: "mixed", notes: "",
  ownerId: "uid-gaelle", isPrivate: false, items, ...over,
}) as never;
const ast = (slug: string) => parseChordPro(readFileSync(`content/songs/${slug}.cho`, "utf8"));
const contents = Object.fromEntries(["abba-pere", "一生爱你"].map((slug) => [slug, { slug, ast: ast(slug) }]));
const songsMap = {
  "abba-pere": { slug: "abba-pere", title: "Abba Père", language: "fr", originalKey: "G" },
  "一生爱你": { slug: "一生爱你", title: "一生爱你", language: "zh", originalKey: "D" },
} as never;

test("261 · 262 : une note, un nom de section ou une nuance en chinois sort dans une police chinoise, sur un chant français", () => {
  const premiere = contents["abba-pere"].ast.sections[0];
  const doc = SetlistFullPDF({
    setlist: setlist([item({
      songSlug: "abba-pere", position: 1, notes: "慢一点开始",
      sectionNotes: { [premiere.id]: "只有钢琴" }, sectionNuances: { [premiere.id]: { tags: [], note: "轻声" } },
    })]),
    contents, showChords: true, language: "zh-CN",
  });
  const m = morceaux(doc as Noeud);
  expect(texteDe(m)).toContain("只有钢琴");
  expect(malEcrits(m)).toEqual([]);
});

test("263 : PDF liste, une transition n'a ni numéro ni « ? », une fusion donne ses deux titres et leurs tonalités", () => {
  const doc = SetlistOverviewPDF({
    setlist: setlist([
      item({ songSlug: "abba-pere", position: 1 }),
      item({ songSlug: "", position: 2, type: "transition", transitionText: "Prière, 祷告" }),
      item({ songSlug: "", position: 3, type: "fusion", notes: "两首连唱", fusionSongs: [{ songSlug: "abba-pere", keyOverride: "A" }, { songSlug: "一生爱你", keyOverride: null }] }),
      item({ songSlug: "", position: 4, type: "proposition", proposition: { titre: "Chant proposé" } }),
    ]),
    songsMap, language: "fr",
  } as never);
  const m = morceaux(doc as Noeud);
  const texte = texteDe(m);
  expect(texte).toContain("→ Prière, 祷告");
  expect(texte).toContain("Abba Père / 一生爱你");
  expect(texte).toContain("A / D");
  expect(texte).not.toContain("?");
  expect(texte).toContain("3.");
  expect(texte, "la transition ne compte pas").not.toContain("4.");
  expect(malEcrits(m)).toEqual([]);
});

test("264 · 363 : la note du chant s'imprime ; le pinyin éteint sur l'appareil ne s'imprime pas", () => {
  const faire = (showPinyin: boolean) => texteDe(morceaux(SetlistFullPDF({
    setlist: setlist([item({ songSlug: "一生爱你", position: 1, notes: "Commencer très doux" })]), contents, showChords: true, showPinyin,
  }) as Noeud));
  expect(faire(true)).toContain("Commencer très doux");
  expect(faire(true)).toContain("qīn");
  expect(faire(false)).not.toContain("qīn");
});

test("265 · 143 : sur un scan 简谱, modulation, note et transition s'écrivent au-dessus ; en chinois si l'interface l'est", () => {
  const sections = contents["一生爱你"].ast.sections;
  const doc = (language: string) => morceaux(SetlistFullPDF({
    setlist: setlist([item({
      songSlug: "一生爱你", position: 1, keyOverride: "F", structureOverride: [sections[0].id],
      sectionNotes: { [sections[0].id]: "Piano seul" }, sectionTransitions: { [sections[0].id]: "Montée" },
      sectionKeys: { [sections[0].id]: "G" }, sectionNuances: { [sections[0].id]: { tags: [NUANCES[0].id], note: "" } },
    })]),
    contents, showChords: true, language,
    jianpuSheets: { "一生爱你": { pages: [{ file: "x.png", w: 1000, h: 1400 }] } }, jianpuImages: { "x.png": "data:image/png;base64,AA==" }, jianpuPref: "always",
  } as never) as Noeud);
  const fr = texteDe(doc("fr"));
  expect(fr).toContain("Piano seul");
  expect(fr).toContain("→ Montée");
  expect(fr).toContain("on monte en G");
  expect(fr).toContain(NUANCES[0].label);
  expect(fr).toContain("Jouer en F");
  const zh = doc("zh-CN");
  expect(texteDe(zh)).toContain("以 F 调演奏");
  expect(texteDe(zh)).toContain("升到 G");
  expect(texteDe(zh)).not.toContain("Jouer en");
  expect(malEcrits(zh)).toEqual([]);
});

test("189 : les polices réduites portent tous les chants et pèsent moins de 2 Mo ; un caractère rare rend la police entière", () => {
  const index = readFileSync("public/songs-index.json", "utf8");
  expect(policesReduitesSuffisent(index)).toBe(true);
  for (const slug of ["一生爱你", "谢谢你"]) expect(policesReduitesSuffisent(readFileSync(`content/songs/${slug}.cho`, "utf8"))).toBe(true);
  expect(policesReduitesSuffisent("龘")).toBe(false);
  const src = () => (Font.getRegisteredFonts() as unknown as Record<string, { sources: { src: string }[] }>).KaiTi.sources[0].src;
  expect(src()).toBe("/fonts/KaiTi-pdf.ttf");
  const poids = ["KaiTi-pdf", "SourceHanSansCN-Light-pdf"].reduce((n, f) => n + readFileSync(`public/fonts/${f}.ttf`).length, 0);
  expect(poids).toBeLessThan(2_000_000);
  // Un texte chinois porte aussi des signes : « ①副歌 », « 升调↑ », « B♭ 开始 ».
  const portee = openSync("public/fonts/SourceHanSansCN-Light-pdf.ttf") as unknown as { hasGlyphForCodePoint(c: number): boolean };
  for (const c of "①⑤↑↓♭♯♪●■▲☆℃αβ") expect(portee.hasGlyphForCodePoint(c.codePointAt(0)!), c).toBe(true);
  preparerPolices([{ notes: "龘" }]);
  expect(src()).toBe("/fonts/KaiTi.ttf");
  expect(existsSync("public/fonts/KaiTi.ttf")).toBe(true);
});

// ─── Les échecs, dans la page ─────────────────────────────────────────────────

const GAELLE: FakeProfile = { uid: "uid-gaelle", email: "gaelle-essai@example.com", firstName: "Gaëlle", lastName: "Pinson", planningName: "Gaëlle P." };

async function quelPdf(page: Page) {
  await page.getByTestId("barre-outils").getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "PDF" }).click();
  return page.getByRole("dialog", { name: "Quel PDF ?" });
}

test("362 · 266 : un téléchargement raté se dit dans la feuille, et « Télécharger » refait vraiment l'essai", async ({ page }) => {
  let coupe = true;
  await page.route(/\/fonts\/.*\.ttf/, (route) => (coupe ? route.abort() : route.continue()));
  await page.goto("/songs/abba-pere");
  const feuille = await quelPdf(page);
  await feuille.getByRole("button", { name: "Télécharger" }).click();
  await expect(feuille.getByRole("alert")).toContainText("Échec du téléchargement du PDF", { timeout: 30_000 });
  coupe = false;
  const [fichier] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    feuille.getByRole("button", { name: "Télécharger" }).click(),
  ]);
  expect(fichier.suggestedFilename()).toMatch(/\.pdf$/);
});

test("364 : la liste des scans illisible, le PDF d'une setlist chinoise dit l'échec, puis se refait", async ({ page }) => {
  let coupe = true;
  await page.route(/\/jianpu\/.*\.json/, (route) => (coupe ? route.abort() : route.continue()));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "always"));
  await signInAs(page, GAELLE, { "setlists/s-lot5": setlist([item({ songSlug: "一生爱你", position: 1 })]) }, "/setlists/s-lot5");
  await ouvrirPartitions(page);
  await page.getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "PDF" }).click();
  const feuille = page.getByRole("dialog", { name: "Quel PDF ?" });
  await feuille.getByRole("button", { name: "Télécharger" }).click();
  await expect(page.getByText(/Échec du téléchargement du PDF/).first()).toBeVisible({ timeout: 30_000 });
  coupe = false;
  if (!(await feuille.isVisible())) {
    await page.getByRole("button", { name: "Plus d'actions" }).click();
    await page.getByRole("menuitem", { name: "PDF" }).click();
  }
  await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    feuille.getByRole("button", { name: "Télécharger" }).click(),
  ]);
});

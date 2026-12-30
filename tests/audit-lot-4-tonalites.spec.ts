import "./helpers/cleFirebase";
import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreEditeur, reglerElement, volet } from "./helpers/editeurSetlist";
import { ouvrirPartitions } from "./helpers/setlist";
import { transposeChord } from "../src/lib/transpose";
import { buildFormItems, changerTonalite, changerTonaliteFusion, isFormChant, isFormFusion } from "../src/lib/setlist/formItems";
import { chantsDeLaBibliotheque } from "../src/lib/setlist/bibliotheque";
import { SongPDF } from "../src/components/pdf/SongPDF";
import type { SetlistItem } from "../src/types/setList";
import type { SongIndexEntry } from "../src/types/song";

// Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md) : chants et tonalités. Base simulée, noms fictifs.
// Chants : « Abba Père » (FR, en A), 一生爱你 (ZH, en E), « À l'agneau » (FR, en Am).

const SONGS = (JSON.parse(readFileSync("public/songs-index.json", "utf8")) as { songs: SongIndexEntry[] }).songs;
const PAR_SLUG = Object.fromEntries(SONGS.map((s) => [s.slug, s]));
const MEMBRE: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V.", serviceRoles: { "Culte Francophone": ["musicien"] } };

const item = (songSlug: string, position: number, over: Partial<SetlistItem> = {}): SetlistItem => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
});
const setlist = (items: SetlistItem[]) => ({
  title: "Culte des tonalités", leader: "Présidence T.", category: "Culte Francophone", date: "2026-10-04", language: "mixed", notes: "", ownerId: MEMBRE.uid, isPrivate: false, items,
});

// ── 31 : la tierce à la basse ───────────────────────────────────────────────

const TIERCES: [string, number, string, string][] = [
  ["B/D#", -2, "F", "A/C#"], ["E/G#", -2, "Bb", "D/F#"], ["C/E", 6, "F#", "F#/A#"], ["C/E", 3, "Eb", "Eb/G"], ["C/E", 1, "Db", "Db/F"], ["Am/C", 3, "Cm", "Cm/Eb"],
  // Le nom juste serait E# : on garde celui qu'on lit d'habitude.
  ["C/E", 1, "C#", "C#/F"],
  // La basse n'est pas la tierce : rien ne change.
  ["Am/G", -2, "C", "Gm/F"], ["Am/C", -2, "C", "Gm/Bb"], ["C/G", 3, "Eb", "Eb/Bb"],
];

test("31 · la tierce à la basse s'écrit d'après l'accord, en dièses comme en bémols, majeur ou mineur", () => {
  for (const [accord, ecart, ton, attendu] of TIERCES) expect(transposeChord(accord, ecart, ton), `${accord} ${ecart} en ${ton}`).toBe(attendu);
});

test("31 · les 简谱 imprimées (Python) écrivent les mêmes noms", () => {
  const code = "import sys, json; sys.dont_write_bytecode = True; sys.path.insert(0, 'scripts/jianpu')\nfrom overlay import transpose_chord\nprint(json.dumps([transpose_chord(a, e, t) for a, e, t, _ in json.loads(sys.argv[1])]))";
  let sortie: string;
  try { sortie = execFileSync("python3", ["-c", code, JSON.stringify(TIERCES)], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
  catch (e) { throw new Error(`python3 : ${String((e as { stderr?: string }).stderr ?? e)}`); }
  expect(JSON.parse(sortie)).toEqual(TIERCES.map((x) => x[3]));
});

// ── 30 : la recherche ───────────────────────────────────────────────────────

test("30 · recherche : sans accents comme avec, et le pinyin (avec ou sans tons) trouve toujours", () => {
  const chercher = (recherche: string) => chantsDeLaBibliotheque(SONGS, { recherche, langue: "tous", theme: "", tempo: "" } as never).map((s) => s.slug);
  const avecAccent = SONGS.filter((s) => /[âéèêî]/i.test(s.title)).slice(0, 25);
  for (const s of avecAccent) {
    const sans = s.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    expect(chercher(sans).slice(0, 5), `« ${sans} »`).toContain(s.slug);
    expect(chercher(s.title).slice(0, 5), `« ${s.title} »`).toContain(s.slug);
  }
  const zh = PAR_SLUG["一生爱你"];
  expect(chercher("一生爱你")[0]).toBe(zh.slug);
  expect(chercher(zh.titlePinyin!).slice(0, 3)).toContain(zh.slug);
  expect(chercher("yishengaini").slice(0, 3)).toContain(zh.slug);
});

// ── 32 : les modulations suivent la tonalité ────────────────────────────────

test("32 · éditeur : changer la tonalité décale les modulations du même écart (majeur, mineur, chinois)", () => {
  const cas: [string, string, string, string, string][] = [
    ["abba-pere", "chorus-3-1", "B", "G", "A"],
    ["一生爱你", "chorus-3-1", "F#", "D", "E"],
    ["a-l-agneau", "chorus-1-1", "Bm", "Cm", "Dm"],
  ];
  for (const [slug, uid, modulation, vers, attendu] of cas) {
    const debut = PAR_SLUG[slug].sections![0].id;
    const [f] = buildFormItems([item(slug, 1, { structureOverride: [`${debut}-0`, uid], sectionKeys: { [uid]: modulation } })], PAR_SLUG);
    if (!isFormChant(f)) throw new Error("chant attendu");
    const apres = { ...f, ...changerTonalite(f, vers) };
    expect(apres.sectionItems.map((s) => s.keyChange ?? ""), slug).toEqual(["", attendu]);
    // Revenir à la tonalité d'origine rend la modulation de départ.
    expect({ ...apres, ...changerTonalite(apres, null) }.sectionItems[1].keyChange, slug).toBe(modulation);
  }
});

test("32 · fusion : seuls les passages du chant changé suivent", () => {
  const [f] = buildFormItems([item("", 1, {
    type: "fusion",
    fusionSongs: ["abba-pere", "一生爱你"].map((songSlug) => ({ songSlug, keyOverride: null, structureOverride: null, sectionNotes: {} })),
    mixedStructure: [
      { songSlug: "abba-pere", sectionId: "chorus-3", keyChange: "B" },
      { songSlug: "一生爱你", sectionId: "chorus-3", keyChange: "F#" },
    ],
  } as never)], PAR_SLUG);
  if (!isFormFusion(f)) throw new Error("fusion attendue");
  const apres = changerTonaliteFusion(f, f.songs[0].uid, "G");
  expect(apres.songs.map((s) => s.keyOverride)).toEqual(["G", null]);
  expect(apres.mixedStructure!.map((m) => m.keyChange)).toEqual(["A", "F#"]);
});

const SETLIST_ID = "setlist-tonalites";
async function ouvrir(page: Page, items: SetlistItem[], adresse: string) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
  return signInAs(page, MEMBRE, { [`setlists/${SETLIST_ID}`]: setlist(items) }, adresse);
}
const fenetre = (page: Page) => page.getByTestId("fenetre-armure");
const touche = (page: Page, k: string) => fenetre(page).getByRole("radio", { name: new RegExp(`^${k}(?![♭♯m])`) });

test("32 · « Changer pour toute l'équipe » écrit aussi les modulations décalées", async ({ page }) => {
  const db = await ouvrir(page, [
    item("abba-pere", 1, { keyOverride: "A", structureOverride: ["verse-2-0", "chorus-3-1"], sectionKeys: { "chorus-3-1": "B" } }),
    item("一生爱你", 2, { structureOverride: ["verse-2-0", "chorus-3-1"], sectionKeys: { "chorus-3-1": "F#" } }),
  ], `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  const lus = () => (db.doc(`setlists/${SETLIST_ID}`)!.items as SetlistItem[]).map((i) => [i.keyOverride, i.sectionKeys?.["chorus-3-1"]]);
  for (const [n, vers] of [[1, "G"], [2, "D"]] as const) {
    await page.locator(`[data-outline-item="${n}"]`).getByTestId("armure").click();
    await touche(page, vers).click();
    await fenetre(page).getByRole("button", { name: "Changer pour toute l'équipe" }).click();
    await expect.poll(() => lus()[n - 1][0]).toBe(vers);
    await page.keyboard.press("Escape");
    await expect(fenetre(page)).toHaveCount(0);
  }
  expect(lus()).toEqual([["G", "A"], ["D", "E"]]);
});

// ── 33 : la modulation d'un chant mineur ────────────────────────────────────

test("33 · éditeur : un chant mineur propose des modulations mineures, un majeur des majeures", async ({ page }) => {
  await ouvrir(page, [item("a-l-agneau", 1), item("abba-pere", 2)], `/setlists/${SETLIST_ID}/edit`);
  await attendreEditeur(page, PAR_SLUG["abba-pere"].title);
  for (const [slug, oui, non] of [["a-l-agneau", "Bm", "B"], ["abba-pere", "B", "Bm"]] as const) {
    const titre = PAR_SLUG[slug].title;
    await reglerElement(page, titre);
    const ligne = volet(page).locator("[data-ligne-section]").first();
    await ligne.locator('button[title="Modulation (升调)"]').click();
    await expect(ligne.getByRole("button", { name: oui, exact: true })).toBeVisible();
    await expect(ligne.getByRole("button", { name: non, exact: true })).toHaveCount(0);
  }
});

// ── 29, 34, 36, 37 : la page d'un chant ouverte depuis une setlist ──────────

const lien = (slug: string, q: Record<string, unknown>) =>
  `/songs/${encodeURIComponent(slug)}?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, JSON.stringify(v)]))}`;
const sections = (page: Page) => page.locator("main.song-zoom [data-section]");
async function personnaliser(page: Page) {
  await page.getByTestId("barre-outils").getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "Personnaliser" }).click();
  return page.getByRole("dialog", { name: "Personnaliser" });
}

for (const [slug, cle, modulation, vers, attendu] of [
  ["abba-pere", "A", "B", "G", "A"],
  ["一生爱你", "E", "F#", "D", "E"],
] as const) {
  test(`29, 34, 36 · ${slug} depuis une setlist : la modulation suit la tonalité, « Personnaliser » agit, « Réinitialiser » garde la tonalité`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
    const items = [item(slug, 1, { structureOverride: ["verse-2-0", "chorus-3-1"], sectionKeys: { "chorus-3-1": modulation } })];
    await ouvrir(page, items, lien(slug, { structure: ["verse-2-0", "chorus-3-1"], sectionKeys: { "chorus-3-1": modulation }, key: cle, setlist: SETLIST_ID, item: 1 }));
    await expect(sections(page)).toHaveCount(2);
    await expect(sections(page).nth(1)).toContainText(`Modulation (${modulation})`);
    await page.getByTestId("armure").click();
    await touche(page, vers).click();
    await page.keyboard.press("Escape");
    await expect(sections(page).nth(1)).toContainText(`Modulation (${attendu})`);

    const panneau = await personnaliser(page);
    await panneau.getByRole("button", { name: "Retirer", exact: false }).first().click();
    await panneau.getByRole("button", { name: "Fermer" }).last().click();
    await expect(sections(page)).toHaveCount(1);
    await (await personnaliser(page)).getByRole("button", { name: "Réinitialiser" }).click();
    await page.keyboard.press("Escape");
    await expect(sections(page)).toHaveCount(PAR_SLUG[slug].sections!.length);
    await expect(page.getByTestId("armure")).toHaveText(new RegExp(`${vers}$`));
  });
}

test("37 · le PDF d'un chant reçoit ses modulations", () => {
  const source = readFileSync("src/app/songs/[slug]/SongDetailClient.tsx", "utf8");
  expect(source).toMatch(/<SongPDF[\s\S]{0,600}sectionKeys=\{sectionsKeys\}/);
  expect(typeof SongPDF).toBe("function");
});

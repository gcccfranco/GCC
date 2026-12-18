import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage } from "./helpers/louange";
import { enDeuxVolets, ouvrirAffichage, ouvrirListe, ouvrirPartitions, ouvrirSommaire } from "./helpers/setlist";
import { verifierPuce } from "./helpers/puce";
import { basculerMode } from "./helpers/menuSetlist";
import { songVersionView } from "../src/lib/setlist/versionChoice";
import type { SetlistVersions } from "../src/types/setlistVersions";

// Version perso d'un chant dans une setlist (docs/spec-version-perso.md, puis docs/spec-ma-partition.md). Lot BC, BC-6
// (docs/spec-ma-version-gcc-louange.md, Timothée 18/12/2026) : le site lit toujours la version du culte ; ma partition
// (`partitions/{uid}__{slug}`) et les anciennes « Ma version » (`versions/{uid}`) restent dans la base et ne se lisent
// que dans GCC Louange (tests/app-musiciens-*.spec.ts). Ce fichier vérifie qu'elles ne changent plus rien sur le site.

const MUSICIEN: FakeProfile = {
  uid: "uid-musicien",
  email: "musicien@example.com",
  firstName: "Ruth",
  lastName: "Kouassi",
  planningName: "Ruth K.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};

const SETLIST_ID = "setlist-perso";
const SETLIST_DOC = `setlists/${SETLIST_ID}`;
const VERSION_DOC = `setlists/${SETLIST_ID}/versions/${MUSICIEN.uid}`;
const PARTITION_ABBA = `partitions/${MUSICIEN.uid}__abba-pere`;
const PARTITION_ZH = `partitions/${MUSICIEN.uid}__一生爱你`;
const SOURCE_ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
/** Ma partition au nouveau rangement : le texte retouché, sur le chant d'origine. */
const maPartition = (content: string | null, structure: string[] | null = null) => ({
  ownerUid: MUSICIEN.uid, ownerName: "Ruth K.", base: SOURCE_ABBA, content, structure, key: null, traits: [], sharedWith: [], sharedTraits: false,
});

const item = (over: Record<string, unknown>) => ({
  keyOverride: null,
  showChords: true,
  showPinyin: true,
  useJianpu: false,
  structureOverride: null,
  sectionNotes: {},
  notes: "",
  ...over,
});

const SETLIST = {
  title: "Culte du 21 septembre",
  leader: "Jonathan Z.",
  category: "Culte Francophone",
  date: "2026-09-21",
  language: "mixed",
  notes: "",
  // SC1 (docs/spec-createur-corbeille-absences.md) : seul le créateur modifie — la setlist est la sienne.
  ownerId: "uid-musicien",
  isPrivate: false,
  items: [
    item({ songSlug: "abba-pere", position: 1 }),
    item({ songSlug: "一生爱你", position: 2 }),
  ],
};

/** Ma version d'Abba Père : « planait » devient « flottait » (couplet 1). */
const MY_ABBA = readFileSync("content/songs/abba-pere.cho", "utf8").replace("planait sur la", "flottait sur la");

const myDoc = (items: Record<string, unknown>) => ({
  authorUid: MUSICIEN.uid,
  authorName: "Ruth K.",
  items,
  choices: {},
});

const lyricLine = (page: Page, text: string) => page.locator("[data-copy-line]", { hasText: text });
/** Page affichée du mode louange, sans la copie invisible qui sert à mesurer. */
const onStage = (page: Page, text: string) =>
  page.locator("[data-performance-mode] [data-copy-line]:not([aria-hidden=true] *)", { hasText: text });
const song = (page: Page, position: number) => page.locator(`[data-outline-item="${position}"]`);
/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}

/** 一生爱你 a un scan, affiché par défaut : les tests du chant chinois lisent
 *  ses paroles (préférence de l'appareil réglée sur Paroles). */
const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));

async function openPartitions(page: Page, extraDocs: Record<string, Record<string, unknown>> = {}, who: FakeProfile = MUSICIEN) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: "" }),
  );
  await page.addInitScript(() => localStorage.setItem("perf-role-preset", "pianiste"));
  const db = await signInAs(page, who, { [SETLIST_DOC]: SETLIST, ...extraDocs }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  return db;
}

const MY_STRUCTURE = ["verse-2", "chorus-3", "bridge-6"];
const strip = (page: Page, position: number) => song(page, position).locator("ol abbr");
const bodySections = (page: Page, position: number) => song(page, position).locator("[data-section]");
/** Pastilles d'un chant du Sommaire : seulement en deux volets (ordinateur, tablette
 *  couchée ; docs/spec-deux-volets.md, Q6). */
const pastilles = (page: Page, position: number) =>
  page.getByRole("navigation", { name: "Sommaire" }).locator(`[data-sommaire="${position}"] [data-pastille]`);
const copyButton = (page: Page, position: number) => song(page, position).getByRole("button", { name: "Copier les paroles" });
const CULTE = ["I", "C1", "R", "Int", "C2", "P"];
const ecrituresPerso = (db: { writes: { path: string }[] }) => db.writes.filter((w) => w.path.startsWith("partitions") || w.path.includes("/versions/"));

test("BC-6 : ma partition retouchée dans la base, la vue Partitions et le mode louange du site lisent la version du culte", async ({ page }) => {
  const db = await openPartitions(page, { [PARTITION_ABBA]: maPartition(MY_ABBA) });
  await expect(lyricLine(page, "planait")).toHaveCount(1);
  await expect(lyricLine(page, "flottait")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Je lis/ })).toHaveCount(0);
  await expect(song(page, 1).getByText(/^Ma (version|partition)/)).toHaveCount(0);
  await capture(page, "site-version-du-culte");

  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  await expect(onStage(page, "planait").first()).toBeVisible();
  await expect(onStage(page, "flottait")).toHaveCount(0);
  expect(ecrituresPerso(db), "rien ne s'écrit dans mes partitions ni dans versions/{uid}").toEqual([]);
  expect(db.doc(PARTITION_ABBA)?.content, "ma partition reste dans la base").toBe(MY_ABBA);
});

test("BC-6 : une ancienne « Ma version » de la setlist (versions/{uid}) ne se lit plus sur le site et reste dans la base", async ({ page }) => {
  const ancienne = myDoc({ "abba-pere": { content: MY_ABBA, structure: null, shared: false } });
  const db = await openPartitions(page, { [VERSION_DOC]: ancienne });
  await expect(lyricLine(page, "planait")).toHaveCount(1);
  await expect(lyricLine(page, "flottait")).toHaveCount(0);
  await expect(song(page, 1).getByText("Ma version", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  await expect(onStage(page, "planait").first()).toBeVisible();
  expect(ecrituresPerso(db)).toEqual([]);
  expect(db.doc(VERSION_DOC)).toMatchObject({ items: { "abba-pere": { content: MY_ABBA } } });
});

test("BC-6 : ma structure (partition et ancienne version) ne change plus le corps, le bandeau, le sommaire ni la liste", async ({ page }) => {
  await openPartitions(page, {
    [PARTITION_ABBA]: maPartition(null, MY_STRUCTURE.map((id, k) => `${id}-${k}`)),
    [VERSION_DOC]: myDoc({ "abba-pere": { content: null, structure: MY_STRUCTURE, shared: false } }),
  });
  await expect(bodySections(page, 1)).toHaveCount(CULTE.length);
  await expect(bodySections(page, 1).nth(0)).toContainText("Intro");
  await expect(strip(page, 1)).toHaveText(CULTE);
  const deuxVolets = await enDeuxVolets(page);
  if (deuxVolets) {
    await ouvrirSommaire(page);
    await expect(pastilles(page, 1), "le sommaire suit la structure du culte").toHaveText(CULTE);
    return; // pas de vue liste en deux volets
  }
  await ouvrirListe(page);
  await expect(page.getByRole("listitem").filter({ hasText: "Abba Père" }).first()).toContainText("Int");
});

test("« Structure seule » masque le corps, le bandeau garde la structure du culte (ma structure dans la base)", async ({ page }) => {
  await openPartitions(page, {
    [VERSION_DOC]: myDoc({ "abba-pere": { content: null, structure: MY_STRUCTURE, shared: false } }),
  });
  const marge = await ouvrirAffichage(page);
  await marge.getByRole("radio", { name: "Plan", exact: true }).click();
  await expect(bodySections(page, 1)).toHaveCount(0);
  await expect(strip(page, 1)).toHaveText(CULTE);
});

test("BC-6, chant chinois : ma partition (un caractère changé, le refrain seul) ne se lit plus sur le site", async ({ page }) => {
  await enParoles(page);
  const zh = readFileSync("content/songs/一生爱你.cho", "utf8");
  await openPartitions(page, {
    [PARTITION_ZH]: { ownerUid: MUSICIEN.uid, ownerName: "Ruth K.", base: zh, content: zh.replace("宝", "寶"), structure: ["chorus-3-0"], key: null, traits: [], sharedWith: [], sharedTraits: false },
  });
  await expect(song(page, 2).locator("[data-copy-line]", { hasText: "宝" }).first()).toBeVisible();
  await expect(song(page, 2).locator("[data-copy-line]", { hasText: "寶" })).toHaveCount(0);
  expect(await bodySections(page, 2).count(), "toutes les sections du culte, pas mon refrain seul").toBeGreaterThan(1);
  await expect(song(page, 2).locator('[data-ligne="pinyin"]').first(), "le pinyin est là").toBeVisible();
});

test("« Copier les paroles » reste offert : sur le site je suis toujours la setlist de la présidence", async ({ page }) => {
  await openPartitions(page, {
    [PARTITION_ABBA]: maPartition(MY_ABBA),
    [VERSION_DOC]: myDoc({ "一生爱你": { content: null, structure: ["chorus-3"], shared: false } }),
  });
  await expect(copyButton(page, 1)).toHaveCount(1);
  await expect(copyButton(page, 2)).toHaveCount(1);
});

test("au Crayon : ni « Ordre » ni « Revenir à la présidence » ; « Rétablir l'original » est une puce de 32 px, 12 px au moins, zone de toucher de 44 px (dimanche-17)", async ({ page }, info) => {
  const adaptee = { ...SETLIST, items: [item({ songSlug: "abba-pere", position: 1, contentOverride: MY_ABBA }), SETLIST.items[1]] };
  await openPartitions(page, { [SETLIST_DOC]: adaptee, [PARTITION_ABBA]: maPartition(SOURCE_ABBA.replace("planait sur la", "voguait sur la")) });
  await expect(lyricLine(page, "flottait"), "l'adaptation du culte").toHaveCount(1);
  await basculerMode(page);
  await expect(page.locator("[data-barre-crayon]").getByRole("button")).toHaveText(["Accord", "Paroles", "Terminé"]);
  await expect(page.getByRole("button", { name: "Revenir à la présidence" })).toHaveCount(0);
  await verifierPuce(song(page, 1).getByRole("button", { name: "Rétablir l'original" }), info);
});

// Les anciennes versions de la setlist (`versions/{uid}`) ne se lisent plus sur le site, mais GCC Louange les lit
// encore par cette règle : ses cas, testés à l'écran avant BC-6, le sont ici sans page.
test.describe("anciennes versions de la setlist : la règle (sans page)", () => {
  const AUTRE = "uid-christelle";
  const mienne: SetlistVersions = { authorUid: MUSICIEN.uid, authorName: "Ruth K.", items: { "abba-pere": { content: MY_ABBA, structure: null, shared: false } }, choices: {} };

  test("ma version s'affiche d'office pour moi ; non partagée, elle n'est proposée à personne d'autre", () => {
    const pourMoi = songVersionView("abba-pere", MUSICIEN.uid, { [MUSICIEN.uid]: mienne });
    expect(pourMoi).toMatchObject({ shown: "mine", content: MY_ABBA, value: MUSICIEN.uid });
    expect(pourMoi.options.map((o) => o.kind)).toEqual(["presidence", "mine"]);
    const pourUnAutre = songVersionView("abba-pere", AUTRE, { [MUSICIEN.uid]: mienne });
    expect(pourUnAutre).toMatchObject({ shown: "presidence", content: null, value: "presidence" });
    expect(pourUnAutre.options.map((o) => o.kind)).toEqual(["presidence"]);
  });

  test("un choix vers une version qui n'est plus proposée revient à la présidence", () => {
    const versions: Record<string, SetlistVersions> = { [MUSICIEN.uid]: mienne, [AUTRE]: { authorUid: AUTRE, authorName: "Christelle D.", items: {}, choices: { "abba-pere": MUSICIEN.uid } } };
    expect(songVersionView("abba-pere", AUTRE, versions)).toMatchObject({ shown: "presidence", content: null, value: "presidence" });
  });

  test("choisir « présidence » alors que j'ai ma version : la présidence s'affiche, la mienne reste proposée", () => {
    const v = songVersionView("abba-pere", MUSICIEN.uid, { [MUSICIEN.uid]: { ...mienne, choices: { "abba-pere": "presidence" } } });
    expect(v).toMatchObject({ shown: "presidence", content: null, value: "presidence" });
    expect(v.mine?.content).toBe(MY_ABBA);
    expect(v.options.map((o) => o.kind)).toEqual(["presidence", "mine"]);
  });
});

import { readFileSync } from "node:fs";
import { basculerMode } from "./helpers/menuSetlist";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage } from "./helpers/louange";
import { ouvrirPartitions } from "./helpers/setlist";

// Lot 9, tranche MV (docs/spec-harmonie.md) : au Crayon, une retouche d'une section répétée vaut pour « Toutes les
// répétitions » ou pour « Seulement ce passage » (copie de section). Lot BC, BC-6 (docs/spec-ma-version-gcc-louange.md) :
// sur le site le Crayon est celui de qui règle la setlist et la retouche va à tout le culte ; le même choix « pour moi »
// se teste dans GCC Louange (tests/app-musiciens-retouche.spec.ts). Une ancienne version à moi ne se lit plus sur le site.

const RUTH: FakeProfile = {
  uid: "uid-musicien",
  email: "musicien@example.com",
  firstName: "Ruth",
  lastName: "Kouassi",
  planningName: "Ruth K.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};

const SETLIST_ID = "setlist-passage";
const SETLIST_DOC = `setlists/${SETLIST_ID}`;
const RUTH_DOC = `setlists/${SETLIST_ID}/versions/${RUTH.uid}`;

/** Deux refrains chez la présidence (C R C R), un refrain répété en 中文. */
const DEUX_REFRAINS = ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-3-3"];
const ZH_DEUX_REFRAINS = ["verse-2-0", "chorus-3-1", "chorus-3-2"];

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

const setlist = (structure: string[] = DEUX_REFRAINS, zhStructure: string[] = ZH_DEUX_REFRAINS) => ({
  title: "Culte du 28 septembre",
  leader: "Jonathan Z.",
  category: "Culte Francophone",
  date: "2026-09-28",
  language: "mixed",
  notes: "",
  // Ruth a créé la setlist : elle la règle (le Crayon du site lui est réservé).
  ownerId: RUTH.uid,
  isPrivate: false,
  items: [
    item({ songSlug: "abba-pere", position: 1, structureOverride: structure }),
    item({ songSlug: "一生爱你", position: 2, structureOverride: zhStructure }),
  ],
});

const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const CHORUS = ABBA.slice(ABBA.indexOf("{start_of_chorus"), ABBA.indexOf("{end_of_chorus}") + "{end_of_chorus}".length);
/** Version de Ruth avec un seul passage retouché : le refrain copié en fin de
 *  source (7e section → `chorus-7`) dit « Abba Papa » sur sa 2e ligne. */
const ABBA_PASSAGE = `${ABBA}\n\n${CHORUS.replace("Abba [D]Père, je [E]suis", "Abba [D]Papa, je [E]suis")}`;
/** Première ligne du refrain, retouchée dans la feuille d'édition. */
const LIGNE_PAPA = "Abba Père, je suis à Toi, Abba Père, je suis à Toi,".replaceAll("Père", "Papa");

const ruthDoc = (items: Record<string, unknown>) => ({
  authorUid: RUTH.uid,
  authorName: "Ruth K.",
  items,
  choices: {},
});

/** Ma version de Ruth : le refrain retouché est la copie `chorus-7`, placée
 *  dans sa structure. */
const passageItem = (structure: string[]) => ({
  content: ABBA_PASSAGE,
  structure,
  shared: false,
  sectionOrigins: { "chorus-7": "chorus-3" },
});

const song = (page: Page, position: number) => page.locator(`[data-outline-item="${position}"]`);
const bodySections = (page: Page, position: number) => song(page, position).locator("[data-section]");
const sectionAt = (page: Page, position: number, uid: string) =>
  song(page, position).locator(`[data-section-uids="${uid}"]`);
const lyricLine = (page: Page, text: string) => page.locator("[data-copy-line]", { hasText: text });
/** Page affichée du mode louange, sans la copie invisible qui sert à mesurer. */
const onStage = (page: Page, text: string) =>
  page.locator("[data-performance-mode] [data-copy-line]:not([aria-hidden=true] *)", { hasText: text });
/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}

async function openPartitions(
  page: Page,
  extraDocs: Record<string, Record<string, unknown>> = {},
  who: FakeProfile = RUTH,
  doc: Record<string, unknown> = setlist(),
) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: "" }),
  );
  await page.addInitScript(() => localStorage.setItem("perf-role-preset", "pianiste"));
  const db = await signInAs(page, who, { [SETLIST_DOC]: doc, ...extraDocs }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  return db;
}

/** Touche une ligne d'une occurrence précise (mode d'édition). */
async function tapLine(page: Page, position: number, uid: string, text: string) {
  await sectionAt(page, position, uid).getByRole("button").filter({ hasText: text }).first().click();
}

/** Retouche les paroles d'une ligne, en choisissant la portée si elle est proposée. */
async function editLyrics(page: Page, uid: string, text: string, next: string, scope?: string) {
  await tapLine(page, 1, uid, text);
  if (scope) await page.getByRole("button", { name: scope }).click();
  await page.getByRole("button", { name: "Modifier les paroles" }).click();
  await page.locator("textarea").fill(next);
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("button", { name: "Modifier les paroles" })).toBeVisible();
  await page.getByRole("button", { name: "Valider" }).click();
}

/** L'item d'Abba Père (ou du chant chinois) tel qu'écrit dans la setlist. */
type Ecrit = { contentOverride?: string; structureOverride?: string[]; sectionOrigins?: Record<string, string> };
const ecrit = (db: Awaited<ReturnType<typeof openPartitions>>, rang = 0) => (db.doc(SETLIST_DOC)!.items as Ecrit[])[rang];
const partitionsEcrites = (db: Awaited<ReturnType<typeof openPartitions>>) => db.writes.filter((w) => w.path.startsWith("partitions") || w.path.includes("/versions/"));

test("le choix de portée n'apparaît que dans une section répétée", async ({ page }) => {
  await openPartitions(page);
  await basculerMode(page, "Ma version");

  await tapLine(page, 1, "verse-2-0", "planait");
  await expect(page.getByRole("button", { name: "Seulement ce passage" }), "un couplet joué une fois").toHaveCount(0);
  await page.getByRole("button", { name: "Annuler" }).first().click();

  await tapLine(page, 1, "chorus-3-3", "Abba");
  await expect(page.getByRole("button", { name: "Seulement ce passage" }), "choisi d'avance").toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Toutes les répétitions" })).toHaveAttribute("aria-pressed", "false");
  await capture(page, "mv-choix-de-portee");
});

test("« Toutes les répétitions », choisi explicitement, retouche les deux refrains", async ({ page }) => {
  const db = await openPartitions(page);
  await basculerMode(page, "Ma version");
  await editLyrics(page, "chorus-3-3", "Abba", LIGNE_PAPA, "Toutes les répétitions");

  await expect(lyricLine(page, "Papa"), "les deux refrains changent").toHaveCount(2);
  await expect.poll(() => ecrit(db).contentOverride ?? "").toContain("Papa");
  expect(ecrit(db).structureOverride, "la structure ne bouge pas").toEqual(DEUX_REFRAINS);
  expect(ecrit(db).sectionOrigins ?? {}).toEqual({});
  expect(partitionsEcrites(db), "rien pour moi : « pour moi » est dans GCC Louange").toEqual([]);
});

test("« Seulement ce passage » ne retouche que le refrain touché", async ({ page }) => {
  const db = await openPartitions(page);
  await basculerMode(page, "Ma version");
  await editLyrics(page, "chorus-3-3", "Abba", LIGNE_PAPA, "Seulement ce passage");

  await expect(lyricLine(page, "Papa")).toHaveCount(1);
  await expect(bodySections(page, 1).nth(1), "le premier refrain est intact").not.toContainText("Papa");
  await expect(bodySections(page, 1).nth(3)).toContainText("Papa");
  await expect(song(page, 1).locator('[data-marque="moi"]')).toHaveCount(0);
  await capture(page, "mv-seulement-ce-passage");

  await expect.poll(() => ecrit(db).contentOverride ?? "").toContain("Abba [D]Papa");
  expect(ecrit(db).structureOverride).toEqual(["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-7-3"]);
  expect(ecrit(db).sectionOrigins).toEqual({ "chorus-7": "chorus-3" });
  expect(partitionsEcrites(db), "rien pour moi").toEqual([]);
});

test("le mode louange joue le passage du culte retouché seul ; une ancienne version à moi, d'une autre structure, ne se lit plus sur le site", async ({ page }) => {
  const culte = setlist();
  culte.items[0] = item({ songSlug: "abba-pere", position: 1, structureOverride: ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-7-3"], contentOverride: ABBA_PASSAGE, sectionOrigins: { "chorus-7": "chorus-3" } });
  await openPartitions(page, { [RUTH_DOC]: ruthDoc({ "abba-pere": passageItem(["chorus-3-0", "chorus-7-1"]) }) }, RUTH, culte);
  await expect(bodySections(page, 1), "la structure du culte, pas la mienne").toHaveCount(4);
  await expect(lyricLine(page, "Papa")).toHaveCount(1);

  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  // Le passage retouché est le dernier des quatre : on tourne les pages jusqu'à lui.
  for (let k = 0; k < 8 && !(await onStage(page, "Papa").count()); k++) await page.keyboard.press("ArrowRight");
  await expect(onStage(page, "Papa")).toHaveCount(1);
  await capture(page, "mv-mode-louange");
});


test("chant chinois : « Seulement ce passage » garde le pinyin de l'autre refrain", async ({ page }) => {
  // 一生爱你 a un scan, affiché par défaut : on retouche ici ses paroles.
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
  const db = await openPartitions(page);
  await basculerMode(page, "Ma version");
  await expect(lyricLine(page, "敬")).toHaveCount(2);

  await sectionAt(page, 2, "chorus-3-2").getByRole("button").filter({ hasText: "敬" }).first().click();
  await page.getByRole("button", { name: "Seulement ce passage" }).click();
  await page.getByRole("button", { name: "Supprimer la ligne" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();

  await expect(lyricLine(page, "敬")).toHaveCount(1);
  await expect(song(page, 2).locator("span").filter({ hasText: /^jìng$/ }).first()).toBeVisible();
  await song(page, 2).scrollIntoViewIfNeeded();
  await capture(page, "mv-zh-seulement-ce-passage");

  await expect.poll(() => ecrit(db, 1).structureOverride).toEqual(["verse-2-0", "chorus-3-1", "chorus-4-2"]);
  expect(ecrit(db, 1).sectionOrigins).toEqual({ "chorus-4": "chorus-3" });
  expect(partitionsEcrites(db), "rien pour moi").toEqual([]);
});

import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { basculerMode } from "./helpers/menuSetlist";
import { ouvrirPartitions } from "./helpers/setlist";

// Un passage ou tous, tranche UP-4 (docs/spec-ma-partition.md, « Un passage ou tous ») : avec l'ordre « Une fois
// chacune », la feuille du Crayon montre le plan en pastilles et demande pour quel passage ; le passage retouché seul
// s'affiche sous sa section d'origine avec sa note. Base simulée ; noms fictifs.

const SOLENE: FakeProfile = {
  uid: "uid-solene",
  email: "solene.marchetti@example.invalid",
  firstName: "Solène",
  lastName: "Marchetti",
  planningName: "Solène M.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};

const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const ZH = readFileSync("content/songs/一生爱你.cho", "utf8");
const STRUCT_ZH = ["intro-1-0", "verse-2-1", "chorus-3-2", "chorus-3-3"];
const SETLIST_ID = "setlist-passage-unique";
const SETLIST_DOC = `setlists/${SETLIST_ID}`;
const STRUCT_SETLIST = ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-3-3"];

const maPartition = (slug: string, base: string, structure: string[], extra: Record<string, unknown> = {}) => ({
  [`partitions/${SOLENE.uid}__${slug}`]: {
    slug, ownerUid: SOLENE.uid, ownerName: "Solène M.", base, content: null, structure, key: null,
    traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z"), ...extra,
  },
});
const setlist = (ownerId = "uid-autre") => ({
  title: "Culte du 5 décembre",
  leader: "Solène M.",
  category: "Culte Francophone",
  date: "2026-12-05",
  language: "mixed",
  notes: "",
  ownerId,
  isPrivate: false,
  items: [
    { songSlug: "abba-pere", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: STRUCT_SETLIST, sectionNotes: {}, notes: "" },
  ],
});

const ordre = (page: Page, valeur: "played" | "unique" | "structure") =>
  page.addInitScript((v) => {
    localStorage.setItem("partition-layout", v);
    localStorage.setItem("partition-layout-uid-solene", v);
  }, valeur);
const sansAide = (page: Page) => page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
const feuille = (page: Page) => page.getByRole("dialog").first();
const uidsAffiches = (page: Page) => page.locator("[data-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-section-uids")));
const sansGoogle = (page: Page) =>
  page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));

async function pageSetlist(page: Page, ordreChoisi: "played" | "unique" | "structure" = "unique", ownerId = "uid-autre") {
  await ordre(page, ordreChoisi);
  await sansGoogle(page);
  const db = await signInAs(page, SOLENE, { [SETLIST_DOC]: setlist(ownerId) }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  await basculerMode(page, "Crayon");
  return db;
}
const retoucherParoles = async (page: Page, ancien: string, nouveau: string) => {
  await page.getByRole("button", { name: "Modifier les paroles" }).click();
  const champ = feuille(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace(ancien, nouveau));
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
};
const valider = (page: Page) => feuille(page).getByRole("button", { name: "Valider", exact: true });
const pastilles = (page: Page) => feuille(page).locator("[data-passage-pastille]");

// Le plan en pastilles, sur la page de la setlist du site, pour qui la règle (lot BC, BC-6 : la retouche y va à tout le
// culte, sans question ; « pour moi » et la page d'un chant sont dans GCC Louange, tests/app-musiciens-*.spec.ts et
// tests/louange-passage-unique.spec.ts pour la lecture d'un passage retouché seul).
type Entree = { contentOverride?: string; structureOverride?: string[]; sectionOrigins?: Record<string, string> };
const items = (db: { doc(p: string): Record<string, unknown> | undefined }) => db.doc(SETLIST_DOC)!.items as Entree[];

test("page setlist, « Une fois chacune » : la feuille montre le plan, rien n'est choisi, le passage choisi devient une section à part sous le refrain, dans la setlist", async ({ page }) => {
  const db = await pageSetlist(page, "unique", SOLENE.uid);
  await page.locator('[data-outline-item="1"]').locator('[data-section-uids~="chorus-3-3"]').getByRole("button").filter({ hasText: "Abba" }).first().click();
  await expect(feuille(page).locator("[data-passage-choix]")).toBeVisible();
  await expect(pastilles(page)).toHaveCount(4);
  for (const i of [0, 2]) await expect(pastilles(page).nth(i), "autre section : grisée").toBeDisabled();
  await expect(valider(page)).toBeDisabled();
  await pastilles(page).nth(3).click();
  await retoucherParoles(page, "Abba", "Papa");
  await expect(page.locator("[data-choix-destination]"), "plus de question « Pour moi / Pour tout le culte »").toHaveCount(0);

  await expect.poll(() => String(items(db)[0].contentOverride)).toContain("Papa");
  await expect(page.locator("[data-passage-note]")).toHaveText("Refrain · 2ᵉ fois");
  expect(await uidsAffiches(page)).toEqual(["verse-2-0", "chorus-3-1", expect.stringMatching(/^chorus-\d+-3$/), "verse-5-2"]);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(1);
  expect(items(db)[0].structureOverride).toEqual(["verse-2-0", "chorus-3-1", "verse-5-2", expect.stringMatching(/^chorus-\d+-3$/)]);
  expect(Object.values(items(db)[0].sectionOrigins ?? {})).toEqual(["chorus-3"]);
  expect(db.doc(`partitions/${SOLENE.uid}__abba-pere`), "aucune partition écrite").toBeUndefined();
});

test("page setlist, « Une fois chacune » : « Toutes les répétitions » ne copie rien", async ({ page }) => {
  const db = await pageSetlist(page, "unique", SOLENE.uid);
  await page.locator('[data-outline-item="1"]').locator('[data-section-uids~="chorus-3-1"]').getByRole("button").filter({ hasText: "Abba" }).first().click();
  await feuille(page).locator("[data-passage-toutes]").click();
  await retoucherParoles(page, "Abba", "Papa");
  await expect.poll(() => String(items(db)[0].contentOverride)).toContain("Papa [D]Père");
  await expect(page.locator("[data-passage-note]")).toHaveCount(0);
  const source = String(items(db)[0].contentOverride);
  expect(source.split("Papa [D]Père").length - 1, "la ligne change une fois, dans le refrain commun aux deux passages").toBe(1);
  expect(source.split("{start_of_chorus").length, "aucune copie de section").toBe(ABBA.split("{start_of_chorus").length);
  expect(items(db)[0].structureOverride).toEqual(STRUCT_SETLIST);
  expect(db.doc(`partitions/${SOLENE.uid}__abba-pere`), "aucune partition écrite").toBeUndefined();
});

test("ordre « Tout le chant », page setlist : la feuille garde « Seulement ce passage | Toutes »", async ({ page }) => {
  await pageSetlist(page, "played", SOLENE.uid);
  await page.locator('[data-outline-item="1"]').locator('[data-section-uids="chorus-3-3"]').getByRole("button").filter({ hasText: "Abba" }).first().click();
  await expect(feuille(page).locator("[data-passage-choix]")).toHaveCount(0);
  await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
});

// Un passage que j'ai retouché seul, pour moi, déjà dans la base : la copie est en fin de source (`chorus-7`).
const ABBA_COPIE = `${ABBA}\n{start_of_chorus: Pont}\nAbba [D]Papa, je suis à To[A]i,\n{end_of_chorus}\n`;

test("BC-6, page setlist : ma copie d'un passage (ma partition) ne se lit plus sur le site, la rangée garde la structure du culte, sans repère", async ({ page }) => {
  await ordre(page, "played");
  await sansGoogle(page);
  const db = await signInAs(
    page,
    SOLENE,
    {
      [SETLIST_DOC]: setlist(),
      ...maPartition("abba-pere", ABBA, ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-7-3"], { content: ABBA_COPIE, sectionOrigins: { "chorus-7": "chorus-3" } }),
    },
    `/setlists/${SETLIST_ID}`,
  );
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  const rangee = page.locator('[data-outline-item="1"]').getByRole("list", { name: "Structure" }).first();
  await expect(rangee.locator("li")).toHaveCount(4);
  await expect(page.locator("[data-passage-retouche], [data-passage-note]")).toHaveCount(0);
  expect(await uidsAffiches(page)).toEqual(STRUCT_SETLIST);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(0);
  expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "ma partition reste telle quelle dans la base").toEqual([]);
});

test("BC-6, page chant (ZH) : ma partition du chant ne s'y lit plus, et le Crayon n'y est plus", async ({ page }) => {
  await sansAide(page);
  await enParoles(page);
  await sansGoogle(page);
  await signInAs(page, SOLENE, maPartition("一生爱你", ZH, STRUCT_ZH, { content: ZH.replace("宝", "寶") }), `/songs/${encodeURIComponent("一生爱你")}`);
  await expect(page.locator("[data-copy-line]", { hasText: "宝" }).first()).toBeVisible();
  await expect(page.locator("[data-copy-line]", { hasText: "寶" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Crayon", exact: true })).toHaveCount(0);
  await expect(page.locator("[data-passage-retouche], [data-passage-note]")).toHaveCount(0);
});

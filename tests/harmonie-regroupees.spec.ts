import { expect, test, type Locator, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirIdeesApp } from "./helpers/musiciens";
import { parseChordPro } from "../src/lib/chordpro/parser";

// Lot IR (docs/spec-idees-regroupees.md) : une carte par changement d'accords,
// pas par section. Sur « Au nom de Jésus » (en D), Gmaj7 couvre Couplet 1,
// Couplet 2 et Pont : une carte, trois sections, trois refus, trois puces. Lot BC, BC-7a : porté dans GCC Louange (le
// volet du chant joué) ; « Montrer » et « Essayer dans Ma version » n'y sont pas.

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const CULTE = csv([
  ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono", "PPT", "Orateur", "Traducteur", "Sainte cène"],
  ["20/09", "Clémence R.", "", "", "Ambroise V.", "", "", "", "", "", "", ""],
]);

const AMBROISE: FakeProfile = {
  uid: "uid-ambroise",
  email: "ambroise@example.com",
  firstName: "Ambroise",
  lastName: "Velin",
  planningName: "Ambroise V.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
  ...musicien("piano", "guitare"),
};

const SLUG = "au-nom-de-jesus";
const chant = parseChordPro(fs.readFileSync(path.join(process.cwd(), "content", "songs", `${SLUG}.cho`), "utf-8"));
const uidDe = (nom: string) => chant.sections.find((s) => s.name === nom)!.uid;
const COUPLET_1 = uidDe("Couplet 1");
const COUPLET_2 = uidDe("Couplet 2");
const PONT = uidDe("Pont");

/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}

const routeSheet = (page: Page) =>
  page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
  });

/** Lot BC, BC-7a : les idées ont quitté la page du chant du site ; elles se lisent dans GCC Louange, volet ouvert. */
async function ouvrirChant(page: Page, docs: Record<string, Record<string, unknown>> = {}) {
  await routeSheet(page);
  return ouvrirIdeesApp(page, AMBROISE, SLUG, docs);
}

/** La carte d'une fiche dans le bloc d'un passage, « Voir plus » du bloc si elle n'est pas dans les trois premières. */
async function carte(page: Page, passage: string, fiche: string): Promise<Locator> {
  const bloc = page.locator(`[data-idees-harmonie] [data-passage="${passage}"]`);
  const cartes = bloc.locator(`[data-suggestion^="${fiche}__"]`);
  const voirPlus = bloc.getByRole("button", { name: "Voir plus" });
  // Les cartes arrivent avec le catalogue des fiches : les attendre avant de compter.
  await expect(page.locator("[data-suggestion]").first()).toBeVisible();
  if ((await cartes.count()) === 0 && (await voirPlus.isVisible())) await voirPlus.click();
  await expect(cartes).toHaveCount(1);
  return cartes;
}

// Plus de regroupement (H4-1, docs/spec-harmonie-accords.md) : une carte par idée et par passage.
// Supprimés, sans objet : « Montrer i/n » (un seul « Montrer », qui va au passage), la contraction
// « Couplets 1 et 2 · Pont » sous le titre, le compteur d'endroits, « Essayer où ? » et ses puces de section.
test("une idée qui revient dans trois sections a une carte dans chacun de ces passages", async ({ page }) => {
  await ouvrirChant(page);
  for (const uid of [COUPLET_1, COUPLET_2, PONT]) {
    const maj7 = await carte(page, uid, "couleurs/maj7");
    await expect(maj7).toContainText("Gmaj7");
  }
  const premiere = await carte(page, COUPLET_1, "couleurs/maj7");
  await premiere.scrollIntoViewIfNeeded();
  await capture(page, "idees-par-passage");
});

test("« Ne marche pas » écarte l'idée dans tout le chant : un refus par passage, une ligne par fiche dans les écartées", async ({ page }) => {
  const db = await ouvrirChant(page);
  const maj7 = await carte(page, COUPLET_1, "couleurs/maj7");
  await maj7.getByRole("button", { name: "Ne marche pas sur ce chant" }).click();
  await expect(page.locator('[data-suggestion^="couleurs/maj7__"]')).toHaveCount(0);

  const refus = db.writes.filter((w) => w.path.startsWith(`harmonie/${SLUG}/rejets/`));
  expect(refus.map((w) => w.data.suggestion).sort()).toEqual(
    [COUPLET_1, COUPLET_2, PONT].map((uid) => `couleurs/maj7__${uid}`).sort(),
  );

  const ecartees = page.getByText("1 idée écartée");
  await expect(ecartees, "une ligne pour la fiche, pas trois").toBeVisible();
  await ecartees.click();
  await expect(page.locator("details li")).toHaveCount(1);
  await expect(page.locator("details li")).toContainText("Velin");
});

test("un refus d'une seule section retire la carte de ce passage, pas celles des autres", async ({ page }) => {
  const ancien = `couleurs/maj7__${COUPLET_2}`;
  await ouvrirChant(page, {
    [`harmonie/${SLUG}/rejets/${ancien.replace(/\//g, "~")}`]: {
      uid: "uid-ambroise", auteur: "Ambroise Velin", suggestion: ancien, creeLe: "2026-10-01T10:00:00Z",
    },
  });
  await carte(page, COUPLET_1, "couleurs/maj7");
  await carte(page, PONT, "couleurs/maj7");
  await expect(page.locator(`[data-passage="${COUPLET_2}"] [data-suggestion^="couleurs/maj7__"]`)).toHaveCount(0);
  const ecartees = page.getByText("1 idée écartée");
  await expect(ecartees).toBeVisible();
  await ecartees.click();
  await expect(page.locator("details li")).toHaveCount(1);
});

test("chant chinois, interface en 中文 : le volet a un bloc par passage et des cartes avec « 试听 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.addInitScript(() => { (window as unknown as { AudioContext?: unknown }).AudioContext ??= class {}; });
  await routeSheet(page);
  await ouvrirIdeesApp(page, AMBROISE, "永活盼望");
  const feuille = page.locator("[data-idees-harmonie]");
  await expect(feuille).toBeVisible();
  await expect(feuille.locator("[data-passage]").first()).toBeVisible();
  await expect(feuille.locator("[data-suggestion]").first().getByRole("button", { name: "试听" })).toBeVisible();
  // « Montrer » (指出位置) n'est pas dans l'app : la page paginée ne défile pas.
  await expect(feuille.getByRole("button", { name: "指出位置" })).toHaveCount(0);
  await capture(page, "idees-par-passage-zh");
});

import { expect, test, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirPartitions } from "./helpers/setlist";

// Lot 9 / H2 et H4 dans une setlist : le bouton « Idées d'harmonie » sur un chant et la transition vers le chant suivant,
// retirés du site par BC-7a ; le bandeau du 升调 au-dessus d'un scan 简谱 reste (il dit la structure de la setlist).

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
// Ruth tient le piano : c'est le planning qui le dit, pas son profil.
const CULTE = csv([
  ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono", "PPT", "Orateur", "Traducteur", "Sainte cène"],
  ["20/09", "Jonathan Z.", "", "", "Ruth K.", "Éloïse M.", "", "", "", "Hewei", "", ""],
]);

const MUSICIEN: FakeProfile = {
  uid: "uid-musicien",
  email: "musicien@example.com",
  firstName: "Ruth",
  lastName: "Kouassi",
  planningName: "Ruth K.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
  ...musicien("piano", "guitare"),
};

const SETLIST_ID = "setlist-harmonie";
const SETLIST_DOC = `setlists/${SETLIST_ID}`;
// Ma partition de ce chant (là où « Essayer dans Ma version » écrivait, avant BC-6).
const VERSION_DOC = `partitions/${MUSICIEN.uid}__abba-pere`;

const item = (over: Record<string, unknown>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false,
  structureOverride: null, sectionNotes: {}, notes: "", ...over,
});

// Abba Père est en A, 一生爱你 en E : un quart plus haut, la transition le dit.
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
  items: [item({ songSlug: "abba-pere", position: 1 }), item({ songSlug: "一生爱你", position: 2 })],
};

/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}

async function openPartitions(page: Page, extra: Record<string, Record<string, unknown>> = {}) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
  });
  const db = await signInAs(page, MUSICIEN, { [SETLIST_DOC]: SETLIST, ...extra }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  return db;
}

// Lot BC, BC-7a (docs/spec-ma-version-gcc-louange.md) : Harmonie a quitté la page de la setlist du site. Plus de puce
// « Harmonie », ni de feuille ou de colonne des idées, ni de transition vers le chant suivant, ni de modulation appliquée
// pour tout le culte (perte acceptée : elle se fait à la main dans « Modifier »). Les idées se lisent dans GCC Louange.
test("BC-7a : un pianiste n'a plus de puce Harmonie sur la setlist du site, et rien ne s'écrit", async ({ page }) => {
  await page.addInitScript((u) => localStorage.setItem(`perf-idees-harmonie-${u}`, "1"), MUSICIEN.uid);
  const compte = page.waitForResponse((r) => decodeURIComponent(r.url()).includes(`users/${MUSICIEN.uid}`), { timeout: 30_000 });
  const db = await openPartitions(page);
  await compte;
  await expect(page.locator('[data-outline-item="1"] [data-accord-touchable]').first()).toBeVisible();
  await page.waitForTimeout(500); // l'accès Harmonie se calculait juste après la lecture du compte
  await expect(page.locator("[data-puce-harmonie]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Harmonie", exact: true })).toHaveCount(0);
  await expect(page.locator("[data-section-nom-bouton], [data-idees-harmonie], [data-harmonie-colonne]")).toHaveCount(0);
  await expect(page.getByText("Vers le chant suivant")).toHaveCount(0);
  await capture(page, "setlist-sans-harmonie");
  expect(db.writes.filter((w) => w.path === VERSION_DOC || w.path === SETLIST_DOC), "ni ma partition ni la setlist").toHaveLength(0);
});

test("un 升调 se voit au-dessus du scan 简谱, qui ne peut pas le montrer", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "always"));
  const avecModulation = {
    ...SETLIST,
    items: [
      SETLIST.items[0],
      item({ songSlug: "一生爱你", position: 2, sectionKeys: { "chorus-3": "F#" } }),
    ],
  };
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
  });
  await signInAs(page, MUSICIEN, { [SETLIST_DOC]: avecModulation }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  const bandeau = page.locator("[data-bandeau-modulation]");
  await expect(bandeau.first()).toContainText("on monte en F#");
});

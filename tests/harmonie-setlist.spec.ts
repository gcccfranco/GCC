import { expect, test, type Page } from "@playwright/test";
import { basculerMode } from "./helpers/menuSetlist";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirPartitions } from "./helpers/setlist";
import { verifierPuce } from "./helpers/puce";

// Lot 9 / H2 et H4 dans une setlist : le bouton « Idées d'harmonie » sur un
// chant, l'essai dans Ma version (jamais dans la setlist de la présidence), et
// la transition vers le chant suivant.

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
// MP-3 : « Essayer dans Ma version » écrit ma partition de ce chant (`versions/{uid}` n'est plus écrit).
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

const ouvrirLesIdees = async (page: Page) => {
  await page.getByRole("button", { name: "Harmonie", exact: true }).first().click();
  await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
};

/** Une carte d'un passage : « Essayer dans Ma version » s'applique d'un clic, à ce passage
 *  (H4-1 : plus de « Essayer où ? »). */
const uneSection = (page: Page) =>
  page.locator("[data-suggestion]").filter({ has: page.getByRole("button", { name: "Essayer dans Ma version", exact: true }) }).first();

test("un pianiste ouvre les idées d'un chant de la setlist, avec la transition vers le suivant", async ({ page }) => {
  await openPartitions(page);
  await ouvrirLesIdees(page);
  await expect(page.locator("[data-suggestion]").first()).toBeVisible();
  const transition = page.locator("section", { has: page.getByRole("heading", { name: "Vers le chant suivant" }) });
  await expect(transition, "Abba Père (A) → 一生爱你 (E) : une quinte plus haut").toContainText("Vers la tonalité du 5");
  await expect(transition).toContainText("一生爱你");
  await capture(page, "idees-setlist");
});

// Timothée, 22/11/2026 : dans une setlist, plus d'idées de forme (intro reprise de la fin du refrain, tag) ni de montée de ton.
test("setlist : ni montée de ton, ni tag, ni intro reprise du refrain ; la transition vers le chant suivant vient en dernier", async ({ page }) => {
  await openPartitions(page);
  await ouvrirLesIdees(page);
  const idees = page.locator("[data-idees-harmonie]");
  await expect(idees.locator("[data-suggestion]").first()).toBeVisible();
  await expect(idees.locator("[data-modulation]")).toHaveCount(0);
  await expect(idees.locator('[data-suggestion^="intros-fins/tag"], [data-suggestion^="intros-fins/intro-fin-du-refrain"]')).toHaveCount(0);
  await expect(idees.getByText(/tag|Intro avec la fin du refrain/i)).toHaveCount(0);
  await expect(page.locator("[data-idees-harmonie] .overflow-y-auto > :last-child")).toContainText("Vers le chant suivant");
  await expect(page.locator("[data-idees-harmonie] .overflow-y-auto > :last-child").getByRole("button", { name: "Écouter" })).toBeVisible();
});

test("« Harmonie » est une puce de 32 px, 12 px au moins, zone de toucher de 44 px (dimanche-17)", async ({ page }, info) => {
  await openPartitions(page);
  await verifierPuce(page.locator('[data-outline-item="1"]').getByRole("button", { name: "Harmonie", exact: true }), info);
});

test("hors « Ma version », l'idée se lit mais ne s'applique pas", async ({ page }) => {
  await openPartitions(page);
  await ouvrirLesIdees(page);
  await expect(page.getByRole("button", { name: "Essayer dans Ma version" })).toHaveCount(0);
});

test("« Essayer dans Ma version » écrit dans ma partition, jamais dans la setlist", async ({ page }) => {
  const db = await openPartitions(page);
  await basculerMode(page, "Ma version");
  await ouvrirLesIdees(page);
  const premiere = uneSection(page);
  // Les accords proposés sont les seconds de la ligne « avant → après ».
  const apres = await premiere.locator(".font-chord").nth(1).innerText();
  await premiere.getByRole("button", { name: "Essayer dans Ma version" }).click();

  await expect.poll(() => db.writes.filter((w) => w.path === VERSION_DOC).length).toBeGreaterThan(0);
  const dernier = db.writes.filter((w) => w.path === VERSION_DOC).pop()!;
  const premierAccord = apres.split(" – ")[0];
  expect(String(dernier.data.content), `le nouvel accord ${premierAccord} est écrit`).toContain(`[${premierAccord}]`);
  expect(
    db.writes.filter((w) => w.path === SETLIST_DOC || w.path.startsWith(`${SETLIST_DOC}/history`)),
    "la setlist de la présidence ne bouge pas",
  ).toHaveLength(0);
});

test("chant lu sur son scan 简谱 : l'app rappelle de reporter le changement", async ({ page }) => {
  // Préférence « toujours le scan » : la retouche part bien dans la version
  // texte, mais l'image ne bouge pas — l'app doit le dire.
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "always"));
  await openPartitions(page);
  await basculerMode(page, "Ma version");
  // Le chant à scan est le second (Abba Père, en premier, n'en a pas).
  await page.locator('[data-outline-item="2"]').getByRole("button", { name: "Harmonie", exact: true }).click();
  await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
  const premiere = page.locator("[data-suggestion]").first();
  await premiere.getByRole("button", { name: "Essayer dans Ma version" }).click();
  await expect(page.getByText(/À reporter sur la partition 简谱/)).toBeVisible();
});

test("chant sans scan 简谱 : pas de rappel « À reporter sur la partition 简谱 »", async ({ page }) => {
  // Sans préférence stockée, le scan est le défaut — mais Abba Père n'en a pas :
  // la retouche se voit directement dans la version texte.
  const db = await openPartitions(page);
  await basculerMode(page, "Ma version");
  await page.locator('[data-outline-item="1"]').getByRole("button", { name: "Harmonie", exact: true }).click();
  await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
  const premiere = uneSection(page);
  const enColonne = (await page.locator("[data-harmonie-colonne]").count()) > 0;
  await premiere.getByRole("button", { name: "Essayer dans Ma version" }).click();
  // En colonne (grand écran, H4-2), « Essayer » la laisse ouverte ; la feuille, elle, se ferme.
  if (enColonne) await expect(page.locator("[data-harmonie-colonne]")).toBeVisible();
  else await expect(page.locator("[data-idees-harmonie]")).toBeHidden();
  await expect.poll(() => db.writes.some((w) => w.path === VERSION_DOC), "la retouche est bien écrite").toBe(true);
  // Compte immédiat (sans attente) : le message dure 3 s, un `toHaveCount(0)`
  // attendrait sa disparition et passerait à tort.
  expect(await page.getByText(/À reporter sur la partition 简谱/).count()).toBe(0);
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

test("un chanteur ne voit pas le bouton", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: "" }),
  );
  await signInAs(page, { ...MUSICIEN, ...musicien("batterie") }, { [SETLIST_DOC]: SETLIST }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Harmonie", exact: true })).toHaveCount(0);
});

// Réglage « Idées d'harmonie » de la marge Affichage (Timothée, 22/11/2026) : le même que sur la page d'un chant.
test("setlist : « Idées d'harmonie » éteint dans Affichage retire la puce Harmonie et le toucher des noms de section", async ({ page }) => {
  await openPartitions(page);
  const puces = page.locator("[data-puce-harmonie]");
  await expect(puces.first()).toBeVisible();
  await expect(page.locator("[data-section-nom-bouton]").first()).toBeVisible();
  await page.getByRole("button", { name: "Affichage", exact: true }).first().click();
  const reglage = page.getByTestId("marge-affichage").getByRole("switch", { name: "Idées d'harmonie" });
  await expect(reglage).toBeChecked();
  await reglage.click();
  await expect(puces).toHaveCount(0);
  await expect(page.locator("[data-section-nom-bouton]")).toHaveCount(0);
  await expect(page.locator("[data-idees-harmonie]")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  await capture(page, "setlist-idees-eteintes");
  await reglage.click();
  await expect(puces.first()).toBeVisible();
});

// D1 (docs/spec-corrections-app-installee.md) : sur l'iPad Pro couché, le bloc en tête de la colonne de droite perdait son
// nom. Safari ne peint pas un plan à part (`z-index`) qui ouvre une colonne CSS ; Chromium si : on lit donc le plan.
test("setlist en deux colonnes : le nom de section n'a pas de plan à lui", async ({ page }) => {
  const plans = () => page.locator("[data-section-nom-bouton]").evaluateAll((l) => [...new Set(l.filter((e) => e.getClientRects().length).map((e) => getComputedStyle(e).zIndex))]);
  await openPartitions(page);
  await expect(page.locator("[data-section-nom-bouton]").first()).toBeVisible();
  // Une colonne (téléphone, tablette debout) : au-dessus de ses voisines.
  if (page.viewportSize()!.width < 1000) await expect.poll(plans).toEqual(["1"]);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await expect.poll(plans).toEqual(["auto"]);
});

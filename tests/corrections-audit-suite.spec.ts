import "./helpers/cleFirebase";
import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { ajouterChant, attendreEditeur, champNotes, champPresidence, deuxColonnesAttendues, ligneSection, ouvrirBibliotheque, rechercheBibliotheque, reglerElement, retirerSection, volet } from "./helpers/editeurSetlist";
import { basculerMode, cliquerMenuSetlist } from "./helpers/menuSetlist";
import { ligneHistorique, ouvrirPartitions } from "./helpers/setlist";
import { insererApresLaLigne } from "../src/lib/chordpro/editSource";
import { buildSetlistItems } from "../src/lib/setlist/buildSetlistItems";
import { buildFormItems, fusionner, isFormFusion } from "../src/lib/setlist/formItems";
import type { SetlistItem } from "../src/types/setList";
import type { SongIndexEntry } from "../src/types/song";

// Corrections de l'audit, suite du lot 1 (docs/spec-corrections-audit-lot-1.md) : setlists. Base simulée, noms fictifs.

const CULTE = "Culte Francophone";
const MUSICIEN: FakeProfile = {
  uid: "uid-musicien", email: "musicien@example.com", firstName: "Ruth", lastName: "Test", planningName: "Ruth T.",
  serviceRoles: { [CULTE]: ["musicien"] }, ...musicien("piano"),
};
const ID = "setlist-suite";
const DOC = `setlists/${ID}`;
const ECHEC = /Échec de l'enregistrement/;

const ligne = (over: Partial<SetlistItem>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
}) as SetlistItem;
const setlist = (items: SetlistItem[] = [], over: Record<string, unknown> = {}) => ({
  title: "Culte du 18 octobre", leader: "Présidence A", category: CULTE, date: "2026-10-18", language: "mixed", notes: "",
  ownerId: MUSICIEN.uid, isPrivate: false, isDraft: false, items, ...over,
});
const BASE = [ligne({ songSlug: "abba-pere", position: 1 }), ligne({ songSlug: "一生爱你", position: 2 })];

const items = (db: FakeDb) => (db.doc(DOC)?.items ?? []) as SetlistItem[];
const ecrits = (db: FakeDb) => db.writes.filter((w) => w.path === DOC);
const doc = (id = ID) => new RegExp(`documents/setlists/${id}(\\?|$)`);
const surPatch = (page: Page, faire: (r: Route) => unknown, id = ID) => page.route(doc(id), (r) => (r.request().method() === "PATCH" ? faire(r) : r.fallback()));
const surLecture = (page: Page, faire: (r: Route) => unknown) => page.route(doc(), (r) => (r.request().method() === "GET" ? faire(r) : r.fallback()));
/** Les requêtes de liste dont le corps contient `texte` répondent `statut` tant que `panne()` est vraie. */
const surRequete = (page: Page, texte: RegExp, panne: () => boolean, statut = 429) =>
  page.route(/:runQuery/, (r) => (panne() && texte.test(r.request().url() + r.request().postData()) ? r.fulfill({ status: statut, json: {} }) : r.fallback()));
const refus = (r: Route, status = 503) => r.fulfill({ status, json: { error: { code: status } } });

async function ouvrir(page: Page, docs: Record<string, Record<string, unknown>>, url: string, csvDuCulte = "", qui = MUSICIEN) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) =>
    r.fulfill({ status: 200, contentType: "text/csv", body: r.request().url().includes("Franco_Louange") ? csvDuCulte : "" }));
  await page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
  return signInAs(page, qui, docs, url);
}
const editeur = async (page: Page, over: Record<string, unknown> = {}) => {
  const db = await ouvrir(page, { [DOC]: setlist(BASE, over) }, `/${DOC}/edit`);
  await attendreEditeur(page, "Abba Père");
  return db;
};
async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}

// ─── L'éditeur et la page de la setlist ──────────────────────────────────────

test("n° 413 : retour pendant l'enregistrement, la page montre le nouvel ordre", async ({ page }) => {
  await ouvrir(page, { [DOC]: setlist(BASE) }, `/${DOC}`);
  await expect(page.getByText("Abba Père").first()).toBeVisible();
  await page.getByRole("link", { name: "Modifier", exact: true }).filter({ visible: true }).first().click();
  await attendreEditeur(page, "Abba Père");
  await surPatch(page, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.fallback(); });
  await ajouterChant(page, "Je reviens au cœur");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${ID}/?$`));
  await expect(page.getByText("Je reviens au cœur").first()).toBeVisible({ timeout: 15_000 });
});

for (const statut of [429, 503]) {
  test(`n° 205 : relecture refusée (${statut}), la retouche ne s'écrit pas et le dit`, async ({ page }) => {
    const db = await ouvrir(page, { [DOC]: setlist(BASE) }, `/${DOC}`);
    await ouvrirPartitions(page);
    const chant = page.locator('[data-outline-item="1"]');
    await expect(chant.locator("[data-section]").first()).toBeVisible();
    db.set(DOC, { ...db.doc(DOC), items: [...items(db), ligne({ songSlug: "a-la-croix", position: 3 })] });
    await surLecture(page, (r) => refus(r, statut));
    await chant.getByTestId("armure").click();
    const fenetre = page.getByTestId("fenetre-armure");
    await fenetre.getByRole("radio", { name: /^G(?![♭♯m])/ }).click();
    await fenetre.getByRole("button", { name: "Changer pour toute l'équipe" }).click();
    await expect(page.getByText(ECHEC)).toBeVisible();
    expect(ecrits(db)).toEqual([]);
    expect(items(db)).toHaveLength(3);
  });
}

test("n° 284 : une valeur remise pendant l'envoi s'enregistre aussi", async ({ page }) => {
  const db = await editeur(page);
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  let envois = 0;
  await surPatch(page, async (r) => { if (envois++ === 0) await retenue; await r.fallback(); });
  await champNotes(page).fill("Thème A");
  await expect.poll(() => envois, { timeout: 10_000 }).toBe(1);
  await champNotes(page).fill("");
  await page.waitForTimeout(300);
  lacher();
  await expect.poll(() => ecrits(db).map((w) => w.data.notes), { timeout: 10_000 }).toEqual(["Thème A", ""]);
});

test("n° 285 : un historique qui ne répond pas ne retient ni la suite ni « Terminé »", async ({ page }) => {
  const db = await editeur(page);
  await page.route(/\/history\/|setlists\/[^/]+:runQuery/, () => {});
  await champNotes(page).fill("Un");
  await expect.poll(() => db.doc(DOC)?.notes, { timeout: 10_000 }).toBe("Un");
  await champNotes(page).fill("Deux");
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(page).toHaveURL(new RegExp(`${ID}/?$`));
  expect(db.doc(DOC)?.notes).toBe("Deux");
});

test("n° 399 : la valeur remise comme avant efface le message d'échec", async ({ page }) => {
  await editeur(page);
  await surPatch(page, (r) => refus(r));
  await champNotes(page).fill("Un");
  const statut = page.getByRole("status").filter({ hasText: "Erreur lors de la sauvegarde" });
  await expect(statut).toBeVisible({ timeout: 10_000 });
  await champNotes(page).fill("");
  await expect(statut).toHaveCount(0);
});

test("n° 286 (pur) : fusionner puis défusionner garde l'origine des passages retouchés", () => {
  const map = Object.fromEntries((JSON.parse(readFileSync("public/songs-index.json", "utf8")) as { songs: SongIndexEntry[] }).songs.map((s) => [s.slug, s]));
  const origines = { "chorus-9": "chorus-3" };
  const adapte = `${readFileSync("content/songs/abba-pere.cho", "utf8")}\n{start_of_chorus}\n{section_id: chorus-9}\n[C]Abba\n{end_of_chorus}\n`;
  const form = buildFormItems([ligne({ songSlug: "abba-pere", position: 1, contentOverride: adapte, sectionOrigins: origines }), BASE[1]], map);
  const relue = buildFormItems(buildSetlistItems(fusionner(form, form.map((i) => i.uid))), map)[0];
  if (!isFormFusion(relue)) throw new Error("fusion attendue");
  expect(buildSetlistItems(relue.songs)[0].sectionOrigins).toEqual(origines);
});

test("n° 283 (pur) : la ligne retouchée et la ligne instrumentale partent ensemble", () => {
  expect(insererApresLaLigne("a\n[C]b\nc", { srcLine: 1 }, "[G] [D]", "[D]b")).toBe("a\n[D]b\n[G] [D]\nc");
  expect(insererApresLaLigne("[C]爱\nai\nc", { srcLine: 0, pinyinSrcLine: 1 }, "[G]", "[D]爱{ai}")).toBe("[D]爱{ai}\n[G]\nc");
  expect(insererApresLaLigne("[C]爱\nai\nc", { srcLine: 0, pinyinSrcLine: 1 }, "[G]")).toBe("[C]爱\nai\n[G]\nc");
});

test("n° 283 et 397 : l'accord changé puis « + Ligne instrumentale après » ; le pavé ouvert cache le « Valider » du bas", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: setlist(BASE) }, `/${DOC}`);
  await ouvrirPartitions(page);
  const chant = page.locator('[data-outline-item="1"]');
  await expect(chant.locator("[data-section]").first()).toBeVisible();
  await basculerMode(page);
  const feuille = page.getByRole("dialog");
  const accord = async (nom: string) => { for (const b of [nom, "Valider l'accord"]) await feuille.getByRole("button", { name: b, exact: true }).click(); };
  await chant.getByRole("button").filter({ hasText: "Abba" }).first().click();
  await feuille.locator("[data-vaul-no-drag] button, button").filter({ hasText: /^[A-G][#b♭♯]?m?7?$/ }).first().click();
  await accord("B");
  await feuille.getByRole("button", { name: "+ Ligne instrumentale après" }).click();
  await expect(feuille.getByRole("button", { name: "Valider", exact: true })).toHaveCount(0);
  await accord("E");
  await feuille.getByRole("button", { name: "Valider", exact: true }).click();
  await expect.poll(() => items(db)[0].contentOverride ?? "").not.toBe("");
  const avant = readFileSync("content/songs/abba-pere.cho", "utf8").split("\n");
  const apres = items(db)[0].contentOverride!.split("\n");
  expect(apres.length).toBe(avant.length + 1);
  const i = apres.findIndex((l, k) => l !== avant[k]);
  expect(apres[i], "la ligne touchée a changé").toContain("Abba");
  expect(apres[i + 1], "la ligne instrumentale la suit").not.toContain("Abba");
});

test("n° 398 : sans section choisie, l'éditeur dit que tout le chant est joué", async ({ page }) => {
  await ouvrir(page, { [DOC]: setlist([ligne({ songSlug: "abba-pere", position: 1, structureOverride: ["bridge-6-0"] })]) }, `/${DOC}/edit`);
  await attendreEditeur(page, "Abba Père");
  await reglerElement(page, "Abba Père");
  await retirerSection(page, "Pont");
  await expect(volet(page).getByText(/tout le chant est joué/)).toBeVisible();
});

test("n° 389 : « Dernière phrase » dit que le chant n'est pas lu, « Réessayer » le lit", async ({ page }) => {
  await editeur(page);
  let panne = true;
  await page.route(/\/api\/song\//, (r) => (panne ? r.fulfill({ status: 500, body: "" }) : r.fallback()));
  await page.route(/\/api\/song\?/, (r) => (panne ? r.fulfill({ status: 500, body: "" }) : r.fallback()));
  await reglerElement(page, "Abba Père");
  await volet(page).getByRole("button", { name: "Dernière phrase" }).click();
  const feuille = page.getByRole("dialog").filter({ hasText: "Dernière phrase (Dp)" });
  await expect(feuille.getByText("Le chant n'a pas pu être lu.")).toBeVisible();
  panne = false;
  await feuille.getByRole("button", { name: "Réessayer" }).click();
  await expect(feuille.getByRole("button", { name: "Ajouter", exact: true })).toBeEnabled();
});

test("n° 395 et 396 : Échap pendant une saisie en pinyin ne ferme rien", async ({ page }, info) => {
  await editeur(page);
  const enPinyin = (e: Element) => e.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true }));
  await reglerElement(page, "Abba Père");
  await ligneSection(volet(page), "Refrain").first().getByTitle("Note").click();
  const note = page.locator("input:focus, textarea:focus");
  await note.evaluate(enPinyin);
  await page.waitForTimeout(200);
  await expect(note).toHaveCount(1);
  if (!deuxColonnesAttendues(info)) return;
  await ouvrirBibliotheque(page);
  await rechercheBibliotheque(page).evaluate(enPinyin);
  await expect(rechercheBibliotheque(page)).toBeVisible();
});

test("n° 282 : comptes non lus, personne n'est « Membre inconnu » ; « Réessayer » rend les noms", async ({ page }) => {
  let panne = true;
  const docs = { [DOC]: setlist(BASE, { editeurs: ["uid-hugo"], rolesPartage: { "uid-hugo": "musicien" } }), "users/uid-hugo": { firstName: "Hugo", lastName: "Martel", email: "hugo@example.com" } };
  await ouvrir(page, docs, "/reglages");
  await surRequete(page, /"collectionId":"users"/, () => panne);
  await page.goto(`/${DOC}/edit`);
  await attendreEditeur(page, "Abba Père");
  await page.getByRole("button", { name: /^Équipe/ }).click();
  await expect(volet(page).getByText(/ne peuvent pas être lues/)).toBeVisible();
  await expect(volet(page).getByText("Membre inconnu")).toHaveCount(0);
  await expect(volet(page).getByRole("button", { name: "Ajouter quelqu'un" })).toHaveCount(0);
  panne = false;
  await volet(page).getByRole("button", { name: "Réessayer" }).press("Enter"); // la pastille de Next (développement) couvre le bouton
  await expect(volet(page).getByText(/^Hugo/)).toBeVisible();
});

// ─── Création ────────────────────────────────────────────────────────────────

const CSV = [["DATE", "PRESIDENCE"], ["04/10", "Présidence A"], ["11/10", "Présidence B"], ["18/10", ""], ["25/10", "Présidence B"]].map((l) => l.join(",")).join("\n");
async function creation(page: Page) {
  await page.clock.setFixedTime(new Date("2026-10-08T10:00:00"));
  await ouvrir(page, {}, "/setlists/new?autre=1", CSV);
  await page.goto("/setlists/new?autre=1");
  await page.getByLabel("Catégorie").selectOption(CULTE);
  await expect(champPresidence(page).locator("option", { hasText: "Présidence B" })).toHaveCount(1);
}

test("n° 393 et 420 : ni « Choisir… » ni une présidence sans séance à venir ne déplacent la date", async ({ page }) => {
  await creation(page);
  const date = page.locator('input[type="date"]');
  await champPresidence(page).selectOption("Présidence A");
  await expect(date).toHaveValue("2026-10-08");
  await champPresidence(page).selectOption("Présidence B");
  await expect(date).toHaveValue("2026-10-11");
  await champPresidence(page).selectOption("");
  await page.waitForTimeout(200);
  await expect(date).toHaveValue("2026-10-11");
});

test("n° 419 : une création quittée sans titre se reprend, ou s'oublie", async ({ page }) => {
  await ouvrir(page, {}, "/setlists");
  await page.goto("/setlists/new?autre=1");
  await ajouterChant(page, "Abba Père");
  await ajouterChant(page, "一生爱你");
  await page.goto("/setlists");
  await page.goto("/setlists/new?autre=1");
  const bandeau = page.getByTestId("creation-a-reprendre");
  await expect(bandeau).toContainText("2 éléments");
  await capture(page, "n419");
  await bandeau.getByRole("button", { name: "La reprendre" }).click();
  await attendreEditeur(page, "Abba Père");
  await attendreEditeur(page, "一生爱你");
  await expect(bandeau).toHaveCount(0);
  await page.goto("/setlists/new?autre=1");
  await bandeau.getByRole("button", { name: "L'oublier" }).click();
  await page.reload();
  await expect(page.getByLabel("Titre", { exact: true })).toBeVisible();
  await expect(bandeau).toHaveCount(0);
});

test("n° 390 : un planning lu en partie n'est pas « aucun service »", async ({ page }) => {
  await ouvrir(page, {}, "/reglages");
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 500, body: "" }));
  await surRequete(page, /planning/i, () => true, 503);
  await page.goto("/setlists/new");
  await expect(page.getByText("Le planning n'a pas pu être lu.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/n'a aucun service à venir/)).toHaveCount(0);
});

// ─── Lien de la présentation, historique, copie ──────────────────────────────

test("n° 274 et 387 : le lien reste dans le champ d'une disposition à l'autre ; vide, il ne s'enregistre pas ; pas d'« Annuler » pendant l'envoi", async ({ page }) => {
  const URL_LIEN = "https://www.canva.com/design/abc";
  await page.setViewportSize({ width: 1180, height: 820 });
  await ouvrir(page, { [DOC]: setlist(BASE, { presentationUrl: URL_LIEN }) }, `/${DOC}`);
  await cliquerMenuSetlist(page, /Changer le lien/);
  const champ = page.getByLabel(/présentation/i).and(page.locator("input"));
  await expect(champ).toHaveValue(URL_LIEN);
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(champ).toHaveValue(URL_LIEN);
  await champ.fill("");
  await expect(page.getByRole("button", { name: "Enregistrer", exact: true })).toBeDisabled();
  await champ.fill(`${URL_LIEN}d`);
  await page.route("**/api/setlist/presentation", () => {});
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator("form").getByRole("button", { name: "Annuler" })).toBeDisabled();
});

test("n° 276 et 385 : une entrée vide n'empêche pas « Tout voir » ; un échec le garde", async ({ page }) => {
  const entrees = Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`${DOC}/history/e${k}`, {
    authorUid: "u", authorName: "Hugo M.", at: new Date(Date.UTC(2026, 9, 1, 12 - k)), changes: k === 1 ? [] : [{ kind: "notes" }],
  }]));
  await ouvrir(page, { [DOC]: setlist(BASE), ...entrees }, `/${DOC}`);
  await (await ligneHistorique(page, /Modifiée par/)).click();
  const feuille = page.getByRole("dialog");
  await feuille.getByRole("button", { name: "Voir plus" }).click();
  await expect(feuille.locator("article")).toHaveCount(5);
  let panne = true;
  await surRequete(page, /history/, () => panne, 503);
  await feuille.getByRole("button", { name: "Tout voir" }).click();
  await expect(feuille.getByRole("alert")).toBeVisible();
  panne = false;
  await feuille.getByRole("button", { name: "Tout voir" }).click();
  await expect(feuille.locator("article")).toHaveCount(11);
});

test("n° 275 : quota de lectures dépassé, la copie de l'appareil s'ouvre et reste", async ({ page }) => {
  await ouvrir(page, { [DOC]: setlist(BASE) }, `/${DOC}`);
  await expect(page.getByText("Abba Père").first()).toBeVisible();
  await page.waitForTimeout(1000);
  await surLecture(page, (r) => refus(r, 429));
  await page.reload();
  await expect(page.getByText(/Copie hors ligne du/).first()).toBeVisible();
  await surLecture(page, (r) => refus(r, 400)); // refus qui n'est pas une panne : la relecture échoue pour de bon
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForTimeout(800);
  await expect(page.getByText("Abba Père").first()).toBeVisible();
});

// ─── La page Setlists et sa corbeille ────────────────────────────────────────

const A_VENIR = { date: "2099-01-10", title: "Culte des familles" };
const JETEE = { ...setlist([], { date: "2099-02-10", title: "Culte jeté" }), supprimeeLe: "2026-12-20T09:00:00.000Z", supprimeePar: MUSICIEN.uid };
const COMMUNE = /"collectionId":"setlists"/;
const corbeille = (page: Page) => page.getByTestId("corbeille");

test("n° 277 : restaurée mais liste non relue, les autres restent à l'écran", async ({ page }) => {
  const db = await ouvrir(page, { "setlists/a": setlist([], A_VENIR), "setlists/j": JETEE }, "/setlists");
  await corbeille(page).getByRole("button", { name: /^Corbeille/ }).click();
  await expect(page.getByRole("link", { name: /familles|Culte Francophone/ }).first()).toBeVisible();
  await surRequete(page, COMMUNE, () => true);
  await corbeille(page).getByRole("button", { name: "Restaurer" }).click();
  await expect(page.getByText(/la liste n'a pas pu être relue/)).toBeVisible();
  expect(db.doc("setlists/j")?.supprimeeLe ?? null).toBeNull();
  await expect(page.getByRole("link", { name: /familles|Culte Francophone/ }).first()).toBeVisible();
});

test("n° 391 : une restauration refusée le dit sur la ligne, une suppression refusée dans sa fenêtre", async ({ page }) => {
  await ouvrir(page, { "setlists/j": JETEE }, "/setlists");
  await page.route(doc("j"), (r) => refus(r));
  await corbeille(page).getByRole("button", { name: /^Corbeille/ }).click();
  await corbeille(page).getByRole("button", { name: "Restaurer" }).click();
  await expect(corbeille(page).getByRole("alert")).toHaveText(/L'opération a échoué/);
  await capture(page, "n391");
  await corbeille(page).getByRole("button", { name: "Supprimer définitivement" }).click();
  const fenetre = page.getByRole("alertdialog");
  await fenetre.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(fenetre.getByRole("alert")).toHaveText(/L'opération a échoué/);
});

test("n° 280 : corbeille non lue, elle n'est pas « vide » ; « Réessayer » la lit", async ({ page }) => {
  let panne = true;
  await ouvrir(page, { "setlists/j": JETEE }, "/reglages");
  await surRequete(page, /"collectionId":"setlists"(?!.*"where")/, () => panne);
  await page.goto("/setlists");
  await expect(corbeille(page)).toContainText("La corbeille n'a pas pu être lue.");
  await expect(corbeille(page)).not.toContainText("vide");
  await capture(page, "n280");
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).first().click(); // toute la page n'a pas été lue : un seul bouton
  await expect(corbeille(page).getByRole("button", { name: "Corbeille (1)" })).toBeVisible();
});

test("n° 279 : « Annuler » qui échoue garde le bandeau pour celle qui reste, et le dit", async ({ page }) => {
  const db = await ouvrir(page, { "setlists/j": JETEE, "setlists/k": { ...JETEE, title: "Autre culte jeté" } }, "/setlists?corbeille=j,k");
  await page.goto("/setlists?corbeille=j,k");
  let panne = true;
  await surPatch(page, (r) => (panne ? refus(r) : r.fallback()), "k");
  const bandeau = page.getByTestId("bandeau-corbeille");
  await bandeau.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByText(/encore dans la corbeille : l'opération a échoué/)).toBeVisible();
  await expect(bandeau).toContainText("Setlist mise à la corbeille");
  expect(db.doc("setlists/j")?.supprimeeLe ?? null).toBeNull();
  panne = false;
  await bandeau.getByRole("button", { name: "Annuler" }).click();
  await expect(bandeau).toHaveCount(0);
  expect(db.doc("setlists/k")?.supprimeeLe ?? null).toBeNull();
});

test("n° 392 : une seconde mise à la corbeille relance le bandeau, qui rend les deux", async ({ page }) => {
  const db = await ouvrir(page, { "setlists/a": setlist([], A_VENIR), "setlists/j": JETEE }, "/setlists");
  await page.goto("/setlists?corbeille=j");
  const bandeau = page.getByTestId("bandeau-corbeille");
  await expect(bandeau).toContainText("Setlist mise à la corbeille");
  await page.getByRole("button", { name: "Sélectionner", exact: true }).click();
  await page.getByRole("checkbox").first().click();
  await page.getByRole("button", { name: /^Supprimer \(1\)|^Mettre à la corbeille/ }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(bandeau).toContainText("2 setlists mises à la corbeille");
  await bandeau.getByRole("button", { name: "Annuler" }).click();
  await expect(bandeau).toHaveCount(0);
  expect([db.doc("setlists/a")?.supprimeeLe ?? null, db.doc("setlists/j")?.supprimeeLe ?? null]).toEqual([null, null]);
});

test("n° 281 : partagées avec moi non lues, c'est dit et le reste s'affiche", async ({ page }) => {
  let panne = true;
  const partagee = setlist([], { ownerId: "autre", isPrivate: true, editeurs: [MUSICIEN.uid], date: "2099-03-10", title: "Répétition" });
  await ouvrir(page, { "setlists/a": setlist([], A_VENIR), "setlists/p": partagee }, "/reglages");
  await surRequete(page, /"fieldPath":"editeurs"/, () => panne);
  // La requête commune rend tout dans la base simulée : la privée d'un autre y est retirée, comme par les règles.
  await page.goto("/setlists");
  const avis = page.getByTestId("equipe-illisible");
  await expect(avis).toBeVisible();
  await expect(page.locator('a[href*="/setlists/a"]').first()).toBeVisible();
  await capture(page, "n281");
  panne = false;
  await avis.getByRole("button", { name: "Réessayer" }).click();
  await expect(avis).toHaveCount(0);
});

test("n° 278 : « Mes services » attend le planning ; lu en partie, il le dit et lève le filtre", async ({ page }) => {
  await ouvrir(page, { "setlists/a": setlist([], { ...A_VENIR, ownerId: "autre" }) }, "/reglages");
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  await page.route(/docs\.google\.com\/spreadsheets/, async (r) => { await retenue; await r.fulfill({ status: 500, body: "" }); });
  await page.goto("/setlists");
  await page.waitForTimeout(2500);
  await expect(page.getByText(/Aucun culte à venir/)).toHaveCount(0);
  lacher();
  await expect(page.getByText(/les setlists de tes services peuvent manquer/)).toBeVisible();
  await page.getByRole("button", { name: "Voir toutes les setlists" }).click();
  await expect(page.locator('a[href*="/setlists/a"]').first()).toBeVisible();
});

test("n° 394 : la recherche trouve le service et la date écrits sur la ligne, en 中文 aussi", async ({ page }) => {
  await ouvrir(page, { "setlists/a": setlist([], { ...A_VENIR, title: "Dimanche des familles" }) }, "/setlists");
  const ligneA = page.locator('a[href*="/setlists/a"]').first();
  const champ = page.getByPlaceholder(/Rechercher par titre/);
  for (const q of ["Culte franc", "janvier 2099", "familles"]) {
    await champ.fill(q);
    await expect(ligneA, q).toBeVisible();
  }
  await page.evaluate(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.goto("/setlists");
  await page.getByRole("searchbox").first().fill("法语");
  await expect(ligneA).toBeVisible();
});

test.describe("n° 415 : sans réseau, profil non lu", () => {
  test.use({ serviceWorkers: "block" });
  test("la liste montre les setlists gardées sur l'appareil, et l'une d'elles s'ouvre", async ({ page }) => {
    await ouvrir(page, { [DOC]: setlist(BASE, A_VENIR) }, `/${DOC}`);
    await expect(page.getByText("Abba Père").first()).toBeVisible();
    await page.waitForTimeout(1000);
    await page.route(/firestore\.googleapis\.com/, (r) => r.abort());
    await page.goto("/setlists");
    const gardees = page.getByTestId("setlists-gardees");
    await expect(gardees).toContainText("setlists gardées sur ton appareil", { timeout: 15_000 });
    await capture(page, "n415");
    await gardees.locator(`a[href*="${ID}"]`).click();
    await expect(page.getByText("Abba Père").first()).toBeVisible({ timeout: 15_000 });
  });
});

test("n° 415 : réseau perdu en cours de route, « À venir » montre aussi les setlists gardées", async ({ page }) => {
  await ouvrir(page, { [DOC]: setlist(BASE, A_VENIR) }, `/${DOC}`);
  await expect(page.getByText("Abba Père").first()).toBeVisible();
  await page.waitForTimeout(1000);
  await surRequete(page, COMMUNE, () => true, 503);
  await page.goto("/setlists");
  await expect(page.getByTestId("setlists-gardees").locator(`a[href*="${ID}"]`)).toBeVisible();
});

test("n° 419 : ignorer la création gardée ne l'efface pas ; la reprendre garde les chants déjà choisis", async ({ page }) => {
  await ouvrir(page, {}, "/setlists");
  const creer = () => page.goto("/setlists/new?autre=1");
  const bandeau = page.getByTestId("creation-a-reprendre");
  await creer();
  await ajouterChant(page, "Abba Père");
  await creer();
  await expect(bandeau).toContainText("1 élément");
  await ajouterChant(page, "一生爱你");
  await expect(bandeau).toBeVisible();
  await creer();
  await expect(bandeau).toContainText("2 éléments");
  await ajouterChant(page, "Je reviens au cœur");
  await bandeau.getByRole("button", { name: "La reprendre" }).click();
  for (const titre of ["Abba Père", "一生爱你", "Je reviens au cœur"]) await attendreEditeur(page, titre);
});

test("n° 399 : un envoi passé dont la réponse s'est perdue repart quand la valeur est remise comme avant", async ({ page }) => {
  const db = await editeur(page);
  let perdue = true;
  await page.route(doc(), async (r) => {
    if (r.request().method() !== "PATCH" || !perdue) return r.fallback();
    perdue = false;
    db.set(DOC, { ...db.doc(DOC), notes: "Un" });
    await r.abort();
  });
  await champNotes(page).fill("Un");
  await expect(page.getByRole("status").filter({ hasText: "Erreur lors de la sauvegarde" })).toBeVisible({ timeout: 10_000 });
  await champNotes(page).fill("");
  await expect.poll(() => db.doc(DOC)?.notes, { timeout: 10_000 }).toBe("");
});

// ─── Navigation 2.0 ──────────────────────────────────────────────────────────

test.describe("Navigation 2.0", () => {
  test.use({ baseURL: BASE_URL_NAV2, serviceWorkers: "block" });

  test("n° 421 : app installée, le fond de la barre d'outils couvre la zone de l'heure", async ({ page }) => {
    await ouvrir(page, { [DOC]: setlist(BASE) }, `/${DOC}`);
    await page.evaluate(() => document.documentElement.style.setProperty("--sat", "32px"));
    await ouvrirPartitions(page);
    const barre = page.locator(".barre-zone-sure");
    await expect(barre).toBeVisible();
    await expect.poll(async () => Math.round((await barre.boundingBox())!.y)).toBe(32);
    expect(Math.round((await barre.locator(".barre-fond").boundingBox())!.y)).toBe(0);
  });

  test("n° 415 : profil non lu, l'Accueil ne dit pas « Relie ton compte »", async ({ page }) => {
    await ouvrir(page, {}, "/reglages");
    await page.route(/documents\/users\/uid-musicien(\?|$)/, (r) => r.abort());
    await page.goto("/accueil");
    await expect(page.getByTestId("prochain-erreur")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Relie ton compte/)).toHaveCount(0);
    await capture(page, "n415-accueil");
  });
});

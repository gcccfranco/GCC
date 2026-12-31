import "./helpers/cleFirebase";
import { readFileSync } from "fs";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { ajouterChant, attendreEditeur, boutonAjouter, champNotes, champPresidence, deuxColonnesAttendues, listeCourte, rechercheBibliotheque, reglerElement, volet } from "./helpers/editeurSetlist";
import { buildFormItems, changerTonaliteFusion, isFormFusion, isFormInconnu, makeDefaultSections, type FormItem } from "../src/lib/setlist/formItems";
import { buildSetlistItems } from "../src/lib/setlist/buildSetlistItems";
import type { SetlistItem } from "../src/types/setList";
import type { SongIndexEntry } from "../src/types/song";

// Corrections de l'audit, lot 1 (docs/spec-corrections-audit-lot-1.md) : l'éditeur de setlist. Base simulée, noms fictifs.

const INDEX = JSON.parse(readFileSync("public/songs-index.json", "utf8")) as { songs: SongIndexEntry[] };
const MAP = Object.fromEntries(INDEX.songs.map((s) => [s.slug, s]));

const MUSICIEN: FakeProfile = {
  uid: "uid-musicien", email: "musicien@example.com", firstName: "Ruth", lastName: "Test", planningName: "Ruth T.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const ID = "setlist-audit";
const DOC = `setlists/${ID}`;

const ligne = (over: Record<string, unknown>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
}) as unknown as SetlistItem;
const setlist = (items: SetlistItem[], over: Record<string, unknown> = {}) => ({
  title: "Culte du 18 octobre", leader: "Présidence A", category: "Culte Francophone", date: "2026-10-18", language: "mixed", notes: "",
  ownerId: MUSICIEN.uid, isPrivate: false, items, ...over,
});
const BASE = [ligne({ songSlug: "abba-pere", position: 1 }), ligne({ songSlug: "一生爱你", position: 2 })];
const FUSION = ligne({
  type: "fusion", songSlug: "", position: 1,
  fusionSongs: [
    { songSlug: "je-reviens-au-coeur", keyOverride: null, structureOverride: null, sectionNotes: {} },
    { songSlug: "abba-pere", keyOverride: null, structureOverride: null, sectionNotes: {} },
  ],
  mixedStructure: [
    { songSlug: "abba-pere", sectionId: "bridge-6", note: "Tout doux" },
    { songSlug: "je-reviens-au-coeur", sectionId: "chorus-3", keyChange: "E" },
  ],
});

const items = (db: FakeDb) => (db.doc(DOC)?.items ?? []) as SetlistItem[];
const setlistsEcrites = (db: FakeDb) => db.writes.filter((w) => /^setlists\/[^/]+$/.test(w.path));

async function planningVide(page: Page) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
}
async function ouvrir(page: Page, doc: Record<string, unknown>, titre = "Abba Père") {
  await planningVide(page);
  const db = await signInAs(page, MUSICIEN, { [DOC]: doc }, `/setlists/${ID}/edit`);
  await attendreEditeur(page, titre);
  return db;
}
async function remplirCreation(page: Page, presidence = true) {
  await page.getByLabel("Titre").fill("Culte du 25 octobre");
  await page.getByLabel("Catégorie").selectOption("Culte Francophone");
  if (!presidence) return;
  await champPresidence(page).selectOption("__other__");
  await page.getByPlaceholder("Nom", { exact: true }).fill("Présidence A");
}

test.describe("n° 6 : un chant que l'index ne connaît pas", () => {
  test("(pur) chant, fusion et passage du mélange inconnus sont réécrits tels quels, à leur nouvelle place", () => {
    const seul = ligne({ songSlug: "chant-tout-neuf", position: 1, keyOverride: "G", sectionNotes: { "verse-1-0": "Doux" }, contentOverride: "{title: X}" });
    const fusion = ligne({ ...FUSION, position: 3, fusionSongs: [...FUSION.fusionSongs!, { songSlug: "新歌", keyOverride: "D", structureOverride: null, sectionNotes: {} }] });
    const form = buildFormItems([seul, { ...BASE[1], position: 2 }, fusion], MAP);
    expect(form.map((i) => isFormInconnu(i))).toEqual([true, false, true]);
    const ecrits = buildSetlistItems([form[1], form[0], form[2]]);
    expect(ecrits.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(ecrits[1]).toEqual({ ...seul, position: 2 });
    expect(ecrits[2]).toEqual(fusion);
  });

  test("(pur) un passage du mélange dont la section n'existe plus reste dans la fusion", () => {
    const fusion = ligne({ ...FUSION, mixedStructure: [{ songSlug: "abba-pere", sectionId: "ancien-pont", note: "Lent" }, ...FUSION.mixedStructure!] });
    expect(buildSetlistItems(buildFormItems([fusion], MAP))[0].mixedStructure).toEqual(fusion.mixedStructure);
  });

  test("« Modifier » : la ligne reste visible et un réglage voisin ne l'efface pas", async ({ page }) => {
    const db = await ouvrir(page, setlist([BASE[0], ligne({ songSlug: "chant-tout-neuf", position: 2, keyOverride: "G" })]));
    await expect(listeCourte(page)).toContainText("chant-tout-neuf");
    await expect(listeCourte(page)).toContainText("introuvable");
    await champNotes(page).fill("Thème : la grâce");
    await expect.poll(() => db.doc(DOC)?.notes, { timeout: 10_000 }).toBe("Thème : la grâce");
    expect(items(db).map((i) => i.songSlug)).toEqual(["abba-pere", "chant-tout-neuf"]);
    expect(items(db)[1].keyOverride).toBe("G");
    await reglerElement(page, "chant-tout-neuf");
    await expect(volet(page).getByRole("button", { name: "Retirer", exact: true })).toBeVisible();
  });

  test("« Modifier » : un chant mis en ligne depuis est relu sur le réseau", async ({ page }) => {
    await page.route(/\/songs-index\.json/, (r) => {
      const relu = new URL(r.request().url()).search !== "";
      return r.fulfill({ json: { ...INDEX, songs: relu ? INDEX.songs : INDEX.songs.filter((s) => s.slug !== "abba-pere") } });
    });
    await ouvrir(page, setlist(BASE), "一生爱你");
    await expect(listeCourte(page)).toContainText("Abba Père");
    await expect(listeCourte(page)).not.toContainText("introuvable");
  });
});

test.describe("n° 7 : une section retirée puis remise à sa place", () => {
  for (const slug of ["abba-pere", "一生爱你"]) {
    test(`(pur) note, nuance, transition et modulation survivent à l'aller-retour — ${slug}`, () => {
      const [depart] = buildFormItems([ligne({ songSlug: slug, position: 1 })], MAP) as FormItem[];
      const n = depart.sectionItems.length - 1;
      const remise = { ...depart.sectionItems[n], uid: "etape-neuve", note: "Tout doux", transition: "Puis prière", nuanceTags: ["p"], nuanceNote: "piano seul", keyChange: "D" };
      const ecrit = buildSetlistItems([{ ...depart, sectionItems: [...depart.sectionItems.slice(0, n), remise] }]);
      const [relu] = buildFormItems(ecrit, MAP) as FormItem[];
      expect(ecrit[0].structureOverride).toBeNull();
      expect(relu.sectionItems.map((s) => s.sectionId)).toEqual(makeDefaultSections(MAP[slug].sections!).map((s) => s.sectionId));
      expect(relu.sectionItems[n]).toMatchObject({ note: "Tout doux", transition: "Puis prière", nuanceTags: ["p"], nuanceNote: "piano seul", keyChange: "D" });
    });
  }
});

test("n° 8 : quitter par un lien pendant « Publier » garde la setlist", async ({ page }) => {
  await planningVide(page);
  const db = await signInAs(page, MUSICIEN, {}, "/setlists/new?autre=1");
  await remplirCreation(page);
  await expect.poll(() => setlistsEcrites(db).length, { timeout: 10_000 }).toBeGreaterThan(0);
  await expect(page.getByText("Brouillon enregistré")).toBeVisible();
  const chemin = setlistsEcrites(db)[0].path;
  let retenue = false;
  let lacher = () => {};
  const partie = new Promise<void>((r) => { lacher = r; });
  await page.route(/documents\/setlists\/[^/:?]+\?/, async (route) => {
    if (route.request().method() === "PATCH") { retenue = true; await partie; }
    await route.fallback();
  });
  await page.getByRole("button", { name: "Publier" }).click();
  await expect.poll(() => retenue).toBe(true);
  // Un lien de la page : navigation dans l'app, l'éditeur se démonte.
  await page.locator('a[href="/setlists"]:visible, a[href="/setlists/"]:visible').first().click();
  await expect(page.getByLabel("Titre", { exact: true })).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(500);
  lacher();
  await expect.poll(() => db.doc(chemin)?.isDraft, { timeout: 10_000 }).toBe(false);
  expect(setlistsEcrites(db).filter((w) => w.method === "DELETE")).toEqual([]);
  // La fin de la publication ne ramène pas de force sur la setlist : on est parti.
  await page.waitForTimeout(2_000);
  expect(new URL(page.url()).pathname.replace(/\/$/, "")).toBe("/setlists");
});

test.describe("n° 9 : « Terminé » quand le changement n'est pas enregistré", () => {
  const surLEditeur = (page: Page) => new URL(page.url()).pathname.replace(/\/$/, "") === `/${DOC}/edit`;

  test("titre vidé : la page reste, elle dit pourquoi ; le titre remis, « Terminé » enregistre et part", async ({ page }) => {
    const db = await ouvrir(page, setlist(BASE));
    await page.getByLabel("Titre").fill("");
    await page.getByRole("button", { name: "Terminé" }).click();
    await expect(page.getByText("Pas enregistré : le titre est obligatoire.")).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(surLEditeur(page)).toBe(true);
    await page.getByLabel("Titre").fill("Culte corrigé");
    await page.getByRole("button", { name: "Terminé" }).click();
    await page.waitForURL((u) => u.pathname.replace(/\/$/, "") === `/${DOC}`);
    expect(db.doc(DOC)?.title).toBe("Culte corrigé");
  });

  test("écriture refusée : la page reste avec la saisie ; réseau rendu, « Terminé » part", async ({ page }) => {
    const db = await ouvrir(page, setlist(BASE));
    let panne = true;
    await page.route(new RegExp(`documents/setlists/${ID}(\\?|$)`), (r) => (panne && r.request().method() === "PATCH" ? r.fulfill({ status: 503, json: { error: { code: 503 } } }) : r.fallback()));
    await champNotes(page).fill("Thème : la grâce");
    await page.getByRole("button", { name: "Terminé" }).click();
    await expect(page.locator("[role=status] .text-destructive").first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1_500);
    expect(surLEditeur(page)).toBe(true);
    await expect(champNotes(page)).toHaveValue("Thème : la grâce");
    panne = false;
    await page.getByRole("button", { name: "Terminé" }).click();
    await page.waitForURL((u) => u.pathname.replace(/\/$/, "") === `/${DOC}`);
    expect(db.doc(DOC)?.notes).toBe("Thème : la grâce");
  });
});

test.describe("n° 80 : « Modifier » quand la lecture échoue", () => {
  test("lecture ratée : le message et « Réessayer », puis le retour du réseau rouvre l'éditeur", async ({ page }) => {
    await planningVide(page);
    let panne = true;
    await signInAs(page, MUSICIEN, { [DOC]: setlist(BASE) }, "/setlists");
    await page.route(new RegExp(`documents/setlists/${ID}(\\?|$)`), (r) => (panne ? r.fulfill({ status: 503, json: { error: { code: 503 } } }) : r.fallback()));
    await page.goto(`/setlists/${ID}/edit`);
    await expect(page.getByText("Impossible de charger la setlist.")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
    panne = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await attendreEditeur(page, "Abba Père");
  });

  test("setlist partie entre-temps : « Setlist introuvable », sans renvoi muet", async ({ page }) => {
    await planningVide(page);
    await signInAs(page, MUSICIEN, {}, `/setlists/${ID}/edit`);
    await expect(page.getByText("Setlist introuvable.")).toBeVisible();
    expect(new URL(page.url()).pathname).toContain(`/${ID}/edit`);
  });
});

test.describe("n° 81 : le mélange d'une fusion", () => {
  const melange = FUSION.mixedStructure!;
  const doc = setlist([FUSION, { ...BASE[1], position: 2 }]);
  const ouvrirFusion = async (page: Page) => {
    const db = await ouvrir(page, doc, "一生爱你");
    await reglerElement(page, "Je reviens au cœur / Abba Père");
    await expect(volet(page).getByText("Structure mélangée")).toBeVisible();
    return db;
  };

  test("« Mélanger » éteint puis rallumé rend l'ordre, les notes et les modulations", async ({ page }) => {
    const db = await ouvrirFusion(page);
    await volet(page).getByRole("button", { name: "Mélanger" }).click();
    await expect.poll(() => items(db)[0].mixedStructure, { timeout: 10_000 }).toBeNull();
    await volet(page).getByRole("button", { name: "Mélanger" }).click();
    await expect.poll(() => items(db)[0].mixedStructure, { timeout: 10_000 }).toEqual(melange);
  });

  test("un mélange mis de côté suit la nouvelle tonalité de son chant (sans navigateur)", () => {
    const [f] = buildFormItems([FUSION], MAP);
    if (!isFormFusion(f)) throw new Error("fusion attendue");
    const garde = f.mixedStructure!;
    const chant = f.songs.find((s) => garde.some((m) => m.songSlug === s.song.slug && m.keyChange))!;
    const vers = chant.song.originalKey === "G" ? "A" : "G";
    const attendu = changerTonaliteFusion(f, chant.uid, vers).mixedStructure;
    expect(changerTonaliteFusion({ ...f, mixedStructure: null, melangeGarde: garde }, chant.uid, vers).melangeGarde).toEqual(attendu);
    expect(attendu).not.toEqual(garde);
  });

  test("« Réinitialiser » demande, puis repart de l'ordre des chants", async ({ page }) => {
    const db = await ouvrirFusion(page);
    await volet(page).getByRole("button", { name: "Réinitialiser" }).click();
    const question = page.getByRole("alertdialog").or(page.getByRole("dialog")).filter({ hasText: "Réinitialiser le mélange ?" });
    await question.getByRole("button", { name: "Annuler" }).click();
    await expect(question).toHaveCount(0);
    expect(items(db)[0].mixedStructure).toEqual(melange);
    await volet(page).getByRole("button", { name: "Réinitialiser" }).click();
    await question.getByRole("button", { name: "Réinitialiser" }).click();
    await expect.poll(() => items(db)[0].mixedStructure?.map((m) => m.sectionId), { timeout: 10_000 })
      .toEqual([...MAP["je-reviens-au-coeur"].sections!, ...MAP["abba-pere"].sections!].map((s) => s.id));
  });

  test("« Défusionner » demande quand il y a un mélange", async ({ page }) => {
    const db = await ouvrirFusion(page);
    await volet(page).getByRole("button", { name: "Défusionner" }).click();
    const question = page.getByRole("alertdialog").or(page.getByRole("dialog")).filter({ hasText: "Défusionner ces chants ?" });
    await expect(question).toBeVisible();
    await expect(listeCourte(page).locator("[data-element]")).toHaveCount(2);
    await question.getByRole("button", { name: "Défusionner" }).click();
    await expect.poll(() => items(db).map((i) => i.songSlug), { timeout: 10_000 }).toEqual(["je-reviens-au-coeur", "abba-pere", "一生爱你"]);
  });
});

test("n° 167 : admin au profil illisible, revenir dans l'app garde la création en cours", async ({ page }) => {
  await planningVide(page);
  const ADMIN: FakeProfile = { uid: "uid-admin", email: ADMIN_EMAIL, firstName: "Admin", lastName: "Test" };
  const db = await signInAs(page, ADMIN, {}, "/setlists");
  await page.route(/documents\/users\/uid-admin$/, async (r) => {
    await new Promise((f) => setTimeout(f, 400));
    await r.fulfill({ status: 503, json: { error: { code: 503 } } });
  });
  await page.goto("/setlists/new?autre=1");
  await page.getByLabel("Titre").fill("Culte du 25 octobre");
  await ajouterChant(page, "Abba Père");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(1_500);
  await expect(page.getByLabel("Titre")).toHaveValue("Culte du 25 octobre");
  await expect(listeCourte(page)).toContainText("Abba Père");
  expect(setlistsEcrites(db).filter((w) => w.method === "DELETE")).toEqual([]);
});

test("n° 168 : setlists passées illisibles, l'écran le dit et « Réessayer » les rend", async ({ page }) => {
  await planningVide(page);
  let panne = true;
  await signInAs(page, MUSICIEN, { [DOC]: setlist(BASE, { title: "Culte ancien", date: "2025-03-02" }) }, "/setlists");
  await page.route(/documents[^/]*:runQuery|documents\/setlists(\?|$)/, (r) => (panne ? r.fulfill({ status: 429, json: { error: { code: 429 } } }) : r.fallback()));
  await page.goto("/setlists/new?depuis=passee");
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Aucune setlist passée/)).toHaveCount(0);
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Culte ancien").first()).toBeVisible();
});

test("n° 169 : « Publier » refusé, le message part dès que le champ est rempli", async ({ page }) => {
  await planningVide(page);
  await signInAs(page, MUSICIEN, {}, "/setlists/new?autre=1");
  await remplirCreation(page, false);
  await page.getByRole("button", { name: "Publier" }).click();
  const message = page.locator(".text-destructive").filter({ hasText: /présid/i });
  await expect(message.first()).toBeVisible();
  await champPresidence(page).selectOption("__other__");
  await page.getByPlaceholder("Nom", { exact: true }).fill("Présidence A");
  await expect(message).toHaveCount(0);
  await expect(page.getByText("Brouillon enregistré")).toBeVisible({ timeout: 10_000 });
});

test("n° 170 : le chant ajouté après une proposition insérée se place après elle", async ({ page }, testInfo) => {
  test.skip(!deuxColonnesAttendues(testInfo) || testInfo.project.name.startsWith("tablette"), "« + » entre deux éléments : ordinateur seulement");
  const db = await ouvrir(page, setlist(BASE, { category: "Noël", date: "2026-12-24", editeurs: [MUSICIEN.uid], fete: { programme: "noel-2026", passage: "p1", qui: "Gp Paix" } }));
  await listeCourte(page).locator("[data-inserer]").nth(1).click();
  await rechercheBibliotheque(page).fill("Douce nuit zzz");
  await page.getByRole("button", { name: "Proposer « Douce nuit zzz »" }).click();
  const tiroir = page.getByRole("dialog").filter({ hasText: "Proposer un nouveau chant" });
  await tiroir.getByPlaceholder(/youtube\.com/).fill("https://www.youtube.com/watch?v=abc");
  await tiroir.getByRole("button", { name: "Proposer et ajouter" }).click();
  await expect(listeCourte(page)).toContainText("Douce nuit zzz");
  await rechercheBibliotheque(page).fill("Béni soit Ton Nom");
  await boutonAjouter(page, "Béni soit Ton Nom").click();
  await expect.poll(() => items(db).map((i) => i.songSlug || i.type), { timeout: 10_000 }).toEqual(["abba-pere", "proposition", "beni-soit-ton-nom", "一生爱你"]);
});

test("n° 214, ancienne setlist dont l'ordre est écrit sans rang : ✕ et une note ne touchent qu'un passage", async ({ page }) => {
  const structureOverride = ["verse-2", "chorus-3", "verse-5", "chorus-3"];
  const db = await ouvrir(page, setlist([ligne({ songSlug: "abba-pere", position: 1, structureOverride, sectionNotes: { "chorus-3": "Tout doux" } })]));
  const [f] = buildFormItems(items(db), MAP) as FormItem[];
  expect(new Set(f.sectionItems.map((s) => s.uid)).size).toBe(4);
  expect(f.sectionItems.map((s) => s.note)).toEqual(["", "Tout doux", "", "Tout doux"]);
  // Retirer le deuxième refrain garde le premier, avec sa note.
  const [ecrit] = buildSetlistItems([{ ...f, sectionItems: f.sectionItems.filter((s) => s.uid !== f.sectionItems[3].uid) }]);
  const [relu] = buildFormItems([ecrit], MAP) as FormItem[];
  expect(relu.sectionItems.map((s) => [s.sectionId, s.note])).toEqual([["verse-2", ""], ["chorus-3", "Tout doux"], ["verse-5", ""]]);
  // À l'écran : un ✕ ne retire qu'un refrain.
  await reglerElement(page, "Abba Père");
  const refrains = volet(page).getByRole("button", { name: /^Refrain, étape/ });
  await expect(refrains).toHaveCount(2);
  await refrains.last().click();
  await volet(page).getByRole("button", { name: /^Retirer l'étape Refrain/ }).click();
  await expect(refrains).toHaveCount(1);
});

test("simulateur du 31/12 : l'exemple du titre d'une nouvelle setlist a de la marge, le crayon reste à côté", async ({ page }) => {
  await signInAs(page, MUSICIEN, {}, "/setlists/new?autre=1");
  const titre = page.getByRole("textbox", { name: "Titre", exact: true });
  await expect(titre).toBeVisible();
  const { texte, champ, bout, parent } = await titre.evaluate((e: HTMLInputElement) => {
    const s = getComputedStyle(e);
    const c = document.createElement("canvas").getContext("2d")!;
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return { texte: c.measureText(e.placeholder).width, champ: e.clientWidth, bout: e.nextElementSibling!.getBoundingClientRect().right, parent: e.parentElement!.getBoundingClientRect().right };
  });
  expect(champ).toBeGreaterThanOrEqual(texte + 8);
  expect(bout).toBeLessThanOrEqual(parent + 0.5);
  await titre.fill("Culte");
  expect(await titre.evaluate((e) => e.clientWidth), "rempli, le champ suit son texte").toBeLessThan(champ);
});

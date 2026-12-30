import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { loadChords, toucherScan } from "./helpers/jianpu";
import { basculerMode, cliquerMenuSetlist } from "./helpers/menuSetlist";
import { ouvrirPartitions } from "./helpers/setlist";
import type { SetlistItem } from "../src/types/setList";

// Corrections de l'audit, lot 1 (docs/spec-corrections-audit-lot-1.md) : la page d'une setlist. Base simulée, noms fictifs.

const MUSICIEN: FakeProfile = {
  uid: "uid-musicien", email: "musicien@example.com", firstName: "Ruth", lastName: "Test", planningName: "Ruth T.",
  serviceRoles: { "Culte Francophone": ["musicien"] }, ...musicien("piano", "guitare"),
};
const ID = "setlist-audit-page";
const DOC = `setlists/${ID}`;
const SCAN = "到各山岭去传扬";
const CALQUE = loadChords()[SCAN];
const CONFLIT = /La setlist a été modifiée entre-temps/;

const ligne = (over: Partial<SetlistItem>) => ({
  keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over,
}) as SetlistItem;
const setlist = (items: SetlistItem[], over: Record<string, unknown> = {}) => ({
  title: "Culte du 18 octobre", leader: "Présidence A", category: "Culte Francophone", date: "2026-10-18", language: "mixed", notes: "",
  ownerId: MUSICIEN.uid, isPrivate: false, items, ...over,
});
const BASE = [ligne({ songSlug: "abba-pere", position: 1 }), ligne({ songSlug: "一生爱你", position: 2 })];
const AVEC_SCAN = [ligne({ songSlug: "abba-pere", position: 1 }), ligne({ songSlug: SCAN, position: 2, jianpuSheet: true })];

const items = (db: FakeDb) => (db.doc(DOC)?.items ?? []) as SetlistItem[];
const chant = (page: Page, n: number) => page.locator(`[data-outline-item="${n}"]`);
const retour = (page: Page) => page.locator("[data-retour-setlist]");
const feuille = (page: Page) => page.getByRole("dialog");
const ecritureSetlist = (page: Page, faire: (r: Route) => unknown) =>
  page.route(new RegExp(`documents/${DOC}(\\?|$)`), (r) => (r.request().method() === "PATCH" ? faire(r) : r.fallback()));
const refus = (r: Route) => r.fulfill({ status: 503, json: { error: { code: 503 } } });

async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (dir) await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}
async function ouvrir(page: Page, doc: Record<string, unknown>) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
  return signInAs(page, MUSICIEN, { [DOC]: doc }, `/${DOC}`);
}
async function ouvrirCrayon(page: Page, doc: Record<string, unknown>) {
  const db = await ouvrir(page, doc);
  await ouvrirPartitions(page);
  await expect(chant(page, 1).locator("[data-section]").first()).toBeVisible();
  await basculerMode(page);
  return db;
}
const toucherLigne = (page: Page, n: number, texte: string) => chant(page, n).getByRole("button").filter({ hasText: texte }).first().click();
async function supprimerLigne(page: Page) {
  await feuille(page).getByRole("button", { name: "Supprimer la ligne" }).click();
  await feuille(page).getByRole("button", { name: "Supprimer", exact: true }).click();
}
/** Change le premier accord du scan (« G » gravé) en Em7. */
async function changerAccordDuScan(page: Page) {
  await expect.poll(() => page.locator("[data-jianpu-page] img").evaluateAll((l) => l.length > 0 && l.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await toucherScan(page, 90, 356, CALQUE.w, CALQUE.h);
  for (const nom of ["E", "m7", "Valider l'accord"]) await feuille(page).getByRole("button", { name: nom, exact: true }).click();
}
async function tonalitePourLEquipe(page: Page, n: number, ton: string) {
  const fenetre = page.getByTestId("fenetre-armure");
  await chant(page, n).getByTestId("armure").click();
  await fenetre.getByRole("radio", { name: new RegExp(`^${ton}(?![♭♯m])`) }).click();
  await fenetre.getByRole("button", { name: "Changer pour toute l'équipe" }).click();
}

test.describe("n° 76 : l'ordre qu'un collègue vient d'enregistrer", () => {
  const ORDRE = ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-3-3"];
  const COLLEGUE = ["chorus-3-0", "verse-2-1"];
  const parUnCollegue = (db: FakeDb) => db.set(DOC, { ...db.doc(DOC), items: items(db).map((i, k) => (k === 0 ? { ...i, structureOverride: COLLEGUE, sectionNotes: { "chorus-3-0": "Piano seul" } } : i)) });

  test("« Rétablir l'original » le garde et dit que la setlist a changé", async ({ page }) => {
    const adapte = readFileSync("content/songs/abba-pere.cho", "utf8").replace("{title: Abba Père}", "{title: Abba Père}\n# adapté");
    const db = await ouvrirCrayon(page, setlist([ligne({ songSlug: "abba-pere", position: 1, contentOverride: adapte, structureOverride: [...ORDRE.slice(0, 3), "chorus-9-3"], sectionOrigins: { "chorus-9": "chorus-3" } }), BASE[1]]));
    parUnCollegue(db);
    await page.getByRole("button", { name: "Rétablir l'original" }).click();
    await page.getByRole("button", { name: "Rétablir", exact: true }).click();
    await expect(retour(page)).toHaveText(CONFLIT);
    expect(items(db)[0]).toMatchObject({ structureOverride: COLLEGUE, sectionNotes: { "chorus-3-0": "Piano seul" } });
  });

  test("« Seulement ce passage » aussi", async ({ page }) => {
    const db = await ouvrirCrayon(page, setlist([ligne({ songSlug: "abba-pere", position: 1, structureOverride: ORDRE }), BASE[1]]));
    await toucherLigne(page, 1, "je suis à To");
    parUnCollegue(db);
    await feuille(page).getByRole("button", { name: "Seulement ce passage" }).click();
    await supprimerLigne(page);
    await expect(retour(page)).toHaveText(CONFLIT);
    expect(items(db)[0].structureOverride).toEqual(COLLEGUE);
    expect(items(db)[0].contentOverride).toBeUndefined();
  });
});

test("n° 77 : deux retouches rapprochées sur deux chants sont toutes les deux en base", async ({ page }) => {
  const db = await ouvrirCrayon(page, setlist(AVEC_SCAN));
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  let premiere = true;
  await ecritureSetlist(page, async (r) => {
    if (premiere) { premiere = false; await retenue; }
    await r.fallback();
  });
  // L'historique ne répond jamais : il ne retient pas la seconde retouche.
  await page.route(/\/history\//, () => {});
  await changerAccordDuScan(page);
  await expect.poll(() => premiere).toBe(false);
  await tonalitePourLEquipe(page, 1, "G");
  await page.waitForTimeout(500);
  lacher();
  await expect.poll(() => [items(db)[0].keyOverride, items(db)[1].jianpuChords]).toEqual(["G", { changed: { "0": "Em7" } }]);
  await expect(retour(page)).toHaveCount(0);
});

test("n° 164 : un accord de scan dont l'écriture est refusée ne reste pas affiché", async ({ page }) => {
  const db = await ouvrirCrayon(page, setlist(AVEC_SCAN));
  await ecritureSetlist(page, refus);
  await changerAccordDuScan(page);
  await expect(retour(page)).toHaveText(/Échec de l'enregistrement/);
  await expect(page.locator('[data-jianpu-retouche="0"]')).toHaveCount(0);
  expect(items(db)[1].jianpuChords).toBeUndefined();
});

test("n° 166 : la fin d'une écriture ne ferme pas la feuille ouverte entre-temps", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
  const db = await ouvrirCrayon(page, setlist(BASE));
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  await ecritureSetlist(page, async (r) => { await retenue; await r.fallback(); });
  await toucherLigne(page, 1, "planait");
  await supprimerLigne(page);
  await page.keyboard.press("Escape");
  await expect(feuille(page)).toHaveCount(0);
  await toucherLigne(page, 2, "爱");
  await expect(feuille(page)).toBeVisible();
  lacher();
  await expect.poll(() => items(db)[0].contentOverride).toBeTruthy();
  await page.waitForTimeout(1_000);
  await expect(feuille(page)).toBeVisible();
  await expect(feuille(page).getByRole("button", { name: "Valider", exact: true })).toBeEnabled();
});

test("n° 166 : la ligne a bougé sous la feuille ouverte entre-temps : rien ne s'écrit à sa place", async ({ page }) => {
  const db = await ouvrirCrayon(page, setlist(BASE));
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  await ecritureSetlist(page, async (r) => { await retenue; await r.fallback(); });
  await toucherLigne(page, 1, "planait");
  await supprimerLigne(page);
  await page.keyboard.press("Escape");
  await expect(feuille(page)).toHaveCount(0);
  await toucherLigne(page, 1, "je suis à To"); // plus bas : remontée d'une ligne par la suppression
  lacher();
  await expect.poll(() => items(db)[0].contentOverride).toBeTruthy();
  const apres = items(db)[0].contentOverride;
  await supprimerLigne(page);
  await expect(retour(page)).toHaveText(CONFLIT);
  expect(items(db)[0].contentOverride).toBe(apres);
});

test.describe("n° 163 : un chant arrivé à la place d'une proposition", () => {
  test.use({ serviceWorkers: "block" });
  test("sa tonalité se change pour toute l'équipe, il reste un chant", async ({ page }) => {
    await page.route("**/songs-index.json", async (route) => {
      const index = JSON.parse(readFileSync("public/songs-index.json", "utf8")) as { songs: { slug: string }[] };
      await route.fulfill({ json: { ...index, songs: index.songs.map((s) => (s.slug === "abba-pere" ? { ...s, proposition: "prop1" } : s)) } });
    });
    const proposition = ligne({ type: "proposition", songSlug: "", position: 1, proposition: { id: "prop1", titre: "Abba Père" } } as Partial<SetlistItem>);
    const db = await ouvrir(page, setlist([proposition, BASE[1]]));
    await ouvrirPartitions(page);
    await tonalitePourLEquipe(page, 1, "G");
    await expect.poll(() => items(db)[0]).toMatchObject({ songSlug: "abba-pere", keyOverride: "G" });
    await expect(retour(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(chant(page, 1).locator("[data-section]").first()).toBeVisible();
  });
});

test.describe("n° 165 : un échec se dit", () => {
  test("« Mettre à la corbeille »", async ({ page }) => {
    const db = await ouvrir(page, setlist(BASE));
    await ecritureSetlist(page, refus);
    await cliquerMenuSetlist(page, "Supprimer");
    await page.getByRole("button", { name: "Mettre à la corbeille" }).click();
    await expect(retour(page)).toHaveText("Échec de la suppression : la setlist est toujours là. Réessaie.");
    await capture(page, "echec-corbeille");
    expect(db.doc(DOC)?.supprimeeLe).toBeFalsy();
  });

  test("« Dupliquer »", async ({ page }) => {
    await ouvrir(page, setlist(BASE));
    await page.route(/documents\/setlists(\/[^/?]+)?(\?|$)/, (r) => (r.request().method() === "GET" ? r.fallback() : refus(r)));
    await cliquerMenuSetlist(page, /^Dupliquer/);
    await expect(retour(page)).toHaveText("Échec de la duplication. Réessaie.");
  });
});

test("n° 78 : un chant qui ne se charge pas arrête le PDF, et le message le nomme", async ({ page }) => {
  await page.route(/\/api\/song\//, (r) => (decodeURIComponent(r.request().url()).includes("一生爱你") ? r.fulfill({ status: 503, json: {} }) : r.fallback()));
  await ouvrir(page, setlist(BASE));
  await ouvrirPartitions(page);
  const telecharges: string[] = [];
  page.on("download", (d) => telecharges.push(d.suggestedFilename()));
  await cliquerMenuSetlist(page, /PDF/);
  await page.getByRole("dialog", { name: "Quel PDF ?" }).getByRole("button", { name: "Télécharger" }).click();
  await expect(retour(page)).toHaveText("PDF non téléchargé, un chant n'a pas pu se charger : 一生爱你. Réessaie.", { timeout: 30_000 });
  await capture(page, "echec-pdf");
  expect(telecharges).toEqual([]);
});

test("n° 78 : un chant qui n'existe plus n'empêche pas le PDF, le message le dit", async ({ page }) => {
  await ouvrir(page, setlist([...BASE, ligne({ songSlug: "chant-retire", position: 3 })]));
  await ouvrirPartitions(page);
  await cliquerMenuSetlist(page, /PDF/);
  const [fichier] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    page.getByRole("dialog", { name: "Quel PDF ?" }).getByRole("button", { name: "Télécharger" }).click(),
  ]);
  expect(fichier.suggestedFilename()).toMatch(/\.pdf$/);
  await expect(retour(page)).toHaveText("PDF téléchargé sans un chant introuvable : chant-retire.");
});

test("n° 79 : « Prévenir l'équipe » sans personne à joindre ne dit pas « Équipe prévenue »", async ({ page }) => {
  await page.route("**/api/push/notify-setlist**", (r) => r.fulfill({ json: { ok: true, sent: 0, failed: 0, recipients: 0 } }));
  await ouvrir(page, setlist([...BASE, ...BASE].map((i, k) => ({ ...i, position: k + 1 })), { date: "2099-01-10" }));
  await cliquerMenuSetlist(page, "Prévenir l'équipe");
  await expect(retour(page)).toHaveText("Personne n'a été prévenu : aucun appareil de l'équipe ne reçoit les notifications.");
  await capture(page, "personne-prevenu");
});

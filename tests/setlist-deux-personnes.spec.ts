import { expect, test, type Page } from "@playwright/test";
import { jsFields, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { attendreEditeur, champNoteDuChant, champNotes, choisirTonalite, fermerFeuille, listeCourte } from "./helpers/editeurSetlist";
import { champsChanges, reprendre } from "../src/lib/setlist/reprise";
import type { SetlistItem } from "../src/types/setList";

// Deux personnes sur la même setlist (docs/spec-corrections-depot-30-12.md, point 4) : l'éditeur n'écrit que ce qui a
// changé, et jamais par-dessus le changement de quelqu'un d'autre ; la saisie ne se perd pas. Noms fictifs.

const ID = "setlist-a-deux";
const CHEMIN = `setlists/${ID}`;
const MOI: FakeProfile = { uid: "uid-a-deux", email: "adeux@example.com", firstName: "Ruth", lastName: "K.", planningName: "Ruth K.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const item = (songSlug: string, position: number, over: Record<string, unknown> = {}) =>
  ({ songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...over });
const SETLIST = {
  title: "Culte à deux", leader: "Présidence", category: "Culte Francophone", date: "2099-04-04", language: "mixed", notes: "",
  ownerId: MOI.uid, isPrivate: false, items: [item("abba-pere", 1), item("一生爱你", 2)],
};

async function ouvrir(page: Page): Promise<FakeDb> {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, MOI, { [CHEMIN]: SETLIST }, `/${CHEMIN}/edit`);
  await attendreEditeur(page, "Abba Père");
  return db;
}
/** L'autre personne enregistre `champs` pendant que l'éditeur est ouvert. */
const autre = (db: FakeDb, champs: Record<string, unknown>) => db.set(CHEMIN, { ...db.doc(CHEMIN), ...champs });
const ecritures = (db: FakeDb) => db.writes.filter((w) => w.path === CHEMIN);
const slugs = (db: FakeDb) => (db.doc(CHEMIN)!.items as SetlistItem[]).map((i) => i.songSlug);
const bandeau = (page: Page) => page.getByTestId("setlist-conflit");

test("l'autre a changé un autre champ : les deux changements restent", async ({ page }) => {
  const db = await ouvrir(page);
  autre(db, { title: "Titre de l'autre" });
  await champNotes(page).fill("Ma note");
  await expect.poll(() => db.doc(CHEMIN)?.notes, { timeout: 10_000 }).toBe("Ma note");
  expect(db.doc(CHEMIN)?.title).toBe("Titre de l'autre");
  await expect(bandeau(page)).toHaveCount(0);
});

test("l'autre a ajouté un chant à la fin : il rejoint ma liste, sans être mis à mon nom", async ({ page }) => {
  const db = await ouvrir(page);
  autre(db, { items: [...SETLIST.items, item("a-la-croix", 3)] });
  await choisirTonalite(page, "Abba Père", "B");
  await fermerFeuille(page);
  await expect.poll(() => slugs(db), { timeout: 10_000 }).toEqual(["abba-pere", "一生爱你", "a-la-croix"]);
  await expect.poll(() => (db.doc(CHEMIN)!.items as SetlistItem[])[0].keyOverride).toBe("B");
  await expect(listeCourte(page).getByRole("button", { name: "À la croix", exact: true })).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0);
  // Et la suite s'enregistre comme d'habitude, l'historique ne parle que de moi.
  await champNotes(page).fill("Ensuite");
  await expect.poll(() => db.doc(CHEMIN)?.notes, { timeout: 10_000 }).toBe("Ensuite");
  expect(slugs(db)).toEqual(["abba-pere", "一生爱你", "a-la-croix"]);
  await expect.poll(() => db.list(`${CHEMIN}/history`).length).toBeGreaterThan(0);
  expect(JSON.stringify(db.list(`${CHEMIN}/history`).map((p) => db.doc(p)))).not.toContain("a-la-croix");
});

test("la même chose changée des deux côtés : rien ne s'écrit, la saisie reste, « Garder la mienne » l'écrit", async ({ page }, info) => {
  const db = await ouvrir(page);
  autre(db, { notes: "Note de l'autre" });
  await champNotes(page).fill("Ma note");
  await expect(bandeau(page)).toBeVisible({ timeout: 10_000 });
  if (process.env.PW_CAPTURES) await page.screenshot({ path: `${process.env.PW_CAPTURES}/setlist-conflit-${info.project.name}.png` });
  expect(ecritures(db)).toHaveLength(0);
  // « Terminé » ne quitte pas la page avec une saisie en attente.
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(bandeau(page)).toBeVisible();
  await expect(page).toHaveURL(/\/edit/);
  // La page rechargée retrouve la saisie, et redemande.
  page.on("dialog", (d) => void d.accept());
  await page.reload();
  await expect(champNotes(page)).toHaveValue("Ma note");
  await expect(bandeau(page)).toContainText(/Tes changements du \d\d\/\d\d n'ont pas été enregistrés/);
  await expect(bandeau(page)).toBeVisible({ timeout: 10_000 });
  expect(db.doc(CHEMIN)?.notes).toBe("Note de l'autre");
  await bandeau(page).getByRole("button", { name: "Garder la mienne" }).click();
  await expect.poll(() => db.doc(CHEMIN)?.notes).toBe("Ma note");
  await expect(bandeau(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Terminé" }).click();
  await page.waitForURL((u) => u.pathname.replace(/\/$/, "") === `/${CHEMIN}`);
});

test("« Garder la mienne » ne vaut que pour ce que j'ai changé : le reste de l'autre redemande si j'y touche", async ({ page }) => {
  const db = await ouvrir(page);
  autre(db, { notes: "Note de l'autre", items: [item("一生爱你", 1), item("abba-pere", 2)] });
  await champNotes(page).fill("Ma note");
  await bandeau(page).getByRole("button", { name: "Garder la mienne" }).click({ timeout: 10_000 });
  await expect.poll(() => db.doc(CHEMIN)?.notes).toBe("Ma note");
  expect(slugs(db)).toEqual(["一生爱你", "abba-pere"]);
  await choisirTonalite(page, "Abba Père", "B");
  await fermerFeuille(page);
  await expect(bandeau(page)).toBeVisible({ timeout: 10_000 });
  expect(slugs(db), "l'ordre de l'autre n'est pas écrasé").toEqual(["一生爱你", "abba-pere"]);
});

for (const passee of [false, true]) {
  test(`un chant ajouté par l'autre reste, même si l'envoi suivant rate (écriture ${passee ? "passée, réponse perdue" : "non passée"})`, async ({ page }) => {
    const db = await ouvrir(page);
    autre(db, { items: [...SETLIST.items, item("a-la-croix", 3)] });
    let envois = 0;
    await page.route(/documents\/setlists\/setlist-a-deux\?/, async (route) => {
      // Le premier envoi est refusé (version périmée) ; le deuxième, qui reprend le chant, rate.
      if (route.request().method() !== "PATCH" || ++envois !== 2) return route.fallback();
      if (passee) autre(db, jsFields((route.request().postDataJSON() as { fields: Record<string, unknown> }).fields));
      return route.abort();
    });
    await choisirTonalite(page, "Abba Père", "B");
    await fermerFeuille(page);
    await expect.poll(() => envois, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
    await expect(listeCourte(page).getByRole("button", { name: "À la croix", exact: true })).toBeVisible();
    await champNotes(page).fill("Ensuite");
    await expect.poll(() => db.doc(CHEMIN)?.notes, { timeout: 15_000 }).toBe("Ensuite");
    expect(slugs(db)).toEqual(["abba-pere", "一生爱你", "a-la-croix"]);
    expect((db.doc(CHEMIN)!.items as SetlistItem[])[0].keyOverride).toBe("B");
    await expect(bandeau(page)).toHaveCount(0);
  });
}

test("« Prendre l'autre » repart de la setlist enregistrée", async ({ page }) => {
  const db = await ouvrir(page);
  autre(db, { items: [item("一生爱你", 1), item("abba-pere", 2)] });
  await (await champNoteDuChant(page, "Abba Père")).fill("Doucement");
  await fermerFeuille(page);
  await expect(bandeau(page)).toBeVisible({ timeout: 10_000 });
  await bandeau(page).getByRole("button", { name: "Prendre l'autre" }).click();
  await expect(bandeau(page)).toHaveCount(0);
  await expect.poll(() => listeCourte(page).innerText()).toMatch(/一生爱你[\s\S]*Abba Père/);
  await page.waitForTimeout(3_000);
  expect(ecritures(db)).toHaveLength(0);
});

test("règles de reprise : ce qui s'écrit seul, ce qui attend un choix", () => {
  const items = SETLIST.items as unknown as SetlistItem[];
  const plus = [...items, item("a-la-croix", 3) as unknown as SetlistItem];
  expect(champsChanges({ title: "B", notes: "" }, { title: "A", notes: "" })).toEqual({ title: "B" });
  expect(reprendre({ notes: "x" }, { notes: "", title: "autre" }, { notes: "" })).toEqual({ ajouts: [] });
  expect(reprendre({ notes: "x" }, { notes: "y" }, { notes: "" })).toBeNull();
  expect(reprendre({ notes: "x" }, { notes: "x" }, { notes: "" })).toEqual({ ajouts: [] });
  // L'autre a effacé un champ que je change : c'est un changement.
  expect(reprendre({ moment: "soir" }, {}, { moment: "matin" })).toBeNull();
  // Ma propre écriture, dont la réponse s'est perdue, n'est pas le changement d'un autre.
  expect(reprendre({ notes: "xy" }, { notes: "x" }, { notes: "" }, { notes: "x" })).toEqual({ ajouts: [] });
  expect(reprendre({ items: [] }, { items: plus }, { items })).toEqual({ ajouts: [plus[2]] });
  expect(reprendre({ items: [] }, { items: [items[1], items[0]] }, { items })).toBeNull();
});

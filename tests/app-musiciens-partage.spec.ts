import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Lot BC, BC-3 (docs/spec-ma-version-gcc-louange.md) : partager depuis GCC Louange. Options › Version lue offre
// « Partager ma partition… » (la feuille de partage du site, au-dessus du lecteur) quand j'ai une partition, et « Garder
// une copie » quand je lis celle d'un autre. Mêmes écritures que sur le site. Base simulée, deux comptes fictifs.

const A: FakeProfile = { uid: "uid-partage-a", email: "partage-a@example.com", firstName: "Clothilde", lastName: "M.", planningName: "Clothilde M.", ...musicien("piano") };
const B: FakeProfile = { uid: "uid-partage-b", email: "partage-b@example.com", firstName: "Gaspard", lastName: "V.", planningName: "Gaspard V.", ...musicien("guitare") };
/** Le document `users/{uid}` d'un compte, tel que l'autre session le lit (équipes comprises : l'app est réservée aux musiciens). */
const profilDoc = ({ uid: _uid, ...reste }: FakeProfile) => reste;
const FR = "abba-pere";
const ZH = "一切歌颂赞美";
const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const YIQIE = readFileSync(`content/songs/${ZH}.cho`, "utf8");
const MA_ABBA = ABBA.replace("planait", "flottait");
const ID = "setlist-partage-musiciens";
const item = (slug: string, position: number): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const SETLIST = {
  [`setlists/${ID}`]: {
    title: "Culte du partage", leader: "Présidence", category: "Culte Francophone", date: "2099-04-12", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item(FR, 1), item(ZH, 2)],
  },
};
const chemin = (qui: FakeProfile, slug: string) => `partitions/${qui.uid}__${slug}`;
const partition = (qui: FakeProfile, base: string, content: string, sharedWith: string[] = []) =>
  ({ ownerUid: qui.uid, ownerName: qui.planningName, base, content, structure: null, key: null, traits: [], sharedWith, sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") });

const versions = (page: Page) => page.locator("[data-je-joue-partition]");
const partager = (page: Page) => page.locator("[data-partager-partition]");
const garder = (page: Page) => page.locator("[data-garder-copie]");
const feuille = (page: Page) => page.locator('[data-testid="partage-feuille"]');
const lu = (page: Page, mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot }).first();
const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));

/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // la feuille finit de monter
  await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}
async function ouvrirVersionLue(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-options-affichage] [data-option="lecture"]').click();
  await expect(versions(page)).toBeVisible();
}
/** Une seconde session (autre compte) de l'app sur la même base. */
async function autreSession(browser: Browser, page: Page, qui: FakeProfile, vers: string, db: FakeDb, docs: Record<string, Record<string, unknown>>) {
  const { defaultBrowserType: _ignore, ...use } = test.info().project.use as Record<string, unknown>;
  const contexte = await browser.newContext({ ...(use as object), baseURL: new URL(page.url()).origin });
  const p = await contexte.newPage();
  await enParoles(p);
  await p.addInitScript((uid) => { localStorage.setItem("perf-barre-vue", "1"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, qui.uid);
  await signInAs(p, qui, docs, vers, db);
  await attendreLecteur(p);
  await montrerIlots(p);
  return { page: p, fermer: () => contexte.close() };
}

test.describe("GCC Louange, BC-3 : partager depuis l'app", () => {
  test("chant FR : A partage depuis Options › Version lue (setlist) ; B voit « Partition de A » dans le chant seul, la lit et en garde une copie", async ({ page, browser }) => {
    await enParoles(page);
    const db = await ouvrirApp(page, A, { ...SETLIST, [`users/${B.uid}`]: profilDoc(B), [chemin(A, FR)]: partition(A, ABBA, MA_ABBA) }, `/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "flottait")).toBeVisible({ timeout: 20_000 });
    await ouvrirVersionLue(page);
    await expect(garder(page), "je lis la mienne : rien à copier").toHaveCount(0);
    await capture(page, "bc3-version-lue");
    await partager(page).click();
    await expect(feuille(page)).toBeVisible();
    await expect(page.locator("[data-options-affichage]"), "les Options laissent la place à la feuille").toHaveCount(0);
    // La feuille est au-dessus du lecteur plein écran, et se touche.
    await expect.poll(async () => {
      const b = (await feuille(page).boundingBox())!;
      return page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid="partage-feuille"]'), [b.x + b.width / 2, b.y + 30]);
    }).toBe(true);
    await feuille(page).getByRole("searchbox").fill("Gaspard");
    await feuille(page).getByRole("checkbox", { name: "Gaspard V.", exact: true }).click();
    await expect.poll(() => db.doc(chemin(A, FR))?.sharedWith).toEqual([B.uid]);
    await capture(page, "bc3-partage");
    expect(db.writes.filter((w) => w.path.startsWith("setlists")), "aucune écriture de setlist").toEqual([]);
    await page.keyboard.press("Escape");
    await expect(feuille(page)).toBeHidden();
    await expect(page.locator("[data-performance-mode]")).toBeVisible();

    const b = await autreSession(browser, page, B, `/musiciens/chants/${FR}`, db, { [`users/${A.uid}`]: profilDoc(A) });
    try {
      await expect(lu(b.page, "planait")).toBeVisible({ timeout: 20_000 });
      await ouvrirVersionLue(b.page);
      await expect(versions(b.page).getByRole("radio")).toHaveText(["Partition de Clothilde M.", "Le chant d'origine"]);
      await expect(partager(b.page), "sans partition à moi, rien à partager").toHaveCount(0);
      await expect(garder(b.page), "je lis le chant d'origine : rien à copier").toHaveCount(0);
      await versions(b.page).getByRole("radio", { name: "Partition de Clothilde M." }).click();
      await expect(lu(b.page, "flottait")).toBeVisible();
      await capture(b.page, "bc3-garder-copie");
      await garder(b.page).click();
      await expect.poll(() => db.doc(chemin(B, FR))).toMatchObject({ ownerUid: B.uid, content: MA_ABBA, sharedWith: [] });
      await expect.poll(() => db.doc(`partitions/${B.uid}__choix`)).toMatchObject({ choices: { [FR]: "mienne" } });
      await expect(lu(b.page, "flottait")).toBeVisible();
      await ouvrirVersionLue(b.page);
      await expect(versions(b.page).getByRole("radio", { name: "Ma partition" })).toHaveAttribute("aria-checked", "true");
      await expect(garder(b.page)).toHaveCount(0);
      await expect(partager(b.page)).toBeVisible();
      expect(db.doc(chemin(A, FR))!.content, "la partition de A n'est pas touchée").toBe(MA_ABBA);
    } finally {
      await b.fermer();
    }
  });

  test("chant ZH : « Garder une copie » devant ma partition déjà retouchée demande confirmation ; Annuler la garde", async ({ page }) => {
    await enParoles(page);
    const DE_A = YIQIE.replace("我的[E]神", "我的[E]磐");
    const DE_B = YIQIE.replace("我的[E]神", "我的[E]王");
    expect(DE_A).not.toBe(YIQIE);
    const db = await ouvrirApp(page, B, {
      ...SETLIST,
      [`users/${A.uid}`]: profilDoc(A),
      [chemin(A, ZH)]: partition(A, YIQIE, DE_A, [B.uid]),
      [chemin(B, ZH)]: partition(B, YIQIE, DE_B),
      [`partitions/${B.uid}__choix`]: { choices: { [ZH]: A.uid }, partageTout: [] },
    }, `/musiciens/setlists/${ID}?chant=2`);
    await expect(lu(page, "磐")).toBeVisible({ timeout: 20_000 });
    await ouvrirVersionLue(page);
    await expect(versions(page).getByRole("radio", { name: "Partition de Clothilde M." })).toHaveAttribute("aria-checked", "true");
    await garder(page).click();
    const alerte = page.getByRole("alertdialog");
    await expect(alerte).toContainText("Remplacer ma partition ?");
    await alerte.getByRole("button", { name: "Annuler" }).click();
    expect(db.doc(chemin(B, ZH))!.content, "Annuler garde ma partition").toBe(DE_B);
    await ouvrirVersionLue(page);
    await garder(page).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Garder une copie", exact: true }).click();
    await expect.poll(() => db.doc(chemin(B, ZH))?.content).toBe(DE_A);
    await expect.poll(() => db.doc(`partitions/${B.uid}__choix`)).toMatchObject({ choices: { [ZH]: "mienne" } });
    expect(db.writes.filter((w) => w.path.startsWith("setlists"))).toEqual([]);
  });

  test("« toutes mes partitions » et « Inclure mes traits » s'écrivent depuis l'app comme sur le site (chant seul)", async ({ page }) => {
    await enParoles(page);
    const db = await ouvrirApp(page, A, { [`users/${B.uid}`]: profilDoc(B), [chemin(A, FR)]: partition(A, ABBA, MA_ABBA, [B.uid]) }, `/musiciens/chants/${FR}`);
    await expect(lu(page, "flottait")).toBeVisible({ timeout: 20_000 });
    await ouvrirVersionLue(page);
    await partager(page).click();
    const f = feuille(page);
    await expect(f.getByRole("checkbox", { name: "Gaspard V.", exact: true })).toBeChecked();
    await f.getByRole("switch", { name: "Inclure mes traits" }).click();
    await expect.poll(() => db.doc(chemin(A, FR))?.sharedTraits).toBe(true);
    await f.getByRole("checkbox", { name: "Partager toutes mes partitions avec cette personne : Gaspard V." }).click();
    await expect.poll(() => (db.doc(`partitions/${A.uid}__choix`)?.partageTout as string[] | undefined) ?? []).toEqual([B.uid]);
    // Retirer le partage : la case se décoche, la partition n'est plus partagée.
    await f.getByRole("checkbox", { name: "Gaspard V.", exact: true }).click();
    await expect.poll(() => db.doc(chemin(A, FR))?.sharedWith).toEqual([]);
  });
});

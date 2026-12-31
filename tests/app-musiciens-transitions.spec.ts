import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, § 8, groupe 1 (docs/spec-app-musiciens.md) : d'un chant à l'autre, rien ne disparaît. Chaque image est
// relevée (requestAnimationFrame) pendant que la lecture du chant est ralentie. Spec d'agencement. Noms fictifs.

const SETLIST_ID = "setlist-transitions-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-transitions", email: "transitions@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("piano") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${SETLIST_ID}`]: {
    title: "Culte des transitions", leader: "Présidence", category: "Culte Francophone", date: "2099-05-02", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const epingle = (nom: string) => nom === "ordinateur" || nom === "ordinateur-1440" || nom === "tablette-paysage";

type Releve = { images: number; sansLecteur: number; attente: number; barresDuSite: number; sansPanneau: number };
/** Relève chaque image jusqu'à `arreter` : lecteur visible, texte d'attente visible, barre du site au premier plan, panneau. */
async function relever(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { releve: Record<string, number>; releveFini: boolean };
    w.releve = { images: 0, sansLecteur: 0, attente: 0, barresDuSite: 0, sansPanneau: 0 };
    w.releveFini = false;
    const vu = (e: Element) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const image = () => {
      if (w.releveFini) return;
      w.releve.images++;
      const pages = [...document.querySelectorAll("[data-performance-mode]")].filter(vu);
      if (pages.length !== 1 || !pages[0].querySelector("[data-section], [data-jianpu-page]")) w.releve.sansLecteur++;
      if ([...document.querySelectorAll("[data-garde-musiciens] p")].some((p) => /^(Chargement|Mise en page)/.test(p.textContent ?? "") && vu(p))) w.releve.attente++;
      const garde = document.querySelector("[data-garde-musiciens]");
      for (const [x, y] of [[5, 5], [20, innerHeight / 2], [innerWidth / 2, innerHeight - 20]]) {
        const e = document.elementFromPoint(x, y);
        if (!garde || !e || !garde.contains(e)) { w.releve.barresDuSite++; break; }
      }
      if (![...document.querySelectorAll("[data-panneau-musiciens]")].some(vu)) w.releve.sansPanneau++;
      requestAnimationFrame(image);
    };
    image();
  });
  return () => page.evaluate(() => {
    const w = window as unknown as { releve: unknown; releveFini: boolean };
    w.releveFini = true;
    return w.releve as Releve;
  });
}
const ralentir = (page: Page) => page.route("**/api/song/**", async (r) => { await new Promise((f) => setTimeout(f, 700)); await r.continue(); });
const panneau = (page: Page, id: string) => page.locator(`[data-panneau-musiciens="panneau-${id}"]`);

test.describe("app Musiciens : transitions", () => {
  for (const [langue, slug, titre] of [["FR", "a-la-croix", "À la croix"], ["ZH", "一切歌颂赞美", "一切歌颂赞美"]] as const) {
    test(`changer de chant (${langue}) : l'ancien reste affiché jusqu'au nouveau, sans barre du site ni « Chargement… »`, async ({ page }, info) => {
      await ouvrirApp(page, MUSICIEN, docs, "/musiciens/chants/a-jamais-tu-es-saint");
      await page.locator('[data-ilot-bouton="chants"]').click();
      await panneau(page, "chants").evaluate((e) => { (e as HTMLElement & { temoin?: boolean }).temoin = true; });
      const ligne = panneau(page, "chants").locator(`[data-chant="${slug}"] button`).first();
      await ligne.scrollIntoViewIfNeeded();
      const defile = await panneau(page, "chants").locator("[data-liste-chants]").evaluate((e) => e.scrollTop);
      await ralentir(page);
      const arreter = await relever(page);
      await ligne.click();
      await expect(page).toHaveURL(new RegExp(`/musiciens/chants/${encodeURIComponent(slug)}`), { timeout: 30_000 });
      await expect(page.locator("[data-ilot-titre], [data-barre-haut]").first()).toContainText(titre, { timeout: 30_000 });
      await expect(page.locator("[data-performance-mode]")).toHaveCount(1);
      const r = await arreter();
      expect(r.images, "images relevées").toBeGreaterThan(10);
      expect(r, JSON.stringify(r)).toMatchObject({ sansLecteur: 0, attente: 0, barresDuSite: 0 });
      if (epingle(info.project.name)) {
        // Épinglé : le même panneau, à la même place dans la liste.
        expect(r.sansPanneau).toBe(0);
        expect(await panneau(page, "chants").evaluate((e) => (e as HTMLElement & { temoin?: boolean }).temoin)).toBe(true);
        expect(await panneau(page, "chants").locator("[data-liste-chants]").evaluate((e) => e.scrollTop)).toBe(defile);
      } else await expect(panneau(page, "chants")).toHaveCount(0);
      await page.screenshot({ path: info.outputPath(`apres-${langue}-${info.project.name}.png`) });
    });
  }

  test("ouvrir une setlist depuis un chant, puis depuis l'accueil : rien ne disparaît", async ({ page }, info) => {
    await ouvrirApp(page, MUSICIEN, docs, "/musiciens/chants/a-la-croix");
    await page.locator('[data-ilot-bouton="setlists"]').click();
    await panneau(page, "setlists").locator('[data-dossier="aVenir"]').click();
    await panneau(page, "setlists").locator(`[data-setlist="${SETLIST_ID}"]`).click();
    await ralentir(page);
    let arreter = await relever(page);
    await panneau(page, "setlists").locator('[data-chant-setlist="一切歌颂赞美"] button').first().click();
    await expect(page.locator("[data-barre-haut]").first()).toContainText("一切歌颂赞美", { timeout: 30_000 });
    await expect(page.locator("[data-performance-mode]")).toHaveCount(1);
    let r = await arreter();
    expect(r, JSON.stringify(r)).toMatchObject({ sansLecteur: 0, attente: 0, barresDuSite: 0 });

    // Depuis l'accueil : le panneau reste jusqu'au lecteur ; épinglé, il reste ensuite aussi.
    await page.goto("/musiciens?liste=1");
    await panneau(page, "setlists").locator(`[data-setlist="${SETLIST_ID}"]`).click({ timeout: 30_000 });
    const chant = panneau(page, "setlists").locator("[data-chant-setlist] button").first();
    await expect(chant).toBeVisible();
    arreter = await relever(page);
    const largeur = (await panneau(page, "setlists").boundingBox())!.width;
    const largeurs = page.evaluate(() => new Promise<number[]>((ok) => {
      const vues = new Set<number>();
      const fin = performance.now() + 4000;
      const image = () => {
        const p = document.querySelector<HTMLElement>('[data-panneau-musiciens="panneau-setlists"]');
        if (p) vues.add(p.offsetWidth);
        if (p && performance.now() < fin) requestAnimationFrame(image); else ok([...vues]);
      };
      image();
    }));
    await chant.click();
    await attendreLecteur(page);
    // Il glisse hors de l'écran sans changer de largeur.
    for (const l of await largeurs) expect(Math.abs(l - largeur)).toBeLessThanOrEqual(1);
    r = await arreter();
    expect(r, JSON.stringify(r)).toMatchObject({ attente: 0, barresDuSite: 0 });
    if (epingle(info.project.name)) {
      expect(r.sansPanneau).toBe(0);
      await expect(page.locator("[data-performance-mode]")).toHaveCSS("left", "323px");
    } else await expect(panneau(page, "setlists")).toHaveCount(0);
  });

  test("réordonner la setlist jouée : le lecteur la relit sans recharger la page et reste sur son chant", async ({ page }, info) => {
    const miens = { [`setlists/${SETLIST_ID}`]: { ...docs[`setlists/${SETLIST_ID}`], ownerId: MUSICIEN.uid } };
    await ouvrirApp(page, MUSICIEN, miens, `/musiciens/setlists/${SETLIST_ID}`);
    await page.locator('[data-ilot-bouton="setlists"]').click();
    const p = panneau(page, "setlists");
    await p.locator('[data-action="ordre"]').click();
    const arreter = await relever(page);
    await p.locator("[data-descendre]").first().click();
    // Le lecteur suit le chant lu à sa nouvelle place (docs/spec-corrections-audit-lot-1.md, n° 20), au lieu de repartir du premier.
    // Le rang retenu, pas l'adresse : le lecteur en retire `?chant=` dès qu'il est ouvert.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("musiciens-dernier") ?? "null")?.chant), { timeout: 30_000 }).toBe(2);
    await expect(p.locator('[data-chant-setlist][aria-current="true"]')).toHaveAttribute("data-chant-setlist", "a-jamais-tu-es-saint");
    await page.waitForTimeout(800);
    await expect(page.locator("[data-performance-mode]")).toHaveCount(1);
    await expect(page.locator("[data-ilot-titre]").first()).toContainText("À jamais Tu es saint");
    const r = await arreter();
    expect(r, JSON.stringify(r)).toMatchObject({ sansLecteur: 0, attente: 0, barresDuSite: 0, sansPanneau: 0 });
    // App relancée : épinglé, le panneau revient avec le lecteur, sur la setlist jouée.
    if (!epingle(info.project.name)) return;
    await page.reload();
    await attendreLecteur(page);
    await expect(p.locator(`[data-setlist-ouverte="${SETLIST_ID}"]`)).toBeVisible();
    await expect(p).not.toHaveClass(/panneau-entre/);
  });

  test("ouvrir et fermer un panneau : il glisse dans les deux sens ; rien sous « mouvement réduit »", async ({ page }, info) => {
    await ouvrirApp(page, MUSICIEN, docs, "/musiciens/chants/a-jamais-tu-es-saint");
    const bouton = page.locator('[data-ilot-bouton="chants"]');
    const p = panneau(page, "chants");
    await bouton.click();
    await expect(p).toHaveClass(/panneau-entre-gauche/);
    if (epingle(info.project.name)) await expect(page.locator("[data-performance-mode]")).toHaveClass(/page-poussee/);
    await expect(p).not.toHaveClass(/panneau-entre-gauche/);
    await page.keyboard.press("Escape");
    await expect(p).toHaveClass(/panneau-sort-gauche/);
    if (epingle(info.project.name)) await expect(page.locator("[data-performance-mode]")).toHaveClass(/page-rendue/);
    await expect(p).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await montrerIlots(page);
    await bouton.click();
    await expect(p).toBeVisible();
    await expect(p).not.toHaveClass(/panneau-entre/);
    await page.keyboard.press("Escape");
    await expect(p).toHaveCount(0, { timeout: 150 });
  });

  test("Outils › Harmonie : la page s'ouvre sans les barres du site", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, "/musiciens/chants/a-jamais-tu-es-saint");
    await page.locator('[data-ilot-bouton="outils"]').click();
    const arreter = await relever(page);
    await page.locator('[data-outil="accords"]').click();
    await expect(page.locator("[data-retour-lecteur]")).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(400);
    const r = await arreter();
    expect(r.barresDuSite, JSON.stringify(r)).toBe(0);
  });
});

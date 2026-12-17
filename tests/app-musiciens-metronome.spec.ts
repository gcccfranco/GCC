import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T7 (docs/spec-app-musiciens.md, D11) : popover Métronome et Diapason sous le bouton de l'îlot.
// Spec d'agencement (cinq projets). Noms fictifs.

const ID = "setlist-metronome-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-metronome", email: "metronome@example.com", firstName: "Clotaire", lastName: "M.", planningName: "Clotaire M.", ...musicien("batterie") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte du tempo", leader: "Présidence", category: "Culte Francophone", date: "2099-06-06", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("一切歌颂赞美", 1, "F"), item("a-la-croix", 2, "E")],
  },
};
const pop = (page: Page) => page.locator('[data-popover-ilot="metronome"]');

async function ouvrirMetronome(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="metronome"]').click();
  await expect(pop(page)).toBeVisible();
}

test.describe("app Musiciens : Métronome et Diapason", () => {
  // D2 (docs/spec-corrections-app-installee.md) : le premier toucher fermait seulement le métronome.
  test("du Métronome à Outils ou à Rechercher en un seul toucher ; son propre bouton le ferme", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    const toucher = async (b: string) => {
      const r = (await page.locator(`[data-ilot-bouton="${b}"]`).boundingBox())!;
      await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    };
    await ouvrirMetronome(page);
    await toucher("rechercher");
    await expect(page.locator('[data-popover-ilot="rechercher"]')).toBeVisible();
    await expect(pop(page)).toHaveCount(0);
    await toucher("metronome");
    await expect(pop(page)).toBeVisible();
    await toucher("outils");
    await expect(page.locator('[data-panneau-musiciens="panneau-outils"]')).toBeVisible();
    await expect(pop(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-panneau-musiciens="panneau-outils"]')).toHaveCount(0);
    await ouvrirMetronome(page);
    await toucher("metronome");
    await expect(pop(page)).toHaveCount(0);
  });

  test("le popover naît sous son bouton ; le métronome part du tempo du chant (♩ 92, pas 72)", async ({ page }, info) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirMetronome(page);
    const bouton = (await page.locator('[data-ilot-bouton="metronome"]').boundingBox())!;
    const boite = (await pop(page).boundingBox())!;
    expect(boite.y).toBeGreaterThan(bouton.y + bouton.height);
    expect(boite.x).toBeLessThanOrEqual(bouton.x + bouton.width / 2);
    expect(boite.x + boite.width).toBeGreaterThanOrEqual(bouton.x + bouton.width / 2);
    expect(boite.x + boite.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expect(pop(page).locator("[data-tempo-valeur]")).toHaveText("92");
    // Le bouton Marche reste lisible sur la surface sombre : texte contre fond, et fond contre le popover.
    const contrastes = await pop(page).locator("[data-panneau-marche]").evaluate((el) => {
      const rgb = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      const lum = (c: string) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const s = getComputedStyle(el);
      const fondPop = getComputedStyle(el.closest("[data-popover-ilot]")!).backgroundColor;
      return { texte: ratio(s.color, s.backgroundColor), fond: ratio(s.backgroundColor, fondPop) };
    });
    expect(contrastes.texte).toBeGreaterThan(4.5);
    expect(contrastes.fond).toBeGreaterThan(3);
    await page.screenshot({ path: test.info().outputPath(`metronome-${info.project.name}.png`) });
    await page.keyboard.press("Escape");
    await expect(pop(page)).toHaveCount(0);
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
  });

  test("Diapason : la tonique de la tonalité jouée, son bouton enfoncé (le son n'est pas écouté) ; l'onglet est gardé et l'icône le suit", async ({ page }, info) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirMetronome(page);
    await pop(page).locator('[data-onglet-metronome="diapason"]').click();
    // Tonalité de la setlist : F.
    await expect(pop(page).locator("[data-note-diapason]")).toHaveText("F");
    await pop(page).locator("[data-jouer-diapason]").click();
    await expect(pop(page).locator("[data-jouer-diapason]")).toHaveAttribute("aria-pressed", "true");
    await pop(page).locator('[data-note="A"]').click();
    await expect(pop(page).locator("[data-note-diapason]")).toHaveText("A");
    await page.screenshot({ path: test.info().outputPath(`diapason-${info.project.name}.png`) });
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-ilot-bouton="metronome"]')).toHaveAttribute("aria-label", /Diapason/);
    // Rouvert, il reprend sur Diapason.
    await ouvrirMetronome(page);
    await expect(pop(page).locator('[data-onglet-metronome="diapason"]')).toHaveAttribute("aria-selected", "true");
  });
  // § 8, groupe 5 : « Tonique de F » restait écrit au-dessus d'une autre note ; le métronome affichait 72 sans dire que
  // le chant n'a pas de tempo.
  test("Diapason : le libellé suit la note choisie ; Métronome : un chant sans tempo le dit", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirMetronome(page);
    // 一切歌颂赞美 a un tempo : rien à dire.
    await pop(page).locator('[data-onglet-metronome="metronome"]').click();
    await expect(pop(page).locator("[data-sans-tempo]")).toHaveCount(0);
    await pop(page).locator('[data-onglet-metronome="diapason"]').click();
    const libelle = pop(page).locator("[data-diapason] p").first();
    await expect(libelle).toHaveText("Tonique de F, la tonalité jouée");
    await pop(page).locator('[data-note="A"]').click();
    await expect(libelle).toHaveText("Autre note");
    await pop(page).locator('[data-note="F"]').click();
    await expect(libelle).toHaveText("Tonique de F, la tonalité jouée");
    await page.keyboard.press("Escape");
    // « À la croix » n'a pas de tempo dans son fichier.
    await page.goto(`/musiciens/setlists/${ID}?chant=2`);
    await attendreLecteur(page);
    await expect(page.locator("[data-ilot-titre]")).toContainText("À la croix");
    await ouvrirMetronome(page);
    await pop(page).locator('[data-onglet-metronome="metronome"]').click();
    await expect(pop(page).locator("[data-sans-tempo]")).toHaveText("Pas de tempo noté pour ce chant");
  });

  // § 8, groupe 5 : clavier de l'iPhone ouvert, le bas du popover passait dessous (`100dvh` ne rétrécit pas).
  test("clavier ouvert : le popover tient dans la hauteur visible", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirMetronome(page);
    await pop(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); // entrée finie
    const haut = (await pop(page).boundingBox())!.y;
    // Le clavier mange le bas de l'écran : `visualViewport` rétrécit, la fenêtre non.
    await page.evaluate(() => { Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => 320 }); window.visualViewport!.dispatchEvent(new Event("resize")); });
    await expect.poll(async () => { const b = (await pop(page).boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(320);
    expect(Math.abs((await pop(page).boundingBox())!.y - haut)).toBeLessThan(3); // il ne bouge pas, il raccourcit
    expect(await pop(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true); // le reste se lit en défilant
  });
});

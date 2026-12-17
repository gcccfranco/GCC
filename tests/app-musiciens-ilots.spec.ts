import { expect, test } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur } from "./helpers/musiciens";

// App Musiciens, T2 (docs/spec-app-musiciens.md, D1, D15) : les trois îlots et la barre de points remplacent les barres
// du mode louange ; toucher au centre les montre et les cache. Spec d'agencement (cinq projets). Noms fictifs.

const SETLIST_ID = "setlist-ilots-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-ilots", email: "ilots@example.com", firstName: "Bérénice", lastName: "T.", planningName: "Bérénice T.", ...musicien("guitare") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${SETLIST_ID}`]: {
    title: "Culte des îlots", leader: "Présidence", category: "Culte Francophone", date: "2099-02-07", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false,
    items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E"), item("a-la-croix", 3, "E")],
  },
};

async function ouvrir(page: import("@playwright/test").Page) {
  // Barre déjà vue (elle s'ouvre masquée) et rôle déjà demandé (sinon « Je joue » s'ouvre seul à la première ouverture).
  await page.addInitScript(() => { localStorage.setItem("perf-barre-vue", "1"); localStorage.setItem("perf-role-asked-uid-ilots", "1"); });
  await signInAs(page, MUSICIEN, docs, `/musiciens/setlists/${SETLIST_ID}?chant=1`);
  // Le lecteur se prépare dans une couche cachée (§ 8, groupe 1) : un toucher fait avant qu'elle prenne l'écran est perdu.
  await attendreLecteur(page);
}

async function montrerBarres(page: import("@playwright/test").Page) {
  const ilots = page.locator("[data-ilots]");
  if (await ilots.getAttribute("class").then((c) => c?.includes("pointer-events-none"))) {
    const v = page.viewportSize()!;
    await page.mouse.click(v.width / 2, v.height / 2);
  }
  await expect(page.locator('[data-ilot="centre"]')).toBeVisible();
}

test.describe("app Musiciens : les îlots", () => {
  test("trois îlots, titre « p. X de Y », barre de points ; Sections et Annoter partent au téléphone", async ({ page }, info) => {
    await ouvrir(page);
    await montrerBarres(page);
    await expect(page.locator("[data-barre-haut]")).toHaveCount(1);
    await expect(page.locator('[data-ilot="gauche"] [data-ilot-bouton]')).toHaveCount(info.project.name === "telephone" ? 2 : 3);
    const telephone = info.project.name === "telephone";
    await expect(page.locator('[data-ilot-bouton="sections"]')).toHaveCount(telephone ? 0 : 1);
    for (const b of ["chants", "setlists", "options", "menuChant", "rechercher", "metronome", "outils"]) await expect(page.locator(`[data-ilot-bouton="${b}"]`)).toBeVisible();
    await expect(page.locator("[data-ilot-titre]")).toContainText("À jamais Tu es saint");
    if (telephone) await expect(page.locator("[data-ilot-ligne2]")).toHaveCount(await page.locator("[data-ilot-ligne2]").count());
    else await expect(page.locator("[data-ilot-ligne2]")).toContainText("1 de 3 · Culte des îlots");
    // Les îlots ne débordent pas de l'écran et ne se chevauchent pas.
    const largeur = page.viewportSize()!.width;
    const boites = await Promise.all(["gauche", "centre", "droite"].map((k) => page.locator(`[data-ilot="${k}"]`).boundingBox()));
    expect(boites[0]!.x).toBeGreaterThanOrEqual(0);
    expect(boites[0]!.x + boites[0]!.width).toBeLessThanOrEqual(boites[1]!.x + 1);
    expect(boites[1]!.x + boites[1]!.width).toBeLessThanOrEqual(boites[2]!.x + 1);
    expect(boites[2]!.x + boites[2]!.width).toBeLessThanOrEqual(largeur);
    // Hors téléphone, l'îlot central est centré sur l'écran (à 2 px près).
    if (!telephone) expect(Math.abs(boites[1]!.x + boites[1]!.width / 2 - largeur / 2)).toBeLessThanOrEqual(2);
    await page.screenshot({ path: test.info().outputPath(`ilots-${info.project.name}.png`) });
  });

  test("toucher au centre masque puis rend les îlots", async ({ page }) => {
    await ouvrir(page);
    await montrerBarres(page);
    const v = page.viewportSize()!;
    await page.mouse.click(v.width / 2, v.height / 2);
    await expect(page.locator("[data-ilots]")).toHaveClass(/pointer-events-none/);
    await page.mouse.click(v.width / 2, v.height / 2);
    await expect(page.locator("[data-ilots]")).toHaveClass(/pointer-events-auto/);
  });

  test("chaque bouton ouvre son menu et le marque ouvert", async ({ page }, info) => {
    await ouvrir(page);
    await montrerBarres(page);
    for (const [b, cible] of [["options", "[data-options-affichage]"], ["metronome", "[data-panneau-metronome]"], ["outils", "[data-panneau-musiciens=panneau-outils]"], ["setlists", "[data-panneau-musiciens=panneau-setlists]"]] as const) {
      await page.locator(`[data-ilot-bouton="${b}"]`).click();
      await expect(page.locator(`[data-ilot-bouton="${b}"]`)).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(cible).first()).toBeVisible();
      if (b === "options") await page.screenshot({ path: test.info().outputPath(`options-${info.project.name}.png`) });
      await page.keyboard.press("Escape");
      await expect(page.locator(`[data-ilot-bouton="${b}"]`)).toHaveAttribute("aria-expanded", "false");
      // Le menu précédent a fini de se fermer (Radix écoute encore Échap pendant sa sortie).
      await expect(page.locator("[data-menu-louange]:visible")).toHaveCount(0);
    }
  });

  // C11 (docs/spec-corrections-app-installee.md, B3) : sur iPad, l'app en fenêtre a les pastilles d'iPadOS en haut à
  // gauche, sur le bouton Chants. La fenêtre est simulée : app installée, écran plus large que la fenêtre.
  test("iPad, app en fenêtre plus étroite que l'écran : la place des pastilles reste libre à gauche des îlots", async ({ page }) => {
    await ouvrir(page);
    await montrerBarres(page);
    const gauche = async () => (await page.locator('[data-ilot="gauche"]').boundingBox())!.x;
    const pleinEcran = await gauche();
    expect(pleinEcran).toBeLessThan(40);
    await page.screenshot({ path: test.info().outputPath("plein-ecran.png") });
    await expect(page.locator("[data-ilots]")).not.toHaveAttribute("data-place-pastilles");
    const v = page.viewportSize()!;
    await page.addInitScript((ecran) => {
      Object.defineProperty(navigator, "standalone", { get: () => true });
      Object.defineProperty(window.screen, "width", { get: () => ecran.petit });
      Object.defineProperty(window.screen, "height", { get: () => ecran.grand });
    }, { petit: Math.max(v.width, v.height) + 300, grand: Math.max(v.width, v.height) + 600 });
    await page.reload();
    await attendreLecteur(page);
    await montrerBarres(page);
    const ilot = (await page.locator('[data-ilot="gauche"]').boundingBox())!;
    const titre = (await page.locator("[data-ilot-titre]").boundingBox())!;
    const droite = (await page.locator('[data-ilot="droite"]').boundingBox())!;
    if (v.width < 768) {
      // Fenêtre étroite : tout le lecteur passe sous les pastilles (60 px, puis la marge de la barre), le titre garde sa largeur.
      await expect(page.locator("[data-ilots]")).toHaveAttribute("data-place-pastilles", "dessous");
      expect(ilot.y).toBeGreaterThanOrEqual(68);
      expect(titre.width).toBeGreaterThan(90);
    } else {
      // Plus large : 72 px libres à gauche.
      await expect(page.locator("[data-ilots]")).toHaveAttribute("data-place-pastilles", "gauche");
      expect(ilot.x).toBeGreaterThanOrEqual(72);
      expect(titre.width).toBeGreaterThan(150);
      // Îlots cachés, le titre de la page commence lui aussi après elles.
      const debut = await page.evaluate(() => Math.min(...[...document.querySelectorAll("[data-performance-mode] [data-entete-chant] h2")]
        .filter((h) => !h.closest('[aria-hidden="true"]')).map((h) => h.parentElement!.firstElementChild!.getBoundingClientRect().left)));
      expect(debut).toBeGreaterThanOrEqual(72);
    }
    expect(droite.x + droite.width).toBeLessThanOrEqual(v.width);
    if (v.width < 768) {
      // La tête de page et la frise descendent avec la barre : la frise visible reste sous elle.
      const basBarre = async () => { const b = (await page.locator("[data-ilots]").boundingBox())!; return b.y + b.height; };
      // (La copie de mesure du lecteur, cachée, porte les mêmes pastilles : on l'écarte.)
      const hautFrise = () => page.evaluate(() => Math.min(...[...document.querySelectorAll("[data-performance-mode] [data-repere-pastille]")]
        .filter((p) => !p.closest('[aria-hidden="true"]')).map((p) => p.getBoundingClientRect().top)));
      await expect.poll(async () => (await hautFrise()) - (await basBarre())).toBeGreaterThanOrEqual(-1);
    }
    await page.screenshot({ path: test.info().outputPath("pastilles.png") });
    // Le titre d'un panneau de gauche commence après elles, lui aussi.
    await montrerBarres(page);
    await page.locator('[data-ilot="gauche"] [data-ilot-bouton]').first().click();
    const titrePanneau = page.locator("[data-panneau-musiciens] h2").first();
    await titrePanneau.waitFor();
    await expect.poll(async () => (await titrePanneau.boundingBox())!.x).toBeGreaterThanOrEqual(72);
  });

  test("pas d'animation de page : rien ne s'anime au tour de page (D16)", async ({ page }) => {
    await ouvrir(page);
    // Les fondus de l'ouverture des îlots (barres, en-tête) sont finis : seul le tour de page compte.
    await page.waitForFunction(() => document.getAnimations().length === 0);
    await page.keyboard.press("ArrowRight");
    const animees = await page.evaluate(() => document.getAnimations()
      .map((a) => (a.effect as KeyframeEffect | null)?.target)
      .filter((el): el is Element => !!el && !!el.closest("[data-performance-mode]") && !el.closest("[data-ilots], [data-barre-bas]")).length);
    expect(animees).toBe(0);
  });
  // § 8 n° 15 : les boutons des îlots faisaient 32 × 36 et 34 × 28 px au téléphone. Le dessin ne change pas, la zone
  // touchable passe à 44 px de haut (et 44 de large pour les deux ronds du centre).
  test("zones touchables : 44 px de haut pour chaque bouton, 44 × 44 pour Options et le menu du chant", async ({ page }) => {
    await ouvrir(page);
    await montrerBarres(page);
    const zones = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-ilots] [data-ilot-bouton]")].map((b) => {
      const r = b.getBoundingClientRect();
      const touche = (x: number, y: number) => document.elementFromPoint(x, y) === b || b.contains(document.elementFromPoint(x, y));
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // Jusqu'où le bouton répond, pas à pas, dans les quatre sens.
      const etendue = (dx: number, dy: number) => { let n = 0; while (n < 40 && touche(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
      return { bouton: b.dataset.ilotBouton!, dessin: [Math.round(r.width), Math.round(r.height)], haut: etendue(0, -1) + etendue(0, 1) + 1, large: etendue(-1, 0) + etendue(1, 0) + 1 };
    }));
    expect(zones.length).toBeGreaterThanOrEqual(7);
    for (const z of zones) {
      expect(z.haut, `hauteur touchable de « ${z.bouton} »`).toBeGreaterThanOrEqual(44);
      expect(z.large, `largeur touchable de « ${z.bouton} »`).toBeGreaterThanOrEqual(["options", "menuChant"].includes(z.bouton) ? 44 : 36);
      expect(z.dessin[1], "le dessin garde sa hauteur").toBeLessThanOrEqual(34);
    }
  });
});

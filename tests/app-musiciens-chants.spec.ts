import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T3 (docs/spec-app-musiciens.md, D12, D15) : panneau Chants, épinglé en paysage et à l'ordinateur,
// tiroir ailleurs ; six filtres, index, fiche (i) ; un chant se joue seul. Spec d'agencement (cinq projets). Noms fictifs.

const SETLIST_ID = "setlist-chants-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-chants", email: "chants@example.com", firstName: "Anselme", lastName: "R.", planningName: "Anselme R.", ...musicien("piano") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${SETLIST_ID}`]: {
    title: "Culte des chants", leader: "Présidence", category: "Culte Francophone", date: "2099-03-07", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const epingle = (nom: string) => nom === "ordinateur" || nom === "ordinateur-1440" || nom === "tablette-paysage";

const ouvrir = (page: Page, adresse = `/musiciens/setlists/${SETLIST_ID}?chant=1`) => ouvrirApp(page, MUSICIEN, docs, adresse);

test.describe("app Musiciens : panneau Chants", () => {
  test("épinglé en paysage (la page se pousse, Sections et Annoter partent), tiroir sur voile ailleurs", async ({ page }, info) => {
    await ouvrir(page);
    await page.locator('[data-ilot-bouton="chants"]').click();
    const panneau = page.locator('[data-panneau-musiciens="panneau-chants"]');
    await expect(panneau).toBeVisible();
    await expect(page.locator('[data-ilot-bouton="chants"]')).toHaveAttribute("aria-expanded", "true");
    const boite = (await panneau.boundingBox())!;
    const v = page.viewportSize()!;
    expect(boite.width).toBeLessThanOrEqual(Math.min(323, v.width - 48) + 1);
    if (epingle(info.project.name)) {
      await expect(page.locator("[data-voile-panneau]")).toHaveCount(0);
      await expect(page.locator("[data-performance-mode]")).toHaveCSS("left", "323px");
      await expect(page.locator('[data-ilot-bouton="sections"]')).toHaveCount(0);
    } else {
      await expect(page.locator("[data-voile-panneau]")).toBeVisible();
    }
    await expect(panneau.locator("[data-chant]").first()).toBeVisible();
    await expect(panneau.locator("[data-index-chants] button").first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`chants-${info.project.name}.png`) });
    // Fermer : le voile (tiroir) ou Échap.
    // Épinglé, Échap le ferme aussi, sans quitter le lecteur (l'app n'a pas d'écran derrière).
    if (epingle(info.project.name)) await page.keyboard.press("Escape");
    else await page.locator("[data-voile-panneau]").click({ position: { x: v.width - 10, y: v.height / 2 } });
    await expect(panneau).toHaveCount(0);
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`/musiciens/setlists/${SETLIST_ID}`));
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
  });

  test("filtres : Tous, Récents, Auteurs, Thèmes, Langue, Tonalité ; fiche (i)", async ({ page }) => {
    await ouvrir(page);
    await page.locator('[data-ilot-bouton="chants"]').click();
    const panneau = page.locator('[data-panneau-musiciens="panneau-chants"]');
    // Récents : le chant ouvert y est.
    await panneau.locator('[data-filtre="recents"]').click();
    await expect(panneau.locator('[data-chant="a-jamais-tu-es-saint"]')).toBeVisible();
    // Langue › 中文 : seulement des chants chinois.
    await panneau.locator('[data-filtre="langue"]').click();
    await panneau.locator('[data-groupe="zh"]').click();
    await expect(panneau.locator('[data-chant="一切歌颂赞美"]')).toBeVisible();
    await expect(panneau.locator('[data-chant="a-jamais-tu-es-saint"]')).toHaveCount(0);
    // Tonalité, Auteurs, Thèmes : des groupes.
    for (const f of ["tonalite", "auteurs", "themes"]) {
      await panneau.locator(`[data-filtre="${f}"]`).click();
      await expect(panneau.locator("[data-groupe]").first()).toBeVisible();
    }
    // Tous : des lettres seulement dans l'index, un chant chinois sous la lettre de son pinyin (一切歌颂赞美 : yī qiè…),
    // parmi les titres français (Timothée, 16/12/2026) ; (i) ouvre la fiche.
    await panneau.locator('[data-filtre="tous"]').click();
    await expect(panneau.locator('[data-index-lettre="A"]')).toBeVisible();
    await expect(panneau.locator("[data-index-lettre]").last()).toHaveText("Z");
    expect((await panneau.locator("[data-index-lettre]").allTextContents()).filter((l) => !/^[A-Z#]$/.test(l))).toEqual([]);
    await expect(panneau.locator('[data-groupe-lettre="Y"] [data-chant="一切歌颂赞美"]')).toHaveCount(1);
    const groupes = await panneau.locator("[data-groupe-lettre]").evaluateAll((g) => g.map((x) => x.getAttribute("data-groupe-lettre")));
    expect(groupes).toEqual([...groupes].sort());
    await panneau.locator('[data-chant="a-jamais-tu-es-saint"] [data-chant-info]').click();
    await expect(panneau.locator("[data-fiche-chant]")).toContainText("Chris Tomlin");
  });

  test("toucher un chant le joue seul (D12), l'adresse change et l'îlot montre son auteur", async ({ page }, info) => {
    await ouvrir(page);
    await page.locator('[data-ilot-bouton="chants"]').click();
    const panneau = page.locator('[data-panneau-musiciens="panneau-chants"]');
    await panneau.locator('[data-index-lettre="L"]').click().catch(() => {});
    await panneau.locator('[data-chant="a-la-croix"] > button').first().click();
    await expect(page).toHaveURL(/\/musiciens\/chants\/a-la-croix/, { timeout: 30_000 });
    await attendreLecteur(page);
    if (epingle(info.project.name)) await expect(panneau).toBeVisible();
    else await expect(panneau).toHaveCount(0);
    await montrerIlots(page);
    await expect(page.locator("[data-ilot-titre]")).toContainText("À la croix");
    if (info.project.name !== "telephone") await expect(page.locator("[data-ilot-ligne2]")).toContainText("Hillsong");
    // L'app rouvre ensuite sur ce chant (D13).
    expect(await page.evaluate(() => localStorage.getItem("musiciens-dernier"))).toContain("a-la-croix");
  });
  // § 8 n° 7 : sur un iPhone couché, le panneau passait sous l'encoche. Il s'élargit de la zone sûre de son bord et la
  // laisse libre. La zone sûre n'existe pas dans le navigateur de test : elle est posée sur le panneau (`--sal`, `--sar`).
  test("téléphone couché : les panneaux de gauche et de droite laissent libre la zone sûre de leur bord", async ({ page }, info) => {
    test.skip(info.project.name !== "telephone", "propre au téléphone");
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: v.height, height: v.width });
    await ouvrir(page);
    for (const [bouton, id, variable, cote, largeur] of [["chants", "panneau-chants", "--sal", "gauche", 323], ["outils", "panneau-outils", "--sar", "droite", 280]] as const) {
      await montrerIlots(page);
      await page.locator(`[data-ilot-bouton="${bouton}"]`).click();
      const panneau = page.locator(`[data-panneau-musiciens="${id}"]`);
      await expect(panneau).toBeVisible();
      const avant = (await panneau.boundingBox())!;
      expect(Math.round(avant.width)).toBe(largeur);
      await panneau.evaluate((el, nom) => (el as HTMLElement).style.setProperty(nom, "59px"), variable);
      const apres = (await panneau.boundingBox())!;
      expect(Math.round(apres.width)).toBe(largeur + 59);
      const titre = (await panneau.locator("h2").boundingBox())!;
      const fermer = (await panneau.getByRole("button", { name: "Fermer" }).first().boundingBox())!;
      if (cote === "gauche") expect(titre.x).toBeGreaterThanOrEqual(apres.x + 59 + 12);
      else expect(fermer.x + fermer.width).toBeLessThanOrEqual(apres.x + apres.width - 59 - 8);
      await page.keyboard.press("Escape");
      await expect(panneau).toHaveCount(0);
    }
  });
  // § 8, groupe 5 et famille 10 : sur un iPhone couché les repères de l'index s'écrasaient ; glisser dessus ne faisait rien.
  test("index des chants : couché, les repères ne se chevauchent pas ; on le balaye du doigt", async ({ page }, info) => {
    test.skip(info.project.name !== "telephone", "propre au téléphone");
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: v.height, height: v.width });
    await ouvrir(page);
    await page.locator('[data-ilot-bouton="chants"]').click();
    const panneau = page.locator('[data-panneau-musiciens="panneau-chants"]');
    const reperes = panneau.locator("[data-index-chants] button");
    await expect(reperes.first()).toBeVisible();
    const boites = await reperes.evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { haut: r.top, bas: r.bottom, texte: b.textContent }; }));
    expect(boites.length).toBeGreaterThanOrEqual(8);
    expect(boites.length).toBeLessThan(34);
    for (let i = 1; i < boites.length; i++) expect(boites[i].haut, `« ${boites[i].texte} » sous « ${boites[i - 1].texte} »`).toBeGreaterThanOrEqual(boites[i - 1].bas - 0.5);
    for (const b of boites) expect(b.bas - b.haut).toBeGreaterThanOrEqual(13);
    expect(boites[0].texte).toBe("A");
    // Balayer : le doigt posé sur un repère puis glissé vers le bas fait défiler la liste.
    // L'élément qui défile : le premier ancêtre des groupes de lettres plus haut que sa fenêtre.
    const liste = panneau.locator("[data-liste-chants]");
    // La liste entière est montée après l'animation d'entrée du panneau.
    await expect.poll(() => panneau.locator("[data-groupe-lettre]").count()).toBeGreaterThan(20);
    const milieu = Math.floor(boites.length / 2);
    const x = (await reperes.first().boundingBox())!.x + 6;
    await page.mouse.move(x, boites[1].haut + 3);
    await page.mouse.down();
    const depart = await liste.evaluate((l) => l.scrollTop);
    await page.mouse.move(x, boites[milieu].haut + 3, { steps: 6 });
    await page.mouse.up();
    expect(await liste.evaluate((l) => l.scrollTop)).toBeGreaterThan(depart + 200);
  });
});

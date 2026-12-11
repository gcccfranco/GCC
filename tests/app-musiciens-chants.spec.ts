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
    // Tous : la lettre et le caractère chinois dans l'index ; (i) ouvre la fiche.
    await panneau.locator('[data-filtre="tous"]').click();
    await expect(panneau.locator('[data-index-lettre="A"]')).toBeVisible();
    await expect(panneau.locator("[data-index-lettre]").last()).toHaveText(/[一-鿿#]/);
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
});

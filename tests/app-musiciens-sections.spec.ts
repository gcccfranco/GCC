import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T6 (docs/spec-app-musiciens.md, D9) : menu du chant, panneau Sections, Rechercher. Spec d'agencement
// (cinq projets). Noms fictifs.

const ID = "setlist-sections-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-sections", email: "sections@example.com", firstName: "Bérénice", lastName: "T.", planningName: "Bérénice T.", ...musicien("piano") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des sections", leader: "Présidence", category: "Culte Francophone", date: "2099-05-02", language: "mixed", notes: "",
    ownerId: MUSICIEN.uid, isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const ouvrir = (page: Page, adresse = `/musiciens/setlists/${ID}?chant=1`) => ouvrirApp(page, MUSICIEN, docs, adresse);
const menu = (page: Page) => page.locator('[data-popover-ilot="menu-chant"]');
const sections = (page: Page) => page.locator('[data-panneau-musiciens="panneau-sections"]');

async function ouvrirMenu(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="menuChant"]').click();
  await expect(menu(page)).toBeVisible();
}

/** Le bouton Sections, ou l'entrée « Sections » du menu du chant là où le bouton quitte la barre (D9). */
async function ouvrirSections(page: Page) {
  await montrerIlots(page);
  const bouton = page.locator('[data-ilot-bouton="sections"]');
  if (await bouton.count()) await bouton.click();
  else {
    await ouvrirMenu(page);
    await menu(page).locator('[data-entree="sections"]').click();
  }
  await expect(sections(page)).toBeVisible();
}

test.describe("app Musiciens : menu du chant, Sections, Rechercher", () => {
  // D2 (docs/spec-corrections-app-installee.md) : seul le petit chevron ouvrait le menu.
  test("toucher le nom du chant ouvre son menu", async ({ page }) => {
    await ouvrir(page);
    await montrerIlots(page);
    await page.locator("[data-ilot-titre]").click();
    await expect(menu(page)).toBeVisible();
    await page.locator("[data-ilot-titre]").click({ force: true });
    await expect(menu(page)).toHaveCount(0);
  });

  test("Sections : structure en couleurs, un toucher saute à la section ; onglet Setlist, le sommaire", async ({ page }, info) => {
    await ouvrir(page);
    await ouvrirSections(page);
    const lignes = sections(page).locator("[data-section]");
    expect(await lignes.count()).toBeGreaterThan(3);
    // Chaque ligne porte la pastille de la couleur de sa section.
    const fond = await sections(page).locator("[data-pastille]").first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(fond).not.toBe("rgba(0, 0, 0, 0)");
    await page.screenshot({ path: test.info().outputPath(`sections-${info.project.name}.png`) });
    // La section en cours est la première de la page affichée : après le saut, elle est sur la page de la dernière.
    const pageDerniere = (await lignes.last().textContent())!.match(/p\. ?\d+/)![0];
    await lignes.last().click();
    // Le tiroir se referme (en glissant) ; épinglé, le panneau reste.
    if (!["ordinateur", "ordinateur-1440", "tablette-paysage"].includes(info.project.name)) {
      await expect(sections(page)).toHaveCount(0);
      await ouvrirSections(page);
    }
    await expect(sections(page).locator('[data-section][aria-current="true"]')).toContainText(pageDerniere);
    // Setlist : les deux chants ; le second saute au chant chinois.
    await sections(page).locator('[data-onglet-sections="setlist"]').click();
    await expect(sections(page).locator("[data-sommaire]")).toHaveCount(2);
    await sections(page).locator("[data-sommaire]").last().click();
    await montrerIlots(page);
    await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  });

  test("Marquer la page : le repère paraît dans Sections › Repères, puis se retire", async ({ page }) => {
    await ouvrir(page);
    await ouvrirMenu(page);
    await menu(page).locator('[data-entree="marquer"]').click();
    await expect(menu(page)).toHaveCount(0);
    await ouvrirMenu(page);
    await expect(menu(page).locator('[data-entree="marquer"]')).toContainText(/Retirer/);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("perf-pages-marquees"))).toBe('{"a-jamais-tu-es-saint":[0]}');
    await ouvrirSections(page);
    await sections(page).locator('[data-onglet-sections="reperes"]').click();
    await expect(sections(page).locator('[data-repere="0"]')).toBeVisible();
    await sections(page).locator("[data-retirer-repere]").click();
    await expect(sections(page).locator("[data-repere]")).toHaveCount(0);
  });

  test("Tonalité et capo : la fenêtre de l'armure, en sombre, dans le menu ; la tonalité choisie s'affiche", async ({ page }, info) => {
    await ouvrir(page);
    await ouvrirMenu(page);
    await expect(menu(page).locator('[data-entree="tonalite"]')).toContainText("C#");
    await menu(page).locator('[data-entree="tonalite"]').click();
    const vue = menu(page).locator('[data-sous-vue="tonalite"]');
    await expect(vue.getByRole("radio").first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`tonalite-${info.project.name}.png`) });
    await vue.getByRole("radio", { name: /^D(?![♭♯#b])/ }).first().click();
    await vue.getByRole("button", { name: /Menu du chant/ }).click();
    await expect(menu(page).locator('[data-entree="tonalite"]')).toContainText(/D$/);
  });

  test("Ajouter à la dernière setlist vue (chant joué seul), puis « Ajouter à une setlist… » par le panneau", async ({ page }) => {
    const db = await ouvrir(page);
    // La setlist a été vue : un chant joué seul s'y ajoute d'un toucher.
    await page.goto("/musiciens/chants/a-la-croix/");
    await attendreLecteur(page);
    await ouvrirMenu(page);
    const ajouter = menu(page).locator('[data-entree="ajouter"]');
    await expect(ajouter).toContainText("Culte des sections");
    await ajouter.click();
    await expect(ajouter).toBeDisabled();
    await expect.poll(() => (db.doc(`setlists/${ID}`)?.items as SetlistItem[] | undefined)?.map((i) => i.songSlug)).toEqual(["a-jamais-tu-es-saint", "一切歌颂赞美", "a-la-croix"]);
    // Ajouter à une setlist… : le panneau Setlists ; dans la setlist, le chant y est déjà.
    await menu(page).locator('[data-entree="ajouterAutre"]').click();
    const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]');
    await panneau.locator('[data-dossier="aVenir"]').click();
    await panneau.locator(`[data-setlist="${ID}"]`).click();
    await expect(panneau.locator("[data-ajouter-ici]")).toBeDisabled();
  });

  test("Afficher dans les chants : le panneau Chants s'ouvre sur le chant, en vue", async ({ page }) => {
    await ouvrir(page);
    await ouvrirMenu(page);
    await menu(page).locator('[data-entree="afficher"]').click();
    const ligne = page.locator('[data-panneau-musiciens="panneau-chants"] [data-chant="a-jamais-tu-es-saint"] button').first();
    await expect(ligne).toHaveAttribute("aria-current", "true");
    await expect(ligne).toBeInViewport();
  });

  test("Rechercher : récents puis tous ; une requête cherche dans ce chant puis les chants (FR et 中文)", async ({ page }, info) => {
    await ouvrir(page);
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="rechercher"]').click();
    const pop = page.locator('[data-popover-ilot="rechercher"]');
    await expect(pop.locator('[data-groupe-recherche="recents"] [data-resultat-chant="a-jamais-tu-es-saint"]')).toBeVisible();
    expect(await pop.locator('[data-groupe-recherche="chants"] [data-resultat-chant]').count()).toBeGreaterThan(100);
    await expect(pop.locator("[data-champ-recherche]")).toBeFocused();
    // FR : un mot des paroles (« prosternées ») trouve sa section, sans tenir compte des accents.
    await pop.locator("[data-champ-recherche]").fill("prosternees");
    await expect(pop.locator('[data-groupe-recherche="ceChant"] [data-resultat-section]')).toHaveCount(1);
    await page.screenshot({ path: test.info().outputPath(`rechercher-${info.project.name}.png`) });
    // Sans espaces ni apostrophes, le chant ouvert se trouve encore dans « Ce chant ».
    await pop.locator("[data-champ-recherche]").fill("royaumesetdignites");
    await expect(pop.locator('[data-groupe-recherche="ceChant"] [data-resultat-section]').first()).toBeVisible();
    // Une phrase des paroles d'un autre chant (docs/spec-recherche-paroles.md) ; le chant ouvert n'y est pas répété.
    await expect(pop.locator('[data-groupe-recherche="paroles"] [data-resultat-chant="a-jamais-tu-es-saint"]')).toHaveCount(0);
    await pop.locator("[data-champ-recherche]").fill("avant que tu me formes");
    await expect(pop.locator('[data-groupe-recherche="paroles"] [data-resultat-chant="abba-pere"] strong')).toHaveText(/avant que tu me formes/i);
    // 中文 : par les caractères, puis par le pinyin.
    await pop.locator("[data-champ-recherche]").fill("一切");
    await expect(pop.locator('[data-resultat-chant="一切歌颂赞美"]')).toBeVisible();
    await expect(pop.locator('[data-groupe-recherche="ceChant"]')).toHaveCount(0);
    await pop.locator("[data-champ-recherche]").fill("yi qie");
    await expect(pop.locator('[data-resultat-chant="一切歌颂赞美"]')).toBeVisible();
    // Un chant touché se joue seul (D12).
    await pop.locator('[data-resultat-chant="一切歌颂赞美"]').click();
    await expect(page).toHaveURL(/\/musiciens\/chants\//);
    await attendreLecteur(page);
    await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  });

  test("Ma version : la feuille de ma structure s'ouvre par-dessus le lecteur", async ({ page }) => {
    await ouvrir(page);
    await ouvrirMenu(page);
    await menu(page).locator('[data-entree="maVersion"]').click();
    // Pas le menu du chant, qui finit de se fermer.
    const feuille = page.locator("[role=dialog]:not([data-popover-ilot])").filter({ hasText: /Sections/ }).last();
    await expect(feuille).toBeVisible();
    // Relu jusqu'à ce que la feuille, qui glisse, soit posée.
    await expect.poll(async () => {
      const b = (await feuille.boundingBox())!;
      return page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[role=dialog]"), [b.x + b.width / 2, b.y + 20]);
    }).toBe(true);
  });
  // § 8, groupe 5 : la tonalité personnelle part sur le compte (D19), la fenêtre disait « sur cet appareil ».
  test("Tonalité et capo : « Pour moi, sur mon compte »", async ({ page }) => {
    await ouvrir(page);
    await ouvrirMenu(page);
    await menu(page).locator('[data-entree="tonalite"]').click();
    const vue = menu(page).locator('[data-sous-vue="tonalite"]');
    await expect(vue.getByText("Pour moi, sur mon compte")).toBeVisible();
    await expect(vue.getByText("Pour moi, sur cet appareil")).toHaveCount(0);
  });
});

import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { signInAs, type FakeProfile, remplit } from "./helpers/fakeSession";
import { lirePdf } from "./helpers/pdf";

// Lot 17, tranche G6 « Campus » (Timothée, 19/09/2026 : « pouvoir modifier
// tous les plannings sur le site ») : les cartes Louange / Entraînement
// restent la lecture ; un volet « Grille » montre les deux grilles, matin puis
// soir, treize cases par séance, la répétition en texte libre.

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");

/** Onglet Campus_Louange : date JJ/MM/AAAA, moment, présidence, deux choristes,
 *  piano, guitare, batterie, sono, PPT, quatre chants, répétition. */
const CAMPUS = csv([
  ["DATE", "MOMENT", "PRESIDENT", "CHORISTE", "CHORISTE", "PIANO", "GUITARE", "BATTERIE", "SONO", "PPT", "CHANT 1", "CHANT 2", "CHANT 3", "CHANT 4", "REPETITION"],
  ["20/09/2026", "Matin", "Paul W.", "Alice Q.", "Inès L.", "Timothée C.", "Éloïse M.", "Yiyi C.", "Anyi Y.", "Denis F.", "Béni soit Ton Nom", "Abba Père", "", "", "17/09/2026 19:00 Grande salle"],
  ["20/09/2026", "Soir", "Jonathan Z.", "Daniela W.", "", "Jo M.", "Christelle C.", "Stéphane Z.", "Lorenzo S.", "Karémy X.", "À jamais Tu es saint", "", "", "", ""],
  ["27/09/2026", "Matin", "Viviane H.", "Oriane H.", "Olivier T.", "Eva C.", "Éloïse M.", "Chloé W.", "Anyi Y.", "Denis F.", "Amour extravagant", "", "", "", ""],
]);

const MEMBRE: FakeProfile = { uid: "uid-membre", email: "membre@example.com", planningName: "Inès L." };
const RESPONSABLE: FakeProfile = {
  uid: "uid-resp", email: "resp@example.com", firstName: "Christelle", lastName: "Zhang", planningName: "Christelle Z.",
  ...remplit("campusMatin"),
};

async function open(page: Page, who: FakeProfile, to: string) {
  await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Campus_Louange" ? CAMPUS : "" });
  });
  return signInAs(page, who, {}, to);
}

const grille = (page: Page, key: "campusMatin" | "campusSoir") => page.locator(`[data-grille="${key}"]`);
const laCase = (page: Page, key: "campusMatin" | "campusSoir", date: string, colonne: string) =>
  grille(page, key).locator(`[data-case="${date}|${colonne}"]`).filter({ visible: true });

test("le volet Grille : matin puis soir, treize colonnes, la répétition en texte", async ({ page }) => {
  await open(page, MEMBRE, "/planning/campus");
  await page.getByRole("tab", { name: "Grille", exact: true }).click();
  await expect(grille(page, "campusMatin").getByRole("heading", { name: "Matin" })).toBeVisible();
  await expect(grille(page, "campusSoir").getByRole("heading", { name: "Soir" })).toBeVisible();
  await expect(laCase(page, "campusMatin", "2026-09-20", "chant1")).toContainText("Béni soit Ton Nom");
  await expect(laCase(page, "campusMatin", "2026-09-20", "repetition")).toContainText("17/09/2026 19:00 Grande salle");
  await expect(laCase(page, "campusSoir", "2026-09-20", "presidence")).toContainText("Jonathan Z.");
  await expect(page.getByRole("button", { name: "Modifier" })).toHaveCount(0);
});

test("le référent Louange remplit le matin et le soir (lot AO : plus de droit par séance) : une case s'écrit, et les cartes suivent", async ({ page }) => {
  const db = await open(page, RESPONSABLE, "/back-office/planning/campus");
  await page.getByRole("tab", { name: "Grille", exact: true }).click();
  // Lot U6, B2 : au Back-Office, la grille s'ouvre en modification. Lot AO : le référent Louange remplit les
  // deux séances du Campus (l'organigramme ne distingue plus matin et soir).
  await expect(grille(page, "campusMatin").locator("[data-case]").getByRole("button").first()).toBeVisible();
  await expect(grille(page, "campusSoir").locator("[data-case]").getByRole("button").first()).toBeVisible();
  await laCase(page, "campusMatin", "2026-09-20", "piano").getByRole("button").click();
  // P9 (lot U2) : « Choisir », puis un nom écrit à la main.
  await page.getByRole("button", { name: "Écrire un nom sans compte…" }).click();
  const champ = page.getByRole("textbox", { name: "Piano", exact: true });
  await champ.fill("Esther C.");
  await champ.press("Enter");
  await expect(laCase(page, "campusMatin", "2026-09-20", "piano")).toContainText("Esther C.");
  // La case affiche la valeur avant que l'écriture ne parte : on attend « Enregistré ».
  await expect(page.getByText("Enregistré")).toBeVisible();

  const doc = db.doc("plannings/campusMatin/dimanches/2026-09-20")!;
  expect(doc.piano).toBe("Esther C.");
  expect(doc.repetition, "les autres cases de la séance sont recopiées, répétition comprise").toBe("17/09/2026 19:00 Grande salle");
  expect(doc.chant1).toBe("Béni soit Ton Nom");
  expect(db.doc("plannings/campusSoir/dimanches/2026-09-20")).toBeUndefined();

  // Les cartes de lecture reflètent la grille.
  // Sur ordinateur la navbar a aussi un bouton « Louange » : on vise le volet, voisin de « Grille ».
  await page.getByRole("tab", { name: "Grille", exact: true }).locator("..").getByRole("tab", { name: "Louange", exact: true }).click();
  await expect(page.getByText(/Piano: Esther C\./)).toBeVisible();
});

// Lot U2, P7 : « Exporter (modèle du Sheet) » remplace le CSV et l'ancien PDF du
// lot 17 (question 6) ; l'onglet Campus_Louange mêle matin et soir, dans l'ordre des dates.
test("« Exporter (modèle du Sheet) » depuis la grille du matin : une page, matin et soir mêlés", async ({ page }) => {
  await open(page, RESPONSABLE, "/back-office/planning/campus");
  await page.getByRole("tab", { name: "Grille", exact: true }).click();
  // Agencement v18 (B6) : « Exporter » est un outil de l'en-tête, un seul pour la page.
  const enTete = page.locator("header[data-entete-page]");
  await expect(enTete.getByRole("button", { name: /Exporter/ }), "un seul export, celui du matin").toHaveCount(1);
  await enTete.getByRole("button", { name: "Exporter (modèle du Sheet)" }).click();
  const fenetre = page.getByRole("dialog", { name: "Exporter" });
  await expect(fenetre.getByRole("radio")).toHaveText(["Toute l'année · Campus matin"]);
  await fenetre.getByRole("radio", { name: "Toute l'année · Campus matin" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 120_000 }),
    fenetre.getByRole("button", { name: "PDF", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Campus_Louange_2026.pdf");
  await download.saveAs(test.info().outputPath(download.suggestedFilename())); // à ouvrir à l'œil
  const pdf = lirePdf(readFileSync(await download.path()));
  expect(pdf.pages).toHaveLength(1);
  expect(pdf.pages[0].largeur, "paysage").toBeGreaterThan(pdf.pages[0].hauteur);
  // Une case trop longue passe à la ligne : on lit le texte de la page d'un seul tenant, sans les espaces.
  const serre = (x: string) => x.replace(/\s+/g, "");
  const texte = serre(pdf.pages[0].lignes.join(""));
  for (const attendu of ["CAMPUS 2026", "20 — 27 Septembre 2026", "DATE SEANCE", "Paul W.", "Jonathan Z.", "Béni soit Ton Nom", "Amour extravagant", "17/09/2026 19:00 Grande salle"]) {
    expect(texte, attendu).toContain(serre(attendu));
  }
  expect(texte.indexOf("PaulW."), "le matin du 20/09 avant le soir").toBeLessThan(texte.indexOf("JonathanZ."));
  expect(texte.indexOf("JonathanZ."), "le soir du 20/09 avant le 27/09").toBeLessThan(texte.indexOf("VivianeH."));
});

test("un membre n'exporte pas le Campus", async ({ page }) => {
  await open(page, MEMBRE, "/planning/campus");
  await page.getByRole("tab", { name: "Grille", exact: true }).click();
  await expect(grille(page, "campusMatin").getByRole("heading", { name: "Matin" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
});

test("en 中文 : le volet et les colonnes des chants sont traduits", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await open(page, MEMBRE, "/planning/campus");
  await page.getByRole("tab", { name: "表格", exact: true }).click();
  await expect(page.getByText("诗歌 1").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("排练").filter({ visible: true }).first()).toBeVisible();
});

// ─── corrections du design, plannings-5 et plannings-6 : l'en-tête des cartes, « Chants à venir » ───────────

/** Deux séances fictives : le 20/09 sans aucun chant, le 27/09 avec un chant. */
const CAMPUS_CARTES = csv([
  ["DATE", "MOMENT", "PRESIDENT", "CHORISTE", "CHORISTE", "PIANO", "GUITARE", "BATTERIE", "SONO", "PPT", "CHANT 1", "CHANT 2", "CHANT 3", "CHANT 4", "REPETITION"],
  ["20/09/2026", "Matin", "Président X.", "Choriste Y.", "", "Pianiste Z.", "", "", "", "", "", "", "", "", ""],
  ["27/09/2026", "Matin", "Président W.", "Choriste V.", "", "Pianiste U.", "", "", "", "", "Chant fictif", "", "", "", ""],
]);

async function ouvrirCartes(page: Page, quand: string) {
  await page.clock.setFixedTime(new Date(quand));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Campus_Louange" ? CAMPUS_CARTES : "" });
  });
  await signInAs(page, MEMBRE, {}, "/planning/campus");
  await expect(page.getByTestId("campus-cartes")).toBeVisible();
}
const enTeteDeCarte = (page: Page, n: number) => page.getByTestId("campus-cartes").locator("> div").nth(n).locator("> div").first().locator("> div").first();
const alpha = (css: string) => {
  const m = css.match(/rgba?\(([^)]+)\)/);
  const v = m ? m[1].split(/[ ,/]+/).filter(Boolean) : [];
  return v.length > 3 ? Number(v[3]) : 1;
};

test("plannings-5 : l'en-tête d'une carte est teinté (pas plein), la date porte le jour de la semaine", async ({ page }) => {
  await ouvrirCartes(page, "2026-09-18T10:00:00");
  const entete = enTeteDeCarte(page, 0);
  await expect(entete).toContainText("Dim. 20/9");
  const fond = await entete.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(alpha(fond), "teinte légère, plus de barre pleine").toBeLessThan(0.2);
  await expect(entete).not.toContainText("Aujourd'hui");
  const intertitre = page.getByTestId("campus-cartes").getByText("Chants", { exact: true }).first();
  expect(await intertitre.evaluate((el) => getComputedStyle(el).textTransform), "intertitre en casse normale").toBe("none");
});

test("plannings-5 : le jour du camp, la carte du jour a le filet bleu et le badge « Aujourd'hui », pas les autres", async ({ page }) => {
  await ouvrirCartes(page, "2026-09-20T10:00:00");
  await expect(enTeteDeCarte(page, 0)).toContainText("Aujourd'hui");
  await expect(enTeteDeCarte(page, 1)).not.toContainText("Aujourd'hui");
  const bordure = (n: number) => page.getByTestId("campus-cartes").locator("> div").nth(n).locator("> div").first().evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await bordure(0), "le bleu Campus (PLANNING_COLORS.campus)").toBe("rgb(36, 113, 163)");
  expect(await bordure(1)).not.toBe("rgb(36, 113, 163)");
});

test("plannings-6 : une séance sans chant dit « Chants à venir » sur une ligne, une séance avec chant montre la liste", async ({ page }) => {
  await ouvrirCartes(page, "2026-09-18T10:00:00");
  const sans = page.getByTestId("campus-cartes").locator("> div").nth(0);
  await expect(sans.getByText("Chants à venir", { exact: true })).toBeVisible();
  await expect(sans.getByText("Chant 1")).toHaveCount(0);
  const avec = page.getByTestId("campus-cartes").locator("> div").nth(1);
  await expect(avec.getByText("Chant fictif", { exact: true })).toBeVisible();
  await expect(avec.getByText("Chants à venir")).toHaveCount(0);
  await expect(avec.getByText("Chants", { exact: true })).toBeVisible();
});

test("plannings-6 en 中文 : « 诗歌待定 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirCartes(page, "2026-09-18T10:00:00");
  await expect(page.getByTestId("campus-cartes").locator("> div").nth(0)).toContainText("诗歌待定");
  await expect(enTeteDeCarte(page, 0)).toContainText("9/20 周日");
});

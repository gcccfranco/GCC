import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Lot AY, E3 (docs/spec-navigation-2.md § 8 E3) : Mes dates. Une liste en une colonne ; une ligne ouvre la feuille de
// la date (équipe, puis « Ouvrir la setlist » ou « Voir dans le planning ») ; `/mes-services/[date]` ouvre la liste,
// feuille de la date ouverte ; plus de page de service. La page d'une setlist gagne l'équipe. Noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const ENTETE = ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"];
const culte = (date: string, pres: string) => [date, pres, "Noé T.", "Ombeline V.", "Ruth K.", "Samuel K.", "Tancrède D.", "Marc A.", "Rémi K.", "Gwenola W.", "Jun L.", "", ""];
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([ENTETE, culte("04/10", "Léa M."), culte("11/10", "Hugo L."), culte("18/10", "Léa M.")]),
  Paix_T4: csv([["DATE", "Présidence", "Musiciens", "Orateur"], ["11/10", "Clara B.", "Ruth K.", "Orateur Z."]]),
};
const RUTH: FakeProfile = { uid: "uid-ruth", email: "ruth@example.com", planningName: "Ruth K.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const item = (songSlug: string, position: number) => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false,
  structureOverride: null, sectionNotes: {}, notes: "",
});
const DOCS = {
  "setlists/sl-1": {
    title: "Culte du 4 octobre", leader: "Léa M.", category: "Culte Francophone", date: "2026-10-04",
    language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false, items: [item("hosanna", 1), item("abba-pere", 2)],
  },
};

async function ouvrir(page: Page, adresse: string) {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[new URL(route.request().url()).searchParams.get("sheet") ?? ""] ?? "" }));
  await signInAs(page, RUTH, DOCS, adresse);
}

const feuille = (page: Page) => page.getByTestId("feuille-date");

test("une liste : toutes mes dates, retour vers l'Accueil, aucune feuille ouverte", async ({ page }) => {
  await ouvrir(page, "/mes-services");
  await expect(page.getByRole("heading", { level: 1, name: "Mes dates" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Accueil/ }).first()).toBeVisible();
  // 4 culte, 11 culte + Paix, 18 culte.
  await expect(page.getByText("4 à venir")).toBeVisible();
  await expect(feuille(page)).toHaveCount(0);
  await expect(page.locator('[data-volet="detail"]')).toHaveCount(0);
});

// D2 (docs/spec-corrections-app-installee.md) : venue du Profil, la page disait « ‹ Accueil ».
test("venue du Profil, Mes dates y ramène, même après avoir ouvert une date", async ({ page }) => {
  await ouvrir(page, "/moi");
  await page.getByRole("region", { name: "Mon église" }).getByRole("link", { name: /Mes dates/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mes dates" })).toBeVisible();
  const retour = page.getByRole("link", { name: "Profil", exact: true }).filter({ visible: true }).first();
  await expect(retour).toHaveAttribute("href", /^\/moi\/?$/);
  await page.getByRole("link", { name: /4 oct/i }).filter({ visible: true }).first().click();
  await expect(feuille(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(feuille(page)).toHaveCount(0);
  await retour.click();
  await expect(page.getByRole("heading", { level: 1, name: "Profil" })).toBeVisible();
});

test("une ligne ouvre la feuille : l'équipe puis « Ouvrir la setlist » ; fermer revient à la liste", async ({ page }) => {
  await ouvrir(page, "/mes-services");
  await page.getByRole("link", { name: /4 oct/i }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/mes-services\/2026-10-04/);
  await expect(feuille(page)).toBeVisible();
  await expect(feuille(page)).toContainText("Culte Franco");
  await expect(feuille(page)).toContainText("Léa M.");
  await expect(feuille(page).getByRole("link", { name: "Ouvrir la setlist" })).toHaveAttribute("href", /^\/setlists\/sl-1\/?$/);
  await feuille(page).getByRole("button", { name: "Fermer" }).click();
  await expect(page).toHaveURL(/\/mes-services\/?$/);
  await expect(feuille(page)).toHaveCount(0);
});

test("un lien /mes-services/2026-10-11 ouvre la feuille du 11 ; sans setlist, « Voir dans le planning »", async ({ page }) => {
  await ouvrir(page, "/mes-services/2026-10-11?service=Groupe%20Paix");
  await expect(feuille(page)).toBeVisible();
  await expect(feuille(page)).toContainText("Clara B.");
  await expect(feuille(page).getByRole("link", { name: "Voir dans le planning" })).toHaveAttribute("href", /^\/planning\/groupes\/?\?groupe=paix&date=2026-10-11$/); // la date demandée (C9)
  // La liste est derrière, pas une page de service.
  await expect(page.locator("h1", { hasText: "Mes dates" })).toBeAttached();
  // L'adresse avec sa barre finale, telle que l'envoient les notifications.
  await page.goto("/mes-services/2026-10-04/");
  await expect(feuille(page)).toContainText("Léa M.");
});

test("la page d'une setlist, à la largeur d'un téléphone, montre l'équipe du service sous les chants", async ({ page }) => {
  // En deux volets (dès 900 px), l'équipe est dans l'aperçu de la liste (`ApercuSetlist`) ; ici, un volet.
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page, "/setlists/sl-1");
  await expect(page.getByText("Léa M.").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Ruth K.").filter({ visible: true }).first()).toBeVisible();
});

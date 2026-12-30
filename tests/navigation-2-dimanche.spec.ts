import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { creneauxDuDimanche, enModeDimanche, momentDuDimanche, tempsDeGroupeDe, type LigneDimanche } from "../src/lib/accueil/dimanche";

// Lot AY, D1 (docs/spec-navigation-2.md § 5, § 8 D1) : le mode dimanche de l'Accueil, le dimanche de 8:00 à 17:00.
// Horloge simulée (dimanche 13 décembre 2026), Sheets simulés, noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const ORDINAIRE: Record<string, string> = {
  Franco_Louange: csv([["13/12", "Odile T.", "Basile N.", "", "Léandre V.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""]]),
  Paix_T4: csv([["DATE", "Présidence", "Musiciens", "Orateur"], ["13/12", "Clara B.", "Ysé D.", "Orateur Z."]]),
  "Fidélité_T4": csv([["13/12", "Aurèle P.", "Basile N.", "Orateur Y.", ""]]),
};
const INTERGROUPE = { ...ORDINAIRE, Intergroupe: csv([["13/12", "Odile T.", "Basile N.", "", "", "Ilian M.", "", "", "", "", "", ""]]) };
const INTERFRANCO = { ...ORDINAIRE, Interfranco: csv([["13/12", "Odile T.", "Basile N.", "", "Ilian M.", "", "", "", "", "", ""]]) };

const profil = (uid: string, nom: string, groupe: string): FakeProfile => ({
  uid, email: `${uid}@example.com`, firstName: nom.split(" ")[0], lastName: nom.split(" ")[1], planningName: nom, groupe,
});

async function ouvrir(page: Page, heure: string, p: FakeProfile, feuilles: Record<string, string> = ORDINAIRE) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: feuilles[new URL(route.request().url()).searchParams.get("sheet") ?? ""] ?? "" }));
  await page.clock.setFixedTime(new Date(`2026-12-13T${heure}:00`));
  await signInAs(page, p, {}, "/accueil");
}
const maintenant = (page: Page) => page.getByTestId("maintenant");

test.describe("règles, sans navigateur", () => {
  test("de 8:00 à 17:00 le dimanche seulement", () => {
    expect(enModeDimanche(new Date("2026-12-13T07:59:00"))).toBe(false);
    expect(enModeDimanche(new Date("2026-12-13T08:00:00"))).toBe(true);
    expect(enModeDimanche(new Date("2026-12-13T16:59:00"))).toBe(true);
    expect(enModeDimanche(new Date("2026-12-13T17:00:00"))).toBe(false);
    expect(enModeDimanche(new Date("2026-12-12T10:00:00"))).toBe(false);
  });
  test("le temps de groupe : le planning l'emporte, Inter pour tous, Amour et Joie gardent leur groupe", () => {
    const sert = [{ date: "2026-12-13", service: "Groupe Fidélité", roles: ["Présidence"] }];
    expect(tempsDeGroupeDe("2026-12-13", "ordinaire", "paix", [])).toMatchObject({ categorie: "Groupe Paix", salle: "paix", mesRoles: [] });
    expect(tempsDeGroupeDe("2026-12-13", "ordinaire", "paix", sert)).toMatchObject({ categorie: "Groupe Fidélité", salle: "fidelite", mesRoles: ["Présidence"] });
    expect(tempsDeGroupeDe("2026-12-13", "ordinaire", "amour", [])).toMatchObject({ categorie: "Groupe Amour", salle: "amour", avecEquipe: false });
    expect(tempsDeGroupeDe("2026-12-13", "intergroupe", "amour", [])).toMatchObject({ categorie: "Intergroupe", salle: "grande" });
    expect(tempsDeGroupeDe("2026-12-13", "interfranco", "joie", [])).toMatchObject({ categorie: "Groupe Joie", salle: "fidelite", avecEquipe: false });
    // Qui sert à l'Interfranco y est attendu, quel que soit son groupe.
    const piano = [{ date: "2026-12-13", service: "Interfranco", roles: ["Piano"] }];
    expect(tempsDeGroupeDe("2026-12-13", "interfranco", "amour", piano)).toMatchObject({ categorie: "Interfranco", salle: "grande", mesRoles: ["Piano"], avecEquipe: true });
    expect(tempsDeGroupeDe("2026-12-13", "interfranco", "paix", [])).toMatchObject({ categorie: "Interfranco", salle: "grande" });
    expect(tempsDeGroupeDe("2026-12-13", "ordinaire", null, [])).toMatchObject({ categorie: null, salle: null });
  });
  test("Maintenant et Ensuite d'après l'heure", () => {
    const ligne = (cle: LigneDimanche["cle"], mesRoles: string[] = []): LigneDimanche => ({ cle, horaire: cle === "groupes" ? "groupes" : cle as "culte", couleur: "#000", href: "", mesRoles, equipes: [] });
    const creneaux = creneauxDuDimanche([ligne("table"), ligne("culte"), ligne("groupes"), ligne("edd", ["Moniteur"])], tempsDeGroupeDe("2026-12-13", "ordinaire", "paix", []));
    expect(creneaux.map((c) => c.cle)).toEqual(["culte", "groupe", "edd"]);
    expect(momentDuDimanche(creneaux, "10:50").maintenant?.cle).toBe("culte");
    expect(momentDuDimanche(creneaux, "12:30")).toMatchObject({ maintenant: null });
    expect(momentDuDimanche(creneaux, "12:30").ensuite.map((c) => c.cle)).toEqual(["groupe", "edd"]);
  });
});

test("10:50 : le culte en cours, sa progression et mon rôle", async ({ page }) => {
  await ouvrir(page, "10:50", profil("u-leandre", "Léandre V.", "paix"));
  await expect(page.getByTestId("mode-dimanche")).toBeVisible();
  await expect(maintenant(page)).toHaveAttribute("data-cle", "culte");
  await expect(maintenant(page)).toContainText("Culte Franco");
  await expect(maintenant(page)).toContainText("10:30 – 12:00 · Grande salle");
  await expect(maintenant(page).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "22");
  await expect(maintenant(page).getByTestId("ton-role")).toHaveText("Ton rôle : Piano");
  // L'équipe en feuille.
  await maintenant(page).getByRole("button", { name: "L'équipe" }).click();
  await expect(page.getByTestId("feuille-ligne")).toContainText("Odile T.");
  // Plus de « Ton prochain service » ce matin-là : le mode dimanche le remplace.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("prochain-service")).toHaveCount(0);
});

test("13:10, membre de Paix sans rôle : son groupe, sa salle", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-noemie", "Noémie R.", "paix"));
  await expect(maintenant(page)).toHaveAttribute("data-cle", "groupe");
  await expect(maintenant(page)).toContainText("Groupe Paix");
  await expect(maintenant(page)).toContainText("Salle Paix");
  await expect(maintenant(page).getByTestId("ton-role")).toHaveCount(0);
});

test("13:10, membre de Paix qui sert à Fidélité : Fidélité", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-aurele", "Aurèle P.", "paix"));
  await expect(maintenant(page)).toContainText("Groupe Fidélité");
  await expect(maintenant(page)).toContainText("Salle Fidélité");
  await expect(maintenant(page).getByTestId("ton-role")).toBeVisible();
});

test("13:10, groupe Amour : le groupe et la salle, sans équipe", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-ombeline", "Ombeline V.", "amour"));
  await expect(maintenant(page)).toContainText("Groupe Amour");
  await expect(maintenant(page)).toContainText("Salle Amour");
  await expect(maintenant(page).getByRole("button", { name: "L'équipe" })).toHaveCount(0);
});

test("13:10, dimanche Intergroupe : Intergroupe pour tous", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-ombeline", "Ombeline V.", "amour"), INTERGROUPE);
  await expect(maintenant(page)).toContainText("Intergroupe");
  await expect(maintenant(page)).toContainText("Grande salle");
});

test("13:10, dimanche Interfranco, groupe Joie : Joie dans sa salle du jour", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-jun", "Jun L.", "joie"), INTERFRANCO);
  await expect(maintenant(page)).toContainText("Groupe Joie");
  await expect(maintenant(page)).toContainText("Salle Fidélité");
});

test("13:10, compte sans groupe : « Temps de groupe », sans salle", async ({ page }) => {
  await ouvrir(page, "13:10", profil("u-tancrede", "Tancrède D.", ""));
  await expect(maintenant(page)).toContainText("Temps de groupe");
  await expect(maintenant(page)).toContainText("13:00 – 14:30");
  await expect(maintenant(page)).not.toContainText("Salle");
});

test("12:30 : pas de Maintenant, « Ensuite aujourd'hui » en tête", async ({ page }) => {
  await ouvrir(page, "12:30", profil("u-noemie", "Noémie R.", "paix"));
  await expect(page.getByTestId("ensuite")).toBeVisible();
  await expect(maintenant(page)).toHaveCount(0);
  await expect(page.getByTestId("ensuite-ligne").first()).toContainText("Groupe Paix");
  // « Tout le dimanche » suit.
  await expect(page.getByRole("heading", { name: "Tout le dimanche" })).toBeVisible();
});

test("17:05 : retour à l'Accueil de la semaine", async ({ page }) => {
  await ouvrir(page, "17:05", profil("u-leandre", "Léandre V.", "paix"));
  await expect(page.getByTestId("ligne-dimanche").first()).toBeVisible();
  await expect(page.getByTestId("mode-dimanche")).toHaveCount(0);
});

test("l'heure avance sans recharger : au retour de l'app, « Maintenant » passe du culte au groupe", async ({ page }) => {
  await ouvrir(page, "10:50", profil("u-noemie", "Noémie R.", "paix"));
  await expect(maintenant(page)).toHaveAttribute("data-cle", "culte");
  await page.clock.setFixedTime(new Date("2026-12-13T13:10:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(maintenant(page)).toHaveAttribute("data-cle", "groupe");
  // Après 17:00, l'Accueil sort du mode dimanche.
  await page.clock.setFixedTime(new Date("2026-12-13T17:05:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByTestId("mode-dimanche")).toHaveCount(0);
});

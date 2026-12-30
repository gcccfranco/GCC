import { expect, test, type Page, type Route } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, remplit, type FakeProfile } from "./helpers/fakeSession";
import { sansBrouillon, type PlanningData } from "../src/lib/planning/names";
import { abonnerTableau, versionTableau, viderGardesTableau } from "../src/lib/tableauDeBord/gardes";

// Corrections de l'audit, lot 3 (docs/spec-corrections-audit-lot-3.md), Accueil, À faire et cloche : une lecture ratée se
// dit et se refait, elle n'est jamais « rien ». Aucune vraie base, noms inventés.

const LEANDRE: FakeProfile = {
  uid: "u-leandre", email: "leandre.test@example.com", firstName: "Léandre", lastName: "V.", planningName: "Léandre V.",
  dansEquipes: ["louange"], lieuxLouange: ["Culte Francophone"],
};
const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const CULTE = csv([["13/12", "Odile T.", "Basile N.", "", "Léandre V.", "Ilian M.", "", "Corentin H.", "", "Ambroise L.", ""]]);
const DOCS = {
  "setlists/s-culte": {
    title: "Culte du 13", leader: "Odile T.", category: "Culte Francophone", date: "2026-12-13", language: "fr", notes: "", isDraft: false,
    isPrivate: false, ownerId: "uid-autre", createdAt: new Date("2026-12-10T08:00:00Z"), items: [],
  },
  "evenements/e-fete": {
    titre: "Repas de Noël", type: "loisir", pour: "eglise", date: "2026-12-20", heure: "", heureFin: "", dateFin: "", lieu: "", description: "",
    inscriptions: "aucune", inscrits: 0, placesMax: null, organisateurUid: "autre", organisateurNom: "Autre", createdAt: "2026-12-01T08:00:00.000Z",
  },
};

/** `refuse` choisit les lectures qui échouent ; elle se relit à chaque requête. */
async function ouvrir(page: Page, vers: string, refuse: (url: string, corps: string) => boolean, qui = LEANDRE) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (r) =>
    r.fulfill({ status: 200, contentType: "text/csv", body: r.request().url().includes("Franco_Louange") ? CULTE : "" }));
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, qui, DOCS, "/reglages");
  await page.route(/:runQuery/, (r: Route) =>
    refuse(r.request().url(), r.request().postData() ?? "") ? r.fulfill({ status: 503, contentType: "application/json", body: "{}" }) : r.fallback());
  await page.goto(vers);
}

test.describe("Accueil", () => {
  test.use({ baseURL: BASE_URL_NAV2 });

  test("planning illisible : c'est dit, « Réessayer » rend le prochain service", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/accueil", (url) => panne && /plannings\/culte:runQuery/.test(url));
    const carte = page.getByTestId("prochain-erreur");
    await expect(carte).toBeVisible();
    await expect(page.getByTestId("prochain-service")).toHaveCount(0);
    panne = false;
    await carte.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByTestId("prochain-service")).toContainText("Piano · Culte Franco");
  });

  test("setlists illisibles : c'est dit sous le service, « Réessayer » rend le lien", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/accueil", (_, corps) => panne && corps.includes('"collectionId":"setlists"'));
    const carte = page.getByTestId("prochain-service");
    await expect(carte.getByTestId("setlist-illisible")).toBeVisible();
    panne = false;
    await carte.getByRole("button", { name: "Réessayer" }).click();
    await expect(carte.getByRole("link", { name: /Setlist du/ })).toHaveAttribute("href", /setlists\/s-culte/);
    await expect(carte.getByTestId("setlist-illisible")).toHaveCount(0);
  });

  test("évènements illisibles : c'est dit ; de retour au premier plan plus tard, la liste se relit seule", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/accueil", (_, corps) => panne && corps.includes('"collectionId":"evenements"'));
    await expect(page.getByTestId("bientot-erreur")).toBeVisible();
    panne = false;
    await page.clock.setFixedTime(new Date("2026-12-11T10:11:00"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("Repas de Noël")).toBeVisible();
    await expect(page.getByTestId("bientot-erreur")).toHaveCount(0);
  });
});

test.describe("Navigation 2.0 : Table et Mes dates", () => {
  test.use({ baseURL: BASE_URL_NAV2 });

  test("inscriptions au petit déj illisibles : ni « Libre » ni « Je m'inscris », c'est dit et ça se relit", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/accueil", (_, corps) => panne && corps.includes('"collectionId":"petitDej"'));
    await page.locator('[data-testid="ligne-dimanche"][data-cle="table"]').click();
    const feuille = page.getByTestId("feuille-ligne");
    await expect(feuille.getByText("Lecture impossible")).toBeVisible();
    await expect(feuille.getByRole("link", { name: "Je m'inscris" })).toHaveCount(0);
    panne = false;
    await feuille.getByRole("button", { name: "Réessayer" }).click();
    // Le lien s'ouvre sur le dimanche montré.
    await expect(feuille.getByRole("link", { name: "Je m'inscris" })).toHaveAttribute("href", /\/planning\/table\/?\?date=2026-12-13/);
  });

  test("Mes dates : un planning illisible se dit, jamais « aucun service » ; « Réessayer » rend la liste", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/mes-services", (url) => panne && /plannings\/culte:runQuery/.test(url));
    await expect(page.getByRole("alert").filter({ hasText: "Lecture impossible" })).toBeVisible();
    await expect(page.getByText("Aucun service à venir")).toHaveCount(0);
    panne = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByText("Culte Franco").first()).toBeVisible();
    await expect(page.getByText("Lecture impossible")).toHaveCount(0);
  });

  test("Mes dates : des setlists illisibles se disent dans la feuille d'une date", async ({ page }) => {
    let panne = true;
    await ouvrir(page, "/mes-services/2026-12-13", (_, corps) => panne && corps.includes('"collectionId":"setlists"'));
    const feuille = page.getByTestId("feuille-date");
    await expect(feuille.getByTestId("setlist-illisible")).toBeVisible();
    panne = false;
    await feuille.getByRole("button", { name: "Réessayer" }).click();
    await expect(feuille.getByRole("link", { name: "Ouvrir la setlist" })).toHaveAttribute("href", /setlists\/s-culte/);
  });

  test("Mes dates laissée ouverte la nuit : au retour, le service d'hier est passé", async ({ page }) => {
    await ouvrir(page, "/mes-services", () => false);
    await expect(page.getByText("1 à venir")).toBeVisible();
    await page.clock.setFixedTime(new Date("2026-12-14T08:00:00"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("1 à venir")).toHaveCount(0);
    await expect(page.getByText("Aucun service à venir")).toBeVisible();
  });
});

test("Mes services (ancienne navigation) : setlists illisibles, jamais « pas encore de setlist »", async ({ page }) => {
  let panne = true;
  await ouvrir(page, "/mes-services/2026-12-13", (_, corps) => panne && corps.includes('"collectionId":"setlists"'));
  await expect(page.getByText("Lecture impossible").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Pas encore de setlist")).toHaveCount(0);
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Culte du 13").filter({ visible: true }).first()).toBeVisible();
});

test("ancien Accueil : setlist et évènements illisibles se disent et se relisent", async ({ page }) => {
  let panne = true;
  await ouvrir(page, "/planning", (_, corps) => panne && /"collectionId":"(setlists|evenements)"/.test(corps));
  await expect(page.getByTestId("setlist-illisible")).toBeVisible();
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByTestId("carte-culte").getByRole("link").first()).toHaveAttribute("href", /\/planning\/culte\/?\?date=2026-12-13/);
  panne = false;
  await page.getByTestId("setlist-illisible").getByRole("button", { name: "Réessayer" }).click();
  await page.getByRole("alert").filter({ hasText: "Lecture impossible" }).getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Repas de Noël")).toBeVisible();
  await expect(page.getByTestId("setlist-illisible")).toHaveCount(0);
});

test("À faire : une source illisible se dit, « Réessayer » la relit", async ({ page }) => {
  let panne = true;
  await ouvrir(page, "/back-office", (url) => panne && /plannings\/culte:runQuery/.test(url), { ...LEANDRE, ...remplit("culte"), remplitParRole: ["culte"] });
  const phrase = page.getByText("Une partie de la liste n'a pas pu être lue");
  await expect(phrase).toBeVisible();
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(phrase).toHaveCount(0);
});

test("« Ce dimanche » (ancien accueil) : le brouillon d'un trimestre ne se montre pas", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.clock.setFixedTime(new Date("2026-12-29T10:00:00"));
  const lignes = { "plannings/culte/dimanches/2027-01-03": { date: "2027-01-03", presidence: "Ruth K." } };
  await signInAs(page, LEANDRE, lignes, "/planning");
  await expect(page.getByText(/3 janvier|3 janv/i).first()).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText("Ruth K.")).toHaveCount(0);
});

test("cloche : ouvrir marque « vu » jusqu'à la plus récente chargée, pas jusqu'à maintenant", async ({ page }) => {
  const creee = Date.now() - 3_600_000;
  const docs = { "setlists/s1": { ...DOCS["setlists/s-culte"], createdAt: new Date(creee), date: "2099-12-13" } };
  await signInAs(page, LEANDRE, docs, "/songs");
  await page.evaluate(() => localStorage.setItem("notificationsLastSeen", "1"));
  await page.goto("/accords");
  const cloche = page.getByRole("button", { name: "Notifications" }).first();
  await expect(cloche).toContainText("1");
  await cloche.click();
  await expect.poll(() => page.evaluate(() => Number(localStorage.getItem("notificationsLastSeen")))).toBeGreaterThan(1);
  expect(await page.evaluate(() => Number(localStorage.getItem("notificationsLastSeen")))).toBeLessThanOrEqual(creee + 1000);
});

// ─── Pur ────────────────────────────────────────────────────────────────────

test("après des écritures, les nombres affichés sont prévenus une fois, au calme", async () => {
  let fois = 0;
  const avant = versionTableau();
  const quitter = abonnerTableau(() => { fois++; });
  viderGardesTableau();
  viderGardesTableau();
  expect(fois).toBe(0);
  await expect.poll(() => fois, { timeout: 5_000 }).toBe(1);
  expect(versionTableau()).toBe(avant + 1);
  quitter();
});

test("brouillon : gardé pour qui suit ce planning, retiré pour les autres", () => {
  const rows = [["2027-01-17", "Ruth K."]];
  const data = { culte: rows, dejeuner: [], petitDej: [], paix: rows, fidelite: [], bonte: [], edd: { zhongban: [], daban: [], gaoban: [] }, campus: [], intergroupe: [], interfranco: [] } as unknown as PlanningData;
  const lu = sansBrouillon(data, 2026, "T4", { 2027: {} }, ["culte"]);
  expect(lu.culte).toEqual(rows);
  expect(lu.paix).toEqual([]);
  expect(sansBrouillon(data, 2026, "T4", { 2027: {} }).culte).toEqual([]);
});

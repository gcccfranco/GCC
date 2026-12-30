import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { abonneAuxNotifications, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { PLANNING_COLORS } from "../src/lib/serviceColors";
import { dimancheAffiche, lignesDuDimanche, salutation } from "../src/lib/accueil/dimanche";
import type { PlanningData } from "../src/lib/planning/names";

// Lot AY, E1 (docs/spec-navigation-2.md § 8 E1) : l'Accueil de la semaine. Salutation aux trois moments (horloge
// simulée), les services d'un même jour ensemble (BUG-01), le bandeau « À remplir » pour un responsable seulement, la
// carte des notifications absente une fois abonné, l'équipe en feuille. Sheets simulés, noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const SERVITEUR: FakeProfile = { uid: "u-leandre", email: "leandre.test@example.com", firstName: "Léandre", lastName: "V.", planningName: "Léandre V." };
const SANS_NOM: FakeProfile = { uid: "u-noemie", email: "noemie.test@example.com", firstName: "Noémie", lastName: "R." };
const RESPONSABLE: FakeProfile = { uid: "u-aurele", email: "aurele.test@example.com", firstName: "Aurèle", lastName: "P.", planningName: "Aurèle P.", responsabilites: ["planning:culte"] };

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
// Dimanche 13 décembre 2026 : Léandre sert à la Table, au Culte (piano) et préside le groupe Paix.
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([["13/12", "Odile T.", "Basile N.", "", "Léandre V.", "Ilian M.", "", "Corentin H.", "", "Ambroise L.", ""]]),
  Franco_Table_PtD: csv([["", "13/12", "Léandre V.", "Maëlys C."]]),
  Paix_T4: csv([["DATE", "Présidence", "Musiciens", "Orateur", "", ""], ["13/12", "Léandre V.", "Ysé D.", "Ambroise L.", "", ""]]),
};

/** Sheets simulés ; `lentes` : feuilles servies après un délai (l'Accueil ne doit pas montrer un service puis trois). */
async function feuilles(page: Page, lentes: string[] = []) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, async (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet") ?? "";
    if (lentes.includes(sheet)) await new Promise((r) => setTimeout(r, 2500));
    return route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[sheet] ?? "" });
  });
}

const titre = (page: Page) => page.getByRole("heading", { level: 1 });

test("salutation : Bonjour le matin, Bonsoir dès 18:00, Bon dimanche le dimanche, la date dessous", async ({ page }) => {
  await feuilles(page);
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SERVITEUR, {}, "/accueil");
  await expect(titre(page)).toHaveText("Bonjour Léandre");
  await expect(page.getByText("Vendredi 11 décembre")).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-11T19:00:00"));
  await page.reload();
  await expect(titre(page)).toHaveText("Bonsoir Léandre");
  await page.clock.setFixedTime(new Date("2026-12-13T07:30:00"));
  await page.reload();
  await expect(titre(page)).toHaveText("Bon dimanche Léandre");
  // L'onglet garde son nom.
  await expect(page.getByRole("navigation", { name: "Navigation principale" }).filter({ visible: true }).getByRole("link", { name: "Accueil" })).toBeVisible();
});

test("Ton prochain service : les trois services du dimanche arrivent ensemble, jamais un puis trois (BUG-01)", async ({ page }) => {
  await feuilles(page, ["Paix_T4"]);
  await page.addInitScript(() => {
    const vus: number[] = [];
    (window as unknown as { __lignes: number[] }).__lignes = vus;
    new MutationObserver(() => {
      const n = document.querySelectorAll('[data-testid="prochain-ligne"]').length;
      if (n && vus[vus.length - 1] !== n) vus.push(n);
    }).observe(document, { childList: true, subtree: true });
  });
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SERVITEUR, {}, "/accueil");
  const carte = page.getByTestId("prochain-service");
  await expect(carte.getByTestId("prochain-ligne")).toHaveCount(3);
  expect(await page.evaluate(() => (window as unknown as { __lignes: number[] }).__lignes)).toEqual([3]);
  await expect(carte).toContainText("Ton prochain service · dans 2 jours");
  await expect(carte).toContainText("Piano · Culte Franco");
  await expect(carte.getByRole("link", { name: "Mes dates" })).toHaveAttribute("href", /^\/mes-services\/?$/);
  // Un serviteur n'a pas le bandeau « À remplir ».
  await expect(page.getByTestId("bandeau-a-remplir")).toHaveCount(0);
});

test("Ce dimanche : une ligne par planning, mon rôle à droite, l'équipe en feuille", async ({ page }) => {
  await feuilles(page);
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SERVITEUR, {}, "/accueil");
  const region = page.getByRole("region", { name: /Ce dimanche · 13 déc/ });
  const lignes = region.getByTestId("ligne-dimanche");
  await expect(lignes).toHaveCount(4);
  await expect(lignes.nth(1)).toContainText("10:30");
  await expect(lignes.nth(1).getByTestId("mon-role")).toHaveText("Piano");
  await expect(lignes.nth(2).getByTestId("mon-role")).toHaveText("Présidence");
  await expect(lignes.nth(3).getByTestId("mon-role")).toHaveCount(0);
  await lignes.nth(1).click();
  const feuille = page.getByTestId("feuille-ligne");
  await expect(feuille.getByText("10:30 – 12:00 · Grande salle")).toBeVisible();
  await expect(feuille.getByText("Odile T.")).toBeVisible();
  await expect(feuille.getByTestId("moi")).toHaveText("Léandre V.");
  await expect(feuille.getByRole("link", { name: "Voir dans le planning" })).toHaveAttribute("href", /^\/planning\/culte\/?\?date=2026-12-13$/); // la date demandée (C9)
});

test("中文 : la salle du culte dans la feuille de Ce dimanche se lit 大厅", async ({ page }) => {
  await feuilles(page);
  await page.addInitScript(() => { try { localStorage.setItem("i18nextLng", "zh-CN"); } catch { /* stockage indisponible */ } });
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SERVITEUR, {}, "/accueil");
  await page.getByTestId("ligne-dimanche").nth(1).click();
  const feuille = page.getByTestId("feuille-ligne");
  await expect(feuille.getByText("10:30 – 12:00 · 大厅")).toBeVisible();
  await expect(feuille).not.toContainText("Grande salle");
});

test("un compte sans nom de planning : « Relie ton compte au planning » à la place du prochain service", async ({ page }) => {
  await feuilles(page);
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, SANS_NOM, {}, "/accueil");
  await expect(page.getByTestId("carte-relier").getByRole("link", { name: "Indiquer mon nom" })).toHaveAttribute("href", /^\/profil\/?$/);
  await expect(page.getByTestId("prochain-service")).toHaveCount(0);
  await expect(page.getByTestId("ligne-dimanche")).toHaveCount(4);
});

test("un responsable : le bandeau « À remplir » mène au Back-Office", async ({ page }) => {
  await feuilles(page);
  // Un lundi de fin décembre : les quatre prochains dimanches sont en 2027, lignes vides.
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await signInAs(page, RESPONSABLE, {}, "/accueil");
  const bandeau = page.getByTestId("bandeau-a-remplir");
  await expect(bandeau).toContainText("À remplir · 1 planning attend des noms");
  await expect(bandeau).toHaveAttribute("href", /^\/back-office\/?$/);
});

// D2 (docs/spec-corrections-app-installee.md, famille 11) : la carte 待填写 gardait le nom français du planning.
test("À remplir en 中文 : les plannings sont nommés en chinois", async ({ page }) => {
  await feuilles(page);
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await signInAs(page, RESPONSABLE, {}, "/accueil");
  const bandeau = page.getByTestId("bandeau-a-remplir");
  await expect(bandeau).toContainText("待填写");
  await expect(bandeau).not.toContainText(/Culte|Franco|Table|Groupe/);
});

// D2, famille 11 : en sombre, l'étiquette gardait son fond clair.
test("Sainte Cène en sombre : l'étiquette a un fond sombre", async ({ page }) => {
  await feuilles(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00"));
  await signInAs(page, SERVITEUR, {}, "/accueil");
  const badge = page.getByTestId("ligne-dimanche").getByText("Sainte Cène");
  await expect(badge).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const clarte = await badge.evaluate((el) => {
    const c = document.createElement("canvas").getContext("2d")!;
    c.fillStyle = "#000"; c.fillRect(0, 0, 1, 1); c.fillStyle = getComputedStyle(el).backgroundColor; c.fillRect(0, 0, 1, 1);
    return Math.max(...c.getImageData(0, 0, 1, 1).data.slice(0, 3));
  });
  expect(clarte).toBeLessThan(80);
});

test("Active les notifications : présente tant qu'on n'est pas abonné, « Plus tard » la cache", async ({ page }) => {
  await feuilles(page);
  // Notifications possibles (sur iPad, l'app installée), pas encore demandées, aucun abonnement.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "standalone", { configurable: true, get: () => true });
    Object.defineProperty(Notification, "permission", { configurable: true, get: () => "default" });
    const enregistrement = { pushManager: { getSubscription: async () => null } };
    Object.defineProperty(ServiceWorkerContainer.prototype, "ready", { configurable: true, get: () => Promise.resolve(enregistrement) });
  });
  await signInAs(page, SERVITEUR, {}, "/accueil");
  const carte = page.getByTestId("carte-notifications");
  await expect(carte).toBeVisible();
  await carte.getByRole("button", { name: "Plus tard" }).click();
  await expect(carte).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("ligne-dimanche").first()).toBeVisible();
  await expect(carte).toHaveCount(0);
});

test("Active les notifications : absente une fois abonné", async ({ page }) => {
  await feuilles(page);
  await abonneAuxNotifications(page, SERVITEUR.uid);
  await signInAs(page, SERVITEUR, {}, "/accueil");
  await expect(page.getByTestId("ligne-dimanche").first()).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("carte-notifications")).toHaveCount(0);
});

test("pur : salutation, dimanche montré et lignes d'un dimanche d'Interfranco", () => {
  expect(salutation(new Date("2026-12-11T17:59:00"))).toBe("bonjour");
  expect(salutation(new Date("2026-12-11T18:00:00"))).toBe("bonsoir");
  expect(salutation(new Date("2026-12-13T20:00:00"))).toBe("bonDimanche");
  expect(dimancheAffiche(new Date("2026-12-11T10:00:00"))).toBe("2026-12-13");
  expect(dimancheAffiche(new Date("2026-12-13T16:59:00"))).toBe("2026-12-13");
  expect(dimancheAffiche(new Date("2026-12-13T17:00:00"))).toBe("2026-12-20");
  const vide: PlanningData = {
    culte: [], dejeuner: [], petitDej: [], paix: [["2026-12-13", "Ysé D."]], fidelite: [], bonte: [],
    edd: {} as PlanningData["edd"], campus: [], intergroupe: [], interfranco: [["2026-12-13", "Ysé D.", "", "", "Léandre V."]],
  };
  const lignes = lignesDuDimanche(vide, "2026-12-13", [{ date: "2026-12-13", service: "Interfranco", roles: ["Piano"] }]);
  expect(lignes.map((l) => l.cle)).toEqual(["table", "culte", "interfranco", "edd"]);
  expect(lignes[2].mesRoles).toEqual(["Piano"]);
  expect(lignes[2].equipes[0].roles[0]).toEqual(["planning.roles.presidence", "Ysé D."]);
  // D2, famille 12 : la ligne Groupes a la couleur de mon groupe, comme l'onglet Groupes du Planning.
  const sansInter = { ...vide, interfranco: [] };
  const couleur = (g?: "fidelite") => lignesDuDimanche(sansInter, "2026-12-13", [], g).find((l) => l.cle === "groupes")!.couleur;
  expect(couleur("fidelite")).toBe(PLANNING_COLORS.fidelite);
  expect(couleur()).toBe(PLANNING_COLORS.paix);
});

// Relecture du 12/12 : « Bientôt dans l'église » montrait le lieu brut ; une salle de l'église restait en français en 中文.
for (const [langue, salle] of [["fr", "Salle Fidélité · 小班"], ["zh-CN", "信实教室 · 小班"]] as const) {
  test(`Bientôt dans l'église : la salle de l'évènement est nommée dans la langue de l'app (${langue})`, async ({ page }) => {
    await feuilles(page);
    await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
    if (langue === "zh-CN") await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await signInAs(page, SERVITEUR, {
      "evenements/repas": {
        titre: "Repas de Noël", type: "eglise", pour: "eglise", date: "2026-12-19", heure: "12:30", heureFin: "", dateFin: "",
        lieu: "Salle Fidélité", salle: "fidelite", description: "", liens: [], images: [], placesMax: null, inscriptions: "auto",
        inscriptionDebut: "", inscriptionFin: "", sansCompte: false, lienExterne: "", contact: "", organisateurUid: "u-autre",
        organisateurNom: "Odile T.", epingle: false, expiresAt: null, inscrits: 0, createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z",
      },
    }, "/accueil");
    await expect(page.getByTestId("bientot")).toContainText("Repas de Noël");
    await expect(page.getByTestId("bientot")).toContainText(salle);
  });
}

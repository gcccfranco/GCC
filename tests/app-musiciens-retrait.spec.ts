import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_RETRAIT } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// App Musiciens, T9 « Retrait du site principal » (docs/spec-app-musiciens.md, § 4.5) : sur le serveur où le retrait
// est en place (`NEXT_PUBLIC_APP_MUSICIENS=1`), plus aucune entrée du mode louange ni de l'espace Musiciens dans le
// site principal. En local, l'app vit sous `/musiciens` du même hôte (pas de sous-domaine). Feuilles Google, Firestore
// et date simulés ; personnes fictives.

test.use({ baseURL: BASE_URL_RETRAIT });

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([
    ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
    ["04/10", "Léa M.", "Noé T.", "Ombeline V.", "Ruth K.", "Samuel K.", "Tancrède D.", "Marc A.", "Rémi K.", "Gwenola W.", "Jun L.", "", ""],
  ]),
};
const RUTH: FakeProfile = { uid: "uid-ruth", email: "ruth@example.com", planningName: "Ruth K.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const NOE: FakeProfile = { uid: "uid-noe", email: "noe@example.com", planningName: "Noé T.", serviceRoles: { "Culte Francophone": ["chanteur"] } };

const item = (songSlug: string, position: number) => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
});
const SETLIST = {
  title: "Culte du 4 octobre", leader: "Léa M.", category: "Culte Francophone", date: "2026-10-04",
  language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false,
  items: [item("hosanna", 1), item("一生爱你", 2)],
};
const DOCS = { "setlists/sl-1": SETLIST };
const VERS_APP = /^\/musiciens\/setlists\/sl-1\/$/;

/** Jeudi 1er octobre 2026 : le culte du 4 est « Pour moi ». Barre du lecteur déjà vue, rôle déjà demandé. */
async function ouvrir(page: Page, adresse: string, profil: FakeProfile = RUTH) {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const feuille = new URL(route.request().url()).searchParams.get("sheet") ?? "";
    return route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[feuille] ?? "" });
  });
  await page.addInitScript((uid) => { localStorage.setItem("perf-barre-vue", "1"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, profil.uid);
  return signInAs(page, profil, DOCS, adresse);
}

const jouer = (page: Page) => page.getByRole("link", { name: "Jouer dans l'app Musiciens" }).filter({ visible: true });
const modeLouange = (page: Page) => page.getByRole("link", { name: "Mode Louange" }).or(page.getByRole("button", { name: "Mode Louange" }));

test.describe("app Musiciens : retrait du site principal", () => {
  test("accueil : « Jouer dans l'app Musiciens » remplace « Mode louange » et ouvre la setlist dans l'app", async ({ page }) => {
    await ouvrir(page, "/planning");
    await expect(jouer(page)).toHaveAttribute("href", VERS_APP, { timeout: 30_000 });
    await expect(modeLouange(page)).toHaveCount(0);
    await jouer(page).click();
    await expect(page).toHaveURL(/\/musiciens\/setlists\/sl-1\/?$/, { timeout: 30_000 });
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
  });

  test("accueil : un choriste (pas musicien) n'a ni « Jouer » ni « Mode louange », mais garde « Ouvrir »", async ({ page }) => {
    await ouvrir(page, "/planning", NOE);
    await expect(page.getByRole("link", { name: "Ouvrir" }).filter({ visible: true }).first()).toHaveAttribute("href", /^\/setlists\/sl-1\/?$/, { timeout: 30_000 });
    await expect(jouer(page)).toHaveCount(0);
    await expect(modeLouange(page)).toHaveCount(0);
  });

  test("Mes services et l'aperçu de setlist (deux volets, 1 280 px) mènent à l'app", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, "/mes-services");
    const setlist = page.getByRole("region", { name: "La setlist de ce service" });
    await expect(setlist.getByRole("link", { name: "Jouer dans l'app Musiciens" })).toHaveAttribute("href", VERS_APP, { timeout: 30_000 });
    await expect(modeLouange(page)).toHaveCount(0);
    await page.goto("/setlists?apercu=sl-1");
    const apercu = page.getByRole("region", { name: "Aperçu de la setlist" });
    await expect(apercu.getByRole("link", { name: "Jouer dans l'app Musiciens" })).toHaveAttribute("href", VERS_APP, { timeout: 30_000 });
    await expect(modeLouange(page)).toHaveCount(0);
  });

  test("page de la setlist : le bouton de la barre mène à l'app ; un choriste ne l'a pas", async ({ page, browser }) => {
    await ouvrir(page, "/setlists/sl-1");
    await expect(page.locator("[data-jouer-app]").filter({ visible: true })).toHaveAttribute("href", VERS_APP, { timeout: 30_000 });
    await expect(modeLouange(page)).toHaveCount(0);
    const autre = await browser.newPage({ baseURL: BASE_URL_RETRAIT });
    await ouvrir(autre, "/setlists/sl-1", NOE);
    await expect(autre.getByRole("heading", { name: "Culte du 4 octobre" }).first()).toBeVisible({ timeout: 30_000 });
    await expect(autre.locator("[data-jouer-app]")).toHaveCount(0);
    await expect(modeLouange(autre)).toHaveCount(0);
    await autre.close();
  });

  test("?louange=1 renvoie vers la setlist dans l'app, ?chant= compris", async ({ page }) => {
    // L'app lit `?chant=2` puis l'ôte de l'adresse : c'est la demande qui se vérifie, pas l'adresse finale.
    const demande = page.waitForRequest((r) => r.isNavigationRequest() && /\/musiciens\/setlists\/sl-1\/\?chant=2$/.test(r.url()), { timeout: 30_000 });
    await ouvrir(page, "/setlists/sl-1?louange=1&chant=2");
    await demande;
    await expect(page).toHaveURL(/\/musiciens\/setlists\/sl-1\/$/, { timeout: 30_000 });
    await expect(page.locator("[data-ilot-titre]")).toContainText("一生爱你", { timeout: 30_000 });
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
  });

  // Relecture du 12/12 : l'app refuse un non-musicien (« Réservé aux musiciens ») ; il n'y est plus envoyé.
  test("?louange=1, un choriste (pas musicien) reste sur la page de la setlist, l'adresse sans le paramètre", async ({ page }) => {
    await ouvrir(page, "/setlists/sl-1?louange=1&chant=2", NOE);
    await expect(page.getByRole("heading", { name: "Culte du 4 octobre" }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/setlists\/sl-1\/?$/);
    await expect(page.getByText("Réservé aux musiciens")).toHaveCount(0);
  });

  test("iPhone, GCC installée : une feuille renvoie à l'écran d'accueil, et le compte retient la setlist", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true, configurable: true }));
    const db = await ouvrir(page, "/planning");
    await jouer(page).click();
    const feuille = page.locator("[data-feuille-app-installee]");
    await expect(feuille.getByText("Ouvrez GCC Louange depuis votre écran d'accueil")).toBeVisible();
    await expect(feuille.getByText("L'app s'ouvrira sur cette setlist.")).toBeVisible();
    expect(new URL(page.url()).pathname, "on reste dans GCC").toMatch(/^\/planning\/?$/);
    await expect.poll(() => {
      const valeurs = db.doc(`users/${RUTH.uid}/reglages/louange`)?.valeurs;
      return typeof valeurs === "string" ? JSON.parse(valeurs)["musiciens-dernier"] : null;
    }).toBe(JSON.stringify({ setlistId: "sl-1", chant: 1 }));
    await feuille.getByRole("button", { name: "OK" }).click();
    await expect(feuille).toHaveCount(0);
  });

  test("l'espace Musiciens quitte la navigation, et ses adresses renvoient à l'app", async ({ page }) => {
    await ouvrir(page, "/planning");
    await expect(page.getByRole("link", { name: "Jouer dans l'app Musiciens" }).first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByRole("group", { name: "Choisir l'espace" })).toHaveCount(0);
    for (const [depuis, vers] of [["/harmonie", "/musiciens/harmonie/"], ["/harmonie/cours", "/musiciens/harmonie/cours/"], ["/accords", "/musiciens/accords/"]]) {
      await page.goto(depuis);
      await expect(page, depuis).toHaveURL(new RegExp(`${vers}$`));
    }
  });

  test("le dictionnaire ouvert depuis l'accord d'un chant reste sur le site principal", async ({ request }) => {
    const r = await request.get(`${BASE_URL_RETRAIT}/accords/?accord=Am`, { maxRedirects: 0 });
    expect(r.status()).toBe(200);
    const h = await request.get(`${BASE_URL_RETRAIT}/harmonie/`, { maxRedirects: 0 });
    expect(h.status()).toBe(307);
    expect(h.headers().location).toMatch(/\/musiciens\/harmonie\/$/);
  });
  test("Pupitre de l'onglet Setlists : « Jouer » et chaque chant mènent à l'app ; un choriste ouvre la setlist", async ({ page, browser }) => {
    await ouvrir(page, "/setlists");
    const pupitre = page.locator("[data-pupitre]");
    await expect(pupitre.locator("[data-pupitre-jouer]")).toHaveAttribute("href", VERS_APP, { timeout: 30_000 });
    await expect(pupitre.locator("[data-pupitre-chant]").nth(1)).toHaveAttribute("href", /^\/musiciens\/setlists\/sl-1\/\?chant=2$/);
    const autre = await browser.newPage({ baseURL: BASE_URL_RETRAIT });
    await ouvrir(autre, "/setlists", NOE);
    const sien = autre.locator("[data-pupitre]");
    await expect(sien.locator("[data-pupitre-chant]").first()).toHaveAttribute("href", /^\/setlists\/sl-1\/?$/, { timeout: 30_000 });
    await expect(sien.locator("[data-pupitre-jouer]")).toHaveCount(0);
    await autre.close();
  });
});

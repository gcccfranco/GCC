import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, ouvrirApp } from "./helpers/musiciens";
import { perimerLeJeton, reseauMuet } from "./helpers/reseauMuet";

// Réseau muet (docs/spec-corrections-verification-finale.md, n° 1) : un wifi sans internet accepte la connexion et ne
// répond jamais. Les requêtes, celles de Firebase Auth comprises, ne se terminent pas (et ne sont pas refusées). Le
// service worker est bloqué (`page.route` voit tout) ; l'essai réel, service worker compris, est dans la spec. Base
// simulée, noms fictifs.
test.use({ baseURL: BASE_URL_NAV2, serviceWorkers: "block" });

// Une page qui se relit seule : jusqu'à 20 s de lecture sans réponse, puis 10 s avant la suivante.
test.setTimeout(120_000);

const MOI: FakeProfile = { uid: "uid-muet", email: "muet@example.com", firstName: "Ondine", lastName: "M.", planningName: "Ondine M.", ...musicien("guitare") };
const AUTRE: FakeProfile = { uid: "uid-muet-autre", email: "muet-autre@example.com", firstName: "Tancrède", lastName: "B.", planningName: "Tancrède B.", ...musicien("piano") };
const dans = (jours: number) => new Date(Date.now() + jours * 864e5).toISOString().slice(0, 10);
const item = (songSlug: string, position: number) => ({ type: "song", songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const SETLIST = { title: "Culte muet", leader: "Présidence", category: "Culte Francophone", date: dans(5), language: "mixed", notes: "", ownerId: MOI.uid, isPrivate: false, items: [item("hosanna", 1), item("abba-pere", 2)] };
const DOCS = { "setlists/sl-muet": SETLIST };
const COPIE = /Copie hors ligne du/;
/** Ce que l'écran a le droit d'attendre : environ 5 s, plus la marge du serveur de développement. */
const VITE = 8_000;

const feuilles = (page: Page) => page.context().route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
const titre = (page: Page) => page.getByRole("heading", { name: "Culte muet" }).first();
/** La setlist lue en ligne, sa copie écrite. */
async function lireEnLigne(page: Page, qui = MOI) {
  await feuilles(page);
  const db = await signInAs(page, qui, DOCS, "/setlists/sl-muet");
  await expect(titre(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_000);
  return db;
}
const toujoursConnecte = async (page: Page) => {
  await expect(page).not.toHaveURL(/login|connexion/);
  expect(await page.evaluate(() => localStorage.getItem("gcc-connecte") ?? document.documentElement.dataset.connecte)).toBe("1");
};

test("GCC Louange rouverte sur un chant : le lecteur s'affiche depuis l'appareil", async ({ page }) => {
  await feuilles(page);
  await ouvrirApp(page, MOI, {}, "/musiciens/chants/hosanna");
  const { etat } = await reseauMuet(page);
  await page.reload();
  await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: VITE });
  await expect(page.locator("[data-ecran-deconnecte]")).toHaveCount(0);
  expect(etat.auth, "Firebase Auth a bien été mis en attente").toBeGreaterThan(0);
  expect(etat.ecritures).toEqual([]);
  await toujoursConnecte(page);
});

test("GCC Louange rouverte sur une setlist, jeton périmé : le lecteur s'affiche depuis l'appareil", async ({ page }) => {
  await feuilles(page);
  await ouvrirApp(page, MOI, DOCS, "/musiciens/setlists/sl-muet?chant=1");
  await page.waitForTimeout(1_000);
  await perimerLeJeton(page);
  await reseauMuet(page);
  await page.goto("/musiciens/setlists/sl-muet?chant=1");
  await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: VITE });
  await attendreLecteur(page);
  await toujoursConnecte(page);
});

test("GCC Louange rouverte sur ses setlists : les copies de l'appareil, puis la vraie liste quand le réseau répond", async ({ page }) => {
  await feuilles(page);
  await ouvrirApp(page, MOI, DOCS, "/musiciens/setlists/sl-muet?chant=1");
  await page.waitForTimeout(1_000);
  const { rendre } = await reseauMuet(page);
  await page.goto("/musiciens?liste=1");
  await expect(page.locator("[data-copies]").getByText("Culte muet")).toBeVisible({ timeout: VITE });
  rendre();
  await expect(page.locator("[data-copies]")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator("#panneau-setlists").getByText("Culte muet")).toBeVisible();
});

test("une setlist déjà lue : la copie, rien à écrire, puis la vraie quand le réseau répond enfin", async ({ page }) => {
  const db = await lireEnLigne(page);
  const { etat, rendre } = await reseauMuet(page);
  await page.reload();
  await expect(page.getByText(COPIE)).toBeVisible({ timeout: VITE });
  await expect(titre(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Crayon" })).toHaveCount(0);
  await toujoursConnecte(page);
  db.set("setlists/sl-muet", { ...SETLIST, title: "Culte muet, changé" });
  rendre();
  // Aucun évènement `online`, aucun geste : la page se relit seule.
  await expect(page.getByRole("heading", { name: "Culte muet, changé" }).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(COPIE)).toHaveCount(0);
  expect(etat.ecritures).toEqual([]);
  expect(db.writes.filter((w) => /^(setlists|users)\/[^/]+$/.test(w.path))).toEqual([]);
});

test("réseau lent (4 s par réponse) : la copie d'abord, puis la vraie ; personne n'est déconnecté", async ({ page }) => {
  await lireEnLigne(page);
  await reseauMuet(page, { apresMs: 4_000 });
  await page.reload();
  await expect(page.getByText(COPIE)).toBeVisible({ timeout: VITE });
  await expect(page.getByText(COPIE)).toHaveCount(0, { timeout: 30_000 });
  await expect(titre(page)).toBeVisible();
  await expect(page.getByText(/Tu n'as pas accès/)).toHaveCount(0);
  await toujoursConnecte(page);
});

test("l'onglet Setlists : les setlists gardées, puis la liste", async ({ page }) => {
  await lireEnLigne(page);
  const { rendre } = await reseauMuet(page);
  await page.goto("/setlists");
  await expect(page.getByTestId("setlists-gardees").locator("a[href*=sl-muet]")).toBeVisible({ timeout: VITE });
  await expect(page.getByText(/Complète ton profil/)).toHaveCount(0);
  rendre();
  await expect(page.getByTestId("setlists-gardees")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator("main a[href*=sl-muet]").first()).toBeVisible();
});

test("l'Accueil rouvert : plus de cases grises, rien de faux, puis il se remplit seul", async ({ page }) => {
  await feuilles(page);
  await signInAs(page, MOI, {}, "/accueil");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ondine");
  const { rendre } = await reseauMuet(page);
  await page.reload();
  await expect(page.getByTestId("prochain-erreur")).toBeVisible({ timeout: VITE });
  await expect(page.locator("main [aria-busy], [data-testid=prochain-chargement]")).toHaveCount(0);
  await expect(page.getByTestId("carte-relier"), "un profil pas lu n'est pas « sans nom »").toHaveCount(0);
  await toujoursConnecte(page);
  rendre();
  await expect(page.getByTestId("carte-aucun-service")).toBeVisible({ timeout: 75_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ondine");
});

test("un autre compte s'est connecté : la copie du premier ne s'affiche pas", async ({ page }) => {
  await lireEnLigne(page);
  await signInAs(page, AUTRE, {}, "/accueil");
  await reseauMuet(page);
  await page.goto("/setlists/sl-muet");
  await page.waitForTimeout(VITE);
  await expect(page.getByText("Culte muet")).toHaveCount(0);
  await expect(page.getByText(COPIE)).toHaveCount(0);
});

test("après une déconnexion : la connexion, aucune copie", async ({ page }) => {
  await lireEnLigne(page);
  await page.goto("/moi");
  await page.getByRole("button", { name: "Déconnexion" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("gcc-connecte") ?? "0")).not.toBe("1");
  await reseauMuet(page);
  await page.goto("/setlists/sl-muet");
  await expect(page).toHaveURL(/login/, { timeout: VITE });
  await expect(page.getByText("Culte muet")).toHaveCount(0);
});

test("première ouverture sans copie : ni « introuvable » ni « pas d'accès », puis la setlist", async ({ page }) => {
  await feuilles(page);
  await signInAs(page, MOI, DOCS, "/accueil");
  const { rendre } = await reseauMuet(page);
  await page.goto("/setlists/sl-muet");
  await page.waitForTimeout(VITE);
  await expect(page.getByText(/introuvable|pas accès/i)).toHaveCount(0);
  await toujoursConnecte(page);
  rendre();
  await expect(titre(page)).toBeVisible({ timeout: 60_000 });
});

test("GCC Louange jamais ouverte ici : « réessayer », jamais « réservé aux musiciens », puis l'app", async ({ page }) => {
  await feuilles(page);
  await signInAs(page, MOI, {}, "/accueil");
  const { rendre } = await reseauMuet(page);
  await page.goto("/musiciens/chants/hosanna");
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible({ timeout: 12_000 });
  await expect(page.getByText(/réservé/i)).toHaveCount(0);
  rendre();
  await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 60_000 });
});

test("Mon profil : aucun formulaire tant que le profil n'est pas lu, aucune écriture", async ({ page }) => {
  await feuilles(page);
  const db = await signInAs(page, MOI, {}, "/accueil");
  const avant = db.writes.length;
  const { etat, rendre } = await reseauMuet(page);
  await page.goto("/profil");
  await page.waitForTimeout(VITE);
  await expect(page.locator("button[type=submit]")).toHaveCount(0);
  rendre();
  await expect(page.locator("main input").first()).toBeVisible({ timeout: 60_000 });
  expect(etat.ecritures).toEqual([]);
  expect(db.writes.slice(avant).filter((w) => w.path === `users/${MOI.uid}`)).toEqual([]);
});

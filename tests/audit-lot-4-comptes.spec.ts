import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md) : comptes et profil. Base simulée, noms fictifs.

const MEMBRE: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V." };
const ADMIN: FakeProfile = { uid: "u-admin", email: ADMIN_EMAIL, firstName: "Alix", lastName: "Dorval" };

/** Répond `statut` à une lecture (GET, ou `:runQuery`) tant que `etat.actif`. */
async function lectureRatee(page: Page, motif: RegExp, methode = "GET") {
  const etat = { actif: true };
  await page.route(motif, (route) =>
    etat.actif && route.request().method() === methode
      ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: 503, message: "x" } }) })
      : route.fallback());
  return etat;
}

/** Un navigateur qui sait recevoir des notifications, sans service de push : l'abonnement vit dans la page. */
async function pushSimule(page: Page, abonne: boolean) {
  await page.addInitScript((deja) => {
    const w = window as unknown as { __abonne: boolean };
    w.__abonne = deja;
    if (deja) localStorage.setItem("pushCompte", "u-odile");
    const sub = {
      endpoint: "https://push.example.com/appareil",
      toJSON: () => ({ endpoint: "https://push.example.com/appareil", keys: { p256dh: "p", auth: "a" } }),
      unsubscribe: async () => { w.__abonne = false; return true; },
    };
    const reg = { pushManager: { getSubscription: async () => (w.__abonne ? sub : null), subscribe: async () => { w.__abonne = true; return sub; } } };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, getRegistrations: async () => [], addEventListener() {}, removeEventListener() {}, controller: null } });
    // La tablette est un iPad : l'app y passe pour installée.
    Object.defineProperty(Navigator.prototype, "standalone", { configurable: true, get: () => true });
    Object.defineProperty(window, "PushManager", { configurable: true, value: function PushManager() {} });
    Object.defineProperty(window, "Notification", { configurable: true, value: Object.assign(function Notification() {}, { permission: "granted", requestPermission: async () => "granted" }) });
  }, abonne);
}

test("40 · questionnaire illisible : pas de formulaire vide, « Réessayer » rend la réponse", async ({ page }) => {
  const db = await signInAs(page, MEMBRE, {
    [`surveyResponses/${MEMBRE.uid}`]: { uid: MEMBRE.uid, authorName: "Odile Varenne", authorEmail: MEMBRE.email, answers: {}, submitted: true, createdAt: new Date("2026-10-01T10:00:00Z") },
  }, "/guide");
  const etat = await lectureRatee(page, /documents\/surveyResponses\/u-odile$/);
  await page.goto("/questionnaire");
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByTestId("questions")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Suivant" })).toHaveCount(0);
  etat.actif = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("button", { name: /Modifier/ })).toBeVisible();
  expect(db.writes.filter((w) => w.path.startsWith("surveyResponses"))).toEqual([]);
});

test("41 · responsabilités : le geste part de ce que la base dit, pas de l'écran", async ({ page }) => {
  const compte = { email: "gaspard@example.com", firstName: "Gaspard", lastName: "Hermelin", planningName: "", serviceRoles: {}, annonces: [], notify: [], equipes: false, plannings: [] };
  const db = await signInAs(page, ADMIN, { "users/u-gaspard": { ...compte, responsabilites: ["planning:culte", "planning:campus"] } }, "/back-office/equipes/responsabilites");
  const culte = page.getByTestId("resp-planning:culte");
  await expect(culte.getByText("Gaspard Hermelin")).toBeVisible();
  // Un autre admin retire « Campus » pendant que la page est ouverte.
  db.set("users/u-gaspard", { ...compte, responsabilites: ["planning:culte", "planning:table"] });
  await culte.getByRole("button", { name: /Retirer/ }).click();
  await expect(culte.getByText("Gaspard Hermelin")).toHaveCount(0);
  expect(db.doc("users/u-gaspard")?.responsabilites).toEqual(["planning:table"]);
  await expect(page.getByTestId("resp-planning:campus").getByText("Gaspard Hermelin")).toHaveCount(0);
  await expect(page.getByTestId("resp-planning:table").getByText("Gaspard Hermelin")).toBeVisible();
});

test("41 · une écriture arrivée entre la relecture et l'enregistrement fait relire, sans rien perdre", async ({ page }) => {
  const compte = { email: "gaspard@example.com", firstName: "Gaspard", lastName: "Hermelin", planningName: "", serviceRoles: {}, annonces: [], notify: [], equipes: false, plannings: [] };
  const db = await signInAs(page, ADMIN, { "users/u-gaspard": { ...compte, responsabilites: ["planning:culte", "planning:campus"] } }, "/back-office/equipes/responsabilites");
  const culte = page.getByTestId("resp-planning:culte");
  await expect(culte.getByText("Gaspard Hermelin")).toBeVisible();
  let fois = 0;
  await page.route(/documents\/users\/u-gaspard/, (route) => {
    if (route.request().method() === "PATCH" && fois++ === 0) db.set("users/u-gaspard", { ...compte, responsabilites: ["planning:culte"] });
    return route.fallback();
  });
  await culte.getByRole("button", { name: /Retirer/ }).click();
  await expect(culte.getByText("Gaspard Hermelin")).toHaveCount(0);
  expect(db.doc("users/u-gaspard")?.responsabilites).toEqual([]);
});

test.describe("notifications", () => {
  test("42 · préférences illisibles : dit et pas d'interrupteur ; ensuite seul le type touché s'écrit", async ({ page }) => {
    await pushSimule(page, true);
    const db = await signInAs(page, MEMBRE, { [`notifPrefs/${MEMBRE.uid}`]: { reminders: false, taches: false } }, "/guide");
    const etat = await lectureRatee(page, /documents\/notifPrefs\/u-odile$/);
    await page.goto("/profil");
    const carte = page.getByRole("region", { name: "Notifications" });
    await expect(carte.getByText("Lecture impossible")).toBeVisible();
    await expect(carte.getByRole("switch", { name: "Setlist prête" })).toHaveCount(0);
    etat.actif = false;
    await carte.getByRole("button", { name: "Réessayer" }).click();
    await expect(carte.getByRole("switch", { name: "Rappels de service" })).not.toBeChecked();
    db.writes.length = 0;
    await carte.getByRole("switch", { name: "Setlist prête" }).click();
    await expect.poll(() => db.writes.filter((w) => w.path === `notifPrefs/${MEMBRE.uid}`).map((w) => w.data)).toEqual([{ setlists: false }]);
  });

  test("44 · abonnement refusé par la base : l'appareil ne passe pas pour abonné", async ({ page }) => {
    await pushSimule(page, false);
    await signInAs(page, MEMBRE, {}, "/guide");
    const etat = await lectureRatee(page, /documents\/pushSubscriptions\//, "PATCH");
    await page.goto("/profil");
    const carte = page.getByRole("region", { name: "Notifications" });
    const bascule = carte.getByRole("switch", { name: "Notifications" });
    await bascule.click();
    await expect(carte.getByText("Une erreur est survenue")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __abonne: boolean }).__abonne)).toBe(false);
    etat.actif = false;
    await bascule.click();
    await expect(bascule).toBeChecked();
  });
});

test("43 · profil : après « Réessayer », le formulaire porte le vrai profil", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/guide");
  const etat = await lectureRatee(page, /documents\/users\/u-odile$/);
  await page.goto("/profil");
  await page.getByRole("button", { name: "Réessayer" }).waitFor();
  etat.actif = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.locator("form input").first()).toHaveValue("Odile");
});

test("45 · absences : la réponse tardive d'une personne ne s'affiche pas sous une autre, l'échec se dit", async ({ page }) => {
  const autre = (nom: string) => ({ email: `${nom}@example.com`, firstName: nom, lastName: "Test", planningName: "", serviceRoles: {}, annonces: [], notify: [], equipes: false, plannings: [] });
  await signInAs(page, ADMIN, {
    "users/u-brune": autre("Brune"), "users/u-cyran": autre("Cyran"),
    "users/u-brune/absences/a1": { du: "2099-01-04", au: "2099-01-04" },
  }, "/guide");
  let liberer = () => {};
  const attente = new Promise<void>((r) => { liberer = r; });
  await page.route(/documents\/users\/u-brune:runQuery/, async (route) => { await attente; await route.fallback(); });
  const etat = await lectureRatee(page, /documents\/users\/u-cyran:runQuery/, "POST");
  await page.goto("/profil");
  const section = page.getByRole("region", { name: "Mes absences" });
  const pour = section.getByLabel("Pour qui ?");
  await pour.selectOption("u-brune");
  await expect(section.getByText("Aucune absence prévue.")).toHaveCount(0);
  await pour.selectOption("u-cyran");
  await expect(section.getByText("Lecture impossible")).toBeVisible();
  liberer();
  etat.actif = false;
  await section.getByRole("button", { name: "Réessayer" }).click();
  await expect(section.getByText("Aucune absence prévue.")).toBeVisible();
  await pour.selectOption("u-brune");
  await expect(section.getByRole("button", { name: /Supprimer l'absence/ })).toBeVisible();
});

test("125 · Entrée dans la recherche du nom choisit le nom et n'enregistre pas le profil", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, { ...ADMIN, planningName: "" }, {}, "/profil");
  await page.getByRole("button", { name: /pas encore dans les plannings/ }).first().click();
  const champ = page.getByPlaceholder(/Rechercher un prénom/);
  await champ.fill("zzzz");
  await champ.press("Enter");
  await expect(champ).toBeVisible();
  await expect(page).toHaveURL(/\/profil\/?$/);
  expect(db.writes.filter((w) => w.path.startsWith("users/"))).toEqual([]);
});

test("124 · inscription : profil refusé après la création du compte, le second essai aboutit", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/guide");
  let creations = 0;
  await page.route(/identitytoolkit\.googleapis\.com.*accounts:signUp/, (route) => {
    if (creations++) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: { code: 400, message: "EMAIL_EXISTS" } }) });
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const s = Math.floor(Date.now() / 1000);
    const idToken = `${b({ alg: "RS256", typ: "JWT" })}.${b({ user_id: MEMBRE.uid, sub: MEMBRE.uid, email: MEMBRE.email, iat: s, exp: s + 3600, firebase: { sign_in_provider: "password", identities: {} } })}.sig`;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ localId: MEMBRE.uid, email: MEMBRE.email, idToken, refreshToken: "r", expiresIn: "3600" }) });
  });
  const etat = await lectureRatee(page, /documents\/users\/u-odile\?/, "PATCH");
  await page.goto("/signup");
  await page.locator("#signup-email").fill(MEMBRE.email);
  await page.locator("#signup-password").fill("motdepasse");
  await page.locator("#signup-password2").fill("motdepasse");
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.locator("input").nth(0).fill("Odile");
  await page.locator("input").nth(1).fill("Varenne");
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Ton compte est créé, mais ton profil n'est pas encore enregistré.")).toBeVisible();
  etat.actif = false;
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).not.toHaveURL(/signup/);
  expect(creations).toBe(1);
});

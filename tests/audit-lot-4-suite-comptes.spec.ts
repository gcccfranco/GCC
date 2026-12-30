import { expect, test, type Page } from "@playwright/test";
import { cheminDe, collectionLue, panne } from "./helpers/pannes";
import { ADMIN_EMAIL, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, suite du lot 4 (docs/spec-corrections-audit-lot-4.md) : comptes et profil. Base simulée, noms fictifs.

const ADMIN: FakeProfile = { uid: "u-admin", email: ADMIN_EMAIL, firstName: "Alix", lastName: "Dorval" };
const compte = (firstName: string, lastName: string, reste = {}) => ({ email: `${firstName.toLowerCase()}@example.com`, firstName, lastName, planningName: "", serviceRoles: {}, groupe: "", annonces: [], notify: [], equipes: false, plannings: [], ...reste });
const REPONSE = { uid: "u-odile", authorName: "Odile Varenne", authorEmail: "odile@example.com", answers: { overall: 4 }, submitted: true, createdAt: new Date("2026-10-01T10:00:00Z"), updatedAt: new Date("2026-10-01T10:00:00Z") };

const lit = (collection: string) => (r: Parameters<typeof collectionLue>[0]) => collectionLue(r) === collection;
const reessayer = (page: Page) => page.getByRole("button", { name: "Réessayer" }).first();

test("229 · questionnaire : des réponses non lues ne se comptent pas « 0 »", async ({ page }) => {
  await signInAs(page, ADMIN, { "surveyResponses/u-odile": REPONSE }, "/guide");
  const p = await panne(page, lit("surveyResponses"));
  await page.goto("/back-office/messages/questionnaire");
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByText(/Aucune réponse/)).toHaveCount(0);
  p.active = false;
  await reessayer(page).click();
  await expect(page.getByText("Lecture impossible")).toHaveCount(0);
  await expect(page.getByText(/^1\s*réponse/).first()).toBeVisible();
});

test("316 · questionnaire : une suppression ratée se dit sous la réponse", async ({ page }) => {
  await signInAs(page, ADMIN, { "surveyResponses/u-odile": REPONSE }, "/guide");
  await panne(page, (r) => r.method() === "DELETE" && cheminDe(r).startsWith("surveyResponses/"));
  await page.goto("/back-office/messages/questionnaire");
  const nom = page.getByRole("button", { name: /Odile Varenne/ });
  const parPersonne = page.getByRole("button", { name: /Par personne|réponses individuelles|détail/i });
  await expect(nom.or(parPersonne).first()).toBeVisible();
  if (!(await nom.isVisible())) await parPersonne.click();
  await nom.click();
  await page.getByRole("button", { name: "Supprimer la réponse" }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Réponse non supprimée" })).toBeVisible();
  await expect(nom).toBeVisible();
});

test("230 · Back-Office : un profil non lu ne dit pas « Réservé aux responsables »", async ({ page }) => {
  await signInAs(page, { uid: "u-remi", email: "remi@example.com", firstName: "Rémi", lastName: "Castelnau", responsabilites: ["planning:culte"] } as FakeProfile, {}, "/guide");
  const p = await panne(page, (r) => r.method() === "GET" && cheminDe(r) === "users/u-remi");
  await page.goto("/back-office/equipes/louange");
  await expect(reessayer(page)).toBeVisible();
  await expect(page.getByText(/Réservé aux responsables/)).toHaveCount(0);
  await expect(page).toHaveURL(/\/back-office\/equipes\/louange/);
  await page.goto("/back-office/planning");
  await expect(reessayer(page)).toBeVisible();
  p.active = false;
  await reessayer(page).click();
  await expect(reessayer(page)).toHaveCount(0);
  await expect(page.getByText(/Réservé aux responsables/)).toHaveCount(0);
});

test("231 · Back-Office : revenir dans l'app ne vide pas le formulaire d'un admin au profil non lu", async ({ page }) => {
  await signInAs(page, ADMIN, {}, "/guide");
  await panne(page, (r) => r.method() === "GET" && cheminDe(r) === "users/u-admin");
  await page.goto("/back-office/evenements/nouveau");
  const titre = page.getByRole("textbox").first();
  await titre.fill("Repas de rentrée");
  const relu = page.waitForResponse((r) => r.url().includes("users/u-admin") && r.status() === 429);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await relu;
  await page.waitForTimeout(300);
  await expect(titre).toHaveValue("Repas de rentrée");
});

test("233 · inscriptions : un réglage non lu n'est pas « ouvertes »", async ({ page }) => {
  await signInAs(page, ADMIN, { "config/app": { registrationOpen: false } }, "/guide");
  const p = await panne(page, (r) => cheminDe(r) === "config/app");
  await page.goto("/back-office/equipes/personnes");
  const carte = page.getByRole("region", { name: "Inscriptions" });
  await expect(carte.getByText("Lecture impossible")).toBeVisible();
  await expect(carte.getByRole("switch")).toHaveCount(0);
  p.active = false;
  await reessayer(page).click();
  await expect(carte.getByRole("switch")).not.toBeChecked();
});

test("233 · page d'inscription : un réglage non lu ne montre pas le formulaire", async ({ page }) => {
  const p = await panne(page, (r) => cheminDe(r) === "config/app");
  await page.goto("/signup");
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByRole("button", { name: "Suivant" })).toHaveCount(0);
  p.active = false;
  await page.route(/documents\/config\/app/, (r) => r.fulfill({ status: 404, json: {} }));
  await reessayer(page).click();
  await expect(page.getByRole("button", { name: "Suivant" })).toBeVisible();
});

test("234 · Personnes : des comptes non lus se disent, et changer de groupe garde la fiche", async ({ page }) => {
  await signInAs(page, ADMIN, { "users/u-gaspard": compte("Gaspard", "Hermelin") }, "/guide");
  const p = await panne(page, lit("users"));
  await page.route("**/api/equipes/groupes**", (r) => r.fulfill({ json: { ok: true } }));
  await page.goto("/back-office/equipes/personnes?uid=u-gaspard");
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByText(/0 inscrit/)).toHaveCount(0);
  p.active = false;
  await reessayer(page).click();
  await expect(page.getByRole("heading", { name: "Gaspard Hermelin" })).toBeVisible();
  p.active = true;
  await page.getByRole("button", { name: "Changer de groupe" }).click();
  await page.getByRole("dialog").getByText("Paix", { exact: false }).first().click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Changer de groupe" }).click();
  await expect.poll(() => p.refus).toBeGreaterThan(1);
  await expect(page.getByRole("heading", { name: "Gaspard Hermelin" })).toBeVisible();
  await expect(page.getByRole("main").getByText(/Groupe Paix/).first(), "le nouveau groupe se lit, même sans relecture").toBeVisible();
});

test("235 · Sans compte : comptes non lus, aucun nom présenté comme sans compte", async ({ page }) => {
  await signInAs(page, ADMIN, {}, "/guide");
  const p = await panne(page, lit("users"));
  await page.goto("/back-office/equipes/personnes/sans-compte");
  await expect(page.getByText("Lecture impossible")).toBeVisible();
  await expect(page.getByTestId("sans-compte-liste")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Noms du planning sans compte/ })).not.toContainText("(");
  p.active = false;
  await reessayer(page).click();
  await expect(page.getByTestId("sans-compte-liste")).toBeVisible();
});

for (const [code, texte] of [["TOO_MANY_ATTEMPTS_TRY_LATER", /Trop d'essais/], ["USER_DISABLED", /compte est désactivé/], ["INVALID_LOGIN_CREDENTIALS", /Identifiants incorrects/]] as const)
  test(`317 · connexion : ${code} a son message`, async ({ page }) => {
    await page.route(/accounts:signInWithPassword/, (r) => r.fulfill({ status: 400, json: { error: { code: 400, message: code } } }));
    await page.goto("/login");
    await page.locator('input[type="email"]').fill("odile@example.com");
    await page.locator('input[type="password"]').fill("secret-fictif");
    await page.locator("form").getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByText(texte)).toBeVisible();
  });

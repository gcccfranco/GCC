import { expect, test, type Page, type Route } from "@playwright/test";
import { ADMIN_EMAIL, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import type { MembreEquipe } from "../src/types/equipe";
import type { RoleGroupe } from "../src/types/groupe";

// Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md) : équipes et groupes. Noms inventés.

const M = (nom: string, uid = ""): MembreEquipe => ({ nom, uid, mention: "", referent: false, essai: false, groupe: "" });
const compte = (uid: string, firstName: string, o: Partial<FakeProfile> = {}): FakeProfile =>
  ({ uid, email: `${uid}@example.com`, firstName, lastName: "Z.", planningName: `${firstName} Z.`, serviceRoles: {}, ...o });
const ADMIN = compte("adm", "Admin", { email: ADMIN_EMAIL });
const comptes = (...l: FakeProfile[]) => Object.fromEntries(l.map(({ uid, ...p }) => [`users/${uid}`, p as Record<string, unknown>]));
const signature = { updatedAt: "2026-09-18T10:00:00Z", parUid: "x", parNom: "Orane Z." };
const DOCS = {
  "equipes/da": { membres: [M("Odile Z.", "odile"), M("Basile Z.")], ...signature },
  "equipes/medias": { membres: [M("Cyprien Z.")], ...signature },
  ...comptes(compte("odile", "Odile"), compte("tania", "Tania"), compte("ursule", "Ursule")),
};
const noms = (db: FakeDb, id: string) => (db.doc(`equipes/${id}`) as { membres: MembreEquipe[] }).membres.map((m) => m.nom);
const estLectureDe = (route: Route, collection: string) =>
  route.request().url().endsWith(":runQuery") && (route.request().postData() ?? "").includes(`"collectionId":"${collection}"`);

async function sansSheets(page: Page) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
}
/** La route des droits : chaque appel prend la réponse suivante de `reponses` (200 ensuite). */
async function routeDesDroits(page: Page, url: string, reponses: (number | Promise<number>)[] = []) {
  const appels: { uids: string[] }[] = [];
  await page.route(url, async (route) => {
    const i = appels.push(route.request().postDataJSON() as { uids: string[] }) - 1;
    const status = await (reponses[i] ?? 200);
    await route.fulfill({ status, json: status === 200 ? { ok: true, maj: 1, ignores: [] } : { error: "panne" } });
  });
  return appels;
}
const porte = () => { let ouvrir!: (n: number) => void; return { attente: new Promise<number>((r) => { ouvrir = r; }), ouvrir }; };
const panneau = (page: Page, nom: string) => page.getByRole("dialog", { name: new RegExp(`^${nom}, \\d+ membres?$`) });
async function ajoute(page: Page, equipe: string, prenom: string) {
  await panneau(page, equipe).getByPlaceholder("Ajouter un membre").fill(prenom);
  await panneau(page, equipe).getByRole("button", { name: `${prenom} Z.`, exact: true }).click();
}

test.describe("équipes de l'église", () => {
  test.beforeEach(({ page }) => sansSheets(page));

  test("lecture ratée : ni crayon ni « Aucun membre » ; « Recharger » rend les équipes", async ({ page }) => {
    let panne = true;
    await signInAs(page, ADMIN, DOCS, "/mes-services");
    await page.route(/firestore\.googleapis\.com/, (route) =>
      panne && estLectureDe(route, "equipes") ? route.fulfill({ status: 429, json: {} }) : route.fallback());
    await page.goto("/back-office/equipes");
    const alerte = page.getByRole("alert").filter({ hasText: "Lecture des organigrammes impossible." });
    await expect(alerte).toBeVisible();
    await expect(page.getByTestId("equipe-da")).toBeVisible();
    await expect(page.getByRole("button", { name: "Modifier DA" })).toHaveCount(0);
    await expect(page.getByText("Aucun membre")).toHaveCount(0);
    panne = false;
    await alerte.getByRole("button", { name: "Recharger" }).click();
    await expect(page.getByTestId("equipe-da")).toContainText("Odile Z.");
    await expect(page.getByRole("button", { name: "Modifier DA" })).toBeVisible();
    await expect(alerte).toHaveCount(0);
  });

  test("une équipe créée par un autre après la lecture n'est pas remplacée", async ({ page }) => {
    const { "equipes/da": da, ...sansDa } = DOCS;
    const db = await signInAs(page, ADMIN, sansDa, "/back-office/equipes");
    await page.getByRole("button", { name: "Modifier DA" }).click();
    db.set("equipes/da", da);
    await ajoute(page, "DA", "Tania");
    await panneau(page, "DA").getByRole("button", { name: "Enregistrer" }).click();
    await expect(panneau(page, "DA").getByRole("alert")).toContainText("Modifié par Orane Z. entre-temps");
    expect(noms(db, "da")).toEqual(["Odile Z.", "Basile Z."]);
    // « Recharger » rouvre le panneau sur l'équipe relue.
    await panneau(page, "DA").getByRole("button", { name: "Recharger" }).click();
    await expect(page.getByRole("dialog", { name: "DA, 2 membres" })).toBeVisible();
    await routeDesDroits(page, "**/api/equipes/rattachement");
    await ajoute(page, "DA", "Tania");
    await panneau(page, "DA").getByRole("button", { name: "Enregistrer" }).click();
    await expect(panneau(page, "DA")).toBeHidden();
    expect(noms(db, "da")).toEqual(["Odile Z.", "Basile Z.", "Tania Z."]);
  });

  test("droits pas recopiés puis « Annuler » : la carte montre la personne, la page garde « Réessayer »", async ({ page }) => {
    const appels = await routeDesDroits(page, "**/api/equipes/rattachement", [500]);
    await signInAs(page, ADMIN, DOCS, "/back-office/equipes");
    await page.getByRole("button", { name: "Modifier DA" }).click();
    await ajoute(page, "DA", "Tania");
    await panneau(page, "DA").getByRole("button", { name: "Enregistrer" }).click();
    await expect(panneau(page, "DA").getByRole("alert")).toContainText("Les droits n'ont pas été recopiés");
    await panneau(page, "DA").getByRole("button", { name: "Annuler" }).click();
    await expect(panneau(page, "DA")).toBeHidden();
    await expect(page.getByTestId("equipe-da")).toContainText("Tania Z.");
    const alerte = page.getByRole("alert").filter({ hasText: "Les droits n'ont pas été recopiés" });
    await alerte.getByRole("button", { name: "Réessayer" }).click();
    await expect(alerte).toHaveCount(0);
    expect(appels.map((a) => a.uids)).toEqual([["tania"], ["tania"]]);
  });

  test("un enregistrement qui finit après la fermeture ne ferme pas le panneau suivant", async ({ page }) => {
    const p = porte();
    await routeDesDroits(page, "**/api/equipes/rattachement", [p.attente]);
    await signInAs(page, ADMIN, DOCS, "/back-office/equipes");
    await page.getByRole("button", { name: "Modifier DA" }).click();
    await ajoute(page, "DA", "Tania");
    await panneau(page, "DA").getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByTestId("equipe-da")).toContainText("Tania Z.");
    await panneau(page, "DA").getByRole("button", { name: "Annuler" }).click();
    await expect(panneau(page, "DA")).toBeHidden();
    await page.getByRole("button", { name: "Modifier Médias" }).click();
    await ajoute(page, "Médias", "Ursule");
    const reponse = page.waitForResponse("**/api/equipes/rattachement");
    p.ouvrir(200);
    await reponse;
    await page.waitForTimeout(300);
    await expect(panneau(page, "Médias")).toContainText("Ursule Z.");
  });
});

test.describe("groupes", () => {
  const droits = { remplir: false, publier: false, notifier: false, saisirFetes: false };
  const role = (id: string, nom: string, titulaires: { nom: string; uid: string }[]): RoleGroupe =>
    ({ id, nom, nomZh: "", places: null, comite: false, colonne: null, droits, titulaires });
  const T = (prenom: string) => ({ nom: `${prenom} Z.`, uid: prenom.toLowerCase() });
  const groupe = (roles: RoleGroupe[], o: Record<string, unknown> = {}) => ({ president: null, vp: [], roles, ...signature, ...o });
  const GROUPES: Record<string, Record<string, unknown>> = {
    "groupes/paix": groupe([role("r-acc", "Accueil", [T("Odile"), T("Tania"), T("Ursule")])]),
    "groupes/bonte": groupe([role("r-bon", "Repas", [])]),
    ...comptes(compte("odile", "Odile", { groupe: "paix" }), compte("tania", "Tania", { groupe: "paix" }), compte("ursule", "Ursule", { groupe: "paix" }),
      compte("wilma", "Wilma", { groupe: "" }), compte("yvan", "Yvan", { groupe: "paix" })),
  };
  const roles = (db: FakeDb, id = "paix") => (db.doc(`groupes/${id}`) as { roles: RoleGroupe[] }).roles;
  const carte = (page: Page, id: string) => page.locator(`[data-role="${id}"]`);
  async function choisir(page: Page, prenom: string) {
    await page.getByRole("searchbox", { name: "Rechercher un nom" }).fill(prenom);
    await page.getByRole("button", { name: new RegExp(`^${prenom} Z\\.`) }).click();
  }
  test.beforeEach(({ page }) => sansSheets(page));

  test("« Recharger » puis « Enregistrer » un rôle garde le titulaire ajouté par un autre ; un rôle supprimé n'est pas recréé", async ({ page }) => {
    await routeDesDroits(page, "**/api/equipes/groupes");
    const db = await signInAs(page, ADMIN, GROUPES, "/back-office/equipes?groupe=paix");
    await carte(page, "r-acc").getByRole("button", { name: "Modifier le rôle Accueil" }).click();
    const form = page.getByRole("form", { name: "Modifier le rôle" });
    db.set("groupes/paix", groupe([role("r-acc", "Accueil", [T("Odile"), T("Tania"), T("Ursule"), T("Yvan")])]));
    await form.getByRole("textbox", { name: "Nom du rôle" }).fill("Accueil du dimanche");
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await expect(form.getByRole("alert")).toContainText("entre-temps");
    await form.getByRole("button", { name: "Recharger" }).click();
    await expect(form).toContainText("4 titulaires");
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await expect(form).toBeHidden();
    expect(roles(db)[0]).toMatchObject({ nom: "Accueil du dimanche", titulaires: [T("Odile"), T("Tania"), T("Ursule"), T("Yvan")] });

    await carte(page, "r-acc").getByRole("button", { name: /^Modifier le rôle/ }).click();
    db.set("groupes/paix", groupe([]));
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await form.getByRole("button", { name: "Recharger" }).click();
    await expect(form).toContainText("0 titulaire");
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await expect(form.getByRole("alert")).toContainText("Ce rôle n'existe plus");
    expect(roles(db)).toEqual([]);
  });

  test("recopie ratée : le geste suivant renvoie aussi le compte retiré", async ({ page }) => {
    const appels = await routeDesDroits(page, "**/api/equipes/groupes", [500]);
    await signInAs(page, ADMIN, GROUPES, "/back-office/equipes?groupe=paix");
    await carte(page, "r-acc").getByRole("button", { name: "Accueil", exact: true }).click();
    const fiche = page.getByRole("dialog");
    await fiche.getByRole("button", { name: "Actions pour Odile Z." }).click();
    await page.getByRole("menuitem", { name: "Retirer" }).click();
    await expect(fiche.getByRole("alert")).toContainText("Les droits n'ont pas été recopiés");
    await fiche.getByRole("button", { name: "Ajouter un titulaire" }).click();
    await choisir(page, "Yvan");
    await expect.poll(() => appels.length).toBe(2);
    expect(appels[1].uids).toEqual(expect.arrayContaining(["odile", "yvan"]));
    await expect(fiche.getByRole("alert")).toHaveCount(0);
  });

  test("pendant la recopie, « Retirer » et « Ajouter un titulaire » attendent au lieu d'être avalés", async ({ page }) => {
    const p = porte();
    const appels = await routeDesDroits(page, "**/api/equipes/groupes", [p.attente]);
    const db = await signInAs(page, ADMIN, GROUPES, "/back-office/equipes?groupe=paix");
    await carte(page, "r-acc").getByRole("button", { name: "Accueil", exact: true }).click();
    const fiche = page.getByRole("dialog");
    await fiche.getByRole("button", { name: "Actions pour Odile Z." }).click();
    await page.getByRole("menuitem", { name: "Retirer" }).click();
    await expect.poll(() => appels.length).toBe(1);
    await expect(fiche.getByRole("button", { name: "Ajouter un titulaire" })).toBeDisabled();
    await fiche.getByRole("button", { name: "Actions pour Tania Z." }).click();
    await expect(page.getByRole("menuitem", { name: "Retirer" })).toHaveAttribute("aria-disabled", "true");
    p.ouvrir(200);
    await expect(page.getByRole("menuitem", { name: "Retirer" })).not.toHaveAttribute("aria-disabled", "true");
    await page.getByRole("menuitem", { name: "Retirer" }).click();
    await expect.poll(() => roles(db)[0].titulaires.map((x) => x.uid)).toEqual(["ursule"]);
  });

  test("une personne entrée dans Paix n'est plus offerte à Bonté", async ({ page }) => {
    const base: { db?: FakeDb } = {};
    await page.route("**/api/equipes/groupes", async (route) => {
      // Le serveur pose le groupe du compte.
      base.db!.set("users/wilma", { ...GROUPES["users/wilma"], groupe: "paix" });
      await route.fulfill({ json: { ok: true, maj: 1, ignores: [] } });
    });
    base.db = await signInAs(page, ADMIN, GROUPES, "/back-office/equipes?groupe=paix");
    await carte(page, "r-acc").getByRole("button", { name: "Ajouter un titulaire" }).click();
    await choisir(page, "Wilma");
    await expect(carte(page, "r-acc")).toContainText("Wilma Z.");
    await page.getByRole("tab", { name: "Bonté" }).click();
    await carte(page, "r-bon").getByRole("button", { name: "Ajouter un titulaire" }).click();
    await page.getByRole("searchbox", { name: "Rechercher un nom" }).fill("Wilma");
    const ligne = page.getByRole("button", { name: /^Wilma Z\./ });
    await expect(ligne).toContainText("Dans le Groupe Paix");
    await expect(ligne).toBeDisabled();
  });

  test("« Nommer » : après « Recharger », les noms relus s'affichent", async ({ page }) => {
    await routeDesDroits(page, "**/api/equipes/groupes");
    const db = await signInAs(page, ADMIN, GROUPES, "/back-office/equipes?groupe=paix");
    await page.getByRole("button", { name: "Nommer", exact: true }).click();
    const feuille = page.getByRole("dialog");
    db.set("groupes/paix", { ...GROUPES["groupes/paix"], president: T("Yvan") });
    await feuille.getByRole("button", { name: "Enregistrer" }).click();
    await feuille.getByRole("button", { name: "Recharger" }).click();
    await expect(feuille).toContainText("Yvan Z.");
    await feuille.getByRole("button", { name: "Enregistrer" }).click();
    await expect(feuille).toBeHidden();
    expect((db.doc("groupes/paix") as { president: unknown }).president).toEqual(T("Yvan"));
  });
});

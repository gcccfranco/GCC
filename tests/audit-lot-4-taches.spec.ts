import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md) : tâches et réception. Noms inventés.

const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const REFERENTE: FakeProfile = { uid: "odile", email: "odile@example.com", firstName: "Odile", lastName: "Z.", dansEquipes: ["da"], referentDe: ["da"] };
const tache = (o: Record<string, unknown> = {}) => ({
  equipe: "da", titre: "Affiche", responsableUid: null, responsableNom: "", echeance: jour(0), repetition: null, lien: "", note: "",
  prevenir: null, auteurUid: "odile", createdAt: "2026-09-01T10:00:00Z", updatedAt: "2026-09-01T10:00:00Z", ...o,
});
const fois = (date: string, etat: string, parNom = "Tania Z.") =>
  ({ date, parUid: "tania", parNom, le: `${date}T09:00:00Z`, etat, debutLe: `${date}T08:00:00Z`, equipe: "da" });
const T1 = "equipes/da/taches/t1";
const cercle = (page: Page) => page.getByRole("checkbox", { name: /^Affiche/ });
const ERREUR = "L'enregistrement a échoué. Réessaie.";
/** Coupe les écritures (ou les lectures) de Firestore ; rend de quoi rétablir. */
async function coupe(page: Page, quoi: (methode: string, url: string) => boolean) {
  const etat = { panne: true };
  await page.route(/firestore\.googleapis\.com/, (route) =>
    etat.panne && quoi(route.request().method(), route.request().url()) ? route.abort() : route.fallback());
  return etat;
}
const lecture = (m: string, url: string) => m === "POST" && url.endsWith(":runQuery");

test("changer l'échéance d'une tâche en cours déplace sa fois, sans doublon ; seuls les champs changés s'écrivent", async ({ page }) => {
  const db = await signInAs(page, REFERENTE, { [T1]: tache(), [`${T1}/fois/${jour(0)}`]: fois(jour(0), "encours") }, "/back-office/taches/da/t1");
  await page.getByRole("button", { name: "Modifier" }).click();
  // Pendant ce temps, quelqu'un écrit une note.
  db.set(T1, tache({ note: "Format A3" }));
  await page.getByLabel("Échéance").fill(jour(3));
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => db.list(`${T1}/fois`)).toEqual([`${T1}/fois/${jour(3)}`]);
  expect(db.doc(`${T1}/fois/${jour(3)}`)).toMatchObject({ etat: "encours", parNom: "Tania Z.", date: jour(3) });
  expect(db.doc(T1)).toMatchObject({ echeance: jour(3), note: "Format A3" });
  await expect(page.getByRole("radio", { name: "En cours" })).toBeChecked();
});

test("le rond d'une tâche déjà terminée par un autre ne la repasse pas « En cours »", async ({ page }) => {
  const db = await signInAs(page, REFERENTE, { [T1]: tache() }, "/taches");
  await expect(cercle(page)).toBeVisible();
  db.set(`${T1}/fois/${jour(0)}`, fois(jour(0), "terminee"));
  await cercle(page).click();
  await expect(page.getByRole("status")).toContainText("Cette tâche vient de changer");
  expect(db.doc(`${T1}/fois/${jour(0)}`)).toMatchObject({ etat: "terminee", parNom: "Tania Z." });
});

test("Tâches : une lecture ratée se dit, « Réessayer » rend la liste", async ({ page }) => {
  await signInAs(page, REFERENTE, { [T1]: tache() }, "/mes-services");
  const etat = await coupe(page, (m, url) => lecture(m, url) && url.includes("/equipes/da"));
  await page.goto("/taches");
  await expect(page.getByRole("alert").filter({ hasText: "Lecture impossible" }).first()).toBeVisible();
  await expect(page.getByText("Rien à faire pour l'instant.")).toHaveCount(0);
  etat.panne = false;
  await page.getByRole("button", { name: "Réessayer" }).first().click();
  await expect(cercle(page)).toBeVisible();
});

test("Réception : une lecture ratée ne dit pas « Aucun message »", async ({ page }) => {
  await signInAs(page, { uid: "adm", email: ADMIN_EMAIL }, {
    "reports/r1": { kind: "site", title: "Bouton muet", description: "Rien ne se passe", status: "pending", authorId: "tania", authorName: "Tania Z.", createdAt: new Date() },
  }, "/mes-services");
  const etat = { panne: true };
  await page.route(/firestore\.googleapis\.com/, (route) => {
    const corps = route.request().postData() ?? "";
    return etat.panne && /"collectionId":"(reports|songProposals)"/.test(corps) ? route.fulfill({ status: 503, json: {} }) : route.fallback();
  });
  await page.goto("/back-office/messages?onglet=reception");
  await expect(page.getByRole("alert").filter({ hasText: "Lecture impossible" })).toBeVisible();
  await expect(page.getByText(/^Aucun message pour l'instant/)).toHaveCount(0);
  etat.panne = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Bouton muet").first()).toBeVisible();
});

for (const [ou, adresse] of [["Tâches", "/taches"], ["la page de l'équipe", "/back-office/equipes/da"]] as const) {
  test(`${ou} : cocher sans réseau le dit`, async ({ page }) => {
    await signInAs(page, REFERENTE, { [T1]: tache() }, adresse);
    await expect(cercle(page)).toBeVisible();
    const etat = await coupe(page, () => true);
    await cercle(page).click();
    await expect(page.getByRole("status").filter({ hasText: ERREUR })).toBeVisible();
    await expect(cercle(page)).toHaveAttribute("aria-checked", "false");
    etat.panne = false;
    await cercle(page).click();
    await expect(cercle(page)).toHaveAttribute("aria-checked", "mixed");
  });
}

test("la relecture ratée après « Terminée » n'empêche pas de prévenir l'équipe suivante", async ({ page }) => {
  let prevenus = 0;
  await page.route("**/api/taches/fait", (r) => { prevenus++; return r.fulfill({ json: { ok: true, notified: 1, linked: true, cible: "equipe" } }); });
  await signInAs(page, REFERENTE, { [T1]: tache({ prevenir: { equipe: "medias" } }), [`${T1}/fois/${jour(0)}`]: fois(jour(0), "encours") }, "/back-office/taches/da/t1");
  await expect(page.getByRole("radio", { name: "Terminée" })).toBeVisible();
  await coupe(page, lecture);
  await page.getByRole("radio", { name: "Terminée" }).click();
  await expect.poll(() => prevenus).toBe(1);
});

test("« Créer la tâche » touché deux fois : une seule tâche ; une tâche répétée s'ouvre sur sa première fois", async ({ page }) => {
  const db = await signInAs(page, REFERENTE, {}, "/back-office/taches/da/nouvelle");
  await page.getByLabel("Titre").fill("Affiche");
  await page.getByLabel("Échéance").fill(jour(0));
  const semaine = page.getByRole("tab", { name: "Semaine" });
  if (await page.getByLabel("Répétition").and(page.locator("select")).count()) await page.locator("#tache-repetition").selectOption("semaine");
  else await semaine.or(page.getByRole("radio", { name: "Semaine" })).first().click();
  await page.getByRole("button", { name: "Créer la tâche" }).dblclick();
  await expect(page).toHaveURL(new RegExp(`/back-office/taches/da/[^/]+/?\\?date=${jour(0)}$`));
  expect(db.writes.filter((w) => w.method === "POST" && w.path.startsWith("equipes/"))).toHaveLength(1);
  await page.getByRole("radio", { name: "Terminée" }).click();
  await expect(page.getByRole("radio", { name: "Terminée" })).toBeChecked();
});

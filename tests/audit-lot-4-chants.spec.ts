import { readFileSync } from "fs";
import { expect, test, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirIdeesApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md) : proposer un chant, idées d'harmonie, cours,
// sujets de réunion. Base simulée, noms fictifs.

const MEMBRE: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V.", ...musicien("piano") };

/** Répond 503 aux requêtes `methodes` dont l'adresse suit `motif`, tant que `etat.actif`. */
async function panne(page: Page, motif: RegExp, ...methodes: string[]) {
  const etat = { actif: true };
  await page.route(motif, (route) =>
    etat.actif && methodes.includes(route.request().method())
      ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: 503, message: "x" } }) })
      : route.fallback());
  return etat;
}

// ── 38 ──────────────────────────────────────────────────────────────────────

test("38 · proposer un chant : « Annuler » et « Fermer » vident le formulaire", async ({ page }) => {
  await signInAs(page, MEMBRE, {}, "/songs");
  const ouvrir = () => page.getByRole("button", { name: "Proposer un chant" }).filter({ visible: true }).first().click();
  const feuille = page.getByRole("dialog");
  const nom = feuille.getByPlaceholder(/^ex\./).first();
  await ouvrir();
  await nom.fill("Chant essayé");
  await feuille.getByRole("button", { name: "Annuler" }).click();
  await expect(feuille).toHaveCount(0);
  await ouvrir();
  await expect(nom).toHaveValue("");
  await nom.fill("Chant proposé");
  await feuille.locator('input[type="url"]').first().fill("https://www.youtube.com/watch?v=abc");
  await feuille.getByRole("button", { name: "Envoyer" }).click();
  await feuille.getByRole("button", { name: "Fermer" }).last().click();
  await expect(feuille).toHaveCount(0);
  await ouvrir();
  await expect(nom, "un formulaire neuf, pas « envoyé »").toHaveValue("");
});

// ── 39, 122 ─────────────────────────────────────────────────────────────────

const ECHEC = "Changement non enregistré. Vérifie ta connexion, puis recommence.";

test("39 · une idée refusée par la base le dit et garde le texte ; deux touchers rapides n'en ajoutent qu'une", async ({ page }) => {
  const db = await ouvrirIdeesApp(page, MEMBRE, "hosanna");
  const etat = await panne(page, /\/documents\/harmonie\/hosanna\/idees/, "POST", "PATCH");
  await page.getByRole("button", { name: "Ajouter une idée" }).click();
  await page.getByLabel("L'idée").fill("Pont : tenir le 4 deux mesures");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("alert").filter({ hasText: ECHEC })).toBeVisible();
  await expect(page.getByLabel("L'idée")).toHaveValue("Pont : tenir le 4 deux mesures");
  etat.actif = false;
  await page.getByRole("button", { name: "Enregistrer" }).evaluate((b: HTMLButtonElement) => { b.click(); b.click(); });
  await expect(page.getByLabel("L'idée")).toHaveCount(0);
  await expect(page.getByText("Pont : tenir le 4 deux mesures")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: ECHEC })).toHaveCount(0);
  expect(db.writes.filter((w) => w.path.startsWith("harmonie/hosanna/idees"))).toHaveLength(1);
});

test("39 · « Ne marche pas sur ce chant » refusé par la base : l'idée reste, l'échec se dit", async ({ page }) => {
  await ouvrirIdeesApp(page, MEMBRE, "hosanna");
  await panne(page, /\/documents\/harmonie\/hosanna\/rejets/, "POST", "PATCH");
  const premiere = page.locator("[data-suggestion]").first();
  const id = await premiere.getAttribute("data-suggestion");
  await premiere.getByRole("button", { name: "Ne marche pas sur ce chant" }).click();
  await expect(page.getByRole("alert").filter({ hasText: ECHEC })).toBeVisible();
  await expect(page.locator(`[data-suggestion="${id}"]`)).toBeVisible();
});

test("122 · ouvrir les idées d'un chant n'oublie pas celles déjà vues ailleurs", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("harmonie-vues-u-odile")) localStorage.setItem("harmonie-vues-u-odile", JSON.stringify(["vue-ailleurs"])); });
  await ouvrirIdeesApp(page, MEMBRE, "hosanna", {
    "harmonie/hosanna/idees/i1": { texte: "Tenir le 4", avant: "", apres: "", section: "", uid: "u-autre", auteur: "Ilan P.", instrument: "piano", creeLe: "2026-10-01T10:00:00Z" },
  });
  await expect(page.getByText("Tenir le 4")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("harmonie-vues-u-odile") ?? "[]") as string[]).sort())).toEqual(["i1", "vue-ailleurs"]);
});

// ── 120, 121 ────────────────────────────────────────────────────────────────

const CHAPITRES = (JSON.parse(readFileSync("public/harmonie-cours/index.json", "utf8")) as { chapitres: { id: string; numero: number | null }[] }).chapitres;
const CH = (n: number) => CHAPITRES.find((c) => c.numero === n)!.id;

test("120 · « J'ai fini » refusé par la base : la coche revient, les autres restent, l'échec se dit", async ({ page }) => {
  await signInAs(page, MEMBRE, { [`coursProgres/${MEMBRE.uid}`]: { fini: { [CH(1)]: "2026-10-01T10:00:00.000Z" } } }, `/harmonie/cours/${CH(2)}`);
  const bas = page.locator("[data-j-ai-fini]");
  await expect(bas.getByRole("button", { name: "J'ai fini" })).toBeVisible();
  await panne(page, /\/documents\/coursProgres\//, "PATCH", "GET");
  await bas.getByRole("button", { name: "J'ai fini" }).click();
  await expect(bas.getByRole("alert")).toHaveText(ECHEC);
  await expect(bas.getByRole("button", { name: "J'ai fini" })).toBeVisible();
  await page.getByRole("link", { name: /^Théorie/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { name: "Niveau 1 · Fondations · 1 / 5" }).filter({ visible: true })).toBeVisible();
});

test("121 · deux volets : « J'ai fini » ne remplace pas la leçon qu'on lit", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, MEMBRE, {}, "/harmonie/cours");
  await expect(page.locator(`[data-chapitre="${CH(1)}"]`)).toBeVisible();
  await page.locator("[data-j-ai-fini]").getByRole("button", { name: "J'ai fini" }).click();
  await expect(page.getByText(/^Fini le /)).toBeVisible();
  await expect(page.locator(`[data-chapitre="${CH(1)}"]`)).toBeVisible();
});

// ── 86, 89 ──────────────────────────────────────────────────────────────────

const ORGA: FakeProfile = { uid: "u-lise", email: "lise@example.com", firstName: "Lise", lastName: "Morel", dansEquipes: ["da"], referentDe: ["da"] };
const reunion = (date: string) => ({
  titre: "Réunion DA", type: "loisir", pour: "equipe:da", date, heure: "20:00", heureFin: "", dateFin: "", lieu: "Salle 2", description: "", liens: [], images: [], placesMax: null, inscriptions: "fermees", organisateurUid: ORGA.uid, organisateurNom: "Lise M.", createdAt: "2026-09-01T09:00:00Z",
});
const sujet = (texte: string, ordre: number, extra: Record<string, unknown> = {}) => ({
  texte, auteurUid: ORGA.uid, auteurNom: "Lise M.", creeLe: `2026-10-0${ordre + 1}T09:00:00Z`, ordre, traite: false, reprisDans: null, repriseDe: null, ...extra,
});
const carte = (page: Page) => page.getByTestId("sujets-carte");

test("86 · un sujet repris dans une réunion supprimée redevient « non traité » ; une reprise encore là le reste", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-20T10:00:00+01:00"));
  await signInAs(page, ORGA, {
    "evenements/r-oct": reunion("2026-10-10"), "evenements/r-dec": reunion("2026-12-05"),
    "evenements/r-oct/sujets/a": sujet("Budget impression", 0, { reprisDans: "r-supprimee" }),
    "evenements/r-oct/sujets/b": sujet("Vidéo de rentrée", 1, { reprisDans: "r-dec" }),
  }, "/evenements/r-oct");
  await expect(carte(page).getByRole("listitem").filter({ hasText: "Budget impression" })).toContainText("non traité");
  await expect(carte(page).getByRole("listitem").filter({ hasText: "Vidéo de rentrée" })).toContainText("repris le 5 décembre");
});

test("86 · à la création d'une réunion : le sujet laissé par la réunion supprimée est reproposé, sauf s'il a déjà une copie ailleurs", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-20T10:00:00+01:00"));
  const b = sujet("Vidéo de rentrée", 1, { reprisDans: "r-supprimee" });
  await signInAs(page, ORGA, {
    "evenements/r-oct": reunion("2026-10-10"), "evenements/r-dec": reunion("2026-12-05"),
    "evenements/r-oct/sujets/a": sujet("Budget impression", 0, { reprisDans: "r-supprimee" }),
    "evenements/r-oct/sujets/b": b,
    "evenements/r-dec/sujets/b2": { ...b, reprisDans: null, repriseDe: { reunionId: "r-oct", date: "2026-10-10" } },
  }, "/back-office/reunions/nouvelle");
  await page.getByLabel("Nom de la réunion").fill("Réunion DA");
  await page.getByLabel("Date", { exact: true }).fill("2026-12-12");
  await page.getByLabel("Horaire", { exact: true }).fill("20:00");
  await page.getByRole("button", { name: "Créer la réunion" }).click();
  await expect(page.getByRole("alertdialog").getByRole("listitem")).toHaveText(["Budget impression"]);
});

test("89 · « traité » refusé par la base, relecture impossible : la case revient et le bon message reste", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-04T10:00:00+02:00"));
  await signInAs(page, ORGA, { "evenements/r-oct": reunion("2026-10-10"), "evenements/r-oct/sujets/a": sujet("Budget impression", 0) }, "/evenements/r-oct");
  const boite = carte(page).getByRole("checkbox", { name: /Budget impression/ });
  await expect(boite).toHaveAttribute("aria-checked", "false");
  await panne(page, /\/evenements\/r-oct(\/sujets\/|:runQuery)/, "PATCH", "POST");
  await boite.click();
  await expect(carte(page)).toContainText("Échec de l'enregistrement. Réessaie.");
  await expect(boite).toHaveAttribute("aria-checked", "false");
  await page.waitForTimeout(500);
  await expect(carte(page)).toContainText("Échec de l'enregistrement. Réessaie.");
});

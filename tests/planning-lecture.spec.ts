import { expect, test, type Page, type Route } from "@playwright/test";
import { signInAs, remplit, publie, type FakeProfile } from "./helpers/fakeSession";
import { GRILLE_CULTE, avecCases } from "../src/lib/planning/grilles";
import { fetchGrille, fetchGrilleStricte, lireGrille, oublierGrille } from "../src/lib/planning/grille";
import { reinitialiserPassage, lecturesDuPassage, relireSources } from "../src/lib/planning/lectures";
import { getPublishedQuarters } from "../src/lib/planning/releases";
import { repetitionReconnue } from "../src/lib/planning/sheets";
import { enFile } from "../src/lib/planning/file";
import { porteLeNom } from "../src/lib/planning/accueil";

// Corrections de l'audit, lot 3 (docs/spec-corrections-audit-lot-3.md) : une grille non lue ne se modifie jamais, une
// écriture refusée remet la valeur du serveur. Aucune vraie base. Noms fictifs seulement.

const ECRIVAIN: FakeProfile = { uid: "uid-ecrivain", email: "ecrivain@example.com", planningName: "Écrivain E.", ...remplit("culte", "paix", "bonte", "table") };
const JANVIER = "2027-01-17";
const DOCS = {
  [`plannings/culte/dimanches/${JANVIER}`]: { date: JANVIER, presidence: "Ruth K.", piano: "Yann M." },
  [`plannings/paix/dimanches/${JANVIER}`]: { date: JANVIER, presidence: "Ruth K." },
};

const laCase = (page: Page, date: string, colonne: string) => page.locator(`[data-case="${date}|${colonne}"]`).filter({ visible: true });
const champ = (page: Page, date: string, colonne: string) => laCase(page, date, colonne).getByRole("button").first();
const ILLISIBLE = /Planning illisible pour l'instant/;

/** `grille` répond à la lecture des dimanches d'un planning, à la place de la base simulée. */
async function ouvrir(page: Page, vers: string, grille?: (route: Route, key: string) => Promise<unknown>, qui = ECRIVAIN) {
  await page.clock.setFixedTime(new Date("2026-11-15T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, qui, DOCS, vers.startsWith("/") && grille ? "/reglages" : vers);
  if (grille) {
    await page.route(/plannings\/[^/]+:runQuery/, (r) => grille(r, r.request().url().match(/plannings\/([^/:]+):/)![1]));
    await page.goto(vers);
  }
  return db;
}
const annee2027 = (page: Page) => page.getByRole("tab", { name: "2027", exact: true }).click();
const enPanne = (r: Route) => r.fulfill({ status: 503, contentType: "application/json", body: "{}" });

async function ecrireALaMain(page: Page, date: string, colonne: string, valeur: string) {
  await champ(page, date, colonne).click();
  await page.getByRole("button", { name: "Écrire un nom sans compte…" }).click();
  const texte = page.getByRole("textbox").filter({ visible: true }).last();
  await texte.fill(valeur);
  await texte.press("Enter");
}

// ─── Écran ──────────────────────────────────────────────────────────────────

test("grille 2027 en panne : le bandeau, aucune case modifiable, rien « à remplir » ; « Réessayer » la rend", async ({ page }) => {
  let panne = true;
  await ouvrir(page, "/back-office/planning/culte", (r) => (panne ? enPanne(r) : r.fallback()));
  await annee2027(page);
  await expect(page.getByText(ILLISIBLE)).toBeVisible();
  await expect(page.locator(`[data-date-cell="${JANVIER}"], [data-date-carte="${JANVIER}"]`).filter({ visible: true })).toBeVisible();
  await expect(laCase(page, JANVIER, "presidence").getByRole("button")).toHaveCount(0);
  await expect(page.getByText(/cases? vides?/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Publier le/ })).toHaveCount(0);
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(champ(page, JANVIER, "presidence")).toContainText("Ruth K.");
  await expect(page.getByText(ILLISIBLE)).toHaveCount(0);
});

test("grille 2027 lente : rien n'est modifiable avant la réponse", async ({ page }) => {
  let repondre = () => {};
  const attente = new Promise<void>((ok) => { repondre = ok; });
  await ouvrir(page, "/back-office/planning/culte", async (r) => { await attente; return r.fallback(); });
  await page.waitForTimeout(800);
  await expect(page.locator("[data-case] button")).toHaveCount(0);
  repondre();
  await annee2027(page);
  await expect(champ(page, JANVIER, "presidence")).toContainText("Ruth K.");
});

test("Groupes : la grille de Paix en panne ne bloque que Paix", async ({ page }) => {
  await ouvrir(page, "/back-office/planning/groupes?groupe=paix", (r, key) => (key === "paix" ? enPanne(r) : r.fallback()));
  await annee2027(page);
  await expect(page.getByText(ILLISIBLE)).toBeVisible();
  await expect(laCase(page, JANVIER, "presidence").getByRole("button")).toHaveCount(0);
  await page.goto("/back-office/planning/groupes?groupe=bonte");
  await annee2027(page);
  await expect(champ(page, JANVIER, "presidence")).toBeVisible();
  await expect(page.getByText(ILLISIBLE)).toHaveCount(0);
});

for (const [statut, texte] of [[503, /le serveur ne répond pas/], [403, /tu n’as plus le droit/]] as const) {
  test(`écriture refusée (${statut}) : la raison est la bonne et la valeur du serveur revient`, async ({ page }) => {
    await ouvrir(page, "/back-office/planning/culte");
    await annee2027(page);
    await ecrireALaMain(page, JANVIER, "piano", "Zoé T.");
    await expect(champ(page, JANVIER, "piano")).toContainText("Zoé T.");
    await page.waitForTimeout(300);
    await page.route(/\/dimanches\/2027-01-17/, (r) => r.request().method() === "PATCH"
      ? r.fulfill({ status: statut, contentType: "application/json", body: JSON.stringify({ error: { message: "refus simulé" } }) }) : r.fallback());
    await ecrireALaMain(page, JANVIER, "piano", "Anaïs P.");
    await expect(page.getByTestId("refus-grille")).toContainText(texte);
    await expect(champ(page, JANVIER, "piano"), "la dernière valeur enregistrée, pas celle de l'ouverture").toContainText("Zoé T.");
  });
}

test("Groupes : une case écrite reste affichée après un aller-retour vers un autre groupe", async ({ page }) => {
  await ouvrir(page, "/back-office/planning/groupes?groupe=paix");
  await annee2027(page);
  await ecrireALaMain(page, JANVIER, "presidence", "Zoé T.");
  await expect(champ(page, JANVIER, "presidence")).toContainText("Zoé T.");
  await page.getByRole("tab", { name: /Bonté/ }).click();
  await expect(champ(page, JANVIER, "presidence")).not.toContainText("Zoé T.");
  await page.getByRole("tab", { name: /Paix/ }).click();
  await expect(champ(page, JANVIER, "presidence")).toContainText("Zoé T.");
});

test("Entrée pendant une saisie en pinyin ne valide pas la case", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await champ(page, JANVIER, "piano").click();
  await page.getByRole("button", { name: "Écrire un nom sans compte…" }).click();
  const texte = page.getByRole("textbox").filter({ visible: true }).last();
  await texte.fill("wang");
  await texte.evaluate((el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true })));
  await expect(texte).toBeVisible();
  expect(db.writes.filter((w) => w.path.startsWith("plannings/culte/dimanches"))).toHaveLength(0);
});

test("publier le T1 puis passer au T2 pendant l'envoi : l'état annoncé est celui du T1", async ({ page }) => {
  const qui: FakeProfile = { ...ECRIVAIN, ...publie("culte"), ...remplit("culte") };
  let liberer = () => {};
  const attente = new Promise<void>((ok) => { liberer = ok; });
  const envois: { tri?: string }[] = [];
  await page.route("**/api/planning/release", async (r) => { await attente; await r.fulfill({ json: { published: ["T1"], notified: true } }); });
  await page.route("**/api/planning/changements", async (r) => { envois.push(r.request().postDataJSON()); await r.fulfill({ json: { ok: true } }); });
  await ouvrir(page, "/back-office/planning/culte", undefined, qui);
  await annee2027(page);
  const bouton = page.getByRole("button", { name: /Publier le T1/ }).first();
  test.skip(!(await bouton.isVisible()), "publication hors de l'écran sur cette disposition");
  await bouton.click();
  await page.getByRole("button", { name: /Publier le T1/ }).last().click();
  await page.getByRole("tab", { name: /T2/ }).click();
  liberer();
  await page.waitForTimeout(500);
  expect(envois.every((e) => e.tri !== "T2"), "rien au nom du T2").toBe(true);
});

// ─── Sans navigateur ────────────────────────────────────────────────────────

test.describe("lectures, sans navigateur", () => {
  test.describe.configure({ mode: "serial" });
  const vraiFetch = globalThis.fetch;
  test.afterEach(() => { globalThis.fetch = vraiFetch; oublierGrille("culte"); });
  const doc = (presidence: string) => [{ document: { fields: { date: { stringValue: JANVIER }, presidence: { stringValue: presidence } } } }];
  const repondre = (f: () => Response | Promise<Response>) => { globalThis.fetch = (async () => f()) as typeof fetch; };

  test("une grille en panne n'est pas « lue » ; la lecture stricte échoue ; le journal la nomme et la relit", async () => {
    reinitialiserPassage();
    repondre(() => new Response("{}", { status: 503 }));
    expect(await lireGrille("culte")).toMatchObject({ rows: [], lue: false, copie: false });
    expect(await fetchGrille("culte")).toEqual([]);
    await expect(fetchGrilleStricte("culte")).rejects.toThrow();
    expect(lecturesDuPassage().echecs).toContain("grille culte");
    repondre(() => Response.json(doc("Ruth K.")));
    expect(await relireSources(["grille culte"])).toEqual([]);
    expect(await lireGrille("culte")).toMatchObject({ lue: true });
  });

  test("une lecture partie avant une écriture n'entre pas dans le cache", async () => {
    let finir = (_: Response) => {};
    repondre(() => new Promise<Response>((ok) => { finir = ok; }));
    const ancienne = fetchGrille("culte");
    oublierGrille("culte");
    finir(Response.json(doc("Avant A.")));
    await ancienne;
    repondre(() => Response.json(doc("Après B.")));
    expect((await fetchGrille("culte"))[0]).toContain("Après B.");
  });

  test("publication : absente = rien de publié ; en panne = rien, mais au journal", async () => {
    reinitialiserPassage();
    repondre(() => new Response("{}", { status: 404 }));
    expect(await getPublishedQuarters("culte", 2027)).toEqual([]);
    expect(lecturesDuPassage().echecs).toEqual([]);
    repondre(() => new Response("{}", { status: 500 }));
    expect(await getPublishedQuarters("culte", 2027)).toEqual([]);
    expect(lecturesDuPassage().echecs).toEqual(["publication culte 2027"]);
  });
});

test("enFile : dans l'ordre, et un échec n'arrête pas la suite", async () => {
  const ordre: number[] = [];
  const un = enFile("essai", async () => { await new Promise((ok) => setTimeout(ok, 20)); ordre.push(1); throw new Error("raté"); });
  const deux = enFile("essai", async () => { ordre.push(2); return "ok"; });
  await expect(un).rejects.toThrow("raté");
  expect(await deux).toBe("ok");
  expect(ordre).toEqual([1, 2]);
});

test("avecCases : remplace la case d'une date, ajoute une date absente à sa place", () => {
  const index = GRILLE_CULTE.colonnes.find((c) => c.cle === "piano")!.index;
  const rows = avecCases(GRILLE_CULTE, [["2027-01-03"], ["2027-01-17"]], "2027-01-10", { piano: "Yann M." });
  expect(rows.map((r) => r[0])).toEqual(["2027-01-03", "2027-01-10", "2027-01-17"]);
  expect(rows[1][index]).toBe("Yann M.");
  expect(avecCases(GRILLE_CULTE, rows, "2027-01-10", { piano: "" })[1][index]).toBe("");
});

test("répétition du Campus : JJ/MM accepté, date impossible ou texte signalés", () => {
  expect(repetitionReconnue("12/01 19:00 Salle A", "2027-01-17")).toBe(true);
  expect(repetitionReconnue("12/01/2027 19:00", "2027-01-17")).toBe(true);
  expect(repetitionReconnue("", "2027-01-17")).toBe(true);
  expect(repetitionReconnue("31/02 19:00", "2027-01-17")).toBe(false);
  expect(repetitionReconnue("samedi soir", "2027-01-17")).toBe(false);
});

test("porteLeNom : tous les séparateurs du planning", () => {
  for (const c of ["Piano : Yann M., Guitare : Zoé T.", "Zoé T. / Yann M.", "Zoé T.；Yann M.", "Yann M."]) expect(porteLeNom(c, "Yann M."), c).toBe(true);
  expect(porteLeNom("Yannick M.", "Yann M.")).toBe(false);
});

import { expect, test, type Page } from "@playwright/test";
import { signInAs, remplit, type FakeDb, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, suite du lot 3 (docs/spec-corrections-audit-lot-3.md) : un geste relit les dimanches avant
// d'écrire, un refus se dit même hors de sa grille, une relecture ratée garde l'écran. Aucune vraie base. Noms fictifs.

const ECRIVAIN: FakeProfile = {
  uid: "uid-ecrivain", email: "ecrivain@example.com", planningName: "Écrivain E.", ...remplit("culte", "paix", "bonte", "interfranco"),
};
const DOCS: Record<string, Record<string, unknown>> = {
  "plannings/culte/dimanches/2027-01-10": { date: "2027-01-10", piano: "Yann M." },
  "plannings/paix/dimanches/2027-01-10": { date: "2027-01-10", presidence: "Ruth K." },
};
const laCase = (page: Page, date: string, colonne: string) => page.locator(`[data-case="${date}|${colonne}"]`).filter({ visible: true });
const piano = (db: FakeDb, date: string) => db.doc(`plannings/culte/dimanches/${date}`)?.piano;
const banniere = (page: Page) => page.getByTestId("banniere-geste");
const enPanne = { status: 503, contentType: "application/json", body: "{}" };
const DU_DIMANCHE = /\/dimanches\/\d{4}-\d{2}-\d{2}/;

async function ouvrir(page: Page, vers: string, docs = DOCS, le = "2026-11-15T10:00:00", qui = ECRIVAIN) {
  await page.clock.setFixedTime(new Date(le));
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  return signInAs(page, qui, docs, vers);
}
const annee2027 = (page: Page) => page.getByRole("tab", { name: "2027", exact: true }).click();
async function remplirBas(page: Page, colonne = "piano") {
  await laCase(page, "2027-01-10", colonne).getByRole("button").first().click();
  await page.getByRole("button", { name: /Remplir vers le bas/ }).click();
}

test("« Remplir vers le bas » laisse les noms posés par quelqu'un d'autre depuis l'ouverture, et le dit", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  db.set("plannings/culte/dimanches/2027-01-24", { date: "2027-01-24", piano: "Zoé T." });
  db.set("plannings/culte/dimanches/2027-01-31", { date: "2027-01-31", piano: "Hugo L.", sono: "Alice Q." });
  await remplirBas(page);
  await expect(banniere(page)).toContainText("Yann M. mis dans 9 cases");
  await expect(banniere(page)).toContainText("2 cases changées entre-temps par quelqu'un d'autre, laissées telles quelles.");
  expect([piano(db, "2027-01-24"), piano(db, "2027-01-31"), piano(db, "2027-02-07")]).toEqual(["Zoé T.", "Hugo L.", "Yann M."]);
  await expect(laCase(page, "2027-01-24", "piano")).toContainText("Zoé T.");
  // « Annuler » ne touche que ce que le geste a écrit.
  await banniere(page).getByRole("button", { name: "Annuler" }).click();
  await expect.poll(() => piano(db, "2027-03-28")).toBe("");
  expect(piano(db, "2027-01-24")).toBe("Zoé T.");
});

test("un dimanche écrit par quelqu'un d'autre au milieu du geste est relu avant d'être écrit", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte", { ...DOCS, "plannings/culte/dimanches/2027-01-24": { date: "2027-01-24", sono: "Alice Q." } });
  await annee2027(page);
  await expect(laCase(page, "2027-01-24", "sono")).toContainText("Alice Q.");
  let pose = false;
  await page.route(DU_DIMANCHE, (r) => {
    // Le premier dimanche du geste part : l'autre personne écrit le suivant à cet instant.
    if (!pose && r.request().method() === "PATCH") { pose = true; db.set("plannings/culte/dimanches/2027-01-24", { date: "2027-01-24", sono: "Alice Q.", piano: "Zoé T." }); }
    return r.fallback();
  });
  await remplirBas(page);
  await expect(banniere(page)).toContainText("1 case changée entre-temps");
  expect(piano(db, "2027-01-24")).toBe("Zoé T.");
  expect(piano(db, "2027-01-31")).toBe("Yann M.");
});

test("un dimanche créé par quelqu'un d'autre au milieu du geste garde son nom ; une date retirée n'est pas recréée", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte", { ...DOCS, "plannings/culte/dimanches/2027-01-31": { date: "2027-01-31", sono: "Alice Q." } });
  await annee2027(page);
  await expect(laCase(page, "2027-01-31", "sono")).toContainText("Alice Q.");
  let pose = false;
  await page.route(DU_DIMANCHE, (r) => {
    if (!pose && r.request().method() === "PATCH") {
      pose = true;
      db.set("plannings/culte/dimanches/2027-01-24", { date: "2027-01-24", piano: "Zoé T." });
      db.supprimer("plannings/culte/dimanches/2027-01-31");
    }
    return r.fallback();
  });
  await remplirBas(page);
  await expect(banniere(page)).toContainText("2 cases changées entre-temps");
  expect(piano(db, "2027-01-24")).toBe("Zoé T.");
  expect(db.doc("plannings/culte/dimanches/2027-01-31")).toBeUndefined();
  expect(piano(db, "2027-02-07")).toBe("Yann M.");
});

test("relecture impossible avant un geste : rien n'est écrit, et l'écran le dit", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  await page.route(/plannings\/culte:runQuery/, (r) => r.fulfill(enPanne));
  await remplirBas(page);
  await expect(page.getByTestId("refus-grille")).toContainText("le serveur ne répond pas");
  expect(db.writes.filter((w) => w.path.startsWith("plannings/culte/dimanches"))).toHaveLength(0);
  await expect(laCase(page, "2027-01-17", "piano")).not.toContainText("Yann M.");
});

test("réponse perdue alors que le dimanche est écrit : le geste continue comme si elle était arrivée", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  await page.route(/\/dimanches\/2027-01-24/, (r) => {
    if (r.request().method() !== "PATCH") return r.fallback();
    db.set("plannings/culte/dimanches/2027-01-24", { date: "2027-01-24", piano: "Yann M." });
    return r.abort();
  });
  await remplirBas(page);
  await expect(banniere(page)).toContainText("Yann M. mis dans 11 cases");
  await expect(page.getByTestId("refus-grille")).toHaveCount(0);
});

test("réponse perdue et relecture impossible : le dimanche est « à vérifier », et « Annuler » le remet aussi", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  let coupe = true, partie = false;
  await page.route(/plannings\/culte:runQuery/, (r) => (coupe && partie ? r.abort() : r.fallback()));
  await page.route(/\/dimanches\/2027-01-24/, (r) => {
    if (!coupe || r.request().method() !== "PATCH") return r.fallback();
    partie = true;
    db.set("plannings/culte/dimanches/2027-01-24", { date: "2027-01-24", piano: "Yann M." });
    return r.abort();
  });
  await remplirBas(page);
  await expect(banniere(page)).toContainText("Yann M. mis dans 1 case");
  await expect(banniere(page)).toContainText("Dimanche 24/1 : le serveur n'a pas répondu, à vérifier.");
  coupe = false;
  await banniere(page).getByRole("button", { name: "Annuler" }).click();
  await expect.poll(() => [piano(db, "2027-01-17"), piano(db, "2027-01-24")]).toEqual(["", ""]);
});

test("un refus arrivé après être passé à une autre page se dit quand même", async ({ page }) => {
  await ouvrir(page, "/back-office/planning/groupes?groupe=paix");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "presidence")).toContainText("Ruth K.");
  let liberer = () => {};
  const attente = new Promise<void>((ok) => { liberer = ok; });
  await page.route(DU_DIMANCHE, async (r) => { if (r.request().method() !== "PATCH") return r.fallback(); await attente; return r.fulfill(enPanne); });
  await remplirBas(page, "presidence");
  await page.getByRole("tab", { name: /Bonté/ }).click();
  await expect(page).toHaveURL(/groupe=bonte/);
  liberer();
  const dit = page.getByTestId("refus-tardif");
  await expect(dit).toContainText("Groupe Paix");
  await expect(dit).toContainText("Tout n'a pas été enregistré.");
  if (test.info().project.name !== "telephone") { // au téléphone, la langue se change ailleurs que sur cette page
    await page.getByRole("button", { name: "切换为中文" }).filter({ visible: true }).first().click();
    await expect(dit).toContainText("和平团契");
  }
  await dit.getByRole("button", { name: /^(Fermer|关闭)$/ }).click();
  await expect(dit).toHaveCount(0);
});

test("changer de trimestre pendant un geste : sa bannière ne paraît pas sur l'autre trimestre", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  let liberer = () => {};
  const attente = new Promise<void>((ok) => { liberer = ok; });
  await page.route(DU_DIMANCHE, async (r) => { await attente; return r.fallback(); });
  await remplirBas(page);
  await page.getByRole("tab", { name: /T2/ }).click();
  await expect(laCase(page, "2027-04-04", "piano")).toBeVisible();
  liberer();
  await expect.poll(() => piano(db, "2027-03-28")).toBe("Yann M.");
  await page.waitForTimeout(300);
  await expect(banniere(page)).toHaveCount(0);
});

test("« N cases vides » suit ce qu'on écrit ; « Choisir » propose un nom qu'on vient d'écrire", async ({ page }) => {
  await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  const vides = async () => Number((await page.getByText(/\d+ cases vides/).first().textContent())!.match(/(\d+) cases vides/)![1]);
  await expect(laCase(page, "2027-01-10", "piano")).toContainText("Yann M.");
  const avant = await vides();
  await remplirBas(page);
  await expect(banniere(page)).toBeVisible();
  expect(await vides()).toBe(avant - 11);
  await laCase(page, "2027-01-10", "orateur").getByRole("button").first().click();
  await page.getByRole("button", { name: "Écrire un nom sans compte…" }).click();
  const texte = page.getByRole("textbox").filter({ visible: true }).last();
  await texte.fill("Invité V.");
  await texte.press("Enter");
  await laCase(page, "2027-01-17", "orateur").getByRole("button").first().click();
  await page.getByRole("combobox", { name: /Chercher/ }).fill("Invit");
  await expect(page.getByRole("option", { name: /Invité V\./ })).toBeVisible();
});

test("Interfranco : une relecture ratée après un retrait garde les autres dates et montre le bandeau", async ({ page }) => {
  const date = (d: string) => ({ [`plannings/interfranco/dimanches/${d}`]: { date: d, piano: "Yann M." } });
  await ouvrir(page, "/back-office/planning/interfranco", { ...date("2027-01-17"), ...date("2027-02-21") });
  await annee2027(page);
  await expect(laCase(page, "2027-01-17", "piano")).toContainText("Yann M.");
  await page.route(/plannings\/interfranco:runQuery/, (r) => r.fulfill(enPanne));
  await page.getByRole("button", { name: "Retirer ce dimanche" }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByText(/Planning illisible pour l'instant/)).toBeVisible();
  await expect(laCase(page, "2027-02-21", "piano")).toContainText("Yann M.");
  await expect(laCase(page, "2027-01-17", "piano")).toHaveCount(0);
  await expect(page.getByText(/Aucun dimanche posé/)).toHaveCount(0);
});

test("Groupes : tant que l'Interfranco n'est pas lu, la présidence ne se modifie pas", async ({ page }) => {
  await ouvrir(page, "/reglages");
  await page.route(/plannings\/interfranco:runQuery/, (r) => r.fulfill(enPanne));
  await page.goto("/back-office/planning/groupes?groupe=paix");
  await annee2027(page);
  await expect(page.getByText(/Planning illisible pour l'instant/)).toBeVisible();
  await expect(laCase(page, "2027-01-10", "presidence").getByRole("button")).toHaveCount(0);
});

test("« Historique » dit qu'il est vide, et qu'il n'a pas pu être lu", async ({ page }) => {
  await ouvrir(page, "/back-office/planning/culte");
  const bouton = page.getByRole("button", { name: "Historique des modifications" });
  await bouton.click();
  await expect(page.getByText("Aucune modification pour l'instant.")).toBeVisible();
  await bouton.click();
  let panne = true;
  await page.route(/plannings\/culte:runQuery/, (r) => (panne && r.request().postData()?.includes("history") ? r.fulfill(enPanne) : r.fallback()));
  await bouton.click();
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
  await expect(page.getByText("Aucune modification pour l'instant.")).toHaveCount(0);
  panne = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Aucune modification pour l'instant.")).toBeVisible();
});

test("petit déj : une personne inscrite entre-temps n'est pas ajoutée deux fois ; une ligne disparue se dit", async ({ page }) => {
  const ligne = (nom: string) => ({ dimanche: "2026-11-22", nom, uid: "", auteurUid: "uid-autre", creeLe: "2026-11-01T10:00:00.000Z", modifieLe: "2026-11-01T10:00:00.000Z" });
  const db = await ouvrir(page, "/back-office/planning/table", { "petitDej/a": ligne("Ruth K.") }, undefined, { ...ECRIVAIN, responsabilites: ["planning:table"] });
  const c = laCase(page, "2026-11-22", "petitDej");
  await expect(c.getByRole("button", { name: "Ruth K.", exact: true })).toBeVisible();
  db.set("petitDej/b", ligne("Zoé T."));
  await c.getByRole("button", { name: "Ajouter au petit déj" }).click();
  await page.getByRole("textbox", { name: "Ajouter au petit déj" }).fill("Zoé T., Hugo L.");
  await page.keyboard.press("Enter");
  await expect(c.getByRole("button", { name: "Hugo L.", exact: true })).toBeVisible();
  expect(db.list("petitDej").filter((p) => db.doc(p)?.nom === "Zoé T.")).toHaveLength(1);
  await c.getByRole("button", { name: "Ruth K.", exact: true }).click();
  await page.getByRole("textbox", { name: "Modifier" }).fill("Ruth KX.");
  db.supprimer("petitDej/a");
  await page.keyboard.press("Enter");
  await expect(c.getByText("Cette ligne vient d'être retirée par quelqu'un d'autre.")).toBeVisible();
  expect(db.doc("petitDej/a")).toBeUndefined();
});

// ─── Une date demandée que la page ne peut pas montrer ──────────────────────

const MEMBRE: FakeProfile = { uid: "uid-membre", email: "membre@example.com", planningName: "Membre M." };

test("« Voir dans le planning » pour janvier 2027 non publié : la période en cours, et un mot qui le dit", async ({ page }) => {
  await ouvrir(page, "/planning/culte?date=2027-01-03", { "plannings/culte/dimanches/2026-12-27": { date: "2026-12-27", piano: "Yann M." } }, "2026-12-30T10:00:00", MEMBRE);
  await expect(page.getByTestId("date-non-publiee")).toContainText(/3 janvier 2027 n'est pas encore publié/i);
  await expect(page.locator("[data-case^='2026-12-27']").filter({ visible: true }).first()).toBeVisible();
  await expect(page.locator("[data-case^='2026-01']")).toHaveCount(0);
});

test("Prépa. Table : le prochain dimanche s'ouvre même dans une année où rien n'est rempli", async ({ page }) => {
  await ouvrir(page, "/planning/table?date=2027-01-03", {}, "2026-12-30T10:00:00", MEMBRE);
  await expect(page.locator("[data-dimanche='2027-01-03']").getByRole("button", { name: "Je m'inscris" })).toBeVisible();
  await expect(page.getByTestId("date-non-publiee")).toHaveCount(0);
});

// ─── Clavier et doigt (ordinateur : pointeur fin) ───────────────────────────

test("ordinateur — Tab puis Entrée ou ⌫ agit sur la case atteinte ; Entrée tenue ne choisit rien", async ({ page }) => {
  test.skip(test.info().project.name !== "ordinateur", "clavier : ordinateur");
  const db = await ouvrir(page, "/back-office/planning/culte", { "plannings/culte/dimanches/2027-01-10": { date: "2027-01-10", piano: "Yann M.", guitare: "Zoé T." } });
  await annee2027(page);
  await laCase(page, "2027-01-10", "piano").click();
  await page.keyboard.press("Escape");
  await laCase(page, "2027-01-10", "piano").getByRole("button").focus();
  await page.keyboard.press("Tab");
  await expect(laCase(page, "2027-01-10", "guitare")).toHaveAttribute("data-selection", "ancre");
  await page.keyboard.press("Backspace");
  await expect.poll(() => db.doc("plannings/culte/dimanches/2027-01-10")?.guitare).toBe("");
  expect(piano(db, "2027-01-10")).toBe("Yann M.");
  await expect(banniere(page)).toContainText("1 case vidée.");
  // Entrée tenue : le menu reste ouvert, le nom ne change pas.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.down("Enter");
  await expect(page.getByRole("combobox", { name: /Chercher/ })).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByRole("combobox", { name: /Chercher/ })).toBeVisible();
  expect(piano(db, "2027-01-10")).toBe("Yann M.");
});

test("ordinateur — touchée du doigt, la barre de sélection montre des boutons, pas de raccourcis", async ({ page }) => {
  test.skip(test.info().project.name !== "ordinateur", "un pointeur fin et un doigt sur le même appareil");
  const db = await ouvrir(page, "/back-office/planning/culte");
  await annee2027(page);
  await laCase(page, "2027-01-10", "piano").click();
  await page.keyboard.press("Escape");
  const barre = page.getByTestId("barre-selection");
  await expect(barre).toContainText(/(⌘|Ctrl\+)C/);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true })));
  await expect(barre).not.toContainText(/⌘|Ctrl|⌫/);
  // `dispatchEvent` : un vrai clic de souris remettrait les raccourcis.
  await barre.getByRole("button", { name: "Vider" }).dispatchEvent("click");
  await expect.poll(() => piano(db, "2027-01-10")).toBe("");
});

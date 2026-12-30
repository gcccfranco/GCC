import { expect, test, type Page, type Request } from "@playwright/test";
import { desinscrire } from "../src/lib/evenements/serveur";
import { coordination, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { interdireDialoguesNatifs } from "./helpers/agencement";
import { cheminDe, collectionLue, panne, retenir } from "./helpers/pannes";

// Audit, lot 2 (docs/spec-corrections-audit-lot-2.md), Évènements : la saisie ne se perd pas, une page quittée n'écrit plus,
// seuls les champs changés s'écrivent, une lecture ratée se dit. Tout est simulé ; personnes fictives.

const LE = "2099-09-01T10:00:00Z";
const REPAS = {
  titre: "Repas d'automne", type: "loisir", pour: "eglise", date: "2099-10-10", heure: "12:30", heureFin: "14:00", dateFin: "", lieu: "Parc",
  description: "", liens: [], images: [], placesMax: 30, inscriptions: "ouvertes", inscriptionDebut: "", inscriptionFin: "", sansCompte: false,
  lienExterne: "", contact: "", organisateurUid: "uid-odile", organisateurNom: "Odile P.", epingle: false, expiresAt: null, inscrits: 1, createdAt: LE, updatedAt: LE,
};
const DOCS: Record<string, Record<string, unknown>> = {
  "evenements/repas": REPAS,
  "evenements/repas/inscriptions/uid-hugo": { uid: "uid-hugo", nom: "Hugo Lambert", invites: 0, createdAt: LE },
};
const COORD: FakeProfile = { uid: "uid-sidonie", email: "sidonie@example.com", firstName: "Sidonie", lastName: "Arnaud", ...coordination() };
const HUGO: FakeProfile = { uid: "uid-hugo", email: "hugo@example.com", firstName: "Hugo", lastName: "Lambert" };

async function ouvrir(page: Page, to: string, qui: FakeProfile = COORD, docs: Record<string, Record<string, unknown>> = {}): Promise<FakeDb> {
  interdireDialoguesNatifs(page);
  await page.route("**/api/push/notify-evenement", (route) => route.fulfill({ json: { ok: true } }));
  return signInAs(page, qui, { ...DOCS, ...docs }, to);
}
const evenementsCrees = (db: FakeDb) => db.writes.filter((w) => w.method === "POST" && /^evenements\/[^/]+$/.test(w.path));
const corrections = (db: FakeDb) => db.writes.filter((w) => w.method === "PATCH" && w.path === "evenements/repas");
const MODIFIER = "/back-office/evenements/repas/modifier";
const enregistrer = (page: Page) => page.getByRole("button", { name: "Enregistrer", exact: true });

test("n° 95 : « Prévenir les membres » décoché le reste quand on change la catégorie", async ({ page }) => {
  await ouvrir(page, "/back-office/evenements/nouveau");
  const prevenir = page.getByRole("switch", { name: "Prévenir les membres" });
  await page.getByLabel("Catégorie").selectOption("loisir");
  await expect(prevenir).toBeChecked();
  await prevenir.click();
  await page.getByLabel("Catégorie").selectOption("musique");
  await expect(prevenir).not.toBeChecked();
});

test("n° 198 : passer par « Info » puis revenir garde la date et les inscriptions", async ({ page }) => {
  const db = await ouvrir(page, MODIFIER);
  await page.getByLabel("Catégorie").selectOption("info");
  await expect(page.getByLabel("Date", { exact: true })).toHaveCount(0);
  await page.getByLabel("Catégorie").selectOption("musique");
  await expect(page.getByLabel("Date", { exact: true })).toHaveValue("2099-10-10");
  await enregistrer(page).click();
  await expect.poll(() => corrections(db).length).toBe(1);
  expect(db.doc("evenements/repas")).toMatchObject({ type: "musique", date: "2099-10-10", heure: "12:30", inscriptions: "ouvertes", placesMax: 30 });
});

test("n° 96 : pendant l'enregistrement « Annuler » attend ; la page quittée, rien ne s'écrit", async ({ page }) => {
  const db = await ouvrir(page, "/back-office/evenements/nouveau");
  await page.getByLabel("Nom de l'évènement").fill("Atelier vitrail");
  await page.getByLabel("Public").selectOption({ index: 1 });
  await page.getByLabel("Date", { exact: true }).fill("2099-11-02");
  await page.getByLabel("Réserver une salle ?").selectOption("paix");
  await page.getByLabel("Heure de début", { exact: true }).fill("14:00");
  await page.getByLabel("Heure de fin", { exact: true }).fill("16:00");
  const salles = await retenir(page, (r) => collectionLue(r) === "reservations");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await expect.poll(salles.retenues).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Annuler", exact: true })).toBeDisabled();
  // Partie par un lien, sans rechargement : la vérification répond après.
  const reponse = page.waitForResponse((r) => collectionLue(r.request()) === "reservations");
  await page.getByRole("link", { name: "Calendrier", exact: true }).first().click();
  await expect(page.getByLabel("Nom de l'évènement")).toHaveCount(0);
  salles.lacher();
  await reponse;
  await page.waitForTimeout(500);
  expect(evenementsCrees(db)).toEqual([]);
});

test("n° 97 : « Enregistrer » n'écrit que ce qui a changé ; les inscriptions fermées par un autre le restent", async ({ page }) => {
  const db = await ouvrir(page, MODIFIER);
  await page.getByLabel("Description").fill("Apporte un plat.");
  db.set("evenements/repas", { ...REPAS, inscriptions: "fermees", date: "2099-10-11" });
  await enregistrer(page).click();
  await expect.poll(() => corrections(db).length).toBe(1);
  expect(Object.keys(corrections(db)[0].data).sort()).toEqual(["description", "updatedAt"]);
  expect(db.doc("evenements/repas")).toMatchObject({ inscriptions: "fermees", date: "2099-10-11", description: "Apporte un plat." });
});

test("n° 97 : changer l'heure d'un évènement qu'un autre a déplacé est refusé, et se dit", async ({ page }) => {
  const db = await ouvrir(page, MODIFIER);
  await page.getByLabel("Horaire", { exact: true }).fill("13:00");
  db.set("evenements/repas", { ...REPAS, date: "2099-10-11" });
  await enregistrer(page).click();
  await expect(page.getByText("L'évènement a été déplacé ou supprimé entre-temps. Recharge la page.")).toBeVisible();
  expect(corrections(db)).toEqual([]);
});

test("n° 98 : en deux volets, le badge « Inscrit » de la liste suit la désinscription", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const db = await ouvrir(page, "/evenements/repas", HUGO);
  await page.route("**/api/evenements/desinscription", (route) => {
    db.set("evenements/repas", { ...REPAS, inscrits: 0 });
    db.supprimer("evenements/repas/inscriptions/uid-hugo");
    return route.fulfill({ json: { ok: true, inscrits: 0, invites: [] } });
  });
  const liste = page.getByRole("link", { name: /Repas d'automne/ }).first();
  await expect(liste).toContainText("Inscrit");
  await page.getByRole("button", { name: "Me désinscrire" }).click();
  await expect(page.getByRole("button", { name: "S'inscrire" })).toBeVisible();
  await expect(liste).not.toContainText("Inscrit");
});

test("n° 199 : mon inscription illisible n'est ni « Inscrit » ni « S'inscrire » ; « Réessayer » la lit", async ({ page }) => {
  await ouvrir(page, "/evenements", HUGO);
  const p = await panne(page, (r) => r.method() === "GET" && cheminDe(r).includes("/inscriptions/"));
  await page.goto("/evenements/repas");
  const alerte = page.getByRole("alert").filter({ hasText: "Ton inscription n'a pas pu être lue." });
  await expect(alerte).toBeVisible();
  await expect(page.getByRole("button", { name: "S'inscrire" })).toHaveCount(0);
  p.active = false;
  await alerte.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByTestId("fiche-carte").getByText("Inscrit", { exact: true })).toBeVisible();
});

test("Relecture : en deux volets, l'échec tardif d'une fiche quittée ne remplace pas celle qu'on lit", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ouvrir(page, "/evenements", COORD, { "evenements/foot": { ...REPAS, titre: "Foot au parc", date: "2099-10-12" } });
  await expect(page.getByRole("link", { name: /Foot au parc/ })).toBeVisible();
  const lectureDe = (id: string) => (r: Request) => r.method() === "GET" && cheminDe(r) === `evenements/${id}`;
  const p = await panne(page, lectureDe("foot"));
  const tard = await retenir(page, lectureDe("foot"));
  await page.getByRole("link", { name: /Foot au parc/ }).click();
  await expect.poll(tard.retenues).toBe(1);
  await page.getByRole("link", { name: /Repas d'automne/ }).click();
  await expect(page.getByRole("heading", { name: "Repas d'automne", level: 2 })).toBeVisible();
  tard.lacher();
  await expect.poll(() => p.refus).toBe(1);
  await page.waitForTimeout(300);
  await expect(page.getByText("L'évènement n'a pas pu être lu.")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Repas d'automne", level: 2 })).toBeVisible();
});

test("n° 199 : au Back-Office, une liste d'inscrits illisible se dit", async ({ page }) => {
  await ouvrir(page, "/back-office/evenements");
  const p = await panne(page, (r) => collectionLue(r) === "inscriptions");
  await page.goto("/back-office/evenements/repas");
  const alerte = page.getByRole("alert").filter({ hasText: "La liste des inscrits n'a pas pu être lue." });
  await expect(alerte).toBeVisible();
  p.active = false;
  await alerte.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Hugo Lambert").first()).toBeVisible();
});

for (const [nom, adresse, vise, texte] of [
  ["la fiche", "/evenements/repas", "document", "L'évènement n'a pas pu être lu."],
  ["Modifier", MODIFIER, "document", "L'évènement n'a pas pu être lu."],
  ["l'agenda", "/evenements", "liste", "Les évènements n'ont pas pu être lus."],
  ["la liste du Back-Office, à côté de la fiche", "/back-office/evenements/repas", "liste", "Les évènements n'ont pas pu être lus."],
] as const) {
  test(`une lecture refusée se dit, jamais « introuvable » ni « aucun » : ${nom}`, async ({ page }) => {
    await page.setViewportSize(adresse.startsWith("/back-office") && vise === "liste" ? { width: 1280, height: 800 } : { width: 390, height: 844 });
    await ouvrir(page, "/moi");
    const p = await panne(page, (r) => (vise === "liste" ? collectionLue(r) === "evenements" : r.method() === "GET" && cheminDe(r) === "evenements/repas"));
    await page.goto(adresse);
    const alerte = page.getByRole("alert").filter({ hasText: texte });
    await expect(alerte).toBeVisible();
    await expect(page.getByText(/Évènement introuvable|Aucun évènement/)).toHaveCount(0);
    p.active = false;
    await alerte.getByRole("button", { name: "Réessayer" }).click();
    await expect(alerte).toHaveCount(0);
    if (adresse === MODIFIER) await expect(page.getByLabel("Nom de l'évènement")).toHaveValue("Repas d'automne");
    else await expect(page.getByText("Repas d'automne").first()).toBeVisible();
  });
}

test("n° 200 : « Me désinscrire » rejoué rend l'état du moment, sans rien écrire ; la place d'un autre reste introuvable", async () => {
  const ecrits: string[] = [];
  const docs: Record<string, Record<string, unknown>> = { "evenements/repas": { ...REPAS, inscrits: 0 } };
  type Ref = { path: string; id: string; get: () => Promise<{ exists: boolean; data: () => Record<string, unknown> }>; collection: (c: string) => { doc: (id: string) => Ref } };
  const ref = (path: string): Ref => ({
    path, id: path.split("/").pop()!,
    get: async () => ({ exists: path in docs, data: () => docs[path] }),
    collection: (c) => ({ doc: (id) => ref(`${path}/${c}/${id}`) }),
  });
  const db = {
    collection: (c: string) => ({ doc: (id: string) => ref(`${c}/${id}`) }),
    runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>) => fn({
      get: (r: Ref) => r.get(), set: (r: Ref) => ecrits.push(r.path), update: (r: Ref) => ecrits.push(r.path), delete: (r: Ref) => ecrits.push(r.path),
    }),
  } as unknown as Parameters<typeof desinscrire>[0];
  await expect(desinscrire(db, { uid: "uid-hugo", email: "hugo@example.com" }, { evenementId: "repas", inscriptionId: null, inviteId: null })).resolves.toEqual({ inscrits: 0, invites: [] });
  await expect(desinscrire(db, { uid: "uid-odile", email: "odile@example.com" }, { evenementId: "repas", inscriptionId: "uid-hugo", inviteId: null })).rejects.toMatchObject({ status: 404 });
  expect(ecrits).toEqual([]);
});

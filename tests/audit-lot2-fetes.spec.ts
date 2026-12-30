import "./helpers/cleFirebase";
import { expect, test, type Page, type Request } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { estTelephone, interdireDialoguesNatifs, repondreDansLeSite } from "./helpers/agencement";
import { fermerFeuille, reglageSaison } from "./helpers/saisonScene";
import { cheminDe, collectionLue, panne, retenir } from "./helpers/pannes";

// Audit, lot 2, « Fêtes et scène » (docs/spec-corrections-audit-lot-2.md) : la gestion d'une fête ne prend plus une
// lecture refusée pour une liste vide, et deux gestes rapprochés ne se perdent plus. Personnes et base simulées.

const BO = "/back-office/evenements/scene/noel";
const A = { id: "aaaa1111", quoi: "Chant", qui: ["Gp Paix"], titre: "Douce nuit" };
const B = { id: "bbbb2222", quoi: "Sketch", qui: ["Gp Bonté"], titre: "La nuit de Bethléem" };
const C = { id: "cccc3333", quoi: "Danse", qui: ["Gp Joie"], titre: "Les anges" };
const NOEL = {
  nom: "Noël 2026", fete: "noel", annee: 2026, jourJ: "2026-12-24", debut: "2026-10-01", fin: "2026-12-20", ouvert: true,
  passages: [A, B, C], plages: [{ jour: 0, debut: "14:00", fin: "19:00" }], duree: 60,
  createdBy: "uid-lea", updatedAt: "2026-10-01T10:00:00Z",
};
const setlist = (passage: string, date = "2026-12-24") => ({
  title: `Noël 2026 · ${passage}`, leader: "Léa M.", category: "Noël", date, language: "fr", notes: "", items: [],
  isDraft: false, isPrivate: false, ownerId: null, editeurs: [], fete: { programme: "noel-2026", passage, qui: "Gp Paix" },
});
const SETLISTS = { "setlists/noel-2026-aaaa1111": setlist("aaaa1111"), "setlists/noel-2026-bbbb2222": setlist("bbbb2222") };
const LEA: FakeProfile = {
  uid: "uid-lea", email: "lea@example.com", firstName: "Léa", lastName: "M.",
  dansEquipes: ["evenementiel"], referentDe: ["evenementiel"], responsabilites: ["orga"],
};

async function ouvrir(page: Page, vue: string, docs: Record<string, Record<string, unknown>> = {}) {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  return signInAs(page, LEA, { "programmes/noel-2026": NOEL, ...docs }, `${BO}?vue=${vue}`);
}
const liste = (page: Page) => page.getByRole("list", { name: /Ordre de Passage jour J/ });
const ligne = (page: Page, i: number) => liste(page).getByRole("listitem").nth(i);
const alerte = (page: Page) => page.locator("[role=alert]:not(#__next-route-announcer__)");
const titres = (doc: Record<string, unknown> | undefined) => (doc!.passages as { titre: string }[]).map((p) => p.titre);
async function capture(page: Page, nom: string) {
  if (process.env.PW_CAPTURES) await page.screenshot({ path: `${process.env.PW_CAPTURES}/${nom}-${test.info().project.name}.png` });
}

test("n° 2 : « Modifier » A puis « Modifier » B montre B, et n'écrit pas A dans B", async ({ page }) => {
  const db = await ouvrir(page, "ordre");
  await ligne(page, 0).getByRole("button", { name: "Modifier" }).click();
  await expect(page.getByLabel("Titre")).toHaveValue("Douce nuit");
  await ligne(page, 1).getByRole("button", { name: "Modifier" }).click();
  await expect(page.getByLabel("Titre")).toHaveValue("La nuit de Bethléem");
  await page.getByLabel("Titre").fill("Bethléem");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, 1)).toContainText("Bethléem");
  expect(db.doc("programmes/noel-2026")!.passages).toEqual([A, { ...B, titre: "Bethléem" }, C]);
});

test("n° 47 : retirer un autre passage pendant une modification ; la saisie va au bon passage", async ({ page }) => {
  const db = await ouvrir(page, "ordre");
  await ligne(page, 1).getByRole("button", { name: "Modifier" }).click();
  await page.getByLabel("Titre").fill("Bethléem");
  await ligne(page, 0).getByRole("button", { name: "Retirer" }).click();
  await repondreDansLeSite(page, "Retirer");
  await expect(liste(page).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByLabel("Titre")).toHaveValue("Bethléem");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, 0)).toContainText("Bethléem");
  expect(titres(db.doc("programmes/noel-2026"))).toEqual(["Bethléem", "Les anges"]);
  // Retirer celui qu'on modifie ferme sa saisie.
  await ligne(page, 0).getByRole("button", { name: "Modifier" }).click();
  await ligne(page, 0).getByRole("button", { name: "Retirer" }).click();
  await repondreDansLeSite(page, "Retirer");
  await expect(liste(page).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByLabel("Titre")).toHaveCount(0);
});

test("n° 141 : pendant l'enregistrement de l'ordre, les poignées et les boutons attendent", async ({ page }) => {
  const db = await ouvrir(page, "ordre");
  const poignee = (i: number) => ligne(page, i).getByRole("button", { name: "Déplacer" });
  const { lacher, retenues } = await retenir(page, (r) => r.method() === "PATCH" && cheminDe(r) === "programmes/noel-2026");
  const [de, a] = [await poignee(0).boundingBox(), await poignee(1).boundingBox()];
  await poignee(0).focus();
  await page.mouse.move(de!.x + de!.width / 2, de!.y + de!.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2 + 12, { steps: 12 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(retenues).toBe(1);
  await expect(poignee(1)).toBeDisabled();
  await expect(ligne(page, 2).getByRole("button", { name: "Retirer" })).toBeDisabled();
  lacher();
  await expect(poignee(1)).toBeEnabled();
  expect(titres(db.doc("programmes/noel-2026"))).toEqual(["La nuit de Bethléem", "Douce nuit", "Les anges"]);
  await expect(alerte(page)).toHaveCount(0);
});

test("n° 3 : programmes refusés après l'écriture du jour J : aucune setlist à la corbeille", async ({ page }) => {
  const db = await ouvrir(page, "saison", SETLISTS);
  const saison = await reglageSaison(page, "Jour J");
  await expect(saison.getByLabel("Choisir le jour J")).toHaveValue("2026-12-24");
  await panne(page, (r) => collectionLue(r) === "programmes" || (r.method() === "GET" && cheminDe(r) === "programmes/noel-2026"));
  await saison.getByLabel("Choisir le jour J").fill("2026-12-25");
  await expect.poll(() => db.doc("programmes/noel-2026")!.jourJ).toBe("2026-12-25");
  await fermerFeuille(page);
  await expect(page.getByText("C'est enregistré, mais les setlists de la fête n'ont pas pu être relues : aucune n'a été changée.")).toBeVisible();
  await capture(page, "setlists-non-lues");
  expect(db.writes.filter((w) => w.path.startsWith("setlists/"))).toEqual([]);
});

test("n° 3 : programmes refusés à l'ouverture : « Réessayer », pas une fête vide", async ({ page }) => {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  // D'abord une autre page : la panne se pose avant d'ouvrir la fête.
  await signInAs(page, LEA, { "programmes/noel-2026": NOEL, ...SETLISTS }, "/evenements/scene/noel");
  const p = await panne(page, (r) => collectionLue(r) === "programmes");
  await page.goto(`${BO}?vue=ordre`);
  await expect(alerte(page)).toContainText("Impossible de charger la scène");
  p.active = false;
  await alerte(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(liste(page).getByRole("listitem")).toHaveCount(3);
});

test("n° 49 : changer le jour J recale les dates sans rien mettre à la corbeille", async ({ page }) => {
  const db = await ouvrir(page, "saison", { ...SETLISTS, "setlists/noel-2026-dddd4444": setlist("dddd4444") });
  await (await reglageSaison(page, "Jour J")).getByLabel("Choisir le jour J").fill("2026-12-25");
  await expect.poll(() => db.doc("setlists/noel-2026-bbbb2222")!.date).toBe("2026-12-25");
  expect(db.doc("setlists/noel-2026-aaaa1111")!.date).toBe("2026-12-25");
  expect(db.doc("setlists/noel-2026-dddd4444")!.supprimeeLe).toBeUndefined();
});

test("n° 52, 53 : une setlist qui rate n'arrête pas les autres ; « Réessayer » ne relance qu'elles", async ({ page }) => {
  const db = await ouvrir(page, "saison", SETLISTS);
  const saison = await reglageSaison(page, "Jour J");
  const p = await panne(page, (r) => r.method() === "PATCH" && cheminDe(r) === "setlists/noel-2026-aaaa1111");
  await saison.getByLabel("Choisir le jour J").fill("2026-12-25");
  await expect.poll(() => db.doc("setlists/noel-2026-bbbb2222")!.date).toBe("2026-12-25");
  await fermerFeuille(page);
  const a = alerte(page).filter({ hasText: "certaines setlists de la fête n'ont pas pu suivre" });
  await expect(a).toBeVisible();
  const avant = db.writes.filter((w) => w.path === "programmes/noel-2026").length;
  p.active = false;
  await a.getByRole("button", { name: "Réessayer" }).click();
  await expect.poll(() => db.doc("setlists/noel-2026-aaaa1111")!.date).toBe("2026-12-25");
  await expect(a).toHaveCount(0);
  expect(db.writes.filter((w) => w.path === "programmes/noel-2026")).toHaveLength(avant);
});

test("n° 53 : setlists refusées après un passage retiré : dit, et rattrapé par « Réessayer »", async ({ page }) => {
  const db = await ouvrir(page, "ordre", SETLISTS);
  await expect(liste(page).getByRole("listitem")).toHaveCount(3);
  const p = await panne(page, (r) => collectionLue(r) === "setlists");
  await ligne(page, 1).getByRole("button", { name: "Retirer" }).click();
  await repondreDansLeSite(page, "Retirer");
  const a = alerte(page).filter({ hasText: "n'ont pas pu être relues" });
  await expect(a).toBeVisible();
  p.active = false;
  await a.getByRole("button", { name: "Réessayer" }).click();
  await expect.poll(() => db.doc("setlists/noel-2026-bbbb2222")!.supprimeeLe).toBeTruthy();
  expect(db.doc("setlists/noel-2026-aaaa1111")!.supprimeeLe).toBeUndefined();
});

test("n° 50 : un réglage refusé, redevenu valable avec le suivant, s'enregistre aussi (grands réglages)", async ({ page }) => {
  test.info().annotations.push({ type: "note", description: "Sur téléphone, un réglage par feuille : les dates seules" });
  const db = await ouvrir(page, "saison");
  if (estTelephone(test.info())) {
    // Fin avant l'ouverture : refusée ; l'ouverture avancée la rend valable, les deux partent.
    const f = await reglageSaison(page, "Réservations");
    await f.getByLabel("Fermeture").fill("2026-09-20");
    await expect(f.getByRole("alert")).toBeVisible();
    await f.getByLabel("Ouverture").fill("2026-09-06");
    await expect.poll(() => db.doc("programmes/noel-2026")!.fin).toBe("2026-09-20");
    expect(db.doc("programmes/noel-2026")!.debut).toBe("2026-09-06");
    return;
  }
  const s = await reglageSaison(page, "Jour J");
  // Le jour J avant la fermeture : refusé.
  await s.getByLabel("Choisir le jour J").fill("2026-12-19");
  await expect(s.getByRole("alert")).toBeVisible();
  expect(db.doc("programmes/noel-2026")!.jourJ).toBe("2026-12-24");
  await s.getByLabel("Fermeture").fill("2026-12-13");
  await expect(s.getByRole("alert")).toHaveCount(0);
  await expect.poll(() => db.doc("programmes/noel-2026")!.jourJ).toBe("2026-12-19");
  expect(db.doc("programmes/noel-2026")!.fin).toBe("2026-12-13");
});

test("n° 51 : un réglage changé puis remis avant la fin de l'enregistrement revient bien à sa valeur", async ({ page }) => {
  const db = await ouvrir(page, "saison");
  const s = await reglageSaison(page, "Qui peut réserver");
  const { lacher, retenues } = await retenir(page, (r) => r.method() === "PATCH" && cheminDe(r) === "programmes/noel-2026");
  await s.getByRole("button", { name: "Groupes", exact: true }).click();
  await expect.poll(retenues).toBe(1);
  await s.getByRole("button", { name: "Groupes", exact: true }).click();
  await expect(s.getByRole("button", { name: "Groupes", exact: true })).toHaveAttribute("aria-pressed", "false");
  lacher();
  await expect.poll(() => db.writes.filter((w) => w.path === "programmes/noel-2026").length).toBe(2);
  expect(db.doc("programmes/noel-2026")!.quiAutorises).toEqual([]);
});

test("Relecture, n° 51 : un réglage qui échoue abandonne ceux qui le suivaient ; rien à moitié en base", async ({ page }) => {
  const db = await ouvrir(page, "saison");
  const avant = db.doc("programmes/noel-2026")!;
  const s = await reglageSaison(page, estTelephone(test.info()) ? "Réservations" : "Jour J");
  const patch = (r: Request) => r.method() === "PATCH" && cheminDe(r) === "programmes/noel-2026";
  const p = await panne(page, patch, false);
  let retenus = 0;
  let lacher = () => {};
  const attente = new Promise<void>((r) => { lacher = r; });
  await page.route(/firestore\.googleapis\.com/, async (route) => {
    if (patch(route.request()) && ++retenus === 1) { await attente; p.active = true; }
    return route.fallback();
  });
  await s.getByLabel("Ouverture").fill("2026-09-06");
  await expect.poll(() => retenus).toBe(1);
  await s.getByLabel("Fermeture").fill("2026-09-20");
  lacher();
  await expect.poll(() => p.refus).toBe(1);
  // Dit en haut de l'écran (sur téléphone, derrière la feuille du réglage).
  await expect(page.getByRole("alert", { includeHidden: true }).filter({ hasText: /\S/ }).first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(retenus).toBe(1);
  expect(db.doc("programmes/noel-2026")!.debut).toBe(avant.debut);
  expect(db.doc("programmes/noel-2026")!.fin).toBe(avant.fin);
});

test("n° 136 : décocher un jour pendant qu'une plage est ouverte ferme l'éditeur", async ({ page }) => {
  const db = await ouvrir(page, "saison", { "programmes/noel-2026": { ...NOEL, plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }] } });
  const s = await reglageSaison(page, "Jours et plages");
  await s.getByRole("button", { name: /10:00 – 12:00/ }).click();
  await expect(s.getByLabel("Début de la plage")).toBeVisible();
  await s.getByRole("button", { name: "sam.", exact: true }).click();
  await expect(s.getByLabel("Début de la plage")).toHaveCount(0);
  await expect.poll(() => db.doc("programmes/noel-2026")!.plages).toEqual([{ jour: 0, debut: "14:00", fin: "19:00" }]);
});

test("n° 138 : l'image illisible se dit ; « Retirer » et « Remplacer » restent offerts", async ({ page }) => {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  const IMAGE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  await signInAs(page, LEA, { "programmes/noel-2026": { ...NOEL, image: IMAGE, aImage: true } }, "/evenements/scene/noel");
  const p = await panne(page, (r) => r.url().includes("mask.fieldPaths=image") && !r.url().includes("mask.fieldPaths=nom"));
  await page.goto(BO);
  await expect(page.getByTestId("fete-image-echec")).toContainText("L'image n'a pas pu être lue.");
  await expect(page.getByTestId("fete-image-retirer")).toBeVisible();
  await expect(page.getByText("Remplacer l'image")).toBeVisible();
  await capture(page, "image-non-lue");
  p.active = false;
  await page.getByTestId("fete-image-echec").getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByTestId("fete-image-apercu")).toBeVisible();
  await expect(page.getByTestId("fete-image-echec")).toHaveCount(0);
});

test("n° 139 : réservations de la fête refusées : dit, « Réessayer », jamais « aucune »", async ({ page }) => {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  await signInAs(page, LEA, {
    "programmes/noel-2026": NOEL,
    "reservations/r1": { salle: "grande", fete: "noel-2026", date: "2026-10-11", debut: "15:00", fin: "16:00", qui: ["Gp Paix"], pour: "Gp Paix", quoi: "Chant", note: "", auteurUid: "uid-lea", auteurNom: "Léa M.", createdAt: "2026-10-02T10:00:00Z", updatedAt: "2026-10-02T10:00:00Z" },
  }, "/evenements/scene/noel");
  const p = await panne(page, (r) => collectionLue(r) === "reservations" && (r.postData() ?? "").includes('"fete"'));
  await page.goto(`${BO}?vue=reservations`);
  const a = alerte(page).filter({ hasText: "Les réservations de la fête n'ont pas pu être lues." });
  await expect(a).toBeVisible();
  await capture(page, "reservations-non-lues");
  p.active = false;
  await a.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Gp Paix").filter({ visible: true }).first()).toBeVisible();
  await expect(a).toHaveCount(0);
});

test("n° 140 : changer d'année pendant un enregistrement n'affiche pas les réservations de l'autre", async ({ page }) => {
  // Un enregistrement depuis la carte de la fête (« Retirer » l'image), là où se choisit aussi l'année.
  const db = await ouvrir(page, "", {
    "programmes/noel-2026": { ...NOEL, image: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", aImage: true },
    "programmes/noel-2025": { ...NOEL, nom: "Noël 2025", annee: 2025, jourJ: "2025-12-24", debut: "2025-10-01", fin: "2025-12-21", passages: [] },
  });
  const { lacher, retenues } = await retenir(page, (r) => r.method() === "PATCH" && cheminDe(r) === "programmes/noel-2026");
  await page.getByTestId("fete-image-retirer").click();
  await expect.poll(retenues).toBe(1);
  const demandes: string[] = [];
  page.on("request", (r) => { if (collectionLue(r) === "reservations" && (r.postData() ?? "").includes('"fete"')) demandes.push(r.postData()!.match(/noel-\d{4}/)![0]); });
  await page.getByRole("button", { name: "Noël 2026" }).first().click();
  await page.getByRole("menuitem", { name: "Noël 2025" }).click();
  await expect.poll(() => demandes).toContain("noel-2025");
  lacher();
  await expect.poll(() => db.doc("programmes/noel-2026")!.aImage).toBeUndefined();
  await expect.poll(() => demandes.length).toBeGreaterThan(1);
  expect(demandes.at(-1)).toBe("noel-2025");
});

test("n° 137 : une réservation ordinaire faite depuis la page de la fête prend aussitôt la fenêtre", async ({ page }) => {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, LEA, { "programmes/noel-2026": NOEL }, "/evenements/scene/noel?semaine=2026-10-12");
  const jour = page.getByRole("region", { name: "Dimanche 18 octobre", exact: true });
  await expect(jour).toContainText("17:00");
  await jour.getByRole("button", { name: /Réserver/ }).last().click();
  const f = page.getByRole("dialog", { name: "Réserver une salle" });
  await f.locator("label", { hasText: /^Non/ }).click();
  await f.getByLabel("Pour quoi").fill("Répétition du chœur");
  await f.getByRole("button", { name: "Réserver", exact: true }).click();
  await expect(f).toHaveCount(0);
  expect(db.writes.filter((w) => w.path.startsWith("reservations/"))).toHaveLength(1);
  await expect(jour).toContainText("Répétition du chœur");
});

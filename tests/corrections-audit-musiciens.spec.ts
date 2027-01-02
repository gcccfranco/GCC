import { expect, test, type Page, type Route } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, entrerApp, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 1 (docs/spec-corrections-audit-lot-1.md), App Musiciens. Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-corrections-app", email: "corrections-app@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("basse") };
const ID = "setlist-corrections-a";
const ID_B = "setlist-corrections-b";
const item = (slug: string, position: number, cle = "D"): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const setlist = (title: string, date: string, items: SetlistItem[]) =>
  ({ title, leader: "Présidence", category: "Culte Francophone", date, language: "mixed", notes: "", ownerId: MOI.uid, isPrivate: false, items });
const docs = {
  [`setlists/${ID}`]: setlist("Culte premier", "2099-04-04", [item("a-jamais-tu-es-saint", 1), item("一切歌颂赞美", 2, "E")]),
  [`setlists/${ID_B}`]: setlist("Culte second", "2099-04-11", [item("a-la-croix", 1, "E")]),
};
const panneau = (page: Page) => page.locator('[data-panneau-musiciens="panneau-setlists"]');
const slugs = (doc: Record<string, unknown> | undefined) => (doc!.items as SetlistItem[]).map((i) => i.songSlug);
/** Retient les PATCH d'une setlist jusqu'à l'appel de la fonction rendue. */
async function retenirEcritures(page: Page, motif: RegExp) {
  let lacher = () => {};
  const barriere = new Promise<void>((r) => { lacher = r; });
  await page.route(motif, async (route: Route) => {
    if (route.request().method() === "PATCH") await barriere;
    await route.fallback();
  });
  return lacher;
}
const ECRITURES = new RegExp(`firestore\\.googleapis\\.com.*setlists/${ID}(\\?|$)`);
async function ouvrirPanneau(page: Page) {
  await montrerIlots(page);
  if (!(await panneau(page).count())) await page.locator('[data-ilot-bouton="setlists"]').click();
  await expect(panneau(page).locator(`[data-setlist-ouverte="${ID}"]`)).toBeVisible();
}

test("n° 19 : deux chants ajoutés coup sur coup sont tous les deux dans la setlist", async ({ page }) => {
  const db = await entrerApp(page, MOI, docs, "/musiciens?liste=1");
  await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
  await panneau(page).locator('[data-action="ajouter"]').click();
  const feuille = page.locator("[data-feuille-ajout]");
  const lacher = await retenirEcritures(page, ECRITURES);
  await feuille.locator('[data-ajout-chant="a-la-croix"] button').click();
  await feuille.locator('[data-ajout-chant="abba-pere"] button').click();
  await page.waitForTimeout(300);
  lacher();
  await expect.poll(() => slugs(db.doc(`setlists/${ID}`))).toEqual(["a-jamais-tu-es-saint", "一切歌颂赞美", "a-la-croix", "abba-pere"]);
  for (const slug of ["a-la-croix", "abba-pere"]) await expect(feuille.locator(`[data-ajout-chant="${slug}"]`)).toContainText("dans la setlist");
});

test("n° 20 : renommer la setlist jouée, ou en changer l'ordre, laisse le lecteur sur son chant", async ({ page }) => {
  await ouvrirApp(page, MOI, docs, `/musiciens/setlists/${ID}?chant=2`);
  await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  await ouvrirPanneau(page);
  await panneau(page).locator('[data-action="renommer"]').click();
  await panneau(page).getByRole("textbox").fill("Culte renommé");
  await panneau(page).getByRole("button", { name: "OK" }).click();
  await expect(panneau(page).getByRole("heading", { name: "Culte renommé" })).toBeVisible();
  await page.waitForTimeout(500);
  await attendreLecteur(page);
  await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  // Monté en tête : le lecteur le suit, et le surlignage aussi.
  await panneau(page).locator('[data-action="ordre"]').click();
  await panneau(page).locator("[data-monter]").nth(1).click();
  await expect(panneau(page).locator("[data-chant-setlist]").first()).toHaveAttribute("data-chant-setlist", "一切歌颂赞美");
  await page.waitForTimeout(500);
  await attendreLecteur(page);
  await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  await expect(panneau(page).locator('[data-chant-setlist][aria-current="true"]')).toHaveAttribute("data-chant-setlist", "一切歌颂赞美");
});

test("n° 21 : un autre a inséré un chant ; le panneau surligne le chant lu et ouvre celui qu'on touche", async ({ page }) => {
  const db = await ouvrirApp(page, MOI, docs, `/musiciens/setlists/${ID}?chant=2`);
  db.set(`setlists/${ID}`, { ...docs[`setlists/${ID}`], items: [item("a-jamais-tu-es-saint", 1), item("a-la-croix", 2, "E"), item("一切歌颂赞美", 3, "E")] });
  await ouvrirPanneau(page);
  await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(3);
  await expect(panneau(page).locator('[data-chant-setlist][aria-current="true"]')).toHaveAttribute("data-chant-setlist", "一切歌颂赞美");
  await panneau(page).locator('[data-chant-setlist="a-la-croix"] button').first().click();
  await expect(page.locator("[data-ilot-titre]").last()).toContainText("À la croix", { timeout: 15_000 });
  await attendreLecteur(page);
  await expect(page.locator("[data-ilot-titre]")).toContainText("À la croix");
});

test("n° 22 : une création refusée garde le nom saisi et le dit ; l'échec n'apparaît pas sur une autre setlist", async ({ page }) => {
  await entrerApp(page, MOI, docs, "/musiciens?liste=1");
  await expect(panneau(page).locator(`[data-setlist="${ID}"]`)).toBeVisible({ timeout: 30_000 });
  await page.route(/firestore\.googleapis\.com.*\/setlists(\?|$)/, (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
  await panneau(page).locator('[data-action="creer"]').click();
  const f = panneau(page).locator("[data-creer-setlist]");
  await f.getByRole("textbox").fill("Répétition du mardi");
  await f.getByRole("button", { name: "OK" }).click();
  await expect(panneau(page).getByRole("alert")).toHaveText("L’enregistrement a échoué. Réessaie.");
  await expect(f.getByRole("textbox")).toHaveValue("Répétition du mardi");
  await panneau(page).locator(`[data-setlist="${ID}"]`).click();
  await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(2);
  await expect(panneau(page).getByRole("alert")).toHaveCount(0);
});

test("n° 22 : créée pendant qu'on a changé d'écran, la setlist ne laisse pas le formulaire prêt à la créer deux fois", async ({ page }) => {
  await entrerApp(page, MOI, docs, "/musiciens?liste=1");
  await expect(panneau(page).locator(`[data-setlist="${ID}"]`)).toBeVisible({ timeout: 30_000 });
  let lacher = () => {};
  const retenue = new Promise<void>((r) => { lacher = r; });
  await page.route(/firestore\.googleapis\.com.*\/setlists(\?|$)/, async (route) => { if (route.request().method() === "POST") await retenue; await route.fallback(); });
  await panneau(page).locator('[data-action="creer"]').click();
  const f = panneau(page).locator("[data-creer-setlist]");
  await f.getByRole("textbox").fill("Répétition du mardi");
  await f.getByRole("button", { name: "OK" }).click();
  await panneau(page).locator(`[data-setlist="${ID}"]`).click();
  await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(2);
  lacher();
  await expect(f).toHaveCount(0);
  await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(2);
});

test("n° 22 : un ajout refusé le dit dans la feuille « Ajouter un chant »", async ({ page }) => {
  await entrerApp(page, MOI, docs, "/musiciens?liste=1");
  await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
  await panneau(page).locator('[data-action="ajouter"]').click();
  await page.route(ECRITURES, (route) => (route.request().method() === "PATCH" ? route.abort() : route.fallback()));
  const feuille = page.locator("[data-feuille-ajout]");
  await feuille.locator('[data-ajout-chant="a-la-croix"] button').click();
  await expect(feuille.getByRole("alert")).toHaveText("L’enregistrement a échoué. Réessaie.");
  await page.screenshot({ path: test.info().outputPath("echec-ajout.png") });
});

test("n° 108 : la fin d'une écriture ne ramène pas la setlist qu'on a quittée", async ({ page }) => {
  const db = await entrerApp(page, MOI, docs, "/musiciens?liste=1");
  await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
  await panneau(page).locator('[data-action="ordre"]').click();
  const lacher = await retenirEcritures(page, ECRITURES);
  await panneau(page).locator("[data-descendre]").first().click();
  await panneau(page).locator("[data-retour]").click();
  await panneau(page).locator(`[data-setlist="${ID_B}"]`).click();
  await expect(panneau(page).locator(`[data-setlist-ouverte="${ID_B}"]`)).toBeVisible();
  lacher();
  await expect.poll(() => slugs(db.doc(`setlists/${ID}`))).toEqual(["一切歌颂赞美", "a-jamais-tu-es-saint"]);
  await page.waitForTimeout(300);
  await expect(panneau(page).locator(`[data-setlist-ouverte="${ID_B}"]`)).toBeVisible();
});

// ── Le chant seul : ma partition ──
const PARTITION = `partitions/${MOI.uid}__abba-pere`;
const PARTITIONS = /firestore\.googleapis\.com.*partitions\/[^/]*__abba-pere/;
const feuilleLigne = (page: Page) => page.locator("[data-vaul-drawer][role=dialog]");
const lu = (page: Page, mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot });
async function ouvrirChant(page: Page) {
  await page.addInitScript(() => { localStorage.setItem("jianpu-sheet-pref", "never"); localStorage.setItem("perf-retouche-aide-vue", "1"); });
  const db = await ouvrirApp(page, MOI, {}, "/musiciens/chants/abba-pere");
  await expect(lu(page, "planait").first()).toBeVisible({ timeout: 20_000 });
  return db;
}
/** Un autre chant, par le panneau Chants. */
async function jouer(page: Page, slug: string, titre: string) {
  await montrerIlots(page);
  const chants = page.locator('[data-panneau-musiciens="panneau-chants"]');
  if (!(await chants.count())) await page.locator('[data-ilot-bouton="chants"]').click();
  await chants.locator(`[data-chant="${slug}"] > button`).first().click();
  await expect(page.locator("[data-ilot-titre]").last()).toContainText(titre, { timeout: 15_000 });
  await attendreLecteur(page);
}
async function toucherLigne(page: Page, mot: string) {
  if (!(await page.locator("[data-crayon-barre]").count())) {
    const annoter = page.locator('[data-ilot-bouton="annoter"]');
    if (await annoter.count()) await annoter.click();
    else {
      await page.locator('[data-ilot-bouton="outils"]').click();
      await page.locator('[data-outil="annoter"]').click();
    }
    await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
  }
  const paroles = page.locator('[data-outil-retouche="paroles"]');
  if (!(await paroles.count())) await page.locator("[data-retouche-bascule] button").click();
  await paroles.click();
  await onStage(page, "[data-ligne-crayon]").filter({ hasText: mot }).first().click();
}
async function changer(page: Page, de: string, vers: string) {
  await toucherLigne(page, de);
  const champ = feuilleLigne(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace(de, vers));
  await feuilleLigne(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuilleLigne(page).getByRole("button", { name: "Valider", exact: true }).click();
}

test("n° 1 : une retouche en attente se revoit en revenant sur le chant, et la suivante ne l'efface pas", async ({ page }) => {
  const db = await ouvrirChant(page);
  const panne = (route: Route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/json", body: "{}" }) : route.fallback());
  await page.route(PARTITIONS, panne);
  await changer(page, "planait", "flottait");
  await expect(lu(page, "flottait")).toHaveCount(1);
  // On quitte le chant puis on y revient, sans évènement `online` et sans recharger l'app.
  await page.locator("[data-crayon-barre]").getByRole("button", { name: "Terminé" }).click();
  await jouer(page, "a-la-croix", "À la croix");
  await jouer(page, "abba-pere", "Abba");
  await expect(lu(page, "flottait")).toHaveCount(1);
  await page.unroute(PARTITIONS, panne);
  await montrerIlots(page);
  await changer(page, "sur la", "dessus la");
  await expect.poll(() => String(db.doc(PARTITION)?.content ?? "")).toContain("dessus la");
  expect(String(db.doc(PARTITION)!.content)).toContain("flottait");
});

test("n° 23 : pas de nouvelle ligne pendant une écriture, la feuille ouverte ensuite reste", async ({ page }) => {
  const db = await ouvrirChant(page);
  const lacher = await retenirEcritures(page, PARTITIONS);
  await changer(page, "planait", "flottait");
  await page.keyboard.press("Escape");
  await expect(feuilleLigne(page)).toBeHidden();
  await onStage(page, "[data-ligne-crayon]").filter({ hasText: "sur la" }).first().click();
  await expect(page.locator("[data-retour-chant]")).toHaveText("Enregistrement…");
  await expect(feuilleLigne(page)).toBeHidden();
  lacher();
  await expect.poll(() => String(db.doc(PARTITION)?.content ?? "")).toContain("flottait");
  await expect(lu(page, "flottait")).toHaveCount(1);
  await onStage(page, "[data-ligne-crayon]").filter({ hasText: "sur la" }).first().click();
  await expect(feuilleLigne(page).locator("textarea")).toBeVisible();
});

test("n° 24 : la copie pour le hors-ligne prend aussi le culte où le planning m'inscrit, hors de mes lieux", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({
    status: 200, contentType: "text/csv",
    body: new URL(route.request().url()).searchParams.get("sheet") === "Franco_Louange"
      ? '"2026 DATE","Présidence","Choristes","","Pianiste","Guitariste","Batterie","Sono","PPT","Orateur","Traducteur","Sainte cène"\n"20/09","Présidence F.","","","Odile V.","","","","","","",""'
      : "",
  }));
  // Pas de service worker en développement : celui-ci répond que tout est gardé (sinon la copie se dit incomplète).
  await page.addInitScript(() => Object.defineProperty(navigator.serviceWorker, "controller", {
    get: () => ({ postMessage: (_m: unknown, ports?: MessagePort[]) => ports?.[0]?.postMessage({ faits: 1, echecs: 0, total: 1 }) }),
  }));
  const culte = { ...setlist("Culte où je sers", "2026-09-20", [item("a-la-croix", 1, "E")]), ownerId: "uid-autre" };
  await ouvrirApp(page, { ...MOI, lieuxLouange: ["Groupe Paix"] }, { "setlists/setlist-corrections-planning": culte }, "/musiciens/chants/abba-pere");
  await page.locator('[data-ilot-bouton="outils"]').click();
  // Vérification finale du 2/01/2027, n° 6 : le résultat de la copie n'écrase pas le libellé sur cinq lignes.
  const lignes = () => page.locator('[data-outil="horsLigne"] span.flex-1').evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el.firstChild!);
    return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
  });
  const avant = await lignes();
  await page.locator('[data-outil="horsLigne"]').click();
  await expect(page.locator('[data-outil="horsLigne"]')).toContainText("1 setlist copiée", { timeout: 20_000 });
  expect(await lignes(), "le libellé garde ses lignes").toBe(avant);
});

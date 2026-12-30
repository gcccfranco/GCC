import { expect, test, type Page } from "@playwright/test";
import { distinguerPassages, ordreAvecCopies } from "../src/lib/setlist/sectionOrigins";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, entrerApp, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : l'app Musiciens, n° 213 à 220, 224, 302 et 304
// à 312. Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-app", email: "lot6-app@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("guitare") };
const item = (songSlug: string, position: number) => ({ songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null as string[] | null, sectionNotes: {}, notes: "" });
type Item = ReturnType<typeof item>;
const TRANSITION = { ...item("", 2), type: "transition", transitionText: "Prière" };
const setlist = (title: string, items: Item[], ownerId = MOI.uid) => ({ title, leader: "Présidence", category: "Culte Francophone", date: "2099-05-03", language: "fr", notes: "", ownerId, isPrivate: false, items });
const S1 = { "setlists/s1": setlist("Culte un", [item("hosanna", 1), item("avec-nous", 2)]) };
const chantSeul = (slug: string) => `/musiciens/chants/${slug}`;
const paysage = (page: Page) => page.setViewportSize({ width: 1180, height: 820 });
const ilot = (page: Page, nom: string) => page.locator(`[data-ilot-bouton="${nom}"]`);
const popover = (page: Page, nom: string) => page.locator(`[data-popover-ilot="${nom}"]`);
const entree = (page: Page, nom: string) => page.locator(`[data-entree="${nom}"]`);
const panneau = (page: Page, nom: string) => page.locator(`[data-panneau-musiciens="panneau-${nom}"]`);
const partition = (plus: Record<string, unknown>) => ({ slug: "abba-pere", ownerUid: MOI.uid, ownerName: "Odile V.", base: null, content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, ...plus });
const MIENNE = `partitions/${MOI.uid}__abba-pere`;

test("n° 213 : un chant ajouté depuis la copie de l'appareil arrive dans le lecteur déjà ouvert", async ({ page }) => {
  const db = await ouvrirApp(page, MOI, S1, "/musiciens/setlists/s1?chant=1");
  await page.waitForTimeout(1_000); // la copie s'écrit
  db.set("setlists/s1", setlist("Culte un", [item("hosanna", 1), item("avec-nous", 2), item("a-la-croix", 3)]));
  let libre = () => {};
  const attente = new Promise<void>((f) => { libre = f; });
  await page.route(/documents\/setlists\/s1(\?|$)/, async (r) => { await attente; await r.fallback(); });
  await page.goto("/musiciens/setlists/s1?chant=1");
  await attendreLecteur(page);
  await montrerIlots(page);
  await page.keyboard.press("s"); // le téléphone n'a pas l'îlot Sections
  await page.locator('[data-onglet-sections="setlist"]').click();
  await expect(page.locator("[data-sommaire]")).toHaveCount(2);
  libre();
  await expect(page.locator("[data-sommaire]")).toHaveCount(3, { timeout: 15_000 });
});

test("n° 214 : l'ordre de mes sections garde le rang de chaque passage", async ({ page }) => {
  // Les anciens ordres, écrits sans rang, se lisent avec.
  expect(distinguerPassages(["verse-2", "chorus-3", "verse-5", "chorus-3"])).toEqual(["verse-2", "chorus-3-1", "verse-5", "chorus-3-3"]);
  expect(distinguerPassages(["verse-2-0", "chorus-3-1", "chorus-3-2"])).toEqual(["verse-2-0", "chorus-3-1", "chorus-3-2"]);
  const db = await ouvrirApp(page, MOI, { "setlists/s1": setlist("Culte un", [{ ...item("abba-pere", 1), structureOverride: ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-3-3"] }]) }, "/musiciens/setlists/s1?chant=1");
  await ilot(page, "menuChant").click();
  await entree(page, "maVersion").click();
  const feuille = page.locator("[data-vaul-drawer][role=dialog]");
  await feuille.getByRole("button", { name: /^Retirer/ }).first().click();
  await feuille.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => db.doc(MIENNE)?.structure).toEqual(["chorus-3-0", "verse-5-1", "chorus-3-2"]);
});

test("n° 215 : « Réinitialiser » garde mon passage retouché à sa place, sans le jouer en plus à la fin", async () => {
  const ids = ["intro-1", "verse-2", "chorus-3", "verse-5", "chorus-9"];
  const origines = { "chorus-9": "chorus-3" };
  const ordre = ordreAvecCopies(null, ids, ["verse-2-0", "chorus-3-1", "verse-5-2", "chorus-9-3"], origines);
  expect(ordre?.map((o) => o.replace(/-\d+$/, ""))).not.toContain("intro");
  expect(ordre?.length, "un passage par section du chant, la copie n'en ajoute pas").toBe(4);
  expect(ordreAvecCopies(null, ["verse-2"], ["verse-2-0"], undefined), "rien de retouché : rien à garder").toBeNull();
});

test("n° 216 : « Ordre de mes sections » pendant que je lis le chant d'origine ne touche pas à ma partition", async ({ page }) => {
  const db = await ouvrirApp(page, MOI, { ...{ "setlists/s1": setlist("Culte un", [item("abba-pere", 1)]) }, [MIENNE]: partition({ structure: ["verse-2-0", "chorus-3-1"] }), [`partitions/${MOI.uid}__choix`]: { choices: { "abba-pere": "origine" }, partageTout: [] } }, "/musiciens/setlists/s1?chant=1");
  await ilot(page, "menuChant").click();
  await entree(page, "maVersion").click();
  await expect(page.getByRole("button", { name: "Lire ma partition" })).toBeVisible();
  await expect(page.locator("[data-vaul-drawer][role=dialog]")).toHaveCount(0);
  expect(db.doc(MIENNE)?.structure).toEqual(["verse-2-0", "chorus-3-1"]);
});

test("n° 217 : fermer le bandeau des chants manquants ramène aux setlists", async ({ page }) => {
  await page.route("**/api/song/avec-nous*/**", (r) => r.fulfill({ status: 503, body: "{}" }));
  await page.route("**/api/song/avec-nous", (r) => r.fulfill({ status: 503, body: "{}" }));
  await entrerApp(page, MOI, S1, "/musiciens/setlists/s1?chant=1");
  const bandeau = page.locator("[data-chants-manquants]");
  await expect(bandeau).toBeVisible({ timeout: 30_000 });
  await bandeau.getByRole("button", { name: "Fermer" }).click();
  await expect(page).toHaveURL(/\/musiciens\/?\?liste=1/);
  await expect(panneau(page, "setlists")).toBeVisible();
});

test("n° 218 : planning illisible : un musicien déjà reconnu reste dans l'app", async ({ page }) => {
  const parPlanning: FakeProfile = { uid: "uid-lot6-planning", email: "lot6-planning@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V." };
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 429, body: "" }));
  await page.addInitScript(() => localStorage.setItem("musiciens-reconnu", "uid-lot6-planning"));
  await ouvrirApp(page, parPlanning, {}, chantSeul("hosanna"));
  await page.waitForTimeout(3_000); // la vérification se fait derrière
  await expect(page.locator("[data-performance-mode]")).toBeVisible();
  await expect(page.getByText("Réservé aux musiciens")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("musiciens-reconnu"))).toBe("uid-lot6-planning");
});

test("n° 218, relecture : première visite et planning illisible : « Réessayer », pas « Réservé aux musiciens »", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 429, body: "" }));
  await entrerApp(page, { uid: "uid-lot6-planning", email: "lot6-planning@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V." }, {}, chantSeul("hosanna"));
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Réservé aux musiciens")).toHaveCount(0);
});

test("n° 219 : une panne du serveur propose de réessayer et garde le dernier chant", async ({ page }) => {
  let panne = true;
  await page.route(/\/api\/song\/hosanna/, (r) => (panne ? r.fulfill({ status: 503, body: "{}" }) : r.fallback()));
  await page.addInitScript(() => localStorage.setItem("musiciens-dernier", '{"slug":"hosanna"}'));
  await entrerApp(page, MOI, {}, chantSeul("hosanna"));
  const reessayer = page.getByRole("button", { name: "Réessayer" });
  await expect(reessayer).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Chant introuvable")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("musiciens-dernier"))).toBe('{"slug":"hosanna"}');
  panne = false;
  await reessayer.click();
  await attendreLecteur(page);
});

test("n° 220 : un chant ajouté depuis le lecteur n'impose pas ma tonalité à l'équipe", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("musiciens-derniere-setlist", JSON.stringify({ id: "s1", titre: "Culte un", par: "uid-lot6-app" }));
    localStorage.setItem("perf-personal-keys", JSON.stringify({ "chant-abba-pere": { "abba-pere": "C" } }));
  });
  const db = await ouvrirApp(page, MOI, S1, chantSeul("abba-pere"));
  await ilot(page, "menuChant").click();
  await entree(page, "ajouter").click();
  const ajoute = () => (db.doc("setlists/s1")!.items as Item[]).find((i) => i.songSlug === "abba-pere");
  await expect.poll(ajoute).toBeTruthy();
  expect(ajoute()!.keyOverride).toBeNull();
});

test("n° 224 : toucher la bande des temps ouvre le métronome de l'app", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("perf-metronome", "1"));
  await ouvrirApp(page, MOI, {}, chantSeul("avec-nous"));
  await page.locator("[data-bande-ouvrir]").click();
  await expect(popover(page, "metronome")).toBeVisible();
});

test("n° 302 : après un écran d'erreur, un chant de la setlist jouée juste avant s'ouvre", async ({ page }) => {
  await paysage(page);
  await page.route(/\/api\/song\/a-la-croix/, (r) => r.fulfill({ status: 404, body: "{}" }));
  await ouvrirApp(page, MOI, S1, "/musiciens/setlists/s1?chant=1");
  await ilot(page, "setlists").click();
  await expect(panneau(page, "setlists").getByText("Avec nous")).toBeVisible();
  await ilot(page, "rechercher").click();
  await page.locator("[data-champ-recherche]").fill("a la croix");
  await page.locator('[data-resultat-chant="a-la-croix"]').first().click();
  await expect(page.getByText("Chant introuvable")).toBeVisible({ timeout: 15_000 });
  await panneau(page, "setlists").getByText("Avec nous").click();
  await attendreLecteur(page);
  await expect(page).toHaveURL(/\/musiciens\/setlists\/s1/);
});

test("n° 304 : « Afficher dans les chants » montre le chant même si le panneau est déjà ouvert", async ({ page }) => {
  await paysage(page);
  await ouvrirApp(page, MOI, {}, chantSeul("hosanna"));
  await ilot(page, "chants").click();
  await page.locator('[data-filtre="themes"]').click();
  await expect(page.locator('[data-chant="hosanna"]')).toHaveCount(0);
  await ilot(page, "menuChant").click();
  await entree(page, "afficher").click();
  await expect(page.locator('[data-filtre="tous"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator('[data-chant="hosanna"]')).toBeInViewport();
});

test("n° 305 et 312 : T et Espace commandent le métronome de l'app ; Échap annule la saisie du tempo, pas le panneau", async ({ page }) => {
  await ouvrirApp(page, MOI, {}, chantSeul("avec-nous"));
  await ilot(page, "metronome").click();
  const p = popover(page, "metronome");
  await expect(p.locator("[data-tempo-valeur]")).toHaveText("94");
  // Le focus sur un bouton cliqué : Espace fait Marche quand même.
  await p.locator("[data-tempo-valeur]").click();
  await page.keyboard.type("9");
  await page.keyboard.press("Escape");
  await expect(p).toBeVisible();
  await expect(p.locator("[data-tempo-valeur]")).toHaveText("94");
  await p.locator("[data-panneau-marche]").click();
  await expect(p.locator("[data-panneau-marche]")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(p.locator("[data-panneau-marche]")).toHaveAttribute("aria-pressed", "false");
  for (let i = 0; i < 4; i++) { await page.keyboard.press("t"); await page.waitForTimeout(400); }
  await expect(p.locator("[data-tempo-valeur]")).not.toHaveText("94");
});

test("n° 306 : panneau Sections : une transition ne décale pas les numéros des chants", async ({ page }) => {
  await ouvrirApp(page, MOI, { "setlists/s1": setlist("Culte un", [item("hosanna", 1), TRANSITION, item("avec-nous", 3)]) }, "/musiciens/setlists/s1?chant=2");
  await page.keyboard.press("s"); // le téléphone n'a pas l'îlot Sections
  await page.locator('[data-onglet-sections="setlist"]').click();
  await expect(page.locator("[data-sommaire] > span:first-child")).toHaveText(["1", "2"]);
});

test("n° 307 : Rechercher : revenir au chant affiché pendant qu'un autre se prépare", async ({ page }) => {
  let libre = () => {};
  const attente = new Promise<void>((f) => { libre = f; });
  await page.route(/\/api\/song\/avec-nous/, async (r) => { await attente; await r.fallback(); });
  await ouvrirApp(page, MOI, {}, chantSeul("hosanna"));
  const chercher = async (q: string, slug: string) => {
    await ilot(page, "rechercher").click();
    await page.locator("[data-champ-recherche]").fill(q);
    await page.locator(`[data-resultat-chant="${slug}"]`).first().click();
  };
  await chercher("avec nous", "avec-nous");
  await expect(page).toHaveURL(/avec-nous/);
  await chercher("hosanna", "hosanna");
  await expect(page).toHaveURL(/chants\/hosanna/);
  libre();
  await attendreLecteur(page);
  await expect(page).toHaveURL(/chants\/hosanna/);
});

test("n° 308 : Rechercher : liste des chants illisible, on le dit et on réessaie", async ({ page }) => {
  let panne = true;
  await page.route(/songs-index\.json/, (r) => (panne ? r.fulfill({ status: 503, body: "" }) : r.fallback()));
  await ouvrirApp(page, MOI, {}, chantSeul("hosanna"));
  await ilot(page, "rechercher").click();
  const p = popover(page, "rechercher");
  await expect(p.getByText("Impossible de lire les chants.")).toBeVisible();
  panne = false;
  await p.locator("[data-recherche-reessayer]").click();
  await expect(p.locator('[data-resultat-chant="hosanna"]').first()).toBeAttached();
});

test("n° 309 : fermer la fiche d'un chant rend la liste où elle était", async ({ page }) => {
  await ouvrirApp(page, MOI, {}, chantSeul("hosanna"));
  await ilot(page, "chants").click();
  const liste = page.locator("[data-liste-chants]");
  await expect.poll(() => liste.evaluate((e) => e.scrollHeight)).toBeGreaterThan(8_000);
  await liste.evaluate((e) => e.scrollTo({ top: 6_000 }));
  await page.waitForTimeout(200);
  await liste.evaluate((e) => {
    const cadre = e.getBoundingClientRect();
    [...e.querySelectorAll<HTMLElement>("[data-chant-info]")].find((b) => b.getBoundingClientRect().top > cadre.top + 60)!.click();
  });
  await expect(liste.locator("[data-chant]")).toHaveCount(0);
  await panneau(page, "chants").getByRole("button", { name: "Retour" }).first().click();
  await expect.poll(() => liste.evaluate((e) => Math.abs(e.scrollTop - 6_000))).toBeLessThan(5);
});

test("n° 310 : « Ajouter à » ne propose pas une setlist que je ne peux pas modifier", async ({ page }) => {
  await ouvrirApp(page, MOI, { "setlists/s1": setlist("Culte un", [item("hosanna", 1)], "uid-owner") }, "/musiciens/setlists/s1?chant=1");
  await ilot(page, "rechercher").click();
  await page.locator("[data-champ-recherche]").fill("avec nous");
  await page.locator('[data-resultat-chant="avec-nous"]').first().click();
  await expect(page).toHaveURL(/chants\/avec-nous/);
  await attendreLecteur(page);
  await montrerIlots(page);
  await ilot(page, "menuChant").click();
  await expect(entree(page, "ajouterAutre")).toBeVisible();
  await expect(entree(page, "ajouter")).toHaveCount(0);
});

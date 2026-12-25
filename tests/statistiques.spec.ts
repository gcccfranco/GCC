import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { remplit, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { canFiltrerPresidence, canVoirStatistiques, canVoirStatsPersonne, entreesBackOffice, widgetsPermis } from "../src/lib/access";
import { ajouterWidget, dispositionParDefaut } from "../src/lib/tableauDeBord/disposition";
import { choisirReglage, groupesDeReglages } from "../src/lib/tableauDeBord/reglages";
import type { UserProfile } from "../src/types/user";

// Lot U7 (docs/spec-statistiques.md) — la page « Statistiques ». Lot ST (ST3, D5) : ouverte à tout membre
// connecté, à l'adresse `/songs/statistiques` ; le filtre présidence reste aux admins ; l'ancienne adresse
// du Back-Office y redirige, même interrupteur coupé (tests/back-office-coupe.spec.ts).
// Lancé aussi sur `tablette-paysage` et `ordinateur-1440` (SPECS_GRAND_ECRAN) : l'entrée vit
// dans la barre latérale.

const ADMIN: FakeProfile = { uid: "uid-admin", email: "tc328829@gmail.com", firstName: "Admin", lastName: "T." };
/** Un responsable non admin : il remplit un planning (Spec, « Tests »). */
const RESPONSABLE: FakeProfile = { uid: "uid-pl", email: "pl@example.com", firstName: "Paul", lastName: "L.", ...remplit("culte") };

/** Un membre simple, sans rôle : il lit les statistiques mais ne filtre pas par présidence. */
const MEMBRE: FakeProfile = { uid: "uid-mb", email: "mb@example.com", firstName: "Maud", lastName: "B." };

const user = (p: FakeProfile) => ({ uid: p.uid, email: p.email });
const profil = (p: FakeProfile) =>
  ({
    uid: p.uid, email: p.email, firstName: p.firstName ?? "", lastName: p.lastName ?? "", planningName: "",
    serviceRoles: {}, annonces: [], notify: [], equipes: false, plannings: p.plannings ?? [],
  }) as unknown as UserProfile;


test.describe("Statistiques (S2) : le droit (Q2)", () => {
  test("canVoirStatistiques : tout membre connecté (admin, responsable, membre) oui, un visiteur non", () => {
    expect(canVoirStatistiques(user(ADMIN))).toBe(true);
    expect(canVoirStatistiques(user(RESPONSABLE))).toBe(true);
    expect(canVoirStatistiques({ email: "membre@example.com" })).toBe(true);
    expect(canVoirStatistiques(null)).toBe(false);
  });

  test("canFiltrerPresidence : un admin oui ; un membre, un visiteur non", () => {
    expect(canFiltrerPresidence(user(ADMIN))).toBe(true);
    expect(canFiltrerPresidence({ email: "membre@example.com" })).toBe(false);
    expect(canFiltrerPresidence(null)).toBe(false);
  });

  test("canVoirStatsPersonne : soi oui, un autre membre non, un admin oui, un visiteur non", () => {
    expect(canVoirStatsPersonne(user(MEMBRE), MEMBRE.uid)).toBe(true);
    expect(canVoirStatsPersonne(user(MEMBRE), RESPONSABLE.uid)).toBe(false);
    expect(canVoirStatsPersonne(user(ADMIN), MEMBRE.uid)).toBe(true);
    expect(canVoirStatsPersonne(null, MEMBRE.uid)).toBe(false);
  });

  test("« statistiques » n'est plus une entrée du menu (piste A, BO1) : la page garde ses droits, `canVoirStatistiques`", () => {
    expect(entreesBackOffice(user(ADMIN), profil(ADMIN))).not.toContain("statistiques");
    expect(entreesBackOffice(user(RESPONSABLE), profil(RESPONSABLE))).not.toContain("statistiques");
  });
});

test.describe("Statistiques (ST3) : la page ouverte à tout membre connecté (D5)", () => {
  test.use({ serviceWorkers: "block" });

  test("un admin : l'adresse ouvre la page, le sous-titre dit « depuis le », le filtre Présidence est là", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques");
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
    await expect(page.locator("header[data-entete-page] p").first()).toContainText(/^Setlists publiées, depuis le /);
    await expect(page.getByText("Visible par les admins seulement")).toHaveCount(0);
    await expect(declencheurMenu(page, "Présidence")).toBeVisible();
  });

  test("un responsable non admin voit la page, sans le filtre Présidence", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques", {}, RESPONSABLE);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
    await expect(declencheurMenu(page, "Service")).toBeVisible();
    await expect(declencheurMenu(page, "Présidence")).toHaveCount(0);
  });

  test("un membre simple : une présidence venue de l'adresse est ignorée (comptes et adresse)", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?presidence=Luc%20R.", {}, MEMBRE);
    await expect(declencheurMenu(page, "Présidence")).toHaveCount(0);
    await expect.poll(() => setlistsComptees(page)).toBe("6");
    await expect(page).not.toHaveURL(/presidence/);
  });

  test("sans compte : la connexion, qui ramène à la page", async ({ page }) => {
    await page.goto("/songs/statistiques");
    await expect(page).toHaveURL(/\/login\/?\?from=%2Fsongs%2Fstatistiques/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toHaveCount(0);
  });

  test("l'ancienne adresse du Back-Office mène à la page, requête gardée", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques");
    await page.goto("/back-office/statistiques?vue=jamais-joues");
    await expect(page).toHaveURL(/\/songs\/statistiques\/\?vue=jamais-joues/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
  });
});

test.describe("Statistiques (ST3) : les entrées depuis Chants", () => {
  test("un admin voit « Statistiques » dans l'en-tête de Chants, l'ouvre et revient par « ‹ Chants »", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/songs");
    // L'en-tête dès 768 px, la ligne du compteur (icône seule) en dessous : le lien visible.
    const lien = page.getByRole("link", { name: "Statistiques" }).filter({ visible: true });
    await expect(lien).toHaveCount(1);
    await expect(lien).toHaveAttribute("href", /^\/songs\/statistiques\/?$/);
    await lien.click();
    await expect(page).toHaveURL(/\/songs\/statistiques\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
    const retour = page.locator("[data-entete-page]").first().getByRole("link", { name: "Chants" });
    await expect(retour).toHaveAttribute("href", /^\/songs\/?$/);
    await retour.click();
    await expect(page).toHaveURL(/\/songs\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Chants" })).toBeVisible();
  });

  test("un membre non admin voit aussi « Statistiques » dans Chants, et il mène à la page", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/songs");
    await expect(page.getByRole("heading", { level: 1, name: "Chants" })).toBeVisible();
    const lien = page.getByRole("link", { name: "Statistiques" }).filter({ visible: true });
    await expect(lien).toHaveCount(1);
    await expect(lien).toHaveAttribute("href", /^\/songs\/statistiques\/?$/);
    await lien.click();
    await expect(page).toHaveURL(/\/songs\/statistiques\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
    // Pleine largeur : ni la liste des chants ni l'en-tête « Chants » à côté.
    await expect(page.getByRole("heading", { level: 1, name: "Chants" })).toHaveCount(0);
  });
});

test.describe("Statistiques (S2) : captures à regarder", () => {
  // Comparées à la planche bo-statistiques (titre, sous-titre, entrée courante du menu).
  test("la page d'un admin, dans chaque disposition", async ({ page }, info) => {
    await page.clock.setFixedTime(new Date("2026-10-04T10:00:00"));
    await signInAs(page, ADMIN, {}, "/songs/statistiques");
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    // Le fondu d'arrivée de la page : capturer une fois fini.
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/statistiques-captures/${info.project.name}-s2.png` });
  });
});

// ─── S3 : « Les plus joués » ──────────────────────────────────────────────────
// Horloge au 04/10/2026. Recueil simulé (vrais slugs, pour que le titre ouvre une vraie page de
// chant) et setlists simulées : six publiées passées, dont une avec un même chant seul et en
// fusion (s5), une avec une transition (s4), trois d'avant juillet (s1 à s3) ; un brouillon, une
// privée, une du jour et une du 11/10, toutes avec « Abrite-moi » : aucune ne doit compter.

const RECUEIL = [
  { slug: "abba-pere", title: "Abba Père", language: "fr", artist: "Auteur Un", originalKey: "A" },
  { slug: "abrite-moi", title: "Abrite-moi", language: "fr", artist: "Auteur Deux", originalKey: "C" },
  { slug: "a-jamais-tu-es-saint", title: "À jamais Tu es saint", language: "fr", artist: "Auteur Trois", originalKey: "C#" },
  { slug: "爱的约定", title: "爱的约定", language: "zh", artist: "作者四", originalKey: "C" },
  { slug: "a-la-croix", title: "À la croix", language: "fr", artist: "Auteur Cinq", originalKey: "E" },
];

const chant = (songSlug: string, keyOverride: string | null = null) => ({
  songSlug, position: 0, keyOverride, showChords: true, showPinyin: false, useJianpu: false,
  structureOverride: null, sectionNotes: {}, notes: "",
});
const fusion = (...chants: [string, string | null][]) => ({
  ...chant(""), type: "fusion",
  fusionSongs: chants.map(([songSlug, keyOverride]) => ({ songSlug, keyOverride, structureOverride: null, sectionNotes: {} })),
});
const transition = () => ({ ...chant(""), type: "transition", transitionText: "Prière" });
const setlist = (date: string, category: string, leader: string, items: unknown[], extra: Record<string, unknown> = {}) => ({
  title: `Setlist du ${date}`, date, category, leader, language: "fr", notes: "", items, isDraft: false, isPrivate: false, ...extra,
});

const CULTE = "Culte Francophone";
const SETLISTS: Record<string, Record<string, unknown>> = {
  "setlists/s1": setlist("2026-05-31", CULTE, "Marc L.", [chant("abba-pere", "G"), chant("a-jamais-tu-es-saint")]),
  "setlists/s2": setlist("2026-06-14", CULTE, "Marc L.", [chant("abba-pere", "G"), chant("abrite-moi")]),
  "setlists/s3": setlist("2026-06-28", "Groupe Paix", "Luc R.", [chant("abba-pere", "A"), chant("爱的约定")]),
  "setlists/s4": setlist("2026-08-16", CULTE, "marc l", [chant("a-jamais-tu-es-saint"), transition(), chant("爱的约定", "D")]),
  "setlists/s5": setlist("2026-09-06", "Groupe Paix", "Luc R.", [
    chant("a-jamais-tu-es-saint", "Db"), fusion(["a-jamais-tu-es-saint", "E"], ["爱的约定", "D"]),
  ]),
  "setlists/s6": setlist("2026-09-20", CULTE, "Marc L.", [chant("a-jamais-tu-es-saint", "D"), chant("ancien-chant", "E")]),
  "setlists/brouillon": setlist("2026-09-13", CULTE, "Marc L.", [chant("abrite-moi")], { isDraft: true }),
  "setlists/privee": setlist("2026-09-13", CULTE, "Marc L.", [chant("abrite-moi")], { isPrivate: true }),
  "setlists/du-jour": setlist("2026-10-04", CULTE, "Marc L.", [chant("abrite-moi")]),
  "setlists/a-venir": setlist("2026-10-11", CULTE, "Marc L.", [chant("abrite-moi")]),
};

/** Les lignes attendues sur 12 mois (le défaut) : 6 setlists comptées. */
const PLUS_JOUES_12_MOIS = [
  { rang: "1", titre: "À jamais Tu es saint", setlists: "4", part: "67 %", derniere: "20/09", tonalite: "C#", tendance: "+2" },
  { rang: "2", titre: "爱的约定", setlists: "3", part: "50 %", derniere: "06/09", tonalite: "D", tendance: "+1" },
  { rang: "3", titre: "Abba Père", setlists: "3", part: "50 %", derniere: "28/06", tonalite: "G", tendance: "−3" },
  { rang: "4", titre: "ancien-chant", setlists: "1", part: "17 %", derniere: "20/09", tonalite: "E", tendance: "+1" },
  { rang: "5", titre: "Abrite-moi", setlists: "1", part: "17 %", derniere: "14/06", tonalite: "C", tendance: "−1" },
];

const estTelephone = (info: TestInfo) => info.project.name === "telephone";

/** Ouvre la page d'un admin, horloge au 04/10/2026, recueil et setlists simulés (plus `autres`). */
async function ouvrirStatistiques(page: Page, chemin = "/songs/statistiques", autres: Record<string, Record<string, unknown>> = {}, profil: FakeProfile = ADMIN) {
  await page.clock.setFixedTime(new Date("2026-10-04T10:00:00"));
  await page.route(/\/songs-index\.json/, (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ generatedAt: "2026-10-01", songs: RECUEIL }) }));
  const db = await signInAs(page, profil, { ...SETLISTS, ...autres }, chemin);
  // Tableau (tablette, ordinateur) ou liste (téléphone) : seul l'un des deux se voit.
  if (!chemin.includes("vue=")) await expect(page.locator('[data-testid="ligne-chant"]:visible').first()).toBeVisible();
  // Autres vues (S4) : la carte « Setlists comptées », ou le message d'une période vide.
  // Agencement v18 (B13) : en grand, « Jamais joués » n'a plus la carte ; le sous-titre compte les setlists, une fois lues.
  else await expect(page.locator("header[data-entete-page] p").first()).toContainText(" · ");
  return db;
}

/** Les lignes visibles (tableau, ou liste sur téléphone), lues champ par champ. */
async function lignes(page: Page) {
  return page.locator('[data-testid="ligne-chant"]:visible').evaluateAll((els) =>
    els.map((el) => Object.fromEntries(
      [...el.querySelectorAll("[data-champ]")].map((c) => [c.getAttribute("data-champ"), (c.textContent ?? "").trim()]),
    )));
}
const colonne = async (page: Page, champ: string) => (await lignes(page)).map((l) => l[champ]);

async function setlistsComptees(page: Page) {
  return (await page.getByTestId("setlists-comptees").getByTestId("nombre").textContent())?.trim();
}

/** Un menu (primitive `Menu`) : le déclencheur se nomme « <critère> : <valeur> », l'option est un `menuitemradio`. */
const declencheurMenu = (page: Page, nom: string) => page.locator(`[data-menu][aria-label^="${nom} :"]`);
async function choisirMenu(page: Page, nom: string, option: string) {
  await declencheurMenu(page, nom).click();
  await page.getByRole("menuitemradio", { name: option, exact: true }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Trier : un en-tête cliquable (tableau) ou le menu « Trier par » (téléphone). */
async function trierPar(page: Page, info: TestInfo, colonneNom: "Chant" | "Setlists" | "Dernière fois" | "Tendance") {
  if (estTelephone(info)) await choisirMenu(page, "Trier par", colonneNom);
  else await page.getByRole("columnheader", { name: colonneNom, exact: true }).getByRole("button").click();
}

// BO-G, 8 : la page Statistiques a la même largeur de lecture que À faire et que la page d'une équipe (LargeurBO).
test("Statistiques : la même largeur de lecture que À faire", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await ouvrirStatistiques(page);
  const stats = page.locator("[data-largeur-bo]");
  await expect(stats).toHaveCount(1);
  const largeurStats = (await stats.boundingBox())!;
  await page.goto("/back-office");
  await expect(page.getByRole("heading", { level: 1, name: "À faire" })).toBeVisible();
  const afaire = (await page.locator("[data-largeur-bo]").boundingBox())!;
  expect(Math.round(largeurStats.x), "même bord gauche").toBe(Math.round(afaire.x));
  expect(Math.round(largeurStats.width), "même largeur").toBe(Math.round(afaire.width));
  expect(largeurStats.width, "plafonnée à la lecture du site").toBeLessThanOrEqual(1440);
});

test.describe("Statistiques (S3) : les plus joués", () => {
  // Le service worker ne doit pas servir le recueil à la place de la simulation.
  test.use({ serviceWorkers: "block" });

  test("un admin voit les nombres du jeu d'essai : setlists comptées, rangs, %, tonalités, tendances", async ({ page }) => {
    await ouvrirStatistiques(page);
    await expect(page.getByRole("button", { name: "12 mois" })).toHaveAttribute("aria-pressed", "true");
    expect(await setlistsComptees(page)).toBe("6");
    await expect(page.getByTestId("setlists-comptees")).toContainText("publiées, du 31/05 au 20/09");
    expect(await lignes(page)).toEqual(PLUS_JOUES_12_MOIS);
  });

  test("un chant absent du recueil : son slug, « absent du recueil », sans lien ni étiquette", async ({ page }) => {
    await ouvrirStatistiques(page);
    const ligne = page.locator('[data-testid="ligne-chant"]:visible').filter({ hasText: "ancien-chant" });
    await expect(ligne).toContainText("absent du recueil");
    await expect(ligne.getByRole("link")).toHaveCount(0);
    await expect(ligne.getByTestId("langue")).toHaveCount(0);
    const premiere = page.locator('[data-testid="ligne-chant"]:visible').first();
    await expect(premiere.getByTestId("langue")).toHaveText("FR");
    await expect(page.locator('[data-testid="ligne-chant"]:visible').nth(1).getByTestId("langue")).toHaveText("中文");
  });

  // Relecture de T6 (agencement v18) : la carte comptait l'absent du recueil et pouvait dire « 6 sur 5 ».
  test("en grand, « Chants différents » : les chants du recueil joués, sur le répertoire ; l'absent du recueil n'y compte pas", async ({ page }, info) => {
    test.skip(estTelephone(info) || info.project.name === "tablette", "la carte des chiffres est celle du grand écran");
    await ouvrirStatistiques(page);
    const carte = page.locator("section").filter({ has: page.getByRole("heading", { name: "Chants différents" }) });
    // Sur 12 mois : À jamais Tu es saint, 爱的约定, Abba Père, Abrite-moi (et ancien-chant, hors recueil).
    await expect(carte.locator("p").first()).toHaveText("4");
    await expect(carte).toContainText("sur 5 au répertoire");
  });

  test("« Les 10 premiers » : un chant par ligne, son nombre et sa part, barres décoratives", async ({ page }) => {
    await ouvrirStatistiques(page);
    const carte = page.getByTestId("dix-premiers");
    await expect(carte.getByRole("heading", { name: "Les 10 premiers" })).toBeVisible();
    await expect(carte.getByTestId("barre-chant")).toHaveCount(5);
    await expect(carte.getByTestId("barre-chant").first()).toContainText("À jamais Tu es saint");
    await expect(carte.getByTestId("barre-chant").first()).toContainText("4 · 67 %");
    await expect(carte.locator("[data-barre]").first()).toHaveAttribute("aria-hidden", "true");
  });

  test("période : 3 mois, depuis le début, dates libres", async ({ page }) => {
    await ouvrirStatistiques(page);
    await page.getByRole("button", { name: "3 mois" }).click();
    await expect(page.getByRole("button", { name: "3 mois" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => setlistsComptees(page)).toBe("3");
    await expect(page.getByTestId("setlists-comptees")).toContainText("du 16/08 au 20/09");
    expect(await colonne(page, "titre")).toEqual(["À jamais Tu es saint", "爱的约定", "ancien-chant"]);

    await page.getByRole("button", { name: "Depuis le début" }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("6");

    await page.getByRole("button", { name: "Dates libres" }).click();
    await page.getByLabel("Du", { exact: true }).fill("2026-06-01");
    await page.getByLabel("Au", { exact: true }).fill("2026-06-30");
    await expect.poll(() => setlistsComptees(page)).toBe("2");
    expect(await colonne(page, "titre")).toEqual(["Abba Père", "爱的约定", "Abrite-moi"]);
    expect(await colonne(page, "part")).toEqual(["100 %", "50 %", "50 %"]);
  });

  test("service : « Groupe Paix » réduit les setlists comptées", async ({ page }) => {
    await ouvrirStatistiques(page);
    await choisirMenu(page, "Service", "Groupe Paix");
    await expect.poll(() => setlistsComptees(page)).toBe("2");
    expect(await lignes(page)).toEqual([
      { rang: "1", titre: "爱的约定", setlists: "2", part: "100 %", derniere: "06/09", tonalite: "D / C", tendance: "=" },
      { rang: "2", titre: "À jamais Tu es saint", setlists: "1", part: "50 %", derniere: "06/09", tonalite: "Db", tendance: "+1" },
      { rang: "3", titre: "Abba Père", setlists: "1", part: "50 %", derniere: "28/06", tonalite: "A", tendance: "−1" },
    ]);
  });

  test("présidence : les graphies d'un même nom se regroupent, sous la plus fréquente", async ({ page }) => {
    await ouvrirStatistiques(page);
    await declencheurMenu(page, "Présidence").click();
    await expect(page.getByRole("menuitemradio")).toHaveText(["Toutes les présidences", "Luc R.", "Marc L."]);
    await page.getByRole("menuitemradio", { name: "Marc L.", exact: true }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("4");
    expect(await colonne(page, "titre")).toEqual(["À jamais Tu es saint", "Abba Père", "ancien-chant", "爱的约定", "Abrite-moi"]);
  });

  test("langue : « 中文 » retire les lignes FR sans changer le %", async ({ page }) => {
    await ouvrirStatistiques(page);
    await choisirMenu(page, "Langue", "中文");
    await expect.poll(() => colonne(page, "titre")).toEqual(["爱的约定"]);
    expect(await setlistsComptees(page)).toBe("6");
    expect(await lignes(page)).toEqual([{ ...PLUS_JOUES_12_MOIS[1], rang: "1" }]);
  });

  test("trier par « Dernière fois », « Tendance » ou « Chant » laisse les rangs", async ({ page }, info) => {
    await ouvrirStatistiques(page);
    await trierPar(page, info, "Dernière fois");
    await expect.poll(() => colonne(page, "titre")).toEqual(["À jamais Tu es saint", "ancien-chant", "爱的约定", "Abba Père", "Abrite-moi"]);
    expect(await colonne(page, "rang")).toEqual(["1", "4", "2", "3", "5"]);
    if (!estTelephone(info)) await expect(page.getByRole("columnheader", { name: "Dernière fois", exact: true })).toHaveAttribute("aria-sort", "descending");

    await trierPar(page, info, "Tendance");
    await expect.poll(() => colonne(page, "tendance")).toEqual(["+2", "+1", "+1", "−1", "−3"]);
    expect(await colonne(page, "rang")).toEqual(["1", "2", "4", "5", "3"]);

    await trierPar(page, info, "Chant");
    await expect.poll(() => colonne(page, "titre")).toEqual(["À jamais Tu es saint", "Abba Père", "Abrite-moi", "ancien-chant", "爱的约定"]);
    expect(await colonne(page, "rang")).toEqual(["1", "3", "5", "4", "2"]);
  });

  test("un en-tête retouché inverse l'ordre", async ({ page }, info) => {
    test.skip(estTelephone(info), "le téléphone trie par un menu, sans en-têtes");
    await ouvrirStatistiques(page);
    await expect(page.getByRole("columnheader", { name: "Setlists", exact: true })).toHaveAttribute("aria-sort", "descending");
    await trierPar(page, info, "Setlists");
    await expect(page.getByRole("columnheader", { name: "Setlists", exact: true })).toHaveAttribute("aria-sort", "ascending");
    await expect.poll(() => colonne(page, "rang")).toEqual(["5", "4", "3", "2", "1"]);
  });

  test("un titre ouvre la page du chant ; le retour retrouve période, filtres et tri", async ({ page }, info) => {
    await ouvrirStatistiques(page);
    await page.getByRole("button", { name: "3 mois" }).click();
    await choisirMenu(page, "Service", "Groupe Paix");
    await trierPar(page, info, "Chant");
    await expect.poll(() => colonne(page, "titre")).toEqual(["À jamais Tu es saint", "爱的约定"]);
    await expect(page).toHaveURL(/periode=3/);

    await page.locator('[data-testid="ligne-chant"]:visible').getByRole("link", { name: "À jamais Tu es saint" }).click();
    await expect(page).toHaveURL(/\/songs\/a-jamais-tu-es-saint\/?$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/songs\/statistiques\/?\?/);
    await expect(page.getByRole("button", { name: "3 mois" })).toHaveAttribute("aria-pressed", "true");
    await expect(declencheurMenu(page, "Service")).toHaveAttribute("aria-label", "Service : Groupe Paix");
    await expect.poll(() => colonne(page, "titre")).toEqual(["À jamais Tu es saint", "爱的约定"]);
    expect(await setlistsComptees(page)).toBe("1");
  });

  test("une adresse avec ses filtres ouvre l'écran tel quel", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?periode=libre&du=2026-06-01&au=2026-06-30&langue=zh");
    await expect(page.getByRole("button", { name: "Dates libres" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Du", { exact: true })).toHaveValue("2026-06-01");
    await expect.poll(() => colonne(page, "titre")).toEqual(["爱的约定"]);
    expect(await setlistsComptees(page)).toBe("2");
  });

  test("période vide : groupe blanc, titre et bouton « Voir depuis le début » qui bascule la période (chants-14)", async ({ page }) => {
    await ouvrirStatistiques(page);
    await page.getByRole("button", { name: "Dates libres" }).click();
    await page.getByLabel("Du", { exact: true }).fill("2026-07-01");
    await page.getByLabel("Au", { exact: true }).fill("2026-07-31");
    const vide = page.getByRole("status").filter({ hasText: "Aucune setlist publiée sur cette période" });
    await expect(vide).toBeVisible();
    // Recette de surface C : posé sur le fond gris, l'état vide est un groupe blanc (rayon 16, sans cadre pointillé).
    expect(await vide.evaluate((el) => el.classList.contains("carte-groupe") && getComputedStyle(el).borderTopWidth === "0px" && getComputedStyle(el).borderTopLeftRadius), "groupe blanc").toBe("16px");
    await expect(page.locator('[data-testid="ligne-chant"]:visible')).toHaveCount(0);
    await expect(page.getByTestId("dix-premiers")).toHaveCount(0);
    const bouton = vide.getByRole("button", { name: "Voir depuis le début" });
    expect(Math.round((await bouton.boundingBox())!.height), "bouton de 44 px").toBe(44);
    await bouton.click();
    await expect(page.getByRole("button", { name: "Depuis le début", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(vide).toHaveCount(0);
    await expect.poll(() => setlistsComptees(page)).toBe("6");
  });

  test("période vide « Depuis le début » : le titre seul, pas de bouton (chants-14)", async ({ page }) => {
    await page.route(/\/songs-index\.json/, (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ generatedAt: "2026-10-01", songs: RECUEIL }) }));
    // Avant la première setlist : rien de passé à compter, même depuis le début.
    await page.clock.setFixedTime(new Date("2026-05-01T10:00:00"));
    await signInAs(page, ADMIN, SETLISTS, "/songs/statistiques?periode=debut");
    const vide = page.getByRole("status").filter({ hasText: "Aucune setlist publiée sur cette période" });
    await expect(vide).toBeVisible();
    await expect(vide.getByRole("button")).toHaveCount(0);
  });

  test("lecture refusée : « Impossible de lire les setlists. », puis « Réessayer »", async ({ page }) => {
    await ouvrirStatistiques(page);
    let refuser = true;
    await page.route(/firestore\.googleapis\.com.*:runQuery/, (route) =>
      refuser ? route.fulfill({ status: 403, contentType: "application/json", body: "{}" }) : route.fallback());
    await page.reload();
    await expect(page.getByText("Impossible de lire les setlists.")).toBeVisible();
    await expect(page.getByTestId("ligne-chant")).toHaveCount(0);
    refuser = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("6");
  });

  test("rien n'est écrit dans la base", async ({ page }) => {
    const db = await ouvrirStatistiques(page);
    await page.getByRole("button", { name: "3 mois" }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("3");
    // La connexion écrit la langue dans `notifPrefs/{uid}` (la barre de navigation) et le comptage d'usage envoie
    // son lot `documents:commit` (docs/spec-comptage-usage.md, pour tout le site) : hors de la page.
    expect(db.writes.filter((w) => !/^(notifPrefs\/|:commit)/.test(w.path))).toEqual([]);
  });
});

test.describe("Statistiques (S3) : captures à regarder", () => {
  test.use({ serviceWorkers: "block" });
  // Comparées à la planche bo-statistiques (ordinateur) et bo-statistiques-telephone.
  test("« Les plus joués » d'un admin, page entière, dans chaque disposition", async ({ page }, info) => {
    await ouvrirStatistiques(page);
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/statistiques-captures/${info.project.name}-s3.png`, fullPage: true });
  });
});

// ─── S4 : « Jamais joués » et « À redécouvrir » ───────────────────────────────
// Même jeu d'essai. Sur 3 mois (du 04/07 à hier), Abba Père a été joué trois fois avant (s1 à s3)
// et aucune pendant : le seul chant « à redécouvrir ». Sur 12 mois, rien n'existe avant le
// 04/10/2025 : l'historique commence à la première setlist simulée, le 31/05/2026.

/** Les lignes visibles d'une vue (tableau, ou liste sur téléphone), lues champ par champ. */
async function lignesDe(page: Page, testid: "ligne-jamais" | "ligne-redecouvrir") {
  return page.locator(`[data-testid="${testid}"]:visible`).evaluateAll((els) =>
    els.map((el) => Object.fromEntries(
      [...el.querySelectorAll("[data-champ]")].map((c) => [c.getAttribute("data-champ"), (c.textContent ?? "").trim()]),
    )));
}

const vue = (page: Page, nom: "Les plus joués" | "Jamais joués" | "À redécouvrir") =>
  page.getByRole("tablist", { name: "Vue" }).getByRole("tab", { name: nom, exact: true });

test.describe("Statistiques (S4) : jamais joués et à redécouvrir", () => {
  test.use({ serviceWorkers: "block" });

  test("le sélecteur de vues : « Les plus joués » par défaut, les deux autres gardent filtres et « Setlists comptées »", async ({ page }) => {
    await ouvrirStatistiques(page);
    await expect(vue(page, "Les plus joués")).toHaveAttribute("aria-selected", "true");
    await expect(vue(page, "Jamais joués")).toHaveAttribute("aria-selected", "false");

    await vue(page, "Jamais joués").click();
    await expect(vue(page, "Jamais joués")).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(/vue=jamais-joues/);
    await expect(page.getByTestId("dix-premiers")).toHaveCount(0);
    await expect(page.locator('[data-testid="ligne-chant"]:visible')).toHaveCount(0);
    expect(await setlistsComptees(page)).toBe("6");
    await expect(page.getByRole("button", { name: "12 mois" })).toHaveAttribute("aria-pressed", "true");
    await expect(declencheurMenu(page, "Service")).toBeVisible();

    await vue(page, "À redécouvrir").click();
    await expect(page).toHaveURL(/vue=a-redecouvrir/);
    await expect(page.getByTestId("dix-premiers")).toHaveCount(0);
    expect(await setlistsComptees(page)).toBe("6");

    await vue(page, "Les plus joués").click();
    await expect(page).not.toHaveURL(/vue=/);
    await expect(page.getByTestId("dix-premiers")).toBeVisible();
  });

  test("« Jamais joués » : les chants du recueil absents des setlists comptées, A→Z, avec artiste et dernière fois", async ({ page }) => {
    await ouvrirStatistiques(page);
    await vue(page, "Jamais joués").click();
    // Agencement v18 (B13) : une carte par langue, « En français · n » ; la tonalité au bout de la ligne.
    await expect(page.getByRole("heading", { name: "En français · 1", exact: true })).toBeVisible();
    await expect(page.getByTestId("jamais-zh")).toHaveCount(0);
    expect(await lignesDe(page, "ligne-jamais")).toEqual([{ titre: "À la croix", artiste: "Auteur Cinq", derniere: "jamais", tonalite: "E" }]);

    await page.getByRole("button", { name: "3 mois" }).click();
    await expect(page.getByRole("heading", { name: "En français · 3", exact: true })).toBeVisible();
    // Dernière fois toutes dates confondues ; l'absent du recueil (« ancien-chant ») n'y est jamais.
    expect(await lignesDe(page, "ligne-jamais")).toEqual([
      { titre: "Abba Père", artiste: "Auteur Un", derniere: "28/06", tonalite: "A" },
      { titre: "Abrite-moi", artiste: "Auteur Deux", derniere: "14/06", tonalite: "C" },
      { titre: "À la croix", artiste: "Auteur Cinq", derniere: "jamais", tonalite: "E" },
    ]);
    const ligne = page.locator('[data-testid="ligne-jamais"]:visible').first();
    await expect(ligne.getByRole("link", { name: "Abba Père" })).toHaveAttribute("href", /^\/songs\/abba-pere\/?$/);

    // La langue retire des chants (la carte de l'autre langue).
    await choisirMenu(page, "Langue", "FR");
    await expect(page.getByRole("heading", { name: "En français · 3", exact: true })).toBeVisible();
    await expect(page.getByTestId("jamais-zh")).toHaveCount(0);
    await choisirMenu(page, "Langue", "中文");
    await expect(page.getByText("Tous les chants ont été joués sur cette période.")).toBeVisible();
    await expect(page.locator('[data-testid="ligne-jamais"]:visible')).toHaveCount(0);
  });

  test("« À redécouvrir » sur 3 mois : le chant joué trois fois avant juillet, aucune depuis", async ({ page }) => {
    await ouvrirStatistiques(page);
    await vue(page, "À redécouvrir").click();
    await page.getByRole("button", { name: "3 mois" }).click();
    await expect.poll(() => lignesDe(page, "ligne-redecouvrir")).toEqual([
      { rang: "1", titre: "Abba Père", avant: "3", derniere: "28/06", tonalite: "G" },
    ]);
    await expect(page.locator('[data-testid="ligne-redecouvrir"]:visible').getByRole("link", { name: "Abba Père" }))
      .toHaveAttribute("href", /^\/songs\/abba-pere\/?$/);
    expect(await setlistsComptees(page)).toBe("3");

    // Avec un historique, mais aucun chant qui le mérite.
    await choisirMenu(page, "Service", "Groupe Paix");
    await expect(page.getByText("Aucun chant à redécouvrir sur cette période.")).toBeVisible();
    await expect(page.locator('[data-testid="ligne-redecouvrir"]:visible')).toHaveCount(0);
  });

  test("« À redécouvrir » sans historique avant la période : le message le dit (12 mois, depuis le début)", async ({ page }) => {
    await ouvrirStatistiques(page);
    await vue(page, "À redécouvrir").click();
    const message = page.getByText("L'historique commence le 31/05/2026 : choisis une période plus courte.");
    await expect(message).toBeVisible();
    await expect(page.locator('[data-testid="ligne-redecouvrir"]:visible')).toHaveCount(0);
    await page.getByRole("button", { name: "Depuis le début" }).click();
    await expect(message).toBeVisible();
    await page.getByRole("button", { name: "3 mois" }).click();
    await expect(message).toHaveCount(0);
  });

  test("période vide : le même message dans les deux vues", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?vue=jamais-joues&periode=libre&du=2026-07-01&au=2026-07-31");
    await expect(page.getByText("Aucune setlist publiée sur cette période")).toBeVisible();
    await expect(page.locator('[data-testid="ligne-jamais"]:visible')).toHaveCount(0);
    await vue(page, "À redécouvrir").click();
    await expect(page.getByText("Aucune setlist publiée sur cette période")).toBeVisible();
  });

  test("un titre ouvre la page du chant ; le retour retrouve la vue et les filtres", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?vue=a-redecouvrir&periode=3");
    await expect(vue(page, "À redécouvrir")).toHaveAttribute("aria-selected", "true");
    await expect.poll(() => lignesDe(page, "ligne-redecouvrir")).toHaveLength(1);

    await vue(page, "Jamais joués").click();
    await page.locator('[data-testid="ligne-jamais"]:visible').getByRole("link", { name: "Abrite-moi" }).click();
    await expect(page).toHaveURL(/\/songs\/abrite-moi\/?$/);
    await page.goBack();
    await expect(page).toHaveURL(/vue=jamais-joues/);
    await expect(vue(page, "Jamais joués")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "3 mois" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "En français · 3", exact: true })).toBeVisible();
  });
});

// ─── Relecture : messages, menus, phrases ─────────────────────────────────────
// Déjà couverts plus haut : période vide, lecture des setlists refusée, « Tous les chants ont été
// joués sur cette période. » (S4, jamais joués) et « Aucun chant à redécouvrir sur cette période. ».

test.describe("Statistiques (relecture) : messages, menus, phrases", () => {
  test.use({ serviceWorkers: "block" });

  test("langue sans chant : « Aucun chant dans cette langue sur cette période. », la carte « Setlists comptées » reste", async ({ page }) => {
    await ouvrirStatistiques(page);
    await page.getByRole("button", { name: "Dates libres" }).click();
    await page.getByLabel("Du", { exact: true }).fill("2026-06-01");
    await page.getByLabel("Au", { exact: true }).fill("2026-06-15");
    await choisirMenu(page, "Langue", "中文");
    await expect(page.getByText("Aucun chant dans cette langue sur cette période.")).toBeVisible();
    expect(await setlistsComptees(page)).toBe("1");
    await expect(page.locator('[data-testid="ligne-chant"]:visible')).toHaveCount(0);
    await expect(page.getByTestId("dix-premiers")).toHaveCount(0);
  });

  test("recueil illisible : « Impossible de lire le recueil. », puis « Réessayer »", async ({ page }) => {
    await ouvrirStatistiques(page);
    let refuser = true;
    // Posée après celle du recueil simulé, cette route passe avant elle.
    await page.route(/\/songs-index\.json/, (route) => (refuser ? route.fulfill({ status: 500, body: "" }) : route.fallback()));
    await page.reload();
    await expect(page.getByText("Impossible de lire le recueil.")).toBeVisible();
    await expect(page.getByTestId("ligne-chant")).toHaveCount(0);
    refuser = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("6");
  });

  test("une catégorie inconnue : dans le groupe « Autres » du menu Service, et elle filtre (Q8)", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques", {
      "setlists/soiree": setlist("2026-09-27", "Soirée de louange", "Luc R.", [chant("a-la-croix")]),
    });
    expect(await setlistsComptees(page)).toBe("7");
    await declencheurMenu(page, "Service").click();
    await expect(page.getByRole("menuitemradio", { name: "Soirée de louange", exact: true })).toBeVisible();
    await expect(page.getByText("Autres", { exact: true })).toBeVisible();
    await page.getByRole("menuitemradio", { name: "Soirée de louange", exact: true }).click();
    await expect.poll(() => setlistsComptees(page)).toBe("1");
    expect(await colonne(page, "titre")).toEqual(["À la croix"]);
  });

  test("téléphone : « 1 setlist » au singulier, « 4 setlists » au pluriel", async ({ page }, info) => {
    test.skip(!estTelephone(info), "la liste n'existe que sur téléphone ; le tableau a sa colonne « Setlists »");
    await ouvrirStatistiques(page);
    const ligne = (titre: string) => page.locator('[data-testid="ligne-chant"]:visible').filter({ hasText: titre });
    await expect(ligne("ancien-chant")).toContainText("1 setlist · 17 %");
    await expect(ligne("À jamais Tu es saint")).toContainText("4 setlists · 67 %");
  });

  test("une adresse au service ou à la présidence inconnus : le filtre est ignoré, menus et adresse le disent", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?service=Inconnu&presidence=Personne&periode=3");
    expect(await setlistsComptees(page)).toBe("3");
    await expect(declencheurMenu(page, "Service")).toHaveAttribute("aria-label", "Service : Tous les services");
    await expect(declencheurMenu(page, "Présidence")).toHaveAttribute("aria-label", "Présidence : Toutes les présidences");
    await expect(page).toHaveURL(/\/songs\/statistiques\/?\?periode=3$/);
  });

  test("« À redécouvrir », dates libres finies avant hier : la phrase dit « aucune fois du … au … »", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?vue=a-redecouvrir&periode=libre&du=2026-07-01&au=2026-08-31");
    await expect.poll(() => lignesDe(page, "ligne-redecouvrir")).toEqual([
      { rang: "1", titre: "Abba Père", avant: "3", derniere: "28/06", tonalite: "G" },
    ]);
    await expect(page.getByRole("heading", { name: "Joués au moins 3 fois avant le 01/07, aucune fois du 01/07 au 31/08", exact: true })).toBeVisible();
    // Jusqu'à hier : « depuis ».
    await page.getByLabel("Au", { exact: true }).fill("2026-10-03");
    await expect(page.getByRole("heading", { name: "Joués au moins 3 fois avant le 01/07, aucune fois depuis", exact: true })).toBeVisible();
  });

  test("« À redécouvrir », dates libres sans « Du » : la page demande une date de début", async ({ page }) => {
    await ouvrirStatistiques(page, "/songs/statistiques?vue=a-redecouvrir&periode=libre&du=2026-07-01&au=2026-10-03");
    await expect.poll(() => lignesDe(page, "ligne-redecouvrir")).toHaveLength(1);
    await page.getByLabel("Du", { exact: true }).fill("");
    await expect(page.getByText("Choisis une date de début (« Du ») pour voir les chants à redécouvrir.")).toBeVisible();
    await expect(page.getByText(/L'historique commence le/)).toHaveCount(0);
    await expect(page.locator('[data-testid="ligne-redecouvrir"]:visible')).toHaveCount(0);
  });
});

test.describe("Statistiques (S4) : captures à regarder", () => {
  test.use({ serviceWorkers: "block" });
  // Vues déduites de la planche bo-statistiques (spec, « Écrans ») : à regarder aux trois tailles.
  test("« Jamais joués » et « À redécouvrir » d'un admin, page entière, dans chaque disposition", async ({ page }, info) => {
    await ouvrirStatistiques(page, "/songs/statistiques?vue=jamais-joues&periode=3");
    await expect(page.locator('[data-testid="ligne-jamais"]:visible').first()).toBeVisible();
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/statistiques-captures/${info.project.name}-s4-jamais.png`, fullPage: true });
    await vue(page, "À redécouvrir").click();
    await expect(page.locator('[data-testid="ligne-redecouvrir"]:visible').first()).toBeVisible();
    await page.waitForTimeout(300); // la pastille du sélecteur finit sa transition
    await page.screenshot({ path: `test-results/statistiques-captures/${info.project.name}-s4-redecouvrir.png`, fullPage: true });
  });
});

// ─── S5 : le widget « Chants les plus joués » du tableau de bord ──────────────
// Spec, « Modèle » et question 4 ; table des widgets de U6 (n° 7) : admins seulement, taille M,
// réglage Période 3 / 6 / 12 mois / Depuis le début (12 par défaut). Planche `bo-tableau-de-bord`
// (build.py, W_CHANTS) : « N setlists » en tête, cinq premiers en barres, le nombre au bout.
// Même jeu d'essai que S3, plus une setlist du 27/09 avec « À la croix » : six chants joués,
// le sixième (« Abrite-moi ») sort des cinq premiers.

const SETLISTS_WIDGET: Record<string, Record<string, unknown>> = {
  ...SETLISTS,
  "setlists/s7": setlist("2026-09-27", CULTE, "Marc L.", [chant("a-la-croix")]),
};
const SEUL_LE_WIDGET = (reglages: Record<string, unknown> = {}) => ({
  "backOffice/uid-admin": { tableauDeBord: [{ id: "chants", taille: "m", reglages }], versionTableau: 2, majLe: "2026-10-01T09:00:00Z" },
});

async function ouvrirTableauDeBord(page: Page, qui: FakeProfile, docs: Record<string, Record<string, unknown>>) {
  await page.clock.setFixedTime(new Date("2026-10-04T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.route(/\/songs-index\.json/, (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ generatedAt: "2026-10-01", songs: RECUEIL }) }));
  const db = await signInAs(page, qui, docs, "/back-office");
  await expect(page.getByRole("heading", { level: 1, name: /^(À faire|待办.*)$/ })).toBeVisible();
  return db;
}
const widgetChants = (page: Page) => page.getByRole("region", { name: /^(Chants les plus joués|最常唱的诗歌)$/ });

test.describe("Statistiques (S5) : le widget, règles pures", () => {
  test("permis à tout connecté depuis le lot ST (D5) ; au catalogue d'un admin (plus au défaut depuis T9), en M", () => {
    expect(widgetsPermis(user(ADMIN), profil(ADMIN))).toContain("chants");
    // Un responsable non admin (référent, back-office ouvert) a maintenant le widget.
    expect(widgetsPermis(user(RESPONSABLE), { ...profil(RESPONSABLE), referentDe: ["louange"] } as UserProfile, true)).toContain("chants");
    const d = dispositionParDefaut(user(ADMIN), null);
    expect(d.map((w) => w.id)).toEqual(["dimanche", "planning", "evenements", "afaire", "reunions", "comptes"]);
    expect(ajouterWidget(d, "chants").at(-1)).toEqual({ id: "chants", taille: "m", reglages: {} });
    expect(dispositionParDefaut(user(RESPONSABLE), profil(RESPONSABLE)).map((w) => w.id)).not.toContain("chants");
  });

  test("réglage Période : 3 / 6 / 12 mois / Depuis le début, 12 mois par défaut", () => {
    const groupes = groupesDeReglages("chants", {}, user(ADMIN), null);
    expect(groupes.map((g) => [g.cle, g.plusieurs, g.choix.map((c) => c.valeur), g.actifs]))
      .toEqual([["periode", false, ["3m", "6m", "12m", "tout"], ["12m"]]]);
    expect(choisirReglage({}, groupes[0], "3m")).toEqual({ periode: "3m" });
    expect(groupesDeReglages("chants", { periode: "tout" }, user(ADMIN), null)[0].actifs).toEqual(["tout"]);
  });
});

// Le widget « Chants les plus joués » a disparu avec le tableau de bord (piste A, BO-B) : les statistiques vivent sur leur
// page (testée plus haut). Ici, À faire ne le montre plus, même enregistré, et ne lit pas les setlists pour lui.
test.describe("Statistiques (S5) : le widget n'est plus sur /back-office", () => {
  test.use({ serviceWorkers: "block" });

  test("un admin avec le widget enregistré : À faire, ni widget, ni « 7 setlists », ni barres, ni Personnaliser", async ({ page }) => {
    await ouvrirTableauDeBord(page, ADMIN, { ...SETLISTS_WIDGET, ...SEUL_LE_WIDGET() });
    await expect(widgetChants(page)).toHaveCount(0);
    await expect(page.getByTestId("grille-widgets")).toHaveCount(0);
    await expect(page.getByTestId("ligne-plus-joue")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "7 setlists" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Personnaliser" })).toHaveCount(0);
  });

  test("un réglage de période enregistré n'a plus d'effet et rien ne s'écrit", async ({ page }) => {
    const db = await ouvrirTableauDeBord(page, ADMIN, { ...SETLISTS_WIDGET, ...SEUL_LE_WIDGET({ periode: "tout" }) });
    await expect(widgetChants(page)).toHaveCount(0);
    expect(db.writes.filter((w) => w.path === "backOffice/uid-admin")).toEqual([]);
  });

  test("des setlists illisibles ou absentes ne font pas de ligne dans À faire : « Rien à faire », jamais des zéros", async ({ page }) => {
    await ouvrirTableauDeBord(page, ADMIN, { "setlists/a-venir": SETLISTS["setlists/a-venir"], ...SEUL_LE_WIDGET() });
    await expect(page.getByRole("status").or(page.getByTestId("ligne-a-faire").first())).toBeVisible();
    await expect(page.getByText("Aucune setlist publiée sur cette période")).toHaveCount(0);
    await expect(page.getByText("Lecture impossible pour l'instant.")).toHaveCount(0);
  });

  test("un responsable non admin : ni widget, ni « Chants les plus joués » nulle part, même enregistré", async ({ page }) => {
    await ouvrirTableauDeBord(page, RESPONSABLE, {
      ...SETLISTS_WIDGET,
      "backOffice/uid-pl": { tableauDeBord: [{ id: "chants", taille: "m", reglages: {} }, { id: "dimanche", taille: "m", reglages: {} }], versionTableau: 2, majLe: "2026-10-01" },
    });
    await expect(page.getByRole("region", { name: "Ce dimanche" })).toHaveCount(0);
    await expect(widgetChants(page)).toHaveCount(0);
    await expect(page.getByText("Chants les plus joués")).toHaveCount(0);
  });

  test("中文 : À faire en chinois, sans le widget 最常唱的诗歌", async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem("i18nextLng", "zh-CN"); } catch {} });
    await ouvrirTableauDeBord(page, ADMIN, { ...SETLISTS_WIDGET, ...SEUL_LE_WIDGET() });
    await expect(widgetChants(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "7 份歌单" })).toHaveCount(0);
  });

  test("captures d'À faire (à regarder), dans chaque disposition", async ({ page }, info) => {
    await ouvrirTableauDeBord(page, ADMIN, { ...SETLISTS_WIDGET, ...SEUL_LE_WIDGET() });
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/statistiques-captures/${info.project.name}-s5-a-faire.png` });
  });
});

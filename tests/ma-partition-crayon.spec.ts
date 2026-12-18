import { readFileSync } from "node:fs";
import { expect, test, type BrowserContextOptions, type Page } from "@playwright/test";
import { fusionner, passerAuCulte, rangDansLaCourante } from "../src/lib/partition/fusion";
import { avecMesCopies, memePassage } from "../src/lib/setlist/memePassage";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { basculerMode, choisirDestination } from "./helpers/menuSetlist";
import { ouvrirPartitions } from "./helpers/setlist";

// Ma partition, tranche MP-3 (docs/spec-ma-partition.md, « Le Crayon ») : un seul bouton « Crayon », la barre basse, le
// choix « Pour moi / Pour tout le culte », « Passer au culte », et la page d'un chant. Base simulée ; noms fictifs.
// Agencement (barre basse, feuille de choix) : dans SPECS_GRAND_ECRAN.

const MUSICIEN: FakeProfile = {
  uid: "uid-nadege",
  email: "nadege.tellier@example.invalid",
  firstName: "Nadège",
  lastName: "Tellier",
  planningName: "Nadège T.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const RESPONSABLE: FakeProfile = {
  uid: "uid-corentin",
  email: "corentin.vasseur@example.invalid",
  firstName: "Corentin",
  lastName: "Vasseur",
  planningName: "Corentin V.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};

const item = (over: Record<string, unknown>) => ({
  keyOverride: null,
  showChords: true,
  showPinyin: true,
  useJianpu: false,
  structureOverride: null,
  sectionNotes: {},
  notes: "",
  ...over,
});
const setlist = (date: string, items: Record<string, unknown>[]) => ({
  title: `Culte du ${date}`,
  leader: "Corentin V.",
  category: "Culte Francophone",
  date,
  language: "mixed",
  notes: "",
  ownerId: RESPONSABLE.uid,
  isPrivate: false,
  items,
});
const SETLIST_A = "setlists/crayon-a";
const SETLIST_B = "setlists/crayon-b";
const DOCS = {
  [SETLIST_A]: setlist("2026-09-21", [item({ songSlug: "abba-pere", position: 1 }), item({ songSlug: "一生爱你", position: 2 })]),
  [SETLIST_B]: setlist("2026-09-28", [item({ songSlug: "abba-pere", position: 1 })]),
};

const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const MA_PARTITION = `partitions/${MUSICIEN.uid}__abba-pere`;

const ligne = (page: Page, texte: string) => page.getByRole("button").filter({ hasText: texte }).first();
const lue = (page: Page, texte: string) => page.locator("[data-copy-line]", { hasText: texte });
const feuille = (page: Page) => page.getByRole("dialog").first();
/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par appareil. */
async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // fin des fondus et des feuilles qui montent : la capture montre l'état stable
  await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}
/** 一生爱你 a un scan, affiché par défaut : les tests du chant chinois lisent ses paroles. */
const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
/** La bulle « Touche un accord… » de la page d'un chant recouvre la barre basse : déjà vue, comme dans les autres specs. */
const sansAide = (page: Page) => page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));

/** « Paroles » à la barre basse, la ligne touchée, ses paroles changées, puis « Valider » (les paroles, puis la ligne). */
async function retoucherParoles(page: Page, texte: string, changer: (v: string) => string) {
  await page.getByRole("button", { name: "Paroles", exact: true }).click();
  await ligne(page, texte).click();
  const champ = feuille(page).locator("textarea");
  await champ.fill(changer(await champ.inputValue()));
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
}

async function ouvrirSetlist(page: Page, qui: FakeProfile, id: string, docs: Record<string, Record<string, unknown>> = DOCS) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, qui, docs, `/setlists/${id}`);
  await ouvrirPartitions(page);
  await expect(page.getByRole("heading", { name: "Abba Père" })).toBeVisible();
  return db;
}

test.describe("le Crayon : fonctions pures (sans page)", () => {
  const base = "a\nb\nc\nd\ne";

  test("rangDansLaCourante : la ligne que la courante a en cet endroit ; rien pour une ligne que j'ai ajoutée", () => {
    const f = fusionner(base, "a\nb\nc\nD\ne", "a\nB\nc\nd\ne\nf", base);
    expect(f.source).toBe("a\nB\nc\nD\ne\nf");
    expect([0, 1, 2, 3, 4, 5].map((n) => rangDansLaCourante(f, n))).toEqual([0, 1, 2, 3, 4, null]);
  });

  test("passerAuCulte : ma ligne prend la place de celle du culte ; mes autres lignes restent à moi", () => {
    const courante = "a\nb\nc\nD\ne";
    const f = fusionner(base, courante, "a\nB\nc\nd\nE", base);
    expect(f.source).toBe("a\nB\nc\nD\nE");
    const nouvelle = passerAuCulte(f, courante, 1)!;
    expect(nouvelle).toBe("a\nB\nc\nD\ne");
    // Réécrite sur la nouvelle couche du culte : la ligne n'est plus « moi », la dernière l'est encore.
    const apres = fusionner(nouvelle, nouvelle, f.source, base);
    expect(apres.origines).toEqual(["origine", "culte", "origine", "culte", "moi"]);
    // Une ligne qui n'est pas de moi ne passe pas.
    expect(passerAuCulte(f, courante, 0)).toBeNull();
    expect(passerAuCulte(f, courante, 3)).toBeNull();
  });
});

test("un musicien sans droit retouche au Crayon : sa partition s'écrit, elle se lit marquée « moi » dans une autre setlist", async ({ page }) => {
  const db = await ouvrirSetlist(page, MUSICIEN, "crayon-a");
  await expect(page.getByRole("button", { name: "Adapter", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ma version", exact: true })).toHaveCount(0);
  await basculerMode(page);
  await expect(page.getByText("Crayon : touche un accord ou un mot pour le retoucher.")).toBeVisible();
  const barre = page.locator("[data-barre-crayon]");
  await expect(barre.getByRole("button")).toHaveText(["Accord", "Paroles", "Ordre", "Terminé"]);
  await expect(barre.getByRole("button", { name: "Accord", exact: true })).toHaveAttribute("aria-pressed", "true");
  await capture(page, "crayon-barre-basse");

  await retoucherParoles(page, "planait", (v) => v.replace("planait", "flottait"));
  // Sans droit sur la setlist : pas de choix, Pour moi directement.
  await expect(page.locator("[data-choix-destination]")).toHaveCount(0);
  await expect(page.getByText("Pour tout le culte", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Passer au culte")).toHaveCount(0);
  await expect(lue(page, "flottait")).toHaveCount(1);
  await expect(page.locator('[data-marque="moi"]', { hasText: "flottait" })).toHaveCount(1);

  const ecrite = db.doc(MA_PARTITION)!;
  expect(ecrite.base).toBe(ABBA);
  expect(ecrite.content).toContain("flottait");
  expect(ecrite.content).not.toContain("planait");
  expect(ecrite).toMatchObject({ ownerUid: MUSICIEN.uid, traits: [], sharedWith: [], sharedTraits: false, key: null });
  expect(db.writes.filter((w) => w.path.startsWith("setlists")), "aucune écriture de setlist").toEqual([]);
  expect(db.writes.filter((w) => w.path.includes("/versions/")), "versions/{uid} n'est plus écrit").toEqual([]);

  // Une autre setlist qui a le même chant : la ligne retouchée s'y lit, marquée « moi ».
  await page.goto("/setlists/crayon-b");
  await ouvrirPartitions(page);
  await expect(page.locator('[data-marque="moi"]', { hasText: "flottait" })).toHaveCount(1);
  await expect(lue(page, "planait")).toHaveCount(0);
});

test.describe("BC-5, iPhone et iPad : la page derrière les feuilles revient à sa place après le clavier", () => {
  // Vu au simulateur : le clavier fait défiler la page pour montrer le champ des paroles, et l'y laisse. Chromium n'a pas
  // ce clavier : le test fait défiler la page comme lui, feuille ouverte. Sans `usePositionRendue` la page reste
  // déplacée ; relue à chaque feuille (première version), la position déplacée était celle rendue après la question.
  const clavier = (page: Page) => page.evaluate(() => window.scrollTo(0, window.scrollY + 120));
  const position = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
  async function ouvrirLaLigne(page: Page): Promise<number> {
    await basculerMode(page);
    await page.getByRole("button", { name: "Paroles", exact: true }).click();
    await ligne(page, "planait").evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 200));
    const y = await position(page);
    expect(y, "la page défile jusqu'à la ligne").toBeGreaterThan(50);
    await ligne(page, "planait").click();
    const champ = feuille(page).locator("textarea");
    await champ.fill((await champ.inputValue()).replace("planait", "flottait"));
    await clavier(page);
    expect(await position(page), "le clavier a déplacé la page").toBe(y + 120);
    await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
    return y;
  }

  test("la ligne, la question, « Annuler », la feuille, « Annuler » : la page est revenue, rien n'est écrit", async ({ page }) => {
    const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a");
    const y = await ouvrirLaLigne(page);
    await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
    const choix = page.locator("[data-choix-destination]");
    await expect(choix).toBeVisible();
    await choix.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(feuille(page).getByText("flottait")).toBeVisible();
    await feuille(page).getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(() => position(page), { message: "feuilles fermées : la page est où elle était avant le clavier" }).toBe(y);
    expect(db.writes.filter((w) => w.path.startsWith("setlists") || w.path.startsWith("partitions/"))).toEqual([]);
  });

  test("la question, « Enregistrer » : la page revient sur la ligne retouchée", async ({ page }) => {
    await ouvrirSetlist(page, RESPONSABLE, "crayon-a");
    const y = await ouvrirLaLigne(page);
    await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
    await choisirDestination(page, "moi");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(ligne(page, "flottait")).toBeVisible();
    await expect.poll(() => position(page)).toBe(y);
  });
});

test("BC-5, relecture : « Annuler » de la question garde la retouche après une suppression annulée, et reprend une ligne instrumentale ajoutée", async ({ page }) => {
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a");
  await basculerMode(page);
  await retoucherParoles(page, "planait", (v) => v.replace("planait", "flottait"));
  const choix = page.locator("[data-choix-destination]");
  await choix.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(feuille(page).getByText("flottait")).toBeVisible();
  // Supprimer la ligne, puis renoncer à la question : la retouche d'avant est toujours dans la feuille.
  await feuille(page).getByRole("button", { name: "Supprimer la ligne" }).click();
  await feuille(page).locator("[data-confirmation-suppression]").getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(choix).toBeVisible();
  await choix.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(feuille(page).getByText("flottait")).toBeVisible();
  // Une ligne instrumentale ajoutée après, puis la question annulée : la feuille la reprend, prête à être validée.
  await feuille(page).getByRole("button", { name: "+ Ligne instrumentale après" }).click();
  await feuille(page).getByRole("button", { name: "G", exact: true }).first().click();
  await feuille(page).getByRole("button", { name: "Valider l'accord" }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await expect(choix).toBeVisible();
  await choix.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(feuille(page).getByText("Ligne instrumentale")).toBeVisible();
  expect(db.writes.filter((w) => w.path.startsWith("setlists") || w.path.startsWith("partitions/")), "rien d'écrit").toEqual([]);
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await choisirDestination(page, "moi");
  await expect.poll(() => String(db.doc(`partitions/${RESPONSABLE.uid}__abba-pere`)?.content ?? ""), { message: "la ligne instrumentale est ajoutée après la ligne" }).toMatch(/planait sur la \[A\]terre,\n\[G\]/);
});

test("un responsable enregistre « Pour tout le culte » : l'item porte la retouche, les partitions personnelles restent intactes", async ({ page, browser }) => {
  // La partition déposée de la musicienne : une autre ligne retouchée.
  const sienne = { ownerUid: MUSICIEN.uid, ownerName: "Nadège T.", base: ABBA, content: ABBA.replace("Bien a[F#m]vant", "Bien a[F#m]vant tout"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a", { ...DOCS, [MA_PARTITION]: sienne });
  await basculerMode(page);
  await retoucherParoles(page, "planait", (v) => v.replace("planait", "flottait"));

  // Le choix à deux lignes (un responsable), Pour moi par défaut.
  const choix = page.locator("[data-choix-destination]");
  await expect(choix).toBeVisible();
  await expect(choix.getByRole("radio", { name: /^Pour moi/ })).toBeChecked();
  await expect(choix.getByText("Seul toi la vois, dans tous tes cultes.")).toBeVisible();
  await expect(choix.getByText("Pour tout le culte du 21 sept.")).toBeVisible();
  await expect(choix.getByText("Tout le monde la lit.")).toBeVisible();
  await capture(page, "crayon-choix-destination");
  // BC-5 : « Annuler » revient à la feuille avec la retouche (avant, elle était perdue sans un mot).
  await choix.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(choix).toBeHidden();
  await expect(feuille(page).getByText("flottait")).toBeVisible();
  expect(db.writes.filter((w) => w.path.startsWith("setlists") || w.path.startsWith("partitions/")), "rien d'écrit tant que le lieu n'est pas choisi").toEqual([]);
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await choisirDestination(page, "culte");

  await expect.poll(() => (db.doc("setlists/crayon-a")!.items as { contentOverride?: string }[])[0].contentOverride ?? "").toContain("flottait");
  expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "aucune partition touchée").toEqual([]);
  expect(db.doc(MA_PARTITION)).toMatchObject({ base: ABBA, content: sienne.content });
  // L'historique s'écrit après la setlist.
  await expect.poll(() => db.list("setlists/crayon-a/history").length, { message: "l'historique de la setlist" }).toBeGreaterThan(0);

  // Chez la musicienne : la ligne du culte se lit marquée « culte », sa propre ligne reste « moi ».
  const { defaultBrowserType: _ignore, ...use } = test.info().project.use as Record<string, unknown>;
  const contexte = await browser.newContext({ ...(use as BrowserContextOptions), baseURL: new URL(page.url()).origin });
  try {
    const autre = await contexte.newPage();
    await signInAs(autre, MUSICIEN, {}, "/setlists/crayon-a", db);
    await ouvrirPartitions(autre);
    await expect(autre.locator('[data-marque="culte"]', { hasText: "flottait" })).toHaveCount(1);
    await expect(autre.locator('[data-marque="moi"]', { hasText: "Bien" })).toHaveCount(1);
  } finally {
    await contexte.close();
  }
});

test("« Passer au culte » : ma ligne rejoint le culte, ma partition suit, mes autres retouches restent", async ({ page }) => {
  const moi = { ownerUid: RESPONSABLE.uid, ownerName: "Corentin V.", base: ABBA, content: ABBA.replace("planait", "flottait").replace("Bien a[F#m]vant", "Bien a[F#m]vant tout"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a", { ...DOCS, [`partitions/${RESPONSABLE.uid}__abba-pere`]: moi });
  // Hors Crayon : pas de lien.
  await expect(page.getByText("Passer au culte")).toHaveCount(0);
  await basculerMode(page);
  const flottait = page.locator('[data-marque="moi"]', { hasText: "flottait" });
  await expect(flottait).toHaveCount(1);
  await capture(page, "crayon-passer-au-culte");
  // Le lien de la ligne « flottait » (la ligne « Bien avant tout », plus haut, a le sien).
  await flottait.locator("xpath=following-sibling::button[1]").click();

  await expect.poll(() => (db.doc("setlists/crayon-a")!.items as { contentOverride?: string }[])[0].contentOverride ?? "").toContain("flottait");
  const partition = () => db.doc(`partitions/${RESPONSABLE.uid}__abba-pere`)!;
  await expect.poll(() => String(partition().base)).toContain("flottait");
  expect(String(partition().content)).toContain("Bien a[F#m]vant tout");
  // La ligne n'est plus « moi » : elle est celle du culte ; l'autre l'est encore.
  await expect(page.locator('[data-marque="moi"]', { hasText: "flottait" })).toHaveCount(0);
  await expect(page.locator('[data-marque="culte"]', { hasText: "flottait" })).toHaveCount(1);
  await expect(page.locator('[data-marque="moi"]', { hasText: "Bien" })).toHaveCount(1);
});

test("page d'un chant (FR) : « Crayon », une retouche Pour moi, sans choix de culte", async ({ page }) => {
  await sansAide(page);
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, RESPONSABLE, DOCS, "/songs/abba-pere");
  const crayon = page.getByRole("button", { name: "Crayon", exact: true }).filter({ visible: true }).first();
  await expect(crayon).toBeVisible();
  await crayon.click();
  await expect(page.locator("[data-barre-crayon]").getByRole("button")).toHaveText(["Accord", "Paroles", "Terminé"]);
  await capture(page, "crayon-page-chant");
  await retoucherParoles(page, "planait", (v) => v.replace("planait", "flottait"));
  await expect(page.locator("[data-choix-destination]")).toHaveCount(0);
  await expect(page.locator('[data-marque="moi"]', { hasText: "flottait" })).toHaveCount(1);
  expect(db.doc(`partitions/${RESPONSABLE.uid}__abba-pere`)).toMatchObject({ base: ABBA });
  expect(db.writes.filter((w) => w.path.startsWith("setlists"))).toEqual([]);
});

test("page d'un chant (ZH) : une retouche des paroles garde le pinyin et se lit marquée « moi »", async ({ page }) => {
  await enParoles(page);
  await sansAide(page);
  const db = await signInAs(page, MUSICIEN, DOCS, `/songs/${encodeURIComponent("一生爱你")}`);
  await page.getByRole("button", { name: "Crayon", exact: true }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Paroles", exact: true }).click();
  await page.getByRole("button").filter({ hasText: "宝" }).first().click();
  const champ = feuille(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace("宝贵", "珍贵"));
  await feuille(page).getByLabel("Pinyin").fill("qīn ài de zhēn guì yē sū nǐ ài hé děng de gān tián");
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await expect(page.locator('[data-marque="moi"]', { hasText: "珍" })).toHaveCount(1);
  await capture(page, "crayon-page-chant-zh");
  expect(String(db.doc(`partitions/${MUSICIEN.uid}__一生爱你`)!.content)).toContain("珍");
});

// Un passage ou tous (UP-3) : la page d'un chant dont ma structure répète le refrain propose le choix de la feuille.
const STRUCT_ABBA = ["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "chorus-3-4"];
const maPartitionRepetee = (slug: string, structure: string[]) => ({
  [`partitions/${MUSICIEN.uid}__${slug}`]: {
    slug, ownerUid: MUSICIEN.uid, ownerName: "Nadège T.", base: ABBA, content: null, structure, key: null,
    traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z"),
  },
});
const refrain = (page: Page, uid: string) => page.locator(`[data-section-uids~="${uid}"]`).first();

async function toucherSecondRefrain(page: Page) {
  await sansAide(page);
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, MUSICIEN, { ...DOCS, ...maPartitionRepetee("abba-pere", STRUCT_ABBA) }, "/songs/abba-pere");
  await page.getByRole("button", { name: "Crayon", exact: true }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Paroles", exact: true }).click();
  await refrain(page, "chorus-3-4").getByRole("button").filter({ hasText: "Abba" }).first().click();
  return db;
}
const remplacerPapa = async (page: Page) => {
  const champ = feuille(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace("Abba", "Papa"));
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
};

test("page d'un chant (FR) : « Seulement ce passage » d'avance, seul le 2e refrain change", async ({ page }) => {
  const db = await toucherSecondRefrain(page);
  await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
  await remplacerPapa(page);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(1);
  await expect(refrain(page, "chorus-3-2")).not.toContainText("Papa");
  const ecrit = db.doc(MA_PARTITION);
  expect(ecrit!.structure).toEqual(["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", expect.stringMatching(/^chorus-\d+-4$/)]);
  expect(Object.values(ecrit!.sectionOrigins as Record<string, string>)).toEqual(["chorus-3"]);
});

test("page d'un chant (FR) : « Toutes les répétitions » change les deux refrains", async ({ page }) => {
  const db = await toucherSecondRefrain(page);
  await feuille(page).getByRole("button", { name: "Toutes les répétitions" }).click();
  await remplacerPapa(page);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(2);
  expect(db.doc(`partitions/${MUSICIEN.uid}__abba-pere`)!.structure).toEqual(STRUCT_ABBA);
});

// S2 (docs/spec-corrections-app-installee.md, 18/12/2026) : « Seulement ce passage » manquait sur la page du chant ouverte
// depuis une setlist, et il était ignoré « Pour tout le culte » quand on a sa propre structure du chant.
const lienDeSetlist = `/songs/abba-pere?structure=${encodeURIComponent(JSON.stringify(STRUCT_ABBA))}`;
async function toucherSecondRefrainDepuisSetlist(page: Page, docs: Record<string, Record<string, unknown>> = {}) {
  await sansAide(page);
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, MUSICIEN, { ...DOCS, ...docs }, lienDeSetlist);
  await page.getByRole("button", { name: "Crayon", exact: true }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Paroles", exact: true }).click();
  await refrain(page, "chorus-3-4").getByRole("button").filter({ hasText: "Abba" }).first().click();
  return db;
}

test("S2, page du chant ouverte depuis une setlist : le choix s'affiche, « Seulement ce passage » d'avance, seul le 2e refrain change", async ({ page }) => {
  const db = await toucherSecondRefrainDepuisSetlist(page);
  await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
  await expect(feuille(page).getByRole("button", { name: "Toutes les répétitions" })).toBeVisible();
  await remplacerPapa(page);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(1);
  await expect(refrain(page, "chorus-3-2")).not.toContainText("Papa");
  const ecrit = db.doc(MA_PARTITION)!;
  expect(ecrit.structure).toEqual(["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", expect.stringMatching(/^chorus-\d+-4$/)]);
  expect(Object.values(ecrit.sectionOrigins as Record<string, string>)).toEqual(["chorus-3"]);
  // La page rouverte par le même lien : ma copie reste à son passage, le premier refrain est intact.
  await page.goto(lienDeSetlist);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(1);
  await expect(refrain(page, "chorus-3-2")).not.toContainText("Papa");
});

test("S2, page du chant ouverte depuis une setlist : « Toutes les répétitions » change les deux refrains, sans copie", async ({ page }) => {
  const db = await toucherSecondRefrainDepuisSetlist(page);
  await feuille(page).getByRole("button", { name: "Toutes les répétitions" }).click();
  await remplacerPapa(page);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(2);
  expect(db.doc(MA_PARTITION)!.structure ?? null).toBeNull();
});

test("S2, page du chant depuis une setlist, avec ma propre structure dans un autre ordre : la copie se range au même passage de MA structure", async ({ page }) => {
  // Ma structure : refrain d'abord, puis couplet, refrain. Le 2e refrain du lien (rang 4) est le 2e des miens (rang 2).
  const MIENNE = ["chorus-3-0", "verse-2-1", "chorus-3-2"];
  const db = await toucherSecondRefrainDepuisSetlist(page, maPartitionRepetee("abba-pere", MIENNE));
  await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
  await remplacerPapa(page);
  await expect.poll(() => String(db.doc(MA_PARTITION)!.content ?? "")).toContain("Papa");
  expect(db.doc(MA_PARTITION)!.structure).toEqual(["chorus-3-0", "verse-2-1", expect.stringMatching(/^chorus-\d+-2$/)]);
  await expect(page.locator("[data-copy-line]", { hasText: "Papa" })).toHaveCount(1);
  await expect(refrain(page, "chorus-3-2")).not.toContainText("Papa");
});

const SETLIST_REP = "setlists/crayon-rep";
const docsRep = (maStructure: string[] | null) => ({
  ...DOCS,
  [SETLIST_REP]: setlist("2026-09-21", [item({ songSlug: "abba-pere", position: 1, structureOverride: STRUCT_ABBA })]),
  ...(maStructure ? { [`partitions/${RESPONSABLE.uid}__abba-pere`]: { slug: "abba-pere", ownerUid: RESPONSABLE.uid, ownerName: "Corentin V.", base: ABBA, content: null, structure: maStructure, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") } } : {}),
});
type ItemEcrit = { contentOverride?: string; structureOverride?: string[]; sectionOrigins?: Record<string, string> };
for (const [nom, mienne, touche, attendu] of [
  ["la même que celle du culte", STRUCT_ABBA, "chorus-3-4", 4],
  ["dans un autre ordre", ["chorus-3-0", "verse-2-1", "chorus-3-2"], "chorus-3-2", 4],
] as const) {
  test(`S2, page de la setlist, « Pour tout le culte » avec ma propre structure (${nom}) : « Seulement ce passage » tient, le culte reçoit une copie`, async ({ page }) => {
    const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-rep", docsRep([...mienne]));
    await basculerMode(page);
    await page.getByRole("button", { name: "Paroles", exact: true }).click();
    await refrain(page, touche).getByRole("button").filter({ hasText: "Abba" }).first().click();
    await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
    await remplacerPapa(page);
    await choisirDestination(page, "culte");
    await expect.poll(() => (db.doc(SETLIST_REP)!.items as ItemEcrit[])[0].contentOverride ?? "").toContain("Papa");
    const it = (db.doc(SETLIST_REP)!.items as ItemEcrit[])[0];
    expect(it.structureOverride).toEqual(STRUCT_ABBA.map((ov, k) => (k === attendu ? expect.stringMatching(new RegExp(`^chorus-\\d+-${attendu}$`)) : ov)));
    expect(Object.values(it.sectionOrigins ?? {})).toEqual(["chorus-3"]);
    // Le refrain d'origine garde « Abba » : la retouche n'est que dans la copie.
    expect(it.contentOverride!.split("Papa").length - 1).toBe(1);
    expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "ma partition n'est pas touchée").toEqual([]);
  });
}

test("S2, page de la setlist : un passage que le culte ne joue pas, « Pour tout le culte » le dit et n'écrit rien", async ({ page }) => {
  // Ma structure joue le refrain trois fois, celle du culte deux : le troisième n'a pas de place dans le culte.
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-rep", docsRep([...STRUCT_ABBA, "chorus-3-5"]));
  await basculerMode(page);
  await page.getByRole("button", { name: "Paroles", exact: true }).click();
  await refrain(page, "chorus-3-5").getByRole("button").filter({ hasText: "Abba" }).first().click();
  await remplacerPapa(page);
  await choisirDestination(page, "culte");
  await expect(page.getByText("Ce passage n'est pas joué dans la version du culte")).toBeVisible();
  expect(db.writes.filter((w) => w.path === SETLIST_REP || w.path.startsWith("partitions/"))).toEqual([]);
});

test("S2, fonctions pures : le même passage d'une structure à l'autre, par section du chant et par rang", () => {
  const ids = ["intro-1", "verse-2", "chorus-3", "verse-5", "chorus-7"];
  const culte = { structure: STRUCT_ABBA, ids };
  const moi = { structure: ["chorus-3-0", "verse-2-1", "chorus-7-2"], origines: { "chorus-7": "chorus-3" }, ids };
  // Mon 2e refrain (une copie à moi) est le 2e refrain du culte, rang 4 ; mon 1er, son rang 2.
  expect(memePassage(moi, 2, culte)).toEqual({ index: 4, sectionId: "chorus-3", repete: true });
  expect(memePassage(moi, 0, culte)).toEqual({ index: 2, sectionId: "chorus-3", repete: true });
  expect(memePassage(moi, 1, culte)).toEqual({ index: 1, sectionId: "verse-2", repete: false });
  // Un passage que l'autre structure ne joue pas : rien.
  expect(memePassage({ structure: [...STRUCT_ABBA, "chorus-3-5"], ids }, 5, culte)).toBeNull();
  expect(memePassage(culte, 0, moi)).toBeNull();
  // Le lien de la setlist lu avec ma partition : ma copie se voit à son passage, le reste ne bouge pas.
  expect(avecMesCopies(culte, moi)).toEqual(["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "chorus-7-4"]);
  expect(avecMesCopies(culte, null)).toEqual(STRUCT_ABBA);
  expect(avecMesCopies(culte, { structure: ["chorus-3-0"], ids })).toEqual(STRUCT_ABBA);
});


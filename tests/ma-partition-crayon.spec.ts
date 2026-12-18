import { readFileSync } from "node:fs";
import { expect, test, type BrowserContextOptions, type Page } from "@playwright/test";
import { fusionner, passerAuCulte, rangDansLaCourante } from "../src/lib/partition/fusion";
import { avecMesCopies, memePassage } from "../src/lib/setlist/memePassage";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { basculerMode } from "./helpers/menuSetlist";
import { ouvrirPartitions } from "./helpers/setlist";

// Le Crayon du site depuis le lot BC, BC-6 (docs/spec-ma-version-gcc-louange.md) : pour qui règle la setlist seulement,
// et pour tout le culte, sans question. « Pour moi », « Passer au culte », « Ordre » et le Crayon de la page d'un chant
// ne sont plus sur le site (ils étaient MP-3, docs/spec-ma-partition.md) : ce fichier le vérifie ; la retouche pour moi
// se teste dans GCC Louange (tests/app-musiciens-retouche.spec.ts, -chant-seul). Base simulée ; noms fictifs.
// Agencement (barre basse) : dans SPECS_GRAND_ECRAN.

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

test("BC-6 : un musicien sans droit n'a plus de Crayon sur la setlist ; sa partition reste dans la base et le site lit la version du culte", async ({ page }) => {
  const sienne = { ownerUid: MUSICIEN.uid, ownerName: "Nadège T.", base: ABBA, content: ABBA.replace("planait", "flottait"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const db = await ouvrirSetlist(page, MUSICIEN, "crayon-a", { ...DOCS, [MA_PARTITION]: sienne });
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
  for (const nom of ["Crayon", "Adapter", "Ma version"]) await expect(page.getByRole("button", { name: nom, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitemcheckbox", { name: "Crayon" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-barre-crayon]")).toHaveCount(0);
  await expect(lue(page, "planait")).toHaveCount(1);
  await expect(lue(page, "flottait")).toHaveCount(0);
  await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
  await capture(page, "site-sans-crayon");
  expect(db.writes.filter((w) => w.path.startsWith("setlists") || w.path.startsWith("partitions/")), "rien d'écrit").toEqual([]);
  expect(db.doc(MA_PARTITION)).toMatchObject({ content: sienne.content });
});

test.describe("BC-5, iPhone et iPad : la page derrière la feuille revient à sa place après le clavier", () => {
  // Vu au simulateur : le clavier fait défiler la page pour montrer le champ des paroles, et l'y laisse. Chromium n'a pas
  // ce clavier : le test fait défiler la page comme lui, feuille ouverte. Sans `usePositionRendue` la page reste déplacée.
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

  test("la ligne, « Annuler » : la page est revenue, rien n'est écrit", async ({ page }) => {
    const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a");
    const y = await ouvrirLaLigne(page);
    await feuille(page).getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(() => position(page), { message: "feuille fermée : la page est où elle était avant le clavier" }).toBe(y);
    expect(db.writes.filter((w) => w.path.startsWith("setlists") || w.path.startsWith("partitions/"))).toEqual([]);
  });

  test("la ligne, « Valider » : la page revient sur la ligne retouchée, sans question", async ({ page }) => {
    await ouvrirSetlist(page, RESPONSABLE, "crayon-a");
    const y = await ouvrirLaLigne(page);
    await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
    await expect(page.locator("[data-choix-destination]")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(ligne(page, "flottait")).toBeVisible();
    await expect.poll(() => position(page)).toBe(y);
  });
});

test("qui règle la setlist retouche au Crayon, pour tout le culte : l'item porte la retouche, les partitions personnelles restent intactes", async ({ page, browser }) => {
  // La partition déposée de la musicienne : une autre ligne retouchée.
  const sienne = { ownerUid: MUSICIEN.uid, ownerName: "Nadège T.", base: ABBA, content: ABBA.replace("Bien a[F#m]vant", "Bien a[F#m]vant tout"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a", { ...DOCS, [MA_PARTITION]: sienne });
  await basculerMode(page);
  await expect(page.getByText("Crayon : touche un accord ou un mot pour le retoucher. La retouche vaut pour tout le culte : tout le monde la lit.")).toBeVisible();
  const barre = page.locator("[data-barre-crayon]");
  await expect(barre.getByRole("button")).toHaveText(["Accord", "Paroles", "Terminé"]);
  await expect(barre.getByRole("button", { name: "Accord", exact: true })).toHaveAttribute("aria-pressed", "true");
  await capture(page, "crayon-barre-basse");
  await retoucherParoles(page, "planait", (v) => v.replace("planait", "flottait"));
  // Plus de question « Pour moi / Pour tout le culte » (BC-6) : la retouche part à la setlist.
  await expect(page.locator("[data-choix-destination]")).toHaveCount(0);
  await expect(page.getByText("Pour moi", { exact: true })).toHaveCount(0);

  await expect.poll(() => (db.doc("setlists/crayon-a")!.items as { contentOverride?: string }[])[0].contentOverride ?? "").toContain("flottait");
  expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "aucune partition touchée").toEqual([]);
  expect(db.doc(MA_PARTITION)).toMatchObject({ base: ABBA, content: sienne.content });
  // L'historique s'écrit après la setlist.
  await expect.poll(() => db.list("setlists/crayon-a/history").length, { message: "l'historique de la setlist" }).toBeGreaterThan(0);

  // Chez la musicienne : la ligne du culte se lit marquée « culte » ; sa propre ligne ne se lit plus sur le site.
  const { defaultBrowserType: _ignore, ...use } = test.info().project.use as Record<string, unknown>;
  const contexte = await browser.newContext({ ...(use as BrowserContextOptions), baseURL: new URL(page.url()).origin });
  try {
    const autre = await contexte.newPage();
    await signInAs(autre, MUSICIEN, {}, "/setlists/crayon-a", db);
    await ouvrirPartitions(autre);
    await expect(autre.locator('[data-marque="culte"]', { hasText: "flottait" })).toHaveCount(1);
    await expect(autre.locator('[data-marque="moi"]')).toHaveCount(0);
    await expect(autre.locator("[data-copy-line]", { hasText: "avant tout" })).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});

test("BC-6 : plus de « Passer au culte » ni de ligne « moi » au Crayon, même avec ma partition dans la base", async ({ page }) => {
  const moi = { ownerUid: RESPONSABLE.uid, ownerName: "Corentin V.", base: ABBA, content: ABBA.replace("planait", "flottait"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-a", { ...DOCS, [`partitions/${RESPONSABLE.uid}__abba-pere`]: moi });
  await basculerMode(page);
  await expect(page.locator("[data-barre-crayon]")).toBeVisible();
  await expect(page.getByText("Passer au culte")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Revenir à la présidence" })).toHaveCount(0);
  await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
  await expect(lue(page, "planait")).toHaveCount(1);
  expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
});

for (const [slug, mot, zh] of [["abba-pere", "planait", false], ["一生爱你", "宝", true]] as const) {
  test(`BC-6, page d'un chant (${zh ? "ZH" : "FR"}) : plus de Crayon, aucune ligne ne se touche, ma partition ne s'y lit pas`, async ({ page }) => {
    await sansAide(page);
    await enParoles(page);
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    const source = readFileSync(`content/songs/${slug}.cho`, "utf8");
    const mienne = { slug, ownerUid: MUSICIEN.uid, ownerName: "Nadège T.", base: source, content: source.replace(mot, zh ? "寶" : "flottait"), structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
    const db = await signInAs(page, MUSICIEN, { ...DOCS, [`partitions/${MUSICIEN.uid}__${slug}`]: mienne }, `/songs/${encodeURIComponent(slug)}`);
    await expect(lue(page, mot).first()).toBeVisible();
    await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
    await expect(page.getByRole("button", { name: "Crayon", exact: true })).toHaveCount(0);
    await expect(page.locator("[data-barre-crayon], [data-ligne-crayon]")).toHaveCount(0);
    await expect(lue(page, zh ? "寶" : "flottait")).toHaveCount(0);
    await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);
    expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
  });
}

const STRUCT_ABBA = ["intro-1-0", "verse-2-1", "chorus-3-2", "verse-5-3", "chorus-3-4"];
const refrain = (page: Page, uid: string) => page.locator(`[data-section-uids~="${uid}"]`).first();
/** « Abba » devient « Papa » dans la ligne ouverte, puis « Valider » (les paroles, puis la ligne). */
async function remplacerPapa(page: Page) {
  const champ = feuille(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace("Abba", "Papa"));
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
}

// S2 (docs/spec-corrections-app-installee.md, 18/12/2026) : « Seulement ce passage », pour tout le culte. Depuis BC-6 le
// site lit la structure du culte, même si j'ai la mienne dans la base : le passage touché est celui du culte.
const SETLIST_REP = "setlists/crayon-rep";
const docsRep = (maStructure: string[] | null) => ({
  ...DOCS,
  [SETLIST_REP]: setlist("2026-09-21", [item({ songSlug: "abba-pere", position: 1, structureOverride: STRUCT_ABBA })]),
  ...(maStructure ? { [`partitions/${RESPONSABLE.uid}__abba-pere`]: { slug: "abba-pere", ownerUid: RESPONSABLE.uid, ownerName: "Corentin V.", base: ABBA, content: null, structure: maStructure, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") } } : {}),
});
type ItemEcrit = { contentOverride?: string; structureOverride?: string[]; sectionOrigins?: Record<string, string> };
for (const [nom, mienne] of [
  ["sans structure à moi", null],
  ["avec ma propre structure dans la base, dans un autre ordre", ["chorus-3-0", "verse-2-1", "chorus-3-2"]],
] as const) {
  test(`S2, page de la setlist, ${nom} : la structure affichée est celle du culte, « Seulement ce passage » copie le passage touché dans la setlist`, async ({ page }) => {
    const db = await ouvrirSetlist(page, RESPONSABLE, "crayon-rep", docsRep(mienne ? [...mienne] : null));
    await expect(page.locator("[data-section-uids]").filter({ visible: true })).toHaveCount(STRUCT_ABBA.length);
    await basculerMode(page);
    await page.getByRole("button", { name: "Paroles", exact: true }).click();
    await refrain(page, "chorus-3-4").getByRole("button").filter({ hasText: "Abba" }).first().click();
    await expect(feuille(page).getByRole("button", { name: "Seulement ce passage" })).toHaveAttribute("aria-pressed", "true");
    await remplacerPapa(page);
    await expect.poll(() => (db.doc(SETLIST_REP)!.items as ItemEcrit[])[0].contentOverride ?? "").toContain("Papa");
    const it = (db.doc(SETLIST_REP)!.items as ItemEcrit[])[0];
    expect(it.structureOverride).toEqual(STRUCT_ABBA.map((ov, k) => (k === 4 ? expect.stringMatching(/^chorus-\d+-4$/) : ov)));
    expect(Object.values(it.sectionOrigins ?? {})).toEqual(["chorus-3"]);
    // Le refrain d'origine garde « Abba » : la retouche n'est que dans la copie.
    expect(it.contentOverride!.split("Papa").length - 1).toBe(1);
    expect(db.writes.filter((w) => w.path.startsWith("partitions/")), "ma partition n'est pas touchée").toEqual([]);
  });
}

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


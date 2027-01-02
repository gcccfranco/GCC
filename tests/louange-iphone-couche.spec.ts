import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, curseurPage, onStage, ouvrirReglages } from "./helpers/louange";
import { coupesDeSection, indicesDePage, paginateSuite, pagesUneColonne, suffixeColonnes, type NiveauSuite, type PerfPage } from "../src/lib/performance/columns";

// Mode louange sur un iPhone couché (docs/spec-louange-iphone-couche.md) : deux colonnes qui se suivent, une section
// coupée entre deux colonnes, jamais entre deux pages. Comptes simulés, noms fictifs. Les tests à l'écran posent
// eux-mêmes la taille de l'iPhone : ils tournent sur le projet « telephone » seulement.

// ─── Calcul ───────────────────────────────────────────────────────────────────

const LIGNE = 40;
const TITRE = 30;
const PIED = 16;
/** Section de `n` lignes de 40 px ; `vides` : rangs des lignes vides (20 px). */
function section(n: number, vides: number[] = [], seules: number[] = []) {
  let y = TITRE;
  const lignes = Array.from({ length: n }, (_, i) => {
    const h = vides.includes(i) ? 20 : LIGNE;
    y += h;
    return vides.includes(i) ? null : { haut: y - h, bas: y, seule: seules.includes(i) };
  });
  return { hauteur: y + PIED, coupes: coupesDeSection(lignes, y + PIED) };
}
/** Blocs 1 à n ; le bloc 0 est l'en-tête (115 px). */
function chant(sections: ReturnType<typeof section>[], largeurs = [1, 0.9, 0.8]) {
  const heights = [115, ...sections.map((s) => s.hauteur)];
  const niveaux: NiveauSuite[] = largeurs.map((largeur) => ({ largeur, heights, coupes: new Map(sections.map((s, i) => [i + 1, s.coupes])) }));
  return { flow: sections.map((_, i) => i + 1), header: 0, heightsFull: heights, niveaux };
}
const lues = (pages: PerfPage[]) => pages.flatMap(indicesDePage);

test.describe("calcul", () => {
  test.beforeEach(() => test.skip(test.info().project.name !== "telephone", "calcul pur : une fois suffit"));

  test("coupes d'une section : deux lignes au moins de chaque côté, rien ne se perd", () => {
    expect(section(3).coupes).toEqual([]);
    const { hauteur, coupes } = section(5);
    expect(coupes.map((c) => c.debut)).toEqual([2, 3]);
    for (const c of coupes) expect(c.gauche + c.droite).toBe(hauteur + TITRE + PIED);
  });

  test("ligne vide : la coupe la laisse de côté ; une ligne d'accords seuls reste avec la suivante", () => {
    const [vide] = section(7, [3]).coupes.filter((c) => c.vide);
    expect(vide).toMatchObject({ fin: 3, debut: 4 });
    expect(vide.gauche).toBe(TITRE + 3 * LIGNE + PIED);
    expect(section(6, [], [2]).coupes.map((c) => c.debut)).toEqual([2, 4]);
  });

  test("une section trop haute se coupe entre deux colonnes, jamais entre deux pages", () => {
    const pages = paginateSuite({ ...chant([section(9), section(9)]), pageHeight: 300, reserveSuite: 60 });
    expect(pages).toHaveLength(2);
    for (const p of pages) expect(p.suite?.coupure).toBeTruthy();
    expect(lues(pages)).toEqual([0, 1, 2]);
    for (const p of pages) expect(p.scale, "plus grand qu'en une colonne").toBeGreaterThan(300 / section(9).hauteur);
  });

  test("une page qui tient en une colonne à 100 % y reste", () => {
    const pages = paginateSuite({ ...chant([section(1), section(1)]), pageHeight: 400, reserveSuite: 60 });
    expect(pages).toEqual([{ header: null, cols: [[0, 1, 2]], scale: 1 }]);
  });

  test("80 % : au-dessus les sections se réunissent, au-dessous elles se séparent", () => {
    const c = chant([section(8), section(8)]);
    const hauteurPour = (taille: number) => section(8).hauteur * taille;
    expect(paginateSuite({ ...c, pageHeight: hauteurPour(0.81), teteReduite: true })).toHaveLength(1);
    expect(paginateSuite({ ...c, pageHeight: hauteurPour(0.79), teteReduite: true })).toHaveLength(2);
  });

  test("entre deux sections plutôt que dans une, puis à la ligne vide, si la taille y perd peu", () => {
    const entre = paginateSuite({ ...chant([section(6), section(6)]), pageHeight: section(6).hauteur, teteReduite: true });
    expect(entre[0].cols).toEqual([[1], [2]]);
    expect(entre[0].suite?.coupure).toBeUndefined();
    const [vide] = paginateSuite({ ...chant([section(9, [4])]), pageHeight: 220, teteReduite: true });
    expect(vide.suite?.coupure).toEqual({ bloc: 1, fin: 4, debut: 5 });
  });

  test("un bloc caché ne fait jamais une page à lui seul", () => {
    const heights = [115, 206, 206, 0];
    const niveaux = [1, 0.9, 0.8].map((largeur) => ({ largeur, heights, coupes: new Map() }));
    const pages = paginateSuite({ flow: [1, 2, 3], header: 0, heightsFull: heights, niveaux, pageHeight: 320, reserveSuite: 110, pastille: 64, teteReduite: true });
    for (const p of pages) expect(indicesDePage(p).some((i) => i > 0 && heights[i] > 0)).toBe(true);
    expect(lues(pages)).toEqual([0, 1, 2, 3]);
  });

  test("une page réunie et réduite a sa propre clé, même en une colonne", () => {
    const niveaux = [{ largeur: 1, heights: [0, 320, 80], coupes: new Map() }, { largeur: 0.9, heights: [0, 300, 80], coupes: new Map() }, { largeur: 0.8, heights: [0, 275, 78], coupes: new Map() }];
    const pages = paginateSuite({ flow: [1, 2], header: null, heightsFull: [0, 185, 75], niveaux, pageHeight: 281, reserveSuite: 50 });
    expect(pages).toMatchObject([{ cols: [[1, 2]], suite: {} }]);
    expect(suffixeColonnes(pages[0])).toBe("x3");
  });

  test("accords éteints : une ligne sans rien à voir ne compte pas dans les deux lignes", () => {
    const lignes = Array.from({ length: 6 }, (_, i) => ({ haut: 40 * i, bas: 40 * i + 40, seule: i === 0 || i === 5, muette: i === 0 || i === 5 }));
    expect(coupesDeSection(lignes, 256).map((c) => c.debut)).toEqual([3]);
  });

  test("un grand en-tête n'écrase pas la première section", () => {
    const c = chant([section(2), section(9)]);
    c.heightsFull[0] = 180;
    const [premiere] = paginateSuite({ ...c, pageHeight: 212, reserveSuite: 80, teteReduite: true });
    expect(premiere).toMatchObject({ header: 0, cols: [[1]], scale: 1, suite: { sansEntete: true } });
    const pages = paginateSuite({ ...c, pageHeight: 212, reserveSuite: 80 });
    expect(pages[0].cols).toEqual([[0]]);
    expect(pages[1].scale).toBe(1);
  });

  test("toujours au plus autant de pages qu'avant, texte jamais plus petit sauf réunion à 80 % au moins", () => {
    for (let graine = 1; graine <= 400; graine++) {
      let x = graine;
      const hasard = (n: number) => (x = (x * 48271) % 2147483647) % n;
      const sections = Array.from({ length: 1 + hasard(8) }, () => { const n = 1 + hasard(14); return section(n, hasard(3) ? [] : [Math.floor(n / 2)].filter((v) => v > 0 && v < n - 1)); });
      const c = chant(sections);
      c.heightsFull[0] = 90 + hasard(100);
      for (const i of c.flow) if (!hasard(6)) { for (const n of c.niveaux) { n.heights[i] = 0; n.coupes.set(i, []); } }
      const options = { pageHeight: 200 + hasard(200), reserveSuite: 50 + hasard(60), pastille: hasard(2) ? 64 : 0 };
      const pages = paginateSuite({ ...c, ...options, teteReduite: !!hasard(2) });
      // Sans les blocs cachés : avant, la pastille « Ensuite » pouvait suivre l'un d'eux sur une page vide.
      const avant = pagesUneColonne([0, ...c.flow.filter((i) => c.heightsFull[i] > 0)], c.heightsFull, options.pageHeight, new Set([0]), options.reserveSuite, options.pastille);
      expect(lues(pages), `graine ${graine}`).toEqual([0, ...c.flow]);
      expect(pages.length, `graine ${graine}`).toBeLessThanOrEqual(avant.length);
      for (const p of pages) {
        const idx = indicesDePage(p);
        const pire = Math.min(...avant.filter((a) => indicesDePage(a).some((i) => i > 0 && idx.includes(i))).map((a) => a.scale));
        expect(p.scale, `graine ${graine}`).toBeGreaterThanOrEqual(Math.min(pire, 0.8) - 1e-6);
        if (c.flow.some((i) => c.heightsFull[i] > 0) && !idx.includes(0)) expect(idx.some((i) => c.heightsFull[i] > 0), `graine ${graine} : page vide`).toBe(true);
      }
    }
  });
});

// ─── À l'écran ────────────────────────────────────────────────────────────────

const LENA: FakeProfile = { uid: "uid-lena", email: "lena.fabre@example.invalid", serviceRoles: { "Culte Francophone": ["musicien"] } };
const SL = "iphone-couche-sl";
const TAILLES = [[874, 402], [956, 440], [667, 375]] as const;

const setlist = (slugs: string[]) => ({
  title: "Culte du 3 janvier", leader: "Présidence", category: "Culte Francophone", date: "2027-01-03", language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false,
  items: slugs.map((songSlug, i) => ({ songSlug, position: i + 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" })),
});

async function ouvrir(page: Page, slugs: string[], taille: readonly [number, number], prefs: Record<string, string> = {}, autres: Record<string, unknown> = {}) {
  test.skip(test.info().project.name !== "telephone", "la taille de l'iPhone est posée par le test");
  await page.setViewportSize({ width: taille[0], height: taille[1] });
  await page.addInitScript((p) => {
    for (const [k, v] of Object.entries({ "perf-role-preset": "pianiste", "jianpu-sheet-pref": "never", "accords-aide-vue": "1", "perf-astuce-rappel-joue": "2", ...p })) localStorage.setItem(k, v);
  }, prefs);
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, LENA, { [`setlists/${SL}`]: setlist(slugs), ...autres }, `/setlists/${SL}`);
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  await expect(onStage(page, "[data-trait-ligne]").first()).toBeVisible();
  return db;
}

type Vue = { lignes: string[]; sections: string[]; noms: string[]; colonnes: number; taille: number; bas: number; droite: number };
async function lirePage(page: Page): Promise<Vue> {
  // Polices, coupures et nouvelle mise en page : la pagination ne bouge plus.
  const passes = () => page.locator("[data-performance-mode]").getAttribute("data-passes-pagination");
  let avant = await passes();
  await expect.poll(async () => { const p = await passes(); const stable = p === avant; avant = p; return stable; }, { intervals: [350] }).toBe(true);
  return vueDePage(page);
}
function vueDePage(page: Page): Promise<Vue> {
  return page.evaluate(() => {
    const vus = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-performance-mode] ${s}`)).filter((e) => !e.closest("[aria-hidden=true]"));
    const lignes = vus("[data-trait-ligne]");
    const rangees = lignes.flatMap((l) => Array.from(l.querySelectorAll("[data-rangee]")).map((r) => r.getBoundingClientRect()));
    const premiere = lignes[0];
    return {
      lignes: lignes.map((l) => `${l.closest("[data-section]")?.getAttribute("data-section-uids")}|${l.dataset.traitSection}|${l.dataset.traitLigne}`),
      sections: vus("[data-section]").map((s) => s.getAttribute("data-section-uids") ?? ""),
      noms: vus("[data-section-nom]").map((s) => s.textContent ?? ""),
      colonnes: vus("[data-col-page]").length,
      taille: premiere ? premiere.getBoundingClientRect().width / premiere.offsetWidth : 1,
      bas: Math.max(...lignes.map((l) => l.getBoundingClientRect().bottom)),
      droite: Math.max(...rangees.map((r) => r.right)),
    };
  });
}
/** Une page tournée ne relance pas la mise en page : deux images suffisent après la première. */
async function toutLire(page: Page): Promise<Vue[]> {
  const vues = [await lirePage(page)];
  const curseur = curseurPage(page);
  const n = (await curseur.count()) ? Number(await curseur.getAttribute("max")) : 0;
  for (let p = 1; p <= n; p++) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await curseur.inputValue())).toBe(p);
    await page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
    vues.push(await vueDePage(page));
  }
  return vues;
}
for (const disposition of ["reperes", "scene", "partition", "sections"]) {
  test(`disposition ${disposition} : rien ne dépasse, la suite se reconnaît`, async ({ page }) => {
    await ouvrir(page, ["abba-pere", "一生爱你"], TAILLES[0], { disposition });
    await expect(page.locator("[data-performance-mode]")).toHaveAttribute("data-disposition", disposition);
    await capture(page, `dispo-${disposition}`);
    const vues = await toutLire(page);
    for (const v of vues) { expect(v.bas).toBeLessThanOrEqual(TAILLES[0][1]); expect(v.droite).toBeLessThanOrEqual(TAILLES[0][0]); }
    const coupee = vues.findIndex((v) => v.colonnes === 2 && new Set(v.sections).size < v.sections.length);
    expect(coupee, "une section est coupée").toBeGreaterThanOrEqual(0);
    for (let i = vues.length; i > coupee + 1; i--) { await page.keyboard.press("ArrowLeft"); await lirePage(page); }
    await expect(onStage(page, "[data-section]").getByText("(suite)", { exact: false }).locator("visible=true").first()).toBeVisible();
    await capture(page, `dispo-${disposition}-coupee`);
  });
}

const capture = async (page: Page, nom: string) => { if (process.env.PW_CAPTURES) await page.screenshot({ path: `${process.env.PW_CAPTURES}/${nom}.png` }); };

for (const taille of TAILLES) {
  for (const slug of ["abba-pere", "一生爱你"]) {
    test(`${slug}, ${taille.join(" × ")} : chaque ligne une fois, aucune section à cheval sur deux pages`, async ({ page }) => {
      await ouvrir(page, [slug], taille);
      await capture(page, `${slug}-${taille[0]}-p1`);
      const vues = await toutLire(page);
      const lignes = vues.flatMap((v) => v.lignes);
      expect(new Set(lignes).size, "aucune ligne répétée").toBe(lignes.length);
      // Les mêmes lignes qu'en une colonne.
      await page.evaluate(() => localStorage.setItem("perf-two-columns", "0"));
      await page.reload();
      await page.getByRole("button", { name: /Mode Louange/ }).click();
      await attendreMiseEnPage(page);
      const une = await toutLire(page);
      expect(une.every((v) => v.colonnes === 1)).toBe(true);
      expect(une.flatMap((v) => v.lignes)).toEqual(lignes);
      expect(vues.length, "jamais plus de pages").toBeLessThanOrEqual(une.length);
      vues.forEach((v, i) => {
        for (const s of v.sections) expect(vues.every((w, j) => j === i || !w.sections.includes(s)), `section ${s} sur une seule page`).toBe(true);
        expect(v.bas, "rien sous l'écran").toBeLessThanOrEqual(taille[1]);
        expect(v.droite, "rien hors de l'écran à droite").toBeLessThanOrEqual(taille[0]);
      });
      if (slug === "abba-pere" && taille[0] > 700) {
        expect(vues).toHaveLength(4);
        expect(vues[0].sections, "l'intro, puis le couplet 1 en deux morceaux").toHaveLength(3);
        expect(vues[0].noms.at(-1)).toContain("(suite)");
        expect(vues[0].taille).toBeGreaterThanOrEqual(0.78);
      }
    });
  }
}

test("« 2 colonnes » s'offre couché, pas debout ; coupé, tout redevient comme avant", async ({ page }) => {
  await ouvrir(page, ["abba-pere"], TAILLES[0]);
  expect((await lirePage(page)).colonnes).toBe(2);
  await ouvrirReglages(page);
  const interrupteur = page.locator('[data-testid="marge-affichage"][data-mode="louange"]').getByRole("switch", { name: "2 colonnes" });
  await interrupteur.click();
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await lirePage(page)).colonnes).toBe(1);
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); // une fenêtre en plein écran ne se redimensionne pas
  await page.setViewportSize({ width: 402, height: 874 });
  await expect.poll(async () => (await lirePage(page)).colonnes).toBe(1);
  await ouvrirReglages(page);
  await expect(interrupteur).toHaveCount(0);
});

test("traits d'avant : annoncés et jamais montrés en deux colonnes, rendus par « 2 colonnes » coupé", async ({ page }) => {
  const db = await ouvrir(page, ["abba-pere"], TAILLES[0], { "perf-two-columns": "0" });
  await lirePage(page);
  await page.keyboard.press("ArrowRight"); // page 2 d'avant : le couplet 1 seul
  await lirePage(page);
  await expect(onStage(page, "[data-section]").first()).toContainText("Couplet 1");
  const cle = `annotations/${LENA.uid}__${SL}__${await page.locator("[data-performance-mode]").getAttribute("data-cle-page")}`;
  expect(cle).not.toContain("x3");
  db.set(cle, { strokes: JSON.stringify({ w: TAILLES[0][0], h: TAILLES[0][1], strokes: [{ tool: "pen", size: 3, color: "#dc2626", points: [[100, 150], [300, 250]] }] }) });
  const interrupteur = page.locator('[data-testid="marge-affichage"][data-mode="louange"]').getByRole("switch", { name: "2 colonnes" });
  const basculer = async () => { await ouvrirReglages(page); await interrupteur.click(); await page.keyboard.press("Escape"); };
  await basculer();
  // La lecture suit le couplet 1, désormais page 1.
  await expect.poll(async () => (await lirePage(page)).colonnes).toBe(2);
  await expect(page.locator("[data-performance-mode]")).toHaveAttribute("data-cle-page", /x3/);
  await expect(page.locator("[data-alerte-composition]")).toBeVisible();
  await expect(page.locator("[data-performance-mode] > canvas")).toHaveCount(0);
  await capture(page, "bandeau");
  await basculer();
  await expect.poll(async () => (await lirePage(page)).colonnes).toBe(1);
  await page.keyboard.press("ArrowRight"); // la lecture est revenue au début du chant : le couplet 1 est page 2
  await expect(page.locator("[data-performance-mode] > canvas")).toHaveCount(1);
  expect(db.doc(cle), "jamais effacés").toBeTruthy();
});

test("traits accrochés au texte : chacun reste sur son vers, de part et d'autre de la coupure", async ({ page }) => {
  const trait = (ligne: number) => ({ ancre: { section: "verse-2", ligne, car: 5 }, outil: "pen", couleur: "#be1e8c", epaisseur: 0.14, points: [0, 0.3, 2, 0.3] });
  await ouvrir(page, ["abba-pere"], TAILLES[0], {}, {
    [`partitions/${LENA.uid}__abba-pere`]: {
      ownerUid: LENA.uid, ownerName: "Lena F.", base: "", content: null, structure: null, key: null, traits: [trait(1), trait(6)], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-12-20T10:00:00Z"),
    },
  });
  await lirePage(page);
  const section = await onStage(page, "[data-trait-ligne]").nth(1).getAttribute("data-trait-section");
  expect(section).toBe("verse-2");
  const boites = () => page.evaluate(() => JSON.parse(document.querySelector("[data-performance-mode] > canvas[data-strokes-boites]")?.getAttribute("data-strokes-boites") ?? "[]") as number[][]);
  await expect.poll(async () => (await boites()).length).toBe(2);
  const vers = await Promise.all([1, 6].map(async (n) => (await onStage(page, `[data-trait-section="verse-2"][data-trait-ligne="${n}"]`).boundingBox())!));
  const traces = await boites();
  vers.forEach((v, i) => {
    const [l, t, r, b] = traces[i];
    expect(l).toBeGreaterThan(v.x - 4); expect(r).toBeLessThan(v.x + v.width + 4);
    expect(t).toBeGreaterThan(v.y - 4); expect(b).toBeLessThan(v.y + v.height + 8);
  });
  expect(traces[1][0], "le vers 7 est dans la colonne de droite").toBeGreaterThan(TAILLES[0][0] / 2);
});

test("tourner l'iPhone garde le passage lu", async ({ page }) => {
  await ouvrir(page, ["abba-pere"], TAILLES[0]);
  await lirePage(page);
  for (let i = 0; i < 2; i++) { await page.keyboard.press("ArrowRight"); await lirePage(page); }
  const lu = (await lirePage(page)).sections[0];
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({ width: 402, height: 874 });
  await expect.poll(async () => (await lirePage(page)).sections).toContain(lu);
  await page.setViewportSize({ width: 874, height: 402 });
  await expect.poll(async () => (await lirePage(page)).sections).toContain(lu);
});

test("demi-page : tous les tours passent, sans page perdue", async ({ page }) => {
  await ouvrir(page, ["abba-pere"], TAILLES[0], { "perf-demi-page": "1" });
  const max = Number(await curseurPage(page).getAttribute("max"));
  for (let i = 0; i < 2 * max + 2 && Number(await curseurPage(page).inputValue()) < max; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(500);
    // Sur une page en deux colonnes qui se suivent, la droite (pas encore lue) reste entière : coupe dans la gouttière.
    const vue = await page.evaluate(() => {
      const bas = document.querySelector("[data-performance-mode] [data-demi-bas]");
      return { suite: !!bas?.querySelector("[data-colonnes-suite]"), verticale: !!document.querySelector("[data-demi-filet-vertical]") };
    });
    if (vue.suite) expect(vue.verticale).toBe(true);
    await capture(page, `demi-${i}`);
  }
  expect(Number(await curseurPage(page).inputValue())).toBe(max);
});

// Balayage du répertoire (long, à la demande) : PW_REPERTOIRE=1, en 8 lots.
for (let lot = 0; lot < 8; lot++) {
  test(`répertoire entier, lot ${lot + 1} sur 8`, async ({ page }) => {
    test.skip(!process.env.PW_REPERTOIRE, "à la demande : PW_REPERTOIRE=1");
    test.setTimeout(600_000);
    const fs = await import("node:fs");
    const slugs = fs.readdirSync("content/songs").filter((f) => f.endsWith(".cho")).map((f) => f.slice(0, -4).normalize("NFC")).sort().filter((_, i) => i % 8 === lot);
    const bilan: Record<string, unknown>[] = [];
    for (let d = 0; d < slugs.length; d += 7) {
      const groupe = slugs.slice(d, d + 7);
      const contexte = await page.context().browser()!.newContext({ viewport: { width: 874, height: 402 }, isMobile: true, hasTouch: true, baseURL: test.info().project.use.baseURL });
      const p = await contexte.newPage();
      await ouvrir(p, groupe, TAILLES[0]);
      const deux = await toutLire(p);
      await p.evaluate(() => localStorage.setItem("perf-two-columns", "0"));
      await p.reload();
      await p.getByRole("button", { name: /Mode Louange/ }).click();
      await attendreMiseEnPage(p);
      const une = await toutLire(p);
      const tailleDe = (vues: Vue[]) => { const m = new Map<string, number>(); for (const v of vues) for (const l of v.lignes) m.set(l, v.taille); return m; };
      const [a, b] = [tailleDe(deux), tailleDe(une)];
      bilan.push({
        groupe, pages: [une.length, deux.length],
        perdues: [...b.keys()].filter((l) => !a.has(l)),
        // Mêmes lignes, dans le même ordre : un refrain chanté deux fois revient des deux côtés.
        repetees: JSON.stringify(deux.flatMap((v) => v.lignes)) === JSON.stringify(une.flatMap((v) => v.lignes)) ? 0 : 1,
        rapetisse: [...new Set([...a].filter(([l, t]) => t < Math.min(b.get(l) ?? 1, 0.79) - 0.01).map(([l, t]) => `${l.split("|").slice(1).join("/")} ${t.toFixed(2)} < ${b.get(l)?.toFixed(2)}`))],
        bas: deux.filter((v) => v.bas > 402).length, droite: deux.filter((v) => v.droite > 874.5).map((v) => Math.round(v.droite)),
        tailles: [une.map((v) => +v.taille.toFixed(2)), deux.map((v) => +v.taille.toFixed(2))],
      });
      await contexte.close();
    }
    fs.writeFileSync(`test-results/repertoire-${lot}.json`, JSON.stringify(bilan, null, 1));
    for (const g of bilan) {
      expect(g.perdues, `${g.groupe}`).toEqual([]);
      expect(g.repetees, `${g.groupe}`).toBe(0);
      expect((g.pages as number[])[1], `${g.groupe}`).toBeLessThanOrEqual((g.pages as number[])[0]);
      expect(g.rapetisse, `${g.groupe}`).toEqual([]);
      expect(g.bas, `${g.groupe}`).toBe(0);
    }
  });
}

import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, curseurPage, onStage, ouvrirReglages } from "./helpers/louange";
import { coupesDeSection, indicesDePage, paginateSuite, pagesUneColonne, type NiveauSuite, type PerfPage } from "../src/lib/performance/columns";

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

  test("toujours au plus autant de pages qu'avant, texte jamais plus petit sauf réunion à 80 % au moins", () => {
    for (let graine = 1; graine <= 400; graine++) {
      let x = graine;
      const hasard = (n: number) => (x = (x * 48271) % 2147483647) % n;
      const sections = Array.from({ length: 1 + hasard(8) }, () => { const n = 1 + hasard(14); return section(n, hasard(3) ? [] : [Math.floor(n / 2)].filter((v) => v > 0 && v < n - 1)); });
      const c = chant(sections);
      const options = { pageHeight: 250 + hasard(150), reserveSuite: 50 + hasard(60), pastille: hasard(2) ? 64 : 0 };
      const pages = paginateSuite({ ...c, ...options, teteReduite: !!hasard(2) });
      const avant = pagesUneColonne([0, ...c.flow], c.heightsFull, options.pageHeight, new Set([0]), options.reserveSuite, options.pastille);
      expect(lues(pages), `graine ${graine}`).toEqual([0, ...c.flow]);
      expect(pages.length, `graine ${graine}`).toBeLessThanOrEqual(avant.length);
      for (const p of pages) {
        const idx = indicesDePage(p);
        const pire = Math.min(...avant.filter((a) => indicesDePage(a).some((i) => i > 0 && idx.includes(i))).map((a) => a.scale));
        expect(p.scale, `graine ${graine}`).toBeGreaterThanOrEqual(Math.min(pire, 0.8) - 1e-6);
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
async function toutLire(page: Page): Promise<Vue[]> {
  const vues = [await lirePage(page)];
  const curseur = curseurPage(page);
  const n = (await curseur.count()) ? Number(await curseur.getAttribute("max")) : 0;
  for (let p = 1; p <= n; p++) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await curseur.inputValue())).toBe(p);
    vues.push(await lirePage(page));
  }
  return vues;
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

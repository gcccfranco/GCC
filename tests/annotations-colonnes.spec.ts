import { expect, test, type Page } from "@playwright/test";
import { decouper, ecritEnMarge, ecritIci, tenirEnMarge, type Passage, type Rect } from "../src/lib/annotations/ancres";
import type { Stroke } from "../src/lib/annotations/strokes";
import { signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, basculerAnnoter, onStage } from "./helpers/louange";

// Notes de marge du mode louange (docs/spec-ma-partition.md, « Notes de marge et colonnes », 21/12/2026) : un trait écrit
// dans une colonne s'accroche à une ligne de cette colonne ; une note écrite à côté du texte reste dans la colonne de sa
// section quand la page se compose autrement (iPad couché ↔ ordinateur ↔ téléphone). Base simulée, compte fictif.
// Agencement : dans SPECS_GRAND_ECRAN.

const LENA: FakeProfile = {
  uid: "uid-lena", email: "lena.fabre@example.invalid", firstName: "Lena", lastName: "Fabre", planningName: "Lena F.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const SL = "colonnes-sl";
/** Un chant joué avec des reprises : deux colonnes pleines sur grand écran. */
const PLAN = ["verse-1", "prechorus-2", "chorus-3", "chorus-4", "chorus-4", "verse-5", "prechorus-2", "chorus-3", "chorus-4", "chorus-3", "chorus-3", "chorus-4"].map((s, i) => `${s}-${i}`);
const docs = (slug: string, plan: string[] | null, traits: unknown[]) => ({
  [`setlists/${SL}`]: {
    title: "Culte du 27 décembre", leader: "Lena F.", category: "Culte Francophone", date: "2026-12-27", language: "fr", notes: "", ownerId: LENA.uid, isPrivate: false,
    items: [{ songSlug: slug, position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: plan, sectionNotes: {}, notes: "" }],
  },
  [`partitions/${LENA.uid}__${slug}`]: {
    ownerUid: LENA.uid, ownerName: LENA.planningName, base: "", content: null, structure: null, key: null,
    traits, sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-12-20T10:00:00Z"),
  },
});

/** Cinq lettres à la main, de 1,2 em de large sur 2,4 em de haut, `dx` em à droite du dernier caractère de la ligne. */
const note = (section: string, ligne: number, car: number, dx: number, dy = -0.6) =>
  [0, 2, 4, 9, 13].map((x) => ({
    ancre: { section, ligne, car }, outil: "pen", couleur: "#be1e8c", epaisseur: 0.14,
    points: [0, 0, 0, 2.4, 1.2, 2.4, 1.2, 0].map((v, i) => +(v + (i % 2 ? dy : dx + x)).toFixed(2)),
  }));

async function ouvrir(page: Page, slug: string, plan: string[] | null, traits: unknown[]): Promise<FakeDb> {
  await page.addInitScript(() => {
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem("perf-astuce-rappel-joue", "2");
    localStorage.setItem("jianpu-sheet-pref", "never");
  });
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, LENA, docs(slug, plan, traits), `/setlists/${SL}`);
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  return db;
}

type Boite = [number, number, number, number];
const boites = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLElement>("[data-performance-mode] > canvas[data-strokes-boites]");
    return c ? (JSON.parse(c.getAttribute("data-strokes-boites")!) as [number, number, number, number][]) : [];
  });
/** Sections de la page affichée : id, bloc, et boîtes du texte (paroles et accords). */
const sections = (page: Page) =>
  onStage(page, "[data-section]").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const textes: number[][] = [];
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!(n as Text).data.trim()) continue;
        const g = document.createRange();
        g.selectNodeContents(n);
        for (const b of g.getClientRects()) if (b.width > 1) textes.push([b.left, b.top, b.right, b.bottom]);
      }
      return { id: el.querySelector<HTMLElement>("[data-trait-section]")?.dataset.traitSection ?? "", bloc: [r.left, r.top, r.right, r.bottom], textes };
    }),
  );
const dans = ([l, t, r, b]: number[], [L, T, R, B]: number[], marge = 2) => l >= L - marge && t >= T - marge && r <= R + marge && b <= B + marge;
const touche = ([l, t, r, b]: number[], [L, T, R, B]: number[]) => l < R - 1 && r > L + 1 && t < B - 1 && b > T + 1;

const COLONNES = [{ left: 0, right: 480 }, { left: 520, right: 1000 }];
const trait = (points: [number, number][]): Stroke => ({ tool: "pen", size: 2, color: "#be1e8c", points });

test("(a) un tracé dans le vide de la colonne de droite va à la dernière ligne de cette colonne, pas à la ligne de gauche de même hauteur", () => {
  const lignes = [
    { left: 10, top: 100, right: 470, bottom: 140, colonne: COLONNES[0] },
    { left: 10, top: 300, right: 470, bottom: 340, colonne: COLONNES[0] },
    { left: 530, top: 100, right: 990, bottom: 140, colonne: COLONNES[1] },
  ];
  expect(decouper([[600, 310], [650, 330]], lignes).map((m) => m.ligne)).toEqual([2]);
  expect(decouper([[300, 310], [350, 330]], lignes).map((m) => m.ligne)).toEqual([1]);
  // Dans la gouttière : la colonne la plus proche.
  expect(decouper([[485, 120]], lignes).map((m) => m.ligne)).toEqual([0]);
  expect(decouper([[515, 320]], lignes).map((m) => m.ligne)).toEqual([2]);
  // En haut d'un cadre, à côté du titre : à cette section, même si la dernière ligne de celle du dessus est plus proche.
  const cadres = [{ left: 0, top: 80, right: 480, bottom: 150 }, { left: 0, top: 160, right: 480, bottom: 260 }];
  const deux = [{ left: 10, top: 100, right: 470, bottom: 140, cadre: cadres[0] }, { left: 10, top: 210, right: 470, bottom: 250, cadre: cadres[1] }];
  expect(decouper([[300, 165], [320, 185]], deux).map((m) => m.ligne)).toEqual([1]);
  // Entre deux cadres : la ligne la plus proche.
  expect(decouper([[300, 154]], deux).map((m) => m.ligne)).toEqual([0]);
});

test("(b) tenirEnMarge : seule une note de marge tombée ailleurs est ramenée ; un trait sur le texte ne bouge pas", () => {
  const passage: Passage = {
    lignes: { left: 10, top: 100, right: 470, bottom: 200 }, limite: 520, ecran: { left: 0, top: 0, right: 1000, bottom: 700 }, unite: 16, ecrit: () => false,
    autres: [{ left: 0, top: 230, right: 480, bottom: 400 }, { left: 520, top: 80, right: 1000, bottom: 400 }],
    textes: () => [{ left: 10, top: 100, right: 300, bottom: 120 }, { left: 10, top: 160, right: 250, bottom: 180 }],
  };
  const boite = (s: Stroke): Rect => ({ left: Math.min(...s.points.map((p) => p[0])), top: Math.min(...s.points.map((p) => p[1])), right: Math.max(...s.points.map((p) => p[0])), bottom: Math.max(...s.points.map((p) => p[1])) });

  // Là où elle a été écrite (dans la marge, ou sous la section dans le vide), une note ne bouge pas : mêmes objets.
  const surPlace = [trait([[350, 105], [420, 130]]), trait([[50, 210], [90, 222]])];
  expect(tenirEnMarge(surPlace, [true, true], passage)).toBe(surPlace);
  // Colonne voisine : les deux lettres reviennent ensemble à droite du texte, à la même hauteur, sans se superposer.
  const [a, b] = tenirEnMarge([trait([[600, 105], [640, 135]]), trait([[660, 105], [700, 135]])], [true, true], passage).map(boite);
  expect(a.left).toBeGreaterThan(300);
  expect(b.right).toBeLessThanOrEqual(470);
  expect(b.left).toBeGreaterThan(a.right);
  expect([a.top, a.bottom]).toEqual([105, 135]);
  // Plus large que la place : réduite, trait compris.
  const [large] = tenirEnMarge([trait([[600, 105], [800, 135]])], [true], passage);
  expect(boite(large).left).toBeGreaterThan(300);
  expect(boite(large).right).toBeLessThanOrEqual(470.01);
  expect(large.size).toBeLessThan(2);
  // Écrite sous la section, elle tomberait sur la suivante : remontée à côté de la dernière ligne.
  const [sous] = tenirEnMarge([trait([[40, 260], [90, 290]])], [true], passage).map(boite);
  expect(sous.left).toBeGreaterThan(250);
  expect(sous.bottom).toBeLessThanOrEqual(200);
  // Hors de l'écran, dans la dernière colonne.
  const [bord] = tenirEnMarge([trait([[960, 105], [1040, 135]])], [true], { ...passage, limite: Infinity, autres: [] }).map(boite);
  expect(bord.right).toBeLessThanOrEqual(470);
  // Un souligné posé sur le texte et qui déborde (vers coupé) reste sur son mot, même à côté d'une note ramenée.
  const souligne = trait([[200, 122], [540, 122]]);
  expect(tenirEnMarge([souligne, trait([[600, 105], [640, 135]])], [false, true], passage)[0]).toBe(souligne);
  // Une note qui commence sur la fin du texte et déborde revient entière, pas coupée en deux.
  const [debut, fin] = tenirEnMarge([trait([[290, 105], [310, 135]]), trait([[330, 105], [350, 135]]), trait([[380, 105], [540, 135]])], [true, true, true], { ...passage, ecran: { left: 0, top: 0, right: 480, bottom: 700 }, limite: Infinity }).map(boite).filter((_, i) => i !== 1);
  expect(debut.left).toBeGreaterThan(300);
  expect(fin.right).toBeLessThanOrEqual(470.01);
  // Sous l'écran : remontée à côté du texte.
  const [bas] = tenirEnMarge([trait([[40, 720], [90, 740]])], [true], passage).map(boite);
  expect(bas.bottom).toBeLessThanOrEqual(200);
  // Deux lignes d'écriture ramenées au même endroit gardent leur disposition, sans se superposer.
  const [l1, l2] = tenirEnMarge([trait([[40, 260], [90, 290]]), trait([[40, 310], [90, 340]])], [true, true], passage).map(boite);
  expect(l2.top).toBeGreaterThan(l1.bottom);
  expect(l2.bottom).toBeLessThanOrEqual(200.01);
  // Une note ramenée ne couvre pas une note restée en place…
  const enPlace = trait([[320, 105], [360, 135]]);
  const [reste, ramenee] = tenirEnMarge([enPlace, trait([[600, 105], [640, 135]])], [true, true], passage);
  expect(reste).toBe(enPlace);
  expect(boite(ramenee).left).toBeGreaterThan(360);
  // … et un tracé écrit ensuite, tout près d'elle, ne bouge pas et ne la pousse pas.
  const recent = trait([[500, 105], [515, 135]]);
  const [seule] = tenirEnMarge([trait([[600, 105], [640, 135]])], [true], passage);
  const [ancienne, neuf] = tenirEnMarge([trait([[600, 105], [640, 135]]), recent], [true, true], passage);
  expect(neuf).toBe(recent);
  expect(ancienne).toEqual(seule);
  // Une note revient entière, même quand ses dernières lettres auraient pu être écrites là où elles tombent.
  const mot = [[600, 640], [660, 700], [720, 760]].map(([x0, x1]) => trait([[x0, 105], [x1, 135]]));
  const entiere = tenirEnMarge(mot, [true, true, true], { ...passage, ecrit: (i) => i > 0 }).map(boite);
  expect(entiere.every((b) => b.right <= 470.01), "aucune lettre laissée dans l'autre colonne").toBe(true);
  // Un texte tapé près du bord et qui le dépasse reste où il est ; ramené, il garde sa taille (elle s'enregistrerait au glisser).
  const texte = (x: number): Stroke => ({ tool: "text", texte: "Doucement, voix seule", size: 17, color: "#000000", points: [[x, 120]] });
  const auBord = [texte(900)];
  expect(tenirEnMarge(auBord, [true], { ...passage, limite: Infinity, autres: [] })).toBe(auBord);
  const [range] = tenirEnMarge([texte(1100)], [true], { ...passage, limite: Infinity, autres: [] });
  expect(range.points[0][0]).toBeLessThan(470);
  expect(range.size).toBe(17);
  // Écrit en marge ou sur le texte : lu sur le trait enregistré (em depuis le caractère le plus proche).
  expect([[0.2, 1.3], [0.5, -1.2], [1.4, 0.2], [-3, 0], [0, 4]].map((p) => ecritEnMarge({ points: [p as [number, number]] }))).toEqual([false, false, true, true, true]);
});

test("(f) ecritIci : un tracé accroché à la ligne de gauche mais écrit dans la colonne de droite est reconnu à sa place", () => {
  // Colonne de gauche : une ligne ; à droite, un titre à la hauteur de cette ligne, puis deux lignes plus bas.
  const lignes = [{ left: 10, top: 100, right: 470, bottom: 140 }, { left: 530, top: 145, right: 990, bottom: 185 }, { left: 530, top: 300, right: 990, bottom: 340 }];
  const titre: [number, number][] = [[530, 108], [600, 112], [530, 128]];
  expect(ecritIci(titre, lignes, 0, 32), "le titre entouré à droite").toBe(true);
  expect(ecritIci([[530, 150], [600, 160], [530, 170]], lignes, 0, 32), "sur une ligne de droite : pas écrit là").toBe(false);
  expect(ecritIci([[600, 230], [650, 235]], lignes, 0, 32), "trop loin de sa ligne").toBe(false);
  // Le dernier point d'un morceau appartient déjà à la ligne suivante (`decouper`).
  expect(ecritIci([[300, 120], [560, 160]], lignes, 0, 32)).toBe(true);
});

for (const [langue, slug, plan, section, ligne, car] of [
  ["FR", "gloire-a-dieu", PLAN, "chorus-3", 1, 38],
  ["ZH", "一生爱你", null, "chorus-3", 0, 6],
] as const) {
  test(`(c) ${langue} : une note de marge écrite loin à droite reste dans le bloc de sa section, à chaque passage, sans toucher une autre section`, async ({ page }) => {
    test.setTimeout(60_000);
    await ouvrir(page, slug, plan ? [...plan] : null, note(section, ligne, car, 24));
    let vues = 0;
    for (let n = 0; n < 12; n++) {
      const blocs = await sections(page);
      const siens = blocs.filter((s) => s.id === section);
      await expect.poll(async () => (await boites(page)).length, { message: "une note par passage" }).toBe(5 * siens.length);
      const traces = await boites(page);
      for (const b of traces) {
        const chez = siens.find((s) => dans(b, s.bloc));
        expect(chez, `la note ${b} est dans le bloc de sa section`).toBeTruthy();
        for (const autre of blocs.filter((s) => s !== chez)) expect(autre.textes.some((x) => touche(b, x)), "aucun autre texte recouvert").toBe(false);
        for (const x of traces) expect(x !== b && touche(b, x), "les lettres de la note ne se superposent pas").toBe(false);
        // Sur grand écran la place ne manque pas : la note ne couvre pas non plus le texte de sa section.
        if (page.viewportSize()!.width >= 1024 && langue === "FR") expect(chez!.textes.some((x) => touche(b, x)), "le texte de la section reste lisible").toBe(false);
      }
      vues += siens.length;
      const suite = page.locator("[data-performance-mode] [data-curseur-page] input[type=range]");
      if (!(await suite.count()) || (await suite.inputValue()) === (await suite.getAttribute("max"))) break;
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(400);
    }
    expect(vues, "la section a été vue").toBeGreaterThan(0);
  });
}

test("(e) une note écrite en haut du cadre d'une section, à côté de son titre, y reste une fois le stylet levé", async ({ page }) => {
  const db = await ouvrir(page, "gloire-a-dieu", PLAN, []);
  await basculerAnnoter(page);
  const cible = (await sections(page))[1]; // la deuxième de la page : une autre section est juste au-dessus
  const [x, y] = [cible.bloc[2] - 90, cible.bloc[1] + 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 6, { steps: 5 });
  await page.mouse.up();
  const traits = () => (db.doc(`partitions/${LENA.uid}__gloire-a-dieu`)?.traits as { ancre: { section: string } }[] | undefined) ?? [];
  await expect.poll(() => traits().length, { timeout: 10_000 }).toBe(1);
  expect(traits()[0].ancre.section).toBe(cible.id);
  await basculerAnnoter(page);
  await expect.poll(async () => (await boites(page)).some((b: Boite) => Math.abs(b[0] - x) <= 3 && Math.abs(b[1] - y) <= 3), { message: "le trait n'a pas sauté" }).toBe(true);
});

test("(g) un titre entouré et une note écrits avant la correction, accrochés aux lignes de l'autre colonne, ne bougent pas sur leur page", async ({ page }) => {
  test.setTimeout(60_000);
  test.skip(page.viewportSize()!.width < 1024, "deux colonnes seulement");
  const db = await ouvrir(page, "gloire-a-dieu", PLAN, []);
  // Un titre de la colonne de droite que l'ancienne règle (la hauteur d'abord) accroche à une ligne de gauche.
  const geometrie = () => onStage(page, "[data-trait-section]").evaluateAll((els) => {
    const lignes = els.map((el) => {
      const r = el.getBoundingClientRect();
      const paroles = [...el.querySelectorAll<HTMLElement>("[data-paroles]")][0];
      const w = document.createTreeWalker(paroles, NodeFilter.SHOW_TEXT);
      const g = document.createRange();
      const n = w.nextNode()!;
      g.setStart(n, 0);
      g.setEnd(n, 1);
      const c = g.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, section: el.getAttribute("data-trait-section")!, ligne: Number(el.getAttribute("data-trait-ligne")), x: c.left, y: c.top, em: parseFloat(getComputedStyle(paroles).fontSize) };
    });
    const titres = [...new Set(els.map((el) => el.closest("[data-section]")!))].map((s) => s.getBoundingClientRect()).filter((r) => r.left > innerWidth / 2).map((r) => ({ x: r.left + 16, y: r.top + 12 }));
    return { lignes, titres };
  });
  const { lignes, titres } = await geometrie();
  const cercle = (t: { x: number; y: number }): [number, number][] => [[t.x, t.y], [t.x + 60, t.y - 2], [t.x + 60, t.y + 10], [t.x, t.y + 10], [t.x, t.y]];
  // Une note de cinq lettres dans le vide sous la colonne de droite, plus haute que l'interligne : l'ancienne règle la coupait en morceaux.
  const milieu = page.viewportSize()!.width / 2;
  const basDroite = Math.max(...lignes.filter((l) => l.left > milieu).map((l) => l.bottom));
  const lettres = [0, 30, 60, 130, 190].map((dx): [number, number][] => [[milieu + 60 + dx, basDroite + 40], [milieu + 60 + dx, basDroite + 60], [milieu + 78 + dx, basDroite + 80], [milieu + 78 + dx, basDroite + 40]]);
  // L'ancienne règle : la ligne par la hauteur d'abord (ni colonne ni cadre).
  const morceaux = [...titres.map(cercle), ...lettres].flatMap((t) => decouper(t, lignes)).filter((m) => lignes[m.ligne].right < milieu);
  test.skip(!morceaux.length, "rien à droite à la hauteur d'une ligne de gauche sur cette page");
  const traits = morceaux.map(({ ligne, points }) => {
    const l = lignes[ligne];
    return { ancre: { section: l.section, ligne: l.ligne, car: 0 }, outil: "pen", couleur: "#be1e8c", epaisseur: 0.14, points: points.flatMap(([x, y]) => [+((x - l.x) / l.em).toFixed(2), +((y - l.y) / l.em).toFixed(2)]) };
  });
  const doc = `partitions/${LENA.uid}__gloire-a-dieu`;
  db.set(doc, { ...db.doc(doc)!, traits });
  await page.reload();
  await page.getByRole("button", { name: /Mode Louange/ }).click();
  await attendreMiseEnPage(page);
  await expect.poll(async () => (await boites(page)).length).toBeGreaterThanOrEqual(morceaux.length);
  const vues = await boites(page);
  for (const { points } of morceaux) {
    const [x, y] = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
    expect(vues.some((b) => Math.abs(b[0] - x) <= 3 && Math.abs(b[1] - y) <= 3), `le tracé en ${Math.round(x)},${Math.round(y)} n'a pas bougé`).toBe(true);
  }
});

test("(h) une ligne d'accords seuls : un trait sur ses accords ne bouge pas, une note écrite loin à côté reste à l'écran", async ({ page }) => {
  // L'Intro de ce chant n'a pas de paroles : le trait se lit depuis le début de la ligne.
  const surLigneur = { ancre: { section: "intro-1", ligne: 0, car: 0 }, outil: "highlighter", couleur: "#fde047", epaisseur: 0.6, points: [2.2, 0.7, 5.5, 0.7] };
  await ouvrir(page, "一生爱你", null, [surLigneur, ...note("intro-1", 0, 0, 40, 0)]);
  await expect.poll(async () => (await boites(page)).length).toBe(6);
  const [marque, ...lettres] = await boites(page);
  const { ligne, em } = await onStage(page, "[data-trait-section]").first().evaluate((el) => ({ ligne: el.getBoundingClientRect().toJSON() as DOMRect, em: parseFloat(getComputedStyle(el).fontSize) }));
  expect(Math.abs((marque[0] + marque[2]) / 2 - (ligne.left + 3.85 * em)), "le surligneur reste sur ses accords").toBeLessThanOrEqual(4);
  const { width } = page.viewportSize()!;
  for (const b of lettres) expect(b[2], "la note tient dans l'écran").toBeLessThanOrEqual(width);
});

test("(d) une note écrite dans le vide, sous la dernière section d'une colonne, est gardée là où elle est et accrochée à cette section", async ({ page }) => {
  test.setTimeout(60_000);
  const db = await ouvrir(page, "gloire-a-dieu", PLAN, []);
  await basculerAnnoter(page);
  // La première page dont la dernière colonne laisse un vide de 6 em au moins.
  const place = () => onStage(page, "[data-col-page]").evaluateAll((cols) => {
    const blocs = [...cols[cols.length - 1].querySelectorAll<HTMLElement>("[data-section]")];
    const dernier = blocs[blocs.length - 1];
    if (!dernier) return null;
    const r = dernier.getBoundingClientRect();
    return { x: r.left + 60, y: r.bottom, section: dernier.querySelector<HTMLElement>("[data-trait-section]")!.dataset.traitSection!, colonnes: cols.length };
  });
  let p = await place();
  for (let n = 0; n < 12 && !(p && p.y < page.viewportSize()!.height - 190); n++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    p = await place();
  }
  expect(p && p.y < page.viewportSize()!.height - 190, "une page laisse du vide").toBeTruthy();
  const y = p!.y + 60; // à plus de 2 em de toute ligne : avant, le trait se perdait
  await page.mouse.move(p!.x, y);
  await page.mouse.down();
  await page.mouse.move(p!.x + 50, y + 12, { steps: 5 });
  await page.mouse.up();
  const traits = () => (db.doc(`partitions/${LENA.uid}__gloire-a-dieu`)?.traits as { ancre: { section: string }; points: number[] }[] | undefined) ?? [];
  await expect.poll(() => traits().length, { timeout: 10_000 }).toBe(1);
  expect(traits()[0].ancre.section, "la section du dessus, dans la même colonne").toBe(p!.section);
  expect(Math.abs(traits()[0].points[0]), "accrochée au plus près, pas à l'autre colonne").toBeLessThan(6);
  await basculerAnnoter(page);
  await expect.poll(async () => (await boites(page)).some((b: Boite) => Math.abs(b[0] - p!.x) <= 3 && Math.abs(b[1] - y) <= 3), { message: "le trait est là où il a été écrit" }).toBe(true);
});

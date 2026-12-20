import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreCompteur, attendreMiseEnPage, lireCompteur, onStage, ouvrirMenu, type Langue } from "./helpers/louange";

// JV-5b (docs/spec-jianpu-deux-volets.md, point 2, « Reprise du 13/11 ») : dans le mode louange, le NOM d'une section ouvre
// le volet Harmonie du chant (toutes les propositions du passage, une seule notation) posé par-dessus la page : dès 768 px une
// fenêtre comme le menu Setlist, accrochée au nom touché (Timothée, 13/11/2026 : « Fait une fenêtre comme pour les setlists
// dans le mode louange » ; elle remplace la colonne de 1 024 px), feuille à mi-hauteur en dessous ; la page n'est ni
// tournée, ni rétrécie, ni recomptée. Le point
// et la bande d'H8 sont retirés. Réglage « Idées d'harmonie » éteint par défaut, par compte ; absent sans accès harmonie. Les accords ont leur propre réglage (louange-accords.spec.ts).
// Spec d'agencement : cinq projets (SPECS_GRAND_ECRAN). Captures : test-results/jv5b-*.png. Noms fictifs.

const SETLIST_ID = "setlist-louange-harmonie";
const SANS_ACCES: FakeProfile = { uid: "uid-camille", email: "camille@example.com", firstName: "Camille", lastName: "V.", planningName: "Camille V.", ...musicien("batterie") };
const AVEC_ACCES: FakeProfile = { uid: "uid-sacha", email: "sacha@example.com", firstName: "Sacha", lastName: "R.", planningName: "Sacha R.", ...musicien("piano") };

const CHANTS = [
  { slug: "a-jamais-tu-es-saint", langue: "fr" as Langue, cle: "C#" },
  { slug: "一切歌颂赞美", langue: "zh" as Langue, cle: "E" },
];

const setlist = (slug: string, cle: string) => ({
  title: "Culte du 11 octobre",
  leader: "Présidence",
  category: "Culte Francophone",
  date: "2026-10-11",
  language: "mixed",
  notes: "",
  ownerId: "uid-owner",
  isPrivate: false,
  items: [{
    songSlug: slug, position: 1, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false,
    structureOverride: null, sectionNotes: {}, notes: "",
  } satisfies SetlistItem],
});

async function ouvrirMode(page: Page, profil: FakeProfile, c: (typeof CHANTS)[number], { allume = true, depart = c.slug, sombre = false } = {}) {
  await page.addInitScript(({ u, zh, on, sombre }) => {
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem("jianpu-sheet-pref", "never");
    if (zh) localStorage.setItem("i18nextLng", "zh-CN");
    if (sombre) localStorage.setItem("theme", "dark");
    localStorage.setItem(`perf-idees-harmonie-${u}`, on ? "1" : "0"); // allumé par défaut depuis F2 n° 5 : éteint, il se pose
  }, { u: profil.uid, zh: c.langue === "zh", on: allume, sombre });
  await signInAs(page, profil, { [`setlists/${SETLIST_ID}`]: setlist(depart, c.cle) }, `/setlists/${SETLIST_ID}`);
  await page.getByRole("button", { name: c.langue === "zh" ? /敬拜模式/ : /Mode Louange/ }).first().click();
  await attendreMiseEnPage(page);
  await attendreCompteur(page, /^\d+ \/ \d+$/);
}

const noms = (page: Page) => onStage(page, "button[data-section-nom-bouton]");
// La feuille et la fenêtre sortent dans un portail (body).
const volet = (page: Page) => page.locator("[data-idees-harmonie]");
const grandEcran = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;

for (const c of CHANTS) {
  const reglage = c.langue === "zh" ? "和声提示" : "Idées d'harmonie";

  test(`chant ${c.langue.toUpperCase()} : réglage éteint, les noms ne sont pas des boutons ; allumé, ils le deviennent`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c, { allume: false });
    await expect(onStage(page, "[data-section]").first()).toBeVisible();
    await expect(noms(page)).toHaveCount(0);
    const feuille = await ouvrirMenu(page, "outils", c.langue);
    await feuille.getByRole("switch", { name: reglage }).click();
    await page.keyboard.press("Escape"); // la feuille couvre la scène au téléphone
    await expect(feuille).toBeHidden();
    await expect(noms(page).first()).toBeVisible({ timeout: 15_000 });
    expect(await page.evaluate((u) => localStorage.getItem(`perf-idees-harmonie-${u}`), AVEC_ACCES.uid)).toBe("1");
  });

  test(`chant ${c.langue.toUpperCase()} : sans accès harmonie, pas de réglage dans Outils et aucun nom n'est touchable, même réglage allumé`, async ({ page }) => {
    await ouvrirMode(page, SANS_ACCES, c);
    await expect(onStage(page, "[data-section]").first()).toBeVisible();
    await expect(noms(page)).toHaveCount(0);
    const feuille = await ouvrirMenu(page, "outils", c.langue);
    await expect(feuille.getByRole("switch", { name: reglage })).toHaveCount(0);
  });

  test(`chant ${c.langue.toUpperCase()} : le nom ouvre le volet au bloc du passage, par-dessus la page, sans la tourner ni la recompter`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    // Plus de point ni de bande d'H8.
    await expect(onStage(page, "[data-idee-harmonie], [data-idee-harmonie-bande]")).toHaveCount(0);
    const nom = noms(page).first();
    await expect(nom).toBeVisible({ timeout: 15_000 });
    const avant = await lireCompteur(page);
    // Poignée gardée : la feuille (dialogue) cache le reste aux lecteurs d'écran (aria-hidden), `onStage` ne la verrait plus.
    const carte = (await onStage(page, "[data-section]").first().elementHandle())!;
    const boiteAvant = await carte.boundingBox();
    const titre = (await nom.innerText()).trim();

    await nom.click();
    await expect(volet(page)).toBeVisible();
    if (grandEcran(page)) {
      // Une fenêtre comme le menu Setlist, accrochée au nom touché : à côté de lui (R4, docs/spec-retouches-2026-11-21.md : à droite du texte
      // de la section, à gauche ou calée au bord sinon), plus au-dessus ni au-dessous.
      await expect(volet(page)).toHaveAttribute("data-harmonie-fenetre");
      const ecran = page.viewportSize()!;
      const [b, n] = [(await volet(page).boundingBox())!, (await nom.boundingBox())!];
      expect(b.x, "fenêtre entière à l'écran").toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(ecran.width);
      expect(b.y + b.height).toBeLessThanOrEqual(ecran.height);
      expect(b.width, "fenêtre, pas une colonne pleine hauteur").toBeLessThanOrEqual(26 * 16 + 1);
      expect(b.x >= n.x + n.width - 1 || b.x + b.width <= n.x + 1, "à côté du nom touché").toBe(true);
      expect(b.y < n.y + n.height && b.y + b.height > n.y, "à la hauteur du nom touché").toBe(true);
      // Sous la barre du haut : la croix du mode louange reste visible.
      const haut = await page.locator("[data-performance-mode] [data-barre-haut]").boundingBox();
      expect(b.y).toBeGreaterThanOrEqual(haut!.y + haut!.height - 1);
      await expect(page.locator("[data-performance-mode] [data-barre-haut] button").last()).toBeInViewport();
    } else {
      // Feuille à mi-hauteur : son haut est vers le milieu de l'écran.
      await expect(async () => {
        const b = await volet(page).boundingBox();
        expect(Math.abs(b!.y - page.viewportSize()!.height / 2)).toBeLessThan(page.viewportSize()!.height * 0.1);
      }).toPass({ timeout: 5_000 });
    }
    // Le bloc du passage touché est dans le volet, visible.
    const bloc = volet(page).locator("[data-passage-uids]").filter({ has: page.getByRole("heading", { name: new RegExp(`^${titre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }) }).first();
    await expect(bloc).toBeInViewport();
    // Ni tournée, ni rétrécie, ni recomptée.
    expect(await lireCompteur(page), "le toucher ne tourne pas la page").toBe(avant);
    expect(await carte.boundingBox(), "la page n'est pas rétrécie").toEqual(boiteAvant);

    // Échap ferme le volet, pas le mode louange.
    await page.keyboard.press("Escape");
    await expect(volet(page)).toHaveCount(0);
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
    expect(await lireCompteur(page)).toBe(avant);
  });

  test(`chant ${c.langue.toUpperCase()} : toucher dans le volet ne tourne pas la page`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    await noms(page).first().click();
    await expect(volet(page)).toBeVisible();
    const avant = await lireCompteur(page);
    // La feuille monte : on attend qu'elle soit posée (deux lectures égales), sinon le clic tombe sur le fond, qui la ferme.
    let b = await volet(page).boundingBox();
    await expect(async () => {
      const prec = b;
      b = await volet(page).boundingBox();
      expect(b!.y).toBe(prec!.y);
      // Avant le début de l'animation aussi, deux lectures sont égales : la feuille est alors sous le bas de l'écran.
      expect(b!.y).toBeLessThan(page.viewportSize()!.height * 0.7);
    }).toPass({ timeout: 5_000, intervals: [200] });
    await page.mouse.click(b!.x + b!.width / 2, b!.y + Math.min(b!.height - 10, 200));
    await expect(volet(page)).toBeVisible();
    expect(await lireCompteur(page)).toBe(avant);
  });

  // BC-8, vu au simulateur (iPhone) : tirée en plein écran, la feuille gardait la marge basse de la mi-hauteur ; défilée
  // jusqu'au bout, la moitié basse de l'écran restait vide sous le dernier bouton. Et à mi-hauteur (point 8, iPhone 17e),
  // « Ajouter une idée », quand il finit la liste, s'arrêtait au ras de la zone sûre, sans air.
  test(`chant ${c.langue.toUpperCase()} : feuille à mi-hauteur, 12 px d'air sous le dernier bouton ; tirée en plein écran, pas de moitié d'écran vide (téléphone)`, async ({ page }) => {
    test.skip(grandEcran(page), "fenêtre dès 768 px : pas de feuille à tirer");
    await ouvrirMode(page, AVEC_ACCES, c);
    await noms(page).first().click();
    await expect(volet(page).locator("[data-suggestion]").first()).toBeVisible();
    const ecran = page.viewportSize()!;
    // Défiler jusqu'au bout, puis dire où finit le dernier bouton de la feuille.
    const basDuDernierBouton = () => volet(page).evaluate(async (feuille) => {
      const liste = [...feuille.querySelectorAll<HTMLElement>("*")].find((n) => getComputedStyle(n).overflowY === "auto" && n.scrollHeight > n.clientHeight)!;
      liste.scrollTop = liste.scrollHeight;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return Math.max(...[...liste.querySelectorAll("button")].map((b) => b.getBoundingClientRect().bottom));
    });
    // À mi-hauteur (la feuille posée : deux lectures égales), la moitié basse de la feuille est sous l'écran : le dernier
    // bouton monte quand même dans l'écran.
    let haut = -1;
    await expect(async () => {
      const prec = haut;
      haut = (await volet(page).boundingBox())!.y;
      expect(haut).toBe(prec);
      expect(Math.abs(haut - ecran.height / 2)).toBeLessThan(ecran.height * 0.1);
    }).toPass({ timeout: 5_000, intervals: [200] });
    expect(ecran.height - (await basDuDernierBouton()), "à mi-hauteur, 12 px d'air sous le dernier bouton (au pixel près)").toBeGreaterThanOrEqual(11);
    // Tirée par son en-tête jusqu'en haut (vaul ignore un glissement dans la demi-seconde qui suit l'ouverture).
    await page.waitForTimeout(600);
    const titre = (await volet(page).getByRole("heading").first().boundingBox())!;
    const x = titre.x + titre.width / 2;
    await page.mouse.move(x, titre.y + titre.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, 30, { steps: 12 });
    await page.mouse.up();
    await expect.poll(async () => (await volet(page).boundingBox())!.y, { timeout: 5_000 }).toBeLessThan(ecran.height * 0.1);
    await expect.poll(async () => ecran.height - (await basDuDernierBouton()), { message: "vide sous le dernier bouton, feuille en plein écran", timeout: 3_000 }).toBeLessThan(80);
    expect(await basDuDernierBouton(), "le dernier bouton reste dans l'écran").toBeLessThanOrEqual(ecran.height + 1);
  });
}

for (const c of CHANTS) {
  test(`chant ${c.langue.toUpperCase()} : toucher hors du volet le ferme sans tourner la page`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    await noms(page).first().click();
    await expect(volet(page)).toBeVisible();
    const avant = await lireCompteur(page);
    const ecran = page.viewportSize()!;
    // Le bord de l'écran que la fenêtre ne couvre pas (R4 : à droite du texte, ou calée au bord droit), au tiers de la hauteur : la page ou le fond de la feuille.
    const fen = await volet(page).boundingBox();
    const x = fen!.x + fen!.width / 2 > ecran.width / 2 && fen!.width < ecran.width - 24 ? 12 : ecran.width - 12;
    await expect(async () => {
      await page.mouse.click(x, Math.round(ecran.height * 0.3));
      await expect(volet(page)).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 8_000 });
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
    expect(await lireCompteur(page), "le toucher qui ferme ne tourne pas la page").toBe(avant);
  });
}

// TC-3 (docs/spec-louange-tous-les-chants.md) : un chant ajouté par l'onglet « Tous les chants » a ses noms touchables.
test("chant ajouté par « Tous les chants » : son nom de section ouvre le volet", async ({ page }) => {
  await ouvrirMode(page, AVEC_ACCES, CHANTS[0], { depart: "abba-pere" });
  const d = await ouvrirMenu(page, "setlist");
  await d.locator('[role=tab][data-onglet="chants"]').click();
  await d.locator("input[data-recherche-chants]").fill("jamais");
  await d.locator(`[data-chant-slug="${CHANTS[0].slug}"]`).click();
  await expect(d).toBeHidden();
  await expect(page.locator("[data-performance-mode] [data-barre-haut]")).toContainText("À jamais Tu es saint", { timeout: 15_000 });
  const nom = noms(page).filter({ visible: true }).first();
  await expect(nom).toBeVisible({ timeout: 15_000 });
  await nom.click();
  await expect(volet(page)).toBeVisible();
});

// ─── Captures : FR et 中文, clair et sombre, sur chaque projet ──────────────
for (const c of CHANTS) {
  for (const sombre of [false, true]) {
    test(`capture JV-5b, ${c.langue === "zh" ? "中文" : "FR"}, ${sombre ? "sombre" : "clair"}`, async ({ page }, info) => {
      await ouvrirMode(page, AVEC_ACCES, c, { sombre });
      await noms(page).first().click();
      await expect(volet(page)).toBeVisible();
      await page.waitForTimeout(600); // la feuille finit de monter, le bloc de défiler
      await page.screenshot({ path: `test-results/jv5b-${info.project.name}-${c.langue}-${sombre ? "sombre" : "clair"}.png` });
    });
  }
}

// A9 (docs/spec-corrections-interface.md) : depuis la page 2 d'un scan 简谱 de deux pages, allumer ou éteindre « Idées
// d'harmonie » ne ramène plus à la première page du chant (réglé par CL-1, une page du scan = une page d'écran).
test("A9 : page 2 du scan de 为我而来, éteindre puis rallumer Idées d'harmonie garde la page", async ({ page }) => {
  await page.addInitScript((u) => {
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem(`perf-idees-harmonie-${u}`, "1");
  }, AVEC_ACCES.uid);
  const base = setlist("为我而来", "C");
  const s = { ...base, items: [{ ...base.items[0], jianpuSheet: true }] };
  await signInAs(page, AVEC_ACCES, { [`setlists/${SETLIST_ID}`]: s }, `/setlists/${SETLIST_ID}`);
  await page.getByRole("button", { name: /Mode Louange/ }).first().click();
  await attendreMiseEnPage(page);
  await attendreCompteur(page, /^1 \/ \d+$/);
  const total = Number((await lireCompteur(page)).split(" / ")[1]);
  expect(total).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("ArrowRight");
  await attendreCompteur(page, `2 / ${total}`);
  for (const etat of ["éteint", "allumé"]) {
    const feuille = await ouvrirMenu(page, "outils");
    await feuille.getByRole("switch", { name: "Idées d'harmonie" }).click();
    await page.keyboard.press("Escape"); // la feuille couvre la scène au téléphone
    await expect(feuille).toBeHidden();
    await page.waitForTimeout(1_000); // une repagination éventuelle
    expect(await lireCompteur(page), `réglage ${etat}`).toBe(`2 / ${total}`);
  }
});

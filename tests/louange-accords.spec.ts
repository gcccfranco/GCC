import { expect, test, type Locator, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreCompteur, attendreMiseEnPage, basculerAnnoter, lireCompteur, onStage, ouvrirMenu, type Langue } from "./helpers/louange";

// AL-2 + CL-4 (docs/spec-accords-louange.md, docs/spec-corrections-louange.md), règle du 17/12/2026 : en mode louange, un accord
// (paroles ou scan 简谱) se touche par défaut, avec ou sans accès Harmonie ; il ouvre son panneau, au centre comme dans une bande
// latérale, sans tourner la page ni basculer la barre ; un toucher hors du panneau le ferme sans rien tourner ; en Crayon les
// accords sont inertes ; l'appui long ouvre le Crayon. Réglage « Toucher un accord… » (marge Affichage) éteint : aucun accord
// touchable, un toucher sur un accord tourne la page comme sur le texte. « Idées d'harmonie » ne commande plus que « Ici ».
// Spec d'agencement : cinq projets.
// Captures : test-results/al2-*.png, cl4-*.png. Noms fictifs.

const SETLIST_ID = "setlist-louange-accords";
const AVEC_ACCES: FakeProfile = { uid: "uid-noemie", email: "noemie@example.com", firstName: "Noémie", lastName: "T.", planningName: "Noémie T.", ...musicien("piano") };
const SANS_ACCES: FakeProfile = { uid: "uid-bastien", email: "bastien@example.com", firstName: "Bastien", lastName: "L.", planningName: "Bastien L.", ...musicien("batterie") };

const CHANTS = [
  { slug: "a-jamais-tu-es-saint", langue: "fr" as Langue, cle: "C#" },
  { slug: "一切歌颂赞美", langue: "zh" as Langue, cle: "E" },
];
const SCAN = { slug: "为我而来", langue: "fr" as Langue, cle: "D" };

const setlist = (slug: string, cle: string, scan: boolean) => ({
  title: "Culte du 11 octobre", leader: "Présidence", category: "Culte Francophone", date: "2026-10-11", language: "mixed", notes: "",
  ownerId: "uid-owner", isPrivate: false,
  items: [{ songSlug: slug, position: 1, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: scan, structureOverride: null, sectionNotes: {}, notes: "" } satisfies SetlistItem],
});

async function ouvrirMode(page: Page, profil: FakeProfile, c: { slug: string; langue: Langue; cle: string }, { scan = false, idees = false, accords = true } = {}) {
  await page.addInitScript(({ u, zh, idees, accords, scan }) => {
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem("jianpu-sheet-pref", scan ? "always" : "never");
    if (zh) localStorage.setItem("i18nextLng", "zh-CN");
    localStorage.setItem(`perf-idees-harmonie-${u}`, idees ? "1" : "0"); // allumé par défaut depuis F2 n° 5 : éteint, il se pose
    if (!accords) localStorage.setItem(`perf-accords-toucher-${u}`, "0");
  }, { u: profil.uid, zh: c.langue === "zh", idees, accords, scan });
  await signInAs(page, profil, { [`setlists/${SETLIST_ID}`]: setlist(c.slug, c.cle, scan) }, `/setlists/${SETLIST_ID}`);
  await page.getByRole("button", { name: c.langue === "zh" ? /敬拜模式/ : /Mode Louange/ }).first().click();
  await attendreMiseEnPage(page);
  await attendreCompteur(page, /^\d+ \/ \d+$/);
  if (scan) await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLImageElement>("[data-performance-mode] [data-jianpu-page] img")).every((i) => i.complete && i.naturalWidth > 0));
}

const accords = (page: Page, scan: boolean) => onStage(page, scan ? "[data-jianpu-label] [data-accord-touchable]" : "[data-accord-touchable]");
const panneau = (page: Page) => page.locator("[data-accord-panneau]");
const barreOuverte = (page: Page) => page.locator("[data-performance-mode]").getAttribute("data-barre-ouverte");

/** Le premier accord visible dont le centre est dans le tiers central de l'écran (hors bandes latérales). */
async function accordAuCentre(page: Page, scan: boolean): Promise<Locator> {
  const l = accords(page, scan);
  await expect(l.first()).toBeVisible({ timeout: 15_000 });
  const w = page.viewportSize()!.width;
  const n = await l.evaluateAll((els, w) => els.findIndex((el) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; return r.width > 0 && r.top > 120 && r.bottom < innerHeight - 120 && x > w * 0.34 && x < w * 0.66 && document.elementFromPoint(x, r.top + r.height / 2)?.closest("[data-accord-touchable]") === el; }), w);
  expect(n, "un accord au centre de la page").toBeGreaterThanOrEqual(0);
  return l.nth(n);
}

for (const c of [...CHANTS, SCAN]) {
  const scan = c === SCAN;
  const nom = scan ? "scan 简谱" : c.langue.toUpperCase();
  test(`chant ${nom} : un accord touché au centre ouvre le panneau, sans tourner la page ni basculer la barre`, async ({ page }, info) => {
    await ouvrirMode(page, AVEC_ACCES, c, { scan });
    const accord = await accordAuCentre(page, scan);
    const [page0, barre0] = [await lireCompteur(page), await barreOuverte(page)];
    await accord.click();
    await expect(panneau(page)).toBeVisible();
    expect(await lireCompteur(page), "page inchangée").toBe(page0);
    expect(await barreOuverte(page), "barre inchangée").toBe(barre0);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/al2-${info.project.name}-${scan ? "scan" : c.langue}.png` });
  });
}

for (const c of CHANTS) {
  test(`chant ${c.langue.toUpperCase()} : toucher hors du panneau le ferme sans tourner la page ni basculer la barre`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    const accord = await accordAuCentre(page, false);
    await accord.click();
    await expect(panneau(page)).toBeVisible();
    const [page0, barre0] = [await lireCompteur(page), await barreOuverte(page)];
    const ecran = page.viewportSize()!;
    const b = (await panneau(page).boundingBox())!;
    const x = b.x >= ecran.width * 0.5 - 1 ? b.x - 24 : b.x + b.width + 24;
    await expect(async () => {
      await page.mouse.click(x, ecran.height * 0.12 + 4);
      await expect(panneau(page)).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 8_000 });
    expect(await lireCompteur(page)).toBe(page0);
    expect(await barreOuverte(page)).toBe(barre0);
  });

  for (const bord of ["gauche", "droite"] as const) {
    test(`chant ${c.langue.toUpperCase()} : un accord de la bande ${bord} ouvre le panneau, sans tourner la page ni basculer la barre`, async ({ page }, info) => {
      await ouvrirMode(page, AVEC_ACCES, c);
      const l = accords(page, false);
      await expect(l.first()).toBeVisible({ timeout: 15_000 });
      // Zone latérale : 0,3 de la largeur sur tablette, 1/3 ailleurs (largeurZoneLaterale) ; marge prudente : centre dans les 28 % du bord.
      const w = page.viewportSize()!.width;
      const n = await l.evaluateAll((els, [w, bord]) => els.findIndex((el) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; const dansBande = bord === "gauche" ? x < w * 0.28 : x > w * 0.72; return r.width > 0 && r.top > 120 && r.bottom < innerHeight - 120 && dansBande && document.elementFromPoint(x, r.top + r.height / 2)?.closest("[data-accord-touchable]") === el; }), [w, bord] as [number, string]);
      test.skip(n < 0, `aucun accord dans la bande ${bord} à cette taille`);
      const [page0, barre0] = [await lireCompteur(page), await barreOuverte(page)];
      await l.nth(n).click();
      await expect(panneau(page)).toBeVisible();
      expect(await lireCompteur(page), "page inchangée").toBe(page0);
      expect(await barreOuverte(page), "barre inchangée").toBe(barre0);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `test-results/cl4-${info.project.name}-${c.langue}-${bord}.png` });
    });
  }

  test(`chant ${c.langue.toUpperCase()} : réglage des accords éteint, aucun accord touchable ; un toucher sur un accord de la bande droite tourne la page`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c, { idees: true, accords: false });
    // Accord inerte : `.font-chord` (ChordLine, FR) ou `[data-accord]` (ZhLine, 中文 ; cases vides en `visibility: hidden`).
    const inertes = onStage(page, "[data-copy-line] .font-chord, [data-copy-line] [data-accord]");
    await expect(inertes.first()).toBeVisible({ timeout: 15_000 });
    await expect(onStage(page, "[data-accord-touchable]")).toHaveCount(0);
    const avant = await lireCompteur(page);
    const [, total] = avant.split(" / ").map(Number);
    test.skip(total < 2, "chant d'une seule page à cette taille : rien à tourner");
    const w = page.viewportSize()!.width;
    const bord = await inertes.evaluateAll((els, w) => {
      const e = els.filter((el) => getComputedStyle(el).visibility !== "hidden").map((el) => el.getBoundingClientRect()).find((r) => r.width > 0 && r.top > 120 && r.bottom < innerHeight - 120 && r.left + r.width / 2 > w * 0.8);
      return e ? { x: e.left + e.width / 2, y: e.top + e.height / 2 } : null;
    }, w);
    await page.mouse.click(bord?.x ?? w - 8, bord?.y ?? 300);
    await expect.poll(() => lireCompteur(page)).not.toBe(avant);
    await expect(panneau(page)).toHaveCount(0);
    const page2 = await lireCompteur(page);
    await page.mouse.click(8, page.viewportSize()!.height / 2);
    await expect.poll(() => lireCompteur(page)).not.toBe(page2);
    await expect(panneau(page)).toHaveCount(0);
  });

  test(`chant ${c.langue.toUpperCase()} : Crayon allumé, les accords sont inertes`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    await expect(accords(page, false).first()).toBeVisible({ timeout: 15_000 });
    // Barre masquée : un toucher en haut de page (aucun accord) la rappelle ; le centre peut tomber sur un accord, qui ouvrirait le panneau.
    if ((await page.locator("[data-barre-ouverte]").count()) === 0) await page.mouse.click(page.viewportSize()!.width / 2, 8);
    await basculerAnnoter(page, c.langue);
    await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
    await expect(onStage(page, "[data-accord-touchable]")).toHaveCount(0);
    await expect(panneau(page)).toHaveCount(0);
  });

  test(`chant ${c.langue.toUpperCase()} : appui long sur un accord (souris) ouvre le Crayon, pas le panneau`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    const accord = await accordAuCentre(page, false);
    const b = (await accord.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await expect(page.locator("[data-crayon-barre]").first()).toBeVisible({ timeout: 5_000 });
    await page.mouse.up();
    await expect(panneau(page)).toHaveCount(0);
  });

  test(`chant ${c.langue.toUpperCase()} : « Ici » (accès Harmonie, « Idées d'harmonie » allumé) ouvre la fenêtre des idées sans tourner la page`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c, { idees: true });
    // « Ici » ne paraît que si une idée de la section porte sur l'accord : on essaie les accords du centre jusqu'à en trouver un.
    const l = accords(page, false);
    await expect(l.first()).toBeVisible({ timeout: 15_000 });
    const w = page.viewportSize()!.width;
    const centraux = await l.evaluateAll((els, w) => els.flatMap((el, i) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; return r.width > 0 && r.top > 120 && r.bottom < innerHeight - 120 && x > w * 0.34 && x < w * 0.66 ? [i] : []; }), w);
    let trouve = false;
    for (const i of centraux) {
      await l.nth(i).click();
      try {
        await expect(panneau(page).locator("[data-ici]")).toBeVisible({ timeout: 3_000 });
        trouve = true;
        break;
      } catch {
        await page.keyboard.press("Escape");
        await expect(panneau(page)).toHaveCount(0);
      }
    }
    expect(trouve, "un accord au centre qui ouvre « Ici »").toBe(true);
    const avant = await lireCompteur(page);
    await panneau(page).locator("[data-ici]").click();
    await expect(page.locator("[data-idees-harmonie]")).toBeVisible();
    await expect(panneau(page)).toHaveCount(0);
    expect(await lireCompteur(page)).toBe(avant);
  });
}

for (const c of CHANTS) {
  test(`chant ${c.langue.toUpperCase()} : accès Harmonie, « Idées d'harmonie » éteint : les accords s'ouvrent, sans « Ici »`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    const l = accords(page, false);
    await expect(l.first()).toBeVisible({ timeout: 15_000 });
    // Les premiers accords de la page : avec « Idées d'harmonie », l'un d'eux au moins offrirait « Ici » (test ci-dessus).
    const n = Math.min(await l.count(), 6);
    for (let i = 0; i < n; i++) {
      await l.nth(i).focus();
      await page.keyboard.press("Enter");
      await expect(panneau(page)).toBeVisible();
      await expect(panneau(page).locator("[data-ici]")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(panneau(page)).toHaveCount(0);
    }
    await expect(onStage(page, "button[data-section-nom-bouton]")).toHaveCount(0);
  });

  test(`chant ${c.langue.toUpperCase()} : panneau fermé, Espace (une pédale) tourne la page sans rouvrir l'accord touché`, async ({ page }) => {
    await ouvrirMode(page, AVEC_ACCES, c);
    const avant = await lireCompteur(page);
    test.skip(Number(avant.split(" / ")[1]) < 2, "chant d'une seule page à cette taille : rien à tourner");
    const accord = await accordAuCentre(page, false);
    await accord.click();
    await expect(panneau(page)).toBeVisible();
    const ecran = page.viewportSize()!;
    const b = (await panneau(page).boundingBox())!;
    await expect(async () => {
      await page.mouse.click(b.x >= ecran.width * 0.5 - 1 ? b.x - 24 : b.x + b.width + 24, ecran.height * 0.12 + 4);
      await expect(panneau(page)).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 8_000 });
    await accord.focus(); // le focus rendu à l'accord à la fermeture
    await page.keyboard.press("Space");
    await expect.poll(() => lireCompteur(page)).not.toBe(avant);
    await expect(panneau(page)).toHaveCount(0);
  });
}

// CI-6, règle du 17/12/2026 : sans accès Harmonie, les accords se touchent aussi ; le panneau n'a ni « Ici » ni noms de section.
for (const c of [...CHANTS, SCAN]) {
  const scan = c === SCAN;
  const zh = c.langue === "zh";
  const nom = scan ? "scan 简谱" : c.langue.toUpperCase();
  test(`${nom}, sans accès Harmonie : réglage des accords éteint, aucun accord touchable`, async ({ page }) => {
    await ouvrirMode(page, SANS_ACCES, c, { scan, accords: false });
    if (!scan) {
      // Accord inerte : `.font-chord` (ChordLine, FR) ou `[data-accord]` (ZhLine, 中文 ; cases vides en `visibility: hidden`).
      await expect(onStage(page, "[data-copy-line] .font-chord, [data-copy-line] [data-accord]").first()).toBeVisible({ timeout: 15_000 });
    }
    await expect(onStage(page, "[data-accord-touchable]")).toHaveCount(0);
  });

  test(`${nom}, sans accès Harmonie : par défaut, le panneau d'accord s'ouvre sans « Ici » ni idées`, async ({ page }) => {
    await ouvrirMode(page, SANS_ACCES, c, { scan });
    const accord = await accordAuCentre(page, scan);
    const page0 = await lireCompteur(page);
    await accord.click();
    await expect(panneau(page)).toBeVisible();
    await expect(panneau(page).getByRole("radio", { name: zh ? "吉他" : "Guitare" })).toBeVisible();
    await expect(panneau(page).getByRole("radio", { name: zh ? "钢琴" : "Piano" })).toBeVisible();
    await expect(panneau(page).locator("[data-ici]")).toHaveCount(0);
    expect(await lireCompteur(page), "page inchangée").toBe(page0);
    await expect(onStage(page, "button[data-section-nom-bouton]")).toHaveCount(0);
    await expect(page.locator("[data-idees-harmonie]")).toHaveCount(0);
  });
}

for (const c of CHANTS) {
  test(`chant ${c.langue.toUpperCase()} : « Toucher un accord… » dans Affichage, allumé par défaut, éteint et rallume les accords`, async ({ page }) => {
    await ouvrirMode(page, SANS_ACCES, c);
    await expect(onStage(page, "[data-accord-touchable]").first()).toBeVisible({ timeout: 15_000 });
    const marge = await ouvrirMenu(page, "affichage", c.langue);
    const reglage = marge.getByRole("switch", { name: c.langue === "zh" ? "点击和弦查看弹法" : "Toucher un accord pour voir comment le jouer" });
    await expect(reglage).toBeChecked();
    await reglage.click();
    await expect(onStage(page, "[data-accord-touchable]")).toHaveCount(0);
    expect(await page.evaluate((u) => localStorage.getItem(`perf-accords-toucher-${u}`), SANS_ACCES.uid)).toBe("0");
    await reglage.click();
    await expect(onStage(page, "[data-accord-touchable]").first()).toBeVisible({ timeout: 15_000 });
  });
}

test("scan 简谱, « Ici » (accès Harmonie, « Idées d'harmonie » allumé) : un accord du scan ouvre le panneau avec « Ici »", async ({ page }) => {
  await ouvrirMode(page, AVEC_ACCES, SCAN, { scan: true, idees: true });
  await (await accordAuCentre(page, true)).click();
  await expect(panneau(page)).toBeVisible();
});

// CL-3 : le calque 简谱 du mode louange suit la bascule Lettres | Chiffres de la marge (tonalité d'origine comprise).
test("scan 简谱 : Chiffres dans la marge chiffre le calque, Lettres le rend", async ({ page }) => {
  await ouvrirMode(page, SANS_ACCES, SCAN, { scan: true });
  const etiquettes = () => onStage(page, "[data-jianpu-page]").locator("[data-jianpu-label]").evaluateAll((els) => els.map((e) => (e.textContent ?? "").trim()).filter(Boolean));
  const marge = await ouvrirMenu(page, "affichage");
  await marge.locator('[data-notation="chiffres"]').click();
  await expect.poll(async () => { const ts = await etiquettes(); return ts.some((t) => /^[b#]?[1-7]/.test(t)) && !ts.some((t) => /^[A-G]/.test(t)); }).toBe(true);
  await marge.locator('[data-notation="lettres"]').click();
  await expect.poll(async () => (await etiquettes()).some((t) => /^[A-G]/.test(t))).toBe(true);
});

test("accord sans doigté : « Signaler » s'ouvre au-dessus du lecteur et se remplit (docs/spec-corrections-audit-lot-1.md, n° 25)", async ({ page }, info) => {
  const doc = setlist("a-jamais-tu-es-saint", "A", false);
  const contenu = "{title: À jamais Tu es saint}\n{key: A}\n{language: fr}\n\n{start_of_verse: Couplet 1}\n[Adim9]Voici la première ligne du chant\n[A]Voici la seconde ligne du chant\n{end_of_verse}\n";
  await page.addInitScript(() => { localStorage.setItem("perf-role-preset", "pianiste"); localStorage.setItem("accords-aide-vue", "1"); });
  await signInAs(page, SANS_ACCES, { [`setlists/${SETLIST_ID}`]: { ...doc, items: [{ ...doc.items[0], keyOverride: null, contentOverride: contenu }] } }, `/setlists/${SETLIST_ID}`);
  await page.getByRole("button", { name: /Mode Louange/ }).first().click();
  await attendreMiseEnPage(page);
  await accords(page, false).filter({ hasText: "Adim9" }).first().click();
  await panneau(page).getByRole("radio", { name: "Guitare" }).click();
  await expect(panneau(page).getByText("Pas encore de doigté").first()).toBeVisible();
  await panneau(page).getByRole("button", { name: "Signaler" }).first().click();
  const fenetre = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: /Signaler|Signalement/i }) });
  await expect(fenetre).toBeVisible();
  // `toBeVisible` ne voit pas ce qui recouvre, et un toucher traverse le lecteur (inerte sous une fenêtre) : on compare les étages.
  const etage = (l: Locator) => l.evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(await etage(fenetre)).toBeGreaterThan(await etage(page.locator("[data-performance-mode]")));
  const champ = fenetre.getByRole("textbox").first();
  await champ.fill("Adim9 sans doigté");
  await expect(champ).toHaveValue("Adim9 sans doigté");
  await page.screenshot({ path: `test-results/n25-${info.project.name}.png` });
});

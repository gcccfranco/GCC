import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, entrerApp, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T8 (docs/spec-app-musiciens.md, D4, D17) : tiroir Outils, pages Accords et Harmonie dans l'app,
// raccourcis clavier. Spec d'agencement (cinq projets). Noms fictifs.

const ID = "setlist-outils-musiciens";
const PIANISTE: FakeProfile = { uid: "uid-outils-piano", email: "outils-piano@example.com", firstName: "Gaspard", lastName: "O.", planningName: "Gaspard O.", ...musicien("piano") };
const BATTEUR: FakeProfile = { uid: "uid-outils-batterie", email: "outils-batterie@example.com", firstName: "Hortense", lastName: "O.", planningName: "Hortense O.", ...musicien("batterie") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des outils", leader: "Présidence", category: "Culte Francophone", date: "2099-07-04", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const outils = (page: Page) => page.locator('[data-panneau-musiciens="panneau-outils"]');

async function ouvrirOutils(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="outils"]').click();
  await expect(outils(page)).toBeVisible();
}

test.describe("app Musiciens : Outils", () => {
  test("tiroir droit de 280 px : Ce chant, Musiciens (accès du pianiste), Pratique, Réglages, Ouvrir GCC", async ({ page }, info) => {
    await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirOutils(page);
    const v = page.viewportSize()!;
    // Contre le bord droit, une fois entré (il glisse depuis la droite).
    await expect.poll(async () => { const b = (await outils(page).boundingBox())!; return Math.round(b.x + b.width); }).toBe(v.width);
    expect((await outils(page).boundingBox())!.width).toBeLessThanOrEqual(Math.min(280, v.width - 48) + 1);
    for (const o of ["maVersion", "accords", "harmonie", "theorie", "rd2000", "metronome", "diapason", "horsLigne", "reglages"]) {
      await expect(outils(page).locator(`[data-outil="${o}"]`)).toBeVisible();
    }
    await expect(outils(page).locator("[data-ouvrir-gcc]")).toHaveAttribute("href", "/planning/");
    await page.screenshot({ path: test.info().outputPath(`outils-${info.project.name}.png`) });
    // Diapason : le popover s'ouvre sur son onglet.
    await outils(page).locator('[data-outil="diapason"]').click();
    await expect(outils(page)).toHaveCount(0);
    await expect(page.locator('[data-popover-ilot="metronome"] [data-onglet-metronome="diapason"]')).toHaveAttribute("aria-selected", "true");
  });

  // D2 (docs/spec-corrections-app-installee.md, famille 12) : « 9 copiées » ne disait pas quoi. Audit du 30/12/2026,
  // n° 55 : le succès s'affichait avant tout téléchargement. Le service worker est simulé (il ne garde rien en local).
  for (const echecs of [0, 1]) {
    test(`Hors-ligne attend la fin de la copie, puis dit ${echecs ? "qu'elle est incomplète" : "combien de setlists sont copiées"}`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __ports: MessagePort[] };
        w.__ports = [];
        Object.defineProperty(navigator.serviceWorker, "controller", {
          get: () => ({ postMessage: (_m: unknown, ports?: MessagePort[]) => { if (ports?.[0]) w.__ports.push(ports[0]); } }),
        });
      });
      await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
      await ouvrirOutils(page);
      const bouton = outils(page).locator('[data-outil="horsLigne"]');
      await bouton.click();
      const ports = () => page.evaluate(() => (window as unknown as { __ports: MessagePort[] }).__ports.length);
      await expect.poll(ports, { timeout: 30_000 }).toBe(1);
      const repondre = (m: object) => page.evaluate((x) => (window as unknown as { __ports: MessagePort[] }).__ports[0].postMessage(x), m);
      await repondre({ faits: 1, echecs: 0, total: 2 });
      await expect(bouton).toContainText("…");
      await expect(bouton).not.toContainText(/copiée/);
      await repondre({ faits: 2 - echecs, echecs, total: 2 });
      await expect(bouton).toContainText(echecs ? "Copie incomplète, réessaie" : "1 setlist copiée");
    });
  }

  test("accès filtrés : un batteur n'a que les Accords", async ({ page }) => {
    await ouvrirApp(page, BATTEUR, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirOutils(page);
    await expect(outils(page).locator('[data-outil="accords"]')).toBeVisible();
    for (const o of ["harmonie", "theorie", "rd2000"]) await expect(outils(page).locator(`[data-outil="${o}"]`)).toHaveCount(0);
  });

  test("Accords et Harmonie s'ouvrent dans l'app, sous /musiciens, avec un retour au lecteur", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirOutils(page);
    await outils(page).locator('[data-outil="harmonie"]').click();
    await expect(page).toHaveURL(/\/musiciens\/harmonie\/$/);
    await expect(page.locator("[data-retour-lecteur]")).toBeVisible({ timeout: 30_000 });
    // Un lien du catalogue reste dans l'app (la navigation du site, cachée sous l'app, n'est pas comptée).
    const app = page.locator("[data-garde-musiciens]");
    await expect(app.locator('a[href^="/musiciens/harmonie/"]').filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    expect(await app.locator('a[href^="/harmonie"]').count()).toBe(0);
    await page.screenshot({ path: test.info().outputPath(`harmonie-${test.info().project.name}.png`) });
    await page.locator("[data-retour-lecteur] a").click();
    await expect(page).toHaveURL(new RegExp(`/musiciens/setlists/${ID}`));
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    // Accords.
    await page.goto("/musiciens/accords/");
    await expect(page.locator("[data-retour-lecteur]")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("[data-garde-musiciens]").getByRole("searchbox")).toBeVisible();
    expect(await page.locator("[data-garde-musiciens]").locator('a[href^="/accords"]').count()).toBe(0);
  });

  // B2 (docs/spec-corrections-app-installee.md, C4) : un chant cité par une fiche sortait de l'app (page du site).
  test("fiche d'Harmonie : un chant cité s'ouvre dans le lecteur de l'app", async ({ page }) => {
    await entrerApp(page, PIANISTE, docs, "/musiciens/harmonie/substitutions/2m7-pour-4");
    const app = page.locator("[data-garde-musiciens]");
    const chant = app.locator('a[href^="/musiciens/chants/"]').filter({ visible: true }).first();
    await expect(chant).toBeVisible({ timeout: 30_000 });
    expect(await app.locator('a[href^="/songs/"]').count()).toBe(0);
    const slug = decodeURIComponent((await chant.getAttribute("href"))!.split("/")[3]);
    await chant.click();
    await expect(page).toHaveURL(new RegExp(`/musiciens/chants/${encodeURIComponent(slug)}`));
    await attendreLecteur(page);
    await expect(page.locator("[data-garde-musiciens] [data-performance-mode]")).toBeVisible();
  });

    test("raccourcis : C Chants, S Sections, L Setlists, O Outils, / Rechercher ; rien dans un champ ni avec ⌘ ou Ctrl", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
    const panneau = (id: string) => page.locator(`[data-panneau-musiciens="${id}"]`);
    const fermer = async () => { await page.keyboard.press("Escape"); };
    await page.keyboard.press("c");
    await expect(panneau("panneau-chants")).toBeVisible();
    await fermer();
    await expect(panneau("panneau-chants")).toHaveCount(0);
    await page.keyboard.press("l");
    await expect(panneau("panneau-setlists")).toBeVisible();
    await fermer();
    await expect(panneau("panneau-setlists")).toHaveCount(0);
    await page.keyboard.press("s");
    await expect(panneau("panneau-sections")).toBeVisible();
    await fermer();
    await expect(panneau("panneau-sections")).toHaveCount(0);
    await page.keyboard.press("o");
    await expect(panneau("panneau-outils")).toBeVisible();
    await fermer();
    await expect(panneau("panneau-outils")).toHaveCount(0);
    // ⌘ ou Ctrl : rien.
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Meta+l");
    await expect(page.locator("[data-panneau-musiciens]")).toHaveCount(0);
    // « / » ouvre Rechercher ; taper « c » dans le champ n'ouvre pas Chants.
    await page.keyboard.press("/");
    await expect(page.locator("[data-champ-recherche]")).toBeFocused();
    await page.keyboard.type("c");
    await expect(page.locator("[data-champ-recherche]")).toHaveValue("c");
    await expect(panneau("panneau-chants")).toHaveCount(0);
  });
  // § 8 n° 16 et 17 : aucun réglage de langue dans l'app ; « Réglages » disait « Retenu sur cet appareil » alors que ces
  // réglages partent sur le compte.
  test("Outils : la langue se change dans l'app ; Réglages dit que c'est retenu sur le compte", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirOutils(page);
    const langue = outils(page).locator('[data-outil="langue"]');
    await expect(langue).toContainText("Langue");
    await expect(langue).toContainText("Français");
    await langue.click();
    await expect(langue).toContainText("中文");
    await expect(outils(page).locator('[data-outil="reglages"]')).toContainText("设置");
    expect(await page.evaluate(() => localStorage.getItem("i18nextLng"))).toBe("zh-CN");
    await langue.click();
    await expect(langue).toContainText("Français");
    // Un seul panneau pour les mêmes réglages (Timothée, 16/12/2026) : « Réglages » ouvre les Options de l'app.
    await outils(page).locator('[data-outil="reglages"]').click();
    await expect(page.locator("[data-options-affichage]")).toBeVisible();
    await expect(page.locator('[data-testid="marge-affichage"][data-mode="louange"]')).toHaveCount(0);
    await expect(page.locator("[data-options-affichage]").getByText("Retenu sur ton compte")).toBeVisible();
    // (La page de la setlist, montée derrière le lecteur, garde sa propre marge, fermée : on ne compte que ce qui se voit.)
    await expect(page.getByText("Retenu sur cet appareil").filter({ visible: true })).toHaveCount(0);
  });
  // § 8, groupe 5 : la moitié seulement des lignes d'Outils avait son sous-titre chinois ; « s'ouvre dans Safari »
  // était faux (c'est une fenêtre par-dessus l'app).
  test("Outils en français : chaque ligne a son sous-titre chinois, sauf le nom d'un appareil", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, `/musiciens/setlists/${ID}?chant=1`);
    await ouvrirOutils(page);
    // Les accès du musicien (Accords, Harmonie, Théorie, RD-2000) arrivent un instant après le panneau.
    await expect(outils(page).locator('[data-outil="rd2000"]')).toBeVisible();
    const lignes = await outils(page).locator("[data-outil]").evaluateAll((ls) => ls.map((l) => ({ id: (l as HTMLElement).dataset.outil!, chinois: /[\u4e00-\u9fff]/.test(l.textContent ?? "") })));
    expect(lignes.length).toBeGreaterThanOrEqual(10);
    for (const l of lignes) expect(l.chinois, `ligne « ${l.id} »`).toBe(l.id !== "rd2000");
    await expect(outils(page).getByText("s'ouvre dans Safari")).toHaveCount(0);
  });
});

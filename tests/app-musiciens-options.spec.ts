import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T5 (docs/spec-app-musiciens.md, D3, D7, D19) : Options d'affichage (dépoli plein écran, colonne de
// 246 px) ; chaque réglage garde son effet ; Sépia ; réglages gardés sur le compte (Firestore simulé). Spec d'agencement.

const ID = "setlist-options-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-options", email: "options@example.com", firstName: "Octave", lastName: "L.", planningName: "Octave L.", ...musicien("piano") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des options", leader: "Présidence", category: "Culte Francophone", date: "2099-05-02", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const adresse = `/musiciens/setlists/${ID}?chant=1`;
const options = (page: Page) => page.locator("[data-options-affichage]");
const ouvrirOptions = async (page: Page) => {
  await page.locator('[data-ilot-bouton="options"]').click();
  await expect(options(page)).toBeVisible();
};
const lire = (page: Page, k: string) => page.evaluate((cle) => localStorage.getItem(cle), k);

test.describe("app Musiciens : Options d'affichage", () => {
  test("dépoli plein écran, colonne de 246 px ; toucher le flou ou Échap ferme", async ({ page }, info) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    expect(await page.locator("[data-options-colonne]").evaluate((el) => (el as HTMLElement).offsetWidth)).toBe(246);
    await expect(page.locator('[data-ilot-bouton="options"]')).toHaveAttribute("aria-expanded", "true");
    await page.screenshot({ path: test.info().outputPath(`options-${info.project.name}.png`) });
    await page.keyboard.press("Escape");
    await expect(options(page)).toHaveCount(0);
    await expect(page.locator("[data-performance-mode]")).toBeVisible();
    await ouvrirOptions(page);
    await options(page).click({ position: { x: 5, y: 5 } });
    await expect(options(page)).toHaveCount(0);
  });

  test("« Toucher un accord pour voir comment le jouer » : allumé par défaut ; éteint, les accords sont inertes ; retenu", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    const touchables = page.locator("[data-performance-mode] [data-accord-touchable]:not([aria-hidden=true] *)");
    await expect(touchables.first()).toBeVisible();
    await ouvrirOptions(page);
    const reglage = options(page).getByRole("switch", { name: "Toucher un accord pour voir comment le jouer" });
    await expect(reglage).toHaveAttribute("aria-checked", "true");
    // Le libellé tient sur deux lignes dans sa rangée, l'interrupteur garde sa largeur.
    const b = await reglage.evaluate((el) => { const r = el.parentElement!, l = r.querySelector("span")!; return { large: (el as HTMLElement).offsetWidth, deborde: l.getBoundingClientRect().height - r.getBoundingClientRect().height }; });
    expect(b.large).toBe(44);
    expect(b.deborde).toBeLessThanOrEqual(0);
    await reglage.click();
    await expect(reglage).toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Escape");
    await expect(options(page)).toHaveCount(0);
    await expect(touchables).toHaveCount(0);
    expect(await lire(page, `perf-accords-toucher-${MUSICIEN.uid}`)).toBe("0");
  });

  test("chaque réglage garde l'effet du mode louange (paroles, ordre, demi-page, taille, thème, couleurs, style)", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    const o = options(page);
    // Paroles : les paroles quittent la page.
    await expect(page.locator("[data-performance-mode] [data-paroles]").filter({ hasText: /\p{L}/u }).first()).toBeVisible();
    await o.locator('[data-option="paroles"]').click();
    await expect(o.locator('[data-option="paroles"]')).toHaveAttribute("aria-checked", "false");
    expect(await lire(page, "perf-hide-lyrics")).toBe("1");
    await o.locator('[data-option="paroles"]').click();
    // Vue : Sections uniques.
    await o.locator('[data-option="unique"]').click();
    await expect(o.locator('[data-option="unique"]')).toHaveAttribute("aria-checked", "true");
    expect(await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("partition-layout"))?.[1])).toBe("unique");
    await o.locator('[data-option="played"]').click();
    // Demi-page.
    await o.locator('[data-option="demiPage"]').click();
    expect(await lire(page, "perf-demi-page")).toBe("1");
    // Taille du texte.
    await o.locator('[data-option="plus"]').click();
    await expect(o.locator("[data-taille]")).toHaveText("110 %");
    expect(await lire(page, "perf-font-scale")).toBe("1.1");
    // Thème : les trois choix visibles (F2 n° 11) ; Sombre, Sépia, puis Clair.
    await o.locator('[data-option="theme-sombre"]').click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await o.locator('[data-option="theme-sepia"]').click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("[data-performance-mode]")).toHaveAttribute("data-sepia", "");
    await o.locator('[data-option="theme-clair"]').click();
    await expect(page.locator("[data-performance-mode]")).not.toHaveAttribute("data-sepia", "");
    // Couleurs : boutons, accords, style de la partition, dans la colonne.
    for (const sous of ["couleurBoutons", "couleurAccords", "style"]) {
      await o.locator(`[data-option="${sous}"]`).click();
      await expect(o.locator("[data-options-sous]")).toBeVisible();
      await o.getByRole("button", { name: "Retour" }).click();
    }
    await o.locator('[data-option="couleurBoutons"]').click();
    await o.locator('[data-teinte]').nth(2).click();
    expect(await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("perf-couleur-icones"))?.[1])).toBeTruthy();
  });

  // D2 (docs/spec-corrections-app-installee.md) : « Réglages » ouvrait la feuille « Affichage » du site. Elle seule avait
  // « Je joue », la notation des accords et le choix de la partition : ils sont dans les Options.
  test("Je joue et la notation des accords se règlent dans les Options", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    const o = options(page);
    const jeJoue = o.locator('[data-option="jeJoue"]'), notation = o.locator('[data-option="notation"]');
    await expect(jeJoue).toContainText("Pianiste");
    await jeJoue.click();
    await expect(o.getByRole("button", { name: /^Choriste/ })).toHaveCount(0);
    await o.getByRole("button", { name: /^Guitariste/ }).click();
    await expect(o.getByRole("button", { name: /^Guitariste/ })).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({ path: test.info().outputPath("options-je-joue.png") });
    await o.getByRole("button", { name: "Retour" }).click();
    await expect(jeJoue).toContainText("Guitariste");
    await expect(notation).toContainText("Lettres");
    await notation.click();
    await o.getByRole("button", { name: "Chiffres", exact: true }).click();
    await o.getByRole("button", { name: "Retour" }).click();
    await expect(notation).toContainText("Chiffres");
    await page.screenshot({ path: test.info().outputPath("options-notation.png") });
    expect(await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("accords-notation"))?.[1])).toBe("chiffres");
  });

  // B1 (docs/spec-corrections-app-installee.md) : le zoom d'iOS, gardé dans le lecteur, avalait les touchers rapides.
  test("zoom figé dans le lecteur, libre sur une page Outils ; A+ touché trois fois vite compte trois fois", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    const viewport = () => page.locator('meta[name="viewport"]').getAttribute("content");
    await expect.poll(viewport).toContain("user-scalable=no");
    // Next remplace la balise en cours de route : la neuve est figée aussi.
    await page.evaluate(() => {
      const neuve = document.createElement("meta");
      neuve.name = "viewport"; neuve.content = "width=device-width, initial-scale=1, viewport-fit=cover";
      document.querySelector('meta[name="viewport"]')!.replaceWith(neuve);
    });
    await expect.poll(viewport).toContain("user-scalable=no");
    await ouvrirOptions(page);
    const o = options(page);
    await expect(o.locator("[data-taille]")).toHaveText("100 %");
    const plus = o.locator('[data-option="plus"]');
    await plus.click(); await plus.click(); await plus.click();
    await expect(o.locator("[data-taille]")).toHaveText("130 %");
    await expect(plus).toHaveCSS("touch-action", "manipulation");
    await page.goto("/musiciens/accords/");
    await expect(page.locator("[data-retour-lecteur]")).toBeVisible({ timeout: 30_000 });
    await expect.poll(viewport).not.toContain("user-scalable=no");
  });

  test("Sépia : fond #f7f1e3 ; contraste des couleurs de section mesuré (zone gelée, rien n'est changé)", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    await options(page).locator('[data-option="theme-sepia"]').click();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-performance-mode]")).toHaveCSS("background-color", "rgb(247, 241, 227)");
    const mesures = await page.evaluate(() => {
      const L = (rgb: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
      const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.trim().slice(i, i + 2), 16));
      const racine = getComputedStyle(document.querySelector("[data-performance-mode]")!);
      const fond = L([247, 241, 227]);
      return Object.fromEntries(["intro", "verse", "prechorus", "chorus", "bridge"].map((k) => {
        const c = L(hex(racine.getPropertyValue(`--sec-${k}`)));
        return [k, Math.round(((Math.max(c, fond) + 0.05) / (Math.min(c, fond) + 0.05)) * 100) / 100];
      }));
    });
    // Relevé du 11/12/2026 : intro 3,71 ; couplet 3,70 ; pré-refrain 2,76 ; refrain 3,39 ; pont 4,45 (signalé à Timothée).
    expect(mesures).toEqual({ intro: 3.71, verse: 3.7, prechorus: 2.76, chorus: 3.39, bridge: 4.45 });
  });

  test("réglages sur le compte (D19) : le compte l'emporte à l'ouverture, un changement y est renvoyé", async ({ page }) => {
    const avecCompte = { ...docs, [`users/${MUSICIEN.uid}/reglages/louange`]: { valeurs: JSON.stringify({ "perf-theme": "dark", "perf-font-scale": "1.2" }) } };
    const db = await ouvrirApp(page, MUSICIEN, avecCompte, adresse);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await ouvrirOptions(page);
    await expect(options(page).locator("[data-taille]")).toHaveText("120 %");
    await options(page).locator('[data-option="moins"]').click();
    await expect.poll(() => {
      const d = db.doc(`users/${MUSICIEN.uid}/reglages/louange`);
      const v = d?.valeurs;
      return v ? JSON.parse(typeof v === "string" ? v : String(Object.values(v as object)[0]))["perf-font-scale"] : null;
    }, { timeout: 10_000 }).toBe("1.1");
  });
  test("réglages sur le compte : une clé que le lecteur lit par compte (couleurs des accords) est posée sur un appareil neuf, et un changement n'écrase pas ce qu'un autre appareil a réglé", async ({ page }) => {
    const couleurs = JSON.stringify({ fr: "#7a3fb0", zh: null });
    const chemin = `users/${MUSICIEN.uid}/reglages/louange`;
    const avecCompte = { ...docs, [chemin]: { valeurs: JSON.stringify({ "accords-couleurs": couleurs, "perf-font-scale": "1.2" }) } };
    const db = await ouvrirApp(page, MUSICIEN, avecCompte, adresse);
    expect(await lire(page, `accords-couleurs-${MUSICIEN.uid}`), "clé du compte posée").toBe(couleurs);
    // Un autre appareil règle le thème pendant ce temps ; ici, la taille change : le thème de l'autre reste.
    const autre = JSON.parse(String(db.doc(chemin)?.valeurs ?? "{}"));
    db.set(chemin, { valeurs: JSON.stringify({ ...autre, "perf-theme": "sepia" }) });
    await ouvrirOptions(page);
    await options(page).locator('[data-option="moins"]').click();
    const valeurs = () => JSON.parse(String(db.doc(chemin)?.valeurs ?? "{}"));
    await expect.poll(() => valeurs()["perf-font-scale"], { timeout: 10_000 }).toBe("1.1");
    expect(valeurs()["perf-theme"]).toBe("sepia");
    expect(valeurs()["accords-couleurs"]).toBe(couleurs);
  });

  // Relecture du 12/12 : la base avançait avant le succès de l'envoi, puis le compte écrasait le réglage au lancement suivant.
  test("réglages sur le compte : un réglage dont l'envoi a échoué n'est pas écrasé au lancement suivant, et repart", async ({ page }) => {
    const chemin = `users/${MUSICIEN.uid}/reglages/louange`;
    const avecCompte = { ...docs, [chemin]: { valeurs: JSON.stringify({ "perf-theme": "dark", "perf-font-scale": "1.2" }) } };
    const db = await ouvrirApp(page, MUSICIEN, avecCompte, adresse);
    const surLeCompte = () => JSON.parse(String(db.doc(chemin)?.valeurs ?? "{}"))["perf-font-scale"];
    // Les envois échouent (réseau coupé pour l'écriture) : la taille change ici, le compte garde 1.2.
    let refuses = 0;
    const coupe = (r: import("@playwright/test").Route) => { if (r.request().method() !== "PATCH") return r.fallback(); refuses++; return r.abort(); };
    await page.route(/reglages\/louange/, coupe);
    await ouvrirOptions(page);
    await options(page).locator('[data-option="moins"]').click();
    await expect(options(page).locator("[data-taille]")).toHaveText("110 %");
    await expect.poll(() => refuses, { timeout: 10_000 }).toBeGreaterThan(0);
    expect(surLeCompte()).toBe("1.2");
    // Pas d'essai en boucle : un seul envoi refusé en six secondes (deux passages de la minuterie).
    await page.waitForTimeout(6000);
    expect(refuses).toBe(1);
    // Nouveau lancement, le réseau revenu : l'appareil garde 110 % (le compte dit 120 %) et l'envoie.
    await page.unroute(/reglages\/louange/, coupe);
    await page.reload();
    await attendreLecteur(page);
    await montrerIlots(page);
    await expect.poll(() => lire(page, "perf-font-scale")).toBe("1.1");
    await expect.poll(surLeCompte, { timeout: 10_000 }).toBe("1.1");
    expect(JSON.parse(String(db.doc(chemin)?.valeurs ?? "{}"))["perf-theme"], "le reste du compte est intact").toBe("dark");
  });
  // C6 (docs/spec-corrections-app-installee.md, B8) : iOS prend la couleur du bandeau de l'heure au fond de la page à
  // son premier affichage. Ce fond est celui du thème du lecteur dès le chargement, pas celui du thème du site.
  test("bandeau de l'heure : le fond de la page est celui du thème du lecteur dès le chargement, et le site retrouve le sien en sortant", async ({ page }) => {
    const fond = () => page.evaluate(() => ({ attribut: document.documentElement.getAttribute("data-fond-app"), html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor }));
    // Le thème retenu est Sombre, l'appareil est en clair : au premier dessin, le fond est déjà noir.
    await page.addInitScript(() => { if (!sessionStorage.getItem("pose")) { sessionStorage.setItem("pose", "1"); localStorage.setItem("perf-theme", "dark"); } });
    let auPremierDessin: string | null = "jamais";
    await page.exposeFunction("noterFond", (v: string | null) => { if (auPremierDessin === "jamais") auPremierDessin = v; });
    await page.addInitScript(() => {
      if (!location.pathname.startsWith("/musiciens")) return;
      requestAnimationFrame(() => (window as unknown as { noterFond: (v: string | null) => void }).noterFond(getComputedStyle(document.documentElement).backgroundColor));
    });
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    // L'app relancée (un vrai chargement de page, comme à l'ouverture de l'icône).
    await page.reload();
    await attendreLecteur(page);
    await montrerIlots(page);
    expect(auPremierDessin).toBe("rgb(0, 0, 0)");
    expect(await fond()).toEqual({ attribut: "sombre", html: "rgb(0, 0, 0)", body: "rgb(0, 0, 0)" });
    // Le thème change : le fond suit (il servira au prochain lancement).
    await ouvrirOptions(page);
    await options(page).locator('[data-option="theme-sepia"]').click();
    await expect.poll(async () => (await fond()).attribut).toBe("sepia");
    expect((await fond()).body).toBe("rgb(247, 241, 227)");
    await options(page).locator('[data-option="theme-clair"]').click();
    await expect.poll(fond).toEqual({ attribut: "clair", html: "rgb(255, 255, 255)", body: "rgb(255, 255, 255)" });
    // Hors de l'app, le site garde son fond à lui.
    await page.goto("/songs");
    await expect(page.locator("html")).not.toHaveAttribute("data-fond-app");
  });
  // § 8 n° 8 : sur un iPhone couché, le haut des Options (alors « Mode d'affichage ») était hors de l'écran, inatteignable
  // même en défilant (colonne centrée dans une zone qui défile).
  test("téléphone couché : le premier et le dernier réglage des Options s'atteignent en défilant", async ({ page }, info) => {
    test.skip(info.project.name !== "telephone", "propre au téléphone");
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: v.height, height: v.width });
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    const colonne = page.locator("[data-options-colonne]");
    const bornes = () => colonne.evaluate((c) => { const premier = c.querySelector("[data-option]")!.getBoundingClientRect(), dernier = [...c.querySelectorAll("[data-option]")].at(-1)!.getBoundingClientRect(); return { haut: Math.round(premier.top), bas: Math.round(dernier.bottom), vue: innerHeight }; });
    expect((await colonne.evaluate((c) => c.scrollHeight))).toBeGreaterThan(v.width); // la colonne est bien plus haute que l'écran couché
    await options(page).evaluate((o) => o.scrollTo(0, 0));
    expect((await bornes()).haut).toBeGreaterThanOrEqual(0);
    await page.screenshot({ path: test.info().outputPath("options-couche.png") });
    await options(page).evaluate((o) => o.scrollTo(0, o.scrollHeight));
    const fin = await bornes();
    expect(fin.bas).toBeLessThanOrEqual(fin.vue);
  });

  // § 8 n° 9 : le nom du style choisi prenait la couleur des icônes, noire sur un thème clair, sur la surface sombre des Options.
  test("Options, Style : le nom du style choisi se lit sur la surface sombre", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    await options(page).locator('[data-option="style"]').click();
    const choisi = options(page).locator('[role="radio"][aria-checked="true"], [aria-pressed="true"], [aria-current="true"]').first();
    await expect(choisi).toBeVisible();
    const clarte = await choisi.evaluate((el) => {
      const nom = [...el.querySelectorAll("span")].filter((s) => s.children.length === 0 && s.textContent?.trim()).at(-1) ?? el;
      const [r, g, b] = getComputedStyle(nom).color.match(/\d+/g)!.map(Number);
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    });
    expect(clarte).toBeGreaterThan(0.5);
  });
  // § 8 n° 18 : en vue Structure, la ligne « ♩ · Tonalité » passait sous les îlots, plus hauts que la barre du site.
  test("vue Structure : la ligne Tonalité paraît sous les îlots", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    await options(page).locator('[data-option="structure"]').click();
    await page.keyboard.press("Escape");
    await expect(options(page)).toHaveCount(0);
    const tonalite = page.locator("[data-performance-mode] [data-entete-tonalite]").filter({ visible: true }).first();
    await expect(tonalite).toBeVisible();
    await expect.poll(async () => (await tonalite.boundingBox())!.y - await page.locator('[data-ilot="centre"]').evaluate((i) => i.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(4);
    await page.screenshot({ path: test.info().outputPath("structure.png") });
  });
  // § 8, groupe 5 : sur la surface sombre des Options, la pastille « d'origine » (noire en thème clair) était invisible
  // et le lien « Couleurs d'origine » peu lisible.
  test("Options, couleur des accords : pastilles cernées de clair, lien lisible", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, adresse);
    await ouvrirOptions(page);
    await options(page).locator('[data-option="couleurAccords"]').click();
    const clarte = (c: string) => { const [r, g, b, a = "1"] = c.match(/[\d.]+/g)!; return ((0.2126 * +r + 0.7152 * +g + 0.0722 * +b) / 255) * +a; };
    const origine = options(page).locator('[data-teinte="origine"]').first();
    await expect(origine).toBeVisible();
    expect(clarte(await origine.evaluate((el) => getComputedStyle(el).borderTopColor))).toBeGreaterThan(0.35);
    const lien = options(page).getByRole("button", { name: /origine/i }).last();
    expect(clarte(await lien.evaluate((el) => getComputedStyle(el).color))).toBeGreaterThan(0.7);
  });
});

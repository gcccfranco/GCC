import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers/fakeSession";

// Lot 4 « Nouveau look », tranche T2 : navigation par sections (docs/spec-look.md).
const MEMBRE = { uid: "u-ruth", email: "ruth@example.com", firstName: "Ruth", lastName: "K.", planningName: "Ruth K." };
const ENCRE = "rgb(28, 28, 30)";

const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const barreDuBas = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });
// `.barre-haut` : l'en-tête de la page (EnTetePage, agencement v18) est aussi un <header>.
const header = (page: Page) => page.locator("header.barre-haut");

test.describe("navigation par sections (T2), téléphone", () => {
  test.use(phone);

  test("sans compte : barre du bas Chants · Église, Connexion dans la navbar, plus de menu burger", async ({ page }) => {
    await page.goto("/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(barreDuBas(page).getByRole("link")).toHaveText(["Chants", "Église"]);
    await expect(header(page).getByRole("link", { name: "Connexion" })).toBeVisible();
    await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
  });

  // Cinq onglets depuis le 16/09/2026 : « Louange » cachait les setlists, qui
  // n'étaient plus joignables sur tactile (audit avant/après du lot 4).
  // 5C1 : la barre flotte, en verre ; l'onglet courant est une pastille d'encre, libellé blanc.
  test("connecté : barre du bas Chants · Setlists · Planning · Église · Moi, flottante, l'onglet courant en pastille d'encre", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(barreDuBas(page).getByRole("link")).toHaveText(["Chants", "Setlists", "Planning", "Église", "Moi"]);
    const chants = barreDuBas(page).getByRole("link", { name: "Chants" });
    await expect(chants).toHaveAttribute("aria-current", "page");
    // Couleurs lues une fois la transition finie : pastille d'encre, libellé blanc.
    await expect.poll(() => chants.evaluate((a) => getComputedStyle(a).backgroundColor), { message: "onglet actif en pastille d'encre" }).toBe(ENCRE);
    expect(await chants.evaluate((a) => getComputedStyle(a).color)).toBe("rgb(255, 255, 255)");
    const autre = barreDuBas(page).getByRole("link", { name: "Planning" });
    expect(await autre.evaluate((a) => getComputedStyle(a).backgroundColor), "les autres onglets n'ont pas de fond").toBe("rgba(0, 0, 0, 0)");
    const barre = await barreDuBas(page).boundingBox();
    expect(barre!.x, "la barre ne touche pas le bord : elle flotte").toBeGreaterThan(4);
    expect(parseFloat(await barreDuBas(page).evaluate((n) => getComputedStyle(n).borderTopLeftRadius))).toBeGreaterThanOrEqual(28);
  });

  test("« Moi » regroupe mes services, le profil, le guide, le questionnaire, le signalement, les réglages et la déconnexion", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/moi");
    await expect(page.getByRole("heading", { level: 1, name: "Moi" })).toBeVisible();
    for (const nom of ["Mes services", "Mon profil", "Guide d'utilisation", "Ton avis sur le site"]) {
      // « Mon profil » est aussi dans la carte du compte (U4 bis, B5).
      await expect(page.getByRole("link", { name: nom }).first()).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Signaler un problème" })).toBeVisible();
    // BO-G, 12 : langue et thème sont des lignes d'état (libellé + valeur), plus des pilules d'action.
    await expect(page.getByRole("button", { name: /^Thème\s*Clair$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Langue\s*Français$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Déconnexion" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
    // En sombre, une ligne-bouton est aussi lisible qu'une ligne-lien.
    await page.emulateMedia({ colorScheme: "dark" });
    const couleur = (nom: string, role: "button" | "link") =>
      page.getByRole(role, { name: nom }).evaluate((el) => getComputedStyle(el).color);
    await expect.poll(() => couleur("Signaler un problème", "button")).toBe("rgb(242, 242, 247)");
    expect(await couleur("Guide d'utilisation", "link")).toBe("rgb(242, 242, 247)");
    await expect(barreDuBas(page).getByRole("link", { name: "Moi" })).toHaveAttribute("aria-current", "page");
  });

  test("la liste des chants porte un grand titre « Chants »", async ({ page }) => {
    await page.goto("/songs");
    await expect(page.getByRole("heading", { level: 1, name: "Chants" })).toBeVisible();
  });
});

test.describe("navigation par sections (T2), barre du bas sur téléphone et tablette", () => {
  // La barre du bas est masquée sur un poste desktop et sur la tablette couchée, qui ont la
  // barre latérale (lot U4, `.hide-on-desktop`).
  test.beforeEach(({}, info) => {
    test.skip(info.project.name.startsWith("ordinateur") || info.project.name === "tablette-paysage", "téléphone et tablette en portrait seulement");
  });

  test("les setlists sont à un tap depuis n'importe quelle page", async ({ page }) => {
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await signInAs(page, MEMBRE, {}, "/planning");
    await barreDuBas(page).getByRole("link", { name: "Setlists" }).click();
    await expect(page).toHaveURL(/\/setlists\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Setlists" })).toBeVisible();
    await expect(barreDuBas(page).getByRole("link", { name: "Setlists" })).toHaveAttribute("aria-current", "page");
  });

  // Retour de Timothée du 20/09/2026 : sur iPhone la barre flottait à 48 px du
  // bas (marge de 14 px ET zone sûre de 34 px empilées), avec une bande de
  // contenu visible dessous. Chromium n'a pas de zone sûre : on la simule par
  // `--sab`, que le CSS lit à la place de `env(safe-area-inset-bottom)`.
  test("iPhone (zone sûre de 34 px) : la barre se pose à 21 px du bas, juste au-dessus de l'indicateur d'accueil", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    const sousLaBarre = () => barreDuBas(page).evaluate((n) => window.innerHeight - n.getBoundingClientRect().bottom);
    const cale = () => barreDuBas(page).locator("xpath=preceding-sibling::div[1]").evaluate((n) => n.getBoundingClientRect().height);
    expect(await sousLaBarre(), "sans zone sûre : 14 px, inchangé").toBeCloseTo(14, 0);
    expect(await cale(), "cale = barre (64) + respiration (14) + écart du bas (14)").toBeCloseTo(92, 0);

    await page.evaluate(() => document.documentElement.style.setProperty("--sab", "34px"));
    await expect.poll(sousLaBarre, { message: "8 px au-dessus de l'indicateur d'accueil, qui finit à 13 px du bord" }).toBeCloseTo(21, 0);
    expect(await cale(), "la cale suit : 64 + 14 + 21").toBeCloseTo(99, 0);

    // iPad : zone sûre de 20 px, la barre s'y pose telle quelle.
    await page.evaluate(() => document.documentElement.style.setProperty("--sab", "20px"));
    await expect.poll(sousLaBarre).toBeCloseTo(20, 0);
  });
});

test.describe("navigation par sections (T2), onglets de section", () => {
  // Cible tactile (16/09/2026) : les pilules faisaient 30 px de haut. Depuis V7
  // (21/09/2026), sous 1024 px c'est la pastille du menu qui se touche.
  // Retouches v18 (R5, D9) : compacte (≈ 28 px) en grand avec un pointeur fin, 40 px au doigt.
  test("une pilule de section : zone de 44 px au doigt (pastille du menu ≥ 40 px au téléphone), ≈ 28 px à la souris en grand", async ({ page }) => {
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await signInAs(page, MEMBRE, {}, "/planning");
    // Le téléphone a la pastille qui ouvre la feuille ; dès la tablette, les huit
    // onglets tiennent sur la rangée (V7 ter).
    // Agencement v18 (R6) : en grand, les plannings sont des pilules dans l'en-tête de la section.
    const projet = test.info().project.name;
    const pilule = projet === "telephone"
      ? page.getByTestId("menu-plannings")
      : projet.startsWith("ordinateur") || projet === "tablette-paysage"
        ? page.locator("header[data-entete-page]").getByRole("navigation", { name: "Plannings" }).getByRole("link", { name: "Culte Franco" })
        : page.getByTestId("onglets-section").getByRole("link", { name: "Culte Franco" });
    await pilule.waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
    const box = await pilule.boundingBox();
    if (projet.startsWith("ordinateur")) expect(Math.abs(box!.height - 28)).toBeLessThanOrEqual(2);
    // B11 : l'onglet est une option de Segment (34 px au toucher, 44 px de zone par `::after`)
    else if (projet === "telephone" || projet === "tablette") expect(box!.height).toBeGreaterThanOrEqual(33.5);
    else {
      // Tablette en paysage (T3a) : la pilule de l'en-tête se dessine à 32 px (28 à la souris) ; c'est la zone `::after` de TOUCHER_PILULE qui est portée à 44 px au doigt.
      expect(box!.height, "dessin de la pilule : 32 px").toBeGreaterThanOrEqual(30);
      const zone = await pilule.evaluate((el) => {
        const a = getComputedStyle(el, "::after");
        return { hauteur: parseFloat(a.height), position: a.position };
      });
      expect(zone.position, "zone de toucher en `::after`").toBe("absolute");
      expect(zone.hauteur, "zone de toucher d'au moins 44 px au doigt").toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe("navigation par sections (T2), 320 px", () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  // « Setlists » est le libellé le plus long : dans une barre flottante, plus étroite, il doit encore tenir.
  test("les cinq libellés de la barre du bas tiennent sans être rognés", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    const onglets = barreDuBas(page).getByRole("link");
    await expect(onglets).toHaveCount(5);
    const mesures = await onglets.evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { nom: el.textContent?.trim(), rogne: el.scrollWidth > el.clientWidth, gauche: r.left, droite: r.right };
    }));
    for (const m of mesures) {
      expect.soft(m.rogne, `${m.nom} est rogné`).toBe(false);
      expect.soft(m.gauche, `${m.nom} déborde à gauche`).toBeGreaterThanOrEqual(0);
      expect.soft(m.droite, `${m.nom} déborde à droite`).toBeLessThanOrEqual(320);
    }
  });

  for (const lang of ["fr", "zh-CN"]) {
    test(`toutes les commandes de la navbar restent dans l'écran (${lang})`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("i18nextLng", l), lang);
      await page.goto("/songs");
      await page.getByRole("searchbox").waitFor();
      const boxes = await page.locator("header a, header button").evaluateAll((els) =>
        els
          .filter((el) => (el as HTMLElement).offsetParent !== null && getComputedStyle(el).visibility !== "hidden")
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { label: el.getAttribute("aria-label") ?? el.textContent?.trim(), left: r.left, right: r.right };
          })
      );
      expect(boxes.length).toBeGreaterThan(0);
      for (const b of boxes) {
        expect.soft(b.left, `${b.label} déborde à gauche`).toBeGreaterThanOrEqual(0);
        expect.soft(b.right, `${b.label} déborde à droite`).toBeLessThanOrEqual(320);
      }
    });
  }
});

test.describe("navigation par sections (T2), ordinateur : la barre latérale (lot U4)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  // Sur un poste desktop (pointeur fin + grand écran), la barre latérale remplace la barre
  // du haut et celle du bas (docs/spec-navigation-grand-ecran.md, N2). La tablette en
  // paysage aussi, toujours réduite (N4) : navigation-grand-ecran.spec.ts.
  test.beforeEach(({}, info) => {
    test.skip(!info.project.name.startsWith("ordinateur"), "poste desktop seulement");
  });
  const barreLaterale = (page: Page) => page.getByTestId("barre-laterale");

  test("connecté : les entrées dans la barre latérale, le reste dans un menu compte", async ({ page }) => {
    await signInAs(page, MEMBRE, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(barreLaterale(page).getByRole("navigation", { name: "Navigation principale" }).getByRole("link")).toHaveText(["Chants", "Setlists", "Planning", "Église", "Moi"]);
    await expect(header(page), "plus de barre du haut").toBeHidden();
    await expect(page.getByRole("button", { name: "Déconnexion" })).toHaveCount(0);
    // L'indicateur de Next (développement seulement) est posé en bas à gauche, sur l'initiale.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await barreLaterale(page).getByRole("button", { name: "Compte" }).click();
    const menu = page.getByRole("menu");
    for (const nom of ["Mon profil", "Guide d'utilisation", "Ton avis sur le site", "Signaler un problème", "Déconnexion"]) {
      await expect(menu.getByRole("menuitem", { name: nom })).toBeVisible();
    }
    await expect(menu.getByRole("menuitem", { name: "Admin" })).toHaveCount(0);
  });

  test("sans compte : Chants · Église et Connexion, pas de barre du bas", async ({ page }) => {
    await page.goto("/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(barreLaterale(page).getByRole("link", { name: "Chants" })).toBeVisible();
    await expect(barreLaterale(page).getByRole("link", { name: "Église" })).toBeVisible();
    await expect(barreLaterale(page).getByRole("link", { name: "Connexion" })).toBeVisible();
    await expect(page.getByTestId("barre-du-bas")).toBeHidden();
  });
});

// Lot CD, T1a : Équipes est une page de « Moi » (equipes-app-1, back-office-8) ; le retour « ‹ Moi » est une cible de 44 px
// au toucher (evenements-app-6 : zone élargie par `::after`, sans bouger le titre).
test.describe("Moi sur /equipes, marque « Équipes », retour à 44 px", () => {
  const EQUIPIER = { ...MEMBRE, uid: "u-noor", email: "noor@example.com", firstName: "Noor", lastName: "A.", planningName: "Noor A.", dansEquipes: ["da"] };
  const DOCS = { "equipes/da": { pole: "da", membres: [{ nom: "Noor A.", uid: "", mention: "", referent: false, essai: false, groupe: "" }], updatedAt: "2026-09-18T10:00:00Z", parUid: "", parNom: "" } };
  const lienMoi = (page: Page) =>
    page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Moi" }).filter({ visible: true }).first();
  const marque = (page: Page, info: { project: { name: string } }) =>
    info.project.name.startsWith("ordinateur") || info.project.name === "tablette-paysage"
      ? page.getByTestId("label-section")
      : header(page).locator(".brand-nom");

  for (const adresse of ["/equipes", "/equipes/da"]) {
    test(`${adresse} : « Moi » porte aria-current, la marque dit « Équipes » (jumeau de /taches)`, async ({ page }, info) => {
      await signInAs(page, EQUIPIER, DOCS, adresse);
      await expect(lienMoi(page)).toHaveAttribute("aria-current", "page");
      await expect(marque(page, info)).toContainText("Équipes");
    });
  }

  test("/taches garde « Moi » allumé et la marque « Tâches »", async ({ page }, info) => {
    await signInAs(page, EQUIPIER, DOCS, "/taches");
    await expect(lienMoi(page)).toHaveAttribute("aria-current", "page");
    await expect(marque(page, info)).toContainText("Tâches");
  });

  test("au toucher, 20 px au-dessus et au-dessous du texte du retour, le lien reste atteint ; la souris n'a pas de zone élargie", async ({ page }) => {
    await signInAs(page, EQUIPIER, DOCS, "/equipes");
    const retour = page.locator("header[data-entete-page]").getByRole("link", { name: "Moi" });
    await expect(retour).toBeVisible();
    const tactile = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    const b = (await retour.boundingBox())!;
    const atteint = (dy: number) =>
      page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href") ?? null, { x: b.x + b.width / 2, y: b.y + b.height / 2 + dy });
    const href = await retour.getAttribute("href");
    for (const dy of [-20, 20]) {
      if (tactile) expect(await atteint(dy), `zone de 44 px (${dy} px)`).toBe(href);
      else expect(await atteint(dy), `souris : pas de zone élargie (${dy} px)`).not.toBe(href);
    }
    // Rien ne bouge : le dessin du lien garde ses 20 px de haut.
    expect(b.height).toBeLessThan(26);
  });
});

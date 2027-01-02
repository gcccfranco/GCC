import { expect, test, type Page } from "@playwright/test";

// Le cadre des deux apps installées (docs/spec-corrections-app-installee.md, B8 et D3) : bande de l'heure, marge du bas,
// rotation. Ce que fait iOS a été relevé au simulateur le 17/12/2026 ; Chromium ne le fait pas, ces tests le rejouent.

// iPhone et iPad seulement : ces composants ne font rien ailleurs, et sur ordinateur la page des chants ne défile pas.
test.beforeEach(() => { test.skip(test.info().project.name.startsWith("ordinateur"), "app installée : téléphone et tablette"); });

const installee = (page: Page) => page.addInitScript(() => { Object.defineProperty(navigator, "standalone", { value: true }); });
const ouvrir = async (page: Page) => {
  await page.goto("/songs");
  await page.getByRole("searchbox").waitFor();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(3000);
};

test("bande de l'heure : absente d'un navigateur, remplacée par une neuve quand sa couleur change", async ({ page }) => {
  await ouvrir(page);
  const bande = page.locator("[data-bande-heure]");
  await expect(bande).toHaveCount(1);
  await expect(bande).toBeHidden();
  // Les règles d'iOS, posées à la main (globals.css les réserve à l'app installée).
  await page.addStyleTag({ content: "[data-bande-heure] { display: block !important; position: fixed; inset: 0 0 auto; height: 8px; background-color: inherit; transition: background-color 1ms; }" });
  await bande.evaluate((el) => { (window as unknown as { avant: Element }).avant = el; });
  await page.evaluate(() => { document.body.style.backgroundColor = "rgb(0, 0, 0)"; });
  await expect.poll(() => page.evaluate(() => document.querySelector("[data-bande-heure]") !== (window as unknown as { avant: Element }).avant)).toBe(true);
  await expect(bande).toHaveCount(1);
  expect(await bande.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(0, 0, 0)");
});

test("bande de l'heure sur iPad : sa couleur se fige au premier toucher, et se relit quand l'appareil passe en sombre", async ({ page }) => {
  await installee(page);
  await page.addInitScript(() => {
    Object.defineProperty(window.screen, "width", { get: () => 1032 });
    Object.defineProperty(window.screen, "height", { get: () => 1376 });
  });
  await page.emulateMedia({ colorScheme: "light" });
  await ouvrir(page);
  const couleur = () => page.locator("[data-bande-heure]").evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.addStyleTag({ content: "[data-bande-heure] { display: block !important; position: fixed; inset: 0 0 auto; height: 8px; background-color: inherit; transition: background-color 1ms; }" });
  await page.evaluate(() => { document.body.style.backgroundColor = "rgb(10, 20, 30)"; });
  await expect.poll(couleur).toBe("rgb(10, 20, 30)");
  await page.getByRole("searchbox").click();
  await page.evaluate(() => { document.body.style.backgroundColor = "rgb(200, 0, 0)"; });
  await page.waitForTimeout(300);
  expect(await couleur()).toBe("rgb(10, 20, 30)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(couleur).toBe("rgb(200, 0, 0)");
});

// Simulateur du 31/12/2026, n° 4 (docs/spec-corrections-simulateur-31-12.md) : figée une seule fois, elle restait libre
// après un passage clair/sombre, et la page suivante d'une autre couleur la remplaçait : la relecture que l'on veut éviter.
test("bande de l'heure sur iPad : après un passage en sombre elle se fige de nouveau ; l'aller-retour fait en arrière-plan ne la libère pas", async ({ page }) => {
  await installee(page);
  await ecran(page, 1032, 1376);
  await page.emulateMedia({ colorScheme: "light" });
  await ouvrir(page);
  await page.addStyleTag({ content: "[data-bande-heure] { display: block !important; position: fixed; inset: 0 0 auto; height: 8px; background-color: inherit; transition: background-color 1ms; }" });
  const couleur = () => page.locator("[data-bande-heure]").evaluate((el) => getComputedStyle(el).backgroundColor);
  const fond = (c: string) => page.evaluate((x) => { document.body.style.backgroundColor = x; }, c);
  const visible = (v: boolean) => page.evaluate((x) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (x ? "visible" : "hidden") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, v);
  const toucher = () => page.getByRole("searchbox").click();
  await fond("rgb(10, 20, 30)");
  await expect.poll(couleur).toBe("rgb(10, 20, 30)");
  await toucher();
  // L'écran d'accueil : iPadOS photographie l'app en sombre puis en clair.
  await visible(false);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await visible(true);
  await fond("rgb(200, 0, 0)");
  await page.waitForTimeout(300);
  expect(await couleur(), "toujours figée").toBe("rgb(10, 20, 30)");
  // Un vrai passage en sombre, vu au retour : relue, puis figée au toucher suivant.
  await visible(false);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(200);
  expect(await couleur()).toBe("rgb(10, 20, 30)");
  await visible(true);
  await expect.poll(couleur).toBe("rgb(200, 0, 0)");
  await toucher();
  await fond("rgb(0, 0, 200)");
  await page.waitForTimeout(300);
  expect(await couleur(), "figée de nouveau").toBe("rgb(200, 0, 0)");
});

// Vérification finale du 2/01/2027, n° 2 (docs/spec-corrections-verification-finale.md) : relevé à l'iPad simulé, 2 fois
// sur 2. En partant vers l'écran d'accueil, iPadOS passe la page en sombre pendant qu'elle se dit encore visible.
test("bande de l'heure sur iPad : passée en sombre en partant, avant de se dire cachée, elle reste figée ; un vrai changement la libère", async ({ page }) => {
  await installee(page);
  await ecran(page, 1032, 1376);
  await page.emulateMedia({ colorScheme: "light" });
  await ouvrir(page);
  await page.addStyleTag({ content: "[data-bande-heure] { display: block !important; position: fixed; inset: 0 0 auto; height: 8px; background-color: inherit; transition: background-color 1ms; }" });
  const fond = (c: string) => page.evaluate((x) => { document.body.style.backgroundColor = x; }, c);
  const couleur = () => page.locator("[data-bande-heure]").evaluate((el) => getComputedStyle(el).backgroundColor);
  const figee = () => page.locator("[data-bande-heure]").evaluate((el) => (el as HTMLElement).style.backgroundColor);
  const visible = (v: boolean) => page.evaluate((x) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (x ? "visible" : "hidden") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, v);
  await fond("rgb(10, 20, 30)");
  await expect.poll(couleur).toBe("rgb(10, 20, 30)");
  await page.getByRole("searchbox").click();
  const avant = await page.locator("[data-bande-heure]").elementHandle();
  for (const retour of ["avant", "après"]) {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(500);
    await visible(false);
    await page.waitForTimeout(300);
    // La page se dit visible avant ou après être repassée en clair.
    if (retour === "avant") await page.emulateMedia({ colorScheme: "light" });
    await visible(true);
    if (retour === "après") { await page.waitForTimeout(300); await page.emulateMedia({ colorScheme: "light" }); }
    await page.waitForTimeout(2_000);
    expect(await figee(), `repassée en clair ${retour} le retour`).toBe("rgb(10, 20, 30)");
  }
  expect(await avant!.evaluate((el) => el.isConnected), "jamais remplacée").toBe(true);
  // Un vrai changement de thème, l'app restant ouverte.
  await fond("rgb(200, 0, 0)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(couleur).toBe("rgb(200, 0, 0)");
});

// N° 5 (audit, n° 423) : le voile n'atteint pas la barre d'état ; elle prend la couleur de la bande, qui s'assombrit avec lui.
for (const appareil of ["iPhone", "iPad"] as const) {
  test(`voile d'une fenêtre, ${appareil} : ${appareil === "iPhone" ? "la bande de l'heure s'assombrit avec la page, et revient" : "la bande figée ne bouge pas (une relecture ramènerait le flou)"}`, async ({ page }) => {
    await installee(page);
    if (appareil === "iPhone") await ecran(page, 402, 874); else await ecran(page, 1032, 1376);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/accords?accord=Adim9"); // un accord sans doigté de guitare offre « Signaler »
    await page.addStyleTag({ content: "[data-bande-heure] { display: block !important; position: fixed; inset: 0 0 auto; height: 8px; background-color: inherit; transition: background-color 1ms; }" });
    // Les trois canaux, 0 à 255 (`color-mix` se rend en `color(srgb …)`).
    // En un seul passage : la bande est remplacée par une neuve quand sa couleur change.
    const lire = (sel: string) => page.evaluate((s) => {
      const c = getComputedStyle(document.querySelector(s)!).backgroundColor;
      const n = c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      return n.map((x) => Math.round(c.startsWith("color(") ? x * 255 : x));
    }, sel);
    const page0 = await lire("body");
    await expect.poll(() => lire("[data-bande-heure]")).toEqual(page0);
    // Ouverte sans toucher, comme la visite d'accueil : sur iPad la bande n'est pas encore figée.
    await page.getByRole("button", { name: /Signaler/ }).first().dispatchEvent("click");
    await expect(page.locator("[data-voile]")).toHaveCount(1);
    if (appareil === "iPad") { await page.waitForTimeout(300); await page.getByRole("dialog").click({ position: { x: 5, y: 5 } }); }
    const attendu = appareil === "iPhone" ? page0.map((x) => Math.round(x * 0.65)) : page0;
    await expect.poll(() => lire("[data-bande-heure]")).toEqual(attendu);
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-voile]")).toHaveCount(0);
    await expect.poll(() => lire("[data-bande-heure]")).toEqual(page0);
  });
}

// Flou d'iOS au retour d'une fenêtre ouverte par-dessus l'app (« Ouvrir GCC ») : relevé au simulateur le 18/12/2026, iPad
// seulement ; ce retour donne `pagehide` puis `pageshow` sans quitter la page, celui de l'écran d'accueil non.
const ecran = (page: Page, largeur: number, hauteur: number) => page.addInitScript(([l, h]) => {
  Object.defineProperty(window.screen, "width", { get: () => l });
  Object.defineProperty(window.screen, "height", { get: () => h });
}, [largeur, hauteur]);
const marquer = (page: Page) => page.evaluate(() => { (window as unknown as { marque?: number }).marque = 1; });
const marque = (page: Page) => page.evaluate(() => (window as unknown as { marque?: number }).marque ?? 0);
const retourFenetre = (page: Page) => page.evaluate(() => { window.dispatchEvent(new Event("pagehide")); window.dispatchEvent(new Event("pageshow")); }).catch(() => { /* la page se recharge sous l'appel */ });

test("iPad : au retour d'une fenêtre ouverte par-dessus l'app, la page se recharge ; pas au retour de l'écran d'accueil", async ({ page }) => {
  await installee(page);
  await ecran(page, 1032, 1376);
  await ouvrir(page);
  await marquer(page);
  await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("pageshow")); });
  await page.waitForTimeout(300);
  expect(await marque(page)).toBe(1);
  const rechargee = page.waitForEvent("load");
  await retourFenetre(page);
  await rechargee;
  await page.getByRole("searchbox").waitFor();
  expect(await marque(page)).toBe(0);
});

test("iPhone : au retour d'une fenêtre ouverte par-dessus l'app, la page reste (pas de flou à ôter)", async ({ page }) => {
  await installee(page);
  await ecran(page, 402, 874);
  await ouvrir(page);
  await marquer(page);
  await retourFenetre(page);
  await page.waitForTimeout(500);
  expect(await marque(page)).toBe(1);
});

test("marge du bas : iOS la rend à 0 au retour de Safari, l'app garde celle d'avant", async ({ page }) => {
  await installee(page);
  await ouvrir(page);
  const marge = () => page.evaluate(() => {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;height:var(--sab)";
    document.body.appendChild(d);
    const h = d.offsetHeight;
    d.remove();
    return h;
  });
  const poser = (px: number) => page.locator("[data-sonde-bas]").evaluate((el, h) => { (el as HTMLElement).style.height = `${h}px`; }, px);
  expect(await marge(), "rien de retenu : rien d'inventé").toBe(0);
  await poser(34);
  await expect.poll(() => page.evaluate(() => Object.values(sessionStorage).includes("34"))).toBe(true);
  await poser(0);
  await expect.poll(marge).toBe(34);
  await poser(34);
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--sab-retenue"))).toBe("");
});

test("GCC en fenêtre sur iPad : la page commence sous les pastilles d'iPadOS, pas en plein écran", async ({ page }) => {
  const v = page.viewportSize()!;
  const ecran = async (largeur: number, hauteur: number) => {
    await page.addInitScript(([w, h]) => {
      Object.defineProperty(window.screen, "width", { configurable: true, get: () => w });
      Object.defineProperty(window.screen, "height", { configurable: true, get: () => h });
    }, [largeur, hauteur]);
  };
  const haut = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sat").trim());
  await installee(page);
  await ecran(Math.max(v.width, v.height) + 300, Math.max(v.width, v.height) + 600);
  await ouvrir(page);
  await expect.poll(haut).toBe("60px");
  await ecran(v.width, v.height);
  await page.reload();
  await page.getByRole("searchbox").waitFor();
  expect(await haut()).not.toBe("60px");
});

test("rotation, feuille ouverte : la marge de défilement calculée en pleine rotation n'élargit pas la page (tactile)", async ({ page }) => {
  await ouvrir(page);
  test.skip(!(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)), "tactile seulement");
  await page.addStyleTag({ content: "body[data-scroll-locked] { overflow: hidden !important; margin-right: 472px !important; }" });
  await page.evaluate(() => document.body.setAttribute("data-scroll-locked", "1"));
  expect(await page.evaluate(() => [getComputedStyle(document.body).marginRight, document.body.clientWidth === document.documentElement.clientWidth])).toEqual(["0px", true]);
});

test("rotation : une page qui était en haut y revient, une page défilée ne bouge pas", async ({ page }) => {
  await installee(page);
  await ouvrir(page);
  const v = page.viewportSize()!;
  const tourner = async (glisse: number) => {
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });
    await page.evaluate((y) => window.scrollBy(0, y), glisse); // ce que fait iOS
  };
  await tourner(62);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(800);
  await page.setViewportSize(v);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(80);
});

// Repris de `main` le 31/12/2026 (e8a8e7d2) : après le clavier, iOS laisse parfois les barres fixes décalées ; un défilement
// d'un pixel, aussitôt défait, les remet. Chromium ne décale rien : `offsetTop` est posé à la main.
for (const [decalage, attendu] of [[80, 2], [0, 0]] as const) {
  test(`barre du bas, clavier refermé, écran décalé de ${decalage} px : ${attendu ? "remise en place, page au même endroit" : "rien ne bouge"}`, async ({ page }) => {
    await page.addInitScript((haut) => {
      const media = window.matchMedia.bind(window);
      window.matchMedia = (q: string) => (q === "(display-mode: standalone)" ? media("all") : media(q));
      Object.defineProperty(VisualViewport.prototype, "offsetTop", { get: () => haut });
    }, decalage);
    await ouvrir(page);
    await expect(page.getByTestId("barre-du-bas")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 200));
    await page.waitForTimeout(700); // les évènements de l'ouverture sont passés
    await page.evaluate(() => {
      const w = window as unknown as { gestes: number[] };
      w.gestes = [];
      const vrai = window.scrollTo.bind(window) as (x: number, y: number) => void;
      window.scrollTo = ((x: number, y: number) => { w.gestes.push(y); vrai(x, y); }) as typeof window.scrollTo;
      document.dispatchEvent(new FocusEvent("focusout"));
    });
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => (window as unknown as { gestes: number[] }).gestes)).toEqual(attendu ? [201, 200] : []);
    expect(await page.evaluate(() => window.scrollY)).toBe(200);
  });
}

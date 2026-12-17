import { expect, test, type Page } from "@playwright/test";

const phone = {
  viewport: { width: 390, height: 664 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};

const index = (page: Page) => page.getByRole("navigation", { name: /index/i });

async function openSongs(page: Page) {
  await page.goto("/songs");
  await page.getByRole("searchbox").waitFor();
  await expect(index(page)).toBeVisible();
}

test.describe("index A–Z sur téléphone", () => {
  test.use(phone);

  test("la recherche n'est pas recouverte par l'index", async ({ page }) => {
    await openSongs(page);
    const search = await page.getByRole("searchbox").boundingBox();
    const idx = await index(page).boundingBox();
    expect(search!.x + search!.width).toBeLessThanOrEqual(idx!.x);
  });

  test("glisser le doigt sur l'index fait défiler la liste en continu", async ({ page }) => {
    await openSongs(page);
    const letters = index(page).getByRole("button");
    const a = await letters.filter({ hasText: /^A$/ }).boundingBox();
    const j = await letters.filter({ hasText: /^J$/ }).boundingBox();
    const cx = a!.x + a!.width / 2;

    // Référence : là où un tap sur « J » amène la liste (comportement existant).
    await letters.filter({ hasText: /^J$/ }).click();
    const scrollJ = await page.evaluate(() => window.scrollY);
    expect(scrollJ).toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);

    // Vrais événements tactiles : `page.mouse` ne reproduit pas le défilement
    // de page qu'un doigt déclenche.
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: cx, y }],
      });

    const ay = a!.y + a!.height / 2;
    const jy = j!.y + j!.height / 2;
    await touch("touchStart", ay);
    const steps = 12;
    let midway = 0;
    for (let i = 1; i <= steps; i++) {
      await touch("touchMove", ay + ((jy - ay) * i) / steps);
      if (i === steps / 2) midway = await page.evaluate(() => window.scrollY);
    }
    // Doigt toujours posé : la liste doit déjà être sur la lettre J.
    await page.waitForTimeout(100);
    const scrolled = await page.evaluate(() => window.scrollY);
    await touch("touchEnd", jy);

    expect(midway, "la liste bouge pendant le geste, pas seulement à la fin").toBeGreaterThan(0);
    expect(midway).toBeLessThan(scrollJ);
    expect(Math.abs(scrolled - scrollJ), "doigt sur J : même endroit qu'un tap sur J").toBeLessThanOrEqual(2);
  });
});

test.describe("index A–Z sur ordinateur", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("la recherche et les cartes sont alignées, l'index est à côté de la liste", async ({ page }) => {
    await openSongs(page);
    const search = (await page.getByRole("searchbox").boundingBox())!;
    const card = (await page.locator('li[id^="song-li-"]').first().boundingBox())!;
    const idx = (await index(page).boundingBox())!;
    expect(Math.round(search.x + search.width)).toBe(Math.round(card.x + card.width));
    expect(idx.x - (card.x + card.width), "l'index reste près de la liste qu'il pilote").toBeLessThanOrEqual(24);
    expect(idx.x).toBeGreaterThanOrEqual(card.x + card.width);
  });
});

// V1 (07/11/2026, index qui partait de la première ligne de la liste) remplacée le 16/11/2026 par un index
// de taille et de place fixes : testé dans tests/agencement-v18-chants.spec.ts, sur les cinq projets.

test.describe("index A–Z en bas de liste", () => {
  test.use(phone);

  test("toutes les lettres restent à l'écran en bas de la liste", async ({ page }) => {
    await openSongs(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    const letters = index(page).getByRole("button");
    await expect(letters.first()).toBeInViewport({ ratio: 1 });
    await expect(letters.last()).toBeInViewport({ ratio: 1 });
  });
});

test.describe("index A–Z : finitions (lot T0)", () => {
  test.use(phone);

  async function touchTools(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    return (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
  }

  test("pendant le geste, la lettre sous le doigt s'affiche dans un encart, et la barre du haut reste en place", async ({ page }) => {
    await openSongs(page);
    const letters = index(page).getByRole("button");
    const a = (await letters.filter({ hasText: /^A$/ }).boundingBox())!;
    const m = (await letters.filter({ hasText: /^M$/ }).boundingBox())!;
    const cx = a.x + a.width / 2;
    const ay = a.y + a.height / 2;
    const my = m.y + m.height / 2;
    const touch = await touchTools(page);
    const encart = page.getByTestId("index-letter");

    await touch("touchStart", cx, ay);
    for (let i = 1; i <= 8; i++) await touch("touchMove", cx, ay + ((my - ay) * i) / 8);
    await page.waitForTimeout(120);

    await expect(encart, "l'encart montre la lettre courante").toHaveText("M");
    const headerTop = await page.locator("header.barre-haut").evaluate((h) => h.getBoundingClientRect().top);
    expect(headerTop, "la barre du haut ne s'est pas cachée pendant le geste").toBe(0);

    await touch("touchEnd", cx, my);
    await expect(encart, "l'encart disparaît au relâcher").toBeHidden();
  });

  // D2 (docs/spec-corrections-app-installee.md, famille 10) : après un saut, Safari donne aux évènements pointer un
  // `clientY` décalé de la hauteur du saut (relevé au simulateur : −16 782 pour un doigt à 367) ; l'index filait à Z ou à A.
  test("lâché en mouvement, l'index reste à la lettre du doigt, même si le navigateur donne une place fausse aux évènements pointer", async ({ page }) => {
    await openSongs(page);
    await page.evaluate(() => {
      const juste = Object.getOwnPropertyDescriptor(MouseEvent.prototype, "clientY")!;
      Object.defineProperty(MouseEvent.prototype, "clientY", { configurable: true, get(this: MouseEvent) { return juste.get!.call(this) + (this.type === "pointermove" ? 16_000 : 0); } });
    });
    const letters = index(page).getByRole("button");
    const a = (await letters.filter({ hasText: /^A$/ }).boundingBox())!;
    const l = (await letters.filter({ hasText: /^L$/ }).boundingBox())!;
    const cx = a.x + a.width / 2, ay = a.y + a.height / 2, ly = l.y + l.height / 2;
    const touch = await touchTools(page);
    await touch("touchStart", cx, ay);
    for (let i = 1; i <= 5; i++) await touch("touchMove", cx, ay + ((ly - ay) * i) / 5);
    await expect(page.getByTestId("index-letter")).toHaveText("L");
    await touch("touchEnd", cx, ly);
    await page.waitForTimeout(400);
    const premier = await page.evaluate(() => {
      const bas = document.querySelector("header")!.getBoundingClientRect().bottom;
      return [...document.querySelectorAll('li[id^="song-li-"]')].find((li) => li.getBoundingClientRect().top >= bas - 1)!.id.replace("song-li-", "");
    });
    expect(premier.charAt(0).toUpperCase()).toBe("L");
  });

  test("après un tap sur une lettre, son premier chant est visible juste sous la barre du haut", async ({ page }) => {
    await openSongs(page);
    await index(page).getByRole("button").filter({ hasText: /^J$/ }).click();
    await page.waitForTimeout(400);
    const measured = await page.evaluate(() => {
      const header = document.querySelector("header")!.getBoundingClientRect();
      // Le premier chant entièrement sous la barre (les lignes sont serrées :
      // le chant précédent peut encore dépasser en haut).
      const first = [...document.querySelectorAll('li[id^="song-li-"]')]
        .map((li) => ({ top: li.getBoundingClientRect().top, title: li.id.replace("song-li-", "") }))
        .filter((l) => l.top >= header.bottom - 1)
        .sort((a, b) => a.top - b.top)[0];
      return { headerTop: header.top, headerBottom: header.bottom, firstTop: first.top, title: first.title };
    });
    expect(measured.headerTop, "la barre du haut est visible").toBe(0);
    expect(measured.title.charAt(0).toUpperCase(), "c'est bien un chant en J qui arrive sous la barre").toBe("J");
    expect(measured.firstTop - measured.headerBottom, "sans grand vide entre la barre et le chant").toBeLessThanOrEqual(24);
  });
});

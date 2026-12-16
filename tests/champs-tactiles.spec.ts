import { expect, test, type Page } from "@playwright/test";

// C1 (docs/spec-corrections-app-installee.md, B1) : sur iPhone, toucher un champ dont le texte fait moins de 16 px
// agrandit toute la page, qui le reste. Sur écran tactile, tout champ de saisie (input, textarea, select) fait 16 px
// au moins ; à la souris, les tailles ne changent pas. Aucun compte, rien ne sort sur le réseau.

async function sansReseau(page: Page) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.route(/firestore\.googleapis\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
}

/** Taille de texte calculée de chaque champ de saisie visible de la page. */
const tailles = (page: Page) => page.evaluate(() => {
  const HORS = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "file", "color", "image", "hidden"]);
  return [...document.querySelectorAll<HTMLElement>("input, textarea, select")]
    .filter((c) => !(c instanceof HTMLInputElement && HORS.has(c.type)) && c.getClientRects().length > 0)
    .map((c) => ({ champ: `${c.tagName.toLowerCase()}#${c.id || c.getAttribute("name") || c.getAttribute("type") || ""}`, px: parseFloat(getComputedStyle(c).fontSize) }));
});

for (const chemin of ["/login", "/signup", "/songs"]) {
  test(`${chemin} : au tactile, chaque champ fait 16 px au moins ; à la souris, rien ne change`, async ({ page }) => {
    await sansReseau(page);
    await page.goto(chemin);
    await expect(page.locator("input:visible").first()).toBeVisible({ timeout: 30_000 });
    const tactile = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    const lues = await tailles(page);
    expect(lues.length).toBeGreaterThan(0);
    if (tactile) {
      expect(lues.filter((c) => c.px < 16), "champs sous 16 px au tactile").toEqual([]);
    } else if (chemin === "/login") {
      // Ordinateur : le champ garde la taille de `Input` (`md:text-sm`, 13 px).
      expect(lues.find((c) => c.champ === "input#login-email")?.px).toBe(13);
    }
  });
}

test("les deux appareils tactiles du projet sont bien vus comme tactiles (sinon le test ci-dessus ne prouve rien)", async ({ page }, info) => {
  await sansReseau(page);
  await page.goto("/login");
  const tactile = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  expect(tactile).toBe(info.project.name !== "ordinateur" && info.project.name !== "ordinateur-1440");
});

test("un textarea et un select bruts suivent la même règle", async ({ page }) => {
  await sansReseau(page);
  await page.goto("/login");
  await expect(page.locator("#login-email")).toBeVisible({ timeout: 30_000 });
  const lues = await page.evaluate(() => {
    const hote = document.createElement("div");
    hote.innerHTML = '<textarea class="text-sm"></textarea><select class="text-xs"><option>a</option></select><div style="font-size:30px"><input type="text"></div>';
    document.body.append(hote);
    const px = [...hote.querySelectorAll<HTMLElement>("textarea, select, input")].map((c) => parseFloat(getComputedStyle(c).fontSize));
    hote.remove();
    return { px, tactile: matchMedia("(pointer: coarse)").matches };
  });
  // Un champ placé dans un texte plus grand garde cette taille.
  expect(lues.px).toEqual(lues.tactile ? [16, 16, 30] : [13, 12, 30]);
});

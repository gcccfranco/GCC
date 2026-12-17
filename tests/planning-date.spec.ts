import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// C9 (docs/spec-corrections-app-installee.md, B5), Navigation 2.0 éteinte (l'état par défaut) : le Planning s'ouvre sur
// le prochain dimanche, et `?date=` sur la date demandée. L'interrupteur allumé est couvert par
// `navigation-2-planning.spec.ts`. Sheets simulés, noms inventés.

const SERVITEUR: FakeProfile = { uid: "u-solene", email: "solene.test@example.com", firstName: "Solène", lastName: "A.", planningName: "Solène A." };
const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const DIMANCHES_T4 = ["4/10", "11/10", "18/10", "25/10", "1/11", "8/11", "15/11", "22/11", "29/11", "6/12", "13/12", "20/12", "27/12"];
const TRIMESTRE = csv(DIMANCHES_T4.map((d) => [d, "Odile T.", "Basile N.", "", "Ilian M.", "Ilian M.", "Ysé D.", "Corentin H.", "Maëlys C.", "Ambroise L.", ""]));
const ligne = (page: Page, iso: string) => page.locator(`[data-grille="culte"] [data-ligne-date="${iso}"], [data-grille="culte"] [data-date-carte="${iso}"]`).filter({ visible: true });

async function ouvrir(page: Page, chemin: string) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) =>
    route.fulfill({ status: 200, contentType: "text/csv", body: new URL(route.request().url()).searchParams.get("sheet") === "Franco_Louange" ? TRIMESTRE : "" }));
  await page.clock.setFixedTime(new Date("2026-12-16T10:00:00"));
  await signInAs(page, SERVITEUR, {}, chemin);
}
/** À l'écran en hauteur (en largeur, la grille défile de côté sur un écran étroit). */
async function aLEcran(page: Page, iso: string) {
  await expect.poll(async () => {
    const b = await ligne(page, iso).boundingBox();
    return !!b && b.y >= 0 && b.y + b.height <= page.viewportSize()!.height;
  }, { timeout: 30_000 }).toBe(true);
}

test("le Planning s'ouvre sur le prochain dimanche (20/12 un 16 décembre)", async ({ page }) => {
  await ouvrir(page, "/planning/culte");
  await expect(ligne(page, "2026-12-20")).toHaveAttribute("data-placee", "", { timeout: 30_000 });
  await aLEcran(page, "2026-12-20");
});

test("?date= : le Planning s'ouvre sur la date demandée", async ({ page }) => {
  await ouvrir(page, "/planning/culte?date=2026-11-08");
  await expect(ligne(page, "2026-11-08")).toHaveAttribute("data-placee", "", { timeout: 30_000 });
  await aLEcran(page, "2026-11-08");
});

test("en 中文, les dates du Planning s'écrivent « 12月20日 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrir(page, "/planning/culte");
  await expect(ligne(page, "2026-12-20")).toContainText("12月20日", { timeout: 30_000 });
  await expect(ligne(page, "2026-12-20")).not.toContainText("20/12");
});

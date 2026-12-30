import { expect, test } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Audit du 30/12/2026, lot 5 (docs/spec-corrections-audit-lot-5.md), n° 82 : le Google Sheet ne répond pas et rien n'est
// en mémoire ; la page montrait ses données de secours (ou rien) sans le dire. Personne fictive.
const MEMBRE: FakeProfile = { uid: "u-lot5-planning", email: "lot5.planning@example.com", firstName: "Isaure", lastName: "K.", planningName: "Isaure K." };

for (const [nom, adresse] of [
  ["Groupes", "/planning/groupes"], ["EDD", "/planning/edd"], ["Campus", "/planning/campus"],
  ["l'accueil", "/accueil"],
] as const) {
  test.describe(nom, () => {
  if (adresse === "/accueil") test.use({ baseURL: BASE_URL_NAV2 });
  test(`Sheet en panne : ${nom} le dit ; Sheet lu : pas de bandeau`, async ({ page }) => {
    let panne = true;
    await page.context().route(/docs\.google\.com\/spreadsheets/, (r) => (panne ? r.abort() : r.fulfill({ status: 200, contentType: "text/csv", body: "" })));
    await signInAs(page, MEMBRE, {}, adresse);
    await expect(page.getByTestId("planning-stale")).toContainText("Planning en ligne inaccessible", { timeout: 20_000 });
    panne = false;
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByTestId("planning-stale")).toHaveCount(0);
  });
  });
}

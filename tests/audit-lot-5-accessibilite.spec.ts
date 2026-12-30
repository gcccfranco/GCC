import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { montrerIlots, ouvrirApp } from "./helpers/musiciens";
import { serviceButtonFill } from "../src/lib/serviceButton";
import { categoryColor } from "../src/lib/serviceColors";

// Audit du 30/12/2026, lot 5, accessibilité (docs/spec-corrections-audit-lot-5.md) : le focus des feuilles et des
// panneaux, les noms des boutons et des champs, le clavier, les contrastes. Noms inventés.

const MOI: FakeProfile = { uid: "uid-acces", email: "acces@example.com", firstName: "Maëlys", lastName: "T.", planningName: "Maëlys T.", ...musicien("piano") };
const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const focusDans = (page: Page, sel: string) => page.evaluate((s) => !!document.querySelector(s)?.contains(document.activeElement), sel);

test.describe("Navigation 2.0", () => {
  test.use({ baseURL: BASE_URL_NAV2 });

  test("12 : au clavier, le focus entre dans la feuille de « Ce dimanche », y reste, et revient à la ligne", async ({ page }) => {
    await page.context().route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet") ?? "";
      return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? csv([["13/12", "Odile T.", "Basile N.", "", "Maëlys T.", "Ilian M.", "", "Corentin H.", "", "", ""]]) : "" });
    });
    await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
    await signInAs(page, MOI, {}, "/accueil");
    const ligne = page.locator('[data-testid="ligne-dimanche"][data-cle="culte"]');
    await ligne.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("feuille-ligne")).toBeVisible();
    const dansLaFeuille = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    await expect.poll(dansLaFeuille).toBe(true);
    for (let k = 0; k < 6; k++) { await page.keyboard.press("Tab"); expect(await dansLaFeuille()).toBe(true); }
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("feuille-ligne")).toHaveCount(0);
    await expect(ligne).toBeFocused();
  });
});

test("13 : « Ordre de mes sections » se réordonne au clavier, boutons nommés ; Échap repose la ligne sans fermer la feuille", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("perf-retouche-aide-vue", "1"));
  await ouvrirApp(page, MOI, {}, "/musiciens/chants/abba-pere");
  await expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="menuChant"]').click();
  await page.locator('[data-popover-ilot="menu-chant"] [data-entree="maVersion"]').click();
  const feuille = page.getByRole("dialog", { name: "Sections" });
  const noms = () => feuille.locator("[data-nom-section]").allTextContents();
  await expect(feuille).toBeVisible();
  const avant = await noms();
  const poignee = feuille.getByRole("button", { name: `Réordonner : ${avant[0]}`, exact: true }).first();
  await expect(feuille.getByRole("button", { name: `Retirer : ${avant[1]}`, exact: true }).first()).toBeVisible();
  await poignee.focus();
  await page.keyboard.press("Space");
  await expect(poignee).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(poignee).not.toHaveAttribute("aria-pressed", "true");
  await expect(feuille).toBeVisible();
  await page.keyboard.press("Space");
  await expect(poignee).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await expect.poll(noms).toEqual([avant[1], avant[0], ...avant.slice(2)]);
});

test("101 : Options et panneau en tiroir de GCC Louange, le focus y entre, y tourne et en revient", async ({ page }) => {
  await ouvrirApp(page, MOI, {}, "/musiciens/chants/abba-pere");
  await expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
  await montrerIlots(page);
  const options = page.locator('[data-ilot-bouton="options"]');
  await options.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-options-affichage]")).toBeVisible();
  await expect.poll(() => focusDans(page, "[data-options-affichage]")).toBe(true);
  await page.keyboard.press("Shift+Tab");
  expect(await focusDans(page, "[data-options-affichage]")).toBe(true);
  await page.keyboard.press("Tab");
  expect(await focusDans(page, "[data-options-affichage]")).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-options-affichage]")).toHaveCount(0);
  await expect(options).toBeFocused();
});

test("99 : la visite retient le focus d'une étape à l'autre, Échap et les flèches répondent encore", async ({ page }) => {
  await signInAs(page, { ...MOI, accueil: true }, {}, "/moi");
  const visite = page.getByRole("dialog", { name: "Bienvenue dans GCC" });
  await expect(visite).toBeVisible();
  await expect(visite.getByRole("status").first()).toContainText("Étape 1 sur");
  await visite.getByRole("button", { name: "Suivant" }).click();
  await visite.getByRole("button", { name: "Retour" }).focus();
  await page.keyboard.press("Enter");
  await expect(visite.getByRole("status").first()).toContainText("Étape 1 sur");
  await expect(visite).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(visite.getByRole("status").first()).toContainText("Étape 2 sur");
  for (let k = 0; k < 8; k++) { await page.keyboard.press("Tab"); expect(await visite.evaluate((d) => d.contains(document.activeElement))).toBe(true); }
  await page.keyboard.press("Escape");
  await expect(visite).toHaveCount(0);
});

test("100 : « Signaler », les champs portent leur nom", async ({ page }) => {
  await signInAs(page, MOI, {}, "/accords?accord=Adim9"); // un accord sans doigté de guitare offre « Signaler »
  await expect(page.getByRole("radio", { name: "Piano" })).toBeChecked(); // le profil lu, l'instrument ne change plus tout seul
  await page.getByRole("radio", { name: "Guitare" }).click();
  await page.getByRole("button", { name: /Signaler/ }).first().click();
  const fenetre = page.getByRole("dialog", { name: /Signaler/ });
  await expect(fenetre.getByLabel("Résumé")).toBeVisible();
  await expect(fenetre.getByLabel(/^Détails/)).toBeVisible();
});

test("102 : le rouge se lit sur sa propre teinte, et le blanc sur la couleur de chaque service", () => {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (r: number[]) => 0.2126 * lin(r[0]) + 0.7152 * lin(r[1]) + 0.0722 * lin(r[2]);
  const contraste = (a: number[], b: number[]) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
  const hsl = (h: number, s: number, l: number) => [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
  const [, h, s, l] = readFileSync("src/app/globals.css", "utf8").match(/--destructive: (\d+) (\d+)% (\d+)%/)!.map(Number);
  const rouge = hsl(h, s / 100, l / 100);
  expect(contraste(rouge, rouge.map((c) => c * 0.1 + 0.9))).toBeGreaterThanOrEqual(4.5);
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  for (const c of ["#c87941", "#a87b0f", categoryColor("Culte Francophone")]) expect(contraste(hex(serviceButtonFill(c)), [1, 1, 1]), c).toBeGreaterThanOrEqual(4.5);
});

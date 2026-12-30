import { expect, test } from "@playwright/test";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 4, n° 123 (docs/spec-corrections-audit-lot-4.md) : une idée écartée quitte aussi « Ici »,
// sans recharger l'app. Base simulée, nom fictif.

const MEMBRE: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V.", ...musicien("piano") };

test("123 · une idée écartée depuis « Ici » n'y revient pas à l'accord touché ensuite", async ({ page }) => {
  await page.addInitScript((uid) => {
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem("jianpu-sheet-pref", "never");
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem(`perf-idees-harmonie-${uid}`, "1");
  }, MEMBRE.uid);
  const db = await ouvrirApp(page, MEMBRE, { "setlists/setlist-ici": {
    title: "Culte d'Ici", leader: "Présidence", category: "Culte Francophone", date: "2099-10-11", language: "fr", notes: "", ownerId: "uid-owner", isPrivate: false,
    items: [{ songSlug: "a-jamais-tu-es-saint", position: 1, keyOverride: "C#", showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }],
  } }, "/musiciens/setlists/setlist-ici?chant=1");
  const accord = onStage(page, '[data-section-uids~="chorus-4-3"] [data-accord-touchable="G#"]').first();
  const trouver = async () => { for (let n = 0; n < 12 && !(await accord.isVisible()); n++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(400); } };
  const ici = page.locator("[data-ici]");
  await trouver();
  await accord.click();
  await expect(ici).toBeVisible();
  const nom = (await ici.locator("span").last().innerText()).trim();
  await ici.click();
  const volet = page.locator("[data-idees-harmonie]");
  const carte = volet.locator("[data-suggestion]").filter({ hasText: nom }).first();
  await carte.getByRole("button", { name: "Ne marche pas sur ce chant" }).click();
  await expect.poll(() => db.writes.filter((w) => w.path.startsWith("harmonie/")).length).toBeGreaterThan(0);
  await expect(volet.locator("[data-suggestion]").filter({ hasText: nom })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(volet).toHaveCount(0);
  await trouver();
  await accord.click();
  await expect(page.locator("[data-accord-nom]").first()).toBeVisible();
  await page.waitForTimeout(500); // le temps d'une relecture : la ligne arrive après le panneau
  await expect(ici.filter({ hasText: nom })).toHaveCount(0);
});

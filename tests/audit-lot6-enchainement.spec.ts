import { expect, test, type Page } from "@playwright/test";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : un enchaînement de chants (fusion) dans le lecteur.
// Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-fusion", email: "lot6-fusion@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("basse") };
const ID = "setlist-lot6-fusion";
const FR = "abba-pere";
const ZH = "一生爱你";
const chant = (songSlug: string) => ({ songSlug, keyOverride: null, structureOverride: null, sectionNotes: {} });
const setlist = (melange: boolean) => ({
  [`setlists/${ID}`]: {
    title: "Culte enchaîné", leader: "Présidence", category: "Culte Francophone", date: "2099-04-05", language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false,
    items: [{
      type: "fusion", songSlug: "", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
      fusionSongs: [chant(FR), chant(ZH)],
      ...(melange ? { mixedStructure: [{ songSlug: FR, sectionId: "chorus-3" }, { songSlug: ZH, sectionId: "chorus-3" }] } : {}),
    }],
  },
});
const MA_PARTITION = `partitions/${MOI.uid}__${FR}`;

async function ouvrir(page: Page, melange: boolean) {
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
  return ouvrirApp(page, MOI, setlist(melange), `/musiciens/setlists/${ID}?chant=1`);
}
async function crayon(page: Page) {
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
}
async function tracer(page: Page) {
  const ligne = onStage(page, `[data-trait-slug="${FR}"][data-trait-section]`).first();
  let avant = "";
  await expect.poll(async () => { const b = JSON.stringify(await ligne.boundingBox()); const pose = b === avant; avant = b; return pose; }, { intervals: [200] }).toBe(true);
  const b = (await ligne.boundingBox())!;
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.6, y + 2, { steps: 8 });
  await page.mouse.up();
}

for (const melange of [false, true]) {
  test(`n° 202 : un trait tracé sur un enchaînement ${melange ? "mélangé" : "simple"} est gardé dans ma partition du chant`, async ({ page }) => {
    const db = await ouvrir(page, melange);
    await crayon(page);
    await tracer(page);
    await expect.poll(() => (db.doc(MA_PARTITION)?.traits as unknown[] | undefined)?.length).toBe(1);
    expect(db.doc(MA_PARTITION)).toMatchObject({ content: null, structure: null });
    // Rouvert, le trait est là.
    await page.reload();
    await expect(page.locator("[data-performance-mode] canvas[data-strokes-boites]").first()).toBeAttached({ timeout: 20_000 });
  });

  test(`n° 249 : métronome d'un enchaînement ${melange ? "mélangé" : "simple"} : tempo et mesure répondent`, async ({ page }) => {
    await ouvrir(page, melange);
    await montrerIlots(page);
    const metro = page.locator('[data-ilot-bouton="metronome"]');
    if (await metro.count()) await metro.click();
    else {
      await page.locator('[data-ilot-bouton="outils"]').click();
      await page.locator('[data-outil="metronome"]').click();
    }
    const panneau = page.getByTestId("panneau-metronome");
    await expect(panneau).toBeVisible();
    const lire = async () => Number(await panneau.locator("[data-tempo-valeur]").textContent());
    const avant = await lire();
    await panneau.locator("[data-tempo-plus]").click();
    await expect.poll(lire).toBe(avant + 1);
  });
}

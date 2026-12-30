import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PartitionDeChant } from "../src/lib/firebase/partitions";
import { rebaser } from "../src/lib/partition/rebaser";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : ma partition, écrite par plusieurs appareils.
// Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-partition", email: "lot6-partition@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("basse") };
const ABBA = readFileSync(path.resolve(__dirname, "..", "content", "songs", "abba-pere.cho"), "utf8");
const DOC = `partitions/${MOI.uid}__abba-pere`;
const PARTITIONS = /firestore\.googleapis\.com.*partitions\/[^/]*__abba-pere/;
const TRAIT = (y: number) => ({ ancre: { section: "verse-1", ligne: 0, car: 0 }, outil: "pen", couleur: "#d32f2f", epaisseur: 0.1, points: [0, y, 2, y] });
const partition = (o: Record<string, unknown> = {}) => ({ ownerUid: MOI.uid, ownerName: "Odile V.", base: ABBA, content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-01-01T10:00:00Z"), ...o });
const feuille = (page: Page) => page.locator("[data-vaul-drawer][role=dialog]");
const lu = (page: Page, mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot });

async function ouvrir(page: Page, docs: Record<string, Record<string, unknown>> = {}) {
  await page.addInitScript(() => { localStorage.setItem("jianpu-sheet-pref", "never"); localStorage.setItem("perf-retouche-aide-vue", "1"); });
  const db = await ouvrirApp(page, MOI, docs, "/musiciens/chants/abba-pere");
  await expect(lu(page, "sur la").first()).toBeVisible({ timeout: 20_000 });
  return db;
}
async function crayon(page: Page) {
  if (await page.locator("[data-crayon-barre]").count()) return;
  await montrerIlots(page);
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
}
async function changer(page: Page, de: string, vers: string) {
  await crayon(page);
  const paroles = page.locator('[data-outil-retouche="paroles"]');
  if (!(await paroles.count())) await page.locator("[data-retouche-bascule] button").click();
  await paroles.click();
  await onStage(page, "[data-ligne-crayon]").filter({ hasText: de }).first().click();
  const champ = feuille(page).locator("textarea");
  await champ.fill((await champ.inputValue()).replace(de, vers));
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Valider", exact: true }).click();
}
/** Un trait du Crayon sur la ligne qui porte `mot`, à 30 % de sa largeur, loin des repères de section. */
async function tracer(page: Page, mot: string) {
  await crayon(page);
  await expect(page.locator("[data-performance-mode] canvas.touch-none")).toBeVisible();
  const ligne = onStage(page, "[data-trait-section]").filter({ hasText: mot }).first();
  // La page se pose après l'ouverture du Crayon (marges, barre) : on attend deux mesures égales.
  let avant = "";
  await expect.poll(async () => { const b = JSON.stringify(await ligne.boundingBox()); const pose = b === avant; avant = b; return pose; }, { intervals: [200] }).toBe(true);
  const b = (await ligne.boundingBox())!;
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.45, y + 2, { steps: 5 });
  await page.mouse.move(b.x + b.width * 0.6, y, { steps: 5 });
  await page.mouse.up();
}
const COUPURE = (route: Route) => route.abort();

test("n° 203 : une retouche faite hors ligne se pose sur la version plus récente d'un autre appareil, sans l'écraser", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  await page.route(PARTITIONS, COUPURE);
  await changer(page, "planait", "flottait");
  await expect(lu(page, "flottait")).toHaveCount(1);
  // Le soir, sur la tablette : une autre ligne, un trait, un partage.
  db.set(DOC, partition({ content: ABBA.replace("formes", "modèles"), traits: [TRAIT(0.5)], sharedWith: ["uid-ami"], updatedAt: new Date(Date.now() + 3_600_000) }));
  await page.unroute(PARTITIONS, COUPURE);
  await page.reload();
  await expect.poll(() => String(db.doc(DOC)!.content), { timeout: 20_000 }).toContain("flottait");
  expect(String(db.doc(DOC)!.content)).toContain("modèles");
  expect(db.doc(DOC)).toMatchObject({ sharedWith: ["uid-ami"] });
  expect(db.doc(DOC)!.traits).toHaveLength(1);
});

test("n° 204 : un trait tracé sur une page restée ouverte garde la retouche, le partage et les traits d'un autre appareil", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  db.set(DOC, partition({ content: ABBA.replace("planait", "flottait"), traits: [TRAIT(0.5)], sharedWith: ["uid-ami"], updatedAt: new Date() }));
  await tracer(page, "sur la");
  await expect.poll(() => (db.doc(DOC)!.traits as unknown[]).length).toBe(2);
  expect(String(db.doc(DOC)!.content)).toContain("flottait");
  expect(db.doc(DOC)).toMatchObject({ sharedWith: ["uid-ami"] });
  // Et la page montre ce que l'autre appareil a changé.
  await expect(lu(page, "flottait")).toHaveCount(1);
});

test("n° 204, relecture : le deuxième trait et « Annuler » gardent aussi le trait de l'autre appareil", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  const autre = TRAIT(0.5);
  db.set(DOC, partition({ traits: [autre], updatedAt: new Date() }));
  const ecrits = () => db.doc(DOC)!.traits as unknown[];
  await tracer(page, "sur la");
  await expect.poll(() => ecrits().length).toBe(2);
  await tracer(page, "planait");
  await expect.poll(() => ecrits().length).toBe(3);
  expect(ecrits()).toContainEqual(autre);
  // Deux « Annuler » : mes deux traits partent, pas le sien.
  const annuler = page.locator("[data-crayon-barre]").getByRole("button", { name: "Annuler", exact: true }).first();
  await annuler.click();
  await annuler.click();
  await expect.poll(() => ecrits().length).toBe(1);
  expect(ecrits()).toEqual([autre]);
  await expect(annuler).toBeDisabled();
});

test("n° 203, relecture : une retouche rejouée garde l'heure où elle a été faite", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  // Le document daté de l'envoi battrait une retouche faite entre-temps sur un autre appareil, rejouée après.
  await page.route(PARTITIONS, COUPURE);
  await changer(page, "planait", "flottait");
  await expect(lu(page, "flottait")).toHaveCount(1);
  const changee = Date.now();
  await page.waitForTimeout(1_500);
  await page.unroute(PARTITIONS, COUPURE);
  await page.reload();
  await expect.poll(() => String(db.doc(DOC)!.content), { timeout: 20_000 }).toContain("flottait");
  const date = new Date(db.doc(DOC)!.updatedAt as string).getTime();
  expect(date, "le document porte l'heure de la retouche, pas celle de l'envoi").toBeLessThanOrEqual(changee);
});

test("n° 203 et 204 : le document change encore entre la relecture et l'écriture : rien n'est écrasé", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  let fait = false;
  await page.route(PARTITIONS, async (route) => {
    if (route.request().method() === "PATCH" && !fait) {
      fait = true;
      db.set(DOC, partition({ content: ABBA.replace("planait", "flottait"), updatedAt: new Date() }));
    }
    await route.fallback();
  });
  await tracer(page, "sur la");
  await expect.poll(() => (db.doc(DOC)!.traits as unknown[]).length).toBe(1);
  expect(String(db.doc(DOC)!.content)).toContain("flottait");
});

test("n° 248 : ni réseau ni stockage : la page dit que ce n'est pas enregistré", async ({ page }) => {
  await ouvrir(page, { [DOC]: partition() });
  await page.route(PARTITIONS, COUPURE);
  await page.evaluate(() => {
    const poser = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith("gcc-partitions-en-attente")) throw new DOMException("plein", "QuotaExceededError");
      poser.call(this, k, v);
    };
  });
  await tracer(page, "sur la");
  await expect(page.locator("[data-retour-chant]")).toContainText("Échec de l'enregistrement");
});

test.describe("rebaser (sans page)", () => {
  const p = (o: Partial<PartitionDeChant> = {}): PartitionDeChant => ({ slug: "x", ownerUid: "u", ownerName: "O", base: "a\nb\nc", content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false, ...o });
  const hier = "2026-01-01T10:00:00Z";
  const demain = "2026-01-03T10:00:00Z";
  const le = Date.parse("2026-01-02T10:00:00Z");

  test("la même ligne changée des deux côtés : la plus récente gagne, les autres lignes restent", () => {
    const [avant, moi] = [p(), p({ content: "A1\nb\nc" })];
    expect(rebaser(avant, moi, p({ content: "A2\nb\nC2", updatedAt: hier }), le).content).toBe("A1\nb\nC2");
    expect(rebaser(avant, moi, p({ content: "A2\nb\nC2", updatedAt: demain }), le).content).toBe("A2\nb\nC2");
  });
  test("un trait effacé part, ceux de l'autre appareil restent ; rejoué deux fois, rien ne double", () => {
    const [t1, t2, t3] = [{ n: 1 }, { n: 2 }, { n: 3 }];
    const [avant, moi] = [p({ traits: [t1] }), p({ traits: [t2] })];
    const une = rebaser(avant, moi, p({ traits: [t1, t3], updatedAt: hier }), le);
    expect(une.traits).toEqual([t3, t2]);
    expect(rebaser(avant, moi, { ...une, updatedAt: hier }, le).traits).toEqual([t3, t2]);
  });
  test("un partage retiré ici, un autre ajouté là-bas", () => {
    // « Garder la mienne » : seule la source du dessous change, mon texte reste.
    expect(rebaser(p({ content: "A\nmoi" }), p({ content: "A\nmoi", base: "A\nchant" }), p({ content: "A\nmoi", updatedAt: hier }), le).base).toBe("A\nchant");
    expect(rebaser(p({ sharedWith: ["a"] }), p(), p({ sharedWith: ["a", "b"], updatedAt: hier }), le).sharedWith).toEqual(["b"]);
  });
  test("retour au chant d'origine : pas de retouche fantôme", () => {
    expect(rebaser(p({ content: "A\nb\nc" }), p(), p({ content: "A\nb\nc", traits: [{ n: 1 }], updatedAt: hier }), le).content).toBeNull();
  });
});

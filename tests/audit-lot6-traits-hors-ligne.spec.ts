import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md), « Traits du Crayon sans réseau » (31/12/2026).
// Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-traits-hl", email: "traits-hl@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("basse") };
const ABBA = readFileSync(path.resolve(__dirname, "..", "content", "songs", "abba-pere.cho"), "utf8");
const TRAIT = (y: number) => ({ ancre: { section: "verse-2", ligne: 0, car: 0 }, outil: "pen", couleur: "#d32f2f", epaisseur: 0.1, points: [0, y, 2, y] });
const partition = (o: Record<string, unknown> = {}) => ({ ownerUid: MOI.uid, ownerName: "Odile V.", base: ABBA, content: null, structure: null, key: null, traits: [TRAIT(0.5)], sharedWith: [], sharedTraits: false, updatedAt: new Date("2026-01-01T10:00:00Z"), ...o });
const dans = (jours: number) => new Date(Date.now() + jours * 864e5).toISOString().slice(0, 10);
const item = (songSlug: string, position: number) => ({ songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const DOC = `partitions/${MOI.uid}__abba-pere`;
const SL = { "setlists/sl-traits": { title: "Culte aux traits", leader: "Présidence", category: "Culte Francophone", date: dans(5), language: "fr", notes: "", ownerId: MOI.uid, isPrivate: false, items: [item("abba-pere", 1), item("hosanna", 2)] } };
const APP = "/musiciens/setlists/sl-traits?chant=1", SITE = "/setlists/sl-traits?louange=1";
const FIRESTORE = /firestore\.googleapis\.com/;
const COUPURE = (r: Route) => r.abort("internetdisconnected");
const message = (page: Page) => page.locator("[data-annotations-indisponibles]");

/** Points peints en rouge (les traits semés) sur la page lue ; `toutes` : de toute couleur (un trait tracé ici est noir). */
const encre = (page: Page, toutes = false) => page.evaluate((toutes) => [...document.querySelectorAll<HTMLCanvasElement>("[data-performance-mode] canvas")].reduce((n, c) => {
  if (!c.width || !c.height) return n;
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100 && (toutes || (d[i] > 180 && d[i + 1] < 90))) n++;
  return n;
}, 0), toutes);
const lue = (page: Page) => expect(onStage(page, "[data-copy-line]").first()).toBeVisible({ timeout: 20_000 });
async function regler(page: Page) {
  await page.addInitScript(() => { localStorage.setItem("jianpu-sheet-pref", "never"); localStorage.setItem("perf-retouche-aide-vue", "1"); });
}
async function ouvrir(page: Page, docs: Record<string, Record<string, unknown>>, adresse = APP) {
  await regler(page);
  const db = await ouvrirApp(page, MOI, { ...SL, ...docs }, adresse);
  await lue(page);
  await page.waitForTimeout(800); // les copies s'écrivent
  return db;
}
async function rouvrirSansReseau(page: Page) {
  await page.route(FIRESTORE, COUPURE);
  await page.goto("about:blank");
  await page.goto(APP);
  await attendreLecteur(page);
  await lue(page);
}
async function tracer(page: Page, mot: string) {
  if (!(await page.locator("[data-crayon-barre]").count())) {
    await montrerIlots(page);
    const annoter = page.locator('[data-ilot-bouton="annoter"]');
    if (await annoter.count()) await annoter.click();
    else { await page.locator('[data-ilot-bouton="outils"]').click(); await page.locator('[data-outil="annoter"]').click(); }
  }
  await expect(page.locator("[data-performance-mode] canvas.touch-none")).toBeVisible();
  const ligne = onStage(page, "[data-trait-section]").filter({ hasText: mot }).first();
  let avant = "";
  await expect.poll(async () => { const b = JSON.stringify(await ligne.boundingBox()); const pose = b === avant; avant = b; return pose; }, { intervals: [200] }).toBe(true);
  const b = (await ligne.boundingBox())!;
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.6, y, { steps: 6 });
  await page.mouse.up();
}

test("GCC Louange sans réseau : mes traits sont là, sans message", async ({ page }) => {
  await ouvrir(page, { [DOC]: partition() });
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await rouvrirSansReseau(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await expect(message(page)).toHaveCount(0);
});

test("un trait en attente d'envoi prime sur la copie, puis rejoint ceux d'un autre appareil", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  const avant = await encre(page);
  // La coupure arrive pendant la lecture : le trait part dans la file.
  await page.route(FIRESTORE, COUPURE);
  await tracer(page, "sur la");
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("gcc-partitions-en-attente:")))).toBe(true);
  await rouvrirSansReseau(page);
  await expect.poll(() => encre(page), "l'ancien trait").toBeGreaterThan(20);
  expect(await encre(page, true), "et le nouveau").toBeGreaterThan(avant * 2);
  db.set(DOC, partition({ traits: [TRAIT(0.5), TRAIT(1.5)], updatedAt: new Date() }));
  await page.unroute(FIRESTORE, COUPURE);
  await page.reload();
  await expect.poll(() => (db.doc(DOC)!.traits as unknown[]).length, { timeout: 20_000 }).toBe(3);
});

test("un chant joué seul, ouvert sans réseau : mes traits, le Crayon, et rien d'écrasé au retour", async ({ page }) => {
  await regler(page);
  const db = await ouvrirApp(page, MOI, { [DOC]: partition() }, "/musiciens/chants/abba-pere");
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await page.waitForTimeout(800);
  await page.route(FIRESTORE, COUPURE);
  await page.reload();
  await attendreLecteur(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await tracer(page, "sur la");
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("gcc-partitions-en-attente:")))).toBe(true);
  // Le même chant, annoté pendant ce temps sur un autre appareil : la copie n'efface pas ce trait-là.
  db.set(DOC, partition({ traits: [TRAIT(0.5), TRAIT(1.5)], updatedAt: new Date() }));
  await page.unroute(FIRESTORE, COUPURE);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => (db.doc(DOC)!.traits as unknown[]).length, { timeout: 20_000 }).toBe(3);
});

test("mode louange du site sans réseau : mes traits sont là, sans message", async ({ page }) => {
  await regler(page);
  await page.addInitScript((uid) => { localStorage.setItem("perf-barre-vue", "1"); localStorage.setItem(`perf-role-asked-${uid}`, "1"); }, MOI.uid);
  await signInAs(page, MOI, { ...SL, [DOC]: partition() }, SITE);
  await attendreMiseEnPage(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await page.waitForTimeout(800);
  await page.route(FIRESTORE, COUPURE);
  await page.goto("about:blank");
  await page.goto(SITE);
  await attendreMiseEnPage(page);
  await expect.poll(() => encre(page), { timeout: 20_000 }).toBeGreaterThan(20);
  await expect(message(page)).toHaveCount(0);
});

test("les traits partagés de la partition que je lis se lisent aussi sans réseau", async ({ page }) => {
  await ouvrir(page, {
    "partitions/uid-autre__abba-pere": partition({ ownerUid: "uid-autre", ownerName: "Basile T.", sharedWith: [MOI.uid], sharedTraits: true }),
    [`partitions/${MOI.uid}__choix`]: { choices: { "abba-pere": "uid-autre" }, partageTout: [] },
  });
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  await rouvrirSansReseau(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
});

test("la copie cède la place à la base dès que le réseau revient", async ({ page }) => {
  const db = await ouvrir(page, { [DOC]: partition() });
  await rouvrirSansReseau(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
  db.set(DOC, partition({ traits: [], updatedAt: new Date() })); // effacés depuis un autre appareil
  await page.unroute(FIRESTORE, COUPURE);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => encre(page), { timeout: 10_000 }).toBe(0);
});

test("une setlist gardée sans être ouverte (Outils) garde aussi mes traits", async ({ page }) => {
  await regler(page);
  await ouvrirApp(page, MOI, { ...SL, [DOC]: partition() }, "/musiciens/chants/hosanna");
  await page.locator('[data-ilot-bouton="outils"]').click();
  await page.locator('[data-outil="horsLigne"]').click();
  await expect(page.locator('[data-outil="horsLigne"]')).toContainText(/copié|incomplète/, { timeout: 60_000 });
  await rouvrirSansReseau(page);
  await expect.poll(() => encre(page)).toBeGreaterThan(20);
});

test("déconnexion : les traits gardés sur l'appareil s'effacent", async ({ page }) => {
  await ouvrir(page, { [DOC]: partition() });
  const nombre = () => page.evaluate(() => new Promise<number>((ok, non) => {
    const o = indexedDB.open("gcc-copies-traits");
    o.onerror = () => non(o.error);
    o.onupgradeneeded = () => o.transaction!.abort();
    o.onsuccess = () => { const r = o.result.transaction("traits").objectStore("traits").count(); r.onsuccess = () => { o.result.close(); ok(r.result); }; };
  }));
  expect(await nombre()).toBeGreaterThan(0);
  await page.goto("/moi");
  await page.getByText("Déconnexion", { exact: true }).click();
  await expect.poll(nombre, { timeout: 15_000 }).toBe(0);
});

test("appareil plein : la setlist reste gardée, l'écran dit que les traits ne le sont pas", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: Parameters<typeof put>) {
      if (this.name === "traits") throw new DOMException("plein", "QuotaExceededError");
      return put.apply(this, a);
    };
  });
  await regler(page);
  await ouvrirApp(page, MOI, { ...SL, [DOC]: partition() }, APP);
  await expect(page.getByText("Traits non gardés sur cet appareil (mémoire pleine ?) : sans réseau, ils ne s'afficheront pas.")).toBeVisible({ timeout: 10_000 });
  await rouvrirSansReseau(page);
  expect(await encre(page)).toBe(0);
});

test("anciennes annotations par page : une page vue en ligne se relit sans réseau ; jamais vue, le message le dit", async ({ page }) => {
  await ouvrir(page, { [DOC]: partition({ traits: [] }) });
  const cle = await page.evaluate(() => document.querySelector("[data-cle-page]")?.getAttribute("data-cle-page"));
  await rouvrirSansReseau(page);
  await page.waitForTimeout(600);
  await expect(message(page), `page ${cle} déjà vue`).toHaveCount(0);
  await page.keyboard.press("PageDown");
  await expect(message(page)).toBeVisible();
});

test("setlist créée après la fin des annotations par page : rien à lire, donc aucun message sur une page jamais vue", async ({ page }) => {
  const lues: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/annotations/")) lues.push(r.url()); });
  await ouvrir(page, { "setlists/sl-traits": { ...SL["setlists/sl-traits"], createdAt: new Date("2026-12-20T10:00:00Z") }, [DOC]: partition() });
  await rouvrirSansReseau(page);
  await page.keyboard.press("PageDown");
  await page.waitForTimeout(600);
  await expect(message(page)).toHaveCount(0);
  expect(lues).toEqual([]);
});

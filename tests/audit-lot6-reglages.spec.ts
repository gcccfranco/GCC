import { expect, test, type Page } from "@playwright/test";
import { musicien, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md) : les réglages du lecteur gardés sur le compte.
// Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-reglages", email: "lot6-reglages@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("guitare") };
const AUTRE = "uid-lot6-autre";
const COMPTE = `users/${MOI.uid}/reglages/louange`;
const CHANT = "/musiciens/chants/abba-pere";
const doc = (r: Record<string, string>) => ({ [COMPTE]: { valeurs: JSON.stringify(r) } });
const compte = (db: FakeDb) => JSON.parse(String(db.doc(COMPTE)?.valeurs ?? "{}")) as Record<string, string>;
/** Pose le stockage de l'appareil une seule fois (un rechargement garde ce que l'app y a écrit). */
const poser = (page: Page, valeurs: Record<string, string>) => page.addInitScript((v) => {
  if (sessionStorage.getItem("pose")) return;
  sessionStorage.setItem("pose", "1");
  for (const [k, x] of Object.entries(v)) localStorage.setItem(k, x);
}, valeurs);
const lire = (page: Page, cle: string) => page.evaluate((k) => localStorage.getItem(k), cle);

const DE_L_AUTRE = { "perf-capos": '{"x":2}', "perf-font-scale": "1.3", disposition: "scene" };

for (const marque of [true, false]) {
  test(`n° 201 : l'autre compte vient de se servir de l'appareil (${marque ? "marque posée" : "appareil d'avant la marque"}) : mes réglages ne deviennent pas les siens`, async ({ page }) => {
    const miens = { "perf-capos": '{"y":5}', "perf-font-scale": "1.1", disposition: "classique" };
    await poser(page, { ...DE_L_AUTRE, [`reglages-compte-connues-${MOI.uid}`]: JSON.stringify(miens), [`reglages-compte-connues-${AUTRE}`]: JSON.stringify(DE_L_AUTRE), ...(marque ? { "reglages-compte-dernier": AUTRE } : {}) });
    const db = await ouvrirApp(page, MOI, doc(miens), CHANT);
    expect(await lire(page, "perf-capos")).toBe(miens["perf-capos"]);
    expect(await lire(page, "perf-font-scale")).toBe("1.1");
    await page.waitForTimeout(4_000); // un passage de la minuterie d'envoi (3 s)
    expect(compte(db)).toMatchObject(miens);
    expect(await lire(page, "reglages-compte-dernier")).toBe(MOI.uid);
  });
}

test("n° 201, relecture : ouvert sans réseau après l'autre compte, ce que je règle ne part pas chez lui", async ({ page }) => {
  await poser(page, { ...DE_L_AUTRE, "reglages-compte-dernier": AUTRE, [`reglages-compte-connues-${AUTRE}`]: JSON.stringify(DE_L_AUTRE), [`reglages-compte-connues-${MOI.uid}`]: '{"perf-font-scale":"1.1"}' });
  await page.addInitScript(() => {
    const vrai = window.fetch;
    window.fetch = (u, o) => (String(u instanceof Request ? u.url : u).includes("reglages/louange") ? Promise.reject(new TypeError("hors ligne")) : vrai(u, o));
  });
  await ouvrirApp(page, MOI, {}, CHANT);
  expect(await lire(page, "perf-font-scale"), "mes derniers réglages connus").toBe("1.1");
  expect(await lire(page, "perf-capos")).toBeNull();
  expect(await lire(page, "reglages-compte-dernier")).toBe(MOI.uid);
});

test("n° 201 : un compte sans réglages ne reçoit pas ceux de l'autre", async ({ page }) => {
  await poser(page, { ...DE_L_AUTRE, "reglages-compte-dernier": AUTRE });
  const db = await ouvrirApp(page, MOI, {}, CHANT);
  await expect.poll(() => db.doc(COMPTE), { timeout: 10_000 }).toBeTruthy();
  expect(compte(db)["perf-capos"]).toBeUndefined();
  expect(compte(db)["perf-font-scale"]).not.toBe("1.3");
});

test("n° 222 : capo, tonalité et page marquée se réunissent chant par chant avec ceux d'un autre appareil", async ({ page }) => {
  await poser(page, { "perf-capos": '{"a":1}', "perf-personal-keys": '{"s1":{"a":"C"}}' });
  const db = await ouvrirApp(page, MOI, doc({ "perf-capos": '{"a":1}', "perf-personal-keys": '{"s1":{"a":"C"}}' }), CHANT);
  // L'iPad : capo 2 sur x, tonalité de b, page marquée de x. Ici ensuite : capo 3 sur y, tonalité de c, page de y ; a est retiré.
  db.set(COMPTE, { valeurs: JSON.stringify({ ...compte(db), "perf-capos": '{"a":1,"x":2}', "perf-personal-keys": '{"s1":{"a":"C","b":"D"}}', "perf-pages-marquees": '{"x":[1]}' }) });
  await page.evaluate(() => {
    localStorage.setItem("perf-capos", '{"y":3}');
    localStorage.setItem("perf-personal-keys", '{"s1":{"a":"C","c":"E"}}');
    localStorage.setItem("perf-pages-marquees", '{"y":[0]}');
  });
  const tables = () => ["perf-capos", "perf-personal-keys", "perf-pages-marquees"].map((k) => JSON.parse(compte(db)[k] ?? "{}"));
  const reunis = [{ x: 2, y: 3 }, { s1: { a: "C", b: "D", c: "E" } }, { x: [1], y: [0] }];
  await expect.poll(tables, { timeout: 10_000 }).toEqual(reunis);
  // L'appareil reçoit aussi ceux de l'autre.
  await expect.poll(async () => JSON.parse((await lire(page, "perf-capos"))!)).toEqual(reunis[0]);
});

test("n° 222 : un capo réglé avant l'arrivée du compte (réseau lent) garde ceux des autres chants", async ({ page }) => {
  let rendre = () => {};
  const attente = new Promise<void>((r) => { rendre = r; });
  await page.route(/reglages\/louange/, async (r) => { if (r.request().method() === "GET") await attente; await r.fallback(); });
  await poser(page, { [`perf-role-preset-${MOI.uid}`]: "guitariste" });
  const db = await ouvrirApp(page, MOI, doc({ "perf-capos": '{"x":2}' }), CHANT); // le lecteur s'ouvre après 4 s
  rendre();
  await expect.poll(() => lire(page, "perf-capos"), { timeout: 10_000 }).toBe('{"x":2}');
  await page.locator('[data-ilot-bouton="menuChant"]').click();
  await page.locator('[data-entree="tonalite"]').click();
  await page.getByRole("button", { name: "Monter le capo" }).click();
  await expect.poll(() => JSON.parse(compte(db)["perf-capos"]), { timeout: 10_000 }).toEqual({ x: 2, "abba-pere": 1 });
});

test("n° 223 : « Je joue : Aucun » tient au lancement suivant", async ({ page }) => {
  const db = await ouvrirApp(page, MOI, doc({ "perf-role-preset": "guitariste", "musiciens-vue": "guitariste" }), CHANT);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-option="jeJoue"]').click();
  await page.getByRole("button", { name: /^Aucun/ }).click();
  await expect.poll(() => compte(db)["perf-role-preset"], { timeout: 10_000 }).toBe("aucun");
  await page.reload();
  await attendreLecteur(page);
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-option="jeJoue"]').click();
  await expect(page.getByRole("button", { name: /^Aucun/ })).toHaveAttribute("aria-pressed", "true");
});

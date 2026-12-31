import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirApp } from "./helpers/musiciens";

// « Je joue » suit le compte dans GCC (docs/spec-corrections-simulateur-31-12.md, n° 3) : choisi sur l'iPhone, l'iPad ne
// repose pas la question ; le choix le plus récent l'emporte. Base simulée, noms fictifs.
test.use({ baseURL: BASE_URL_NAV2, serviceWorkers: "block" });

const MOI: FakeProfile = { uid: "uid-role-compte", email: "role-compte@example.com", firstName: "Élia", lastName: "R.", planningName: "Élia R.", ...musicien("guitare") };
const COMPTE = `users/${MOI.uid}/reglages/louange`;
const SETLIST = "setlist-role-compte";
const setlist = {
  title: "Culte du rôle", leader: "Présidence", category: "Culte Francophone", date: "2027-01-10", language: "fr", notes: "", ownerId: "uid-autre", isPrivate: false,
  items: ["abba-pere", "avec-nous"].map((songSlug, i) => ({ songSlug, position: i + 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" })),
};
const compte = (db: FakeDb) => JSON.parse(String(db.doc(COMPTE)?.valeurs ?? "{}")) as Record<string, string>;
const reglages = (r: Record<string, string>) => ({ [COMPTE]: { valeurs: JSON.stringify(r) } });
const lire = (page: Page, cle: string) => page.evaluate((k) => localStorage.getItem(k), `${cle}-${MOI.uid}`);
const poser = (page: Page, r: Record<string, string>) => page.addInitScript(([v, uid]) => {
  if (sessionStorage.getItem("pose")) return;
  sessionStorage.setItem("pose", "1");
  for (const [k, x] of Object.entries(v as Record<string, string>)) localStorage.setItem(`${k}-${uid}`, x);
}, [r, MOI.uid] as const);
async function ouvrir(page: Page, docs: Record<string, Record<string, unknown>>, chemin = `/setlists/${SETLIST}?louange=1`) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  return signInAs(page, MOI, { [`setlists/${SETLIST}`]: setlist, ...docs }, chemin);
}
const question = (page: Page) => page.getByText("Choisis ce que tu joues, ton compte s'en souviendra.");
const guitariste = (page: Page) => page.getByRole("button", { name: /^Guitariste/ });

test("choisi ici : le rôle part sur le compte, sans effacer ses autres réglages", async ({ page }) => {
  const db = await ouvrir(page, reglages({ "perf-theme": "dark" }));
  await expect(question(page)).toBeVisible();
  await guitariste(page).click();
  await expect.poll(() => compte(db)["perf-role-preset"]).toBe("guitariste");
  expect(compte(db)["perf-theme"]).toBe("dark");
  expect(Number(compte(db)["perf-role-le"])).toBeGreaterThan(Date.now() - 60_000);
  expect(Object.keys(db.doc(COMPTE)!).sort(), "les seuls champs que la règle accepte").toEqual(["majLe", "valeurs"]);
});

test("choisi sur l'autre appareil : ici, la question ne se pose pas et le rôle est là", async ({ page }) => {
  await page.route(/reglages\/louange/, async (r) => { await new Promise((f) => setTimeout(f, 800)); await r.fallback(); });
  await ouvrir(page, reglages({ "perf-role-preset": "guitariste", "perf-role-asked": "1", "perf-role-le": "1000" }));
  await expect(page.locator("[data-performance-mode]")).toBeVisible();
  await page.waitForTimeout(1_000);
  await expect(question(page)).toHaveCount(0);
  expect(await lire(page, "perf-role-preset")).toBe("guitariste");
});

test("un vieil appareil, daté ou non, n'écrase pas un choix plus récent ; il le reçoit", async ({ page }) => {
  for (const vieux of [{}, { "perf-role-le": "500" }] as Record<string, string>[]) {
    await page.goto("about:blank");
    await page.addInitScript(() => sessionStorage.removeItem("pose"));
    await poser(page, { "perf-role-preset": "pianiste", "perf-role-asked": "1", ...vieux });
    const db = await ouvrir(page, reglages({ "perf-role-preset": "guitariste", "perf-role-asked": "1", "perf-role-le": "1000" }), "/songs");
    await expect.poll(() => lire(page, "perf-role-preset")).toBe("guitariste");
    expect(compte(db)["perf-role-preset"]).toBe("guitariste");
    expect(db.writes.filter((w) => w.path.includes("reglages/")), "rien n'est écrit").toEqual([]);
  }
});

test("un choix plus récent fait hors ligne part au lancement suivant ; « Aucun » compte comme un choix", async ({ page }) => {
  await poser(page, { "perf-role-preset": "aucun", "perf-role-asked": "1", "perf-role-le": "2000" });
  const db = await ouvrir(page, reglages({ "perf-role-preset": "guitariste", "perf-role-asked": "1", "perf-role-le": "1000" }), "/songs");
  await expect.poll(() => compte(db)["perf-role-preset"]).toBe("aucun");
  expect(await lire(page, "perf-role-preset")).toBe("aucun");
});

test("GCC Louange : un rôle réglé ici sans réseau, plus ancien que celui du compte, ne l'écrase pas", async ({ page }) => {
  await poser(page, { "perf-role-preset": "pianiste", "perf-role-le": "500", "reglages-compte-connues": '{"perf-role-preset":"batteur","perf-role-le":"100"}' });
  const db = await ouvrirApp(page, MOI, reglages({ "perf-role-preset": "guitariste", "perf-role-asked": "1", "perf-role-le": "1000" }), "/musiciens/chants/abba-pere");
  await page.waitForTimeout(4_000); // un passage de l'envoi (3 s)
  expect(compte(db)["perf-role-preset"]).toBe("guitariste");
  expect(await lire(page, "perf-role-preset")).toBe("guitariste");
});

import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_RETRAIT } from "../playwright.config";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md), n° 221 et 303 : « Jouer dans l'app Musiciens »
// sur un iPhone où GCC est installée. Serveur du retrait ; base simulée, noms fictifs.

test.use({ baseURL: BASE_URL_RETRAIT });

const MOI: FakeProfile = { uid: "uid-lot6-retrait", email: "lot6-retrait@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("guitare") };
const COMPTE = `users/${MOI.uid}/reglages/louange`;
const SETLIST = {
  title: "Culte du 4 octobre", leader: "Léa M.", category: "Culte Francophone", date: "2026-10-04", language: "fr", notes: "",
  ownerId: MOI.uid, isPrivate: false,
  items: [{ songSlug: "hosanna", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }],
};
const feuille = (page: Page) => page.locator("[data-feuille-app-installee]");

async function toucherJouer(page: Page, avant?: (page: Page) => Promise<unknown>) {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    localStorage.setItem("perf-capos", '{"hosanna":2}');
  });
  const db = await signInAs(page, MOI, { "setlists/sl-1": SETLIST }, "/setlists/sl-1");
  const jouer = page.getByRole("link", { name: "Jouer dans l'app Musiciens" }).filter({ visible: true }).first();
  await expect(jouer).toBeVisible({ timeout: 30_000 });
  await avant?.(page);
  await jouer.click();
  await expect(feuille(page)).toBeVisible();
  return db;
}

test("n° 221 : « Jouer » touché avant l'envoi des réglages les envoie avec la setlist retenue", async ({ page }) => {
  const db = await toucherJouer(page);
  await expect(feuille(page).getByText("L'app s'ouvrira sur cette setlist.")).toBeVisible();
  const valeurs = JSON.parse(String(db.doc(COMPTE)?.valeurs ?? "{}")) as Record<string, string>;
  expect(JSON.parse(valeurs["musiciens-dernier"])).toEqual({ setlistId: "sl-1", chant: 1 });
  expect(valeurs["perf-capos"], "mes réglages partent aussi").toBe('{"hosanna":2}');
});

test("n° 303 : écriture refusée : la feuille ne promet pas que l'app s'ouvrira sur cette setlist", async ({ page }) => {
  await toucherJouer(page, (p) => p.route(new RegExp(`${COMPTE}`), (r) => r.fulfill({ status: 429, body: "{}" })));
  await expect(feuille(page).getByText("Pas de réseau : ouvre cette setlist depuis « Setlists » dans l'app.")).toBeVisible();
  await expect(feuille(page).getByText("L'app s'ouvrira sur cette setlist.")).toHaveCount(0);
});

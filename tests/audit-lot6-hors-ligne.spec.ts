import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, ouvrirApp } from "./helpers/musiciens";

// Corrections de l'audit, lot 6 (docs/spec-corrections-audit-lot-6.md), n° 414 : GCC Louange fermée puis rouverte sans
// réseau. Le service worker lui-même est testé dans service-worker.spec.ts. Base simulée, noms fictifs.

const MOI: FakeProfile = { uid: "uid-lot6-hl", email: "lot6-hl@example.com", firstName: "Odile", lastName: "V.", planningName: "Odile V.", ...musicien("guitare") };
const dans = (jours: number) => new Date(Date.now() + jours * 864e5).toISOString().slice(0, 10);
const item = (songSlug: string, position: number) => ({ songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const setlist = (title: string, date: string) => ({ title, leader: "Présidence", category: "Culte Francophone", date, language: "mixed", notes: "", ownerId: MOI.uid, isPrivate: false, items: [item("hosanna", 1), item("一生爱你", 2)] });
const DOCS = { "setlists/sl-hl": setlist("Culte gardé", dans(5)) };

/** Un service worker qui note ce qu'on lui demande de garder. */
const espionner = (page: Page) => page.addInitScript(() => {
  const demandes: string[] = [];
  Object.assign(window, { demandes });
  const faux = Object.assign(new EventTarget(), { controller: { postMessage: (m: { type: string; urls: string[] }) => { if (m.type === "precache") demandes.push(...m.urls); } }, register: async () => ({}), ready: new Promise(() => {}) });
  Object.defineProperty(navigator, "serviceWorker", { value: faux, configurable: true });
});
const demandes = (page: Page) => page.evaluate(() => (window as unknown as { demandes: string[] }).demandes.map(decodeURIComponent));

test("n° 414 : la setlist ouverte et l'accueil de l'app sont gardés sur l'appareil", async ({ page }) => {
  await espionner(page);
  await ouvrirApp(page, MOI, DOCS, "/musiciens/setlists/sl-hl?chant=1");
  await expect.poll(() => demandes(page)).toEqual(expect.arrayContaining(["/musiciens/", "/musiciens/setlists/sl-hl/", "/api/song/hosanna", "/api/song/一生爱你", "/jianpu/index.json"]));
});

test("n° 414 : un chant ouvert seul est gardé, avec son scan", async ({ page }) => {
  await espionner(page);
  await ouvrirApp(page, MOI, {}, `/musiciens/chants/${encodeURIComponent("一生爱你")}`);
  await expect.poll(() => demandes(page)).toEqual(expect.arrayContaining(["/musiciens/", "/musiciens/chants/一生爱你/", "/api/song/一生爱你", "/jianpu/index.json"]));
  expect((await demandes(page)).some((u) => u.startsWith("/jianpu/一生爱你")), "le scan").toBe(true);
});

test("n° 414 : sans réseau, le panneau Setlists propose les copies de l'appareil", async ({ page }) => {
  // Deux chants français : en local rien n'est en cache, un scan 简谱 serait annoncé manquant.
  await ouvrirApp(page, MOI, { "setlists/sl-hl": { ...DOCS["setlists/sl-hl"], items: [item("hosanna", 1), item("abba-pere", 2)] } }, "/musiciens/setlists/sl-hl?chant=1");
  await page.waitForTimeout(1_000); // la copie s'écrit
  await page.route(/firestore\.googleapis\.com/, (r) => r.abort());
  await page.goto("/musiciens?liste=1");
  const copies = page.locator("[data-copies]");
  await expect(copies.getByText("Culte gardé")).toBeVisible({ timeout: 20_000 });
  await copies.locator("[data-setlist='sl-hl']").click();
  await page.locator("#panneau-setlists").getByText("Hosanna").first().click();
  await attendreLecteur(page);
  await expect(page).toHaveURL(/\/musiciens\/setlists\/sl-hl\//);
});

test("n° 414 : page de GCC Louange jamais gardée : la sortie est l'app, pas la liste des chants du site", async ({ page }) => {
  const html = readFileSync("public/hors-ligne.html", "utf8");
  await page.route("**/musiciens/setlists/jamais/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: html }));
  await page.goto("/musiciens/setlists/jamais/?chant=1");
  await expect(page.getByRole("link", { name: "Les setlists" })).toHaveAttribute("href", "/musiciens/?liste=1");
  await expect(page.getByText("Les chants")).toHaveCount(0);
});

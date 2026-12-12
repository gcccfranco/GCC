import { expect, test, type Page } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Lot AY, F1 (docs/spec-navigation-2.md § 7, § 8 F1) : le retour d'un chant vers sa vraie page d'origine (BUG-04),
// les rôles et services en 中文 (BUG-10), Fidélité jusqu'à 14:30 (§ 5.4), la cloche alignée à gauche (BUG-05),
// « Données à venir » seulement après la lecture (BUG-02). Interrupteur allumé, Sheets simulés, noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const MEMBRE: FakeProfile = {
  uid: "u-solene", email: "solene.fictive@example.com", firstName: "Solène", lastName: "K.", planningName: "Solène K.", groupe: "paix",
};
const CHANT = "a-jamais-tu-es-saint";
const item = (songSlug: string, position: number) => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
});
const DOCS = {
  "setlists/sl-fin": {
    title: "Culte fictif", leader: "Odile T.", category: "Culte Francophone", date: "2026-12-13", language: "fr", notes: "",
    ownerId: "u-autre", isPrivate: false, isDraft: false, items: [item(CHANT, 1)],
  },
};
const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([["13/12", "Odile T.", "Basile N.", "", "Solène K.", "Ilian M.", "", "", "", "", ""]]),
};

async function ouvrir(page: Page, to: string, feuilles: Record<string, string> = FEUILLES, delai = 0) {
  await page.context().route(/docs\.google\.com\/spreadsheets/, async (route) => {
    if (delai) await new Promise((r) => setTimeout(r, delai));
    await route.fulfill({ status: 200, contentType: "text/csv", body: feuilles[new URL(route.request().url()).searchParams.get("sheet") ?? ""] ?? "" });
  });
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00"));
  await signInAs(page, MEMBRE, DOCS, to);
}

// Le Retour d'un chant ne se montre qu'en un volet (en deux volets, la liste reste à côté) : largeur de téléphone.
const retour = (page: Page) => page.locator(".retour-chant").filter({ visible: true }).first();

test.describe("BUG-04 : le retour d'un chant", () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); });

  test("une setlist vue plus tôt ne détourne plus le retour d'un chant ouvert depuis la liste", async ({ page }) => {
    await ouvrir(page, "/setlists/sl-fin");
    await page.goto("/songs");
    await page.locator(`a[href*="/songs/${CHANT}"]`).filter({ visible: true }).first().click();
    await page.waitForURL(new RegExp(`/songs/${CHANT}`));
    await expect(retour(page)).toContainText("Chants");
    await expect(retour(page)).not.toHaveAttribute("href", /setlists/);
  });

  test("ouvert depuis l'Accueil, il dit « Accueil »", async ({ page }) => {
    await ouvrir(page, "/accueil");
    await page.evaluate((slug) => sessionStorage.setItem("gcc-nav2-origine-chant", JSON.stringify({ slug, depuis: "/accueil" })), CHANT);
    await page.goto(`/songs/${CHANT}`);
    await expect(retour(page)).toContainText("Accueil");
    await expect(retour(page)).toHaveAttribute("href", /^\/accueil/);
  });
});

test("BUG-10 : en 中文, le service et le rôle du prochain service sont traduits", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrir(page, "/accueil");
  const carte = page.getByTestId("prochain-service");
  await expect(carte).toContainText("钢琴");
  await expect(carte).toContainText("法语崇拜");
  await expect(carte).not.toContainText("Piano");
});

test("§ 5.4 : Fidélité finit à 14:30, comme les autres groupes", async ({ page }) => {
  await ouvrir(page, "/planning/groupes?groupe=fidelite");
  await expect(page.getByText("Dimanche de 13:00 à 14:30").first()).toBeVisible();
  await expect(page.getByText("13:00 à 14:00")).toHaveCount(0);
});

test("BUG-02 : squelette pendant la lecture, « Données à venir » seulement après", async ({ page }) => {
  await ouvrir(page, "/accueil", {}, 2500);
  await expect(page.getByTestId("prochain-chargement")).toBeVisible();
  await expect(page.getByText("Données à venir")).toHaveCount(0);
  await expect(page.getByTestId("carte-aucun-service")).toBeVisible({ timeout: 15_000 });
});

test("BUG-05 : les sous-titres de la cloche partent du bord gauche", async ({ page }) => {
  const setlist = { title: "Louange Paix fictive", leader: "Présidence", category: "Groupe Paix", date: "2026-12-13", language: "fr", notes: "",
    isDraft: false, isPrivate: false, ownerId: "u-autre", createdAt: new Date(Date.now() - 3_600_000), items: [] };
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, { ...MEMBRE, serviceRoles: { "Groupe Paix": ["chanteur"] } }, { "setlists/paix-fictive": setlist }, "/accueil");
  await page.evaluate(() => localStorage.setItem("notificationsLastSeen", "1"));
  await page.reload();
  await page.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
  const lien = page.getByRole("menu").getByRole("menuitem").first();
  await expect(lien).toContainText("Louange Paix fictive");
  const [titre, sous] = await lien.locator("span").evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().left));
  expect(Math.abs(titre - sous)).toBeLessThan(1);
});

test("l'app installée s'ouvre sur l'Accueil", async ({ request }) => {
  const manifeste = await (await request.get("/manifest.webmanifest")).json();
  expect(manifeste.start_url).toBe("/accueil/");
  expect(manifeste.scope).toBe("/");
});

test("BUG-10 : en 中文, Mes dates nomme la Table comme les onglets du planning", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrir(page, "/mes-services", { ...FEUILLES, Franco_Table_PtD: csv([["", "13/12", "Solène K.", "Maëlys C."]]) });
  await expect(page.getByText("圣餐预备").first()).toBeVisible();
  await expect(page.getByText("Prépa. Table")).toHaveCount(0);
});

// Fin du lot AY : la page Église en grand, sans évènement. Avant : la carte de gauche ne gardait que « Comment ça
// marche ? » et « Aucun évènement à venir. » flottait à droite. Désormais le message est dans la carte, seule colonne.
test("Église sans évènement : le message vide dans la carte de la liste, aux quatre dispositions", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00")); // après 2026 : le Sheet des évènements n'est plus lu
  await page.context().route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, MEMBRE, {}, "/evenements");
  const message = page.getByText("Aucun évènement à venir.");
  await expect(message).toHaveCount(1);
  await expect(message).toBeVisible();
  const guide = page.getByRole("link", { name: "Comment ça marche ?" });
  if (await page.locator("[data-deux-volets]").count()) {
    const liste = page.locator('[data-volet="liste"]');
    await expect(liste.getByText("Aucun évènement à venir.")).toBeVisible();
    await expect(liste.getByRole("link", { name: "Comment ça marche ?" })).toBeVisible();
    await expect(page.locator('[data-volet="detail"]')).toHaveCount(0);
  } else {
    await expect(guide).toBeVisible();
  }
  // Le message passe avant le lien du guide.
  expect((await message.boundingBox())!.y).toBeLessThan((await guide.boundingBox())!.y);
});

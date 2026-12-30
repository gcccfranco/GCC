import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Audit du 30/12/2026, lot 5, apparence (docs/spec-corrections-audit-lot-5.md). Firestore et planning simulés ; personne fictive.

const PERSONNE: FakeProfile = { uid: "uid-ondine", email: "ondine@example.com", firstName: "Ondine", lastName: "Valcourt", serviceRoles: {} };

async function sansReseau(page: Page) {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.route(/firestore\.googleapis\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
}

test("173 : la connexion dit ce qui manque dans la langue de l'app, sous le champ, et y mène", async ({ page }) => {
  await sansReseau(page);
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.goto("/login");
  const envoyer = page.getByTestId("formulaire-connexion").locator('button[type="submit"]');
  await envoyer.click();
  await expect(page.locator("#login-email-manque")).toHaveText("请填写邮箱地址。");
  await expect(page.locator("#login-email")).toBeFocused();
  await page.locator("#login-email").fill("ondine");
  await expect(page.locator("#login-email-manque")).toHaveCount(0);
  await envoyer.click();
  await expect(page.locator("#login-email-manque")).toHaveText("邮箱地址无效。");
  await page.locator("#login-email").fill("ondine@example.com");
  await envoyer.click();
  await expect(page.locator("#login-password-manque")).toHaveText("请输入密码。");
  await expect(page.locator("#login-password")).toBeFocused();
});

async function toucher(page: Page, type: "touchstart" | "touchmove" | "touchcancel", y: number) {
  await page.evaluate(({ type, y }) => {
    const cible = document.querySelector("main")!;
    const doigt = [new Touch({ identifier: 1, target: cible, clientX: 100, clientY: y })];
    cible.dispatchEvent(new TouchEvent(type, { touches: type === "touchcancel" ? [] : doigt, changedTouches: doigt, bubbles: true, cancelable: true }));
  }, { type, y });
}

test("174 : tirer pour actualiser répond dès les premiers pixels, et l'anneau se remplit (téléphone et tablette)", async ({ page }, info) => {
  test.skip(!["telephone", "tablette"].includes(info.project.name), "geste du doigt");
  await sansReseau(page);
  await signInAs(page, PERSONNE, {}, "/evenements/salles");
  await expect(page.getByRole("button", { name: "Réserver une salle" })).toBeVisible();
  const part = page.locator("[data-tirer-part]");
  await toucher(page, "touchstart", 200);
  await toucher(page, "touchmove", 204);
  await expect(part).toHaveCount(0);
  await toucher(page, "touchmove", 221);
  await expect(part).toHaveAttribute("data-tirer-part", "30");
  const haut = (await page.locator("[data-tirer]").boundingBox())!.y;
  await toucher(page, "touchmove", 256);
  await expect(part).toHaveAttribute("data-tirer-part", "80");
  expect((await page.locator("[data-tirer]").boundingBox())!.y).toBeGreaterThan(haut + 4);
  await toucher(page, "touchmove", 300);
  await expect(page.getByText("Relâcher pour actualiser")).toBeVisible();
  await toucher(page, "touchcancel", 300);
  await expect(page.locator("[data-tirer]")).toHaveCount(0);
});

test("175 : la barre du haut revient après 10 px vers le haut, pas au premier pixel (téléphone et tablette)", async ({ page }, info) => {
  test.skip(!["telephone", "tablette"].includes(info.project.name), "pas de barre du haut sur la liste en grand");
  await sansReseau(page);
  await page.goto("/songs");
  await expect(page.locator('main a[href^="/songs/"]').first()).toBeVisible();
  const barre = page.locator("header").first();
  const cachee = async () => { const b = (await barre.boundingBox())!; return b.y + b.height <= 1; };
  const aller = async (y: number) => { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(500); };
  await aller(300); await aller(900);
  expect(await cachee(), "descendre la range").toBe(true);
  await aller(896);
  expect(await cachee(), "4 px : le doigt a tremblé").toBe(true);
  await aller(885);
  expect(await cachee(), "15 px en tout").toBe(false);
});

const setlist = (i: number) => ({
  title: `Culte ${i}`, leader: "Présidence", category: "Culte Francophone", date: `2099-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`,
  language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false, items: [],
});

test("176 : revenir à la liste des setlists retrouve l'endroit quitté (téléphone et tablette)", async ({ page }, info) => {
  test.skip(!["telephone", "tablette"].includes(info.project.name), "en grand, la liste défile dans son volet");
  await page.addInitScript(() => localStorage.setItem("setlists-only-mine", "0"));
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const docs = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`setlists/s${i}`, setlist(i)]));
  await signInAs(page, { ...PERSONNE, serviceRoles: { "Culte Francophone": ["musicien"] } }, docs, "/setlists");
  await expect(page.getByText("Culte 5", { exact: true }).first()).toBeAttached();
  // La place à l'écran d'une setlist du milieu : la page peut se tasser de quelques pixels au-dessus d'elle en se chargeant.
  const haut = (href: string) => page.evaluate((h) => document.querySelector(`main a[href="${h}"]`)?.getBoundingClientRect().top ?? null, href);
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("setlistsScrollPos"))).toBe("700");
  const milieu = await page.evaluate(() => [...document.querySelectorAll('main a[href^="/setlists/s"]')].find((a) => a.getBoundingClientRect().top > 200)!.getAttribute("href")!);
  const avant = (await haut(milieu))!;
  await page.locator(`main a[href="${milieu}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${milieu}/?$`));
  await page.getByRole("link", { name: "Setlists", exact: true }).and(page.locator("main a, header a")).first().click();
  await expect(page).toHaveURL(/\/setlists\/?(\?.*)?$/);
  await expect.poll(async () => Math.abs(((await haut(milieu)) ?? 9999) - avant)).toBeLessThan(12);
});

test("111 : un réglage à deux valeurs se choisit aux flèches, avec un seul arrêt de tabulation", async ({ page }) => {
  await sansReseau(page);
  await page.goto("/accords?accord=D");
  const groupe = page.getByRole("radiogroup", { name: "Instrument" }).first();
  const [guitare, piano] = [groupe.getByRole("radio", { name: "Guitare" }), groupe.getByRole("radio", { name: "Piano" })];
  const depart = (await guitare.getAttribute("aria-checked")) === "true" ? guitare : piano;
  const autre = depart === guitare ? piano : guitare;
  await expect(depart).toHaveAttribute("tabindex", "0");
  await expect(autre).toHaveAttribute("tabindex", "-1");
  await depart.focus();
  await page.keyboard.press("ArrowRight");
  await expect(autre).toBeFocused();
  await expect(autre).toHaveAttribute("aria-checked", "true");
});

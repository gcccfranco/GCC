import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Corrections de l'audit, suite du lot 3 (docs/spec-corrections-audit-lot-3.md) : l'appareil est abonné pour un compte,
// la langue des notifications suit l'écran, une notification touchée ne remplace pas une saisie. Rien ne part vraiment.

const ODILE: FakeProfile = { uid: "u-odile", email: "odile@example.com", firstName: "Odile", lastName: "Varenne", planningName: "Odile V." };

/** Un navigateur abonné (l'abonnement vit dans le stockage de la page), et un service worker qu'on fait parler. */
async function appareil(page: Page, compte: string | null) {
  await page.addInitScript((compte) => {
    if (!localStorage.getItem("test:pose")) {
      localStorage.setItem("test:pose", "1");
      localStorage.setItem("test:adresse", "https://push.example.com/ancienne");
      if (compte) localStorage.setItem("pushCompte", compte);
    }
    const sub = () => {
      const endpoint = localStorage.getItem("test:adresse");
      return endpoint && {
        endpoint, toJSON: () => ({ endpoint, keys: { p256dh: "p", auth: "a" } }),
        unsubscribe: async () => { localStorage.removeItem("test:adresse"); return true; },
      };
    };
    const reg = { pushManager: { getSubscription: async () => sub() || null, subscribe: async () => { localStorage.setItem("test:adresse", "https://push.example.com/neuve"); return sub(); } } };
    const sw = Object.assign(new EventTarget(), { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, getRegistrations: async () => [], controller: null });
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: sw });
    Object.defineProperty(Navigator.prototype, "standalone", { configurable: true, get: () => true });
    Object.defineProperty(window, "PushManager", { configurable: true, value: function PushManager() {} });
    Object.defineProperty(window, "Notification", { configurable: true, value: Object.assign(function Notification() {}, { permission: "granted", requestPermission: async () => "granted" }) });
  }, compte);
}
const abonnements = (db: { list(c: string): string[] }) => db.list("pushSubscriptions");
const interrupteur = (page: Page) => page.getByRole("switch", { name: "Notifications", exact: true });
const ouvrirReglages = (page: Page) => page.getByRole("region", { name: "Réglages" }).getByRole("button", { name: /Notifications/ }).click();

test("se déconnecter désabonne l'appareil et retire son abonnement", async ({ page }) => {
  await appareil(page, ODILE.uid);
  const db = await signInAs(page, ODILE, {}, "/moi");
  await ouvrirReglages(page);
  await expect(interrupteur(page)).toBeChecked();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Déconnexion" }).filter({ visible: true }).last().click();
  await expect.poll(() => db.writes.some((w) => w.method === "DELETE" && w.path.startsWith(`pushSubscriptions/${ODILE.uid}__`))).toBe(true);
  expect(await page.evaluate(() => [localStorage.getItem("test:adresse"), localStorage.getItem("pushCompte")])).toEqual([null, null]);
});

test("un appareil abonné pour un autre compte n'est pas « activé » ; l'activer prend une adresse neuve", async ({ page }) => {
  await appareil(page, "u-autre");
  const db = await signInAs(page, ODILE, {}, "/moi");
  await ouvrirReglages(page);
  await expect(interrupteur(page)).toBeVisible();
  await expect(interrupteur(page)).not.toBeChecked();
  await interrupteur(page).click();
  await expect(interrupteur(page)).toBeChecked();
  await expect.poll(() => abonnements(db).length).toBe(1);
  expect(db.doc(abonnements(db)[0])?.endpoint).toBe("https://push.example.com/neuve");
  expect(await page.evaluate(() => localStorage.getItem("pushCompte"))).toBe(ODILE.uid);
});

test("langue touchée deux fois de suite, réseau lent : la dernière écrite est celle de l'écran", async ({ page }) => {
  const db = await signInAs(page, ODILE, {}, "/songs");
  const langue = () => db.doc(`notifPrefs/${ODILE.uid}`)?.lang;
  const marque = () => page.evaluate((k) => localStorage.getItem(k), `notifLang:${ODILE.uid}`);
  await expect.poll(marque).toMatch(/^fr\|/);
  // La première écriture (中文) traîne : la seconde (français) l'attend.
  let lente = true;
  await page.route(/documents\/notifPrefs\//, async (r) => {
    if (lente && r.request().method() === "PATCH") { lente = false; await new Promise((ok) => setTimeout(ok, 800)); }
    return r.fallback();
  });
  await page.getByRole("button", { name: "切换为中文" }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Changer en français" }).filter({ visible: true }).first().click();
  await expect.poll(() => db.writes.filter((w) => w.path === `notifPrefs/${ODILE.uid}`).map((w) => w.data.lang)).toEqual(["fr", "zh-CN", "fr"]);
  expect(langue()).toBe("fr");
  await expect.poll(marque).toMatch(/^fr\|/);
});

test("notification touchée pendant une saisie : la page demande avant de partir ; sans saisie, elle y va", async ({ page }) => {
  await appareil(page, ODILE.uid);
  await signInAs(page, ODILE, {}, "/moi");
  const toucher = () => page.evaluate(() => new Promise<string>((ok) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = (e) => ok(e.data);
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "ouvrir", url: "/accords/" }, ports: [canal.port2] }));
  }));
  await page.getByRole("button", { name: /Signaler un problème/ }).filter({ visible: true }).last().click();
  const titre = page.getByRole("dialog").locator("textarea");
  await titre.fill("Le son grésille");
  expect(await toucher()).toBe("ok");
  const question = page.getByRole("alertdialog", { name: "Ouvrir la notification ?" });
  await question.getByRole("button", { name: "Rester ici" }).click();
  await expect(titre).toHaveValue("Le son grésille");
  await titre.fill("");
  await toucher();
  await expect(page).toHaveURL(/\/accords/);
});

// ─── sw.js, sans navigateur ─────────────────────────────────────────────────

/** Fait toucher une notification à `sw.js`, avec une fenêtre simulée ; rend ce qui s'est passé, dans l'ordre. */
async function toucherDansSw(fenetre: { repond: boolean; navigue: boolean } | null) {
  const fait: string[] = [];
  const ecouteurs: Record<string, (e: unknown) => void> = {};
  const client = fenetre && {
    url: "https://louange.example.org/songs/",
    focus: async () => { fait.push("devant"); },
    postMessage: (m: { url: string }, [port]: MessagePort[]) => { fait.push(`dit ${m.url}`); if (fenetre.repond) port.postMessage("ok"); },
    navigate: async (u: string) => { if (!fenetre.navigue) throw new TypeError("non contrôlée"); fait.push(`conduit ${u}`); return {}; },
  };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      location: { hostname: "louange.example.org", origin: "https://louange.example.org" },
      addEventListener: (t: string, f: (e: unknown) => void) => { ecouteurs[t] = f; }, skipWaiting: () => {},
      clients: { matchAll: async () => (client ? [client] : []), openWindow: async (u: string) => { fait.push(`ouvre ${u}`); } },
    },
    caches: {}, URL, MessageChannel, clearTimeout, setTimeout: (f: () => void) => setTimeout(f, 50),
  });
  let fini: Promise<unknown> = Promise.resolve();
  ecouteurs.notificationclick({ notification: { close() {}, data: { url: "/annonces/" } }, waitUntil: (p: Promise<unknown>) => { fini = p; } });
  await fini;
  return fait;
}

test("sw.js, notification touchée : la page d'abord, sinon le service worker, sinon une fenêtre neuve", async () => {
  expect(await toucherDansSw({ repond: true, navigue: true })).toEqual(["devant", "dit /annonces/"]);
  expect(await toucherDansSw({ repond: false, navigue: true })).toEqual(["devant", "dit /annonces/", "conduit /annonces/"]);
  expect(await toucherDansSw({ repond: false, navigue: false })).toEqual(["devant", "dit /annonces/", "ouvre /annonces/"]);
  expect(await toucherDansSw(null)).toEqual(["ouvre /annonces/"]);
});

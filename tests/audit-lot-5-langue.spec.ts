import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import { ErreurDite, messageDuRefus, messageErreur } from "../src/lib/refus";
import { coordination, signInAs, type FakeProfile } from "./helpers/fakeSession";

// Audit du 30/12/2026, lot 5 (docs/spec-corrections-audit-lot-5.md), langue : aucun texte français ni anglais du serveur ne
// s'affiche en 中文 (57, 59), les noms de service sont traduits (58), les décimales suivent la langue (144). Tout est simulé.

const lire = (f: string) => readFileSync(f, "utf8");
const CLES = { fr: JSON.parse(lire("src/locales/fr.json")), zh: JSON.parse(lire("src/locales/zh-CN.json")) };
const tDe = (langue: "fr" | "zh") => ((cle: string, o?: { defaultValue?: string }) =>
  cle.split(".").reduce<unknown>((n, k) => (n as Record<string, unknown> | undefined)?.[k], CLES[langue]) ?? o?.defaultValue ?? cle) as unknown as TFunction;
const COORD: FakeProfile = { uid: "uid-langue", email: "ysaline@example.com", firstName: "Ysaline", lastName: "Morvan", ...coordination() };
const enChinois = (page: Page) => page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));

test("57 : chaque code renvoyé par les routes a sa phrase dans les deux langues", () => {
  const routes = ["push/notify-setlist", "push/notify-audience", "planning/release", "setlist/presentation"].map((r) => lire(`src/app/api/${r}/route.ts`)).join("\n");
  const codes = [...new Set([...routes.matchAll(/code: "(\w+)"/g)].map((m) => m[1]))];
  expect(codes.length).toBeGreaterThanOrEqual(9);
  for (const c of codes) {
    expect(CLES.fr.refus[c], c).toBeTruthy();
    expect(CLES.zh.refus[c], c).toMatch(/\p{Script=Han}/u);
  }
});

test("57 : un refus sans code garde ses mots en français, jamais en 中文", () => {
  const g = globalThis as { document?: unknown };
  const fr = tDe("fr"), zh = tDe("zh");
  expect(messageDuRefus(fr, 400, { error: "Texte trop long" }, "repli")).toBe("Texte trop long");
  expect(messageDuRefus(fr, 409, { error: "x", code: "dejaPrevenue" }, "repli")).toContain("déjà été envoyée");
  g.document = { documentElement: { lang: "zh-CN" } };
  try {
    expect(messageDuRefus(zh, 400, { error: "Texte trop long" }, "发送失败。")).toBe("发送失败。");
    expect(messageDuRefus(zh, 403, { error: "Action non autorisée" }, "发送失败。")).toBe("你没有权限进行此操作。");
    expect(messageDuRefus(zh, 409, { error: "x", code: "dejaPrevenue" }, "发送失败。")).toBe("今天已为此歌单发送过通知。");
  } finally { delete g.document; }
});

test("59 : réseau, droits, reste : la phrase vient des traductions, jamais de l'exception", () => {
  const t = tDe("fr");
  expect(messageErreur(t, new TypeError("Failed to fetch"), "repli")).toContain("réseau");
  expect(messageErreur(t, new Error("Délai dépassé (écriture)"), "repli")).toContain("réseau");
  expect(messageErreur(t, new Error("Missing or insufficient permissions."), "repli")).toContain("droit");
  expect(messageErreur(t, new Error("Erreur Firestore (HTTP 500)"), "repli")).toBe("repli");
  expect(messageErreur(t, new ErreurDite("Complet."), "repli")).toBe("Complet.");
});

const VEILLEE = {
  titre: "Veillée", type: "loisir", pour: "Groupe Paix", date: "2099-10-10", heure: "20:00", heureFin: "", dateFin: "", lieu: "", description: "", liens: [], images: [],
  placesMax: null, inscriptions: "aucune", inscriptionDebut: "", inscriptionFin: "", sansCompte: false, lienExterne: "", contact: "", organisateurUid: COORD.uid,
  organisateurNom: "Ysaline M.", epingle: false, expiresAt: null, inscrits: 0, createdAt: "2099-09-01T10:00:00Z", updatedAt: "2099-09-01T10:00:00Z",
};

test("58, 59 : en 中文, le public d'un évènement est traduit, et un enregistrement refusé se dit en chinois", async ({ page }) => {
  await enChinois(page);
  await signInAs(page, COORD, { "evenements/veillee": VEILLEE }, "/evenements/veillee");
  await expect(page.getByText("和平团契").first()).toBeVisible();
  await expect(page.getByText("Groupe Paix")).toHaveCount(0);
  await page.goto("/back-office/evenements/veillee/modifier");
  await expect(page.locator("#ev-pour option", { hasText: "和平团契" })).toHaveCount(1);
  await page.route("**/documents/evenements/veillee**", (route) => route.request().method() === "GET" ? route.fallback()
    : route.fulfill({ status: 403, json: { error: { message: "Missing or insufficient permissions." } } }));
  await page.locator("#ev-titre").fill("Veillée douce");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByText("你没有权限进行此操作。")).toBeVisible();
  await expect(page.locator("main").getByText(/insufficient/)).toHaveCount(0);
});

test("144 : l'usage écrit ses parts « 0.0% » en 中文", async ({ page }) => {
  await enChinois(page);
  await signInAs(page, { ...COORD, email: "tc328829@gmail.com" }, {}, "/songs"); // l'adresse d'ADMIN_EMAILS, comme usage-lecture
  await page.route("**/documents/usage/**", (route) => route.fulfill({ json: { name: "x", fields: {
    _actif: { mapValue: { fields: { j: { integerValue: "500" }, n: { integerValue: "0" } } } },
    "cmd.chant.pdf": { mapValue: { fields: { j: { integerValue: "62" }, n: { integerValue: "70" } } } },
  } } }));
  await page.goto("/back-office/usage");
  await expect(page.locator('[data-testid="ligne-usage"][data-cle="cmd.chant.pdf"] td').last()).toHaveText("12.4%");
});

import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirPartitions, ouvrirSommaire } from "./helpers/setlist";
import { canSetPresentationLink, estRegieDeLaSetlist } from "../src/lib/access";
import type { UserProfile } from "../src/types/user";
import type { FSSetlist } from "../src/types/setList";
import { parsePresentationUrl } from "../src/lib/setlist/presentationLink";
import { cliquerMenuSetlist } from "./helpers/menuSetlist";

// Chantier Régie (docs/spec-regie.md) : ce dont la régie se sert avant le
// culte, sur ordinateur, depuis la vue partitions de la setlist.
test.use({ permissions: ["clipboard-read", "clipboard-write"] });

const SETLIST_ID = "setlist-regie";
const REGIE: FakeProfile = {
  uid: "uid-regie",
  email: "regie@example.com",
  planningName: "Test R.",
  serviceRoles: { "Culte Francophone": ["regie"] },
};

/** Le lien « Présentation » : sous le titre, ou dans le menu ⋯ en deux volets (docs/spec-deux-volets.md, Q7). */
async function lienPresentation(page: Page) {
  const lien = page.getByRole("link", { name: "Présentation" });
  const plus = page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first();
  await expect(plus).toBeVisible();
  if ((await page.locator("#entete-setlist-dv").count()) === 0) return lien;
  await plus.click();
  return page.getByRole("menuitem", { name: "Présentation", exact: true });
}

const item = (over: Record<string, unknown>) => ({
  keyOverride: null,
  showChords: true,
  showPinyin: true,
  useJianpu: false,
  structureOverride: null,
  sectionNotes: {},
  notes: "",
  ...over,
});

function setlist(over: Record<string, unknown> = {}) {
  return {
    title: "Culte du 14 septembre",
    leader: "Présidence",
    category: "Culte Francophone",
    date: "2026-09-14",
    language: "mixed",
    notes: "",
    ownerId: "uid-owner",
    isPrivate: false,
    items: [
      // FR : couplet puis refrain repris deux fois.
      item({ songSlug: "abba-pere", position: 1, structureOverride: ["verse-2-0", "chorus-3-1", "chorus-3-2"] }),
      // ZH affiché sur son scan 简谱 : la copie ne dépend pas de l'écran.
      item({ songSlug: "一生爱你", position: 2, jianpuSheet: true, structureOverride: ["verse-2-0", "chorus-3-1"] }),
    ],
    ...over,
  };
}

async function openPartitions(page: Page, profile = REGIE, data = setlist()) {
  await signInAs(page, profile, { [`setlists/${SETLIST_ID}`]: data }, `/setlists/${SETLIST_ID}`);
  await ouvrirPartitions(page);
}

// T2 (docs/spec-exemples-usage.md, § 5) : dans l'en-tête de chant compact, la puce de 32 px (dimanche-17) devient un
// bouton icône de 44 px, nom gardé ; la disposition « partition » garde la puce.
test("« Copier les paroles » est un bouton icône de 44 px dans l'en-tête de chant, nom gardé (T2)", async ({ page }) => {
  await openPartitions(page);
  const bouton = page.locator('[data-outline-item="1"]').getByRole("button", { name: "Copier les paroles" });
  await expect(bouton).toBeVisible();
  const boite = (await bouton.boundingBox())!;
  expect([boite.width, boite.height]).toEqual([44, 44]);
});

test("bouton « Copier les paroles » : ordre joué, reprises comprises, ligne vide entre sections (FR)", async ({ page }) => {
  await openPartitions(page);
  await page.getByRole("button", { name: "Copier les paroles" }).first().click();
  const refrain = [
    "Abba Père, je suis à Toi, Abba Père, je suis à Toi,",
    "Abba Père, je suis à Toi, Abba Père, je suis à Toi.",
  ];
  const text = await page.evaluate(() => navigator.clipboard.readText());
  const blocks = text.split("\n\n");
  expect(blocks[0].split("\n")[0]).toBe("Bien avant le chant qui créa l'univers,");
  expect(text, "pas de nom de section").not.toMatch(/Couplet|Refrain/);
  expect(text, "pas d'accord").not.toMatch(/F#m/);
  // Le couplet a deux strophes : elles restent séparées par une ligne vide.
  expect(blocks.slice(-2), "le refrain repris est copié deux fois").toEqual([refrain.join("\n"), refrain.join("\n")]);
  await expect(page.getByRole("button", { name: "Copié" })).toBeVisible();
});

test.describe("sommaire", () => {
  // 1 600 px : la setlist en deux volets, le Sommaire à gauche (lot U5,
  // docs/spec-deux-volets.md, Q6 ; il remplace le « Déroulé »).
  test.use({ viewport: { width: 1600, height: 900 } });

  test("sur ordinateur, le sommaire liste chants et étapes jouées et y amène au clic", async ({ page }) => {
    await openPartitions(page);
    const sommaire = await ouvrirSommaire(page);
    const chant = (n: number) => sommaire.locator(`[data-sommaire="${n}"] [data-sommaire-chant]`);
    await expect(chant(1)).toHaveText("Abba Père");
    await expect(chant(2)).toHaveText("一生爱你");
    // Une pastille par étape jouée : le refrain repris deux fois, sans « ×2 ».
    const pastilles = sommaire.locator('[data-sommaire="1"] [data-pastille]');
    await expect(pastilles).toHaveText(["C1", "R", "R"]);

    // Aller au 2ᵉ chant : son en-tête vient se placer sous l'en-tête de la setlist.
    await chant(2).click();
    const song2 = page.locator('[data-outline-item="2"]');
    await expect.poll(async () => (await song2.boundingBox())!.y).toBeLessThan(250);
    // Le choix a refermé le panneau : on le rouvre.
    await ouvrirSommaire(page);
    await expect(chant(2)).toHaveAttribute("aria-current", "true");

    // Retour à une section précise du 1ᵉʳ chant.
    await pastilles.nth(1).click();
    const refrain = page.locator('[data-outline-item="1"] [data-section]').nth(1);
    await expect.poll(async () => (await refrain.boundingBox())!.y).toBeLessThan(250);
  });
});

test("sur tablette debout, pas de sommaire latéral", async ({ page }) => {
  // 768 × 1024 : la setlist G ; couchée, la tablette a les deux volets (docs/spec-deux-volets.md, Q1).
  await page.setViewportSize({ width: 768, height: 1024 });
  await openPartitions(page);
  await expect(page.locator('[data-section]').first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sommaire" })).toHaveCount(0);
});

test("bouton « Copier les paroles » : caractères puis pinyin, même sur un scan 简谱 (ZH)", async ({ page }) => {
  await openPartitions(page);
  await page.getByRole("button", { name: "Copier les paroles" }).nth(1).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.split("\n").slice(0, 2)).toEqual([
    "亲爱的宝贵耶稣，你爱何等的甘甜，",
    "qīn ài de bǎo guì yē sū nǐ ài hé děng de gān tián",
  ]);
  expect(text).toContain("\n\n一生爱你，一生敬拜你，一生爱你，一生荣耀你，\nyī shēng ài nǐ");
});

test.describe("lien de présentation", () => {
  const API = "**/api/setlist/presentation";
  const CANVA = "https://www.canva.com/design/DAG123/view";

  test("tout membre qui voit la setlist ouvre la présentation, sans pouvoir la changer", async ({ page }) => {
    const choriste: FakeProfile = { uid: "uid-ch", email: "ch@example.com", serviceRoles: { "Culte Francophone": ["chanteur"] } };
    await signInAs(page, choriste, { [`setlists/${SETLIST_ID}`]: setlist({ presentationUrl: CANVA }) }, `/setlists/${SETLIST_ID}`);
    const link = await lienPresentation(page);
    await expect(link).toHaveAttribute("href", CANVA);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("button", { name: /lien/ })).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: /lien/ })).toHaveCount(0);
  });

  test("un lien non https glissé dans la setlist n'est jamais affiché", async ({ page }) => {
    const choriste: FakeProfile = { uid: "uid-ch", email: "ch@example.com", serviceRoles: { "Culte Francophone": ["chanteur"] } };
    await signInAs(page, choriste, { [`setlists/${SETLIST_ID}`]: setlist({ presentationUrl: "javascript:alert(1)" }) }, `/setlists/${SETLIST_ID}`);
    await expect(page.getByRole("heading", { name: "Culte du 14 septembre" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Présentation" })).toHaveCount(0);
  });

  test("la régie ajoute le lien : envoyé au serveur avec son jeton, puis affiché", async ({ page }) => {
    await signInAs(page, REGIE, { [`setlists/${SETLIST_ID}`]: setlist() }, `/setlists/${SETLIST_ID}`);
    let sent: { body: unknown; auth: string | undefined } | null = null;
    await page.route(API, (route) => {
      sent = { body: route.request().postDataJSON(), auth: route.request().headers()["authorization"] };
      return route.fulfill({ json: { ok: true, presentationUrl: CANVA } });
    });
    await cliquerMenuSetlist(page, "Ajouter le lien de la présentation");
    const input = page.getByRole("textbox", { name: "Lien de la présentation" });

    // Un lien sans https:// est refusé avant tout envoi.
    await input.fill("canva.com/design/DAG123");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Le lien doit commencer par https://")).toBeVisible();
    expect(sent).toBeNull();

    await input.fill(CANVA);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("textbox", { name: "Lien de la présentation" })).toHaveCount(0);
    await expect(await lienPresentation(page)).toHaveAttribute("href", CANVA);
    expect(sent!.body).toEqual({ setlistId: SETLIST_ID, url: CANVA });
    expect(sent!.auth).toMatch(/^Bearer /);
  });

  test("le refus du serveur est expliqué", async ({ page }) => {
    await signInAs(page, REGIE, { [`setlists/${SETLIST_ID}`]: setlist() }, `/setlists/${SETLIST_ID}`);
    const refusal = "Seule la régie inscrite au planning ce jour-là peut ajouter ce lien.";
    await page.route(API, (route) => route.fulfill({ status: 403, json: { error: refusal } }));
    await cliquerMenuSetlist(page, "Ajouter le lien de la présentation");
    await page.getByRole("textbox", { name: "Lien de la présentation" }).fill(CANVA);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText(refusal)).toBeVisible();
    await expect(page.getByRole("link", { name: "Présentation" })).toHaveCount(0);
  });

  test("la route refuse un appel sans connexion", async ({ request }) => {
    const res = await request.post("/api/setlist/presentation", { data: { setlistId: SETLIST_ID, url: CANVA } });
    expect(res.status()).toBe(401);
  });
});

test.describe("régie de service (règle du serveur)", () => {
  test("la Régie de ce lieu dans l'organigramme pose le lien ; un nom de planning ne suffit pas (audit 84, 133)", () => {
    const u = { uid: "u-r", email: "r@example.com" };
    const culte = { id: "s", ownerId: "autre", date: "2026-09-14", category: "Culte Francophone", items: [] } as unknown as FSSetlist;
    const de = (p: Record<string, unknown>) => ({ uid: "u-r", planningName: "Test R.", serviceRoles: {}, ...p }) as unknown as UserProfile;
    const peut = (p: Record<string, unknown>, s = culte) => canSetPresentationLink(u, de(p), s, estRegieDeLaSetlist(de(p), s, true), true);
    expect(peut({ lieuxRegie: ["Culte Francophone"] })).toBe(true);
    expect(peut({ lieuxRegie: ["Campus"] }), "autre lieu").toBe(false);
    expect(peut({}), "le nom de planning seul").toBe(false);
    expect(peut({ lieuxRegie: ["Culte Francophone"] }, { ...culte, isPrivate: true }), "setlist privée").toBe(false);
  });

  test("seuls les liens https sont acceptés", () => {
    expect(parsePresentationUrl(" https://www.canva.com/design/x ")).toBe("https://www.canva.com/design/x");
    expect(parsePresentationUrl("https://docs.google.com/presentation/d/x")).toBe("https://docs.google.com/presentation/d/x");
    expect(parsePresentationUrl("http://canva.com/x")).toBeNull();
    expect(parsePresentationUrl("javascript:alert(1)")).toBeNull();
    expect(parsePresentationUrl("canva.com/x")).toBeNull();
    expect(parsePresentationUrl(`https://canva.com/${"x".repeat(2000)}`), "lien démesuré").toBeNull();
  });
});

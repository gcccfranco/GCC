import { expect, test, type Page } from "@playwright/test";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { ouvrirApp } from "./helpers/musiciens";
import { accordDuChiffre, ensuite, notesGardeesEtMouvantes, suitesUsuelles, tonaliteDesEtiquettes } from "../src/lib/harmonie/suites";

// Harmonie H5-1 (docs/spec-harmonie-accords.md) : porte 1, le panneau d'un accord touché dans la partition d'un chant
// montre son chiffre, Écouter et « Ensuite » ; jamais sur /accords. Les fonctions pures de suites.ts d'abord.

test("suitesUsuelles : 1 → 4, 5, 6m ; 7dim → 1 ; un degré inconnu → 1, 5", () => {
  expect(suitesUsuelles("1")).toEqual(["4", "5", "6m"]);
  expect(suitesUsuelles("7dim")).toEqual(["1"]);
  expect(suitesUsuelles("b7")).toEqual(["1", "5"]);
});

test("accordDuChiffre : lettres dans D, orthographe de la tonalité", () => {
  expect(accordDuChiffre("1", "D")).toBe("D");
  expect(accordDuChiffre("6m", "D")).toBe("Bm");
  expect(accordDuChiffre("4", "D")).toBe("G");
  expect(accordDuChiffre("b7", "D")).toBe("C");
  expect(accordDuChiffre("4", "F")).toBe("Bb");
  expect(accordDuChiffre("x", "D")).toBeNull();
});

test("notesGardeesEtMouvantes : G → Bm garde B D, G → F# ; D → G tout bouge ou presque", () => {
  expect(notesGardeesEtMouvantes("G", "Bm")).toEqual({ gardees: ["B", "D"], bougent: [{ de: "G", vers: "F#" }] });
  expect(notesGardeesEtMouvantes("C", "F#")!.gardees).toEqual([]);
  expect(notesGardeesEtMouvantes("xyz", "G")).toBeNull();
});

test("ensuite : au plus trois, l'accord réel d'abord, sans doublon", () => {
  expect(ensuite("1", "D").map((l) => l.chiffre)).toEqual(["4", "5", "6m"]);
  const avecReel = ensuite("1", "D", { accord: "A", chiffre: "5" });
  expect(avecReel.map((l) => l.chiffre)).toEqual(["5", "4", "6m"]);
  expect(avecReel[0].dansCeChant).toBe(true);
  expect(avecReel.filter((l) => l.dansCeChant)).toHaveLength(1);
});

test("ensuite : une basse ne double pas le degré (D puis G/B), le même degré n'est pas une suite (D puis Dsus4)", () => {
  expect(ensuite("1", "D", { accord: "G/B", chiffre: "4/6" }).map((l) => l.chiffre)).toEqual(["4/6", "5", "6m"]);
  expect(ensuite("1", "D", { accord: "Dsus4", chiffre: "1" }).map((l) => l.chiffre)).toEqual(["4", "5", "6m"]);
  expect(ensuite("1", "D", { accord: "D/F#", chiffre: "1/3" }).some((l) => l.dansCeChant)).toBe(false);
});

test("tonaliteDesEtiquettes : D capo 2 → C ; sans capo, la tonalité", () => {
  expect(tonaliteDesEtiquettes("D", 2)).toBe("C");
  expect(tonaliteDesEtiquettes("D")).toBe("D");
  expect(tonaliteDesEtiquettes(undefined, 2)).toBeUndefined();
});

test("suitesUsuelles : 1m → 4m, 5, b6", () => {
  expect(suitesUsuelles("1m")).toEqual(["4m", "5", "b6"]);
});

const sansAide = (page: Page) => page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
const panneau = (page: Page) => page.locator("[data-accord-panneau]");

async function toucher(page: Page, slug: string, zh: boolean) {
  await sansAide(page);
  if (zh) {
    await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
    await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  }
  await page.goto("/songs/" + encodeURIComponent(slug));
  const accord = page.locator("[data-section] [data-copy-line] [data-accord-touchable]").nth(2);
  await expect(accord).toBeVisible();
  // Page chinoise plus lourde au téléphone : un clic avant l'hydratation est perdu, on le refait.
  await expect(async () => {
    await accord.click();
    await expect(panneau(page)).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15000 });
}

for (const [slug, zh] of [["a-jamais-tu-es-saint", false], ["一切歌颂赞美", true]] as const) {
  test(`chant ${zh ? "ZH" : "FR"} : le panneau d'un accord montre le chiffre, Écouter et Ensuite`, async ({ page }) => {
    await toucher(page, slug, zh);
    await expect(panneau(page).locator("[data-accord-chiffre]")).toHaveText(zh ? /^[A-G][#b]?m? 调的 \S+$/ : /^\S+ dans [A-G][#b]?m?$/);
    await expect(panneau(page).getByRole("button", { name: zh ? "试听" : "Écouter" }).first()).toBeVisible();
    const ensuiteBtn = panneau(page).getByRole("button", { name: zh ? /^接下来/ : /^Ensuite/ });
    // Dépliée d'office (22/11/2026) : chaque suite dit en une ligne ce qui reste et ce qui bouge (« garde D F# ; A → B »).
    await expect(ensuiteBtn).toHaveAttribute("aria-expanded", "true");
    expect(await panneau(page).locator("[data-ensuite] li").count()).toBeGreaterThanOrEqual(1);
    await expect(panneau(page).locator("[data-ensuite] li").first()).toContainText(zh ? /保留|全部移动/ : /garde|tout bouge/);
    const lignes = await panneau(page).locator("[data-ensuite] li").allTextContents();
    expect(lignes.some((l) => (zh ? /(保留 [A-G][#b]?( [A-G][#b]?)*|全部移动)；[A-G][#b]? → [A-G]/ : /(garde [A-G][#b]?( [A-G][#b]?)*|tout bouge)\u00a0; [A-G][#b]? → [A-G]/).test(l)), lignes.join(" | ")).toBe(true);
    await ensuiteBtn.click();
    await expect(ensuiteBtn).toHaveAttribute("aria-expanded", "false");
    await expect(panneau(page).locator("[data-ensuite]")).toHaveCount(0);
  });
}

test("page /accords : pas de chiffre, pas d'Ensuite", async ({ page }) => {
  await sansAide(page);
  await page.goto("/accords?accord=D");
  await expect(page.locator("[data-accord-nom]").first()).toBeVisible();
  await expect(page.locator("[data-accord-chiffre]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Ensuite/ })).toHaveCount(0);
});

// H5-2 « Ici » : l'idée du passage de l'accord touché, une ligne sous Ensuite ; un appui ouvre la porte 2 au bloc du passage.
// Accords retenus (idées calculées, vues par un calcul hors page) : FR, G# (le 5) du refrain `chorus-4-3`, en C# (`?key`
// épingle la tonalité d'origine ; la recommandée est A) ; ZH, A (le 4) du couplet `verse-1-0`, « maj7 sur le 1 et le 4 ».
const AGNES: FakeProfile = { uid: "uid-agnes", email: "agnes@example.com", firstName: "Agnès", lastName: "T.", planningName: "Agnès T.", ...musicien("piano") };
const ICI = [
  { slug: "a-jamais-tu-es-saint", zh: false, cle: "C#", passage: "chorus-4-3", accord: "G#" },
  { slug: "一切歌颂赞美", zh: true, cle: "E", passage: "verse-1-0", accord: "A" },
] as const;

/** Le panneau de l'accord `c.accord` du passage `c.passage`. Lot BC, BC-7a : « Ici » a quitté la page du chant du site ;
 *  il se vérifie dans GCC Louange, sur une setlist où le chant est joué en `c.cle` (accords touchables, réglage allumé). */
async function toucherIci(page: Page, profil: FakeProfile, c: (typeof ICI)[number]) {
  await sansAide(page);
  await page.addInitScript((uid) => {
    localStorage.setItem("jianpu-sheet-pref", "never");
    localStorage.setItem("perf-role-preset", "pianiste");
    localStorage.setItem(`perf-idees-harmonie-${uid}`, "1");
  }, profil.uid);
  if (c.zh) await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  const setlist = {
    title: "Culte d'Ici", leader: "Présidence", category: "Culte Francophone", date: "2099-10-11", language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false,
    items: [{ songSlug: c.slug, position: 1, keyOverride: c.cle, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }],
  };
  await ouvrirApp(page, profil, { "setlists/setlist-ici": setlist }, "/musiciens/setlists/setlist-ici?chant=1");
  const accord = onStage(page, `[data-section-uids~="${c.passage}"] [data-accord-touchable="${c.accord}"]`).first();
  // Le passage peut être plus loin : on tourne les pages jusqu'à lui.
  for (let n = 0; n < 12 && !(await accord.isVisible()); n++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(400); }
  await accord.click();
  await expect(panneau(page)).toBeVisible();
}

for (const c of ICI) {
  test(`GCC Louange, chant ${c.zh ? "ZH" : "FR"} : « Ici » ferme le panneau et ouvre la porte 2 au bloc du passage`, async ({ page }) => {
    await toucherIci(page, AGNES, c);
    const ici = panneau(page).locator("[data-ici]");
    await expect(ici).toContainText(c.zh ? "这里：" : "Ici :");
    await expect(ici).toContainText("→");
    await page.screenshot({ path: test.info().outputPath("panneau-ici.png") });
    const nomIdee = (await ici.locator("span").last().innerText()).trim();
    await ici.click();
    await expect(panneau(page)).toHaveCount(0);
    const porte2 = page.locator("[data-idees-harmonie]");
    await expect(porte2).toBeVisible();
    // La carte de l'idée nommée par « Ici » (dépliée si elle était sous « Voir plus ») est à l'écran. (Sans accès Harmonie,
    // pas de « Ici » : AL-1 de harmonie-jianpu.spec.ts ; dans l'app, pas de nom touchable : louange-harmonie.spec.ts.)
    await expect(porte2.getByText(nomIdee).first()).toBeInViewport({ timeout: 10_000 });
    await page.screenshot({ path: test.info().outputPath("porte2-ici.png") });
  });
}

test("page /accords : pas de ligne « Ici »", async ({ page }) => {
  await sansAide(page);
  await page.goto("/accords?accord=D");
  await expect(page.locator("[data-accord-nom]").first()).toBeVisible();
  await expect(page.locator("[data-ici]")).toHaveCount(0);
});

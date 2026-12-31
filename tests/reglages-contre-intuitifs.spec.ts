import { expect, test, type Page } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, montrerIlots, ouvrirApp } from "./helpers/musiciens";
import { attendreMiseEnPage, onStage, ouvrirMenu } from "./helpers/louange";

// Corrections des deux apps installées, F2 (docs/spec-corrections-app-installee.md, « Pour reprendre ») : onze réglages
// contre-intuitifs, un test par correction (n° 6 : louange-sections-uniques.spec.ts). GCC Louange (app Musiciens) et le
// mode louange de GCC. Noms fictifs ; rien ne part dans la vraie base (Firestore simulé).

const ID = "setlist-reglages-f2";
const PIANISTE: FakeProfile = { uid: "uid-f2-piano", email: "f2-piano@example.com", firstName: "Anselme", lastName: "V.", planningName: "Anselme V.", ...musicien("piano") };
const GUITARISTE: FakeProfile = { uid: "uid-f2-guitare", email: "f2-guitare@example.com", firstName: "Bérénice", lastName: "V.", planningName: "Bérénice V.", ...musicien("guitare") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des réglages", leader: "Présidence", category: "Culte Francophone", date: "2099-06-06", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
};
const adresse = `/musiciens/setlists/${ID}?chant=1`;
const options = (page: Page) => page.locator("[data-options-affichage]");
const accords = (page: Page) => page.locator("[data-performance-mode] [data-accord-touchable]:not([aria-hidden=true] *)");
const lire = (page: Page, k: string) => page.evaluate((cle) => localStorage.getItem(cle), k);

async function ouvrirOptions(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await expect(options(page)).toBeVisible();
  return options(page);
}
async function fermerOptions(page: Page) {
  await page.keyboard.press("Escape");
  await expect(options(page)).toHaveCount(0);
}
/** « Je joue » des Options : l'instrument retenu, lu à droite du renvoi. */
const jeJoue = (page: Page) => options(page).locator('[data-option="jeJoue"]');
async function relancer(page: Page) {
  await page.reload();
  await attendreLecteur(page);
}

/** Mode louange de GCC (site), sur la setlist, en pianiste. */
async function ouvrirLouange(page: Page, profil: FakeProfile) {
  await page.addInitScript(() => { localStorage.setItem("perf-role-preset", "pianiste"); localStorage.setItem("accords-aide-vue", "1"); localStorage.setItem("jianpu-sheet-pref", "never"); });
  await signInAs(page, profil, docs, `/setlists/${ID}`);
  await page.getByRole("button", { name: /Mode Louange/ }).first().click();
  await attendreMiseEnPage(page);
}

test.describe("F2, réglages contre-intuitifs", () => {
  test("n° 1 : guitariste au capo 1, éteindre puis rallumer Paroles garde le capo (accords inchangés)", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("perf-capos", JSON.stringify({ "a-jamais-tu-es-saint": 1 })));
    await ouvrirApp(page, GUITARISTE, docs, adresse);
    await expect(accords(page).first()).toBeVisible();
    // En C#, capo 1 : des formes de C, sans dièse ni bémol (sans capo, chaque accord du ton en porterait un).
    // Première ouverture : le capo attend l'instrument du compte.
    await expect(accords(page).first(), "capo 1 en place").toHaveAttribute("data-accord-touchable", /^[^#b♯♭]+$/);
    const avant = await accords(page).first().getAttribute("data-accord-touchable");
    const o = await ouvrirOptions(page);
    await o.locator('[data-option="paroles"]').click();
    await expect(o.locator('[data-option="paroles"]')).toHaveAttribute("aria-checked", "false");
    await o.locator('[data-option="paroles"]').click();
    await fermerOptions(page);
    await expect(accords(page).first()).toHaveAttribute("data-accord-touchable", avant!);
  });

  test("n° 2 : toucher Accords ou Paroles garde l'instrument de « Je joue »", async ({ page }) => {
    await ouvrirApp(page, GUITARISTE, docs, adresse);
    const o = await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Guitariste");
    await o.locator('[data-option="accords"]').click();
    await expect(o.locator('[data-option="accords"]')).toHaveAttribute("aria-checked", "false");
    await o.locator('[data-option="paroles"]').click();
    await expect(jeJoue(page)).toContainText("Guitariste");
    await expect.poll(() => lire(page, `perf-role-preset-${GUITARISTE.uid}`)).toBe("guitariste");
  });

  test("n° 3 : la vue de l'instrument s'applique la première fois ; ensuite les choix restent, sauf si l'instrument change", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    await expect.poll(() => lire(page, `musiciens-vue-${PIANISTE.uid}`)).toBe("pianiste");
    let o = await ouvrirOptions(page);
    await o.locator('[data-option="unique"]').click();
    await o.locator('[data-option="paroles"]').click();
    await fermerOptions(page);
    await relancer(page);
    o = await ouvrirOptions(page);
    await expect(o.locator('[data-option="unique"]'), "l'ordre choisi reste").toHaveAttribute("aria-checked", "true");
    await expect(o.locator('[data-option="paroles"]'), "les paroles masquées restent").toHaveAttribute("aria-checked", "false");
    await fermerOptions(page);
    // L'instrument a changé depuis la dernière vue appliquée (ici, la batterie) : la vue du piano s'applique de nouveau.
    await page.evaluate((u) => localStorage.setItem(`musiciens-vue-${u}`, "batteur"), PIANISTE.uid);
    await relancer(page);
    o = await ouvrirOptions(page);
    await expect(o.locator('[data-option="played"]')).toHaveAttribute("aria-checked", "true");
    await expect(o.locator('[data-option="paroles"]')).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => lire(page, `musiciens-vue-${PIANISTE.uid}`)).toBe("pianiste");
  });

  test("n° 3, relecture : profil illisible (hors ligne), la vue retenue reste ; aucune vue du piano par défaut", async ({ page }) => {
    // Un chant seul : la page setlist, elle, demande le profil pour ouvrir (hors ligne, c'est la copie qui sert).
    await ouvrirApp(page, GUITARISTE, docs, "/musiciens/chants/a-jamais-tu-es-saint");
    let o = await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Guitariste");
    await o.locator('[data-option="unique"]').click();
    await fermerOptions(page);
    // Relancée sans réseau pour le profil (gardé en mémoire seulement) : posée après la base simulée, cette route l'emporte.
    await page.route(new RegExp(`firestore\\.googleapis\\.com/.*/documents/users/${GUITARISTE.uid}(\\?|$)`), (route) =>
      route.request().method() === "GET" ? route.abort("internetdisconnected") : route.fallback());
    await relancer(page);
    o = await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Guitariste");
    await expect(o.locator('[data-option="unique"]'), "l'ordre choisi reste").toHaveAttribute("aria-checked", "true");
    await expect.poll(() => lire(page, `musiciens-vue-${GUITARISTE.uid}`)).toBe("guitariste");
  });

  test("n° 3, relecture : deux instruments, la vue du profil ne revient pas après celle du planning, d'une page à l'autre", async ({ page }) => {
    // Jeudi 1er octobre 2026 ; au planning du culte du 4, Isaure est à la guitare. Son profil : piano et guitare.
    await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
    const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const louange = csv([
      ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
      ["04/10", "Léa M.", "Noé T.", "", "Ruth K.", "Isaure D.", "Tancrède D.", "", "", "", "", "", ""],
    ]);
    await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
      route.fulfill({ status: 200, contentType: "text/csv", body: new URL(route.request().url()).searchParams.get("sheet") === "Franco_Louange" ? louange : "" }));
    const DUO: FakeProfile = { uid: "uid-f2-duo", email: "f2-duo@example.com", firstName: "Isaure", lastName: "D.", planningName: "Isaure D.", ...musicien("piano", "guitare") };
    const docsDuo = { [`setlists/sl-duo`]: { ...docs[`setlists/${ID}`], title: "Culte du 4 octobre", date: "2026-10-04" } };
    const chantSeul = "/musiciens/chants/a-jamais-tu-es-saint";
    // 1. Un chant seul : la vue du profil (piano).
    await ouvrirApp(page, DUO, docsDuo, chantSeul);
    await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Pianiste");
    await fermerOptions(page);
    // 2. La setlist du culte où elle sert à la guitare : la vue du planning s'applique ; elle choisit ensuite son ordre.
    await page.goto("/musiciens/setlists/sl-duo?chant=1");
    await attendreLecteur(page);
    let o = await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Guitariste", { timeout: 15_000 });
    await o.locator('[data-option="unique"]').click();
    await fermerOptions(page);
    // 3. De retour sur un chant seul : la vue du profil, déjà appliquée, ne revient pas ; ses choix restent.
    await page.goto(chantSeul);
    await attendreLecteur(page);
    o = await ouvrirOptions(page);
    await expect(jeJoue(page)).toContainText("Guitariste");
    await expect(o.locator('[data-option="unique"]')).toHaveAttribute("aria-checked", "true");
  });

  // Timothée, 18/12/2026 : « pas besoin de la vue choriste et président sur le site principal aussi ».
  test("site : « Je joue » ne propose plus Présidence ni Choriste ; une vue « choriste » retenue avant se lit comme aucune", async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem("accords-aide-vue", "1"); localStorage.setItem("jianpu-sheet-pref", "never"); });
    await page.addInitScript((u) => { localStorage.setItem(`perf-role-preset-${u}`, "choriste"); localStorage.setItem(`perf-role-asked-${u}`, "1"); }, PIANISTE.uid);
    await signInAs(page, PIANISTE, docs, `/setlists/${ID}`);
    await page.getByRole("button", { name: /Mode Louange/ }).first().click();
    await attendreMiseEnPage(page);
    await expect(onStage(page, "[data-section]").first()).toBeVisible();
    // Plus de vue « paroles seules » : les accords et leur interrupteur sont là, comme pour tout le monde.
    await expect(accords(page).first()).toBeAttached();
    const menu = await ouvrirMenu(page, "affichage");
    await expect(menu.getByRole("switch", { name: "Accords" })).toBeVisible();
    await page.keyboard.press("Escape");
    const roles = await ouvrirMenu(page, "jejoue");
    for (const nom of ["Pianiste", "Guitariste", "Batteur"]) await expect(roles.getByRole("button", { name: new RegExp(`^${nom}`) })).toBeVisible();
    for (const nom of ["Présidence", "Choriste"]) await expect(roles.getByRole("button", { name: new RegExp(`^${nom}`) })).toHaveCount(0);
    for (const nom of ["Pianiste", "Guitariste", "Batteur"]) await expect(roles.getByRole("button", { name: new RegExp(`^${nom}`) })).toHaveAttribute("aria-pressed", "false");
  });

  test("n° 4 : Accords éteint dans GCC Louange reste éteint au lancement suivant", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    const o = await ouvrirOptions(page);
    await o.locator('[data-option="accords"]').click();
    await fermerOptions(page);
    await expect(accords(page)).toHaveCount(0);
    await expect.poll(() => lire(page, `perf-show-chords-${PIANISTE.uid}`)).toBe("0");
    await relancer(page);
    await expect(onStage(page, "[data-section]").first()).toBeVisible();
    await expect(accords(page)).toHaveCount(0);
    await ouvrirOptions(page);
    await expect(options(page).locator('[data-option="accords"]')).toHaveAttribute("aria-checked", "false");
  });

  test("n° 4 : Transitions et « Voir mes annotations » éteints dans le mode louange de GCC restent éteints à la réouverture", async ({ page }) => {
    await ouvrirLouange(page, PIANISTE);
    let outils = await ouvrirMenu(page, "outils");
    await outils.getByRole("switch", { name: "Transitions" }).click();
    await outils.getByRole("switch", { name: "Voir mes annotations" }).click();
    await expect.poll(() => lire(page, `perf-show-transitions-${PIANISTE.uid}`)).toBe("0");
    await expect.poll(() => lire(page, `perf-show-annotations-${PIANISTE.uid}`)).toBe("0");
    await page.reload();
    await page.getByRole("button", { name: /Mode Louange/ }).first().click();
    await attendreMiseEnPage(page);
    outils = await ouvrirMenu(page, "outils");
    await expect(outils.getByRole("switch", { name: "Transitions" })).toHaveAttribute("aria-checked", "false");
    await expect(outils.getByRole("switch", { name: "Voir mes annotations" })).toHaveAttribute("aria-checked", "false");
  });

  test("n° 5 : un seul « Idées d'harmonie », allumé par défaut ; éteint sur les pages, il l'est aussi dans le mode louange", async ({ page }) => {
    await ouvrirLouange(page, PIANISTE);
    const noms = onStage(page, "button[data-section-nom-bouton]");
    await expect(noms.first(), "allumé par défaut : les noms de section sont des boutons").toBeVisible({ timeout: 15_000 });
    // Éteint sur les pages (réglage d'appareil), sans valeur du compte : le mode louange le lit.
    await page.evaluate((u) => { localStorage.setItem("gcc-harmonie-idees", "0"); localStorage.removeItem(`perf-idees-harmonie-${u}`); }, PIANISTE.uid);
    await page.reload();
    await page.getByRole("button", { name: /Mode Louange/ }).first().click();
    await attendreMiseEnPage(page);
    await expect(onStage(page, "[data-section]").first()).toBeVisible();
    await expect(noms).toHaveCount(0);
    // Rallumé dans le mode louange : les deux clés suivent.
    const outils = await ouvrirMenu(page, "outils");
    await outils.getByRole("switch", { name: "Idées d'harmonie" }).click();
    await expect.poll(() => lire(page, "gcc-harmonie-idees")).toBe("1");
    await expect.poll(() => lire(page, `perf-idees-harmonie-${PIANISTE.uid}`)).toBe("1");
  });

  test("n° 7 : l'ordre porte les mots de GCC, en français et en chinois", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    let o = await ouvrirOptions(page);
    await expect(o.locator('[data-option="played"]')).toHaveText("Tout le chant");
    await expect(o.locator('[data-option="unique"]')).toHaveText("Une fois chacune");
    await expect(o.locator('[data-option="structure"]')).toHaveText("Plan");
    await fermerOptions(page);
    await page.evaluate(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await relancer(page);
    o = await ouvrirOptions(page);
    await expect(o.locator('[data-option="played"]')).toHaveText("完整顺序");
    await expect(o.locator('[data-option="unique"]')).toHaveText("每段一次");
    await expect(o.locator('[data-option="structure"]')).toHaveText("只看结构");
  });

  test("n° 8 : « Partition » n'a plus qu'un sens ; le style se nomme « Style », et le style gravé « Imprimée »", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    const o = await ouvrirOptions(page);
    await expect(o.getByText("Partition", { exact: true }), "aucun libellé visible « Partition » sur la page des Options").toHaveCount(0);
    await expect(o.locator('[data-option="style"]')).toHaveText("Style");
    await o.locator('[data-option="style"]').click();
    await expect(o.locator("[data-options-sous]")).toContainText("Imprimée");
    await expect(o.locator("[data-options-sous]").getByText("Partition", { exact: true })).toHaveCount(0);
  });

  test("n° 9 : Outils, « Copier mes setlists pour le hors-ligne » est une action lisible en entier", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="outils"]').click();
    const ligne = page.locator('[data-panneau-musiciens="panneau-outils"] [data-outil="horsLigne"]');
    await expect(ligne).toBeVisible();
    await expect(ligne).toContainText("Copier mes setlists pour le hors-ligne");
    expect(await ligne.getAttribute("role"), "pas un interrupteur").toBeNull();
    const coupe = await ligne.locator("span.flex-1").evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(coupe, "le libellé n'est pas coupé").toBe(false);
  });

  // Vu au simulateur le 17/12 (iPhone 18 Pro) : « 和声建议 » se coupait en « 和 » / « 声建议 » à côté de l'interrupteur.
  test("Outils : la glose chinoise d'« Idées d'harmonie » ne se coupe pas au milieu", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    await montrerIlots(page);
    await page.locator('[data-ilot-bouton="outils"]').click();
    const glose = page.locator('[data-panneau-musiciens="panneau-outils"] [data-outil="idees"]').getByText("和声建议", { exact: true });
    await expect(glose).toBeVisible();
    expect(await glose.evaluate((el) => el.getClientRects().length), "la glose tient sur une seule ligne").toBe(1);
  });

  test("n° 10 : plus de « Mode d'affichage : Pages » dans les Options", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    const o = await ouvrirOptions(page);
    await expect(o.locator('[data-option="pages"]')).toHaveCount(0);
    await expect(o.getByText(/Mode d.affichage/)).toHaveCount(0);
  });

  test("n° 11 : Thème, les trois choix visibles ; un toucher choisit celui qu'il nomme", async ({ page }) => {
    await ouvrirApp(page, PIANISTE, docs, adresse);
    const o = await ouvrirOptions(page);
    const theme = o.getByRole("radiogroup", { name: "Thème" });
    for (const nom of ["Clair", "Sombre", "Sépia"]) await expect(theme.getByRole("radio", { name: nom })).toBeVisible();
    await expect(theme.getByRole("radio", { name: "Clair" })).toHaveAttribute("aria-checked", "true");
    await theme.getByRole("radio", { name: "Sépia" }).click();
    await expect(theme.getByRole("radio", { name: "Sépia" })).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("[data-performance-mode]")).toHaveAttribute("data-sepia", "");
    await theme.getByRole("radio", { name: "Sombre" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(theme.getByRole("radio", { name: "Clair" })).toHaveAttribute("aria-checked", "false");
  });
});

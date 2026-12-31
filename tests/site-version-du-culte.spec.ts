import { readFileSync } from "node:fs";
import { expect, test, type Page, type Request } from "@playwright/test";
import { BASE_URL_NAV2 } from "../playwright.config";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreMiseEnPage, onStage, ouvrirOptions } from "./helpers/louange";
import { montrerIlots } from "./helpers/musiciens";
import { ouvrirPartitions } from "./helpers/setlist";

// Lot BC, BC-6 (docs/spec-ma-version-gcc-louange.md) : le site GCC ne garde que la préparation officielle. « Pour moi »
// du Crayon (page de la setlist, page du chant), le menu « Je lis » et le partage d'une partition n'y sont plus ; ils
// restent dans GCC Louange (`/musiciens`). Décision de Timothée du 18/12/2026 : le site affiche toujours la version du
// culte, jamais ma partition ni une partition partagée, qui restent dans la base et se lisent dans l'app.
// Navigation 2.0, base simulée, noms fictifs. Spec d'agencement (cinq projets) : le Crayon est dans la barre ou dans « ⋯ ».

test.use({ baseURL: BASE_URL_NAV2 });

const ID = "setlist-site-culte";
const MUSICIENNE: FakeProfile = { uid: "uid-site-musicienne", email: "site-musicienne@example.com", firstName: "Hermance", lastName: "D.", planningName: "Hermance D.", ...musicien("piano") };
const AMI: FakeProfile = { uid: "uid-site-ami", email: "site-ami@example.com", firstName: "Lubin", lastName: "S.", planningName: "Lubin S.", ...musicien("guitare") };
/** Règle le culte (elle a créé la setlist) sans être musicienne : elle n'a pas GCC Louange. */
const PRESIDENTE: FakeProfile = { uid: "uid-site-presidente", email: "site-presidente@example.com", firstName: "Sixtine", lastName: "B.", planningName: "Sixtine B." };

const FR = "abba-pere";
const ZH = "一切歌颂赞美";
const ABBA = readFileSync(`content/songs/${FR}.cho`, "utf8");
const YIQIE = readFileSync(`content/songs/${ZH}.cho`, "utf8");
// Trois versions d'une même ligne : celle du culte, la mienne, celle qu'on m'a partagée (le chant dit « planait »).
const CULTE_FR = ABBA.replace("planait sur la", "glissait sur la");
const MIENNE_FR = ABBA.replace("planait sur la", "flottait sur la");
const PARTAGEE_FR = ABBA.replace("planait sur la", "voguait sur la");
// Le chant dit « 我们高声 » ; chaque caractère a son élément (pinyin dessous) : on cherche le caractère changé, que le chant n'a nulle part.
const CULTE_ZH = YIQIE.replace("我们高声", "我们大声");
const MIENNE_ZH = YIQIE.replace("我们高声", "我们同声");

const item = (slug: string, position: number, contentOverride: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "", contentOverride });
const SETLIST_DOC = `setlists/${ID}`;
const partition = (qui: FakeProfile, slug: string, base: string, content: string, sharedWith: string[] = []) => ({
  [`partitions/${qui.uid}__${slug}`]:
    { ownerUid: qui.uid, ownerName: qui.planningName, base, content, structure: null, key: null, traits: [], sharedWith, sharedTraits: false, updatedAt: new Date("2026-12-01T10:00:00Z") },
});
/** La base : la setlist adaptée par la présidence, ma partition des deux chants, et celle qu'un ami me partage. */
const DOCS: Record<string, Record<string, unknown>> = {
  [SETLIST_DOC]: {
    title: "Culte du site", leader: "Sixtine B.", category: "Culte Francophone", date: "2099-05-03", language: "mixed", notes: "",
    ownerId: PRESIDENTE.uid, isPrivate: false, items: [item(FR, 1, CULTE_FR), item(ZH, 2, CULTE_ZH)],
  },
  ...partition(MUSICIENNE, FR, CULTE_FR, MIENNE_FR),
  ...partition(MUSICIENNE, ZH, CULTE_ZH, MIENNE_ZH),
  ...partition(AMI, FR, CULTE_FR, PARTAGEE_FR, [MUSICIENNE.uid]),
};
const CHOIX = `partitions/${MUSICIENNE.uid}__choix`;

const chant = (page: Page, position: number) => page.locator(`[data-outline-item="${position}"]`);
const ligne = (page: Page, mot: string | RegExp) => page.locator("[data-copy-line]", { hasText: mot }).filter({ visible: true });
const lu = (page: Page, mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot }).first();
const jeLis = (page: Page) => page.getByRole("button", { name: /^(Je lis|我在看)/ });
const versionLue = (page: Page) => page.locator("[data-je-joue-partition]");
const ecrituresPartitions = (db: { writes: { path: string }[] }) => db.writes.filter((w) => w.path.startsWith("partitions"));

/** Capture à regarder à l'œil (PW_CAPTURES=<dossier>), une par disposition. */
async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // fin des fondus
  await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}
async function preparer(page: Page, qui: FakeProfile) {
  await page.addInitScript((uid) => {
    localStorage.setItem("jianpu-sheet-pref", "never");
    localStorage.setItem("accords-aide-vue", "1");
    localStorage.setItem("perf-barre-vue", "1");
    localStorage.setItem(`perf-role-asked-${uid}`, "1");
    localStorage.setItem("perf-retouche-aide-vue", "1");
  }, qui.uid);
}
/** La page de la setlist du site, vue Partitions. Rend la main une fois ma partition lue par la page (elle la lit encore,
 *  pour les traits du lecteur) : une absence vérifiée avant ne prouverait rien, l'ancien code l'affichait juste après. */
async function ouvrirSetlist(page: Page, qui: FakeProfile, docs: Record<string, Record<string, unknown>> = DOCS) {
  await preparer(page, qui);
  const lue = page.waitForResponse((r) => r.request().method() === "GET" && decodeURIComponent(r.url()).includes(`partitions/${qui.uid}__${FR}`), { timeout: 30_000 });
  const db = await signInAs(page, qui, docs, `/setlists/${ID}`);
  await ouvrirPartitions(page);
  await expect(chant(page, 1)).toBeVisible();
  await lue;
  await page.waitForTimeout(300); // la partition lue arrive à la page
  return db;
}
/** La page d'un chant du site, compte restauré, `mot` à l'écran : elle ne lit plus aucune partition (l'ancien code les
 *  lisait à ce moment-là et les affichait). Les absences vérifiées ensuite ont donc un sens. */
async function allerAuChant(page: Page, adresse: string, mot: string, qui: FakeProfile = MUSICIENNE) {
  const partitions: string[] = [];
  const noter = (r: Request) => { if (decodeURIComponent(r.url()).includes("/partitions/")) partitions.push(r.url()); };
  page.on("request", noter);
  const session = page.waitForResponse((r) => decodeURIComponent(r.url()).includes(`users/${qui.uid}`), { timeout: 30_000 });
  await page.goto(adresse);
  await session;
  await expect(ligne(page, mot).first()).toBeVisible();
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(500); // le temps qu'une lecture de partition, s'il y en avait une, parte
  page.off("request", noter);
  expect(partitions, "la page du chant ne lit aucune partition").toEqual([]);
}
/** Le Crayon du site n'est ni dans la barre ni dans le menu « ⋯ ». */
async function sansCrayon(page: Page) {
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
  await expect(page.getByRole("button", { name: "Crayon", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitemcheckbox", { name: "Crayon" })).toHaveCount(0);
  await page.keyboard.press("Escape");
}
/** Le Crayon de l'app : son bouton est dans l'îlot, ou dans Outils quand la place manque. */
async function entrerCrayonApp(page: Page) {
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await expect(page.locator("[data-crayon-barre]").first()).toBeVisible();
}
async function ouvrirVersionLue(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-options-affichage] [data-option="lecture"]').click();
  await expect(versionLue(page)).toBeVisible();
}

// Chaque test ouvre le site puis l'app Musiciens, que `next dev` compile à la première visite : les 30 s par défaut
// tombaient pendant ce chargement, avant même les attentes de 30 s écrites plus bas.
test.describe.configure({ timeout: 90_000 });

test.describe("BC-6 : retiré du site, toujours dans GCC Louange", () => {
  test("« Pour moi » du Crayon, page de la setlist : une musicienne qui ne règle pas la setlist n'a plus de Crayon sur le site ; dans l'app, Crayon › Accord et Paroles", async ({ page }) => {
    await ouvrirSetlist(page, MUSICIENNE);
    await sansCrayon(page);
    await expect(page.locator("[data-barre-crayon]")).toHaveCount(0);
    await capture(page, "bc6-setlist-musicienne");

    await page.goto(`/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "flottait")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
    await montrerIlots(page);
    await entrerCrayonApp(page);
    await page.locator("[data-retouche-bascule] button").click();
    await expect(page.locator("[data-outils-retouche]").getByRole("button")).toHaveText(["Accord", "Paroles"]);
    await expect(onStage(page, "[data-ligne-crayon]").first()).toBeVisible();
  });

  test("« Pour moi » du Crayon, page du chant : plus de Crayon sur le site, même connecté ; dans l'app, le chant seul garde Accord et Paroles", async ({ page }) => {
    await preparer(page, MUSICIENNE);
    await signInAs(page, MUSICIENNE, DOCS, `/songs/${FR}`);
    await allerAuChant(page, `/songs/${FR}`, "planait sur la");
    await expect(page.getByRole("button", { name: "Crayon", exact: true })).toHaveCount(0);
    await expect(page.locator("[data-barre-crayon]")).toHaveCount(0);
    await capture(page, "bc6-chant-fr");

    await page.goto(`/musiciens/chants/${FR}`);
    await expect(lu(page, "flottait")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
    await montrerIlots(page);
    await entrerCrayonApp(page);
    await page.locator("[data-retouche-bascule] button").click();
    await expect(page.locator("[data-outils-retouche]").getByRole("button")).toHaveText(["Accord", "Paroles"]);
  });

  test("menu « Je lis » : absent de la setlist et du chant sur le site, avec ma partition et une partition partagée dans la base ; dans l'app, Options › Version lue les propose", async ({ page }) => {
    await ouvrirSetlist(page, MUSICIENNE);
    await expect(ligne(page, "glissait sur la").first()).toBeVisible();
    await expect(jeLis(page)).toHaveCount(0);
    await expect(page.locator("[data-ma-partition-ligne], [data-partitions-partagee-ligne]")).toHaveCount(0);
    await allerAuChant(page, `/songs/${FR}`, "planait sur la");
    await expect(jeLis(page)).toHaveCount(0);

    await page.goto(`/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "flottait")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
    await ouvrirVersionLue(page);
    await expect(versionLue(page).getByRole("radio")).toHaveText([/Ma partition/, /Celle du culte/, /Partition de Lubin S\./, /Le chant d'origine/]);
    await expect(versionLue(page).getByRole("radio", { name: "Ma partition" })).toHaveAttribute("aria-checked", "true");
  });

  test("partage d'une partition : ni « Partager ma partition… » ni « Garder une copie » sur le site ; dans l'app, les deux sont sous Version lue", async ({ page }) => {
    await ouvrirSetlist(page, MUSICIENNE, { ...DOCS, [CHOIX]: { choices: { [FR]: AMI.uid }, partageTout: [] } });
    await expect(ligne(page, "glissait sur la").first()).toBeVisible();
    // « Partager ma partition… » était une entrée du menu « Je lis », « Garder une copie » une ligne sous lui.
    await expect(jeLis(page)).toHaveCount(0);
    await expect(page.getByText(/Partager ma partition/)).toHaveCount(0);
    await expect(page.getByText("Garder une copie")).toHaveCount(0);
    await allerAuChant(page, `/songs/${FR}`, "planait sur la");
    await expect(jeLis(page)).toHaveCount(0);
    await expect(page.getByText(/Partager ma partition/)).toHaveCount(0);
    await expect(page.getByText("Garder une copie")).toHaveCount(0);

    await page.goto(`/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "voguait"), "l'app lit la partition partagée que j'ai choisie").toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
    await ouvrirVersionLue(page);
    await expect(page.locator("[data-garder-copie]")).toBeVisible();
    await page.locator("[data-partager-partition]").click();
    await expect(page.locator('[data-testid="partage-feuille"]')).toBeVisible();
  });
});

test.describe("BC-6, décision du 18/12/2026 : le site affiche toujours la version du culte", () => {
  test("chant FR : vue Partitions et page du chant lisent la version du culte, pas ma partition ; l'app lit la mienne", async ({ page }) => {
    const db = await ouvrirSetlist(page, MUSICIENNE);
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: "glissait sur la" })).toBeVisible();
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: /flottait|voguait|planait/ })).toHaveCount(0);
    // La ligne que le culte a changée garde son signe ; aucune ligne « moi ».
    await expect(chant(page, 1).locator('[data-marque="culte"]', { hasText: "glissait" })).toBeVisible();
    await expect(page.locator('[data-marque="moi"]')).toHaveCount(0);

    // La page du chant, ouverte de la setlist : sa version ; ouverte seule : le chant.
    await allerAuChant(page, `/songs/${FR}?setlist=${encodeURIComponent(JSON.stringify(ID))}&item=1`, "glissait sur la");
    await expect(ligne(page, /flottait|voguait/)).toHaveCount(0);
    await allerAuChant(page, `/songs/${FR}`, "planait sur la");
    await expect(ligne(page, /flottait|voguait|glissait/)).toHaveCount(0);

    await page.goto(`/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "flottait"), "GCC Louange lit ma partition").toBeVisible({ timeout: 30_000 });
    expect(ecrituresPartitions(db), "rien ne s'écrit ni ne se supprime dans mes partitions").toEqual([]);
    expect(db.doc(`partitions/${MUSICIENNE.uid}__${FR}`)?.content, "ma partition reste dans la base").toBe(MIENNE_FR);
  });

  test("chant FR, partition partagée choisie : le site reste sur la version du culte ; l'app lit celle qu'on m'a partagée", async ({ page }) => {
    const db = await ouvrirSetlist(page, MUSICIENNE, { ...DOCS, [CHOIX]: { choices: { [FR]: AMI.uid }, partageTout: [] } });
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: "glissait sur la" })).toBeVisible();
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: /flottait|voguait/ })).toHaveCount(0);
    await allerAuChant(page, `/songs/${FR}?setlist=${encodeURIComponent(JSON.stringify(ID))}&item=1`, "glissait sur la");
    await expect(ligne(page, /flottait|voguait/)).toHaveCount(0);

    await page.goto(`/musiciens/setlists/${ID}?chant=1`);
    await expect(lu(page, "voguait")).toBeVisible({ timeout: 30_000 });
    expect(db.doc(CHOIX), "mon choix reste dans la base").toMatchObject({ choices: { [FR]: AMI.uid } });
  });

  test("chant ZH : le site lit la version du culte, l'app lit ma partition", async ({ page }) => {
    await ouvrirSetlist(page, MUSICIENNE);
    await expect(chant(page, 2).locator("[data-copy-line]", { hasText: "大" })).toBeVisible();
    await expect(chant(page, 2).locator("[data-copy-line]", { hasText: "同" })).toHaveCount(0);
    await allerAuChant(page, `/songs/${encodeURIComponent(ZH)}?setlist=${encodeURIComponent(JSON.stringify(ID))}&item=2`, "大");
    await expect(ligne(page, "同")).toHaveCount(0);
    await capture(page, "bc6-chant-zh");

    await page.goto(`/musiciens/setlists/${ID}?chant=2`);
    await expect(lu(page, "同")).toBeVisible({ timeout: 30_000 });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: "大" })).toHaveCount(0);
  });

  test("ancienne « Ma version » de la setlist (versions/{uid}) : le site lit la version du culte", async ({ page }) => {
    const ancienne = { [`${SETLIST_DOC}/versions/${MUSICIENNE.uid}`]: { name: "Hermance D.", items: { [FR]: { content: ABBA.replace("planait sur la", "dansait sur la"), structure: null, shared: false } }, choices: {} } };
    const { [`partitions/${MUSICIENNE.uid}__${FR}`]: _sans, ...sansPartition } = DOCS;
    await ouvrirSetlist(page, MUSICIENNE, { ...sansPartition, ...ancienne });
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: "glissait sur la" })).toBeVisible();
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: "dansait" })).toHaveCount(0);
    await expect(jeLis(page)).toHaveCount(0);
  });

  test("lecteur encore servi par le site (?louange=1) : la version du culte, sans « Version lue »", async ({ page }) => {
    await preparer(page, MUSICIENNE);
    await signInAs(page, MUSICIENNE, DOCS, `/setlists/${ID}?louange=1`);
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await expect(lu(page, "glissait")).toBeVisible({ timeout: 30_000 });
    await expect(onStage(page, "[data-copy-line]").filter({ hasText: /flottait|voguait/ })).toHaveCount(0);
    await ouvrirOptions(page);
    await expect(versionLue(page)).toHaveCount(0);
    await expect(page.getByText("Version lue")).toHaveCount(0);
  });
});

test.describe("BC-6 : « Adapter » reste sur le site, pour tout le culte", () => {
  test("qui règle la setlist garde le Crayon : la retouche s'écrit dans la setlist, sans question « Pour moi / Pour tout le culte », jamais dans une partition", async ({ page }) => {
    const db = await ouvrirSetlist(page, PRESIDENTE);
    const bouton = page.getByRole("button", { name: "Crayon", exact: true });
    await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
    if (await bouton.isVisible()) await bouton.click();
    else {
      await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().click();
      await page.getByRole("menuitemcheckbox", { name: "Crayon" }).click();
    }
    await expect(page.getByText("La retouche vaut pour tout le culte")).toBeVisible();
    const barre = page.locator("[data-barre-crayon]");
    await expect(barre.getByRole("button")).toHaveText(["Accord", "Paroles", "Terminé"]);
    await capture(page, "bc6-setlist-crayon-du-culte");

    await barre.getByRole("button", { name: "Paroles" }).click();
    await chant(page, 1).getByRole("button").filter({ hasText: "glissait sur la" }).first().click();
    const feuille = page.getByRole("dialog");
    const champ = feuille.getByRole("textbox").first();
    await champ.fill((await champ.inputValue()).replace("glissait", "veillait"));
    await feuille.getByRole("button", { name: /^Valider/ }).last().click();
    const enregistrer = feuille.getByRole("button", { name: "Valider", exact: true });
    if (await enregistrer.isVisible().catch(() => false)) await enregistrer.click();
    await expect(page.locator("[data-choix-destination]")).toHaveCount(0);
    await expect(feuille).toHaveCount(0);

    await expect.poll(() => String((db.doc(SETLIST_DOC)?.items as { contentOverride?: string }[])[0].contentOverride)).toContain("veillait sur la");
    expect(ecrituresPartitions(db), "aucune partition écrite").toEqual([]);
    await expect(chant(page, 1).locator("[data-copy-line]", { hasText: "veillait sur la" })).toBeVisible();
  });
});

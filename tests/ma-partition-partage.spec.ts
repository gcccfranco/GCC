import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeDb, type FakeProfile } from "./helpers/fakeSession";
import { onStage } from "./helpers/louange";
import { attendreLecteur, montrerIlots } from "./helpers/musiciens";

// Ma partition, tranche MP-4 (docs/spec-ma-partition.md, « Partage ») : la feuille « Partager ma partition », la
// lecture d'une partition partagée, le retrait du partage, « toutes mes partitions ». Lot BC, BC-6
// (docs/spec-ma-version-gcc-louange.md) : le partage n'est plus sur le site ; ces tests passent par GCC Louange
// (Options d'affichage › Version lue), en complément de tests/app-musiciens-partage.spec.ts, et le dernier vérifie
// l'absence sur le site. Base simulée, deux comptes fictifs. Agencement (feuille du bas) : dans SPECS_GRAND_ECRAN.

const AMBRE: FakeProfile = {
  uid: "uid-ambre", email: "ambre.quere@example.invalid", firstName: "Ambre", lastName: "Quéré", planningName: "Ambre Q.",
  serviceRoles: { "Culte Francophone": ["musicien"] }, ...musicien("piano"),
};
const BASTIEN: FakeProfile = {
  uid: "uid-bastien", email: "bastien.roussel@example.invalid", firstName: "Bastien", lastName: "Roussel", planningName: "Bastien R.",
  serviceRoles: { "Culte Francophone": ["musicien"] }, ...musicien("guitare"),
};
/** Le document `users/{uid}` d'un compte, tel que l'autre session le lit (équipes comprises : l'app est réservée aux musiciens). */
const profilDoc = ({ uid: _uid, ...reste }: FakeProfile) => reste;

const ABBA = readFileSync("content/songs/abba-pere.cho", "utf8");
const ZH = readFileSync("content/songs/一生爱你.cho", "utf8");
const MA_ABBA = ABBA.replace("planait", "flottait");
const MON_ZH = ZH.replace("宝", "寶");

const partition = (owner: FakeProfile, slug: string, base: string, content: string, sharedWith: string[] = []) => [
  `partitions/${owner.uid}__${slug}`,
  { ownerUid: owner.uid, ownerName: owner.planningName, base, content, structure: null, key: null, traits: [], sharedWith, sharedTraits: false, updatedAt: new Date("2026-11-02T10:00:00Z") },
] as const;
const [CHEMIN_ABBA, DOC_ABBA] = partition(AMBRE, "abba-pere", ABBA, MA_ABBA);
const [CHEMIN_ZH, DOC_ZH] = partition(AMBRE, "一生爱你", ZH, MON_ZH);

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([
    ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
    ["04/10", "Ambre Q.", "", "", "Bastien R.", "", "", "", "", "", "", "", ""],
  ]),
};
const SERVICE = {
  title: "Culte du 4 octobre", leader: "Ambre Q.", category: "Culte Francophone", date: "2026-10-04", language: "fr", notes: "",
  ownerId: AMBRE.uid, isPrivate: false,
  items: [{ songSlug: "abba-pere", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }],
};
const DOCS_DE_AMBRE = { [`users/${BASTIEN.uid}`]: profilDoc(BASTIEN), "setlists/partage-sl": SERVICE };

const enParoles = (page: Page) => page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
const feuille = (page: Page) => page.locator('[data-testid="partage-feuille"]');
const case_ = (page: Page, nom: string) => feuille(page).getByRole("checkbox", { name: nom, exact: true });
const lu = (page: Page, mot: string) => onStage(page, "[data-copy-line]").filter({ hasText: mot }).first();
const versions = (page: Page) => page.locator("[data-je-joue-partition]");
const chantSeul = (slug: string) => `/musiciens/chants/${encodeURIComponent(slug)}`;

async function capture(page: Page, name: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.waitForTimeout(600); // fin des animations : la capture montre l'état stable
  await page.screenshot({ path: `${dir}/${name}-${test.info().project.name}.png` });
}

/** GCC Louange, en paroles, le lecteur prêt et ses îlots montrés. */
async function ouvrir(page: Page, qui: FakeProfile, docs: Record<string, Record<string, unknown>>, vers: string, db?: FakeDb) {
  await enParoles(page);
  await page.addInitScript((uid) => {
    localStorage.setItem("perf-barre-vue", "1");
    localStorage.setItem(`perf-role-asked-${uid}`, "1");
    localStorage.setItem("perf-retouche-aide-vue", "1");
  }, qui.uid);
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const nom = new URL(route.request().url()).searchParams.get("sheet") ?? "";
    return route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[nom] ?? "" });
  });
  const base = await signInAs(page, qui, docs, vers, db);
  await attendreLecteur(page);
  await montrerIlots(page);
  return base;
}
/** Une seconde session (autre compte) de l'app sur la même base. */
async function autreSession(browser: Browser, page: Page, qui: FakeProfile, vers: string, db: FakeDb, docs: Record<string, Record<string, unknown>> = {}) {
  const { defaultBrowserType: _ignore, ...use } = test.info().project.use as Record<string, unknown>;
  const contexte = await browser.newContext({ ...(use as object), baseURL: new URL(page.url()).origin });
  const p = await contexte.newPage();
  await ouvrir(p, qui, docs, vers, db);
  return { page: p, fermer: () => contexte.close() };
}
async function ouvrirVersionLue(page: Page) {
  await montrerIlots(page);
  await page.locator('[data-ilot-bouton="options"]').click();
  await page.locator('[data-options-affichage] [data-option="lecture"]').click();
  await expect(versions(page)).toBeVisible();
}
async function ouvrirLaFeuille(page: Page) {
  await ouvrirVersionLue(page);
  await page.locator("[data-partager-partition]").click();
  await expect(feuille(page)).toBeVisible();
}
/** Une retouche au Crayon de l'app : « Modifier accords et paroles », « Paroles », la ligne, ses paroles changées, « Valider ». */
async function retoucher(page: Page, de: string, vers: string) {
  await montrerIlots(page);
  const annoter = page.locator('[data-ilot-bouton="annoter"]');
  if (await annoter.count()) await annoter.click();
  else {
    await page.locator('[data-ilot-bouton="outils"]').click();
    await page.locator('[data-outil="annoter"]').click();
  }
  await page.locator("[data-retouche-bascule] button").click();
  await page.locator('[data-outil-retouche="paroles"]').click();
  await onStage(page, "[data-ligne-crayon]").filter({ hasText: de }).first().click();
  const f = page.locator("[data-vaul-drawer][role=dialog]");
  const champ = f.locator("textarea");
  await champ.fill((await champ.inputValue()).replace(de, vers));
  await f.getByRole("button", { name: "Valider", exact: true }).click();
  await f.getByRole("button", { name: "Valider", exact: true }).click();
  await expect(f).toBeHidden();
}

test("A partage sa partition avec B ; B la lit sous « Partition de A » et suit une retouche de A", async ({ page, browser }) => {
  const db = await ouvrir(page, AMBRE, { ...DOCS_DE_AMBRE, [CHEMIN_ABBA]: DOC_ABBA }, chantSeul("abba-pere"));
  await expect(lu(page, "flottait")).toBeVisible({ timeout: 20_000 });
  await ouvrirLaFeuille(page);
  await feuille(page).getByRole("searchbox").fill("Bastien");
  await case_(page, "Bastien R.").click();
  await expect.poll(() => db.doc(CHEMIN_ABBA)?.sharedWith).toEqual([BASTIEN.uid]);
  await expect(case_(page, "Bastien R.")).toBeChecked();
  await expect(feuille(page).getByRole("switch", { name: "Inclure mes traits" })).not.toBeChecked();
  await feuille(page).getByRole("button", { name: "Fermer" }).click();
  await expect(feuille(page)).toHaveCount(0);

  const b = await autreSession(browser, page, BASTIEN, chantSeul("abba-pere"), db, { [`users/${AMBRE.uid}`]: profilDoc(AMBRE) });
  try {
    await expect(lu(b.page, "planait")).toBeVisible({ timeout: 20_000 });
    await ouvrirVersionLue(b.page);
    await versions(b.page).getByRole("radio", { name: "Partition de Ambre Q." }).click();
    await expect(lu(b.page, "flottait")).toBeVisible();
    await expect.poll(() => db.doc(`partitions/${BASTIEN.uid}__choix`)).toMatchObject({ choices: { "abba-pere": AMBRE.uid } });

    // A retouche à son tour : B, qui rouvre le chant, suit.
    await retoucher(page, "flottait", "glissait");
    await expect.poll(() => String(db.doc(CHEMIN_ABBA)?.content)).toContain("glissait");
    await b.page.reload();
    await expect(lu(b.page, "glissait")).toBeVisible({ timeout: 30_000 });
  } finally {
    await b.fermer();
  }
});

test("A retire le partage : B, sans copie, retombe sur le chant d'origine", async ({ page, browser }) => {
  const db = await ouvrir(page, AMBRE, {
    ...DOCS_DE_AMBRE,
    [CHEMIN_ABBA]: { ...DOC_ABBA, sharedWith: [BASTIEN.uid] },
    [`partitions/${BASTIEN.uid}__choix`]: { choices: { "abba-pere": AMBRE.uid }, partageTout: [] },
  }, chantSeul("abba-pere"));
  await ouvrirLaFeuille(page);
  await expect(case_(page, "Bastien R.")).toBeChecked();
  await case_(page, "Bastien R.").click();
  await expect.poll(() => db.doc(CHEMIN_ABBA)?.sharedWith).toEqual([]);

  const b = await autreSession(browser, page, BASTIEN, chantSeul("abba-pere"), db, { [`users/${AMBRE.uid}`]: profilDoc(AMBRE) });
  try {
    await expect(lu(b.page, "planait")).toBeVisible({ timeout: 20_000 });
    await expect(onStage(b.page, "[data-copy-line]").filter({ hasText: "flottait" })).toHaveCount(0);
    await b.page.locator('[data-ilot-bouton="options"]').click();
    await expect(b.page.locator("[data-options-affichage]")).toBeVisible();
    await expect(b.page.getByText("Partition de Ambre Q.")).toHaveCount(0);
  } finally {
    await b.fermer();
  }
});

test("« toutes mes partitions » : les partitions présentes, puis une partition neuve, sont partagées avec B", async ({ page }) => {
  const db = await ouvrir(page, AMBRE, { ...DOCS_DE_AMBRE, [CHEMIN_ZH]: DOC_ZH }, chantSeul("一生爱你"));
  await ouvrirLaFeuille(page);
  await feuille(page).getByRole("searchbox").fill("Bastien");
  await case_(page, "Bastien R.").click();
  await feuille(page).getByRole("checkbox", { name: "Partager toutes mes partitions avec cette personne : Bastien R.", exact: true }).click();
  await expect.poll(() => db.doc(`partitions/${AMBRE.uid}__choix`)?.partageTout).toEqual([BASTIEN.uid]);
  await expect.poll(() => db.doc(CHEMIN_ZH)?.sharedWith).toEqual([BASTIEN.uid]);

  // Une partition neuve (une première retouche sur un autre chant) la reçoit à sa création.
  await page.goto(chantSeul("abba-pere"));
  await attendreLecteur(page);
  await expect(lu(page, "planait")).toBeVisible({ timeout: 20_000 });
  await retoucher(page, "planait", "flottait");
  await expect.poll(() => db.doc(CHEMIN_ABBA)?.sharedWith).toEqual([BASTIEN.uid]);

  // Décocher « toutes » retire B des deux, et du document de choix.
  await page.locator("[data-crayon-barre]").getByRole("button", { name: "Terminé" }).click();
  await ouvrirLaFeuille(page);
  await feuille(page).getByRole("checkbox", { name: "Partager toutes mes partitions avec cette personne : Bastien R.", exact: true }).click();
  await expect.poll(() => db.doc(`partitions/${AMBRE.uid}__choix`)?.partageTout).toEqual([]);
  await expect.poll(() => db.doc(CHEMIN_ZH)?.sharedWith).toEqual([]);
});

test("un partage qui échoue se dit, et la phrase part au partage suivant réussi", async ({ page }) => {
  const db = await ouvrir(page, AMBRE, { ...DOCS_DE_AMBRE, [CHEMIN_ZH]: DOC_ZH }, chantSeul("一生爱你"));
  await ouvrirLaFeuille(page);
  await feuille(page).getByRole("searchbox").fill("Bastien");
  await case_(page, "Bastien R.").click();
  await expect(case_(page, "Bastien R.")).toBeChecked();
  // La lecture de « toutes mes partitions » est refusée.
  const refus = (url: URL) => url.hostname === "firestore.googleapis.com" && url.pathname.endsWith("documents:runQuery");
  await page.route(refus, (route) =>
    route.request().postData()?.includes('"ownerUid"') ? route.fulfill({ status: 403, contentType: "application/json", body: "{}" }) : route.fallback());
  const toutes = feuille(page).getByRole("checkbox", { name: "Partager toutes mes partitions avec cette personne : Bastien R.", exact: true });
  await toutes.click();
  await expect(feuille(page).getByRole("alert")).toHaveText("Le partage n'a pas été enregistré. Réessaie.");
  await expect(toutes).not.toBeChecked();
  await capture(page, "partage-echec");
  await page.unroute(refus);
  await toutes.click();
  await expect(toutes).toBeChecked();
  await expect(feuille(page).getByRole("alert")).toHaveCount(0);
  await expect.poll(() => db.doc(`partitions/${AMBRE.uid}__choix`)?.partageTout).toEqual([BASTIEN.uid]);
});

test("chant ZH : B lit la partition de A, avec son texte chinois", async ({ page, browser }) => {
  const db = await ouvrir(page, AMBRE, { ...DOCS_DE_AMBRE, [CHEMIN_ZH]: DOC_ZH }, chantSeul("一生爱你"));
  await ouvrirLaFeuille(page);
  await feuille(page).getByRole("searchbox").fill("Bastien");
  await case_(page, "Bastien R.").click();
  await expect.poll(() => db.doc(CHEMIN_ZH)?.sharedWith).toEqual([BASTIEN.uid]);
  await capture(page, "partage-feuille-zh");

  const b = await autreSession(browser, page, BASTIEN, chantSeul("一生爱你"), db, { [`users/${AMBRE.uid}`]: profilDoc(AMBRE) });
  try {
    await ouvrirVersionLue(b.page);
    await versions(b.page).getByRole("radio", { name: "Partition de Ambre Q." }).click();
    await expect(lu(b.page, "寶")).toBeVisible();
  } finally {
    await b.fermer();
  }
});

test("la feuille, dans une setlist : l'équipe du service (moi exclu), les traits, la feuille du bas à toutes les tailles", async ({ page }) => {
  const db = await ouvrir(page, AMBRE, { ...DOCS_DE_AMBRE, [CHEMIN_ABBA]: DOC_ABBA }, "/musiciens/setlists/partage-sl?chant=1");
  await ouvrirLaFeuille(page);
  const ouverte = feuille(page);
  await expect(ouverte.getByText("Partager ma partition", { exact: true }).first()).toBeVisible();
  await expect(ouverte.getByText("Ce dimanche avec toi")).toBeVisible();
  await expect(case_(page, "Bastien R.")).toBeVisible();
  await expect(case_(page, "Ambre Q.")).toHaveCount(0);
  await expect(page.getByTestId("partage-popover"), "dans l'app, jamais le popover du site").toHaveCount(0);
  const fermer = ouverte.getByRole("button", { name: "Fermer" });
  expect((await fermer.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  expect(Math.round((await fermer.boundingBox())!.height * 100) / 100).toBeGreaterThanOrEqual(44); // 43,99997 : arrondi du moteur
  await capture(page, "partage-feuille");

  await case_(page, "Bastien R.").click();
  await expect.poll(() => db.doc(CHEMIN_ABBA)?.sharedWith).toEqual([BASTIEN.uid]);
  await ouverte.getByRole("switch", { name: "Inclure mes traits" }).click();
  await expect.poll(() => db.doc(CHEMIN_ABBA)?.sharedTraits).toBe(true);
  await fermer.click();
  await expect(feuille(page)).toHaveCount(0);
});

test("BC-6, sur le site : ni « Partager ma partition… », ni « Garder une copie », ni la partition qu'on m'a partagée ; le partage reste dans la base", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accords-aide-vue", "1"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const [mien, doc] = partition(BASTIEN, "abba-pere", ABBA, ABBA.replace("planait", "voguait"));
  const db = await signInAs(page, BASTIEN, {
    [`users/${AMBRE.uid}`]: profilDoc(AMBRE),
    [CHEMIN_ABBA]: { ...DOC_ABBA, sharedWith: [BASTIEN.uid] },
    [mien]: doc,
    [`partitions/${BASTIEN.uid}__choix`]: { choices: { "abba-pere": AMBRE.uid }, partageTout: [] },
  }, "/songs/abba-pere");
  await expect(page.locator("[data-copy-line]", { hasText: "planait" }).first()).toBeVisible();
  await expect(page.locator("[data-copy-line]", { hasText: /flottait|voguait/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Je lis/ })).toHaveCount(0);
  await expect(page.getByText(/Partager ma partition|Garder une copie|Partition de Ambre/)).toHaveCount(0);
  await expect(feuille(page)).toHaveCount(0);
  expect(db.writes.filter((w) => w.path.startsWith("partitions/"))).toEqual([]);
  expect(db.doc(CHEMIN_ABBA)?.sharedWith).toEqual([BASTIEN.uid]);
});

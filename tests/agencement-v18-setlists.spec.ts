import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { enTete, estGrandEcran, estTelephone, interdireDialoguesNatifs, ongletsRail, verifierAgencement } from "./helpers/agencement";

// Agencement v18, tranche T9 — App Setlists et Mes services (docs/spec-agencement-v18.md, A9 et
// A11) : l'en-tête commun (titre, sous-titre, « + Nouvelle setlist ») au-dessus des deux volets,
// la liste en carte, ses vues dans le rail (À venir · Archives · Mes setlists, À venir · Passés) ;
// la fiche de droite se titre en h2 de 22 px. « + Nouvelle setlist » : pilule à libellé dès
// 768 px, rond sur téléphone. Cinq projets (`agencement-v18-*` est dans SPECS_GRAND_ECRAN).
// Feuilles Google, Firestore et date simulés ; personnes fictives.

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const ENTETE_CULTE = ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"];
const culte = (date: string, pres: string, piano: string) =>
  [date, pres, "Noé T.", "Inès V.", piano, "Samuel K.", "Paul D.", "Marc A.", "Rémi K.", "Hélène W.", "Jun L.", "", ""];
const FEUILLES: Record<string, string> = {
  Franco_Louange: csv([
    ENTETE_CULTE,
    culte("27/09", "Léa M.", "Ruth K."),
    culte("04/10", "Léa M.", "Ruth K."),
    culte("11/10", "Noé T.", "Yann B."),
    culte("18/10", "Hugo L.", "Ruth K."),
  ]),
};

const RUTH: FakeProfile = { uid: "uid-ruth", email: "ruth@example.com", planningName: "Ruth K.", serviceRoles: { "Culte Francophone": ["musicien"] } };

const item = (songSlug: string, position: number) => ({
  songSlug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false,
  structureOverride: null, sectionNotes: {}, notes: "",
});
const setlist = (title: string, date: string, leader: string) => ({
  title, leader, category: "Culte Francophone", date, language: "mixed", notes: "", ownerId: "uid-owner",
  isPrivate: false, items: [item("hosanna", 1), item("abba-pere", 2)],
});
const DOCS = {
  "setlists/sl-1": setlist("Culte du 4 octobre", "2026-10-04", "Léa M."),
  "setlists/sl-2": setlist("Culte du 18 octobre", "2026-10-18", "Hugo L."),
};

/** Jeudi 1er octobre 2026. */
async function ouvrir(page: Page, adresse: string, docs: Record<string, Record<string, unknown>> = DOCS) {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const feuille = new URL(route.request().url()).searchParams.get("sheet") ?? "";
    return route.fulfill({ status: 200, contentType: "text/csv", body: FEUILLES[feuille] ?? "" });
  });
  await signInAs(page, RUTH, docs, adresse);
}

const liste = (page: Page) => page.locator('[data-volet="liste"]');
const detail = (page: Page) => page.locator('[data-volet="detail"]');
/** Le bloc des deux volets (ou de la liste seule) : il prend toute la zone. */
const volets = (page: Page) => liste(page).locator("..");
/** Setlists n'a deux volets qu'en grand ; sinon la liste est posée à la marge, son rail en tête. */
const blocSetlists = (page: Page, info: TestInfo) => (estGrandEcran(info) ? volets(page) : ongletsRail(page).locator(".."));
const ligneSetlist = (page: Page, titre: string) => page.getByRole("link", { name: new RegExp(titre) }).first();

async function capture(page: Page, nom: string) {
  const dir = process.env.PW_CAPTURES;
  if (!dir) return;
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await page.screenshot({ path: `${dir}/${nom}-${test.info().project.name}.png` });
}

/** La liste est une carte en relief (rayon 16 px, ombre), l'en-tête au-dessus des deux volets. */
async function verifierDeuxVolets(page: Page, taille = "22px") {
  const l = liste(page);
  expect(await l.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
  // Recette C : la liste est un groupe qui se détache de la page, par son aplat blanc en clair, par son ombre en sombre.
  expect(await l.evaluate((el) => getComputedStyle(el).boxShadow !== "none" || getComputedStyle(el).backgroundColor !== getComputedStyle(document.body).backgroundColor)).toBe(true);
  const [bEntete, bListe, bDetail] = await Promise.all([enTete(page).boundingBox(), l.boundingBox(), detail(page).boundingBox()]);
  expect(bEntete!.y + bEntete!.height, "l'en-tête au-dessus de la liste").toBeLessThanOrEqual(bListe!.y + 1);
  expect(bEntete!.y + bEntete!.height, "… et au-dessus de la fiche").toBeLessThanOrEqual(bDetail!.y + 1);
  expect(bListe!.x + bListe!.width, "la fiche à droite de la liste").toBeLessThan(bDetail!.x);
  // La fiche ne pose plus de marge (R10) : son contenu part à l'écart de la carte, et son haut est celui de la carte.
  const titre = detail(page).getByRole("heading", { level: 2 }).first();
  expect(await titre.evaluate((el) => getComputedStyle(el).fontSize), `la fiche : un h2 de ${taille}`).toBe(taille);
  const ecart = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ecart-volets")));
  expect(Math.abs(bDetail!.x - (bListe!.x + bListe!.width) - ecart)).toBeLessThanOrEqual(1);
}

test.describe("Setlists (A9)", () => {
  test("l'en-tête « Setlists » : h1 à la marge, sous-titre, au-dessus de la liste qui n'a plus de titre", async ({ page }, info) => {
    await ouvrir(page, "/setlists");
    await expect(ligneSetlist(page, "Culte du 4 octobre")).toBeVisible();
    await expect(enTete(page).getByRole("heading", { level: 1, name: "Setlists", exact: true })).toBeVisible();
    await expect(enTete(page).getByText("Les chants prévus pour chaque service", { exact: true })).toBeVisible();
    // V3 (validation du 07/11/2026) : sans setlist choisie, la première est montrée d'emblée : deux volets pleine zone.
    await verifierAgencement(page, { contenu: blocSetlists(page, info), onglets: { rail: 1, pilules: 0 } });
    // Plus de titre dans la liste ; les vues dans le rail.
    await expect(page.getByRole("heading", { name: "Setlists" })).toHaveCount(1);
    const rail = ongletsRail(page).filter({ visible: true });
    await expect(rail).toHaveCount(1);
    await expect(rail.getByRole("tab", { name: "À venir" })).toHaveAttribute("aria-selected", "true");
    await rail.getByRole("tab", { name: "Archives" }).click();
    await expect(rail.getByRole("tab", { name: "Archives" })).toHaveAttribute("aria-selected", "true");
    await expect.poll(() => new URL(page.url()).searchParams.get("tab")).not.toBeNull();
    expect((await enTete(page).boundingBox())!.y + 1, "le titre au-dessus du rail").toBeLessThan((await rail.boundingBox())!.y);
  });

  test("jeu B : le rail à la largeur de son contenu (pleine largeur au téléphone), « Mes services » en pilule, aucun <select>", async ({ page }, info) => {
    await ouvrir(page, "/setlists");
    await expect(ligneSetlist(page, "Culte du 4 octobre")).toBeVisible();
    const rail = ongletsRail(page).filter({ visible: true });
    const largeur = (await rail.boundingBox())!.width;
    if (estTelephone(info)) {
      expect(largeur, "pleine largeur au téléphone").toBeGreaterThan(page.viewportSize()!.width - 48);
    } else {
      expect(largeur, "à la largeur du contenu").toBeLessThanOrEqual(420);
    }
    const mes = page.getByRole("button", { name: "Mes services", exact: true });
    const avant = await mes.getAttribute("aria-pressed");
    expect(["true", "false"]).toContain(avant);
    await mes.click();
    await expect(mes).toHaveAttribute("aria-pressed", avant === "true" ? "false" : "true");
    await expect(mes).not.toContainText("✓");
    expect(await page.locator("select:visible:not(form select)").count(), "aucun <select> hors formulaire").toBe(0);
    // Le filtre de catégorie est un Menu : au repos « Tous les services », une catégorie choisie le met à l'encre.
    const menu = page.locator("[data-menu]").filter({ hasText: "Tous les services" });
    await expect(menu).toBeVisible();
    await expect(menu).not.toHaveAttribute("data-pose", "");
    await menu.click();
    await expect(page.getByRole("menu")).toBeVisible();
    const premiere = page.getByRole("menu").getByRole("menuitemradio").nth(1);
    const nom = (await premiere.innerText()).trim();
    await premiere.click();
    const pose = page.locator("[data-menu][data-pose]");
    await expect(pose).toContainText(nom);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await pose.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menu").getByRole("menuitemradio", { name: "Tous les services" }).click();
    await expect(page.locator("[data-menu][data-pose]")).toHaveCount(0);
  });

  test("l'onglet « Mes setlists » garde son cadenas à 360 px, sans coupure (dimanche-25)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await ouvrir(page, "/setlists");
    await expect(ligneSetlist(page, "Culte du 4 octobre")).toBeVisible();
    const onglet = ongletsRail(page).filter({ visible: true }).getByRole("tab", { name: /Mes setlists/ });
    await expect(onglet.locator("svg").first()).toBeVisible();
    const mesure = await onglet.evaluate((el) => ({ coupe: el.scrollWidth > el.clientWidth + 1, hauteur: el.getBoundingClientRect().height }));
    expect(mesure.coupe, "l'onglet ne déborde pas").toBe(false);
    expect(mesure.hauteur, "le libellé tient sur une ligne").toBeLessThan(60);
    await capture(page, "v18-setlists-cadenas-360");
  });

  test("deux volets : la liste en carte, l'en-tête au-dessus des deux, l'aperçu en h2 de 22 px (grands écrans)", async ({ page }, info) => {
    test.skip(!estGrandEcran(info), "deux volets : ordinateur et tablette couchée");
    // Une setlist choisie (`?apercu=`) : les deux volets ; sans elle, la liste seule dans la colonne (largeurs-b4).
    await ouvrir(page, "/setlists?apercu=sl-1");
    await expect(detail(page).getByRole("heading", { level: 2, name: "Culte du 4 octobre" })).toBeVisible();
    await verifierDeuxVolets(page);
    // Recette C : le rail, la recherche et les filtres sont des contrôles posés sur le gris, dans l'en-tête, au-dessus
    // de la carte (seule la liste est un groupe blanc).
    await expect(liste(page).locator('[data-onglets="rail"]')).toHaveCount(0);
    await expect(liste(page).getByRole("searchbox")).toHaveCount(0);
    const bListe = (await liste(page).boundingBox())!;
    for (const controle of [ongletsRail(page).filter({ visible: true }), page.getByRole("searchbox")]) {
      await expect(controle).toBeVisible();
      const b = (await controle.boundingBox())!;
      expect(b.y + b.height, "le contrôle au-dessus de la carte").toBeLessThanOrEqual(bListe.y + 1);
    }
    // B13 (CI-17) : une même rangée a un seul bord droit : « Mode Louange », dernier des boutons de l'aperçu, finit au bord droit de la dernière carte de l'aperçu
    // (la carte d'équipe ici ; seule, la carte des chants prend toute la rangée).
    const droiteCartes = await detail(page).locator(".apercu-colonnes").evaluate((g) =>
      Math.max(...[...g.children].map((c) => c.getBoundingClientRect().right)));
    const bLouange = (await detail(page).getByRole("link", { name: /Mode Louange/i }).boundingBox())!;
    // Volet étroit : les boutons passent sous le titre, à gauche (rangée à part) ; la règle vaut quand ils sont sur sa rangée.
    const bTitre = (await detail(page).getByRole("heading", { level: 2 }).boundingBox())!;
    if (bLouange.y < bTitre.y + bTitre.height) {
      expect(Math.abs(bLouange.x + bLouange.width - droiteCartes), "les boutons au bord droit des cartes de l'aperçu").toBeLessThanOrEqual(1);
    } else {
      expect(bLouange.x + bLouange.width, "boutons sous le titre : dans la largeur des cartes").toBeLessThanOrEqual(droiteCartes + 1);
    }
    await capture(page, "v18-setlists");
  });

  test("« + Nouvelle setlist » : pilule à libellé dans l'en-tête dès 768 px, rond sur téléphone", async ({ page }, info) => {
    await ouvrir(page, "/setlists");
    await expect(ligneSetlist(page, "Culte du 4 octobre")).toBeVisible();
    const bouton = page.getByRole("link", { name: "Nouvelle setlist" });
    await expect(bouton).toHaveCount(1);
    await expect(bouton).toBeVisible();
    await expect(bouton).toHaveAttribute("href", /^\/setlists\/new\/?$/);
    const b = (await bouton.boundingBox())!;
    if (estTelephone(info)) {
      expect(Math.round(b.width), "un rond de 52 px").toBe(52);
      expect(Math.round(b.height)).toBe(52);
      await expect(bouton.getByText("Nouvelle setlist")).toHaveClass(/sr-only/);
      const fenetre = page.viewportSize()!;
      expect(b.x + b.width, "en bas à droite").toBeGreaterThan(fenetre.width - 30);
      expect(b.y).toBeGreaterThan(fenetre.height / 2);
    } else {
      await expect(enTete(page).getByRole("link", { name: "Nouvelle setlist" })).toBeVisible();
      await expect(bouton).toContainText("Nouvelle setlist");
      const titre = (await enTete(page).locator("h1").boundingBox())!;
      expect(b.x, "à droite du titre").toBeGreaterThan(titre.x + titre.width);
    }
  });

  test("rien à venir : une seule « Nouvelle setlist », celle de l'en-tête (R7)", async ({ page }) => {
    await ouvrir(page, "/setlists", {});
    await expect(page.getByText("Aucun culte à venir.", { exact: true })).toBeVisible();
    const bouton = page.getByRole("link", { name: "Nouvelle setlist" });
    await expect(bouton).toHaveCount(1);
    await expect(bouton).toBeVisible();
    await capture(page, "v18-setlists-vide");
  });

  test("en 中文 : l'en-tête traduit", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await ouvrir(page, "/setlists");
    await expect(enTete(page).getByText("每次服事预备的诗歌", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "新建歌单" })).toHaveCount(1);
  });
});

test.describe("Mes services (A11)", () => {
  test("l'en-tête « Mes services » : h1 à la marge, le nom et le nombre à venir, la liste sans titre", async ({ page }) => {
    await ouvrir(page, "/mes-services");
    await expect(page.getByRole("link", { name: /Culte Franco.*4 oct/ })).toBeVisible();
    await expect(enTete(page).getByRole("heading", { level: 1, name: "Mes services", exact: true })).toBeVisible();
    await expect(enTete(page).getByText("Les dates où Ruth K. apparaît dans les plannings · 2 à venir", { exact: true })).toBeVisible();
    await verifierAgencement(page, { contenu: volets(page), onglets: { rail: 1, pilules: 0 } });
    await expect(page.getByRole("heading", { name: "Mes services" })).toHaveCount(1);
    // Aucune action principale ici.
    await expect(page.getByRole("link", { name: /^Nouvel/ })).toHaveCount(0);
    const rail = ongletsRail(page).filter({ visible: true });
    await expect(rail.getByRole("tab", { name: "À venir" })).toHaveAttribute("aria-selected", "true");
    await rail.getByRole("tab", { name: "Passés" }).click();
    await expect(page.getByRole("link", { name: /Culte Franco.*27 sept/ })).toBeVisible();
  });

  test("« n à venir » se lit en entier quand le sous-titre est coupé (fenêtre de 360 px, tous appareils)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await ouvrir(page, "/mes-services");
    await expect(page.getByRole("link", { name: /Culte Franco.*4 oct/ })).toBeVisible();
    const sousTitre = enTete(page).locator("p").first();
    await expect(sousTitre).toHaveText("Les dates où Ruth K. apparaît dans les plannings · 2 à venir");
    const mesure = await sousTitre.evaluate((p) => {
      const coupe = [p, ...p.querySelectorAll("*")].some((el) => el.scrollWidth > el.clientWidth + 1);
      const marcheur = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
        const i = n.textContent!.indexOf("2 à venir");
        if (i < 0) continue;
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + "2 à venir".length);
        return { coupe, fin: r.getBoundingClientRect().right, bord: p.getBoundingClientRect().right };
      }
      return null;
    });
    expect(mesure, "le compte est dans le sous-titre").not.toBeNull();
    expect(mesure!.coupe, "le sous-titre est trop long pour la ligne (sinon ce test ne prouve rien)").toBe(true);
    expect(mesure!.fin, "« 2 à venir » n'est pas coupé").toBeLessThanOrEqual(mesure!.bord + 0.5);
    await capture(page, "v18-mes-services-360");
  });

  test("deux volets : la liste en carte, l'en-tête au-dessus des deux, le service en h2 de 22 px (grands écrans)", async ({ page }, info) => {
    test.skip(!estGrandEcran(info), "deux volets : ordinateur et tablette couchée");
    await ouvrir(page, "/mes-services");
    await expect(detail(page).getByRole("heading", { level: 2, name: "Dimanche 4 octobre" })).toBeVisible();
    // Lot CD, services-9 : le titre du service passe à `xl` (22 px) en deux volets.
    await verifierDeuxVolets(page, "22px");
    // Un lien direct vers un service : l'en-tête reste, au même endroit.
    const avant = (await enTete(page).locator("h1").boundingBox())!;
    await page.getByRole("link", { name: /Culte Franco.*18 oct/ }).click();
    await expect(page).toHaveURL(/\/mes-services\/2026-10-18\/?$/);
    await expect(detail(page).getByRole("heading", { level: 2, name: "Dimanche 18 octobre" })).toBeVisible();
    const apres = (await enTete(page).locator("h1").boundingBox())!;
    expect(Math.abs(apres.x - avant.x) + Math.abs(apres.y - avant.y), "le titre ne bouge pas").toBeLessThanOrEqual(1);
    await verifierAgencement(page, { contenu: volets(page), onglets: { rail: 1, pilules: 0 } });
    await capture(page, "v18-mes-services");
  });

  test("un volet : le service en page, avec « ‹ Mes services » et son titre en h1, sans l'en-tête de la liste", async ({ page }, info) => {
    test.skip(estGrandEcran(info), "un volet : téléphone et tablette portrait");
    await ouvrir(page, "/mes-services/2026-10-18");
    await expect(page.getByRole("heading", { level: 1, name: "Dimanche 18 octobre" })).toBeVisible();
    await expect(enTete(page)).toHaveCount(0);
    const retour = page.getByRole("link", { name: "Mes services", exact: true });
    await expect(retour).toBeVisible();
    await retour.click();
    await expect(page).toHaveURL(/\/mes-services\/?$/);
    await expect(enTete(page).getByRole("heading", { level: 1, name: "Mes services" })).toBeVisible();
  });

  test("en 中文 : l'en-tête traduit", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await ouvrir(page, "/mes-services");
    await expect(enTete(page).getByText("Ruth K. 出现在排班表中的日期 · 2 个即将到来", { exact: true })).toBeVisible();
  });
});

// D2 (docs/spec-corrections-app-installee.md) : la touche bleue du clavier ne faisait rien, et « Aucun résultat » ne disait
// pas que « Mes services » filtrait.
test("recherche : « Mes services » qui cache le résultat se dit et s'ôte ; Entrée ferme le clavier au toucher", async ({ page }) => {
  await ouvrir(page, "/setlists", { ...DOCS, "setlists/sl-3": setlist("Culte du 11 octobre", "2026-10-11", "Noé T.") });
  const champ = page.getByRole("searchbox").first();
  await expect(ligneSetlist(page, "Culte du 4 octobre")).toBeVisible();
  await champ.fill("11 octobre");
  await expect(page.getByText("Aucun résultat parmi tes services.")).toBeVisible();
  await champ.press("Enter");
  const tactile = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (tactile) await expect(champ).not.toBeFocused();
  else await expect(champ).toBeFocused();
  await page.getByRole("button", { name: "Chercher dans tous les services" }).click();
  await expect(ligneSetlist(page, "Culte du 11 octobre")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mes services" })).toHaveAttribute("aria-pressed", "false");
  await champ.fill("introuvable");
  await expect(page.getByText("Aucun résultat pour cette recherche.")).toBeVisible();
});

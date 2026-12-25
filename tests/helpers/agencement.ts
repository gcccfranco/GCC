import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

// Vérifications communes de l'agencement v18 (docs/spec-agencement-v18.md, « Tests », tranche F1).
// Chaque tranche de pages les appelle sur ses pages, sur les cinq projets :
//
//   import { interdireDialoguesNatifs, ouvrirAvecBarre, verifierAgencement } from "./helpers/agencement";
//
//   test("BO Tâches : l'agencement commun", async ({ page }) => {
//     interdireDialoguesNatifs(page);            // avant toute action : aucune fenêtre grise
//     await ouvrirAvecBarre(page, "reduite");     // facultatif : barre réduite sur ordinateur
//     await signInAs(page, ADMIN, DOCS, "/back-office/taches/da");
//     await verifierAgencement(page, {            // en-tête, x du titre, débordement, halo, et :
//       contenu: page.locator("[data-deux-volets]"),  // le bloc de contenu prend toute la zone (une lecture : `lecture: true`)
//       onglets: { rail: 1, pilules: 0 },         // les onglets de la page passent par OngletsRail et Pilules
//     });
//   });
//
// `contenu` et `onglets` sont facultatifs pour ne pas casser les appels déjà écrits, mais chaque
// tranche de pages les donne : la spec range la pleine largeur et les deux sortes d'onglets parmi
// les vérifications communes.
//
// Les mesures attendues sont écrites ici en dur, d'après la spec (R2), et non lues dans le CSS :
// ces tests vérifient le CSS, ils ne le recopient pas.

/** Grand écran : barre latérale à gauche (ordinateur, ordinateur-1440, tablette couchée). */
export const estGrandEcran = (info: TestInfo) => info.project.name.startsWith("ordinateur") || info.project.name === "tablette-paysage";
export const estTelephone = (info: TestInfo) => info.project.name === "telephone";

/** Barre de l'ordinateur dépliée ou réduite, posée avant le chargement (la tablette couchée l'a toujours réduite). */
export async function ouvrirAvecBarre(page: Page, etat: "reduite" | "depliee") {
  await page.addInitScript((e) => {
    try { localStorage.setItem("barre-laterale", e); } catch { /* navigation privée */ }
  }, etat);
}

/** La zone de contenu : du bord droit de la barre latérale (0 sans elle) au bord droit de la fenêtre. */
export async function zoneDeContenu(page: Page) {
  return page.evaluate(() => {
    const barre = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--barre-laterale")) || 0;
    return { gauche: barre, droite: document.documentElement.clientWidth };
  });
}

/** La marge de la zone (R2) : 40 px barre dépliée, 28 px barre réduite et tablette couchée,
 *  24 px tablette portrait (dès 768 px), 16 px téléphone. */
export async function margeAttendue(page: Page): Promise<number> {
  return page.evaluate(() => {
    const barre = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--barre-laterale")) || 0;
    if (barre >= 200) return 40;
    if (barre > 0) return 28;
    return document.documentElement.clientWidth >= 768 ? 24 : 16;
  });
}

/** Taille du titre de page (R2) : 30 px dès 768 px de large, 24 px en dessous. */
export async function tailleDuTitreAttendue(page: Page): Promise<number> {
  return page.evaluate(() => (document.documentElement.clientWidth >= 768 ? 30 : 24));
}

/** L'en-tête commun de la page (`EnTetePage`). */
export const enTete = (page: Page) => page.locator("header[data-entete-page]");
/** Le rail gris : sections et vues (R4). */
export const ongletsRail = (page: Page) => page.locator('[data-onglets="rail"]');
/** Les pilules : sous-onglets, filtres, plannings (R4). */
export const pilules = (page: Page) => page.locator('[data-onglets="pilules"]');

/**
 * Un seul `header[data-entete-page]` visible, un seul h1 dedans, à la bonne taille ; le h1 part de
 * la zone + la marge (au pixel près) ; `premierBloc` (le premier bloc de contenu sous l'en-tête,
 * par défaut l'élément qui suit l'en-tête) commence au même x. Avec `colonne` (règle de largeur du
 * 25/10/2026 : une lecture ou une liste seule tient dans une colonne de 720 px, calée sur le titre
 * depuis quotidien-5), le bloc commence au x du titre ; `colonne` ne sert plus qu'au contrôle de largeur.
 */
export async function verifierEnTete(page: Page, options: { premierBloc?: Locator; colonne?: number; titreDansLeVolet?: boolean } = {}) {
  const entete = enTete(page).filter({ visible: true });
  await expect(entete, "un seul en-tête de page").toHaveCount(1);
  const zone = await zoneDeContenu(page);
  const marge = await margeAttendue(page);
  if (options.titreDansLeVolet) {
    // Corrections du design (bo-reunions-taches-5) : en deux volets, une fiche est le grand titre ; la bande du haut ne garde
    // que le retour et l'action. Un seul h1 dans la page, hors de la bande, de 30 px (`text-2xl`, échelle B du lot CD, T4a).
    await expect(entete.locator("h1"), "pas de h1 dans la bande du haut").toHaveCount(0);
    const h1 = page.locator("h1").filter({ visible: true });
    await expect(h1, "un seul h1 dans la page").toHaveCount(1);
    expect(await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), "taille du titre de la fiche").toBe(30);
  } else {
    // Page d'une fête (lot AS, AS9) : l'en-tête est compact (retour, rail), le h1 est le titre de l'édition, juste dessous.
    const fete = new URL(page.url()).pathname.startsWith("/evenements/scene");
    const h1 = fete ? page.locator("h1").filter({ visible: true }) : entete.locator("h1");
    if (fete) await expect(entete.locator("h1"), "pas de h1 dans l'en-tête compact").toHaveCount(0);
    else await expect(h1, "un seul h1 dans l'en-tête").toHaveCount(1);
    await expect(page.locator("h1").filter({ visible: true }), "un seul h1 dans la page").toHaveCount(1);

    const taille = await tailleDuTitreAttendue(page);
    expect(await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), "taille du titre").toBe(taille);

    await expect
      .poll(async () => Math.round((await h1.boundingBox())!.x - zone.gauche), { message: "bord gauche du titre = zone + marge" })
      .toBe(marge);
  }

  // Par défaut, le premier frère VISIBLE de l'en-tête : un bloc masqué à cette taille (la barre
  // collante des plannings, cachée en grand, R6) ne compte pas.
  const bloc = options.premierBloc ?? entete.locator("xpath=following-sibling::*").filter({ visible: true }).first();
  if (await bloc.count()) {
    // Le bloc peut porter la marge en dedans (pleine zone, `px-[var(--marge-page)]`) ou en dehors
    // (carte à la marge). Un enveloppant collé au bord, sans marge (deux volets sur téléphone), ne
    // compte pas : on descend dans son premier enfant jusqu'à ce qui pose la marge.
    const { x, contenu } = await bloc.first().evaluate((el, gauche) => {
      let e: Element = el;
      for (let i = 0; i < 8; i++) {
        const r = e.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(e).paddingLeft) || 0;
        if (Math.abs(r.x - gauche) > 1 || pad > 0 || !e.firstElementChild) return { x: r.x, contenu: r.x + pad };
        e = e.firstElementChild;
      }
      const r = e.getBoundingClientRect();
      return { x: r.x, contenu: r.x };
    }, zone.gauche);
    const attendu = zone.gauche + marge;
    expect(Math.abs(contenu - attendu) <= 1 || Math.abs(x - attendu) <= 1,
      `le premier bloc commence au x du titre (bloc ${Math.round(x)}, contenu ${Math.round(contenu)}, attendu ${attendu})`).toBe(true);
  }
}

/** Rien ne déborde en largeur. */
export async function verifierSansDebordement(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "aucun défilement horizontal").toBeLessThanOrEqual(0);
}

/** Au plus un halo visible (partout-q2 : seules les pages porteuses d'une couleur en ont un) ; sans halo, rien sur la racine. */
export async function verifierHalo(page: Page) {
  const halos = page.locator('[data-testid="halo"]').filter({ visible: true });
  expect(await halos.count(), "un halo au plus").toBeLessThanOrEqual(1);
  if ((await halos.count()) === 0) {
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--halo").trim()), "sans halo, pas de --halo").toBe("");
  }
}

/** Un bloc de contenu prend toute la zone moins deux marges (une lecture : 720 px). */
export async function verifierPleineLargeur(page: Page, bloc: Locator, options: { lecture?: boolean; colonne?: number } = {}) {
  const zone = await zoneDeContenu(page);
  const marge = await margeAttendue(page);
  const largeur = (await bloc.boundingBox())!.width;
  if (options.colonne !== undefined) {
    const attendue = Math.min(options.colonne, zone.droite - zone.gauche - 2 * marge);
    // Le bloc peut porter les marges en dedans (la colonne et ses deux marges) ou en dehors.
    const ecart = Math.min(Math.abs(largeur - attendue), Math.abs(largeur - attendue - 2 * marge));
    expect(ecart, `une colonne : ${options.colonne} px au plus, la zone sinon`).toBeLessThanOrEqual(2);
  } else if (options.lecture) expect(largeur, "une lecture : 720 px au plus").toBeLessThanOrEqual(721);
  else expect(largeur, "toute la zone moins deux marges").toBeGreaterThanOrEqual(zone.droite - zone.gauche - 2 * marge - 1);
}

/** Les onglets visibles de la page (R4, R5) : `rail` rails gris (sections, vues), `pilules` rangées de
 *  pilules (sous-onglets, filtres, plannings). Un onglet qui ne passe ni par `OngletsRail` ni par
 *  `Pilules` n'a pas de `data-onglets` : le compte le montre. */
export async function verifierOnglets(page: Page, attendus: { rail?: number; pilules?: number }) {
  if (attendus.rail !== undefined) await expect(ongletsRail(page).filter({ visible: true }), "rails gris (sections, vues)").toHaveCount(attendus.rail);
  if (attendus.pilules !== undefined) await expect(pilules(page).filter({ visible: true }), "rangées de pilules (sous-onglets, filtres, plannings)").toHaveCount(attendus.pilules);
}

/** Aucune fenêtre native (`window.confirm`, `alert`) : chacune fait échouer le test (R9). À appeler avant d'agir. */
export function interdireDialoguesNatifs(page: Page) {
  page.on("dialog", async (dialogue) => {
    expect.soft(`${dialogue.type()} : ${dialogue.message()}`, "aucune fenêtre native du navigateur").toBe("");
    await dialogue.dismiss().catch(() => {});
  });
}

/** La fenêtre de confirmation du site (`useConfirmer`, R9). */
export const fenetreDuSite = (page: Page) => page.getByRole("alertdialog");

/** Répond à la fenêtre du site par l'un de ses deux boutons (« Annuler » ou l'action), puis attend qu'elle se ferme. */
export async function repondreDansLeSite(page: Page, bouton: string) {
  const fenetre = fenetreDuSite(page);
  await expect(fenetre).toBeVisible();
  await fenetre.getByRole("button", { name: bouton, exact: true }).click();
  await expect(fenetre).toBeHidden();
}

/**
 * Les vérifications communes en un appel : en-tête, débordement, halo ; avec `contenu`, ce bloc prend
 * toute la zone moins deux marges (`lecture` : 720 px au plus) ; avec `onglets`, le compte des rails
 * et des rangées de pilules visibles.
 */
export async function verifierAgencement(
  page: Page,
  options: { premierBloc?: Locator; contenu?: Locator; lecture?: boolean; colonne?: number; titreDansLeVolet?: boolean; onglets?: { rail?: number; pilules?: number } } = {},
) {
  await verifierEnTete(page, options);
  await verifierSansDebordement(page);
  await verifierHalo(page);
  if (options.contenu) await verifierPleineLargeur(page, options.contenu, { lecture: options.lecture, colonne: options.colonne });
  if (options.onglets) await verifierOnglets(page, options.onglets);
}

import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { cheminDe, collectionLue, panne } from "./helpers/pannes";
import type { MembreEquipe } from "../src/types/equipe";

// Corrections de l'audit, suite du lot 4 (docs/spec-corrections-audit-lot-4.md) : page Chants, page d'un chant,
// Statistiques, réunions, tâches, équipes. Base simulée, noms inventés.

const compte = (uid: string, firstName: string, o: Partial<FakeProfile> = {}): FakeProfile =>
  ({ uid, email: `${uid}@example.com`, firstName, lastName: "Z.", planningName: `${firstName} Z.`, serviceRoles: {}, ...o });
const ADMIN = compte("adm", "Admin", { email: ADMIN_EMAIL, planningName: "" });
const REFERENTE = compte("odile", "Odile", { dansEquipes: ["da"], referentDe: ["da"] });
const MUSICIENNE = compte("perrine", "Perrine", { ...musicien("piano") });
const comptes = (...l: FakeProfile[]) => Object.fromEntries(l.map(({ uid, ...p }) => [`users/${uid}`, p as Record<string, unknown>]));
const deuxVolets = () => ["ordinateur", "tablette-paysage", "ordinateur-1440"].includes(test.info().project.name);
const sheets = (page: Page, louange = "") => page.route(/docs\.google\.com\/spreadsheets/, (r) =>
  r.fulfill({ status: 200, contentType: "text/csv", body: new URL(r.request().url()).searchParams.get("sheet") === "Franco_Louange" ? louange : "" }));
const element = (songSlug: string, o: Record<string, unknown> = {}) => ({
  songSlug, position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "", ...o,
});
const setlist = (date: string, items: unknown[], o: Record<string, unknown> = {}) => ({
  title: `Culte du ${date}`, leader: "Gaspard T.", category: "Culte Francophone", date, language: "mixed", notes: "", ownerId: "uid-owner", isPrivate: false, items, ...o,
});

// ── Page Chants : 226, 227 ──────────────────────────────────────────────────

test("226 · setlists non lues : « Pas de setlist à venir » ne se dit pas (deux volets)", async ({ page }) => {
  test.skip(!deuxVolets(), "deux volets : ordinateur et tablette couchée");
  await sheets(page);
  await signInAs(page, MUSICIENNE, {}, "/mes-services");
  const etat = await panne(page, (r) => collectionLue(r) === "setlists");
  await page.goto("/songs");
  await expect(page.locator("[data-choisis-un-chant]")).toBeVisible();
  const volet = page.locator("[data-choisis-un-chant]");
  await expect(volet.getByText("Lecture impossible")).toBeVisible();
  await expect(page.locator("[data-sans-setlist]")).toHaveCount(0);
  etat.active = false;
  await volet.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.locator("[data-sans-setlist]")).toBeVisible();
  await expect(volet.getByText("Lecture impossible")).toHaveCount(0);
});

test("227 · la setlist d'une date où l'on sert paraît, même sans équipe à ce lieu (deux volets)", async ({ page }) => {
  test.skip(!deuxVolets(), "deux volets : ordinateur et tablette couchée");
  await page.clock.setFixedTime(new Date("2026-10-03T10:00:00"));
  const ligne = (l: string[]) => l.map((c) => `"${c}"`).join(",");
  await sheets(page, [
    ligne(["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono", "PPT", "Orateur", "Traducteur", "Sainte cène"]),
    ligne(["04/10", "Gaspard T.", "", "", "Ysaline Z.", "", "", "", "", "", "", ""]),
  ].join("\n"));
  await signInAs(page, compte("ysaline", "Ysaline"), { "setlists/s1": setlist("2026-10-04", [element("abba-pere")]) }, "/songs");
  await expect(page.locator("[data-choisis-un-chant]").getByText("Prochaines setlists")).toBeVisible();
  await expect(page.locator("[data-sans-setlist]")).toHaveCount(0);
});

// ── Page d'un chant : 225, 313, 315 ─────────────────────────────────────────

test("225 · du chant d'une setlist au chant seul : la version de la setlist s'en va", async ({ page }) => {
  await sheets(page);
  await signInAs(page, MUSICIENNE, { "setlists/s1": setlist("2099-10-04", [element("abba-pere", { contentOverride: readFileSync("content/songs/abba-pere.cho", "utf8").replace("marche sur la", "Paroles du culte") })]) },
    `/songs/abba-pere?setlist=${encodeURIComponent('"s1"')}&item=1&key=${encodeURIComponent('"C"')}`);
  const chant = page.locator(".song-zoom");
  await expect(chant).toContainText("Paroles du culte");
  // Comme un toucher dans la liste : la même page, sans rechargement, à l'adresse du chant seul.
  await page.evaluate(() => { history.pushState(null, "", "/songs/abba-pere/"); });
  await expect(chant).not.toContainText("Paroles du culte");
  await expect(chant).toContainText("je suis à");
  await expect(page.locator(".song-zoom [data-accord-touchable]").first()).toHaveText("F#m");
});

test("313 · 简谱 affiché : Accords et Pinyin sont grisés ; en Paroles ils reviennent", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "always"));
  await page.goto(`/songs/${encodeURIComponent("一切歌颂赞美")}`);
  const barre = page.getByTestId("barre-outils");
  await expect(page.locator("[data-jianpu-page]").first()).toBeVisible();
  await expect(barre.getByRole("button", { name: "Accords", exact: true })).toBeDisabled();
  await expect(barre.getByRole("button", { name: "Pinyin", exact: true })).toBeDisabled();
  // Grisés à l'œil aussi : éteints et pâles, même quand le réglage est allumé.
  for (const nom of ["Accords", "Pinyin"]) {
    const bouton = barre.getByRole("button", { name: nom, exact: true });
    await expect(bouton).toHaveAttribute("aria-pressed", "false");
    await expect(bouton).toHaveCSS("opacity", "0.4");
  }
  await barre.getByRole("button", { name: "Affichage" }).click();
  const marge = page.getByTestId("marge-affichage");
  await expect(marge.getByRole("switch", { name: "Pinyin" })).toHaveCount(0);
  await marge.getByText("Paroles", { exact: true }).click();
  await expect(barre.getByRole("button", { name: "Accords", exact: true })).toBeEnabled();
  await expect(barre.getByRole("button", { name: "Pinyin", exact: true })).toBeEnabled();
  await expect(barre.getByRole("button", { name: "Pinyin", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(marge.getByRole("switch", { name: "Pinyin" })).toBeVisible();
});

test("315 · la poignée de la feuille « Affichage » répond à Entrée après un glisser (un volet)", async ({ page }) => {
  test.skip(deuxVolets(), "la feuille du bas : téléphone et tablette debout");
  await page.goto("/songs/abba-pere");
  await page.getByTestId("barre-outils").getByRole("button", { name: "Affichage" }).click();
  const poignee = page.getByTestId("marge-poignee");
  await expect(poignee).toHaveAttribute("aria-expanded", "false");
  await page.waitForTimeout(500);
  const b = (await poignee.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y - 300, { steps: 8 });
  await page.mouse.up();
  await expect(poignee).toHaveAttribute("aria-expanded", "true");
  await poignee.focus();
  await page.keyboard.press("Enter");
  await expect(poignee).toHaveAttribute("aria-expanded", "false");
});

// ── Statistiques : 228, 314 ─────────────────────────────────────────────────

const STATS = "/songs/statistiques?service=Culte%20Francophone";
const PRESIDEE = { "setlists/s1": setlist("2026-09-06", [element("abba-pere")]) };

test("228 · « n'ont pas présidé » suit l'organigramme, pas les anciens rôles", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-04T10:00:00"));
  await sheets(page);
  await signInAs(page, ADMIN, { ...PRESIDEE, ...comptes(
    compte("nouvelle", "Wilma", { dansEquipes: ["louange"], sousEquipes: ["choristes"], lieuxLouange: ["Culte Francophone"] }),
    compte("parti", "Yvan", { serviceRoles: { "Culte Francophone": ["musicien"] }, organigramme: false } as Partial<FakeProfile>),
  ) }, STATS);
  const absents = page.getByTestId("presidences-absents");
  await absents.getByRole("button").click();
  await expect(absents.getByRole("listitem")).toHaveText(["Wilma Z."]);
});

test("314 · membres non lus : la ligne le dit, et le service suivant les relit", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-04T10:00:00"));
  await sheets(page);
  await signInAs(page, ADMIN, { ...PRESIDEE, "setlists/s2": setlist("2026-09-13", [element("abba-pere")], { category: "Campus" }), ...comptes(
    compte("nouvelle", "Wilma", { dansEquipes: ["louange"], sousEquipes: ["choristes"], lieuxLouange: ["Culte Francophone", "Campus"] }),
  ) }, "/mes-services");
  const etat = await panne(page, (r) => collectionLue(r) === "users");
  await page.goto(STATS);
  const carte = page.getByTestId("presidences-admin");
  await expect(carte.getByText("Membres non lus : vérifie ta connexion.")).toBeVisible();
  etat.active = false;
  await page.locator(`[data-menu][aria-label^="Service :"]`).click();
  await page.getByRole("menuitemradio", { name: "Campus", exact: true }).click();
  await expect(page.getByTestId("presidences-absents")).toBeVisible();
  await expect(carte.getByText("Membres non lus : vérifie ta connexion.")).toHaveCount(0);
});

// ── Réunions : 288, 289 ─────────────────────────────────────────────────────

const REUNION = {
  titre: "Réunion DA", type: "loisir", pour: "equipe:da", date: "2099-10-10", heure: "20:00", heureFin: "", dateFin: "", lieu: "Salle 2", description: "", liens: [], images: [],
  placesMax: null, inscriptions: "fermees", organisateurUid: REFERENTE.uid, organisateurNom: "Odile Z.", createdAt: "2026-09-01T09:00:00Z",
};
const sujet = (texte: string, ordre: number) => ({
  texte, auteurUid: REFERENTE.uid, auteurNom: "Odile Z.", creeLe: `2026-10-0${ordre + 1}T09:00:00Z`, ordre, traite: false, reprisDans: null, repriseDe: null,
});
const R = "evenements/r1";
const estEcriture = (m: string, url: string) => m === "DELETE" || url.endsWith(":commit");

test("288 · supprimer une réunion sans réseau garde ses sujets ; au retour du réseau tout part ensemble", async ({ page }) => {
  await sheets(page);
  const db = await signInAs(page, REFERENTE, { [R]: REUNION, [`${R}/sujets/a`]: sujet("Budget", 0), [`${R}/sujets/b`]: sujet("Vidéo", 1) }, "/back-office/reunions/r1");
  // La réunion elle-même ne peut pas partir ; ses sujets, si.
  let coupe = true;
  await page.route(/firestore\.googleapis\.com/, (route) => {
    const r = route.request();
    return coupe && estEcriture(r.method(), r.url()) && (r.url().endsWith(":commit") || cheminDe(r) === R) ? route.abort() : route.fallback();
  });
  const supprimer = async () => {
    await page.getByRole("button", { name: /^(Plus|Autres|Actions|⋯)/ }).first().click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
  };
  await supprimer();
  await expect(page.getByText("Suppression impossible. Réessaie.").first()).toBeVisible();
  expect(db.list(`${R}/sujets`)).toHaveLength(2);
  coupe = false;
  await supprimer();
  await expect.poll(() => db.doc(R)).toBeUndefined();
  expect(db.list(`${R}/sujets`)).toEqual([]);
});

test("289 · compte rendu : celui posé entre-temps par quelqu'un d'autre s'affiche au lieu d'être remplacé", async ({ page }) => {
  await sheets(page);
  const db = await signInAs(page, REFERENTE, { [R]: REUNION }, "/back-office/reunions/r1");
  const carte = page.getByTestId("compte-rendu-carte");
  await carte.getByRole("textbox", { name: "Lien du compte rendu" }).fill("https://docs.google.com/document/d/le-mien");
  const autre = { url: "https://docs.google.com/document/d/le-sien", parUid: "tania", parNom: "Tania Z.", le: "2026-10-01T10:00:00Z" };
  db.set(R, { ...REUNION, compteRendu: autre });
  await carte.getByRole("button", { name: "Enregistrer" }).click();
  await expect(carte.getByRole("alert")).toContainText("vient d'être changé par quelqu'un d'autre");
  await expect(carte).toContainText("Tania Z.");
  expect(db.doc(R)!.compteRendu).toEqual(autre);
  // Vu, il se retire.
  await carte.getByRole("button", { name: "Retirer le lien du compte rendu" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Retirer" }).click();
  await expect.poll(() => db.doc(R)!.compteRendu ?? null).toBeNull();
});

test("288 · la coordination supprime une réunion dont elle ne peut pas retirer tous les sujets : les siens partent, puis la réunion", async ({ page }) => {
  await sheets(page);
  const db = await signInAs(page, ADMIN, { [R]: REUNION, [`${R}/sujets/a`]: sujet("Budget", 0), [`${R}/sujets/b`]: { ...sujet("Vidéo", 1), auteurUid: ADMIN.uid } }, "/back-office/reunions/r1");
  const refus = { status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refusé" } }) };
  // Comme les règles : le lot est refusé en entier pour un seul sujet qu'on ne peut pas retirer.
  await page.route(/firestore\.googleapis\.com/, (route) => {
    const r = route.request();
    return r.url().endsWith(":commit") || (r.method() === "DELETE" && cheminDe(r) === `${R}/sujets/a`) ? route.fulfill(refus) : route.fallback();
  });
  await page.getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
  await expect.poll(() => db.doc(R)).toBeUndefined();
  expect(db.list(`${R}/sujets`)).toEqual([`${R}/sujets/a`]);
});

test("288 · sujets non lus : la réunion ne se supprime pas", async ({ page }) => {
  await sheets(page);
  const db = await signInAs(page, REFERENTE, { [R]: REUNION, [`${R}/sujets/a`]: sujet("Budget", 0) }, "/back-office/reunions/r1");
  await expect(page.getByText("Budget")).toBeVisible();
  await panne(page, (r) => collectionLue(r) === "sujets");
  await page.getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByText("Suppression impossible. Réessaie.").first()).toBeVisible();
  expect(db.doc(R)).toBeDefined();
});

// ── Tâches : 290, 404, 405 ──────────────────────────────────────────────────

const T1 = "equipes/da/taches/t1";
const tache = (o: Record<string, unknown> = {}) => ({
  equipe: "da", titre: "Affiche", responsableUid: null, responsableNom: "", echeance: "2099-10-10", repetition: null, lien: "", note: "",
  prevenir: null, auteurUid: "odile", createdAt: "2026-09-01T10:00:00Z", updatedAt: "2026-09-01T10:00:00Z", ...o,
});
const fois = (date: string) => ({ date, parUid: "tania", parNom: "Tania Z.", le: `${date}T09:00:00Z`, etat: "terminee", debutLe: `${date}T08:00:00Z`, equipe: "da" });

test("404 · supprimer une tâche coupée en route garde ses états", async ({ page }) => {
  await sheets(page);
  const db = await signInAs(page, REFERENTE, { [T1]: tache(), [`${T1}/fois/2099-10-10`]: fois("2099-10-10") }, "/back-office/taches/da/t1");
  let coupe = true;
  await page.route(/firestore\.googleapis\.com/, (route) => {
    const r = route.request();
    return coupe && estEcriture(r.method(), r.url()) && (r.url().endsWith(":commit") || cheminDe(r) === T1) ? route.abort() : route.fallback();
  });
  const supprimer = async () => {
    await page.getByRole("button", { name: /^(Plus|Autres|Actions|⋯)/ }).first().click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
  };
  await supprimer();
  await expect(page.getByText("L'enregistrement a échoué. Réessaie.").first()).toBeVisible();
  expect(db.list(`${T1}/fois`)).toHaveLength(1);
  coupe = false;
  await supprimer();
  await expect.poll(() => db.doc(T1)).toBeUndefined();
  expect(db.list(`${T1}/fois`)).toEqual([]);
});

test("405 · le nouveau responsable est prévenu même quand la relecture ne répond pas", async ({ page }) => {
  await sheets(page);
  let prevenus = 0;
  await page.route("**/api/taches/assigne", (r) => { prevenus++; return r.fulfill({ json: { ok: true } }); });
  await signInAs(page, REFERENTE, { [T1]: tache(), ...comptes(compte("tania", "Tania", { dansEquipes: ["da"] })) }, "/back-office/taches/da/t1");
  await page.getByRole("button", { name: "Modifier" }).click();
  await page.getByLabel("Responsable").selectOption({ label: "Tania Z." });
  await page.route(/firestore\.googleapis\.com/, (route) =>
    route.request().url().includes("/equipes/da") && route.request().url().endsWith(":runQuery") ? undefined : route.fallback());
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => prevenus).toBe(1);
});

// ── Équipes : 292, 293, 406 ─────────────────────────────────────────────────

const M = (nom: string, uid: string, o: Partial<MembreEquipe> = {}): MembreEquipe => ({ nom, uid, mention: "", referent: false, essai: false, groupe: "", ...o });
const signature = { updatedAt: "2026-09-18T10:00:00Z", parUid: "x", parNom: "Orane Z." };

test("292 · « Retirer de ma sous-équipe » laisse sa place au référent de l'équipe", async ({ page }) => {
  await sheets(page);
  await page.route("**/api/equipes/rattachement", (r) => r.fulfill({ json: { ok: true, maj: 1 } }));
  const db = await signInAs(page, compte("quentin", "Quentin", { dansEquipes: ["louange"], sousEquipes: ["musiciens"], referentSous: ["musiciens"] } as Partial<FakeProfile>), {
    "equipes/louange": { membres: [
      M("Quentin Z.", "quentin", { sousEquipes: ["musiciens"], referentSous: ["musiciens"] }),
      M("Pascal Z.", "pascal", { referent: true, sousEquipes: ["musiciens"] }),
      M("Rosa Z.", "rosa", { sousEquipes: ["musiciens"] }),
    ], ...signature },
  }, "/back-office/equipes");
  await page.getByRole("button", { name: "Modifier Louange" }).first().click();
  const f = page.getByRole("dialog", { name: /^Louange, \d+ membres?$/ });
  for (const nom of ["Pascal", "Rosa"]) {
    const l = f.getByTestId(`membre-${nom.toLowerCase()}`);
    await l.getByRole("button", { name: new RegExp(`^${nom} Z\\.`) }).click();
    await l.getByRole("button", { name: "Retirer de ma sous-équipe" }).click();
  }
  await f.getByRole("button", { name: "Enregistrer" }).click();
  await expect(f).toBeHidden();
  const ecrits = (db.doc("equipes/louange") as { membres: MembreEquipe[] }).membres;
  expect(ecrits.map((m) => m.uid).sort(), "Rosa, simple membre, sort ; le référent reste").toEqual(["pascal", "quentin"]);
  expect(ecrits.find((m) => m.uid === "pascal")).toMatchObject({ referent: true, sousEquipes: [] });
});

test("293 · page d'une équipe : des réunions non lues se disent, « Réessayer » les rend", async ({ page }) => {
  await sheets(page);
  await signInAs(page, REFERENTE, { [R]: REUNION, "equipes/da": { membres: [M("Odile Z.", "odile", { referent: true })], ...signature } }, "/mes-services");
  const etat = await panne(page, (r) => collectionLue(r) === "evenements");
  await page.goto("/equipes/da");
  const section = page.locator('section[aria-labelledby="equipe-reunions"]');
  await expect(section.getByText("Lecture impossible")).toBeVisible();
  await expect(section.getByText("Aucune réunion")).toHaveCount(0);
  etat.active = false;
  await section.getByRole("button", { name: "Réessayer" }).click();
  await expect(section.getByText("Réunion DA")).toBeVisible();
  await expect(section.getByText("Lecture impossible")).toHaveCount(0);
});

test("406 · « Ajouter un titulaire » raté : le message est dans la carte touchée", async ({ page }) => {
  await sheets(page);
  await page.route("**/api/equipes/groupes", (r) => r.fulfill({ json: { ok: true, maj: 1, ignores: [] } }));
  const droits = { remplir: false, publier: false, notifier: false, saisirFetes: false };
  const role = (i: number) => ({ id: `r${i}`, nom: `Rôle ${i}`, nomZh: "", places: null, comite: false, colonne: null, droits, titulaires: [] });
  const groupe = { president: null, vp: [], roles: [1, 2, 3, 4, 5, 6, 7, 8].map(role), ...signature };
  const db = await signInAs(page, ADMIN, { "groupes/paix": groupe, ...comptes(compte("wilma", "Wilma", { groupe: "paix" })) }, "/back-office/equipes?groupe=paix");
  const carte = page.locator('[data-role="r8"]');
  await carte.getByRole("button", { name: "Ajouter un titulaire" }).click();
  db.set("groupes/paix", groupe); // quelqu'un d'autre vient d'écrire
  await page.getByRole("searchbox", { name: "Rechercher un nom" }).fill("Wilma");
  await page.getByRole("button", { name: /^Wilma Z\./ }).click();
  await expect(carte.getByRole("alert")).toBeInViewport();
  await expect(page.getByRole("alert").filter({ hasText: "Recharger" })).toHaveCount(1);
  await carte.getByRole("button", { name: "Recharger" }).click();
  await expect(carte.getByRole("alert")).toHaveCount(0);
});

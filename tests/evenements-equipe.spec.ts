import { expect, test, type Page, type TestInfo } from "@playwright/test";
import path from "node:path";
import { coordination, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { canInscrireEvenement, canSeeEvenement, droitsDesPages, entreesBackOffice, estReunion, publicDeReunion } from "../src/lib/access";
import { HttpError, PLAFOND_SANS_COMPTE, destinatairesEvenement, errorResponse, inscrire } from "../src/lib/evenements/serveur";
import { limiteAtteinte, limiteSansCompte } from "../src/lib/evenements/limiteAdresse";
import i18n from "i18next";
import frTranslations from "../src/locales/fr.json";
import zhTranslations from "../src/locales/zh-CN.json";
import { messageTraduit } from "../src/lib/messageTraduit";
import { baseBackOffice } from "../src/lib/navigation";
import { ouvertureDuJour } from "../src/lib/evenements/rappel";
import { evenementsAVenir } from "../src/lib/tableauDeBord/donnees";
import type { Evenement } from "../src/types/evenement";
import type { UserProfile } from "../src/types/user";

// Retouches v18, lot E (docs/spec-retouches-v18.md) — évènements réservés à un pôle, devenus
// évènements d'équipe avec le lot 1 du chantier « équipes et groupes » (docs/spec-equipes-sans-poles.md,
// décision 8, EQ19 à EQ21 ; ex-evenements-pole.spec.ts).
// Tranche E1-E2 : un évènement porte `reunion: true | false` ; absent = comme avant
// (une réunion si le public est une équipe). « + Nouvelle réunion » écrit
// `true`, « Nouvel évènement » écrit `false`, quel que soit le public. `estReunion`
// prend l'évènement (public et champ) ; cartes, fiche, listes du BO, création et
// rappels suivent.

/** Évènement de TEAM DA, samedi 10 octobre à 20:00, organisé par Alice. Sans `reunion`. */
const BASE = {
  titre: "Soirée DA", type: "loisir", pour: "equipe:da", date: "2026-10-10", heure: "20:00", heureFin: "", dateFin: "",
  lieu: "Salle 2", description: "", liens: [], images: [], placesMax: null, inscriptions: "ouvertes",
  inscriptionDebut: "", inscriptionFin: "", sansCompte: false, lienExterne: "", contact: "",
  organisateurUid: "uid-alice", organisateurNom: "Alice Q.", epingle: false, expiresAt: null, inscrits: 0,
  createdAt: "2026-09-18T10:00:00Z", updatedAt: "2026-09-18T10:00:00Z",
};
/** Évènement d'équipe (lot E) : `reunion: false`. */
const SOIREE = { ...BASE, reunion: false };
/** Réunion d'avant le lot E : public d'équipe, pas de champ. */
const ANCIENNE = { ...BASE, titre: "Réunion DA", inscriptions: "fermees" };

const ev = (x: Record<string, unknown>) => ({ ...x, id: "x" }) as unknown as Evenement;

// Alice : référente de TEAM DA et droit d'annonces du Groupe Paix (Évènements et Réunions au Back-Office).
const ALICE: FakeProfile = {
  uid: "uid-alice", email: "alice@example.com", firstName: "Alice", lastName: "Q.", dansEquipes: ["da", "comite-paix"], referentDe: ["da", "comite-paix"], groupe: "paix", annonces: ["Groupe Paix"],
};
/** Bruno : simple membre de TEAM DA. */
const BRUNO: FakeProfile = { uid: "uid-bruno", email: "bruno@example.com", firstName: "Bruno", lastName: "M.", dansEquipes: ["da"] };

const capture = (page: Page, info: TestInfo, nom: string) =>
  page.screenshot({ path: path.join(__dirname, "..", "test-results", "evenements-equipe-captures", `${info.project.name}-${nom}.png`) });
const sansPush = (page: Page) => page.route("**/api/push/notify-evenement", (route) => route.fulfill({ json: { ok: true } }));
const creee = (db: Awaited<ReturnType<typeof signInAs>>) =>
  db.writes.filter((w) => w.method === "POST" && /^evenements\/[^/]+$/.test(w.path)).pop()!;

// ─── Purs ───────────────────────────────────────────────────────────────────

test("E1 : sans champ, un public d'équipe reste une réunion ; « reunion: false » en fait un évènement", () => {
  expect(estReunion({ pour: "equipe:da" })).toBe(true);
  expect(estReunion({ pour: "equipe:regie" })).toBe(true);
  expect(estReunion({ pour: "eglise" })).toBe(false);
  expect(estReunion({ pour: "Groupe Paix" })).toBe(false);
  expect(estReunion({ pour: "equipe:da", reunion: false })).toBe(false);
  expect(estReunion({ pour: "equipe:regie", reunion: false })).toBe(false);
  expect(estReunion({ pour: "equipe:da", reunion: true })).toBe(true);
  // Une réunion a toujours une équipe : le champ seul n'en fait pas une.
  expect(estReunion({ pour: "eglise", reunion: true })).toBe(false);
  // Le public seul : peut-il être celui d'une réunion ? Plus un pôle (EQ19).
  expect(publicDeReunion("pole:da")).toBe(false);
  expect(publicDeReunion("equipe:regie")).toBe(true);
  expect(publicDeReunion("eglise")).toBe(false);
});

test("E2 : au Back-Office, un évènement d'équipe se gère sous Évènements, une réunion sous Réunions", () => {
  expect(baseBackOffice({ pour: "equipe:da", reunion: false })).toBe("/back-office/evenements");
  expect(baseBackOffice({ pour: "equipe:da" })).toBe("/back-office/reunions");
  expect(baseBackOffice({ pour: "equipe:da", reunion: true })).toBe("/back-office/reunions");
  expect(baseBackOffice({ pour: "eglise" })).toBe("/back-office/evenements");
});

test("E2 : rappels — l'ouverture des inscriptions vaut pour un évènement d'équipe, jamais pour une réunion", () => {
  const ouvre = { ...BASE, inscriptions: "auto", inscriptionDebut: "2026-10-01" };
  expect(ouvertureDuJour(ev({ ...ouvre, reunion: false }), "2026-10-01")).toBe(true);
  expect(ouvertureDuJour(ev(ouvre), "2026-10-01")).toBe(false);
});

test("E2 : tableau de bord — « Prochains évènements » montre l'évènement d'équipe, pas la réunion", () => {
  const user = { uid: BRUNO.uid, email: BRUNO.email };
  const profil = { dansEquipes: ["da"] } as unknown as UserProfile;
  const liste = [{ ...ev(SOIREE), id: "soiree" }, { ...ev(ANCIENNE), id: "reunion" }];
  expect(evenementsAVenir(liste, user, profil, "2026-10-01", {}).map((x) => x.id)).toEqual(["soiree"]);
});

// ─── Écrans ─────────────────────────────────────────────────────────────────

test("« Nouvel évènement » pour une équipe : avec inscriptions, écrit « reunion: false », rangé sous Évènements et pas Réunions", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  const db = await signInAs(page, ALICE, {}, "/back-office/evenements/nouveau");
  await sansPush(page);
  await page.getByLabel("Public").selectOption({ label: "TEAM DA" });
  await expect(page.getByRole("radiogroup", { name: "Inscriptions" })).toBeVisible();
  await page.getByLabel("Nom de l'évènement").fill("Soirée DA");
  await capture(page, info, "formulaire");
  await page.getByLabel("Date", { exact: true }).fill("2026-10-10");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await page.waitForURL(/\/back-office\/evenements\/fake-\d+\/?$/);
  const ecrit = creee(db);
  expect(ecrit.data).toMatchObject({ pour: "equipe:da", reunion: false });
  const id = ecrit.path.split("/")[1];

  // La fiche de gestion ne porte pas les sujets d'une réunion.
  await expect(page.getByRole("region", { name: /^Sujets/ })).toHaveCount(0);
  // Ouverte sous Réunions, elle repart sous Évènements.
  await page.goto(`/back-office/reunions/${id}`);
  await page.waitForURL(new RegExp(`/back-office/evenements/${id}/?$`));
  // Listée dans Évènements (BO-C : l'Agenda du Calendrier filtré sur les évènements)…
  await page.goto("/back-office/evenements");
  await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=evenements$/);
  await expect(page.getByRole("button", { name: /Soirée DA/ }).first()).toBeVisible();
  await capture(page, info, "liste-evenements");
  // … et pas dans Réunions (le même Agenda, filtré sur les réunions : rien).
  await page.goto("/back-office/reunions");
  await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=reunions$/);
  await expect(page.getByText(/Rien de prévu/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Soirée DA/ })).toHaveCount(0);
});

test("« + Nouvelle réunion » : sans inscriptions, écrit « reunion: true », rangée sous Réunions", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  const db = await signInAs(page, ALICE, {}, "/back-office/reunions/nouvelle");
  await sansPush(page);
  await expect(page.getByLabel("Équipe", { exact: true })).toHaveValue("equipe:da");
  await expect(page.getByRole("radiogroup", { name: "Inscriptions" })).toHaveCount(0);
  await page.getByLabel("Nom de la réunion").fill("Réunion DA");
  await page.getByLabel("Date", { exact: true }).fill("2026-10-10");
  await page.getByRole("button", { name: "Créer la réunion" }).click();
  await page.waitForURL(/\/back-office\/reunions\/fake-\d+\/?$/);
  expect(creee(db).data).toMatchObject({ pour: "equipe:da", reunion: true, inscriptions: "fermees" });
});

test("ancienne réunion sans champ, public d'équipe : toujours une réunion (Réunions, sujets, pas d'inscription)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, ALICE, { "evenements/ancienne": ANCIENNE }, "/back-office/evenements/ancienne");
  await page.waitForURL(/\/back-office\/reunions\/ancienne\/?$/);
  await page.goto("/evenements/ancienne");
  await expect(page.getByRole("region", { name: /^Sujets/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "S'inscrire" })).toHaveCount(0);
});

test("fiche de l'App : un membre de l'équipe voit l'évènement d'équipe avec « S'inscrire », sans sujets de réunion", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, BRUNO, { "evenements/soiree": SOIREE }, "/evenements/soiree");
  await expect(page.getByRole("heading", { name: "Soirée DA" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "S'inscrire" })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Sujets/ })).toHaveCount(0);
  await capture(page, info, "fiche-app");
});

// ─── Tranche E3-E6 ──────────────────────────────────────────────────────────
// Un évènement d'équipe (`reunion: false`) se vit comme un évènement de l'assemblée
// (inscriptions, inscrits, rappel), mais ne se voit que des membres de l'équipe, des admins
// et de la coordination, avec le badge de l'équipe (D22) ; la notification de publication
// ne part qu'aux membres de l'équipe (D23) ; la route d'inscription refuse les autres (E6).

// Clara : référente de TEAM MÉDIAS (pas DA). Chloé : coordination (cochée), sans équipe.
const CLARA: FakeProfile = { uid: "uid-clara", email: "clara@example.com", firstName: "Clara", lastName: "V.", dansEquipes: ["medias"], referentDe: ["medias"] };
const CHLOE: FakeProfile = { uid: "uid-chloe", email: "chloe@example.com", firstName: "Chloé", lastName: "R.", coordination: true, ...coordination() };
const ADMIN = { uid: "uid-admin", email: "tc328829@gmail.com" };
const qui = (p: FakeProfile) => ({ uid: p.uid, email: p.email });

test("E4 : l'évènement d'équipe se voit des membres de l'équipe, des admins et de la coordination, pas des autres", () => {
  const soiree = { ...SOIREE, organisateurUid: "uid-autre" };
  expect(canSeeEvenement(qui(BRUNO), BRUNO, soiree)).toBe(true);
  expect(canSeeEvenement(ADMIN, null, soiree)).toBe(true);
  expect(canSeeEvenement(qui(CHLOE), CHLOE, soiree)).toBe(true);
  expect(canSeeEvenement(qui(CLARA), CLARA, soiree)).toBe(false);
  expect(canSeeEvenement(null, null, soiree)).toBe(false);
  // Même règle pour une autre équipe.
  const equipe = { ...soiree, pour: "equipe:regie" };
  expect(canSeeEvenement(qui(CLARA), { dansEquipes: ["regie"] }, equipe)).toBe(true);
  expect(canSeeEvenement(qui(CHLOE), CHLOE, equipe)).toBe(true);
  expect(canSeeEvenement(qui(CLARA), CLARA, equipe)).toBe(false);
  // Une réunion reste celle de ses membres : la coordination n'y entre pas.
  expect(canSeeEvenement(qui(CHLOE), CHLOE, { ...ANCIENNE, organisateurUid: "uid-autre" })).toBe(false);
  expect(canSeeEvenement(qui(CHLOE), CHLOE, { ...ANCIENNE, pour: "equipe:regie", organisateurUid: "uid-autre" })).toBe(false);
});

test("E6 : s'inscrire à un évènement d'équipe — ceux qui le voient ; les autres publics comme avant", () => {
  const soiree = { ...SOIREE, organisateurUid: "uid-autre" };
  expect(canInscrireEvenement(qui(BRUNO), BRUNO, soiree)).toBe(true);
  expect(canInscrireEvenement(qui(CHLOE), CHLOE, soiree)).toBe(true);
  expect(canInscrireEvenement(qui(CLARA), CLARA, soiree)).toBe(false);
  // Sans compte, même ouvert aux inscriptions sans compte : non.
  const sansCompte = { ...soiree, sansCompte: true };
  expect(canInscrireEvenement(null, null, sansCompte)).toBe(false);
  expect(canInscrireEvenement(qui(CLARA), CLARA, { ...soiree, pour: "equipe:regie" })).toBe(false);
  // L'église et les sections : la route ne filtrait pas, elle ne filtre toujours pas.
  expect(canInscrireEvenement(null, null, { ...soiree, pour: "eglise" })).toBe(true);
  expect(canInscrireEvenement(qui(CLARA), CLARA, { ...soiree, pour: "Groupe Paix" })).toBe(true);
});

test("E5 : la notification d'un évènement d'équipe part aux seuls membres de l'équipe", async () => {
  const users: Record<string, Record<string, unknown>> = {
    "uid-bruno": { dansEquipes: ["da"] }, "uid-alice": { dansEquipes: ["da", "medias"] },
    "uid-clara": { dansEquipes: ["medias"] }, "uid-chloe": { coordination: true }, "uid-noe": { poles: ["da"] },
  };
  const db = {
    collection: () => ({ get: async () => ({ docs: Object.entries(users).map(([id, d]) => ({ id, data: () => d })) }) }),
  } as unknown as Parameters<typeof destinatairesEvenement>[0];
  expect((await destinatairesEvenement(db, { pour: "equipe:da" })).sort()).toEqual(["uid-alice", "uid-bruno"]);
});

test("E4 : dans l'App, un non-membre ne voit ni la carte ni la fiche de l'évènement d'équipe", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, CLARA, { "evenements/soiree": SOIREE }, "/evenements");
  await expect(page.getByRole("heading", { name: "Église" }).first()).toBeVisible();
  await expect(page.getByText("Soirée DA")).toHaveCount(0);
  await page.goto("/evenements/soiree");
  await expect(page.getByText("Évènement introuvable.")).toBeVisible();
});

test("E4 : la coordination voit l'évènement d'équipe, avec le badge de l'équipe sur la carte et la fiche", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, CHLOE, { "evenements/soiree": SOIREE }, "/evenements");
  // Téléphone et tablette : la grande carte porte le badge. Grand écran (deux volets) : la ligne
  // de l'agenda aussi (relecture), pas seulement la fiche montrée à droite.
  const versLaFiche = page.locator('a[href^="/evenements/soiree"]');
  await expect(versLaFiche.first()).toBeVisible();
  for (let i = 0; i < await versLaFiche.count(); i++) {
    await expect(versLaFiche.nth(i).getByText("TEAM DA", { exact: true })).toBeVisible();
  }
  await capture(page, info, "carte-coordination");
  await page.goto("/evenements/soiree");
  await expect(page.getByRole("heading", { name: "Soirée DA" }).first()).toBeVisible();
  await expect(page.getByText("TEAM DA", { exact: true }).first()).toBeVisible();
});

test("E3 : un membre de l'équipe s'inscrit à l'évènement d'équipe, la fiche le dit inscrit", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, BRUNO, { "evenements/soiree": SOIREE }, "/evenements/soiree");
  let sent: { evenementId: string; ajouter: string[] } | null = null;
  await page.route("**/api/evenements/inscription", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true, inscrits: 1, mine: { id: "uid-bruno", nom: "Bruno M.", invites: 0 }, invites: [] } });
  });
  await page.getByRole("button", { name: "S'inscrire" }).click();
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByTestId("fiche-carte").getByText("Inscrit", { exact: true })).toBeVisible();
  expect(sent).toEqual({ evenementId: "soiree", ajouter: [] }); // lot BA : les invités se donnent par leur nom
  await capture(page, info, "inscrit");
});

test("E3 : au Back-Office, la fiche de gestion de l'évènement d'équipe porte la carte des inscrits", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, ALICE, {
    "evenements/soiree": { ...SOIREE, inscrits: 1 },
    "evenements/soiree/inscriptions/uid-bruno": { uid: "uid-bruno", nom: "Bruno M.", invites: 0, createdAt: "2026-10-01T09:00:00Z" },
  }, "/back-office/evenements/soiree");
  await expect(page.getByText("Bruno M.").first()).toBeVisible();
  await expect(page.getByRole("region", { name: /^Sujets/ })).toHaveCount(0);
});

test("E5 : « Nouvel évènement » pour une équipe, « Prévenir les membres » coché, demande la notification de publication", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  const db = await signInAs(page, ALICE, {}, "/back-office/evenements/nouveau");
  let notifie: { evenementId: string } | null = null;
  await page.route("**/api/push/notify-evenement", (route) => {
    notifie = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true } });
  });
  await page.getByLabel("Public").selectOption({ label: "TEAM DA" });
  await expect(page.getByRole("switch", { name: "Prévenir les membres" })).toBeChecked();
  await page.getByLabel("Nom de l'évènement").fill("Soirée DA");
  await page.getByLabel("Date", { exact: true }).fill("2026-10-10");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await page.waitForURL(/\/back-office\/evenements\/fake-\d+\/?$/);
  const id = creee(db).path.split("/")[1];
  await expect.poll(() => notifie).toEqual({ evenementId: id });
});

// ─── Relecture du lot E ─────────────────────────────────────────────────────

test("relecture, retournée par la décision 43 : un référent a l'entrée Évènements et « Nouvel évènement » ; un simple membre, Tâches et Réunions", () => {
  // Le choix V18POLE (spec-retouches-v18.md) est levé (lot 1 du chantier « équipes et groupes », EQ21) :
  // un référent sans droit d'annonces crée les évènements de son équipe.
  const profil = (p: FakeProfile) => p as unknown as UserProfile;
  const referent = { ...BRUNO, referentDe: ["da"] };
  expect(droitsDesPages(qui(referent), profil(referent))).toEqual({ taches: true, evenements: true, reunions: true });
  // Piste A (BO4) : un simple membre n'a plus de Back-Office.
  expect(entreesBackOffice(qui(BRUNO), profil(BRUNO))).toEqual([]);
  expect(droitsDesPages(qui(ALICE), profil(ALICE)).evenements).toBe(true);
});

test("relecture : depuis « Ajouter » du Calendrier, « Évènement » propose l'équipe de la personne", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, ALICE, {}, "/back-office/calendrier");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  // Téléphone : la feuille du jour (« Nouvel évènement le … ») ; ailleurs, le menu « Évènement | Réunion ».
  if (info.project.name === "telephone") await page.getByRole("link", { name: /^Nouvel évènement le / }).click();
  else await page.getByRole("menuitem", { name: "Évènement", exact: true }).click();
  await page.waitForURL(/\/back-office\/evenements\/nouveau\/?(\?date=\d{4}-\d{2}-\d{2})?$/);
  await expect(page.getByLabel("Public").locator("option")).toHaveText(["TEAM DA", "COMITÉ PAIX"]); // lot RS : la présidence de Paix ne crée plus d'évènement « Groupe Paix » (réunion de son comité seulement) ; le référent DA crée pour son équipe
});

test("relecture : un évènement d'équipe n'a pas « sans compte » — rien n'est écrit ; « Invités par membre » reste (BA4)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  // lot RS : les sections ne se créent plus que par le Comité Orga ; Alice est ici dans Orga pour avoir une section.
  const db = await signInAs(page, { ...ALICE, responsabilites: ["orga"] }, {}, "/back-office/evenements/nouveau");
  await sansPush(page);
  await page.getByLabel("Nom de l'évènement").fill("Soirée DA");
  await page.getByLabel("Date", { exact: true }).fill("2026-10-10");
  await page.getByLabel("Public").selectOption({ label: "TEAM DA" });
  await page.getByText("Plus d'options").click();
  // Lot BA4 : la case « sans compte » n'existe plus ; le plafond d'invités nommés, si (l'équipe peut le mettre à 0).
  await expect(page.getByRole("checkbox", { name: "Les personnes sans compte peuvent s'inscrire" })).toHaveCount(0);
  await expect(page.getByLabel("Places")).toBeVisible();
  await page.getByLabel("Invités par membre").selectOption("0");
  await page.getByRole("button", { name: "Créer l'évènement" }).click();
  await page.waitForURL(/\/back-office\/evenements\/fake-\d+\/?$/);
  expect(creee(db).data).toMatchObject({ pour: "equipe:da", reunion: false, sansCompte: false, invitesParMembre: 0 });
});

test("relecture BA : un évènement « sans compte » d'avant le lot passé à une équipe perd « sans compte » à l'enregistrement", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  const docs = { "evenements/soiree": { ...SOIREE, pour: "Groupe Paix", sansCompte: true } };
  const db = await signInAs(page, { ...ALICE, responsabilites: ["orga"] }, docs, "/back-office/evenements/soiree/modifier");
  await page.getByLabel("Public").selectOption({ label: "TEAM DA" });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect.poll(() => db.writes.find((w) => w.method === "PATCH" && w.path === "evenements/soiree")?.data)
    .toMatchObject({ pour: "equipe:da", sansCompte: false });
});

test("relecture : « Seulement moi » au calendrier ne lit pas l'inscription d'un évènement d'équipe qu'on ne voit pas", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  // Aucun Sheet réel depuis les tests.
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const lues: string[] = [];
  page.on("request", (r) => {
    const m = /\/evenements\/([^/]+)\/inscriptions\//.exec(decodeURIComponent(r.url()));
    if (m && r.method() === "GET") lues.push(m[1]);
  });
  const FETE = { ...BASE, titre: "Fête de l'église", pour: "eglise", date: "2026-10-12", organisateurUid: "uid-autre" };
  // Clara est à TEAM MÉDIAS : la soirée de TEAM DA ne lui est pas montrée, la fête de l'église si.
  await signInAs(page, CLARA, { "evenements/soiree": { ...SOIREE, organisateurUid: "uid-autre" }, "evenements/fete": FETE }, "/back-office/calendrier");
  await expect(page.getByTestId("calendrier")).not.toHaveAttribute("aria-busy", "true");
  await page.getByRole("button", { name: "Seulement moi" }).click();
  await expect(page.getByTestId("calendrier")).not.toHaveAttribute("aria-busy", "true");
  await expect.poll(() => lues).toContain("fete");
  expect(lues, "la soirée de TEAM DA n'est pas lue").not.toContain("soiree");
});

/** Une base Firestore simulée pour `inscrire` : documents lus, écritures de la transaction gardées. */
function baseSimulee(docs: Record<string, Record<string, unknown>>) {
  const ecrits: Record<string, Record<string, unknown>> = {};
  let n = 0;
  const lire = async (chemin: string) => ({ exists: chemin in docs, data: () => docs[chemin] });
  type Ref = { path: string; id: string; get: () => ReturnType<typeof lire>; collection: (c: string) => { doc: (id?: string) => Ref } };
  const ref = (chemin: string): Ref => ({
    path: chemin,
    id: chemin.split("/").pop()!,
    get: () => lire(chemin),
    collection: (c) => ({ doc: (id) => ref(`${chemin}/${c}/${id ?? `auto-${++n}`}`) }),
  });
  const db = {
    collection: (c: string) => ({ doc: (id: string) => ref(`${c}/${id}`) }),
    runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>) => fn({
      get: (r: Ref) => lire(r.path),
      set: (r: Ref, d: Record<string, unknown>) => { ecrits[r.path] = d; },
      update: (r: Ref, d: Record<string, unknown>) => { ecrits[r.path] = { ...docs[r.path], ...d }; },
    }),
  };
  return { db: db as unknown as Parameters<typeof inscrire>[0], ecrits };
}

test("E6 : la route d'inscription lit le profil en base — un membre de l'équipe s'inscrit, un autre reçoit 403", async () => {
  // Une date lointaine : la période d'inscription ne refuse rien, quel que soit le jour du test.
  const soiree = { ...SOIREE, date: "2099-10-10", organisateurUid: "uid-autre" };
  const { db, ecrits } = baseSimulee({
    "evenements/soiree": soiree,
    "evenements/regie": { ...soiree, pour: "equipe:regie" },
    "users/uid-bruno": { firstName: "Bruno", lastName: "M.", dansEquipes: ["da"] },
    "users/uid-clara": { firstName: "Clara", lastName: "V.", dansEquipes: ["medias"] },
    "users/uid-rose": { firstName: "Rose", lastName: "L.", dansEquipes: ["regie"] },
  });
  const res = await inscrire(db, qui(BRUNO), { evenementId: "soiree", invites: 0, nomLibre: "" });
  expect(res.inscrits).toBe(1);
  expect(ecrits["evenements/soiree/inscriptions/uid-bruno"]).toMatchObject({ uid: "uid-bruno", nom: "Bruno M.", invites: 0 });

  await expect(inscrire(db, qui(CLARA), { evenementId: "soiree", invites: 0, nomLibre: "" })).rejects.toMatchObject({ status: 403 });
  expect(ecrits["evenements/soiree/inscriptions/uid-clara"]).toBeUndefined();

  // L'équipe se lit dans `dansEquipes` du profil.
  await expect(inscrire(db, { uid: "uid-rose", email: "rose@example.com" }, { evenementId: "regie", invites: 0, nomLibre: "" }))
    .resolves.toMatchObject({ inscrits: 1 });
  await expect(inscrire(db, qui(CLARA), { evenementId: "regie", invites: 0, nomLibre: "" })).rejects.toMatchObject({ status: 403 });
});

// ─── S9 : inscriptions sans compte, limite par adresse et plafond par évènement ───

test("S9 : 5 inscriptions sans compte par adresse et par 10 minutes, la sixième est refusée", () => {
  const hits = new Map<string, number[]>();
  const t0 = Date.parse("2099-01-01T10:00:00Z");
  for (let i = 0; i < 5; i++) expect(limiteAtteinte(hits, "203.0.113.7", t0 + i * 1000)).toBe(false);
  expect(limiteAtteinte(hits, "203.0.113.7", t0 + 6000)).toBe(true);
  // Une autre adresse n'est pas touchée ; la même, dix minutes plus tard, repart à zéro.
  expect(limiteAtteinte(hits, "203.0.113.8", t0 + 6000)).toBe(false);
  expect(limiteAtteinte(hits, "203.0.113.7", t0 + 11 * 60 * 1000)).toBe(false);
});

test("S9 : au plus 60 places sans compte par évènement, invités compris ; avec compte, rien ne change", async () => {
  const ouvert = { ...BASE, pour: "eglise", date: "2099-10-10", sansCompte: true, organisateurUid: "uid-autre" };
  const { db, ecrits } = baseSimulee({
    "evenements/presque": { ...ouvert, inscrits: 58, inscritsSansCompte: PLAFOND_SANS_COMPTE - 2 },
    "evenements/plein": { ...ouvert, inscrits: 70, inscritsSansCompte: PLAFOND_SANS_COMPTE },
    "users/uid-bruno": { firstName: "Bruno", lastName: "M.", dansEquipes: ["da"] },
  });
  // 58 + 1 + 1 invité = 60 : accepté, compteur tenu dans la même écriture.
  await expect(inscrire(db, null, { evenementId: "presque", invites: 1, nomLibre: "Visiteur" })).resolves.toMatchObject({ inscrits: 60 });
  expect(ecrits["evenements/presque"]).toMatchObject({ inscrits: 60, inscritsSansCompte: PLAFOND_SANS_COMPTE });
  // 58 + 1 + 2 invités = 61 : refusé, avec son code.
  await expect(inscrire(db, null, { evenementId: "presque", invites: 2, nomLibre: "Visiteur" })).rejects.toMatchObject({ status: 409, code: "limiteSansCompte" });
  await expect(inscrire(db, null, { evenementId: "plein", invites: 0, nomLibre: "Visiteur" })).rejects.toMatchObject({ status: 409, code: "limiteSansCompte" });
  // Un membre connecté passe, et le compteur sans compte n'est pas touché.
  await expect(inscrire(db, qui(BRUNO), { evenementId: "plein", invites: 0, nomLibre: "" })).resolves.toMatchObject({ inscrits: 71 });
  expect(ecrits["evenements/plein"]).not.toHaveProperty("inscritsSansCompte", 61);
});

// Routes et messages : la route tourne sur le serveur de test (interrupteur ouvert), sans base.

test("S9 : la route refuse (429) la sixième inscription sans compte d'une même adresse en 10 minutes", async ({ request }) => {
  // Adresse tirée au hasard : le compteur vit dans le serveur de test, un second passage ne doit pas en hériter.
  const adresse = `198.51.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}, 10.0.0.1`;
  const poster = (headers: Record<string, string>) =>
    request.post("/api/evenements/inscription", { headers: { "x-forwarded-for": adresse, ...headers }, data: { evenementId: "x", invites: 0, nom: "Visiteur" } });
  // Les cinq premières passent la limite (sans base elles échouent plus loin, jamais en 429).
  for (let i = 0; i < 5; i++) expect((await poster({})).status()).not.toBe(429);
  expect((await poster({})).status()).toBe(429);
  expect(await (await poster({})).json()).toMatchObject({ code: "tropDeDemandes" });
});

test("S9 : la limite par adresse ne vise que les inscriptions sans compte", () => {
  const hits = new Map<string, number[]>();
  const t0 = Date.parse("2099-01-01T10:00:00Z");
  for (let i = 0; i < 8; i++) expect(limiteSansCompte({ uid: "uid-bruno", email: "bruno@example.com" }, hits, "203.0.113.9", t0 + i)).toBe(false);
  expect(hits.size).toBe(0);
  for (let i = 0; i < 5; i++) expect(limiteSansCompte(null, hits, "203.0.113.9", t0 + i)).toBe(false);
  expect(limiteSansCompte(null, hits, "203.0.113.9", t0 + 6)).toBe(true);
});

test("S9 : le plafond atteint, refusé par inscrire, sort de la route en 409 avec son code", async () => {
  const { db } = baseSimulee({
    "evenements/plein": { ...BASE, pour: "eglise", date: "2099-10-10", sansCompte: true, organisateurUid: "uid-autre", inscrits: 70, inscritsSansCompte: PLAFOND_SANS_COMPTE },
  });
  const erreur = await inscrire(db, null, { evenementId: "plein", invites: 0, nomLibre: "Visiteur" }).then(() => null, (e: unknown) => e);
  expect(erreur).toBeInstanceOf(HttpError);
  const res = errorResponse(erreur);
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ code: "limiteSansCompte" });
});

test("un refus d'inscription s'affiche en 中文 dans la fiche quand la page est en 中文", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
  await signInAs(page, BRUNO, { "evenements/soiree": SOIREE }, "/evenements/soiree");
  await page.route("**/api/evenements/inscription", (route) =>
    route.fulfill({ status: 409, json: { error: "Il n'y a plus assez de places.", code: "complet" } }));
  await page.getByRole("button", { name: zhTranslations.evenements.sinscrire, exact: true }).click();
  // Lot BA : « Confirmer » dit le nombre de places (1 : moi seul).
  await page.getByRole("button", { name: zhTranslations.evenements.confirmerPlaces_other.replace("{{count}}", "1"), exact: true }).click();
  await expect(page.getByText(zhTranslations.evenements.refus.complet)).toBeVisible();
  await expect(page.getByText(frTranslations.evenements.refus.complet)).toHaveCount(0);
});

test("refus d'inscription : en 中文 quand <html lang> est zh-CN", () => {
  if (!i18n.isInitialized) {
    void i18n.init({ resources: { fr: { translation: frTranslations }, "zh-CN": { translation: zhTranslations } }, lng: "fr", fallbackLng: "fr", interpolation: { escapeValue: false } });
  }
  const g = globalThis as unknown as { document?: unknown };
  const avant = g.document;
  try {
    g.document = { documentElement: { lang: "zh-CN" } };
    for (const cle of ["evenements.refus.limiteSansCompte", "evenements.refus.complet", "evenements.inscriptionError"]) {
      expect(messageTraduit(cle)).toMatch(/[\u4e00-\u9fff]/);
    }
    g.document = { documentElement: { lang: "fr" } };
    expect(messageTraduit("evenements.refus.limiteSansCompte")).toBe("La limite des inscriptions sans compte est atteinte.");
  } finally {
    g.document = avant;
  }
});

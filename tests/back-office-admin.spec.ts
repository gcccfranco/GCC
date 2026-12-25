import { expect, test, type Page } from "@playwright/test";
import { notifie, orga, presidentGroupe, publie, remplit, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ongletsRail, repondreDansLeSite } from "./helpers/agencement";
import { readFileSync } from "node:fs";
import { planningsDuBackOffice, sousPartiesEvenements } from "../src/lib/access";

// Lot U6 (docs/spec-back-office.md), tranche B2 — l'Admin fusionnée dans le
// Back-Office (table Q3, adresses Q4) : Planning (plannings en modification
// directe, Sans compte), Équipes (Organigramme, Personnes — Import et Inscriptions
// retirés le 06/10/2026), Messages (Réception, Notifier, Questionnaire) ; `/admin` et
// `/notifier` redirigent ; Moi et le menu du compte perdent Notifier et
// Administration ; le planning de l'App passe en lecture (Q14), l'onglet Table y
// montre la carte Petit déj et la carte compacte « Prépa. Table du Seigneur ».

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");

const CULTE = csv([
  ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
  ["20/09", "Président A.", "Choriste B.", "Choriste C.", "Pianiste D.", "", "Batteur F.", "Sono G.", "Projection H.", "Orateur I.", "", "", ""],
  ["27/09", "Président J.", "Choriste K.", "Alice Q.", "Pianiste M.", "Guitariste N.", "Batteur O.", "Sono P.", "Projection Q.", "Orateur R.", "", "", ""],
]);
// Onglet Franco_Table_PtD : la date en colonne 1, l'équipe dans les colonnes 2 à 5.
const TABLE = csv([
  ["", "PRÉPARATION TABLE"],
  ["", "20/09", "Membre A.", "Membre B."],
  ["", "27/09", "Membre C.", "Membre D."],
  ["", "04/10", "Membre E.", "Membre F."],
]);

const ADMIN: FakeProfile = { uid: "uid-admin", email: "tc328829@gmail.com", firstName: "Admin", lastName: "T." };
/** Lot AO : référent Louange (remplit les plannings du culte) — plus la case « plannings ». */
const ECRIVAIN: FakeProfile = { uid: "uid-ecr", email: "ecr@example.com", firstName: "Choriste", lastName: "B.", planningName: "Choriste B.", ...remplit("culte") };
/** Notifie le Groupe Paix et publie son planning (rôles « Notifier » et « Publie » de l'organigramme du groupe, lot AO). */
const NOTIFY: FakeProfile = { uid: "uid-no", email: "no@example.com", firstName: "Noé", lastName: "T.", ...notifie("Groupe Paix"), ...publie("paix") };
/** Tient l'organigramme, sans être admin. */
const EQUIPIER: FakeProfile = { uid: "uid-eq", email: "eq@example.com", firstName: "Elsa", lastName: "N.", ...orga() };

/** Ouvre `to` le vendredi 18/09/2026 (dimanche courant = 20/09, T3), Sheet simulé. */
async function ouvrir(page: Page, qui: FakeProfile, to: string, docs: Record<string, Record<string, unknown>> = {}) {
  await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    const body = sheet === "Franco_Louange" ? CULTE : sheet === "Franco_Table_PtD" ? TABLE : "";
    return route.fulfill({ status: 200, contentType: "text/csv", body });
  });
  return signInAs(page, qui, docs, to);
}

/** Les sous-parties d'une entrée (contrôle segmenté). */
const sousParties = (page: Page) => page.getByRole("navigation", { name: "Sous-parties" });
/** Les plannings du Back-Office (pilules). */
const plannings = (page: Page) => page.getByRole("navigation", { name: "Plannings" });
const laCase = (page: Page, date: string, colonne: string) =>
  page.locator(`[data-case="${date}|${colonne}"]`).filter({ visible: true });

// ─── Purs ────────────────────────────────────────────────────────────────────

test("planningsDuBackOffice : ceux qu'on remplit ou publie ; tous pour un admin", () => {
  const u = (email: string) => ({ email });
  expect(planningsDuBackOffice(u(ADMIN.email), null)).toEqual(["culte", "table", "groupes", "edd", "campus", "intergroupe", "interfranco"]);
  expect(planningsDuBackOffice(u(ECRIVAIN.email), { plannings: ["culte"] })).toEqual(["culte"]);
  expect(planningsDuBackOffice(u("x@example.com"), { plannings: ["fidelite", "eddDaban", "campusSoir"] })).toEqual(["groupes", "edd", "campus"]);
  // Publier un trimestre : le Culte (« Culte Francophone » ou « * ») et les groupes.
  expect(planningsDuBackOffice(u(NOTIFY.email), { notify: ["Groupe Paix"] })).toEqual(["groupes"]);
  expect(planningsDuBackOffice(u("x@example.com"), { notify: ["*"] })).toEqual(["culte", "groupes"]);
  expect(planningsDuBackOffice(u("x@example.com"), { notify: ["Campus"] })).toEqual([]);
  expect(planningsDuBackOffice(null, null)).toEqual([]);
});

// ─── Messages ────────────────────────────────────────────────────────────────

/** Depuis BO-E1, une Réception vide n'a qu'un message vide : les deux titres supposent un signalement et une proposition. */
const RECEPTION = {
  "reports/r1": { kind: "site", title: "Le planning ne s'affiche pas", status: "pending", createdAt: new Date("2026-09-17T10:00:00Z"),
    description: "Page blanche.", songSlug: "", songTitle: "", pageUrl: "", authorName: "Inès V.", authorId: "uid-ines", authorEmail: "" },
  "songProposals/p1": { title: "Tu es fidèle", youtubeUrl: "https://example.com/video", pdfUrl: "", status: "pending",
    createdAt: new Date("2026-09-16T10:00:00Z"), authorName: "Noé T.", authorId: "uid-noe" },
};

test.describe("B2 : Messages (Réception, Notifier, Questionnaire)", () => {
  test("admin : Réception par défaut, avec les signalements et les propositions de chants", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/messages", RECEPTION);
    await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
    const onglets = ongletsRail(page);
    await expect(onglets.getByRole("link")).toHaveText(["Réception", "Notifier", "Questionnaire"]);
    await expect(onglets.getByRole("link", { name: "Réception" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Signalements" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Propositions de chants" })).toBeVisible();
    // L'ancienne page n'est plus là : ni son titre ni ses onglets.
    await expect(page.getByRole("heading", { name: "Administration" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Membres/ })).toHaveCount(0);
  });

  // BO-G, 15 : une date écrite en chaîne ISO (ou en nombre) au lieu d'un horodatage ne fait plus tomber la page.
  test("admin : un signalement dont la date est une chaîne ISO, une proposition dont la date est un nombre : la page reste, avec leurs dates", async ({ page }) => {
    const docs = {
      "reports/r1": { ...RECEPTION["reports/r1"], createdAt: "2026-09-17T10:00:00Z" },
      "reports/r2": { ...RECEPTION["reports/r1"], title: "Date illisible", createdAt: "pas une date" },
      "songProposals/p1": { ...RECEPTION["songProposals/p1"], createdAt: Date.parse("2026-09-16T10:00:00Z") },
    };
    await ouvrir(page, ADMIN, "/back-office/messages", docs);
    await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Signalements" })).toBeVisible();
    await expect(page.getByText("Une erreur est survenue")).toHaveCount(0);
    await expect(page.getByText("Le planning ne s'affiche pas").first()).toBeVisible();
    await expect(page.getByText("Date illisible").first()).toBeVisible();
    await expect(page.getByText("Tu es fidèle").first()).toBeVisible();
    await expect(page.getByText(/17\/09\/2026/).first()).toBeVisible();
    await expect(page.getByText(/16\/09\/2026/).first()).toBeVisible();
  });

  test("admin : Notifier compose une notification, sans « Publier un planning » ni la destination « Annonces »", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/messages");
    await ongletsRail(page).getByRole("link", { name: "Notifier" }).click();
    await expect(page).toHaveURL(/\/back-office\/messages\/notifier\/?$/);
    // Agencement v18 (B11) : l'audience en pilules.
    await expect(page.getByRole("group", { name: "Audience" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Publier un planning" })).toHaveCount(0);
    await expect(page.locator("option", { hasText: "Annonces" })).toHaveCount(0);
  });

  test("admin : Questionnaire", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/messages/questionnaire");
    // Agencement v18 (B12) : l'onglet du rail, sous l'en-tête « Messages ».
    await expect(ongletsRail(page).getByRole("link", { name: "Questionnaire" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Aucune réponse pour l'instant.")).toBeVisible();
    // bo-messages-planning-3 : le chiffre partout, plus de titre en capitales, le lien libellé comme une action.
    await expect(page.getByText(/^0\s+réponse$/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Questionnaire", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ouvrir le questionnaire" })).toHaveAttribute("href", /\/questionnaire/);
  });

  test("droit de notifier seul : Messages mène à Notifier, sans Réception ni Questionnaire", async ({ page }) => {
    await ouvrir(page, NOTIFY, "/back-office/messages");
    await expect(page).toHaveURL(/\/back-office\/messages\/notifier\/?$/);
    await expect(page.getByRole("group", { name: "Audience" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Réception" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Questionnaire" })).toHaveCount(0);
    await page.goto("/back-office/messages/questionnaire");
    await expect(page.getByText("Page réservée aux administrateurs.")).toBeVisible();
  });
});

// ─── Équipes ─────────────────────────────────────────────────────────────────

test.describe("B2 : Équipes (Organigramme, Personnes)", () => {
  // Retours du 06/10/2026 : plus d'onglet Import (« on va tout faire manuellement ») ni
  // d'onglet Inscriptions — l'ouverture des comptes passe en tête de Personnes, et
  // « Recalculer depuis l'organigramme » au bas de l'Organigramme, pour les admins (dans son
  // en-tête depuis l'agencement v18, B8).
  test("admin : l'organigramme se modifie ici ; Personnes à côté, inscriptions en tête", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/equipes");
    await expect(page.getByRole("heading", { level: 1, name: "Équipes" })).toBeVisible();
    // lot RS : un troisième onglet « Responsabilités » (admins seuls)
    await expect(ongletsRail(page).getByRole("link")).toHaveText(["Organigramme", "Personnes", "Responsabilités"]);
    await expect(page.getByTestId("equipe-orga").getByRole("button", { name: "Modifier" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Recalculer depuis l'organigramme" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Importer/ })).toHaveCount(0);

    await ongletsRail(page).getByRole("link", { name: "Personnes" }).click();
    await expect(page).toHaveURL(/\/back-office\/equipes\/personnes\/?$/);
    const recherche = page.getByRole("searchbox", { name: /Rechercher un membre/ });
    await expect(recherche).toBeVisible();
    // Agencement v18 (B9) : la carte des inscriptions, dans l'en-tête, avant la liste des membres.
    const inscriptions = page.getByRole("region", { name: "Inscriptions" });
    await expect(inscriptions).toBeVisible();
    await expect(inscriptions.getByRole("switch", { name: "Inscriptions ouvertes", exact: true })).toBeVisible();
    const yInscriptions = (await inscriptions.boundingBox())!.y;
    const yMembres = (await recherche.boundingBox())!.y;
    expect(yInscriptions).toBeLessThan(yMembres);
  });

  test("admin : Import et Inscriptions n'existent plus comme pages", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/equipes");
    for (const chemin of ["/back-office/equipes/import", "/back-office/equipes/inscriptions", "/back-office/planning/import"]) {
      const reponse = await page.goto(chemin);
      expect(reponse?.status(), chemin).toBe(404);
    }
  });

  test("droit Équipes sans être admin : l'organigramme seul, Personnes réservée", async ({ page }) => {
    await ouvrir(page, EQUIPIER, "/back-office/equipes");
    await expect(page.getByTestId("equipe-orga").getByRole("button", { name: "Modifier" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Personnes" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Recalculer depuis l'organigramme" }), "réservé aux admins").toHaveCount(0);
    await page.goto("/back-office/equipes/personnes");
    await expect(page.getByText("Page réservée aux administrateurs.")).toBeVisible();
  });

  test("dans l'App, l'organigramme se lit sans « Modifier », même pour un admin", async ({ page }) => {
    await ouvrir(page, ADMIN, "/equipes");
    await expect(page.getByTestId("equipe-orga")).toBeVisible();
    await expect(page.getByRole("button", { name: "Modifier" })).toHaveCount(0);
  });
});

// ─── Planning ────────────────────────────────────────────────────────────────

test.describe("B2 : Planning (plannings, Sans compte)", () => {
  // Retours du 06/10/2026 : plus d'onglet Import (ni import du Sheet, ni reprise du petit déj).
  test("admin : tous les plannings et Sans compte, sans Import", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/planning");
    await expect(page).toHaveURL(/\/back-office\/planning\/culte\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    // Piste A (BO7) : plus de sous-parties dans le Planning.
    await expect(sousParties(page)).toHaveCount(0);
    await expect(plannings(page).getByRole("link")).toHaveText(["Culte Franco", "Prépa. Table", "Groupes", "EDD", "Campus", "Intergroupe", "Interfranco"]);

    // Piste A (BO7) : « Sans compte » est la sous-page d'Équipes › Personnes ; l'ancienne adresse y mène.
    await page.goto("/back-office/planning/sans-compte");
    await expect(page).toHaveURL(/\/back-office\/equipes\/personnes\/sans-compte\/?$/);
    await expect(page.getByRole("heading", { level: 2, name: /^Noms du planning sans compte \(\d+\)$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Importer|Reprendre les noms/ })).toHaveCount(0);
  });

  test("les routes d'import n'existent plus, même interrupteur ouvert", async ({ request }) => {
    for (const route of ["/api/admin/importer-planning", "/api/equipes/importer", "/api/admin/reprendre-petit-dej"]) {
      const reponse = await request.post(`${route}/`, { data: {} });
      expect(reponse.status(), route).toBe(404);
    }
  });

  test("référent Louange : les plannings du culte seuls, la grille ouverte en modification, l'export", async ({ page }) => {
    await ouvrir(page, ECRIVAIN, "/back-office/planning");
    await expect(page).toHaveURL(/\/back-office\/planning\/culte\/?$/);
    // Lot AO : le référent Louange remplit les cinq plannings du culte (Campus, Intergroupe, Interfranco avec le Culte Franco), pas
    // seulement le Culte : l'ancien droit « plannings: culte » n'a pas d'équivalent plus étroit dans l'organigramme.
    await expect(plannings(page).getByRole("link")).toHaveText(["Culte Franco", "Campus", "Intergroupe", "Interfranco"]);
    await expect(page.getByRole("link", { name: "Import" })).toHaveCount(0);
    // Pas de « Modifier » à toucher d'abord : les cases sont déjà des boutons.
    await expect(laCase(page, "2026-09-27", "presidence").getByRole("button")).toHaveText("Président J.");
    await expect(laCase(page, "2026-09-20", "guitare").getByRole("button", { name: /Choisir/ })).toBeVisible();
    await expect(page.locator('[data-grille="culte"]').getByRole("button", { name: "Modifier", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Exporter (modèle du Sheet)" })).toBeVisible();
  });

  test("qui publie le Groupe Paix : les groupes seuls, et « Publier le T… » ici (plus dans Notifier)", async ({ page }) => {
    await ouvrir(page, NOTIFY, "/back-office/planning");
    await expect(page).toHaveURL(/\/back-office\/planning\/groupes\/?$/);
    await expect(plannings(page).getByRole("link")).toHaveText(["Groupes"]);
    // Le trimestre suivant, pas encore publié (cadenas) : « Publier le T4 ».
    await page.getByRole("tab", { name: /^T4/ }).click();
    await expect(page.getByRole("button", { name: "Publier le T4" })).toBeVisible();
  });

  test("dans l'App, qui publie ne trouve ni « Publier le T… » ni export", async ({ page }) => {
    await ouvrir(page, NOTIFY, "/planning/groupes");
    await expect(page.locator('[data-grille]')).toBeVisible();
    await expect(page.getByRole("tab", { name: /^T4/ }), "le brouillon ne se montre qu'au Back-Office").toHaveCount(0);
    await expect(page.getByRole("button", { name: /^(Publier|Masquer) le T\d/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
  });

  test("un planning qu'on ne remplit ni ne publie n'est pas dans le Back-Office", async ({ page }) => {
    await ouvrir(page, ECRIVAIN, "/back-office/planning/groupes");
    await expect(page.locator("[data-grille]")).toHaveCount(0);
    await expect(page.getByText("Page réservée aux responsables de ce planning.")).toBeVisible();
  });

  test("dans l'App, le planning se lit : ni case à remplir, ni export, même pour qui le remplit", async ({ page }) => {
    await ouvrir(page, ECRIVAIN, "/planning/culte");
    await expect(laCase(page, "2026-09-27", "presidence")).toHaveText("Président J.");
    await expect(laCase(page, "2026-09-27", "presidence").getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Modifier", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
  });

  test("dans l'App, l'onglet Table : la carte Petit déj et la carte compacte de la Table, sans grille", async ({ page }) => {
    await ouvrir(page, ADMIN, "/planning/table");
    await expect(page.getByRole("region", { name: "Petit déj", exact: true })).toBeVisible();
    const table = page.getByRole("region", { name: "Prépa. Table du Seigneur" });
    await expect(table).toContainText("Membre A., Membre B.");
    await expect(table, "les équipes du trimestre (agencement v18, A4), plus seulement le prochain dimanche").toContainText("Membre C., Membre D.");
    await expect(page.locator("[data-grille]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
  });

  test("dans le Back-Office, la Table est la grille, sans la carte Petit déj", async ({ page }) => {
    await ouvrir(page, ADMIN, "/back-office/planning/table");
    await expect(page.locator('[data-grille="table"]')).toBeVisible();
    await expect(laCase(page, "2026-09-27", "equipe").getByRole("button")).toBeVisible();
    await expect(page.getByRole("region", { name: "Petit déj" })).toHaveCount(0);
  });
});

// ─── Anciennes adresses, Moi et menu du compte ─────────────────────────────

test.describe("B2 : anciennes adresses et menus", () => {
  test("/admin mène au tableau de bord, /notifier à Messages › Notifier", async ({ page }) => {
    await ouvrir(page, ADMIN, "/admin");
    await expect(page).toHaveURL(/\/back-office\/?$/);
    await page.goto("/notifier");
    await expect(page).toHaveURL(/\/back-office\/messages\/notifier\/?$/);
  });

  test("Moi n'a plus Notifier ni Administration", async ({ page }) => {
    await ouvrir(page, ADMIN, "/moi");
    await expect(page.getByRole("link", { name: "Mon profil" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Notifier" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
  });

  test("ordinateur : le menu du compte n'a plus Notifier ni Administration", async ({ page }) => {
    test.skip(test.info().project.name !== "ordinateur", "menu du compte du pied de la barre latérale : ordinateur");
    await ouvrir(page, ADMIN, "/songs");
    await page.getByRole("searchbox").waitFor();
    // En développement, l'indicateur de Next couvre l'initiale du pied (il n'existe pas en ligne).
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.getByTestId("barre-laterale").getByTestId("pied-barre").getByRole("button", { name: "Compte" }).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Mon profil" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Notifier" })).toHaveCount(0);
    await expect(menu.getByRole("menuitem", { name: "Admin" })).toHaveCount(0);
  });
});

// ─── Captures, regardées à l'œil (trois appareils) ─────────────────────────

test("captures : Planning, Équipes, Messages au Back-Office ; la Table dans l'App", async ({ page }, info) => {
  const dossier = "test-results/back-office-captures";
  const capture = (nom: string) => page.screenshot({ path: `${dossier}/b2-${nom}-${info.project.name}.png` });
  await ouvrir(page, ADMIN, "/back-office/planning/culte", RECEPTION);
  await expect(laCase(page, "2026-09-27", "presidence").getByRole("button")).toBeVisible();
  await capture("planning-culte");
  await page.goto("/back-office/equipes");
  await expect(page.getByTestId("equipe-orga")).toBeVisible();
  await capture("equipes");
  await page.goto("/back-office/messages");
  await expect(page.getByRole("heading", { name: "Signalements" })).toBeVisible();
  await capture("messages");
  await page.goto("/planning/table");
  await expect(page.getByRole("region", { name: "Prépa. Table du Seigneur" })).toContainText("Membre A., Membre B.");
  await capture("app-table");
});

// ═══ B3 — Tâches et Évènements ═══════════════════════════════════════════════
// `/back-office/taches[/équipe]` ; `/taches` = « À faire pour moi » ; Évènements ·
// Scène (écran de U1) ; Réunions, entrée à part depuis l'agencement v18 (B15) ; nouveau, fiche de gestion, modifier ;
// redirections ; « Gérer dans le Back-Office » sur la fiche de l'App (Q14).

const COORD: FakeProfile = { uid: "uid-alice", email: "alice@example.com", firstName: "Alice", lastName: "Q.", dansEquipes: ["evenementiel", "edd"], referentDe: ["evenementiel", "edd"], responsabilites: ["orga"] /* lot RS : la coordination vient du Comité Orga */ };
const DA_ORG: FakeProfile = { uid: "uid-bruno", email: "bruno@example.com", firstName: "Bruno", lastName: "M.", dansEquipes: ["da"], referentDe: ["da"] };
const DA_MEMBRE: FakeProfile = { uid: "uid-dora", email: "dora@example.com", firstName: "Dora", lastName: "P.", dansEquipes: ["da"], referentDe: ["da"] };
const ANNONCEUR: FakeProfile = { uid: "uid-hugo", email: "hugo@example.com", firstName: "Hugo", lastName: "B.", ...presidentGroupe("bonte") };
/** Musicien : le public Louange (décision 5), sans être responsable (question 2). */
const MUSICIEN: FakeProfile = { uid: "uid-mu", email: "mu@example.com", firstName: "Léo", lastName: "V.", serviceRoles: { "Culte Francophone": ["musicien"] } };
const REFERENTE: FakeProfile = { uid: "uid-ref", email: "ref@example.com", dansEquipes: ["regie"], referentDe: ["regie"] };

const EV = {
  titre: "", type: "loisir", pour: "eglise", date: "2026-10-17", heure: "14:00", heureFin: "", dateFin: "",
  lieu: "Jardin", description: "", liens: [], images: [], placesMax: null, inscriptions: "auto", inscriptionOuverte: true,
  sansCompte: false, contact: "", organisateurUid: "uid-alice", organisateurNom: "Alice Q.", epingle: false, expiresAt: null,
  inscrits: 0, createdAt: "2026-09-20T10:00:00Z", updatedAt: "2026-09-20T10:00:00Z",
};
const REU = { ...EV, type: "eglise", pour: "equipe:da", inscriptions: "fermees", inscriptionOuverte: false, lieu: "Salle 2", heure: "20:00", organisateurUid: "uid-bruno", organisateurNom: "Bruno M." };
const DOCS_EV: Record<string, Record<string, unknown>> = {
  "evenements/fete": { ...EV, titre: "Fête de rentrée" },
  "evenements/culte": { ...EV, titre: "Repas du culte", pour: "Culte Francophone", date: "2026-10-24", organisateurUid: "uid-hugo", organisateurNom: "Hugo B." },
  "evenements/reu-da": { ...REU, titre: "Réunion DA", date: "2026-10-10" },
  "evenements/reu-da-sept": { ...REU, titre: "Réunion DA", date: "2026-09-05", compteRendu: { url: "https://docs.google.com/document/d/x", parUid: "uid-bruno", parNom: "Bruno M.", le: "2026-09-06T10:00:00Z" } },
  "evenements/reu-media": { ...REU, titre: "Réunion Média", pour: "equipe:medias", organisateurUid: "uid-marc", organisateurNom: "Marc V." },
};
const TACHE = {
  equipe: "da", titre: "Fond PPT", responsableUid: null, responsableNom: "", echeance: "2026-10-06",
  repetition: null, lien: "", note: "", prevenir: null, auteurUid: "uid-bruno",
  createdAt: "2026-09-01T10:00:00Z", updatedAt: "2026-09-01T10:00:00Z",
};

/** Ouvre `to` le lundi 5 octobre 2026 à 10:00, après une connexion sur `/moi` (une adresse
 *  qui redirige ne se laisse pas attendre par `signInAs`). */
async function ouvrirB3(page: Page, qui: FakeProfile, to: string, docs: Record<string, Record<string, unknown>> = DOCS_EV) {
  // Ces adresses mènent à l'Agenda du Calendrier, dont le panneau fixe du jour n'existe qu'à partir de 1 600 px (bo-evenements-2).
  if ((to === "/back-office/evenements" || to === "/back-office/reunions") && /^(ordinateur|tablette-paysage)/.test(test.info().project.name)) {
    await page.setViewportSize({ width: 1600, height: 900 });
  }
  await page.clock.setFixedTime(new Date("2026-10-05T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  const db = await signInAs(page, qui, docs, "/moi");
  await page.goto(to);
  return db;
}

// Agencement v18 (B15) : les réunions ont leur entrée ; Évènements garde Évènements · Scène.
test("sousPartiesEvenements : Évènements, Scène selon les droits (table Q2)", () => {
  const u = (p: FakeProfile) => ({ uid: p.uid, email: p.email });
  expect(sousPartiesEvenements(u(ADMIN), null)).toEqual(["evenements", "scene"]);
  // Ancien mode (la fonction pure lit la case cochée) : la Coordination de COORD y est cochée.
  expect(sousPartiesEvenements(u(COORD), { ...COORD, coordination: true })).toEqual(["evenements", "scene"]);
  expect(sousPartiesEvenements(u(ANNONCEUR), ANNONCEUR)).toEqual(["evenements"]);
  // Lot 1 du chantier « équipes et groupes » (décision 43) : un référent a la sous-partie Évènements.
  expect(sousPartiesEvenements(u(DA_ORG), DA_ORG)).toEqual(["evenements"]);
  expect(sousPartiesEvenements(u(REFERENTE), REFERENTE)).toEqual(["evenements"]);
  expect(sousPartiesEvenements(u(MUSICIEN), MUSICIEN)).toEqual([]);
  expect(sousPartiesEvenements(null, null)).toEqual([]);
});

test.describe("B3 : Tâches", () => {
  test("un référent de TEAM DA : /back-office/taches/da mène à la page de son équipe, où les tâches se gèrent", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/taches/da", { "equipes/da/taches/t1": TACHE });
    await expect(page).toHaveURL(/\/back-office\/equipes\/da\/?$/);
    // Piste A (BO7) : l'en-tête est le nom de l'équipe (plus de rail avec le compte) ; « Nouvelle tâche » est un lien de la section Tâches.
    await expect(page.getByRole("heading", { level: 1, name: "DA" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Tâches", exact: true }).getByRole("link", { name: "Nouvelle tâche" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Fond PPT/ })).toBeVisible();
  });

  // Supprimé (piste A, BO-D) : « admin : un onglet par équipe qui a des tâches, dans l'ordre de la table (EQ9) » : le rail des équipes n'existe plus.

  test("ancienne adresse : /taches/da mène à la page de l'équipe au Back-Office", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/taches/da");
    await expect(page).toHaveURL(/\/back-office\/equipes\/da\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "DA" })).toBeVisible();
  });

  test("App : /taches = « À faire pour moi », et une ligne vers les tâches des équipes pour un responsable", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/taches", { "equipes/da/taches/t1": TACHE });
    await expect(page.getByRole("heading", { name: "À faire pour moi" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Fond PPT/ })).toBeVisible();
    // Plus de liste des équipes dans l'App.
    await expect(page.getByRole("link", { name: "DA", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Les tâches des équipes/ })).toHaveAttribute("href", /^\/back-office\/taches\/?$/);
  });

  test("App : un musicien (public Louange) coche ses tâches ; sans Back-Office (piste A, BO4), aucun lien n'y mène", async ({ page }) => {
    // Lot 1 du chantier « équipes et groupes » (décision 5) : un rôle de service ouvre Tâches et Réunions.
    // Une tâche qui lui est confiée : « toute l'équipe », elle n'est qu'aux référents (décision 41).
    await ouvrirB3(page, MUSICIEN, "/taches", {
      "equipes/louange/taches/t1": { ...TACHE, equipe: "louange", titre: "Envoyer la setlist", responsableUid: "uid-mu", responsableNom: "Léo V." },
    });
    await expect(page.getByRole("checkbox", { name: /Envoyer la setlist/ })).toBeVisible();
    // Un simple membre n'a plus de Back-Office : pas de lien vers lui (sa page d'équipe dans l'app arrive en BO-D).
    await expect(page.getByRole("link", { name: /Les tâches des/ })).toHaveCount(0);
  });

  test("liens de la cloche : une tâche confiée ou terminée ouvre « À faire pour moi »", () => {
    // La page d'une équipe est au Back-Office ; « À faire pour moi » est ouvert à tout membre.
    for (const route of ["src/app/api/taches/assigne/route.ts", "src/app/api/taches/fait/route.ts"]) {
      const code = readFileSync(route, "utf8");
      expect(code).not.toMatch(/url ?[:=] ?`\/taches\/\$\{/);
      expect(code).toMatch(/url ?[:=] ?"\/taches"/);
    }
  });
});

test.describe("B3 : Évènements", () => {
  // BO-C : la liste des évènements est le Calendrier (Agenda, filtre « Évènements ») ; les fiches gardent leurs adresses.
  test("coordination : le Calendrier filtré sur Évènements liste ses évènements, sans les réunions", async ({ page }) => {
    await ouvrirB3(page, COORD, "/back-office/evenements");
    await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=evenements$/);
    await expect(page.getByRole("heading", { level: 1, name: "Calendrier" })).toBeVisible();
    // Les entrées de l'Agenda sont des boutons : l'un ouvre le jour, dont le volet mène à la fiche de gestion.
    await expect(page.getByRole("button", { name: /Repas du culte/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Réunion (DA|Média)/ })).toHaveCount(0);
    await page.getByRole("button", { name: /Fête de rentrée/ }).click();
    await expect(page.locator('a[href^="/evenements/fete"]').first()).toHaveAttribute("href", /^\/evenements\/fete\/?$/);
  });

  // BO-C : la liste « seulement les évènements qu'il organise » est retirée ; le Calendrier montre tous les évènements
  // (la gestion reste réservée à l'organisateur, sur la fiche). Le président retrouve le sien et son Calendrier filtré.
  test("président d'un groupe (lot AO, ancien droit d'annonces) : retrouve l'évènement qu'il organise dans le Calendrier", async ({ page }) => {
    await ouvrirB3(page, ANNONCEUR, "/back-office/evenements", {
      ...DOCS_EV,
      "evenements/bonte": { ...EV, titre: "Sortie Bonté", pour: "Groupe Bonté", date: "2026-10-25", organisateurUid: "uid-hugo", organisateurNom: "Hugo B." },
    });
    await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=evenements$/);
    await page.getByRole("button", { name: /Sortie Bonté/ }).click();
    await expect(page.locator('a[href^="/evenements/bonte"]').first()).toBeVisible();
  });

  // BO-G, 18 : l'ancienne liste « ceux qu'il organise » (avant BO-C) passe par « Seulement moi » : le Calendrier
  // montre tout ce qu'il peut voir (BO8), le filtre ne garde que ce qu'il organise.
  test("président d'un groupe : « Seulement moi » garde l'évènement qu'il organise, pas celui de toute l'église", async ({ page }) => {
    await ouvrirB3(page, ANNONCEUR, "/back-office/evenements", {
      ...DOCS_EV,
      "evenements/bonte": { ...EV, titre: "Sortie Bonté", pour: "Groupe Bonté", date: "2026-10-25", organisateurUid: "uid-hugo", organisateurNom: "Hugo B." },
    });
    await expect(page.getByRole("button", { name: /Fête de rentrée/ })).toBeVisible();
    const moi = page.getByRole("button", { name: "Seulement moi", exact: true });
    await moi.click();
    await expect(moi).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: /Sortie Bonté/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Fête de rentrée/ })).toHaveCount(0);
  });

  test("membre du pôle DA : le Calendrier filtré sur Réunions montre les réunions de son pôle", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/reunions");
    await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=reunions$/);
    await page.getByRole("button", { name: /Réunion DA/ }).first().click();
    await expect(page.locator('a[href^="/back-office/reunions/reu-da"]').first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Réunion Média/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Fête de rentrée/ })).toHaveCount(0);
  });

  test("fiche d'une réunion au Back-Office : en-tête de la planche, Modifier, Dupliquer pour la prochaine, cartes", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/reunions/reu-da");
    await expect(page.getByText("Réunion d'équipe · DA")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Réunion DA", exact: true })).toBeVisible();
    await expect(page.getByText(/organisée par Bruno M\./)).toBeVisible();
    await expect(page.getByRole("link", { name: "Modifier" })).toHaveAttribute("href", /^\/back-office\/reunions\/reu-da\/modifier\/?$/);
    await expect(page.getByRole("link", { name: "Dupliquer pour la prochaine" })).toHaveAttribute("href", /^\/back-office\/reunions\/nouvelle\/?\?from=reu-da$/);
    await expect(page.getByRole("region", { name: "Compte rendu", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: /^Sujets/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Réunions précédentes" })).toBeVisible();
  });

  // Relecture du lot U6 : on reste dans l'espace où l'on est.
  test("fiche d'une réunion au Back-Office : une date des « Réunions précédentes » ouvre sa fiche au Back-Office", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/reunions/reu-da");
    const precedente = page.getByRole("region", { name: "Réunions précédentes" }).getByRole("link", { name: "5 sept.", exact: true });
    await expect(precedente).toHaveAttribute("href", /^\/back-office\/reunions\/reu-da-sept\/?$/);
    await precedente.click();
    await expect(page).toHaveURL(/\/back-office\/reunions\/reu-da-sept\/?$/);
    await expect(page.getByRole("link", { name: "Dupliquer pour la prochaine" })).toBeVisible();
  });

  test("fiche d'une réunion d'équipe au Back-Office : « Réunion d'équipe · Régie » (nom court de l'équipe)", async ({ page }) => {
    await ouvrirB3(page, REFERENTE, "/back-office/reunions/reu-regie", {
      ...DOCS_EV,
      "evenements/reu-regie": { ...REU, titre: "Réunion Régie", pour: "equipe:regie", organisateurUid: "uid-ref", organisateurNom: "Rose T." },
    });
    await expect(page.getByRole("heading", { name: "Réunion Régie", exact: true })).toBeVisible();
    await expect(page.getByText("Réunion d'équipe · Régie", { exact: true })).toBeVisible();
  });

  test("supprimer une réunion supprime aussi ses sujets", async ({ page }) => {
    const sujet = (texte: string, ordre: number) => ({
      texte, auteurUid: "uid-dora", auteurNom: "Dora P.", creeLe: "2026-10-01T09:00:00Z", ordre, traite: false, reprisDans: null, repriseDe: null,
    });
    const db = await ouvrirB3(page, DA_ORG, "/back-office/reunions/reu-da", {
      ...DOCS_EV, "evenements/reu-da/sujets/s1": sujet("Affiche", 0), "evenements/reu-da/sujets/s2": sujet("Budget", 1),
    });
    await expect(page.getByRole("region", { name: /^Sujets/ }).getByText("Budget")).toBeVisible();
    // Agencement v18 (B4) : Supprimer est dans « ⋯ ».
    await page.getByRole("button", { name: "Plus d'actions" }).click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await repondreDansLeSite(page, "Supprimer");
    // BO-C (`eaeb6b2`) : l'ancienne liste des réunions redirige vers le Calendrier filtré.
    await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=reunions$/);
    expect(db.writes.filter((w) => w.method === "DELETE").map((w) => w.path).sort())
      .toEqual(["evenements/reu-da", "evenements/reu-da/sujets/s1", "evenements/reu-da/sujets/s2"]);
  });

  test("supprimer : un refus le dit, et la fiche reste", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/reunions/reu-da");
    await expect(page.getByRole("heading", { name: "Réunion DA", exact: true })).toBeVisible();
    // Posée après la base simulée, cette route passe avant elle.
    await page.route(/\/documents\/evenements\/reu-da$/, (route) => route.request().method() === "DELETE"
      ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: 403, message: "refusé" } }) })
      : route.fallback());
    await page.getByRole("button", { name: "Plus d'actions" }).click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await repondreDansLeSite(page, "Supprimer");
    await expect(page.getByRole("alert").filter({ hasText: "Suppression impossible. Réessaie." })).toBeVisible();
    await expect(page).toHaveURL(/\/back-office\/reunions\/reu-da\/?$/);
  });

  test("une réunion n'est jamais une « Info » : pas de catégorie Info, la date reste demandée", async ({ page }) => {
    await ouvrirB3(page, COORD, "/back-office/evenements/nouveau");
    const categorie = page.getByLabel("Catégorie");
    await categorie.selectOption("info");
    await expect(page.getByLabel("Date", { exact: true })).toHaveCount(0);
    // Retouches v18, lot E : « Nouvel évènement » pour un pôle crée un évènement de pôle, pas une
    // réunion : la catégorie « Info » reste permise.
    await page.getByLabel("Public").selectOption("equipe:evenementiel");
    await expect(categorie).toHaveValue("info");
    // « Nouvelle réunion » : jamais d'Info, la date est demandée.
    await page.goto("/back-office/reunions/nouvelle");
    await expect(page.getByLabel("Date", { exact: true })).toBeVisible();
    // Bo-reunions-taches-8 : une réunion n'a plus de champ « Catégorie » (la valeur stockée n'est jamais « info »).
    await expect(page.getByLabel("Catégorie")).toHaveCount(0);
  });

  test("fiche d'une réunion au Back-Office : un autre membre du pôle a les cartes, sans Modifier", async ({ page }) => {
    await ouvrirB3(page, DA_MEMBRE, "/back-office/reunions/reu-da");
    await expect(page.getByRole("heading", { name: "Réunion DA", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: /^Sujets/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Modifier" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Dupliquer pour la prochaine" })).toHaveCount(0);
  });

  test("fiche d'un évènement au Back-Office : Modifier, Dupliquer, Supprimer ramène à la liste", async ({ page }) => {
    const db = await ouvrirB3(page, COORD, "/back-office/evenements/fete");
    // Agencement v18 (B3) : « Modifier » à côté du titre, Dupliquer et Supprimer dans « ⋯ ».
    const gestion = page.getByTestId("fiche-gestion");
    await expect(gestion.getByRole("link", { name: "Modifier" })).toHaveAttribute("href", /^\/back-office\/evenements\/fete\/modifier\/?$/);
    await gestion.getByRole("button", { name: "Plus d'actions" }).click();
    await expect(page.getByRole("menuitem", { name: "Dupliquer" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await repondreDansLeSite(page, "Supprimer");
    // BO-C (`eaeb6b2`) : l'ancienne liste des évènements redirige vers le Calendrier filtré.
    await expect(page).toHaveURL(/\/back-office\/calendrier\/?\?vue=agenda&filtre=evenements$/);
    expect(db.writes.some((w) => w.method === "DELETE" && w.path === "evenements/fete")).toBe(true);
  });

  test("créer au Back-Office : la fiche de gestion s'ouvre ensuite", async ({ page }) => {
    await page.route("**/api/push/notify-evenement", (route) => route.fulfill({ json: { ok: true } }));
    const db = await ouvrirB3(page, COORD, "/back-office/evenements/nouveau");
    await page.getByLabel("Nom de l'évènement").fill("Pique-nique");
    // U9 (B1) : « Toute l'église » avant 2027 s'écrit dans le Sheet.
    await page.getByLabel("Date", { exact: true }).fill("2027-01-30");
    await page.getByRole("button", { name: "Créer l'évènement" }).click();
    await expect(page).toHaveURL(/\/back-office\/evenements\/fake-\d+\/?$/);
    await expect(page.getByTestId("fiche-gestion")).toContainText("Pique-nique");
    expect(db.writes.find((w) => w.method === "POST" && w.path.startsWith("evenements/"))?.data).toMatchObject({ titre: "Pique-nique" });
  });

  test("« Nouvelle réunion » propose seulement les réunions", async ({ page }) => {
    await ouvrirB3(page, COORD, "/back-office/reunions/nouvelle");
    await expect(page.getByLabel("Équipe", { exact: true })).toBeVisible();
    const publics = await page.getByLabel("Équipe", { exact: true }).locator("option").allTextContents();
    expect(publics.length).toBeGreaterThan(0);
    expect(publics.every((p) => !p.startsWith("TEAM"))).toBe(true);
    await expect(page.getByRole("radiogroup", { name: "Inscriptions" })).toHaveCount(0);
  });

  test("modifier au Back-Office : enregistrer ramène à la fiche de gestion", async ({ page }) => {
    const db = await ouvrirB3(page, COORD, "/back-office/evenements/fete/modifier");
    await page.getByLabel("Nom de l'évènement").fill("Fête de la rentrée");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page).toHaveURL(/\/back-office\/evenements\/fete\/?$/);
    expect(db.doc("evenements/fete")).toMatchObject({ titre: "Fête de la rentrée" });
  });

  test("navigation : Calendrier est la seule entrée allumée sur Nouveau, Modifier et la fiche ; sur la scène, seule Scène (evenements-app-1)", async ({ page }, info) => {
    test.setTimeout(90_000); // cinq chargements de page dans un seul test
    const allumees = () => page.locator("nav a[aria-current='page']").filter({ visible: true }).evaluateAll((l) => l.map((a) => (a as HTMLElement).innerText.trim())); // CI-17 : texte affiché, pas le libellé caché du rail
    for (const adresse of ["/back-office/evenements/nouveau", "/back-office/evenements/fete/modifier", "/back-office/evenements/fete", "/back-office/reunions/reu-da"]) {
      await ouvrirB3(page, COORD, adresse);
      await expect.poll(allumees, adresse).toEqual(["Calendrier"]);
    }
    await page.goto("/back-office/evenements/scene");
    if (info.project.name === "telephone" || info.project.name === "tablette") {
      // Barre du bas sans entrée Scène : Calendrier ne doit pas s'allumer à sa place (la tablette debout allume aussi l'onglet « Noël »).
      await expect(page.getByRole("heading", { level: 1, name: "Scène des fêtes" })).toBeVisible();
      await expect.poll(allumees).not.toContain("Calendrier");
    } else await expect.poll(allumees).toEqual(["Scène"]);
  });

  test("Modifier : « Modifier » une seule fois en une colonne, le titre du formulaire reste en lecteur d'écran ; création sans « Nouvel évènement » (evenements-app-8, -10)", async ({ page }, info) => {
    await ouvrirB3(page, COORD, "/back-office/evenements/fete/modifier");
    const unVolet = info.project.name === "telephone" || info.project.name === "tablette";
    // Le <h2> en `sr-only` compte pour « visible » chez Playwright (boîte de 1 px) : on ne compte que le texte à l'écran.
    const visibles = page.getByText("Modifier", { exact: true }).filter({ visible: true });
    if (unVolet) await expect.poll(() => visibles.evaluateAll((l) => l.filter((e) => !e.closest(".sr-only")).length)).toBe(1);
    else await expect(page.getByRole("heading", { name: "Modifier", level: 2 })).toBeVisible();
    await expect(page.getByRole("form", { name: "Modifier" })).toBeAttached();
    await page.goto("/back-office/evenements/nouveau");
    await expect(page.getByLabel("Nom de l'évènement")).toBeVisible();
    await expect(page.getByRole("link", { name: "Nouvel évènement" })).toHaveCount(0);
  });

  test("anciennes adresses : nouveau (avec ?from=) et modifier mènent au Back-Office", async ({ page }) => {
    await ouvrirB3(page, COORD, "/evenements/nouveau?from=fete");
    await expect(page).toHaveURL(/\/back-office\/evenements\/nouveau\/?\?from=fete$/);
    await page.goto("/evenements/fete/modifier");
    await expect(page).toHaveURL(/\/back-office\/evenements\/fete\/modifier\/?$/);
  });

  test("App : la fiche garde l'inscription ; « Gérer dans le Back-Office » pour qui la gère, sans Modifier ni Supprimer", async ({ page }) => {
    await ouvrirB3(page, COORD, "/evenements/fete");
    await expect(page.getByRole("link", { name: "Gérer dans le Back-Office" })).toHaveAttribute("href", /^\/back-office\/evenements\/fete\/?$/);
    await expect(page.getByRole("link", { name: "Modifier" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Dupliquer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "S'inscrire" })).toBeVisible();
  });

  test("App : un membre de la réunion qui ne la gère pas n'a pas « Gérer dans le Back-Office »", async ({ page }) => {
    await ouvrirB3(page, DA_MEMBRE, "/evenements/reu-da");
    await expect(page.getByRole("region", { name: /^Sujets/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Gérer dans le Back-Office" })).toHaveCount(0);
  });

  test("App : « Nouvel évènement » du calendrier ouvre le formulaire du Back-Office", async ({ page }) => {
    await ouvrirB3(page, COORD, "/evenements");
    await expect(page.getByRole("link", { name: "Nouvel évènement" })).toHaveAttribute("href", /^\/back-office\/evenements\/nouveau\/?$/);
  });

  // Pâques · Noël, P7 (docs/spec-scene-paques-noel.md) : l'onglet de la fête, sa saison et son ordre de passage.
  test("Scène : la saison de la fête est au Back-Office ; l'App garde les réservations", async ({ page }) => {
    const NOEL = { nom: "Noël 2026", jourJ: "2026-12-24", debut: "2026-10-01", fin: "2026-12-20", ouvert: true, visible: false, passages: [], createdBy: "uid-alice", updatedAt: "2026-10-01T10:00:00Z",
      jours: [6, 0], plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }], duree: 60, quiAutorises: [] };
    await ouvrirB3(page, COORD, "/back-office/evenements/scene", { "programmes/noel": NOEL });
    await expect(sousParties(page).getByRole("link", { name: "Noël" })).toHaveAttribute("aria-current", "page");
    // P8-P9 : une saison lancée s'ouvre sur ses réservations ; la saison est à un toucher.
    await page.getByRole("region", { name: "Cette fête" }).getByRole("button", { name: /^Saison/ }).click();
    await expect(page.getByRole("heading", { name: "Saison de Noël 2026" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Fermer les réservations", exact: true })).toBeVisible();
    await page.goto("/evenements/scene");
    await expect(page.getByRole("heading", { name: "Noël 2026" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Saison de Noël 2026" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Gérer dans le Back-Office" })).toHaveAttribute("href", /^\/back-office\/evenements\/scene\/noel\/?$/);
  });

  test("Scène : réservée à la coordination", async ({ page }) => {
    await ouvrirB3(page, DA_ORG, "/back-office/evenements/scene");
    await expect(page.getByText("Réservé à la coordination.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nouveau programme" })).toHaveCount(0);
  });

  test("en 中文 : la fiche d'une réunion au Back-Office", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await ouvrirB3(page, DA_ORG, "/back-office/reunions/reu-da");
    await expect(page.getByText("团队会议 · 美工组")).toBeVisible();
    await expect(page.getByRole("link", { name: "复制为下一次" })).toBeVisible();
  });
});

test("captures B3 : Tâches, Évènements, Réunions, fiche d'une réunion, Scène", async ({ page }, info) => {
  const dossier = "test-results/back-office-captures";
  const capture = (nom: string) => page.screenshot({ path: `${dossier}/b3-${nom}-${info.project.name}.png`, fullPage: true });
  await ouvrirB3(page, ADMIN, "/back-office/equipes/da", { ...DOCS_EV, "equipes/da/taches/t1": TACHE });
  await expect(page.getByRole("checkbox", { name: /Fond PPT/ })).toBeVisible();
  await capture("taches");
  await page.goto("/back-office/evenements");
  await expect(page.getByRole("button", { name: /Fête de rentrée/ })).toBeVisible();
  await capture("evenements");
  await page.goto("/back-office/reunions");
  await expect(page.getByRole("button", { name: /Réunion Média/ })).toBeVisible();
  await capture("reunions");
  await page.goto("/back-office/reunions/reu-da");
  await expect(page.getByRole("region", { name: "Réunions précédentes" })).toBeVisible();
  await capture("reunion");
  await page.goto("/taches");
  await expect(page.getByRole("link", { name: /Les tâches des équipes/ })).toBeVisible();
  await capture("app-taches");
});

import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { BASE_URL_COUPE } from "../playwright.config";
import { abonneAuxNotifications, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { interdireDialoguesNatifs, ongletsRail, verifierAgencement, verifierSansDebordement } from "./helpers/agencement";

// Lot 18 (docs/spec-mise-en-ligne.md) : ce que voit le site en ligne tant que le
// back-office n'est pas ouvert. Ce serveur tourne SANS `NEXT_PUBLIC_BACK_OFFICE` ;
// toutes les autres specs tournent interrupteur ouvert.
test.use({ baseURL: BASE_URL_COUPE });

// Un admin membre de tous les pôles : s'il ne voit rien du back-office, personne ne le voit.
const ADMIN: FakeProfile = {
  uid: "uid-admin",
  email: "tc328829@gmail.com",
  firstName: "Timothée",
  lastName: "C.",
  planningName: "Timothée",
  serviceRoles: { "Culte Francophone": ["musicien"] },
  dansEquipes: ["da", "medias", "orga", "evenementiel"], referentDe: ["da", "medias", "orga", "evenementiel"],
};
const barreDuBas = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });
const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

// Remontrée à tous (lot VB-R) : la visite revient aussi aux comptes du lot 8 quand le back-office est coupé.
test("un compte qui avait vu l'accueil du lot 8 revoit la visite, back-office coupé aussi", async ({ page }) => {
  await signInAs(page, { ...ADMIN, uid: "uid-visite-lot8", email: "lot8.visite@example.com", accueilLot8: true }, {}, "/moi");
  await expect(page.getByRole("heading", { name: "Moi", level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Bienvenue dans GCC" })).toBeVisible();
});

test.describe("back-office coupé : les entrées disparaissent", () => {
  test("barre du bas à quatre onglets pour un membre, aucune barre pour un visiteur (téléphone)", async ({ browser }) => {
    const contexte = await browser.newContext({ ...phone, baseURL: BASE_URL_COUPE });
    const page = await contexte.newPage();
    await page.goto("/songs");
    await page.getByRole("searchbox").waitFor();
    // Une seule destination : pas de barre du tout (C8, audit du 24/10/2026).
    await expect(page.getByTestId("barre-du-bas")).toHaveCount(0);
    await signInAs(page, ADMIN, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(barreDuBas(page).getByRole("link")).toHaveText(["Chants", "Setlists", "Planning", "Moi"]);
    await contexte.close();
  });

  test("« Moi » ne propose ni Équipes ni Mes tâches, même à un admin", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/moi");
    const moi = page.getByRole("main");
    await expect(moi.getByRole("link", { name: /Mes services/ })).toBeVisible();
    await expect(moi.getByRole("link", { name: /Équipes/ })).toHaveCount(0);
    await expect(moi.getByRole("link", { name: /tâches/i })).toHaveCount(0);
  });

  // Lot AO, AO-B et AO-F : en ligne, rien ne change — Moi garde sa carte des services et rôles déclarés,
  // l'inscription propose encore les rôles de service.
  test("« Moi » montre encore la carte des services et rôles, sans Mes équipes ni Ce que tu peux faire", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/moi");
    const compte = page.getByRole("region", { name: "Mon compte" });
    await expect(compte.getByTestId("service-role")).toHaveText(["Culte Franco · Musicien"]);
    await expect(page.getByRole("region", { name: "Ce que tu peux faire" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Mes équipes" })).toHaveCount(0);
  });

  test("l'inscription propose encore les rôles de service (étape « Services »)", async ({ page }) => {
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    // Inscriptions ouvertes : le document de réglage est absent (aucune lecture de la vraie base).
    await page.route(/firestore\.googleapis\.com/, (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await page.goto("/signup");
    const etapes = page.getByTestId("panneau-marque").getByTestId("etape");
    await expect(etapes).toHaveText(["1Compte", "2Identité", "3Services"]);
    await page.getByLabel(/^Email/).fill("nouveau@example.com");
    await page.getByLabel(/^Mot de passe/).fill("secret1");
    await page.getByLabel(/^Confirmer/).fill("secret1");
    await page.getByRole("button", { name: "Suivant" }).click();
    await page.getByLabel("Prénom").fill("Nadia");
    await page.locator("#profile-lastname").fill("Perrin");
    await page.getByRole("button", { name: "Suivant" }).click();
    await expect(page.locator(".grille-services")).toHaveCount(1);
    await expect(page.locator(".grille-services").getByRole("button", { name: "Culte Franco" })).toBeVisible();
  });

  test("le profil propose encore « Tes services et rôles »", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/profil");
    await expect(page.getByRole("group", { name: "Tes services et rôles" })).toBeVisible();
  });

  // Lot U6 (B1) : le Back-Office n'apparaît pour personne, même un admin. Depuis EM (spec-espace-musiciens, Q1),
  // l'espace Musiciens existe aussi interrupteur coupé : un admin (compté musicien) a le sélecteur App · Musiciens,
  // jamais de segment Back-Office.
  test("aucun Back-Office dans le sélecteur, même pour un admin (App · Musiciens seulement)", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(page.getByRole("navigation", { name: "Navigation principale" }).first()).toBeAttached();
    const segments = page.getByRole("group", { name: "Choisir l'espace" }).filter({ visible: true }).first().getByRole("link");
    await expect.poll(() => segments.evaluateAll((liens) => liens.map((l) => l.getAttribute("aria-label") || l.textContent?.trim()))).toEqual(["App", "Musiciens"]);
    await expect(page.getByRole("link", { name: "Back-Office" })).toHaveCount(0);
  });

  // Lot ST (ST3, D5) : Statistiques est ouverte à tout connecté, hors de l'interrupteur du back-office.
  test("Chants a le bouton Statistiques (lot ST), qui ouvre /songs/statistiques", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    await expect(page.getByRole("heading", { level: 1, name: "Chants" })).toBeVisible();
    const lien = page.getByRole("link", { name: "Statistiques" }).filter({ visible: true });
    await expect(lien).toHaveAttribute("href", /^\/songs\/statistiques\/?$/);
    await lien.click();
    await expect(page).toHaveURL(/\/songs\/statistiques\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
  });

  test("/back-office/statistiques redirige vers /songs/statistiques/, même interrupteur coupé", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/songs");
    await page.goto("/back-office/statistiques?vue=jamais-joues");
    await expect(page).toHaveURL(/\/songs\/statistiques\/\?vue=jamais-joues/);
    await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();
  });

  // Lot U4 : sur ordinateur, la barre latérale remplace la navbar.
  test("la barre latérale d'ordinateur n'a ni Évènements ni Tâches", async ({ page }) => {
    test.skip(!test.info().project.name.startsWith("ordinateur"), "propre à l'ordinateur");
    await signInAs(page, ADMIN, {}, "/songs");
    await page.getByRole("searchbox").waitFor();
    const sections = page.getByTestId("barre-laterale").getByRole("navigation", { name: "Navigation principale" });
    await expect(sections.getByRole("link", { name: "Planning" })).toBeVisible();
    await expect(sections.getByRole("link", { name: "Église" })).toHaveCount(0);
    await expect(sections.getByRole("link", { name: "Tâches" })).toHaveCount(0);
  });
});

test.describe("back-office coupé : une adresse tapée à la main tombe dans le vide", () => {
  for (const chemin of ["/taches", "/taches/da", "/taches/medias", "/equipes", "/equipes/da", "/evenements", "/evenements/foot", "/evenements/foot/modifier", "/evenements/nouveau", "/evenements/scene", "/evenements/scene/noel", "/annonces", "/back-office", "/back-office/taches", "/back-office/taches/da", "/back-office/taches/medias", "/back-office/evenements", "/back-office/evenements/reunions", "/back-office/evenements/scene", "/back-office/evenements/scene/paques", "/back-office/evenements/nouveau", "/back-office/evenements/foot", "/back-office/evenements/foot/modifier", "/back-office/calendrier", "/back-office/reunions", "/back-office/reunions/foot", "/back-office/reunions/nouvelle", "/back-office/reunions/foot/modifier"]) {
    test(`${chemin} répond 404`, async ({ page }) => {
      const reponse = await page.goto(chemin);
      expect(reponse?.status()).toBe(404);
    });
  }

  for (const route of ["/api/taches/assigne", "/api/taches/fait", "/api/equipes/rattachement", "/api/salles/conflit", "/api/salles/annulation", "/api/evenements/inscription", "/api/evenements/desinscription", "/api/push/notify-evenement", "/api/planning/changements", "/api/equipes/groupes", "/api/fetes/droits", "/api/fetes/saisir", "/api/fetes/musiques"]) {
    test(`${route} répond 404`, async ({ request }) => {
      const reponse = await request.post(`${BASE_URL_COUPE}${route}/`, { data: {} });
      expect(reponse.status()).toBe(404);
    });
  }
});

// Lot SF : rien de la scène des fêtes du Back-Office (entrée « Scène », carte d'À faire) tant que l'interrupteur est coupé.
test("back-office coupé : ni entrée « Scène » ni lien vers la scène du Back-Office, même pour un admin", async ({ page }) => {
  await signInAs(page, ADMIN, {}, "/moi");
  await expect(page.getByRole("heading", { name: "Moi", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Scène", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("carte-scene-des-fetes")).toHaveCount(0);
  await expect(page.locator('a[href*="/back-office/evenements/scene"]')).toHaveCount(0);
});

// Lot U6 (B2) : en ligne, l'Admin et Notifier restent les pages d'aujourd'hui (le
// Back-Office qui les accueille n'y répond pas) ; Moi et le menu du compte les gardent.
test.describe("back-office coupé : l'administration et Notifier restent où ils sont", () => {
  test("/admin et /notifier ne redirigent pas", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/admin");
    await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/?$/);
    await page.goto("/notifier");
    await expect(page.getByRole("heading", { name: "Envoyer une notification" })).toBeVisible();
    await expect(page).toHaveURL(/\/notifier\/?$/);
  });

  // Lot 1 du chantier « équipes et groupes » (EQ26, EQ31) : la case « Coordination » est dans le
  // bloc du back-office de la fiche d'un membre ; l'ancienne administration en ligne ne la montre pas.
  test("/admin : la fiche d'un membre n'a pas la case « Coordination »", async ({ page }) => {
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await signInAs(page, ADMIN, {
      "users/u-hugo": {
        email: "hugo@example.com", firstName: "Hugo", lastName: "L.", planningName: "",
        serviceRoles: {}, annonces: [], notify: [], equipes: false, plannings: [],
      },
    }, "/admin");
    await page.getByRole("button", { name: /Hugo L\./ }).click();
    await expect(page.getByRole("button", { name: "Enregistrer", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Coordination", exact: true })).toHaveCount(0);
    await expect(page.getByText(/Peut modifier l.organigramme/)).toHaveCount(0);
  });

  // Lot 2 (organigrammes des groupes, OG27) : les droits venus des rôles d'un groupe ne comptent pas
  // en ligne, et les audiences Groupe Amour et Groupe Joie n'y existent pas.
  test("rôles de groupe sans effet en ligne : ni Notifier dans Moi, ni Amour ni Joie dans Notifier", async ({ page }) => {
    const TITULAIRE: FakeProfile = {
      uid: "uid-zoe", email: "zoe@example.com", firstName: "Zoé", lastName: "W.",
      groupe: "joie", notifieParRole: ["Groupe Joie"], publieParRole: ["paix"], remplitParRole: ["paix"],
    };
    await signInAs(page, TITULAIRE, {}, "/moi");
    await expect(page.getByRole("main").getByRole("link", { name: /Mes services/ })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Notifier" })).toHaveCount(0);
    await page.goto("/notifier");
    await expect(page.getByRole("button", { name: "Publier un planning" })).toHaveCount(0);

    await signInAs(page, ADMIN, {}, "/notifier");
    await expect(page.getByRole("heading", { name: "Envoyer une notification" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Groupe Paix" })).toHaveCount(1);
    await expect(page.getByRole("option", { name: "Groupe Joie" })).toHaveCount(0);
    await expect(page.getByRole("option", { name: "Groupe Amour" })).toHaveCount(0);
  });

  test("Moi garde Notifier et Administration", async ({ page }) => {
    await signInAs(page, ADMIN, {}, "/moi");
    const moi = page.getByRole("main");
    await expect(moi.getByRole("link", { name: "Notifier" })).toBeVisible();
    await expect(moi.getByRole("link", { name: "Admin" })).toBeVisible();
  });

  for (const chemin of ["/back-office/planning", "/back-office/planning/culte", "/back-office/equipes", "/back-office/equipes/personnes", "/back-office/equipes/da", "/back-office/messages", "/back-office/messages/notifier",
    // BO16 (g) : les adresses ajoutées par la piste A (BO15, BO7) et l'ancienne page Plus (redirigée par BO-A).
    "/back-office/equipes/personnes/sans-compte", "/back-office/planning/sans-compte", "/back-office/plus", "/equipes/louange"]) {
    test(`${chemin} répond 404`, async ({ page }) => {
      const reponse = await page.goto(chemin);
      expect(reponse?.status()).toBe(404);
    });
  }
});

test.describe("back-office coupé : le planning reste le tableau d'aujourd'hui", () => {
  test("la page du Culte affiche un tableau lu dans le Sheet, sans grille, sans saisie ni export", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-20T10:00:00"));
    // Le Sheet répond une ligne ; Firestore en contiendrait une autre pour le même dimanche : elle doit être ignorée.
    await page.route(/docs\.google\.com\/spreadsheets/, (route) =>
      route.fulfill({ status: 200, contentType: "text/csv", body: "DATE,PRESIDENCE\n20/09,Nom Du Sheet\n" }));
    let lectureDeLApp = false;
    await page.route(/firestore\.googleapis\.com.*plannings/, (route) => { lectureDeLApp = true; return route.fulfill({ status: 200, json: { documents: [] } }); });
    await signInAs(page, ADMIN, {}, "/planning/culte");
    // L'ancien tableau : une <table> à partir de 640 px, des cartes en dessous.
    if ((page.viewportSize()?.width ?? 0) >= 640) await expect(page.getByRole("table").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Culte Franco" }).first()).toBeVisible();
    await expect(page.locator("[data-grille]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
    expect(lectureDeLApp, "aucune lecture de plannings/* dans Firestore").toBe(false);
  });
});

// Agencement v18, tranche Z : en ligne aussi, les pages du Planning (l'ancien tableau) suivent les
// règles communes — l'en-tête « Planning » à la marge, et les trimestres T1 à T4 dans le rail gris (R4),
// plus en pilules pleines.
test.describe("back-office coupé : l'ancien tableau suit les règles communes", () => {
  for (const chemin of ["/planning/culte", "/planning/groupes", "/planning/table"]) {
    test(`${chemin} : l'en-tête commun, les trimestres dans le rail`, async ({ page }) => {
      interdireDialoguesNatifs(page);
      await page.clock.setFixedTime(new Date("2026-10-06T10:00:00"));
      await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
      await signInAs(page, ADMIN, {}, chemin);
      await verifierAgencement(page, { premierBloc: page.locator("header[data-entete-page] ~ main") });
      const rail = ongletsRail(page).filter({ visible: true }).filter({ has: page.getByRole("tab", { name: /^T4/ }) });
      await expect(rail).toHaveCount(1);
      await expect(rail.getByRole("tab", { name: /^T4/ })).toHaveAttribute("aria-selected", "true");
    });
  }
});

// Lot 1a, vu « comme en ligne » : la page du Culte sert l'ancien tableau, et la colonne
// « Sainte cène » (index 11 de Franco_Louange) doit y être, comme dans « Ce dimanche »
// et « Mes services ». Question de Timothée du 20/09/2026, à la mise en ligne.
test.describe("back-office coupé : la Sainte cène reste un service à part entière", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const CULTE = csv([
    ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
    ["13/09", "Jonathan Z.", "Daniela W.", "Alice Q.", "Timothée C.", "Christelle C.", "Yiyi C.", "Lorenzo S.", "Denis F.", "Belka", "", "", "à confirmer"],
    ["20/09", "Paul W.", "Christelle Z.", "Inès L.", "Eva C.", "Éloïse M.", "Stéphane Z.", "Anyi Y.", "Karémy X.", "Hewei", "", "Ruth K.", "chants ?"],
  ]);
  const RUTH: FakeProfile = { uid: "uid-ruth", email: "ruth@example.com", planningName: "Ruth K." };
  const ouvrir = async (page: Page, to: string) => {
    await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet");
      return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
    });
    await signInAs(page, RUTH, {}, to);
  };

  test("onglet Culte : la colonne et la personne s'affichent, pas les notes de travail", async ({ page }) => {
    await ouvrir(page, "/planning/culte");
    await expect(page.locator("[data-grille]"), "c'est bien l'ancien tableau").toHaveCount(0);
    await expect(page.getByText("Ruth K.").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Sainte cène", { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(page.getByText("chants ?")).toHaveCount(0);
  });

  test("Ce dimanche et Mes services la portent aussi", async ({ page }) => {
    await ouvrir(page, "/planning");
    const dimanche = page.getByRole("region", { name: /Ce dimanche/ });
    await expect(dimanche.getByText("Sainte cène", { exact: true })).toBeVisible();
    await expect(dimanche.getByText("Ruth K.")).toBeVisible();
    await page.goto("/mes-services");
    // En grand (U4 bis, B4), le rôle paraît aussi dans le service ouvert à droite.
    await expect(page.getByText("Sainte cène", { exact: true }).first()).toBeVisible();
  });
});

// Agencement v18, relecture de T4 : l'ancien tableau et la rangée de la grille tiennent le prénom par
// le même code (`useFiltreNom`). Un prénom effacé (enregistré vide sur l'appareil) était remis par le
// profil au chargement suivant. Noms fictifs.
test.describe("back-office coupé : un prénom effacé dans l'ancien tableau le reste", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const CULTE = csv([
    ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur", "Sainte cène", "Notes"],
    ["20/09", "Président A.", "Choriste B.", "Choriste C.", "Pianiste D.", "", "", "", "", "", "", "", ""],
  ]);
  const PIANISTE: FakeProfile = { uid: "uid-pianiste", email: "pianiste@example.com", planningName: "Pianiste D." };

  test("le profil ne remet pas un prénom effacé, après un rechargement", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet");
      return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
    });
    await signInAs(page, PIANISTE, {}, "/planning/culte");
    const champ = page.getByPlaceholder("Mon prénom…");
    await expect(champ, "prérempli depuis le profil").toHaveValue("Pianiste D.");
    await page.getByRole("button", { name: "Effacer" }).click();
    await expect(champ).toHaveValue("");
    const profilLu = page.waitForResponse((r) => r.url().includes("/documents/users/uid-pianiste"));
    await page.reload();
    await profilLu;
    await expect(page.getByText("Président A.").filter({ visible: true }).first()).toBeVisible();
    // Le profil est lu : laisser à React le temps d'en tirer le prénom, s'il le faisait.
    await page.waitForTimeout(500);
    await expect(champ).toHaveValue("");
  });
});

// Lot U2, P4 (docs/spec-planning-2027.md, Q5 et Q14) : la présidence d'un groupe
// un dimanche d'Interfranco ou d'Intergroupe vient de leur grille… derrière
// l'interrupteur. En ligne, rien ne change : « Mes services » lit le Sheet tel quel.
test.describe("back-office coupé : les dimanches d'Interfranco ne touchent pas encore « Mes services »", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const SHEETS: Record<string, string> = {
    Interfranco: csv([
      ["INTERFRANCO Année 2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Cajon/Batterie", "Sono + Live", "PPT", "Orateur", "Traducteur"],
      ["25/10", "Président I.", "", "", "", "", "", "", "", "", ""],
    ]),
    Paix_T4: csv([
      ["DATE", "PRÉSIDENCE", "MUSICIENS", "ORATEUR", "THÈME"],
      ["25/10", "Membre M.", "", "", ""],
    ]),
  };
  const MEMBRE: FakeProfile = { uid: "uid-membre", email: "membre@example.com", planningName: "Membre M." };

  test("un président de Paix le jour d'une Interfranco du Sheet reste listé", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T10:00:00"));
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet") ?? "";
      return route.fulfill({ status: 200, contentType: "text/csv", body: SHEETS[sheet] ?? "" });
    });
    await signInAs(page, MEMBRE, {}, "/mes-services");
    await expect(page.getByRole("link", { name: /^Groupe Paix,/ })).toBeVisible();
  });
});

// Lot U2, P5 (docs/spec-planning-2027.md, question 4 et Q14) : Percussion (groupes)
// et Cours (EDD) sont lus derrière l'interrupteur. En ligne, rien ne change :
// l'ancien tableau, « Ce dimanche », « Mes services » et les rappels lisent le Sheet comme avant.
test.describe("back-office coupé : Percussion et Cours attendent l'ouverture du back-office", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const SHEETS: Record<string, string> = {
    Paix_T4: csv([
      ["DATE", "PRÉSIDENCE", "MUSICIENS", "ORATEUR", "THÈME", "PERCUSSION"],
      ["22/11", "Ancien G.", "", "", "", "Batteur B."],
      ["29/11", "Batteur B.", "", "", "", ""],
    ]),
    EDD: csv([
      ["DATE", "PRESIDENCE", "SUPPLÉANT", "PIANO", "CAJON", "GUITARE", "COURS", ""],
      ["22/11", "Ancien K.", "", "", "", "", "Batteur B.", "中班"],
    ]),
  };
  const BATTEUR: FakeProfile = { uid: "uid-batteur", email: "batteur@example.com", planningName: "Batteur B." };
  const ouvrir = async (page: Page, to: string) => {
    await page.clock.setFixedTime(new Date("2026-11-15T10:00:00"));
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet") ?? "";
      return route.fulfill({ status: 200, contentType: "text/csv", body: SHEETS[sheet] ?? "" });
    });
    await signInAs(page, BATTEUR, {}, to);
  };

  test("« Mes services » garde la présidence, sans Percussion ni Cours", async ({ page }) => {
    await ouvrir(page, "/mes-services");
    // Une ligne par service (en grand, U4 bis B4, le service ouvert à droite redit son nom).
    await expect(page.getByRole("link", { name: /^Groupe Paix,/ }), "le 29/11 seulement").toHaveCount(1);
    await expect(page.getByText("Percussion", { exact: true })).toHaveCount(0);
    await expect(page.getByText("EDD 中班", { exact: true })).toHaveCount(0);
  });

  test("l'ancien tableau des groupes n'a pas de colonne de plus", async ({ page }) => {
    await ouvrir(page, "/planning/groupes");
    await expect(page.locator("[data-grille]"), "c'est bien l'ancien tableau").toHaveCount(0);
    await expect(page.getByText("Ancien G.").filter({ visible: true }).first()).toBeVisible();
    // Le pied de la barre latérale (lot U4) porte aussi le nom de planning : hors d'elle.
    const page_ = page.locator("main").filter({ has: page.getByText("Ancien G.") }).last();
    await expect(page_.getByText("Batteur B.").filter({ visible: true }), "le 29/11 à la présidence seulement").toHaveCount(1);
  });
});

// Lot U2, P7 : l'export au modèle du Sheet vit dans les pages du back-office.
// En ligne, ni « Exporter (modèle du Sheet) », ni l'ancien export, même pour un admin.
test.describe("back-office coupé : pas d'export au modèle du Sheet", () => {
  for (const chemin of ["/planning/groupes", "/planning/edd", "/planning/table", "/planning/campus", "/planning/interfranco", "/planning/intergroupe"]) {
    test(`${chemin} : aucun bouton « Exporter »`, async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-11-15T10:00:00"));
      await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
      await signInAs(page, ADMIN, {}, chemin);
      await expect(page.getByRole("main").first()).toBeVisible();
      await expect(page.locator("[data-grille]"), "c'est bien l'ancien tableau").toHaveCount(0);
      await expect(page.getByRole("button", { name: /Exporter/ })).toHaveCount(0);
    });
  }
});

// Lot 1b, vu « comme en ligne » (venu de planning-petit-dej.spec.ts au lot U3) :
// interrupteur coupé, le petit déj se lit encore dans le bloc « PETIT DÉJEUNER »
// de Franco_Table_PtD, et les inscriptions `petitDej/*` ne sont jamais lues
// (docs/spec-petit-dej.md, Q14 : Firestore est partagé entre local et en ligne).
test.describe("back-office coupé : le petit déj vient encore du Sheet", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const col = (cells: Record<number, string>) => Array.from({ length: 21 }, (_, i) => cells[i] ?? "");
  const TABLE_PTD = csv([
    col({ 1: "PRÉPARATION TABLE", 17: "PETIT DÉJEUNER 2026 DATE", 18: "NOM", 19: "DATE", 20: "DATE" }),
    col({ 1: "13/09", 2: "Daniel F.", 3: "Lucas W.", 17: "15/03", 18: "Julien & Stéphane", 19: "13/09", 20: "" }),
    col({ 1: "20/09", 2: "Ruth K.", 3: "Charlie B.", 17: "22/03", 18: "Alice Q.", 19: "20/09", 20: "Charlie B. & Isabelle L." }),
  ]);
  const CHARLIE: FakeProfile = { uid: "uid-charlie", email: "charlie@example.com", planningName: "Charlie B." };
  // Une inscription en base pour le 20/09 : coupé, elle ne doit compter nulle part.
  const INSCRIPTION = {
    "petitDej/a": {
      dimanche: "2026-09-20", nom: "Famille Martin", uid: "uid-autre", auteurUid: "uid-autre",
      creeLe: "2026-09-09T08:00:00.000Z", modifieLe: "2026-09-09T08:00:00.000Z",
    },
  };
  const ouvrir = async (page: Page, dimanche: string, to: string, qui: FakeProfile = CHARLIE, docs: Record<string, Record<string, unknown>> = INSCRIPTION) => {
    const vendredi = new Date(`${dimanche}T10:00:00`);
    vendredi.setDate(vendredi.getDate() - 2);
    await page.clock.setFixedTime(vendredi);
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet");
      return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Table_PtD" ? TABLE_PTD : "" });
    });
    const lectures = { petitDej: 0 };
    page.on("request", (r) => { if (r.url().includes("firestore") && (r.postData() ?? "").includes('"petitDej"')) lectures.petitDej++; });
    await signInAs(page, qui, docs, to);
    return lectures;
  };

  test("Ce dimanche : la ligne Petit déj apparaît quand la case est remplie", async ({ page }) => {
    const lectures = await ouvrir(page, "2026-09-20", "/planning");
    const dimanche = page.getByRole("region", { name: /Ce dimanche/ });
    await expect(dimanche.getByText("Petit déj", { exact: true })).toBeVisible();
    await expect(dimanche.getByText("Charlie B., Isabelle L.")).toBeVisible();
    await expect(dimanche.getByText("Famille Martin")).toHaveCount(0);
    expect(lectures.petitDej, "aucune lecture des inscriptions").toBe(0);
  });

  test("Ce dimanche : pas de ligne Petit déj quand la case est vide", async ({ page }) => {
    await ouvrir(page, "2026-09-13", "/planning");
    const dimanche = page.getByRole("region", { name: /Ce dimanche/ });
    await expect(dimanche.getByText("Daniel F.", { exact: false }), "la Prépa. Table reste").toBeVisible();
    await expect(dimanche.getByText("Petit déj", { exact: true })).toHaveCount(0);
  });

  test("la page Table n'a pas de carte Petit déj : l'ancien tableau, sans inscription (PD2)", async ({ page }) => {
    const lectures = await ouvrir(page, "2026-09-20", "/planning/table");
    await expect(page.getByRole("heading", { name: "Prépa. Table du Seigneur" })).toBeVisible();
    await expect(page.getByText("Ruth K.", { exact: false }).filter({ visible: true }).first(), "le tableau du Sheet").toBeVisible();
    await expect(page.getByRole("region", { name: "Petit déj" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Je m'inscris" })).toHaveCount(0);
    await expect(page.getByText("Famille Martin")).toHaveCount(0);
    expect(lectures.petitDej, "aucune lecture des inscriptions").toBe(0);
  });

  test("Mes services : le petit déj est un service à part entière", async ({ page }) => {
    await ouvrir(page, "2026-09-20", "/mes-services");
    await expect(page.getByRole("link", { name: /^Petit déj,/ })).toBeVisible();
  });

  // PD3 : coupé, une inscription en base ne rattache rien — ni « Mes services »
  // ouvert sans nom de planning, ni prochain service.
  test("un compte sans nom de planning garde « choisis ton nom », même inscrit en base (PD3)", async ({ page }) => {
    const sansNom: FakeProfile = { uid: "uid-sans-nom", email: "sans-nom@example.com" };
    const inscrit = { "petitDej/b": { ...INSCRIPTION["petitDej/a"], dimanche: "2026-09-27", uid: sansNom.uid, auteurUid: sansNom.uid } };
    const lectures = await ouvrir(page, "2026-09-27", "/mes-services", sansNom, inscrit);
    await expect(page.getByText(/Choisis ton nom de planning/)).toBeVisible();
    await page.goto("/planning");
    await expect(page.getByRole("region", { name: /Ce dimanche/ })).toBeVisible();
    // Accueil A (U4 bis, B1) : le prochain service est dans « Pour moi ».
    await expect(page.getByRole("region", { name: "Pour moi" })).toHaveCount(0);
    expect(lectures.petitDej, "aucune lecture des inscriptions").toBe(0);
  });

  test("en 中文 : libellé traduit", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
    await ouvrir(page, "2026-09-20", "/planning");
    const dimanche = page.getByRole("region", { name: /本主日/ });
    await expect(dimanche.getByText("早餐", { exact: true })).toBeVisible();
  });

  // PD4 : coupé, ni ligne du mercredi (cron) ni bascule « Petit déj » dans les réglages des
  // notifications (Moi › Réglages depuis U4 bis, B5).
  test("Moi › Réglages › Notifications : pas de bascule « Petit déj » (PD4)", async ({ page }) => {
    await abonneAuxNotifications(page);
    await signInAs(page, CHARLIE, {}, "/moi");
    await page.getByRole("region", { name: "Réglages" }).getByRole("button", { name: /Notifications/ }).click();
    await expect(page.getByRole("switch", { name: "Rappels de service" })).toBeChecked();
    await expect(page.getByRole("switch", { name: "Petit déj" })).toHaveCount(0);
  });
});

// Lot F, tranche F1-F2 (docs/spec-retouches-v18.md, D24 et D27) : en ligne, l'ancien tableau de
// Fidélité n'a plus d'onglet « Musiciens » ; Guitariste et Batterie sont lus dans l'onglet
// `Fidélité_Musicien` du Sheet, auquel on ne touche pas.
test.describe("back-office coupé : Fidélité en un seul tableau", () => {
  const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const SHEETS: Record<string, string> = {
    "Fidélité_T3": csv([
      ["DATE", "Présidence", "Orateur", "Thème", "Pianiste"],
      ["20/09", "Ancien A.", "Orateur O.", "Actes", "Pianiste P."],
    ]),
    "Fidélité_Musicien": csv([
      ["", "DATE", "Présidence", "Piano", "Guitare", "Batterie"],
      ["", "20/09", "Ancien A.", "Autre Piano", "Guitare G.", "Batteur B."],
    ]),
  };
  const MEMBRE: FakeProfile = { uid: "uid-membre", email: "membre@example.com", planningName: "Membre M." };

  test("l'ancien tableau de Fidélité : sept colonnes, guitare et percussion lues dans Fidélité_Musicien", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-18T10:00:00"));
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
      const sheet = new URL(route.request().url()).searchParams.get("sheet") ?? "";
      return route.fulfill({ status: 200, contentType: "text/csv", body: SHEETS[sheet] ?? "" });
    });
    await signInAs(page, MEMBRE, {}, "/planning/groupes");
    await page.getByRole("button", { name: "Fidélité", exact: true }).click();
    await expect(page.locator("[data-grille]"), "c'est bien l'ancien tableau").toHaveCount(0);
    await expect(page.getByRole("button", { name: /Planning musiciens|Planning groupe/ }), "plus d'onglet « Musiciens »").toHaveCount(0);
    // Une table en grand, une carte par dimanche sur téléphone : les libellés dans l'ordre, puis les noms.
    const contenu = page.locator("main").filter({ hasText: "Pianiste P." }).last();
    const libelles = await contenu.getByText(/^(Présidence|Orateur|Thème|Pianiste|Guitariste|Batterie)$/).filter({ visible: true }).allTextContents();
    expect(libelles).toEqual(["Présidence", "Orateur", "Thème", "Pianiste", "Guitariste", "Batterie"]);
    await expect(contenu.getByText("Guitare G.", { exact: true }).filter({ visible: true })).toHaveCount(1);
    await expect(contenu.getByText("Batteur B.", { exact: true }).filter({ visible: true })).toHaveCount(1);
    await expect(page.getByText("Autre Piano"), "le pianiste est celui du groupe").toHaveCount(0);
    // Sept colonnes : rien ne déborde de la page, et la table (en grand) ne défile pas en largeur.
    await verifierSansDebordement(page);
    const defilement = await contenu.locator("div.overflow-x-auto:has(> table)").filter({ visible: true })
      .evaluateAll((els) => els.map((e) => e.scrollWidth - e.clientWidth));
    expect(defilement.every((d) => d <= 0), `la table de Fidélité ne défile pas en largeur (${defilement})`).toBe(true);
    await page.screenshot({ path: test.info().outputPath("ancien-tableau-fidelite.png"), fullPage: true, animations: "disabled" });
  });
});

// Le partage d'une setlist (docs/spec-partage-setlist.md, PS17) n'est pas du back-office : il est en ligne.
test.describe("back-office coupé : le partage d'une setlist est en ligne", () => {
  const profilFictif = (uid: string, prenom: string, nom: string, planningName: string, service: string): FakeProfile =>
    ({ uid, email: `${uid}@example.com`, firstName: prenom, lastName: nom, planningName, serviceRoles: { [service]: ["chanteur"] } });
  const LEA = profilFictif("lea", "Léa", "Martin", "Léa M.", "Culte Francophone");
  const JOEL = profilFictif("joel", "Joël", "Faure", "Joël F.", "Groupe Paix"); // hors de la catégorie : seul le partage la lui montre
  const annuaire = Object.fromEntries([LEA, JOEL].map((p) => [`users/${p.uid}`, { email: p.email, firstName: p.firstName, lastName: p.lastName, planningName: p.planningName, serviceRoles: p.serviceRoles, annonces: [], notify: [] }]));
  const item = { songSlug: "abba-pere", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" };
  const setlist = { title: "Culte partagé", leader: "Présidence A", category: "Culte Francophone", date: "2026-11-01", language: "fr", notes: "", ownerId: "lea", isPrivate: true, items: [item], editeurs: ["joel"], rolesPartage: { joel: "musicien" } };
  const base = { ...annuaire, "setlists/sl-partage": setlist };
  const planningVide = (page: Page) => page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));

  test("la puce « Équipe » est dans l'éditeur du propriétaire", async ({ page }) => {
    await planningVide(page);
    await signInAs(page, LEA, base, "/setlists/sl-partage/edit");
    await expect(page.getByRole("button", { name: /^Équipe · 1/ })).toBeVisible();
  });

  test("une personne de l'équipe voit la setlist privée, marquée « Dans l'équipe »", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-01T10:00:00"));
    await planningVide(page);
    await signInAs(page, JOEL, base, "/setlists");
    const rangee = page.getByRole("link", { name: /Culte partagé/ }).first();
    await expect(rangee).toContainText("Dans l'équipe");
  });
});

// Lot « chants des fêtes », CF24 : local et en ligne partagent le même Firestore, les setlists de fête saisies en
// local ne doivent pas paraître en ligne. Le membre est éditeur de la setlist (la requête sur `editeurs` la ramènerait).
test.describe("back-office coupé : les setlists de fête n'existent pas", () => {
  const MO: FakeProfile = { uid: "uid-mo", email: "mo@example.com", firstName: "Mo", lastName: "M.", planningName: "Mo M.", serviceRoles: { "Groupe Paix": ["musicien"] } };
  const fete = { title: "Noël 2026 · Gp Paix", leader: "Ruth K.", category: "Noël", date: "2026-12-24", language: "fr", notes: "", isDraft: false, isPrivate: false, ownerId: null, createdAt: new Date("2026-10-05T10:00:00Z"), editeurs: ["uid-mo"], fete: { programme: "noel-2026", passage: "p1aaaaaa", qui: "Gp Paix" }, items: [{ songSlug: "abba-pere", position: 1, keyOverride: null, showChords: true, showPinyin: false, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" }] };
  const docs = { "setlists/noel-2026-p1aaaaaa": fete };
  const planningVide = (page: Page) => page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));

  test("absente de /setlists (« Mes services » décoché), sans groupe « Fêtes » dans le menu", async ({ page }) => {
    await planningVide(page);
    await page.addInitScript(() => localStorage.setItem("setlists-only-mine", "0"));
    await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
    await signInAs(page, MO, docs, "/setlists");
    await expect(page.getByText("Aucun culte à venir.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Noël 2026/ })).toHaveCount(0);
    await page.getByRole("button", { name: /^Filtrer par catégorie/ }).click();
    const panneau = page.getByRole("menu");
    await expect(panneau.getByRole("menuitemradio", { name: "Tous les services" })).toBeVisible();
    await expect(panneau.getByText("Fêtes", { exact: true })).toHaveCount(0);
    await expect(panneau.getByRole("menuitemradio", { name: /Noël|Pâques/ })).toHaveCount(0);
  });

  test("sa page est introuvable", async ({ page }) => {
    await planningVide(page);
    await signInAs(page, MO, docs, "/setlists/noel-2026-p1aaaaaa");
    await expect(page.getByText("Setlist introuvable").first()).toBeVisible();
    await expect(page.getByText("Noël 2026 · Gp Paix")).toHaveCount(0);
  });

  test("un lien « ?cat=Noël » retombe sur « Toutes » : une setlist ordinaire reste listée", async ({ page }) => {
    await planningVide(page);
    await page.addInitScript(() => localStorage.setItem("setlists-only-mine", "0"));
    await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
    const ordinaire = { ...fete, title: "Culte du 18", category: "Groupe Paix", date: "2026-10-18", fete: undefined, editeurs: [] };
    await signInAs(page, MO, { ...docs, "setlists/culte-18": ordinaire }, "/setlists?cat=No%C3%ABl");
    await expect(page.getByRole("link", { name: /Culte du 18/ })).toBeVisible();
  });
});

// A2 ter : en ligne, « Prévenir des changements » n'existe pas — le texte « déjà annoncé » ne renvoie pas vers lui,
// et le « Trimestre … publié » du panneau passe par la traduction.
test.describe("back-office coupé : textes de publication d'un trimestre", () => {
  const fr = JSON.parse(readFileSync("src/locales/fr.json", "utf8")).planning;
  const zh = JSON.parse(readFileSync("src/locales/zh-CN.json", "utf8")).planning;

  test("la variante en ligne de « déjà annoncé » ne parle pas de « Prévenir des changements », en français et en 中文", () => {
    expect(fr.dejaAnnonce).toContain("Prévenir des changements");
    expect(fr.dejaAnnonceEnLigne).not.toContain("Prévenir des changements");
    expect(zh.dejaAnnonce).toContain("通知改动");
    expect(zh.dejaAnnonceEnLigne).not.toContain("通知改动");
    expect(fr.trimestrePublie).toContain("{{tri}}");
    expect(zh.trimestrePublie).toContain("{{tri}}");
  });

  test("BoutonPublication et PublishPlanningPanel choisissent la variante selon BACK_OFFICE", () => {
    for (const f of ["src/components/planning/BoutonPublication.tsx", "src/components/planning/PublishPlanningPanel.tsx"]) {
      const source = readFileSync(f, "utf8");
      expect(source, f).toContain('BACK_OFFICE ? "planning.dejaAnnonce" : "planning.dejaAnnonceEnLigne"');
    }
    expect(readFileSync("src/components/planning/PublishPlanningPanel.tsx", "utf8")).not.toMatch(/`Trimestre \$\{tri\} publié/);
  });
});

// eglise-18 : le sommaire replié du guide dit combien d'entrées il ouvre (SECTIONS.length) : 14 sans le back-office
// (évènements, scène et tâches des équipes retirés), 17 interrupteur ouvert (pages-en-grand-guide-equipes.spec.ts).
test("guide, téléphone : le sommaire replié dit 14 entrées, et la liste ouverte en compte 14", async ({ browser }) => {
  const contexte = await browser.newContext({ ...phone, baseURL: BASE_URL_COUPE });
  const page = await contexte.newPage();
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, ADMIN, {}, "/guide");
  const bouton = page.getByRole("button", { name: "Sur cette page (14)" });
  await expect(bouton).toHaveAttribute("aria-expanded", "false");
  await bouton.click();
  await expect(page.getByRole("navigation", { name: "Sur cette page" }).getByRole("link")).toHaveCount(14);
  await contexte.close();
});

import "./helpers/cleFirebase";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { estGrandEcran, estTelephone, interdireDialoguesNatifs, verifierAgencement, verifierSansDebordement } from "./helpers/agencement";

// Lot « chants des fêtes », CF-C : l'agencement de la page de la fête sur les cinq projets (téléphone,
// tablette portrait, tablette paysage, ordinateur, 1 440 px). Captures dans CAPTURES si la variable est posée.

const MEMBRE: FakeProfile = { uid: "uid-mo", email: "mo@example.com", firstName: "Mo", lastName: "M.", serviceRoles: { "Groupe Paix": ["musicien"] } };
const item = (songSlug: string, keyOverride: string | null = null) =>
  ({ songSlug, position: 0, keyOverride, showChords: true, showPinyin: false, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "" });
const DANSE = { id: "m1", type: "danse", titre: "Lumière dans la nuit, chorégraphie", lien: "https://exemple.org/danse", duree: "3:40", depart: "0:12", note: "Fumée au refrain" };
const passages = [
  { id: "p1aaaaaa", titre: "Ouverture", quoi: "Séance louange", qui: ["Gp Paix"] },
  { id: "p2bbbbbb", titre: "Les bergers", quoi: "Danse", qui: ["Gp Joie"], medias: [DANSE] },
  { id: "p3cccccc", titre: "Le grand spectacle de l'école du dimanche", quoi: "Spectacle", qui: ["EDD 中班", "EDD 大班"] },
  { id: "p4dddddd", titre: "Louange finale", quoi: "Chant", qui: ["Franco"] },
];
const DOCS = {
  "programmes/noel-2026": {
    nom: "Noël 2026", fete: "noel", annee: 2026, jourJ: "2026-12-24", debut: "2026-10-01", ouvert: true,
    plages: [{ jour: 0, debut: "14:00", fin: "19:00" }], duree: 60, passages, createdBy: "uid-alice", updatedAt: "2026-10-01T10:00:00Z",
  },
  "setlists/noel-2026-p1aaaaaa": {
    title: "Noël 2026 · Gp Paix", leader: "Ruth K.", category: "Noël", date: "2026-12-24", language: "fr", notes: "", isDraft: false, isPrivate: false,
    ownerId: null, createdAt: "2026-10-05T10:00:00Z", editeurs: ["uid-mo"], fete: { programme: "noel-2026", passage: "p1aaaaaa", qui: "Gp Paix" },
    items: [item("a-jamais-tu-es-saint"), item("beni-soit-ton-nom", "B"), { ...item(""), type: "proposition", proposition: { id: "prop1", titre: "Douce nuit" } }],
  },
};
const DROITS = passages.map((p) => ({ id: p.id, chants: p.id === "p1aaaaaa", musiques: p.id !== "p4dddddd", mien: p.id === "p1aaaaaa" }));

const appelsDroits = { n: 0 };
async function ouvrir(page: Page, langue: "fr" | "zh-CN" = "fr") {
  interdireDialoguesNatifs(page);
  await page.addInitScript((l) => localStorage.setItem("i18nextLng", l), langue);
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  await page.route("**/api/fetes/droits", (route) => { appelsDroits.n++; return route.fulfill({ json: { passages: DROITS } }); });
  await signInAs(page, MEMBRE, DOCS, "/evenements/scene/noel?vue=ordre");
  await expect(page.locator("ol > li").first()).toBeVisible();
  await expect(page.getByRole("group", { name: langue === "fr" ? "Passages à afficher" : "显示的节目" })).toBeVisible();
}

for (const langue of ["fr", "zh-CN"] as const) {
  test(`page de la fête (${langue}) : filtre, « Saisir les chants », chants et danse sans débordement`, async ({ page }, info) => {
    appelsDroits.n = 0;
    await ouvrir(page, langue);
    await verifierAgencement(page);
    // Une seule lecture des droits : la page ne se remonte pas en boucle.
    await page.waitForTimeout(1500);
    expect(appelsDroits.n).toBeLessThanOrEqual(2);

    // Lot AS, AS9 : en une colonne (`?vue=ordre` en page), l'ordre de passage porte le h1 ; en deux volets, un h2.
    const titre = page.getByRole("heading", { level: estGrandEcran(info) ? 2 : 1, name: /ordre de passage|上场顺序/ });
    const filtre = page.getByRole("group", { name: langue === "fr" ? "Passages à afficher" : "显示的节目" });
    const [bt, bf] = [await titre.boundingBox(), await filtre.boundingBox()];
    if (estGrandEcran(info)) {
      // En grand : le filtre à droite du titre, sur la même rangée.
      expect(bf!.x).toBeGreaterThan(bt!.x + bt!.width - 1);
      expect(Math.abs(bf!.y - bt!.y)).toBeLessThan(60);
    } else if (estTelephone(info)) {
      // Téléphone : le filtre sous le titre.
      expect(bf!.y).toBeGreaterThan(bt!.y + bt!.height - 1);
    }

    const saisir = page.getByRole("button", { name: langue === "fr" ? "Saisir les chants" : "填写诗歌" });
    await expect(saisir).toHaveCount(1);
    const bs = await saisir.boundingBox();
    const largeur = page.viewportSize()!.width;
    expect(bs!.x + bs!.width).toBeLessThanOrEqual(largeur);
    if (estTelephone(info)) {
      // Téléphone : « Saisir les chants » pleine largeur de la colonne du passage.
      const ligne = await page.locator("ol > li").first().boundingBox();
      expect(bs!.width).toBeGreaterThan(ligne!.width * 0.6);
    }

    // Aucune ligne ne déborde de sa carte.
    for (const li of await page.locator("ol > li").all()) {
      const [b, enfants] = [await li.boundingBox(), await li.evaluate((e) => [...e.querySelectorAll("*")].map((c) => c.getBoundingClientRect().right))];
      for (const droite of enfants) expect(droite).toBeLessThanOrEqual(b!.x + b!.width + 1);
    }

    if (process.env.CAPTURES) await page.waitForTimeout(800);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/fete-${langue}-${info.project.name}.png`, fullPage: !estGrandEcran(info) });
  });
}

// CF-D : l'éditeur et la page d'une setlist de fête (CF14, CF19) sur les cinq projets.
const MUSIQUE = { id: "m9", type: "musique", titre: "Entrée des bergers", lien: "https://exemple.org/musique", duree: "2:10", depart: "", note: "Lumière douce" };
const DOCS_CFD = {
  ...DOCS,
  "programmes/noel-2026": { ...DOCS["programmes/noel-2026"], passages: passages.map((p) => (p.id === "p1aaaaaa" ? { ...p, medias: [MUSIQUE] } : p)) },
  "setlists/noel-2026-p2bbbbbb": {
    ...DOCS["setlists/noel-2026-p1aaaaaa"], title: "Noël 2026 · Gp Joie", editeurs: [], fete: { programme: "noel-2026", passage: "p2bbbbbb", qui: "Gp Joie" }, items: [item("beni-soit-ton-nom")],
  },
};

for (const langue of ["fr", "zh-CN"] as const) {
  test(`éditeur d'une setlist de fête (${langue}) : sans débordement`, async ({ page }, info) => {
    await page.addInitScript((l) => localStorage.setItem("i18nextLng", l), langue);
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
    await signInAs(page, MEMBRE, DOCS_CFD, "/setlists/noel-2026-p1aaaaaa/edit?depuis=fete");
    await expect(page.locator("[data-liste-courte] [data-ligne]").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(langue === "fr" ? "Noël 2026" : "圣诞节 2026");
    await verifierSansDebordement(page);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/fete-editeur-${langue}-${info.project.name}.png` });
  });

  test(`page d'une setlist de fête (${langue}) : cartes sans débordement`, async ({ page }, info) => {
    await page.addInitScript((l) => localStorage.setItem("i18nextLng", l), langue);
    await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
    await signInAs(page, MEMBRE, DOCS_CFD, "/setlists/noel-2026-p1aaaaaa");
    await expect(page.getByRole("region", { name: langue === "fr" ? "L'ordre de passage" : "上场顺序" })).toBeVisible();
    await expect(page.getByRole("region", { name: /Musiques et danses|音乐和舞蹈/ })).toContainText("Entrée des bergers");
    await verifierSansDebordement(page);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/fete-setlist-${langue}-${info.project.name}.png`, fullPage: true });
  });
}

// CF-E : Setlists filtrées sur Noël (liste, aperçu en deux volets, cartes sur la tablette) sur les cinq projets.
for (const langue of ["fr", "zh-CN"] as const) {
  test(`Setlists › Noël (${langue}) : liste dans l'ordre de passage, « Sans chant », sans débordement`, async ({ page }, info) => {
    await page.addInitScript((l) => localStorage.setItem("i18nextLng", l), langue);
    await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
    // Règle de largeur du 25/10/2026 (tranche B4b de docs/spec-corrections-audit.md, § 5 ; commit bc613d14) :
    // en grand, sans `?apercu=`, la liste est seule dans sa colonne de 720 px. La première setlist de l'ordre
    // de passage choisie : les deux volets et son aperçu.
    await signInAs(page, MEMBRE, DOCS_CFD, "/setlists?cat=No%C3%ABl&apercu=noel-2026-p1aaaaaa");
    // En 中文 le groupe se lit 喜乐团契 dans le titre (bo-evenements-9, src/lib/fetes/qui.ts) ; la valeur stockée reste « Gp Joie ».
    await expect(page.getByRole("link", { name: langue === "fr" ? /Gp Joie/ : /喜乐团契/ }).first()).toBeVisible();
    await expect(page.getByText(langue === "fr" ? /Sans chant : 3 · Le grand spectacle/ : /没有诗歌：3 · Le grand spectacle/)).toBeVisible();
    if (estGrandEcran(info)) {
      // Deux volets : l'aperçu porte les cartes « Musiques et danses » et « L'ordre de passage ».
      await expect(page.getByRole("region", { name: langue === "fr" ? "L'ordre de passage" : "上场顺序" })).toBeVisible();
    }
    await verifierSansDebordement(page);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/fete-liste-${langue}-${info.project.name}.png` });
  });
}

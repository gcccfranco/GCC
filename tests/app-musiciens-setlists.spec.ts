import { expect, test } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { attendreLecteur, entrerApp, montrerIlots, ouvrirApp } from "./helpers/musiciens";

// App Musiciens, T4 (docs/spec-app-musiciens.md, D2, D10) : panneau Setlists. Dossiers automatiques, setlist ouverte,
// réordonner, ajouter un chant, créer ; les écritures passent par Firestore (simulé) et se lisent sur /setlists/[id].
// Spec d'agencement (cinq projets). Noms fictifs.

const ID = "setlist-panneau-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-setlists", email: "setlists@example.com", firstName: "Irène", lastName: "P.", planningName: "Irène P.", ...musicien("basse") };
const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const docs = {
  [`setlists/${ID}`]: {
    title: "Culte des setlists", leader: "Présidence", category: "Culte Francophone", date: "2099-04-04", language: "mixed", notes: "",
    ownerId: MUSICIEN.uid, isPrivate: false, items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
  },
  "setlists/setlist-passee-musiciens": {
    title: "Culte d'avant", leader: "Présidence", category: "Culte Francophone", date: "2020-01-05", language: "fr", notes: "",
    ownerId: "uid-autre", isPrivate: false, items: [item("a-la-croix", 1, "E")],
  },
};
const panneau = (page: import("@playwright/test").Page) => page.locator('[data-panneau-musiciens="panneau-setlists"]');

test.describe("app Musiciens : panneau Setlists", () => {
  test("dossiers À venir, Passées, Mes setlists ; réordonner écrit l'ordre, lu ensuite sur la page de la setlist", async ({ page }, info) => {
    const db = await entrerApp(page, MUSICIEN, docs, "/musiciens?liste=1");
    await expect(panneau(page).locator(`[data-setlist="${ID}"]`)).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: test.info().outputPath(`setlists-${info.project.name}.png`) });
    await panneau(page).locator("[data-dossier-racine]").click();
    await panneau(page).locator('[data-dossier="passees"]').click();
    await expect(panneau(page).locator('[data-setlist="setlist-passee-musiciens"]')).toBeVisible();
    await panneau(page).locator("[data-retour]").click();
    await panneau(page).locator('[data-dossier="aVenir"]').click();
    await panneau(page).locator(`[data-setlist="${ID}"]`).click();
    await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(2);
    await panneau(page).locator('[data-action="ordre"]').click();
    await panneau(page).locator("[data-descendre]").first().click();
    await expect(panneau(page).locator("[data-chant-setlist]").first()).toHaveAttribute("data-chant-setlist", "一切歌颂赞美");
    await expect.poll(() => db.writes.filter((w) => w.method === "PATCH" && w.path === `setlists/${ID}`).length).toBe(1);
    const items = (db.doc(`setlists/${ID}`)!.items as SetlistItem[]).sort((a, b) => a.position - b.position).map((i) => i.songSlug);
    expect(items).toEqual(["一切歌颂赞美", "a-jamais-tu-es-saint"]);
  });

  test("ajouter un chant (feuille à deux volets) ; il apparaît sur /setlists/[id]", async ({ page }, info) => {
    const db = await entrerApp(page, MUSICIEN, docs, "/musiciens?liste=1");
    await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
    await panneau(page).locator('[data-action="ajouter"]').click();
    const feuille = page.locator("[data-feuille-ajout]");
    await expect(feuille).toBeVisible();
    if (info.project.name === "telephone") await feuille.getByRole("radio", { name: "Chants" }).click();
    // Par une phrase des paroles aussi (docs/spec-recherche-paroles.md).
    await feuille.getByRole("searchbox").fill("avant que tu me formes");
    await expect(feuille.locator('[data-ajout-chant="abba-pere"] [data-extrait-paroles]')).toBeVisible();
    await feuille.getByRole("searchbox").fill("à la croix");
    await feuille.locator('[data-ajout-chant="a-la-croix"] button').click();
    await expect(feuille.locator('[data-ajout-chant="a-la-croix"]')).toContainText("dans la setlist");
    await page.screenshot({ path: test.info().outputPath(`ajout-${info.project.name}.png`) });
    await feuille.getByRole("button", { name: "OK" }).click();
    await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(3);
    expect((db.doc(`setlists/${ID}`)!.items as SetlistItem[]).map((i) => i.songSlug)).toContain("a-la-croix");
    await page.goto(`/setlists/${ID}/`);
    await expect(page.getByText("À la croix").first()).toBeVisible({ timeout: 30_000 });
  });

  test("créer une setlist : privée, dans « Mes setlists », ouverte aussitôt", async ({ page }) => {
    const db = await entrerApp(page, MUSICIEN, docs, "/musiciens?liste=1");
    await expect(panneau(page).locator(`[data-setlist="${ID}"]`)).toBeVisible({ timeout: 30_000 });
    // § 8, groupe 5 : le nom se saisit dans le panneau, plus dans une fenêtre du navigateur (`window.prompt`).
    let fenetre = false;
    page.on("dialog", (d) => { fenetre = true; void d.dismiss(); });
    await panneau(page).locator('[data-action="creer"]').click();
    const formulaire = panneau(page).locator("[data-creer-setlist]");
    await expect(formulaire.getByRole("textbox", { name: "Nom de la nouvelle setlist" })).toBeFocused();
    expect(fenetre).toBe(false);
    // Annuler ferme sans rien écrire.
    await formulaire.getByRole("button", { name: "Annuler" }).click();
    await expect(formulaire).toHaveCount(0);
    expect(db.writes.filter((w) => w.method === "POST" && w.path.startsWith("setlists/"))).toHaveLength(0);
    await panneau(page).locator('[data-action="creer"]').click();
    await formulaire.getByRole("textbox").fill("Répétition du jeudi");
    await formulaire.getByRole("button", { name: "OK" }).click();
    await expect(panneau(page).getByRole("heading", { name: "Répétition du jeudi" })).toBeVisible();
    const creation = db.writes.find((w) => w.method === "POST" && /^setlists\/[^/]+$/.test(w.path));
    expect(db.doc(creation!.path)).toMatchObject({ title: "Répétition du jeudi", isPrivate: true, ownerId: MUSICIEN.uid });
  });

  test("depuis le lecteur : le bouton Setlists ouvre la setlist jouée ; toucher un chant y va", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await page.locator('[data-ilot-bouton="setlists"]').click();
    await expect(panneau(page).locator(`[data-setlist-ouverte="${ID}"]`)).toBeVisible();
    await panneau(page).locator('[data-chant-setlist="一切歌颂赞美"] button').first().click();
    await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
  });

  // Relecture du 12/12 : le panneau écrivait les chants depuis la copie lue à son ouverture.
  test("réordonner et ajouter partent de la setlist relue : le chant qu'un autre a ajouté depuis l'ouverture du panneau reste", async ({ page }, info) => {
    const db = await entrerApp(page, MUSICIEN, docs, "/musiciens?liste=1");
    await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
    await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(2);
    // Un autre membre ajoute un chant pendant que le panneau est ouvert.
    const base = docs[`setlists/${ID}`];
    db.set(`setlists/${ID}`, { ...base, items: [...base.items, item("a-la-croix", 3, "E")] });
    await panneau(page).locator('[data-action="ordre"]').click();
    await panneau(page).locator("[data-descendre]").first().click();
    await expect(panneau(page).locator("[data-chant-setlist]")).toHaveCount(3);
    const slugs = () => (db.doc(`setlists/${ID}`)!.items as SetlistItem[]).map((i) => i.songSlug);
    expect(slugs(), "ordre du tableau = ordre des positions").toEqual(["一切歌颂赞美", "a-jamais-tu-es-saint", "a-la-croix"]);
    await panneau(page).locator('[data-action="ordre"]').click();
    // Un autre encore, puis un ajout depuis le panneau : les quatre et le nouveau y sont.
    db.set(`setlists/${ID}`, { ...db.doc(`setlists/${ID}`)!, items: [...(db.doc(`setlists/${ID}`)!.items as SetlistItem[]), item("abba-pere", 4, "D")] });
    await panneau(page).locator('[data-action="ajouter"]').click();
    const feuille = page.locator("[data-feuille-ajout]");
    if (info.project.name === "telephone") await feuille.getByRole("radio", { name: "Chants" }).click();
    await feuille.getByRole("searchbox").fill("agneau");
    await feuille.locator("[data-ajout-chant] button").first().click();
    await expect.poll(() => slugs().length).toBe(5);
    expect(slugs().slice(0, 4)).toEqual(["一切歌颂赞美", "a-jamais-tu-es-saint", "a-la-croix", "abba-pere"]);
  });

  test("une fusion dans la setlist : toucher un chant du panneau ouvre bien ce chant (rang du lecteur, la fusion compte)", async ({ page }) => {
    const fusion = {
      type: "fusion", songSlug: "", position: 1, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, structureOverride: null, sectionNotes: {}, notes: "",
      fusionSongs: [
        { songSlug: "abba-pere", keyOverride: null, structureOverride: null, sectionNotes: {} },
        { songSlug: "一生爱你", keyOverride: null, structureOverride: null, sectionNotes: {} },
      ],
      mixedStructure: [{ songSlug: "abba-pere", sectionId: "chorus-3" }, { songSlug: "一生爱你", sectionId: "chorus-3" }],
    };
    const avecFusion = { ...docs, [`setlists/${ID}`]: { ...docs[`setlists/${ID}`], items: [fusion, item("a-jamais-tu-es-saint", 2, "C#"), item("一切歌颂赞美", 3, "E")] } };
    await entrerApp(page, MUSICIEN, avecFusion, "/musiciens?liste=1");
    await panneau(page).locator(`[data-setlist="${ID}"]`).click({ timeout: 30_000 });
    await panneau(page).locator('[data-chant-setlist="a-jamais-tu-es-saint"] button').first().click();
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("[data-ilot-titre]")).toContainText("À jamais Tu es saint");
  });
  // § 8, groupe 5 : le chant joué n'était pas surligné ; « retour » depuis la setlist du lecteur sautait son dossier ;
  // le bouton retour était rogné à gauche.
  test("setlist du lecteur : le chant joué est surligné et suit le lecteur ; retour mène au dossier « À venir », bouton entier", async ({ page }) => {
    await ouvrirApp(page, MUSICIEN, docs, `/musiciens/setlists/${ID}?chant=1`);
    await page.locator('[data-ilot-bouton="setlists"]').click();
    await expect(panneau(page).locator(`[data-setlist-ouverte="${ID}"]`)).toBeVisible();
    const joue = panneau(page).locator('[data-chant-setlist][aria-current="true"]');
    await expect(joue).toHaveCount(1);
    await expect(joue).toHaveAttribute("data-chant-setlist", "a-jamais-tu-es-saint");
    // Le bouton retour tient entier dans le panneau.
    const retour = panneau(page).locator("[data-retour]");
    await expect.poll(async () => (await panneau(page).boundingBox())!.x, { message: "le panneau a fini d'entrer" }).toBe(0);
    const [b, p] = [(await retour.boundingBox())!, (await panneau(page).boundingBox())!];
    expect(b.x).toBeGreaterThanOrEqual(p.x + 8);
    expect(await retour.evaluate((el) => { const r = el.getBoundingClientRect(); const dessus = document.elementFromPoint(r.left + 2, r.top + r.height / 2); return el === dessus || el.contains(dessus); })).toBe(true);
    // Toucher l'autre chant : le surlignage le suit.
    const epingle = (await panneau(page).getAttribute("data-epingle")) !== null;
    await panneau(page).locator('[data-chant-setlist="一切歌颂赞美"] button').first().click();
    await expect(page.locator("[data-ilot-titre]")).toContainText("一切歌颂赞美");
    // En tiroir, toucher un chant referme le panneau : on le rouvre une fois sa sortie finie.
    if (!epingle) {
      await expect(panneau(page)).toHaveCount(0);
      await attendreLecteur(page);
      await montrerIlots(page);
      await page.locator('[data-ilot-bouton="setlists"]').click();
    }
    await expect(joue).toHaveAttribute("data-chant-setlist", "一切歌颂赞美");
    // Retour : le dossier de cette setlist, pas la racine des dossiers.
    await retour.click();
    await expect(panneau(page).getByRole("heading", { name: "À venir" })).toBeVisible();
    await expect(panneau(page).locator(`[data-setlist="${ID}"]`)).toBeVisible();
  });

  test("Passées : quand la liste est pleine, elle dit qu'elle montre les 40 plus récentes", async ({ page }) => {
    // 42 cultes des 42 derniers jours (le dossier ne remonte pas au-delà de douze mois).
    const jour = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    const passees = Object.fromEntries(Array.from({ length: 42 }, (_, i) => [`setlists/passee-${i}`, {
      title: `Culte passé ${i + 1}`, leader: "Présidence", category: "Culte Francophone", date: jour(i + 2),
      language: "fr", notes: "", ownerId: "uid-autre", isPrivate: false, items: [item("a-la-croix", 1, "E")],
    }]));
    await entrerApp(page, MUSICIEN, { ...docs, ...passees }, "/musiciens?liste=1");
    // (La base simulée ignore le filtre de date des setlists à venir : on ne regarde ici que le dossier Passées.)
    await expect(panneau(page).locator("[data-dossier-racine]")).toBeVisible({ timeout: 30_000 });
    await expect(panneau(page).locator("[data-note-passees]")).toHaveCount(0);
    await panneau(page).locator("[data-dossier-racine]").click();
    await panneau(page).locator('[data-dossier="passees"]').click();
    await expect(panneau(page).locator("[data-setlist]")).toHaveCount(40);
    await expect(panneau(page).locator("[data-note-passees]")).toHaveText("Les 40 plus récentes.");
  });
});

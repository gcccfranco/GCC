import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { chercherParoles, parolesDuChant, plierIndex, requeteParoles } from "../src/lib/song/paroles";
import { parseChordPro } from "../src/lib/chordpro/parser";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirBibliotheque, rechercheBibliotheque } from "./helpers/editeurSetlist";

// Chercher un chant par ses paroles (audit du 30/12, n° 177 ; docs/spec-recherche-paroles.md).

const PAROLES = JSON.parse(readFileSync("public/paroles-index.json", "utf8")) as Record<string, string>;
const INDEX = plierIndex(PAROLES);
const slugs = (q: string) => [...chercherParoles(INDEX, requeteParoles(q)).keys()];
const PHRASE = "avant que tu me formes";
const PHRASE_ZH = "深深被你吸引";

test("l'index a tous les chants, sans accords, une section répétée une fois", () => {
  const { songs } = JSON.parse(readFileSync("public/songs-index.json", "utf8")) as { songs: { slug: string }[] };
  expect(Object.keys(PAROLES).sort()).toEqual(songs.map((s) => s.slug).sort());
  const ast = parseChordPro("{title: Essai}\n{key: C}\n{language: fr}\n\n{start_of_chorus: Refrain}\n[C]Glo[G]ire à toi\nAlléluia\n{end_of_chorus}\n\n{start_of_chorus: Refrain}\n[F]Gloire à toi\nAlléluia\n{end_of_chorus}\n");
  expect(parolesDuChant(ast)).toBe("Gloire à toi\nAlléluia");
});

test("la recherche : accents, apostrophes, lignes, début de mot, 祢 et 你, longueur", () => {
  expect(slugs(PHRASE)).toContain("abba-pere");
  expect(slugs("dignites ton nom est au-dessus"), "la seconde ligne est déjà chantée plus haut").toContain("a-jamais-tu-es-saint");
  expect(slugs("AVANT QUE TU ME FORMES DE LA POUSSIERE")).toContain("abba-pere");
  expect(slugs(PHRASE_ZH)).toContain("一生爱你");
  const essai = plierIndex({ a: "J'aime ton nom\nÀ jamais Seigneur", b: "Reviens vers moi", c: "祢的爱不离不弃" });
  const dans = (q: string) => [...chercherParoles(essai, requeteParoles(q)).keys()];
  expect(dans("jaime")).toEqual(["a"]);
  expect(dans("ton nom a jamais"), "à cheval sur deux lignes").toEqual(["a"]);
  expect(dans("viens"), "pas au milieu d'un mot").toEqual([]);
  expect(dans("你的爱")).toEqual(["c"]);
  expect([requeteParoles("ame"), requeteParoles("爱"), requeteParoles("  ’…  ")]).toEqual(["", "", ""]);
  expect(chercherParoles(essai, requeteParoles("jamais")).get("a")).toEqual({ avant: "À ", trouve: "jamais", apres: " Seigneur" });
});

/** Compte les lectures du fichier des paroles. */
async function compterLectures(page: Page) {
  const lues = { n: 0 };
  await page.route("**/paroles-index.json", (r) => { lues.n++; return r.continue(); });
  return lues;
}

test("page Chants : le fichier ne se lit qu'au besoin ; le chant vient sous « Dans les paroles », avec l'extrait", async ({ page }) => {
  const lues = await compterLectures(page);
  await page.goto("/songs");
  const champ = page.getByRole("searchbox", { name: "Rechercher un chant, un artiste ou des paroles" });
  await expect(page.locator('main a[href^="/songs/"]').first()).toBeVisible();
  await champ.fill("abb");
  await expect(page.locator("#song-li-abba-pere")).toBeVisible();
  expect(lues.n, "trois lettres : rien à lire").toBe(0);
  await expect(page.locator("[data-groupe-paroles]")).toHaveCount(0);
  await champ.fill(PHRASE);
  await expect(page.locator("[data-groupe-paroles]")).toHaveText("Dans les paroles");
  await expect(page.locator("#song-li-abba-pere [data-extrait-paroles] strong")).toHaveText(new RegExp(PHRASE, "i"));
  await champ.fill(PHRASE_ZH);
  await expect(page.locator('[id="song-li-一生爱你"] [data-extrait-paroles]')).toBeVisible();
  expect(lues.n, "une seule lecture").toBe(1);
  // Le filtre de langue vaut aussi pour les paroles.
  await page.getByRole("tab", { name: "FR", exact: true }).or(page.getByRole("radio", { name: "FR", exact: true })).or(page.getByRole("button", { name: "FR", exact: true })).first().click();
  await expect(page.locator('[id="song-li-一生爱你"]')).toHaveCount(0);
});

test("page Chants : paroles illisibles, la recherche par titre marche et une ligne le dit ; le retour du réseau réessaie", async ({ page }) => {
  let coupe = true;
  await page.route("**/paroles-index.json", (r) => (coupe ? r.abort() : r.continue()));
  await page.goto("/songs?q=abba");
  await expect(page.locator("#song-li-abba-pere")).toBeVisible();
  await expect(page.getByText("Les paroles n'ont pas pu être cherchées.")).toBeVisible();
  // Au retour du réseau, sans rien taper.
  coupe = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("Les paroles n'ont pas pu être cherchées.")).toHaveCount(0);
  await page.getByRole("searchbox").first().fill(PHRASE);
  await expect(page.locator("#song-li-abba-pere [data-extrait-paroles]")).toBeVisible();
  await expect(page.getByText("Les paroles n'ont pas pu être cherchées.")).toHaveCount(0);
});

test("page Chants en 中文 : le groupe porte son nom chinois", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.goto(`/songs?q=${encodeURIComponent(PHRASE_ZH)}`);
  await expect(page.locator("[data-groupe-paroles]")).toHaveText("歌词中");
  await expect(page.getByRole("searchbox", { name: "搜索诗歌、歌手或歌词" })).toBeVisible();
});

const PERSONNE: FakeProfile = { uid: "u-paroles", email: "paroles@example.com", firstName: "Lou", lastName: "T.", serviceRoles: { "Culte Francophone": ["musicien"] }, joue: ["piano"], dansEquipes: ["louange"] };

test("ajout à une setlist : le chant trouvé par ses paroles s'ajoute", async ({ page }) => {
  await signInAs(page, PERSONNE, {}, `/setlists/new?cat=${encodeURIComponent("Culte Francophone")}&date=2027-02-14`);
  await expect(page.locator("[data-ouvrir-bibliotheque]").or(rechercheBibliotheque(page)).first()).toBeVisible({ timeout: 20_000 });
  await ouvrirBibliotheque(page);
  await rechercheBibliotheque(page).fill(PHRASE);
  const ligne = page.locator("[data-resultat]").filter({ hasText: "Abba Père" });
  await expect(ligne.locator("[data-extrait-paroles] strong")).toHaveText(new RegExp(PHRASE, "i"));
  await expect(page.locator("[data-groupe-paroles]")).toBeVisible();
  await ligne.getByRole("button", { name: /^Ajouter/ }).click();
  await expect(ligne).toContainText("Ajouté");
});

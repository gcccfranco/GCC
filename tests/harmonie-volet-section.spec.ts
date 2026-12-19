import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { musicien, type FakeProfile } from "./helpers/fakeSession";
import { ouvrirIdeesApp } from "./helpers/musiciens";

// JV-5a (docs/spec-jianpu-deux-volets.md, « Reprise du 13/11 ») : toucher le NOM d'une section ouvre le volet Harmonie
// du chant au bloc de ce passage (colonne en grand écran, feuille à mi-hauteur au téléphone et en tablette portrait),
// par le même chemin que « Ici ». Spec d'agencement : cinq projets (SPECS_GRAND_ECRAN). Captures : test-results/captures-jv5a/.
// Lot BC, BC-7a : Harmonie a quitté les pages chant et setlist du site (absence : site-sans-harmonie.spec.ts) ; le geste
// vit dans GCC Louange, où ces tests sont portés (le volet du chant joué, une fenêtre dès 768 px, une feuille dessous).

const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const CULTE = csv([
  ["2026 DATE", "Présidence", "Choristes", "", "Pianiste", "Guitariste", "Batterie", "Sono", "PPT", "Orateur", "Traducteur", "Sainte cène"],
  ["20/09", "Lise B.", "", "", "Noémie V.", "Tanguy R.", "", "", "", "Orateur", "", ""],
]);
const MUSICIEN: FakeProfile = {
  uid: "uid-musicien-jv5a", email: "musicien-jv5a@example.com", firstName: "Noémie", lastName: "Vasseur", planningName: "Noémie V.",
  serviceRoles: { "Culte Francophone": ["musicien"] }, ...musicien("piano", "guitare"),
};

const volet = (page: Page) => page.locator("[data-idees-harmonie]");
const blocPont = (page: Page) => volet(page).locator("[data-passage-uids]").filter({ has: page.getByRole("heading", { name: /^(Pont|桥段)/ }) });

async function langue(page: Page, l: "fr" | "zh-CN") {
  await page.addInitScript((x) => { try { localStorage.setItem("i18nextLng", x); } catch { /* ignore */ } }, l);
}
/** Le chant dans GCC Louange, volet ouvert par le nom « Pont » (ou la première section). */
async function ouvrirChant(page: Page, slug: string, section?: RegExp) {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => {
    const sheet = new URL(route.request().url()).searchParams.get("sheet");
    return route.fulfill({ status: 200, contentType: "text/csv", body: sheet === "Franco_Louange" ? CULTE : "" });
  });
  await ouvrirIdeesApp(page, MUSICIEN, slug, {}, { section });
}
const PONT = /^(Pont|桥段)$/;

test("GCC Louange : « Pont » ouvre le volet au bloc du Pont, avec Fmaj7", async ({ page }) => {
  await ouvrirChant(page, "promesses", PONT);
  await expect(blocPont(page)).toBeVisible();
  await expect(blocPont(page).getByText("Fmaj7").first()).toBeVisible();
  // Une idée porte le ressenti et l'usage de sa fiche (22/11/2026).
  await expect(volet(page).locator("[data-suggestion] [data-etiquette-idee]").first()).toHaveText(/^(Chaleureux|Mélancolique|Élan|Couleur|Couplet|Pré-refrain|Refrain|Fin|Transition)$/);
});

test("GCC Louange, chant ZH : le nom de section ouvre le volet", async ({ page }) => {
  await langue(page, "zh-CN");
  await ouvrirChant(page, "一切歌颂赞美");
  await expect(volet(page).locator("[data-passage-uids]").first()).toBeVisible();
  await expect(volet(page).locator("[data-suggestion] [data-etiquette-idee]").first()).toHaveText(/^(温暖|忧伤|推进|色彩|主歌|副歌前奏|副歌|结尾|过渡)$/);
});

// Timothée (13/11/2026) : l'ancienne progression d'une idée en gris, la nouvelle dans la couleur des accords,
// « Avant » / « Après » au-dessus ; le gris garde un contraste ≥ 4,5:1 (fond de la carte et pastille à 12 % compris).
for (const [l, stockee, avant, apres] of [["fr", "fr", "Avant", "Après"], ["zh", "zh-CN", "改前", "改后"]] as const) {
  for (const theme of ["clair", "sombre"] as const) {
    test(`idée : ancienne progression en gris, nouvelle en couleur d'accord, « ${avant} » / « ${apres} » (${l}, ${theme})`, async ({ page }) => {
      await langue(page, stockee);
      if (theme === "sombre") {
        await page.emulateMedia({ colorScheme: "dark" });
        await page.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch { /* ignore */ } });
      }
      await ouvrirChant(page, "promesses", PONT);
      const ligne = blocPont(page).locator("[data-avant-apres]").first();
      await expect(ligne).toBeVisible();
      await expect(ligne.locator("[data-avant]")).toContainText(avant);
      await expect(ligne.locator("[data-apres]")).toContainText(apres);
      // Cinq corrections, point 2 : le titre de l'idée est dans la langue du site (en 中文, la table docs/harmonie/fiches-zh.json).
      const titreIdee = blocPont(page).locator("[data-suggestion]").first().getByRole("link").first();
      if (l === "zh") {
        await expect(titreIdee).toHaveText(/\p{Script=Han}/u);
        await expect(titreIdee).not.toHaveAttribute("lang", "fr");
      } else await expect(titreIdee).not.toHaveText(/\p{Script=Han}/u);
      const mesure = await ligne.evaluate((p) => {
        const rgba = (c: string) => { const v = (c.match(/[\d.]+/g) ?? []).map(Number); return { c: v.slice(0, 3), a: v[3] ?? 1 }; };
        const rgb = (c: string) => rgba(c).c;
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const vieux = p.querySelector("[data-avant] [data-accord-touchable]") as HTMLElement;
        const neuf = p.querySelector("[data-apres] [data-accord-touchable]") as HTMLElement;
        const accord = getComputedStyle(document.documentElement).getPropertyValue("--chord-color").trim();
        const sonde = document.createElement("span");
        sonde.style.color = accord;
        document.body.append(sonde);
        const couleurAccord = getComputedStyle(sonde).color;
        sonde.remove();
        const carte = rgb(getComputedStyle(p.closest("[data-suggestion]")!).backgroundColor);
        // Couleur du texte composée sur la carte (le gris peut être un noir ou un blanc translucide).
        const brut = rgba(getComputedStyle(vieux).color);
        const texte = brut.c.map((v, i) => v * brut.a + carte[i] * (1 - brut.a));
        const fond = carte.map((v, i) => v * 0.88 + texte[i] * 0.12);
        const [a, b] = [lum(texte), lum(fond)].sort((x, y) => y - x);
        return { vieux: getComputedStyle(vieux).color, neuf: getComputedStyle(neuf).color, couleurAccord, contraste: (a + 0.05) / (b + 0.05) };
      });
      expect(mesure.neuf, "la nouvelle progression est dans la couleur des accords").toBe(mesure.couleurAccord);
      expect(mesure.vieux, "l'ancienne n'a pas la couleur de la nouvelle").not.toBe(mesure.neuf);
      expect(mesure.contraste, `contraste du gris ${mesure.vieux}`).toBeGreaterThanOrEqual(4.5);
    });
  }
}

const CAPTURES = "test-results/captures-jv5a";
const nomCapture = (info: TestInfo, l: string, theme: string, p: string) => `${CAPTURES}/${info.project.name}-${l}-${theme}-${p}.png`;

for (const [l, stockee] of [["fr", "fr"], ["zh", "zh-CN"]] as const) {
  for (const theme of ["clair", "sombre"] as const) {
    test(`captures JV-5a : GCC Louange (${l}, ${theme})`, async ({ page }, info) => {
      test.skip(theme === "sombre" && info.project.name !== "ordinateur-1440", "sombre à 1 440 seulement");
      await langue(page, stockee);
      if (theme === "sombre") {
        await page.emulateMedia({ colorScheme: "dark" });
        await page.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch { /* ignore */ } });
      }
      await ouvrirChant(page, "promesses", PONT);
      await expect(blocPont(page)).toBeVisible();
      await page.waitForTimeout(800);
      await page.screenshot({ path: nomCapture(info, l, theme, "app") });
    });
  }
}

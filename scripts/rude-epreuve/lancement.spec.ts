import { expect, test, type Page } from "@playwright/test";
import { musicien, signInAs, type FakeProfile } from "../../tests/helpers/fakeSession";
import { ecrire, isoler } from "./lib";

// Temps de lancement de l'app Musiciens (docs/spec-corrections-app-installee.md, A2), sur un build de production :
//   NEXT_PUBLIC_BACK_OFFICE=1 NEXT_DIST_DIR=.next-prod-on npx next build && NEXT_DIST_DIR=.next-prod-on npx next start -p 3301
//   LANCEMENT_ETIQUETTE=apres npx playwright test -c scripts/rude-epreuve/rude-epreuve.config.ts lancement --project=telephone --workers=1
// Session simulée ; le Google Sheet du planning répond en SHEET_MS, Firestore en BASE_MS (un réseau d'église).
// Sortie : out/lancement.jsonl et la console. Profil fictif.

const URL_APP = process.env.LANCEMENT_URL ?? "http://localhost:3301";
const SHEET_MS = Number(process.env.LANCEMENT_SHEET_MS ?? 2500);
const BASE_MS = Number(process.env.LANCEMENT_BASE_MS ?? 300);
const ETIQUETTE = process.env.LANCEMENT_ETIQUETTE ?? "mesure";
const TOURS = 3;

const JOUEUR: FakeProfile = { uid: "uid-lancement", email: "lancement@example.com", firstName: "Maëlle", lastName: "R.", planningName: "Maëlle R.", ...musicien("piano") };
const SETLIST = "setlist-lancement";
const item = (slug: string, position: number) =>
  ({ songSlug: slug, position, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const DOCS = {
  [`setlists/${SETLIST}`]: {
    title: "Culte du lancement", leader: "Présidence", category: "Culte Francophone", date: "2099-03-07", language: "mixed", notes: "",
    ownerId: "uid-owner", isPrivate: false, items: [item("a-jamais-tu-es-saint", 1), item("一切歌颂赞美", 2)],
  },
};

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Relance l'app comme depuis son icône (session gardée) et rend les temps, en ms depuis le début de la navigation. */
async function lancer(page: Page) {
  await page.goto(`${URL_APP}/musiciens/`, { waitUntil: "commit" });
  await expect(page.locator("[data-couche][data-prete]").first()).toBeAttached({ timeout: 30_000 });
  await expect(page.locator("[data-performance-mode]")).toBeVisible();
  return page.evaluate(() => (window as unknown as { releve: Record<string, number> }).releve);
}

test.use({ baseURL: URL_APP });

test("lancement de l'app Musiciens : compte reconnu, puis première visite", async ({ page }, info) => {
  test.setTimeout(240_000);
  await isoler(page);
  // À chaque document : note quand la garde paraît, quand « Chargement… » se voit, quand le lecteur prend l'écran.
  await page.addInitScript(() => {
    const releve: Record<string, number> = {};
    (window as unknown as { releve: unknown }).releve = releve;
    const note = () => {
      const m = (cle: string, vu: boolean) => { if (!(cle in releve) && vu) releve[cle] = Math.round(performance.now()); };
      m("garde", !!document.querySelector("[data-garde-musiciens]"));
      m("chargement", [...document.querySelectorAll("[data-garde-musiciens] p.attente-lente")].some((p) => getComputedStyle(p).opacity !== "0"));
      m("lecteur", !!document.querySelector("[data-couche][data-prete] [data-performance-mode]"));
      requestAnimationFrame(note);
    };
    requestAnimationFrame(note);
    localStorage.setItem("perf-barre-vue", "1");
    localStorage.setItem("perf-role-asked-uid-lancement", "1");
  });
  await signInAs(page, JOUEUR, DOCS, `/musiciens/setlists/${SETLIST}?chant=1`);
  await expect(page.locator("[data-couche][data-prete]").first()).toBeAttached({ timeout: 30_000 });
  // Le réseau lent, posé après la connexion : la dernière route posée gagne, puis rend la main à la session simulée.
  await page.route(/docs\.google\.com\/spreadsheets/, async (route) => { await attendre(SHEET_MS); await route.fallback(); });
  await page.route(/firestore\.googleapis\.com/, async (route) => { await attendre(BASE_MS); await route.fallback(); });

  for (const cas of ["reconnu", "premiere-visite"] as const) {
    for (let tour = 1; tour <= TOURS; tour++) {
      if (cas === "premiere-visite") await page.evaluate(() => localStorage.removeItem("musiciens-reconnu"));
      else await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-reconnu"))).toBe(JOUEUR.uid);
      const t = await lancer(page);
      const ligne = { etiquette: ETIQUETTE, projet: info.project.name, cas, tour, sheetMs: SHEET_MS, baseMs: BASE_MS, ...t };
      ecrire("lancement.jsonl", ligne);
      console.log(JSON.stringify(ligne));
    }
  }
});

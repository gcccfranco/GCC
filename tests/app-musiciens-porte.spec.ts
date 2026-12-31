import { expect, test } from "@playwright/test";
import type { SetlistItem } from "../src/types/setList";
import { musicien, signInAs, type FakeProfile } from "./helpers/fakeSession";
import { attendreCompteur, attendreMiseEnPage, lireCompteur } from "./helpers/louange";
import { attendreLecteur } from "./helpers/musiciens";

// App Musiciens, T1 « La porte » (docs/spec-app-musiciens.md, § 4.1, § 4.2) : garde d'accès, reprise du dernier chant,
// manifeste de la porte, proxy sur l'hôte `musiciens.*`. Firestore simulé, noms fictifs.

const SETLIST_ID = "setlist-porte-musiciens";
const MUSICIEN: FakeProfile = { uid: "uid-salome", email: "salome@example.com", firstName: "Salomé", lastName: "D.", planningName: "Salomé D.", ...musicien("piano") };
const NON_MUSICIEN: FakeProfile = { uid: "uid-gaspard", email: "gaspard@example.com", firstName: "Gaspard", lastName: "V.", planningName: "Gaspard V." };

const item = (slug: string, position: number, cle: string): SetlistItem =>
  ({ songSlug: slug, position, keyOverride: cle, showChords: true, showPinyin: true, useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "" });
const setlist = {
  title: "Culte de la porte", leader: "Présidence", category: "Culte Francophone", date: "2099-01-03", language: "mixed", notes: "",
  ownerId: "uid-owner", isPrivate: false,
  items: [item("a-jamais-tu-es-saint", 1, "C#"), item("一切歌颂赞美", 2, "E")],
};
const docs = { [`setlists/${SETLIST_ID}`]: setlist };

test.describe("app Musiciens : la porte", () => {
  test("un musicien avec un dernier chant arrive sur le lecteur", async ({ page }) => {
    await page.addInitScript((id) => localStorage.setItem("musiciens-dernier", JSON.stringify({ setlistId: id, chant: 2 })), SETLIST_ID);
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    await expect(page).toHaveURL(new RegExp(`/musiciens/setlists/${SETLIST_ID}`), { timeout: 30_000 });
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
  });

  test("un musicien sans dernier arrive sur le panneau Setlists, dossier « À venir » (D13), et ouvre une setlist dans le lecteur", async ({ page }) => {
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]');
    await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
    await panneau.locator(`[data-setlist="${SETLIST_ID}"]`).click();
    await panneau.locator('[data-chant-setlist="一切歌颂赞美"] button').first().click();
    await expect(page).toHaveURL(new RegExp(`/musiciens/setlists/${SETLIST_ID}`), { timeout: 30_000 });
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
    // Le dernier chant ouvert est retenu.
    await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-dernier"))).toContain(SETLIST_ID);
  });

  test("le lecteur s'ouvre sur la vue de l'instrument du musicien, même si l'appareil avait retenu Choriste", async ({ page }) => {
    const guitariste: FakeProfile = { ...MUSICIEN, uid: "uid-gautier", email: "gautier@example.com", ...musicien("guitare") };
    await page.addInitScript(() => { localStorage.setItem("perf-role-preset-uid-gautier", "choriste"); localStorage.setItem("perf-role-asked-uid-gautier", "1"); });
    await signInAs(page, guitariste, docs, `/musiciens/setlists/${SETLIST_ID}?chant=1`);
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("perf-role-preset-uid-gautier"))).toBe("guitariste");
    // Aucune question « Je joue » à l'entrée.
    await expect(page.locator("#marge-affichage[data-ouvert=true]")).toHaveCount(0);
  });

  test("un non-musicien voit « Réservé aux musiciens » et le lien vers GCC", async ({ page }) => {
    await signInAs(page, NON_MUSICIEN, docs, "/musiciens");
    await expect(page.getByText("Réservé aux musiciens")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ouvrir GCC" })).toHaveAttribute("href", "/planning/");
  });

  // Relecture du 12/12 : sans réseau, le profil ne se lit pas ; la garde concluait « Réservé aux musiciens ».
  test("profil illisible (hors ligne) : le musicien reconnu à sa dernière visite entre quand même ; un non-musicien reste dehors", async ({ page }) => {
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]');
    await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-reconnu"))).toBe(MUSICIEN.uid);
    // La lecture du profil échoue désormais (réseau coupé pour ce document).
    await page.route(/\/documents\/users\/uid-salome(\?|$)/, (r) => r.abort());
    await page.reload();
    await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Réservé aux musiciens")).toHaveCount(0);
  });
  test("profil illisible (hors ligne) : un compte jamais reconnu musicien sur cet appareil reste dehors", async ({ page }) => {
    await page.route(/\/documents\/users\/uid-gaspard(\?|$)/, (r) => r.abort());
    await signInAs(page, NON_MUSICIEN, docs, "/musiciens");
    await expect(page.getByText("Réservé aux musiciens")).toBeVisible({ timeout: 30_000 });
  });

  // B2 (docs/spec-corrections-app-installee.md ; C3, § 8 n° 12 et 13) : la connexion se fait dans l'app.
  test("sans session : l'écran de l'app, un bouton de 44 px vers la connexion de l'app, qui ramène à la page demandée", async ({ page }) => {
    await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
    await page.route(/firestore\.googleapis\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await page.goto(`/musiciens/setlists/${SETLIST_ID}/?chant=2`);
    const ecran = page.locator("[data-ecran-deconnecte]");
    await expect(ecran.getByText("Connecte-toi pour ouvrir GCC Louange.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Connecte-toi pour voir cette setlist")).toHaveCount(0);
    const bouton = ecran.getByRole("link", { name: "Connexion" });
    expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(bouton).toHaveAttribute("href", `/musiciens/connexion/?from=${encodeURIComponent(`/musiciens/setlists/${SETLIST_ID}/?chant=2`)}`);
    await bouton.click();
    await expect(page).toHaveURL(/\/musiciens\/connexion\//);
    await expect(page.getByTestId("formulaire-connexion")).toBeVisible();
    // Dans l'app : pas de retour vers les chants du site.
    await expect(page.getByTestId("formulaire-connexion").locator('a[href^="/setlists"], a[href^="/songs"]')).toHaveCount(0);
    // La connexion, faite sur cette page, ramène à la setlist demandée.
    await signInAs(page, MUSICIEN, docs, `/musiciens/setlists/${SETLIST_ID}?chant=2`, undefined, "/musiciens/connexion");
    await expect(page.locator("[data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await attendreMiseEnPage(page);
  });

  test("une personne connectée ne reste pas sur la page Connexion, ni dans l'app ni sur /login", async ({ page }) => {
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]').getByRole("heading", { name: "À venir" });
    await expect(panneau).toBeVisible({ timeout: 30_000 });
    await page.goto("/musiciens/connexion/");
    await expect(page).toHaveURL(/\/musiciens\/(\?liste=1)?$/, { timeout: 30_000 });
    await expect(panneau).toBeVisible({ timeout: 30_000 });
    await page.goto("/login/?from=%2Fmusiciens%2F");
    await expect(page).toHaveURL(/\/musiciens\/(\?liste=1)?$/, { timeout: 30_000 });
    await expect(panneau).toBeVisible({ timeout: 30_000 });
  });

  test("le retour du navigateur depuis une setlist ouverte au panneau rend le panneau Setlists, pas la page Connexion", async ({ page }) => {
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]');
    await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
    await panneau.locator(`[data-setlist="${SETLIST_ID}"]`).click();
    await panneau.locator('[data-chant-setlist="一切歌颂赞美"] button').first().click();
    await expect(page.locator("[data-couche][data-prete] [data-performance-mode]")).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-dernier"))).toContain(SETLIST_ID);
    await page.goBack();
    await expect(page).toHaveURL(/\/musiciens\/\?liste=1$/);
    await expect(page.locator("[data-performance-mode]")).toHaveCount(0);
    await expect(panneau.getByRole("heading")).toBeVisible();
    await expect(page.getByTestId("formulaire-connexion")).toHaveCount(0);
  });

    // Lancement (docs/spec-corrections-app-installee.md, A2) : la garde attendait le Google Sheet du planning à chaque
  // ouverture. Le Sheet est retenu ici jusqu'à `lacher()`, puis répond vide (jamais le vrai).
  const retenirPlanning = async (page: import("@playwright/test").Page) => {
    let lacher = () => {};
    const porte = new Promise<void>((r) => { lacher = r; });
    let demandes = 0;
    await page.route(/docs\.google\.com\/spreadsheets/, async (route) => {
      demandes++;
      await porte;
      await route.fulfill({ status: 200, contentType: "text/csv", body: "" });
    });
    return { lacher, demandes: () => demandes };
  };
  const panneauSetlists = (page: import("@playwright/test").Page) => page.locator('[data-panneau-musiciens="panneau-setlists"]').getByRole("heading", { name: "À venir" });

  test("lancement : le compte reconnu sur l'appareil entre sans attendre le planning", async ({ page }) => {
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    await expect(panneauSetlists(page)).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-reconnu"))).toBe(MUSICIEN.uid);
    const planning = await retenirPlanning(page);
    await page.reload();
    await expect(panneauSetlists(page)).toBeVisible({ timeout: 30_000 });
    // Le planning n'a pas répondu : l'app est pourtant ouverte (la demande part parfois juste après).
    await expect.poll(planning.demandes).toBeGreaterThan(0);
    planning.lacher();
    await expect(panneauSetlists(page)).toBeVisible();
    await expect(page.getByText("Réservé aux musiciens")).toHaveCount(0);
  });

  test("lancement : une première visite sur l'appareil attend le planning pour qui n'est pas musicien à l'organigramme", async ({ page }) => {
    const planning = await retenirPlanning(page);
    await signInAs(page, NON_MUSICIEN, docs, "/musiciens");
    await expect.poll(planning.demandes, { timeout: 30_000 }).toBeGreaterThan(0);
    await expect(page.locator("[data-garde-musiciens]").getByText("Chargement…")).toBeVisible();
    await expect(panneauSetlists(page)).toHaveCount(0);
    planning.lacher();
    await expect(page.getByText("Réservé aux musiciens")).toBeVisible({ timeout: 30_000 });
  });

  test("lancement : un musicien de l'organigramme n'attend pas le planning, même à sa première visite (audit, lot 5, n° 90)", async ({ page }) => {
    const planning = await retenirPlanning(page);
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    await expect(panneauSetlists(page)).toBeVisible({ timeout: 30_000 });
    planning.lacher();
  });

  test("lancement : un compte reconnu qui n'est plus musicien entre, puis ressort une fois le planning lu", async ({ page }) => {
    await signInAs(page, NON_MUSICIEN, docs, "/musiciens");
    await expect(page.getByText("Réservé aux musiciens")).toBeVisible({ timeout: 30_000 });
    await page.evaluate((uid) => localStorage.setItem("musiciens-reconnu", uid), NON_MUSICIEN.uid);
    const planning = await retenirPlanning(page);
    await page.reload();
    await expect(panneauSetlists(page)).toBeVisible({ timeout: 30_000 });
    planning.lacher();
    await expect(page.getByText("Réservé aux musiciens")).toBeVisible();
    await expect(panneauSetlists(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-reconnu"))).toBeNull();
  });

  // Relecture du 12/12 : le dernier chant visait une setlist ou un chant disparu, et chaque lancement y revenait.
  for (const [quoi, dernier, message, lien] of [
    ["une setlist disparue", { setlistId: "setlist-disparue", chant: 1 }, "Setlist introuvable.", "← Retour"],
    ["un chant disparu", { slug: "chant-qui-n-existe-plus" }, "Chant introuvable.", "Setlists"],
  ] as const) {
    test(`le dernier chant vise ${quoi} : un retour mène au panneau Setlists, et l'app ne s'y rouvre plus`, async ({ page }) => {
      // Posé une seule fois (le script rejoue à chaque chargement).
      await page.addInitScript((d) => { if (!sessionStorage.getItem("pose")) { sessionStorage.setItem("pose", "1"); localStorage.setItem("musiciens-dernier", JSON.stringify(d)); } }, dernier);
      await signInAs(page, MUSICIEN, docs, "/musiciens");
      await expect(page.getByText(message)).toBeVisible({ timeout: 30_000 });
      await expect.poll(() => page.evaluate(() => localStorage.getItem("musiciens-dernier"))).toBe("null");
      await page.locator("[data-garde-musiciens]").getByRole("link", { name: lien, exact: true }).click();
      const panneau = page.locator('[data-panneau-musiciens="panneau-setlists"]');
      await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
      // Nouveau lancement : le panneau, pas l'écran d'impasse.
      await page.goto("/musiciens/");
      await expect(panneau.getByRole("heading", { name: "À venir" })).toBeVisible({ timeout: 30_000 });
      // L'accueil reste (son adresse le dit depuis B2 : `?liste=1`), l'app ne repart pas vers le chant disparu.
      await expect(page).toHaveURL(/\/musiciens\/(\?liste=1)?$/);
    });
  }

  test("le manifeste de la porte est servi, et /musiciens n'a que ce lien", async ({ request }) => {
    const res = await request.get("/musiciens/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.name).toBe("GCC Louange");
    expect(m.start_url).toBe("/musiciens/");
    expect(m.scope).toBe("/musiciens");
    const html = await (await request.get("/musiciens/")).text();
    expect(html.match(/<link[^>]*rel="manifest"[^>]*>/g) ?? []).toHaveLength(1);
    expect(html).toContain("/musiciens/manifest.webmanifest");
  });

  test("F3 : l'icône de GCC Louange est la sienne, au manifeste comme à l'écran d'accueil d'iPhone", async ({ request }) => {
    const m = await (await request.get("/musiciens/manifest.webmanifest")).json();
    const icones = m.icons as { src: string; sizes: string; purpose?: string }[];
    expect(icones.map((i) => i.src)).toEqual(["/icon-louange-180.png", "/icon-louange-192.png", "/icon-louange-512.png"]);
    expect(icones.find((i) => i.sizes === "512x512")?.purpose).toContain("maskable");
    for (const i of icones) {
      const res = await request.get(i.src);
      expect(res.ok(), i.src).toBe(true);
      expect(res.headers()["content-type"]).toBe("image/png");
    }
    const html = await (await request.get("/musiciens/")).text();
    expect(html).toMatch(/<link[^>]*rel="apple-touch-icon"[^>]*href="\/icon-louange-180\.png"/);
    // Le site principal garde la sienne.
    expect(await (await request.get("/")).text()).not.toContain("icon-louange");
  });

  test("le proxy : `/` sert la porte sur musiciens.*, un autre chemin renvoie au site principal", async ({ request, baseURL }) => {
    const port = new URL(baseURL!).port;
    const host = `musiciens.localhost:${port}`;
    const racine = await request.get("/", { headers: { host }, maxRedirects: 0 });
    expect(racine.status()).toBe(200);
    expect(await racine.text()).toContain("/musiciens/manifest.webmanifest");
    // `trailingSlash` : `/planning` serait d'abord redirigé (308) vers `/planning/` par Next, avant le proxy.
    const planning = await request.get("/planning/", { headers: { host }, maxRedirects: 0 });
    expect(planning.status()).toBe(307);
    // En local, l'URL de la requête reste `localhost` (seul l'en-tête Host est simulé) : Next rend le renvoi relatif.
    expect(planning.headers()["location"]).toMatch(new RegExp(`^(http://localhost:${port})?/planning/$`));
    // Hôte principal : rien ne change.
    expect((await request.get("/musiciens/", { maxRedirects: 0 })).status()).toBe(200);
  });
  // § 8 n° 14 (D13 : l'app rouvre le dernier chant « à sa page ») : elle le rouvrait à sa page 1.
  test("reprise : l'app quittée à la page 2 d'un chant se rouvre à cette page, pas à la première", async ({ page }) => {
    // Texte agrandi : le premier chant tient sur plusieurs pages à toutes les tailles.
    await page.addInitScript((id) => {
      localStorage.setItem("perf-font-scale", "1.8");
      if (!localStorage.getItem("musiciens-dernier")) localStorage.setItem("musiciens-dernier", JSON.stringify({ setlistId: id, chant: 1 }));
    }, SETLIST_ID);
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    await attendreLecteur(page);
    await attendreCompteur(page, /^1 \/ \d+$/);
    const retenue = () => page.evaluate(() => JSON.parse(localStorage.getItem("musiciens-page") ?? "null"));
    await expect.poll(retenue).toEqual({ cle: `${SETLIST_ID}|1`, page: 0 });
    await page.keyboard.press("ArrowRight");
    await attendreCompteur(page, /^2 \/ \d+$/);
    // Toujours dans le premier chant (sinon le test ne prouverait rien).
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("musiciens-dernier")!).chant)).toBe(1);
    await expect.poll(retenue).toEqual({ cle: `${SETLIST_ID}|1`, page: 1 });
    // L'app tuée puis rouverte par son icône.
    await page.goto("/musiciens/");
    await attendreLecteur(page);
    await attendreCompteur(page, /^2 \/ \d+$/);
    // Une page retenue pour un autre chant ne déplace rien : le chant 2 s'ouvre à sa première page.
    const total = Number((await lireCompteur(page)).split(" / ")[1]);
    await page.evaluate((id) => { localStorage.setItem("musiciens-dernier", JSON.stringify({ setlistId: id, chant: 2 })); }, SETLIST_ID);
    await page.goto("/musiciens/");
    await attendreLecteur(page);
    const page2 = Number((await lireCompteur(page)).split(" / ")[0]);
    expect(page2).toBeGreaterThan(2);
    expect(page2).toBeLessThanOrEqual(total);
    await expect.poll(retenue).toEqual({ cle: `${SETLIST_ID}|2`, page: 0 });
  });

  // Le musicien entre sans attendre le planning (n° 90) : sa vue arrive derrière et refait la mise en page sous ses yeux.
  test("la vue arrivée après l'ouverture ne fait pas reculer d'une page", async ({ page }) => {
    await page.addInitScript((id) => { localStorage.setItem("musiciens-dernier", JSON.stringify({ setlistId: id, chant: 1 })); localStorage.setItem("disposition", "sections"); }, SETLIST_ID);
    const planning = await retenirPlanning(page);
    await signInAs(page, MUSICIEN, docs, "/musiciens");
    await attendreLecteur(page);
    await attendreCompteur(page, /^1 \/ \d+$/);
    await page.waitForTimeout(1500); // première mise en page posée, planning toujours en route
    expect(await page.evaluate(() => localStorage.getItem("disposition"))).toBe("sections");
    await page.keyboard.press("ArrowRight");
    await attendreCompteur(page, /^2 \/ \d+$/);
    planning.lacher();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("disposition")), { timeout: 15_000 }).toBe("classique");
    await page.waitForTimeout(1500);
    expect(await lireCompteur(page)).toMatch(/^2 \/ \d+$/);
  });

  // Flou d'iOS au retour de « Ouvrir GCC » (iPad, relevé au simulateur le 18/12/2026) : seul un rechargement l'ôte.
  test("iPad, app installée : au retour d'une fenêtre ouverte par-dessus l'app, le lecteur se recharge sur son chant, pas sur le premier", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "standalone", { value: true });
      Object.defineProperty(window.screen, "width", { get: () => 1032 });
      Object.defineProperty(window.screen, "height", { get: () => 1376 });
    });
    await signInAs(page, MUSICIEN, docs, `/musiciens/setlists/${SETLIST_ID}?chant=2`);
    await attendreLecteur(page);
    // L'adresse a perdu « ?chant=2 » à l'entrée : un simple rechargement rouvrirait le premier chant.
    await expect(page).toHaveURL(new RegExp(`/musiciens/setlists/${SETLIST_ID}/?$`));
    const depart = await lireCompteur(page);
    expect(Number(depart.split(" / ")[0])).toBeGreaterThan(1);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("musiciens-dernier") ?? "null"))).toEqual({ setlistId: SETLIST_ID, chant: 2 });
    await page.evaluate(() => { (window as unknown as { marque?: number }).marque = 1; });
    const rechargee = page.waitForEvent("load");
    await page.evaluate(() => { window.dispatchEvent(new Event("pagehide")); window.dispatchEvent(new Event("pageshow")); }).catch(() => { /* la page se recharge sous l'appel */ });
    await rechargee;
    await attendreLecteur(page);
    expect(await page.evaluate(() => (window as unknown as { marque?: number }).marque ?? 0)).toBe(0);
    expect(await lireCompteur(page)).toBe(depart);
  });
});

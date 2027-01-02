import { readFileSync } from "node:fs";
import vm from "node:vm";
import { expect, test, type Page } from "@playwright/test";
import { systemesCoherents, urlsJianpuAGarder } from "../src/lib/jianpu/images";

// 16/09/2026 : en local, le service worker servait les fichiers de Next
// (`/_next/static/…`) depuis son cache. En production ces fichiers portent un
// nom hashé, donc c'est sans risque ; en développement leur nom ne change pas,
// et le navigateur affichait l'ancien code après chaque modification — la page
// arrivait à jour, le JavaScript non.

/** Attend que le service worker contrôle la page, puis recharge pour qu'il intercepte. */
async function serviceWorkerActif(page: Page): Promise<boolean> {
  const prêt = await page
    .waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  return prêt;
}

const urlsEnCache = (page: Page) =>
  page.evaluate(async () => {
    const urls: string[] = [];
    for (const nom of await caches.keys()) {
      const cache = await caches.open(nom);
      for (const requête of await cache.keys()) urls.push(requête.url);
    }
    return urls;
  });

test("service worker : en local, les fichiers de développement ne sont jamais mis en cache", async ({ page }) => {
  await page.goto("/songs");
  await page.getByRole("searchbox").waitFor();
  test.skip(!(await serviceWorkerActif(page)), "service worker non enregistré par ce navigateur");

  await page.reload();
  await page.getByRole("searchbox").waitFor();
  await page.waitForTimeout(500);

  const statiques = (await urlsEnCache(page)).filter((u) => u.includes("/_next/static/"));
  expect(statiques, "aucun fichier de Next en cache sur le serveur local").toEqual([]);
});

// ─── Dimanche hors ligne (audit du 24/10/2026, D2 et D3, constats P3) ──────────
// Le hors-ligne réel (service worker actif, réseau coupé) se mesure avec le banc
// scripts/rude-epreuve ; ici, ce qui se teste sans lui.

test("hors-ligne.html : la page de repli se charge, avec ses deux messages", async ({ page }) => {
  await page.goto("/hors-ligne.html");
  await expect(page.getByText("Pas de réseau. Cette page n'a pas encore été ouverte sur cet appareil.")).toBeVisible();
  await expect(page.getByText("无网络。此页面尚未在此设备上打开过。")).toBeVisible();
  await expect(page.getByRole("link", { name: /Réessayer/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Les chants/ })).toHaveAttribute("href", "/songs/");
  // compte-16 : ni « — » ni « · » visibles, le français d'abord et en encre.
  const texte = await page.locator("body").innerText();
  expect(texte).not.toMatch(/[—·]/);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("fr");
  expect(await page.evaluate(() => document.title)).toBe("Pas de réseau, 无网络");
  expect(await page.locator("main > p").first().getAttribute("id")).toBe("fr");
});

test("hors-ligne.html : fonds du site et boutons de 44 px, en clair et en sombre (compte-16)", async ({ page }) => {
  for (const [scheme, fond] of [["light", "rgb(255, 255, 255)"], ["dark", "rgb(0, 0, 0)"]] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/hors-ligne.html");
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), scheme).toBe(fond);
    for (const lien of await page.locator("nav a").all()) {
      expect(Math.round((await lien.boundingBox())!.height), scheme).toBe(44);
    }
  }
});

test("hors-ligne.html : l'interface en 中文 met le chinois d'abord (compte-17)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await page.goto("/hors-ligne.html");
  expect(await page.locator("main > p").first().getAttribute("id")).toBe("zh");
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("zh-CN");
  expect(await page.evaluate(() => document.title)).toBe("无网络，Pas de réseau");
  await expect(page.locator("#reessayer span").first()).toHaveText("重试");
  await expect(page.locator("#reessayer span").last()).toHaveText("Réessayer");
  await expect(page.locator("#chants span").first()).toHaveText("诗歌");
});

test("hors-ligne.html : sans langue enregistrée, le français d'abord (compte-17)", async ({ page }) => {
  await page.goto("/hors-ligne.html");
  await expect(page.locator("#reessayer span").first()).toHaveText("Réessayer");
  await expect(page.locator("#chants span").first()).toHaveText("Les chants");
});

test("hors-ligne.html : stockage bloqué, la page s'affiche (compte-17)", async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("stockage bloqué"); }; });
  await page.goto("/hors-ligne.html");
  await expect(page.getByRole("link", { name: /Réessayer|重试/ })).toBeVisible();
});

test("sw.js : il se parse, et le test d'hôte local reconnaît les adresses privées", async ({ request }) => {
  const texte = await (await request.get("/sw.js")).text();
  const faux = { location: { hostname: "gcc.example.org" }, addEventListener: () => {} };
  const estHoteLocal = new Function("self", `${texte}\nreturn estHoteLocal;`)(faux) as (h: string) => boolean;
  for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "172.16.0.1", "172.20.10.2", "172.31.255.1", "192.168.1.2", "[::1]", "::1", "poste.local"]) {
    expect(estHoteLocal(h), h).toBe(true);
  }
  // 127.0.0.2 : hôte volontairement « non local » du banc scripts/rude-epreuve.
  for (const h of ["127.0.0.2", "172.15.0.1", "172.32.0.1", "192.169.1.1", "192.168.evil.example", "gcc-louange.vercel.app"]) {
    expect(estHoteLocal(h), h).toBe(false);
  }
});

test("sw.js : le cache est v10 ; la page hors ligne, le logo et les fiches des deux apps sont précachés", async ({ request }) => {
  const texte = await (await request.get("/sw.js")).text();
  expect(texte).toContain('const CACHE = "gcc-louange-v10"');
  expect(texte).toMatch(/PRECACHE = \[[^\]]*"\/hors-ligne\.html"|HORS_LIGNE[,\]]/);
  expect(texte).toMatch(/PRECACHE = \[[^\]]*"\/logo\.png"/);
  expect(texte).toMatch(/PRECACHE = \[[^\]]*\.\.\.FICHES\]/);
});

// ─── A3 bis : sw.js exécuté comme en ligne, avec un cache et un réseau simulés ───
// Le service worker ne met rien en cache sur un serveur local : on le fait tourner dans `vm` avec un faux `self`,
// de faux `caches` qui gardent l'ordre d'insertion des clés (comme Cache Storage : le test « Cache Storage garde
// l'ordre » plus bas le vérifie sur le vrai navigateur) et un faux `fetch`.

const ORIGINE = "https://louange.example.org";
type Rep = { ok: boolean; status: number; headers: { get: (k: string) => string | null }; clone(): Rep; text(): Promise<string>; id?: string; redirected?: boolean };
const rep = (id: string, type = "application/octet-stream", corps = "", status = 200): Rep => ({
  ok: status < 400, status, id, headers: { get: (k) => (k.toLowerCase() === "content-type" ? type : null) },
  clone() { return this; }, text: async () => corps,
});

function monterSw(reseau: (url: string) => Rep | null | Promise<Rep | null>, pageActuelle = "/ailleurs/") {
  /** url (sans l'origine) → réponse, dans l'ordre d'insertion. */
  const magasin = new Map<string, Rep>();
  const normal = (r: string | { url: string }, ignoreSearch = false) => {
    const u = new URL(typeof r === "string" ? r : r.url, ORIGINE);
    return ignoreSearch ? u.origin + u.pathname : u.href;
  };
  const cle = (r: string | { url: string }) => normal(r);
  const trouver = (r: string | { url: string }, o?: { ignoreSearch?: boolean }) => {
    for (const [k, v] of magasin) if (normal(k, o?.ignoreSearch) === normal(r, o?.ignoreSearch)) return v;
    return undefined;
  };
  const cache = {
    match: async (r: string | { url: string }, o?: { ignoreSearch?: boolean }) => trouver(r, o),
    // Comme la spécification : une entrée de même clé est retirée, la nouvelle va en fin d'ordre.
    put: async (r: string | { url: string }, v: Rep) => { magasin.delete(cle(r)); magasin.set(cle(r), v); },
    add: async () => {},
    delete: async (r: string | { url: string }) => magasin.delete(cle(r)),
    keys: async () => [...magasin.keys()].map((url) => ({ url })),
  };
  const gestionnaires: Record<string, (e: unknown) => void> = {};
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      location: { hostname: "louange.example.org", origin: ORIGINE },
      addEventListener: (t: string, f: (e: unknown) => void) => { gestionnaires[t] = f; },
      skipWaiting: () => {},
      clients: { get: async () => ({ url: ORIGINE + pageActuelle }), claim: async () => {} },
    },
    caches: { open: async () => cache, match: cache.match, keys: async () => [], delete: async () => true },
    fetch: async (r: string | { url: string }) => {
      const res = await reseau(normal(r).slice(ORIGINE.length));
      if (!res) throw new TypeError("réseau coupé");
      return res;
    },
    // La course de 3 s dure ici 60 ms.
    URL, clearTimeout, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms / 50),
    Response: class { static error() { return rep("erreur", "", "", 599); } status: number; constructor(_corps: unknown, init?: { status?: number }) { this.status = init?.status ?? 200; } },
  });
  const attendre = async (attentes: Promise<unknown>[]) => {
    await Promise.all(attentes);
    await new Promise((r) => setTimeout(r, 0));
  };
  return {
    magasin,
    chemins: () => [...magasin.keys()].map((k) => k.slice(ORIGINE.length)),
    cache,
    async requete(chemin: string, mode: string = "no-cors", enTetes: Record<string, string> = {}) {
      let reponse: Promise<Rep> | undefined;
      const attentes: Promise<unknown>[] = [];
      gestionnaires.fetch({
        clientId: "c1",
        request: { method: "GET", url: ORIGINE + chemin, mode, referrer: enTetes.Referer ?? "", headers: new Headers(enTetes) },
        respondWith: (p: Promise<Rep>) => { reponse = p; },
        waitUntil: (p: Promise<unknown>) => { attentes.push(p); },
      });
      const res = await reponse;
      await attendre(attentes);
      return res;
    },
    /** La réponse seule, sans attendre le travail de fond. */
    async reponse(chemin: string, mode: string, enTetes: Record<string, string> = {}) {
      let reponse: Promise<Rep> | undefined;
      gestionnaires.fetch({
        clientId: "c1", waitUntil: () => {}, respondWith: (p: Promise<Rep>) => { reponse = p; },
        request: { method: "GET", url: ORIGINE + chemin, mode, referrer: enTetes.Referer ?? "", headers: new Headers(enTetes) },
      });
      return reponse;
    },
    async installer() {
      const attentes: Promise<unknown>[] = [];
      gestionnaires.install({ waitUntil: (p: Promise<unknown>) => { attentes.push(p); } });
      await attendre(attentes);
    },
    async activer() {
      const attentes: Promise<unknown>[] = [];
      gestionnaires.activate({ waitUntil: (p: Promise<unknown>) => { attentes.push(p); } });
      await attendre(attentes);
    },
    async pageOuverte(chemin: string) {
      const attentes: Promise<unknown>[] = [];
      gestionnaires.message({ data: { type: "page-ouverte", chemin }, waitUntil: (p: Promise<unknown>) => { attentes.push(p); } });
      await attendre(attentes);
    },
    async precache(urls: string[]) {
      const attentes: Promise<unknown>[] = [];
      const comptes: { faits: number; echecs: number; total: number }[] = [];
      gestionnaires.message({ data: { type: "precache", urls }, ports: [{ postMessage: (m: (typeof comptes)[number]) => comptes.push(m) }], waitUntil: (p: Promise<unknown>) => { attentes.push(p); } });
      await attendre(attentes);
      return { ...comptes.at(-1)! };
    },
  };
}

test("sw.js, precache : la page d'une setlist, la liste et les scans sont gardés, avec les fichiers de la page ; `..` refusé", async () => {
  const scan = `/jianpu/${encodeURIComponent("一生爱你-p1.webp")}`;
  const sw = monterSw((chemin) => {
    if (chemin === "/setlists/s1/" || chemin === "/setlists/") {
      return rep(chemin, "text/html; charset=utf-8", '<script src="/_next/static/chunks/page-aaa.js"></script><link href="/_next/static/css/b.css">');
    }
    return rep(chemin);
  });
  await sw.precache([
    "/setlists/s1/", "/setlists/", "/jianpu/index.json", "/jianpu/chords.json", "/jianpu/cadrage.json", scan,
    "/setlists/../admin/", "/jianpu/../secret", "/admin/", "/_next/static/x.js",
  ]);
  expect(sw.chemins()).toEqual([
    "/_next/static/chunks/page-aaa.js", "/_next/static/css/b.css", "/setlists/s1/",
    "/setlists/",
    "/jianpu/index.json", "/jianpu/chords.json", "/jianpu/cadrage.json", scan,
  ]);
});

// Audit du 30/12, lot 6, n° 414 : la liste des chants, gardée à l'installation sans ses fichiers, disait « Une erreur est
// survenue » hors ligne.
test("sw.js, installation : la liste des chants est gardée avec ses fichiers", async () => {
  const sw = monterSw((chemin) => (chemin === "/songs/" ? rep(chemin, "text/html", '<script src="/_next/static/chunks/chants.js"></script>') : rep(chemin)));
  await sw.installer();
  for (const c of ["/songs/", "/_next/static/chunks/chants.js", "/songs-index.json", "/logo.png", "/hors-ligne.html"]) expect(sw.chemins(), c).toContain(c);
});

// Simulateur du 31/12/2026 : l'app lancée une seule fois avec réseau, puis sans, disait « pas encore été ouverte ».
test("sw.js, premier lancement : l'Accueil et la page déjà ouverte sont gardés avec leurs fichiers", async () => {
  let coupe = false;
  const page = (chemin: string) => rep(chemin, "text/html", `<script src="/_next/static/chunks/${chemin.split("/")[1]}.js"></script>`);
  const sw = monterSw((chemin) => (coupe ? null : /\/$/.test(chemin) ? page(chemin) : rep(chemin)));
  await sw.installer();
  await sw.activer();
  expect(sw.chemins(), "l'activation n'attend pas le réseau").not.toContain("/planning/");
  await sw.pageOuverte("//ailleurs.example/");
  await sw.pageOuverte("/planning/");
  expect(sw.chemins().join()).not.toContain("ailleurs");
  for (const c of ["/accueil/", "/_next/static/chunks/accueil.js", "/planning/", "/_next/static/chunks/planning.js"]) expect(sw.chemins(), c).toContain(c);
  coupe = true;
  expect((await sw.requete("/accueil/", "navigate"))?.id).toBe("/accueil/");
  expect((await sw.requete("/planning/", "navigate"))?.id).toBe("/planning/");
});

test("sw.js, installation : une page atteinte par une redirection n'est pas gardée (l'Accueil sur l'hôte de GCC Louange)", async () => {
  const sw = monterSw((chemin) => (chemin === "/accueil/" ? { ...rep(chemin, "text/html"), redirected: true } : rep(chemin)));
  await sw.installer();
  expect(sw.chemins()).not.toContain("/accueil/");
  expect(sw.chemins()).toContain("/songs/");
});

// Relecture du 12/12 : Outils › Hors-ligne de l'app Musiciens demandait ses pages (`/musiciens/…`), que le service
// worker écartait : hors ligne, l'app n'avait aucune page.
test("sw.js, precache : les pages de l'app Musiciens (accueil et setlist) sont gardées avec leurs fichiers, et relues à chaque demande", async () => {
  let version = "aaa";
  const sw = monterSw((chemin) => (chemin.startsWith("/musiciens/")
    ? rep(`${chemin}@${version}`, "text/html; charset=utf-8", `<script src="/_next/static/chunks/app-${version}.js"></script>`)
    : rep(chemin)));
  await sw.precache(["/musiciens/setlists/s1/", "/musiciens/", "/musiciens/../admin/"]);
  expect(sw.chemins()).toEqual(["/_next/static/chunks/app-aaa.js", "/musiciens/setlists/s1/", "/musiciens/"]);
  // Nouveau déploiement : la page est relue, ses nouveaux fichiers gardés.
  version = "bbb";
  await sw.precache(["/musiciens/"]);
  expect(sw.magasin.get(`${ORIGINE}/musiciens/`)?.id).toBe("/musiciens/@bbb");
  expect(sw.chemins()).toContain("/_next/static/chunks/app-bbb.js");
  // Hors ligne, la navigation reçoit la copie.
  const horsLigne = monterSw(() => null);
  for (const [k, v] of sw.magasin) horsLigne.magasin.set(k, v);
  expect((await horsLigne.requete("/musiciens/setlists/s1/?chant=2", "navigate"))?.id).toBe("/musiciens/setlists/s1/@aaa");
});

test("sw.js, precache : les scans respectent le plafond de /jianpu/", async () => {
  const sw = monterSw((chemin) => rep(chemin));
  for (let i = 0; i < 250; i++) await sw.cache.put(`/jianpu/vieux-${i}.webp`, rep("v"));
  await sw.precache(["/jianpu/neuf-a.webp", "/jianpu/neuf-b.webp"]);
  const jianpu = sw.chemins().filter((c) => c.startsWith("/jianpu/"));
  expect(jianpu).toHaveLength(250);
  expect(jianpu.slice(-2)).toEqual(["/jianpu/neuf-a.webp", "/jianpu/neuf-b.webp"]);
  expect(jianpu).not.toContain("/jianpu/vieux-0.webp");
});

test("sw.js, precache : les JSON de /jianpu/ (index, systemes, sections, marges) sont hors du plafond des 250 entrées", async () => {
  const sw = monterSw((chemin) => rep(chemin));
  const jsons = ["index", "chords", "cadrage", "systemes", "sections", "marges"].map((n) => `/jianpu/${n}.json`);
  await sw.precache(jsons);
  // Beaucoup plus de scans que le plafond : les JSON ne partent jamais, les scans les plus anciens oui.
  for (let i = 0; i < 300; i++) await sw.precache([`/jianpu/s-${i}.webp`]);
  const jianpu = sw.chemins().filter((c) => c.startsWith("/jianpu/"));
  for (const j of jsons) expect(jianpu, j).toContain(j);
  const scans = jianpu.filter((c) => c.endsWith(".webp"));
  expect(scans).toHaveLength(250);
  expect(scans).not.toContain("/jianpu/s-0.webp");
  expect(scans).toContain("/jianpu/s-299.webp");
});

test("sw.js : les paroles, lues une fois, se cherchent hors ligne ; elles ne se gardent pas à l'installation", async () => {
  let coupe = false;
  const sw = monterSw((c) => (coupe ? null : rep(c, "application/json")));
  await sw.installer();
  expect(sw.chemins()).not.toContain("/paroles-index.json");
  await sw.requete("/paroles-index.json");
  coupe = true;
  expect((await sw.requete("/paroles-index.json"))?.id).toBe("/paroles-index.json");
});

// Simulateur du 02/01/2027 : sur un réseau muet, Safari attendait la fiche de l'app, que le service worker demandait au réseau.
test("sw.js, réseau muet : les fiches des deux apps viennent de l'appareil ; sans copie, 3 s au plus", async () => {
  const fiches = ["/manifest.webmanifest", "/musiciens/manifest.webmanifest"];
  let muet = false;
  const sw = monterSw((c) => (muet ? new Promise<null>(() => {}) : rep(c, "application/manifest+json")));
  await sw.installer();
  muet = true;
  for (const f of fiches) expect((await sw.reponse(f, "cors"))?.id, f).toBe(f);
  const vide = monterSw(() => new Promise<null>(() => {}));
  expect((await vide.reponse(fiches[1], "cors"))?.id).toBe("erreur");
});

// Même essai : GCC Louange relancée ouvre son accueil, puis va à la dernière setlist ; les 3 s ne se comptent qu'une fois.
test("sw.js, réseau muet : l'accueil a attendu, le lien qui suit n'attend pas ; le réseau revenu, tout redevient normal", async () => {
  let muet = true;
  const sw = monterSw((c) => (muet ? new Promise<null>(() => {}) : rep(`${c}@frais`)));
  for (const c of ["/musiciens/", "/musiciens/setlists/s1/", "/setlists/"]) await sw.cache.put(ORIGINE + c, rep(c, "text/html"));
  const duree = async (f: () => Promise<unknown>) => { const t = Date.now(); await f(); return Date.now() - t; };
  expect(await duree(() => sw.reponse("/musiciens/", "navigate"))).toBeGreaterThanOrEqual(50);
  expect(await duree(async () => expect((await sw.reponse("/musiciens/setlists/s1/?_rsc=a", "cors", { RSC: "1" }))?.status).toBe(599))).toBeLessThan(40);
  expect((await sw.reponse("/musiciens/setlists/s1/", "navigate"))?.id).toBe("/musiciens/setlists/s1/");
  muet = false;
  expect((await sw.reponse("/musiciens/", "navigate"))?.id).toBe("/musiciens/@frais");
  // Une réponse est revenue : un lien touché a de nouveau ses 3 s.
  muet = true;
  expect(await duree(() => sw.reponse("/setlists/?_rsc=b", "cors", { RSC: "1" }))).toBeGreaterThanOrEqual(50);
});

test("urlsJianpuAGarder : les manifestes systemes, sections et marges sont gardés avec les scans", () => {
  const urls = urlsJianpuAGarder({ chant: { source: "x", pages: [{ file: "a.webp", w: 1, h: 1 }] } }, ["chant"]);
  for (const n of ["index", "chords", "cadrage", "systemes", "sections", "marges"]) expect(urls).toContain(`/jianpu/${n}.json`);
  expect(urls).toContain("/jianpu/a.webp");
});

test("systemesCoherents : un chant dont une page n'a pas les mêmes w/h que index.json retombe sur le repli (non certifié)", () => {
  const manifeste = {
    a: { source: "x", pages: [{ file: "a-p1.webp", w: 1600, h: 2000 }] },
    b: { source: "x", pages: [{ file: "b-p1.webp", w: 1600, h: 2000 }, { file: "b-p2.webp", w: 1600, h: 2000 }] },
    c: { source: "x", pages: [{ file: "c-p1.webp", w: 1600, h: 2000 }] },
  };
  const page = (file: string, w: number, h: number) => ({ file, w, h, lignes: [] });
  const out = systemesCoherents({
    a: { pages: [page("a-p1.webp", 1600, 2000)] },
    b: { pages: [page("b-p1.webp", 1600, 2000), page("b-p2.webp", 1600, 2100)] },
    c: { pages: [page("c-p1.webp", 1601, 2000)] },
    absent: { pages: [page("z.webp", 1, 1)] },
  }, manifeste);
  expect(Object.keys(out)).toEqual(["a"]);
});

test("sw.js, adresses sans barre finale : la copie avec barre est servie hors ligne, paramètres gardés", async () => {
  const sw = monterSw(() => null);
  await sw.cache.put("/planning/", rep("planning"));
  await sw.cache.put("/mes-services/", rep("services"));
  await sw.cache.put("/sw.js", rep("fichier"));
  expect((await sw.requete("/planning", "navigate"))?.id).toBe("planning");
  expect((await sw.requete("/mes-services?x=1", "navigate"))?.id).toBe("services");
  // Une adresse à extension n'est pas cherchée avec une barre ; une page jamais gardée → page hors ligne (503 ici : elle n'est pas en cache).
  expect((await sw.requete("/sw.js.map", "navigate"))?.status).toBe(503);
  expect((await sw.requete("/jamais-ouverte", "navigate"))?.status).toBe(503);
});

test("sw.js, LRU : une entrée relue passe en fin d'ordre et survit au plafond de 300", async () => {
  const sw = monterSw((chemin) => rep(chemin));
  for (let i = 0; i < 300; i++) await sw.cache.put(`/_next/static/chunks/c${i}.js`, rep(`c${i}`));
  // c0 est la plus ancienne ; on la relit (cache-first) : elle passe en fin d'ordre, sans réseau.
  await sw.requete("/_next/static/chunks/c0.js");
  expect(sw.chemins().at(-1)).toBe("/_next/static/chunks/c0.js");
  expect(sw.chemins()[0]).toBe("/_next/static/chunks/c1.js");
  // Une entrée neuve dépasse le plafond : la plus ancienne (c1) part, pas c0.
  await sw.requete("/_next/static/chunks/neuf.js");
  const static_ = sw.chemins().filter((c) => c.startsWith("/_next/static/"));
  expect(static_).toHaveLength(300);
  expect(static_).toContain("/_next/static/chunks/c0.js");
  expect(static_).not.toContain("/_next/static/chunks/c1.js");
  expect(static_.at(-1)).toBe("/_next/static/chunks/neuf.js");
});

test("sw.js, LRU : un scan relu sans réseau, près du plafond, passe en fin d'ordre", async () => {
  const sw = monterSw(() => null);
  for (let i = 0; i < 200; i++) await sw.cache.put(`/jianpu/s${i}.webp`, rep(`s${i}`));
  expect((await sw.requete("/jianpu/s0.webp"))?.id).toBe("s0");
  expect(sw.chemins().at(-1)).toBe("/jianpu/s0.webp");
});

// ─── Audit du 30/12/2026, lot 5 ─────────────────────────────────────────────

test("sw.js, LRU : loin du plafond, un fichier servi n'est pas réécrit ; près du plafond, une seule fois (n° 194)", async () => {
  const compter = (sw: ReturnType<typeof monterSw>) => {
    let n = 0;
    const put = sw.cache.put;
    sw.cache.put = async (r, v) => { n++; await put(r, v); };
    return () => n;
  };
  const loin = monterSw(() => null);
  for (let i = 0; i < 40; i++) await loin.cache.put(`/_next/static/chunks/c${i}.js`, rep(`c${i}`));
  const ecrits = compter(loin);
  for (let i = 0; i < 40; i++) expect((await loin.requete(`/_next/static/chunks/c${i}.js`))?.id).toBe(`c${i}`);
  expect(ecrits()).toBe(0);
  const pres = monterSw(() => null);
  for (let i = 0; i < 280; i++) await pres.cache.put(`/_next/static/chunks/c${i}.js`, rep(`c${i}`));
  const remontes = compter(pres);
  for (let k = 0; k < 3; k++) await pres.requete("/_next/static/chunks/c5.js");
  expect(remontes()).toBe(1);
});

test("sw.js, lien touché dans l'app : réseau muet et copie sur l'appareil, il échoue vite et la copie est servie (n° 54)", async () => {
  const RSC = { RSC: "1" };
  const muet = () => new Promise<null>(() => {});
  const sw = monterSw(muet);
  await sw.cache.put("/setlists/s1/", rep("copie", "text/html"));
  expect((await sw.requete("/setlists/s1/?_rsc=abc", "cors", RSC))?.id).toBe("erreur");
  // La navigation complète que Next fait alors : la copie. `waitUntil` attend le réseau, ici muet : on ne lit que la réponse.
  const debut = Date.now();
  expect((await Promise.race([sw.reponse("/setlists/s1/", "navigate"), new Promise<undefined>((f) => setTimeout(f, 1000))]))?.id).toBe("copie");
  expect(Date.now() - debut, "sans refaire la course de 3 s").toBeLessThan(50);
  // Sans copie : le réseau garde tout son temps. Un préchargement de lien et la page où l'on est aussi.
  const attend = async (s: ReturnType<typeof monterSw>, chemin: string, enTetes: Record<string, string>) =>
    Promise.race([s.reponse(chemin, "cors", enTetes).then(() => "répond"), new Promise((f) => setTimeout(() => f("attend"), 200))]);
  expect(await attend(sw, "/setlists/jamais/?_rsc=a", RSC)).toBe("attend");
  expect(await attend(sw, "/setlists/s1/?_rsc=a", { ...RSC, "Next-Router-Prefetch": "1" })).toBe("attend");
  const ici = monterSw(muet, "/setlists/s1/");
  await ici.cache.put("/setlists/s1/", rep("copie", "text/html"));
  expect(await attend(ici, "/setlists/s1/?chant=2&_rsc=a", RSC)).toBe("attend");
  // iPhone : le client garde l'adresse du lancement ; la page courante est celle du `referrer`.
  expect(await attend(ici, "/setlists/s1/?_rsc=a", { ...RSC, Referer: `${ORIGINE}/songs/` })).toBe("répond");
  expect(await attend(sw, "/setlists/s1/?_rsc=a", { ...RSC, Referer: `${ORIGINE}/setlists/s1/` })).toBe("attend");
});

test("sw.js, lien touché dans l'app : le réseau qui répond passe tel quel (n° 54)", async () => {
  const sw = monterSw((c) => rep(c, "text/x-component"));
  await sw.cache.put("/setlists/s1/", rep("copie", "text/html"));
  expect((await sw.requete("/setlists/s1/?_rsc=abc", "cors", { RSC: "1" }))?.id).toBe("/setlists/s1/?_rsc=abc");
  expect(sw.chemins()).toEqual(["/setlists/s1/"]);
});

const pageAvec = (version: string) => rep(`page@${version}`, "text/html; charset=utf-8", `<script src="/_next/static/chunks/${version}.js"></script>`);

test("sw.js, precache : une page sans tous ses fichiers n'est pas gardée ; l'ancienne copie reste (n° 142)", async () => {
  let version = "v1";
  let coupe = true;
  const sw = monterSw((c) => (c.startsWith("/_next/") ? (coupe ? null : rep(c)) : pageAvec(version)));
  expect(await sw.precache(["/songs/un/", "/setlists/s1/"])).toEqual({ faits: 0, echecs: 2, total: 2 });
  expect(sw.chemins()).toEqual([]);
  coupe = false;
  expect(await sw.precache(["/songs/un/", "/setlists/s1/"])).toEqual({ faits: 2, echecs: 0, total: 2 });
  // Déploiement puis coupure : la copie qui marchait n'est pas remplacée.
  version = "v2";
  coupe = true;
  expect((await sw.precache(["/setlists/s1/"])).echecs).toBe(1);
  expect(sw.magasin.get(`${ORIGINE}/setlists/s1/`)?.id).toBe("page@v1");
});

test("sw.js, precache : une page gardée à qui il manque un fichier est complétée (n° 142)", async () => {
  const sw = monterSw((c) => (c.startsWith("/_next/") ? rep(c) : null));
  await sw.cache.put("/songs/un/", pageAvec("v1"));
  await sw.precache(["/songs/un/"]);
  expect(sw.chemins()).toContain("/_next/static/chunks/v1.js");
});

test("sw.js, precache : un chant et les JSON 简谱 déjà gardés sont relus, pas les images ; réseau coupé, la copie reste (n° 56)", async () => {
  const demandes: string[] = [];
  let coupe = false;
  const sw = monterSw((c) => { demandes.push(c); return coupe ? null : rep(`${c}@neuf`); });
  const urls = ["/api/song/un", "/jianpu/chords.json", "/jianpu/un-p1.webp"];
  for (const u of urls) await sw.cache.put(u, rep("vieux"));
  coupe = true;
  expect(await sw.precache(urls)).toEqual({ faits: 1, echecs: 2, total: 3 });
  expect(sw.magasin.get(`${ORIGINE}/api/song/un`)?.id).toBe("vieux");
  coupe = false;
  expect(await sw.precache(urls)).toEqual({ faits: 3, echecs: 0, total: 3 });
  expect(sw.magasin.get(`${ORIGINE}/api/song/un`)?.id).toBe("/api/song/un@neuf");
  expect(sw.magasin.get(`${ORIGINE}/jianpu/un-p1.webp`)?.id).toBe("vieux");
  // Redemandés aussitôt (toutes les 3 s par la page des setlists) : pas relus.
  const avant = demandes.length;
  await sw.precache(urls);
  expect(demandes.length).toBe(avant);
});

test("sw.js, precache : ce qui manque passe avant ce qui se relit, et une adresse refusée compte comme un échec", async () => {
  const demandes: string[] = [];
  const sw = monterSw((c) => { demandes.push(c); return rep(c); });
  await sw.cache.put("/api/song/un", rep("vieux"));
  expect(await sw.precache(["/api/song/un", "/api/song/deux", "/admin/"])).toEqual({ faits: 2, echecs: 1, total: 3 });
  expect(demandes).toEqual(["/api/song/deux", "/api/song/un"]);
});

test("Cache Storage : delete puis put remet l'entrée en fin d'ordre des clés (base du LRU)", async ({ page }) => {
  await page.goto("/hors-ligne.html");
  const ordre = await page.evaluate(async () => {
    const nom = "test-ordre-lru";
    await caches.delete(nom);
    const c = await caches.open(nom);
    for (const k of ["/a", "/b", "/c"]) await c.put(k, new Response(k));
    const avant = (await c.keys()).map((r) => new URL(r.url).pathname);
    const copie = (await c.match("/a"))!.clone();
    await c.delete("/a");
    await c.put("/a", copie);
    const apres = (await c.keys()).map((r) => new URL(r.url).pathname);
    await caches.delete(nom);
    return { avant, apres };
  });
  expect(ordre.avant).toEqual(["/a", "/b", "/c"]);
  expect(ordre.apres).toEqual(["/b", "/c", "/a"]);
});

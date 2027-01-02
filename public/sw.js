// Service Worker — GCC Louange
//
// Trois rôles :
//  1. Notifications Web Push (indispensable sur PWA iOS/Android).
//  2. Cache hors-ligne — réintroduit après avoir été retiré (il provoquait
//     l'affichage de déploiements périmés). La stratégie est choisie pour NE
//     PLUS reproduire ce bug :
//       • les documents HTML sont servis en NETWORK-FIRST, avec une course de
//         3 s : en ligne et réseau correct, la page vient du réseau (dernier
//         déploiement) ; réseau qui traîne (ou 5xx, ou hors ligne), la copie
//         en cache est servie au bout de 3 s et mise à jour en arrière-plan ;
//       • les assets Next.js (/_next/static) sont content-hashés donc
//         immuables → cache-first sans risque de péremption ;
//       • le contenu quasi-figé (polices, index des chants, API chant,
//         scans 简谱 et leurs manifestes) est servi en stale-while-revalidate :
//         instantané, rafraîchi en fond ;
//       • tout le reste (Firestore REST, CSV planning, push) n'est jamais mis
//         en cache.
//   Le nom de cache est versionné, mais RIEN ne le change tout seul au
//   déploiement : il faut changer CACHE à la main quand les stratégies ou le
//   contenu mis en cache changent (l'ancien cache est alors purgé à l'activation).
//   En DÉVELOPPEMENT (serveur local), rien n'est mis en cache : les fichiers
//   de Next n'y portent pas de nom hashé, et les servir depuis le cache
//   affichait l'ancien code après chaque modification (16/09/2026).
//  3. Dimanche hors ligne (audit du 24/10/2026, D2 et D3) : une page jamais
//     ouverte sur l'appareil, hors ligne, affiche /hors-ligne.html (jamais une
//     autre page à sa place) ; la page d'une setlist demande, en ligne, de garder
//     sa propre adresse, la liste, les pages et le contenu de ses chants et leurs
//     scans 简谱 (message « precache ») ; une page en cache est servie après 3 s si
//     le réseau ne répond pas, ou s'il répond 5xx ; une adresse sans barre finale
//     (/planning) se retrouve avec sa barre (/planning/) ; les plafonds suivent un
//     LRU : une entrée relue passe en fin d'ordre (delete + put, sans réseau), seulement près du plafond.
//  4. Audit du 30/12/2026 (docs/spec-corrections-audit-lot-5.md) : toucher un lien dans l'app est une requête RSC,
//     pas une navigation ; si une copie de la page existe, elle a 3 s elle aussi, puis échoue, et Next refait une
//     navigation complète que la copie sert. Une page n'est gardée que si tous ses fichiers le sont. Les chants
//     gardés sont relus à la demande suivante. Le précache rend compte à qui le lui demande.
//  5. Simulateur du 31/12/2026 (docs/spec-corrections-simulateur-31-12.md) : au tout premier lancement, la page se charge
//     avant que le service worker la contrôle, et n'était donc pas gardée. L'Accueil l'est à l'installation, et la page
//     ouverte à la prise en charge, sur son message `page-ouverte` (un changement de version du cache l'effaçait aussi).
//  6. Simulateur du 02/01/2027 (docs/spec-corrections-verification-finale.md, § 5) : les fiches des deux apps (manifestes)
//     se servent depuis l'appareil. Sur un réseau muet, Safari tenait la page pour « en chargement » tant que la sienne
//     n'avait pas répondu.

const CACHE = "gcc-louange-v10";

/** Nombre maximal d'entrées gardées pour /_next/static et pour /jianpu/ (les plus anciennes partent d'abord). */
const PLAFOND_STATIC = 300;
const PLAFOND_JIANPU = 250;

/** Attente du réseau avant de servir la copie d'une page (D3). */
const COURSE_MS = 3000;

/** Serveur de développement : localhost, ::1, une adresse IPv4 privée (10.*, 172.16–31.*, 192.168.*) ou *.local.
 *  127.0.0.2 n'en est PAS : le banc scripts/rude-epreuve s'en sert volontairement comme hôte « non local »,
 *  pour voir le service worker travailler sur la machine de développement. */
function estHoteLocal(hote) {
  if (hote === "localhost" || hote === "127.0.0.1" || hote === "::1" || hote === "[::1]" || hote.endsWith(".local")) {
    return true;
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hote);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

const LOCAL = estHoteLocal(self.location.hostname);

// Ressources du shell préchargées à l'installation (best-effort, une par une).
const HORS_LIGNE = "/hors-ligne.html";
/** Les fiches des deux apps : celle du site, celle de GCC Louange. */
const FICHES = ["/manifest.webmanifest", "/musiciens/manifest.webmanifest"];
const PRECACHE = ["/accueil/", "/songs/", "/songs-index.json", "/logo.png", HORS_LIGNE, ...FICHES];

self.addEventListener("install", (event) => {
  if (!LOCAL) {
    event.waitUntil(
      // Avec ses fichiers : la liste des chants gardée seule affichait « Une erreur est survenue » sans réseau (n° 414).
      caches.open(CACHE).then((c) => Promise.all(PRECACHE.map((u) => garderUneFois(c, u))))
    );
  }
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // En local, tout est purgé : sinon un ancien cache continue de servir du code périmé.
      .then((keys) => Promise.all(keys.filter((k) => LOCAL || k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ─── Stratégies de cache ────────────────────────────────────────────────────

/** Familles à plafond : vrai quand la famille est à 80 % du plafond ou plus (l'ordre LRU ne sert à rien avant). */
const presDuPlafond = {};
/** Entrées déjà remontées depuis le démarrage du service worker : une fois suffit. */
const remontees = new Set();

/** Garde au plus `max` entrées dont le chemin commence par `prefixe` : les plus anciennes sont retirées. */
function plafonner(cache, prefixe, max) {
  return cache.keys().then((keys) => {
    // Les manifestes JSON de /jianpu/ (index, systemes, sections, marges…) ne comptent pas dans le plafond et ne sont jamais évincés.
    const siens = keys.filter((k) => {
      const chemin = new URL(k.url).pathname;
      return chemin.startsWith(prefixe) && !(prefixe === "/jianpu/" && chemin.endsWith(".json"));
    });
    presDuPlafond[prefixe] = siens.length >= max * 0.8;
    return Promise.all(siens.slice(0, Math.max(0, siens.length - max)).map((k) => cache.delete(k)));
  });
}

/** Écrit la réponse en cache, en arrière-plan (la vie du service worker est prolongée jusque-là). */
function enCache(event, request, res, prefixe, max) {
  if (!res || !res.ok) return;
  const copy = res.clone();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.put(request, copy).then(() => (prefixe ? plafonner(c, prefixe, max) : undefined)))
      .catch(() => {})
  );
}

/** La même adresse avec la barre finale (le site sert ses pages ainsi : /planning répond 308 vers /planning/,
 *  redirection que le service worker ne rejoue pas hors ligne). Sans barre ni extension seulement ; les
 *  paramètres restent derrière la barre. */
function copieAvecBarre(request) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return Promise.resolve(undefined);
  }
  if (url.pathname.endsWith("/") || (url.pathname.split("/").pop() || "").includes(".")) return Promise.resolve(undefined);
  url.pathname += "/";
  return caches.match(url.href).then((c) => c || caches.match(url.href, { ignoreSearch: true }));
}

/** La copie d'une page : son adresse exacte, sinon la même sans paramètres (?key=…, ?_rsc=…), sinon avec la barre finale. */
function trouverCopie(request) {
  return caches
    .match(request)
    .then((c) => c || caches.match(request, { ignoreSearch: true }))
    .then((c) => c || copieAvecBarre(request));
}

/** Page « pas de réseau » (D2) : jamais une autre page à la place de celle qu'on demande. */
function pageHorsLigne() {
  return caches.match(HORS_LIGNE).then(
    (c) =>
      c ||
      new Response("Pas de réseau — cette page n'a pas encore été ouverte sur cet appareil.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
  );
}

/** La copie HTML d'une adresse, pour une requête qui n'est pas une navigation : cherchée par son adresse seule
 *  (les réponses de Next varient selon les en-têtes RSC, une requête RSC ne les retrouverait pas). */
function copieDeLaPage(url) {
  return caches.match(url.origin + url.pathname, { ignoreSearch: true });
}

/** Pages dont la requête RSC vient d'échouer : la navigation complète qui suit prend la copie tout de suite. */
const enPanne = new Map();
const PANNE_MS = 10000;
/** Dernière page restée sans réponse au bout de COURSE_MS : tant que rien ne revient, un lien touché dans l'app prend la
 *  copie sans attendre de nouveau. GCC Louange relancée va de son accueil à la setlist : 3 s de plus sinon. */
let silence = 0;
const muet = () => Date.now() - silence < PANNE_MS;

/** Lien touché dans l'app (requête RSC). Sans copie de la page, ou sur la page où l'on est déjà : le réseau, sans
 *  délai. Avec une copie : 3 s, puis une réponse en erreur, et Next refait une navigation complète. */
async function lienDansLApp(event, url) {
  const reseau = fetch(event.request);
  reseau.catch(() => {});
  // L'adresse de la page : `referrer` suit les liens de l'app ; `client.url` peut rester, sur l'iPhone, celle du lancement.
  let ici = event.request.referrer;
  if (!/^https?:/.test(ici || "")) ici = event.clientId ? (await self.clients.get(event.clientId).catch(() => undefined))?.url : undefined;
  const surPlace = ici && new URL(ici).pathname === url.pathname;
  if (surPlace || !(await copieDeLaPage(url))) return reseau;
  const echec = () => {
    enPanne.set(url.pathname, Date.now());
    return Response.error();
  };
  const attente = muet() ? 0 : COURSE_MS;
  return new Promise((resolve) => {
    const minuteur = setTimeout(() => {
      if (attente) silence = Date.now(); // sans attente, rien de neuf : les 10 s ne se prolongent pas
      resolve(echec());
    }, attente);
    reseau.then(
      (res) => {
        silence = 0;
        clearTimeout(minuteur);
        resolve(res.status >= 500 ? echec() : res);
      },
      () => {
        clearTimeout(minuteur);
        resolve(echec());
      }
    );
  });
}

function networkFirst(event) {
  const request = event.request;
  const chemin = new URL(request.url).pathname;
  const attente = Date.now() - (enPanne.get(chemin) || 0) < PANNE_MS ? 0 : COURSE_MS;
  enPanne.delete(chemin);
  const reseau = fetch(request).then((res) => {
    enCache(event, request, res);
    return res;
  });
  // Le fetch va jusqu'au bout (et met le cache à jour) même si la copie est servie avant lui.
  event.waitUntil(reseau.catch(() => {}));
  return trouverCopie(request).then((copie) => {
    // Aucune copie : on attend le réseau comme avant, puis la page hors ligne s'il échoue.
    if (!copie) return reseau.catch(pageHorsLigne);
    // Une copie : le réseau a COURSE_MS pour répondre (rien s'il vient de se taire), une réponse 5xx ne vaut pas mieux qu'elle.
    return new Promise((resolve) => {
      const minuteur = setTimeout(() => {
        if (attente) silence = Date.now();
        resolve(copie);
      }, attente);
      reseau.then(
        (res) => {
          silence = 0;
          clearTimeout(minuteur);
          resolve(res && res.status >= 500 ? copie : res);
        },
        () => {
          clearTimeout(minuteur);
          resolve(copie);
        }
      );
    });
  });
}

/** LRU : une entrée servie depuis le cache est retirée puis remise (même réponse, sans réseau) : Cache Storage
 *  liste ses clés dans l'ordre d'insertion, elle passe donc en fin d'ordre et `plafonner` retire d'abord les
 *  entrées qu'on n'a pas relues depuis le plus longtemps. Loin du plafond, rien ne part : rien n'est réécrit (un
 *  chargement de page réécrivait sinon ses 25 fichiers et plus sur le disque). */
function remonter(event, request, copy, prefixe, max) {
  if (remontees.has(request.url)) return;
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        if (presDuPlafond[prefixe] === undefined) await plafonner(c, prefixe, max);
        if (!presDuPlafond[prefixe] || remontees.has(request.url)) return;
        remontees.add(request.url);
        await c.delete(request);
        await c.put(request, copy);
      })
      .catch(() => {})
  );
}

function cacheFirst(event, prefixe, max) {
  const request = event.request;
  return caches.match(request).then((cached) => {
    if (cached) {
      remonter(event, request, cached.clone(), prefixe, max);
      return cached;
    }
    return fetch(request).then((res) => {
      enCache(event, request, res, prefixe, max);
      return res;
    });
  });
}

function staleWhileRevalidate(event, prefixe, max) {
  const request = event.request;
  return caches.open(CACHE).then((cache) =>
    cache.match(request).then((cached) => {
      // Clonée tout de suite : la page lira `cached` avant que le réseau n'ait échoué.
      const copieLRU = cached && prefixe ? cached.clone() : null;
      const network = fetch(request)
        .then((res) => {
          enCache(event, request, res, prefixe, max);
          return res;
        })
        .catch(() => {
          // Sans réseau, une entrée relue passe en fin d'ordre (LRU) : avec réseau, l'écriture s'en charge.
          if (copieLRU) remonter(event, request, copieLRU, prefixe, max);
          return cached;
        });
      event.waitUntil(network.catch(() => {}));
      return cached || network;
    })
  );
}

/** La fiche d'une app : la copie de l'appareil, relue en arrière-plan. Sans copie, le réseau a COURSE_MS. */
function ficheDeLApp(event) {
  return Promise.race([
    staleWhileRevalidate(event).then((res) => res || Response.error()),
    new Promise((resolve) => setTimeout(() => resolve(Response.error()), COURSE_MS)),
  ]);
}

// ─── Préchargement demandé par la page d'une setlist (D2) ───────────────────
// Message { type: "precache", urls: ["/songs/<slug>/", "/api/song/<slug>", "/setlists/<id>/", "/jianpu/…",
// "/musiciens/setlists/<id>/", …] } (app Musiciens, Outils › Hors-ligne : ses pages vivent sous /musiciens/) :
// chaque chemin est téléchargé en arrière-plan, sans bloquer la page. Pour une page HTML, ses fichiers
// /_next/static sont gardés avant elle (sinon la page revient sans son JavaScript). Une page ouverte par un
// lien n'est jamais une requête `navigate` : c'est la page elle-même qui demande à garder son adresse.

const CHEMINS_PRECACHE = ["/songs/", "/api/song/", "/setlists/", "/jianpu/", "/musiciens/"];
const MAX_PRECACHE = 200;

/** Un chant relu il y a moins de dix minutes n'est pas redemandé (la page des setlists redemande toutes les 3 s). */
const RELECTURE_MS = 600000;
const relus = new Map();
/** Gardes en cours : une même adresse demandée deux fois n'est téléchargée qu'une. */
const enCours = new Map();

/** Télécharge les fichiers /_next/static cités par une page et absents du cache. Faux s'il en manque un à la fin. */
async function garderFichiers(cache, html) {
  let complet = true;
  for (const f of new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+\.(?:js|css)/g) || [])) {
    if (await cache.match(f)) continue;
    const r = await fetch(f).catch(() => null);
    if (r && r.ok) await cache.put(f, r);
    else complet = false;
  }
  await plafonner(cache, "/_next/static/", PLAFOND_STATIC);
  return complet;
}

const estHtml = (res) => (res.headers.get("Content-Type") || "").includes("text/html");

/** La copie en cache est-elle entière ? Une page dont il manque des fichiers est complétée. */
async function copieEntiere(cache, chemin) {
  const copie = await cache.match(chemin);
  if (!copie) return false;
  return estHtml(copie) ? garderFichiers(cache, await copie.clone().text()) : true;
}

/** Garde une adresse. Vrai si, à la fin, elle est en cache, entière et à jour. */
async function garder(cache, chemin) {
  const enCache = await cache.match(chemin);
  if (enCache) {
    // Les images des scans ne changent pas : prises une fois. La page d'une setlist et la liste (et celles de l'app
    // Musiciens) sont relues à chaque demande : leur HTML suit le dernier déploiement. Un chant (page, contenu) et
    // les manifestes 简谱 aussi, mais pas deux fois en dix minutes : une correction déployée arrive sur l'appareil.
    const image = chemin.startsWith("/jianpu/") && !chemin.endsWith(".json");
    const page = chemin.startsWith("/setlists/") || chemin.startsWith("/musiciens/");
    if (image || (!page && Date.now() - (relus.get(chemin) || 0) < RELECTURE_MS)) return copieEntiere(cache, chemin);
  }
  const res = await fetch(chemin).catch(() => null);
  // Une page atteinte par une redirection (l'Accueil sur `musiciens.*`) ne peut pas répondre à une navigation.
  if (!res || !res.ok || (res.redirected && estHtml(res))) {
    // L'ancienne copie reste, complétée si on le peut.
    if (enCache) await copieEntiere(cache, chemin);
    return false;
  }
  // La page d'abord sans ses fichiers, puis une coupure : elle reviendrait sans son JavaScript. Les fichiers d'abord.
  if (estHtml(res) && !(await garderFichiers(cache, await res.clone().text()))) {
    if (enCache) await copieEntiere(cache, chemin);
    return false;
  }
  await cache.put(chemin, res);
  relus.set(chemin, Date.now());
  if (chemin.startsWith("/jianpu/")) await plafonner(cache, "/jianpu/", PLAFOND_JIANPU);
  return true;
}

function garderUneFois(cache, chemin) {
  if (!enCours.has(chemin)) {
    enCours.set(chemin, garder(cache, chemin).catch(() => false).finally(() => enCours.delete(chemin)));
  }
  return enCours.get(chemin);
}

/** La page ouverte quand ce service worker la prend en charge : chargée sans lui (premier lancement), ou gardée dans
 *  l'ancien cache. Elle le demande elle-même (app/layout.tsx) : l'attendre à l'activation retiendrait ses requêtes. */
async function garderPageOuverte(chemin) {
  if (LOCAL || typeof chemin !== "string" || !/^\/(?!\/)/.test(chemin)) return;
  await garderUneFois(await caches.open(CACHE), chemin);
}

/** Garde ces adresses, celles qui manquent d'abord. Rend compte sur `port`, s'il y en a un, après chacune
 *  ({ faits, echecs, total }) : `faits + echecs === total` dit que c'est fini. */
async function precacher(urls, port) {
  const chemins = urls
    .filter((u) => typeof u === "string" && CHEMINS_PRECACHE.some((p) => u.startsWith(p)) && !u.includes(".."))
    .slice(0, MAX_PRECACHE);
  const total = urls.length;
  let faits = 0;
  // Une adresse refusée, ou au-delà du maximum, n'est pas gardée.
  let echecs = total - chemins.length;
  const dire = () => port && port.postMessage({ faits, echecs, total });
  if (LOCAL) {
    echecs = total;
    return dire();
  }
  const cache = await caches.open(CACHE);
  const presents = [];
  const absents = [];
  for (const c of chemins) ((await cache.match(c)) ? presents : absents).push(c);
  dire();
  for (const c of [...absents, ...presents]) {
    if (await garderUneFois(cache, c)) faits++;
    else echecs++;
    dire();
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "page-ouverte") {
    event.waitUntil(garderPageOuverte(data.chemin).catch(() => {}));
    return;
  }
  if (!data || data.type !== "precache" || !Array.isArray(data.urls)) return;
  event.waitUntil(precacher(data.urls, event.ports && event.ports[0]).catch(() => {}));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  // Développement : tout passe par le réseau, rien n'est mis en cache.
  if (LOCAL) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Uniquement notre origine — jamais Firestore, Google Sheets, YouTube…
  if (url.origin !== self.location.origin) return;

  // Documents HTML : network-first (déploiement toujours frais en ligne).
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(event));
    return;
  }

  // Lien touché dans l'app : le réseau, borné si une copie de la page existe. Les préchargements de liens passent.
  if (request.headers.get("RSC") && !request.headers.get("Next-Router-Prefetch")) {
    event.respondWith(lienDansLApp(event, url));
    return;
  }

  // Assets Next.js content-hashés : immuables → cache-first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event, "/_next/static/", PLAFOND_STATIC));
    return;
  }

  // Contenu quasi-figé : polices, index des chants, contenu d'un chant ; les
  // scans 简谱, affichés par défaut (lot 1 du chantier 简谱) : manifestes et
  // images, servis tels quels sous /jianpu/ (images non optimisées).
  if (
    url.pathname.startsWith("/fonts/") ||
    url.pathname === "/songs-index.json" ||
    url.pathname === "/paroles-index.json" ||
    url.pathname.startsWith("/api/song/") ||
    url.pathname.startsWith("/jianpu/") ||
    url.pathname.startsWith("/icon") ||
    url.pathname === "/logo.png" ||
    (url.pathname.startsWith("/accueil/") && url.pathname.endsWith(".jpg"))
  ) {
    const jianpu = url.pathname.startsWith("/jianpu/");
    event.respondWith(staleWhileRevalidate(event, jianpu ? "/jianpu/" : undefined, PLAFOND_JIANPU));
    return;
  }

  if (FICHES.includes(url.pathname)) {
    event.respondWith(ficheDeLApp(event));
    return;
  }

  // Vidéos de la visite : requêtes Range / 206 mal gérées par Safari à travers respondWith ; le navigateur charge lui-même, rien en cache.
  if (url.pathname.startsWith("/accueil/") && url.pathname.endsWith(".mp4")) return;

  // Le reste (autres API, CSV planning proxifié, etc.) : réseau, repli cache.
  event.respondWith(fetch(request).catch(() => caches.match(request)));
});

// ─── Réception d'une notification push ─────────────────────────────────────────
// Le serveur envoie un JSON : { title, body, url, tag }.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "GCC Louange";
  const options = {
    body: data.body || "",
    icon: "/icon.png",
    badge: "/icon.png",
    // tag : regroupe/remplace les notifs d'un même sujet (ex. une setlist)
    tag: data.tag || undefined,
    data: { url: data.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ─── Clic sur la notification ──────────────────────────────────────────────────
// Une fenêtre de l'app est ouverte : elle passe devant et va elle-même à l'adresse (elle demande d'abord si une saisie
// est en cours, `OuvrirNotification`). Si elle ne répond pas, le service worker la conduit ; à défaut, une fenêtre neuve.

const REPONSE_MS = 1500;

/** Donne l'adresse à la page ; vrai si elle répond qu'elle s'en charge. */
function confierALaPage(client, url) {
  return new Promise((resolve) => {
    const canal = new MessageChannel();
    const minuteur = setTimeout(() => resolve(false), REPONSE_MS);
    canal.port1.onmessage = () => {
      clearTimeout(minuteur);
      resolve(true);
    };
    client.postMessage({ type: "ouvrir", url }, [canal.port2]);
  });
}

async function ouvrirAdresse(url) {
  const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const client = fenetres.find((c) => new URL(c.url).origin === self.location.origin && "focus" in c);
  if (client) {
    await client.focus().catch(() => {});
    if (await confierALaPage(client, url)) return;
    // `navigate` refuse une page que ce service worker ne contrôle pas (rechargement forcé).
    if (await client.navigate(url).catch(() => null)) return;
  }
  await self.clients.openWindow(url);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(ouvrirAdresse((event.notification.data && event.notification.data.url) || "/"));
});

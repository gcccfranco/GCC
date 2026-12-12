# Consigne : l'app installée à rude épreuve, iPhone et iPad simulés (lecture seule)

Écrite le 12/12/2026 par une session cloud, qui n'a ni Mac ni simulateur. À coller telle quelle dans une session
**locale** de Claude Desktop sur le Mac (`docs/fonctionnement.md` § « Regarder l'écran réel »), sur la branche
`sous-domaines`, avec un modèle fort au pilotage (c'est lui qui touche l'écran et qui juge ; pas de sous-agent pour
les gestes).

## 1. Ce que Timothée demande

- « Je veux surtout qu'il maltraite le plus possible le site pour voir comment il se comporte et trouver des bugs,
  des incohérences et tout. »
- « En fait c'est surtout la version sur l'écran d'accueil : parfois y'a des écrans qui sont trop larges et du coup
  la page glisse par exemple, ou qu'on peut la dézoomer alors que normalement c'est pas possible. »

Donc, dans l'ordre : **(1) l'app installée sur l'écran d'accueil, écran par écran : est-ce qu'elle glisse de côté,
est-ce qu'elle se dézoome** ; (2) le reste de la maltraitance (§ 6), si le temps reste.

Le livrable est un rapport de constats prouvés. **Aucune correction, aucun fichier du site modifié** : Timothée
choisit ensuite.

## 2. Interdits

- **Lecture seule.** La base est partagée avec le site en ligne. Timothée se connecte lui-même, avec son compte
  invité en lecture seule (Claude ne tape aucun mot de passe et ne demande pas les identifiants dans le fil). Ne rien
  créer, modifier ni supprimer : pas d'évènement, de planning, de setlist, de message, de notification.
- Un refus d'écriture rencontré en chemin est un constat comme un autre : le site le dit-il clairement, la saisie
  est-elle perdue ?
- Appareils **simulés** seulement ; demander l'accord de Timothée à la première prise en main d'un appareil.
- Scripts de mesure et captures **hors dépôt** (dossier temporaire). Seul le rapport final entre dans `docs/`.
- Une seule suite Playwright à la fois (ports 3100 à 3103). Ne pas réactiver les Previews Vercel, ne rien pousser
  sur `main`.

## 3. Ce que le code dit déjà (pistes à vérifier, pas des constats)

1. **Le zoom n'est figé que sur deux familles de pages.** `src/app/layout.tsx` pose `width=device-width,
   initial-scale=1, viewport-fit=cover`, sans maximum. `src/components/layout/ViewportLecture.tsx` ajoute
   `maximum-scale=1, user-scalable=no` sur `/songs/<slug>/` et `/setlists/<id>/` seulement. Partout ailleurs le zoom
   pincé est **permis exprès** (WCAG 1.4.4). Le lecteur de l'app Musiciens (`/musiciens/setlists/<id>/`,
   `/musiciens/chants/<slug>/`) n'est pas dans la liste : à vérifier, c'est peut-être là qu'« on peut dézoomer ».
2. **Dézoomer sous 100 % et glisser de côté ont sans doute la même cause** (hypothèse) : sur iOS, une page dont un
   élément dépasse la largeur de l'écran se laisse rétrécir jusqu'à le montrer en entier. Chercher l'élément trop
   large, pas le réglage de zoom.
3. **Un champ de moins de 16 px fait zoomer Safari quand on le touche**, et la page reste agrandie : elle glisse, et
   on la « dézoome » pour revenir. `ui/input.tsx` et `ui/textarea.tsx` sont à 16 px, mais le code compte 85 champs
   bruts (`<input>`, `<select>`, `<textarea>`), par exemple le titre dans `musiciens/PanneauSetlists.tsx`. À mesurer.
4. **Les tests ne mesurent le débordement que dans Chromium, à 412, 810 et 1 080 px** (`playwright.config.ts` :
   Pixel 7, iPad 7 debout et couché). Aucune largeur d'iPhone (320 en affichage agrandi, 375, 390 à 402, 430 à 440),
   aucun iPhone couché (marges de l'encoche à gauche et à droite), aucune fenêtre étroite d'iPad (partage d'écran,
   fenêtres libres). C'est là qu'un écran trop large a le plus de chances de se cacher.
5. Rien n'interdit le défilement horizontal à la racine (`html`, `body` : pas d'`overflow-x`), donc le moindre
   élément qui dépasse fait glisser toute la page. Largeurs écrites en `100vw` dans une quinzaine de menus et de
   panneaux (`git grep -n "100vw\|w-screen" -- src`).
6. **Deux apps s'installent** : « GCC » (`src/app/manifest.ts`, portée `/`, ouvre `/accueil/` ou `/planning/`) et
   « GCC Louange » (`/musiciens/`, son propre manifeste). Les deux sont à passer.
7. Trois cas déjà décrits attendent d'être rejoués au simulateur : `docs/diagnostic-app-installee-2026-12-06.md`
   (barre d'onglets qui flotte, notes sous les sections, bande floue en mode louange), chacun avec ses « gestes à
   refaire ».

## 4. Méthode, en deux temps

### A. Mesurer à la machine (une heure au plus)

But : la liste des écrans suspects, avant de toucher le simulateur. Le WebKit de Playwright sur le Mac (hors dépôt :
`npx playwright install webkit` dans le dossier temporaire, pas dans le projet), session simulée
(`tests/helpers/fakeSession.ts`), `npm run dev`. Repartir de ce qui existe : `tests/helpers/mesuresUsage.ts`
(`debordeX`) et `scripts/rude-epreuve/crawl.spec.ts` (50 pages).

Pour chaque écran du § 5, aux largeurs **320, 375, 393, 440** debout, **667 × 375 et 874 × 402** couché, **507, 678,
744, 820, 1 180** pour l'iPad, en français et en 中文 :

- `document.documentElement.scrollWidth - window.innerWidth` ; s'il est positif, **l'élément le plus à droite**
  (sélecteur, bord droit, largeur) ;
- chaque champ visible dont la taille de texte calculée est sous 16 px ;
- le contenu du `meta[name="viewport"]` après la navigation (côté client, il est réécrit par route) ;
- la même chose **feuille, menu ou panneau ouvert** (Affichage, Outils, Repères, Métronome, menu du chant, filtres).

Ce n'est pas Safari d'iPhone : la mesure désigne, le simulateur tranche.

### B. Au doigt, dans le simulateur, app installée

Appareils : l'iPhone le plus étroit installé (SE ou mini), un iPhone récent, le plus large ; un iPad mini et un iPad
11 ou 13 pouces, debout et couché, plein écran puis en fenêtre étroite. Installer les deux apps par Safari, Partager,
« Sur l'écran d'accueil » ; Timothée se connecte dans chacune (une app installée ne partage pas la session de Safari).

Sur chaque écran du § 5, d'abord les suspects de A, les mêmes six gestes :

1. glisser le doigt à l'horizontale au milieu de la page : rien ne doit bouger de côté ;
2. pincer pour rétrécir : la page ne doit pas passer sous 100 % ;
3. pincer pour agrandir puis relâcher : noter si la page reste agrandie et si les barres fixes tiennent ;
4. toucher chaque champ : la page ne doit pas zoomer ; clavier fermé, elle doit revenir à sa place ;
5. tourner l'appareil, puis le remettre : même largeur qu'avant, rien de coupé ;
6. ouvrir chaque feuille, menu et panneau, et refaire 1 et 2.

Verdict par écran et par appareil : **tient / glisse / se dézoome / zoome au champ**, capture à l'appui. Refaire un
écran fautif dans Safari (onglet normal) pour dire si le défaut est propre à l'app installée.

## 5. Les écrans

- **App « GCC »** : `/accueil`, `/planning` et ses vues (`culte`, `edd`, `groupes`, `campus`, `table`), `/songs`,
  un chant français, un chant 中文, un chant à scan 简谱, `/songs/statistiques`, `/setlists`, une setlist, le mode
  louange (pages, demi-page, crayon, métronome), `/evenements`, un évènement, `/evenements/salles`, `/equipes`, une
  équipe, `/taches`, `/mes-services`, `/moi`, `/profil`, `/annonces`, `/harmonie` (catalogue, une fiche, un cours,
  RD-2000), `/accords`, `/guide`, `/questionnaire`, `/login`, `/signup`, une adresse inconnue (page 404).
- **App « GCC Louange »** : `/musiciens`, une setlist, un chant, les panneaux (Setlists, Chants, Outils), les options
  d'affichage, le métronome, Accords et Harmonie.
- **Back-office** (`/back-office/...`) : seulement ce que le compte invité ouvre, en survol.

## 6. Le reste de la maltraitance, ensuite

Toujours en lecture seule : réseau coupé au milieu d'une navigation puis rendu ; app Musiciens hors ligne après une
setlist ouverte en ligne ; app mise en arrière-plan puis reprise ; double toucher et retours en rafale ; rotation
pendant un geste ou une feuille ouverte ; thème sombre et bascule en 中文 en cours de parcours ; navigation privée
(stockage refusé) ; recherche avec un texte très long, des émojis, un texte collé ; lien `.ics` ; retour après
connexion (`from`) ; zones sûres et gestes du lecteur (tourner la page, demi-page) près des bords.

## 7. Preuve et rapport

- Un constat = appareil et système, app installée ou Safari, étapes rejouables, attendu, obtenu, capture ; pour une
  mesure, le nombre et l'élément. Ce qui n'a pas pu être essayé se dit, avec la raison.
- Rapport au format de `docs/parcours-oeil-2026-11-14.md` : méthode, « les dix choses à corriger en premier », puis
  le tableau écran × appareil ; captures utiles dans `docs/app-installee-<date>/`, les autres hors dépôt.
- Chaque constat passe par `/verifier-constats` avant d'entrer dans la feuille de route ; un gros lot de captures se
  trie d'abord avec l'agent `regard`.
- Les corrections feront un lot à part, sur le go de Timothée. Une seconde passe **avec écritures** (setlist privée,
  partition, réglages du compte de Timothée) ne se fait que sur son autorisation explicite.

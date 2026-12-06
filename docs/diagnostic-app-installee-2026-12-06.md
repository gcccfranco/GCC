# Diagnostic · app installée (06/12/2026)

Trois cas signalés à Timothée (`docs/chantier-forscore/05-inventaire-app-musiciens.md`, § 8, « Cas concrets reçus »).
Diagnostic seulement : rien n'a été modifié dans `src/`. Branche `sous-domaines`, tête `d329e95`.
Ce conteneur n'a que Chromium : tout ce qui tient au moteur WebKit d'iOS est marqué **hypothèse** et se vérifie
dans le simulateur iOS 27.2 de Timothée (app ajoutée à l'écran d'accueil : Safari › Partager › « Sur l'écran
d'accueil », puis l'ouvrir depuis l'icône).

---

## Cas 1 · La barre d'onglets flotte au milieu de l'écran

### Ce qui est prouvé
- La barre : `src/components/layout/MobileTabBar.tsx:73-102`, montée dans `src/app/layout.tsx:85`, **sœur** de `<main>`
  (aucun ancêtre transformé : `layout.tsx:79-82`). Elle est `fixed`, `bottom: var(--tabbar-bottom)`
  (`MobileTabBar.tsx:77`, `globals.css:219`), aucune hauteur en `vh` : sa place ne dépend que du repère `fixed` de WebKit.
  Elle ne se cache qu'en glissant **vers le bas** (`MobileTabBar.tsx:78`, `useScrollDirection.ts`) : son propre
  mouvement ne peut pas la poser à 40 % de la hauteur.
- Le seul réancrage du site est celui de la fermeture d'une feuille vaul : `useStandaloneScrollLock.ts:29-43`
  (rétracter le clavier, puis micro-défilement 450 ms après). Rien d'autre n'écoute `visualViewport`,
  `orientationchange`, `visibilitychange` ou `focusout` (grep : aucun `visualViewport` dans `src/`).
- vaul saute volontairement son verrou en app installée (`node_modules/vaul/dist/index.mjs:854-855`) : une feuille vaul
  sans le hook n'a **aucune** parade.

### Les deux signes de la photo ont sans doute une seule cause (hypothèse)
Avec `statusBarStyle: "default"` (`layout.tsx:29`), la page s'arrête sous la barre d'état : du texte « sous l'heure »
veut dire que **toute la fenêtre de mise en page est restée décalée vers le haut**. C'est la signature du défaut
WebKit connu : après la fermeture du clavier, le viewport visuel ne revient pas à `offsetTop = 0`, le contenu reste
remonté et les éléments `fixed` restent décalés de la hauteur du clavier. La hauteur exacte (≈ 40 % ici, on
attendrait plutôt 55-60 % pour un clavier d'iPad) n'est pas expliquée : clavier flottant, barre de raccourcis ou zoom
cumulé possibles.

### Tableau de tous les chemins

| # | Chemin | Couvert ? | Preuve |
|---|---|---|---|
| 1 | Clavier ouvert dans une feuille vaul qui a le hook (19 composants), puis fermeture | **Oui** | `useStandaloneScrollLock.ts:29-43` |
| 2 | Clavier dans une feuille vaul **sans** le hook : `MenuLouange` (recherche « Tous les chants »), `RechercheTitulaire`, `Panneau`, `Agenda`, `ReglagesNotifications`, `ChoixDestination`, `SetlistHistory`, `EquipesClient`, `CalendrierClient` | **Non** | `comm` des fichiers `<Drawer` et du hook ; vaul `index.mjs:854-855` |
| 3 | Clavier ouvert **hors feuille** dans le mode louange, puis sortie : recherche `TousLesChants.tsx:138`, tempo `PanneauMetronome.tsx:208`, `EntrainementMetronome.tsx:14`, texte `AnnotationCanvas.tsx:508` | **Non** | aucun blur ni réancrage à la sortie ; `PerformanceMode.tsx:572-574` ne remet que `overflow` |
| 4 | Clavier sur la page d'édition (`/setlists/[id]/edit`, champs en ligne `EnTeteEditeur.tsx:170-366`, `Volets.tsx:133/306/365`), puis « Enregistrer » et retour à la setlist | **Non** | champs hors feuille ; aucun réancrage à la navigation |
| 5 | Fenêtres Radix (`DialoguesSetlist`, `Confirmer`, 14 fichiers) | Sans clavier sur la page de setlist ; **non** ailleurs | Radix bloque par `overflow`, sans blur ni micro-défilement |
| 6 | Sortie du mode louange (`fixed inset-0 z-[9999]`, `PerformanceMode.tsx:2159`) | **Non** (rien n'est réancré) | `PerformanceMode.tsx:572-574` |
| 7 | Sortie du plein écran | Partiel : la barre est démontée puis remontée | `MobileTabBar.tsx:48-54` |
| 8 | Rotation debout ↔ couché (couché ≥ 1 024 px : barre latérale, barre du bas en `display:none`) | **Non** : CSS seul, aucun écouteur | `globals.css:634-640` |
| 9 | `PullToRefresh` | Sans risque : absent de la page d'une setlist (monté dans `setlists/page.tsx`, `planning/layout.tsx`, `evenements/layout.tsx`), écoute le toucher sans rien transformer | `PullToRefresh.tsx:26-66` |
| 10 | Glissement Liste ↔ Partitions (`useSwipeViews`) | Sans risque connu : transforme la vue (`useSwipeViews.ts:121`), pas un ancêtre de la barre ; la View Transition nomme la barre (`globals.css:1196`) et se referme sur `vt.finished` | hypothèse WebKit seulement |
| 11 | `body` remis de `position: fixed` | Oui, seul `useStandaloneScrollLock` le pose et le remet | `useStandaloneScrollLock.ts:24-37` |
| 12 | `100vh` / `dvh` / `innerHeight` | Pas une cause : la barre n'en dépend pas ; seule la feuille formulaire est en `dvh` (`drawer.tsx:56`) | — |
| 13 | Zoom : page de setlist figée (`maximum-scale=1, user-scalable=no`, `ViewportLecture.tsx:6-28`) ; mais iOS ignore `user-scalable=no` pour le pincement depuis iOS 10, et la page d'édition, non figée, a des champs en `text-sm` (14 px, zoom automatique au focus) | **Partiel** | `ViewportLecture.tsx:7` ; `Volets.tsx:133` (`text-sm`) |
| 14 | En-tête et barre masqués au défilement | Sans risque : translation vers le bas seulement | `MobileTabBar.tsx:78` |
| 15 | Fondu d'entrée des pages | Sans risque : opacité seule | `globals.css:166-169` |
| 16 | Retour de veille, retour d'une autre app | **Non** : aucun `visibilitychange` / `pageshow` | grep |

### Gestes à refaire dans le simulateur (iPad debout, app installée)
Pour chaque suite : ouvrir une setlist, vue Partitions, défiler à mi-page, faire les gestes, revenir, regarder la barre.
1. Mode louange ▶ › liste des chants › « Tous les chants » › toucher la recherche, taper deux lettres › masquer le
   clavier (touche ⌄) › fermer la feuille › quitter le mode louange.
2. Mode louange › métronome › toucher le tempo, taper 72 › masquer le clavier › quitter.
3. « Modifier » la setlist › toucher le titre ou une note › taper › Enregistrer › revenir aux Partitions.
4. Pincer pour zoomer sur la page de setlist, relâcher, défiler.
5. Tourner l'iPad couché puis debout (⌘→ puis ⌘← dans le simulateur).
6. Verrouiller (⌘L), déverrouiller, revenir à l'app.
À chaque essai, noter aussi si le texte passe sous l'heure. Dans Safari du Mac (Développement › Simulateur),
`visualViewport.offsetTop` > 0 après le geste confirmerait la cause.

### Correction proposée
Un petit crochet `useReancrageFixes` monté une fois (dans `MobileTabBar.tsx`, ou `layout.tsx`), en app installée
seulement : sur `focusout`, `visualViewport` `resize` (retour à pleine hauteur), `orientationchange`,
`visibilitychange` (visible) et `pageshow`, attendre 450 ms puis, **si `visualViewport.offsetTop !== 0`**, faire le
micro-défilement déjà éprouvé (`useStandaloneScrollLock.ts:40-43`). Couvre les chemins 2, 3, 4, 6, 8, 16.
- Fichiers : un nouveau crochet + une ligne de montage (2 fichiers) · **retouche** au sens du CLAUDE.md.
- Risque : faible (garde sur `offsetTop`, un défilement de 1 px ne fait pas cacher la barre, seuil 40 px de
  `useScrollDirection.ts:3`). Chromium ne peut pas prouver l'effet : à valider dans le simulateur avec les gestes ci-dessus.
- Specs : celles de la barre du bas et du mode louange en non-régression (`git grep -l barre-du-bas tests`,
  `tests/mode-louange-forscore.spec.ts`), trois appareils.

---

## Cas 2 · Chants fusionnés : pas de notes sous les sections

### Ce qui est prouvé
- **Ce n'est pas un manque de l'éditeur.** L'éditeur offre « Note » par section pour chaque chant d'une fusion
  (`editeur/Volets.tsx:160-205` → `ParSection`, `Reglages.tsx:362-458`) et, en mode « Mélanger », par passage
  (`SetlistFormRows.tsx:466-553`). L'enregistrement écrit `fusionSongs[i].sectionNotes` et `mixedStructure[].note`
  (`buildSetlistItems.ts:30-41`, `94-104`) ; la réouverture les relit (`formItems.ts:192-225`) ; l'affichage les montre
  (`PartitionView.tsx:301`, `310`, `382`).
- **Sonde Playwright** (jetable, non commitée), fusion simple Abba Père / 一生爱你, trois appareils : la note écrite dans
  l'éditeur s'enregistre (`sectionNotes: {"intro-1-0": "…"}`), puis s'affiche sous « Intro » dans les Partitions
  (3/3 appareils). Capture téléphone vue : « Intro (x2) — Sonde note fusion ».
- **Manque réel, ailleurs** : hors de l'éditeur, aucune page n'écrit une note de section, ni pour un chant normal ni
  pour une fusion (page de setlist en mode modifier : lignes seulement, `PartitionView.tsx:691`, et rien pour une
  fusion, `PartitionView.tsx:370-385` ; page chant : lecture seule ; mode louange : traits seulement).

### Ce qui reste une hypothèse : où le membre a-t-il cherché ?
Trois façons de ne pas trouver la note dans une fusion :
1. **Fusion mélangée** : la liste « Par section » de chaque chant disparaît (`Volets.tsx:255`, `avecStructure={!melange}`)
   et la note passe dans les lignes du mélange, derrière de petites icônes (`SetlistFormRows.tsx:512`). Non sondé.
2. **Chant à une seule section** : pas de « Par section » (`Volets.tsx:178`) ; même règle pour un chant seul.
3. La carte de chaque chant de la fusion met « Par section » sous la grille des tonalités et la structure : sur
   téléphone, il faut défiler loin dans la feuille.
Il faut demander à Timothée : fusion mélangée ou non, et à quel écran le membre a cherché.

### Gestes à refaire (simulateur ou navigateur)
Modifier une setlist › toucher la fusion › dans la carte du premier chant, descendre à « Par section » › « Note ».
Puis « Mélanger » et chercher la note dans une ligne du mélange.

### Correction proposée
Selon la réponse : si c'est le mode « Mélanger », donner aux lignes du mélange le même bouton « Note » libellé que
« Par section » (1 fichier, `SetlistFormRows.tsx`) ; c'est un changement d'apparence, donc **planche puis spec**
(CLAUDE.md « Design »). Specs : `tests/fusions-dp.spec.ts` et les specs de l'éditeur, trois appareils. Ajouter un test
d'aller-retour de note de fusion (aucun n'existe aujourd'hui).

---

## Cas 3 · Mode louange : une bande floue très fine en haut

### Ce qui est prouvé : trois bandeaux flous posés sur les paroles
Tous trois sont posés en haut quand les barres sont cachées (`top: calc(var(--sat) + 0.5rem)`, `z-index` 5-6),
translucides **et floutés** (`bg-background/85-90 backdrop-blur`), sans bouton pour les fermer, et sur **tous les
appareils** (rien de propre à iOS) :

| Bandeau | Quand | Preuve |
|---|---|---|
| `data-alerte-annotations` (« annoté à une autre taille ») | des traits faits sur cet appareil à une autre taille de texte, annotations affichées | `PerformanceMode.tsx:1375-1377`, `2540-2558` |
| `data-alerte-composition` (« ancienne mise en page ») | des traits sous une ancienne composition de la page | `PerformanceMode.tsx:1578`, `2560-2571` |
| `data-annotations-indisponibles` | la lecture des annotations a échoué (réseau faible, hors ligne) | `useAnnotationsPage.ts:105-107`, `PerformanceMode.tsx:2526-2537` |

Les deux premiers sont vus à l'écran par des specs existantes, relancées ici : `louange-je-joue.spec.ts:296` et
`louange-bandeau-lecture.spec.ts:47`, 8 passés (34 s). « Très fine », « floue », « cache des paroles » : le bandeau
fait ≈ 28 px (`py-1 text-sm`) et laisse voir les paroles floutées derrière lui.

### Écartés
- Barre du haut du mode louange : opaque, sans flou (`BarreHaut.tsx:87`, `.material-steady`, `globals.css:34-36`).
- En-tête du site, halo : sous le mode louange (`z-[9999]`, `PerformanceMode.tsx:2159`).

### Hypothèse système (iPhone ou iPad, app installée seulement)
Le voile d'iOS derrière l'heure (`layout.tsx:25-28`). Le texte du mode louange commence sous la zone sûre
(`PerformanceMode.tsx:2036`, `2072`), il ne devrait donc pas passer dessous ; mais si une version récente d'iOS pose
son voile en app installée malgré `statusBarStyle: "default"`, il apparaîtrait tout en haut. À vérifier.

### Gestes à refaire dans le simulateur (iPhone puis iPad, app installée)
1. Mode louange, barres cachées : la bande est-elle là sans rien faire ? Si oui → hypothèse système.
2. Annoter une page (crayon) › changer la taille du texte (A−/A+) › cacher les barres → bandeau « autre taille ».
3. Mode avion (Réglages du simulateur, ou couper le réseau du Mac) › ouvrir le mode louange → « annotations indisponibles ».
Demander aussi au membre : la bande avait-elle des mots dedans ?

### Correction proposée
Ne montrer ces trois bandeaux que barres ouvertes (sous la barre du haut, où ils vont déjà quand `showChrome`), et
les rendre opaques : rien ne couvre plus les paroles pendant le jeu.
- Fichier : `PerformanceMode.tsx` (trois conditions et trois classes) · **retouche**, mais elle tranche un choix
  d'affichage (le message n'est plus vu barres cachées) : à confirmer par Timothée.
- Risque : faible ; les specs qui attendent le bandeau barres cachées sont à adapter : `louange-je-joue.spec.ts`,
  `louange-bandeau-lecture.spec.ts`, `louange-coupure.spec.ts`, `louange-feuille-route.spec.ts`,
  `louange-demi-page.spec.ts`, `mode-louange-forscore.spec.ts`, trois appareils.

---

Tests de ce diagnostic : sonde fusion (2 tests × 3 appareils, ≈ 1 min, supprimée) ; 2 specs existantes (8 passés, 34 s).

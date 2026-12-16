# Spec — App Musiciens (sous-domaine, sur le modèle de forScore)

Chantier `sous-domaines`. D'où vient la demande : `docs/chantier-forscore/05-inventaire-app-musiciens.md` (§ 1, § 7).
Relevé de forScore : `docs/chantier-forscore/06-releve-interface-forscore.md`. Planche validée :
`docs/planches/planche-app-musiciens-forscore.html` (https://claude.ai/artifact/QjvhC1MHf37x6GVkxy78Kt), piste unique
« Pupitre de scène ». Timothée l'a acceptée le 06/12/2026 avec trois précisions (§ 1). Go pour cette spec : Timothée,
06/12/2026, « Du coup le mode louange il faut le retirer du site principal, go pour la spec ».

**Aucune ligne de code avant un go** (« go pour le lot », ou « go pour la tranche N »). Le lot se code tranche par
tranche, une session orchestratrice neuve par tranche (CLAUDE.md, « Coder » et « Une session par tranche »), sur la
branche `sous-domaines`. **La mise en ligne est à part** : la tranche T9 retire le mode louange du site principal ;
elle ne part sur `main` qu'avec le sous-domaine branché (§ 4.6), sinon les musiciens perdent le mode louange.

## 1. Objectif

Les musiciens ont une app à eux, à une adresse à part, qui s'ouvre sur le chant en plein écran et range tout le reste
dans les bords, comme forScore : Chants, Setlists, Options d'affichage, Outils. Le site principal garde les chants, les
setlists, le planning et les services, et n'a plus de mode louange.

### Ce qui est décidé

| N° | Décision | Source |
|----|----------|--------|
| D1 | Même présentation que forScore : lecteur plein écran ; barre du haut en trois îlots (gauche Chants · Sections · Setlists ; centre Options d'affichage, titre « Chant, p. X de Y » et auteur, chevron du menu du chant ; droite Annoter · Rechercher · Métronome · Outils) ; toucher au centre = barres affichées ou masquées ; barre de points en bas. | Timothée 06/12, planche |
| D2 | La fenêtre Partitions de forScore = **Chants** ; la fenêtre Listes = **Setlists** (dossiers, création, modification, réordonner, ajout d'un chant). Une setlist faite dans une app est dans l'autre : même base. | Timothée 06/12 |
| D3 | Le bouton à côté du titre ouvre les **Options d'affichage**, qui reprennent **toutes** les personnalisations du mode louange actuel (§ 4.3), dont le style de la partition, **la couleur des accords et la couleur des boutons**. | Timothée 06/12 (« il y a des propositions de personnalisations même pour le style de partition et tout », « Mais aussi des couleurs d'accords et des couleurs de boutons différents ») |
| D4 | **Outils** = tout ce dont les musiciens ont besoin : Accords, Harmonie, Théorie musicale, RD-2000 (filtrés par les accès d'aujourd'hui), Métronome, Diapason, Hors-ligne, Réglages, et la ligne « Ouvrir GCC » vers l'app principale. | Timothée 06/12, planche bande 6 |
| D5 | **Les non-musiciens n'ont pas accès à l'app Musiciens**, comme au mode louange. | Timothée 06/12 (« les non musiciens n'ont pas accès au mode louange tout court donc à cette application ») |
| D6 | **Le mode louange est retiré du site principal.** Le bouton « Mode louange » d'une setlist devient un passage vers l'app Musiciens ; l'espace Musiciens quitte le site principal. | Timothée 06/12 ; planche bande 9 |
| D7 | Panneaux, popovers et Outils sombres, même sur une page claire. Thème clair par défaut ; Sombre et Sépia dans les Options. | Planche Q1–Q2, « d'accord » |
| D8 | Aucune couleur d'accent dans les couleurs par défaut : le bleu reste l'accord. Ce qui est choisi est en blanc ou en gras. La couleur des boutons devient réglable (D3). | Planche Q3, D3 |
| D9 | Le bouton Signets de forScore devient **Sections** : sections du chant et sommaire de la setlist en cours. Il remplace le tiroir Sommaire actuel. Au téléphone, où le bouton disparaît, on l'ouvre par l'entrée « Sections » du menu du chant. | Planche Q8 et Q17 |
| D10 | Setlists rangées en dossiers automatiques (À venir, Passées, Mes setlists), sans nouvelle donnée. | Planche Q10 |
| D11 | Le popover du métronome a deux onglets : Métronome (qui part du tempo du chant) et Diapason. L'accordeur viendra plus tard. | Planche Q11 |
| D12 | Un chant se joue seul depuis le panneau Chants : le lecteur est l'écran racine. Cela lève, dans l'app Musiciens, la décision du 20/09. | Planche Q12 |
| D13 | L'app s'ouvre sur le dernier chant ouvert, à sa page. À la toute première ouverture, sur le panneau Setlists, dossier « À venir ». | Planche Q13 |
| D14 | Modes d'affichage Pages (par défaut) et Défilement. | Planche Q4 |
| D15 | Disposition : panneaux de 323 px, épinglés en paysage et à l'ordinateur, en tiroir en portrait et au téléphone ; Sections et Annoter quittent la barre quand la place manque. Au téléphone, une rangée d'îlots. C'est la présentation du Mac ramenée à la largeur (Timothée : « pour ipad et iphone c'est très similaire juste la taille du responsive qui change »). | Planche, relevé § 12 et § 14 |
| D16 | Le mode louange reste sans animation de page ; seuls les panneaux, les tiroirs et les popovers bougent, sur un ressort sans rebond. | Planche Q19, décision du 11/11 |
| D18 | **Noms** : l'app principale s'appelle **GCC**, l'app des musiciens **GCC Louange**. | Timothée 06/12 (« L'application principale s'appelle GCC, l'application des musiciens GCC Louange ») |
| D19 | **Les réglages du lecteur sont gardés sur le compte**, pas sur l'appareil : ils suivent d'une adresse et d'un appareil à l'autre. | Timothée 06/12 (« On garde sur le compte on est en train de migrer la db ») |
| D20 | Choristes et présidence perdent le mode louange avec D5 ; ils gardent la vue Partitions des setlists dans GCC. | Timothée 06/12 (« pour les choristes et présidence je suis d'accord ») |
| D17 | Raccourcis par touches simples hors d'un champ de saisie (C Chants, S Sections, L Setlists, O Outils, / Rechercher), jamais ⌘ seul. | Planche Q18, règle des quatre systèmes |

Les autres propositions de la planche (filtres du panneau Chants, ligne 2 de l'îlot central, contenu des Options)
sont reprises au § 4 telles qu'écrites dans la planche (« le reste je suis d'accord »).

### Critères de succès

1. Sur l'adresse de l'app Musiciens (en local : `/musiciens`, § 4.1), un musicien connecté arrive sur le dernier chant
   ouvert, en plein écran. Un toucher au centre affiche et masque les trois îlots.
2. Chants, Sections, Setlists, Options d'affichage, menu du chant, Rechercher, Métronome et Outils s'ouvrent depuis
   leur bouton, aux quatre dispositions et à 1 440 px, comme sur la planche.
3. Chaque personnalisation du mode louange actuel (§ 4.3) se retrouve dans les Options d'affichage ou dans Outils ›
   Réglages, avec le même effet. Couleur des accords et couleur des boutons comprises.
4. Une setlist créée ou modifiée dans l'app Musiciens apparaît dans l'app principale, et inversement.
5. Un compte qui n'est pas musicien (`estMusicien` faux) ne voit que l'écran « Réservé aux musiciens » et le lien vers GCC.
6. Le site principal n'ouvre plus le mode louange : `?louange=1` et tous les boutons « Mode louange » mènent à l'app
   Musiciens (§ 4.5). Sur iPhone, une feuille explique d'ouvrir l'app depuis l'écran d'accueil.
7. L'espace Musiciens (Accords, Harmonie, Théorie musicale, RD-2000) ne figure plus dans la navigation du site
   principal ; ses adresses renvoient vers l'app Musiciens.
8. Tests Playwright sur les trois appareils ; specs d'agencement dans `SPECS_GRAND_ECRAN` (cinq projets).

## 2. Hors champ

- Hébergement et domaine : nom de domaine, Cloudflare, mini-PC, configuration Vercel du sous-domaine. Timothée seul,
  après accord avec les branches `feature/ui-apple-design-containter`, `database_migration` et `infra/containerisation-app`.
- Migration de la base, session de connexion commune aux deux adresses.
- Accordeur (micro), enregistreur, suivi du meneur (Cue), pédalier et MIDI, Magasin, Scanner, liens et boutons sur la
  page, recadrage, PDF, moniteur externe : comme le 08/11, rien de cela n'est repris.
- Annotation : elle garde son fonctionnement actuel (« Ma partition », lot MP). Le bouton Annoter de la barre ouvre le
  crayon d'aujourd'hui, sans nouvel outil.
- Tests sur Safari (WebKit) : la consigne du 14/09 tient (Chromium) ; le regard sur iPhone et iPad se fait sur le Mac
  avec `agent-browser`, hors de cette spec.

## 3. Ce que dit le code (vérifié le 06/12/2026)

- **Le mode louange n'a pas de route.** Il s'ouvre par `?louange=1` sur `/setlists/[id]`
  (`src/app/setlists/[id]/_hooks/useEntreeLouange.ts:4-15`), état `performanceMode`
  (`SetlistDetailClient.tsx:283`, `:1919`, `:1949`, rendu `:2643`, changement de setlist `:2692`).
- **Entrées du mode louange dans le site principal** : bouton de la page setlist (`SetlistDetailClient.tsx:2214-2224`),
  « Pour moi » de l'accueil (`src/components/accueil/PourMoi.tsx:90`), Mes services
  (`src/components/mesServices/DetailService.tsx:150`), aperçu de setlist (`src/components/setlists/ApercuSetlist.tsx:111`).
  La page d'un chant n'a pas de bouton.
- **Aucune garde ne ferme le mode louange aujourd'hui** : le bouton s'affiche pour qui voit la setlist. La phrase de
  Timothée (« les non musiciens n'ont pas accès au mode louange ») est donc une règle **à poser** (T1), pas un état
  existant. Des choristes et la présidence l'utilisent peut-être aujourd'hui : le rôle « Je joue » propose
  présidence et choriste (`src/lib/performance/roleCompte.ts:2-12`). Voir Q1.
- **Qui est musicien** : `estMusicien` (`src/lib/access.ts:676-683`) = admin, organigramme `org.musicien`, ou un
  service du planning dont le rôle est dans `ROLES_INSTRUMENT` (`access.ts:670`). Elle « ne ferme aucune page » ; elle
  sert seulement à afficher l'espace Musiciens (`src/lib/harmonie/useHarmonie.ts:65`).
- **Espace Musiciens** : `ENTREES_MUSICIENS` (`src/lib/navigation.ts:98-111`) vers `/accords`, `/harmonie`,
  `/harmonie/cours`, `/harmonie/rd2000` ; sélecteur d'espace (`src/components/layout/SelecteurEspace.tsx:24`).
- **Aucune lecture de l'hôte** : ni `proxy.ts` ni `middleware.ts`, rien qui lise `host`. Manifeste unique
  (`src/app/manifest.ts:8-14`, `start_url` `/planning/`, `scope` `/`) ; service worker `gcc-louange-v6` (`public/sw.js:34`).
- **Réglages du mode louange** : presque tous dans `localStorage`, donc liés à l'adresse (relevé § 4.3).

## 4. Cadrage

### 4.1 Une porte par adresse, un seul code

- Les écrans de l'app Musiciens vivent sous `src/app/musiciens/` (route `/musiciens`, et `/musiciens/setlists/[id]`
  pour l'entrée dans une setlist).
- Un `src/proxy.ts` (le nom du middleware dans Next 16) lit l'hôte. Le sous-domaine (`musiciens.` suivi du domaine,
  valeur dans une constante) réécrit `/` vers `/musiciens`. Il renvoie vers le site principal tout chemin hors de
  `/musiciens`, des chants, des fichiers et de l'API.
- Sur le domaine principal, `/musiciens` reste ouvert : c'est l'adresse de test en local (`localhost:3000/musiciens`).
  C'est aussi l'adresse de secours tant que le sous-domaine n'existe pas.
- Un manifeste par porte : **GCC Louange** (D18 ; nom chinois proposé « GCC 敬拜 », Q2), `start_url` `/musiciens`,
  `scope` `/musiciens`, icône à part. Le site principal s'appelle **GCC** : son manifeste l'est déjà
  (`src/app/manifest.ts:8`), mais `src/app/layout.tsx:19-24` dit encore « GCC Louange » (titre, `applicationName`,
  `appleWebApp.title`) : à renommer en « GCC » en T1, sans quoi les deux apps installées portent le même nom.
- Service worker : le même fichier, enregistré par chaque porte. Tout changement de stratégie oblige à changer la
  version du cache (CLAUDE.md, PWA ; lire référence § PWA avant).

### 4.2 Accès

- `estMusicien` devient une garde de page pour `/musiciens` (D5).
  - **Non-musicien** : écran « Réservé aux musiciens · 仅限乐手 », avec le lien « Ouvrir GCC ».
  - **Non connecté** : la connexion habituelle.
- **Règle Firestore** : rien ne change. Les setlists et les chants se lisent comme aujourd'hui ; la garde est côté
  client, comme `canSeeSetlist` (choix assumé du CLAUDE.md). `access.ts` n'est pas modifié, il est seulement utilisé.

### 4.3 Personnalisations reprises (D3), à inventorier en T5

T5 commence par la liste complète, tirée du code, et la recopie dans le § 7. Relevé du 06/12 :

| Réglage | Libellé | Stockage | Va dans |
|---|---|---|---|
| Thème | `performance.theme` | `perf-theme` (`hooks/useThemeScene.ts:8`) | Options › Thème (+ Sépia, D7) |
| Couleur des boutons | `performance.iconColor` | `perf-couleur-icones[-uid]` (`src/lib/performance/couleurIcones.ts`) | Options › Couleurs |
| Couleur des accords | `couleurAccords.titre` | `src/lib/couleurAccords` (à lire) | Options › Couleurs |
| Disposition (style de la partition) | `dispositions.titre` | `perf-disposition` (`src/lib/dispositionPref.ts`) | Options › Mise en page |
| Taille du texte | `performance.text` | `perf-font-scale` (`src/lib/fontScalePref.ts`) | Options |
| Deux colonnes, demi-page | `performance.twoColumns`, `halfPage` | `perf-two-columns`, `perf-demi-page` | Options › Mode d'affichage |
| Paroles, accords, pinyin, 简谱 | `performance.lyrics`, `chords`, `pinyin`, `jianpuSheet` | `perf-hide-lyrics`, `usePreferencesAffichage.ts` | Options › Vue |
| Partition | `performance.partition` | `perf-partition` | Options › Vue |
| Ordre des sections | `performance.sectionOrder` | à lire | Options › Vue |
| Capo, tonalité | `performance.capo`, `key` | `perf-capos`, `perf-personal-keys` | Menu du chant |
| Rôle « Je joue » | `performance.rolePrompt` | `perf-role-preset-uid` | Outils › Réglages |
| Idées d'harmonie | `performance.ideesHarmonie` | `perf-idees-harmonie-uid` | Outils › Ce chant |
| Annotations, crayon | `performance.annotations` | `annot-*`, `perf-barre-vue` | Bouton Annoter |
| Transitions, raccourcis, notation | `performance.transitions`, `shortcuts` | à lire | Outils › Réglages |
| Métronome | `performance.metronome` | à lire | Popover Métronome |

**Réglages sur le compte (D19).** Un seul module, `src/lib/performance/reglagesCompte.ts`, lit et écrit tous les
réglages du tableau ; `localStorage` ne sert plus que de cache pour l'ouverture hors ligne et le premier affichage.
C'est le seul point à changer quand la migration de la base (branche `database_migration`, en cours) sera fusionnée.
Où les écrire :
- si `database_migration` est fusionnée avant T5, dans son stockage ;
- sinon, dans un document `users/{uid}/reglages/louange`, lisible et modifiable par son seul propriétaire. Cette
  règle s'écrit dans `firestore.rules`, en double avec `access.ts` s'il le faut, et **Timothée la publie à la main**.
Au premier lancement, les valeurs déjà sur l'appareil (l'adresse GCC) ne passent pas à la nouvelle adresse. On les
envoie sur le compte depuis GCC, à la première ouverture qui suit T5 ; l'app Louange les y retrouve.

### 4.4 Ce que l'app Musiciens reprend du mode louange

Le lecteur reste `PerformanceMode` et ses pages (`PageTexte`, `PageScan`, `DemiPage`) : on change le cadre, pas la
mise en page des chants. On remplace :
- `BarreHaut`/`BarreBas` par les trois îlots et la barre de points ;
- `MenuLouange`/`ContenusMenus` par les Options d'affichage, le menu du chant et Outils ;
- `FeuilleDeRoute` (le sommaire) par le panneau Sections ;
- `TousLesChants` par le panneau Chants.

Rien n'est copié : un composant sert aux deux portes tant que le site principal le garde, puis il reste à la seule
app Musiciens.

### 4.5 Ce que perd le site principal (D6)

- Bouton « Mode louange » d'une setlist, « Pour moi », Mes services, aperçu de setlist : ils deviennent « Jouer dans
  l'app Musiciens ».
  - Sur Android et sur ordinateur : un lien vers `/musiciens/setlists/[id]` sur l'adresse Musiciens.
  - Sur iPhone et iPad (app installée) : une feuille « Ouvrez GCC Musiciens depuis votre écran d'accueil ». La
    setlist est déjà en tête de ses récentes (planche, bande 8).
  - Le bouton reste montré aux seuls musiciens (D5).
- `?louange=1` renvoie vers l'app Musiciens.
- Navigation : `ENTREES_MUSICIENS` et l'espace « musiciens » du sélecteur quittent le site principal. `/accords` et
  `/harmonie/*` renvoient vers leur place dans l'app Musiciens (Outils). Le dictionnaire d'accords reste ouvert
  depuis le panneau d'un accord d'un chant (planche, bande 9).
- La vue Liste et la vue Partitions d'une setlist restent dans le site principal (lot AP) : elles servent à
  préparer et à lire, pas à jouer. Voir Q4.

### 4.6 Ordre de mise en ligne

1. Les tranches T1 à T8 ajoutent l'app Musiciens sans rien retirer : elle est en ligne à `/musiciens` dès que
   Timothée pousse sur `main`.
2. Timothée branche le sous-domaine (hors champ).
3. T9 retire le mode louange et l'espace Musiciens du site principal. T9 ne part sur `main` qu'après l'étape 2.

## 5. Tranches

Chaque tranche : un commit, sa ligne d'Avancement (§ 7) avec la durée des tests, puis la suivante, dans la même
session (refonte du 11/12/2026, `docs/fonctionnement.md`). Tests des
specs touchées et voisines, sur trois appareils ; specs d'agencement ajoutées à `SPECS_GRAND_ECRAN` (cinq projets).

### T1 — La porte : route, proxy, manifeste, garde
- Ajouter `src/app/musiciens/` : une page qui monte le lecteur existant sur le dernier chant ouvert (D13) et l'écran
  « Réservé aux musiciens » (§ 4.2).
- Ajouter `src/proxy.ts` (§ 4.1), le manifeste de la porte et l'enregistrement du service worker sur `/musiciens`.
- Ajouter les libellés FR et 中文. Renommer le site principal « GCC » dans `layout.tsx` (D18).
- Tests : un musicien voit le lecteur, un non-musicien voit l'écran réservé ; le proxy réécrit un hôte `musiciens.*`
  (en-tête `Host` simulé) ; le manifeste de la porte est servi.

### T2 — Lecteur plein écran et barre en trois îlots
- Remplacer les barres du mode louange, dans l'app Musiciens seulement, par les trois îlots (D1).
- Toucher au centre pour afficher ou masquer les barres ; ajouter la barre de points.
- Retirer Sections et Annoter quand la place manque (D15). Ligne 2 de l'îlot central : l'auteur pour un chant seul,
  la position dans la setlist sinon.
- Dessiner nos propres icônes (planche, bande 1).
- Tests : îlots et boutons aux quatre dispositions et à 1 440 px ; toucher au centre ; aucune animation de page.

### T3 — Panneau Chants
- 323 px ; épinglé en paysage et à l'ordinateur, tiroir sur voile ailleurs (D15).
- Six filtres (Tous, Récents, Auteurs, Thèmes, Langue, Tonalité) ; index qui mêle lettres et caractères chinois ;
  bouton (i) des métadonnées.
- Un chant se joue seul (D12).
- Tests : filtres, index, épinglé ou tiroir selon la largeur, chant seul ouvert.

### T4 — Panneau Setlists
- Dossiers automatiques (D10), setlist ouverte, réordonner.
- Créer une setlist, la renommer ; feuille « ajouter un chant » à deux volets (un volet et un segmenté au téléphone).
- Toucher un chant de la setlist ouvre le lecteur dans cette setlist ; la dernière page propose « Ensuite : … ».
- Écritures par les fonctions d'aujourd'hui (`src/lib/firebase/`), aucun nouveau champ.
- Tests (Firestore simulé, `tests/helpers/fakeSession.ts`) : création, réordre, ajout ; la setlist apparaît sur
  `/setlists/[id]`.

### T5 — Options d'affichage
- D'abord, recopier au § 7 la liste complète des personnalisations (§ 4.3).
- Module `reglagesCompte.ts` et stockage sur le compte (D19) ; envoi des valeurs de l'appareil depuis GCC. Si la
  règle Firestore est nécessaire : l'écrire et le dire à Timothée, qui la publie.
- Dépoli plein écran et colonne de 246 px ; blocs Mode d'affichage, Options, Vue, Couleurs (accords, boutons),
  Thème (Clair, Sombre, Sépia), taille du texte.
- Segments actifs dans une piste sombre (correction de la critique de la planche).
- Le mode Défilement (D14) est neuf : s'il pèse trop, il passe en T5 bis (Q5).
- Tests : chaque réglage garde son effet d'aujourd'hui ; le sépia est mesuré (contraste des `--sec-*`, zone gelée :
  le dire, ne pas les changer).

### T6 — Menu du chant, Sections, Rechercher
- Menu du chant : Tonalité et capo, Ma version, Marquer la page, Ajouter à la setlist en cours ou à une autre,
  Afficher dans les chants, Sections (au téléphone).
- Panneau Sections : structure en couleurs et sommaire de la setlist (D9). Il remplace `FeuilleDeRoute` dans l'app.
- Rechercher : récents, puis tous les chants ; avec une requête, ce chant puis les résultats.
- Tests : chaque entrée du menu, saut de section, recherche FR et 中文.

### T7 — Métronome et Diapason
- Popover à deux onglets (D11) ; le métronome part du tempo du chant (inventaire § 3.6 : départ à 72 à corriger) ;
  l'icône suit l'onglet.
- Diapason : la note de départ du chant, jouée.
- Tests : ouverture, tempo du chant, onglet gardé.

### T8 — Outils
- Tiroir droit de 280 px (D4) : Ce chant (Annoter, Ma version, Idées d'harmonie) ; Musiciens (Accords, Harmonie,
  Théorie musicale, RD-2000, filtrés par les accès) ; Pratique (Métronome, Diapason, Hors-ligne) ; Réglages ;
  « Ouvrir GCC » (avec « s'ouvre dans Safari » sur iPhone).
- Les pages Accords et Harmonie s'ouvrent dans l'app Musiciens, sous `/musiciens/...`, avec un retour au lecteur.
- Raccourcis clavier (D17).
- Tests : chaque entrée ; accès filtrés ; raccourcis hors des champs de saisie.

### T9 — Retrait du site principal (ne part sur `main` qu'avec le sous-domaine, § 4.6)
- Appliquer le § 4.5 : boutons → « Jouer dans l'app Musiciens », feuille iPhone, `?louange=1` renvoyé, espace
  Musiciens retiré de la navigation et du sélecteur, adresses `/accords` et `/harmonie/*` renvoyées.
- Le code du mode louange qui ne sert plus qu'à l'app Musiciens y reste ; rien n'est supprimé hors des entrées.
- Tests : plus aucune entrée du mode louange dans le site principal (accueil, setlist, Mes services, aperçu) ;
  renvois ; les specs du mode louange existantes passent sur `/musiciens`.
- Fin de lot : specs du lot et des pages touchées ; la suite complète attend la fin des chantiers (CLAUDE.md).

## 6. Questions

Chacune a une proposition, qui vaut si personne ne répond autrement (décision déléguée possible, CLAUDE.md).

- ~~Q1 — Choristes et présidence~~ : **tranché** (D20).
- **Q2 — Nom chinois et icône de GCC Louange** (le nom français est tranché, D18). Proposition : « GCC 敬拜 », et
  l'icône de GCC avec une pastille (dessin en T1).
- ~~Q3 — Réglages remis à zéro~~ : **tranché**, gardés sur le compte (D19, § 4.3).
- **Q4 — Vue Partitions des setlists dans le site principal.** Proposition : elle reste (lecture et préparation) ;
  seul le mode louange part.
- **Q5 — Mode Défilement.** Proposition : en T5 s'il tient dans la tranche, sinon dans une tranche T5 bis ajoutée au
  lot sans nouveau go.

## 7. Avancement

| Date | Tranche | Commit | Tests (durée) | Note |
|------|---------|--------|---------------|------|
| 06/12/2026 | Spec | — | — | Écrite après le go de Timothée. Attend le go pour coder. |
| 11/12/2026 | Go | — | — | Go de Timothée pour ce lot seul (« juste pour l'app musicien ») ; il le lance dans une session neuve, **en local** sur son Mac (Claude Desktop), pour regarder Safari d'iPhone et d'iPad dans le simulateur iOS. Domaine et base pas encore branchés : tout se code et se teste en local (`/musiciens`, Firestore simulé). Q2, Q4, Q5 : propositions appliquées. Le back-office (Coulisses) attend. |
| 06/12/2026 | Spec | — | — | Réponses de Timothée : noms GCC / GCC Louange (D18), réglages sur le compte (D19), choristes et présidence (D20). |
| 11/12/2026 | Go | — | — | Go de Timothée pour T1 à T9 (« Rien n'est branché (ni domaine ni base) : tout se code et se teste en local. Ne pousse pas sur main. »). Branche `sous-domaines`. Décision déléguée (session « App Musiciens T1-T9 », 11/12) : Q2 selon la proposition (« GCC 敬拜 », icône à pastille, dessinée plus tard : T1 garde l'icône de GCC) ; Q4 et Q5 selon leurs propositions. |
| 11/12/2026 | T1 — La porte | (ce commit) | `app-musiciens-porte` 15/15 (19 s) ; voisines louange (tous les chants, toutes setlists, sommaire, pupitre) 122/122 (4 min 18) | `/musiciens` (garde `estMusicien`, reprise du dernier chant, liste provisoire des setlists à venir), `/musiciens/setlists/[id]` (lecteur seul), `src/proxy.ts` + `src/lib/musiciens/porte.ts`, manifeste « GCC Louange » (icône de GCC en attendant Q2), site principal renommé « GCC » dans `layout.tsx`. Le service worker est enregistré par le layout racine, donc aussi sur `/musiciens`. `trailingSlash` : `/planning` est d'abord redirigé par Next (308) avant le proxy. |
| 11/12/2026 | T2 — Îlots | (ce commit) | `app-musiciens-ilots` 20/20 sur cinq projets (49 s) ; `app-musiciens-porte` + `louange-tous-les-chants` 68/68 sur trois appareils, un échec déjà présent avant la tranche (`louange-tous-les-chants:55`, téléphone, instable) (2 min 43) | `Ilots`, `BarrePoints`, `Icones` (nos dessins, planche bande 1) dans `src/components/musiciens/` ; `PerformanceMode` prend `app` et remplace `BarreHaut`/`BarreBas` par eux. Ligne 1 « Titre, p. X de Y » ; ligne 2 : position dans la setlist, l'auteur pour un chant seul, « p. X de Y » au téléphone. Au téléphone, Sections et Annoter quittent la barre. En attendant leurs panneaux, les boutons ouvrent les menus du mode louange (Chants et Rechercher : onglet « Tous les chants » ; chevron : Repères). Le point couleur du service de la ligne 2 n'est pas repris. |
| 11/12/2026 | T3 — Panneau Chants | (ce commit) | `app-musiciens-chants` + `app-musiciens-ilots` 35/35 sur cinq projets (1 min 30) ; `app-musiciens-porte` 15/15 | `PanneauLateral` (cadre sombre 323 px : épinglé dès 1 000 px en paysage, la page se pousse ; tiroir sur voile ailleurs ; ressort sans rebond, rien sous « mouvement réduit »), `PanneauChants` (six filtres, index lettres + une partie des caractères chinois, fiche (i) en lecture avec lien vers la page du chant), route `/musiciens/chants/[slug]` (`LecteurChantSeul`, tonalité recommandée), `src/lib/musiciens/memoire.ts` (dernier chant, récents, panneau épinglé gardé d'une adresse à l'autre). Dans l'app, Échap ne quitte plus le lecteur. La liste montre la tonalité recommandée (sinon d'origine) du catalogue. |
| 11/12/2026 | T4 — Panneau Setlists | (ce commit) | `app-musiciens-setlists` + `-porte` + `-chants` 50/50 sur cinq projets (1 min 30) | `PanneauSetlists` : dossiers À venir (date ≥ aujourd'hui), Passées (40 dernières), Mes setlists (privées) ; setlist ouverte, toucher un chant l'ouvre dans le lecteur (même setlist : saut de page) ; réordonner (boutons monter / descendre plutôt qu'un glisser, utilisables au toucher et au clavier), renommer, ajouter un chant (feuille à deux volets, un segmenté au téléphone), créer une setlist privée (`window.prompt` pour le nom). Écritures par `updateSetlist` / `createSetlist`, aucun nouveau champ. Accueil `/musiciens` sans dernier chant : ce panneau sur « À venir » (D13). Une setlist jouée qui change est relue (rechargement). Corrigé : le fond de la garde (valeur HSL brute, transparente). |
| 11/12/2026 | Consigne | — | — | Timothée, pendant T5 : « vu que c'est juste pour les musiciens tu peux retirer les vues présidence et choriste et quand un musicien va dans l'app musicien c'est directement sur sa vue à lui ». Dans l'app, « Je joue » ne propose plus que Pianiste, Guitariste, Batteur ; chaque ouverture du lecteur applique la vue de l'instrument du musicien (`vueMusicien` : son rôle au planning du service s'il est instrumentiste, sinon son premier instrument du profil, sinon Pianiste), sans la question de première entrée. Le site principal garde les cinq vues. |
| 11/12/2026 | T5 — Options d'affichage | (ce commit) | `app-musiciens-*` 93/93 sur cinq projets (2 min 57), dont la nouvelle spec `app-musiciens-options` et un test de la vue du musicien ; voisines `louange-barre-titre`, `louange-je-joue`, `couleur-accords` 430 réussis, 8 sautés par leurs conditions, sur trois appareils (10 min 18) | **Inventaire des personnalisations** (relevé du code, clés `localStorage`, suffixe `-<uid>` quand elles existent par compte), toutes suivies par `src/lib/performance/reglagesCompte.ts` : thème `perf-theme` et sépia `perf-sepia` (nouveau) ; couleur des boutons `perf-couleur-icones` ; couleurs des accords `accords-couleurs` ; notation des accords `accords-notation` ; disposition `disposition` ; taille du texte `perf-font-scale` ; deux colonnes `perf-two-columns` ; demi-page `perf-demi-page`, `perf-demi-page-part` ; paroles `perf-hide-lyrics` ; pinyin `gcc.showPinyin` ; partition (ordre joué, unique, structure) `partition-layout` ; 简谱 `jianpu-sheet-pref` ; capo `perf-capos` ; tonalités personnelles `perf-personal-keys` ; rôle « Je joue » `perf-role-preset`, `perf-role-asked` ; idées d'harmonie `perf-idees-harmonie` ; métronome `perf-metronome`, `perf-metro-decompte`, `-son`, `-volume`, `-entrainement` ; annotations `annot-doigt-libre`, `annot-barre-position`. Laissés sur l'appareil : les annotations elles-mêmes (`annot-*` par chant, déjà à part), `perf-barre-vue` (état d'interface). **Compte** : document `users/{uid}/reglages/louange` (champ `valeurs`, texte JSON) ; la garde de l'app le lit avant le lecteur (4 s au plus), le compte l'emporte ; ensuite l'app envoie chaque changement (contrôle toutes les 3 s, à la sortie et quand l'onglet passe en arrière-plan) ; le site GCC envoie une fois les valeurs de l'appareil (`EnvoiReglagesCompte`, musiciens seulement, 15 s après l'ouverture, si le compte n'a rien). **`firestore.rules` : nouvelle règle `users/{uid}/reglages/{doc}` (lecture et écriture par le seul propriétaire), à publier à la main par Timothée** ; aucune permission client (`access.ts`) n'est en jeu. **Options** : dépoli plein écran, colonne de 246 px ; Pages (deux colonnes, demi-page, thème Clair → Sombre → Sépia), Vue (ordre joué, unique, structure ; Texte / 简谱), Contenu (accords, paroles, pinyin), Couleurs (accords, boutons, style), taille A− / A+. **Sépia** : fond #f7f1e3 ; contraste des `--sec-*` sur ce fond (zone gelée, non modifiés) : intro 3,71, couplet 3,70, pré-refrain **2,76** (3,11 sur blanc), refrain 3,39, pont 4,45 — le pré-refrain passe sous 3 : à trancher par Timothée. **Défilement (D14) : reporté en T5 bis** (décision déléguée, 11/12 : un mode de lecture neuf, qui touche la pagination de tout le lecteur ; T5 était déjà lourde). |
| 11/12/2026 | T6 — Menu du chant, Sections, Rechercher | (ce commit) | `app-musiciens-*` 128/128 sur cinq projets (4 min 08), dont la nouvelle spec `app-musiciens-sections` (7 tests) | **Menu du chant** (`MenuChant`, popover sombre `PopoverIlot` sous le chevron) : Tonalité et capo (la fenêtre de l'armure, extraite en `FenetreTonalite` et rendue en sombre dans le menu ; l'armure du site principal n'a pas changé), Ma version (la feuille « ma structure » de la vue Partitions, ouverte par-dessus le lecteur ; dans une setlist seulement), Marquer la page, Ajouter à « setlist lue » (chant seul : la dernière setlist vue), Ajouter à une setlist… (le panneau Setlists, dont une setlist ouverte offre « Ajouter ici »), Sections (téléphone et panneau épinglé), Afficher dans les chants (le panneau Chants montre le chant lu, en vue). **Sections** (`PanneauSections`, à gauche comme Chants et Setlists) : onglets Sections (pastille de la couleur, numéro de page dans le chant), Repères (pages marquées, retirables), Setlist (sommaire ; absent pour un chant seul). **Rechercher** (`Rechercher`) : décision déléguée, 11/12 (pas dessiné sur la planche) : popover sombre de 340 px sous le bouton ; sans requête, cinq récents puis tous les chants ; avec une requête, « Ce chant » (sections dont les paroles ou le pinyin la contiennent, sans accents : un toucher saute à la page) puis les chants (mêmes clés et seuil que la page Chants, pinyin collé compris). Un chant touché se joue seul (D12), comme dans le panneau Chants. Pages marquées : par chant, rang de la page dans le chant, clé `perf-pages-marquees` ajoutée aux réglages du compte (D19). Polices chinoises régénérées (`build-fonts.py`). |
| 11/12/2026 | T7 — Métronome et Diapason | (ce commit) | `app-musiciens-metronome` 10/10 sur cinq projets (25 s), `-ilots` 20/20 ; voisines `metronome-panneau`, `-son`, `-entrainement`, `armure`, `key-selector`, `louange-menus`, `setlist-tonalite-perso`, `app-musiciens-sections` sur trois appareils : 379 réussis, 10 sautés, 16 échecs (14 min) : 15 **déjà présents avant le lot** (`metronome-son` :183 et :223, `metronome-entrainement` :339, :360, :378 : le test cherche « Fermer le métronome » dans le corps du panneau, il est dans l'en-tête du menu ; vérifié avec l'ancien `PanneauMetronome` ; tâche proposée à part) et 1 instable (`setlist-tonalite-perso` (d), tablette, vert à la relance) | Popover sombre sous le bouton (`PopoverMetronome`), onglets Métronome et Diapason (D11) ; l'onglet est gardé sur l'appareil et l'icône de l'îlot le suit. Métronome : le panneau du mode louange (`PanneauMetronome`, corps seul avec `sansCadre`), en sombre, sa couleur de boutons gardée lisible sur la surface sombre (corrigé : « Marche » noir sur noir, mesuré dans le test). **Départ à 72** (inventaire § 3.6) : vérifié, le métronome part déjà du tempo du fichier (`useTempoChant`) ; 72 ne sert qu'aux chants sans `{tempo}` (153 sur 386). Test : ♩ 92 sur 一切歌颂赞美. **Diapason** : décision déléguée, 11/12 : les `.cho` ne portent pas la première note de la mélodie ; le diapason joue la tonique de la tonalité jouée (sinon la 440), son doux de 2,5 s (Web Audio, contexte commun), et une rangée des douze notes pour en jouer une autre. |
| 11/12/2026 | T8 — Outils | (ce commit) | `app-musiciens-*` 158/158 sur cinq projets (5 min 11), dont la nouvelle spec `app-musiciens-outils` ; voisines `accords-page`, `harmonie-catalogue`, `harmonie-cours`, `harmonie-cours-lecture`, `rd2000`, `pages-en-grand-harmonie`, `agencement-v18-harmonie`, `espace-musiciens`, `louange-harmonie` sur trois appareils : 351 réussis, 33 sautés par leurs conditions (5 min 06) | **Outils** (`PanneauOutils`, tiroir droit de 280 px, toujours sur voile) : Ce chant (Annoter, Ma version, Idées d'harmonie en interrupteur), Musiciens 乐手 (`entreesMusiciens` : Accords pour tout musicien, Harmonie et Théorie avec piano ou guitare, RD-2000 avec piano), Pratique (Métronome et Diapason ouvrent le popover sur leur onglet ; Hors-ligne copie les setlists à venir avec `ecrireCopie` et le précache du service worker, pages de l'app comprises), Réglages (la marge Affichage du mode louange, « Je joue » et les autres réglages), « Ouvrir GCC » (l'hôte sans `musiciens.`, `/planning/` en local ; « s'ouvre dans Safari » sur iPhone installé). **Accords et Harmonie dans l'app** : routes miroir sous `src/app/musiciens/(outils)/` (elles ré-exportent les pages et layouts du site), barre « ‹ Lecteur » vers le dernier chant ; les liens et la lecture de l'adresse des composants Accords et Harmonie passent par `src/lib/musiciens/prefixe.ts` (`usePrefixeMusiciens`, `useCheminSansPrefixe`) pour rester dans l'app. Laissé tel quel : le paramètre `depuis` du dictionnaire (reconnu sur `/songs/[slug]` seulement). **Raccourcis** (D17) : C, S, L, O, / hors champ de saisie, sans ⌘ ni Ctrl, rien quand une fenêtre est ouverte ; dans l'app, « / » n'ouvre plus le menu « Tous les chants » du mode louange. Infobulles avec la touche. |
| 11/12/2026 | T9 — Retrait du site principal | (ce commit) | `app-musiciens-retrait` 24/24 sur trois appareils (56 s), sur un troisième serveur de test (`BASE_URL_RETRAIT`, port + 2, interrupteur allumé) ; voisines interrupteur éteint (`pages-en-grand-accueil`, `-mes-services`, `-setlists`, `back-office-espace`, `app-musiciens-porte`, `louange-toutes-setlists`) 446 passés, 152 ignorés par disposition, 0 échec (6 min 36) | **Décision déléguée, 11/12** : le retrait passe derrière un interrupteur, `NEXT_PUBLIC_APP_MUSICIENS` (`src/lib/musiciens/retrait.ts`), **éteint par défaut**, sur le modèle de `BACK_OFFICE`. Raison : la branche peut aller sur `main` sans rien retirer en ligne ; Timothée pose la variable sur Vercel une fois le sous-domaine branché (§ 4.6). Allumé : « Mode louange » de Pour moi, Mes services, l'aperçu et la page setlist devient « Jouer dans l'app Musiciens » (`JouerDansApp.tsx`), aux seuls musiciens, lien vers `/musiciens/setlists/<id>/` sur l'hôte `musiciens.<domaine>` (même hôte en local) ; iPhone et iPad installés (`navigator.standalone`) : feuille « Ouvrez GCC Louange depuis votre écran d'accueil » (nom de l'app installée, D18) et le compte retient `musiciens-dernier` (ajouté aux réglages suivis), donc l'app s'ouvre sur la setlist ; la planche disait « en tête des Récents », l'app n'a pas de liste Récents de setlists. `?louange=1` renvoie à l'app (`?chant=` compris) ; l'espace Musiciens quitte le sélecteur ; le proxy renvoie `/harmonie…` et `/accords` vers `/musiciens/…`, `/accords?accord=…` (panneau d'un accord) reste. Limite : une app installée restée ouverte en arrière-plan ne relit pas le compte au retour, elle reste sur son chant. **Écart avec la spec** : les specs existantes du mode louange restent sur `?louange=1`, interrupteur éteint ; elles passeront sur `/musiciens` quand l'interrupteur sera allumé pour de bon. Le code du mode louange reste (rien supprimé hors des entrées). |
| 11/12/2026 | T5 bis — Défilement | — | — | **Reporté, décision déléguée, 11/12** : la page lue est rendue par un seul bloc accroché à `layout[currentPage]` dans `PerformanceMode` (3 400 lignes), dont dépendent annotations, demi-page, pastille « Ensuite » et clés de page ; un défilement continu demande de rendre toutes les pages et de dériver la page lue du défilement. La planche le marque « mode neuf, à valider ». Il se fera dans une session à lui, avec une mini-planche si Timothée le souhaite ; d'ici là, les Options d'affichage n'offrent que Pages (la tuile Défilement n'y est pas). |
| 11/12/2026 | Relecture de fin de lot | (ce commit) | `app-musiciens-*` + `pupitre-onglet` 267 réussis, 8 ignorés par leurs conditions (8 min 24) | Relecteur lancé sur Fable, arrêté par la limite mensuelle de ce modèle, relancé sur le modèle de la session. **Corrigé** : (1) `appliquer` pose suffixées du compte les clés que leur module ne lit que par compte (couleurs et notation des accords, idées d'harmonie, mise en page, couleur des icônes, rôle) : sur le sous-domaine (stockage neuf), elles étaient perdues ; (2) connexion sur l'hôte de l'app (`/login`, `/signup`, `/profil` permis par la porte : la session Firebase est rangée par origine) et « Ouvrir GCC » de la garde vers GCC (il retombait sur l'app) ; (3) le Pupitre de l'onglet Setlists passe aussi par « Jouer dans l'app » (interrupteur allumé ; un non-musicien ouvre la setlist) ; (4) une lecture du compte en échec n'envoie plus l'état de l'appareil sur le compte, et un échec d'écriture ne relance plus un PATCH toutes les 3 s ; (5) une poussée n'envoie que les clés changées, posées sur le compte relu (un autre appareil n'est plus écrasé) ; écriture en `keepalive` ; (6) la garde attend de nouveau la lecture du compte quand le compte change ; (7) un îlot ou son raccourci ferme le tiroir Outils ; diapason : le nœud se débranche à l'arrêt voulu. **Non corrigé, signalé** : un compte sans réglages reçoit, à sa première ouverture, ceux de l'appareil, y compris le dernier chant d'un autre compte connecté avant sur le même appareil (rare : appareil partagé). **À faire par Timothée au branchement** : ajouter `musiciens.<domaine>` aux domaines autorisés de Firebase Auth ; sur une adresse `*.vercel.app`, `hoteMusiciens` construirait un hôte inexistant (sans effet tant que l'interrupteur reste éteint hors domaine). |
| 12/12/2026 | Relecture adversariale — corrections | (ce commit) | `app-musiciens-porte`, `-setlists`, `-options`, `-retrait`, `-chants`, `-metronome`, `-outils`, `service-worker` sur les cinq dispositions : 217 passés, 2 échecs `ERR_ABORTED` à la connexion (serveur de test rechargé pendant une modification), rejoués verts dans la suite suivante ; les mêmes specs sans la porte, rejouées en dernier : 189/189 ; suite du 12/12 au soir, 13 specs touchées et voisines sur les trois appareils (cinq dispositions là où elles tournent) : 1 493 passés, 191 sautés par leurs conditions, 3 échecs qui sont un seul test (`inscription-invites.spec.ts:183`, ×3), corrigé puis rejoué 108/108 ; essai réel hors ligne sur build de production (`scripts/rude-epreuve/horsligne.spec.ts`, « l'app Musiciens, après Outils › Hors-ligne, se rouvre sans réseau », hôte 127.0.0.2, téléphone et ordinateur) : 2/2, la setlist puis l'accueil de l'app rouvrent le lecteur sans réseau, scan 简谱 compris ; Safari d'iPhone et d'iPad non essayé (session cloud) | **Rectifie T8** : « pages de l'app comprises » était faux, le service worker écartait `/musiciens/…` ; elles sont maintenant gardées (`CHEMINS_PRECACHE`, relues à chaque demande comme `/setlists/` ; version du cache inchangée, la stratégie est la même). **Rectifie T5** : « toutes suivies » ne vaut pas pour le métronome réglé par chant (`perf-tempo-<id>`, `perf-metro-mesure-`, `-accents-`, `-subdiv-<id>`), qui reste par appareil : limite connue, non corrigée (une clé par chant, et l'effacement ne se propage pas). Corrigé : (1) hors ligne, le compte reconnu musicien à sa dernière visite entre (`musiciens-reconnu`), au lieu de « Réservé aux musiciens » ; (2) un dernier chant qui vise une setlist ou un chant disparu s'oublie (valeur « null », suivie sur le compte) et l'écran offre le retour au panneau Setlists ; (3) réglages : la base n'avance qu'après un envoi réussi, un échec repart au plus tôt 30 s après, et ce qui n'a pas pu partir n'est plus écrasé par le compte au lancement suivant ni quand le compte arrive après les 4 s (`reglages-compte-connues-<uid>`) ; (4) le panneau Setlists réordonne et ajoute depuis la setlist relue à l'instant ; (5) rang du lecteur quand la setlist a une fusion ; (6) `?louange=1` n'envoie plus un non-musicien vers l'app ; (7) `from` de la garde = la page demandée ; proxy limité aux adresses où il agit ; libellé de l'index ; `start_url` avec sa barre finale. Règle `users/{uid}/reglages/{doc}` resserrée (`louange` seul, deux champs) : **à publier par Timothée**. Non fait : le nom chinois au manifeste (le manifeste du site n'en a pas non plus). |
| 12/12/2026 | Vérification à l'œil | (ce commit) | `app-musiciens-*` 232/232 sur cinq projets (5 min) | iPhone 18 Pro et iPad Pro 13 pouces (simulateur, app installée), captures d'ordinateur, transitions filmées. 1 bloquant, 17 points à corriger, des détails : § 8. Rien n'est corrigé ; attend le go de Timothée. |

## 8. Corrections après vérification (12/12/2026)

Relevé fait sans rien corriger. **À coder sur le go de Timothée**, un commit par groupe, dans l'ordre ; montrer le
résultat filmé du groupe 1 avant de continuer. Captures et planches de films, gardées sur le Mac dans
`~/Site partitions/GCCLouange-captures/verification-musiciens/` (hors du dépôt, vrais noms de membres : ne pas les
publier), citées entre crochets. Rangées d'abord sous `test-results/`, elles ont été effacées par une passe Playwright
le 12/12 : les captures d'écran sont des copies réduites, les planches de films sont d'origine.
Les causes viennent de la lecture du code ; « probable » = à prouver avant de corriger.

### Groupe 1 — Transitions (contient le bloquant)

1. **BLOQUANT, tous appareils : tout disparaît quand on ouvre un chant, passe d'un chant à l'autre, ouvre une setlist
   ou lance l'app.** Écran blanc, barres et onglets du site GCC visibles, « Chargement… » puis « Mise en page… », et le
   panneau épinglé rentre de nouveau : environ 1 s en développement, un quart de seconde en production.
   Cause : `src/components/layout/PageTransition.tsx:12` (`key={cleDeTransition(pathname)}` et `page-fade` remontent
   tout à chaque adresse), donc `GardeMusiciens` et le lecteur repartent de zéro. Attendu : dans `/musiciens`, ni
   remontée ni fondu global ; le panneau reste en place ; l'ancien chant reste affiché jusqu'au nouveau ; jamais les
   barres du site. [`anim-06` à `anim-08` (production), `ipad-anim-ouvrir-chant`, `ipad-anim-lancement`]
2. **Panneau épinglé (iPad paysage, ordinateur)** : la page saute d'un coup, le site apparaît derrière, les colonnes se
   chevauchent un instant. Cause : `PerformanceMode.tsx` (`reserveG`, vers 877 et 2425) pose `left` sans animation.
   Attendu : fond opaque derrière, décalage synchronisé avec le panneau. [`ipad-anim-panneau-epingle`, `anim-07`]
3. **Outils › Harmonie et les autres pages `(outils)`** : barre latérale du site par-dessus avant la page.
   [`ipad-anim-harmonie`]
4. **Aucune animation de fermeture** : `PanneauLateral.tsx`, `PopoverIlot.tsx`, `OptionsAffichage.tsx`. Rien sous
   « mouvement réduit », comme à l'ouverture. [`anim-05`]
5. **Première ouverture du panneau Chants** : attente, puis arrivée d'un bloc (montage de toute la liste). Monter la
   liste après l'animation, ou l'alléger. [`iphone-anim-panneau-chants`]

### Groupe 2 — iPhone et iPad

6. **Zoom permis dans l'app** : `ViewportLecture.tsx` ne compte pas `/musiciens` parmi les pages de lecture.
   Conséquences probables : zoom gardé après la connexion (bouton « + » coupé) [`iphone-app-03`], et A+ touché trois fois
   vite qui ne compte qu'une fois (iPad) ou deux (iPhone), alors qu'un toucher lent marche. Revérifier A+ ensuite.
7. **iPhone en paysage, panneau gauche sous la Dynamic Island** : `PanneauLateral.tsx:71` n'a pas les zones sûres
   gauche et droite ; même risque à droite pour Outils. [`iphone-app-41`]
8. **iPhone en paysage, haut des Options coupé et inaccessible** même en défilant : `OptionsAffichage.tsx:142`
   (`items-center` avec `overflow-y-auto`). [`iphone-app-42`]
9. **Options › Style : nom du style choisi noir sur noir** : `PerformanceMode.tsx:3091`
   (`couleur="var(--couleur-icones)"`). [`iphone-app-22`]
10. **Flou en haut de l'iPad** (Timothée : « le flou il va très très bas quand même ») : un effet d'iOS voile titres et
    boutons. Vu pendant toute la session qui a suivi l'installation et la connexion, disparu au relancement.
    [`ipad-app-03`]
11. **Bandeau de l'heure** : blanc au-dessus des panneaux sombres et des thèmes Sombre et Sépia ; sur iPhone, resté noir
    au-dessus d'une page claire après le retour de « Ouvrir GCC ». [`iphone-app-17`, `iphone-app-50`]

    Essayé pour 10 et 11 dans une copie jetable, à ne pas refaire :

    | Essai | Résultat |
    |---|---|
    | `statusBarStyle: "black-translucent"`, icône déjà installée | Aucun effet : le style est fixé à l'installation |
    | Le même, icône réinstallée (iPhone) | **Ramène le flou**, aussi bas : à exclure |
    | Le même, avec une bande fixe unie derrière l'heure | Le flou passe par-dessus |
    | Mode `default`, avec la même bande unie | Le bandeau reste blanc |
    | `theme-color` sombre, au chargement ou en cours de route | Aucun effet, icône déjà installée |
    | Fond de `html` et `body` sombre en cours de route (iPhone) | Aucun effet |

    Pas essayé : `theme-color` et couleurs du manifeste avec une icône réinstallée ; fond sombre dès le premier
    affichage. Hypothèse à vérifier : iOS prend la couleur des éléments fixes qui touchent le haut, et floute quand elle
    n'est pas unie. Si rien ne marche, le dire à Timothée avec les choix possibles.
12. **Connexion dans une fenêtre Safari avec barre d'adresse** : `/login` est hors de la portée `/musiciens` du
    manifeste. Une page de connexion sous `/musiciens`, qui réutilise le formulaire de `src/app/(auth)/login/page.tsx`.
    [`iphone-app-02`, `ipad-app-02`]
13. **Écran déconnecté** : `GardeMusiciens.tsx:41` reprend « Connecte-toi pour voir cette setlist », hors sujet, et le
    lien est trop petit. Un texte à lui, FR et 中文, et un vrai bouton de 44 px. [`ipad-app-01`]

### Groupe 3 — Reprise

14. **L'app rouvre le bon chant, mais à la page 1** (contraire à D13) : `src/lib/musiciens/memoire.ts`, le type
    `Dernier` ne retient pas la page. [`iphone-app-45`, `ipad-app-20`]

### Groupe 4 — Écrans

15. **Zones touchables sous 44 px** : `Ilots.tsx:62` et `:90` (32 × 36 et 34 × 28 px au téléphone), interrupteurs des
    Options (22 × 38), bouton Fermer (36). Agrandir la zone touchable sans casser la barre d'un iPhone étroit.
16. **Aucun réglage de langue** dans l'app (elle suit celle de l'appareil) : `PanneauOutils.tsx`.
17. **Réglages ouvre une feuille claire** d'un autre style, sans Sépia, qui allume le bouton Options et dit « Retenu sur
    cet appareil » : `PanneauOutils.tsx`. [`iphone-app-37`]
18. **Vue Structure : la ligne « Tonalité » passe sous les îlots**, aussi sur ordinateur. [`iphone-app-23`]

### Groupe 5 — Détails

- Setlists : chant joué non surligné ; « retour » depuis une setlist saute le dossier « À venir » ; `window.prompt`
  (`PanneauSetlists.tsx:113`) à remplacer par une fenêtre de l'app ; dire que « Passées » montre les 40 dernières
  (`PASSEES_MAX`) ; bouton retour rogné par `truncate` (`PanneauLateral.tsx:74`).
- Textes : « Pour moi, sur cet appareil » pour une tonalité gardée sur le compte ; « s'ouvre dans Safari » inexact
  (`fr.json:3317`, `zh-CN.json:3281`) ; tu et vous mêlés ; sous-titres chinois d'Outils présents sur certaines lignes
  seulement. Tout nouveau texte chinois : `python3 scripts/build-fonts.py`.
- Affichage : pastille d'accord noire invisible et « Couleurs d'origine » peu lisible ; Diapason, « Tonique de F » reste
  affiché avec une autre note ; index chinois écrasé en paysage (iPhone) ; bas de la recherche caché par le clavier
  (iPhone, `PopoverIlot.tsx:69`, `100dvh`) ; lancement noir puis blanc ; métronome à 72 sans dire que le chant n'a pas
  de tempo.

### Vu et bon

简谱 nettes et calque calé, tours de page, demi-page, recherche, métronome, Outils, Sections, menu du chant, rotation
(tiroir vers épinglé), interface en 中文 (iPhone), vue Partitions toujours là sur le site principal.

**Pas vérifié** : Défilement (T5 bis, reporté) ; l'app dans Safari une fois connecté ; un vrai appareil.

### Terminé quand

- `tsc`, lint, specs `app-musiciens-*` et voisines touchées, sur les trois appareils. Un test par correction testable, au
  moins : ni barres du site ni « Chargement… » au changement de chant, reprise à la bonne page, connexion sous
  `/musiciens`, Options atteignables en paysage.
- Transitions refilmées (`xcrun simctl io <udid> recordVideo`, images par ffmpeg) et captures aux quatre dispositions,
  sur un chant FR et un chant ZH.
- App revue, installée, sur iPhone et iPad. Les icônes « GCC Louange » restées dans le simulateur pointent vers
  `localhost:3000` et sont à réinstaller. **Aucune écriture dans la base** : bloquer les écritures Firestore et `/api/`
  avant que Timothée se connecte (lui-même).
- À essayer ensuite sur un vrai appareil : première ouverture de Chants, passage d'un chant à l'autre, panneaux épinglés
  de l'iPad, Options, Outils, menu du chant et métronome, rotation avec un panneau ouvert, lancement et retour.

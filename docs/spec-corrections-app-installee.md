# Corrections des deux apps installées (GCC et GCC Louange)

Go de Timothée du 16/12/2026 : coder A à D à la suite, préparer E sans coder. Sources : `docs/app-installee-2026-12-16.md`
(C1 à C11, familles 1 à 12, demandes) et `docs/spec-app-musiciens.md` § 8 (groupes 1 à 5). Branche `sous-domaines`.
Rien ne part sur `main`. Aucune écriture dans la vraie base : tout est simulé.

**Règle de vocabulaire** : ce qui dépend d'iOS s'écrit « codé, à vérifier sur le Mac », jamais « réglé ». Les essais
iPhone et iPad se font sur le Mac de Timothée (liste en fin de document).

Chaque ligne : référence · cause (`chemin:ligne`) · correction minimale · test. « Vu » = cause lue dans le code avant
d'écrire cette spec ; « à confirmer » = piste relevée, la cause sera relue juste avant de corriger, et la ligne mise à
jour (un constat faux ou déjà réglé s'écrit ici au lieu d'être corrigé).

## A. Finir le groupe 1

| Réf. | Cause | Correction | Test |
|---|---|---|---|
| A1 — tests rouges d'`app-musiciens-ilots` | **Vu, rejoué.** Sur 460c7204 (copie à part) : 20/20, l'échec n'existait pas. Sur f4a36fb1 : 3 échecs (`:62` tablette-paysage, `:72` tablette-paysage et 1440 ; instables selon la machine). Le lecteur se prépare désormais dans une couche cachée et inerte (`Coquille.tsx:144`) ; le `ouvrir` de la spec (`tests/app-musiciens-ilots.spec.ts:25-26`) n'attend que `[data-performance-mode]`, « visible » pour Playwright même à opacité 0 : le premier toucher part dans la couche inerte et se perd (mesuré : `elementFromPoint` au centre = le « Chargement… » de la garde). Ce n'est pas un défaut de l'app : le lecteur n'est pas encore à l'écran. | La spec attend le lecteur prêt (`attendreLecteur`, déjà dans `tests/helpers/musiciens.ts`). Aucune attente retirée, aucun test affaibli. | `app-musiciens-ilots` sur cinq dispositions |
| A2 — lancement lent | **Prouvé par la mesure** (build de production, session simulée, Sheet à 2,5 s, Firestore à 0,3 s ; `scripts/rude-epreuve/lancement.spec.ts`). `GardeMusiciens.tsx:55` attendait l'un après l'autre le compte, le planning (`useAccesHarmonie().chargement`, Google Sheet), puis les réglages (lus seulement une fois le planning arrivé). Lecteur à l'écran en 4,7 à 4,9 s (téléphone) et 4,9 à 5,3 s (tablette paysage), « Chargement… » visible dès 0,85 s. | **Fait.** Compte reconnu (`musiciens-reconnu` = son uid) : il entre dès le profil lu, les réglages se lisent en même temps que le profil, le planning derrière ; il ressort (« Réservé aux musiciens ») si le planning lu ne le dit plus musicien. La vue de l'instrument est appliquée de nouveau si le planning la change après l'ouverture (`PerformanceMode.tsx`, `vueApp`). Première visite : inchangée. **Après : 1,3 à 1,6 s (téléphone), 1,6 à 1,9 s (tablette paysage)** ; première visite 4,7 à 5,1 s, comme avant. Le noir puis blanc d'avant la page (écran de lancement d'iOS) ne se voit pas ici : à vérifier sur le Mac. | `app-musiciens-porte` : « le compte reconnu entre sans attendre le planning », « une première visite attend le planning », « un compte reconnu qui n'est plus musicien entre, puis ressort » |
| A3 — « Chant introuvable », « Setlist introuvable » | **Vu : déjà en place.** `LecteurChantSeul.tsx:37` et `SetlistDetailClient.tsx:1824`, `:1835` portent `SignalPret` et le lien de retour (`LISTE_APP`). | Rien à corriger ; on le prouve. | `app-musiciens-porte.spec.ts:80-97` (les deux cas : texte et lien visibles, retour au panneau Setlists) |

## B. Problèmes majeurs

| Réf. | Cause | Correction | Test |
|---|---|---|---|
| B1 — C1, zoom au toucher d'un champ ; § 8 n° 6 | **Vu.** `tailwind.config.ts:88` : `base` = 15 px ; `src/components/ui/input.tsx:15` : `text-base … md:text-sm` (13 px dès 768 px). iOS agrandit sous 16 px. `ViewportLecture.tsx:10-15` ne fige le zoom que sur `/songs/<slug>` et `/setlists/<id>`. | Règle globale `@media (pointer: coarse)` dans `globals.css` : `input` de saisie, `textarea`, `select` à 16 px au moins. Rien d'autre ne change de taille. `ViewportLecture` fige aussi le lecteur de l'app (accueil, `chants/…`, `setlists/…` de `/musiciens`, lus par segments : sur `musiciens.<domaine>` l'accueil est à `/`), pas ses pages Outils ni Connexion. | Nouvelle spec `champs-tactiles` : taille calculée ≥ 16 px des champs de `/login`, `/signup`, recherche, sur téléphone et tablette ; inchangée à l'ordinateur. `app-musiciens-options` : A+ touché trois fois vite compte trois fois ; meta viewport figé dans le lecteur, libre sur `/musiciens/accords` |
| B2 — C3, C4, barre de Safari ; § 8 n° 12 | **Vu.** `GardeMusiciens.tsx:58` envoie à `/login`, hors de la portée `/musiciens` du manifeste. `login/page.tsx:54` : `router.push(from)`, la page Connexion reste dans l'historique, et rien n'en fait sortir une personne connectée. `Coquille.tsx:161` : revenu à l'accueil par le geste de retour, l'accueil relance le dernier chant (`router.replace`), le panneau n'est jamais retrouvé. `FicheHarmonie.tsx:120`, `:347` : liens `/songs/<slug>` en dur, hors de l'app. | Formulaire extrait (`src/components/auth/FormulaireConnexion.tsx`), repris par `/login` et par la nouvelle page `/musiciens/connexion` (la garde la laisse passer). Après connexion : `router.replace`. Une personne connectée qui arrive sur l'une ou l'autre page repart vers `from`. L'accueil de l'app, quand il reste affiché, s'inscrit dans l'historique comme la liste (`?liste=1`) : le retour depuis une setlist y revient. Fiches d'Harmonie dans l'app : liens vers `/musiciens/chants/<slug>`. | `app-musiciens-porte` : connexion sous `/musiciens/connexion`, connecté renvoyé, retour du navigateur depuis une setlist = panneau Setlists. `app-musiciens-outils` : un chant d'une fiche s'ouvre dans le lecteur de l'app |
| B3 — C11, pastilles d'iPadOS | **Vu.** `Ilots.tsx:102-103` : la barre part du bord gauche (`--sal` seul). iPadOS ne donne aucune variable CSS pour ses pastilles (cherché le 16/12 : rien de documenté). | App installée sur iPad, fenêtre plus étroite que l'écran : 80 px laissés à gauche des îlots (variable `--pastilles`, posée par un petit hook). | `app-musiciens-ilots` : fenêtre étroite simulée (`navigator.standalone`, écran plus large que la fenêtre), l'îlot gauche commence après 80 px ; plein écran : inchangé. **Codé, à vérifier sur le Mac** |
| B4 — C7, éjection du mode louange de GCC | **À confirmer.** Le mode louange du site s'ouvre sans entrée d'historique (`SetlistDetailClient.tsx`, `entrerEnLouange`) : le geste du bord recule donc d'une page entière. | À l'entrée du mode louange (site, pas l'app), une entrée d'historique ; le retour du navigateur ferme le mode louange et reste sur la setlist ; fermer par × retire cette entrée. | Spec `louange-retour` : `page.goBack()` au mode louange laisse sur la setlist, mode fermé ; × puis retour = page précédente |
| B5 — C9, Planning au mauvais dimanche | **Vu en partie.** `PlanningGrille.tsx:272-300` ne se place que sur `?case=` ; `AccueilNav2.tsx:237` et `MesDates.tsx:146` ne donnent pas la date ; `:252` : « Seulement mes dates » retire la date demandée de la page. | Sans date demandée : la page se place sur le prochain dimanche. `?date=AAAA-MM-JJ` : la page se place dessus, et si le filtre la cachait, il est levé pour cette visite (sans changer le réglage retenu). « Voir dans le planning » passe la date. Même chose au Back-Office. | `planning-accueil` ou nouvelle spec `planning-date` : ligne du prochain dimanche à l'écran ; `?date=` avec « mes dates » allumé : la ligne est là et visible ; Back-Office |
| B6 — C8, scan 简谱 couché | **À confirmer** (`PerformanceMode.tsx`, bloc `jianpu-sheet`, page entière ajustée à la hauteur depuis CL-1). | Téléphone couché : le scan prend la largeur de l'écran et se lit en défilant vers le bas. Ni image ni calque touchés. | `louange-jianpu-tranches` ou spec voisine : téléphone couché, largeur du scan ≥ 90 % de l'écran, calque toujours calé |
| B7 — C10, index A–Z | **À confirmer** (`globals.css:769-784`, `--index-hors`, `.index-az-colonne`). | L'index commence sous l'avatar et le sélecteur ; entier sur iPad couché. Interrupteur NAV2 allumé et éteint. | Spec `navigation-2-…` et `chants-…` : aucun recouvrement entre l'index et l'avatar ou le sélecteur ; A visible en tablette paysage |
| B8 — C6, C5, C2 | Dépendent d'iOS : on ne corrige que si le code montre la cause. C6 : aucun des essais du tableau § 8 (n° 10-11) n'est refait, `black-translucent` exclu. | Selon ce que le code montre ; sinon hypothèse écrite ici, laissée pour le Mac. | — |

## C. Reste du § 8 (groupes 2 à 5)

| Réf. | Cause | Correction | Test |
|---|---|---|---|
| n° 7 — panneau sous la Dynamic Island | À confirmer : `PanneauLateral.tsx:71` sans zones sûres gauche et droite. | `padding` avec `env(safe-area-inset-left/right)`. | `app-musiciens-chants` (variables simulées). **À vérifier sur le Mac** |
| n° 8 — Options coupées en paysage (famille 9, en gras) | À confirmer : `OptionsAffichage.tsx:142`, `items-center` avec `overflow-y-auto`. | Centrage qui ne coupe pas le haut (`margin: auto`). | `app-musiciens-options` : téléphone couché, premier et dernier réglage atteignables |
| n° 9 — nom du style noir sur noir | À confirmer : `PerformanceMode.tsx` (`couleur="var(--couleur-icones)"`). | Couleur lisible sur la surface sombre. | `app-musiciens-options` : contraste mesuré |
| n° 13 — écran déconnecté (famille 4) | **Vu.** `GardeMusiciens.tsx:58` reprend `setlists.detail.loginRequired`, lien `text-sm`. | Texte propre à l'app (FR et 中文), bouton de 44 px vers `/musiciens/connexion`. Fait avec B2. | `app-musiciens-porte` |
| n° 14 — reprise à la page 1 (famille 3) | **Vu.** `memoire.ts:10` : `Dernier` ne retient pas la page. | La page dans le chant est retenue et rouverte. | `app-musiciens-porte` : quitter page 2, rouvrir : page 2 |
| n° 15 — zones touchables sous 44 px | **Vu.** `Ilots.tsx:62` (h-8 × 36/42), `:90` (34 × 28). | Zone touchable étendue (pseudo-élément), dessin inchangé. | `app-musiciens-ilots` : zone ≥ 44 px mesurée |
| n° 16 — langue | À confirmer : `PanneauOutils.tsx`, aucun réglage. | Ligne « Langue » dans Outils. | `app-musiciens-outils` |
| n° 17 — Réglages (famille 12) | À confirmer : `PanneauOutils.tsx:109`, feuille « Affichage » claire, « Retenu sur cet appareil ». | Texte juste (« sur ton compte ») ; le reste (feuille d'un autre style, sans Sépia) → E si cela demande de redessiner. | `app-musiciens-outils` |
| n° 18 — Structure, ligne Tonalité sous les îlots | À confirmer. | La vue réserve la hauteur des îlots. | `app-musiciens-options` |
| Groupe 5 | À confirmer un par un : chant joué non surligné, retour qui saute « À venir », `window.prompt` (`PanneauSetlists.tsx:135`), « 40 dernières », retour rogné ; textes (« sur cet appareil », « s'ouvre dans Safari », tu et vous, sous-titres chinois) ; pastille d'accord noire, « Tonique de F » (`PopoverMetronome.tsx:68`), index chinois en paysage, recherche sous le clavier, métronome à 72 sans le dire. | Correction minimale de chacun ; ce qui demande un écran neuf → E. | Un test par correction testable |

## D. Autres constats du rapport (familles 1 à 12)

Les lignes sont écrites au moment de traiter le groupe D : d'abord les constats en gras, puis les autres. Pistes déjà
relevées : Profil > « GCC Louange » (`navigation2/Profil.tsx:111`), retour de Mes dates (`MesDates.tsx:67`),
« equipe:decoration », dates « 4/10 » en 中文, libellés non traduits (`admin/libelles.ts:41`), note interne des fiches
d'Harmonie, « Touchez un temps » (`fr.json:721`), Salles à 8 h (`GrilleSalles.tsx:72`), bloc sans nom en deux colonnes.

## E. Préparé sans coder

Première page de GCC Louange (planche), une seule connexion pour les deux apps (deux voies comparées), icônes
différentes, et tout ce qui sort de D. Données de la base : listées, non touchées.

## Avancement

| Date | Groupe | Commit | Tests (durée) | Note |
|---|---|---|---|---|
| 16/12/2026 | Spec | (ce commit) | — | Écrite après lecture du rapport et du § 8. A1 déjà rejoué sur 460c7204 (20/20) et sur la tête (3 échecs). |
| 16/12/2026 | A — fin du groupe 1 | (ce commit) | `tsc` et lint propres ; `app-musiciens-*` 259/259 sur cinq dispositions (11 min 36) ; `app-musiciens-porte` seule, trois appareils : 39/39 (58 s) ; voisine `louange-je-joue` sur trois appareils : 80/80 (3 min 54) | A1 : cause dans la spec de test (attente du lecteur prêt), pas dans l'app. A2 : compte reconnu à l'écran en 1,3 à 1,9 s au lieu de 4,7 à 5,3 s (build de production, Sheet à 2,5 s). A3 : déjà en place, prouvé par les deux tests existants. Outil de mesure gardé : `scripts/rude-epreuve/lancement.spec.ts`. |

## À vérifier sur le Mac

Une ligne par point : appareil · app · étapes · ce qu'on doit voir.

- **A2, lancement.** iPhone et iPad · GCC Louange installée, déjà ouverte une fois connecté · tuer l'app, la rouvrir
  par son icône · le dernier chant paraît en deux secondes environ, sans « Chargement… » qui dure ; noter si le noir
  puis le blanc d'avant la page restent (écran de lancement d'iOS, non traité ici).
- **A2, compte qui n'est plus musicien.** Non essayable sans changer la base : couvert par le test simulé seulement.

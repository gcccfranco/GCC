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
| B3 — C11, pastilles d'iPadOS | **Vu.** `Ilots.tsx:102-103` : la barre part du bord gauche (`--sal` seul). iPadOS ne donne aucune variable CSS pour ses pastilles (cherché le 16/12 : rien de documenté). | `src/components/musiciens/pastilles.ts` : app installée sur iPad (`navigator.standalone`), fenêtre plus étroite que l'écran. Fenêtre large (deux volets) : 72 px laissés à gauche des îlots. Fenêtre étroite (disposition téléphone) : 72 px ne laissaient que 40 px au titre ; les pastilles sont alors traitées comme une encoche, les îlots et la frise passent dessous (`--sat` d'au moins 60 px). Décision déléguée, 16/12 : se défait en une ligne. | `app-musiciens-ilots` : fenêtre étroite simulée (`data-place-pastilles="dessous"`, îlot à 68 px du haut au moins, titre de plus de 90 px) ; fenêtre large : `"gauche"`, îlot après 72 px ; plein écran : inchangé. **Codé, à vérifier sur le Mac** (les 72 et 60 px sont mesurés sur les captures du rapport) |
| B4 — C7, éjection du mode louange de GCC | **Vu.** `SetlistDetailClient.tsx` : le mode louange du site s'ouvrait sans entrée d'historique ; le geste du bord reculait donc d'une page entière (l'app, elle, a ses adresses). | À l'entrée du mode louange (site, pas l'app) : `history.pushState({ louange: true })` ; le retour du navigateur ferme le mode et reste sur la setlist ; fermer par × retire cette entrée (`history.back()`). | Nouvelle spec `louange-retour` : `page.goBack()` au mode louange laisse sur la setlist, mode fermé ; × puis retour = page précédente. **Le geste du bord lui-même : à vérifier sur le Mac** |
| B5 — C9, Planning au mauvais dimanche | **Vu en partie.** `PlanningGrille.tsx:272-300` ne se place que sur `?case=` ; `AccueilNav2.tsx:237` et `MesDates.tsx:146` ne donnent pas la date ; `:252` : « Seulement mes dates » retire la date demandée de la page. | Sans date demandée : la page se place sur le prochain dimanche. `?date=AAAA-MM-JJ` : la page se place dessus, et si le filtre la cachait, il est levé pour cette visite (sans changer le réglage retenu). « Voir dans le planning » passe la date. Même chose au Back-Office. | `planning-accueil` ou nouvelle spec `planning-date` : ligne du prochain dimanche à l'écran ; `?date=` avec « mes dates » allumé : la ligne est là et visible ; Back-Office |
| B6 — C8, scan 简谱 couché | **Vu.** `PerformanceMode.tsx` (`fitPage`) : depuis CL-1 une page de scan tient entière en hauteur ; sur un téléphone couché (412 px de haut) elle n'occupait qu'un cinquième de la largeur. | Téléphone couché (hauteur ≤ 500 px, plus large que haut) : `PageScan` reçoit `defile` (rapport hauteur/largeur de la page) et porte le scan dans une zone qui défile vers le bas, à la largeur de l'écran ; retour en haut à chaque page. Ni image ni calque touchés (mêmes positions en % de l'image). Les tracés d'annotation, calés sur la page entière, ne se montrent pas dans cette vue ; annoter repasse en page entière. Tablette et debout : inchangés. | Nouvelle spec `louange-scan-couche` : image ≥ 90 % de la largeur, zone qui défile jusqu'au bas du scan, boîtes du calque aux mêmes positions relatives que debout, chant en texte sans zone de défilement |
| B7 — C10, index A–Z | **Vu, reproduit ici.** `globals.css:775`, `:832` : la bande de l'index commence à `--nav-h` (un volet) ou `--nav-h + 104px` (deux volets), valeurs de l'ancienne barre du haut. Avec la nouvelle navigation, l'en-tête (avatar, Setlists \| Chants) fait 152 à 158 px : au téléphone l'index (y = 65) passait dessus ; en deux volets il commençait au-dessus de la carte (y = 122 pour une carte à 158), où Safari le coupe. | Sous `data-nav2` seulement : le haut de la bande est le bas de l'en-tête, mesuré une fois par `SongListClient` (`--index-entete`). L'index garde la même boîte au défilement (décision du 16/11/2026 respectée) ; il est un peu plus serré (22 px par lettre au lieu de 24 sur un téléphone de 839 px). Navigation éteinte : rien ne change (le constat ne s'y produit pas : pas d'avatar ni de sélecteur dans l'en-tête). | `navigation-2-louange` (cinq dispositions) : index sous l'en-tête, aucun recouvrement avec le sélecteur ni l'avatar, « A » dans la carte, même boîte après défilement ; iPad mini couché (1 133 × 744) : de A à Z dans la carte. Éteint : `agencement-v18-chants` (« même boîte »). **La coupe par Safari : à vérifier sur le Mac** |
| B8 — C6, bande de l'heure | **Le code montre une cause plausible.** Tout ce que dit le rapport (« la couleur semble prise au chargement », noire après un rechargement iPhone en sombre, « GCC suit bien son propre thème ») et le tableau du § 8 (changer le fond en cours de route : sans effet) s'explique si iOS prend la couleur du bandeau au fond de la page à son premier affichage. Or sous `/musiciens` ce fond est celui du thème du site (`next-themes`, réglage de l'iPhone : `layout.tsx:75`), et le thème du lecteur ne le change qu'après coup (`useThemeScene.ts:26`). | `src/lib/musiciens/fondApp.ts` : un script en ligne de `musiciens/layout.tsx` pose `data-fond-app` avant le premier dessin, d'après le thème du lecteur retenu (`perf-theme`, `perf-sepia`) ; `globals.css` donne à `html` et `body` le fond de ce thème. C'est l'essai « fond sombre dès le premier affichage », noté « pas essayé » au § 8 ; aucun essai du tableau n'est refait, pas de `black-translucent`. Le panneau des listes, toujours sombre, garde un bandeau clair si le thème du lecteur est clair : une seule couleur par lancement. Le flou de l'iPad n'est pas traité (aucune cause dans le code). | `app-musiciens-options` : thème Sombre retenu, appareil en clair, fond noir dès la première image après rechargement ; le fond suit Sépia puis Clair ; hors de l'app, attribut retiré. **Codé, à vérifier sur le Mac** : un changement de thème ne se verra sur le bandeau qu'au lancement suivant |
| B8 — C5, marge du bas perdue | **Le code ne montre pas la cause.** Toutes les marges du bas lisent `env(safe-area-inset-bottom)` (`--sab`, `globals.css`) ; rien ne la retient ni ne la remet à zéro. Hypothèse : au retour de la fenêtre Safari ouverte par « Ouvrir GCC » (lien hors de la portée du manifeste), iOS rend 0 pour cette valeur jusqu'à la fermeture de l'app. | Rien de codé. À voir sur le Mac, dans l'inspecteur : `getComputedStyle(document.documentElement).getPropertyValue('--sab')` avant et après. Si c'est bien 0, deux choix : retenir la plus grande valeur vue par orientation, ou ouvrir GCC autrement (question en E). | — |
| B8 — C2, page rétrécie après rotation | **Le code ne montre pas la cause ; non reproduit ici.** Essai du 16/12 dans le navigateur de test (mode louange couché 874 × 402, ♩ ouvert, redressé à 402 × 874) : aucun élément ne dépasse la largeur, `scrollWidth` = 402. Au redressement le menu passe du popover (≥ 768 px, `MenuLouange.tsx:14`) à la feuille du bas. Hypothèse : pendant cet échange, un contenu plus large que l'écran debout fait rétrécir la page par iOS, et le zoom figé (`ViewportLecture`) l'empêche de revenir. | Rien de codé. À voir sur le Mac : `document.documentElement.scrollWidth` et `visualViewport.scale` juste après avoir redressé. Parade possible si l'hypothèse tient : fermer le menu ouvert au changement d'orientation (question en E). | — |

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

### E1. Première page de GCC Louange

Planche à faire par `/planche` (trois pistes aux trois tailles, dont la piste du rapport : le prochain service en grand
avec « Jouer », « Reprendre » le dernier chant, puis les autres setlists, Chants et Outils). À revoir avec D13 (l'app
rouvre le dernier chant). État : voir § Avancement.

### E2. Une seule connexion pour les deux apps

Pourquoi il en faut deux aujourd'hui : la session Firebase Auth est rangée dans le navigateur, par adresse (origine) ;
iOS donne à chaque icône de l'écran d'accueil son propre rangement, même pour la même adresse.

| | Voie 1 : une seule app installée (GCC) | Voie 2 : deux icônes, un code à usage unique |
|---|---|---|
| Principe | On n'installe que GCC ; GCC Louange s'y ouvre, déjà connectée (Profil › GCC Louange aujourd'hui). | GCC, connectée, affiche un code court ; on le tape dans GCC Louange, qui reçoit une session. |
| À coder | Un retour vers GCC depuis l'app (fait en D : « ‹ GCC ») ; un accès plus direct que le Profil (l'onglet Louange) ; plein écran gardé. Aucun serveur. | Route serveur qui crée le code (jeton d'identité vérifié, `firebase-admin` déjà là : `src/lib/push/admin.ts`), rangement des codes (usage unique, 2 minutes, lié au compte), route d'échange contre un jeton de connexion, écran « Entrer le code » dans GCC Louange, limite d'essais. |
| Coût | Une demi-journée, tests compris. | Deux à trois jours, plus une relecture de sécurité ; `firestore.rules` à publier par Timothée si les codes sont rangés dans Firestore. |
| Ce que la personne fait | Une connexion. Une seule icône : les musiciens n'ont plus la leur. | Une connexion dans GCC, puis un code à recopier dans GCC Louange à chaque nouvelle session : guère moins qu'un mot de passe rempli par le trousseau. |
| Risques | Sur `musiciens.<domaine>`, la session est séparée aussi (`porte.ts:5`) : la voie ne vaut que si l'app reste à `/musiciens` du même domaine, et la spec App Musiciens met la session commune hors champ (§ 2). Le lancement « dernier chant » de GCC Louange ne joue plus : on arrive par GCC. | Une route qui fabrique des sessions est une porte de plus à garder (essais en force d'un code court, vol d'un code à l'écran). iOS ne sait pas ouvrir une autre app de l'écran d'accueil depuis un lien : l'étape à la main reste. |

Recommandation : voie 1, si GCC Louange reste sur le même domaine. La question du sous-domaine décide (question 2).

### E3. Icônes différentes

Aujourd'hui les deux manifestes donnent les mêmes fichiers (`src/app/musiciens/manifest.webmanifest/route.ts:14-18`,
« icône à pastille : à dessiner, décision Q2 »). À faire : une icône propre à GCC Louange (180, 256 et masquable), le
manifeste et `appleWebApp` de `musiciens/layout.tsx`. Une heure de code une fois l'image choisie ; iOS prend l'icône à
l'installation, il faudra retirer puis remettre l'app. Le dessin est une décision de design : pistes dans la planche E1.

### E4. Sorti de D (demande un écran redessiné ou une décision)

Rempli au fil du groupe D.

### Données de la base (non touchées, à corriger par Timothée)

- « Groupe Fidelité », sans accent (nom d'un groupe).
- Deux setlists « Noël 2026 · Gp Bonté » le 25/12, impossibles à distinguer dans GCC Louange.
- Setlist du 20/12, « Roi des Rois » : une adresse YouTube brute sert de note de section, deux fois.

## Avancement

| Date | Groupe | Commit | Tests (durée) | Note |
|---|---|---|---|---|
| 16/12/2026 | Spec | (ce commit) | — | Écrite après lecture du rapport et du § 8. A1 déjà rejoué sur 460c7204 (20/20) et sur la tête (3 échecs). |
| 16/12/2026 | A — fin du groupe 1 | (ce commit) | `tsc` et lint propres ; `app-musiciens-*` 259/259 sur cinq dispositions (11 min 36) ; `app-musiciens-porte` seule, trois appareils : 39/39 (58 s) ; voisine `louange-je-joue` sur trois appareils : 80/80 (3 min 54) | A1 : cause dans la spec de test (attente du lecteur prêt), pas dans l'app. A2 : compte reconnu à l'écran en 1,3 à 1,9 s au lieu de 4,7 à 5,3 s (build de production, Sheet à 2,5 s). A3 : déjà en place, prouvé par les deux tests existants. Outil de mesure gardé : `scripts/rude-epreuve/lancement.spec.ts`. |
| 16/12/2026 | B — problèmes majeurs | cc36aee (B1), 88b7bf8 (B2), 2851346 (B3), cfb5b74 (B4), 56f7eb7 (B5), 3982ada (B6), cc852d3 (B7), c460bcb (B8) | `tsc` et lint propres ; `app-musiciens-*` sur cinq dispositions : 288/288 (14 min 24) ; `navigation-2-*` interrupteur allumé, cinq dispositions : 336/346 puis, les deux assertions de lien adaptées à B5 (« Voir dans le planning » porte la date), 75/75 sur ces deux specs ; voisines interrupteur éteint, trois appareils (`champs-tactiles`, `connexion`, `look-planning*`, `louange-jianpu-tranches`, `louange-retour`, `louange-scan-couche`, `planning-accueil`, `-date`, `-grille`, `-groupes-grille`, `-table`, `-gestes`, `harmonie-catalogue`, `songs-index`) : 581 réussis, 30 ignorés par disposition (12 min 12) | B1 à B7 codés et testés ; B8 : C6 codé (à vérifier sur le Mac), C5 et C2 laissés en hypothèse. Polices chinoises relancées : inchangées. **Échec antérieur, hors de ce lot** : `agencement-v18-chants.spec.ts:75` (cinq dispositions) attend « 383 chants » alors que l'en-tête dit 384 : `public/songs-index.json` versionné a 383 chants pour 384 fichiers `.cho` comptés par `songs/layout.tsx:14` ; même échec sans ce lot (vérifié en retirant B7). Constat « 384 puis 383 » de la famille 12 : voir D. |

## À vérifier sur le Mac

Une ligne par point : appareil · app · étapes · ce qu'on doit voir.

- **A2, lancement.** iPhone et iPad · GCC Louange installée, déjà ouverte une fois connecté · tuer l'app, la rouvrir
  par son icône · le dernier chant paraît en deux secondes environ, sans « Chargement… » qui dure ; noter si le noir
  puis le blanc d'avant la page restent (écran de lancement d'iOS, non traité ici).
- **A2, compte qui n'est plus musicien.** Non essayable sans changer la base : couvert par le test simulé seulement.
- **B1 (C1), zoom au toucher d'un champ.** iPhone et iPad · GCC et GCC Louange · toucher le champ E-mail de la
  connexion, la recherche des chants, un champ du profil, un champ du Back-Office · la page ne s'agrandit plus ; après
  la connexion, l'app n'est pas restée agrandie. Puis GCC Louange, Options, A+ touché trois fois vite · la taille
  monte de trois crans. Dans le lecteur de GCC Louange, pincer ne zoome pas ; sur une page Outils (Accords), pincer
  zoome.
- **B2 (C3, C4), connexion dans l'app.** iPhone et iPad · GCC Louange, déconnecté · « Se connecter » · le formulaire
  s'ouvre dans l'app, sans barre d'adresse de Safari ; après connexion, le geste de retour ne ramène pas au
  formulaire. Si l'icône date d'avant le 16/12, la réinstaller d'abord. Puis : panneau Setlists, ouvrir une setlist,
  geste de retour · on revient au panneau Setlists. Outils, Harmonie, une fiche, un chant cité · il s'ouvre dans le
  lecteur de l'app, pas dans Safari.
- **B3 (C11), pastilles d'iPadOS.** iPad · GCC Louange en fenêtre (pas plein écran) · fenêtre large : les trois
  pastilles sont à gauche du bouton Chants, sans le couvrir ; fenêtre étroite : les îlots sont sous les pastilles.
  Toucher Chants deux fois · le panneau s'ouvre puis se ferme, l'app ne se ferme pas. Dire si 72 px (large) et 60 px
  (étroite) sont justes.
- **B4 (C7), geste du bord.** iPhone · GCC, une setlist, ▷ Louange · glisser depuis le bord gauche · le mode louange
  se ferme et on reste sur la setlist (avant : on quittait la setlist). Un second geste revient à la liste.
- **B5 (C9), Planning.** iPhone et iPad · GCC, Planning, chacun des plannings · la page s'ouvre sur le prochain
  dimanche. Accueil, « Voir dans le planning » d'une date lointaine, avec « Seulement mes dates » allumé · la ligne
  de cette date est à l'écran, entourée. Même chose au Back-Office.
- **B6 (C8), scan 简谱 couché.** iPhone · GCC et GCC Louange, un chant en scan (恒久恒久以前), téléphone couché · le
  scan prend toute la largeur, se lit en défilant vers le bas, les accords transposés restent sur leurs notes ;
  glisser de côté tourne toujours la page. Redressé : la page entière, comme avant.
- **B7 (C10), index A–Z.** iPhone (17e surtout), iPad en fenêtre étroite, iPad mini couché · GCC, Louange, Chants,
  page en haut · l'index commence sous le sélecteur Setlists | Chants, l'avatar est entier ; sur l'iPad mini couché,
  l'index va de A à Z sans être coupé.
- **B8 (C6), bande de l'heure.** iPhone et iPad · GCC Louange · Options, Thème : Sombre, puis tuer l'app et la
  rouvrir · la bande de l'heure est noire au-dessus du lecteur sombre (elle ne change qu'au lancement suivant). Même
  essai en Sépia, puis en Clair avec l'iPhone en mode sombre. Dire aussi si le flou de l'iPad est toujours là : il
  n'est pas traité. Si la bande ne suit pas, l'hypothèse est fausse : le dire, la correction se retire en un commit.
- **B8 (C5), marge du bas.** iPhone · GCC Louange, Outils, « Ouvrir GCC », ×, puis Outils, Annoter · rien n'est codé.
  Relever dans l'inspecteur la valeur de `--sab` avant et après (hypothèse : iOS rend 0 après la fenêtre Safari).
- **B8 (C2), page rétrécie.** iPhone · GCC, une setlist, ▷ Louange, couché, ♩, redresser · rien n'est codé. Relever
  `document.documentElement.scrollWidth` et `visualViewport.scale` quand la page est rétrécie.

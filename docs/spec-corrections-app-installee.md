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
| B8 — C6, bande de l'heure | **Le code montre une cause plausible.** Tout ce que dit le rapport (« la couleur semble prise au chargement », noire après un rechargement iPhone en sombre, « GCC suit bien son propre thème ») et le tableau du § 8 (changer le fond en cours de route : sans effet) s'explique si iOS prend la couleur du bandeau au fond de la page à son premier affichage. Or sous `/musiciens` ce fond est celui du thème du site (`next-themes`, réglage de l'iPhone : `layout.tsx:75`), et le thème du lecteur ne le change qu'après coup (`useThemeScene.ts:26`). | `src/lib/musiciens/fondApp.ts` : un script en ligne de `musiciens/layout.tsx` pose `data-fond-app` avant le premier dessin, d'après le thème du lecteur retenu (`perf-theme`, `perf-sepia`) ; `globals.css` donne à `html` et `body` le fond de ce thème. C'est l'essai « fond sombre dès le premier affichage », noté « pas essayé » au § 8 ; aucun essai du tableau n'est refait, pas de `black-translucent`. Le panneau des listes, toujours sombre, garde un bandeau clair si le thème du lecteur est clair : une seule couleur par lancement. Le flou de l'iPad n'est pas traité ici : voir la ligne suivante. | `app-musiciens-options` : thème Sombre retenu, appareil en clair, fond noir dès la première image après rechargement ; le fond suit Sépia puis Clair ; hors de l'app, attribut retiré. **Codé, à vérifier sur le Mac** : un changement de thème ne se verra sur le bandeau qu'au lancement suivant **Hypothèse fausse, refait le 17/12** : « Ce que le simulateur a appris », en fin de spec. |
| B8 — C6, flou en haut (iPad surtout ; Timothée, 16/12 : « il y a toujours le flou en haut qui cache des choses ») | **Effet d'iOS 26, pas de notre code.** Cherché le 16/12 : rien chez Apple ; des rapports d'autres projets et des tickets WebKit (indices, pas certitudes) décrivent un voile dégradé posé par le système sous l'heure dans les apps de l'écran d'accueil, qu'aucun réglage n'éteint. Trois indices utiles : (1) il se voit quand la page a défilé ou reste décalée vers le haut, ce que le rapport décrit aussi (25 pt après la connexion, 21 pt au Planning, 62 pt depuis le Profil) : ces décalages viennent de notre code, voir D ; (2) WebKit 305546 (Safari 26.2) : un élément fixe en haut dont le fond diffère de celui de la page donne sa couleur au bandeau, puis une ombre après un changement de page sans rechargement, soit « net au lancement, halo après Théorie musicale » ; (3) plusieurs projets disent qu'une bande fixe, pleine largeur, unie, collée en haut fait remplacer le flou par une couleur plate, d'autres que non. | Rien de codé pour le flou lui-même. Codé ailleurs : les décalages de page (D) et le fond de page égal à celui du lecteur (C6, ligne du dessus). La bande fixe unie ressemble à l'essai n° 4 du tableau du § 8 (à ne pas refaire) : question posée à Timothée avant tout essai. | **À vérifier sur le Mac** (liste en fin de spec) **Réglé le 17/12** : « Ce que le simulateur a appris », en fin de spec. |
| B8 — C5, marge du bas perdue | **Le code ne montre pas la cause.** Toutes les marges du bas lisent `env(safe-area-inset-bottom)` (`--sab`, `globals.css`) ; rien ne la retient ni ne la remet à zéro. Hypothèse : au retour de la fenêtre Safari ouverte par « Ouvrir GCC » (lien hors de la portée du manifeste), iOS rend 0 pour cette valeur jusqu'à la fermeture de l'app. | Rien de codé. À voir sur le Mac, dans l'inspecteur : `getComputedStyle(document.documentElement).getPropertyValue('--sab')` avant et après. Si c'est bien 0, deux choix : retenir la plus grande valeur vue par orientation, ou ouvrir GCC autrement (question en E). | — **Confirmé et corrigé le 17/12** : « Ce que le simulateur a appris », en fin de spec. |
| B8 — C2, page rétrécie après rotation | **Le code ne montre pas la cause ; non reproduit ici.** Essai du 16/12 dans le navigateur de test (mode louange couché 874 × 402, ♩ ouvert, redressé à 402 × 874) : aucun élément ne dépasse la largeur, `scrollWidth` = 402. Au redressement le menu passe du popover (≥ 768 px, `MenuLouange.tsx:14`) à la feuille du bas. Hypothèse : pendant cet échange, un contenu plus large que l'écran debout fait rétrécir la page par iOS, et le zoom figé (`ViewportLecture`) l'empêche de revenir. | Rien de codé. À voir sur le Mac : `document.documentElement.scrollWidth` et `visualViewport.scale` juste après avoir redressé. Parade possible si l'hypothèse tient : fermer le menu ouvert au changement d'orientation (question en E). | — **Cause trouvée et corrigée le 17/12** : « Ce que le simulateur a appris », en fin de spec. |

## C. Reste du § 8 (groupes 2 à 5)

| Réf. | Cause | Correction | Test |
|---|---|---|---|
| n° 7 — panneau sous la Dynamic Island | **Vu.** `PanneauLateral.tsx:76` : zones sûres du haut et du bas seulement. | Le panneau s'élargit de la zone sûre de son bord (`--sal` à gauche, `--sar` à droite, ajoutées à `globals.css`) et la laisse libre ; plein écran : les deux. Les Options aussi. | `app-musiciens-chants` : téléphone couché, zone sûre de 59 px posée sur le panneau, largeur + 59, titre et Fermer hors de la zone. **Codé, à vérifier sur le Mac** |
| n° 8 — Options coupées en paysage (famille 9, en gras) | **Vu.** `OptionsAffichage.tsx:147` : `items-center` dans une zone qui défile rejette le haut hors d'atteinte. | La colonne se centre par ses marges (`m-auto`). | `app-musiciens-options` : téléphone couché, premier réglage atteint en haut, dernier en bas |
| n° 9 — nom du style noir sur noir | **Vu.** `PerformanceMode.tsx` : `couleur="var(--couleur-icones)"`, noire en thème clair, sur la surface sombre des Options. | `garderContraste(couleurChoix, SURFACE_MENU_SOMBRE)`, comme le popover du métronome. | `app-musiciens-options` : clarté du nom > 0,5 (0,11 avant, vérifié en remettant l'ancien code) |
| n° 13 — écran déconnecté (famille 4) | **Vu.** `GardeMusiciens.tsx:58` reprenait `setlists.detail.loginRequired`, lien `text-sm`. | Fait avec B2 : texte propre à l'app (FR et 中文), bouton de 44 px vers `/musiciens/connexion`. | `app-musiciens-porte` |
| n° 14 — reprise à la page 1 (famille 3) | **Vu.** `memoire.ts` : `Dernier` ne retient pas la page. | `musiciens-page` (`{ cle, page }`, sur l'appareil) écrit à chaque tour de page ; à l'ouverture, le lecteur va à cette page si la clé est celle du chant ouvert, sans dépasser sa dernière page. Décision déléguée, 16/12 : la page reste sur l'appareil (le nombre de pages dépend de l'écran), le chant suit le compte comme avant. | `app-musiciens-porte` : quitté page 2, rouvert page 2 ; une page retenue pour un autre chant ne déplace rien |
| n° 15 — zones touchables sous 44 px | **Vu.** `Ilots.tsx` (32 × 36 et 34 × 28), interrupteurs (22 × 38), Fermer (36). | Zone étendue par pseudo-élément, dessin inchangé : boutons des îlots 44 de haut (36 de large au téléphone, ils se touchent : la barre d'un iPhone étroit n'a pas plus), ronds Options et menu du chant 44 × 44, interrupteurs 44 × 38 (la rangée fait 38), Fermer 44 × 44. | `app-musiciens-ilots` : étendue touchable mesurée pas à pas |
| n° 16 — langue | **Vu.** `PanneauOutils.tsx` : aucun réglage. | Ligne « Langue » (Français / 中文), le réglage du Profil de GCC (`useSetLanguage`). | `app-musiciens-outils` |
| n° 17 — Réglages (famille 12) | **Vu.** `MargeAffichage.tsx:116` : « Retenu sur cet appareil », alors que dans l'app ces réglages partent sur le compte (D19). | Dans l'app : « Retenu sur ton compte ». **Le reste va en E4** : deux panneaux pour les mêmes réglages, feuille claire sans Sépia, qui allume le bouton Options. | `app-musiciens-outils` |
| n° 18 — Structure, ligne Tonalité sous les îlots | **Vu, reproduit** : la ligne à 39 px, les îlots jusqu'à 56. La vue Structure ne réserve rien sous la barre (`barre = structureMode ? 0`), la barre du site étant plus basse. | Dans l'app, la ligne du titre (cachée tant que les îlots le répètent) s'allonge jusqu'au bas des îlots. | `app-musiciens-options` : Tonalité à 4 px au moins sous l'îlot |
| Groupe 5, Setlists | **Vu** (`PanneauSetlists.tsx`). | Chant joué surligné, qui suit le lecteur ; « retour » depuis la setlist du lecteur mène à son dossier ; le nom d'une nouvelle setlist se saisit dans le panneau (plus de `window.prompt`) ; « Les 40 plus récentes. » sous une liste Passées pleine ; bouton retour entier (marge négative retirée). | `app-musiciens-setlists` : trois tests (création, setlist du lecteur, Passées) |
| Groupe 5, textes | **Vu.** | Tonalité personnelle : « Pour moi, sur mon compte » dans l'app ; « s'ouvre dans une fenêtre, par-dessus l'app » ; tutoiement (`appMusiciens.accueil`, `jouer.feuilleTitre`, `setlists.echecEcriture`, `panneauMetronome.legende` et `.sonIos`) ; sous-titre chinois sur chaque ligne d'Outils, sauf RD-2000 (nom d'un appareil). | `app-musiciens-sections`, `app-musiciens-outils` |
| Groupe 5, affichage | **Vu.** | Couleur des accords dans les Options : pastilles cernées de clair, lien lisible. Diapason : le libellé dit « Autre note » quand ce n'est plus la tonique. Métronome : « Pas de tempo noté pour ce chant » quand le 72 est celui de départ. Index du panneau Chants : seulement les repères qui tiennent à 14 px, et on le balaye du doigt (famille 10). Popover sous le clavier : hauteur prise à `visualViewport`. | `app-musiciens-options`, `-metronome`, `-chants`. **Le clavier réel : à vérifier sur le Mac** |
| Groupe 5, non traité | Lancement noir puis blanc : écran de lancement d'iOS, rien dans le code de la page ne le commande. | Rien de codé ; à regarder sur un vrai iPhone (liste Mac, A2). | — |

## D. Autres constats du rapport (familles 1 à 12)

**Fait le 17/12/2026** : chaque ligne dit son résultat (corrigé, faux, ou déjà réglé).

### D1. En gras dans le rapport, à faire d'abord

| Constat | Piste lue dans le code | Correction prévue | État |
|---|---|---|---|
| Famille 1 — Profil › « GCC Louange » est un cul-de-sac | `navigation2/Profil.tsx:109-111` ouvre `/musiciens/` dans GCC ; l'app n'a de lien vers GCC qu'au bas d'Outils (`PanneauOutils.tsx`, `data-ouvrir-gcc`), invisible depuis le panneau des setlists au téléphone. | Arrivé depuis GCC (marque en `sessionStorage`, posée par le lien du Profil) : un lien « ‹ GCC » en tête du panneau d'accueil de l'app. Rien dans l'app lancée par son icône. | **fait** : « ‹ GCC » en tête du panneau Setlists, quand l'app est ouverte par le Profil dans la même fenêtre ; il ramène au Profil. Trouvé en testant : la rangée « GCC Louange » ne réagissait qu'au toucher sur ses mots (feuille « Ouvre depuis ton écran d'accueil » manquée à côté) ; le toucher est sur toute la rangée. Sur le sous-domaine, rien ne s'affiche : GCC Louange y sera une app à part. Test : `navigation-2-profil` |
| Famille 7 — Planning ouvert depuis le bas du Profil décalé de 62 pt ; iPad, de la fenêtre étroite au plein écran, Planning 21 pt trop haut | **Prouvé dans l'app installée** (17/12, iPhone 18 Pro, mesures lues dans la page). L'hypothèse du double compte de `--sat` est fausse : `--sat` y vaut 0. `100vh` vaut 874 px pour 812 visibles, iOS y compte la bande de l'heure ; `body` (`min-h-screen`) et les pages courtes défilaient donc de 62 px. En quittant le bas du Profil, la page en chargement fait 874 px : le navigateur se cale sur 62, et Next ne remonte pas, son début étant à l'écran. Église restait aussi à 62. Second défaut trouvé : Next ne remonte jamais une page dont le volet est caché (Chants, Évènements, Setlists en un volet). | `tailwind.config.ts` : `min-h-screen` et `h-screen` valent `100svh`. `PageTransition.tsx` : une page s'ouvre en haut, sauf au retour du navigateur et vers une ancre. | **fait**, revu dans l'app installée : Église et Setlists à 0, plus aucune page courte ne défile. Test : `haut-de-page`. `songs-list-return` était rouge avant ce lot (repère d'une ancienne icône), remis à jour : vert |
| Famille 9 — GCC, page d'un chant 简谱 couchée (Pro Max) : presque pas de musique | L'en-tête de la page et la barre d'onglets prennent la hauteur. | Demande de redessiner la page couchée : **E4**. | sorti en E |
| Famille 11 — 中文 : « 4/10 » pour le 4 octobre (Planning, Statistiques, Profil) | `src/lib/planning/utils.ts:29` `fdShort(dateStr)` sans langue (cartes `GrilleCarte.tsx:54`, `GrilleCelluleDate`, `PlanningGrille`, `PlanningTable`). `formatJourMois(iso, langue)` existe déjà (`src/lib/utils/formatDate.ts`). | Passer la langue à ces affichages : « 10月4日 » en 中文, inchangé en français. Chercher les mêmes « j/m » dans Statistiques et Profil. Vérifier la largeur de la colonne des dates en 中文. | **fait** : `fdShort` et `jourCourt` reçoivent la langue (grille, cartes, gestes et fenêtre de copie du Planning ; Statistiques, statistiques d'un chant, présidences du Profil, bibliothèque de l'éditeur, historique d'une setlist). Inchangé en français. Tests : `nettoyage-grille-pures`, `planning-date`, `mes-presidences`, `statistiques-chant` (deux attentes passées à la nouvelle écriture) |
| Famille 12 — Cloche : « equipe:decoration » | `layout/Cloche.tsx:86` : `t("categories." + n.category)` ne connaît pas les audiences `equipe:<id>` et `louange:<sous-équipe>`. | `libelleAudience(t, zh, n.category)` (`components/admin/libelles.ts:23`) pour ces deux préfixes. | **fait** : « TEAM DÉCORATION », le nom de l'équipe, et celui des sous-équipes de Louange. Test : `notifications-une-passe` |
| Famille 12 — Setlist de GCC en deux colonnes (iPad Pro, vue Accords) : le bloc du haut de la colonne de droite perd son nom | `song/SongView.tsx:1593` : deux colonnes CSS, `break-inside: avoid` par bloc. Le nom manque sur un bloc entier, pas sur une coupure : cause non trouvée à la lecture. | Essayer de reproduire dans le navigateur de test à 1 366 × 1 024 avec `avec-nous` ; si rien : hypothèse (rendu de Safari) pour le Mac. | **fait**, reproduit puis revu sur l'iPad Pro simulé (17/12). Cause : le nom est un bouton avec son propre plan (`z-[1]`) ; Safari ne peint pas un tel plan quand il ouvre une colonne CSS. `SongView.tsx` (`NomSection`) : plus de plan à part en deux colonnes, inchangé ailleurs. Test : `harmonie-setlist` |

### D2. Les autres, qui se règlent par un texte, un lien, une taille ou un alignement

| Constat | Piste | État |
|---|---|---|
| Famille 1 — Mes tâches, Mes équipes sans retour ; Mes dates écrit « ‹ Accueil » en venant du Profil | `navigation2/MesDates.tsx:67` ; pages `/taches`, `/equipes`. Un retour qui dit d'où l'on vient (ou « Retour »). | **fait** : « ‹ Profil » sur Mes tâches (navigation 2.0) et sur Mes équipes, groupes compris (l'onglet Église l'avait déjà) ; Mes dates dit « ‹ Profil » quand on en vient (`?depuis=moi`), même après avoir ouvert une date. Tests : `navigation-2-profil`, `navigation-2-mes-dates` |
| Famille 4 — adresse inconnue sans session : Connexion, sans dire que la page n'existe pas | À lire : la garde de connexion passe avant `not-found.tsx`. | **fait** : `PorteConnexion` laisse passer la page « Page introuvable ». Test : `navigation-2-barre` |
| Famille 8 — recherche de `/setlists` : la touche bleue ne fait rien ; « Aucun résultat » ne dit pas que « Mes services » filtre | Entrée ferme le clavier (`blur`) ; texte du vide quand le filtre est allumé (`src/app/setlists/page.tsx`). | **fait** : au toucher, Entrée ferme le clavier (champ de recherche commun : aussi Chants et les autres listes) ; « Aucun résultat parmi tes services. » et « Chercher dans tous les services », qui éteint le filtre. Test : `agencement-v18-setlists` |
| Famille 8 — métronome de GCC : raccourcis « T » et « Espace » affichés au téléphone, liseré et anneau bleus | `PanneauMetronome.tsx` (`clavier`), anneaux de focus après un toucher. | **fait** : taper un tempo n'annonce plus les raccourcis ; plus d'anneau ni de liseré tant que le dernier geste est un toucher (Tab les rend). Test : `metronome-entrainement` |
| Famille 10 — index A–Z de GCC : lâché en mouvement, il file à Z | `songs/SongListClient.tsx` (`releasePointer`). | **fait**. Cause relevée dans l'app installée (iPhone 18 Pro) : après un saut à une lettre, Safari donne aux évènements pointer un `clientY` décalé de la hauteur du saut (−16 782 pour un doigt à 367) ; `touchmove` reste juste, l'index suit lui. Vu bon au simulateur (lâché sur L, la liste reste à L). Test : `songs-index` |
| Famille 10 — GCC Louange : de Métronome à Outils, deux touchers | `PopoverIlot.tsx` : le voile couvre les îlots. Le laisser sous la barre des îlots. | **fait** : le toucher passe au bouton visé, d'un îlot à l'autre ; le bouton du popover ouvert le ferme. Test : `app-musiciens-metronome` |
| Famille 10 — GCC Louange : toucher le nom du chant ne fait rien | `Ilots.tsx` (`data-ilot-titre`) : le titre ouvre le menu du chant, comme le chevron. | **fait**. Test : `app-musiciens-sections` |
| Famille 11 — 中文, Accueil : « Culte Franco », « Prépa. Table » en français dans la carte 待填写 | `libelleServicePlanning` (`admin/libelles.ts:38`) non appelé dans cette carte. | **fait** (`libelleDuService`, celui des pages de la nouvelle navigation). Test : `navigation-2-accueil` |
| Famille 11 — sombre : l'étiquette 圣餐 du Planning garde un fond clair | Badge de `dateBadge` (`PlanningGrille`) sans variante sombre. | **fait** aux quatre endroits (grille et ancien tableau du culte, Accueil, « Ce dimanche »). Test : `navigation-2-accueil` |
| Famille 12 — « 384 » puis « 383 » chants | `public/songs-index.json` versionné a 383 chants, `songs/layout.tsx:14` compte 384 fichiers. En ligne le build refait l'index. Relancer `npm run build:index`, regarder ce qui change, commiter. Fait passer `agencement-v18-chants.spec.ts:75`, rouge avant ce lot. | **fait** : index refait, 384 chants. Le diff ajoute 沙漠中的骆驼 et reprend des métadonnées déjà dans les `.cho` (lien, mesure, référence biblique, auteur) |
| Famille 12 — « 3 inscrits » puis « Voir les inscrits (2) » | `evenements/Inscriptions.tsx:420`, `:495` : personnes contre inscriptions, à dire pareil. | **fait** : le bouton compte les personnes, invités compris. Test : `agencement-v18-confirmations` |
| Famille 12 — fiche d'Harmonie : dernier paragraphe, note interne (« Portée : … sûreté : sûre ») | `harmonie/FicheHarmonie.tsx` : ne pas l'afficher. | **fait** : la règle (note de travail des suggestions) ne s'affiche plus, sur aucune fiche. Test : `harmonie-catalogue` |
| Famille 12 — « Groupes » violet à l'Accueil, rouge au Planning | Deux constantes de couleur ; le CSS fait foi. | **fait** : l'onglet du Planning prend la couleur de mon groupe, l'Accueil celle de Paix pour tous ; l'Accueil suit maintenant la même règle (`groupePlanning`). Aucune couleur changée. Test : `navigation-2-accueil` |
| Famille 12 — « Hors-ligne » répond « 9 copiées », sans dire quoi | `appMusiciens.outils.copiees` : dire « setlists ». | **fait** : « 9 setlists copiées », 「已保存 9 个歌单」. Test : `app-musiciens-outils` |
| Famille 12 — Salles, Grille : s'ouvre à 8 h à 18 h passées | `salles/GrilleSalles.tsx:72` : se placer sur l'heure qu'il est. | **fait** : la page défile du strict nécessaire pour montrer le repère et deux heures après lui, les noms des salles restant en vue quand il y a la place. Test : `salles-grille` |
| Famille 12 — Inscription : « GCC Louange » sous « Grace Church » | `auth/EcranMarque.tsx:110` : le site s'appelle « GCC ». | **fait** : c'était le sous-titre `signup.subtitle`, pas `EcranMarque` ; « GCC — réservé aux membres de l'église ». Test : `connexion` |
| Famille 12 — Théorie musicale : armure « 1 # », notes « Fa♯ » | Texte du cours : « 1 ♯ ». | **fait** : « 1 ♯ », « 1 ♭ » dans le tableau et dans le cercle des quintes |
| Famille 12 — chants chinois rangés par caractère après Y dans GCC Louange (Timothée, 16/12 : « ordre alphabétique ») | `musiciens/PanneauChants.tsx` (`grouper`, `IndexChants`) : ranger par pinyin sous A à Z, comme `songs/SongListClient.tsx`. | **fait** : une seule liste, A à Z, chants chinois par pinyin, index de lettres seulement ; le tri est partagé avec GCC (`lib/song/tri.ts`). Test : `app-musiciens-chants` |
| Famille 12 — quitter le mode louange sur le chant 2 ramène au chant 1 | `SetlistDetailClient` (`fermerLouange`) : rester sur le chant qu'on jouait. | **fait** : en quittant sur un autre chant que celui d'ouverture, la setlist se place sur lui, au bouton comme au geste de retour ; sur le même, la page reste où elle était. Test : `louange-retour` |
| E4 — « Réglages » de GCC Louange ouvrait la feuille « Affichage » du site (question 7) | Ouvrir les Options de l'app, après avoir vérifié qu'aucun réglage n'y manque. | **fait**. Trois réglages manquaient et sont dans les Options : « Je joue », la notation des accords (lettres ou chiffres), le choix de la partition lue quand il y en a plusieurs (avec « recopier »). La mention « Retenu sur ton compte » les suit. La feuille du site n'est plus montée dans l'app. Tests : `app-musiciens-options`, `app-musiciens-outils` |

### D3. Dépend d'iOS : à regarder sur le Mac, rien à coder ici

PDF fermé, page défilée de 54 pt ; clavier fermé, page décalée de 10 ou 19 pt ; sortie du mode louange après rotation
et clavier, setlist décalée de 65 pt ; lancement noir puis blanc ; voile d'une feuille qui s'arrête sous l'heure ; le
flou qui mord les titres au repos (accent d'« Église »). Les décalages relèvent sans doute de la même cause que D1,
ligne « Planning décalé » : à revoir une fois celle-ci prouvée.

### D4. Voulu, pas un défaut

Accueil pincé à 2,6 fois, barre d'onglets hors de l'écran : le zoom reste permis hors du lecteur (consigne du 16/12 :
« N'interdis pas le zoom sur les autres pages »).

## E. Préparé sans coder

### E1. Première page de GCC Louange

**Planche faite le 16/12** (`/planche` : directeur artistique, maquettiste, critique) : `docs/planches/planche-accueil-gcc-louange.html`
(à ouvrir dans un navigateur ; aussi créée en page privée pour Timothée). Trois pistes aux trois tailles, noms inventés :

1. **Feuille de service** (piste du rapport, recommandée) : le prochain service en grand, ses chants et leurs tonalités,
   « Jouer », « Reprendre », puis les autres setlists, Chants et Outils. Sombre comme l'app. Les deux cas vides sont
   dessinés (« Tu n'es pas de service d'ici dimanche », « La setlist n'est pas encore prête »).
2. **Retour de scène** : le titre du prochain chant en très grand sur noir, le reste dans un tiroir qu'on tire du bas.
3. **Signets du recueil** : une page claire à signets ; rouvre l'allure « document » et rompt avec le sombre de l'app.

Bande du bas : trois pistes d'icône pour GCC Louange (a : pastille sombre à note sur l'icône de GCC ; b, recommandée :
le logo en pastille blanche sur fond sombre ; c : une icône sans logo).

Verdict de la critique : **à retoucher avant de trancher**, la reprise n'a pas été faite. Ses points : l'icône b ne
montre pas la pastille blanche qu'elle annonce (le disque est caché sous le logo, ligne 248 du fichier) ; la piste 1
tient son caractère d'un liseré de couleur à peine visible, et l'emprunt recommandé (la tonalité du premier chant en
grand) n'est pas dessiné ; au téléphone, « Jouer » est au milieu de l'écran, Chants et Outils sous le bas de l'écran ;
les pistes 2 et 3 n'ont pas leurs cas vides ; aucune maquette à 1 024 px ; les icônes ne sont pas montrées sur un écran
d'accueil. Coût estimé de la piste 1 : un lot en deux tranches (accueil ; icône).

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

### E4. Sorti de C et de D (demande un écran redessiné ou une décision)

- **Réglages de GCC Louange** : fait en D2 (un seul panneau, les Options de l'app).
- **Page d'un chant 简谱 couchée** (famille 9, en gras) et vidéo couchée sous la barre d'onglets.
- **Téléphone couché au mode louange de GCC** : texte qui rapetisse, deux tiers de la largeur vides, feuille
  « Affichage » sans choix ; bulle du métronome qui dépasse du bas ; titre écrit deux fois ; titre coupé (17e).
- **Menu du chant couché** (17e) : coupé, « Annuler » caché, sans indice qu'il défile.
- **iPad debout dans GCC Louange** : une colonne, moitié droite vide ; crayon et signet seulement couché.
- **Feuilles** : titre à gauche ou centré, × ou non, poignée ou non ; Options et métronome de GCC Louange sans bouton
  de fermeture. **Hauts d'écran** : trois façons selon la page.
- **Une feuille ouverte bloque le geste de retour** (famille 1) : une feuille n'entre pas dans l'historique.
- **Setlist de GCC** : deux boutons de lecture, deux crayons sans libellé. « Choisi » noir ou blanc, Guitare | Piano
  dans un ordre différent entre Accords et Harmonie.
- **Planning sur iPad** : noms coupés à sept ou huit lettres. **Louange sur iPad couché** : 190 pt vides, cartes
  décalées de 24 pt. **Page de la fête** : contenu serré à gauche.
- **Chants chinois** : tranché le 16/12 (« ordre alphabétique »), passé en D2.
- **Guide sur iPhone** : captures d'ordinateur, « onglet Chants » qui n'existe pas au téléphone.
- **Logique à vérifier avec Timothée** : « 8 plannings attendent des noms » pour une page qui n'en montre qu'un ;
  prochaine présidence du 24/12 absente de Mes dates ; « Je joue… » redemandé à chaque entrée du mode louange de GCC
  alors que GCC Louange a le rôle.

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
| 16/12/2026 | C — reste du § 8 | 145bf79 (n° 7, 8, 9, 14, 15), c273f9f (n° 16 à 18, groupe 5) | `tsc` et lint complets propres ; `app-musiciens-*` sur cinq dispositions, avec `louange-je-joue`, `armure` et `louange-metronome*` sur trois appareils : 450 réussis, 12 ignorés par disposition, 3 échecs (21 min 36) qui sont une seule assertion de texte passée au tutoiement, adaptée puis rejouée : `app-musiciens-retrait` et `metronome-panneau`, 105/105 (3 min 48) | Tout le § 8 restant est codé, sauf ce qui va en E4 (Réglages à fondre dans les Options) et le lancement noir puis blanc (iOS). Le test du nom du style a été vérifié rouge sur l'ancien code. La machine de la session a redémarré pendant une pause : rien de perdu. Polices chinoises : tous les caractères ajoutés existaient déjà, à relancer quand même avant la mise en ligne (`python3 scripts/build-fonts.py`, demande `pip install fonttools brotli`). |
| 17/12/2026 | D — autres constats | cc5a7853, ff8a2adc, 3569a663, ee5a6b2f (D1 et D2) ; 0ff7348e, a334fb58, 64523a40 (D2) | `tsc`, lint et `validate` (384 chants) propres ; specs touchées sur téléphone et tablette, vertes | Ligne par ligne dans les tableaux D1 et D2. Caractères chinois : aucun nouveau depuis la dernière fabrication des polices (vérifié), polices inchangées. |
| 17/12/2026 | B8 et C11, au simulateur | 3c9db4ba, 1379cab5, 566856a2 | `app-installee-cadre` (nouvelle), `app-musiciens-ilots`, `look-zone-sure`, `haut-de-page`, téléphone et tablette : 42 réussis | C6 refaite, C5 et C2 corrigées, flou parti, pastilles ; détail dans « À vérifier sur le Mac ». |
| 17/12/2026 | Passe finale | 566856a2 | Specs du lot et voisines, cinq dispositions : 2 884 réussis, 207 ignorés par disposition, **16 échecs** (36 min) | 6 échecs d'`app-installee-cadre` sur ordinateur : la spec attendait une page qui défile, réservée au téléphone et à la tablette (seuls concernés). 10 échecs de `louange-reglages.spec.ts:123`, « marge Chiffres » (fr et zh, cinq dispositions) : **antérieurs à ce lot**, dans le test et non dans l'app. CL-4 (14/11) réserve les accords touchables du mode louange au réglage « Idées d'harmonie », éteint par défaut ; le test, écrit le même jour, ne l'allumait pas (rouge déjà noté dans `spec-corrections-interface.md` et `spec-retouches-2026-11-21.md`). Il l'allume désormais, vérifications inchangées : vert sur les cinq dispositions (des passes de vérification figées par la veille du Mac ont été rejouées, Mac éveillé : 21/21). |
| 17/12/2026 | F1 — toucher un accord | 454fd21, 9ebc0c0, 2b3ad17, d3bd4bb | `tsc` et lint propres ; specs de F1 et voisines, téléphone et tablette : 1 031 réussis, 14 échecs (41 min), tous traités : 3 antérieurs au lot (vérifiés sur f4a36fb1, corrigés : empreinte de `chords.json`, auteur devenu « 赞美之泉 », bascule 简谱 \| Paroles), 5 annotations du rappel (antérieures ; la page sautait de la hauteur de la bande à l'escamotage de la barre, corrigé dans `PerformanceMode`), 3 forScore et 3 demi-page dus à F1 (le toucher des tests tombait sur un accord ; helper `pointLibre`) | Le doigt simulé de Chromium se rapproche de l'élément cliquable voisin : les touchers des tests gardent 32 px d'écart. |
| 17/12/2026 | F2 — onze réglages | af0262d, 4caf44b, 8507e29 | Spec nouvelle et voisines, téléphone et tablette : 89 + 436 + 1 048 réussis (1 h 12) ; 6 échecs dus aux tests (« Idées d'harmonie » désormais allumé par défaut, touchers sur un accord), corrigés | Décisions dans « F2, fait le 17/12 » et « F2, après la relecture ». |
| 17/12/2026 | Relecture unique | 8507e29 | 3 tests ajoutés, rouges sur le code d'avant, verts après ; voisines téléphone et tablette : 262 réussis | Relecteur lancé sur Opus : la limite mensuelle de Fable était atteinte (retour le 19/12). « À corriger » : trois défauts de F2 et un mineur, tous corrigés. Rien dans F1, 9ebc0c0 ni les tests. |
| 17/12/2026 | Passe finale | 8507e29 puis 56d24f2 | 59 specs du lot et voisines, cinq dispositions : ordinateur 1 154 réussis, 1 échec (41 min) ; tablette couchée et 1 440 px 1 943 réussis, 2 échecs (1 h 24) ; téléphone et tablette 2 346 réussis, 2 échecs (1 h 24) | Les cinq échecs sont traités. Annotation ancienne au grand écran, barre escamotée : vrai défaut, déjà là avant le lot, que l'ancien test ne voyait pas ; corrigé (56d24f2). Toucher à 15 % à 1 440 px : le helper cherche aussi de côté. Connexion répétée de `louange-toutes-setlists` : la session du tour d'avant restait ouverte (B2). `louange-tous-les-chants:55` : mesures prises avant et après défilement, échec antérieur (f4a36fb1). `deux-volets-finitions` : délai sous charge, vert seul. |
| 17/12/2026 | F3 — icône | (ce commit) | `tsc` et lint propres ; `app-musiciens-porte` (nouveau test F3), `coherence`, `restes-b6`, `navigation-2-finition`, téléphone et tablette : 85 réussis ; test F3 aussi sur ordinateur | Planches montrées (clé de sol, mots, grille de 4 typos × 4 fonds). Premier choix de Timothée : « j'aime bien le H » (« louange » noir sur crème), branché (5f393d1). Puis, après des pistes en or (G, L, mot) : « Brancher Louange T », soit « Louange » en Playfair Display 900 italique, doré en relief fin sur crème #f4ead8, rendu par Playwright (dégradé or, éclairage SVG) ; montré à 60 et 180 px à côté de GCC, clair et sombre, puis branché aux mêmes fichiers : `public/icon-louange-{180,192,512}.png`, manifeste de la porte (`any maskable`, le mot tient dans le cercle de 80 %), `apple-touch-icon` de `/musiciens`. Le site principal garde la sienne. Cache du service worker inchangé (`/icon…` déjà servi en « stale-while-revalidate »). À voir au simulateur : ajout à l'écran d'accueil. |
| 17/12/2026 (soir) | Vérification au simulateur, S1 et S2 | (ce commit) | `tsc` et lint complets propres ; `reglages-contre-intuitifs` (un test ajouté, vu rouge avant la correction) et `app-musiciens-outils`, téléphone et tablette : 46 réussis (54 s), avec le Chrome du Mac (le Chromium de Playwright n'y est plus) | Quatre simulateurs, iOS 27.2. Tout est bon sauf une glose chinoise coupée dans Outils, corrigée. S1 et S2 reproduits, causes et propositions en fin de spec. Trois demandes de Timothée notées. |
| 18/12/2026 | Choriste et Présidence retirés du site ; S2 et S1 corrigés | 151c1e62 (retrait), 6d50f9aa (S2), f441cb8e (S1) | `tsc`, lint et `validate` (384 chants) propres ; téléphone et tablette, avec le Chrome du Mac : retrait, dix specs, 326 réussis et 5 échecs qui étaient trois tests à adapter (corrigés, 100/100 au second passage) ; S2, huit specs, 192 réussis ; S1, `ma-partition-reprise`, 18 réussis ; dernière passe, dix specs : 372 réussis, 7 ignorés, 1 échec | Ordre de Timothée du 18/12. Sept tests de S2 et quatre de S1, vus rouges avant la correction. **Deux tests échouent, déjà avant ces commits** (contre-épreuve faite) : `setlist-partage` « PS13 » et `louange-bandeau-lecture` sur tablette, voir la section. Pas de passe sur cinq dispositions ni de relecteur : à faire en fin de lot. |
| 16/12/2026 | E — préparé | (ce commit) | — | Planche de l'accueil et des icônes faite, critique « à retoucher » (E1) ; comparaison des deux voies de connexion (E2) ; icônes (E3) ; liste de ce qui sort de C et de D (E4) ; données de la base listées. Questions à Timothée : ci-dessous. La relecture unique par le relecteur n'est pas faite : elle attend la fin de D. |

### Questions à Timothée (en une liste)

1. **Flou d'iOS en haut** (B8) : veux-tu que la session du Mac essaie la bande fixe unie collée en haut, bien que cela
   ressemble à l'essai n° 4 de ton tableau du § 8 ?
2. **Une seule connexion** (E2) : GCC Louange reste-t-elle à `/musiciens` du même domaine (alors voie 1, une seule app
   installée), ou part-elle sur `musiciens.<domaine>` (alors les sessions sont séparées quoi qu'on fasse, sauf code à
   usage unique) ?
3. **Première page de GCC Louange** (E1) : la piste 1, « Feuille de service », te convient-elle, une fois retouchée ?
4. **D13** : l'app rouvre-t-elle toujours le dernier chant, ou seulement s'il date de moins de trois heures, l'accueil
   sinon ?
5. **« Ton prochain service »** : tiré du planning (là où tu es inscrit), avec le prochain culte en gris si tu n'es
   pas de service ?
6. **Icône de GCC Louange** (E3) : la piste b (logo en pastille blanche sur fond sombre) ? À vérifier d'abord dans le
   simulateur : `apple-icon.png` a des coins transparents, qu'iOS remplit de noir.
7. **Réglages de GCC Louange** (E4) : « Réglages » peut-il ouvrir les Options de l'app, pour n'avoir qu'un panneau ?
8. **C5 et C2** (B8) : si l'inspecteur confirme les hypothèses, retenir la marge du bas par orientation, et fermer le
   menu ouvert quand on tourne l'appareil ?
9. **Données de la base** (fin de E) : les corriges-tu toi-même (« Groupe Fidelité », les deux « Noël 2026 · Gp Bonté »,
   l'adresse YouTube en note) ?
10. **Chants chinois** (E4) : une seule règle de rangement pour GCC et GCC Louange, laquelle ?

### Réponses de Timothée (16/12/2026, au soir)

- **Question 4, D13** : « Je préfère ça, ça ouvre le dernier chant a été joué, mais du coup pas de page avec les
  services et tout ». Lecture retenue (la mienne, à corriger si elle est fausse) : l'app rouvre toujours le dernier
  chant joué, sans règle des trois heures, et il n'y a **pas de page d'accueil avec les services**. La piste 1 de la
  planche n'est donc pas à coder ; les questions 3 et 5 tombent. Le panneau des setlists reste l'écran de celui qui
  n'a pas encore de dernier chant (premier lancement, chant disparu).
- **Question 6, icônes** : « j'aime pas les icones que tu as proposé ». Les trois pistes a, b, c sont écartées. À
  refaire : de nouvelles pistes, après avoir demandé à Timothée ce qu'il attend de l'icône (question posée le 16/12).
- **Question 10, chants chinois** : « ordre alphabétique ». Lecture retenue (la mienne) : dans GCC Louange comme dans
  GCC, les chants chinois se rangent par leur pinyin, mêlés aux autres sous les lettres A à Z ; plus de bloc de
  caractères après Y, et l'index n'a que des lettres. À coder en D2 (`musiciens/PanneauChants.tsx`, `grouper` et
  `IndexChants`).
- **Sur quoi vérifier** : Timothée demande s'il vaut mieux ne vérifier que sur iPhone et iPad, sans les cinq
  dispositions. Recommandation faite le 16/12, **à confirmer par lui** : regarder à l'œil seulement sur iPhone et
  iPad, dans le simulateur ; tests automatiques pendant le travail sur téléphone et tablette seulement, pour les specs
  touchées ; une seule passe sur les cinq dispositions à la fin du lot, avant la relecture (le même code sert
  l'ordinateur). La règle du `CLAUDE.md` (« sur les trois appareils ») n'est pas changée tant qu'il ne l'a pas dit.

- **Question 2, domaine** : « ce sera dans un sous domaine ». Conséquence : la session de GCC et celle de GCC Louange
  sont séparées (une par adresse), et sur iOS chaque icône de l'écran d'accueil a en plus son propre rangement. La
  voie 1 de E2 (une seule app installée) ne donne donc plus une connexion unique. Recommandation faite le 16/12 : ne
  pas écrire le code à usage unique (voie 2) ; on se connecte une fois dans chaque app, puis la session dure, et le
  trousseau remplit le formulaire, qui s'ouvre désormais dans l'app (B2). À reprendre seulement si Timothée y tient.
- **Question 1, flou** : « si c'est la seule solution d'accord ». Ordre retenu pour le Mac : d'abord ce qui ne coûte
  rien (corriger les décalages de page de D, relever la couleur des éléments fixes et l'effet d'un changement de page),
  puis la bande fixe unie seulement si le flou cache encore quelque chose.
- **Question 7, Réglages** : Timothée demande si un seul panneau est le mieux pour l'usage. Réponse donnée : oui.
  À faire en D, sauf avis contraire : « Réglages » ouvre les Options de l'app, après avoir vérifié qu'aucun réglage de
  la feuille « Affichage » ne manque dans les Options (sinon l'y ajouter d'abord).
- **Question 8, C5 et C2** : « fait ce qui améliore l'expérience utilisateur ». Délégué : si le Mac confirme, retenir
  la marge du bas ; pour la page rétrécie, corriger la cause si on la trouve, sinon fermer le menu ouvert quand on
  tourne l'appareil.
- **Question 9, données** : Timothée demande de quoi il s'agit ; expliqué le 16/12 (trois saisies faites dans le site,
  pas du code). Réponse attendue.

- **Icône, suite** : « je veux un truc qui se différencie beaucoup avec celui de GCC ». Les nouvelles pistes ne
  partent donc pas du logo de l'église : autre forme, autre couleur, reconnaissable d'un coup d'œil à 60 px à côté de
  l'icône de GCC. À montrer sur un écran d'accueil (fond clair et fond sombre, avec d'autres icônes), ce que la
  première planche ne faisait pas.
- **Question 9, données** : « je fais moi même ». Timothée corrige lui-même « Groupe Fidelité », les deux
  « Noël 2026 · Gp Bonté » et l'adresse YouTube en note. Aucune session n'y touche.

Plus aucune question ouverte au 16/12 au soir.

### Pour reprendre (session suivante, au cloud ; écrit le 17/12/2026 à midi)

Branche `sous-domaines`, tout est poussé. Ordre : F1, F2, F3, passe de tests, relecture unique (diff depuis f4a36fb1).

**F1. « Toucher un accord pour voir comment le jouer » : codé, tests à finir.** Décision de Timothée (17/12, « Oui, vas-y ») : le
réglage est séparé d'« Idées d'harmonie », allumé par défaut, dans le mode louange et GCC Louange, avec ou sans accès Harmonie
(`perf-accords-toucher`, par compte ; `VoletHarmonie.tsx`, `PerformanceMode.tsx`, `MargeAffichage.tsx`, `OptionsAffichage.tsx`).
« Idées d'harmonie » ne commande plus que les noms de section et « Ici ». Espace (pédale) ne rouvre plus l'accord touché. Cela lève
CL-4 et CI-6 (14 et 15/11). `tsc` et lint propres. Passe téléphone et tablette arrêtée à 342 tests sur 2 024, quatre échecs, dont
aucun ne porte sur les accords :
- `coherence:225`, guillemets à espace ordinaire dans `fr.json`, antérieur au lot : **corrigé**, à rejouer ;
- `jianpu-integration:24`, empreinte de `chords.json` (le fichier n'a pas été touché dans ce lot) ;
- `jianpu-integration:658`, auteurs « 曾祥怡词 / 游智婷曲 » introuvables ;
- `jianpu-par-defaut:260`, bouton « Partition 简谱 » introuvable dans la marge (devenu une bascule 简谱 | Paroles).
Les trois derniers sont à vérifier sur f4a36fb1 avant de les dire antérieurs. Les touchers « au centre » des specs passent par
`toucherCentre` (`tests/helpers/louange.ts`), qui évite les accords. `louange-harmonie:132`, instable depuis novembre : le test
touchait la feuille avant qu'elle monte ; corrigé, à rejouer. Place des accords à l'écran, quatre chants au téléphone : 0 à 7 % du
tiers droit, 6 à 24 % du centre et de la gauche.

**F2. Onze réglages contre-intuitifs : à coder, go de Timothée le 17/12 (« Tous »).** Les n° 1 à 3 ont été vus en vrai.

| N° | Constat et cause | À faire |
|---|---|---|
| 1 | Guitariste au capo 1 : toucher « Paroles » ou « Accords » fait passer les accords de F à F#, et rallumer ne les rend pas. `capoActive = rolePreset === "guitariste"` et `clearRolePreset()` au toucher (`PerformanceMode.tsx`) | Le capo reste. Règle avec le n° 2 |
| 2 | « Je joue » s'efface (« Aucun », retenu) au même toucher | Garder l'instrument ; le toucher ne change que ce qu'il nomme (retirer les quatre `clearRolePreset()` des interrupteurs, dans la marge et dans les Options) |
| 3 | GCC Louange remet ordre, paroles et style à ceux de l'instrument à chaque ouverture (`applyRolePreset(app.vue)`), alors que l'écran dit « Retenu sur ton compte » | Appliquer la vue de l'instrument la première fois, ou quand l'instrument change (profil, planning) ; ensuite, garder les choix. Lève la règle du 11/12 |
| 4 | « Accords », « Transitions » et « Voir mes annotations » se rallument à chaque ouverture (`useState(true)`) | Les retenir comme « Paroles » (clés dans `reglagesCompte.ts`) ; l'accord passé par la page setlist (`initialShowChords`) l'emporte toujours |
| 5 | Deux réglages « Idées d'harmonie » : pages (`gcc-harmonie-idees`, allumé) et lecteur (`perf-idees-harmonie`, éteint) | Un seul. Décision déléguée : allumé par défaut ; la valeur du compte l'emporte, sinon celle des pages |
| 6 | Éteindre « Accords » puis « Paroles » passe en vue Structure sans prévenir (`structureMode`), et dans cette vue « Accords » se lit éteint | Le dernier des deux ne s'éteint pas sans le dire : soit il rallume l'autre, soit la vue Structure se choisit seulement dans « Ordre » ; trancher et l'écrire |
| 7 | Mêmes choix, noms différents : « Tout le chant / Une fois chacune / Plan » (GCC), « Ordre joué / Sections uniques / Structure » (GCC Louange) | Les mots de GCC partout (`margeAffichage.ordre*`), y compris en chinois |
| 8 | « Partition » : texte ou 简谱 (`appMusiciens.options.partition`), la version lue (`performance.partition`), un style (`dispositions.partition`) | Garder « Partition » pour un seul sens ; par exemple « Version lue » et « Style ». Trancher et l'écrire |
| 9 | « Hors-ligne » (Outils de GCC Louange) ressemble à un interrupteur et copie aussitôt les setlists | Un libellé d'action : « Copier mes setlists pour le hors-ligne » |
| 10 | « Mode d'affichage : Pages », bouton seul sans effet | Le retirer |
| 11 | « Thème » dans GCC Louange change à chaque toucher sans montrer les choix | Les trois choix visibles : Clair, Sombre, Sépia |

Un test par correction. Texte chinois ajouté : `python3 scripts/build-fonts.py`.

**F2, fait le 17/12/2026 (après-midi).** Tests : `tests/reglages-contre-intuitifs.spec.ts`, un par numéro (n° 6 dans
`louange-sections-uniques.spec.ts`, dont le test O7 décrivait l'ancien comportement). Ce qui a été tranché :
- n° 1 et 2 : les interrupteurs Accords et Paroles (marge du site, Options de l'app) ne retirent plus l'instrument. « Je
  joue » ne change que si on y touche ; le capo du guitariste suit l'instrument.
- n° 3 : la vue d'instrument appliquée est retenue (`musiciens-vue-<uid>`, recopiée sur le compte). Elle s'applique une
  première fois, puis seulement si l'instrument change. Le lecteur ne la reçoit qu'une fois le profil et le planning
  connus (ou absents) : la vue tirée du seul profil, puis celle du planning, ne réinitialise plus les choix à chaque
  lancement. Lève la règle du 11/12 (« à chaque ouverture »).
- n° 4 : `perf-show-chords`, `perf-show-transitions`, `perf-show-annotations`, recopiés sur le compte. Sans valeur
  retenue, les accords suivent l'instrument ; l'accord passé par la page setlist l'emporte toujours, sans être retenu.
- n° 5 : un seul réglage (`src/lib/harmonie/reglageIdees.ts`), allumé par défaut ; la valeur du compte l'emporte, sinon
  celle des pages ; écrire pose les deux clés. Décision déléguée (spec, 17/12) appliquée telle quelle.
- n° 6, **décision déléguée (session F2, 17/12)** : la vue Structure se choisit seulement dans « Ordre ». Le chemin O7
  (paroles et accords éteints = Structure) est retiré ; éteindre le dernier des deux rallume l'autre, à l'écran, et un
  état ancien où les deux sont éteints montre les accords. Raison : une page sans paroles ni accords est vide, et la
  seule façon de la montrer sans surprise est de ne jamais y arriver par un interrupteur.
- n° 7 : « Tout le chant / Une fois chacune / Plan » dans GCC Louange aussi (« 完整顺序 / 每段一次 / 只看结构 »).
- n° 8, **décision déléguée (session F2, 17/12)** : « Partition » garde le sens Texte ou 简谱 (le choix de l'app). La
  version lue devient « Version lue » (阅读版本), la tuile du style « Style » (样式), et le style gravé « Imprimée »
  (印刷), son nom dans les cinq styles. Raison : les trois mots se lisent alors sans contexte.
- n° 9 : « Copier mes setlists pour le hors-ligne » (保存我的歌单供离线使用), sur deux lignes au besoin.
- n° 10 : la tuile « Pages » et son titre sont retirés.
- n° 11 : Thème, une bascule à trois choix visibles (Clair, Sombre, Sépia).
- Caractères chinois ajoutés : tous déjà dans `SourceHanSansCN-Medium-sub.woff2` (vérifié) ; polices inchangées.

**F2, après la relecture (17/12/2026, soir).** Trois défauts trouvés par le relecteur, corrigés, un test chacun (rouges sur
le code d'avant, verts après) :
- Choriste et Présidence n'ont pas d'interrupteur Accords : éteindre puis rallumer Paroles leur laissait les accords, sans
  moyen de les retirer, d'une ouverture à l'autre. Leurs accords restent éteints et ne se montrent que paroles masquées,
  sans que ce soit retenu.
- Profil illisible (hors ligne) : la vue tombait sur « pianiste » et s'appliquait. Un profil en échec ne donne plus de vue
  tirée du profil ; celle du planning, si elle est connue, vaut toujours.
- Deux instruments : passer d'une setlist où l'on sert à la guitare (planning) à un chant seul (profil : piano) réappliquait
  la vue à chaque page. **Décision déléguée (session F2, 17/12)** : une vue retenue par source,
  `musiciens-vue-<uid>` (profil) et `musiciens-vue-planning-<uid>` (planning). La vue du planning se réapplique quand
  l'instrument du planning change d'un service à l'autre ; celle du profil, quand l'instrument du profil change. Changer
  de page ne réinitialise plus rien. Raison : c'est la lecture de « quand l'instrument change (profil, planning) » qui ne
  dépend pas de la page ouverte ; elle se défait en une ligne si Timothée préfère autre chose.
- Mineur : Accords, Transitions et Annotations retenus par compte (`perf-show-*-<uid>`), jamais repris d'un autre compte
  du même appareil, comme les deux vues.

**F3. Icône de GCC Louange (fait le 17/12 : piste H, voir l'Avancement ; le texte ci-dessous est la première demande) : choix de Timothée (17/12) : « tu peux mettre une clé de sol […] en t'inspirant des couleurs du logo
de GCC ».** Aucune des trois pistes de `docs/planches/planche-icone-gcc-louange.html`. Donc une clé de sol, avec le rouge et le bleu
du sceau, sans reprendre le sceau, l'anneau, le globe ni la croix. Lecture retenue : clé de sol blanche sur un fond plein rouge
(#e3120b environ, à relever dans `public/apple-icon.png`), une touche du bleu clair du globe au plus. iOS montre GCC comme un rond
sur **carré blanc** (vu au simulateur) : un fond plein rouge s'en distingue, un fond blanc non. Dessiner la clé en tracé SVG (pas
une police), image carrée et opaque, sujet dans le cercle central de 80 %. La montrer à Timothée à 60 et 180 px à côté de GCC, clair
et sombre, **avant** de la brancher (`src/app/musiciens/manifest.webmanifest/route.ts`, `src/app/musiciens/layout.tsx`). Le nom
« GCC Louange » s'affiche en entier.

**Ensuite** : une passe des specs touchées sur les cinq dispositions, la relecture unique, puis le compte rendu. Restent pour le Mac :
le formulaire de connexion dans l'app (déconnecté), l'index A–Z sur iPhone 17e et iPad mini, F1 à F3 dans le simulateur.

Pièges : nommer les specs avec « .spec.ts », sinon les quatre serveurs démarrent et l'attente dépasse ; une seule suite Playwright à
la fois, et ne pas modifier `src/` pendant qu'elle tourne ; `test-results/` se vide à chaque lancement, captures de planche
comprises ; la base simulée ignore les filtres `where` des setlists ; `louange-*` en entier, c'est 6 800 tests : choisir les specs
voisines ; un Mac en veille fige les tests (`pmset -g log`). Au simulateur, un clic par script ne vaut pas un toucher.

## À vérifier sur le Mac : fait le 17/12/2026

Simulateur, iOS 26 : iPhone 18 Pro et iPad Pro 13 pouces. Les deux apps installées, sur un serveur de développement derrière
un relais local qui refuse toute écriture (Firestore et `/api/`) : rien n'est parti dans la base. Les deux apps étaient déjà
connectées.

| Point | iPhone | iPad |
|---|---|---|
| A2, lancement | vu, bon : plus de « Chargement… », dernier chant 4 s après le toucher (serveur de développement). Le noir d'iOS (1,6 s) puis le blanc restent | vu, bon |
| B1, zoom | vu, bon : recherche des chants (échelle 1, clavier ouvert), A+ trois fois vite = 130 %, pincer ne zoome pas le lecteur et zoome Accords (×1,9). Champs de la connexion, du Profil et du Back-Office : pas touchés un à un, la règle CSS (16 px) relevée sur les trois sortes de champ | non refait |
| B2, connexion | formulaire **pas vu** (il faudrait se déconnecter). Retour : depuis l'accueil de l'app, le geste rend le panneau Setlists ; depuis un chant, il rend ce chant. Chant cité dans Harmonie : s'ouvre dans l'app. Vu, bon | non refait |
| B3 (C11), pastilles | — | îlots : vu, bon, 72 et 60 px justes. Vu à la place ailleurs, **corrigé** : les pastilles mordaient le titre du chant, le titre des panneaux de gauche, « ‹ Lecteur » et, dans GCC, le titre des pages |
| B4 (C7), geste du bord | vu, bon : premier geste, la setlist ; second, la liste | — |
| B5 (C9), Planning | vu, bon : Culte, Groupes, EDD, Prépa. Table et Back-Office sur le 20/12 ; Campus, Intergroupe, Interfranco n'ont plus de date à venir. « Voir dans le planning » avec « Seulement mes dates » : la date est à l'écran (entourée 2,5 s) | page vue, bonne |
| B6 (C8), scan couché | vu, bon dans GCC : pleine largeur, défile, accords sur leurs notes, glisser de côté tourne la page, redressé = page entière | — |
| B7 (C10), index A–Z | vu, bon ; index lâché en mouvement : reste sur la lettre. iPhone 17e : pas vu (app non installée) | vu, bon, plein écran et fenêtre étroite. iPad mini : pas vu (app non installée) |
| B8 (C6), bande de l'heure | **la correction d'origine ne marchait pas**, refaite (ci-dessous). Sombre, Sépia, Clair, iPhone en clair ou en sombre, panneaux, pages Outils : vu, bon, en direct | vu, bon au lancement ; un thème changé en cours de route ne se voit dans la bande qu'au lancement suivant |
| B8, flou en haut | parti, page défilée ou non | parti, setlist défilée comprise |
| B8 (C5), marge du bas | hypothèse confirmée (34 → 0 px), **corrigée** : 34 px au retour | — |
| B8 (C2), page rétrécie | cause trouvée, **corrigée** (ci-dessous) | — |
| § 8 n° 7, panneau couché | vu, bon : rien sous la Dynamic Island | — |
| Popover et clavier | vu, bon : la liste s'arrête au-dessus du clavier, la page ne bouge pas quand il se ferme | — |
| D3, sortie du mode louange après rotation | **corrigé** (la page restait décalée de 62 px) ; vu, bon | — |
| D3, voile des feuilles | s'arrête sous l'heure : limite d'iOS, laissée | — |

### Ce que le simulateur a appris

- **Bande de l'heure et flou (C6).** iOS ne lit pas le fond de `html` ni de `body` : l'hypothèse de B8 était fausse. Il lit
  un élément fixe, uni, collé en haut, d'au moins 8 px (1, 2 et 4 px ne suffisent pas) : la bande prend alors sa couleur et le
  flou disparaît. L'essai n° 4 du § 8 avait une bande haute de `--sat`, qui vaut 0. Codé : `BandeHeure.tsx` et
  `data-bande-heure` (`globals.css`), dans les deux apps, seulement installées. Le fond par thème (`data-fond-app`) reste : la
  bande en hérite.
- **iOS lit la couleur quand l'élément paraît, puis plus jamais** : l'élément est remplacé à chaque changement de couleur.
  **iPad : après le premier toucher, toute relecture échoue** et le flou revient jusqu'au prochain lancement ; une bande
  inchangée tient. Sa couleur s'y fige donc au premier toucher (elle se relit si l'iPad passe en sombre).
- **Page rétrécie (C2).** Une feuille ouverte (react-remove-scroll) pose une marge « fenêtre − page » ; en pleine rotation,
  la fenêtre a encore l'ancienne largeur : 874 − 402 = 472 px de marge. Au toucher, cette marge est remise à 0. Le
  métronome reste ouvert quand on tourne l'appareil.
- **Page décalée de 62 px (D3)** : la page couchée commence en haut de l'écran, debout sous l'heure ; iOS garde l'écart.
  Une page qui était en haut y revient (`RotationEnHaut.tsx`).
- **Marge du bas (C5)** : `MargeBasRetenue.tsx` garde la plus grande valeur vue pour cette taille de fenêtre ; toutes les
  marges du bas lisent `--sab`.
- **Flou au retour de « Ouvrir GCC », iPad (18/12/2026)** : le flou revenait à ce retour et restait jusqu'à la fermeture
  de l'app, la page elle-même inchangée. `BandeHeure.tsx` recharge la page à ce retour (`pagehide` puis `pageshow`),
  ce qui remet aussi la bonne largeur quand l'iPad a tourné entre-temps. Essais et raisons :
  `spec-ma-version-gcc-louange.md`, « Corrections après la vérification au simulateur ».

## Signalé par Timothée le 17/12/2026 au soir : à reproduire sur le Mac, sans corriger

Hors du lot. Ces deux points se diagnostiquent seulement : cause prouvée par capture et `fichier:ligne`, puis une
correction proposée ici. Le code attend une spec et le go de Timothée, dans une session neuve. Rien ne s'écrit dans la
vraie base : la lecture des annotations existantes de Timothée est permise, les écritures passent par la base simulée
(`tests/helpers/fakeSession.ts`).

**S1. Les annotations du mode louange changent de place d'un appareil à l'autre** (« quand on passe d'iPad à Mac par
exemple »). Piste relevée dans le cloud : un dessin garde des coordonnées d'écran (`src/lib/annotations/strokes.ts`,
`AnnotationData.w/h`), simplement mises à l'échelle de l'autre écran (`AnnotationCanvas.tsx`, `scaleX: w / data.w`).
Or la mise en page change d'un appareil à l'autre : forme de l'écran, colonnes, retours à la ligne. La clé de page
(`computePageKey`, `signatureAffichage` dans `src/lib/performance/blocks.ts`) ne dit rien de l'appareil. Une page qui
porte les mêmes blocs charge donc les traits de l'autre appareil, au même endroit de l'écran et non du texte.
- À faire :
  1. Sur un chant où Timothée a vu le défaut, regarder la même page sur l'iPad (simulateur) puis sur le Mac (navigateur), en lecture seule, et capturer les deux.
  2. Reproduire le défaut avec la base simulée : tracer à une taille de tablette, relire à une taille d'ordinateur, mesurer l'écart.
  3. Dire si la piste est la bonne.
  4. Proposer la correction. Le plus probable : accrocher les dessins au texte (section, ligne, caractère), comme les traits de « Ma partition » (`useTraitsAncres.ts`, `src/lib/annotations/ancres.ts`), et dire ce que deviennent les annotations déjà faites.

**S2. Modifier un refrain (accords ou paroles) le modifie à toutes ses répétitions**, alors qu'on veut ne changer
qu'un passage. Piste relevée dans le cloud : dans le `.cho`, le refrain est écrit une fois et l'ordre joué le répète ;
une retouche change cette unique copie. Le choix « Toutes les répétitions / Seulement ce passage » existe déjà
(`EditLineSheet.tsx`, `repeatScope`, `passages`), mais seulement dans certains cas.
- À faire :
  1. Demander d'abord à Timothée par où il est passé : page de la setlist, page du chant ou mode louange ; quel appareil ; quel chant ; si le choix « Seulement ce passage » s'est affiché.
  2. Refaire ce chemin au simulateur pour le voir, sans enregistrer : le relais refuse les écritures.
  3. Le reproduire avec la base simulée.
  4. Trouver pourquoi le choix manque sur ce chemin, ou pourquoi il ne tient pas.
  5. Proposer la correction.

## Vérifié au simulateur le 17/12/2026 (soir)

Simulateur, **iOS 27.2** (Xcode 27.3 n'a pas de simulateur iOS 26) : iPhone 18 Pro, iPad Pro 13 pouces (M5), iPhone 17e,
iPad mini (A20 Pro), un seul allumé à la fois (le Mac de 16 Go saturait à quatre). Serveur de développement derrière le
relais local : 43 écritures refusées (connexions, réglages), rien n'est parti dans la base. Timothée s'est connecté
lui-même. Les réglages changés pendant l'essai ont été remis comme au départ.

| Point | iPhone 18 Pro | iPad Pro 13 |
|---|---|---|
| F3, icône | **bon.** GCC Louange supprimée puis réinstallée : « Louange » doré sur beige, en clair et en sombre ; nom « GCC Louange » entier ; GCC garde son sceau. Le mot se lit, mais il est petit à la taille réelle (≈ 47 pt de large) | **bon**, clair et sombre |
| B2, connexion déconnecté | **bon** : « Connecte-toi pour ouvrir GCC Louange », formulaire dans l'app, sans barre de Safari | **bon**, en deux volets |
| A2, dernier chant (question de Timothée pendant l'essai) | **bon** : après une vraie fermeture, l'app revient sur le dernier chant et sa page. La liste vue au premier lancement venait de la réinstallation | — |
| F1, toucher un accord | **bon** : « Bb » ouvre le panneau de l'accord ; à droite la page suivante, au centre la barre, à gauche la page d'avant | **bon** |
| F2 n° 1 et 2 | **bon** : guitariste, capo 1 (E/G# A B E) ; éteindre puis rallumer Paroles ne change ni les accords ni « Je joue » | Options vues, mêmes libellés |
| F2 n° 3 | **bon** : « Une fois chacune » et paroles masquées tiennent sur trois relancements, la vue ne se réapplique pas | — |
| F2 n° 4 | **bon** pour Accords (éteint, le reste au relancement, clé par compte). Transitions et « Voir mes annotations » : pas vus à l'œil, couverts par les tests | — |
| F2 n° 5 | **bon** : « Idées d'harmonie » allumé par défaut | — |
| F2 n° 6 | **bon** : éteindre Paroles quand Accords est éteint rallume Accords à l'écran | — |
| F2 n° 7 à 11 | **bon** : « Tout le chant / Une fois chacune / Plan » ; « Version lue », « Style », « Imprimée » ; « Copier mes setlists pour le hors-ligne » entier ; plus de « Pages » ; Thème à trois choix | **bon** (n° 7, 8, 10, 11 vus) |
| Choriste et Présidence (mode louange de GCC) | **bon**, essayé en Présidence : pas d'interrupteur Accords ; les accords ne paraissent que paroles masquées et repartent quand on les rallume. Choriste : laissé aux tests | — |
| Musicien à deux instruments, vue tirée du planning | pas visible avec ce compte (pianiste partout) : laissé aux tests de `reglages-contre-intuitifs`, verts ce soir | — |
| Annotations anciennes quand la barre se cache | — | **bon** : annotation ancienne simulée sous une ligne de paroles ; barre ouverte puis cachée, le trait reste à 1,7 px sous la ligne |
| Outils, glose chinoise | **défaut, corrigé** : « 和声建议 » se coupait en « 和 » / « 声建议 » à côté de l'interrupteur (`PanneauOutils.tsx:67`, `whitespace-nowrap`), un test | — |

| Point | iPhone 17e | iPad mini |
|---|---|---|
| F3, icône | nouvelle icône vue dans la feuille d'ajout à l'installation | idem |
| B7, index A–Z | **bon, avec une réserve** : vu depuis l'app connectée, sortie vers `/songs` (barres d'iOS en plus, écran plus court) : index de 164 à 577, sous l'en-tête (152), 26 lettres. La liste est réservée aux membres : GCC installée à part demanderait une connexion de plus | **bon**, dans GCC installée : fenêtre étroite (375 × 925) index de 224 à 835, en-tête à 212, barre d'onglets à 847 ; fenêtre large (594 × 1064) index de 283 à 915 |

**Ce que le simulateur a appris ce soir.** Il ne supprime pas toujours le dossier d'une app web supprimée : au
redémarrage de l'écran d'accueil, la copie supprimée est revenue avec l'ancienne icône (iPhone et iPad). Une seconde
suppression l'a retirée du disque. Ce n'est pas un défaut de l'icône.

## S1, diagnostic du 17/12/2026 : la piste est la bonne, pour les anciennes annotations seulement

Deux calques existent. Mesures avec la base simulée (Chrome, spec provisoire non commitée), un trait rouge posé sous un mot.

| Calque | Tracé à | Relu à | Écart avec le mot |
|---|---|---|---|
| Traits du Crayon d'aujourd'hui (MP-5, `partitions/{uid}__{chant}`, accrochés au texte) | 1032 × 1344 (iPad Pro portrait) | 1376 × 1000, 1440 × 820, 1280 × 720, 1100 × 800, 834 × 1150, 402 × 812 | **0 px partout** |
| Anciennes annotations de page (`annotations/{uid}__{setlist}__{clé}`), chant court | 1032 × 1344 | 834 × 1150 (iPad 11) | 35 px trop haut (presque une ligne, interligne 41), 48 à 60 px trop à gauche |
| idem | 1032 × 1344 | 1440 × 820 (Mac) | **100 px trop haut (deux lignes et demie), 93 à 128 px trop à droite** |
| idem | 1376 × 1000 (iPad Pro paysage) | 1440 × 820 | 46 px trop haut, 9 à 16 px à droite |
| idem | 1376 × 1000 | 1280 × 720 | 72 px trop haut |
| Anciennes annotations, chant long (`abba-pere`) | 1032 × 1344 | les six autres tailles | le trait **ne s'affiche plus du tout** |

Au simulateur, iPad Pro : la même annotation ancienne, juste en portrait, passe une ligne plus haut (62 px) et s'étire
d'un tiers dès qu'on tourne l'iPad.

- **Cause 1, le décalage** : une ancienne annotation garde des points en pixels de l'écran d'origine et ses dimensions
  (`src/lib/annotations/strokes.ts`, `AnnotationData.w/h`). À la lecture, elle est seulement étirée aux dimensions du
  nouvel écran (`src/components/performance/AnnotationCanvas.tsx:74-75`). Le texte, lui, ne s'étire pas : même police,
  même marge.
- **Cause 2, quelle annotation se charge** : la clé de page est faite des sections présentes sur la page et des réglages
  d'affichage (`src/lib/performance/blocks.ts:461-485` et `:537-556`), sans rien sur l'écran. Un chant court tient sur
  une page partout : même clé, trait décalé. Un chant long ne se découpe pas pareil : autre clé, trait absent.
- **Cause 3, à corriger en premier** : « Recopier dans ma partition » étire les points de la même façon avant de les
  accrocher au texte (`src/components/performance/hooks/useTraitsAncres.ts:133-136`). Une recopie faite sur un autre
  appareil que celui du dessin **fige le décalage** dans le nouveau calque, et supprime l'original
  (`PerformanceMode.tsx:1727-1746`).
- **Le compte de Timothée** (lecture seule) : quatre partitions, un seul trait accroché (un point, 21/11). Ses dessins
  sont donc presque tous des anciennes annotations. Il ne sait plus sur quel chant il a vu le défaut : l'étape 1
  (capturer son chant sur l'iPad puis sur le Mac) n'a pas pu se faire.

**Correction proposée** (à spécifier, pas codée) :
1. Ne proposer « Recopier dans ma partition » que sur un écran aux dimensions du dessin (à quelques pixels près) ;
   ailleurs, dire « Dessinée sur un autre écran : ouvre cette page sur l'appareil d'origine pour la recopier ».
2. Ne plus afficher une ancienne annotation sur un écran d'une autre taille : un trait absent trompe moins qu'un trait
   faux. Un bandeau le dit.
3. Après un délai annoncé, retirer la lecture des anciennes annotations, comme prévu (`feuille-de-route.md`, MP-6).
- **Ce que deviennent les annotations déjà faites** : rien ne s'efface. Elles restent justes sur l'appareil d'origine,
  où la recopie les accroche au texte une fois pour toutes ; elles suivent alors sur tous les écrans.
- **À décider par Timothée** : le délai avant le retrait, et s'il veut une recopie en un geste pour toutes ses pages.

## S2, diagnostic du 17/12/2026 : deux chemins où « Seulement ce passage » manque ou ne tient pas

Timothée ne sait plus par où il est passé. Les chemins ont été essayés avec la base simulée (téléphone et tablette,
spec provisoire non commitée), sur un chant dont la structure joue le refrain deux fois. Dans GCC Louange, « Ma version »
n'ouvre que l'ordre des sections : aucune retouche d'accord ou de paroles n'y existe encore (lot BC).

| Chemin | Le choix s'affiche | Résultat |
|---|---|---|
| Page de la setlist, « Pour moi » | oui, « Seulement ce passage » d'avance | bon (tests existants) |
| Page de la setlist, « Pour tout le culte », sans structure à moi | oui | bon : le passage devient une copie, la structure pointe dessus |
| **Page de la setlist, « Pour tout le culte », quand j'ai ma propre structure du chant** | oui, « Seulement ce passage » d'avance | **défaut : le choix est ignoré.** La structure du culte ne change pas, l'unique refrain est réécrit : toutes les répétitions changent, pour tout le monde |
| **Page du chant ouverte depuis une setlist** (toucher un chant dans la liste : le lien porte `?structure=`) | **non, aucun choix** | **défaut : toutes les répétitions changent**, dans ma partition, donc dans tous mes cultes |
| Page du chant, avec ma propre structure | oui | bon (tests existants) |

- **Cause du 1er défaut** : `src/app/setlists/[id]/SetlistDetailClient.tsx:1699-1700`. Pour le culte, dès que j'ai ma
  propre structure, la retouche perd son passage (`repeatedSectionId: undefined`). Le commentaire le dit : l'occurrence
  touchée n'est pas repérée dans la structure du culte. La feuille, elle, affiche toujours le choix (`:2686`).
- **Cause du 2e défaut** : `src/app/songs/[slug]/SongDetailClient.tsx:418-419`. Avec `?structure=`, le passage n'est
  jamais noté, donc ni choix (`:834`) ni copie (`:454-455`). Ce lien est celui de toute setlist qui a une structure
  (`src/lib/setlist/songHref.ts:17`). C'est le chemin le plus probable : liste de la setlist, toucher le chant, Crayon.

**Correction proposée** (à spécifier, pas codée ; le lot BC bâtira dessus) :
1. Page du chant ouverte depuis une setlist : noter le passage touché comme ailleurs et proposer le choix, « Seulement
   ce passage » d'avance. La copie s'écrit dans ma partition avec la structure de la setlist comme point de départ ; à
   trancher dans la spec, car ma partition vaut pour tous mes cultes.
2. « Pour tout le culte » avec ma propre structure : retrouver le passage dans la structure du culte par sa section et
   son rang parmi les répétitions ; s'il n'y est pas, le dire (« ce passage n'existe pas dans le culte ») au lieu
   d'écrire partout sans prévenir.
3. Une règle simple pour toutes les feuilles : si la section est jouée plus d'une fois et qu'aucun choix n'a pu être
   proposé, la feuille le dit avant d'enregistrer.

## Demandes de Timothée notées pendant la vérification (17/12/2026, soir)

- **« J'avais dit de retirer les choristes et la présidence des vues. »** (**Fait aussi sur le site le 18/12**, voir
  « Codé le 18/12/2026 » ; le texte qui suit est le constat du 17/12.) Fait dans GCC Louange : « Je joue » y propose
  Pianiste, Guitariste, Batteur, Aucun. **Pas fait sur le site GCC**, où la consigne du 11/12 a été lue comme « le site
  garde les cinq vues » (`spec-app-musiciens.md`, Avancement du 11/12) : le mode louange du site les propose encore
  (`PerformanceMode.tsx:2498`, `roleCompte.ts:7`), la marge d'affichage des partitions aussi (`MargeAffichage.tsx:251`).
  À décider avant de retirer : sur le site, ces deux vues donnent aux choristes et à la présidence leurs partitions en
  paroles seules (D20). Les retirer touche aussi les réglages déjà retenus et les tests de F2. Pas petit : une tranche à part.
- **« Il faudrait faire en sorte que les paroles s'adapte à la page nan ? Parce qu'il y a beaucoup de vide quand on est
  en mode portrait sur iPad. »** Vu : sur l'iPad Pro en portrait, « Roi des Rois » tient dans le tiers gauche de la page.
  Seul « A− 100 % A+ » grossit le texte, à la main. Demande de design : planche, puis spec.
- **« Y'a pas mal de choses que j'avais dit qu'on enlevait qui n'ont pas été fait. »** Relevé dans les specs : la tuile
  « Pages » et le Structure caché (faits, vus) ; Ma version à retirer du site (lot BC, après sa construction dans l'app :
  pas commencé) ; la lecture des anciennes annotations (pas retirée, voir S1) ; Choriste et Présidence (ci-dessus).
  S'il en manque, Timothée les nomme.

## Codé le 18/12/2026 : Choriste et Présidence retirés du site, S2 et S1 corrigés

Ordres de Timothée (18/12) : « Les choristes et présidence n'ont pas accès à l'application des musiciens donc pas besoin
de la vue choriste et président sur le site principal aussi vu que le mode louange n'y est plus » ; « Et fait les
corrections nécessaire pour que les bugs n'apparaissent plus ».

### Vues Choriste et Présidence retirées du site (151c1e62)

- « Je joue » ne propose plus que Pianiste, Guitariste, Batteur (et Aucun), dans le mode louange du site et dans la
  marge d'affichage des partitions. `ROLE_IDS` (`src/lib/performance/roleCompte.ts`) n'a plus que ces trois vues.
- Partent avec elles : l'absence d'interrupteur Accords, l'armure en lecture seule, les icônes des deux vues, la vue
  proposée d'après le planning pour le chant et la présidence, `prefPourRole`, les libellés devenus inutiles (français et
  chinois). « Choriste » reste un rôle de l'équipe d'une setlist (`VoletEquipe`) : ce n'est pas une vue.
- **Décisions déléguées, 18/12** (faciles à défaire) :
  - Une vue « choriste » ou « présidence » déjà retenue sur un appareil ou un compte se lit comme aucune vue. Rien n'est
    migré ni réécrit : la personne retombe sur les réglages par défaut et peut choisir une des trois vues.
  - Le réglage « paroles + pinyin par défaut » des chants à scan 简谱, qui ne valait que pour ces deux vues, disparaît :
    tout le monde voit le scan par défaut, et la bascule « 简谱 | Paroles » reste. **Conséquence à connaître** : tant que
    le mode louange du site existe (interrupteur `NEXT_PUBLIC_APP_MUSICIENS` éteint), une personne qui chante y voit
    les accords et le scan, et les éteint à la main.
  - Une personne inscrite au planning comme choriste ou à la présidence ne reçoit plus de proposition de vue. Inscrite
    au chant le soir et au piano le matin, le piano lui est proposé.
- Tests : `louange-roles-jianpu.spec.ts` supprimée (elle ne testait que ces vues) ; un test du retrait dans
  `reglages-contre-intuitifs` (une vue « choriste » retenue : accords et interrupteur présents, trois vues proposées) ;
  `louange-je-joue`, `louange-reglages`, `louange-role-planning`, `role-planning-pures`, `jianpu-par-defaut`,
  `ma-partition-traits` adaptées.

### S2 corrigé (6d50f9aa)

- **Page du chant ouverte depuis une setlist** (`?structure=`) : le choix « Seulement ce passage | Toutes les
  répétitions » s'affiche, « Seulement ce passage » d'avance, comme partout ailleurs. La copie s'écrit dans ma
  partition. **Décision déléguée, 18/12** : si j'ai déjà ma propre structure du chant, la copie s'y range au même
  passage (même section, même rang parmi les répétitions) ; sinon la structure de la setlist devient la mienne, avec la
  copie. Raison : c'est ce que fait déjà la page de la setlist (`materializeMine`), et sans structure la copie n'aurait
  nulle part où se jouer. Conséquence : hors de cette setlist, ma partition de ce chant suit désormais cette structure.
  Rouverte par le même lien, la page montre ma copie à son passage (`avecMesCopies`).
- **Page de la setlist, « Pour tout le culte » alors que je lis ma propre structure** : le passage touché se retrouve
  dans la structure du culte par sa section et son rang (`memePassage`), et le culte reçoit sa copie. S'il n'y est pas
  joué (ma structure répète le refrain une fois de plus), un message le dit et rien ne s'écrit : « Ce passage n'est pas
  joué dans la version du culte : enregistre-le pour toi, ou choisis « Toutes les répétitions ». »
- **Raccourci gardé** : page du chant ouverte depuis une setlist, avec ma propre structure qui ne joue pas le passage
  touché : pas de choix, la retouche vaut pour toutes les répétitions (comme avant). La piste 3 du diagnostic (« le dire
  avant d'enregistrer quand aucun choix n'a pu être proposé ») n'est pas codée.
- Code : `src/lib/setlist/memePassage.ts` (pur), `SongDetailClient.tsx`, `SetlistDetailClient.tsx` (`editBase`).
  Sept tests dans `ma-partition-crayon`, vus rouges avant.

### S1 corrigé (f441cb8e)

- Une ancienne annotation de page ne s'affiche plus quand l'écran n'a pas la taille de celui où elle a été dessinée, et
  « Recopier mes anciennes annotations dans ma partition » n'est alors pas proposé. Un bandeau le dit : « Tes anciennes
  annotations de cette page ont été dessinées sur un écran de L × H. Elles ne s'affichent qu'à cette taille ; là, tu
  peux les recopier dans ta partition. » Rien n'est modifié ni effacé dans la base.
- **Décisions déléguées, 18/12** : « même écran » = chaque côté à 2 % près (`memeEcran`, `src/lib/annotations/strokes.ts`),
  pour absorber une barre du navigateur ou un arrondi sans laisser passer les écarts mesurés le 17/12 ; le bandeau ne se
  lit que barres affichées, pour ne pas couvrir la partition pendant qu'on joue (un toucher au centre le montre).
- **Ce que la correction ne fait pas** : sur un chant long, l'annotation rangée sous une autre clé de page (autre
  découpage sur cet écran) n'est toujours pas trouvée, et là aucun bandeau ne le dit. Elle reste visible sur son écran
  d'origine. Le retrait complet de la lecture des anciennes annotations (`docs/feuille-de-route.md`) reste à décider.
- Le bandeau, à l'œil : `captures-verif-18-12/` (téléphone et tablette, Chrome). Sur téléphone il tient sur quatre
  lignes et couvre le haut de la première section tant que les barres sont affichées.
- Quatre tests dans `ma-partition-reprise` (chant français et chant chinois), vus rouges avant.

### Ce qui n'est pas vérifié, ou mal

- **Deux tests échouent, déjà avant ces trois commits** (contre-épreuve : `src/` remis à a4ee2c64, tests du jour, mêmes
  deux échecs, puis `src/` rendu) : `setlist-partage`, « une privée avec équipe prévient en quittant l'éditeur (PS13) »,
  sur téléphone et tablette (aucun avis envoyé) ; `louange-bandeau-lecture`, sur tablette seulement (la lecture de
  l'ancienne clé n'est pas encore demandée quand le test la vérifie). Cause non cherchée. Piste : le Chrome du Mac, qui
  remplace le Chromium de Playwright depuis le 17/12 ; à relancer avec le Chromium de Playwright avant de les croire.
- Dernière passe, specs touchées et voisines de S1 (dix specs, téléphone et tablette, 6 min) : 372 réussis, 7 ignorés,
  1 échec, celui de `louange-bandeau-lecture` ci-dessus.
- Libellé mort repéré, pas supprimé : `performance.jianpuSheetHint` (français et chinois) parle encore des paroles
  « pour choriste et présidence » ; aucun code ne le lit.
- **La vérification au simulateur du 17/12 était incomplète**, Timothée l'a relevé (« J'ai l'impression que tu as bâclé
  les tests ») : aucun chant chinois ouvert ; les onze réglages rejoués sur l'iPhone seulement ; « Transitions » et
  « Voir mes annotations » par compte pas vus ; la vue tirée du planning et le musicien à deux instruments pas essayés ;
  B7 vu sur l'iPhone 17e depuis GCC Louange et non depuis GCC ; l'annotation ancienne simulée, en portrait seulement ;
  S1 jamais vu dans le navigateur du Mac ; S2 jamais refait au simulateur ; captures supprimées au ménage.
- S2 (b), « Pour tout le culte » avec ma propre structure, et l'enregistrement de S2 (a) ne se voient pas au
  simulateur : le relais refuse toute écriture, et le compte d'essai n'a pas de structure à lui sur cette setlist.
  Seuls les tests les couvrent.

### Vérifié au simulateur le 18/12/2026 (nuit), après les trois corrections

iOS 27.2, un simulateur à la fois : iPhone 18 Pro puis iPad Pro 13 pouces, dans les deux apps installées (GCC et GCC
Louange), compte de Timothée déjà connecté. Serveur local derrière le relais : 34 écritures refusées, rien dans la base.
Navigation par la sonde et par de vrais touchers ; chaque point regardé sur une capture. Captures dans
`captures-verif-18-12/` (hors dépôt : elles montrent de vrais noms). Réglages remis comme avant sur les deux appareils.

| Point | iPhone 18 Pro | iPad Pro 13 |
|---|---|---|
| Site, mode louange : « Je joue » = Pianiste, Guitariste, Batteur, Aucun | bon | bon |
| Site : une vue « choriste » retenue avant se lit comme aucune (accords affichés, interrupteur Accords présent, « Aucun » coché) | bon (clé posée à la main, puis retirée) | pas refait |
| Site : marge « Affichage » de la page d'un chant et de la setlist (« Notation des accords » présent, aucune des deux vues) | sans objet (pas de marge) | bon |
| S2 (a), page du chant ouverte depuis la setlist (« Roi des Rois », quatre refrains) : le choix s'affiche, « Seulement ce passage » d'avance | bon | bon |
| S1, mode louange du site : annotation simulée d'un autre écran, pas dessinée, bandeau affiché | bon (annotation « d'un iPad », 1032 × 1344) | bon (annotation « d'un iPhone », 402 × 812) |
| S1 : annotation simulée du même écran, dessinée comme avant, pas de bandeau | bon | pas refait |
| S1 dans GCC Louange : même bandeau, sous les îlots | bon | bon |
| Bandeau en 中文 (interface passée en chinois, puis remise) | bon, deux lignes, aucun caractère manquant | pas refait |
| Chant chinois (一生爱你) : scan 简谱 par défaut | bon (GCC Louange) | bon (page du site, bascule « 简谱 \| Paroles » ; GCC Louange) |
| Options de GCC Louange en 中文 | bon (« 我演奏 : 钢琴手 ») | pas refait |
| F2 rejoué sur l'iPad (pas fait le 17/12) : n° 2 (Je joue reste après Paroles), n° 6 (éteindre le dernier rallume l'autre), n° 3 et 4 (« Une fois chacune » et Accords éteints tiennent après relance), n° 7, 8, 10, 11 (libellés) | fait le 17/12 | bon |

À savoir :

- Le bandeau de S1 couvre le haut de la page tant que les barres sont affichées : quatre lignes sur l'iPhone (les
  pastilles, le titre de la première section et sa première ligne d'accords), deux lignes sur l'iPad (les pastilles).
  Il disparaît avec les barres. À raccourcir ou à déplacer si Timothée le trouve gênant.
- **Modifier accords et paroles dans GCC Louange : ça n'existe pas encore** (question de Timothée du 18/12). Vu sur
  l'iPhone : toucher un accord ouvre le dictionnaire (doigtés, Écouter), sans rien modifier ; le menu du chant a une
  entrée « Ma version » qui ouvre la feuille « Sections » (choisir les sections et leur ordre, pour soi), rien pour les
  accords ni les paroles. La retouche de ligne (Crayon → Accords ou Paroles) n'existe que sur le site (`EditLineSheet`,
  pages du chant et de la setlist). C'est le lot BC, à spécifier. Le nom « Ma version » pour une feuille « Sections »,
  à côté d'une autre entrée « Sections », prête à confusion.
- Pas vus cette fois non plus : « Transitions » et « Voir mes annotations » retenus par compte ; la vue tirée du
  planning ; le musicien à deux instruments (le compte d'essai est pianiste partout) ; n° 1 (capo du guitariste), n° 5 et
  n° 9 sur l'iPad ; B7 dans la vraie app GCC sur l'iPhone 17e et l'iPad mini (non rallumés) ; une vraie ancienne
  annotation de Timothée (la collection ne se liste pas) ; le navigateur du Mac.

### Page d'un chant sur iPad : barre du haut, « Chants » collé, fin de la marge (18/12/2026, nuit)

Timothée, sur deux captures de l'iPad Pro en portrait : « Y'a des problèmes là sur les captures d'écrans (…) genre la
barre en haut », puis « Oui corrige ». Trois défauts, plus un quatrième trouvé en vérifiant sur l'iPhone :

| Défaut | Correction |
|---|---|
| Marge « Affichage » ou colonne Harmonie ouverte : le chant est poussé à gauche, la barre du chant restait centrée sur tout l'écran, « Affichage » et « ⋯ » au-dessus de la marge | La rangée est calée de la largeur de la colonne ouverte (`data-cale-colonne`, `SongDetailClient.tsx`) : elle reste au-dessus du chant |
| « ‹ Chants » touchait « Harmonie » (4 px) : les deux se lisaient comme un seul bouton | 8 px de plus tant que des libellés sont affichés (`globals.css`) ; la mesure en tient compte, un libellé tombe si ça ne tient plus |
| La barre d'onglets couvrait la fin de la marge en colonne (« Couleurs d'origine », « Retenu sur cet appareil ») | Le bas de la colonne garde la hauteur de la barre d'onglets là où il y en a une (`--marge-bas`) |
| iPhone, chant chinois avec vidéo, pianiste : la rangée débordait de 7 px même sans libellé | Le retour ne garde que sa flèche (`data-serree`) ; son mot reste lu par les lecteurs d'écran |

- **Conséquence** (décision déléguée, 18/12) : sur un chant chinois avec vidéo, pour qui a « Harmonie », la rangée de
  672 px était pleine au pixel près. Avec l'écart, « Vidéo » y perd son mot (icône seule) et « Chants » se retrouve bien
  à l'écart. À défaire en retirant la règle CSS.
- **Bonne version** : Timothée, sur deux captures du navigateur de test : « t'es pas sur la bonne version de GCC là ».
  Le serveur de test par défaut tourne sans la Navigation 2.0. Le test vit donc dans
  `tests/navigation-2-chant-barre.spec.ts` (quatrième serveur, navigation 2), à 1 032 × 1 376 tactile et à 402 × 812,
  FR et ZH, vu rouge avant.
- **Vu au simulateur** (navigation 2, relais, rien d'écrit) : iPad Pro, app GCC, chant chinois et chant français, marge
  ouverte puis colonne Harmonie ouverte ; iPhone 18 Pro, app GCC, les deux chants. Captures dans
  `captures-verif-18-12/ipad-barre/` et `iphone-barre/`.
- **Tests** (Chrome du Mac, téléphone et tablette) : `tsc` et lint propres ; `navigation-2-chant-barre` 8 sur 8 ; les
  44 specs qui touchent la barre du chant, la marge ou la colonne Harmonie : 997 réussis, 36 échecs. Les 36 échouent
  aussi sur le code d'avant (contre-épreuve : `src/` remis d'avant, mêmes tests) : `pdf-droits` 16, `transpose-alternatives`
  6, `barre-rappelee` 4, `coupure-vers` 2, `lignes-accords` 2, `look-louange` 2, `page-chant-a6` 1, `retouches-usage-t5` 1,
  et `look-fondations` 2 (« harmonie : blanc en clair », instable : passé une fois dans le fichier entier, échoue seul,
  avant comme après). Cause non cherchée ; piste : le Chrome du Mac à la place du Chromium de Playwright.
- **Pas vu** : GCC Louange (la page d'un chant du site n'y existe pas), l'iPad en paysage, l'ordinateur à l'œil, les
  cinq dispositions (fin de lot).
- **Constaté, pas corrigé** : avec le Crayon allumé et la marge ouverte, la barre du Crayon (Accord, Paroles, Terminé)
  couvre encore la fin de la marge. **`main` a trois corrections du 07/12 absentes de `sous-domaines`** (bande fixe du
  haut contre le flou d'iOS 26/27, bande jamais plus haute que la zone sûre, ré-ancrage de la barre du bas : `1b0c9b7b`,
  `e8a8e7d2`, `4bbf1f20`) : à reporter sur `sous-domaines` sur décision de Timothée.
  **Fait le 31/12/2026** : ré-ancrage repris ; les deux bandes non, `BandeHeure` les remplace.


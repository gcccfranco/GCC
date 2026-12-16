# L'app installée à rude épreuve, 16/12/2026

Demande de Timothée : éprouver au doigt, dans le simulateur iOS, les deux apps posées sur l'écran d'accueil (« GCC » et
« GCC Louange »). Consigne : `docs/consigne-app-installee-rude-epreuve.md`. **Aucune correction ici** : le tri
(`/verifier-constats`) se fait après, à part, puis un lot sur go.

> **État : les cinq appareils sont passés** (iPhone 17e, 18 Pro et 18 Pro Max ; iPad mini et iPad Pro 13). Le 18 Pro a
> eu le parcours complet, les autres les défauts majeurs et ce qui change avec la taille. Les défauts majeurs ont été refaits dans Safari,
> connecté, sur le Pro Max.

**Méthode.**
1. iPhone 17e, 18 Pro et 18 Pro Max, iPad mini (A20 Pro) et iPad Pro 13 pouces (M5) simulés, iOS 27.2. Les deux apps
   ajoutées à l'écran d'accueil depuis Safari et ouvertes par leur icône (sur l'iPad Pro, GCC Louange y était déjà).
2. `npm run dev` local, branche `sous-domaines` à 585a4d71. Navigation 2.0 **allumée** (`NEXT_PUBLIC_NAVIGATION_2=1`,
   pour avoir `/accueil`) : elle est éteinte par défaut. Les constats marqués **[NAV2]** en dépendent.
3. Compte principal de Timothée, sur son accord, en lecture seule. Seule exception, qu'il a permise : les réglages de
   lecture de GCC Louange (thème, taille), essayés puis remis (Clair, 100 %, Pages, Ordre joué).
4. Tout au doigt : touchers, glissements, pincements, clavier de l'écran, rotation. Aucun test, aucune mesure, aucun
   build. Les points (pt) sont lus sur les captures (1 pt = 1,79 px de
   capture sur iPhone 18 Pro, 1,86 sur 17e, 1,64 sur Pro Max, 1,2 sur iPad mini, 0,93 sur iPad Pro).
5. « Attendu » n'est écrit que s'il ne va pas de soi. Sauf mention : iPhone 18 Pro, app installée.
6. 48 captures jointes dans `docs/app-installee-2026-12-16/`, recadrées quand elles montraient des noms.

## Les dix choses à corriger en premier

1. **iPhone : la page s'agrandit quand on touche un champ de Connexion** (l'exemple de Timothée), sur les trois iPhone et
   dans les deux apps, et le reste une fois connecté. GCC perd les noms de ses onglets ; dans GCC Louange, le retour est
   caché et **glisser ne tourne plus les pages**. → C1
2. **iPad, GCC Louange en fenêtre étroite : les pastilles d'iPadOS recouvrent le bouton ♫.** Deux touchers sur ♫
   ferment l'app. → C11
3. **La bande de l'heure ne va pas avec la page** (« je le trouve moche », Timothée) : halo clair et titres floutés sur
   iPad, bande blanche au-dessus du noir, ou noire au-dessus du blanc. → C6
4. **GCC Louange : le geste de retour mène à Connexion alors qu'on est connecté.** → C3
5. **GCC Louange : un chant touché dans une fiche d'Harmonie fait sortir de l'app**, dans une fenêtre de navigateur où
   deux barres se superposent. → C4
6. **GCC Louange, iPhone : après une telle fenêtre, la marge du bas (34 pt) est perdue partout**, jusqu'à ce qu'on tue
   l'app. → C5
7. **GCC, mode louange : glisser depuis le bord gauche éjecte du mode louange et de la setlist**, en plein service.
   → C7
8. **iPhone : un scan 简谱 couché devient illisible**, environ 22 % de la largeur (les deux apps). → C8
9. **Le Planning s'ouvre sur le 11 octobre** un 16 décembre, même depuis « Voir dans le planning » du 20 décembre. → C9
10. **iPhone : page rétrécie à environ 85 %** : mode louange de GCC, couché, métronome ouvert, on redresse. → C2

## Les dix, en détail

**C1. Zoom au toucher d'un champ** (famille 6)
- Étapes : GCC ou GCC Louange, `/login`, toucher Email. Puis Mot de passe, puis Se connecter.
- Attendu : la page ne change pas de taille. Obtenu, sur 17e, 18 Pro et Pro Max : agrandie d'environ 7 %, d'un champ à
  l'autre. Sur 17e et Pro Max, les deux apps le restent une fois connecté (vu aussi par Timothée) ; sur 18 Pro,
  GCC Louange seulement.
- GCC : les noms des onglets sortent par le bas ; le zoom suit d'un onglet à l'autre et survit à l'arrière-plan.
- GCC Louange : « À venir » et « + », puis le nom de la setlist et « ‹ », passent sous la bande blanche de l'heure. La
  barre du lecteur est coupée des deux côtés.
- **Les pages ne se tournent plus** (17e, Roi des Rois) : deux glissements, toujours « p. 1 de 4 ». Page remise à sa
  taille en pinçant, le **même geste** mène à « p. 2 de 4 ». Rien n'indique qu'il faut pincer.
- Ouvert ainsi, le chant est aussi découpé autrement : le couplet seul en page 1, puis couplet et refrain après rotation.
- Cause probable, lue dans le code : iOS agrandit un champ dont le texte fait moins de 16 px. `tailwind.config.ts:88`
  met `base` à 15 px et `input.tsx:15` s'en sert ; 16/15 donne ces 7 %. Tous les champs de ce composant sont exposés
  (inscription, Profil : non essayés).
- **iPad : ne se produit pas** (champ Email, GCC, iPad mini).
- Safari d'iPhone : **pareil**, donc pas propre à l'app installée ; mais l'app n'a ni barre ni bouton pour s'en sortir.
- Contre-exemple : les recherches à 16 px (`/setlists`, `/songs`, Accords) n'agrandissent rien.
- [app](app-installee-2026-12-16/01-login-zoom.png) ·
  [après connexion](app-installee-2026-12-16/01-louange-agrandie-apres-connexion.png) ·
  [Safari](app-installee-2026-12-16/01-login-zoom-safari.png)
- 17e, GCC : [connecté](app-installee-2026-12-16/24-17e-gcc-onglets-coupes.png) · [après pincement](app-installee-2026-12-16/24-17e-gcc-onglets-normaux.png). GCC
  Louange : [sans retour](app-installee-2026-12-16/26-17e-setlist-sans-retour.png) ·
  [glissé, agrandi](app-installee-2026-12-16/25-17e-glisser-agrandi-page-1.png) ·
  [glissé, normal](app-installee-2026-12-16/25-17e-glisser-normal-page-2.png)

**C2. Page rétrécie après rotation** (familles 6 et 9)
- Étapes : GCC, une setlist, ▷ Louange, tourner couché, ouvrir ♩, redresser.
- Obtenu : toute la page à environ 85 %. Fermer le métronome la ramène à 100 %. Ouvert directement debout : 100 %.
- iPhone 17e : pareil (86 %, revient en fermant le métronome). **iPad mini : ne se produit pas.**
- [rétrécie](app-installee-2026-12-16/02-retrecie-apres-rotation.png) ·
  [normale](app-installee-2026-12-16/02-normal.png)

**C3. Retour vers Connexion** (familles 1 et 4)
- Étapes : GCC Louange, se connecter, toucher une setlist du panneau, glisser depuis le bord gauche.
- Attendu : le panneau des setlists. Obtenu : la page Connexion, agrandie, dans une fenêtre de navigateur, avec la barre
  d'onglets de GCC dessous. × ramène dans l'app.
- La setlist ouverte depuis le panneau n'entre pas dans l'historique, et `/login` ne renvoie pas quelqu'un de connecté.
- Plus largement, « Connexion » est hors de la portée du manifeste (`/musiciens`) : elle s'ouvre toujours dans cette
  fenêtre, où le menu d'iOS recouvre le bouton 中文.
- iPad Pro, app relancée sans repasser par Connexion : le geste ramène bien au lecteur.
- [capture](app-installee-2026-12-16/03-retour-vers-connexion.png)

**C4. Un chant qui sort de l'app** (familles 1 et 2)
- Étapes : GCC Louange, Outils, Harmonie, « La cadence rompue », bas de page, toucher « Océans ».
- Attendu : le chant dans le lecteur. Obtenu : la page de GCC dans une fenêtre de navigateur ; la barre d'onglets de GCC
  et celle de Safari cachent quatre lignes de paroles. Au retour par ×, la fiche est remontée tout en haut.
- iPad Pro, « Le 2m7 à la place du 4 » puis « Hosanna » : pareil. Toute l'app GCC, rail compris, s'ouvre dans GCC
  Louange, et la barre de Safari cache les boutons du chant.
- [iPhone](app-installee-2026-12-16/04-chant-hors-app.png) · [iPad Pro](app-installee-2026-12-16/32-ipad-pro-fiche-ouvre-gcc.png)

**C5. Marge du bas perdue** (famille 7)
- Étapes : GCC Louange, Outils, « Ouvrir GCC », ×. Puis Outils, Annoter.
- Obtenu : la barre du crayon et le pied d'Outils sont 34 pt plus bas, sous la barre d'accueil d'iOS. Repasser par
  l'écran d'accueil n'y fait rien ; tuer l'app remet d'aplomb.
- iPad Pro : ne se produit pas. GCC n'a pas ce défaut (essayé avec Google Agenda et un PDF).
- [avant](app-installee-2026-12-16/05-marge-avant.png) · [après](app-installee-2026-12-16/05-marge-apres.png)

**C6. Bande de l'heure** (famille 7)
- Étapes : GCC Louange, options, Thème : Sombre.
- Obtenu : bande blanche de 62 pt au-dessus du noir, même iPhone en mode sombre. La couleur semble prise au chargement :
  rechargée pendant que l'iPhone était en sombre, elle est restée noire au-dessus d'une page claire ou sépia. La liste
  des setlists, toujours noire, a la même bande blanche.
- GCC suit bien son propre thème. Mais une fiche ou une feuille ouverte (voile gris) a la même bande claire au-dessus.
- **iPad : un flou dégradé s'ajoute.** Au lancement, GCC Louange est nette. Après un passage par Théorie musicale, ou
  en ouvrant un chant depuis une setlist, le même lecteur et le même tiroir ont un halo clair : titre et icônes brouillés.
  Pareil juste après la connexion. Fermer l'app l'enlève à tous les coups ; une fois, un simple retour l'a enlevé.
- Juste après la connexion (iPad mini), la page est en plus remontée d'environ 25 pt : « À venir », « + », le nom de la
  setlist et « ‹ » sont illisibles, et une bande blanche de 25 pt paraît en bas.
- GCC sur iPad est touchée aussi : titre du chant au mode louange, et **toute la barre** de la setlist en vue Accords.
- **iPhone 17e, GCC** : Louange, champ Rechercher, fermer le clavier par ✓. La page reste 19 pt trop haut, titre et
  avatar floutés, même en passant à Chants ; tirer vers le bas la remet.
  [capture](app-installee-2026-12-16/27-17e-halo-apres-clavier.png)
- C'est le cas 3 du diagnostic du 06/12 : **reproduit**, surtout sur iPad.
- iPad : [au lancement](app-installee-2026-12-16/17-ipad-barre-nette.png) ·
  [après Théorie](app-installee-2026-12-16/17-ipad-barre-halo.png) ·
  [après connexion](app-installee-2026-12-16/18-ipad-decalee-apres-connexion.png) ·
  [barre de la setlist](app-installee-2026-12-16/21-ipad-setlist-floutee.png)
- [blanche sur noir](app-installee-2026-12-16/06-bande-blanche.png) ·
  [noire sur clair](app-installee-2026-12-16/06-bande-noire.png)

**C7. Éjection du mode louange** (familles 1 et 10)
- Étapes : GCC, une setlist, ▷ Louange, glisser vers la droite en partant du bord gauche (le geste « page précédente »,
  un peu trop près du bord).
- Obtenu : retour à la **liste** des setlists ; deux écrans quittés d'un coup.
- GCC Louange fait mieux : le même geste revient à la page précédente.
- [capture](app-installee-2026-12-16/07-ejecte.png)

**C8. Scan couché** (famille 9)
- Étapes : 恒久恒久以前 (GCC, mode louange) ou 这里有荣耀 (GCC Louange), tourner couché.
- Obtenu : la page entière tient en hauteur, sur environ 22 % de la largeur. La frise ne montre plus qu'une section.
- iPhone 17e : pareil, 21 %. **iPad : lisible** couché, sur les deux tailles.
- [debout](app-installee-2026-12-16/09-scan-debout.png) · [couché](app-installee-2026-12-16/09-scan-couche.png)

**C9. Planning au mauvais dimanche** (famille 12) **[NAV2 pour l'Accueil]**
- Étapes : Accueil, « Culte Franco » du 20 décembre, « Voir dans le planning ».
- Attendu : le 20 décembre. Obtenu : 11/10 en tête et « Seulement mes dates » allumé, donc le 20/12 n'est **pas** dans la
  page. Filtre éteint, elle commence au 4/10 : dix dimanches passés à faire défiler.
- iPhone 17e : 11/10 en tête aussi. iPad, les deux tailles : pareil, la page n'a que 11/10, 18/10, 22/11 et 29/11.
- Même chose au Back-Office, Planning : 11/10 et « Mes dates » allumé, sur l'écran fait pour remplir les cases des
  autres.
- Piste : `PlanningGrille.tsx` sait se placer sur une date (`?case=…`), mais `AccueilNav2.tsx` ne la lui donne pas.
- [Planning](app-installee-2026-12-16/11-planning-11-10.png) ·
  [Back-Office](app-installee-2026-12-16/14-bo-planning.png)

**C10. Index A–Z** (famille 7) **[NAV2, à revoir éteint]**
- Étapes : GCC, Louange, Chants, page en haut.
- Obtenu : la colonne A–Z passe sur l'avatar et sur le bord du sélecteur Setlists | Chants. Quand l'index disparaît
  (recherche sans résultat), les deux sont entiers.
- iPhone 17e : le pire, la moitié basse de l'avatar disparaît. Pro Max : seul le sélecteur est mordu.
- iPad debout : rien de recouvert. iPad en fenêtre étroite : pareil que sur iPhone. iPad mini couché : l'index est coupé
  en haut, A absent et B à moitié.
- [18 Pro](app-installee-2026-12-16/10-index-az.png) · [17e](app-installee-2026-12-16/28-17e-index-avatar.png) ·
  [iPad, fenêtre étroite](app-installee-2026-12-16/22-ipad-index-avatar.png) ·
  [iPad couché](app-installee-2026-12-16/23-ipad-index-coupe.png)

**C11. Pastilles de fenêtre sur les boutons** (familles 7 et 9)
- Étapes : iPad mini ou iPad Pro couché, GCC Louange, tirer le coin en bas à droite vers la gauche jusqu'à une fenêtre étroite qui
  touche encore le haut de l'écran. Faire venir la barre, toucher ♫.
- Attendu : le panneau des chants. Obtenu : les pastilles couvrent ♫ et mordent le bouton voisin ; le toucher les
  agrandit, la rouge à la place de ♫. **Un second toucher au même endroit ferme l'app** (iPad Pro). Barre masquée,
  elles couvrent le titre du scan.
- La fenêtre qui flotte sans toucher le haut n'a pas le défaut : la barre descend sous les pastilles.
- GCC : mode louange, Accueil et Planning laissent leur place aux pastilles (fenêtre flottante) ; dans une fenêtre qui
  touche le haut, elles mordent le titre « Louange ».
- C'est le cas 2 du diagnostic du 06/12 : **reproduit**.
- iPad Pro : [avant](app-installee-2026-12-16/31-ipad-pro-pastilles.png) · [1er toucher](app-installee-2026-12-16/31-ipad-pro-1er-toucher.png) ·
  [2e toucher](app-installee-2026-12-16/31-ipad-pro-2e-toucher.png)
- iPad mini : [pastilles](app-installee-2026-12-16/19-ipad-pastilles.png) ·
  [après un toucher](app-installee-2026-12-16/19-ipad-pastille-rouge.png)

## Propre à l'app installée, ou aussi dans Safari ?

Refait dans Safari, connecté, iPhone 18 Pro Max.

| Défaut | Dans Safari |
|---|---|
| C1 zoom à la connexion | **Pareil** : agrandi une fois connecté, onglets coupés. [capture](app-installee-2026-12-16/35-safari-onglets-coupes.png) |
| C2 page rétrécie | Non reproduit |
| C3 retour vers Connexion | Même cause : la setlist ouverte, la flèche de retour de Safari reste grise |
| C4, C5 fenêtre interne, marge du bas | Non rejoués : cette fenêtre n'existe que dans l'app installée |
| C6 bande blanche | **Pareil**, en haut et en bas du noir. Aucun halo sur les écrans passés |
| C7 éjection du mode louange | **Pareil**, mais la flèche « › » permet de revenir |
| C8 scan couché | **Pire** : 14 % de la largeur. [capture](app-installee-2026-12-16/33-safari-scan-couche.png) |
| C9 Planning au 11/10 | **Pareil** |
| C10 index A–Z | **Pareil**, l'avatar est à moitié couvert. [capture](app-installee-2026-12-16/34-safari-index-avatar.png) |
| C11 pastilles | Non essayé (iPad) |

À retenir : C1, C6 (la bande), C7, C8, C9 et C10 sont des défauts du site ; les corriger sert aux deux. Dans Safari, une
seule connexion vaut pour GCC et GCC Louange.

## Les autres constats, par famille

### 1. Sans barre de navigateur
- **Profil > « GCC Louange » est un cul-de-sac** : elle s'ouvre dans GCC, sans onglets, sans retour, sans lien vers GCC.
  Seul le geste du bord en sort. [capture](app-installee-2026-12-16/08-cul-de-sac.png)
- Profil > Mes tâches et Mes équipes : aucun retour affiché, aucun onglet allumé. Mes dates a un retour, mais il écrit
  « ‹ Accueil » alors qu'on vient du Profil.
- Une feuille ouverte (accord, « Culte Franco ») bloque le geste de retour : il ne ferme rien et ne recule pas.

### 2. Liens qui sortent
- GCC Louange, « Ouvrir GCC » annonce « s'ouvre dans Safari » : c'est une fenêtre interne, ni Safari ni l'app GCC.
- GCC, chant, PDF, × : la page revient défilée de 54 pt, titre caché.
- Bien : la vidéo YouTube d'un chant se lit dans la page de GCC (Pro Max), sans en sortir.
- Bien : PDF (avec Partager), Apple Calendrier (date et heure justes ; rien ajouté), Google Agenda.

### 3. Vie de l'app
- GCC Louange quittée à la page 2 rouvre le bon chant, mais à la page 1. La décision D13 dit « à sa page » ;
  `memoire.ts` ne retient pas la page.
- Lancement : écran tout noir 1 à 2 s, puis blanc (trois fois, deux apps). À confirmer sur un vrai iPhone.
- Bien : métronome en marche et page gardés après un passage par l'écran d'accueil.

### 4. Session
- `/musiciens/` sans session : « Connecte-toi pour voir cette setlist » alors qu'aucune n'est demandée.
- Adresse inconnue sans session (Safari) : Connexion, sans dire que la page n'existe pas.

### 5. Réseau
- Rien n'a pu être jugé : voir plus bas.

### 6. Largeur et zoom
- Accueil pincé (environ 2,6 fois) : la barre d'onglets sort de l'écran. Une feuille ouverte ainsi est agrandie, sa
  croix hors champ, et la pincer la ferme sans dézoomer.
- Lecteur de GCC Louange : le zoom reste en tournant la page, sans bouton pour en sortir. Dans GCC, il est figé.
- Bien : au repos, l'Accueil ne glisse pas de côté et ne passe pas sous 100 %.

### 7. Bords de l'écran
- **Planning ouvert depuis le bas du Profil : décalé de 62 pt**, titre coupé (deux fois sur deux).
  [capture](app-installee-2026-12-16/13-planning-decale.png)
- Le flou d'iOS mord les titres au repos : l'accent d'« Église » et d'« Équipes » est illisible.
- Trois hauts d'écran selon la page : flou (Accueil, Église), bande pleine (Planning, setlist), bande blanche sur page
  grise (Back-Office).
- Feuille ouverte sur un chant ou au mode louange : le voile sombre s'arrête sous l'heure, qui reste blanche.
- Setlist de GCC Louange : le bouton « ‹ » est rogné à gauche.
- **iPad : de la fenêtre étroite au plein écran, le Planning reste 21 pt trop haut**, titre et avatar floutés, jusqu'à ce
  qu'on change d'onglet. [obtenu](app-installee-2026-12-16/20-ipad-planning-apres-fenetre.png) ·
  [normal](app-installee-2026-12-16/20-ipad-planning-normal.png)
- Les trois cas du diagnostic du 06/12 : cas 1 (barre d'onglets) **non reproduit** ; cas 2 (pastilles) **reproduit** sur
  iPad, C11 ; cas 3 (bande floue) **reproduit**, C6.

### 8. Clavier
- Recherche de `/setlists` : la touche bleue ne fait rien ; « Aucun résultat » ne dit pas que « Mes services » filtre ;
  clavier fermé, la page reste décalée de 10 pt.
- Métronome de GCC après une saisie : liseré bleu en haut de la feuille, raccourcis d'ordinateur « T » et « Espace »
  affichés, anneau bleu sur ♩ après fermeture. Bien : 999 ramené à 240.

### 9. Rotation
- **GCC Louange couché, options d'affichage : « Mode d'affichage » et « Options » sont hors écran, impossibles à
  atteindre.** [capture](app-installee-2026-12-16/15-options-couche.png)
- Mode louange couché : la bulle du métronome dépasse du bas ; le titre du chant est écrit deux fois.
- Sortie du mode louange après rotation et clavier : setlist décalée de 65 pt, retour hors champ. Sans rotation ni
  clavier : d'aplomb.
- **GCC, page d'un chant 简谱 couchée (Pro Max) : presque pas de musique à l'écran.** L'en-tête prend les trois quarts de
  la hauteur, la barre d'onglets le reste. [capture](app-installee-2026-12-16/29-promax-chant-couche.png)
- GCC, vidéo couchée (Pro Max) : la barre d'onglets couvre le bas de la vidéo ; en lecture, image décalée à droite. De
  retour debout, la barre du haut et son × ont disparu ; il faut tirer vers le bas.
- 17e couché, mode louange de GCC : le texte rapetisse, deux tiers de la largeur restent vides. La feuille « Affichage »,
  qui s'ouvre seule la première fois, ne montre aucun choix.
- 17e couché, GCC Louange : le menu du chant est coupé, « Annuler » caché, sans indice qu'il défile.
  [capture](app-installee-2026-12-16/30-17e-menu-couche.png)
- 17e et iPad mini couchés, GCC : la bulle du métronome dépasse du bas.
- iPad, GCC Louange : debout, le chant tient sur une colonne et laisse la moitié droite vide ; crayon et signet
  n'apparaissent dans la barre que couché.

### 10. Gestes maladroits
- Index A–Z : dans GCC Louange, glisser ne fait rien. Dans GCC, glisser marche, mais lâché en mouvement il file à Z.
- GCC Louange : passer de Métronome à Outils demande deux touchers, le premier ferme seulement (iPhone et iPad).
- GCC Louange : toucher le nom du chant ne fait rien, seul le petit chevron ouvre le menu.
- Bien : demi-page au mode louange de GCC (iPad Pro, couché).
- Bien : rafale de touchers au mode louange ; toucher l'heure remonte la liste.

### 11. Contenus extrêmes, 中文, sombre
- **中文 : le Planning écrit « 4/10 » pour le 4 octobre**, qui se lit 10 avril ; aussi dans Statistiques et Profil.
  Ailleurs : « 12月20日 ». [capture](app-installee-2026-12-16/12-zh-planning.png)
- 中文, Accueil : « Culte Franco » et « Prépa. Table » restent en français dans la carte « 待填写 », traduits juste
  dessous.
- Sombre : l'étiquette « 圣餐 » du Planning garde un fond clair.
- Bien : recherche d'émojis.

### 12. Incohérences
- **Cloche : « equipe:decoration »**, un nom interne, affiché tel quel.
  [capture](app-installee-2026-12-16/16-cloche-code.png)
- Accueil : « 8 plannings attendent des noms » ; la page ouverte n'en montre qu'un.
- Profil : prochaine présidence le 24/12, absente de Mes dates.
- Évènement : « 3 inscrits » puis « Voir les inscrits (2) » (personnes contre inscriptions ?). Chants : « 384 » puis
  « 383 ».
- « Je joue… ton compte s'en souviendra » : redemandé à chaque entrée du mode louange de GCC, alors que GCC Louange,
  même compte, a « Pianiste » coché.
- GCC Louange a deux panneaux pour les mêmes réglages : « Ordre joué » ou « Tout le chant », « Texte » ou « Paroles »,
  thème avec ou sans Sépia. « Réglages » ouvre une feuille nommée « Affichage ». Elle dit « Retenu sur cet appareil »,
  alors que les réglages partent au compte.
- Fiche d'Harmonie : le dernier paragraphe (« Portée : fin de section · motif… sûreté : sûre ») est une note interne.
- Les deux apps ont la même icône.
- « Groupes » : violet à l'Accueil, rouge au Planning.
- Feuilles : titre à gauche et × (calendrier), titre centré sans × (PDF), ni poignée ni × (Notifications). Les options et
  le métronome de GCC Louange n'ont pas de bouton de fermeture.
- « Choisi » est noir dans GCC, blanc dans GCC Louange ; Guitare | Piano change d'ordre et de style entre Accords et
  Harmonie.
- Setlist de GCC : deux boutons de lecture, deux crayons presque identiques sans libellé.
- GCC Louange, setlists : deux « Noël 2026 · Gp Bonté » le 25/12, impossibles à distinguer.
- Outils de GCC Louange : la moitié des lignes a sa traduction chinoise. « Hors-ligne » répond « 9 copiées », sans dire
  quoi.
- Salles, Grille : s'ouvre à 8 h à 18 h passées.
- Guide sur iPhone : captures d'ordinateur, et un « onglet Chants » qui n'existe pas au téléphone.
- « Touchez un temps » (vous) alors que l'app tutoie. Inscription : « GCC Louange » sous « Grace Church ».
- **Setlist de GCC en deux colonnes (iPad Pro, vue Accords) : le bloc en haut de la colonne de droite perd son nom**, un
  tiret seul au lieu de « Refrain ». [capture](app-installee-2026-12-16/21-ipad-setlist-floutee.png)
- Même setlist dans GCC Louange couchée : deux colonnes, noms entiers.
- 17e, mode louange de GCC : titre coupé, « Avec nous … ».
- Quitter le mode louange sur le chant 2 ramène au chant 1 de la setlist.
- Planning sur iPad : les noms sont coupés à sept ou huit lettres, le sien compris, même sur 13 pouces debout.
- Chants chinois : rangés par pinyin avec les autres dans GCC ; après Y et par caractère dans GCC Louange, où l'index ne
  donne que huit caractères.
- Mode louange de GCC, même panneau : « ton compte s'en souviendra », puis « Retenu sur cet appareil ».
- Setlist du 20/12, Roi des Rois : une adresse YouTube brute sert de note de section, deux fois.
- iPad couché, Louange : environ 190 pt vides au-dessus du détail ; sur iPad Pro, les deux cartes de droite sont 24 pt plus bas
  que celle des chants. Page de la fête : contenu serré à gauche, et des noms tantôt abrégés, tantôt complets.
- Théorie musicale : l'armure s'écrit « 1 # », les notes « Fa♯ ».
- Dans le Dock d'iPad, les deux apps (même icône, sans nom) ne se distinguent pas.
- Donnée de la base : « Groupe Fidelité », sans accent.

## Demandes de Timothée, hors constats

**1. Première page de GCC Louange.** « La première page quand on se connecte sur l'app des musiciens, c'est pas mieux de la changer ? » Avis : oui. Elle montre
neuf setlists de toute l'église, sans distinguer les siennes ni donner accès aux chants, aux outils ou au compte. Piste :
le prochain service en grand avec « Jouer », « Reprendre » le dernier chant, puis les autres setlists, Chants et Outils.
À revoir avec D13. C'est une demande de design : planche, puis go.

**2. Ne se connecter qu'une fois pour les deux apps.** Aujourd'hui, deux connexions : la session est rangée dans l'app où
elle est faite, et iOS sépare les apps de l'écran d'accueil. Deux voies :
- **Une seule app installée** (recommandé) : GCC ouvre déjà GCC Louange depuis le Profil, connectée. Il y manque un
  retour vers GCC (cul-de-sac, famille 1) et un accès plus direct. Ne vaut que sur le même domaine : sur
  `musiciens.<domaine>`, la session est séparée aussi (`porte.ts`), et la spec exclut la session commune (ligne 68).
- **Deux icônes** : GCC donne un code à usage unique que GCC Louange échange contre une session. Serveur et sécurité à
  écrire ; une étape reste à faire à la main.

**3. Faire disparaître la barre de Safari en haut** (iPhone : C3 et C4 ; iPad : à la connexion). Elle vient de la portée
du manifeste, `/musiciens`, alors que Connexion est à `/login`. GCC avait le même défaut, réglé par `scope: "/"`
(`manifest.ts`, 13/11). Deux voies : la même portée « / », en prévoyant alors un retour depuis les pages de GCC ; ou une
page Connexion sous `/musiciens/` et des liens de chant qui restent dans le lecteur. Une app déjà installée devra
peut-être être retirée puis remise : à vérifier au moment du lot.

## Ce qui n'a pas été essayé, et pourquoi

- **iPhone 17e et 18 Pro Max** : défauts majeurs et lecture seulement. Ni sombre, ni 中文, ni Profil, ni Église, ni
  Back-Office ; C3, C4, C5 et C7 non rejoués.
- **iPad** : C7 non rejoué ; pas d'essai du sombre, du 中文, du Profil, des salles ni du Back-Office ; pas deux apps côte
  à côte.
- **Réseau coupé ou lent, hors ligne** : en local, `sw.js` ne garde rien ; le simulateur partage le réseau du Mac.
- **Comparaison avec Safari** : iPhone seulement, et les défauts majeurs seulement.
- **Navigation 2.0 éteinte** (l'état par défaut) : écrans différents non rejoués.
- Dessin au crayon (la barre s'ouvre et se ferme bien ; un trait s'enregistrerait), `/annonces`, `/profil`, page 404
  connecté, déconnexion, session expirée, mailto, partage, navigation privée.
- Notifications : interrupteur vu, non touché (il écrirait dans la base). Rien n'est demandé d'office.
- Vitesse et son : non jugeables en mode développement et au simulateur.

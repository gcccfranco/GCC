# L'app installée à rude épreuve, 16/12/2026

Demande de Timothée : éprouver au doigt, dans le simulateur iOS, les deux apps posées sur l'écran d'accueil (« GCC » et
« GCC Louange »). Consigne : `docs/consigne-app-installee-rude-epreuve.md`. **Aucune correction ici** : le tri
(`/verifier-constats`) se fait après, à part, puis un lot sur go.

> **État : iPhone 18 Pro fait. iPad mini, iPad Pro 13, iPhone 17e et iPhone 18 Pro Max pas encore essayés.** Voir « Ce
> qui n'a pas été essayé ».

**Méthode.**
1. iPhone 18 Pro simulé, iOS 27.2. Les deux apps ajoutées à l'écran d'accueil depuis Safari, ouvertes par leur icône.
2. `npm run dev` local, branche `sous-domaines` à 585a4d71. Navigation 2.0 **allumée** (`NEXT_PUBLIC_NAVIGATION_2=1`,
   pour avoir `/accueil`) : elle est éteinte par défaut. Les constats marqués **[NAV2]** en dépendent.
3. Compte principal de Timothée, sur son accord, en lecture seule. Seule exception, qu'il a permise : les réglages de
   lecture de GCC Louange (thème, taille), essayés puis remis (Clair, 100 %, Pages, Ordre joué).
4. Tout au doigt : touchers, glissements, pincements, clavier de l'écran, rotation. Aucun test, aucune mesure, aucun
   build. Les points (pt) sont lus sur les captures (1 pt = 1,79 px de capture).
5. « Attendu » n'est écrit que s'il ne va pas de soi. Sauf mention : iPhone 18 Pro, app installée.
6. 22 captures jointes dans `docs/app-installee-2026-12-16/`, recadrées quand elles montraient des noms.

## Les dix choses à corriger en premier

1. **La page s'agrandit quand on touche un champ, et reste agrandie** (l'exemple de Timothée). Connexion : toucher
   Email ou Mot de passe agrandit la page (marges de 16 à 3 pt). Dans GCC Louange, après « Se connecter », l'app s'ouvre
   **encore agrandie** : titre « À venir » et « + » hors champ, la page glisse de côté, et il faut la pincer. → C1
2. **Page rétrécie à environ 85 %** : mode louange de GCC, téléphone couché, métronome ouvert, on redresse. → C2
3. **GCC Louange : le geste de retour mène à Connexion alors qu'on est connecté.** → C3
4. **GCC Louange : un chant touché dans une fiche d'Harmonie fait sortir de l'app**, dans une fenêtre de navigateur où
   deux barres se superposent. → C4
5. **GCC Louange : après une telle fenêtre, la marge du bas (34 pt) est perdue partout**, jusqu'à ce qu'on tue l'app.
   → C5
6. **GCC Louange : la bande de l'heure ne suit pas le thème** : blanche au-dessus du noir, ou noire au-dessus du blanc.
   → C6
7. **GCC, mode louange : glisser depuis le bord gauche éjecte du mode louange et de la setlist**, en plein service.
   → C7
8. **Un scan 简谱 couché devient illisible** : environ 22 % de la largeur, plus petit que debout (les deux apps). → C8
9. **Le Planning s'ouvre sur le 11 octobre** un 16 décembre, même depuis « Voir dans le planning » du 20 décembre. → C9
10. **Liste des chants : l'index A–Z recouvre l'avatar et coupe le bouton « Chants ».** → C10

## Les dix, en détail

**C1. Zoom au toucher d'un champ** (famille 6)
- Étapes : GCC ou GCC Louange, `/login`, toucher Email. Puis Mot de passe, puis Se connecter.
- Attendu : la page ne change pas de taille. Obtenu : agrandie d'environ 7 %, d'un champ à l'autre ; dans GCC Louange,
  encore agrandie une fois connecté, et décalée.
- Safari : **pareil**, donc pas propre à l'app installée ; mais l'app n'a ni barre ni bouton pour s'en sortir.
- Contre-exemple : les recherches à 16 px (`/setlists`, `/songs`, Accords) n'agrandissent rien. Va dans le sens de la
  piste 3 de la consigne (champ du site à 15 px).
- [app](app-installee-2026-12-16/01-login-zoom.png) ·
  [après connexion](app-installee-2026-12-16/01-louange-agrandie-apres-connexion.png) ·
  [Safari](app-installee-2026-12-16/01-login-zoom-safari.png)

**C2. Page rétrécie après rotation** (familles 6 et 9)
- Étapes : GCC, une setlist, ▷ Louange, tourner couché, ouvrir ♩, redresser.
- Obtenu : toute la page à environ 85 %. Fermer le métronome la ramène à 100 %. Ouvert directement debout : 100 %.
- [rétrécie](app-installee-2026-12-16/02-retrecie-apres-rotation.png) ·
  [normale](app-installee-2026-12-16/02-normal.png)

**C3. Retour vers Connexion** (familles 1 et 4)
- Étapes : GCC Louange, se connecter, toucher une setlist du panneau, glisser depuis le bord gauche.
- Attendu : le panneau des setlists. Obtenu : la page Connexion, agrandie, dans une fenêtre de navigateur, avec la barre
  d'onglets de GCC dessous. × ramène dans l'app.
- La setlist ouverte depuis le panneau n'entre pas dans l'historique, et `/login` ne renvoie pas quelqu'un de connecté.
- Plus largement, « Connexion » est hors de la portée du manifeste (`/musiciens`) : elle s'ouvre toujours dans cette
  fenêtre, où le menu d'iOS recouvre le bouton 中文.
- [capture](app-installee-2026-12-16/03-retour-vers-connexion.png)

**C4. Un chant qui sort de l'app** (familles 1 et 2)
- Étapes : GCC Louange, Outils, Harmonie, « La cadence rompue », bas de page, toucher « Océans ».
- Attendu : le chant dans le lecteur. Obtenu : la page de GCC dans une fenêtre de navigateur ; la barre d'onglets de GCC
  et celle de Safari cachent quatre lignes de paroles. Au retour par ×, la fiche est remontée tout en haut.
- [capture](app-installee-2026-12-16/04-chant-hors-app.png)

**C5. Marge du bas perdue** (famille 7)
- Étapes : GCC Louange, Outils, « Ouvrir GCC », ×. Puis Outils, Annoter.
- Obtenu : la barre du crayon et le pied d'Outils sont 34 pt plus bas, sous la barre d'accueil d'iOS. Repasser par
  l'écran d'accueil n'y fait rien ; tuer l'app remet d'aplomb.
- GCC n'a pas ce défaut (essayé avec Google Agenda et un PDF).
- [avant](app-installee-2026-12-16/05-marge-avant.png) · [après](app-installee-2026-12-16/05-marge-apres.png)

**C6. Bande de l'heure** (famille 7)
- Étapes : GCC Louange, options, Thème : Sombre.
- Obtenu : bande blanche de 62 pt au-dessus du noir, même iPhone en mode sombre. La couleur semble prise au chargement :
  rechargée pendant que l'iPhone était en sombre, elle est restée noire au-dessus d'une page claire ou sépia. La liste
  des setlists, toujours noire, a la même bande blanche.
- GCC suit bien son propre thème.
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
- [debout](app-installee-2026-12-16/09-scan-debout.png) · [couché](app-installee-2026-12-16/09-scan-couche.png)

**C9. Planning au mauvais dimanche** (famille 12) **[NAV2 pour l'Accueil]**
- Étapes : Accueil, « Culte Franco » du 20 décembre, « Voir dans le planning ».
- Attendu : le 20 décembre. Obtenu : 11/10 en tête et « Seulement mes dates » allumé, donc le 20/12 n'est **pas** dans la
  page. Filtre éteint, elle commence au 4/10 : dix dimanches passés à faire défiler.
- Même chose au Back-Office, Planning : 11/10 et « Mes dates » allumé, sur l'écran fait pour remplir les cases des
  autres.
- Piste : `PlanningGrille.tsx` sait se placer sur une date (`?case=…`), mais `AccueilNav2.tsx` ne la lui donne pas.
- [Planning](app-installee-2026-12-16/11-planning-11-10.png) ·
  [Back-Office](app-installee-2026-12-16/14-bo-planning.png)

**C10. Index A–Z** (famille 7) **[NAV2, à revoir éteint]**
- Étapes : GCC, Louange, Chants, page en haut.
- Obtenu : la colonne A–Z passe sur l'avatar et sur le bord du sélecteur Setlists | Chants. Quand l'index disparaît
  (recherche sans résultat), les deux sont entiers.
- [capture](app-installee-2026-12-16/10-index-az.png)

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
- Les trois cas du diagnostic du 06/12 : les cas 1 (barre d'onglets) et 3 (bande floue) **non reproduits** sur iPhone.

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

### 10. Gestes maladroits
- Index A–Z : dans GCC Louange, glisser ne fait rien. Dans GCC, glisser marche, mais lâché en mouvement il file à Z.
- GCC Louange : passer de Métronome à Outils demande deux touchers, le premier ferme seulement.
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
- Donnée de la base : « Groupe Fidelité », sans accent.

## Demande de Timothée, hors constats

« La première page quand on se connecte sur l'app des musiciens, c'est pas mieux de la changer ? » Avis : oui. Elle montre
neuf setlists de toute l'église, sans distinguer les siennes ni donner accès aux chants, aux outils ou au compte. Piste :
le prochain service en grand avec « Jouer », « Reprendre » le dernier chant, puis les autres setlists, Chants et Outils.
À revoir avec D13. C'est une demande de design : planche, puis go.

## Ce qui n'a pas été essayé, et pourquoi

- **iPad mini, iPad Pro 13, iPhone 17e, iPhone 18 Pro Max** : l'accès du simulateur à l'iPad mini n'a pas été accordé
  pendant la session ; les autres n'ont pas été demandés. Donc rien sur la fenêtre étroite ni sur le cas 2 du diagnostic.
- **Réseau coupé ou lent, hors ligne** : en local, `sw.js` ne garde rien ; le simulateur partage le réseau du Mac.
- **Comparaison avec Safari** : écrans sans session seulement. Les autres demandent une connexion dans Safari aussi.
- **Navigation 2.0 éteinte** (l'état par défaut) : écrans différents non rejoués.
- Demi-page, dessin au crayon, cours d'Harmonie, RD-2000, `/annonces`, `/profil`, page 404 connecté, déconnexion,
  session expirée, YouTube, mailto, partage, navigation privée.
- Notifications : interrupteur vu, non touché (il écrirait dans la base). Rien n'est demandé d'office.
- Vitesse et son : non jugeables en mode développement et au simulateur.

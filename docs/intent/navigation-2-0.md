# Navigation 2.0 — le brief du 9/12/2026 et ses écarts avec les décisions des 6 et 7/12

- **Source** : l'artefact claude.ai « Prompt dev – GCC Louange Navigation 2.0 » (9/12/2026), dont Timothée a collé le
  texte le 11/12/2026 (reproduit en § 2, sans nom de personne). Il cite deux références que la session du 11/12 n'a
  pas pu ouvrir : la maquette cliquable « GCC Louange – Navigation 2.0 » et le doc « Audit UI/UX – GCC Louange (web app
  iPhone) » (UX-01 à UX-32, BUG-01 à BUG-11).
- **Consigne de Timothée (11/12/2026)** : « adapte en fonction des décisions du 6 et 7 ». Le brief n'est donc pas
  repris tel quel : la planche du lot AY l'adapte (§ 1), puis la spec, puis le code sur go.
- **Statut** : brief, pas une spec ; aucun go. Lot AY (feuille de route).

## 1. Écarts avec les décisions des 6 et 7/12 (relevé du 11/12)

| Le brief dit | Décidé les 6 et 7/12 | Adaptation proposée |
| --- | --- | --- |
| Outils (Accords, Harmonie, Théorie) = 3e segment de l'onglet Louange | D4 : les Outils sont dans l'app Musiciens (`spec-app-musiciens.md`) | Louange = Setlists · Chants ; Outils dans GCC Louange |
| Bouton « Louange » d'une setlist = mode scène dans l'app ; Mode dimanche « Mode scène » | D6 : le mode louange quitte le site principal ; le bouton devient « Jouer dans l'app Musiciens » (§ 4.5), montré aux seuls musiciens (D5) | « Jouer dans GCC Louange » partout où le brief dit Mode scène ; rien pour les non-musiciens |
| Annoter, Affichage avancé, Harmonie d'un chant, Hors ligne des partitions | Annoter, Options d'affichage, Outils › Harmonie : app Musiciens (D1, D3, D4) | dans GCC Louange ; la page d'un chant du site principal garde lecture, tonalité, Accords |
| Gestion = page empilée de l'app, sans barre propre | Back-office en app à part, « une porte par équipe », téléphone et tablette d'abord (`spec-back-office-app.md`, 07/12) | le Profil et le bandeau « À remplir » ouvrent l'app Back-Office sur la porte du responsable |
| Le sélecteur App / Musiciens / Back-Office disparaît | même conséquence (trois apps) | une rubrique « Mes applis » dans le Profil : GCC Louange (musiciens), Back-Office (responsables) |
| L'app s'appelle « GCC » | D18 : l'app principale s'appelle GCC, l'app des musiciens GCC Louange | gardé ; à trancher : l'onglet « Louange » à côté de l'app « GCC Louange » |
| Chants et Setlists sous un même onglet | 16/09/2026 : chacun son onglet (un onglet « Louange » cachait les setlists au toucher) | le contrôle segmenté, Setlists en premier, lève la cause ; un modèle à 5 onglets garde la séparation |

Ce qui ne contredit rien et se reprend : 4 onglets Accueil · Planning · Louange · Église ; cercle du profil à côté de
la cloche ; l'Accueil (salutation, prochain service, ce dimanche, tâches, semaine, verset, mode dimanche) ; Planning un
planning à la fois avec « Seulement mes dates » ; les règles d'en-tête ; la finition du lot E (proche de la direction
« Encre · Relief » d'aujourd'hui) ; les bugs du lot D. Les fonctions nouvelles du lot C (connexion par lien e-mail,
visibilité d'une setlist, absences, calendrier .ics, page de la fête côté membre…) se valident une par une
(CLAUDE.md : tout ajout passe par Timothée).

## 2. Le brief (texte collé le 11/12/2026)

### Contexte et règles de travail

Tu fais évoluer la web app GCC Louange (grace-church-chinese.vercel.app) vers la « Navigation 2.0 » validée le
9 décembre 2026. Le travail se fait en 5 lots, dans l'ordre A → E ; chaque lot se livre et se teste avant le suivant.

**Utilisateurs.** Surtout l'équipe louange et les personnes qui servent dans les plannings, sur iPhone, avec l'app
ajoutée à l'écran d'accueil depuis Safari. Trois profils : musicien gestionnaire (louange + gestion), serviteur (voit ses
services, les plannings et les chants), invité (2027 : évènements sans compte).

**Références à ouvrir avant de coder** :
- la maquette cliquable « GCC Louange – Navigation 2.0 » : chaque écran y est navigable, et un plan de navigation à côté
  du téléphone ouvre chaque écran directement ;
- le doc « Audit UI/UX – GCC Louange (web app iPhone) » : constats UX-01 à UX-32 et bugs BUG-01 à BUG-11.

**Règles** :
1. La maquette fait foi pour l'organisation, les libellés et les comportements. Les noms et dates qu'elle montre sont
   des exemples : les vraies données viennent de l'app.
2. Ne supprime aucune fonction existante sans qu'elle soit listée ici comme déplacée ou retirée.
3. Garde la base technique actuelle (manifeste standalone, zones sûres, champs en 16 px, police système).
4. Un seul nom pour l'app : « GCC ». Un seul nom par service, défini dans un fichier de libellés (Culte Franco, pas
   Culte Francophone).
5. Tous les nouveaux libellés existent en français et en chinois.
6. À la fin de chaque lot, liste ce qui est fait, ce qui reste et les écarts avec la maquette.

### Lot A – Navigation

L'app passe de trois espaces (App, Musiciens, Back-Office) à une seule barre de 4 onglets, valable partout. Le
sélecteur App / Musiciens / Back-Office disparaît.

| Onglet | Contenu | Où c'était avant |
| --- | --- | --- |
| Accueil | Salutation, prochain service, ce dimanche, tâches à remplir, évènement de la semaine | Planning > Accueil, Moi, Mes services, Tâches |
| Planning | Un planning à la fois, filtre « Seulement mes dates » | Planning |
| Louange | Contrôle segmenté Setlists · Chants · Outils | Onglets Chants et Setlists, espace Musiciens |
| Église | Contrôle segmenté Évènements · Salles | Église |

- **Profil.** Un cercle avec l'initiale, en haut à droite de chaque page principale, à côté de la cloche. Il ouvre la
  page Profil. Un point rouge sur le cercle signale des plannings à remplir (gestionnaires seulement). L'onglet Moi
  disparaît.
- **Gestion.** L'ancien Back-Office devient une page empilée ouverte depuis le Profil ou depuis la ligne « À remplir »
  de l'Accueil. Elle n'a pas de barre d'onglets propre. Seules les personnes qui ont des droits de gestion la voient.
- **Outils.** L'ancien espace Musiciens (Accords, Harmonie, Théorie) devient le 3e segment de l'onglet Louange.

Règles d'en-tête et de navigation :
1. Grand titre à gauche ; à droite au plus deux actions (par exemple + et …), puis cloche et cercle du profil sur les
   pages principales.
2. Le logo n'apparaît plus dans les en-têtes : il reste sur l'écran de connexion et l'icône de l'app.
3. Le bouton retour affiche le nom de la page d'où l'on vient (« ‹ Chants », « ‹ Gestion »), jamais un nom fixe.
4. Les actions secondaires passent dans un menu « … » ou une feuille qui monte du bas, jamais dans une rangée d'icônes
   sans libellé.
5. Plus de bouton + flottant : le + va dans l'en-tête. Marge basse du contenu = hauteur de la barre d'onglets + 16 px.
6. La barre d'onglets reste toujours visible, sauf en création de setlist, en réglages d'un chant, en mode scène et à
   la première ouverture.
7. Zones de clic d'au moins 44 × 44 pt.
8. Un utilisateur ne voit jamais un bouton qu'il n'a pas le droit d'utiliser.

### Lot B – Écrans

Chaque écran ci-dessous se trouve dans le plan de navigation de la maquette. Reproduis l'ordre des blocs et les
libellés.

**Accueil**
- Titre : « Bonjour [prénom] » avant 18 h, « Bonsoir [prénom] » après, « Bon dimanche [prénom] » le dimanche. Date en
  dessous. L'onglet garde le nom « Accueil ».
- Carte « Ton prochain service » : date façon calendrier, liste de mes rôles avec la couleur du service, boutons
  « Setlist du [date] » et « Mes dates ».
- Juste sous la salutation, en semaine comme le dimanche : un bandeau « À remplir · n plannings attendent des noms »,
  légèrement teinté de rouge, avec le nombre en pastille (gestionnaires seulement) → page Gestion. Il disparaît quand
  tout est rempli.
- « Ce dimanche » : une ligne par planning (Culte Franco, Groupes, EDD, Table) avec mon rôle à droite ; toucher la
  ligne ouvre l'équipe complète dans une feuille.
- « Cette semaine dans l'église » : prochain évènement.
- Verset en bas (Colossiens 3.23).
- Mode dimanche : le jour même, la carte du haut devient « Maintenant · en cours » avec une barre de progression, mon
  rôle, un bouton « Mode scène » et « L'équipe », puis « Ensuite aujourd'hui » : heure, point de couleur du service,
  nom, lieu et mon rôle.
- Invité (2027) : carte de la prochaine fête avec « S'inscrire », puis « Tu sers à GCC ? Se connecter ».

**Planning**
- Pastilles défilantes pour choisir le planning (Culte Franco, Groupes, EDD, Table, Campus, Intergroupe, Interfranco),
  chacune avec son point de couleur. Remplace le menu déroulant « Accueil ».
- Interrupteur « Seulement mes dates », activé par défaut.
- Une carte par date : date façon calendrier, rôles en deux colonnes, mon nom surligné, « À remplir » en rouge si
  incomplet, badge « Sainte Cène » quand c'est le cas.
- Menu « … » : trimestre, ajouter mes dates à mon calendrier, signaler une absence, comment ça marche.

**Louange › Setlists**
- Recherche, puis pastilles À venir · Archives · Mes setlists. Une ligne par setlist : date à gauche, point de couleur
  + nom du service, sous-titre « présidence · n chants ». La date n'apparaît qu'une fois.
- + en haut à droite → « Nouvelle setlist » : liste des services à venir repris du planning, bouton « Préparer ».
- Page d'une setlist : pastille du service dans sa couleur, présidence, langue, « Tu peux modifier ⓘ », « ✓ Disponible
  hors ligne ». Rangée de 5 boutons libellés : Louange (principal, ouvre le mode scène), Affichage, Accords, Annoter,
  Modifier. Contrôle Liste · Partitions. En Liste : numéro, titre, structure en gris (C1 · R1 · C2…), tonalité dans un
  bouton qu'on touche pour la changer, tonalité d'origine en petit.
- Menu « … » : prévenir l'équipe, lien de la présentation, dupliquer, partager, PDF, supprimer (corbeille 30 jours).
- Création / modification : titre modifiable, lignes Service, Date, Présidence (reprises du planning), Visibilité,
  Équipe ; notes pour l'équipe ; liste des chants avec poignée de glisser-déposer, pastilles de structure colorées,
  tonalité, monter, retirer ; boutons « Ajouter des chants » et « Transition » ; barre du bas « n chants · ✓ Brouillon
  enregistré » + Publier (Terminé en modification). Enregistrement automatique.
- Ajouter des chants : feuille avec recherche, FR / 中文, Thèmes, Tempo, « Moins joués ici », dernière fois joué et
  nombre de fois, bouton + qui devient ✓.
- Réglages d'un chant dans la setlist : grille des 12 tonalités (originale marquée), structure en pastilles à glisser
  (toucher = croix pour retirer), boutons + pour ajouter une section, par section 4 actions (Note, Nuance, Transition,
  Modulation), note du chant, Fusionner, Retirer, « Voir la partition ».
- Publier : feuille avec résumé, interrupteur « Prévenir l'équipe (n personnes) ».

**Louange › Chants**
- Recherche, pastilles Tous · FR · 中文 · Thème ▾ (feuille avec les 17 thèmes), « Récemment consultés » quand la
  recherche est vide, un seul compteur « 384 chants » avec un lien « Plus » (Statistiques, Proposer un chant, PDF,
  Signaler une erreur).
- Liste pleine largeur, tonalité dans une pastille neutre, index A–Z superposé au bord droit (masqué en 中文).
- Fiche d'un chant : bouton de tonalité (touché = changer la tonalité, avec capo conseillé), rangée Jouer · Affichage ·
  Accords · Harmonie · Annoter, choix de version (« Je lis : Celle du culte ▾ »), partition, ligne Historique (« Joué
  5 fois · dernière fois le 1er nov. »).
- Menu « … » du chant : Vidéo, Mes annotations, Copier les paroles, Statistiques, PDF, Signaler une erreur.
- Affichage (feuille) : afficher les accords, notation Lettres / Chiffres, ordre des sections (Tout le chant · Une fois
  chacune · Plan), idées d'harmonie, disposition (Classique, Couleurs par section, Marge, Scène par défaut, Partition),
  taille du texte, couleur des accords. Retenu sur l'appareil.
- Harmonie (feuille) : idées pour ce chant, avec Écouter, « Ça marche », « Ne marche pas ici » et un lien vers la
  fiche complète.
- Statistiques : Plus joués · Jamais joués · À redécouvrir, période, service, langue, 3 chiffres clés, classement avec
  barres.
- Proposer un chant : nom, lien YouTube, lien PDF facultatif, « Envoyer aux admins ».
- Mode scène : plein écran noir, gros accords, sections en couleur, précédent / suivant, défilement automatique,
  taille du texte, écran qui reste allumé.

**Louange › Outils**
- Accords : recherche (F#m7, Bb, D/F#…), Guitare · Piano, grille des 12 notes, diagramme, positions (1 sur 3), « Les
  plus joués », « Avec une basse ».
- Harmonie : filtres (Chaleureux, Mélancolique, Élan, Couleur), liste du plus simple au plus avancé ; fiche avant →
  après avec Écouter, tonalité, pourquoi ça marche, à la guitare, quand l'éviter.
- Théorie : carte « Reprendre », chapitres par niveau, parties d'un chapitre.

**Église**
- Évènements : carte de la fête (Noël) avec « Réserver un créneau » et « Voir la fête », puis la liste du mois ; chaque
  évènement ouvre une feuille avec S'inscrire et Ajouter à mon calendrier. Un évènement affiche titre, date, lieu et
  contact seulement s'il existe. + « Nouvel évènement » pour les responsables.
- Page de la fête (membre) : réserver un créneau, mes réservations, entraînements, ordre de passage du jour J, contact.
- Salles : bande de jours, une ligne par salle avec Libre / Occupée, réservation dans une feuille.

**Profil**
- Carte avec nom et nom affiché dans les plannings.
- Mon église : Mes services, Mes équipes, Mes tâches, Mes droits (sous-page).
- Gestion (si droits), avec le nombre à remplir.
- Réglages : Notifications (interrupteur), Langue, Apparence, Aide ; Se déconnecter.

**Gestion**
- Accueil de Gestion : « À faire » avec filtre Tout · Mes équipes et bouton Remplir sur chaque ligne, puis Calendrier,
  Plannings, Scène des fêtes, Équipes, Messages.
- Calendrier : Agenda · Mois, filtres (Évènements, Réunions, Services, Scène, Seulement moi), heure + point de couleur
  sur chaque ligne, + dans l'en-tête.
- Plannings (remplir) : pastilles de planning, T1 à T4, une carte par date, chaque rôle se remplit dans une feuille
  « Qui ? » avec « Enregistrer et prévenir », Exporter, Ajouter une date.
- Scène des fêtes : Noël · Pâques, état Ouvertes, saison, toutes les réservations, ordre de passage, image de la fête,
  réservations à venir.
- Équipes : pastilles Église, Paix, Fidélité, Bonté, Amour, Joie ; Équipes · Musiciens ; une carte par équipe avec
  membres et rôles.
- Messages : à qui, titre, message, écran ouvert au clic, aperçu, Envoyer, derniers envois.

### Lot C – Nouvelles fonctions

Ces fonctions n'existent pas dans l'app actuelle. Chacune est visible dans la maquette.

| Fonction | Ce qu'elle fait | Règles |
| --- | --- | --- |
| Visibilité d'une setlist | Trois choix dans une feuille : Brouillon privé, Équipe du service (par défaut), Personnes choisies (liste à cocher). | Voir = pouvoir modifier : la feuille le rappelle. La ligne affiche le choix (« 2 personnes choisies »). |
| Mes annotations (ex-Crayon / Personnaliser) | Notes personnelles sur une partition : « capo 2 », un accord joué autrement… | Visibles par leur auteur seulement. Explication en feuille à la première utilisation. Bouton « Annoter », masquable. |
| Harmonie d'un chant | Idées de réharmonisation par section, avec Écouter et un retour « Ça marche » / « Ne marche pas ici ». | Les retours sont enregistrés par chant. Lien vers la fiche complète d'Outils › Harmonie. |
| Mode scène | Lecture d'une setlist en plein écran noir pendant le culte. | Écran maintenu allumé (Wake Lock) ; chant suivant sans revenir en arrière ; réglé sur l'instrument de la personne d'après le planning. |
| Hors ligne | La setlist et les partitions des prochains services de la personne restent lisibles sans réseau. | Mise en cache au chargement de l'app (service worker). Bandeau « Hors ligne » quand le réseau manque. Mention « ✓ Disponible hors ligne » sur la setlist. |
| Signaler une absence | Feuille depuis Planning : dates, raison facultative, « Prévenir les responsables ». | Les responsables des plannings concernés reçoivent une notification. |
| Ajouter mes dates à mon calendrier | Depuis le menu « … » de Planning et la feuille d'un évènement. | Fichier .ics ou abonnement de calendrier. |
| Sainte Cène | Badge sur les dimanches concernés, dans Planning et Gestion. | Réglé par date dans Gestion › Plannings. |
| Page de la fête côté membre | Réserver un créneau sur scène (Chant, Danse, Musique, Sketch), voir ses réservations, les entraînements et l'ordre de passage. | Créneaux pris affichés « Pris » ; annulation possible par la personne qui a réservé. |
| Carte « Active les notifications » | Sur l'Accueil tant que les notifications sont coupées, avec Activer et Plus tard. | Notifications web push iOS (app ajoutée à l'écran d'accueil). |
| Première ouverture | 4 écrans : bienvenue, ajout à l'écran d'accueil, notifications, langue. | Une seule fois par appareil ; « Passer » toujours possible. |
| Connexion par lien e-mail | Remplace le mot de passe : la personne reçoit un lien de connexion. | Session longue sur l'appareil. |
| Salutation | « Bonjour / Bonsoir / Bon dimanche + prénom ». | Bonsoir à partir de 18 h. |

### Lot D – Bugs à corriger

BUG-01 et BUG-02 passent en premier : l'app affiche des données différentes selon le chargement ou la largeur d'écran.
Détail et contexte dans le doc d'audit. Les bugs liés à un écran qui disparaît (Back-Office, menus) se vérifient dans
le nouvel écran.

| ID | Où | Ce qui se passe | Attendu |
| --- | --- | --- | --- |
| BUG-01 | Carte « Ton prochain service » | Pour le même compte et le même jour, 1 service ou 3 selon le chargement. | Toujours tous les services ; sinon un indicateur de chargement. |
| BUG-02 | Planning, grand écran | Culte Franco du 13 décembre affiche « Données à venir » alors qu'il est rempli en mobile. | Mêmes données quelle que soit la largeur. |
| BUG-03 | Cloche | La pastille du nombre de notifications disparaît à certains chargements. | Pastille stable. |
| BUG-04 | Fiche d'un chant | Ouverte depuis Chants, le retour indique « Setlists ». | Le nom de la page d'origine. |
| BUG-05 | Notifications | Titres à gauche, sous-titres centrés. | Tout aligné à gauche. |
| BUG-06 | Setlists en 320 px | Libellés coupés, texte d'aide tronqué. | Libellés courts ou défilement horizontal visible. |
| BUG-07 | Calendrier (Gestion) | Barre de défilement horizontale en bas. | Aucun débordement. |
| BUG-08 | Setlists | Blocs gris de chargement plusieurs secondes sans indication. | Squelettes animés, puis un message si le chargement échoue. |
| BUG-09 | Notifications | La barre d'onglets change de largeur à l'ouverture. | Pas de décalage (scrollbar-gutter: stable ou blocage du défilement). |
| BUG-10 | Données | « Culte Franco » / « Culte Francophone », « église » / « Église », titres de setlists qui contiennent la date. | Un nom unique par service, dans un fichier de libellés. |
| BUG-11 | Barre d'onglets | Plus visible après défilement sur Setlists. | Toujours visible. |

À vérifier aussi sur un vrai iPhone ouvert depuis l'écran d'accueil : mode sombre, encoche et barre d'accueil, retour
par balayage depuis le bord gauche, interface en chinois.

### Lot E – Finition visuelle

La finition « relief doux », en version allégée, s'applique par une feuille de thème séparée, après les lots A à D.
Les valeurs sont celles de la maquette.

| Élément | Règle |
| --- | --- |
| Ambiance | Sobre : fond en léger dégradé gris-bleu (#F6F7FA → #F2F3F7), conservé de l'app actuelle. |
| Couleur d'action | Graphite #1C1C1E, une seule couleur pour tout ce qui est cliquable et sélectionné. Plus de bleu, noir et indigo mélangés. |
| Rouge | #CF2A20, réservé aux pastilles de notification, au mois des dates façon calendrier et aux alertes (« À remplir »). |
| Cartes | Blanches, coins de 24 px, ombre très légère et filet de 0,5 px. Contrôles segmentés et champs « creusés ». |
| Barre d'onglets | Flottante en verre dépoli ; onglet actif en relief clair, pas rempli de couleur. |
| Couleurs des services | Inchangées (Culte Franco bleu canard, EDD vert, Groupe Paix violet…), montrées en petits points et sur la pastille du service d'une setlist. |
| Couleurs des sections | Code couleur actuel conservé (couplet, refrain, pré-refrain, pont, intro, fin) ; partitions à plat, disposition « Scène » par défaut ; structure en gris dans les listes. |
| Typographie | Police système (SF), grands titres 28 px gras, titres de section 12 px en capitales espacées, champs en 16 px. |
| Dates | Format « dim. 13 déc. » partout ; dans les listes, une pastille façon calendrier (jour en gras, mois en rouge). |
| Icônes | Une icône à côté de chaque entrée de menu ; aucun bouton d'icône seule sans libellé dans les rangées d'outils. |
| Accessibilité | Contraste AA, zones de clic de 44 pt, réduction des animations respectée. |

### Points en attente, plus tard et validation

En attente d'une décision (coder l'emplacement, pas encore le contenu final) :
- options exactes de Nuance, Transition et Modulation dans les réglages d'un chant ;
- couleur du Pont ;
- comportement de « Fusionner » deux chants ;
- setlists publiées consultables en lecture seule par tous les musiciens, ou seulement par l'équipe et les personnes
  choisies.

Pour plus tard, à ne pas développer maintenant : confirmer sa présence à un service et demander un remplaçant.

Critères de validation de chaque lot :
- [ ] Chaque écran du plan de navigation de la maquette existe et s'ouvre au même endroit.
- [ ] Aucune fonction de l'app actuelle n'a disparu sans être listée ici.
- [ ] Les trois profils (gestionnaire, serviteur, invité) ne voient que ce qu'ils peuvent faire.
- [ ] Testé sur iPhone depuis l'écran d'accueil, en 393 px et 320 px, en français et en chinois.
- [ ] La setlist du prochain service s'ouvre en mode avion.
- [ ] BUG-01 à BUG-11 vérifiés.
- [ ] Un compte rendu par lot : fait, reste à faire, écarts avec la maquette.

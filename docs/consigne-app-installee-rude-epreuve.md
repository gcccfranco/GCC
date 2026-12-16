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
- Sur ce dernier point : « c'est pas sur quoi il faut se focaliser, c'est surtout un exemple. »

Donc : **le terrain, c'est surtout l'app installée sur l'écran d'accueil ; la chasse est large.** La page qui glisse
ou se dézoome est un exemple du genre de défaut attendu, une famille parmi les autres du § 4. Se comporter comme
quelqu'un de pressé et de maladroit, et noter tout ce qui surprend, même hors liste.

Le livrable est un rapport de constats prouvés. **Aucune correction, aucun fichier du site modifié** : Timothée
choisit ensuite.

## 2. Interdits

- **Lecture seule.** La base est partagée avec le site en ligne. Timothée se connecte lui-même, avec son compte
  invité en lecture seule (Claude ne tape aucun mot de passe et ne demande pas les identifiants dans le fil). Ne rien
  créer, modifier ni supprimer : pas d'évènement, de planning, de setlist, de message, de notification.
- Ne pas accepter la demande de notifications : l'accepter écrit un jeton dans la base. Regarder seulement quand et
  comment elle se présente.
- Un refus d'écriture rencontré en chemin est un constat comme un autre : le site le dit-il clairement, la saisie
  est-elle perdue ?
- Appareils **simulés** seulement ; demander l'accord de Timothée à la première prise en main d'un appareil.
- **Simulateur seulement, aucun test Playwright** (Timothée, 16/12/2026 : « il faut juste qu'il fasse les tests sur
  iPad et iPhone avec Xcode, pas besoin de faire les tests Playwright »). Ne lancer ni `npm test`, ni script de
  mesure, ni build : tout se fait au doigt dans le simulateur iOS. Le seul processus à lancer est `npm run dev`.
- Captures **hors dépôt** (dossier temporaire), sauf celles jointes au rapport. Seul le rapport final entre dans
  `docs/`. Ne pas réactiver les Previews Vercel, ne rien pousser sur `main`.
- **Ménage au fil de l'eau** (Timothée, 16/12/2026 : « il fait puis il supprime, parce que ça prend du stockage pour
  rien »). Dès qu'un écran ou un appareil est jugé, supprimer les captures et fichiers temporaires créés par la
  session qui ne servent pas de preuve au rapport. À la fin : arrêter `npm run dev`, supprimer le dossier temporaire
  et le cache `.next` de la session, dire la place libérée. **Ne supprimer que ce que la session a créé elle-même** ;
  pour tout le reste (anciennes sessions Claude, copies de travail, données du simulateur, caches de Xcode), donner
  la liste avec les tailles et attendre l'accord de Timothée.

## 3. Mise en place

- `npm run dev` sur `sous-domaines`, ouvert dans le Safari du simulateur, puis Partager, « Sur l'écran d'accueil ».
- **Deux apps s'installent** : « GCC » (`src/app/manifest.ts`, portée `/`, ouvre `/accueil/` ou `/planning/`) et
  « GCC Louange » (`/musiciens/`, son propre manifeste). Les deux sont à passer ; Timothée se connecte dans chacune
  (une app installée ne partage pas la session de Safari).
- Appareils : l'iPhone le plus étroit installé (SE ou mini), un iPhone récent, le plus large ; un iPad mini et un
  iPad 11 ou 13 pouces, debout et couché, plein écran puis en fenêtre étroite.
- Chaque défaut trouvé se refait dans Safari du simulateur (onglet normal) : est-il propre à l'app installée ?

## 4. Les familles de défauts à chasser

Sur chaque écran du § 5, sur l'iPhone et sur l'iPad. Les exemples orientent, ils ne bornent pas.

1. **Pas de barre de navigateur.** L'app installée n'a ni bouton retour, ni recharger, ni barre d'adresse. Chaque
   écran a-t-il une sortie ? Une page d'erreur, une 404, une feuille ouverte, le mode louange, un lien suivi depuis un
   autre écran : peut-on en revenir sans tuer l'app ? Le geste de retour depuis le bord gauche fait-il ce qu'on
   attend, y compris feuille ou menu ouvert ?
2. **Liens qui sortent.** YouTube, PDF, `.ics`, `mailto:`, partage, lien vers l'autre app (GCC vers GCC Louange et
   retour) : où cela s'ouvre-t-il, et revient-on au même endroit ?
3. **Vie de l'app.** Lancement à froid (écran blanc, saut, mauvais écran d'arrivée) ; mise en arrière-plan en plein
   geste puis reprise ; reprise après une longue veille ; app tuée puis rouverte (retrouve-t-on sa page, sa setlist,
   ses réglages ?) ; ancienne version encore servie après un changement de code (service worker).
4. **Session.** Connexion et déconnexion dans l'app ; retour après connexion (`from`) ; session expirée au milieu
   d'un écran ; ce que voit un visiteur non connecté sur chaque écran.
5. **Réseau.** Coupé au milieu d'une navigation puis rendu ; très lent ; app Musiciens hors ligne après une setlist
   ouverte en ligne ; ce que l'écran dit quand il n'a rien pu charger (message, bouton pour réessayer, ou rien).
6. **Largeur et zoom** (l'exemple de Timothée). Glisser à l'horizontale : rien ne doit bouger de côté. Pincer : la
   page ne doit pas passer sous 100 %. Toucher chaque champ : la page ne doit pas zoomer ni rester agrandie. Pistes
   du code en annexe.
7. **Bords de l'écran.** Encoche, barre d'accueil, coins : rien de coupé ni de caché dessous, debout comme couché.
   Barres fixes (onglets, barre du haut, barre du lecteur) qui décrochent, flottent ou laissent une bande vide,
   notamment après un défilement élastique en bout de page, le clavier, une rotation.
   `docs/diagnostic-app-installee-2026-12-06.md` décrit trois cas à rejouer (barre d'onglets qui flotte, notes sous
   les sections, bande floue en mode louange), chacun avec ses « gestes à refaire ».
8. **Clavier.** Sur chaque champ : le champ reste-t-il visible, la page revient-elle à sa place une fois le clavier
   fermé, le bouton de validation est-il atteignable, « Suivant » et « OK » font-ils quelque chose ?
9. **Rotation et fenêtres.** Tourner pendant un geste, une feuille ouverte, le mode louange ; sur iPad, rétrécir la
   fenêtre, partager l'écran : la disposition suit-elle, garde-t-on sa place dans la page ?
10. **Gestes maladroits.** Double toucher, touchers en rafale sur le même bouton, appui long (menu du système,
    sélection de texte, loupe qui apparaissent là où il ne faut pas), glisser en partant d'un bouton, deux doigts,
    toucher pendant une animation ; dans le lecteur : tourner la page, demi-page, crayon, métronome, tout près des
    bords.
11. **Contenus extrêmes.** Recherche avec un texte très long, des émojis, un texte collé ; chant très long, chant à
    scan 简谱 ; listes vides ; thème sombre ; bascule en 中文 en cours de parcours ; navigation privée dans Safari
    (stockage refusé).
12. **Incohérences.** La même action faite de deux façons selon l'écran ; un libellé, une icône ou une fermeture
    qui changent d'un écran à l'autre ; ce qui diffère sans raison entre iPhone et iPad, entre l'app installée et
    Safari, entre « GCC » et « GCC Louange ».

## 5. Les écrans

- **App « GCC »** : `/accueil`, `/planning` et ses vues (`culte`, `edd`, `groupes`, `campus`, `table`), `/songs`,
  un chant français, un chant 中文, un chant à scan 简谱, `/songs/statistiques`, `/setlists`, une setlist, le mode
  louange (pages, demi-page, crayon, métronome), `/evenements`, un évènement, `/evenements/salles`, `/equipes`, une
  équipe, `/taches`, `/mes-services`, `/moi`, `/profil`, `/annonces`, `/harmonie` (catalogue, une fiche, un cours,
  RD-2000), `/accords`, `/guide`, `/questionnaire`, `/login`, `/signup`, une adresse inconnue (page 404).
- **App « GCC Louange »** : `/musiciens`, une setlist, un chant, les panneaux (Setlists, Chants, Outils), les options
  d'affichage, le métronome, Accords et Harmonie.
- **Back-office** (`/back-office/...`) : seulement ce que le compte invité ouvre, en survol.

Ordre conseillé : d'abord le parcours d'un dimanche (ouvrir l'app, le planning, la setlist du jour, le mode louange,
un chant français et un chant 中文), dans les deux apps ; puis le reste.

## 6. Preuve et rapport

- Un constat = appareil et système, app installée ou Safari, étapes rejouables, attendu, obtenu, capture (ou deux,
  avant et après, pour un comportement). Ce qui n'a pas pu être essayé se dit, avec la raison.
- Rapport au format de `docs/parcours-oeil-2026-11-14.md` : méthode, « les dix choses à corriger en premier », puis
  les constats par famille ; captures utiles dans `docs/app-installee-<date>/`, les autres hors dépôt.
- Pas d'agent ni de workflow dans cette session : le tri des constats (`/verifier-constats`) se fera après, à part,
  avant qu'ils entrent dans la feuille de route.
- Les corrections feront un lot à part, sur le go de Timothée. Une seconde passe **avec écritures** (setlist privée,
  partition, réglages du compte de Timothée) ne se fait que sur son autorisation explicite.

## Annexe : pistes du code pour la famille 6 (à vérifier, pas des constats)

1. **Le zoom n'est figé que sur deux familles de pages.** `src/app/layout.tsx` pose `width=device-width,
   initial-scale=1, viewport-fit=cover`, sans maximum. `src/components/layout/ViewportLecture.tsx` ajoute
   `maximum-scale=1, user-scalable=no` sur `/songs/<slug>/` et `/setlists/<id>/` seulement. Partout ailleurs le zoom
   pincé est permis exprès (WCAG 1.4.4). Mesuré le 12/12 : le lecteur de l'app Musiciens (`/musiciens/setlists/<id>/`,
   `/musiciens/chants/<slug>/`) garde le zoom libre, et `/songs/statistiques/` est figé par erreur (la règle le prend
   pour la page d'un chant).
2. **Dézoomer sous 100 % et glisser de côté ont sans doute la même cause** (hypothèse) : sur iOS, une page dont un
   élément dépasse la largeur de l'écran se laisse rétrécir jusqu'à le montrer en entier. Chercher l'élément trop
   large, pas le réglage de zoom. Rien n'interdit le défilement horizontal à la racine (`html`, `body` : pas
   d'`overflow-x`).
3. **Un champ de moins de 16 px fait zoomer Safari quand on le touche**, et la page reste agrandie : elle glisse, et
   on la « dézoome » pour revenir. **Mesuré le 12/12 : le champ standard du site est à 15 px au téléphone.**
   `ui/input.tsx` et `ui/textarea.tsx` sont en `text-base`, que `tailwind.config.ts` fixe à 15 px (13 px dès 768 px,
   `md:text-sm`), alors que son commentaire range les « champs à 16 px » parmi les exceptions. Sous 16 px sur 19
   écrans : `/login`, `/signup`, `/profil`, la connexion d'`/harmonie`, la modification d'une setlist, la recherche
   d'un nom dans le planning et l'heure de `/evenements/salles` (13 px), et au back-office la création d'un évènement ou
   d'une réunion, Notifier, la scène. C'est la piste la plus solide pour l'exemple de Timothée ; le zoom lui-même
   reste à voir au simulateur (toucher le champ de `/login` sur un iPhone suffit).
4. **Aucun écran ne déborde au repos dans Chromium.** Mesure du 12/12 (hors dépôt) : 74 écrans, 12 tailles (320, 375,
   393 et 440 px debout, iPhone couché, fenêtres d'iPad de 507 et 678 px, iPad mini et iPad debout et couchés),
   français et 中文, soit 1 022 mesures de `scrollWidth - innerWidth` : zéro débordement, zéro erreur de page. Les
   tests du dépôt, eux, ne mesurent qu'à 412, 810 et 1 080 px. Non mesuré : feuille, menu ou panneau ouvert, le mode
   louange, et tout ce qui est propre à Safari. Si une page glisse sur l'appareil, chercher donc d'abord de ce côté
   (et du côté du point 3), pas dans la mise en page au repos.
5. Feuille, menu ou panneau ouvert, et le mode louange : pas mesurés ici, à essayer au doigt (familles 6 et 7).

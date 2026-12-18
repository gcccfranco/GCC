# Vision du site GCC Louange

**Statut** : **confirmé par Timothée le 13/09/2026** (entretien en 9 tours),
**élargi le 14/09/2026** (entretien en 8 tours : l'app devient l'app de
l'église, reformulation d'ensemble soumise à Timothée). Le document reste
vivant : toute nouvelle décision ou tout changement d'avis y est reporté.

Ce document dit ce que le site doit être et ce que la refonte doit
accomplir, avec les mots de Timothée. Il sert de référence avant tout travail de
design ou de code. Le cahier des charges d'origine
(`../cahier-des-charges-site-louange.md`) est périmé : il décrit un site public
sans comptes, alors que le produit est devenu un outil interne d'équipe.

## Comment ce document évolue

- Chaque réponse est notée dans la section concernée, avec sa date.
- Si Timothée change d'avis, la nouvelle réponse remplace l'ancienne, et
  l'ancienne passe dans « Historique des changements d'avis » avec la date et la
  raison si elle est connue.
- Les questions encore sans réponse restent dans « Questions ouvertes ».
- Les demandes de l'équipe pas encore tranchées, l'ordre des lots et
  l'historique de ce qui est fait sont tenus dans `../feuille-de-route.md`.

## Ce qu'est le site aujourd'hui (faits)

- Outil interne de l'équipe de louange de GCC, en français et en chinois,
  installable sur téléphone (PWA), hébergé sur Vercel.
- Pages : planning des services, mes services, chants (370, FR et 中文, dont
  des partitions 简谱), setlists et mode louange, annonces, notifications,
  questionnaire, guide, profil, administration.
- Comptes et rôles (Firebase) ; les visiteurs non connectés voient les chants.

## Déjà décidé

| Date | Décision |
| --- | --- |
| 13/09/2026 | L'organisation de l'interface est dégelée (où vivent les actions, menus, filtres). |
| 13/09/2026 | Des fonctionnalités peuvent être ajoutées ou retirées, mais chaque ajout ou retrait est validé par Timothée **avant** d'être fait. |
| 13/09/2026 | Timothée valide seul la mise en ligne. Pas d'échéance. |
| 13/09/2026 | Conflit entre publics ou appareils : chaque appareil (téléphone, tablette, ordinateur) a sa propre mise en page, pour éviter d'avoir à choisir. |
| 13/09/2026 | Tout ce qu'on fait aujourd'hui reste possible, même si ça change de place. Les repères clés gardent leur place : barre du bas, bouton « Mode louange », barre d'outils du chant. |
| 13/09/2026 | Mise en ligne mixte : les bugs gênants partent tout de suite, le nouveau look part d'un bloc. Rien ne part en ligne sans la validation de Timothée. |
| 13/09/2026 | La forme du label contextuel de la navbar est dégelée ; son comportement (contextuel, coloré, animé) reste gelé. |
| 13/09/2026 | Le chrome de la page chant et du mode louange est dégelé (barres d'outils, réglages, sommaire, outils d'annotation). |
| 13/09/2026 | La typographie des chants et des accords est dégelée **partout** : page chant, vue partitions de la setlist, mode louange. Les annotations déjà dessinées en mode louange ne s'afficheront plus au bon endroit ; c'est accepté, et on prévient l'équipe avant. |
| 13/09/2026 | Restent gelés : couleurs de services, logo, couleurs des accords, du 简谱 et des sections, calques 简谱 certifiés, export PDF actuel (un export « couleurs par section » est ajouté à côté, voir « Fonctionnalités voulues »). |
| 13/09/2026 | La direction visuelle « Sobre sur crème » est rouverte. Critères : rester sobre, ne plus faire fade ni « document », garder peut-être les surfaces sans bordure. Référence : les apps d'Apple (Réglages, Musique, Calendrier). |
| 13/09/2026 | L'assistant de setlist en 3 étapes est remplacé par **une seule page** : infos en haut, chants en dessous, enregistrement automatique, plus de bouton « Suivant ». |
| 13/09/2026 | Les pages d'administration (admin, notifier, questionnaire) passent au nouveau style, **sans réorganisation**. |
| 13/09/2026 | Pour les nouveaux membres : l'app s'explique toute seule (libellés écrits plutôt qu'icônes muettes, écrans vides qui disent quoi faire), le guide est plus facile à trouver, **et l'accueil à la première connexion revient**. |
| 13/09/2026 | Réalisation du chantier Régie (détail dans `docs/spec-regie.md`) : **déroulé = sommaire latéral** dans la vue partitions, sur ordinateur ; bouton « Copier les paroles » **seulement dans la vue partitions de la setlist**, qui copie **l'ordre joué, reprises comprises**, une ligne vide entre les sections ; lien de présentation : **tout lien https** (pas seulement Canva). |
| 13/09/2026 | Réalisation du chantier Mode louange (détail dans `docs/spec-mode-louange.md`) : la tonalité reprise est celle **choisie sur la page du chant**, retenue **pour ce chant dans cette setlist, sur cet appareil**, avec un repère « A · setlist : G » et un retour possible ; **une seule taille du texte** pour la page du chant et le mode louange (les annotations dessinées à une autre taille ne s'affichent plus) ; vue structure : **« ×2 » seulement si les deux passages ont les mêmes nuances** ; la **police change dans ce chantier**, choisie sur captures. |
| 14/09/2026 | Pinyin agrandi à 0,7 × **validé, avec un espace garanti** entre deux syllabes voisines (sur captures, les syllabes longues se touchaient). |
| 14/09/2026 | Réalisation du chantier Planning (détail dans `docs/spec-planning.md`) : un dimanche est Interfranco ou Intergroupe si **sa date figure dans la feuille** du service ; la section Groupes est remplacée par ce service avec **tous ses rôles**, comme le Culte Franco ; **seul l'accueil du planning change** (« Mes services » les comptait déjà). |
| 14/09/2026 | Réalisation du chantier Setlist (détail dans `docs/spec-setlist.md`) : enregistrement **automatique partout**, un seul bouton **« Publier »** à la création ; historique **regroupé par passage** (même personne, moins de 15 min d'écart), **une phrase par sorte de réglage** d'un chant, montré par **une ligne sous le titre** de la setlist qui ouvre une feuille ; tonalité recommandée : **les 32 chants soumis avec une proposition**, Timothée tranche. **Capo conseillé mis en attente** : Timothée demande des informations à l'équipe. |
| 14/09/2026 | **L'app change de nature** : « ça va regrouper tout ce qui est en lien avec notre église, tout sur l'app », pas seulement la louange (pôle événement, évènements annuels, tâches des pôles, assemblée). Les conséquences (nom, menu, comptes de l'assemblée, rôles par pôle, plannings dans l'app ou sur Google Sheets) restent à trancher : voir « Questions ouvertes » et `../feuille-de-route.md` § 3.F à H. |
| 14/09/2026 | **Nom et menu** : l'app s'appelle « GCC », organisée par sections (Louange, Planning, Évènements…) ; le label contextuel de la navbar garde son rôle. Le nom et le menu se font avec le nouveau look. **15/09/2026 : la section « Évènements » existe dès le lot 3 bis** (programme de scène), dans la barre actuelle. |
| 14/09/2026 | **Comptes** : toute l'assemblée a un compte simple ; les équipes et pôles ont le même compte avec des rôles en plus (louange, régie, DA, Média, Orga, Événement). **Sans compte** : les chants et le calendrier des évènements de l'église en lecture, rien de nominatif. |
| 14/09/2026 | **Pôles** : DA, Média, Orga, Louange, Événement. Les services du dimanche (EDD, Prépa. Table, petit déj, accueil) restent des services du planning. |
| 14/09/2026 | **Plannings** : à terme remplis dans l'app (petit déj compris, avec inscription dans l'app) ; les Google Sheets restent en lecture en attendant. |
| 14/09/2026 | **Ordre des chantiers révisé** : planning (petits lots) → notification au président → structure « coup d'œil » → nouveau look → export PDF → évènements → tâches par pôle → nouveaux membres et 中文. Détail dans `../feuille-de-route.md` § 2. |
| 14/09/2026 | **Mode de travail** : chaque lot démarre sur un « go » explicite de Timothée, qui **teste en local** avant de laisser continuer ; la réussite d'un lot = sa validation. Exception donnée le soir même : la structure « coup d'œil » est **codée directement, sans maquettes**, et Timothée montre le résultat à Christelle. |
| 14/09/2026 | **Coup d'œil, après relecture** : le bandeau remplace la ligne « ORDRE » ; le **Dp** est une vraie section du chant adapté (mécanisme du mode Adapter), badge « Version modifiée » masqué quand seul un Dp a été ajouté ; **menu d'affichage** à trois positions (Ordre joué / Sections uniques / Structure seule), par appareil, « Structure seule » présélectionné pour un rôle Batteur mémorisé ; **abréviations** I · C1 C2… · Pr · R · Po · P · Pm · F · Tag · Dp · ×2, sections « autre » au nom écrit ; sections uniques : ordre joué forcé en mode Adapter, réimpression seulement si la tonalité change, notes et transitions d'occurrence dans le bandeau. |
| 14/09/2026 | **Les annonces fusionnent dans le calendrier** (lot Évènements) : la page Annonces disparaît, une annonce sans date devient une entrée épinglée du calendrier ; les annonces existantes et leur push par section sont migrés. |
| 14/09/2026 | « Prépa. Table du Seigneur » désigne les personnes qui mettent les tables pour le déjeuner à l'église : libellé conservé. |
| 14/09/2026 | **Nuancier en neutre** (test local du coup d'œil) : gris clair, gris, noir du doux au fort, indications en contour ; plus de violet, qui se confondait avec le pont — la couleur reste aux sections. Dans le bandeau, la nuance est un texte discret sous l'abréviation, jamais une pastille. |
| 14/09/2026 | **Go donné** (soir) pour les lots dans l'ordre décidé, lint compris. Réalisés le soir même, **à valider en local** : lint ; **Sainte cène** (colonne du Sheet = service à part entière, visible si remplie) ; **rappels regroupés** (une notification par personne et par échéance, services et rôles, FR / 中文 selon la langue de l'interface mémorisée côté serveur) ; **notification au président** quand le lien de présentation est posé ou remplacé (préférence « Setlist prête », jamais deux fois du même lien, la régie voit si personne n'a été prévenu) ; **coup d'œil** complet (menu Affichage à trois positions par appareil, sommaire par occurrence, « Dernière phrase » = section du chant adapté nommée « Dernière phrase – R », badge masqué, phrase d'historique dédiée). Détail : `../spec-planning-petits-lots.md`, `../spec-notif-president.md`, `../spec-coup-d-oeil.md`. Petit déj en attente du Sheet de Christelle. |
| 14/09/2026 | **Version perso d'un chant dans une setlist** (demande de Timothée, soir, entretien en quatre tours) : chaque musicien peut se faire **sa version** d'un chant (sections choisies et ordonnées, accords et paroles retouchés), **pour lui seul, dans cette setlist seulement**, sans toucher la structure ni la version de la présidence ; ses accords et paroles peuvent être **partagés sous son nom** et choisis par les autres, chacun gardant son choix ; la structure perso ne se partage jamais. Spec : `../spec-version-perso.md`. **Tranché le soir même** : lot **3 ter**, avant le look ; en V1, une retouche dans une section répétée **touche toutes ses répétitions** (confirmé après un aller-retour) ; libellés « Ma version », « Version de Christelle », « Présidence », « Partager ma version », « Sections ». **Go donné le soir même ; codé le 15/09/2026 en trois tranches (`../spec-version-perso.md`, « Avancement »), à valider en local.** |
| 15/09/2026 | **Nouveau look, direction tranchée** (planche https://claude.ai/artifact/3AXs4eYYCedEAYa8bgW8zL, spec `../spec-look.md`) : direction **A « Réglages »** (listes groupées sur gris chaud, noir pur en sombre, police du système, grand titre replié au défilement) avec **vignettes teintées** (tonalité des chants, date des setlists et services), **accent rouge du logo réservé aux boutons pleins** (onglet actif, liens, interrupteurs en encre ; label de la navbar dans le même rouge ; l'orange ne reste qu'au refrain), barre du bas **Louange · Planning · Évènements · Moi** (page « Moi » = tout ce qui me concerne), visiteur **Chants · Évènements + Connexion**, menu compte sur ordinateur, onglets de planning neutres avec actif coloré, liste des chants en deux lignes sans thèmes, barre d'outils du chant en pilule à la même place, **index A–Z en lettre agrandie** (petit lot avant le look). Plan en six tranches `../../tasks/plan.md`. **Go non donné.** |
| 16/09/2026 | **Lots 5, 7 et 8 cadrés** (« Fait le 5, 7 et 8 », entretien en deux tours, recommandations toutes acceptées ; specs `../spec-export-pdf.md`, `../spec-taches.md`, `../spec-nouveaux-membres.md`). **PDF** : fenêtre « Quel PDF ? » au téléchargement (chant : Classique · Couleurs par section ; setlist : + Compact), dernier choix retenu par appareil ; nuancier gris aussi dans le classique ; couleurs par section = comme l'écran ; compact = « Sections uniques » imprimé, un chant par page, bandeau au-dessus des scans ; pas de PDF structure. **Tâches** : pôles DA, Média, Orga, Événement cochés par un admin, Louange = rôle de service ; tâches uniques ou répétées (semaine, deux semaines, mois), une fois ratée disparaît quand la suivante arrive ; chacun voit seulement les tâches de ses pôles (admins : tout ; révisé à la remise de la spec), les membres du pôle agissent ; une tâche faite prévient un pôle ou **la régie du dimanche d'après le planning** ; rappels J-3, J-1 et lendemain dans la notification du jour ; réunions = évènements réservés au pôle ; « Mes tâches » dans Moi, pas de sixième onglet. **Nouveaux membres et 中文** : accueil de 5 écrans vu une fois par compte (tous les comptes) ; guide mis à jour, liens « Comment ça marche ? », écrans vides qui disent quoi faire ; captures sur téléphone après validation du look ; tout traduit sauf l'administration, messages push du serveur dans la langue du destinataire, **relu par Timothée**. **Rythme** : le look est commité avant (`de882b7`). **Go pour les trois lots** : codés à la suite, un commit par lot. |
| 17/09/2026 | **Onglet Évènements, retour sur le look** : « la même DA [que les maquettes] mais adaptée au site », et **le créateur d'un évènement peut s'y inscrire**. Pour l'organisateur, la **carte de gestion de la maquette en haut** (titre, badges, Modifier · Dupliquer · Supprimer, panneau des inscriptions, lien d'inscription), **puis la fiche des membres** avec « S'inscrire », sans répéter titre ni badges. Un évènement commencé est « Fermées » partout (`../spec-evenements-look.md` § 6). Les règles Firestore sont publiées. **Qui est inscrit** (noms, invités) : visible de **tout membre connecté**, plus seulement de l'organisateur ; sans compte, le nombre seul (la règle « rien de nominatif sans compte » tient). **Onglet Évènements** : chaque évènement à venir en **grande carte** comme la maquette (bannière, badges, titre, date · horaire · lieu, S'inscrire, « N déjà inscrits ») ; infos et passés en ligne compacte. **Période d'inscription** (spec `../spec-inscriptions-periode.md`, go et codée le 17/09/2026) : ouverture et fin d'inscription automatiques (sans fin : au début de l'évènement), le responsable peut forcer « Ouvertes » (hors dates, places respectées) ou « Fermées », la page dit toujours pourquoi c'est fermé, les membres sont prévenus dans le rappel du matin du jour d'ouverture. |
| 17/09/2026 | **Historique des setlists : avant / après** (spec `../spec-historique-avant-apres.md`, recommandations Q1–Q4 acceptées, go, codé le jour même, à valider) : ce qui a été **ajouté, retiré** (et déplacé) se voit en comparant l'avant et l'après, pour **la structure de chaque chant et la liste des chants** de la setlist, **plus les notes seulement** (setlist, chant, sections) ; les autres réglages gardent leur phrase seule. Structures visibles d'office en pastilles ; chants et notes derrière « Voir avant / après » ; retiré = barré et pâli, ajouté = vert, déplacé = ↕. **Fusions** (go du soir) : l'ordre mélangé est traité comme un chant (structure et notes avec avant / après, nuances, transitions et 升调 en phrase seule). Deux sections de même abréviation interverties sans phrase : « pas très grave ». Consultation seulement, comme avant ; les entrées déjà écrites restent sans avant / après. |
| 17/09/2026 | **Harmonie : aides à la réharmonisation** (demande de Timothée, entretien en sept tours, spec `../spec-harmonie.md`) : pour les **pianistes et guitaristes** (d'après les plannings) et les admins, **former et inspirer un dimanche**, en préparation et en répétition, **jamais en mode louange**, **aucun son**. Un **catalogue « Harmonie »** (12 familles, 60 fiches et plus, sensations × moments × niveau, piano / guitare, capo, diagrammes, « Par où commencer », tous les exemples du répertoire), écrit par Claude et **validé par Timothée famille par famille** ; des **suggestions par chant** par règles automatiques (« À vérifier en jouant », « Essayer dans Ma version », « Appliquer à la setlist » pour une modulation, « Ne marche pas sur ce chant ») et des **idées de l'équipe** ; **Ma version : « Seulement ce passage »** ; **retoucher un accord sur un scan 简谱** dans Ma version et Adapter ; transitions entre chants. Sept lots, après la validation des lots en cours. |
| 17/09/2026 (soir) | **Go pour le lot 9 en entier**, plus trois décisions : le **capo conseillé est retiré** (il ne reste que celui du mode louange) ; les heures s'écrivent **« 12:00 »** partout, la maquette des évènements ne l'emporte pas ; le **lot 1b (petit déj) se fait sans attendre le nouveau Google Sheet**, en lisant le bloc « PETIT DÉJEUNER » de l'onglet existant. La **finition de l'index A–Z** était déjà livrée (tranche T0 du lot 4) : rien à refaire. Harmonie construit le jour même, avec des écarts assumés notés dans `../spec-harmonie.md` : les fiches sont **publiées avec une étiquette « à relire »** (sinon le catalogue serait vide) et leur 中文 attend la validation du français ; la tonalité choisie **ne transpose que les accords**, pas les explications (les transposer donnait des phrases à moitié justes). |
| 17/12/2026 | **Ma version passe dans GCC Louange** (spec `../spec-ma-version-gcc-louange.md`, lettre BC) : retouches d'accords et de paroles, partage et choix d'une version, « modifier un accord » depuis le lecteur ; **retirés du site GCC** une fois l'app vérifiée sur le Mac. **« Adapter » reste sur le site** : la présidence s'en sert et n'a pas accès à GCC Louange. |
| 18/12/2026 | **Le site affiche toujours la version du culte** (Timothée, avec le go de BC-6) : sans le menu « Je lis », jamais une partition personnelle ou partagée sur le site ; elles ne se lisent que dans GCC Louange. Le site garde la préparation officielle, et quelqu'un sans accès à l'app (la présidence) ne reste pas bloqué sur une ancienne version « Pour moi ». Rien n'est supprimé dans la base. |

## Intention

| | Réponse |
| --- | --- |
| Objectif de la refonte | « Une app que l'équipe a envie d'ouvrir le dimanche et pendant la semaine, sur son téléphone, sa tablette ou son ordinateur, sans perdre ce qu'elle sait déjà faire. » (13/09/2026) |
| Utilisateurs prioritaires | Musiciens et choristes (téléphone), responsables qui préparent setlists et planning (ordinateur), membres qui consultent leurs services. Deux rôles ont des besoins propres : les **batteurs** et la **régie** (ceux qui font le PPT). Les admins ne sont pas prioritaires. (13/09/2026) **Depuis le 14/09/2026, l'assemblée entière devient utilisatrice** (compte pour chacun, évènements, calendrier) ; l'équipe de louange garde ses outils intacts le dimanche. |
| Nouveaux utilisateurs attendus | Plus de sinophones (interface en 中文 aussi soignée que le français), de nouveaux membres pas forcément à l'aise avec la technique, de nouveaux responsables qui prépareront des setlists. (13/09/2026) |
| Pourquoi maintenant | Trois raisons à la fois : le site ne donne pas envie et ne fait pas « pro » ; l'équipe a du mal à s'en servir ; de nouveaux utilisateurs vont arriver. (13/09/2026) |
| Raisons d'ouvrir l'app en semaine | Toutes : voir ce qui me concerne (prochain service, chants à répéter), répéter les chants de la setlist, suivre la vie de l'équipe (annonces), préparer setlists et planning. (13/09/2026) |
| Ce qui dira que c'est réussi | Les quatre signes à la fois : un nouveau membre s'en sert sans explication ; moins de questions et de signalements ; les gens l'ouvrent aussi en semaine ; des retours spontanés (« c'est beau », « c'est pratique »). (13/09/2026) **Pour chaque lot (14/09/2026) : la réussite, c'est la validation de Timothée après test en local.** |
| Contrainte principale | Le dimanche ne doit jamais casser (mode louange, planning et setlists fiables pendant le culte), et le coût reste nul (offres gratuites de Vercel et Firebase). (13/09/2026) |
| Hors périmètre | « Pour le moment on ne modifie rien, peut-être plus tard » : pas d'app native iPhone ou Android ; pas de changement des couleurs de services, du logo ou des couleurs des partitions ; pas de retouche des partitions 简谱 ; pas de refonte des rôles et permissions ; pas de changement dans la façon de remplir le planning (Google Sheet). (13/09/2026) **Rouvert le 14/09/2026** pour les rôles et permissions et la façon de remplir les plannings : l'app devient l'app de l'église (voir « Déjà décidé »). |

## Ordre des chantiers

Les bugs gênants passent en premier, avec la validation de Timothée : ceux de
l'audit (menu coupé à 320 px, menu mobile transparent et non interruptible,
recherche des chants coupée par l'index A–Z), la copie des paroles qui arrive
d'un bloc, et l'index A–Z à balayer du doigt (placement proposé, à corriger si
besoin). Ensuite (13/09/2026) :

1. **Régie** : copie propre des paroles, lien Canva, déroulé.
2. **Mode louange** : vue batteurs, choix du rôle, reprise des réglages, police, nuancier de couleurs.
3. **Planning** : Interfranco et Intergroupe.
4. **Setlist** : page unique, historique des modifications, tonalité recommandée et capo.
5. **Nouveau look d'ensemble** : direction visuelle, puis toutes les pages (mis en ligne d'un bloc).
6. **Export PDF** en couleurs par section.
7. **Nouveaux membres et 中文** : accueil à la première connexion, guide, textes restés en français.

**Révisé le 14/09/2026** (les chantiers 1 à 4 sont livrés) :

1. **Planning, petits lots** : colonne Sainte cène, petit déj, rappels regroupés, liste des noms sans compte.
2. **Notification au président** (lien de présentation).
3. **Structure « coup d'œil »** : bandeau abrégé + nuances, sections uniques, Dp, batteurs — maquettes à Christelle avant de coder.
   - 3 bis (tranché le 14/09/2026, demande de 18:37) : **Programmes de scène, onglet « Noël »**, avant 3 ter et avant le look (échéance Noël) ; spec `../spec-programme-scene.md`.
   - **Lot 6 Évènements avancé** (Timothée, 15/09/2026) : se code juste après 3 bis, avant 3 ter et le look ; spec `../spec-evenements.md`, go pas encore donné.
   - 3 ter (demande de Timothée du 14/09/2026 soir, **position tranchée le soir même**) : **Version perso d'un chant dans une setlist**, avant le look (`../spec-version-perso.md`).
4. **Nouveau look** : direction visuelle, nom « GCC », menu par sections, toutes les pages.
5. **Export PDF** : classique / couleurs par section / compact.
6. **Évènements** (nouveau module).
7. **Tâches par pôle** (nouveau module).
8. **Nouveaux membres et 中文**.

## Difficultés remontées par l'équipe

| Qui | Difficulté | Ce que le code montre (vérifié le 13/09/2026) |
| --- | --- | --- |
| Responsables | Préparer ou modifier une setlist : l'assistant en 3 étapes est long ou déroutant, et c'est pénible sur téléphone ou tablette. | Audit : deux boutons principaux et deux flèches « retour » dès l'étape 1. |
| Tous | Se repérer dans les menus. | Audit : menu mobile de 725 px qui répète la barre du bas, icônes de navbar difficiles à deviner. |
| Musiciens | La police des chants et des accords : trop petite ou pas lisible de loin, accords en police « machine à écrire » peu lisibles. Partout : page chant, vue partitions, mode louange. | Paroles en Inter, accords en police à chasse fixe. |
| Batteurs | Le mode louange : il leur manque la structure en grand (où on en est), les nuances par section, et ils ne trouvent pas le préréglage « Batteur ». | Le préréglage existe (masque paroles et accords). Les paroles sont rendues invisibles mais **gardent leur place** : la page reste surtout vide. Les nuances sont déjà affichées en mode louange. Le choix du rôle est dans les réglages. |
| Régie (PPT) | Copie-colle les paroles du site vers PowerPoint ou Canva. Depuis la **vue partitions de la setlist**, sur ordinateur Windows ou macOS, le texte collé arrive **d'un bloc, sans retours à la ligne ni séparation entre les phrases**. Les noms de section sont copiés avec, et le pinyin des chants chinois ne l'est pas. | Un traitement de la copie existe (`copyLyrics.ts`) et devrait produire une ligne par ligne de chant : le problème vient donc d'un cas qu'il ne couvre pas (**bug à reproduire**). Le pinyin est volontairement exclu de la copie (`data-copy-ignore`) ; les noms de section ne le sont pas. |
| Régie (PPT) | Voir d'un coup d'œil l'ordre des chants et de leurs sections, et retrouver vite un chant ou une section. Elle s'en sert **avant le culte, sur ordinateur**, pour préparer ses diapos. | La vue liste montre l'ordre et les sections, mais pas à côté des paroles. Réponse retenue : un sommaire latéral dans la vue partitions (13/09/2026). |
| Tous | En passant en mode louange, les réglages faits avant ne sont pas repris : réglages de la page setlist (accords, pinyin, couleurs par section, 简谱), tonalité ou capo choisis juste avant, taille du texte. | La page setlist ne transmet au mode louange que « accords affichés ». |
| Sinophones | L'interface en 中文 est moins soignée que le français : textes restés en français, traductions maladroites, mise en page pensée pour le français. | Audit : fenêtre de signalement entièrement en français, libellés du menu mobile en dur (« Language / 语言 »). Les traductions maladroites ne peuvent être jugées que par un sinophone. |
| Planning | Un dimanche où il y a Interfranco ou Intergroupe, l'accueil du planning montre quand même la section « Groupes » (Paix, Fidélité, Bonté). | Les données Interfranco et Intergroupe sont déjà chargées par la page d'accueil du planning, mais pas affichées dans « Ce dimanche ». |
| Guitaristes et pianistes (Christelle, Jo, Eva ; sondage du 14/09/2026) | Suivre la structure de la présidence sans faire défiler la partition : la voir « en 1 coup d'œil », abrégée (R, C1, C2…), avec les nuances sous chaque passage, et chaque section une seule fois sur une page ou deux. Vue partitions et PDF. Les batteurs ont le même besoin (structure et nuances). | Vue partitions : sections dépliées dans l'ordre joué, reprises imprimées en entier ; ligne « ORDRE » aux noms complets sous chaque chant (c'est « la structure en haut ») ; bandeau seulement pour les scans 简谱 ; aucune abréviation. Détail : `../feuille-de-route.md` § 3.A. |
| Planning (Christelle) | Une colonne « Sainte cène » (aide à la présidence) ajoutée au Google Sheet doit s'afficher. | Colonne présente (index 11 de `Franco_Louange`), pas lue par `fetchCulte`. § 3.B. |
| Planning (Christelle) | Le petit déjeuner passe sur un fichier Google Sheet à part ; l'afficher sur l'accueil avec des rappels. | Jamais lu par le site aujourd'hui. § 3.D. |
| Tous (Christelle, Timothée) | Des rappels différents selon le service (Prépa. Table, petit déj, culte…). | Un seul texte « Tu sers demain » pour tous les services, Prépa. Table comprise. § 3.E. |
| Pôle événement (Christelle) | Organiser et planifier les évènements de semaine dans l'app, avec inscription et QR code ; évènements annuels de l'église ; tâches par pôle avec dates limites et notifications en chaîne. | Rien n'existe. § 3.F à H. |
| Alice et Christelle (Noël) | Réserver la scène pour les entraînements avant Noël : « la scène est très prisée en cette période » (entraînement franco, louange 25, chants EDD, spectacle) ; voir les créneaux libres et l'ordre de passage du jour J, dans l'app plutôt que sur un Google Sheet. | Rien n'existe ; l'onglet Campus (deux volets, lecture d'un Sheet) sert de modèle. `../feuille-de-route.md` § 3.K. |

## Usages par appareil

| Appareil | Qui, pour quoi |
| --- | --- |
| Téléphone | Musiciens et choristes (planning, chants, mode louange) ; responsables selon les cas. |
| Tablette | Musiciens, posée sur le pupitre en mode louange ; responsables selon les cas. |
| Ordinateur | Responsables qui préparent ; régie (déroulé et copie des paroles vers PowerPoint, avant le culte). |

## Fonctionnalités voulues

Chaque ligne a été choisie par Timothée pendant l'entretien. Les détails de
réalisation restent à lui soumettre avant de construire.

| Date | Fonctionnalité | Détail choisi | Ce que le code montre |
| --- | --- | --- | --- |
| 13/09/2026 | **Historique des modifications** des setlists | Voir ce qui a changé la dernière fois, les quelques dernières fois, ou toutes les fois. Sur les **setlists**, visible par **tout le monde**. Chaque modification dit **qui, quand et quoi** en phrases (« Ruth K. a ajouté Abba Père », « Tonalité de Ma passion : G → A »). **Consultation seulement**, pas de retour à une version précédente. | Les setlists n'ont qu'une date de dernière modification (`updatedAt`, utilisée par les notifications). Aucun historique de ce qui a changé ni de qui l'a changé. |
| 13/09/2026 | **Copie propre des paroles** | Une ligne de chant par ligne collée, sans les noms de section. Pour le chinois : une ligne de caractères, puis sa ligne de pinyin en dessous. Deux façons de copier : la sélection à la souris, et un bouton « Copier les paroles » par chant. | Voir la difficulté « Régie (PPT) ». |
| 13/09/2026 | **Vue « structure » pour les batteurs** | En mode louange, les sections en gros (Intro, Couplet, Refrain ×2…) avec leurs nuances, sans l'espace vide des paroles. | Voir la difficulté « Batteurs ». |
| 13/09/2026 | **Choix du rôle à la première ouverture du mode louange** | La question est posée la première fois, puis retenue sur l'appareil. | Aujourd'hui le choix est dans les réglages du mode louange. |
| 13/09/2026 | **Reprise des réglages en mode louange** | Reprendre les réglages de la page setlist, la tonalité ou le capo choisis juste avant, et la taille du texte. | Les annotations dépendent de la mise en page (accords, taille du texte…) : des réglages repris différemment peuvent changer les annotations affichées. |
| 13/09/2026 | **Accueil à la première connexion** (remise en place) | Revient en plus du guide. **Refait dans le nouveau style**, une fois le nouveau look prêt, avec les captures du guide mises à jour. | Supprimé le 18/07/2026 : commits `26d5621` (suppression), `c44c871` (retrait du layout), `24a847d` (règle `onboarding/{uid}` retirée de `firestore.rules`). |
| 13/09/2026 | **Planning : Interfranco et Intergroupe le dimanche** | « Lorsque c'est un dimanche où il y a Interfranco ou Intergroupe, il faudrait remplacer la section Groupes par Intergroupe ou Interfranco et mettre le planning qui y est associé. » Ces dimanches-là, **toute** la section Groupes est remplacée ; le Culte Franco a lieu normalement ; Interfranco et Intergroupe ne tombent jamais le même dimanche. | Voir la difficulté « Planning ». |
| 13/09/2026 | **Export PDF avec la vue « couleurs par section »** | Un **choix au moment de télécharger** : « classique » ou « couleurs par section ». Pour **les deux PDF** : un chant et la setlist complète. | Le PDF actuel utilise une seule couleur d'accent par langue, sans couleurs de section. |
| 13/09/2026 | **Lien Canva dans la setlist** | « La possibilité que la régie ajoute le lien du Canva pour la présentation PPT de la setlist dans la setlist. » Peuvent l'ajouter : **les personnes inscrites à la régie dans le planning ce jour-là (Sono et PPT)**, et aussi **ceux qui peuvent déjà modifier la setlist** et **les admins** (si la régie du jour n'a pas de compte relié ou est remplacée). **Visible par tout membre connecté** qui voit la setlist. | Une setlist n'a aucun champ de lien, seulement des notes libres. Un rôle « régie » existe dans les profils (lecture seule sur les cultes). Dans le planning, la régie regroupe les colonnes **Sono et PPT** (Campus : colonne régie). Le serveur sait déjà retrouver qui sert à une date et relier les noms du planning aux comptes (notification « setlist prête ») : la vérification peut se faire côté serveur, les règles Firestore ne pouvant pas lire le planning. |

| 13/09/2026 | **Nuancier de couleurs** pour les nuances | « La fonctionnalité nuances c'est top : possibilité de faire un nuancier de couleur ? Pour que ce soit plus visuel en mode louange et qu'on voie en un coup d'œil mf ou f ou crescendo. » **Une seule couleur en intensité, en 3 niveaux** : doux (pp, p), moyen (mp, mf), fort (f, ff) ; crescendo et decrescendo avec une flèche qui monte ou descend ; **badges plus grands et plus gras en mode louange**. Les indications (a cappella, break, voix seule…) ont un style neutre avec une icône. | 14 nuances : 8 dynamiques (pp, p, mp, mf, f, ff, cresc., decresc.) et 6 indications (a cappella, instrumental, voix seule, tous, spontané, break). Toutes ont aujourd'hui **la même couleur violette** (`#7C3AED`), proche du violet du pont et du Groupe Paix. |
| 13/09/2026 | **Tonalité recommandée** | « En plus de la gamme originale, mettre la gamme recommandée qui correspondrait à la gamme la plus chantée à Grace Church (ex. : Je reviens au cœur, gamme originale Eb mais on ne la chante qu'en D). Cela permettrait d'avoir un bon affichage du capo pour la GA. » **Calculée une fois** à partir des setlists passées : Timothée reçoit la liste (chant, tonalité la plus jouée, nombre de fois), valide ou corrige, puis la tonalité est **figée dans le chant** et se change ensuite à la main. Le calcul peut être relancé de temps en temps. **La recommandée s'affiche par défaut**, l'originale indiquée à côté ; **un chant ajouté à une nouvelle setlist démarre dans la tonalité recommandée**. ~~**Le capo conseillé est montré aux guitaristes** sur la page du chant et dans la setlist, pas seulement en mode louange (ex. : chanté en Eb, capo 1 avec les formes de D).~~ (retiré le 17/09/2026) | Chaque chant n'a qu'une tonalité d'origine (`{key: Eb}` dans le fichier). Les setlists enregistrent la tonalité jouée pour chaque chant (`keyOverride`) : **la tonalité la plus chantée peut se calculer à partir des setlists passées**. La page chant démarre toujours dans la tonalité d'origine. Le capo n'existe qu'en mode louange, avec le préréglage Guitariste, retenu par chant sur l'appareil. |

| 14/09/2026 | **Notification au président quand le lien de la présentation est posé** | « Est-ce qu'il faudrait que quand on met le lien vers Canva on puisse envoyer une notif au président ? Soit automatique quand on met le lien, soit il faut que le mec qui fait PPT appuie sur un truc. » Choix : **automatique** dès que le lien est enregistré ou remplacé (un retrait n'envoie rien) ; **destinataire : le président de la setlist** (champ « Présidence », relié à son compte par le nom du planning) ; sans compte relié, rien ne part et la régie le voit. **Construite après le chantier 4**, en petit lot à part (complément du chantier Régie). | Le lien passe déjà par le serveur (`/api/setlist/presentation`), qui sait relier les noms du planning aux comptes (`resolveNamesToUids`, notification « setlist prête »). |
| 13/09/2026 | **Index A–Z qu'on balaye du doigt** (liste des chants) | « La bande verticale avec les lettres pour naviguer dans la liste des chants fonctionne mal, il faudrait qu'on puisse glisser notre doigt dessus et que ça bouge, pas seulement appuyer. » La liste suit le doigt en continu, comme l'index de Contacts sur iPhone. | Audit B4 : boutons de 32 × 24 px, un tap par lettre, pas de balayage ; la position est restaurée avec un saut visible au retour sur la liste. |
| 14/09/2026 | **Structure « en 1 coup d'œil »** (vue partitions de la setlist, puis PDF) | Demande de Christelle, partagée par Jo, Eva et les batteurs. **Bandeau** en tête de chaque chant : structure abrégée (I, C1, C2…, Pr, R, P, Inst, F, Pm, Dp, « ×2 »), **nuance sous chaque étape**, notes et transitions ; **sections uniques** en dessous (chaque section une seule fois), réglage par appareil **activé par défaut** ; **batteurs** : bandeau seul, sans paroles ni accords ; abréviations françaises partout, même en 中文 ; **mode louange inchangé** (ordre joué) ; PDF « compact » au téléchargement, avec le chantier PDF. Maquettes montrées à Christelle avant de coder. | Vue partitions : sections dépliées dans l'ordre joué, reprises en entier ; **une ligne « ORDRE »** (noms complets) sous l'en-tête de chaque chant (`SongView.tsx`), que le bandeau remplace ; bandeau des scans 简谱 (`JianpuStructureStrip`, réutilisable) ; aucune abréviation (`formatSectionName`). Règles après relecture : `../feuille-de-route.md` § 7. |
| 14/09/2026 | **Dp = « Dernière phrase »** (étape de structure) | Définie par la présidence dans l'éditeur de setlist : bouton « + Dernière phrase », choix de la section source et du nombre de lignes (aperçu). Rendue comme une vraie section « Dernière phrase (Refrain) », **accords et paroles compris**, partout (bandeau, sections uniques, mode louange, PDF, copie des paroles) ; suit la version adaptée du chant. **Pm** = pont musical (instrumental). | L'éditeur de structure ajoute des étapes par section (`SectionStructureEditor`) ; `resolveStructureOverride` résout les étapes vers les sections : une étape dérivée s'y ajoute sans toucher aux rendus. |
| 14/09/2026 | **Colonne « Sainte cène »** dans le planning du culte | Service à part entière : Ce dimanche, onglet Culte Franco, Mes services, rappels ; visible seulement quand la case est remplie. | En-tête présent à l'index 11 de `Franco_Louange` ; `fetchCulte` lit 0–10 ; notes de travail à partir de l'index 12 sur les lignes T4. |
| 14/09/2026 | **Petit déjeuner** sur un Google Sheet à part | Ligne dans Ce dimanche, Mes services, rappels ; pas d'onglet. Fichier et colonnes à recevoir de Christelle. Plus tard : inscription dans l'app. | Le petit déj existe dans `Franco_Table_PtD` (colonne R) sans être lu ; `fetchSheet` lit tout fichier public. |
| 14/09/2026 | **Rappels regroupés** | Une seule notification par personne et par échéance (J-7, J-3, J-1), qui liste ses services du jour avec le rôle : « Dimanche 20 septembre : Culte Franco (Piano) · Petit déj ». Deux notifications le même jour seraient intrusives. | Le cron envoie le même « Tu sers demain » à tous les services, Prépa. Table comprise ; il connaît déjà service et rôle (`servantsForDate`). |
| 14/09/2026 | ~~**Liste des noms du planning sans compte**~~ | **Existe déjà** : l'administration affiche « Planning sans compte (N) » (relecture du 14/09/2026). Rien à construire. | `src/app/admin/page.tsx` (`unlinkedNames`). |
| 14/09/2026 | **Évènements** (nouveau module) | Fiche complète : titre, date et heure, lieu, description, type (sport, loisir, musique, église), places max, lien externe, inscription ouverte, sans-compte autorisés, organisateur. **Rôle « événement »** attribué par un admin, + admins. **Inscription avec compte + invités** (« +2 ») ; les sans-compte s'inscrivent (nom libre) seulement si l'organisateur l'autorise. **Évènements annuels** de l'église dans le même calendrier, type « église ». **Calendrier public** sans compte. **QR code** vers le calendrier, fourni par l'app. Pas de lecture du Sheet de Steph (T4). | Rien n'existe ; annonces, plannings et rôles par catégorie servent de modèle. |
| 14/09/2026 | **Tâches par pôle** (nouveau module, après les évènements) | Tâche = pôle, responsable, échéance, état, lien (fond Canva…). Rappel d'échéance via le cron quotidien ; **chaîne** : tâche marquée faite → le pôle suivant est notifié (DA → régie). Cadré par un entretien à part. | Rien n'existe ; un seul cron Hobby reste libre, les échéances se greffent sur le cron quotidien. |
| 14/09/2026 | **Programmes de scène, onglet « Noël »** (demande de Christelle et Alice, 18:37) | Un onglet du planning par programme (nom « Noël », jour J 24/12/2026, réservations d'octobre au dimanche 20/12), **affiché ou masqué par Alice** (rôle « événement ») ou un admin. **Entraînements** : liste par dimanche comme Campus, « Scène libre » si vide, créneaux 17:00–18:00 par défaut, Quoi (Séance louange, Chant, Danse, Sketch, Spectacle) et Qui (classes EDD, groupes, Franco, 敬拜团), posés par tout membre connecté, chevauchement refusé et les deux auteurs alertés s'il passe quand même. **« Programme Noël »** : ordre de passage numéroté sans horaire, saisi à la main par la coordination. Après le 20/12, le programme seul. Rappels fondus dans ceux des services. Spec `../spec-programme-scene.md`. | Rien n'existe ; Campus lit `Campus_Louange` en deux volets, en lecture seule ; l'écriture Firestore des setlists et annonces est le modèle ; `firebase-admin` et le cron des rappels servent au conflit et aux rappels. |
| 14/09/2026 | **Version perso d'un chant dans une setlist** (demande de Timothée, soir) | « Modifier à notre guise, seulement pour l'utilisateur qui a choisi de changer ce qui est affiché, par exemple C R P avec les accords et les paroles, sans que ça modifie la structure que la présidence a choisie. » Choisi : **sections choisies et ordonnées** + **accords et paroles retouchés**, pour soi, **dans cette setlist seulement** ; **partage au choix** = une version à mon nom que les autres voient et peuvent choisir, chacun gardant la sienne ; la structure perso ne se partage pas ; mode louange suit ; liste, bandeau, PDF et lien de présentation restent sur la présidence. Détail : `../spec-version-perso.md`. | Tous les réglages de la vue partitions sont par appareil ; changer accords, paroles ou structure passe par la setlist commune (mode Adapter, éditeur). Les annotations du mode louange sont déjà des données perso par compte (Firestore) ; toutes les vues passent par `itemAst` + `resolveStructureOverride`. |

## Idées à trancher plus tard

| Date | Idée | Statut |
| --- | --- | --- |
| 13/09/2026 | Repère « modifié depuis ta dernière visite » sur une setlist | « Peut-être à ajouter. » |

## Questions ouvertes

- Le fichier Google Sheet du petit déjeuner (identifiant, onglet, colonnes) :
  à recevoir de Christelle.
- Dp : nombre de lignes maximum (hypothèse : 1 à 3).
- Rôles de pôle : attribués par un admin (hypothèse, comme les rôles de
  service aujourd'hui).
- Direction visuelle du nouveau look : à choisir au chantier 4 (déjà ouvert).
- La reformulation d'ensemble du 14/09/2026 (soir) attend le « oui » de
  Timothée (corrigée : la réussite = sa validation de chaque lot).
- Arbitrages restants de la relecture (`../feuille-de-route.md` § 7) : onglets
  de la barre du bas et navigation sans compte (lot 4). La cible « régie » de la
  chaîne (lot 7) est tranchée le 16/09/2026 : la régie du dimanche d'après le
  planning.
- Programmes de scène (`../spec-programme-scene.md`) : codé, à valider en
  local par Timothée ; choix faits en codant listés dans la spec.
- Évènements (`../spec-evenements.md`) : codé le 15/09/2026, à valider en
  local ; choix faits en codant listés dans la spec.

Les détails de réalisation de chaque lot restent soumis à Timothée au moment
de le commencer.

## Journal de l'entretien

### Tour 1 (13/09/2026)

- **Pourquoi maintenant** : (a) ne donne pas envie, pas « pro » ; (b) l'équipe a du mal à s'en servir ; (c) de nouveaux utilisateurs vont arriver.
- **Pour qui d'abord** : (a) musiciens et choristes sur téléphone ; (b) responsables qui préparent sur ordinateur ; (c) membres qui consultent leurs services. Pas les admins.
- **Fonctionnalités** : on peut refaire l'apparence et l'organisation, retirer et ajouter. « Quand il faut ajouter ou retirer des choses, il faut que je valide avant. »
- **Qui valide** : Timothée seul.
- **Échéance** : aucune, c'est prêt quand c'est prêt.
- **Reformulation de Timothée** : « Je veux une app que l'équipe a envie d'ouvrir le dimanche et pendant la semaine sur son téléphone, tablette ou ordinateur sans perdre ce qu'elle sait déjà faire. »

### Tour 2 (13/09/2026)

- **Difficultés** : (c) préparer ou modifier une setlist ; (d) se repérer dans les menus. En plus, avec les mots de Timothée : « la police des chants et des accords, le mode louange pour les batteurs, pour la régie se repérer dans la structure des chants des setlists. Pour la régie (ceux qui font le PPT) que les notations de section ne soient pas tout le temps visibles, pour le PPT c'est très handicapant. Que quand on se met en mode louange ça ne prend pas en compte les changements précédents. »
- **Nouveaux utilisateurs** : (a) plus de sinophones ; (c) nouveaux membres peu à l'aise avec la technique ; (d) nouveaux responsables.
- **En semaine** : (a) ce qui me concerne ; (b) répéter ; (c) vie de l'équipe ; (d) préparer.
- **Qui passe en premier** : (c) chaque appareil a sa mise en page.
- **Sans perdre ce qu'elle sait faire** : (a) tout reste possible ; (b) les repères clés gardent leur place.
- **Réussite** : (a), (b), (c) et (d).
- **Mise en ligne** : (c) bugs tout de suite, look d'un bloc. « Il faut que je valide pour qu'on le mette en live. »

### Tour 3 (13/09/2026)

- **Police** : (a) trop petite ou pas lisible de loin ; (b) accords en police « machine à écrire » peu lisibles.
- **Batteurs** : (a) structure en grand ; (c) nuances par section ; (d) ne trouvent pas le préréglage.
- **Régie** : « Elle copie-colle les paroles depuis le site vers PowerPoint, pour les chants chinois il faut que les pinyin soient copier-collables. »
- **Se repérer dans la structure** : (a) le déroulé d'un coup d'œil ; (c) retrouver vite un chant ou une section.
- **Réglages à reprendre en mode louange** : (a) ceux de la page setlist ; (b) tonalité ou capo ; (c) taille du texte.
- **Tablette** : (a) musiciens sur le pupitre ; (c) responsables. « Pour les responsables ils font sur téléphone et tablette, ça dépend. »
- **Idée ajoutée par Timothée** : « Faudrait ajouter un système d'historique, qui nous permet de voir ce qui a été changé la dernière fois ou les quelques dernières fois ou toutes les fois où ça a été modifié. Ça c'est une fonctionnalité qu'il faudrait ajouter sur le site. »

### Tour 4 (13/09/2026)

- **Historique** : (a) sur les setlists, pour tout le monde.
- **Police** : partout, page chant, vue partitions et mode louange ; (y) on change la police même en mode louange, en acceptant que les annotations existantes se décalent.
- **Format du chinois copié** : (a) une ligne de caractères, puis sa ligne de pinyin.
- **Façon de copier** : (a) sélection propre ; (b) bouton par chant. « Aujourd'hui quand on copie-colle les paroles, le texte est en ligne, il n'y a pas de séparation, retours à la ligne et tout entre les phrases. »
- **Vue batteurs** : (a) vue « structure ».
- **Choix du rôle** : (a) demandé à la première ouverture, retenu sur l'appareil.
- **Setlist** : (e) l'assistant est long ou déroutant ; (f) pénible sur téléphone ou tablette.
- **Déroulé pour la régie** : (a) avant le culte, sur ordinateur.

### Tour 5 (13/09/2026)

- **Détail de l'historique** : (b) qui, quand et quoi, en phrases.
- **Revenir en arrière** : (a) non, consultation seulement. « “Modifié depuis ta dernière visite” peut-être à ajouter. »
- **Copie d'un bloc** : « vue partitions de la setlist, sur un ordinateur Windows ou macOS, collé dans PowerPoint/Canva ».
- **Assistant de setlist** : (a) une seule page.
- **Interface en 中文** : (a) textes restés en français ; (b) traductions maladroites ; (c) mise en page pensée pour le français.
- **Nouveaux membres** : (c) l'app s'explique toute seule et le guide est plus visible, « et remettre en place l'accueil à la première connexion ».
- **Pages d'administration** : (b) nouveau style, sans réorganisation.
- **Références** : (a) les apps d'Apple.
- **Ajouts de Timothée** : « Lorsque c'est un dimanche où il y a Interfranco ou Intergroupe, il faudrait remplacer la section Groupes par Intergroupe ou Interfranco et mettre le planning qui y est associé. Et aussi l'export des PDF mais avec la vue “couleur par section”. La possibilité que la régie ajoute le lien du Canva pour la présentation PPT de la setlist dans la setlist. »

### Tour 6 (13/09/2026)

- **Interfranco / Intergroupe** : toute la section Groupes est remplacée ; le Culte Franco a lieu normalement ; jamais les deux le même dimanche.
- **Export PDF** : (a) choix au moment de télécharger.
- **Lien Canva** : (b) « la personne qui est inscrite à la régie ».
- **Accueil à la première connexion** : (b) refait dans le nouveau style, après le nouveau look.
- **Contrainte principale** : (a) le dimanche ne casse jamais ; (b) coût nul.
- **Hors périmètre** : (a) à (e). « Pour le moment on ne modifie rien, peut-être plus tard. »
- **Ordre** : 2, 3, 5, 4, 1, 7, 6 (voir « Ordre des chantiers »).
- **Correction** : au tour 5, il avait été écrit qu'aucun rôle « régie » n'existait dans les permissions. C'était faux : ce rôle existe dans les profils (lecture seule sur les cultes).

### Tour 7 (13/09/2026)

- **Sono** : (b) le Sono compte comme régie, comme le PPT.
- **Qui voit le lien Canva** : (a) tout membre connecté.
- **Qui d'autre peut l'ajouter** : (b) ceux qui peuvent modifier la setlist ; (c) les admins.
- **PDF en couleurs par section** : (c) un chant et la setlist complète.
- **Ajouts de Timothée** : « La fonctionnalité nuances c'est top : possibilité de faire un nuancier de couleur ? Pour que ce soit plus visuel en mode louange et qu'on voie en un coup d'œil MZ ou F ou Crescendo. Gamme tonalité : possibilité d'avoir, en plus de la gamme originale, la gamme recommandée qui correspondrait à la gamme la plus chantée à Grace Church (ex. : Je reviens au cœur, gamme originale Eb mais on ne chante qu'en D). Cela permettrait d'avoir un bon affichage du capo pour la GA. »

### Tour 8 (13/09/2026)

- **Nuancier** : (c) une couleur en intensité sur 3 niveaux, flèches pour crescendo et decrescendo, badges plus grands en mode louange ; indications neutres avec icône.
- **Qui fixe la tonalité recommandée** : « BC je pense » (calcul à partir des setlists, et validation ou correction par Timothée). Point à préciser.
- **Tonalité par défaut** : (a) la recommandée, originale à côté ; oui, une nouvelle setlist démarre dans la recommandée.
- **Capo** : « Le capo c'est pour les guitaristes » ; (b) aussi sur la page du chant et dans la setlist.
- **Ordre** : nuancier avec le mode louange (2), tonalité recommandée avec la setlist (4).

### Tour 9 (13/09/2026)

- **Tonalité recommandée** : (b) calculée une fois, validée, puis figée dans le chant.
- **Reformulation d'ensemble** : « Oui. » Statut passé à « confirmé ».
- **Ajout de Timothée** : « La bande verticale avec les lettres pour naviguer dans la liste des chants fonctionne mal, il faudrait qu'on puisse glisser notre doigt dessus et que ça bouge, pas seulement appuyer. »

### Réalisation du chantier Régie (13/09/2026)

- **Déroulé** : sommaire latéral dans la vue partitions, sur ordinateur.
- **Bouton de copie** : ordre joué, reprises comprises, ligne vide entre les sections.
- **Emplacement du bouton** : vue partitions de la setlist seulement.
- **Liens acceptés** : tout lien https (Canva, Google Slides, PowerPoint en ligne…).

### Réalisation du chantier Mode louange (13/09/2026)

- **Tonalité reprise** : celle choisie sur la page du chant (le capo viendra avec le chantier 4).
- **Portée** : retenue pour ce chant dans cette setlist, sur cet appareil, avec un repère et un retour à la tonalité de la setlist.
- **Taille du texte** : une seule taille partout, page du chant et mode louange.
- **Reprises en vue structure** : « ×2 » si les deux passages ont les mêmes nuances, sinon une ligne chacun.
- **Police** : changée maintenant, sur captures, pas avec le nouveau look.
- **Police choisie** : **Atkinson Hyperlegible Next** (paroles et accords, FR ; le 中文 garde Source Han ; PDF inchangé), préférée à Source Sans 3 et à Inter partout.
- **Deux polices pour le français et le chinois** (demande de Timothée) : caractères chinois en **Source Han Sans Medium** (au lieu de Light), pinyin en **Andika** (tous les tons vérifiés), choisis sur captures.
- **Taille par défaut** des paroles et accords, vue sur captures : **+20 % sur grand écran (tablette, ordinateur), +10 % sur téléphone** ; pinyin agrandi de 0,6 à 0,7 × la taille de base (capture à valider).

### Réalisation du chantier Setlist (14/09/2026)

- **Enregistrement** : automatique partout ; à la création, brouillon automatique et un bouton « Publier ».
- **Historique, regroupement** : une entrée par passage (même personne, moins de 15 min d'écart).
- **Historique, détail** : une phrase par sorte de réglage d'un chant ; ajouts, retraits, ordre, tonalité et infos en détail.
- **Historique, emplacement** : ligne sous le titre de la setlist, qui ouvre une feuille (dernière, 5 dernières, toutes).
- **Tonalité recommandée** : la liste des 32 chants, avec une proposition pour chacun (`docs/tonalites-recommandees.md`).
- **Capo** : « On ne met pas de capo conseillé pour le moment » ; stand-by, Timothée demande des informations supplémentaires. **Retiré le 17/09/2026** : « on retire l'idée du capo conseillé » — le capo reste celui du mode louange, et les fiches guitare de l'harmonie le reprennent.

### Demandes de l'équipe, conversation avec Christelle (14/09/2026)

Positions exprimées par Timothée dans la conversation, **à confirmer** avant
d'être considérées comme décidées :

- Structure « coup d'œil » : « je comptais changer ça aussi, j'aime pas
  comment c'est présenté » ; « pour les batteurs je vais leur faire un truc
  spécial » ; « quand je commence à avoir des rendus en local je te
  montrerai ».
- Rappels : « faudrait faire des notifs spécifiques pour chaque service, qui
  envoie un message différent ».
- Petit déjeuner : Google Sheet « pour commencer » (choix de Christelle),
  plutôt qu'un formulaire sur le site.
- Pôle événement : « j'avais pensé à faire tous les plannings directement via
  l'app GCC » ; « si c'est pour des personnes de l'église c'est mieux qu'ils
  soient inscrits ».
- Brainstorming du soir, Timothée : « Et oui la nature de l'app va changer,
  ça va regrouper tout ce qui est en lien avec notre église, tout sur
  l'app. » Consigné dans « Déjà décidé » et dans l'historique des changements
  d'avis.
- Sondage de Christelle : Jo et Eva (pianistes) veulent aussi la structure
  « coup d'œil » ; Éloïse (guitariste) sans avis ; Esther (pianiste) sans
  réponse.

### Entretien du 14/09/2026 (soir), 8 tours

Chaque tour : quatre questions, le pari de Claude en première option.

- **Tour 1 (pivot)** : comptes pour toute l'assemblée ; sans compte, chants et
  calendrier ; inscription aux évènements avec compte + invités, **et** « donner
  la possibilité à la personne qui s'occupe des inscriptions de choisir si les
  personnes sans compte peuvent s'inscrire ou non » ; nom « GCC » par sections.
- **Tour 2 (évènements)** : vrai module dans l'app ; rôle « événement » +
  admins ; fiche complète ; annuels dans le même calendrier, type « église ».
- **Tour 3 (pôles)** : tâches par pôle, module à part après les évènements ;
  rappel d'échéance + chaîne ; plannings à terme dans l'app, Sheets en
  attendant ; ~~QR code vers le calendrier fourni par l'app~~ (écarté le 18/09/2026 : Timothée crée son QR lui-même).
- **Tour 4 (coup d'œil, maquettes)** : bandeau + sections uniques, préféré à
  « bandeau seul » et à « ordre joué, reprises repliées ».
- **Tour 5 (détails)** : réglage par appareil activé par défaut ; abréviations
  françaises partout ; « Dp c'est dernière phrase, à définir par la présidence
  (la personne qui crée la setlist) ; Pm = pont musical » — question de
  Timothée : comment afficher accords et paroles du Dp ? ; batteurs = coup
  d'œil sans paroles ni accords.
- **Tour 6** : Dp comme étape « Dernière phrase » dérivée d'une section
  (accords compris, partout) : oui ; PDF compact avec le chantier PDF ; Sainte
  cène = service à part entière ; petit déj = accueil + Mes services + rappels.
- **Tour 7** : rappels : « plusieurs notifications le même jour, est-ce que ça
  fait pas un peu trop intrusif ? » → une seule regroupée ; liste admin des
  noms sans compte ; « Prépa. Table du Seigneur c'est les personnes qui
  doivent mettre les tables pour le déjeuner à l'église » ; la « demande via
  GCC » = export PDF avec les sections en couleur. Ajout : « plus tard
  l'inscription pour le petit déj se fera sur l'app directement aussi ».
- **Tour 8** : une seule notification qui liste tout, avec les rôles, J-7 /
  J-3 / J-1 ; pôles DA, Média, Orga, Louange, Événement ; mode louange garde
  l'ordre joué ; ordre des chantiers : planning → président → coup d'œil →
  look → PDF → évènements → tâches → 中文.
- **Suite** : « la réussite c'est quand moi j'aurai tout validé » ; crainte de
  fonctionnalités redondantes ou en conflit → relecture adversariale par un
  relecteur à contexte vierge, 20 constats consignés dans
  `../feuille-de-route.md` § 7 ; deux affirmations de ce document corrigées
  (ligne « ORDRE » existante ; liste admin existante). Règles de travail :
  go par lot, test en local ; coup d'œil codé directement et montré à
  Christelle par Timothée.

### Demande de Christelle du 14/09/2026 (18:37) : la scène avant Noël

- Transmise par Timothée après les lots codés du soir. Christelle, après
  discussion avec Alice (qui gère les entraînements et l'ordre de passage
  de Noël) : planifier les entraînements sur scène dans l'app, deux volets
  comme Campus (entraînements, passage le jour J), sans Google Sheet.
  Consignée dans « Fonctionnalités voulues » et `../feuille-de-route.md`
  § 3.K (lot 3 bis proposé, avant le look). Rien n'est tranché ni codé :
  Timothée choisit la position et répond aux paris, puis donne le go.
- Suite le même soir : sept paris acceptés, puis entretien « grill » en cinq
  tours (maquette jetable des deux vues regardée par Timothée). Tranché :
  onglet « Noël » activable par Alice, entraînements **le dimanche seulement**
  d'octobre au 20 décembre, jour J le 24 décembre sans réservation, créneaux
  17:00–18:00 par défaut, listes Quoi / Qui, « Programme Noël » à la main,
  rappels fondus dans ceux des services, alerte des deux auteurs en cas de
  chevauchement. Spec `../spec-programme-scene.md`. **Go donné puis lot codé
  dans la nuit du 14 au 15/09/2026**, à valider en local ; règles Firestore
  à publier, pôle Événement à donner à Alice.
- 15/09/2026, test local : « c'est pas bon » → onglet unique nommé comme le
  programme affiché, gestion en haut de la même page ; puis « l'onglet qui se
  crée soit dans l'onglet évènement et non dans le planning » → la **section
  « Évènements »** de l'app GCC est créée dès maintenant (barre principale,
  menu mobile, `/evenements`) avec ce seul onglet ; le lot 6 la remplira.

### Demande de Timothée du 14/09/2026 (soir) : version perso d'un chant dans la setlist

- « Est-ce que ce serait possible dans la setlist, qu'on modifie à notre
  guise seulement pour l'utilisateur qui a choisi de changer ce qui est
  affiché, par exemple C R P avec les accords et les paroles, sans que ça
  modifie la structure que la présidence a choisie. » Puis : « Pose-moi des
  questions pour être sûr d'avoir compris ce que je veux. »
- **Tour 1** : structure seulement, ou aussi accords et paroles ? → « choisir
  quelles sections voir et dans quel ordre, et aussi retoucher les accords et
  les paroles pour soi seul ou bien les partager avec les autres ».
- **Tour 2** : partager = remplacer la version commune (Adapter), ou une
  version à mon nom que les autres voient et choisissent ? → « la deuxième ».
- **Tour 3** : pour ce chant partout, ou dans cette setlist seulement ? →
  « seulement dans cette setlist ».
- **Tour 4** : restitution (résultat, partage, portée, pour qui, réussite,
  hypothèses par compte / mode louange / PDF, hors périmètre) → « go », lu
  comme un go pour la spec. Consignée dans « Déjà décidé », « Fonctionnalités
  voulues », `../feuille-de-route.md` § 3.L (lot 3 ter proposé) et
  `../spec-version-perso.md`. Rien n'est codé.
- **Tour 5** (trois points soumis) : position → « 3 ter, avant le look » ;
  hypothèse 3 → « retoucher une ligne d'une section répétée **ne change
  pas** toutes ses répétitions dans ma version » (donc copie d'occurrence
  dès V1, comme Adapter) ; libellés → acceptés. Go pour le code pas encore
  donné.
- **Tour 6** : « Je me suis trompé pour l'hypothèse 3, c'était bien comment
  tu avais fait tout à l'heure » → hypothèse 3 d'origine confirmée : en V1,
  une retouche touche toutes les répétitions de la section ; la copie
  d'occurrence est remise à plus tard si c'est gênant.
- **Go** (« Je vois pas la fonctionnalité sur le site en local » puis « go »)
  → V1, V2 et V3 codées le 15/09/2026, test d'abord, trois appareils, un
  chant FR et un chant ZH ; rien de commité ; à valider en local.
- **Après livraison** : « La copie des paroles doit être possible seulement
  si on suit la setlist de la présidence » → bouton « Copier les paroles »
  masqué sur ma version, ma structure ou la version d'un autre.

### Lot 6 Évènements, entretien du 15/09/2026

- Après la section Évènements du lot 3 bis, Timothée demande de coder « tout
  ce qui est en rapport avec les évènements » ; lu comme le lot 6, confirmé.
  Deux tours, 19 questions, toutes les recommandations acceptées (détail :
  `../feuille-de-route.md` § 3.M, spec `../spec-evenements.md`). Points
  saillants : calendrier public sans noms, inscription avec invités, sans
  compte au choix de l'organisateur, fusion des annonces avec migration, QR
  code, rappel la veille, droit d'annonces conservé comme droit de création
  par section. **Go donné puis codé le 15/09/2026** (quatre tranches, 36
  tests × 3 appareils), à valider en local ; règles à publier, migration des
  annonces à lancer depuis l'administration.

### Lot 4 Nouveau look, planche du 15/09/2026

- Timothée demande « fais le lot 4 » et « propose-moi des designs pour que je
  valide ». Rien n'est codé : une planche de trois directions est publiée
  (https://claude.ai/artifact/3AXs4eYYCedEAYa8bgW8zL) et la spec courte
  `../spec-look.md` liste sept décisions à prendre (direction A Réglages /
  B Musique / C Crème relevée, accent des actions, police, onglets du bas et
  menu par sections, navigation sans compte, grand titre, index A–Z).
  Proposé : A, accent encre, onglets Louange · Planning · Évènements · Moi.
  **Réponse le soir même** : A avec les vignettes teintées de B, accent rouge
  du logo, index A–Z en lettre agrandie ; treize questions de détail (Q1–Q13,
  `../spec-look.md`) ajoutées sur la même planche, **toutes tranchées le soir
  même** (propositions acceptées) : ligne « Déjà décidé » du 15/09/2026. Spec
  consolidée, plan `../../tasks/plan.md`. **Go donné le soir même** pour T0 et
  tout le lot 4 ; T0 à T6 codées le 15/09/2026 (`../spec-look.md`,
  « Avancement »), à valider en local. Deux choix de réalisation notés : le
  grand titre défile avec la page (pas de repli animé) ; le menu burger
  disparaît, remplacé par la barre du bas et « Moi » (visiteur : Chants ·
  Évènements + Connexion).
- Index A–Z : le balayage était déjà codé et commité le 14/09 (`b395745`),
  revérifié ; ce qui reste (lettre visible sous le doigt, barre du haut fixe
  pendant le geste, marge de défilement) est proposé en petit lot avant le
  look, sur décision D7.

### Conversation Christelle du 17→18/09/2026 et entretien du 18/09 (5 tours)

- **Cap confirmé** : l'app est l'outil de toute l'église, et les plannings y
  entrent pour de bon. Timothée, 18/09/2026 : « on ouvre maintenant dans l'app »,
  et pour le petit déj « Le faire sur le site » plutôt qu'un Google Sheet de plus.
- **Le Google Sheet ne disparaît pas d'un coup** : import initial, export CSV, et
  une bascule planning par planning (Culte Franco d'abord), parce que le dimanche
  ne casse jamais. Le Sheet devient l'archive, pas la source.
- **L'organigramme devient une donnée de l'app, pas une image** : placer quelqu'un
  dans une team lui donne son pôle. Ce que Christelle appelle « la vue back
  office » pour les profils internes, c'est ça, plus la page Tâches déjà réservée
  aux pôles. La matrice des musiciens n'est pas ressaisie : elle est calculée
  depuis les rôles de service, pour qu'il n'existe jamais deux vérités.
- **Qui a le droit d'écrire est une décision d'admin, pas une déduction** :
  « il faudrait que l'admin puisse choisir qui est autorisé à modifier les
  plannings et lesquels ». Le profil gagne `plannings: string[]`, comme
  `annonces` et `notify`. Les autres membres lisent ; qui n'est pas disponible
  envoie un message, comme aujourd'hui.
- **S'inscrire soi-même reste l'exception** : seul le petit déj, parce que c'est
  du volontariat (compte obligatoire — « faut les forcer un peu à s'inscrire »),
  avec un libellé libre parce que ce sont parfois des familles (« Famille Chung »).
- **L'app garde sa règle d'or sur les notifications** : une seule par personne et
  par jour. Ni la relance des tâches en cours, ni l'appel au petit déj ne créent
  une notification de plus : ils s'ajoutent au rappel du matin.
- **Le téléphone ne se sacrifie pas à la ressemblance avec le tableur** : grille
  complète sur ordinateur et tablette, une carte par dimanche sur téléphone.
- **Écarté** : QR code du site fourni par l'app (Timothée le fait lui-même),
  autocomplétion d'adresse (« on abandonne ça »), deux onglets de programme de
  scène en même temps (la scène est unique, le contrôle de chevauchement l'est
  aussi).

### Deux publics, une seule app, et la mise en ligne (20/09/2026)

Timothée, le 20/09/2026 : « je veux faire une super app qui permet aux
responsables de faire tout leur back office dessus (planning, tâches, création
d'évènements et bien plus encore dessus), mais aussi à l'assemblée d'avoir une
application sur laquelle elle peut suivre ce qu'il se passe à l'église, leur
service, la louange, les évènements qu'il va y avoir, s'inscrire à des évènements
et tout. Le tout sur une seule application pour pas qu'on s'éparpille trop et
qu'on utilise trop d'outils différents. »

- **Deux publics** : les **responsables**, qui y font leur back-office, et
  l'**assemblée**, qui y suit la vie de l'église. Toute fonctionnalité se range
  d'un côté ou de l'autre ; la liste du back-office du moment est dans
  `spec-mise-en-ligne.md` (D1).
- **Le back-office n'est pas encore en ligne** : tout le code part sur `main`,
  un interrupteur le coupe sur le site public ; il reste actif en local. Le soir,
  Timothée y range aussi **la grille du planning, même en lecture, et toute la
  section Évènements** (« je le compte comme back office aussi ») : en ligne, le
  planning garde le tableau d'aujourd'hui et la barre du bas a quatre onglets.
- **Une seule mise en ligne** : le look 5C1 « Encre · Relief » est codé d'abord,
  puis tout part d'un coup. Christelle : « comme on s'est tous habitué à certains
  trucs, vaut mieux pas trop changer et perdre les gens ».
- **Les annonces sont retirées** : « jusqu'à présent on l'a jamais utilisée ».
- **Look** : 5C1, avec les retours de Christelle vue par vue, et sa règle « une
  forme ne sert qu'à une information » (tonalité en rectangle arrondi, structure
  en pastille ronde) : `spec-look.md`, § 20/09/2026.
- **Boutons pleins** (tranché le soir, sur planche) : **en encre**, sauf quand
  l'écran appartient à un culte ou à une section, où le bouton en prend la
  couleur (« Mode louange » d'une setlist). Le rouge du logo quitte les boutons :
  Christelle y voyait un « bouton urgence ».
- **Pas de mode louange sur un chant seul** : il n'existe que dans une setlist.
  La planche du 19/09 l'avait inventé sur la page du chant ; Timothée l'a relevé,
  il n'est pas ajouté.

### Back-Office, grands écrans et petit déj (03/10/2026)

Timothée veut **toute la partie back-office dans une partie à elle** — le « Back-Office » — avec un
tableau de bord personnalisable (widgets), un calendrier pour « avoir une vue globale de ce qui se
passe et de ce qu'il y a à faire », et les chants les plus joués ; et un site qui, sur ordinateur et
tablette, **prend toute la place** au lieu d'une colonne étroite. Il choisit sur pièce : **planche des
designs avant tout code** (`feuille-de-route.md` § 3.U).

- Les deux publics de la vision du 20/09 prennent forme : l'assemblée dans l'« App », les responsables
  basculent dans le « Back-Office » (sélecteur d'espace), qui absorbe aussi la page Admin.
- Les statistiques des chants restent aux admins.
- Sur grand écran, on travaille en deux volets : liste à gauche, partition ou partitions à droite.
- Le mode louange seul passe en 2 colonnes ; un 简谱 garde sa page.
- Une seule barre latérale, réductible sur ordinateur et toujours réduite sur tablette en paysage
  (04/10/2026) ; téléphone et tablette en portrait suivent le même modèle, la tablette en plus grand.
- Décisions de la réunion de l'équipe : les évènements restent sur leur Sheet jusqu'en décembre 2026
  (l'app le lit), puis **se font sur le site à partir de janvier 2027** ; le **planning 2027 se fait
  dans le Back-Office** ; les exports reprennent le modèle du Sheet, logo de l'église compris ; la
  coordination ouvre les réservations de la scène pour une saison.
- Les réunions de pôle et d'équipe gagnent des sujets à aborder (les non traités se reportent sur
  demande) et le lien du compte rendu.
- Sur téléphone et tablette en portrait, la setlist garde ses deux vues, Liste et Partitions, mais
  reliées : toucher un chant ouvre sa partition, « Liste » ramène à la même ligne (04/10/2026).
- Créer une setlist part du planning (« Pour quel service ? » : les prochains services sans setlist,
  préremplis) ; les chants passent avant le formulaire ; chaque chant a ses réglages dans un volet à
  lui (à droite en grand, en feuille sur téléphone et tablette) ; on choisit les chants à fusionner ;
  les données de jeu (« joué le … ») restent hors de l'éditeur, comme les statistiques restent aux
  admins (04/10/2026).
- Les exports des plannings remplacent le CSV et l'ancien PDF : PDF et .xlsx au modèle de chaque onglet du
  Sheet, en-tête de l'église et logo partout, nom chinois en Ma Shan Zheng, heures « 13:00 » (04/10/2026).
- **Toutes les pages du site** prennent toute la largeur sur ordinateur et sur iPad en paysage, pas seulement
  Chants, Setlist et le Back-Office (04/10/2026) ; l'accueil d'un membre a ses pistes sur la planche.
- **Le chantier sera en ligne avant le 1er décembre 2026** (04/10/2026). Toutes les specs se codent, en
  parallèle ; une question sans réponse prend la recommandation de sa spec ; les prototypes Figma viennent
  après le code, capturés sur le site. Rien ne part sur `main` sans que Timothée le demande.
- **Accueil d'un membre = piste A** sur tous les appareils : « Ce dimanche » et « Pour moi » côte à côte en
  grand, « Pour moi » en une carte sur téléphone (05/10/2026). **Le téléphone est dessiné pour chaque page** et
  l'organigramme ne dépasse jamais la hauteur de l'écran : il défile de gauche à droite (05/10/2026). Planche
  version 17 validée : le design du chantier est fini, place au code (05/10/2026).

### Le rôle du Back-Office (23/10/2026)

Timothée n'aime pas le tableau de bord : « j'ai l'impression que les données qu'on met servent à rien ». Une
planche (https://claude.ai/artifact/6SUhvx1m9gfUrYK1m6D39d) montre pourquoi : onze widgets de même poids, des
listes brutes, rien qui dise quoi faire. La cause est plus haut : le Back-Office n'avait pas de mission. Sa
vision : « C'est tout le travail qu'on fait en amont d'un événement, voir si tout se passe bien, faire toutes les
tâches que les autres ne voient pas (réunions, planning, événements et tout). Ça doit être un espace pour aider
les gens qui ont accès au backoffice à faire au mieux les tâches qu'ils ont à faire. » Il servira à une dizaine de
responsables, plusieurs fois par semaine, sur les quatre dispositions, dans une église de 150 à 200 personnes.
Entretien (*grilling*) en quatre tours, les questions restantes tranchées sur les recommandations à sa demande.

**Définition** : *les coulisses de GCC — tout ce qui se prépare avant un culte ou un évènement, pour que les
responsables sachent ce qui est prêt, ce qui manque et qui relancer, et fassent leur part au mieux.*

- **Ce qu'on prépare** : le **Culte Franco** et les **évènements publics** (sorties, repas, Pâques, Noël…). Le
  Culte 中文 et l'EDD ne sont pas préparés dans le Back-Office (leurs grilles de planning et leurs setlists restent
  comme aujourd'hui). Réunions et répétitions sont des outils, pas des évènements.
- **Une fiche de préparation par évènement**, de l'avant au jour J ; un **bilan après** seulement pour le Culte
  Franco, facultatif.
- **Modèles par type d'évènement** : l'app coche seule ce qu'elle peut vérifier (setlist publiée, postes remplis,
  présentation prête…), le reste se coche à la main ; modèles modifiés par les admins, « Garder pour la prochaine
  fois » depuis une fiche.
- **Une partie par équipe** dans chaque fiche (Louange, Médias, Orga, DA…) : les membres de l'équipe modifient la
  leur, les admins tout, les autres responsables lisent tout. Chaque ligne non faite dit **qui en est chargé**.
- **Un référent par culte qui ne prépare pas** : il surveille et relance, en privé sur **WeChat** (pas de
  WhatsApp) ; personne fixe désignée par les admins, sinon tout responsable peut relancer. « Copier le rappel »
  prépare le message dans la langue de la personne ; « Copier tous les rappels ».
- **Aucune notification** du Back-Office. Les rappels de l'App pour ceux qui servent restent, comme « Notifier »
  dans la partie Communication (prévenir l'église).
- **Communication** dans la fiche : un plan d'échéances tiré du modèle ; la fiche du culte reçoit les annonces à
  faire ce dimanche-là.
- **Le Back-Office fait foi** pour ce qui est structuré (planning, tâches, inscriptions, déroulés) ; WeChat reste
  pour discuter.
- **Pas de suivi pastoral** ; une seule donnée nouvelle sur les personnes : le **nombre de services par trimestre
  et par équipe**. Chaque équipe a un **nombre par défaut** ; on ne signale que **les trimestres où l'on veut faire
  moins**, avec une raison si l'on veut (facultative ; précisions de Timothée, 23/10/2026). Le planning montre « prévu 4 sur 3 » et propose
  d'abord ceux qui sont en dessous ; placer quelqu'un au-delà **ne bloque rien**, c'est seulement signalé à l'œil.
- **Tâches** rattachées à une équipe, et à un évènement si besoin. **Réunions d'équipe** ouvertes sur un état des
  lieux tout fait (prochains évènements de l'équipe, ce qui manque, tâches en retard, souhaits et planning).
- **Jour J** : la fiche complète pour les responsables ; dans l'App, ceux qui servent voient le déroulé et leur rôle.
- **Menu** (8) : Accueil · Évènements (fiches, modèles) · Planning · Tâches · Équipes (réunions comprises) ·
  Calendrier · Messages · Statistiques. **Accueil fixe**, le même pour tous : prochains évènements (Culte Franco en
  tête : « 4 sur 6 », ce qui manque, qui, « Copier le rappel »), Pour toi, Tes équipes. Le tableau de bord à
  widgets disparaît ; barre du bas personnalisable, calendrier et statistiques restent.
- **Réussite** : moins d'oublis le dimanche matin ; Noël et Pâques sans tout réinventer ; une charge mieux
  répartie ; des réunions plus courtes.

**Corrigé le même jour, et mis en pause** : « il faut que le culte franco ne soit plus vu comme un événement »
(Timothée). Le culte reste **un planning parmi d'autres** ; pas de fiche de préparation pour lui. Le chantier des fiches
(`spec-coulisses.md`) est en pause ; pour l'instant, **seul le tableau de bord est revu** (`spec-tableau-de-bord-v2.md`),
et le Back-Office garde son rôle : le travail d'organisation que les autres ne voient pas (plannings, évènements,
réunions, tâches).

### Le site devient le pupitre (11/11/2026, demande AP)

Détail : `docs/spec-pupitre-musicien.md`. Décisions de Timothée ce jour-là :
- **But** : que chaque musicien de service joue sur le site et plus sur forScore. Les musiciens n'ont rien contre
  forScore (« ils adorent même ») : on ne force pas, la partition du site doit être meilleure, la sienne, annotée,
  et le suivre d'une setlist à l'autre.
- **« Ma version » et « Adapter » fusionnent** ; la personne choisit si elle partage, et à qui (liste de personnes).
- **Une annotation reste sur le chant** : dans une nouvelle setlist, on retrouve la partition annotée.
- **Export PDF retiré aux musiciens** : « je pense que oui » (à confirmer sur planche : qui le garde).
- **Idées d'harmonie dans le mode louange** : la décision du 17/09/2026 (« jamais en mode louange ») est rouverte.
- **Accords en chiffres** (number system) sur les partitions.
- **Compter l'usage de toutes les fonctionnalités**, pour retirer ensuite celles qui ne servent pas.
- **Toutes les pages** revues pour l'usage, sur toutes les dispositions ; de petites animations.
- Contenu des fiches d'harmonie et des cours, ordre des chantiers avec AO : délégués à Claude.

**Après le rapport d'usage (11/11/2026, soir).** Timothée valide : commencer par les retouches sans dessin et par
une planche pour ses deux exemples ; les partitions prennent la largeur de l'écran (la règle « colonne alignée à
gauche » du 07/11/2026 ne vaut plus pour elles) ; toucher Liste | Partitions fait glisser la vue comme le doigt ; le
mode louange reste sans animation. Détail : `docs/spec-pupitre-musicien.md`, `docs/audit-usage-2026-11-11.md`.

**Après la planche des deux exemples (11/11/2026, nuit).** Timothée retient la piste « Pupitre » : en vue
Partitions, le haut de page se resserre pour que le premier couplet arrive tôt, le sommaire devient un rail de
numéros sur grand écran, la note de la setlist tient en une ligne dans la barre, deux colonnes lues en rangées à
partir d'environ 1 360 px ; la vue Liste reste une colonne d'environ 720 px au même bord gauche ; « Mode Louange »
est un bouton rond au téléphone ; les étiquettes de sections passent en minuscules semi-grasses. Feuille d'une
équipe : ajouter en tête, une ligne par membre qui se déplie, retirer depuis les réglages avec « Remettre », boutons
collés en bas, feuille centrée de 560 px en tablette debout. Détail : `docs/spec-pupitre-musicien.md`.

## Historique des changements d'avis

| Date | Avant | Après |
| --- | --- | --- |
| 18/07/2026 → 13/09/2026 | Accueil à la première connexion supprimé, remplacé par le guide. | L'accueil revient, en plus du guide. |
| 13/09/2026 | Export PDF entièrement gelé. | Export PDF actuel gelé, mais un export « couleurs par section » est voulu. |
| 13/09/2026 | Refonte sans ajouter ni retirer de fonctionnalité. | Ajouts et retraits possibles, validés par Timothée avant d'être faits. |
| 13/09/2026 | Typographie des chants dégelée sur la page chant seulement ; gelée en mode louange pour ne pas décaler les annotations. | Dégelée partout, mode louange compris. Le décalage des annotations existantes est accepté, l'équipe sera prévenue. |
| 13/09/2026 → 14/09/2026 | Outil interne de l'équipe de louange ; hors périmètre : refonte des rôles et permissions, façon de remplir le planning. | L'app devient l'app de l'église entière (évènements, pôles, assemblée) ; rôles, comptes et plannings sont à repenser pour les nouveaux usages — détails non tranchés. |
| 14/09/2026 | Annonces : page à part, poussées par section. | Fusionnées dans le calendrier des évènements (lot 6) ; une annonce sans date = entrée épinglée. |
| 15/09/2026 | Lot 6 après le look et le PDF. | Lot 6 juste après 3 bis, avant 3 ter et le look (Timothée). |
| 14/09/2026 (soir) | Version perso d'un chant : une retouche dans une section répétée ne touche que cette occurrence (copie, comme Adapter). | Retour à l'hypothèse de la spec : en V1, la retouche touche toutes les répétitions ; copie d'occurrence plus tard si gênant. |
| 18/09/2026 | Plannings remplis dans l'app « plus tard », Google Sheets en attendant. | On ouvre maintenant : grille dans l'app, Sheet en archive, bascule planning par planning. |
| 18/09/2026 | Petit déj lu depuis le Google Sheet (lot 1b). | Inscription dans l'app, compte obligatoire, libellé libre ; le Sheet reste lu en repli. |
| 18/09/2026 | Pôles cochés à la main sur chaque profil. | L'organigramme les donne : placer quelqu'un dans une team lui donne son pôle. |
| 14/09/2026 → 20/09/2026 | Annonces fusionnées dans le calendrier des évènements, migration par bouton admin. | Section Annonces retirée, migration jamais lancée : « jusqu'à présent on l'a jamais utilisée » (Timothée). |
| 15/09/2026 → 20/09/2026 | Boutons pleins au rouge du logo. | Boutons pleins en encre ; couleur du culte ou de la section quand l'écran lui appartient. |
| 15/09/2026 → 20/09/2026 | Look : direction A « Réglages » (lot 4), codée. | Direction 5C1 « Encre · Relief », avec les retours de Christelle ; le lot 4 ne part pas en ligne tel quel. |
| 19/09/2026 → 20/09/2026 | Toute la branche part en ligne d'un bloc. | Le back-office reste coupé en ligne par un interrupteur ; le reste part, après 5C1. |
| 14/09/2026 → 20/09/2026 | Vue partitions : « Sections uniques » par défaut (chaque section imprimée une fois, la structure dans le bandeau seul). | **« Ordre joué » par défaut** : les paroles suivent la structure de la présidence, reprises comprises. Vu par Timothée sur son téléphone après la mise en ligne : « le bandeau est là, mais les paroles dessous n'affichent pas les bonnes sections » — rien à l'écran ne disait que le corps était condensé. « Sections uniques » reste un choix du menu « ⋯ », retenu par appareil ; le rôle Batteur ouvre toujours en « Structure seule » ; le PDF compact ne change pas. |
| 17/09/2026 → 01/10/2026 | Harmonie : pas de suggestions sur les fusions. | Chaque chant d'une fusion a ses idées d'harmonie (lecture seule) : « Absence des idées d'harmonies pour les chants fusionnés » (Timothée). Pour l'instant, « Essayer » et « Appliquer » restent réservés aux chants seuls (ils modifient l'élément) : choix à confirmer. |
| 18/09/2026 → 03/10/2026 | Pas de « back office » séparé (lot 14) : la page Tâches est déjà réservée aux pôles ; une section Admin à part. | Une partie **« Back-Office »** à elle, avec tableau de bord, calendrier et statistiques, qui reprend aussi toute la page Admin ; on y entre par un sélecteur d'espace. |
| 18/09/2026 → 03/10/2026 | Petit déj : l'app fait foi, le Sheet est lu en secours. | Les inscriptions sont la seule source ; la grille les affiche ; plus de secours Sheet. |
| 20/09/2026 → 03/10/2026 | Section Évènements coupée en ligne, sans date de bascule. | Le Sheet « Calendrier des événements » fait foi jusqu'en décembre 2026 (le calendrier de l'app le lit) ; évènements sur le site à partir de janvier 2027, sans import. |
| 18/09/2026 → 03/10/2026 | Plannings ouverts dans l'app un par un, le Sheet en archive. | Le planning 2027 se fait entièrement dans le Back-Office (colonnes et horaires de 2026, tous les dimanches posés d'office) ; export au modèle du Sheet. |
| 03/10/2026 → 04/10/2026 | iPad paysage : exactement l'apparence de l'ordinateur, barre latérale dépliée et réductible. | Tablette en paysage : barre latérale toujours réduite (icônes) ; l'ordinateur garde le choix. |
| 03/10/2026 → 23/10/2026 | Tableau de bord du Back-Office personnalisable, à widgets (ajouter, glisser, tailles, réglages). | Back-Office = les coulisses de la préparation des évènements ; accueil fixe, le même pour tous (prochains évènements prêts ou non, Pour toi, Tes équipes) ; plus de widgets. |
| 23/10/2026 (entretien) → 23/10/2026 (soir) | Le Culte Franco a sa fiche de préparation, comme un évènement. | Le culte n'est pas un évènement : c'est un planning parmi d'autres. Fiches en pause, seul le tableau de bord est revu. |
| 26/10/2026 → 07/11/2026 | Mode louange « façon forScore » par les gestes seulement ; l'apparence du site (matériaux, polices) gardée. | Le mode louange ressemble à forScore aussi par l'apparence, partout : barre, menus, page, vues par rôle (`../feuille-de-route.md` § 3.AO). La vue par rôle est **proposée** d'après le planning, jamais imposée ; cajon = vue Batteur ; rôle retenu par compte sur un appareil partagé (`../chantier-forscore/04-role-suggere.md`). |
| 16/09/2026 → 08/11/2026 | Deux dispositions des paroles, un interrupteur « Couleurs par section » (appareil neuf en Couleurs par section). | **Cinq dispositions au choix (08/11/2026) : Classique (ex-Bleu, appareil neuf), Couleurs par section, Repères, Scène (page de la piste B) et Partition (page de la piste A)**, avec miniatures ; spec `../spec-mode-louange-forscore-2.md` ; 3 ou 4 dispositions au choix, partagées par la page du chant, la vue partitions et le mode louange ; appareil neuf en **Bleu** ; le mode louange garde les paroles du site sous la barre forScore (`../feuille-de-route.md` § 3.AO). |
| 14/09/2026 → 07/11/2026 | Interlude et instrumental abrégés « Pm » (pont musical). | Interlude « Int », instrumental « Inst » : « Pm » se lisait comme une sorte de Pont « P » (signalement d'un membre, `../spec-abreviation-interlude.md`). |

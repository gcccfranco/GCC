import { defineConfig, devices } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";

/** Port dédié aux tests : le `next dev` de travail (3000) reste libre. */
export const PORT = Number(process.env.PW_PORT ?? 3100);
// `localhost` et pas `127.0.0.1` : `next dev` bloque ses ressources de
// développement en cross-origin, et la page arrive alors **non hydratée** —
// elle s'affiche mais aucun bouton ne répond.
export const BASE_URL = `http://localhost:${PORT}`;
/** Second serveur, lancé SANS l'interrupteur du back-office (lot 18,
 *  docs/spec-mise-en-ligne.md) : ce que verra le site en ligne. */
export const BASE_URL_COUPE = `http://localhost:${PORT + 1}`;
/** Troisième serveur : le retrait du mode louange en place (`NEXT_PUBLIC_APP_MUSICIENS=1`, spec-app-musiciens, T9),
 *  back-office ouvert. Démarré seulement pour une spec qui importe `BASE_URL_RETRAIT` (comme le serveur coupé). */
export const BASE_URL_RETRAIT = `http://localhost:${PORT + 2}`;
/** Quatrième serveur : la Navigation 2.0 allumée (`NEXT_PUBLIC_NAVIGATION_2=1`, docs/spec-navigation-2.md), back-office
 *  ouvert. Démarré seulement pour une spec qui importe `BASE_URL_NAV2` (specs `navigation-2-*`). */
export const BASE_URL_NAV2 = `http://localhost:${PORT + 3}`;

/** Lot U4 : specs lancées aussi sur `tablette-paysage` et `ordinateur-1440` —
 *  la navigation, le halo qui part du bord de la barre, et le dimanche (setlist,
 *  barre d'outils, sommaire, mode louange). */
const SPECS_GRAND_ECRAN = [
  // Réseau muet (docs/spec-corrections-verification-finale.md).
  /reseau-muet\.spec\.ts/,
  /polices-qui-trainent\.spec\.ts/,
  // Corrections de l'audit, lot 4 (docs/spec-corrections-audit-lot-4.md).
  /audit-lot-4-[a-z-]+\.spec\.ts/,
  // Lot 5 (docs/spec-corrections-audit-lot-5.md).
  /audit-lot-5-[a-z-]+\.spec\.ts/,
  // Lot 6 (docs/spec-corrections-audit-lot-6.md) : app Musiciens et mode louange. `retrait` a son propre serveur.
  /audit-lot6-(partition|enchainement|reglages|hors-ligne|app|crayon|louange)\.spec\.ts/,
  // Lot AY (docs/spec-navigation-2.md) : la Navigation 2.0, aux quatre dispositions et à 1 440 px (critère N1).
  /navigation-2-[a-z-]+\.spec\.ts/,
  // Corrections de l'audit, lot 1 (docs/spec-corrections-audit-lot-1.md) : app Musiciens, éditeur et page de la setlist.
  /corrections-audit-(musiciens|editeur|setlist|suite)\.spec\.ts/,
  // UP-7 : la note « 2ᵉ fois » et le badge « retouché seul » en mode louange.
  /louange-passage-unique\.spec\.ts/,
  // App Musiciens, T2 (docs/spec-app-musiciens.md) : les trois îlots et la barre de points, aux quatre dispositions et à 1 440 px.
  /app-musiciens-ilots\.spec\.ts/,
  // App Musiciens, T3 : panneau Chants épinglé ou en tiroir.
  /app-musiciens-chants\.spec\.ts/,
  // App Musiciens, T4 : panneau Setlists.
  /app-musiciens-setlists\.spec\.ts/,
  // App Musiciens, T5 : Options d'affichage.
  /app-musiciens-options\.spec\.ts/,
  // App Musiciens, T6 : menu du chant, Sections, Rechercher.
  /app-musiciens-sections\.spec\.ts/,
  // App Musiciens, T7 : Métronome et Diapason.
  /app-musiciens-metronome\.spec\.ts/,
  // App Musiciens, T8 : Outils, pages Accords et Harmonie, raccourcis.
  /app-musiciens-outils\.spec\.ts/,
  // App Musiciens, § 8, groupe 1 : transitions (rien ne disparaît d'un chant à l'autre).
  /app-musiciens-transitions\.spec\.ts/,
  // Lot BC, BC-1 (docs/spec-ma-version-gcc-louange.md) : la barre du Crayon avec Accord et Paroles, la feuille d'une ligne au-dessus du lecteur.
  /app-musiciens-retouche\.spec\.ts/,
  // BC-3 : la feuille de partage, du bas à toutes les tailles, au-dessus du lecteur.
  /app-musiciens-partage\.spec\.ts/,
  // BC-6 : ce qui est retiré du site (Crayon dans la barre ou dans « ⋯ », menu « Je lis », partage) et la version du culte, Navigation 2.0.
  /site-version-du-culte\.spec\.ts/,
  // BC-7a : Harmonie quitte les pages chant et setlist du site, reste dans GCC Louange.
  /site-sans-harmonie\.spec\.ts/,
  // Lot AS, T5 (docs/spec-reserver-unique-fetes.md) : la carte de la fête dans Évènements et la fête passée dans « Passés ».
  /evenements-fete\.spec\.ts/,
  // Lot AS, T6 : l'évènement épinglé en grand (une ou plusieurs cartes, rangée qui défile, avec ou sans image).
  /evenements-epingle\.spec\.ts/,
  // Lot « Image de fête », IF-2 (docs/spec-scene-saison.md) : la carte de la fête avec image, au gabarit de l'épinglé avec image.
  /evenements-fete-image\.spec\.ts/,
  // Lot AS, T4 (docs/spec-reserver-unique-fetes.md) : le rail à deux onglets et l'en-tête compact de la page de la fête (h1 « Noël 2026 », halo fondu).
  /fete-en-tete\.spec\.ts/,
  // Salles AR, T2b (docs/spec-salles.md) : la Liste, la bande de jours, le repère d'heure, la journée d'une salle (page ou volet).
  /salles-liste\.spec\.ts/,
  // Salles AR, T2c : la Grille (neuf colonnes, défilement au téléphone), le sélecteur « Liste · Grille » et la vue par appareil.
  /salles-grille\.spec\.ts/,
  // Salles AR, T3a : la feuille « Réserver » (feuille du bas ou panneau à droite), les réservations dans la Liste et la Grille.
  /salles-reserver\.spec\.ts/,
  // Salles AR, T3c : les gestes de la Grille (glisser, appui, Entrée) ouvrent la feuille « Réserver ».
  /salles-gestes\.spec\.ts/,
  // CI-2 (docs/spec-corrections-interface.md) : le parcours du culte au mode louange, de l'ouverture aux menus.
  /louange-parcours-culte\.spec\.ts/,
  // Lot AL, AL-2 (docs/spec-accords-louange.md) : accords touchables en mode louange, panneau au centre de la page, bandes latérales, Crayon, « Ici ».
  /louange-accords\.spec\.ts/,
  // Lot RU, RU-5 (docs/spec-reglages-unifies.md) : le mode louange, bouton « Affichage » (marge), armure dans la barre, rien de la musique sous la marge.
  /louange-reglages\.spec\.ts/,
  // Métronome MT-2 (docs/spec-metronome.md) : le panneau Métronome, fenêtre comme le menu Setlist (popover dès 768 px, feuille du bas au téléphone), et ses réglages.
  /metronome-panneau\.spec\.ts/,
  // Lot RU, RU-4 (docs/spec-reglages-unifies.md) : la setlist, armure et tonalité personnelle, marge « Affichage » (colonne ou feuille), Accords à un toucher.
  /setlist-tonalite-perso\.spec\.ts/,
  // Lot RU, RU-3 (docs/spec-reglages-unifies.md) : la page chant, barre sur une ligne, armure, marge « Affichage » montée (colonne ou feuille) et réglages retenus.
  /page-chant-reglages\.spec\.ts/,
  // Lot RU, RU-2 (docs/spec-reglages-unifies.md) : la marge « Affichage » : colonne de 320 px qui pousse la musique dès la tablette paysage, feuille basse de 60 % en dessous.
  /marge-affichage\.spec\.ts/,
  // Parcours à l'œil du 14/11 (docs/parcours-oeil-2026-11-14.md) : rangée des ronds et note longue, Métronome sans tempo, légende du rappel.
  /louange-trois-defauts\.spec\.ts/,
  // Harmonie H4-2 (docs/spec-harmonie-accords.md) : la colonne « Harmonie de ce chant » dès 1 024 px, la feuille en dessous.
  /harmonie-colonne\.spec\.ts/,
  // JV-5a : le nom de section ouvre le volet Harmonie au bloc du passage (colonne en grand écran, feuille à mi-hauteur sinon).
  /harmonie-volet-section\.spec\.ts/,
  // JV-5b : dans le mode louange, le nom de section ouvre le volet Harmonie par-dessus la page (colonne dès 1 024 px, feuille à mi-hauteur sinon).
  /louange-harmonie\.spec\.ts/,
  // R4 (docs/spec-retouches-2026-11-21.md) : la fenêtre Harmonie du mode louange à côté du texte de la section, déplaçable par son en-tête (≥ 768 px) ; feuille du bas inchangée au téléphone.
  /harmonie-fenetre-placement\.spec\.ts/,
  // JV-5c : étiquettes de section dans le rail du scan 简谱 (page chant, Partitions, mode louange), qui ouvrent le volet Harmonie.
  /harmonie-jianpu\.spec\.ts/,
  // Harmonie H6-1 : la bibliothèque (filtres Ressenti et Usage, liste ordonnée par niveau, fiche ≥ 640 px à l'ordinateur).
  /harmonie-bibliotheque\.spec\.ts/,
  // Harmonie H5-1 : le panneau d'un accord enrichi (chiffre, Écouter, Ensuite) en feuille et en bulle.
  /harmonie-porte1\.spec\.ts/,
  // Corrections de l'audit, lot 2 (docs/spec-corrections-audit-lot-2.md) : fêtes, salles, évènements, calendrier.
  /audit-lot2-[a-z]+\.spec\.ts/,
  // Harmonie H7-1 : la bascule Lettres / Chiffres des accords (dans la marge « Affichage » de la page chant depuis RU-3).
  /notation-accords\.spec\.ts/,
  // Lot Pupitre, PU-2 (docs/spec-entree-musiciens.md) : « Mon prochain service » en tête de l'onglet Setlists (rangées, vignettes, volet de droite en deux volets).
  /pupitre-onglet\.spec\.ts/,
  // Lot Pupitre, PU-3 : « Prêt hors-ligne » dans le bloc (téléphone et tablette debout surtout).
  /pupitre-hors-ligne\.spec\.ts/,
  // Lot Pupitre, PU-6 : « ‹ Toutes mes setlists » dans le menu Setlist du mode louange.
  /louange-toutes-setlists\.spec\.ts/,
  // Lot TC, TC-1 : menu Setlist à deux onglets, liste « Tous les chants » (recherche, index, interrupteur 简谱) et insertion.
  /louange-tous-les-chants\.spec\.ts/,
  // Comptage d'usage, T4 (docs/spec-comptage-usage.md) : l'écran de lecture /back-office/usage (tableau trié) sur les quatre dispositions.
  /usage-lecture\.spec\.ts/,
  // Ma partition, MP-2 (docs/spec-ma-partition.md), depuis BC-6 : le site lit la version du culte (filet « culte ») ; les signes de mes lignes dans GCC Louange.
  /ma-partition-lecture\.spec\.ts/,
  // Ma partition, MP-3 (docs/spec-ma-partition.md), depuis BC-6 : la barre basse du Crayon du site, pour qui règle la setlist, sur les quatre dispositions.
  /ma-partition-crayon\.spec\.ts/,
  // Ma partition, MP-4 (docs/spec-ma-partition.md), depuis BC-6 : la feuille « Partager ma partition » dans GCC Louange (feuille du bas à toutes les tailles).
  /ma-partition-partage\.spec\.ts/,
  // Ma partition, MP-5 (docs/spec-ma-partition.md) : traits accrochés au texte du mode louange, qui suivent le mot quand la page se recompose (quatre dispositions), rubrique « Partition » de « Je joue ».
  /ma-partition-traits\.spec\.ts/,
  // Annotations façon forScore, AN-3a (docs/spec-mode-louange-forscore-2.md) : la barre d'annotation attachée à la place de la barre de titre (deux barres au téléphone) sur les quatre dispositions.
  /annotations-forscore\.spec\.ts/,
  // Notes de marge (docs/spec-ma-partition.md, 21/12/2026) : un trait reste dans la colonne de sa section, sur les quatre dispositions et à 1 440 px.
  /annotations-colonnes\.spec\.ts/,
  // Lot pupitre, T1 (docs/spec-exemples-usage.md) : partitions pleine largeur en volet unique, vue Liste à 720 px, étiquettes de section, 简谱 ; deux volets inchangés.
  /pupitre-partitions\.spec\.ts/,
  // Lot CL, CL-1 (docs/spec-corrections-louange.md) : la vue Partitions, scan 简谱 en une colonne à toutes les largeurs (1 440 compris), calque calé sur l'image (JV-3 retiré).
  /jianpu-deux-volets\.spec\.ts/,
  // Lot CL, CL-1 : « 2 colonnes » ne découpe plus un scan 简谱 du mode louange (une page d'écran entière, 为我而来 en deux pages), un chant en texte garde ses deux colonnes ; captures cl1-*.
  /louange-jianpu-deux-colonnes\.spec\.ts/,
  // Exemples d'usage, T6 (docs/spec-exemples-usage.md) : feuille d'équipe (champ d'ajout en tête, barre collée) sur les quatre dispositions.
  /equipes-feuille\.spec\.ts/,
  // Lot 1 du rapport d'usage, T5 (docs/spec-retouches-usage.md) : textes coupés, cellule Date, barre de la setlist, sur les quatre dispositions.
  /retouches-usage-t5\.spec\.ts/,
  // Lot CL, CL-1 (docs/spec-corrections-louange.md) : un scan 简谱 entier sur une page d'écran (plus de tranches), tête de feuille, repères, pastille, sur les quatre dispositions.
  /louange-jianpu-tranches\.spec\.ts/,
  // Lot RP (tranche 2) : la pastille « d'après le planning » du mode louange (centrée sous la barre) sur les quatre dispositions.
  /louange-role-planning\.spec\.ts/,
  // Lot FS-E : la demi-page du mode louange (filet et poignée, coupe entre deux blocs) sur les quatre dispositions.
  /louange-demi-page\.spec\.ts/,
  // Lot FS-D : la feuille de route du batteur (lignes à la hauteur de l'écran) sur les quatre dispositions.
  /louange-feuille-route\.spec\.ts/,
  // Lot DP (docs/spec-mode-louange-forscore-2.md) : la disposition de la partition, ses menus à miniatures et le mode louange.
  /dispositions-partition\.spec\.ts/,
  // Lot CA, CA-A (docs/spec-mode-louange-forscore-2.md) : la couleur des accords au choix de chacun (page du chant, vue partitions, mode louange) sur les quatre dispositions.
  /couleur-accords\.spec\.ts/,
  // Lot CH (docs/spec-chargement.md) : la forme du membre pendant l'attente de Firebase, sur les quatre dispositions.
  /chargement\.spec\.ts/,
  // Lot CD, T1h (bo-reunions-taches-1) : aucun débordement horizontal des pages du Back-Office, aux largeurs du téléphone.
  /debordement-back-office\.spec\.ts/,
  // Lot CD, services-3 : la page « Pour quel service ? » (carte des entrées plafonnée à 720 px) sur les quatre dispositions.
  /setlist-pour-quel-service\.spec\.ts/,
  // Connexion (docs/spec-corrections-design/eglise.md, eglise-11 et eglise-13) : liens, retour, largeur du formulaire, nom du site.
  /connexion\.spec\.ts/,
  // Lot SF (docs/spec-espace-musiciens.md) : l'entrée « Scène » de la barre latérale et la carte d'À faire.
  /scene-des-fetes\.spec\.ts/,
  // Lot VB-E (docs/spec-video-bienvenue.md) : les extraits de la visite, sur les quatre dispositions.
  /extraits-visite\.spec\.ts/,
  /navigation-grand-ecran\.spec\.ts/,
  /look-navigation\.spec\.ts/,
  /look-halo(-defilement)?\.spec\.ts/,
  /look-louange\.spec\.ts/,
  /edd-sous-equipes\.spec\.ts/,
  // Lot RS, RS-C : la page Équipes › Responsabilités et les fiches (docs/spec-responsabilites.md).
  /responsabilites-ecrans\.spec\.ts/,
  // Lot RS (docs/spec-rappel-structure-louange.md) : le rappel de structure et ses règles de Dp sur les quatre dispositions.
  /rappel-dp\.spec\.ts/,
  /rappel-ordre-joue\.spec\.ts/,
  /rappel-indice\.spec\.ts/,
  // Lot CV (docs/spec-mode-louange-forscore-2.md) : la coupure des vers français sur les quatre dispositions.
  /coupure-vers\.spec\.ts/,
  // Lot CV, CV-3 : copie de mesure et rendu au même calcul de coupure, clé de page « v2 », bandeau de composition.
  /louange-coupure\.spec\.ts/,
  /performance-mode\.spec\.ts/,
  /mode-louange-forscore\.spec\.ts/,
  // Lot FS-A (docs/spec-mode-louange-forscore-2.md) : barre de titre, rangée de points, couleur des icônes.
  /louange-barre-titre\.spec\.ts/,
  // Lot FS-B (docs/spec-mode-louange-forscore-2.md) : les menus du mode louange (Setlist, Repères, Outils, Tempo, Options).
  /louange-menus\.spec\.ts/,
  // Lot FS-C (docs/spec-mode-louange-forscore-2.md) : « Je joue », le menu du rôle (ancrage sous l'icône, première ouverture).
  /louange-je-joue\.spec\.ts/,
  /setlist-regie\.spec\.ts/,
  /setlist-partage\.spec\.ts/,
  // Corrections du 30/12/2026, point 4 : le bandeau « modifiée entre-temps », dans l'éditeur en feuilles et en deux colonnes.
  /setlist-deux-personnes\.spec\.ts/,
  /coup-d-oeil\.spec\.ts/,
  /equipes-page\.spec\.ts/,
  // Reprise R2 (docs/orchestration.md § 4) : le garde-fou mesuré des groupes (gris sur gris, marges, voisins, pages courtes).
  /agencement-groupes\.spec\.ts/,
  // Lot DA, DA-2 (docs/spec-dictionnaire-accords.md) : la page /accords (carte + groupes d'accords).
  /accords-page\.spec\.ts/,
  // … DA-3 : le panneau d'un accord touché (bulle sur ordinateur, feuille ailleurs) et la bulle d'aide.
  /accords-toucher-agencement\.spec\.ts/,
  // Lot EM, EM-2 (docs/spec-espace-musiciens.md) : l'espace Musiciens, son sélecteur et ses barres.
  /espace-musiciens\.spec\.ts/,
  // Corrections de l'audit, A6 : captures de la page chant et de la setlist.
  /captures-a6\.spec\.ts/,
  // Chantier 简谱, lot 3 (docs/spec-jianpu-integration.md) : la piste A sur toutes les surfaces.
  /jianpu-integration\.spec\.ts/,
  // Lot JE, JE3 et JE4 (docs/spec-jianpu-entete-statistiques.md) : l'en-tête de la page chant et les deux colonnes sur 简谱.
  /entete-chant-jianpu\.spec\.ts/,
  // Lot 1 du chantier « équipes et groupes » (docs/spec-equipes-sans-poles.md, EQ-D) : l'organigramme sans pôles.
  /equipes-agencement\.spec\.ts/,
  // Lot AO, AO-B (docs/spec-acces-organigramme.md) : les écrans de l'organigramme (Louange en trois sous-équipes, panneau, Personnes).
  /acces-organigramme-ecrans\.spec\.ts/,
  // Lot « chants des fêtes » (docs/spec-chants-fetes.md, CF-C) : la page de la fête, chants et musiques dans l'ordre de passage.
  /chants-fetes-agencement\.spec\.ts/,
  // Lot SP, SP-B (docs/spec-stats-personnes-groupes.md) : « Mes présidences » dans Moi, feuille ou panneau.
  /mes-presidences\.spec\.ts/,
  // Lot SP, SP-C : la rangée du groupe et les présidences de la page Statistiques.
  /statistiques-groupes\.spec\.ts/,
  // Lot U5 (docs/spec-deux-volets.md) : la setlist en deux volets.
  /setlist-deux-volets\.spec\.ts/,
  // … et Chants en deux volets.
  /chants-deux-volets\.spec\.ts/,
  // Lot ST, ST4 (docs/spec-jianpu-entete-statistiques.md) : statistiques du chant, feuille du bas ou panneau à droite.
  /statistiques-chant\.spec\.ts/,
  /statistiques-editeur\.spec\.ts/,
  // Visite de première connexion selon le rôle (docs/spec-visite-par-role.md) : la fenêtre sur les quatre dispositions.
  /visite-par-role\.spec\.ts/,
  // … le mode louange en deux colonnes, et le parcours de T6 (captures, FR et ZH, clair et sombre).
  /mode-louange-colonnes\.spec\.ts/,
  /deux-volets-finitions\.spec\.ts/,
  // Lot U4 bis (docs/spec-pages-en-grand.md, Q16) : toutes les pages en grand.
  /pages-en-grand-.*\.spec\.ts/,
  // Lot IR (docs/spec-idees-regroupees.md) : la feuille « Idées d'harmonie » regroupée, aux quatre dispositions.
  /harmonie-regroupees\.spec\.ts/,
  // Lot AO, AO-B et AO-F (docs/spec-acces-organigramme.md) : Moi (Mes équipes, Ce que tu peux faire), la grille du référent Régie.
  /acces-moi\.spec\.ts/,
  // Lot U6 (spec-back-office.md, Tests) : l'espace Back-Office, B1.
  /back-office-espace\.spec\.ts/,
  // Lot U8 (spec-calendrier.md, Tests) : la page du calendrier, Mois sur la tablette couchée.
  /calendrier\.spec\.ts/,
  /calendrier-deplacer\.spec\.ts/,
  /calendrier-widget\.spec\.ts/,
  // Lot U9 (spec-evenements-2027.md) : ligne d'annonce, pastille et calendrier, agenda public.
  /evenements-2027\.spec\.ts/,
  // B2 : Planning, Équipes, Messages rangés dans le Back-Office (pleine largeur, barre latérale).
  /back-office-admin\.spec\.ts/,
  // B4 : le tableau de bord (grille de 4 en paysage et à 1 440 px).
  /tableau-de-bord\.spec\.ts/,
  // Piste A, BO-B (docs/spec-back-office-piste-a.md, BO6) : l'écran « À faire » et sa colonne de droite.
  /a-faire\.spec\.ts/,
  // Lot U5 bis (docs/spec-editeur-setlist.md) : l'éditeur de setlist en deux colonnes.
  /setlist-editeur-piste2\.spec\.ts/,
  // … et sa bibliothèque (T5 : « + » entre deux éléments sur ordinateur, pas sur tablette couchée).
  /setlist-bibliotheque\.spec\.ts/,
  // … et le choix des chants à fusionner, dans le volet de droite.
  /setlist-fusionner\.spec\.ts/,
  // Lot U7 (spec-statistiques.md, Tests) : la page Statistiques et son entrée du menu.
  /statistiques\.spec\.ts/,
  // Retours du 06/10/2026 : barre réduite, aucune bande vide entre la barre et la page.
  /agencement-barre-reduite\.spec\.ts/,
  // Scène Pâques · Noël (docs/spec-scene-paques-noel.md) : onglets de fête, une semaine à la fois.
  /scene-paques-noel\.spec\.ts/,
  // Lot AQ, SQ-B (docs/spec-scene-qui-autre-moment.md) : « Réserver un autre moment » (bouton du volet, feuille) et ses captures sur quatre dispositions.
  /scene-autre-moment\.spec\.ts/,
  // … et fermer les réservations avant la date de fin (docs/spec-fermer-reservations.md, FR-A) : la vue Saison.
  /fermer-reservations\.spec\.ts/,
  // Agencement v18 (docs/spec-agencement-v18.md) : chaque tranche, F1 comprise, sur les cinq projets.
  /agencement-v18-.*\.spec\.ts/,
  // Lot 3 du chantier « équipes et groupes » (docs/spec-planning-gestes.md, PG-Z) : les gestes du planning.
  /planning-gestes-agencement\.spec\.ts/,
  // Retouches après v18 (docs/spec-retouches-v18.md), lot R seulement (retouches-v18-ra, -agenda, -ordre,
  // -pilules-stats…) : cinq projets. Les specs des lots E et F (evenements-equipe, ex-evenements-pole ; planning-fidelite) gardent trois appareils.
  /retouches-v18(-.*)?\.spec\.ts/,
  // Chantier 简谱 (docs/spec-jianpu-integration.md), lot 2 : en-tête et bandeau au-dessus des deux colonnes.
  /louange-sections-uniques\.spec\.ts/,
  // Lot 2 du chantier « équipes et groupes » (docs/spec-organigrammes-groupes.md, OG-C) : l'organigramme d'un groupe.
  /organigrammes-groupes-agencement\.spec\.ts/,
  // Barre de la page d'un chant, piste A (docs/spec-barre-chant.md) : la rangée sur les quatre dispositions et 1 440 px.
  /barre-chant\.spec\.ts/,
  // Tranche B4b de docs/spec-corrections-audit.md : la règle de largeur (colonne de 960 px, pleine largeur des grilles).
  /largeurs-b4\.spec\.ts/,
  // Métronome MT-1 (docs/spec-metronome.md) : la bande des temps, sur les quatre dispositions et 1 440 px.
  /metronome-bande\.spec\.ts/,
];

// Lot AO : les tests sans page importent src/lib/access.ts, dont le mode par défaut suit
// `NEXT_PUBLIC_BACK_OFFICE`. Le lanceur ne la voit jamais (une session cloud l'exporte, un Mac
// non) : chaque test passe le mode lui-même, les serveurs reçoivent la leur plus bas.
delete process.env.NEXT_PUBLIC_BACK_OFFICE;
delete process.env.NEXT_PUBLIC_APP_MUSICIENS; // T9 : seul le troisième serveur le reçoit
delete process.env.NEXT_PUBLIC_NAVIGATION_2; // AY : seul le quatrième serveur le reçoit

/** Le second serveur (back-office coupé) ne démarre que si la commande vise une spec qui s'en sert
 *  (celles qui importent `BASE_URL_COUPE`), ou si elle ne nomme aucun fichier (suite complète,
 *  `--last-failed`, filtre par mot) : un démarrage de `next dev` de moins par passe (Timothée, 21/11/2026).
 *  `PW_COUPE=1` le force, `PW_COUPE=0` l'interdit. Même règle pour le troisième (`BASE_URL_RETRAIT`, `PW_RETRAIT`) et le
 *  quatrième (`BASE_URL_NAV2`, `PW_NAV2`). */
function besoinServeur(marque: string, force: string | undefined): boolean {
  if (force) return force === "1";
  const i = process.argv.indexOf("test");
  if (i < 0) return true;
  const avecValeur = new Set(["--project", "--grep", "-g", "--grep-invert", "--workers", "-j", "--reporter",
    "--shard", "--max-failures", "-x", "--config", "-c", "--timeout", "--repeat-each", "--retries", "--output", "--trace"]);
  const fichiers: string[] = [];
  for (let k = i + 1; k < process.argv.length; k++) {
    const a = process.argv[k];
    if (a.startsWith("-")) { if (!a.includes("=") && avecValeur.has(a)) k++; continue; }
    fichiers.push(a);
  }
  if (!fichiers.length) return true;
  if (!fichiers.every((f) => /\.spec\.ts(:\d+)*$/.test(f))) return true;
  const avecMarque = new Set(readdirSync("tests").filter((f) => f.endsWith(".spec.ts")
    && readFileSync(`tests/${f}`, "utf8").includes(marque)));
  return fichiers.some((f) => avecMarque.has(f.replace(/(:\d+)+$/, "").split("/").pop()!));
}

const serveurCoupe = {
  // Interrupteur coupé. Next 16 verrouille `.next/dev` : un second `next dev`
  // dans le même dossier a besoin de son propre dossier de build.
  command: `npm run dev -- -p ${PORT + 1}`,
  url: BASE_URL_COUPE,
  reuseExistingServer: true,
  timeout: 180_000,
  stdout: "ignore",
  stderr: "pipe",
  env: { NEXT_PUBLIC_BACK_OFFICE: "0", NEXT_DIST_DIR: ".next-coupe" },
} as const;

const serveurRetrait = {
  command: `npm run dev -- -p ${PORT + 2}`,
  url: BASE_URL_RETRAIT,
  reuseExistingServer: true,
  timeout: 180_000,
  stdout: "ignore",
  stderr: "pipe",
  env: { NEXT_PUBLIC_BACK_OFFICE: "1", NEXT_PUBLIC_APP_MUSICIENS: "1", NEXT_DIST_DIR: ".next-retrait" },
} as const;

const serveurNav2 = {
  command: `npm run dev -- -p ${PORT + 3}`,
  url: BASE_URL_NAV2,
  reuseExistingServer: true,
  timeout: 180_000,
  stdout: "ignore",
  stderr: "pipe",
  env: { NEXT_PUBLIC_BACK_OFFICE: "1", NEXT_PUBLIC_NAVIGATION_2: "1", NEXT_DIST_DIR: ".next-nav2" },
} as const;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // 3 en local : les profils téléphone et tablette émulent des écrans haute
  // densité (×2,6, ×2), plus coûteux ; au-delà, `next dev` sature et des tests
  // échouent au hasard (constaté le 14/09/2026 avec 5).
  workers: process.env.CI ? 1 : 3,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    // Sans locale (LANG vide, conteneur cloud), Chromium ne sait pas écrire un
    // nom de fichier non ASCII et enregistre « download » : « EDD_中班_….csv »,
    // « Prépa._Table_….csv » perdaient leur nom dans les tests d'export (11/10/2026).
    launchOptions: { env: { ...process.env, LANG: process.env.LANG || "C.UTF-8" } },
  },
  // Trois appareils, toujours (consigne de Timothée du 14/09/2026, CLAUDE.md),
  // tous sous Chromium (émulation de taille et de toucher ; WebKit écarté).
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"] } },
    { name: "telephone", use: { ...devices["Pixel 7"] } },
    { name: "tablette", use: { ...devices["iPad (gen 7)"], defaultBrowserType: "chromium" } },
    // ── Lot U4 (docs/spec-navigation-grand-ecran.md, Q16) ──────────────────────
    // La tablette couchée (barre latérale réduite) et la lecture à 1 440 px, que
    // les trois appareils ne montrent pas. Limités à la navigation et aux specs du
    // dimanche : toute la suite sur cinq projets coûterait deux tiers de temps en plus.
    { name: "tablette-paysage", testMatch: SPECS_GRAND_ECRAN, use: { ...devices["iPad (gen 7) landscape"], defaultBrowserType: "chromium" } },
    { name: "ordinateur-1440", testMatch: SPECS_GRAND_ECRAN, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: `npm run dev -- -p ${PORT}`,
      url: BASE_URL,
      reuseExistingServer: true,
      // `next dev` compile la page à la première requête : la partition 简谱
      // charge un scan de 1 à 2 Mo, la compilation initiale est lente.
      timeout: 180_000,
      stdout: "ignore",
      stderr: "pipe",
      // La suite existante teste le back-office : interrupteur ouvert, quoi que dise `.env.local`.
      env: { NEXT_PUBLIC_BACK_OFFICE: "1" },
    },
    ...(besoinServeur("BASE_URL_COUPE", process.env.PW_COUPE) ? [serveurCoupe] : []),
    ...(besoinServeur("BASE_URL_RETRAIT", process.env.PW_RETRAIT) ? [serveurRetrait] : []),
    ...(besoinServeur("BASE_URL_NAV2", process.env.PW_NAV2) ? [serveurNav2] : []),
  ],
});

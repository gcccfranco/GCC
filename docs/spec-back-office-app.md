# Spec : le back-office en app à part, « une porte par équipe » (07/12/2026)

- **Demande** : Timothée, nuit du 06 au 07/12/2026 : planche du back-office « plus pratique pour notre utilisation ».
  Planche : https://claude.ai/artifact/Mkg5GnC5FDk696TuyP3VsD (`docs/planches/planche-back-office.html`), trois
  modèles : A (tableau des dimanches), B (la semaine qui vient), C (une porte par équipe, recommandé).
- **Réponses de Timothée (07/12/2026)** : à « faut-il le repenser entièrement ? », l'avis rendu était non : garder
  l'existant, l'améliorer. Puis, ses mots : « Généralement ils sont sur téléphone/tablette. Go pour la spec et push
  sur la branche sous domaine on va pas coder tout de suite ».
- **Conséquence** : téléphone et tablette d'abord, c'est le cas où la planche recommandait **C** (A seulement si
  l'usage était l'ordinateur). La spec retient donc **C**, construit **sur** l'existant, sans refaire le back-office.
- **Statut** : spec écrite, **pas de go pour coder** (« on va pas coder tout de suite »). Branche `sous-domaines`.
- **Voisins** : `docs/spec-app-musiciens.md` (§ 4.1 : la porte par adresse, `src/proxy.ts`), `docs/spec-back-office.md`
  (U6, l'espace d'aujourd'hui), `docs/spec-planning-grille.md`, `docs/spec-planning-gestes.md`,
  `docs/chantier-forscore/05-inventaire-app-musiciens.md` § 1, § 5, § 8.

## 1. Objectif

Un responsable ouvre l'app du back-office sur son téléphone ou sa tablette et arrive **directement chez lui** :
l'équipe ou le planning qu'il tient (sa « porte »), avec seulement ses colonnes, de quoi échanger deux dimanches d'un
geste et annuler, voir qui sert trop ou pas assez, ses tâches et ses membres. La coordination et les admins gardent
tout (« Toutes les portes » = la grille complète d'aujourd'hui). Rien de ce qui existe n'est perdu : copier-coller,
dupliquer, historique, « Prévenir », autocomplétion, neuf plannings.

**Réussite, vérifiable en local** :
1. Un référent de la louange (profil fictif) ouvre `/back-office` au téléphone (390 px) : il arrive sur la porte
   **Louange**, voit un tableau de cinq colonnes (Présidence, Choristes, Piano, Guitare, Batterie), dimanches en
   lignes groupés par mois, sans défilement horizontal ; une case vide est un cadre pointillé « + » d'au moins 44 px.
2. Il appuie longuement sur « Noé B. » le 20/12 et le lâche sur la case Piano du 27/12 : les deux noms s'échangent,
   « Piano échangé · Annuler » apparaît ; « Annuler » remet les deux cases ; l'historique porte les deux lignes.
3. « Qui sert quand » montre pour chacun ses dimanches sur 12 semaines et le compte.
4. La coordination ouvre « Toutes les portes » et retrouve la grille complète, inchangée.
5. Sur l'adresse de test du back-office (`backoffice.localhost:3000`), `/` ouvre le back-office ; un chemin hors du
   back-office renvoie au site principal.

## 2. Hors champ

- Hébergement, nom de domaine, Cloudflare, migration de la base (chantier sous-domaines, § 8 de l'inventaire).
- Les modèles A et B en tant qu'organisations : A reste ce que voit la coordination (« Toutes les portes ») ; B
  n'est pas construit (« À faire » existe déjà).
- Aucune règle Firestore nouvelle : une porte est une **manière d'afficher**, les droits d'écriture restent ceux
  d'aujourd'hui (`canEditPlanning`, `src/lib/access.ts:521`). Si cela change en cours de route, la modification se
  fait en double (`access.ts` et `firestore.rules`) et Timothée publie les rules à la main.
- L'app Musiciens, les tests Safari, le thème sombre propre au back-office.

## 3. Ce que dit le code (lu le 07/12/2026)

- **Grille** : `src/components/planning/PlanningGrille.tsx:125` ; tableau en `hidden sm:block` (l. 908), une carte par
  dimanche au téléphone en `sm:hidden` (l. 997, `GrilleCarte.tsx:23`). Seuil `sm` (640 px, valeur Tailwind par défaut,
  config non relue).
- **Écriture d'une case** : `ecrireCases` (`src/lib/firebase/planningGrille.ts:37`, PATCH avec `updateMask`),
  appelée en `PlanningGrille.tsx:440` (simple) et `:502` (geste, `ecrireGeste` l. 486).
- **Gestes** : `src/lib/planning/gestes.ts` (`planCopie` l. 42, `planRemplir` l. 72, `lireCollage` l. 93, `planCollage`
  l. 124) ; copier-coller par les évènements `copy`/`paste` (`useSelectionGrille.ts:128-129`) ; bannière « Annuler » du
  dernier geste déjà en place (`BanniereGeste.tsx:8, 27-29`).
- **Historique** : `src/lib/planning/historique.ts` (`ChangementCase` l. 7, `phraseDuChangement` l. 26) ; lecture et
  écriture `src/lib/firebase/planningHistorique.ts` (l. 24, l. 89) ; affichage `GrilleHistorique.tsx:12`.
- **Colonnes** : `src/lib/planning/grilles.ts` (`COLONNES_CULTE` l. 94-108 : presidence, choriste1, choriste2, piano,
  guitare, batterie, sono, ppt, orateur, traduction, sainteCene ; autres grilles l. 122-251). **Aucun lien entre une
  colonne et une équipe.**
- **Équipes** : `src/types/equipe.ts` (`Equipe` l. 48-54, `MembreEquipe` l. 23-39 avec `referent` et `referentSous` ;
  sous-équipes de la louange `SOUS_EQUIPES` l. 9 : presidence, musiciens, choristes) ; `src/lib/firebase/equipes.ts`.
- **Droits** : `canEditPlanning` (`access.ts:521`) via `colonnesRemplies` (`src/lib/acces/organigramme.ts:119`,
  responsabilité `planning:<clé>` l. 116, 254) ; onglets permis `planningsDuBackOffice` (`access.ts:1003`) ;
  équipes `canVoirEquipes` l. 171, `canEditerEquipes` l. 184.
- **Navigation** : `ENTREES_BACK_OFFICE` (`src/lib/navigation.ts:53-60`), barre du bas `ongletsBackOffice` (l. 91-97,
  rendue par `MobileTabBar.tsx:64`) ; accueil `/back-office` = `AFaire` (`src/app/back-office/page.tsx:8`) ; garde
  `EspaceBackOffice.tsx:21-61` ; `/back-office/plus` redirige vers `/back-office`.
- **Adresse** : aucune lecture de l'hôte aujourd'hui (ni `src/proxy.ts` ni `middleware.ts`). `spec-app-musiciens.md`
  § 4.1 prévoit `src/proxy.ts` pour le sous-domaine `musiciens.` ; rien pour le back-office.
- **Tâches** : `src/app/back-office/taches/` ; **salles** : réservations dans `src/app/back-office/evenements/scene/`
  et `reunions/` ; droits `canVoirSalles` l. 267, `canReserverSalle` l. 273.

## 4. Cadrage

### 4.1 Ce qu'est une porte

Une porte, c'est **ce que l'on tient** : une équipe du culte francophone, ou un planning entier.

| Porte | Ce qu'elle montre du planning | Couleur |
|---|---|---|
| Louange 敬拜 | Culte francophone : presidence, choriste1 + choriste2 (fusionnées en « Choristes »), piano, guitare, batterie | `PLANNING_COLORS.culte` |
| Technique 技术 | Culte francophone : sono, ppt | `culte` |
| Parole 讲台 | Culte francophone : orateur, traduction, sainteCene | `culte` |
| Table, EDD, Campus, Intergroupe, Interfranco, Groupe Paix, Fidélité, Bonté | le planning entier | sa couleur gelée |
| Toutes les portes 所有入口 | la grille complète d'aujourd'hui | encre |

- Le rattachement des colonnes se fait par une donnée statique : un champ `porte` sur chaque colonne de
  `COLONNES_CULTE` (`grilles.ts`), lu par une fonction pure `colonnesDeLaPorte(grille, porte)`. Les autres grilles
  n'ont pas de champ : une porte par planning.
- **Qui voit quelle porte** (fonction pure dans `access.ts`, `portesDe(user, profile)`) : une porte est ouverte à qui
  peut remplir au moins une de ses colonnes (`colonnesRemplies`), ou est référent (`referent` ou `referentSous`) de
  l'équipe correspondante. « Toutes les portes » : coordination et admins, comme l'entrée Planning d'aujourd'hui.
- La porte ouverte en dernier est retenue sur l'appareil (`localStorage`, essai/erreur entourés) ; à défaut, la
  première porte de la liste.
- Les pôles sans planning (DA, Média, Orga, Évènement) n'ont pas de porte de planning : leurs tâches restent sous
  « Tâches », couleur encre.

### 4.2 Navigation

- **Téléphone et tablette debout** : en-tête = nom de la porte (point de couleur, nom FR et 中文, flèche) ; un toucher
  ouvre la liste des portes. Barre du bas : **Tours 轮值 · Tâches 任务 · Membres 成员 · Plus 更多** (Plus : Calendrier,
  Évènements, Salles, Messages, Toutes les portes, Revenir à l'app). Le tableau de bord « À faire » reste accessible
  depuis Plus.
- **Tablette couchée** : barre latérale réduite, un rond par porte avec son abréviation dessous (Lou., Tech., Par.,
  Paix, Camp.…), puis les icônes des autres pages ; Tours et « Qui sert quand » côte à côte.
- **Ordinateur** : barre latérale dépliée « Mes portes », puis les pages d'aujourd'hui. Lecture plafonnée à 1 440 px.
- L'accueil (`/back-office`) devient la porte retenue, onglet Tours. « À faire » garde son adresse.

### 4.3 Tours (le tableau de la porte)

- Lignes = dimanches, groupés par mois (séparateurs actuels), colonne des dates figée, badge « Sainte Cène » actuel.
  Colonnes = celles de la porte. Au téléphone, **le tableau remplace les cartes** pour une porte de cinq colonnes au
  plus ; au-delà (planning entier large, « Toutes les portes »), les cartes d'aujourd'hui restent.
- « Choristes » : une case à deux noms empilés ; vide, une seule cible « + 2 choristes » de 44 px au moins ; on choisit
  les deux noms dans la même feuille. Prénoms abrégés en « Prénom N. » au téléphone (comme aujourd'hui).
- Case vide : cadre pointillé « + » ; un toucher ouvre la saisie avec autocomplétion (celle d'aujourd'hui).
- Tout ce qui existe reste : copier-coller, dupliquer, remplir, historique, « Prévenir ».

### 4.4 Glisser pour échanger, et Annuler

- **Geste** : appui long de 350 ms au toucher (pour ne pas voler le défilement), saisie directe à la souris ; la case
  suit le doigt, la case visée s'éclaire ; au lâcher, les deux valeurs s'échangent. Au bord, le tableau défile seul.
- **Ce qu'on échange** (proposition, Q3) : une case quand on prend une case ; tout le dimanche de la porte quand on
  prend la date.
- **Écriture** : une seule écriture par dimanche touché (`ecrireCases`), deux lignes d'historique (« Noé B. échangé
  avec Eli S. (piano) »). Fonction pure `planEchange` dans `gestes.ts`, à côté de `planCollage`.
- **Annuler** : la bannière existante (`BanniereGeste`) porte « Piano échangé · Annuler », 6 secondes ; un nouveau
  geste la remplace.
- **Sans glisser** (clavier, lecteur d'écran, mouvement réduit) : menu de la case « Échanger avec… » puis choix de
  l'autre case. Mouvement réduit : pas de ressort, un fondu de 150 ms.
- Le geste cohabite avec la sélection du copier-coller : appui long = échanger, toucher bref = choisir la case.

### 4.5 Qui sert quand

- Onglet de Tours (contrôle segmenté « Tours · Qui sert quand »). Une ligne par personne de la porte, une colonne
  par dimanche des 12 semaines affichées, un point quand elle sert, le compte à droite ; tri par compte décroissant ;
  « le plus souvent » sous le premier. Lu des mêmes données que la grille, aucune lecture de plus.
- Doublon (la même personne à deux colonnes de la porte le même dimanche) : signalé dans la case par une marque et
  un texte (« aussi au piano »), pas par la couleur seule.

### 4.6 Tâches, Membres, Salles, Évènements

- **Tâches** : celles de l'équipe de la porte (`/back-office/taches/[equipe]`, existant) ; pour une porte de planning
  entier sans équipe de tâches, le lien mène à « Tâches » général.
- **Membres** : la liste de l'équipe (`src/components/equipes/`, existant), référents en tête.
- **Salles et évènements** : les pages d'aujourd'hui, dans Plus. Les évènements communs (Noël, scène) se lisent depuis
  une porte, marqués « vu depuis la coordination » ; seule la coordination les modifie (droits actuels).

### 4.7 L'adresse du back-office

- Même mécanisme que `spec-app-musiciens.md` § 4.1, **dans le même `src/proxy.ts`** (à créer une fois, par la première
  des deux specs codée) : l'hôte `<constante>.` suivi du domaine réécrit `/` vers `/back-office` et renvoie vers le
  site principal tout chemin hors de `/back-office`, des fichiers et de l'API. Valeur de la constante : Q1 (proposé
  `coulisses`). En local : `backoffice.localhost:3000` (Chromium résout `*.localhost`).
- `/back-office` reste ouvert sur le domaine principal (adresse de secours) tant que la bascule n'est pas faite.
- Un manifeste à part (`start_url` et `scope` `/back-office`, nom et icône de Q1). Une adresse nouvelle = une
  connexion de plus et une porte retenue remise à zéro (inventaire § 5) : rien d'autre à reprendre, tout est dans la
  base.
- `BACK_OFFICE` (`src/lib/backOffice.ts`) garde son rôle : tout ce qui est nouveau passe derrière lui.

## 5. Tranches

Chaque tranche : un commit, sa ligne d'Avancement (§ 7) avec la durée des tests, tests écrits d'abord et vus rouges,
trois appareils ; les specs d'agencement dans `SPECS_GRAND_ECRAN` (cinq projets). FR et 中文 pour tout libellé.

| Tranche | Contenu | Fichiers principaux |
|---|---|---|
| **BA1** Portes | champ `porte` des colonnes, `colonnesDeLaPorte`, `portesDe`, porte retenue ; sélecteur de porte dans l'en-tête ; Tours filtré sur la porte (tablette et ordinateur) | `grilles.ts`, `access.ts`, `PlanningGrille.tsx`, `src/app/back-office/layout.tsx`, `page.tsx` |
| **BA2** Tours au téléphone | tableau de la porte au téléphone (≤ 5 colonnes), Choristes fusionnées, cible « + 2 choristes », cases « + » de 44 px | `PlanningGrille.tsx`, `GrilleCarte.tsx` |
| **BA3** Glisser pour échanger | `planEchange`, appui long et souris, « Échanger avec… », bannière Annuler, historique | `gestes.ts`, `useSelectionGrille.ts`, `BanniereGeste.tsx` |
| **BA4** Qui sert quand | onglet, comptes, doublons | nouveau `QuiSertQuand.tsx` |
| **BA5** Navigation | barre du bas Tours · Tâches · Membres · Plus, page Plus, barre latérale « Mes portes », rail réduit avec abréviations | `navigation.ts`, `MobileTabBar.tsx`, `src/components/layout/` |
| **BA6** Adresse | `src/proxy.ts` (ou ajout au proxy de l'app Musiciens), manifeste, nom et icône | `src/proxy.ts`, `src/app/manifest.ts` ou manifeste par porte |

BA1 avant BA2 et BA4 ; BA3 indépendante de BA2 ; BA6 indépendante, et ne part sur `main` qu'avec le sous-domaine
branché. Ordre proposé : BA1, BA2, BA3, BA4, BA5, BA6.

## 6. Tests (Playwright, `tests/back-office-portes.spec.ts` et voisines)

Profils fictifs, noms inventés (aucun de `src/lib/planning/data.ts`), session simulée (`tests/helpers/fakeSession.ts`).
1. Référent louange au téléphone : porte Louange par défaut, cinq colonnes, aucun défilement horizontal
   (`scrollWidth ≤ clientWidth`), cases vides ≥ 44 px.
2. Profil à deux portes : la porte retenue s'ouvre au rechargement ; la liste propose l'autre.
3. Coordination : « Toutes les portes » = colonnes de `COLONNES_CULTE` dans l'ordre d'aujourd'hui.
4. Échange au toucher (appui long) et à la souris : deux cases échangées, une écriture par dimanche, deux lignes
   d'historique ; « Annuler » remet tout ; « Échanger avec… » au clavier.
5. Copier-coller toujours actif sur la grille (non-régression de `spec-planning-gestes`).
6. Qui sert quand : comptes justes sur un jeu de données fixe ; doublon signalé par un texte.
7. Membre sans droit : aucune porte, garde d'aujourd'hui (`EspaceBackOffice`).
8. Adresse : `backoffice.localhost` ouvre le back-office sur `/` ; `/chants` y renvoie au site principal.
9. Agencement (cinq projets) : en-tête de porte, barre du bas, rail réduit, aucun texte chinois coupé.

## 7. Questions (propositions appliquées par défaut si Timothée ne dit rien d'autre)

1. **Nom, icône et sous-domaine de l'app** : « Coulisses » / « 后台 », sous-domaine `coulisses.`, logo sur carré encre.
2. **Colonnes du culte francophone** : présidence avec la Louange ; orateur, traduction, Sainte Cène dans « Parole »,
   ouverte à la coordination (tableau § 4.1). Une équipe « Parole » n'existe pas aujourd'hui : la porte s'ouvre par
   le droit de remplir ces colonnes.
3. **Glisser** : une case quand on prend une case, tout le dimanche quand on prend la date.
4. **Accueil** : la porte retenue (et non plus « À faire ») pour tout le monde, coordination comprise ?
5. **Encore à demander à trois responsables** (planche) : ce qu'ils font chaque semaine, ce qui est pénible. Leurs
   réponses peuvent reclasser les tranches avant le go.

## 8. Avancement

- 07/12/2026 : spec écrite (session « Planche · Back-office (sous-domaines) »). Pas de go pour coder.

# Spec — Lot AY : Navigation 2.0 de l'app GCC (modèle A)

- **Demande** : Timothée, 11/12/2026, « Lot AY : nouvelle navigation de l'app GCC (modèle A). Tu fais le lot de bout en
  bout : la spec, puis le code. » Brief et décisions : `docs/intent/navigation-2-0.md` (§ 3 l'emporte sur tout).
  Planche : `docs/planches/planche-navigation-2.html` ([artefact](https://claude.ai/artifact/CgwNviQdow4okwNRcdBsWC)),
  modèle A, trois profils, semaine et dimanche.
- **Statut** : go de Timothée le 12/12/2026 (« Go pour le lot AY »), tranches N1 à F1 à la suite ; C2 hors lot.
  Branche `sous-domaines`. Code en session cloud (pas de Mac ni de simulateur iOS : fin de lot à faire sur le Mac).
- **Hors lot** : lot BA (qui voit un évènement, inscription des extérieurs) ; visibilité d'une setlist ; première
  ouverture en quatre écrans ; connexion par lien e-mail ; l'intérieur des apps GCC Louange (`/musiciens`) et
  Back-Office (`/back-office`). Couleurs des services inchangées (gelées).

## 0. À valider avec la spec (propositions du § 3.3 du brief, appliquées par défaut)

| N° | Proposition | Ce que la spec en fait |
|----|-------------|------------------------|
| V1 | L'onglet s'appelle « Louange » (敬拜) à côté de l'app « GCC Louange » | appliqué ; le bouton vers l'app dit toujours « GCC Louange » en entier |
| V2 | La page d'un service (`/mes-services/[date]`) disparaît ; un service ouvre une feuille : l'équipe, puis la setlist (P1) | appliqué en E3 ; l'adresse reste et ouvre la feuille (§ 4) |
| V3 | Plus de logo dans les en-têtes, seulement à la connexion et sur l'icône | **corrigé par Timothée (12/12)** : le logo reste sur ordinateur (barre latérale), suivi de « GCC » ; plus de logo dans les en-têtes au téléphone et à la tablette |
| V4 | « Seulement mes dates » allumé au départ, sauf si la personne n'a aucune date dans ce planning ; choix retenu | appliqué en E2, retenu par planning sur l'appareil |
| V5 | Mode dimanche de 8:00 à la fin du dernier service du jour | appliqué en D1 : de 8:00 à 17:00 (fin de l'EDD et du culte sinophone, `emploi.ts`) |
| V6 | D'une app à l'autre sur iPhone et iPad installés : une feuille « touche l'autre app sur ton écran d'accueil » | appliqué en N2, **seulement quand l'autre app a sa propre adresse** (§ 2.3) |
| V7 | Avec ce lot : salutation, mode dimanche, carte « Active les notifications », mes dates dans mon calendrier | appliqué (E1, D1, C1) ; **l'abonnement « Mes dates » (C2) sort du lot** (Timothée, 12/12 : « on laisse de côté si besoin on ajoutera plus tard ») |

## 1. Objectif et critères de succès

Une seule barre de quatre onglets, **Accueil · Planning · Louange · Église**, et le profil en cercle à côté de la
cloche. **Il n'y a plus de visiteur** (§ 2.5) : sans session, on arrive sur la connexion. Une personne qui sert ouvre l'app et lit tout de
suite ce qui la concerne ; le dimanche, le service en cours passe en tête.

Critères (vérifiables en local, interrupteur allumé, Firestore simulé) :
1. Téléphone (393 et 320 px) et tablette portrait : barre du bas Accueil · Planning · Louange · Église, toujours
   visible, aucune barre du haut ; chaque page principale a son grand titre à gauche, la cloche et le cercle du
   profil à droite. Ordinateur et tablette paysage : la barre latérale porte les mêmes quatre entrées.
2. Le sélecteur App · Musiciens · Back-Office n'apparaît nulle part ; le Profil a « Mes applis » pour qui y a droit.
3. Sans session, toute adresse de l'app ouvre la connexion, puis revient à l'adresse demandée une fois connecté.
4. Aucune fonction d'aujourd'hui ne manque : chaque ligne du § 3 se retrouve à sa nouvelle place.
5. Toutes les anciennes adresses et les liens des notifications déjà envoyées ouvrent une page utile (§ 4).
6. Interrupteur éteint : l'app est **exactement** celle d'aujourd'hui (les specs existantes passent sans retouche).
7. Le dimanche (horloge simulée), l'Accueil montre « Maintenant · en cours » selon la règle du § 5.
8. FR et 中文, thème clair et sombre, sur les quatre dispositions et 1 440 px.

## 2. Cadrage

### 2.1 Un interrupteur éteint, comme T9

- `NEXT_PUBLIC_NAVIGATION_2 === "1"` → `NAVIGATION_2` (`src/lib/navigation2.ts`), **éteint par défaut**, sur le
  modèle de `RETRAIT_LOUANGE` (`src/lib/musiciens/retrait.ts`) et de `BACK_OFFICE`. La branche peut partir sur
  `main` sans rien changer en ligne ; Timothée pose la variable sur Vercel quand il le décide.
- `.env.local` ne la pose pas : en local, on l'allume à la main ou par le serveur de test dédié (un troisième
  `BASE_URL`, comme `BASE_URL_RETRAIT` en T9 ; ports 3100 à 3102 : à partager, voir § 8).
- Éteint, aucun composant nouveau n'est monté. Allumé, les anciens composants de navigation (barre du haut au
  téléphone, sélecteur, entrées à cinq onglets) ne sont plus montés ; **rien n'est supprimé** du code tant que
  l'interrupteur n'est pas allumé pour de bon (une tranche de ménage, plus tard, sur demande).
- Les deux interrupteurs sont indépendants : `NAVIGATION_2` ne dépend pas de `RETRAIT_LOUANGE` (§ 2.3).

### 2.2 Ce qui existe et se réutilise (vérifié le 11/12)

| Besoin | Existant |
|--------|----------|
| Entrées des barres | `src/lib/navigation.ts` (`entreesBarre`, `estEntreeActive`) : on y ajoute les listes `NAVIGATION_2` |
| Barre du bas, barre latérale | `MobileTabBar.tsx`, `BarreLaterale.tsx` (gardées, nourries par les nouvelles entrées) |
| En-tête de page | `EnTetePage.tsx` (titre, retour « ‹ Section », outils, onglets) : il gagne la cloche et le cercle |
| Cloche | `Cloche.tsx`, `NotificationsPartagees.tsx`, `useNotifications.ts` |
| Mes services | `servicesDuCompte` (`src/lib/petitdej/services.ts:30`), `grouperServices`, `pourMoi` (`src/lib/planning/accueil.ts`) |
| Accueil d'aujourd'hui | `src/app/planning/page.tsx`, `PourMoi.tsx`, `CeDimanche.tsx` (lectures des feuilles, setlist du service) |
| Équipe d'un service | `CarteEquipe.tsx` (`src/components/setlists/`), nom de la personne surligné |
| Feuille | `src/components/ui/drawer.tsx` (vaul) |
| À remplir | `planningsCasesVides` (`src/lib/tableauDeBord/donnees.ts:117`) |
| Prochain évènement | `evenementsAVenir`, `avecLeSheet` (`donnees.ts:180-201`) ; `canSeeEvenement`, `isPast` |
| Notifications | `src/lib/push/client.ts` (`isSubscribed`, `subscribeToPush`, `permissionState`), `PushToggle.tsx` |
| Groupe, salles du dimanche | `groupeDe` (`src/lib/groupes/organigramme.ts:30`), `varianteDu`, `occupationsFixes`, `TEMPS_DE_GROUPE` (`src/lib/salles/emploi.ts`) |
| Absences | `MesAbsences` (`src/components/profil/`) |
| Bouton vers l'app des musiciens | `useJouerDansApp`, `LienJouer` (`src/components/musiciens/JouerDansApp.tsx`), `adresseApp` |
| Salutation | clé `accueil.bonjour` (« Bonjour {{prenom}} » / « {{prenom}}，你好 ») ; prénom = `profile.firstName` |
| Verset | `planning` › `ref` (« Colossiens 3 : 23-24 »), déjà en bas de `/planning` |

N'existe pas : un fichier de libellés unique des services (BUG-10), une pastille de date façon calendrier, le
calendrier (.ics, abonnement), un « Bonsoir » ou « Bon dimanche », un compteur global « à remplir ».

### 2.3 Les autres apps, tant qu'elles n'ont pas leur adresse

- **GCC Louange** : ses écrans vivent sous `/musiciens` (T1 à T8). Sans sous-domaine, `hoteMusiciens` rend `null` et
  `adresseApp("/musiciens")` reste sur le même site : « Mes applis › GCC Louange » ouvre `/musiciens` **dans l'app
  GCC**, sans feuille. Dès que `musiciens.<domaine>` existe, le même lien part vers lui, et sur iPhone et iPad
  installés la feuille « Ouvre GCC Louange depuis ton écran d'accueil » de T9 s'affiche (V6).
- **Back-Office** : l'app à part (`spec-back-office-app.md`) **n'est pas codée** (pas de go). « Mes applis ›
  Back-Office » et le bandeau « À remplir » ouvrent `/back-office` sur le même site, avec sa barre d'aujourd'hui et
  son onglet « App » qui ramène à GCC. Quand l'app aura son hôte, une seule fonction change (`adresseBackOffice`,
  écrite sur le modèle d'`adresseApp`) et la feuille de V6 s'applique.
- **Mode louange** : `NAVIGATION_2` ne touche pas au bouton de lecture. Avec `RETRAIT_LOUANGE` éteint, le bouton
  reste « Mode louange » ; allumé, il devient « Jouer dans GCC Louange » (T9). Dans les deux cas, aux seuls musiciens.
- Le brief voulait la Gestion en page empilée de l'app : décision du 07/12 (Back-Office à part) l'emporte, l'espace
  `/back-office` garde sa navigation propre.

### 2.4 Règles d'en-tête et de barre (brief, lot A, adaptées)

1. Grand titre à gauche ; à droite au plus deux actions, puis la cloche et le cercle du profil sur les pages
   principales (Accueil, Planning, Louange, Église, Mes dates, Profil). Une page empilée a « ‹ Page d'origine » et
   ses actions, sans cloche ni cercle.
2. Le retour dit le nom de la page d'où l'on vient (BUG-04), jamais un nom fixe.
3. Actions secondaires dans un menu « … » (`MenuActions`) ou une feuille, avec libellé et icône.
4. Plus de bouton + flottant sur les pages principales : le + va dans l'en-tête (`BoutonNouveau` perd sa forme ronde
   fixe au téléphone quand l'interrupteur est allumé). Marge basse = barre d'onglets + 16 px.
5. La barre d'onglets ne se cache plus au défilement (BUG-11) ; elle disparaît seulement en création ou
   modification de setlist, en plein écran (partition, mode louange) et à la première ouverture.
6. Zones de clic de 44 × 44 au moins ; un bouton qu'on n'a pas le droit d'utiliser ne s'affiche pas.
7. Le cercle du profil porte l'initiale ; un point rouge s'y ajoute pour un responsable qui a des plannings à remplir.
8. La langue (FR · 中文) reste sur l'écran de connexion, pour qui n'a pas encore de compte.

### 2.5 Plus de visiteur : on se connecte d'abord (Timothée, 12/12)

Ses mots : « on retire la page pour les invités quand on arrive sur le site faudra directement se connecter ». Cela
remplace la décision du 11/12 (« deux onglets, Église puis Chants ») et le § 3.4 du brief sur « S'inscrire ».

- Interrupteur allumé, toute page de l'app demande une session : sans elle, `/login?from=<adresse>`, puis retour à
  l'adresse demandée. Restent ouvertes : `/login` (qui porte aussi « mot de passe oublié »), `/signup`, les routes API, les
  fichiers (`songs-index.json`, polices, icônes), et l'app GCC Louange (qui a déjà sa garde, hors lot).
- La garde est côté navigateur (la session Firebase n'est connue que là), comme `RequireAuth` ; la marque « était
  connecté » (`data-connecte`) évite qu'un membre voie la connexion passer au chargement.
- Ce qui ferme avec elle : les chants et le calendrier publics, la fiche publique d'un évènement, et l'inscription
  d'une personne sans compte (`sansCompte`, route `api/evenements/inscription`). Interrupteur allumé, cette route
  refuse aussi une inscription sans compte (sinon elle reste ouverte à qui connaît l'adresse) ; la case « sans
  compte » du formulaire d'évènement (Back-Office) reste telle quelle, le lot BA la remplacera par le « +N ».
- Ce qui ne change pas : la création de compte (ouverte ou fermée par le réglage d'aujourd'hui, `registrationOpen`),
  l'app installée (qui s'ouvre sur la connexion si la session a expiré).
- **L'écran de connexion devient la porte d'entrée.** Aujourd'hui il n'a ni logo ni langue : les deux venaient de
  la barre du haut, qui disparaît. Il gagne le logo, « Grace Church » et « 恩典堂 » (capitales initiales, décision
  déléguée du 12/12), et le choix FR · 中文 ; le thème suit l'appareil. Même chose sur `/signup`.
- **Une règle Firestore à resserrer, au moment d'allumer** : `evenements` se lit sans session quand
  `pour == 'eglise'` (`firestore.rules:460`). Une fois la porte en place, plus rien ne doit la lire sans compte :
  la règle devient `signedIn()`. Comme la base est la même en local et en ligne, ce changement **n'entre pas dans
  `firestore.rules` pendant le lot** (une publication pour un autre lot casserait le site en ligne, encore ouvert aux
  visiteurs) ; il est écrit ici et Timothée le fait en même temps qu'il allume l'interrupteur sur Vercel.
- **Avant d'allumer en ligne** : vérifier qu'aucun évènement à venir n'accepte d'inscription sans compte (Noël,
  24/12), sinon les personnes qui ont reçu le lien ne peuvent plus s'inscrire.
- À savoir, hors lot : le planning est un Google Sheet public lu en CSV ; ses noms restent lisibles par qui en a
  l'adresse, porte ou pas.
- Le code des visiteurs (`ENTREES_VISITEUR`, bouton « Connexion » de la barre du haut) n'est plus monté
  interrupteur allumé ; il n'est pas supprimé (ménage plus tard).
- **Lot BA, réponse de Timothée (12/12, après avis d'un membre de l'église)** : une personne extérieure vient
  toujours par un membre, qui l'inscrit en « +1 » (nom, prénom, « sous la responsabilité de la personne qui l'a
  invité »). Le site invité est abandonné (le site vitrine de l'église n'est pas de ce projet) ; le
  « +1 » devient un « +N » : le membre ajoute ses invités à son inscription, encore plus tard si besoin, tous
  rattachés à lui. **Hors de ce lot** : BA aura sa spec.

## 3. Où va chaque page et chaque fonction (rien ne disparaît sans être listé)

Allumé. « Onglet » = l'entrée de barre qui s'allume.

### 3.1 Pages

| Aujourd'hui | Demain | Onglet |
|-------------|--------|--------|
| `/` (renvoi : membre → `/planning`, visiteur → `/songs`) | connecté → `/accueil`, sinon → `/login` | — |
| `/planning` (Pour moi, Ce dimanche, évènements, verset) | contenu repris et refait dans **`/accueil`** (nouvelle route) ; `/planning` ouvre le dernier planning vu (défaut `/planning/culte`) | Accueil / Planning |
| `/planning/culte`, `groupes`, `edd`, `table`, `campus`, `intergroupe`, `interfranco` | mêmes pages, rail remplacé par des pastilles défilantes à point de couleur, « Seulement mes dates », menu « … » | Planning |
| `/mes-services` (liste, deux volets en grand) | **Mes dates**, page empilée de l'Accueil et du Profil ; une ligne ouvre une feuille (équipe + setlist) | Accueil |
| `/mes-services/[date]` | même adresse : Mes dates avec la feuille de cette date ouverte (P1) | Accueil |
| `/setlists`, `/setlists/[id]`, `new`, `[id]/edit` | onglet Louange, segment **Setlists** (premier) | Louange |
| `/songs`, `/songs/[slug]`, `/songs/statistiques` | onglet Louange, segment **Chants** ; Statistiques dans « Plus » de Chants | Louange |
| `/evenements` (+ `[id]`, `scene`, `scene/[fete]`) | onglet Église, segment **Évènements** | Église |
| `/evenements/salles`, `salles/[salle]` | onglet Église, segment **Salles** (membres seulement) | Église |
| `/moi` | **Profil**, refait à la même adresse (ouvert par le cercle) | aucun |
| `/profil` (formulaire, notifications, absences) | page empilée « Modifier » du Profil ; inchangée | aucun |
| `/taches`, `/taches/[equipe]/[id]` | Profil › Mon église › Mes tâches | aucun |
| `/equipes`, `/equipes/[id]` | Profil › Mon église › Mes équipes | aucun |
| `/guide`, `/questionnaire` | Profil › Aide | aucun |
| `/notifier`, `/admin` (interrupteur `BACK_OFFICE` coupé) | Profil, mêmes conditions qu'aujourd'hui | aucun |
| `/accords`, `/harmonie/*` (espace Musiciens) | Profil › Mes applis › GCC Louange › Outils ; adresses inchangées (renvoyées vers `/musiciens` si `RETRAIT_LOUANGE`) | Louange |
| `/back-office/*` | inchangé, ouvert par Mes applis et « À remplir » | barre du Back-Office |
| `/login`, `/signup` | porte d'entrée : logo, « Grace Church · 恩典堂 », langue (§ 2.5) | — |

### 3.2 Fonctions et blocs

| Fonction d'aujourd'hui (où) | Demain |
|-----------------------------|--------|
| Pour moi : prochain service, chants, Ouvrir, Mode louange (`/planning`) | Accueil › « Ton prochain service » : tous mes rôles du prochain jour, « Setlist du [date] », « Mes dates » |
| Ce dimanche : une ligne par planning, équipe, inscription au petit-déjeuner (`CeDimanche`) | Accueil › « Ce dimanche » ; toucher une ligne = l'équipe en feuille ; l'inscription au petit-déjeuner reste dans la feuille de Table |
| Prochains évènements (`/planning`, `BACK_OFFICE`) | Accueil › « Bientôt dans l'église » |
| Verset, lien vers le guide (`/planning`) | bas de l'Accueil |
| Bandeau de données périmées (`StaleBanner`) | Accueil et Planning, inchangé |
| Carte du compte : nom, courriel, nom de planning, rôles, admin (`/moi`) | Profil › carte d'identité, « Modifier » → `/profil` |
| Aperçu Mes services (`/moi`) | Profil › Mon église › Mes dates (« n services à venir ») |
| Mes présidences (`/moi`) | Profil › Mon église, carte gardée telle quelle |
| Mes tâches, Mes équipes, Ce que tu peux faire (`/moi`, `BACK_OFFICE`) | Profil › Mon église : Mes tâches, Mes équipes, Mes droits |
| Mes absences (`/profil`) | reste dans `/profil` ; plus une ligne Profil › Mon église › Mes absences, et Planning › … › Signaler une absence (même `MesAbsences`, en feuille) |
| Notifications, langue, thème (`/moi` › Réglages ; barre du haut) | Profil › Réglages : Notifications, Langue, Apparence ; Aide ; Se déconnecter |
| Guide, Revoir la visite, Ton avis, Signaler un problème (`/moi`) | Profil › Aide (une ligne « Aide » qui ouvre ces quatre entrées) |
| Notifier, Admin (`/moi`, menu du compte ; `BACK_OFFICE` coupé) | Profil, même condition que `/moi` aujourd'hui (l'écart avec `MenuCompte.tsx:61` disparaît avec le menu) |
| Menu du compte (ordinateur : Profil, Équipes, Guide, Avis, Notifier, Admin, Déconnexion) | le cercle ouvre le Profil, qui porte tout cela |
| Sélecteur App · Musiciens · Back-Office | Profil › Mes applis (GCC Louange aux musiciens, Back-Office aux responsables) |
| Barre du haut : logo, « GCC + section », sections (ordinateur), langue, thème, connexion | retirée au téléphone et à la tablette ; la barre latérale garde le logo et « GCC » ; langue et thème au Profil ; langue aussi sur l'écran de connexion |
| Cloche | en-tête des pages principales, toutes tailles |
| Icône Messages du Back-Office | inchangée (espace `/back-office`) |
| Mes services en deux volets (grand écran) | Mes dates en une colonne, feuille centrée en grand |
| Équipe sur la page d'un service (P1) | feuille de Mes dates ; la page d'une setlist gagne `CarteEquipe` au téléphone (comme sur la planche) |

## 4. Anciennes adresses et liens des notifications

Les liens déjà envoyés (relevé `src/lib/push/bornes.ts`, `src/app/api/**`) :

| Lien | Allumé |
|------|--------|
| `/mes-services` (planning changé, rappels de réunion, défaut) | Mes dates |
| `/mes-services/<date>` (construit par `mesServices.ts:51`) | Mes dates, feuille de la date ouverte |
| `/planning` (publication d'un planning) | le dernier planning vu (défaut Culte) |
| `/planning/table` (rappel du petit-déjeuner) | inchangé |
| `/setlists`, `/setlists/<id>` | inchangés, onglet Louange |
| `/taches` | inchangé |
| `/evenements/<id>`, `/evenements/salles` | inchangés, onglet Église |
| `/back-office/*`, `/admin`, `/back-office/reunions` | inchangés |
| `/` (diffusion) | `/accueil` |
| `/moi` | Profil |

Aucune adresse n'est retirée dans ce lot. Les notifications **nouvelles** gardent leurs liens d'aujourd'hui (ils
marchent éteint comme allumé) ; aucune route API ne change.

## 5. Mode dimanche et temps de groupe

### 5.1 Quand

Le dimanche, de 8:00 à 17:00 (V5), heure de l'appareil. Avant 8:00 et après 17:00, l'Accueil de la semaine.
L'horloge passe par une seule fonction (`maintenant()`), que les tests simulent.

### 5.2 Les heures

Une table, `src/lib/accueil/horaires.ts`, tirée de `DIMANCHE` (`emploi.ts:17-33`) et de `TEMPS_DE_GROUPE` (à
exporter) : Table 10:00 – 10:30 (Cuisine) ; Culte Franco 10:30 – 12:00 (Grande salle) ; temps de groupe 13:00 –
14:30 (salle du groupe ce jour-là) ; EDD 15:30 – 17:00 (salles des classes). Campus n'est pas un dimanche.

### 5.3 Ce que montre la carte

- **Maintenant · en cours** : le service dont l'heure contient maintenant ; titre, heures, salle, barre de
  progression, « Ton rôle : … » si la personne y sert. Boutons : « Jouer dans GCC Louange » (musicien, s'il y a une
  setlist ; « Mode louange » interrupteur T9 éteint), sinon « Setlist du culte » ; puis « L'équipe » (feuille).
- Entre deux services : pas de « Maintenant » ; « Ensuite aujourd'hui » passe en tête.
- **Ensuite aujourd'hui** : les services restants du jour où la personne sert, plus son temps de groupe (§ 5.4) ;
  heure, point de couleur, nom, salle, rôle.
- **Tout le dimanche** : les lignes de « Ce dimanche ».
- Le bandeau « À remplir » reste au-dessus, pour un responsable.

### 5.4 Temps de groupe, de 13:00 à 14:30 (règle du § 3.2 du brief, à relire par Timothée)

Le groupe de la personne vient de `groupeDe(profile)` ; le dimanche spécial, de `varianteDu(date, services)` ; la
salle, de `TEMPS_DE_GROUPE[variante]`.

| Situation | « Maintenant », de 13:00 à 14:30 |
|-----------|----------------------------------|
| Membre d'un groupe | son groupe, sa salle, son rôle si elle y sert |
| Sert dans un autre groupe que le sien | le groupe où elle sert (le planning l'emporte sur `groupeDe`) |
| Groupes Amour et Joie | le groupe et la salle, sans équipe ni rôle (pas de planning dans l'app) |
| Dimanche Intergroupe | Intergroupe, Grande salle, pour tous |
| Dimanche Interfranco | Interfranco, Grande salle ; Amour et Joie gardent leur groupe, dans la salle de ce jour-là |
| Compte sans groupe | « Temps de groupe », sans en choisir un, sans salle |

Avant 13:00, le groupe est dans « Ensuite aujourd'hui » ; après 14:30, la carte passe au service suivant. Fidélité
finit à 14:30, comme les autres groupes (Timothée, 12/12 : « 14h30 ») : le libellé `planning.horaires.fidelite`
(« de 13:00 à 14:00 ») est corrigé en F1, et la page Groupes lit la même heure pour tous.

**Correction de la planche (§ 3.4)** : la planche ne montre un groupe qu'à ceux qui y servent ; c'est cette règle qui
vaut, pour tous les membres.

### 5.5 Visiteur

Sans objet : plus de visiteur (§ 2.5).

## 6. Calendrier (rien n'existe)

- **Un évènement** (feuille d'un évènement, Église) : « Ajouter à mon calendrier » ouvre une feuille Apple · Google ·
  Autre. Apple et Autre : un fichier `.ics` d'un seul évènement, fait dans le navigateur ; Google : le lien
  `calendar.google.com/calendar/render?action=TEMPLATE…`. Rien côté serveur.
- **Hors lot (Timothée, 12/12)** — **Mes dates** (Planning › …, et Mes dates) : un abonnement à une adresse personnelle, secrète et révocable,
  `/api/calendrier/<jeton>.ics`, que l'agenda relit à son rythme. Le jeton est créé et révoqué par une route API qui
  vérifie le token Firebase et écrit avec le SDK admin dans `calendriers/{jeton}` (aucune lecture client : la règle
  par défaut refuse, **pas de changement de `firestore.rules`** prévu). La route lit le planning comme le fait le
  cron des rappels. Feuille : « S'abonner » (lien `webcal://`), « Copier l'adresse », « Arrêter l'abonnement ».
- **Correction de la planche (§ 3.4)** : le libellé ne promet pas une mise à jour immédiate : « Ton agenda relit tes
  dates régulièrement (jusqu'à une journée chez Google). »
- Ce qui précède sur l'abonnement reste écrit pour le jour où il reviendra ; rien n'est codé dans ce lot. Le menu
  « … » de Planning n'a donc pas « Ajouter mes dates à mon calendrier ».
- Avant de promettre plus dans les libellés : essai sur un vrai iPhone et un Android (fin de lot, Timothée).

## 7. Bugs du lot D (vérifiés dans le code le 11/12)

| ID | État | Ce que fait le lot |
|----|------|--------------------|
| BUG-01 | **existe** : `mesServices` se recalcule à chaque feuille arrivée (`planning/page.tsx:80-112`), des groupes partent de données de secours | « Ton prochain service » n'apparaît qu'une fois toutes les sources lues, squelette avant (E1) |
| BUG-02 | non reproduit dans le code : mêmes données à toutes les largeurs ; « Données à venir » s'affiche aussi pendant la lecture (`CeDimanche.tsx:161`, `culte` vaut `[]` au départ) | squelette pendant la lecture, « Données à venir » seulement après ; vérifié à l'écran aux quatre dispositions (F1) |
| BUG-03 | indéterminé : un `refresh` en échec peut-il remettre le compteur à zéro (`useNotifications.ts:158-199`) | test du compteur après un échec simulé ; corrigé s'il tombe (F1) |
| BUG-04 | **existe** : `lastListPath` écrit par les pages de setlist, lu par la fiche du chant (`SongDetailClient.tsx:585`) | le retour suit la page d'origine réelle (F1) |
| BUG-05 | **existe** : `items-center` du menu sur les sous-titres de la cloche (`dropdown-menu.tsx:85`, `Cloche.tsx:76-86`) | alignés à gauche (F1) |
| BUG-06 | à voir à l'écran (aucune règle 320 px sur `/setlists`) | une seule rangée de filtres courts, défilement horizontal visible (E4, F1) |
| BUG-07 | à voir à l'écran (`src/app/back-office/calendrier/CalendrierClient.tsx:386, 463`) | Back-Office : vérifié, corrigé s'il est là (F1) |
| BUG-08 | **corrigé** : squelettes animés (`Squelette.tsx:14`), message d'échec (`setlists/page.tsx:138, 655`) | rien |
| BUG-09 | probable : menu modal sans `scrollbar-gutter` | `scrollbar-gutter: stable` ou menu non modal (F1) |
| BUG-10 | **existe** : « Culte Franco » et « Culte Francophone » en dur dans plusieurs fichiers ; « église » et « Église » | un fichier de libellés des services, `src/lib/planning/libelles.ts`, lu par l'interface (F1) ; les clés de données (catégories, colonnes du Sheet) ne changent pas ; les titres de setlists avec date : non trouvés |
| BUG-11 | comportement voulu jusqu'ici (la barre se cache en descendant) | la barre ne se cache plus (N1, § 2.4) |

## 8. Tranches

Toutes derrière `NAVIGATION_2`. Ordre : N1, N2, E1, E2, E3, E4, D1, C1, F1. Un commit par tranche, une ligne d'avancement (§ 11). Tests : specs nouvelles
`tests/navigation-2-*.spec.ts` sur un serveur de test à l'interrupteur allumé (`BASE_URL_NAV2`) ; à l'interrupteur
éteint, les specs voisines existantes doivent passer sans retouche. Noms inventés, session simulée
(`fakeSession.ts`), horloge simulée pour le dimanche.

### N1 — L'interrupteur et la barre

- `NAVIGATION_2` ; entrées Accueil · Planning · Louange · Église dans `navigation.ts`,
  lues par `MobileTabBar` et `BarreLaterale` ; « Église » seulement avec `BACK_OFFICE` (comme aujourd'hui).
- Route `/accueil` (contenu actuel de `/planning` en attendant E1) ; `/` et `/planning` renvoyés (§ 3.1).
- Louange : contrôle segmenté Setlists · Chants en tête de `/setlists` et `/songs`, l'onglet rouvre le dernier vu ;
  Église : Évènements · Salles.
- Barre du haut retirée au téléphone et à la tablette portrait, `--nav-h` ramenée à la zone sûre ; `EnTetePage`
  reçoit la cloche et le cercle (pages principales). Porte de connexion du § 2.5 (garde, écran de connexion
  refait, route d'inscription sans compte fermée). Logo et sélecteur
  retirés au téléphone et à la tablette ; la barre latérale (ordinateur, tablette paysage) garde le logo, suivi de
  « GCC », sans sélecteur.
- Barre d'onglets toujours visible (BUG-11) ; + dans l'en-tête.
- **Critères** : les deux jeux d'onglets par profil, aux quatre dispositions ; l'onglet actif sur chaque adresse du
  § 3.1 ; aucune barre du haut sous 1 024 px tactile ; cloche et cercle présents sur les pages principales, absents
  des pages empilées ; interrupteur éteint : `look-navigation`, `navigation-grand-ecran`, `navigation-b3` passent.

### N2 — Profil et Mes applis

- `/moi` refait en Profil (§ 3.2) : carte, Mon église, Mes applis, Réglages, Aide, Se déconnecter ; point rouge du
  cercle (responsable avec des plannings à remplir).
- Mes applis : GCC Louange (musicien, `estMusicien`) → `adresseApp("/musiciens")` ; Back-Office (responsable,
  `entreesBackOffice` non vide) → `adresseBackOffice("/back-office")`, avec le nombre à remplir ; feuille de V6
  seulement vers une autre adresse (§ 2.3).
- **Critères** : chaque ligne du § 3.2 qui va au Profil y est, avec sa condition ; un serviteur ne voit ni Mes applis
  ni Mes droits de gestion ; les liens Profil › … mènent aux pages d'aujourd'hui.

### E1 — Accueil de la semaine

- Salutation : « Bonjour » avant 18:00, « Bonsoir » après, « Bon dimanche » le dimanche, + prénom ; date dessous ;
  l'onglet garde le nom « Accueil ».
- Bandeau « À remplir · n plannings attendent des noms » (responsable ; quatre prochains dimanches, plannings qu'il
  peut modifier, `planningsCasesVides`) → `/back-office` ; disparaît à zéro.
- « Ton prochain service » (pastille de date jour/mois, rôles avec le point de couleur du service, « Setlist du
  [date] », « Mes dates ») ; corrige BUG-01.
- « Ce dimanche » : une ligne par planning (Table, Culte Franco, Groupes ou Inter, EDD), mon rôle à droite, toucher
  = l'équipe en feuille (`CarteEquipe`), lien « Voir dans le planning ».
- « Bientôt dans l'église » : prochain évènement visible (`canSeeEvenement`, sans les réunions).
- « Active les notifications » tant qu'elles sont coupées et possibles (`isPushSupported`, permission non refusée) :
  Activer (`subscribeToPush`) et Plus tard (masquée 14 jours sur l'appareil).
- Compte sans nom de planning, ou sans aucune date à venir (cas fréquent maintenant que tout le monde passe par la
  connexion) : à la place de « Ton prochain service », une carte « Relie ton compte au planning » → `/profil` (nom
  dans les plannings), ou « Aucun service prévu » ; le reste de l'Accueil est le même.
- Verset en bas.
- Grand écran : deux colonnes comme la planche (ordinateur).
- **Critères** : salutation aux trois moments (horloge simulée) ; les trois services d'un même jour apparaissent
  ensemble, jamais un seul puis trois ; bandeau absent pour un serviteur ; carte des notifications absente une fois
  abonné.

### E2 — Planning

- Pastilles défilantes à point de couleur (Culte Franco, Groupes, EDD, Table, Campus, Intergroupe, Interfranco),
  à la place du rail ; « Seulement mes dates » (V4) avec « n sur m ce trimestre » ; nom de la personne surligné,
  « À remplir » en rouge, badge « Sainte Cène » là où la donnée existe déjà (sinon rien : la Sainte Cène réglable
  par date est une fonction nouvelle, hors lot).
- Menu « … » : trimestre, Signaler une absence (`MesAbsences` en feuille),
  Comment ça marche (guide).
- **Critères** : le filtre masque les dates sans la personne, se retient par planning, s'éteint seul sans date ;
  gestes de la grille d'aujourd'hui intacts pour qui peut modifier.

### E3 — Mes dates (P1)

- `/mes-services` : une liste, toutes les dates tous plannings réunis, pastille de date ; une ligne ouvre la feuille
  (équipe, puis « Ouvrir la setlist » ou, sans setlist, « Voir dans le planning »). `/mes-services/[date]` ouvre la
  même liste, feuille de la date ouverte. La page d'une setlist gagne `CarteEquipe` au téléphone.
- **Critères** : un lien `/mes-services/2026-12-13/` ouvre la feuille du 13 ; rien ne mène plus à `DetailService`.

### E4 — Louange et Église

- Setlists : recherche, une rangée À venir · Archives · Mes setlists (BUG-06) ; ligne = pastille de date, point et
  nom du service, « présidence · n chants » ; + dans l'en-tête. Page d'une setlist : rangée de boutons libellés
  (Jouer ou Mode louange selon T9, Accords, Modifier, Partager, Plus), le reste dans « … ».
- Chants : Tous · FR · 中文 · Thème ▾ ; un compteur « n chants » et « Plus » (Statistiques, Proposer un chant, PDF,
  Signaler une erreur, ce qui existe aujourd'hui seulement). Fiche d'un chant : lecture, tonalité, Accords ; retour
  vers l'origine (BUG-04).
- Église : carte de la fête (« Réserver un créneau », « Voir la fête »), liste du mois ; feuille d'un évènement avec
  « S'inscrire » comme aujourd'hui pour un membre, et « Ajouter à mon calendrier » (C1). Rien pour un visiteur (§ 2.5).
  Salles : inchangées dans leur rôle.
- **Critères** : 320 px sans libellé coupé ; les inscriptions d'un membre marchent comme aujourd'hui.

### D1 — Mode dimanche

- § 5 entier : Accueil du membre ; exporter `TEMPS_DE_GROUPE` (ou une fonction
  `tempsDeGroupe(date, variante)`), table des heures.
- **Critères** (horloge simulée, dimanche) : 10:50 culte en cours avec la progression ; 13:10 le groupe de la
  personne (membre de Paix sans rôle ; sert à Fidélité → Fidélité ; Amour → Amour sans équipe ; Intergroupe →
  Intergroupe pour tous ; Interfranco + Joie → Joie dans sa salle du jour ; sans groupe → « Temps de groupe ») ;
  12:30 « Ensuite aujourd'hui » en tête ; 17:05 retour à la semaine.

### C1 — Calendrier (C2 hors lot)

- C1 : feuille Apple · Google · Autre d'un évènement (§ 6). **Critères** : le `.ics` se lit (DTSTART, DTEND,
  LOCATION, SUMMARY, fuseau Europe/Paris), le lien Google porte les mêmes champs.
- C2 : hors lot (§ 6).

### F1 — Finition

- **Tous** les bugs du § 7 encore présents, y compris ceux à voir à l'écran (BUG-02, 03, 06, 07, 09) : chacun est
  reproduit (capture ou test), corrigé, puis vérifié (Timothée, 12/12 : « corrige tout ça ») ;
- **tout autre bug vu pendant le lot** se corrige aussi (Timothée, 12/12 : « je veux que tu puisses corriger tous
  les bugs que tu vois ») : une ligne par bug dans la note de la tranche (où, cause, correction, test), dans la
  tranche où il est vu ou en F1 ; hors des zones gelées et des lots exclus (BA, apps GCC Louange et Back-Office),
  où il est seulement signalé ; libellés uniques (BUG-10) ; FR et 中文 relus ; thème sombre ; 320 px.
- Captures des quatre dispositions et 1 440 px, FR et 中文, clair et sombre, trois profils, semaine et dimanche ;
  premier tri par `regard`, puis à l'œil.
- Relecture par `relecteur` sur le diff du lot ; compte rendu : fait, reste à faire, écarts avec la planche.
- **Simulateur iOS** (zones sûres, app installée, 中文, sombre, retour par balayage) : **une session cloud n'en a pas** ;
  à faire dans une session Claude Desktop sur le Mac de Timothée, ou par lui.

## 9. Libellés

Tous dans `src/locales/fr.json` et `zh-CN.json`, sous `nav2.*` (le nom provisoire suit l'interrupteur). Principaux :

| FR | 中文 |
|----|------|
| Accueil | 首页 |
| Planning | 排班表 (existant) |
| Louange | 敬拜 (existant) |
| Église | 教会 (existant) |
| Profil | 个人资料 |
| Bonjour {{prenom}} / Bonsoir {{prenom}} / Bon dimanche {{prenom}} | {{prenom}}，你好 / {{prenom}}，晚上好 / {{prenom}}，主日平安 |
| À remplir · {{n}} plannings attendent des noms | 待填写 · {{n}} 个排班表还缺人 |
| Ton prochain service · dans {{n}} jours | 你的下一次服事 · {{n}} 天后 |
| Setlist du {{date}} | {{date}} 的歌单 |
| Mes dates | 我的日期 |
| Ce dimanche · {{date}} | 本主日 · {{date}} (existant) |
| Bientôt dans l'église | 教会近期活动 |
| Active les notifications / Activer / Plus tard | 开启通知 / 开启 / 稍后 |
| Maintenant · en cours | 正在进行 |
| Ton rôle : {{role}} | 你的角色：{{role}} |
| Ensuite aujourd'hui | 今天稍后 |
| Tout le dimanche | 主日全天 |
| Temps de groupe | 小组时间 |
| L'équipe | 同工 |
| Jouer dans GCC Louange | 在 GCC 敬拜中演奏 |
| Seulement mes dates | 只看我的日期 |
| {{n}} sur {{m}} ce trimestre | 本季度 {{m}} 次中的 {{n}} 次 |
| Signaler une absence | 报告缺席 |
| Ajouter à mon calendrier | 添加到我的日历 |
| Mon église / Mes applis / Mes droits / Réglages / Apparence / Aide | 我的教会 / 我的应用 / 我的权限 / 设置 / 外观 / 帮助 |
| Tu sers à GCC ? Se connecter | 你在 GCC 服事吗？登录 |
| Ouvre {{app}} depuis ton écran d'accueil | 请从主屏幕打开 {{app}} |

Le chinois de cette table est une proposition ; il se relit dans l'app (F1). Polices chinoises : `python3
scripts/build-fonts.py` après tout ajout (CLAUDE.md).

## 10. Questions restantes (propositions appliquées si Timothée ne dit rien d'autre)

- **Q1 — Les propositions V1 à V7** (§ 0) : V3 corrigée par Timothée (logo sur ordinateur), V7 sans C2 ; les autres
  appliquées telles qu'écrites, sauf objection.
- ~~Q2 — Fidélité~~ : **tranché**, 14:30 partout (Timothée, 12/12).
- ~~Q3 — Abonnement « Mes dates »~~ : **tranché**, hors lot, à ajouter plus tard si besoin (Timothée, 12/12).
- ~~Q7 — « Grace Church » pour le visiteur~~ : **sans objet**, plus de visiteur (§ 2.5). Le nom reste noté (« Grace
  Church », 恩典堂, capitales initiales) pour l'écran de connexion, si Timothée le veut là.
- **Q4 — Nom de l'interrupteur** : `NEXT_PUBLIC_NAVIGATION_2`. Décision déléguée, 11/12 : sur le modèle de T9.
- **Q5 — Bandeau « À remplir »** : compte les plannings que la personne peut modifier qui ont une case vide dans
  les quatre prochains dimanches. Décision déléguée, 11/12 : au-delà, le Back-Office les montre déjà.
- **Q6 — BUG-11** : la barre qui se cache en descendant était voulue ; le brief la veut toujours visible.
  Décision déléguée, 11/12 : toujours visible avec l'interrupteur allumé, comme le brief et la planche.

## 11. Avancement

| Date | Tranche | Commit | Tests | Note |
|------|---------|--------|-------|------|
| 11/12/2026 | Spec | 94de8b4 | — | Écrite en session cloud, après lecture du brief, de la planche (modèle A, trois profils, semaine et dimanche) et du code. Attend le go de Timothée. |
| 12/12/2026 | Spec, reprise | 038b297 | — | Réponses de Timothée : Fidélité 14:30 ; C2 hors lot ; tous les bugs du lot D à corriger ; logo gardé sur ordinateur, « Grace Church » pour le visiteur. V1, V2, V4 à V7 sans objection : appliquées. Attend le go explicite. |
| 12/12/2026 | Spec, reprise | d7e586b | — | Nom chinois du visiteur : 恩典堂 ; tout bug vu pendant le lot se corrige (F1). |
| 12/12/2026 | Spec, reprise | 48d31ee | — | Plus de visiteur : connexion d'abord (§ 2.5) ; réponse sur le lot BA notée (« +1 » par un membre), hors lot. |
| 12/12/2026 | Spec, ajustements | (ce commit) | — | Relecture après « connexion d'abord » : écran de connexion comme porte (logo, nom, langue), route d'inscription sans compte fermée avec l'interrupteur, règle `evenements` à resserrer à l'allumage (hors du fichier pendant le lot), vérification de Noël avant d'allumer, Accueil d'un compte sans service. |
| 12/12/2026 | N1 — interrupteur et barre | (ce commit) | `navigation-2-barre` 27/27 (3 appareils) ; éteint : `look-navigation`, `navigation-grand-ecran`, `navigation-b3`, `connexion`, `chargement`, `planning-accueil` 295/297, les 2 échecs (`chargement`, tablette, rechargement du serveur de dev pendant une modification) repassent : `chargement` 55/55 | `NAVIGATION_2` (`src/lib/navigation2.ts`) ; `<html data-nav2>` : plus de barre du haut dans l'app (montée, cachée : langue des rappels, forme retenue), le Back-Office garde la sienne (`data-bo`) ; quatre onglets (Louange et Planning rouvrent le dernier vu) ; barre latérale : logo + « GCC », sans sélecteur ni pied ; cloche et cercle dans `EnTetePage` (`compte`) ; + rond dans l'en-tête ; `/accueil` (contenu de `/planning` jusqu'à E1), `/` et `/planning` renvoyés ; Louange et Église en contrôle segmenté ; porte de connexion (`PorteConnexion`), écran de connexion avec « Grace Church 恩典堂 » et FR · 中文, inscription sans compte refusée par la route ; BUG-11 (barre toujours visible, cachée en création et modification de setlist). Quatrième serveur de test `BASE_URL_NAV2` (port 3103, `.next-nav2`). **Bug vu** : `/login?from=//ailleurs` menait hors du site (`router.push` d'une adresse non vérifiée, `login/page.tsx`) → `from` n'accepte plus qu'un chemin du site (relu, pas de test dédié). |
| 12/12/2026 | N2 — Profil et Mes applis | (ce commit) | `navigation-2-profil` 15/15 (3 appareils, dont le module pur `planningsARemplir`) | `/moi` devient le Profil (`ProfilNav2`) : carte du compte, Mes applis (GCC Louange aux musiciens → `adresseApp("/musiciens/")` ; Back-Office aux responsables → `adresseBackOffice`, avec le nombre de plannings à remplir), Mon église (Mes dates « n à venir », Mes absences → `/profil#absences`, Mes tâches, Mes équipes), Mes présidences, « Ce que tu peux faire » aux seuls responsables, Réglages (Notifications, Langue, Apparence), Aide (une ligne qui ouvre Guide, Revoir la visite, Ton avis, Signaler), Notifier et Admin interrupteur `BACK_OFFICE` coupé, Déconnexion. Feuille V6 seulement vers une autre adresse sur iPhone et iPad installés. Point rouge du cercle : `useARemplir` (lecture gardée 5 min), plannings que la personne **peut modifier** (`canEditPlanning`, lot RS) avec une case vide dans les quatre prochains dimanches (`src/lib/accueil/aRemplir.ts`). Retours « ‹ Profil » des pages empilées. Écart : `planningsCasesVides` (tableau de bord) lit encore les anciens champs `plannings`/`remplitParRole`, pas le gestionnaire du lot RS ; un gestionnaire sans ces champs n'y a pas de cases vides du planning — signalé, hors lot (Back-Office). |
| 12/12/2026 | E1 — Accueil de la semaine | (ce commit) | `navigation-2-accueil` 24/24 (3 appareils, dont le module pur), `navigation-2-barre` 27/27 (titre de l'Accueil = salutation), `navigation-2-profil` 15/15 ; éteint : `agencement-v18-moi`, `pages-en-grand-setlists`, `pages-en-grand-moi`, `planning-accueil`, `louange-role-planning` 376/378 ; les 2 échecs (`pages-en-grand-moi`, « disposition (v18, A12) », tablette et 1 440 px : les réglages passent sous le compte au lieu d'à côté) ne viennent pas du lot — interrupteur éteint, `/moi` rend `MoiClient` inchangé — signalés, hors lot | `AccueilNav2` (`src/components/navigation2/accueil/`) : titre « Bonjour / Bonsoir / Bon dimanche + prénom », date en sous-titre, l'onglet garde « Accueil » ; bandeau « À remplir » (`useARemplir`) → Back-Office ; « Ton prochain service » (pastille, tous mes rôles du jour au point de couleur, « Setlist du … » si je peux l'ouvrir, « Mes dates »), « Relie ton compte au planning » sans nom de planning, « Aucun service prévu » sinon ; « Ce dimanche » (`lignesDuDimanche`, `src/lib/accueil/dimanche.ts` : Table, Culte, Groupes ou Inter, EDD, mon rôle à droite) → feuille de l'équipe (`CarteEquipe`, sous-titre facultatif), heures et salle (`src/lib/accueil/horaires.ts`), petit déj « Libre / Je m'inscris » gardé dans la feuille de Table, « Voir dans le planning » ; « Bientôt dans l'église » ; « Active les notifications » (sur iPhone et iPad, seulement l'app installée ; « Plus tard » : 14 jours) ; verset ; deux colonnes en grand (ordinateur et tablette paysage). Horloge : `maintenant()` (`src/lib/accueil/horloge.ts`). **BUG-01** corrigé : le planning est lu d'une traite (`useServicesAVenir`, qui rend aussi `data`), squelette avant ; test : un groupe servi 2,5 s plus tard, la carte passe de 0 à 3 lignes sans étape. **Décision déléguée, 12/12** : le dimanche après 17:00, « Ce dimanche » montre le dimanche suivant (`dimancheAffiche`) ; noms des services de la carte comme les onglets du planning (« Culte Franco », 法语崇拜), en attendant `libelles.ts` (BUG-10, F1). Les rôles (« Piano », « Équipe ») restent en français en 中文, comme dans Mes services aujourd'hui : à traiter avec BUG-10. |
| 12/12/2026 | E2 — Planning | fbdfb2b | `navigation-2-planning` 12/12, `navigation-2-barre` 27/27 (3 appareils) ; éteint : 8 specs voisines (agencement-v18-planning, planning-grille, -groupes-grille, -edd, -campus, -table, -gestes, -sainte-cene, 5 projets) 518/518 hors 49 sautées d'avance (5 échecs « frame detached » dus à une retouche de `fr.json` pendant la course, repassés 45/45) | En-tête : une rangée de pastilles défilantes à point de couleur (`Pilules`, `pastille`), l'active à l'encre, à toutes les tailles ; plus de sous-titre ni de menu déroulant. Menu « … » à côté de la cloche (`MenuPlanning`, posé par la mise en page, `FournisseurMenuPlanning`) : la période de la page (année, trimestre ou période de l'EDD, par portail depuis `BarreDeGrille`), « Signaler une absence » (`MesAbsences` en feuille), « Comment ça marche » (`/guide#planning`). Les vues (Paix · Fidélité · Bonté, classes de l'EDD, volets du Campus) restent dans la rangée : nouvelle prop `vues` de `BarreDeGrille` (rendu éteint inchangé : vues puis le reste, dans le même ordre). « Seulement mes dates » au-dessus de la grille (`PlanningGrille`) : « n sur m ce trimestre », nom de planning du compte (plus de champ de nom dans l'App), retenu par adresse de planning, éteint et grisé sans aucune de mes dates. « À remplir » en rouge pour une case obligatoire vide d'un dimanche à venir (pas les passés, ni Sainte cène, traduction, percussion). **Bug vu** : `estMoi` cherchait le nom comme sous-chaîne (« Léa » surlignait « Léandre ») → allumé, `porteLeNom` (nom entier) ; éteint, inchangé (comportement en ligne). Gestes de la grille : seulement au Back-Office (`gestion`), où rien ne change. |
| 12/12/2026 | E3 — Mes dates | 51bbacf | `navigation-2-mes-dates` 12/12 (3 appareils) ; éteint : pages-en-grand-mes-services, pages-en-grand-setlists, setlist-g, setlist-partage, agencement-v18-moi, 446/446 hors 132 sautées d'avance | `/mes-services` allumé (`MesDatesNav2`, `src/components/navigation2/MesDates.tsx`) : « Mes dates », retour « ‹ Accueil », n à venir, la liste de Mes services en une colonne (alignée sur le titre en grand) ; une ligne ouvre la feuille de la date (date, service, rôles, heure et lieu, `CarteEquipe`, puis « Ouvrir la setlist » ou « Voir dans le planning »), centrée en grand ; fermer revient à `/mes-services`. `/mes-services/[date]` (avec ou sans barre finale, `?service=`…) ouvre la même liste, feuille ouverte ; `DetailService` n'est plus rendu allumé. La page d'une setlist gagne l'équipe sous les chants en un volet (`EquipeDeSetlist`, sortie d'`ApercuSetlist` sans changement de rendu). |
| 12/12/2026 | E4 — Louange et Église | 6cf55ab | `navigation-2-louange` 12/12 (3 appareils) ; éteint : voir la ligne C1 (une course pour E4, D1 et C1) | Setlists : ligne « point et nom du service », puis « présidence · n chants » (`SetlistCard`, une fête garde ses lignes) ; **BUG-06** : « Mes services », le menu des services et « Sélectionner » sur une seule rangée qui défile de côté (test à 320 px : même ligne, aucun débordement de page, aucun libellé coupé). Page d'une setlist au téléphone : une rangée de boutons libellés sous l'en-tête (Louange ou Jouer selon T9, Accords, Modifier pour qui peut, Partager), le reste dans « … » de la barre, inchangée. Église : « + Nouvel évènement » et « Réserver une salle » dans l'en-tête à toutes les tailles (rond de 44 px au téléphone), plus de pilule en bas de liste. **Décisions déléguées, 12/12** : Chants garde sa rangée Tous · FR · 中文 · Thème et son compteur, déjà conformes ; pas de « Plus » sur la liste des chants, qui n'aurait qu'une entrée (Statistiques, réservée à quelques comptes) à côté de « Proposer un chant » déjà là — écart avec la planche ; la fiche d'un évènement reste une page empilée (l'adresse `/evenements/<id>` des notifications l'ouvre telle quelle), avec « S'inscrire » inchangé et « Ajouter à mon calendrier » (C1) — écart avec la planche, qui la montre en feuille ; la carte de la fête (« Réserver un créneau », « Voir la fête ») et la liste du mois existaient déjà. |
| 12/12/2026 | D1 — Mode dimanche | 3e9d41a | `navigation-2-dimanche` 36/36 (3 appareils ; règles sans navigateur et horloge simulée) ; éteint : voir la ligne C1 | Le dimanche de 8:00 à 17:00 (`enModeDimanche`), l'Accueil remplace « Ton prochain service » et « Ce dimanche » par le mode dimanche (`ModeDimanche`) : « Maintenant · en cours » (nom, heures, salle, barre de progression, « Ton rôle : … », « Jouer » ou « Mode louange » aux musiciens s'il y a une setlist du culte, sinon « Setlist du culte », puis « L'équipe » en feuille), « Ensuite aujourd'hui », « Tout le dimanche » (les lignes de Ce dimanche). Logique pure dans `src/lib/accueil/dimanche.ts` : `tempsDeGroupeDe` (le planning l'emporte sur `groupeDe` ; Intergroupe pour tous ; un dimanche Interfranco, Amour et Joie gardent leur groupe dans la salle du jour ; sans groupe, « Temps de groupe » sans salle ; Amour et Joie sans équipe), `creneauxDuDimanche`, `momentDuDimanche` ; `tempsDeGroupe(variante)` exporté de `src/lib/salles/emploi.ts`. Variante du jour lue sur les lignes de Ce dimanche (Interfranco l'emporte, comme `varianteDu`). **Décision déléguée, 12/12** : la Table (10:00) et l'EDD (15:30) n'entrent dans « Maintenant » et « Ensuite » que pour qui y sert ; le culte et le temps de groupe, pour tous. |
| 12/12/2026 | C1 — Calendrier | 92a3f91 | `navigation-2-calendrier` 20/20 (fichier et lien sans navigateur ; téléchargement réel sur la fiche) ; éteint, pour E4, D1 et C1 : 1 146 passés, 145 ignorés, 1 instable (`agencement-v18-calendrier.spec.ts:393`, ordinateur, premier test après un démarrage à froid, Back-Office non touché ; relancé 3/3) — `agencement-v18-calendrier`, `evenements`, `evenements-2027`, `evenements-equipe`, `salles-liste`, `salles-reserver`, `pages-en-grand-setlists`, `setlist-bibliotheque`, `setlist-suppression-groupee`, `setlist-g`, `planning-accueil` | Sur la fiche d'un évènement daté (pas une info ni une réunion), « Ajouter à mon calendrier » ouvre une feuille Apple · Google · Autre (`AjouterAuCalendrier`). Apple et Autre téléchargent un `.ics` d'un seul évènement fait dans le navigateur (`src/lib/calendrier/evenement.ts` : `VTIMEZONE` Europe/Paris, `DTSTART`/`DTEND` en `TZID=Europe/Paris`, une heure par défaut sans heure de fin, journée entière sans heure, `SUMMARY`, `LOCATION`, `DESCRIPTION` avec l'adresse de la fiche, texte échappé et lignes pliées à 75 octets) ; Google : `calendar.google.com/calendar/render?action=TEMPLATE` avec les mêmes champs et `ctz=Europe/Paris`. Rien côté serveur. Fait dans la session (tâche courte) plutôt que par `/tranche`. C2 (abonnement « Mes dates ») hors lot. |
| 12/12/2026 | F1 — Finition | (ce commit) | `navigation-2-finition` 18/18 et tous les `navigation-2-*` 168/168 (3 appareils) ; éteint : `barre-chant`, `chants-deux-volets`, `page-chant-reglages`, `planning-export-modele`, `planning-groupes-grille`, `notifications-une-passe`, `planning-accueil`, `retouches-v18-ra` 215 passés, 96 ignorés, 1 échec **antérieur au lot** (`barre-chant.spec.ts:56`, ordinateur, chant 中文 « 一生爱你 » : la rangée du chant déborde de 12 px ; même échec, même valeur, sur `b4a7621~1`, avant le lot) — signalé, page d'un chant hors lot | **BUG-04** — où : `SongDetailClient.tsx` (retour de la fiche d'un chant) ; cause : `lastListPath`, écrit par toute page de setlist, était relu par n'importe quel chant ouvert ensuite ; correction (interrupteur allumé) : un clic sur un lien de chant retient la page d'origine (`RetenirNav2`, `retenirOrigineChant`), le retour y renvoie avec son nom (`origineDuChant` : Accueil, Mes dates, Setlists, Planning, Évènements, Profil, Chants) ; test : une setlist vue puis un chant ouvert depuis la liste revient à « Chants », un chant ouvert depuis l'Accueil dit « Accueil ». **BUG-10** — où : Accueil, mode dimanche, Mes dates ; cause : noms de services et rôles écrits à part dans chaque écran, rôles laissés en français en 中文 ; correction : `src/lib/planning/libelles.ts` (`libelleDuService` : Culte Franco, Prépa. Table, Petit déj comme les onglets, sinon `nomDuService`), rôles par `libelleRole` ; test : en 中文 la carte du prochain service dit 法语崇拜 et 钢琴. **Fidélité 14:30** (§ 5.4, Timothée 12/12) — où : `planning/groupes/page.tsx:115`, `planning.horaires.fidelite` ; cause : libellé « 13:00 à 14:00 » ; correction : la page lit l'heure des groupes pour tous, le libellé passe à 14:30 en FR et 中文 — **hors interrupteur** (c'est une donnée fausse, pas la navigation) : l'export du modèle Fidélité dit aussi 14:30, et `planning-export-modele.spec.ts` attend désormais 14:30 (2 lignes) ; test : `navigation-2-finition`. **BUG-05** — où : `Cloche.tsx:76` ; cause : `items-center` du menu sur le lien `asChild` ; correction (allumé) : `items-start` ; test : titre et sous-titre partent du même bord. **BUG-02** — vérifié : la nouvelle Accueil montre un squelette pendant la lecture et « Données à venir » seulement après (test avec un Sheet lent de 2,5 s) ; l'ancienne page n'est pas touchée (signalé). **BUG-03** — non reproduit : le compteur ne se remet pas à zéro après un échec ; signalé : une source qui rend `[]` sur une erreur (`setlists.ts:339`, `notifications.ts:52`, `evenements.ts:122`) laisse avancer le curseur de la cloche, qui peut alors perdre des éléments — à corriger hors lot (le chemin éteint en dépend). **BUG-07** — dans le Back-Office (`src/app/back-office/calendrier/CalendrierClient.tsx:386, 463`), hors lot : signalé, chemin corrigé au § 7. **BUG-09** — non reproduit sous l'interrupteur (« … » du planning en Popover non modal). Accent de « Église » dans la barre latérale : non coupé à 820, 1 080 et 1 280 px (captures ×3). Signalés, hors lot : `src/components/admin/libelles.ts` et les textes des notifications gardent leurs propres libellés de services ; « Église » et « église » selon les écrans (décision de Timothée) ; l'ancien « Ce dimanche » (`CeDimanche.tsx`) garde « Données à venir » pendant la lecture. Écarts avec la planche : voir la ligne E4 (pas de « Plus » sur Chants ; fiche d'un évènement en page empilée). |
| 12/12/2026 | Fin de lot — relecture | 888d0b4 | tous les `navigation-2-*` 295/295 sur les **cinq** projets (inscrits à `SPECS_GRAND_ECRAN`, critère N1 « aux quatre dispositions ») ; éteint : `agencement-barre-reduite`, `agencement-groupes`, `agencement-v18-planning`, `pages-en-grand-mes-services`, `connexion`, `planning-groupes-grille`, `notifications-une-passe`, `planning-export-modele` (tous les projets) 589 passés, 113 ignorés, 2 échecs **antérieurs au lot** (`agencement-groupes.spec.ts:248`, téléphone, Setlists clair et sombre : la page défile de 38 px dans le vide ; même échec, même valeur, sur `b4a7621~1`) — signalés | Relecture `relecteur` sur les neuf commits du lot, contre-vérifiée (11 constats confirmés, 1 réfuté) ; regard sur 140 captures (FR et 中文, clair et sombre, cinq tailles, semaine et dimanche). Corrigés : **V4** « Seulement mes dates » allumé au départ (`BarreDeGrille.tsx`, la grille l'éteint seule sans aucune de mes dates) ; test réécrit : retenu par page, Groupe Paix sans mes dates → bascule éteinte et grisée, Campus « 1 sur 2 » sans « ce trimestre » (`nav2.nSurMSansPeriode`, Campus à l'année, EDD par période) ; deux blocs sur Campus (matin, soir), chacun compte sa grille : gardés (décision déléguée, 12/12). **App installée** : `start_url` `/accueil/` interrupteur allumé (`manifest.ts`) ; une app déjà installée garde `/planning/`. **Mode dimanche figé** : l'Accueil se redessine chaque minute et au retour au premier plan (`useMinuteQuiPasse`) ; test : 10:50 → 13:10 → 17:05 sans recharger. **`.ics`** : le point-virgule n'était pas échappé (`"\;"` vaut `";"` en JS) ; test corrigé. **Connexion** : `from=/\ailleurs` passait la garde (le navigateur le lit comme une autre origine) ; garde `^/(?![/\\])` — avant le lot, `from` n'était pas filtré du tout : changement hors interrupteur, voulu. **« Eglise » sans accent** dans la barre latérale réduite (tablette couchée) : `line-clamp` à 11 px de hauteur de ligne coupait l'accent ; 3 px de marge haute (`BarreLaterale.tsx`, hors interrupteur : le même défaut existe interrupteur éteint). **Rangée d'actions d'une setlist** au téléphone : « Partager » sortait de l'écran à 412 px ; boutons à parts égales, icônes de Modifier et Partager masquées sous 440 px. **« Prépa. Table » en français** dans Mes dates en 中文 : `ListeMesServices` lit `libelleDuService` interrupteur allumé ; test. Tests : noms recoupant `data.ts` remplacés (Ombeline V., Tancrède D., Gwenola W.). **Signalés, hors lot** : la visite de première ouverture décrit l'ancienne navigation (hors lot : « première ouverture en quatre écrans ») ; noms de salles non traduits en 中文 (donnée `SALLES[].nom`, comme dans Salles) ; page Église en grand sans évènement : carte réduite au lien « Comment ça marche ? » (identique interrupteur éteint) ; Setlists en grand : « Mon prochain service » deux fois et sections des aperçus en français en 中文 (aperçu d'avant le lot) ; « Cette semaine » dessiné autrement selon la taille (grille d'avant le lot) ; `barre-chant.spec.ts:56` (voir F1). |
| 12/12/2026 | Bugs de fin de lot — 1. Visite | c6599f8 | `navigation-2-profil` (nouveau test : « Où trouver quoi » liste Accueil, Planning, Louange, Église, Profil, Back-Office ; ni « Moi » ni « sélecteur » ; dernier écran « Profil › Aide ») | **Où** : `src/components/onboarding/Accueil.tsx` (`ONGLETS`), `accueil.ou.*`, `accueil.notifs.*`, `accueil.fin.texte`. **Cause** : la visite n'avait que les textes de l'ancienne barre (Chants, Setlists, Évènements, Moi, sélecteur App ↔ Back-Office). **Correction** (interrupteur allumé seulement) : `ONGLETS_NAV2` (Accueil, Planning, Louange, Église, Profil en cercle ; Église absente back-office coupé, comme la barre), `accueil.ou2.*`, Back-Office « depuis le profil, dans Mes applis », `iphoneProfil`, `erreurProfil`, `fin.texteProfil` (« Profil › Aide › Revoir la visite ») ; l'extrait filmé de l'ancienne barre n'est plus montré. Les cartes par rôle et leurs extraits ne changent pas (visite en quatre écrans : hors champ). |
| 12/12/2026 | Bugs de fin de lot — 2. Curseur de la cloche (BUG-03) | 9cabfe2 | `notifications-une-passe` (nouveau test : setlists en 500 à la première passe, une notification plus récente arrive ; 10 min plus tard la setlist revient) — rouge sans la correction (« 1 » au lieu de « 2 »), vert avec | **Où** : `getSetlistsSince` (`setlists.ts`), `getNotifsSince` (`notifications.ts`), `getEvenementsSince` (`evenements.ts`), lus par `useNotifications`. **Cause** : une lecture en échec rendait `[]` ; les autres sources faisaient avancer `latestTs` au-delà de ce qui n'avait pas été lu. **Correction** : ces trois fonctions (seule la cloche les appelle) lèvent sur une réponse en échec ; la passe s'arrête sans toucher ni aux éléments ni au curseur. **Hors interrupteur** : même hook éteint et allumé. |
| 12/12/2026 | Bugs de fin de lot — 3. BUG-07 | — | mesure du défilement horizontal du document et de tout élément défilant, `/back-office/calendrier`, Mois et Agenda, FR et 中文, à 320, 393 (téléphone), 820 et 1 080 (tablette), 1 280 et 1 440 px (ordinateur), interrupteur éteint et allumé, 36 mesures ; captures regardées ; `debordement-back-office` vert | **Non reproduit**. Le brief (§ BUG-07 : « barre de défilement horizontale en bas » du Calendrier de Gestion) : `scrollWidth` = `clientWidth` du document partout. Seul élément qui défile de côté : la rangée des filtres au toucher (`data-testid="filtres-calendrier"`, l. 386), voulue, barre masquée (hauteur de barre 0) ; rien à l'ordinateur (`overflow-x-clip`, l. 463). Rien changé. |
| 12/12/2026 | Bugs de fin de lot — 4. Noms des salles en 中文 | 7bd1c92 | `salles-liste` (中文 : 大厅, 信实教室…, plus de « Salle »), `salles-annulation` et `programme-scene` (notifications en 中文 : 大厅), `navigation-2-accueil` (feuille de Ce dimanche : « 10:30 – 12:00 · 大厅 ») | **Où** : `SALLES[].nom` (`src/lib/salles/salles.ts`) lu tel quel par `libelleSalle` (`horaires.ts`), Salles (liste, grille, journée, feuille), `ChampSalle`, `RefusSalle`, `Deplacer`, `lieuAffiche` (fiches d'évènement et de réunion), `conflit.ts`, `annulation.ts`. **Cause** : décision AR9 (« noms en français dans les deux langues »), déléguée, corrigée par Timothée. **Correction** : `nomZh` sur chaque salle (大厅, 信实教室, 和平教室, 仁爱教室, 恩慈教室, 中班教室, 打印室, 会议室 ; 小班, 大班, 高班 restent l'autre nom), `nomSalle(id, langue)`, `nomAvecAutre` et `lieuAffiche` prennent la langue. Identifiants et `lieu` stocké inchangés. **Hors interrupteur**. Le chinois est une proposition, à relire par Timothée. |
| 12/12/2026 | Bugs de fin de lot — 5. Église en grand sans évènement | 3db7db7 | `pages-en-grand-evenements` (agenda vide : en deux volets, le message dans la liste, pas de volet de droite), `navigation-2-finition` (membre, cinq projets : message dans la carte avec « Comment ça marche ? », avant lui) ; captures aux quatre dispositions et 1 440 px, FR et 中文 | **Où** : `src/app/evenements/CalendrierClient.tsx`. **Cause** : en grand, le message vide n'allait qu'au volet de droite (Q3) ; la carte de gauche ne gardait que le lien du guide. **Correction** : rien à ouvrir à droite (`rienAOuvrir` : ni fiche, ni entrée du Sheet, ni fête) → `colonneSeule`, le message dans la carte de la liste. Téléphone et tablette portrait inchangés. **Hors interrupteur** (même défaut éteint). |
| 12/12/2026 | Bugs de fin de lot — 6. Setlists en grand | eb16ef1 | `pupitre-onglet` (deux nouveaux tests, rouges sans la correction : titre réservé aux lecteurs d'écran et première ligne du bloc à hauteur de la liste ; en 中文 les vignettes disent 主歌, ni Couplet, Refrain, Pont) ; captures FR et 中文, cinq tailles | **Où** : `src/components/setlists/Pupitre.tsx`. **Cause** : en deux volets, le titre « Mon prochain service » du bloc répétait la rangée de gauche (parcours de l'œil du 13/11, n° 11) et poussait le bloc sous le haut de la liste ; les vignettes écrivaient `s.name` brut. **Correction** : titre en `sr-only` en disposition « grand » ; sections par `formatSectionName` (comme la page d'un chant). La liste d'une setlist garde ses abréviations (C1, R…), les mêmes dans les deux langues par décision du 14/09. **Hors interrupteur** (même défaut éteint). |
| 12/12/2026 | Bugs de fin de lot — 7. « Église » / « église » | (commit suivant) | `acces-migration`, `equipes-coordination`, `acces-organigramme`, `visite-par-role`, `back-office-admin` sur les trois appareils : 441 passés, 2 instables (`back-office-admin.spec.ts:112, 133`, ordinateur, 6/6 au rejeu) | Inventaire : « Église » comme nom d'écran (onglet, titre, sélecteur, type, lieu), « l'église » minuscule dans ~25 phrases, « l'Église » majuscule dans 6. **Règle (Timothée, 12/12 : « passe les 6 textes en « l'église » minuscule »)** : « Église » seulement comme nom d'écran, « l'église » dans toute phrase. Corrigés : `accueil.toutLEglise`, `acces.ouvre.comiteOrga`, `acces.ouvre.coordination`, `acces.ouvre.notifierTous` (`fr.json`), `src/lib/acces/migration.ts:366`, `src/lib/acces/repriseResponsabilites.ts:68` ; deux specs alignées. Les commentaires du code ne changent pas. |
| 12/12/2026 | Bugs de fin de lot — vérification | (ce commit) | tsc ; lint 0 erreur (`.next-nav2/` ajouté aux exclusions d'ESLint : 661 erreurs venaient de la sortie du serveur de test) ; allumé : tous les `navigation-2-*` 310/310 sur les cinq projets ; éteint : 20 specs touchées et voisines (`notifications-une-passe`, `salles-*` ×7, `programme-scene`, `pages-en-grand-evenements`, `evenements`, `-2027`, `-fete`, `pupitre-onglet`, `pages-en-grand-setlists`, `debordement-back-office`, `visite-par-role`, `extraits-visite`, `calendrier-deplacer`, `agencement-groupes`) 1 704 passés, 258 ignorés, 28 échecs : 18 dans quatre tests 中文 des salles qui attendaient les noms en français (AR9) — mis à jour (`salles-evenement` ×2, `salles-gestes`, `salles-reserver`), 29/29 ; 7 `calendrier-deplacer.spec.ts:206, 615` **antérieurs** (mêmes échecs sur 3012752, avant ces corrections : créneaux de scène, non touchés) — signalés ; 2 `agencement-groupes.spec.ts:248` (téléphone, connus, voir la fin de lot) ; 1 instable (`pages-en-grand-setlists.spec.ts:143`, ordinateur, 6/6 au rejeu). Captures regardées : visite (téléphone et ordinateur, FR et 中文), Église vide et Setlists (cinq tailles, FR et 中文), Calendrier du Back-Office (BUG-07). Polices : `build-fonts.py` relancé, aucun caractère nouveau. Pas de Mac ni de simulateur iOS dans cette session cloud : la vérification sur iPhone et iPad reste à faire en local. |
| 12/12/2026 | Relecture adversariale — corrections | d9ec071e, puis (ce commit) | `connexion` et `garde-git` 252 passés (cinq dispositions pour `connexion`) ; suite du 12/12 au soir, 13 specs touchées et voisines sur les trois appareils (cinq dispositions là où elles tournent) : 1 493 passés, 191 sautés par leurs conditions, 3 échecs qui sont un seul test (`inscription-invites.spec.ts:183`, ×3), corrigé puis rejoué 108/108 ; allumé : `navigation-2-accueil`, `navigation-2-calendrier` dedans | **Rectifie la ligne « Fin de lot — relecture »** : `from` n'était pas réduit à un chemin du site (« /<tab>/hôte » et « /<retour ligne>/hôte » passaient la garde et menaient à un autre site après la connexion ; aucun test). Corrigé : la page lit l'adresse comme le navigateur (`new URL`) et ne garde que chemin, recherche et ancre d'une adresse de la même origine ; sept formes testées (`connexion.spec.ts`). Mineurs : le lieu d'un évènement posé dans une salle de l'église se lit dans la langue de l'app sur « Bientôt dans l'église », « Ce dimanche », la fiche du Back-Office et le Calendrier (`lieuAffiche`, comme les cartes) ; `rienAOuvrir` attend la lecture du Sheet (plus de colonne seule puis deux volets) ; `tsconfig.json` connaît `.next-nav2` (le serveur de test ne le réécrit plus) ; `CLAUDE.md` : ports 3100 à 3103. Safari d'iPhone et d'iPad : non vérifié (session cloud). |

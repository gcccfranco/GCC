# Audit des pages du site — 29 novembre 2026

Demande de Timothée (29/11/2026, capture iPhone de la page d'un service, `Moi › Mes services › Dimanche 29 novembre`) :
« Audit le site, je trouve qu'il y a trop de pages qui ne servent à rien y'a des choses qui se répètent c'est dur de
trouver des choses par exemple cette page je pense qu'elle peut être supprimé ça fait trop redondant ».

Aucun code n'a été touché. Chaque proposition attend une décision, puis une planche, une spec et un go.

## En bref

1. **Le site compte 77 adresses, dont 13 ne font que rediriger** vers une autre. Il reste 64 écrans réels : 27 dans
   l'App, 14 pour la louange et les musiciens, 23 au Back-Office.
2. **Le vrai défaut n'est pas le nombre de pages, c'est qu'une même information a plusieurs maisons.** « Mon prochain
   service » se lit à six endroits, « mes tâches » à quatre, « mes équipes » à quatre, les réglages de notifications à
   deux. On ne sait plus où est l'original, donc on cherche.
3. **La page de la capture peut partir** : tout ce qu'elle montre existe ailleurs, à une exception près au téléphone
   (la carte de l'équipe), qui se déplace en une retouche. Détail au § 1.
4. **Cinq fusions suffiraient à retirer une dizaine d'écrans** sans rien perdre : la page d'un service, Profil dans
   Moi, les deux pages Équipes, les fiches en double entre l'App et le Back-Office, Interfranco et Intergroupe.
5. **Je n'ai pas les chiffres de fréquentation** (la base n'est pas lisible depuis une session cloud). L'écran
   `Back-Office › Usage` les a, et marque déjà les écrans « Candidate au retrait » : à regarder avant de trancher.

## 1. La page de la capture : `/mes-services/[date]`

Ce qu'elle affiche (`src/components/mesServices/DetailService.tsx`) et où la même chose existe déjà :

| Bloc de la page | Existe déjà dans |
| --- | --- |
| Date, service, mon rôle, « Aujourd'hui » | la liste `Mes services` (une ligne par service) ; la carte « Pour moi » en tête de `Planning` ; l'aperçu « Mes services » de `Moi` |
| « L'équipe de ce service, d'après le planning » | la ligne du dimanche dans `Planning › Culte` (nom surligné, « Mes dates ») ; l'aperçu de la setlist dans `Setlists`, mais sur tablette et ordinateur seulement (`ApercuSetlist.tsx:135`) |
| « La setlist de ce service » : chants, tonalités, Ouvrir, Mode Louange | la page de la setlist ; la carte « Pour moi » de `Planning` (mêmes chants, mêmes deux boutons, `PourMoi.tsx:95-125`) |
| Répétition (Campus) : date, heure, lieu | la liste `Mes services` |

Ce qu'on perdrait en la supprimant telle quelle :

- **Au téléphone, l'équipe et les chants sur un même écran.** La page de la setlist n'affiche pas l'équipe au
  téléphone. Remède : poser la carte d'équipe (composant existant, `CarteEquipe`) sur la page de la setlist.
- **Les services sans setlist** (sono, PPT, école du dimanche, petit déjeuner) : la page ne montre alors que l'équipe,
  déjà lisible dans la grille du planning.
- En grand écran, `Mes services` est en deux volets (liste à gauche, cette page à droite) : le volet de droite
  serait à remplacer (l'aperçu de la setlist, qui existe) ou la liste passerait en une colonne.

**Verdict : d'accord avec toi, elle est redondante.** Proposition : toucher un service dans la liste ouvre
directement sa setlist (qui gagne la carte d'équipe au téléphone) ; un service sans setlist ouvre la grille du
planning à sa date. Un écran et un niveau de navigation en moins sur le chemin du dimanche.

## 2. Ce qui se répète

| Information | Où on la trouve aujourd'hui | Nombre |
| --- | --- | --- |
| **Mon prochain service** (date, rôle, chants) | `Planning` (carte « Pour moi ») · `Moi` (aperçu « Mes services ») · `Mes services` (liste) · page d'un service · `Setlists` (filtre « Mes services ») · `Planning › Culte` (« Mes dates ») | 6 |
| **Ouvrir la setlist / Mode Louange du dimanche** | carte « Pour moi » · page d'un service · `Setlists` (aperçu) · page de la setlist | 4 |
| **Mes tâches** | `Moi` (aperçu) · `Tâches` (« À faire pour moi ») · page d'une équipe (bloc Tâches) · `Back-Office › À faire` | 4 |
| **Mes équipes** | `Moi` (carte) · `Profil` (même carte, `profil/page.tsx:186`) · `Équipes` · `Back-Office › Équipes` | 4 |
| **Organigramme et liste des équipes** | `/equipes` et `/back-office/equipes` (mêmes blocs) ; page d'une équipe en double (`PageEquipe`, une option `backOffice`) | 2 × 2 |
| **Réglages de notifications** | `Moi › Réglages` et `Profil` (`PushToggle`, `profil/page.tsx:178`) | 2 |
| **Fiche d'un évènement, d'une réunion, d'une tâche** | même composant à deux adresses, App et Back-Office (`EvenementClient`, `FicheTache`) | 2 chacune |
| **Agenda de l'église** | `Église` (App) et `Back-Office › Calendrier` | 2 |
| **Grilles du planning** | `Planning › Culte, Table, Groupes, EDD, Campus…` (App) et `Back-Office › Planning` | 2 |
| **Statistiques** | une seule page, quatre entrées, plus un résumé « Mes présidences » dans `Moi` | 1 (sain) |

Deux causes reviennent :

- **Les aperçus** ajoutés pour gagner un toucher (`Pour moi`, les cartes de `Moi`) ont fini par recopier la page
  qu'ils annoncent. La carte « Pour moi » fait à elle seule le travail de la page d'un service.
- **Le Back-Office a été construit à côté de l'App**, pas à sa place : équipes, tâches, évènements et calendrier
  existent des deux côtés, avec le même composant et une option. Un responsable voit donc tout en double.

Et un défaut de repère : la carte « Pour moi » est dans l'onglet `Planning`, mais elle mène à `Mes services`, qui
allume l'onglet `Moi` (`navigation.ts:41`). On change d'onglet sans l'avoir demandé ; au retour, on ne sait plus où
on était. `Mes services` parle de planning : sa place naturelle est dans `Planning`.

## 3. Propositions, de la plus utile à la moins utile

| N° | Proposition | Écrans en moins | Ce qu'on perd | Taille |
| --- | --- | --- | --- | --- |
| **P1** | **Supprimer la page d'un service** ; la liste mène à la setlist (avec la carte d'équipe au téléphone), ou à la grille s'il n'y a pas de setlist. | 1 | rien après la retouche | petite tranche |
| **P2** | **Ranger `Mes services` dans `Planning`** (un onglet du rail, à côté de Culte, Table, Groupes) et retirer l'aperçu « Mes services » de `Moi`. `Planning` devient l'unique maison de « quand je sers ». | 0 (1 aperçu) | l'aperçu dans Moi | tranche + planche |
| **P3** | **Fondre `Profil` dans `Moi`** : `Moi` garde identité, absences, réglages, aide ; les notifications et « Mes équipes » n'apparaissent plus qu'une fois. | 1 | rien | tranche + planche |
| **P4** | **Une seule page Équipes** et une seule page par équipe : la même adresse pour tous, les commandes de gestion selon les droits. Le bloc Tâches d'une équipe remplace `Tâches` côté App, ou l'inverse. | 2 à 3 | rien | lot (droits, liens des notifications) |
| **P5** | **Une seule fiche** par évènement, réunion et tâche (adresse unique, boutons de gestion selon les droits) au lieu d'une adresse App et d'une adresse Back-Office. | 3 | rien | lot |
| **P6** | **Interfranco et Intergroupe sur un seul onglet « Inter »** : les deux pages rendent déjà le même composant et lisent chacune les deux sources (`PageDatesChoisies`). | 1 | rien | retouche |
| **P7** | **Ménage des redirections** : 13 adresses ne font que renvoyer ailleurs (liste en annexe). Invisibles pour les membres ; à retirer une fois vérifié qu'aucune notification ancienne ni raccourci n'y mène. | 0 visible | rien | retouche |
| **P8** | **`Ton avis sur le site`** (questionnaire) : à retirer s'il a fini de servir ; il occupe une ligne de `Moi`, une du menu du compte et un onglet de `Back-Office › Messages`. | 2 | les réponses futures | retouche |

P1 seul répond à ta capture. P1 + P2 + P3 règlent l'essentiel de « c'est dur de trouver » côté membre : `Planning`
dit quand je sers, `Setlists` dit ce qu'on chante, `Moi` ne garde que mon compte et mes réglages.

P4 et P5 sont plus lourds (droits, liens des notifications déjà envoyées) et touchent le Back-Office, que seuls les
responsables voient : à faire après, si le double affichage te gêne aussi de ce côté.

## 4. À garder tel quel

- **Les cinq onglets** Chants · Setlists · Planning · Église · Moi : chacun a un sujet net.
- **La liste `Mes services`** : c'est le seul endroit qui réunit tous mes services, tous plannings confondus, passés
  compris. C'est sa page de détail qui est en trop, pas elle.
- **La carte « Pour moi »** en tête de `Planning` : le raccourci du dimanche (chants, Ouvrir, Mode Louange).
- **L'espace Musiciens** (Accords, Harmonie, Théorie, RD-2000) : quatre sujets distincts, aucun doublon trouvé.
- **Statistiques** : une page, plusieurs portes d'entrée ; c'est le bon modèle.
- **Guide** : une page, une entrée dans `Moi`.

## 5. À trancher par Timothée

1. **P1** : on supprime la page d'un service comme proposé (la liste mène à la setlist, qui gagne l'équipe au
   téléphone) ? *Recommandé : oui.*
2. **P2** : `Mes services` déménage de `Moi` vers `Planning` ? *Recommandé : oui ; c'est un changement d'organisation,
   donc planche d'abord.*
3. **P3** : `Profil` disparaît au profit de `Moi` ? *Recommandé : oui, même planche que P2.*
4. **P4, P5** : on s'attaque aussi aux doubles App / Back-Office, ou on s'arrête au côté membre pour l'instant ?
   *Recommandé : plus tard, après avoir regardé `Back-Office › Usage`.*
5. **P8** : le questionnaire sert encore ? **Tranché par Timothée le 29/11/2026 : « la section ton avis on peut la
   retirer ça sert à rien ».** Décision prise, pas encore un go : le retrait touche plus de trois fichiers (Moi, menu
   du compte, page, onglet de `Back-Office › Messages`, libellés, tests), il passe par une courte spec.

## Suite (29/11/2026)

Timothée : « Montre moi à quoi ça va ressembler après les modifications que tu vas faire », puis « Fait pour toutes
les modifications ». Deux planches avant / après lancées (`/planche`) : `docs/planches/planche-moins-de-pages.html`
(P1 à P3) et `docs/planches/planche-moins-de-pages-suite.html` (P4, P5, P6, P8 ; P7 ne se voit pas à l'écran).

Les deux planches sont rendues (29/11), reprises une fois après la critique (lecture au téléphone : avant et après
empilés, autres pistes repliées ; prénoms inventés). Pistes recommandées par l'équipe design, à valider par Timothée :

- **P1 à P3** : piste A, « Mes services » devient un onglet de Planning, juste après Accueil ; la setlist porte la
  carte « L'équipe de ce service » sous les chants ; `Moi` reprend le profil (compte modifiable sur place, absences).
- **P4, P5** : piste A, « la carte de gestion en tête » : une seule adresse par page, et qui a le droit voit sa carte
  de gestion au-dessus de ce que lit tout le monde.
- **P6** : une grille « Inter », un filtre Les deux · Intergroupe · Interfranco.
- **P8** : « Ton avis » retiré de Moi, du menu du compte et de `Back-Office › Messages`.

Questions à trancher : section « Questions » de chaque planche (9 pour la première, 7 pour la seconde).

## Méthode et limites

- Lecture du code sur la tête de `main` (`679f3bb`) : trois inventaires (App, Back-Office, navigation et louange),
  puis vérification à la main des points repris ici. Rien n'a été regardé à l'écran dans cette passe.
- Non vérifié : le contenu fin des formulaires et des pages Harmonie ; si la grille du planning s'édite à la fois
  dans l'App et au Back-Office ; les destinations des notifications déjà envoyées (à vérifier avant P7).
- Pas de chiffres d'usage : `Back-Office › Usage` (admin) les donne par écran.

## Annexe — les 77 adresses

**App, membre (27 écrans réels)** : `/planning` (accueil : Pour moi, Ce dimanche) · `/planning/culte`, `table`,
`groupes`, `edd`, `campus`, `intergroupe`, `interfranco` · `/evenements` (Église) · `/evenements/[id]` ·
`/evenements/salles`, `salles/[salle]` · `/evenements/scene`, `scene/[fete]` · `/moi` · `/mes-services` · `/mes-services/[date]` ·
`/taches` · `/taches/[equipe]/[id]` · `/equipes` · `/equipes/[id]` · `/profil` · `/guide` · `/questionnaire` ·
`/login` · `/signup` · `/notifier` (reste quand le Back-Office est coupé).

**Louange et musiciens (14)** : `/songs` · `/songs/[slug]` · `/songs/statistiques` · `/setlists` · `/setlists/[id]` ·
`/setlists/[id]/edit` · `/setlists/new` · `/accords` · `/harmonie` · `/harmonie/[fiche]` · `/harmonie/cours` ·
`/harmonie/cours/[id]` · `/harmonie/rd2000` · `/harmonie/rd2000/[n]`.

**Back-Office (23)** : `À faire` · `calendrier` · `planning` (redirige vers le premier onglet), `planning/[cle]` ·
`equipes`, `equipes/[id]`, `equipes/personnes`, `equipes/personnes/sans-compte`, `equipes/responsabilites` ·
`evenements/[id]`, `[id]/modifier`, `nouveau` · `evenements/scene`, `scene/[fete]` · `reunions/[id]`,
`[id]/modifier`, `nouvelle` · `taches/[equipe]/[id]`, `[equipe]/nouvelle` · `messages`, `messages/notifier`,
`messages/questionnaire` · `usage`.

**Redirections seules (13)** : `/` → Planning ou Chants · `/annonces` → Église · `/admin` → Back-Office ·
`/evenements/nouveau` et `/evenements/[id]/modifier` → Back-Office ·
`/taches/[equipe]` → Back-Office · `/back-office/evenements`, `/back-office/evenements/reunions`,
`/back-office/reunions` → Calendrier · `/back-office/taches`, `/back-office/taches/[equipe]` → Équipes ·
`/back-office/planning/sans-compte` → Personnes sans compte · `/back-office/plus` → À faire.

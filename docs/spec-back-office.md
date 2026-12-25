# Spec : lot U6 — Back-Office (sélecteur, menu, Admin fusionnée, tableau de bord, réunions)

Spec écrite le 04/10/2026 ; rien n'est codé. Attend la validation de Timothée, puis son go.

Lot U6 de `feuille-de-route.md` § 3.U (entretien des 03 et 04/10/2026, planche validée, version 10). Lots voisins :
cadre **U4** (`spec-navigation-grand-ecran.md`), statistiques **U7** (`spec-statistiques.md`), calendrier **U8**
(`spec-calendrier.md`), scène **U1** (`spec-scene-saison.md`), planning 2027 **U2** (`spec-planning-2027.md`), petit
déj **U3** (`spec-petit-dej.md`), éditeur **U5 bis** (`spec-editeur-setlist.md`), évènements 2027 **U9**
(`spec-evenements-2027.md`).

## Mots de Timothée

> « Toute la partie back-office dans un nouvel onglet/nouvelle partie du site. Avec un dashboard, calendrier etc…
> Pour avoir une vue globale de ce qui se passe et de ce qu'il y a à faire. Faire en sorte que le Dashboard soit
> personnalisable, avec des widgets et tout. » (03/10/2026, `feuille-de-route.md` § 3.U)

> « je veux faire une super app qui permet aux responsables de faire tout leur back office dessus […] » (20/09/2026)

Réponses au grill du 03/10/2026, mot pour mot : « Le menu complet comme ça ça fait pas trop long ? » (d'où les
8 entrées) ; « il faudrait pouvoir mettre un endroit pour qu'on mette un lien google doc pour qu'on puisse mettre
le récap de la réunion. Mais aussi une section sujet de réunion » ; « les sujets non traités seront affiché en
rouge. et quand ils créeront une nouvelle réunion, on leur demande s'ils veulent reprendre les sujets non
traités, s'ils valident ils sont importés dans la nouvelle réunion. Sinon ils restent en rouge dans l'ancienne
réunion » ; le compte rendu, par « Toutes les personnes de la réunion et les admins ».

## Ce que le code montre (04/10/2026)

- **Admin** (`src/app/admin/page.tsx`, admins seuls, l. 255-266 ; « Membres » par défaut, l. 180) : Réception =
  signalements (l. 475) et propositions de chants (l. 621) ; Inscriptions = création de comptes (l. 761) ; Membres
  = fiche, pôles en lecture, droits Équipes, plannings, évènements, notifications (l. 794-1075) ; Planning = import
  du Sheet (l. 1078), noms sans compte (l. 1106) ; Équipes = import de l'organigramme (l. 1137) ; Questionnaire (l. 1205).
- **Notifier** (`src/app/notifier/page.tsx`) : admins et droits `notify` ; modes notification et « Publier » un
  trimestre (l. 50, 210). Sa destination « Annonces » (l. 22) mène à `/annonces`, en 404 en ligne.
- **Entrées** : barre du bas Chants · Setlists · Planning · Évènements · Moi, « Moi » couvrant `/taches`,
  `/notifier`, `/admin` (`MobileTabBar.tsx:18-24`) ; Tâches, Équipes, Notifier, Administration dans la barre du
  haut (`Navbar.tsx:236-241, 340-344, 356-365`) et dans Moi (`moi/page.tsx:61, 65-69, 79-84`).
- **Droits du profil** (`types/user.ts:51-71`) : `serviceRoles`, `annonces`, `notify`, `equipes` (booléen),
  `poles` (da, media, orga, evenement), `plannings`. **`polesDe` donne le pôle Louange à quiconque a un rôle de
  service** (`access.ts:44-50`). Les équipes Louange, EDD, Régie, Traduction, Développement ne donnent aucun pôle
  (`equipes/organigramme.ts:24-38`) ; le référent est un booléen par membre d'équipe (`types/equipe.ts:15`).
- **Profil verrouillé** : `users/{uid}` ne se modifie que par un admin (`firestore.rules:91`) ; chacun écrit ses
  réglages dans un document à lui (`notifPrefs/{uid}` l. 356-359, `onboarding/{uid}` l. 365-367) ; les équipes
  n'écrivent dans le profil que par `recalculerPoles` (`equipes/serveur.ts:33-50`, Admin SDK).
- **Réunion** = évènement `pour: "pole:<pôle>"` (`types/evenement.ts:12`) : vue par les membres du pôle,
  l'organisateur, les admins (`access.ts:120-132`) ; créée par un membre du pôle (`firestore.rules:180-186`),
  modifiée par l'organisateur et la coordination (l. 187-190) ; sans inscription (`EvenementForm.tsx:73-74`) ;
  dupliquée par `?from=`, sans les dates (`EvenementClient.tsx:85`) ; ni sujets ni compte rendu.
- **Rappel du matin** (`api/cron/reminders/route.ts`) : tâches et ouvertures fondues dans la notification de
  service (l. 236, `avecLignes`) ; mais **la veille d'un évènement, réunions comprises, part à part** (l. 291-318).
- **Divers** : `BACK_OFFICE` (`lib/backOffice.ts:5`) met les pages en 404 (`taches/layout.tsx:7`), patron de
  redirection `annonces/page.tsx`, adresses de `back-office-coupe.spec.ts:56` ; `@dnd-kit` sans capteur clavier
  (`lib/dnd/sensors.ts:4-12`) ; la grille du planning écrit pour qui a le droit (`access.ts:185-192`) et exporte
  pour tous (`PlanningGrille.tsx:357-374`) ; colonnes `optionnelle` (`planning/grilles.ts:28`) ; « Ce dimanche »
  (`planning/page.tsx:165`) ; setlist publiée = ni brouillon ni privée (`firebase/setlists.ts:154`).

## Décisions de Timothée — à ne pas rouvrir

| Date | Décision |
| --- | --- |
| 03/10 | Partie **« Back-Office »**, visible de **tout responsable** (au moins un droit) ; chacun n'y voit que **ses modules**. **Plus de section Admin** : tout son contenu y passe. |
| 03/10 | Back-Office : Tâches, Équipes / organigramme, Planning en grille (écriture, import, export), Évènements côté gestion et scène, Notifier, Administration, tableau de bord, calendrier, statistiques. **App** : Chants, Setlists (création comprise), Planning en lecture, Mes services, Harmonie, Moi, agenda public des évènements et inscription. |
| 03/10 | **Sélecteur « App ↔ Back-Office »** réservé aux responsables : en haut de la barre latérale en grand, en haut de l'écran sur téléphone et tablette portrait. |
| 03/10 | **Menu à 8 entrées** : Tableau de bord, Calendrier, Planning (+ import, sans compte), Tâches, Évènements (+ scène), Équipes (+ personnes, droits, inscriptions), Messages (réception, notifier, questionnaire), Statistiques. |
| 03/10 | **Tableau de bord** : disposition par personne, enregistrée sur le compte, **la même sur téléphone et ordinateur** ; défaut selon le rôle (louange 1, 2, 4, 5 ; évènement 1, 2, 3, 8 ; admin tout) ; ajouter, retirer, réordonner (**glisser et boutons**), tailles, réglages par widget ; 10 widgets ; **widget Calendrier** S (prochains jours), M (semaine), L (mois), sources réglables. |
| 03/10 | Barre du bas du Back-Office (téléphone, tablette portrait) : Accueil · Calendrier · Tâches · Planning · Plus, **personnalisable** (4 onglets + « Plus », enregistrés sur le compte) ; la barre de l'App reste fixe ; tablette portrait = téléphone en plus grand, Back-Office en grille de 2. |
| 03/10 | **Réunions** des pôles **et des équipes de l'organigramme** : « Sujets à aborder » (tout membre en ajoute jusqu'au début ; l'auteur, l'organisateur et les admins en retirent ; l'organisateur ordonne et coche « traité ») ; non traités **en rouge** ; à la création d'une nouvelle réunion, proposition de **les reprendre** (oui : importés ; non : restent en rouge) ; **lien Google Doc du compte rendu** collé par toute personne de la réunion ou un admin, membres prévenus par une ligne du rappel du matin ; rappel la veille dans le rappel du matin. |
| 03/10 | Statistiques des chants : **admins seulement**. |
| 04/10 | Écrans réunions validés ; tablette paysage = barre latérale **toujours réduite**. |
| 04/10 | Tout part en ligne ensemble à la fin du chantier (retrait de `BACK_OFFICE`, fusion sur `main`). |
| 20/09 | Une seule notification par personne et par jour : tout rappel se fond dans le rappel du matin. |

## Décisions proposées ici

| # | Proposition | Raison lue dans le code |
| --- | --- | --- |
| Q1 | **Responsable** = admin, ou au moins un de : `poles` non vide (écrit par l'organigramme), `plannings`, `notify`, `annonces` non vides, `equipes` vrai, référent d'une équipe (`referentDe`, Q8). **Le pôle Louange implicite ne compte pas.** | `polesDe` ferait de tout musicien ou choriste un responsable (`access.ts:44-50`) : l'option « toute l'équipe de louange », écartée au tour 1. |
| Q2-Q4 | **Ses modules, Admin fusionnée, adresses** : les trois tables ci-dessous. Adresses `/back-office/…` ; les anciennes deviennent des redirections (patron `annonces/page.tsx`, 404 coupé). | L'espace se lit dans l'adresse ; une fiche (évènement, planning) existe des deux côtés avec d'autres boutons ; un lien de notification déjà envoyé reste juste. |
| Q5 | **Stockage** : document `backOffice/{uid}`, écrit par l'intéressé seul ; disposition absente = défaut du rôle, recalculé. | `users/{uid}` verrouillé (`firestore.rules:91`) ; patron `onboarding/{uid}`. |
| Q6 | **Sélecteur** : le même pour tous les responsables, même avec un seul module (le tableau de bord est toujours là). Il rouvre la dernière page de chaque espace (mémoire de session) ; sinon le tableau de bord, ou `/planning` côté App (cible du logo, `Navbar.tsx:145`). Places : U4 (Q14, place vide sous le label). | Pas de cas particulier ; la « vue globale » vaut pour tous. |
| Q7 | **Sujets** : sous-collection `evenements/{id}/sujets/{sid}`, un document par sujet ; droits en double ; borne « jusqu'au début » vérifiée dans le navigateur. | Un tableau se réécrit en entier (deux ajouts simultanés s'effacent, cf. `spec-petit-dej.md`) ; les règles ne lisent pas une heure de Paris en texte (choix de confiance, CLAUDE.md). |
| Q8 | **Réunion d'équipe** : `pour: "equipe:<id>"`, créée par un **référent** de l'équipe ou un admin ; `dansEquipes` et `referentDe` recopiés sur le profil par `recalculerPoles`, comme `poles`. | Patron D9 de `spec-organigramme.md` : les règles lisent le profil, pas les 13 équipes. |
| Q9 | **Rouge** = la réunion a commencé (`aCommence`, `evenements/agenda.ts:22-25`) et le sujet n'est ni traité ni repris. | La même frontière que l'ajout, testable à l'horloge simulée. |
| Q10 | **Tailles** : grille de 4 (ordinateur, tablette paysage) : S = 1, M = 2, L = 4 colonnes ; grille de 2 (tablette portrait) : S et M = 1, L = 2 ; téléphone : une colonne. Seul le Calendrier change de contenu avec sa taille. | Planche : `.w-s/.w-m/.w-l` sur 4 colonnes. |
| Q11 | **Défaut** : admin = tout ; « évènement » (coordination ou `annonces`) = 1, 2, 3, 8 ; « louange » (rôle de service ou `plannings`) = 1, 2, 4, 5 ; les deux = l'union ; sinon 1, 2 ; toujours filtré par les droits du widget. Ordre et tailles de la planche. | Une règle pure, testée. |
| Q12 | Personnalisation **enregistrée à chaque geste** ; « Disposition par défaut » demande confirmation. | Patron de l'éditeur à enregistrement automatique. |
| Q13 | **Barre du bas** : exactement 4 entrées (toutes s'il y en a moins), « Plus » toujours à droite ; défaut Accueil · Calendrier · Tâches · Planning, complété dans l'ordre du menu si une entrée manque. | U4 Q14 : même liste que la barre latérale ; une entrée sans droit n'y figure pas. |
| Q14 | **Côté App** : la fiche d'un évènement garde s'inscrire, sujets, compte rendu ; Modifier, Dupliquer, Supprimer passent au Back-Office (lien « Gérer dans le Back-Office »). Le planning de l'App passe en lecture, ni saisie ni export ; l'onglet Table y montre la carte compacte « Prépa. Table du Seigneur » (planche `petit-dej-telephone`, U3 question 8). La carte « Petit déj » de U3 reste dans l'App, avec « Je m'inscris » pour tous et, pour les écrivains de la Table et les admins, ＋, ✎ et « Retirer » : un seul endroit pour les lignes (réponse à la question 1 de U3). Dans le Back-Office, la grille s'ouvre directement en modification pour qui peut la remplir (cases « Choisir » de `bo-planning-2027` ; réponse à la question 5 de U2). | Décision « gestion = Back-Office » (`EvenementClient.tsx:68-85`) ; la grille démarre aujourd'hui en lecture (`PlanningGrille.tsx:58, 343-352`). |
| Q15 | **Pastilles** : Tâches = à faire pour moi (compte de « Mes tâches », `moi/page.tsx:49-51`) ; Messages = signalements et propositions en attente (`admin/page.tsx:417`). | Comptes déjà calculés. |
| Q16 | **Langue** : sélecteur, menu, tableau de bord, barre, réunions en FR et 中文 ; anciens blocs d'administration en français. | Q22 du lot 8 ; des équipes et groupes sinophones tiennent des réunions. |
| Q17 | **Lots à venir** : les entrées Statistiques (U7, S2) et Calendrier (U8) et leurs widgets arrivent avec leur lot ; U6 leur garde leur rang (menu, barre par défaut, catalogue). En attendant, la barre par défaut prend l'entrée suivante. | Aucune page vide ; U7 prévoit déjà l'entrée, U8 la page « à l'adresse fixée par U6 ». |
| Q18 | **Rappels** : veille d'une réunion et compte rendu = lignes du rappel du matin, préférence « Évènements » (celle des réunions, `route.ts:306`). | Règle du 20/09 ; `avecLignes` existe ; U8 fait de même pour « Prévenir les inscrits ». |

### Q2 — Droits → entrées

| Entrée | Visible si | Sous-parties |
| --- | --- | --- |
| Tableau de bord | tout responsable | — |
| Calendrier (U8) | tout responsable | sources selon les droits (U8 Q2) |
| Planning | admin, `plannings` non vide, ou droit de publier (`canPublishPlanning`) | Plannings (ceux qu'on remplit ou publie) · Import et Sans compte : admins |
| Tâches | admin, ou un pôle (`polesDe`, Louange compris) | ses pôles |
| Évènements | admin, coordination, `annonces`, un pôle (`polesDe`), `referentDe` | Évènements (ceux qu'on gère) · Réunions (ses pôles et équipes) · Scène : coordination (U1) |
| Équipes | admin, droit `equipes` | Organigramme (édition) · Personnes, Inscriptions, Import : admins |
| Messages | admin, `notify` non vide | Réception, Questionnaire : admins · Notifier : `notify` |
| Statistiques (U7) | admins (`canVoirStatistiques`) | — |

### Q3 — Admin → Back-Office

| Bloc d'aujourd'hui | Devient | Qui |
| --- | --- | --- |
| Réception : signalements, propositions de chants (`admin/page.tsx:475`, 621) | Messages › Réception | admins |
| Membres : liste, fiche, pôles, droits (l. 794-1075) | Équipes › Personnes | admins |
| Inscriptions : création de comptes (l. 761) | Équipes › Inscriptions | admins |
| Import du planning depuis le Sheet (l. 1078) et « Reprendre les noms du petit déj » (U3) | Planning › Import | admins |
| Noms du planning sans compte (l. 1106) | Planning › Sans compte (et widget Comptes) | admins |
| Import de l'organigramme et son compte rendu (l. 1137) | Équipes › Import | admins |
| Résultats du questionnaire (l. 1205) | Messages › Questionnaire | admins |
| `/notifier`, notification | Messages › Notifier | `notify`, admins |
| `/notifier`, « Publier » (l. 50, 210) | Planning, bouton « Publier le T… » (U2) | publieurs |
| `/equipes`, édition d'une équipe | Équipes › Organigramme | droit `equipes`, admins |

### Q4 — Adresses

| Adresse | Contenu | Ancienne adresse redirigée |
| --- | --- | --- |
| `/back-office` | Tableau de bord | `/admin` |
| `/back-office/calendrier` | Calendrier (U8) | — |
| `/back-office/planning/…` | Plannings (U2), `…/import`, `…/sans-compte` | — |
| `/back-office/taches`, `…/taches/<pôle>` | Tâches | `/taches/<pôle>` |
| `/back-office/evenements`, `…/reunions`, `…/nouveau`, `…/<id>`, `…/<id>/modifier` | Évènements | `/evenements/nouveau`, `/evenements/<id>/modifier` |
| `/back-office/evenements/scene` | écran de la coordination, passé tel quel (U1 Q12) | — |
| `/back-office/equipes`, `…/personnes`, `…/inscriptions`, `…/import` | Équipes | — |
| `/back-office/messages`, `…/notifier`, `…/questionnaire` | Messages | `/notifier` |
| `/back-office/statistiques` | Statistiques (U7) | — |

Restent dans l'App : `/taches` (« Mes tâches », question 3), `/equipes` (lecture, question 4), `/evenements` et
`/evenements/<id>` (agenda, fiche, inscription, sujets), `/evenements/scene` (les groupes réservent, U1), `/planning/*`.

## Objectif

1. Un responsable bascule de l'App au Back-Office par un sélecteur ; l'assemblée ne voit rien de plus.
2. Le Back-Office a 8 entrées, chacune selon les droits ; l'Admin et Notifier y sont rangés bloc par bloc.
3. Un tableau de bord à widgets, disposé par chacun sur son compte ; une barre du bas à la carte (téléphone, tablette).
4. Les réunions de pôle et d'équipe ont leurs sujets, le report des non traités et le lien du compte rendu ; leurs
   rappels tiennent dans le rappel du matin.

## Réussite

1. Un choriste sans autre droit ne voit aucun sélecteur ; `/back-office` lui répond « Réservé aux responsables ».
2. Alice (pôle Événement) touche « Back-Office » sur son téléphone : Ce dimanche, À faire, Prochains évènements,
   Scène ; barre Accueil · Tâches · Évènements · Plus (pas de Planning ; Calendrier avec U8). Elle ajoute Petit déj,
   monte Scène en tête, passe Prochains évènements en L ; sur l'ordinateur, même disposition.
3. Un admin trouve signalements (Messages › Réception), fiche et droits d'un membre (Équipes › Personnes), import
   du Sheet (Planning › Import) ; `/admin` mène au tableau de bord ; sa barre choisie sur téléphone le suit sur tablette.
4. Un membre du pôle DA ajoute un sujet la veille ; à 20:00 le jour J, le champ disparaît ; l'organisatrice coche
   3 sujets sur 4, le quatrième passe en rouge. En créant la réunion suivante : « Reprendre les sujets non
   traités ? » → « Oui, les reprendre » : le sujet y est, et n'est plus rouge dans l'ancienne. Un membre colle le
   lien du compte rendu ; le lendemain, les autres membres ont **une ligne de plus** dans le rappel du matin, **pas
   une notification de plus** ; la veille de la réunion suivante, la ligne « Réunion DA demain, 20:00 : 1 sujet ».
5. Interrupteur coupé : aucune adresse `/back-office/…` ne répond, aucun sélecteur n'apparaît.

## Modèle

```ts
// src/types/backOffice.ts (nouveau) — document backOffice/{uid}, écrit par l'intéressé seul
export const ENTREES = ["tableau", "calendrier", "planning", "taches", "evenements", "equipes", "messages", "statistiques"] as const;
export const WIDGETS = ["dimanche", "calendrier", "afaire", "setlists", "planning", "evenements", "chants", "petitdej", "scene", "comptes", "raccourcis"] as const;
export type Entree = (typeof ENTREES)[number];
export type WidgetId = (typeof WIDGETS)[number];
export type Taille = "s" | "m" | "l";
export type Reglages = Partial<{ services: string[]; poles: string[]; plannings: string[]; section: string; nombre: number;
  horizon: number; periode: "3m" | "6m" | "12m" | "tout"; programme: string; liste: "sansCompte" | "nouveaux";
  raccourcis: string[]; sources: string[]; seulementMoi: boolean }>;   // clé absente = défaut de la table
export interface Widget { id: WidgetId; taille: Taille; reglages: Reglages }
export interface PreferencesBackOffice {
  tableauDeBord?: Widget[];  // absent = défaut du rôle (Q11), jamais recopié
  barreDuBas?: Entree[];     // 4 au plus, dans l'ordre ; absent = défaut (Q13)
  majLe: string;             // ISO
}
// src/types/evenement.ts : EvenementPour gagne `equipe:${string}` ;
//   Evenement.compteRendu?: { url: string; parUid: string; parNom: string; le: string } | null
// src/types/reunion.ts (nouveau) — evenements/{id}/sujets/{sid}
export interface Sujet {
  id: string; texte: string; auteurUid: string; auteurNom: string; creeLe: string;
  ordre: number; traite: boolean;                  // ordre choisi par l'organisateur ; un ajout va à la fin
  reprisDans: string | null;                       // id de la réunion qui l'a repris
  repriseDe: { reunionId: string; date: string } | null;
}
// src/types/user.ts, écrits par le serveur seul avec `poles` : dansEquipes?: string[]; referentDe?: string[]
```

Un sujet repris est recopié dans la nouvelle réunion par qui la crée (`auteurUid` = lui, `auteurNom` d'origine,
`repriseDe` rempli) ; l'original reçoit `reprisDans`. Purs, dans `access.ts` : `estResponsable`, `entreesBackOffice`,
`widgetsPermis`, `estDeLaReunion`, `peutAjouterSujet` (personne de la réunion, pas commencée), `peutRetirerSujet`
(auteur, organisateur, admin), `peutOrdonnerSujets` (organisateur, admin) ; `canSeeEvenement`, `canCreateEvenement`,
`creatableEvenementPours`, `destinatairesEvenement` apprennent `equipe:`. `entreesBackOffice` remplit l'espace
« back-office » de `entreesBarre` (U4) ; défauts dans `src/lib/tableauDeBord/`, cases vides dans
`src/lib/planning/casesVides.ts` (repris par U8), sujets et lignes du rappel dans `src/lib/reunions/`.

### Widgets

| # | Widget | Taille | Réglages (défaut) | Qui l'ajoute | Source, lot |
| --- | --- | --- | --- | --- | --- |
| 1 | Ce dimanche | M | services (ceux où l'on sert, sinon Culte Franco) | tout responsable | lignes de « Ce dimanche » + setlist publiée, présentation, cases vides ; U6 |
| 2 | À faire | M | pôles (tous les siens) | Tâches visible | tâches ; U6 |
| 3 | Prochains évènements | M | nombre 3 / 5 / 10 (3), section (toutes) | Évènements visible | évènements de l'app ; règle d'`agendaPublic` avec U9 (Sheet jusqu'au 31/12/2026, U9 Q6) |
| 4 | Cases vides du planning | S | plannings (ceux qu'on remplit ; Culte pour un admin), 2 / 4 / 8 dimanches (4) | Planning visible | `casesVides` sur `lignesDeLAnnee` (U2) : colonne non `optionnelle` vide ; U6 |
| 5 | Setlists à préparer | S | services (les siens), 2 / 4 semaines (4) | peut créer une setlist | `prochainsServicesSansSetlist` (U5 bis) |
| 6 | Petit déj | S | 4 / 8 dimanches (4) | tout responsable | `lirePetitDej`, `estLibre` (U3) |
| 7 | Chants les plus joués | M | période 3 / 6 / 12 mois / depuis le début (12) | admins | `statsChants`, construit par U7 (S5) |
| 8 | Scène | S | programme (celui qui est affiché) | tout responsable | créneaux ; saison de U1 |
| 9 | Comptes | S | sans compte / nouveaux comptes (sans compte) | admins | noms sans compte (`admin/page.tsx:240-245`), comptes récents ; U6 |
| 10 | Raccourcis | S | Tâche, Évènement, Notifier, Setlist (ceux permis) | tout responsable | liens ; « Setlist » ouvre « Pour quel service ? » ; U6 |
| 11 | Calendrier | M | sources (toutes), « Seulement moi » (non) | tout responsable | construit par U8 (C8), réglages enregistrés ici (U8 Q11) |

### Règles proposées (`firestore.rules`, à publier à la main ; miroir dans `access.ts`)

```
function reunion(id) { return get(/databases/$(database)/documents/evenements/$(id)).data; }
function organise(id) { return isAdmin() || reunion(id).organisateurUid == request.auth.uid; }
function changeSeulement(champs) { return request.resource.data.diff(resource.data).affectedKeys().hasOnly(champs); }
function estDeLaReunion(e) {   // membre du pôle ou de l'équipe, organisateur, admin
  return isAdmin() || e.organisateurUid == request.auth.uid
    || (e.pour.matches('pole:[a-z]+') && isTachePole(e.pour.split(':')[1]))
    || (e.pour.matches('equipe:[a-z0-9-]+') && hasProfile() && e.pour.split(':')[1] in profile().get('dansEquipes', []));
}
match /evenements/{id} {
  // create, en plus : || (pour.matches('equipe:…') && (isAdmin() || pour.split(':')[1] in profile().get('referentDe', [])))
  // update, en plus : || (estDeLaReunion(resource.data) && changeSeulement(['compteRendu']))
  match /sujets/{sid} {
    allow read: if signedIn() && estDeLaReunion(reunion(id));
    allow create: if signedIn() && estDeLaReunion(reunion(id)) && request.resource.data.auteurUid == request.auth.uid
      && request.resource.data.traite == false && request.resource.data.reprisDans == null;
    allow update: if signedIn() && ((organise(id) && changeSeulement(['ordre', 'traite']))
      || (estDeLaReunion(reunion(id)) && resource.data.reprisDans == null && changeSeulement(['reprisDans'])));
    allow delete: if signedIn() && (organise(id) || resource.data.auteurUid == request.auth.uid);
  }
}
match /backOffice/{uid} { allow read, write: if signedIn() && request.auth.uid == uid; }
// users/{uid} create : dansEquipes == [] et referentDe == [] rejoignent les champs interdits.
```

`estResponsable` et le menu règlent l'affichage, ils ne protègent aucune donnée : chaque sous-partie garde sa
règle (signalements, profils, `config/app` : admins ; plannings : `plannings` ; etc.).

## Écrans

**Téléphone** (`bo-telephone-accueil`, `bo-telephone-plus`, `bo-telephone-barre-perso`, `bo-reunion-apres-telephone`,
`bo-reunion-nouvelle-telephone`) :
- En-tête d'un responsable : logo, sélecteur « App · Back-Office » (deux liens, l'espace courant marqué), cloche ;
  la planche met le sélecteur à la place du label contextuel, gelé (question 5). Sans droit : en-tête inchangé.
- Barre du bas du Back-Office : 4 onglets + « Plus », courant en pastille d'encre (celle de l'App ne change pas).
  Tableau de bord : titre, date, « Personnaliser » ; une colonne.
- « Plus » : une carte par entrée hors barre (icône, nom, contenu **selon les droits**, pastille), « Personnaliser
  la barre » (**absent de la planche**, question 9), « Revenir à l'app ». « Ta barre du bas » (feuille) : entrées
  permises à cocher (4 au plus), poignées, aperçu, « Remettre la barre par défaut », « Terminé ».
- Réunion : compte rendu en tête (« Ouvrir »), « Sujets · 3 traités sur 4 », non traités en rouge ; nouvelle
  réunion : « Reprendre les sujets non traités ? », « Non, les laisser » / « Oui, les reprendre ».

**Tablette portrait** (`tablette-portrait-back-office`) : le téléphone en plus grand ; en-tête logo, label, sélecteur
(après le label, U4), cloche, langue ; grille de 2 (la planche y pose deux widgets M en pleine largeur : en L ici) ;
barre du bas centrée de 560 px. **Tablette paysage** : barre réduite (U4), sans sélecteur, on change d'espace en la
dépliant (U4 Q5 et questions 1-2 ; question 10) ; grille de 4 ; pas de barre du bas.

**Ordinateur** (`bo-tableau-de-bord` ; barre de `bo-calendrier`, `bo-statistiques`, `bo-scene-reservations` ;
`bo-reunion-avant`) :
- Barre latérale (U4) : logo, « Réduire », sélecteur dans la place réservée, entrées permises (icônes, pastilles),
  pied (compte, cloche, langue). Réduite : comme la tablette paysage.
- Tableau de bord : titre, « {jour} · bonjour {prénom} » ; « Personnaliser » devient « Terminé » (plein, encre) avec
  « Disposition par défaut » ; bandeau « Ajouter un widget » (puces des widgets permis non affichés, sinon « Tous
  les widgets sont déjà affichés. ») ; grille de 4 ; en personnalisation, contour pointillé et barre par widget :
  poignée, « Monter », « Descendre », S, M, L, « Réglages du widget », « Retirer le widget » ; réglages en pastilles.
- Réunion : « Réunion de pôle · DA » (ou « Réunion d'équipe · Régie »), titre, date, lieu, organisatrice ;
  « Modifier », « Dupliquer pour la prochaine » ; cartes « Sujets à aborder », « Compte rendu » (« Enregistrer le
  lien »), « Réunions précédentes » (« Compte rendu » ou « pas de compte rendu »).

**Absents de la planche**, décrits d'après leurs voisins : pages Planning, Tâches, Évènements, Équipes, Messages =
titre et sous-onglets en contrôle segmenté (comme « Les plus joués · Jamais joués · À redécouvrir »), contenu =
écrans d'aujourd'hui ; « Réservé aux responsables » (comme l'Admin) ; fiche de réunion côté App (sans Modifier ni
Dupliquer) ; sujet repris (gris, « repris le 7 novembre ») ; ligne d'annonce de U9 (Q7) en tête de Évènements.

## Ce qui sera construit

Tranches courtes, chacune vérifiable seule, tout derrière `BACK_OFFICE` ; un commit par lot, sur demande.

| Tranche | Contenu | Vérifié par |
| --- | --- | --- |
| B1 — Espace | `estResponsable`, `entreesBackOffice`, `widgetsPermis` ; `src/app/back-office/layout.tsx` (404 coupé, « Réservé aux responsables ») ; sélecteur dans les places de U4, mémoire de la dernière page ; menu filtré. | Un choriste ne voit rien de neuf ; un admin voit 6 entrées (8 avec U7 et U8). |
| B2 — Admin fusionnée | Planning (écriture avec les composants actuels, Import, Sans compte, Publier), Équipes (Organigramme, Personnes, Inscriptions, Import), Messages (Réception, Notifier, Questionnaire) ; `/admin`, `/notifier` redirigent ; Moi et la barre du haut perdent Notifier et Administration ; planning de l'App en lecture, carte compacte de la Table. | Chaque ligne de la table Q3, avec ses droits. |
| B3 — Tâches et Évènements | `/back-office/taches[/pôle]` ; `/taches` = « À faire pour moi » ; Évènements · Réunions · Scène (écran de U1), nouveau, fiche de gestion, modifier ; redirections ; « Gérer dans le Back-Office » sur la fiche de l'App. | Anciennes adresses, liens de la cloche, droits par rôle. |
| B4 — Tableau de bord | Widgets 1-6 et 8-10, défauts selon le rôle, grille selon la disposition, lecture de `backOffice/{uid}`. | Défaut de chaque rôle ; données de chaque widget sur jeu d'essai. |
| B5 — Personnaliser | Catalogue, retirer, Monter / Descendre, glisser, S / M / L, réglages, « Disposition par défaut » ; écriture à chaque geste ; règle `backOffice/{uid}`. | Relue sur un autre appareil, la disposition est la même. |
| B6 — Barre du bas | Barre du Back-Office (téléphone, tablette portrait), « Plus », feuille « Ta barre du bas ». | 4 entrées, ordre, défaut, droit manquant, barre de l'App inchangée. |
| R1 — Sujets | Sous-collection, règles, carte « Sujets à aborder » (App et Back-Office) : ajout jusqu'au début, retrait, ordre (glisser, et clavier par le capteur clavier de `@dnd-kit`), « traité », rouge. | Droits de chacun ; borne du début à l'horloge simulée. |
| R2 — Reprise | Question à la création et à « Dupliquer pour la prochaine », `reprisDans` / `repriseDe`, « Réunions précédentes ». | Oui : importés, plus rouges ; non : reproposés la fois suivante. |
| R3 — Compte rendu et rappels | `compteRendu`, sa règle, la carte (coller, ouvrir, retirer) ; cron : veille de réunion et compte rendu en lignes du rappel du matin, la veille ne part plus à part. | Une seule notification par personne et par jour, FR et 中文. |
| R4 — Réunions d'équipe | `equipe:<id>` ; `dansEquipes`, `referentDe` par `recalculerPoles` ; bouton admin « Recalculer depuis l'organigramme » (Équipes › Import) pour les profils existants ; règles, visibilité, création, destinataires. | Un référent crée, un membre ajoute un sujet, un non-membre ne voit rien. |

Ensuite : U7 ajoute l'entrée Statistiques et le widget 7 ; U8 l'entrée Calendrier et son widget, sa pastille
« Réunions » prenant les réunions de pôle et d'équipe (`spec-calendrier.md`, § Modèle).

## Tests

Playwright, écrits avant le code et vus en échec, trois appareils ; B1, B4, B5 rejoignent le `testMatch` du projet
`tablette-paysage` de U4 (Q16). Firestore et routes simulés (`signInAs`, `page.route`) ; captures à l'œil, 4 dispositions.

- `tests/back-office-espace.spec.ts` : `estResponsable` (admin, pôle DA, `plannings`, `notify`, `annonces`,
  `equipes`, référent → oui ; choriste seul, membre d'équipe non référent → non) ; table des entrées ; sélecteur
  pour les responsables seuls ; « Réservé aux responsables » ; dernière page de chaque espace.
- `tests/back-office-admin.spec.ts` : chaque bloc de l'Admin à sa place, avec ses droits ; redirections (`/admin`,
  `/notifier`, `/taches/da`, `/evenements/nouveau?from=…`, `/evenements/<id>/modifier`) ; planning de l'App sans
  saisie ni export ; « Gérer dans le Back-Office » pour l'organisateur seul ; Moi sans Notifier ni Administration.
- `tests/tableau-de-bord.spec.ts` : défauts (louange, évènement, admin, DA seul) ; données des widgets ; ajouter,
  retirer, réordonner au glisser **et** aux boutons ; colonnes de S, M, L par disposition ; un réglage change le
  contenu ; `backOffice/{uid}` écrit puis relu dans un second contexte ; « Disposition par défaut » ; widget non
  permis absent du catalogue.
- `tests/barre-back-office.spec.ts` (téléphone, tablette) : défaut, repli si un droit manque, « Plus », feuille
  (4 au plus, ordre, aperçu, défaut), enregistrement ; barre de l'App inchangée.
- `tests/reunions.spec.ts` : ajout jusqu'au début (horloge simulée) ; retrait par l'auteur, l'organisateur, un
  admin, refusé à un autre membre ; ordre et « traité » ; rouge ; reprise oui / non ; compte rendu ; réunion
  d'équipe (référent, membre, non-membre) ; pur : lignes du rappel FR et 中文, un seul message quand service,
  tâche et réunion tombent le même jour.
- `tests/back-office-coupe.spec.ts` (étendu) : `/back-office/…` en 404, aucun sélecteur, anciennes adresses en 404.

Tests touchés : `equipes.spec.ts` (l. 358), `evenements.spec.ts` (nouveau, modifier, l. 554),
`planning-import.spec.ts` (l. 53), `taches.spec.ts`, `taches-evenements.spec.ts`, `nouveaux-membres.spec.ts`
(l. 174, 203), `look-secondaires.spec.ts` (l. 64), `coherence.spec.ts` (l. 82-90 ; l. 132 lit `admin/page.tsx` et
`notifier/page.tsx`, qui déménagent), `programme-scene.spec.ts`, `rappels-regroupes.spec.ts`, `planning-petit-dej.spec.ts`.

## Hors périmètre

- **Toujours** : droits en double (`access.ts` + `firestore.rules`) ; tout derrière `BACK_OFFICE` ; tests avant le
  code ; FR et 中文 hors anciens blocs d'administration ; rappels fondus dans le rappel du matin ; boutons pleins
  en encre (5C1) ; `graphify update .` après le code.
- **Demander avant** : une dépendance npm (aucune n'est nécessaire) ; un cron ; un widget hors des 11, une entrée
  hors des 8 ; une barre de l'App personnalisable ; une notification à part ; retoucher le cadre de U4 ou les
  contenus de U1, U2, U7, U8, U9 au-delà de ce qui est écrit ici.
- **Jamais** : un sélecteur pour un non-responsable ; écrire `users/{uid}` depuis le navigateur ; deux
  notifications le même jour pour des rappels ; retirer l'interrupteur dans ce lot ; toucher aux couleurs gelées.

## Questions ouvertes

1. **Référents** responsables, pour créer les réunions de leur équipe ? Reco : oui ; sinon les équipes sans pôle
   (Régie, Louange, EDD…) n'auraient de réunions que par un admin.
2. **Pôle Louange implicite** : il ne fait pas d'un musicien, choriste ou régie un responsable ? Reco : oui (tour 1).
3. **« Mes tâches »** reste dans Moi pour tout membre d'un pôle, Louange compris (voir et cocher), création et
   pages de pôle au Back-Office ? Reco : oui ; sinon un président ne cocherait plus « Envoyer la setlist » et le
   rappel du matin pointerait vers une page fermée (Q14 du lot 7 contre « Tâches » au Back-Office).
4. **Organigramme** : sa lecture reste dans Moi pour tout membre connecté (D5 de `spec-organigramme.md`, « c'est
   l'objet de la demande ») ; édition, personnes, import au Back-Office ? Reco : oui.
5. **Téléphone** : pour un responsable, le sélecteur prend la place du label contextuel, gelé, comme sur la planche
   validée (`bo-telephone-accueil`), et la langue passe par Moi ; le label reste pour tous les autres et sur
   tablette portrait ? Reco : oui ; à 390 px, label, sélecteur, cloche et langue ne tiennent pas ensemble.
6. **Catalogue de 11** (les 10 du tour 1 et le Calendrier) : l'admin « tout » les a tous, Scène et Comptes compris,
   que la planche n'affichait pas par défaut ? Reco : oui.
7. **Statistiques et Calendrier** arrivent avec U7 et U8, sans page d'attente dans U6 ? Reco : oui.
8. **Veille des autres évènements** (avec inscriptions) : la fondre aussi dans le rappel du matin, dans la même
   boucle (R3) ? Reco : oui, c'est la règle du 20/09.
9. **« Personnaliser la barre »** en ligne de « Plus », entrée absente de la planche ? Reco : oui.
10. **Barre réduite sans sélecteur** : on change d'espace en dépliant (U4, questions 1 et 2) ; si le dépliage de
    la tablette paysage est refusé, une icône ⇄ en tête de la barre réduite ? Reco : oui.
11. **Sujets laissés** reproposés à chaque nouvelle réunion du même public tant qu'ils ne sont ni traités ni
    repris ? Reco : oui.
12. **Compte rendu** : tout lien `https://` accepté (Doc, Drive, PDF), Google Doc suggéré ? Reco : oui.
13. **Notifier** : retirer la destination « Annonces » (404 en ligne) en le déplaçant ? Reco : oui.
14. **中文 du sélecteur** : « 应用 · 后台 » (à relire par Timothée) ? Reco : oui.

## Commandes

```bash
npm test -- tests/back-office-espace.spec.ts tests/back-office-admin.spec.ts tests/tableau-de-bord.spec.ts
npm test -- tests/barre-back-office.spec.ts tests/reunions.spec.ts tests/rappels-regroupes.spec.ts
npm test -- --project=tablette-paysage           # projet de U4
npm test -- tests/back-office-coupe.spec.ts      # second serveur, interrupteur coupé
npm test && npx tsc --noEmit && npm run lint && graphify update .
```

## Avancement

**05/10/2026 — Relecture du lot U6 : lot fini et relu** (branche `lot/u6-back-office`, commit « fix(U6):
relecture — … »). Deux relectures, onze constats (deux importants, neuf mineurs) : tous corrigés, sauf la moitié
« Comptes » du dernier, laissée (raison plus bas). Chaque correction a son test, vu rouge puis vert.

- **Pastilles de la barre latérale** (important, Q15 et « Écrans ordinateur ») : au Back-Office, sur ordinateur
  et dans la barre dépliée de la tablette en paysage, Tâches (à faire pour moi) et Messages (signalements et
  propositions en attente, admins) portent leur compte, comme la planche `bo-tableau-de-bord` (rouge, blanc sur
  l'entrée courante) ; la barre réduite n'en a pas (planche `bo-reception-ipad-paysage`). Les comptes de « Plus »
  et de la barre viennent d'un seul crochet, `usePastilles` (`src/lib/tableauDeBord/usePastilles.ts`) ; la barre
  ne lit rien quand elle est cachée (téléphone, tablette en portrait) ni dans l'App. Lus à l'entrée dans le
  Back-Office, pas à chaque page. Le choix de B6 « pastilles dans « Plus » seulement » est donc retiré.
- **Setlists du tableau de bord** (important) : « Ce dimanche » et « Setlists à préparer » partagent une lecture
  (`lireSetlists`, `src/lib/tableauDeBord/lecture.ts`, gardée une minute), bornée aux setlists datées
  d'aujourd'hui et après (`getSetlistsDepuis`, filtre mono-champ sur `date`, sans index composite), qui lève si
  elle échoue : les deux widgets disent alors « Lecture impossible pour l'instant. », jamais « Pas de setlist ».
- **Mineurs corrigés** :
  - « Réunions précédentes » ouvre la fiche dans l'espace où l'on est (`/back-office/evenements/<id>` au
    Back-Office).
  - En-tête d'une réunion d'équipe : « Réunion d'équipe · Régie », nom court de l'équipe (`equipes.court.*` ; en
    中文, les noms d'équipe, déjà courts : 音控组). La pastille et le choix du public gardent « TEAM RÉGIE ».
  - Une réunion n'est jamais une « Info » : le formulaire ne propose pas Info pour un public de réunion, et passer
    une info à un public de réunion la remet en « Église », la date redemandée.
  - « Recalculer depuis l'organigramme » ne pose plus que `dansEquipes` et `referentDe` : un pôle coché à la main
    sur le membre d'une équipe sans pôle (Régie, Traduction…) n'est plus effacé. L'import et les changements
    d'équipe reposent les pôles comme avant ; le texte de l'écran le dit.
  - `firestore.rules`, miroir exact de `canCreateEvenement` : une réunion de pôle se crée par un membre du pôle,
    une réunion d'équipe par un référent ou un admin, **même pour la coordination** (qui ne crée plus que pour
    l'église et les sections) ; « repris dans » doit désigner une réunion qui existe, du même public.
  - La reprise ne relit que les **six dernières réunions** déjà tenues du même public (`reunionsALire`) : le coût
    ne grandit plus avec l'historique. Un sujet laissé plus loin reste rouge dans sa réunion, sans être reproposé
    (la R2 disait « sans limite de date »).
  - Supprimer une réunion supprime d'abord ses sujets (au mieux : un sujet refusé n'empêche rien) ; un refus ou une
    coupure affiche « Suppression impossible. Réessaie. » et la fiche reste.
  - La barre enregistrée (`backOffice/{uid}`) est attendue 4 s au plus : sur un réseau qui accroche, la barre du
    bas (et le tableau de bord) prennent le défaut au lieu de rester absents.
  - La pastille de Messages ne lit plus que les documents « en attente », et seulement leur statut.
- **Laissé, avec sa raison** : le widget « Comptes » lit `loadPlanningData()` avec ses données de secours, comme
  la liste « Sans compte » de l'administration vers laquelle il mène (« Voir la liste ») ; ne changer que le
  widget ferait diverger son compte de la liste. À reprendre pour les deux à la fois si Timothée le souhaite.
- **Écarts connus, non traités** : l'`allow update` des évènements laisse l'organisateur ou la coordination
  changer `pour` (donc faire d'un évènement une réunion d'un autre public) ; hérité du lot 7, dans le modèle de
  confiance du CLAUDE.md. Supprimer un évènement laisse ses `inscriptions` (hérité du lot 6).
- **Tests** : `back-office-espace` (pastilles de la barre latérale, rien de lu quand elle est cachée, requête
  filtrée, capture `test-results/back-office-captures/*-pastilles.png` regardée sur ordinateur, 1 440 px et
  tablette en paysage, conforme à `bo-tableau-de-bord`), `tableau-de-bord` (une lecture des setlists ; lecture
  refusée), `back-office-admin` (lien des réunions précédentes, « Régie », pas d'Info, suppression avec sujets,
  refus), `reunions` (recalcul sans les pôles, règles, six réunions), `barre-back-office` (lecture sans réponse) ;
  puis les fichiers du lot, `back-office-coupe`, `evenements`, `equipes`, `taches-evenements`,
  `navigation-grand-ecran`, `look-navigation`, `nouveaux-membres`, `i18n-hydration` sur leurs projets
  (1 539 passages verts au premier tour, puis les deux rouges ci-dessous, verts) ; `npx tsc --noEmit` vert ;
  `npm run lint` sans erreur (53 avertissements, tous d'avant). Deux tests ajustés : « référente : elle crée la
  réunion de son équipe » attend « Réunion d'équipe · Régie » ; « le bouton d'import rend compte… » (`equipes`)
  cherchait « 13 équipes », que la description de l'écran porte aussi : il passait ou cassait selon le moment où
  il regardait ; il cherche maintenant « 13 équipes, 96 membres ».
- **À faire par Timothée** :
  - **publier `firestore.rules`** (tout le lot : sujets, compte rendu, réunions d'équipe, `backOffice/{uid}`,
    plus cette relecture : création des réunions et « repris dans » resserrés ; l'`allow delete` des dates
    choisies venu de U2) ;
  - puis, une fois, **« Recalculer depuis l'organigramme »** (Back-Office › Équipes › Organigramme, bas de page), depuis l'app en local ;
  - relire le 中文 de `backOffice.*`, `tableauDeBord.*`, `evenements.sujets`, `evenements.reprise`,
    `evenements.precedentes`, `evenements.compteRendu`, `evenements.erreurSuppression` (删除失败，请重试。),
    `equipes.court.*` (recopié de `equipes.team.*`) et des lignes du rappel (`src/lib/reunions/rappels.ts`) ;
  - dire si le widget « Comptes » et la liste « Sans compte » doivent cesser de montrer les noms de secours
    quand le Sheet est illisible.

**05/10/2026 — Fusion des lots dont U6 dépend : le lot U6 est complet** (branche `lot/u6-back-office`). Toutes les
tranches y sont : R1 à R4, B1 à B6. Commits de fusion `49ecabd` (`lot/u2-planning-2027`, relecture de U2),
`5c0668a` (`lot/u3-petit-dej`, relecture de U3) et `75fec0d` (`lot/u6b-tableau-de-bord`, B4 à B6), puis le
correctif « fix(U6): fusion — … ». `lot/u4-navigation` et `lot/u1-scene-saison` étaient déjà dans la branche,
dans leur version finale (rien de neuf).

- **Conflits résolus en gardant les deux intentions** :
  - Relecture de U2 × B2 : les pages Interfranco et Intergroupe passent par `PageDatesChoisies` (U2), qui lit
    maintenant `useGestionPlanning` (B2). « Ajouter un dimanche », « Retirer ce dimanche », l'export et l'année
    suivante montrée d'office ne servent donc qu'au Back-Office ; dans l'App, la page se lit, même pour qui la remplit.
  - `PlanningGrille` : « Choisir » s'ouvre sur une case modifiable (le petit déj reste en lecture, B2 et U3) qui
    porte au plus un nom (U2 : une case à plusieurs noms s'écrit en texte).
  - `access.ts` : `canGererPetitDej` et `canEditPetitDej` (U3) à côté de `canRetirerDate` (U2).
  - Accueil du planning : prochain service compté par le compte (U3), sans le brouillon de l'année suivante (U2).
  - Relecture de U3 × correctif `4d83a96` : le même correctif d'export de la Table des deux côtés (un seul
    gardé) ; la page Table garde la gestion de B2.
  - Libellés : `backOffice.barre.*` et `backOffice.plus.*` (B6) rejoignent ceux de B2 et B3 ; `backOffice.menu`
    (retirée par B6) et `enAttente`, `scene`, `administration` (retirées par B2 et B3) restent retirées.
  - `playwright.config.ts` : `back-office-admin` et `tableau-de-bord` sont tous deux dans `SPECS_GRAND_ECRAN`.
  - Tests : `planning-table` garde le test de U3 (« Choisir » ne propose pas les lignes du petit déj), passé au
    Back-Office ; dans `back-office-coupe`, les blocs de U2 ne sont gardés qu'une fois.
- **Ce que la fusion a cassé, corrigé** (« fix(U6): fusion — … ») : les tests de la relecture de U2 écrivaient
  dans l'App. Ils passent au Back-Office (`/back-office/planning/…`, grille ouverte en modification, sans
  « Modifier ») : Interfranco 2027, Intergroupe 2027, Campus 2027 et la case à plusieurs noms. Le test
  « Retirer ce dimanche » vérifie en plus que l'App n'offre ni « Ajouter » ni « Retirer » à qui remplit.
  Dans `barre-back-office`, l'entrée Tâches mène au premier pôle (B3) : `/back-office/taches/da`.
- **Vérifié** : `npx tsc --noEmit` vert, `npm run lint` sans erreur (53 avertissements, tous d'avant).
  Playwright, ordinateur, téléphone, tablette (et les deux grands écrans pour les fichiers de `SPECS_GRAND_ECRAN`) :
  les fichiers du lot (`back-office-espace`, `back-office-admin`, `tableau-de-bord`, `barre-back-office`,
  `back-office-coupe`, `reunions`), tous les `planning-*`, `coherence`, `rappels-regroupes`, `look-planning*`,
  `equipes`, `evenements`, `taches`, `taches-evenements`, `nouveaux-membres`, `programme-scene`, `scene-saison`,
  `navigation-grand-ecran`, `look-navigation`, `look-barres`, `look-fondations`, `look-halo*`, `look-secondaires`,
  `i18n-hydration` : plus de 2 700 passages verts, aucun rouge après correction (les « sautés » sont les tests
  propres à un appareil). Captures regardées aux trois tailles (Interfranco et Campus 2027 au Back-Office,
  tableau de bord, « Plus », Planning du Back-Office avec sa barre du bas) : conformes à `bo-planning-2027`,
  `bo-tableau-de-bord`, `bo-telephone-plus`.
- **Noms réels retirés des tests du lot** (consigne du chantier) : `back-office-admin` (Culte, Table et
  l'écrivain du planning, comme l'avait fait la relecture de U2 pour ses fixtures), et le prénom de la capture de
  `back-office-espace` et `barre-back-office`. Restent, hors du lot U6 : `back-office-coupe` (lot 18) et
  d'anciennes fixtures du planning.
- **Instable, non touché** : `barre-back-office` « l'ordre se choisit aux poignées » sur téléphone a échoué une fois
  sous charge (la première flèche n'a pas bougé l'onglet). Il est passé 3 fois sur 3 à la relance. C'est le même
  geste au clavier de `@dnd-kit` que « elle réordonne au clavier » de `reunions.spec.ts` (noté à B3).
- **À faire par Timothée** :
  - **publier `firestore.rules`** : sujets (R1), compte rendu (R3), réunions d'équipe (R4), `backOffice/{uid}`
    (B5, sert aussi la barre du bas) ; le fichier porte aussi, venu de U2, l'`allow delete` des dates choisies ;
  - puis, une fois, **« Recalculer depuis l'organigramme »** (Back-Office › Équipes › Organigramme, bas de page), depuis l'app en local ;
  - relire le 中文 de `backOffice.*`, `tableauDeBord.*`, `evenements.sujets`, `evenements.reprise`,
    `evenements.precedentes`, `evenements.compteRendu` et des lignes du rappel (`src/lib/reunions/rappels.ts`).

### Suite parallèle B4–B6 (branche `lot/u6b-tableau-de-bord`, fusionnée dans `lot/u6-back-office` le 05/10/2026)

**05/10/2026 — B4 « Tableau de bord » codée** (commit « feat(U6): B4 — tableau de bord… », après la fusion de
`lot/u6-back-office` jusqu'à `4d83a96`). Restent B5 (Personnaliser, écriture et règle `backOffice/{uid}`) et B6
(barre du bas) ; en parallèle, B2 et B3 dans `lot/u6-back-office`.

- **Disposition** (`src/lib/tableauDeBord/disposition.ts`, pur) : `dispositionParDefaut` (Q11 : admin = tous ses
  widgets permis ; « évènement » = coordination ou `annonces` ; « louange » = rôle de service ou `plannings` ;
  sinon Ce dimanche et À faire ; filtré par `widgetsPermis`), ordre de la planche (`ORDRE_DU_CATALOGUE` : Scène et
  Comptes à la suite, question 6) et tailles de la table (`TAILLE_PAR_DEFAUT`). `dispositionAffichee` : document
  absent = défaut recalculé ; présent, même vide = le sien, sans widget inconnu, à venir (Calendrier, Chants),
  non permis ni doublon ; taille illisible = celle de la table.
- **Lecture** `lirePreferencesBackOffice` (`src/lib/firebase/backOffice.ts`, REST) : 404, refus ou erreur = `null`,
  donc le défaut. **Aucune règle ajoutée** : la règle `backOffice/{uid}` vient avec B5 ; d'ici là, en ligne, la
  lecture est refusée et le défaut s'affiche.
- **Grille** (Q10, `GRILLE_WIDGETS` dans `src/components/backOffice/widgets/Cadre.tsx`) : 1 colonne, 2 dès 640 px,
  4 sur grand écran (mêmes requêtes que la barre latérale de U4) ; S = 1, M = 2 (1 sur 2 colonnes), L = toute la
  ligne ; `grid-auto-flow: dense`.
- **Widgets** (`src/components/backOffice/widgets/`, règles pures dans `src/lib/tableauDeBord/donnees.ts`) :
  1 Ce dimanche (par service, grille de l'app + Sheet réunis comme l'export, sans données de secours ; setlist
  publiée, présentation, cases vides, « Personne ») ; 2 À faire (tâches de ses pôles, tous pour un admin, jusqu'à
  J+7, en retard en rouge, 5 lignes) ; 3 Prochains évènements (visibles, hors réunions, 3/5/10, section, état des
  inscriptions par `refusInscription`, « Tout voir ») ; 4 Cases vides (`src/lib/planning/casesVides.ts`, pour U8 :
  colonnes ni optionnelles ni en lecture seule, sur `lignesDeLAnnee`) ; 5 Setlists à préparer
  (`prochainsServicesSansSetlist` de U5 bis, **fichier `src/lib/setlist/prochainsServices.ts` recopié tel quel de
  `lot/u5bis-editeur-setlist`** : la fusion le verra identique) ; 6 Petit déj (`lirePetitDej` de U3 ; une lecture
  en échec n'est jamais « Libre ») ; 8 Scène (programme affiché par `currentProgramme`, ou celui du réglage) ;
  9 Comptes (admins : noms sans compte comme l'administration, ou nouveaux comptes de la semaine) ; 10 Raccourcis
  (ceux que les droits permettent, adresses de Q4). Chaque widget a son chargement, son erreur et son état vide.
- **Page** `src/app/back-office/page.tsx` : titre, puis `TableauDeBord` ; la liste « Tes modules » de B1 reste
  dessous, sur téléphone et tablette en portrait, **jusqu'à B6**.
- **Libellés** `tableauDeBord.*` en FR et 中文 (本主日, 待办, 待准备的歌单, 排班空缺, 近期活动…) : **à relire par Timothée**.
- **Tests** : `tests/tableau-de-bord.spec.ts` (ajouté à `SPECS_GRAND_ECRAN`), 33 tests × 5 projets, vus rouges sur
  fonctions vides puis verts (165) : défauts des rôles (admin, Alice, annonces, louange, les deux, DA, choriste),
  disposition enregistrée, règles pures de chaque widget, écrans sur jeu d'essai (Firestore et Sheet simulés),
  réglages (services, nombre, horizon), widget non permis absent, parts de largeur S/M/L par appareil, 中文 ;
  captures `test-results/tableau-de-bord-captures/` regardées aux cinq tailles (conformes à `bo-tableau-de-bord`,
  `bo-telephone-accueil`, `tablette-portrait-back-office`). Verts aussi : `back-office-espace`,
  `back-office-coupe` sauf « l'ancien tableau des groupes n'a pas de colonne de plus » sur ordinateur (« Batteur
  B. » trouvé 2 fois), rouge deux fois de suite, étranger à B4 (planning des groupes, venu de U2).
- **Choix faits faute de réponse dans la spec** : un service = une catégorie de setlist (Culte Francophone,
  Campus, Intergroupe, Interfranco, groupes, classes EDD), un bloc par grille (Campus matin et soir, Fidélité et
  ses musiciens) ; Ce dimanche montre toutes les cases (la planche n'en montrait que 4) ; défaut de Cases vides
  pour un non-admin = ses `plannings`, sinon ceux qu'il publie ; Setlists à préparer : réglage limité aux services
  où l'on crée, Culte pour un admin qui n'en a pas ; À faire = jusqu'à J+7 ; Petit déj et Cases vides partent du
  dimanche courant ; le « Personnaliser » de la planche arrive avec B5.

**05/10/2026 — B5 « Personnaliser » codée** (commit « feat(U6): B5 — personnaliser le tableau de bord… »). Reste
B6 (barre du bas du Back-Office, « Plus », feuille « Ta barre du bas »).

- **Règles pures** : `catalogue`, `ajouterWidget` (à la fin, taille de la table, jamais deux fois), `retirerWidget`,
  `deplacerWidget`, `changerTaille`, `changerReglages` (`src/lib/tableauDeBord/disposition.ts`) ; réglages de chaque
  widget en pastilles, `groupesDeReglages` et `choisirReglage` (`src/lib/tableauDeBord/reglages.ts`), qui lisent les
  choix actifs avec les règles mêmes des widgets (ce qui est coché est ce qui s'affiche).
- **Écran** (`TableauDeBord.tsx`, `OutilsWidget.tsx`, contexte `EditionWidgetContext` dans `widgets/Cadre.tsx`) :
  « Personnaliser » → « Terminé » (encre) et « Disposition par défaut » ; bandeau « Ajouter un widget » (widgets
  permis non affichés, sinon « Tous les widgets sont déjà affichés. ») ; par widget, contour pointillé et barre
  poignée · Monter · Descendre · S M L · Réglages du widget · Retirer le widget ; glisser à la souris, au toucher et
  au clavier (`useSensorsAvecClavier`, annonces FR et 中文). Sur téléphone, « Disposition par défaut » passe sur sa
  ligne, sous le titre (le titre et deux boutons ne tiennent pas à 390 px).
- **Écriture** (`ecrireTableauDeBord`, `src/lib/firebase/backOffice.ts`, REST) : à chaque geste, `tableauDeBord` et
  `majLe` seuls (masque : la barre du bas de B6 reste) ; les écritures partent l'une après l'autre ; refusée, la
  disposition reste à l'écran avec « Disposition non enregistrée ». « Disposition par défaut » demande
  confirmation puis **retire** `tableauDeBord` du document (absent = défaut du rôle, recalculé, jamais recopié).
- **Règle** `match /backOffice/{uid} { allow read, write: if signedIn() && request.auth.uid == uid; }`
  (`firestore.rules`, patron d'`onboarding/{uid}` ; aucun droit dans `access.ts`, `widgetsPermis` filtre déjà
  l'affichage). **À publier par Timothée** dans la console Firebase : d'ici là, en ligne, la lecture et l'écriture
  sont refusées (défaut affiché, « Disposition non enregistrée » à chaque geste).
- **Libellés** `tableauDeBord.perso.*` et `tableauDeBord.reglages.*` en FR et 中文 (自定义, 完成, 恢复默认布局,
  添加小组件, 上移, 下移, 小组件设置, 移除小组件…) : **à relire par Timothée**.
- **Tests** (`tests/tableau-de-bord.spec.ts`, fin du fichier) : 18 de plus × 5 projets, vus rouges sur fonctions
  vides puis verts : règles pures (catalogue, gestes, réglages à un et à plusieurs choix, règle lue dans
  `firestore.rules`), écrans (Terminé, catalogue sans Comptes, ajouter, retirer, Monter / Descendre, glisser, S / M /
  L selon l'appareil, réglage qui change le contenu, Réussite 2 relue dans un second contexte, « Disposition par
  défaut » refusée puis acceptée, écriture refusée, 中文) ; captures `test-results/tableau-de-bord-captures/*-personnaliser.png`.
- **Choix faits faute de réponse dans la spec** : un réglage à plusieurs choix garde toujours au moins un choix ;
  « Toutes » (section) et « Celui qui est affiché » (programme) retirent la clé, donc reviennent au défaut ; choix
  des services de Ce dimanche = tous les services ; Retirer ne demande pas confirmation (le catalogue le rend) ; la
  disposition touchée n'est pas relue pendant la visite (le dernier geste fait foi).

**05/10/2026 — B6 « Barre du bas » codée** (commit « feat(U6): B6 — barre du bas du Back-Office… »). La suite
parallèle B4–B6 est finie ; reste sa fusion dans `lot/u6-back-office`.

- **Règles pures** (`src/lib/tableauDeBord/barre.ts`) : `barreParDefaut` (Q13 : Accueil · Calendrier · Tâches ·
  Planning parmi les entrées permises, complété dans l'ordre du menu ; Calendrier arrivant avec U8, un admin a
  aujourd'hui Accueil · Tâches · Planning · Évènements, Alice Accueil · Tâches · Évènements), `barreAffichee` (la
  barre enregistrée dans son ordre, sans entrée inconnue, en double ou sans droit, 4 au plus, complétée dans
  l'ordre du menu ; absente = défaut), `listeDeLaFeuille`, `basculer` (une cinquième refusée), `barreDeLaFeuille`.
- **Barre** (`MobileTabBar.tsx`) : au Back-Office, un responsable a ses 4 onglets + « Plus » (`ongletsBackOffice`,
  `ONGLET_PLUS`, `cleOnglet` dans `src/lib/navigation.ts` : le tableau de bord s'y appelle « Accueil », comme la
  planche) ; « Plus » est marqué sur toute page du Back-Office hors de la barre ; la barre attend le profil et la
  barre enregistrée (jamais d'onglets qui changent sous le doigt). Celle de l'App ne change pas ; un
  non-responsable au Back-Office (« Réservé aux responsables ») garde celle de l'App.
- **Lecture et écriture** : `useBarreDuBas` / `enregistrerBarreDuBas` (`src/lib/tableauDeBord/useBarreDuBas.ts`),
  une lecture de `backOffice/{uid}` par compte et par visite, partagée par la barre et « Plus » ;
  `ecrireBarreDuBas` (`src/lib/firebase/backOffice.ts`, REST) n'écrit que `barreDuBas` et `majLe` (masque : la
  disposition du tableau de bord reste). Refusée, la barre d'avant revient avec « Barre non enregistrée ». Aucune
  règle nouvelle : celle de B5 (`backOffice/{uid}`) couvre le champ.
- **« Plus »** (`/back-office/plus`, `src/components/backOffice/PagePlus.tsx`, planche `bo-telephone-plus`) : une
  ligne par entrée hors barre, en cartes comme la planche (gestion, puis Messages, puis Statistiques), contenu selon
  les droits (Planning + « import · sans compte » pour un admin ; Évènements + « programmes de scène » pour la
  coordination ; Équipes + « personnes et droits » pour un admin ; Messages = « Notifier » seul pour un droit
  `notify`), pastilles de Q15 (Tâches : à faire pour moi, comme « Mes tâches » ; Messages : signalements et
  propositions en attente, admins), comptées seulement pour une entrée posée là ; « Personnaliser la barre »
  (question 9) ; « Revenir à l'app » (dernière page de l'App, mémoire du sélecteur, `useDernierePage`).
- **Feuille « Ta barre du bas »** (`FeuilleBarreDuBas.tsx`, planche `bo-telephone-barre-perso`, feuille `vaul`) :
  entrées permises, la barre d'abord ; cases rondes (4 au plus, la cinquième grisée) ; indices « tableau de bord »,
  « + scène » (coordination), « admins » ; poignées au doigt, à la souris et au clavier (`useSensorsAvecClavier`,
  annonces du tableau de bord) ; aperçu de la barre ; « Remettre la barre par défaut » ; « Terminé ».
- **La liste « Tes modules »** de B1 sous le tableau de bord est retirée (clé `backOffice.menu` retirée).
- **Correction de B1** : le sélecteur ne retient plus `/login` comme dernière page de l'App (après la connexion,
  « App » et « Revenir à l'app » y ramenaient).
- **Libellés** `backOffice.barre.*` et `backOffice.plus.*` en FR et 中文 (首页, 更多, 自定义底部栏, 你的底部栏, 恢复默认底部栏,
  返回应用…) : **à relire par Timothée**.
- **Tests** : `tests/barre-back-office.spec.ts` (nouveau, 20 tests ; vus rouges sur fonctions vides, puis verts sur
  téléphone et tablette ; sur ordinateur et grands écrans, seuls les tests purs et « pas de barre du bas »
  tournent) : règles pures, barre d'un admin et d'Alice (Réussite 2), barre de l'App inchangée, repli sans droit,
  « Plus » marqué hors barre, cartes et contenus selon les droits, pastilles, feuille (4 au plus, aperçu, rien
  avant Terminé, masque qui garde le tableau de bord), ordre au clavier, défaut retiré du document, écriture
  refusée, Réussite 3 (relue sur une tablette, autre contexte), 中文 ; captures
  `test-results/barre-back-office-captures/` regardées (conformes à `bo-telephone-accueil`, `bo-telephone-plus`,
  `bo-telephone-barre-perso`, `tablette-portrait-back-office`). `tests/back-office-espace.spec.ts` : sur
  téléphone et tablette, le menu est désormais la barre du bas.
- **Choix faits faute de réponse dans la spec** : « Plus » est une page (`/back-office/plus`, hors table Q4) et
  non un menu ; la feuille s'ouvre depuis « Plus » seulement ; rien ne s'écrit avant de la refermer
  (« Terminé », le voile ou le geste vers le bas valent tous « Terminé ») ; moins de 4 cochées : la barre est
  complétée dans l'ordre du menu (l'aperçu le montre) ; « Remettre par défaut » retire `barreDuBas` du document ;
  pastilles dans « Plus » seulement (ni sur les onglets ni sur la barre latérale) ; descriptions de Tableau de
  bord, Calendrier et Statistiques écrites d'après leurs voisines (absentes de la planche).

À faire par Timothée (suite B4–B6) : publier `firestore.rules` (règle `backOffice/{uid}` de B5, qui sert aussi
la barre du bas) ; relire le 中文 de `tableauDeBord.*`, `backOffice.barre.*`, `backOffice.plus.*`.

### Lot U6 (branche `lot/u6-back-office`)

**05/10/2026 — B3 « Tâches et Évènements » codée** (branche `lot/u6-back-office`, après la fusion de
`lot/u1-scene-saison`, commit « feat(U6): B3 — Tâches et Évènements… »). Faites : R1 à R4, B1 à B3. Restent B4 à B6
(dans `lot/u6b-tableau-de-bord`). La route d'attente `src/app/back-office/[entree]/` est retirée (dernière entrée
posée) avec ses libellés `backOffice.enAttente` et `backOffice.scene`.

- **Tâches** : `/back-office/taches` mène au premier pôle ; `…/taches/<pôle>` = la page d'un pôle d'avant (déplacée
  de `src/app/taches/[pole]/`), sous « Tâches » et un onglet par pôle (`tachesDuBackOffice`, `access.ts` : ses
  pôles, Louange compris, ordre de `TACHE_POLES` ; tous pour un admin) ; le nom du pôle passe en titre de niveau 2.
  **App** : `/taches` = « À faire pour moi » seul (question 3), la liste des pôles laisse place, pour qui a l'entrée
  Tâches, à la ligne « Les tâches des pôles · Back-Office » (planche `mes-taches-telephone`). `/taches/<pôle>`
  redirige. Les notifications « tâche confiée » et « tâche faite » ouvrent désormais `/taches` (un musicien du pôle
  Louange n'est pas responsable : la page du pôle lui serait fermée) ; un lien déjà envoyé suit la redirection.
- **Évènements** (`src/app/back-office/evenements/`) : titre et sous-parties `sousPartiesEvenements` (`access.ts`,
  table Q2 : Évènements = admin, coordination, droit d'annonces ; Réunions = admin, un pôle `polesDe`,
  `dansEquipes` ou `referentDe` ; Scène = coordination) sur les trois listes seulement ; qui n'a que des réunions
  arrive sur Réunions. Listes (`ListeGestion.tsx`) en lignes compactes du calendrier (`EvenementCard`, prop `href`)
  vers la fiche de gestion : Évènements = ceux qu'on gère (`canEditEvenement`), réunions à part ; Réunions = celles
  de ses pôles et équipes (`estDeLaReunion`, toutes pour un admin) ; à venir puis « Évènements passés (n) ».
  « Nouvel évènement » / « Nouvelle réunion » (`?reunion=1` : seuls les publics de réunion).
  - `…/nouveau` et `…/<id>/modifier` : `NouveauClient` et `ModifierClient` déplacés ici, retour à la fiche de gestion.
  - `…/<id>` : `EvenementClient espace="back-office"` ; évènement = carte de gestion (Modifier, Dupliquer,
    Supprimer, inscriptions, QR) puis la fiche ; **réunion** = planche `bo-reunion-avant` (`EnTeteReunion.tsx` :
    « Réunion de pôle · DA » ou « Réunion d'équipe · TEAM RÉGIE », titre, « Samedi 10 octobre · 20:00 · Salle 2 ·
    organisée par … », « Modifier », « Dupliquer pour la prochaine », « Supprimer ») ; Sujets (et Tâches) à gauche,
    Compte rendu et Réunions précédentes à droite, le compte rendu en tête sur téléphone et tablette. Ouverte à qui
    gère, ou à une personne de la réunion (sans les boutons) ; sinon « Cette page est réservée… ».
  - `…/scene` : `SceneClient gestion` (l'écran de la coordination de U1, tel quel : programmes, saison, ordre de
    passage, volets), coordination seule (« Réservé à la coordination. »).
- **App** : la fiche garde inscription, sujets, compte rendu, tâches ; la carte de gestion (organisateur,
  coordination) garde le panneau des inscriptions et le QR, mais Modifier, Dupliquer, Supprimer laissent place à
  « Gérer dans le Back-Office » (responsables seuls). « Nouvel évènement » du calendrier ouvre le formulaire du
  Back-Office (responsables). La scène de l'App ne gère plus rien (ni Nouveau programme, ni Masquer, ni saison, ni
  ordre de passage en écriture) ; la coordination y réserve comme les groupes et a « Gérer dans le Back-Office ».
  `/evenements/nouveau` (avec `?from=`) et `/evenements/<id>/modifier` redirigent.
- **Interrupteur coupé** : rien ne change (toute la section Évènements et `/taches` sont déjà en 404) ; neuf adresses
  `/back-office/taches|evenements/…` de plus vérifiées en 404.
- **Libellés** `backOffice.gerer`, `tachesDesPoles`, `sceneReserve`, `aucunEvenement`, `aucuneReunion`,
  `nouvelleReunion`, `aVenir`, `reunionDePole`, `reunionDEquipe`, `organiseePar`, `dupliquerProchaine`,
  `parties.evenements|reunions|scene` en FR et 中文 (在后台管理, 各部门的任务, 仅限协调组。, 没有需要管理的活动。,
  暂无会议。, 新建会议, 即将举行, 部门会议 · …, 团队会议 · …, 组织者：…, 复制为下一次, 活动, 会议, 舞台) ;
  `taches.poles` retirée.
- **Tests** : `tests/back-office-admin.spec.ts`, bloc B3 (24 tests : `sousPartiesEvenements`, Tâches, App
  « À faire pour moi », liens de la cloche, listes, fiches, création, modification, redirections, « Gérer dans le
  Back-Office », Scène, 中文, captures `test-results/back-office-captures/b3-*.png`) écrits avant le code, vus rouges
  (22 sur 24 ; les deux verts d'avance décrivent une absence), puis verts sur les cinq projets.
  `back-office-coupe.spec.ts` étendu. Tests déplacés au Back-Office : `taches`, `taches-evenements`,
  `nouveaux-membres` (pages des pôles), `evenements` (créer, modifier, dupliquer, supprimer, carte de gestion ; Steph,
  l'organisateur des fixtures, reçoit le droit d'annonces d'une section pour être responsable), `reunions` (dupliquer,
  créer), `programme-scene` et `scene-saison` (la coordination ouvre `/back-office/evenements/scene` ; l'onglet de
  l'App se vérifie dans l'App, et le titre du programme en cours, même règle `currentProgramme`, au Back-Office),
  `back-office-espace` (l'entrée Tâches mène au pôle).
  Suites voisines vertes sur ordinateur, téléphone et tablette, sauf **un test instable d'avant B3** :
  `reunions.spec.ts` « elle réordonne au clavier », téléphone seul, rouge une fois sur deux **aussi sur la fiche
  d'avant B3** (contre-épreuve faite) : la flèche ne fait pas changer le sujet de place ; non touché.
- **Choix faits faute de réponse dans la spec** : un organisateur qui n'est pas responsable (fiche d'avant le lot,
  réunion Louange d'un musicien) ne voit plus ni Modifier ni « Gérer dans le Back-Office » : la coordination gère
  à sa place ; le panneau des inscriptions et le QR restent aussi dans l'App (Q14 ne déplace que Modifier, Dupliquer,
  Supprimer) ; « Supprimer » d'une réunion est à côté des deux boutons de la planche, en lien discret ; les titres
  des sous-parties ne coiffent que les listes (une fiche prend la page, comme la planche) ; la scène du Back-Office
  garde les volets Entraînements et Programme, comme l'écran d'avant ; l'équipe est nommée par son libellé
  d'organigramme (« TEAM RÉGIE », comme R4) ; les tâches d'une réunion restent sous les sujets.
- **À faire par Timothée** : rien dans `firestore.rules` (aucun droit ne change) ; relire le 中文 des libellés
  ci-dessus.

**05/10/2026 — B2 « Admin fusionnée » codée** (branche `lot/u6-back-office`, après la fusion de
`lot/u2-planning-2027` et `lot/u3-petit-dej`, commit « feat(U6): B2 — Admin fusionnée… »). Faites : R1 à R4, B1,
B2. Restent B3 (Tâches et Évènements), et B4 à B6 (dans `lot/u6b-tableau-de-bord`).

- **Blocs de l'administration** sortis de `admin/page.tsx` dans `src/components/admin/` (un fichier par bloc, chacun
  charge ses données) : `Reception` (signalements, propositions), `Personnes` (Membres : fiche, pôles, droits),
  `InscriptionsComptes`, `ImportPlanning` (import du Sheet, « Reprendre les noms du petit déj »), `SansCompte`,
  `ImportEquipes` (import de l'organigramme, « Recalculer »), et `commun.tsx` (`Pill`, `ListePuces`,
  `ReserveAuxAdmins`). Notifier sort de `notifier/page.tsx` dans `src/components/messages/Notifier.tsx`.
- **Pages** (table Q3, adresses Q4), titre et sous-parties en contrôle segmenté
  (`src/components/backOffice/EnTeteEntree.tsx`, `nav` « Sous-parties », absent s'il n'y a qu'une sous-partie) :
  - **Messages** (`/back-office/messages`) : Réception (admins), Notifier (`…/notifier`, droit `notify`),
    Questionnaire (`…/questionnaire`, admins) ; qui ne fait que notifier arrive sur Notifier. Notifier y perd
    « Publier un planning » (passé au Planning, « Publier le T… » de U2) et la destination « Annonces » (question 13).
  - **Équipes** (`/back-office/equipes`) : Organigramme (`EquipesClient` en gestion, droit Équipes), Personnes,
    Inscriptions, Import (admins). Dans l'App, `/equipes` se lit, même pour un admin (question 4) ; le lien
    « Ouvrir dans l'administration » de la fiche mène à Équipes › Personnes.
  - **Planning** (`/back-office/planning`) : mène au premier planning de la personne ; `…/<onglet>` pour
    `planningsDuBackOffice` (`src/lib/access.ts` : ceux qu'on remplit ou publie, dans l'ordre des onglets ; tous pour
    un admin), en pilules « Plannings » ; Import et Sans compte (admins). Les pages sont celles de l'App
    (`src/app/planning/*/page.tsx`), rendues en gestion par le contexte `GestionPlanning`
    (`src/lib/planning/gestion.ts`) : saisie, « Publier le T… », export et brouillon **au Back-Office seulement**.
    La grille s'ouvre directement en modification pour qui la remplit (plus de bouton « Modifier » ni « Terminé » :
    clés `planning.grille.modifier` et `termine` retirées). Pleine largeur.
- **App** : le planning se lit (ni saisie, ni export, ni publication, ni brouillon, même pour qui en a le droit) ;
  l'onglet Table montre la carte Petit déj (inchangée : « Je m'inscris », ＋, ✎, « Retirer ») et la carte compacte
  « Prépa. Table du Seigneur » (l'équipe du dimanche qui vient), sans grille. Au Back-Office, la Table est la grille
  seule (sa colonne Petit déj lit les inscriptions par `fetchTable`).
- **Anciennes adresses** : `/admin` → `/back-office`, `/notifier` → `/back-office/messages/notifier` ; Moi et le
  menu du compte n'ont plus Notifier ni Administration ; la notification d'un signalement ouvre Messages. **Interrupteur
  coupé (en ligne), rien ne change** : `/admin` et `/notifier` restent les pages d'avant (`AncienneAdmin.tsx` assemble
  les mêmes blocs en onglets), Moi et le menu les gardent, toutes les adresses `/back-office/…` répondent 404.
- **Libellés** `backOffice.sousParties`, `plannings`, `planningReserve`, `adminReserve`, `parties.*` en FR et 中文
  (收件箱, 发送通知, 问卷, 组织架构, 成员, 注册, 导入, 排班表, 无账号 ; « 仅限该排班表的负责人。 », « 仅限管理员。 ») ;
  `backOffice.administration` retirée. Les anciens blocs restent en français (Q16).
- **Tests** : `tests/back-office-admin.spec.ts` (nouveau, ajouté à `SPECS_GRAND_ECRAN`) écrit avant le code et vu
  rouge (19 tests sur 19), puis vert sur les trois appareils et les deux grands écrans : `planningsDuBackOffice`,
  chaque bloc à sa place avec ses droits, redirections, App en lecture, Table en cartes, Moi et menu du compte,
  captures `test-results/back-office-captures/b2-*.png`. `back-office-coupe.spec.ts` : `/admin` et `/notifier`
  inchangés, Moi garde Notifier et Admin, sept adresses du Back-Office en 404. Tests déplacés au Back-Office (saisie,
  publication, export, brouillon) : `planning-grille`, `-2027`, `-campus`, `-edd`, `-groupes-grille`, `-table`,
  `-export-modele`, `-import`, `-petit-dej`, `equipes`, `evenements` (inscriptions), `coherence` (fichiers déplacés).
- **Choix faits faute de réponse dans la spec** : l'App montre ce que voit un membre (pas de brouillon, même pour qui
  remplit ou publie) ; « Publier le T… » au Back-Office seulement ; les pilules gardent les libellés des onglets de
  l'App (« Culte Franco », « Prépa. Table ») plutôt que ceux, plus courts, de la planche ; un planning qu'on ne
  remplit ni ne publie répond « Page réservée aux responsables de ce planning. » au Back-Office (il se lit dans
  l'App) ; Notifier, au Back-Office, garde « Planning » et « Mes services » comme destinations ; la Réception reste
  l'écran d'aujourd'hui (la liste et le message côte à côte des planches `bo-reception-*` sont à
  `spec-pages-en-grand.md`, Q15).
- **À faire par Timothée** : rien dans `firestore.rules` (aucun droit ne change : chaque bloc garde sa règle).

**05/10/2026 — B1 « Espace » codée** (branche `lot/u6-back-office`, après la fusion de `lot/u4-navigation`,
commit « feat(U6): B1 — espace Back-Office… »). Faites : R1 à R4, B1. Restent B2 à B6.

- **Droits purs** (`src/lib/access.ts`) : `estResponsable` (Q1 : admin, ou `poles` écrit, `plannings`, `notify`,
  `annonces`, droit Équipes, `referentDe` ; le pôle Louange implicite ne compte pas), `entreesBackOffice` (table Q2,
  dans l'ordre du menu ; Planning = admin, `plannings` ou `canPublishPlanning`), `widgetsPermis` (table des
  widgets, ordre de `WIDGETS`). Calendrier et Statistiques (entrées), Calendrier et Chants les plus joués
  (widgets) sont écartés par `ENTREES_A_VENIR` / `WIDGETS_A_VENIR` : **U8 et U7 retirent la leur de ces listes**
  (Q17). Un admin voit donc 6 entrées. Modèle de § Modèle dans `src/types/backOffice.ts`. Aucune règle Firestore :
  le menu ne protège rien, chaque sous-partie garde la sienne.
- **Barres** (`src/lib/navigation.ts`) : `espaceDe(pathname)` (tout `/back-office…`), `entreesBarre("back-office",
  { …, permises })` rend les entrées aux adresses de Q4 ; `exact` pour le tableau de bord (courant sur
  `/back-office` seul) ; `estEntreeActive` ignore la barre oblique finale (`trailingSlash`). La barre latérale
  (`BarreLaterale.tsx`) montre l'espace de la page.
- **Sélecteur** `src/components/layout/SelecteurEspace.tsx` (« App · Back-Office », `role="group"` « Choisir
  l'espace », espace courant `aria-current="true"`), pour les responsables seuls, interrupteur ouvert : dans la
  place de U4 de la barre latérale dépliée (et de la barre par-dessus de la tablette en paysage, qui se referme au
  choix) ; dans la barre du haut après le label sur tablette en portrait ; **sur téléphone (< 640 px) à la place
  du label, et sans le bouton de langue** (question 5 : la langue passe par Moi). Barre réduite : rien (U4,
  question 2). Mémoire de session (`sessionStorage`, une clé par espace) : chaque lien rouvre la dernière page de
  son espace, sinon `/back-office` ou `/planning`.
- **Pages** : `src/app/back-office/layout.tsx` (404 interrupteur coupé ; `EspaceBackOffice.tsx` : « Réservé aux
  responsables. », « Se connecter » sans compte) ; `src/app/back-office/page.tsx` = titre « Tableau de bord » et
  « {jour} · bonjour {prénom} », pleine largeur, et, sur téléphone et tablette en portrait seulement, la liste
  « Tes modules » (entrées permises) **en attendant B4 (widgets) et B6 (barre du bas du Back-Office)**, qui la
  remplacent ; `src/app/back-office/[entree]/page.tsx` : Planning, Tâches, Évènements, Équipes, Messages
  mènent, en attendant B2 et B3, à l'écran d'aujourd'hui (liens selon les droits : `/planning`, `/taches`,
  `/evenements`, `/evenements/scene`, `/equipes`, `/notifier`, `/admin`) — **chaque tranche pose sa page à
  l'adresse fixe, qui l'emporte ; la dernière retire ce fichier** ; toute autre adresse répond 404
  (`dynamicParams = false`, Calendrier compris jusqu'à U8).
- **Libellés** `backOffice.*` en FR et 中文 (sélecteur « 应用 · 后台 », question 14 ; menu 仪表盘, 日历, 排班表, 任务,
  活动, 团队, 消息, 统计 ; « 仅限负责人。 »).
- **Tests** : `tests/back-office-espace.spec.ts` (nouveau, ajouté à `SPECS_GRAND_ECRAN`), 23 tests × 5 projets (dont les captures),
  vus rouges sur fonctions vides, puis verts : responsables et non-responsables, table des entrées, adresses,
  widgets, choriste sans sélecteur, « Réservé aux responsables » (choriste, visiteur), passage App → Back-Office
  et menu d'un admin (6) et d'Alice (3), entrée en attente, 404, mémoire de session, téléphone, tablette en
  portrait, grand écran (réduite, dépliée, par-dessus), 中文 ; captures `test-results/back-office-captures/`
  (regardées : conformes à `bo-tableau-de-bord`, `bo-telephone-accueil`, `tablette-portrait-back-office` pour
  l'en-tête et la barre latérale). `tests/back-office-coupe.spec.ts` : `/back-office`, `/back-office/taches`,
  `/back-office/evenements` en 404, aucun sélecteur même pour un admin. Verts aussi :
  `navigation-grand-ecran`, `look-navigation`, `look-barres`, `look-fondations`, `look-halo`, `look-secondaires`,
  `i18n-hydration`, `coherence`, `rappels-regroupes`.
- **Choix faits faute de réponse dans la spec** : téléphone = moins de 640 px (le seuil où la barre du bas se
  centre) ; le lien de l'espace courant mène aussi à sa dernière page ; la mémoire retient l'adresse et ses
  paramètres ; la barre du bas reste celle de l'App au Back-Office jusqu'à B6 (aucune entrée n'y est marquée) ;
  l'ordre des widgets permis est celui de `WIDGETS` (le catalogue de B5 pourra le reprendre).

**05/10/2026 — R4 « Réunions d'équipe » codée** (branche `lot/u6-back-office`, commit « feat(U6): R4 — réunions
d'équipe… », après R3). Les tranches R1 à R4 sont faites ; B1 à B6 ne sont pas commencées.

- **Public** `equipe:<id>` (`EvenementPour`, ids de la table `EQUIPES`). `equipeDuPour` et `estReunion` (pôle ou
  équipe) dans `src/lib/access.ts` ; partout où une réunion de pôle était reconnue (`poleDuPour`), une réunion
  d'équipe l'est aussi : formulaire sans inscriptions, carte et fiche sans pied d'inscription, cartes Compte
  rendu, Sujets et Réunions précédentes, question de reprise à la création, ouvertures d'inscriptions du cron.
  Pastille et choix du public = le nom de l'équipe (`equipes.team.<id>` : « TEAM RÉGIE », « 音控组 »), aucun libellé
  nouveau.
- **Profil** : `dansEquipes` et `referentDe` (`src/types/user.ts`, lus par `fromFsProfile`) sont recopiés par
  `recalculerPoles` (`src/lib/equipes/serveur.ts`) avec `poles`, d'après `rattachementDe`
  (`src/lib/equipes/organigramme.ts`, pur, ordre de la table) ; un profil inchangé n'est pas réécrit. Ils suivent
  donc l'import du Sheet et chaque enregistrement d'une équipe (`/api/equipes/poles`, membres d'avant et d'après).
  La table des 13 équipes passe dans `src/lib/equipes/table.ts` (réexportée par `organigramme.ts`) pour que
  `access.ts` la lise sans tirer la lecture du Sheet.
- **Bouton admin « Recalculer depuis l'organigramme »** : onglet Équipes de `/admin`, à côté de l'import (Équipes ›
  Import viendra avec B2) ; `POST /api/equipes/poles` `{ tous: true }`, **admins seuls** (403 sinon), qui appelle
  `recalculerDepuisOrganigramme` : tous les membres des équipes, et personne d'autre (un pôle coché hors
  organigramme reste, D10). Affiche « N profils mis à jour. ».
- **Droits en double** : `canSeeEvenement`, `estDeLaReunion` (membres = `dansEquipes`, l'organisateur, un admin ;
  ni la coordination ni un autre pôle), `canCreateEvenement` (référent ou admin), `creatableEvenementPours` (les
  équipes dont on est référent, après les pôles ; les 13 pour un admin). `firestore.rules` : `estDeLaReunion` lit
  `dansEquipes` (donc sujets et compte rendu suivent), `allow create` de `evenements/{id}` accepte un référent
  (`referentDe`), et `users/{uid}` à la création refuse `dansEquipes` et `referentDe` non vides.
- **Destinataires** (`destinatairesEvenement`, `src/lib/evenements/serveur.ts`) : les profils qui portent
  l'équipe dans `dansEquipes` — « Prévenir », compte rendu et veille du rappel du matin. Le cron prend ces
  destinataires pour la veille de toute réunion (pôle ou équipe).
- **Tests** : `tests/reunions.spec.ts`, 15 tests de plus (vus rouges, puis verts, ordinateur, téléphone,
  tablette) : `equipeDuPour` / `estReunion`, `rattachementDe`, `recalculerPoles` et « Recalculer » sur une base
  Admin simulée, destinataires, droits (voir, en être, créer, publics), règles relues, cron relu ; une référente
  crée la réunion de son équipe (sans inscriptions, sujets ensuite), un membre non référent ne peut pas, un
  membre la voit dans l'agenda et y ajoute un sujet, un autre pôle et la coordination ne voient ni la fiche ni
  l'agenda ; capture `test-results/reunions-captures/*-reunion-equipe.png`. `tests/equipes.spec.ts` : le bouton
  admin envoie `{ tous: true }` et rend compte.
- **Choix faits faute de réponse dans la spec** : la coordination ne voit pas une réunion d'équipe dont elle
  n'est pas (comme une réunion de pôle) ; côté règles, `isCoordination()` peut toujours créer n'importe quel
  évènement, réunions comprises (règle d'avant, inchangée ; le navigateur ne le propose pas) ; le recalcul de
  tous est réservé aux admins, la propagation par équipe reste ouverte au droit `equipes` ; pas de libellé
  « Réunion d'équipe · … » dans l'App (la fiche du Back-Office le portera avec B3, comme « Réunion de pôle · DA »).
- **Instable avant R4, non touché** : `equipes.spec.ts` « admin : le bouton d'import rend compte… » échoue de
  temps en temps (`getByText(/13 équipes/)` trouve aussi le paragraphe d'aide de l'import, écrit au lot 16, quand
  le compte rendu arrive avant la vérification) ; vert à la relance.

**05/10/2026 — R3 « Compte rendu et rappels » codée** (branche `lot/u6-back-office`, commit « feat(U6): R3 — compte
rendu et rappels du matin… », après R2).

- **Carte « Compte rendu »** (`src/components/reunions/CompteRenduCarte.tsx`), sur la fiche `/evenements/<id>` d'une
  réunion de pôle, **en tête** des cartes de réunion (au-dessus des sujets), pour toute personne de la réunion
  (`estDeLaReunion`) : vide = aide de la planche, champ en pointillés, « Enregistrer le lien » ; collé = « Google
  Doc · ajouté par Alice Q. le 4 oct. », « Ouvrir » (nouvel onglet), ✕ « Retirer le lien du compte rendu » (avec
  confirmation). **B3 la posera sur la fiche du Back-Office.** Libellés `evenements.compteRendu.*` en FR et 中文.
- **Écriture** : `majCompteRendu` (`src/lib/firebase/evenements.ts`), PATCH du seul champ `compteRendu` (ni
  `updatedAt`), `{ url, parUid, parNom, le }` ou `null`. Lien vérifié par `lienCompteRendu`
  (`src/lib/reunions/compteRendu.ts` : tout `https://` complet, rogné, question 12) ; source affichée par
  `sourceDuLien` (« Google Doc », « Google Drive », sinon le nom du site).
- **Règle** (`firestore.rules`, `allow update` de `evenements/{id}`) : en plus de l'organisateur et de la
  coordination, `estDeLaReunion(resource.data) && changeSeulement(['compteRendu'])`, avec `compteRendu == null` ou
  `parUid == request.auth.uid` et `url.matches('https://.+')`. Miroir noté dans `access.ts` (la carte s'affiche par
  `estDeLaReunion`).
- **Rappel du matin** (`src/app/api/cron/reminders/route.ts`) : la veille d'un évènement **ne part plus à part**
  (question 8 : réunions et évènements à inscriptions). Trois sortes de lignes, préférence « Évènements », une clé
  `notifLog` par (ligne, personne) : veille (clé du lot 6 gardée, `rappel-evenement-<id>`) — réunion : tout le
  pôle, « Réunion DA demain, 20:00 : 1 sujet » (sujets ni traités ni repris) ; autre : la phrase du lot 6 ; compte
  rendu collé depuis hier (`compteRendu.le >= hier`) — les autres personnes de la réunion, « Compte rendu ajouté :
  Réunion DA du 3 octobre », clé `compte-rendu-<id>-<le>` ; ouvertures d'inscriptions (comme avant). Le message est
  composé par `notificationsDuMatin` (`src/lib/reunions/rappels.ts`, pur) : un seul passage par personne, un seul
  `sendPushToUids` dans la route.
- **Tests** : `tests/reunions.spec.ts`, 16 tests de plus (52 × ordinateur, téléphone, tablette ; vus rouges sur
  modules vides, puis verts) : lien et source, règle relue, libellés, lignes FR et 中文, un seul message quand
  service, tâche et réunion tombent le même jour (FR et 中文), sans service, réunion seule, le cron relu ; carte :
  coller (lien refusé, seul champ écrit, à son nom, relu après rechargement), ouvrir et retirer, admin hors pôle,
  pas de carte hors réunion ; captures `test-results/reunions-captures/*-compte-rendu-vide.png`, `*-compte-rendu.png`.
  `evenements.spec.ts`, `taches.spec.ts`, `taches-evenements.spec.ts`, `rappels-regroupes.spec.ts`,
  `back-office-coupe.spec.ts` verts (637 passés, 2 sautés d'avant).
- **Choix faits faute de réponse dans la spec** : le lien se colle **avant comme après** la réunion (la planche
  `bo-reunion-avant` montre le champ avant) ; toute personne de la réunion le **retire** ou le remplace (retirer
  puis coller), comme la règle proposée ; « Enregistrer le lien » grisé tant que le champ est vide ; la ligne de la
  veille prend le **titre** de la réunion (« Réunion DA », comme la planche ; une réunion d'équipe de R4 suivra
  sans changement) et se tait sur le nombre quand il n'y a aucun sujet ; un lien remplacé est annoncé à nouveau ;
  la personne qui colle n'est pas prévenue, les admins hors pôle non plus (« personnes de la réunion » =
  `destinatairesEvenement`) ; titre d'une notification sans service ni tâche : « Inscriptions ouvertes » si elle
  n'a que des ouvertures, « Rappel — <titre> » pour une seule veille, sinon « Rappel des évènements » (中文
  « 活动提醒 »). **Inchangé** : deux échéances de service distinctes (J7, J3, J1) gardent chacune leur notification,
  comme avant ; les lignes vont dans la première.

**05/10/2026 — R2 « Reprise » codée** (branche `lot/u6-back-office`, commit « feat(U6): R2 — reprise des sujets
non traités… », après R1).

- **Question à la création** : `src/app/evenements/nouveau/NouveauClient.tsx`, donc par « Créer » comme par
  « Dupliquer » (`?from=`). À l'envoi d'une réunion de pôle, avant toute écriture, `lireSujetsAReprendre`
  (`src/lib/firebase/sujets.ts`) lit les réunions du même `pour` (`listReunionsDu`, égalité seule : pas d'index
  composite) déjà commencées et leurs sujets rouges ; s'il y en a, la feuille `RepriseSujets.tsx` (planche
  `bo-reunion-nouvelle-telephone`) attend « Non, les laisser » ou « Oui, les reprendre ». Oui : la réunion est
  créée, puis chaque sujet est **recopié** (à son nom, `auteurNom` d'origine, `repriseDe` rempli, ordre 0, 1, 2…)
  et **ensuite** marqué `reprisDans` dans l'ancienne (masque sur ce seul champ, règle de R1). Non : rien n'est
  écrit, ils restent rouges et reviennent à la création suivante (question 11). Une lecture refusée = rien à
  reprendre, la création ne bloque jamais.
- **Purs** (`src/lib/reunions/sujets.ts`) : `sujetsAReprendre` (rouges des réunions commencées, la plus ancienne
  d'abord, chacune dans son ordre), `copieReprise`, `reunionsPrecedentes`, `jourDuMois`.
- **Fiche** `/evenements/<id>` d'une réunion : un sujet repris passe en gris, « repris le 7 novembre » ; sa copie
  dit « repris du 3 octobre ». Carte **« Réunions précédentes »** (`ReunionsPrecedentes.tsx`, planche
  `bo-reunion-avant`) sous les sujets : réunions du même pôle avant celle-ci, la plus récente d'abord, date vers
  leur fiche, « Compte rendu » (lien) ou « pas de compte rendu ». **B3 posera les deux cartes sur la fiche du
  Back-Office.**
- **Modèle** : `Evenement.compteRendu?` (type `CompteRendu`) ajouté et **lu** seulement, pour cette carte ; exclu de
  `EvenementValues` et retiré à la duplication et à la modification, pour que le formulaire ne le recopie ni ne
  l'écrase. **R3** l'écrit (règle, carte, rappels).
- **Tests** : `tests/reunions.spec.ts`, 11 tests de plus (36 × ordinateur, téléphone, tablette ; vus rouges, puis
  verts) : précédentes, à reprendre, copie, règle `reprisDans`, libellés ; oui en dupliquant (copie, marquage,
  « repris du / le »), non (rien d'écrit, reproposé à la création suivante), plusieurs réunions (ni un autre pôle,
  ni une réunion à venir), rien à reprendre = pas de question, carte des précédentes ; captures
  `test-results/reunions-captures/*-reprise.png`, `*-repris.png`, `*-precedentes.png`. `evenements.spec.ts`,
  `taches-evenements.spec.ts`, `back-office-coupe.spec.ts` verts.
- **Choix faits faute de réponse dans la spec** : la question est posée **à l'envoi** du formulaire (la date et le
  public sont connus), avant la création ; Échap ne la ferme pas (il faut répondre) ; elle porte sur **toutes**
  les réunions déjà commencées du même pôle (question 11), sans limite de date ; plusieurs réunions : « Les
  réunions précédentes en ont laissé N : » et la date de chacune à côté du sujet ; la copie garde la date d'ajout
  d'origine ; un sujet repris garde sa case « traité » ; « Réunions précédentes » les montre **toutes** (pas de
  « voir plus ») et n'apparaît pas pour la première réunion d'un pôle ; année ajoutée à la date si elle diffère.

**05/10/2026 — R1 « Sujets à aborder » codée** (branche `lot/u6-back-office`, commit « feat(U6): R1 — sujets à
aborder… »).

- **Données** : sous-collection `evenements/{id}/sujets/{sid}` (`src/types/reunion.ts`), lue et écrite en REST
  (`src/lib/firebase/sujets.ts` : lire, ajouter, changer `ordre` ou `traite` par masque, retirer) ; calculs purs
  dans `src/lib/reunions/sujets.ts` (tri par `ordre` puis date d'ajout, rouge = Q9, nouvel ordre après un glisser
  qui ne réécrit que les sujets déplacés).
- **Droits en double** : `estDeLaReunion`, `peutAjouterSujet` (borne du début vérifiée dans le navigateur, relue à
  l'envoi), `peutRetirerSujet`, `peutOrdonnerSujets` dans `src/lib/access.ts` ; fonctions `reunion`, `organise`,
  `changeSeulement`, `estDeLaReunion` et bloc `match /sujets/{sid}` dans `firestore.rules`, tels que § Règles
  proposées (sans `equipe:`, qui vient avec R4).
- **Carte** `src/components/reunions/SujetsAborder.tsx`, posée sur la fiche d'aujourd'hui `/evenements/<id>`, sous
  la fiche, pour toute personne d'une réunion de pôle : la même carte sert l'App et la gestion (l'organisatrice y
  voit en plus poignées et cases) ; **B3 la posera sur la fiche du Back-Office**. Ordre au glisser et au clavier
  (`useSensorsAvecClavier`, `src/lib/dnd/sensors.ts` : capteur clavier de `@dnd-kit`, annonces en FR et 中文).
  Libellés `evenements.sujets.*` en FR et 中文.
- **Tests** : `tests/reunions.spec.ts`, 25 tests × ordinateur, téléphone, tablette (vus rouges carte coupée, puis
  verts) : droits purs, règles relues dans `firestore.rules`, tri, rouge, nouvel ordre, ajout à la fin à son nom,
  sujet vide, borne du début à l'horloge simulée (19:59 / 20:00, et ajout tapé avant, envoyé après), retrait
  (auteur, organisatrice, admin ; refusé à un autre membre), non-membre, évènement qui n'est pas une réunion,
  « traité », glisser, clavier, rouge après le début, captures (`test-results/reunions-captures/`).
- **Choix faits faute de réponse dans la spec** : après le début, le titre devient « Sujets » avec « N traités sur
  M » et sans compteur, comme `bo-reunion-apres-telephone` ; chaque sujet retirable a un bouton ✕ « Retirer »
  (absent des planches), avec confirmation ; l'ordre et « traité » restent modifiables après le début (pour cocher
  pendant ou après la réunion) ; rouge = `text-red-700` (`#b91c1c`, tout près du `#b3261d` de la planche ;
  le thème n'a pas de jeton « alerte » de ce ton) ; les sujets d'une réunion supprimée restent dans Firestore, illisibles (la règle relit la réunion).

À faire par Timothée : **publier `firestore.rules`** (bloc des sujets, R1 ; R2 n'y change rien, le marquage
`reprisDans` y est déjà ; **R3 : nouvelle branche de `allow update` sur `evenements/{id}`** pour le compte rendu) ;
relire le 中文 de `evenements.sujets`, `evenements.reprise`, `evenements.precedentes`, `evenements.compteRendu`
(`src/locales/zh-CN.json`) et des lignes du rappel (`src/lib/reunions/rappels.ts` : « 明天 20:00：… （1 个议题）»,
« 会议记录已添加：… », titre « 活动提醒 »). **R4 : republier `firestore.rules`** (réunions
d'équipe : `estDeLaReunion`, création par un référent, création des profils), **puis**, depuis l'app en local (même
Firestore que le site en ligne ; le bouton est derrière `BACK_OFFICE`), cliquer une fois **« Recalculer depuis l'organigramme »** (Back-Office › Équipes › Organigramme, bas de page) : sans cela, aucun profil
existant n'a `dansEquipes` ni `referentDe`, et personne ne voit ni ne crée de réunion d'équipe. Après B5 :
republier les règles (`backOffice/{uid}`). B1 ne change aucune règle ; relire le 中文 de `backOffice.*`
(`src/locales/zh-CN.json`).

**06/10/2026 — Retours de Timothée en local : importations retirées, Inscriptions fusionné** (branche
`fix/equipes-imports`). « On va tout faire manuellement » : plus aucune importation de planning ni d'organigramme
depuis le Google Sheet. Le Sheet reste lu pour **afficher** les plannings de 2026 ; seul l'écrire dans l'app part.

- **Retirés** : Planning › Import (« Importer le … depuis le Google Sheet » et « Reprendre les noms du petit
  déj »), Équipes › Import (« Importer l'organigramme du Sheet » et son compte rendu), les routes
  `/api/admin/importer-planning`, `/api/equipes/importer` et `/api/admin/reprendre-petit-dej` (404 même
  interrupteur ouvert), leurs modules devenus orphelins (`src/lib/planning/import.ts`, `parseOrganigramme` et
  `rattacherNoms`, `grillePourReprise` et `planifierReprise`), leurs libellés (`backOffice.parties.import`,
  `backOffice.parties.inscriptions`, `backOffice.plus.contenu.import`) et leurs tests. L'onglet Équipes, vide en
  ligne, quitte aussi l'ancienne administration (`AncienneAdmin.tsx`).
- **Déplacés** : « Recalculer depuis l'organigramme » au bas de Équipes › Organigramme, discret, admins seuls
  (`RecalculerOrganigramme.tsx`, libellés `equipes.recalcul.*` en FR et 中文) ; l'onglet Inscriptions disparaît,
  son bloc (« Les inscriptions sont ouvertes » + Fermer/Ouvrir) passe en tête de Équipes › Personnes. Équipes n'a
  plus que Organigramme · Personnes ; Planning, Plannings · Sans compte. La table Q3 plus haut garde l'état du
  04/10.
- **Gardé ailleurs** : « Décocher » un pôle coché hors organigramme (D10 du lot 16) ne vivait que dans le compte
  rendu de l'import ; il passe dans la fiche d'une personne (Personnes › bloc Pôles).
- **Équipes › Musiciens** ne garde que les musiciens (voir `docs/spec-organigramme.md`).
- **Tests** : `back-office-admin`, `equipes`, `planning-petit-dej`, `planning-import` (réduit à l'historique),
  `back-office-coupe`, `evenements` ; vus rouges puis verts sur ordinateur, téléphone et tablette.

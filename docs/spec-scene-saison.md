# Spec : lot U1 — la scène : la coordination définit la saison de réservation

Lot U1 du chantier « Back-Office, grands écrans, petit déj, setlist »
(`feuille-de-route.md` § 3.U). Suite des lots 3 bis (`spec-programme-scene.md`)
et 12 (`spec-programme-bascule.md`), qui restent vrais sauf ce qui est dit ici.

Statut : **spec écrite le 04/10/2026 ; rien n'est codé.** Attend la validation de
Timothée, puis son go. Part en ligne avec tout le Back-Office, à la fin du
chantier (interrupteur retiré, fusion sur `main`).

## Mots de Timothée

- Réunion de l'équipe, transmise le 03/10/2026 (soir) : « Réservations de la scène
  à mettre en place dans le Back-Office (à préciser). »
- Troisième tour (03/10/2026, nuit) : **option B**, « la coordination définit la
  saison : dates, jours, plages, durée, qui réserve » ; mise en ligne « avec tout
  le Back-Office (pas avant) ».
- Feuille de route § 3.U : « la coordination **définit la saison** (dates
  d'ouverture et de fermeture, jours, plages horaires, durée d'un créneau, qui
  réserve) ; pas de validation de chaque demande ».
- 04/10/2026 : « écrans réunions, réservations de la scène et export avec logo :
  validés ».

## Ce que le code montre (04/10/2026)

- Un programme est `programmes/{id}` : `nom`, `jourJ`, `debut`, `visible`,
  `passages` (`src/types/programme.ts:25-37`) ; un créneau est
  `programmes/{id}/creneaux/{cid}` : `dimanche`, `debut`, `fin`, `quoi`, `qui[]`,
  `note`, auteur (`:40-53`).
- **Seuls les dimanches** se réservent, du premier dimanche ≥ `debut` au dernier
  avant le jour J (`sundaysBetween`, `src/lib/scene/dimanches.ts:17-24`) ; la
  fermeture est calculée (`reservationsClosed`, `:35-37`), sans date réglable.
- Les heures se **tapent à la main**, au quart d'heure, pré-remplies 17:00–18:00
  (`src/app/evenements/scene/CreneauForm.tsx:23,65,83-92` ;
  `Entrainements.tsx:79-81`). Aucune grille, aucune durée.
- **Tout membre connecté** réserve (`firestore.rules:160-166`, création à son
  nom). La liste « Qui » est en dur (`QUI`, `src/types/programme.ts:11-15`) : ni
  « Jeunes » ni « Chorale ».
- Le chevauchement est refusé après relecture (`Entrainements.tsx:52-55`), marqué
  en rouge (`:45`) ; si une course passe, `/api/scene/conflit` prévient les deux
  auteurs. `overlaps()` compare deux plages **du même jour, quel qu'il soit**
  (`dimanches.ts:46-51`).
- Le programme affiché est **calculé** (lot 12) : `programmeState` et
  `currentProgramme` (`dimanches.ts:65-86`), appelés par la page
  (`SceneClient.tsx:66`), l'onglet (`src/components/evenements/EvenementsTabs.tsx:35`)
  et le cron (`src/app/api/cron/reminders/route.ts:83-92`). Un programme créé n'est
  pas épinglé (`SceneClient.tsx:95-97`).
- La coordination gère **dans la même page** que les membres
  (`SceneClient.tsx:141-173` ; `ProgrammeForm.tsx` : nom, jour J, début). Droits :
  `isCoordination` (`src/lib/access.ts:68-73`, `firestore.rules:130-132`),
  `canEditCreneau` (`access.ts:98-104`).
- Rappels : les créneaux du programme courant aux dates J-7, J-3, J-1, fondus dans
  le rappel du matin (`route.ts:174,215-223`) ; la requête
  `.where("dimanche", "in", dates)` (`:89-90`) marche pour **n'importe quelle
  date**. `quiCategory` relie Franco, EDD 中班 / 大班 / 高班 et Gp Paix /
  Fidélité / Bonté à une catégorie de l'app (`src/lib/scene/rappels.ts:12-24`).
- Tout est derrière l'interrupteur `BACK_OFFICE` (`route.ts` de conflit l. 23 ;
  `/evenements/scene` en 404 en ligne, `tests/back-office-coupe.spec.ts:56`).
- `tests/programme-scene.spec.ts` : 43 tests × 3 appareils (dimanches, formulaire
  17:00–18:00, chevauchement, droits, ordre de passage, bascule, archivage).
- Le Back-Office n'existe pas encore (lot U6) : l'écran de la planche
  (`bo-scene-reservations`) range la scène sous Back-Office › Évènements.

## Décisions de Timothée — à ne pas rouvrir

| Date | Décision |
| --- | --- |
| 03/10/2026 | Réservations de la scène dans le Back-Office. La **coordination** (pôle Événement + admins) **définit la saison** : dates d'ouverture et de fermeture, jours, plages horaires, durée d'un créneau, qui réserve. |
| 03/10/2026 | **Pas de validation** de chaque demande : une réservation vaut dès qu'elle est posée. |
| 03/10/2026 | Mise en ligne **avec tout le Back-Office**, pas avant. |
| 04/10/2026 | L'écran « Scène · mettre en place les réservations » de la planche est **validé**. |
| 14–18/09/2026 | Toujours vrai : chevauchement refusé ; un seul programme affiché à la fois ; bascule et archivage automatiques ; ordre de passage tenu à la main ; rappels fondus dans le rappel du matin ; rien sans compte. |

## Décisions proposées ici

| # | Proposition | Raison |
| --- | --- | --- |
| Q1 | La saison est **portée par le programme** (« Noël 2026 ») : des champs en plus sur `programmes/{id}`, pas une collection à part. | L'écran l'intitule « Noël 2026 · réservations », jour J dessous. La bascule du lot 12 et le cron choisissent déjà un programme : la saison suit sans code de plus. |
| Q2 | **Grille de créneaux** : pour chaque jour réservable, les créneaux partent du début de chaque plage, de la durée choisie, tant qu'ils tiennent dans la plage (14:00–19:00 en 1 h → 14:00, 15:00, 16:00, 17:00, 18:00 ; en 1 h 30 → 14:00, 15:30, 17:00). Réserver = prendre **un** créneau ; deux heures en créneaux d'1 h = deux créneaux. | C'est l'aperçu de la planche (« 14:00 Libre · Réserver »). Plus d'heure à taper, donc plus d'erreur « la fin doit être après le début ». |
| Q3 | « **Ouvrir les réservations** » publie la saison. Avant, c'est un **brouillon** que seule la coordination voit, avec l'aperçu ; un brouillon n'est jamais affiché, même épinglé. Après, la règle du lot 12 s'applique (onglet à partir de la date d'ouverture, remerciement sept jours après le jour J, archivage). Un programme d'avant U1 compte comme ouvert. | Le bouton est sur l'écran validé. Sans brouillon, une saison à moitié réglée apparaîtrait aux groupes dès que sa date d'ouverture est passée — le cas de Noël 2026 (ouverture au 1er octobre). |
| Q4 | « **Qui peut réserver** » limite le **« Qui »** d'une réservation : la coordination coche « Tout membre connecté » ou des familles (Groupes, EDD, Jeunes, Louange, Chorale), l'un excluant l'autre ; le formulaire ne propose que les groupes de ces familles ; la coordination n'est pas limitée. Contrôle **en double** : `canReserverPour` (`access.ts`) et la règle des créneaux (`hasOnly`). | L'app ne sait pas qui est « Jeunes » ou « Chorale » : aucun champ du profil. Limiter la personne demanderait un droit nouveau ; limiter le « Qui » marche tout de suite, et Firestore peut le vérifier. |
| Q5 | Familles en dur, à côté de `QUI` : **Groupes** = Gp Bonté, Gp Fidélité, Gp Paix, Gp Amour, Gp Joie ; **EDD** = EDD 小班, 中班, 大班, 高班 ; **Louange** = Franco, 敬拜团 ; **Jeunes** et **Chorale** = deux groupes nouveaux du même nom, sans catégorie (rappel à l'auteur seul, comme 小班). | Les listes sont en dur depuis le 14/09/2026. « Jeunes » et « Chorale » viennent de l'écran : question 2. |
| Q6 | Fermeture par défaut = **dernier dimanche avant le jour J**, modifiable, toujours avant le jour J. Le volet Entraînements disparaît le lendemain de la fermeture. | Garde le comportement testé ; c'est justement la date de l'écran pour Noël 2026 (« au dimanche 20 décembre »). |
| Q7 | Un programme d'avant U1 reçoit **à la lecture** la saison par défaut : dimanche 14:00–19:00, créneaux d'1 h, tout membre connecté, fermeture au dernier dimanche avant le jour J. Rien n'est réécrit tant que la coordination n'enregistre pas. Un programme créé après U1 part en brouillon avec ces mêmes valeurs et l'ouverture au jour de sa création. | Pas de migration ; les réservations existantes restent valables. |
| Q8 | Une réservation qui ne tombe plus dans la grille (saison changée après coup, ou réservation d'avant U1 en 17:00–18:30) **reste** : affichée à son heure, elle rend « Pris » les créneaux qu'elle chevauche ; la coordination la voit signalée « hors grille » et la déplace ou la retire. Jamais de suppression automatique. | Le chevauchement reste la seule règle (`overlaps`) ; rien ne disparaît sans qu'une personne le décide. |
| Q9 | Le champ `dimanche` d'un créneau **garde son nom**, même pour un samedi ; le type le documente (« jour réservé »). | Données, règles, cron, route de conflit et 43 tests l'utilisent : un renommage coûterait une migration pour rien de visible. |
| Q10 | Les membres voient **la liste des jours réservables à venir**, un bloc par jour comme les dimanches d'aujourd'hui, chaque bloc ayant la forme de l'aperçu (heure, « Libre · Réserver » ou « Quoi · Qui » et l'auteur). Jours passés derrière « Voir les jours passés ». Les flèches ‹ › restent à l'aperçu de la coordination. | On garde le parcours actuel : on voit d'un coup où il reste de la place. L'aperçu montre un jour ; la page les montre tous. |
| Q11 | Le formulaire de réservation **ne demande plus d'heure** : il rappelle le jour et le créneau (« Samedi 10 octobre · 10:00–11:00 »), puis Quoi, Qui, Note. **Déplacer** (auteur ou coordination) : « Modifier » propose les créneaux libres de la saison, jour par jour. Un créneau commencé ne se réserve plus. | Le créneau vient de la grille ; « la coordination et les admins peuvent tout déplacer » (écran). |
| Q12 | **Avant le lot U6**, l'écran de la coordination vit dans l'onglet « Scène » de la section Évènements, où est la gestion aujourd'hui ; U6 le range tel quel sous Back-Office › Évènements › Scène (`spec-back-office.md`). | U1 passe en premier ; le Back-Office n'arrive qu'au lot U6. Un seul composant, deux places successives. |
| Q13 | Rien ne change pour la route de conflit et les rappels, sinon qu'**un brouillon n'envoie rien** : `currentProgramme` l'écarte, et le cron l'appelle déjà. Les rappels d'un samedi partent comme ceux d'un dimanche. | La grille ne change pas ce qu'est un créneau : une plage horaire d'un jour. |

## Objectif

1. La coordination règle **une fois** la saison d'un programme (dates, jours,
   plages, durée, qui) et voit tout de suite ce que verront les groupes.
2. Les groupes réservent **un créneau de la grille** en deux gestes, sans taper
   d'heure et sans attendre de validation.
3. Rien de ce qui marche ne se perd : chevauchement refusé, droits, rappels,
   ordre de passage, bascule et archivage du lot 12.

**Réussite** : Alice (pôle Événement) crée « Noël 2026 » (jour J 24/12/2026) et
règle la saison : du 01/10 au 20/12, samedi 10:00–12:00 et dimanche 14:00–19:00,
créneaux d'1 h, réservés aux Groupes, EDD, Jeunes et Louange. L'aperçu du
dimanche 11 octobre montre 14:00, 15:00, 16:00, 17:00, 18:00, tous « Libre ».
Tant qu'elle n'a pas pressé « Ouvrir les réservations », un membre ne voit aucun
onglet. Elle presse : le membre voit l'onglet « Noël 2026 », le samedi 10 et le
dimanche 11 octobre ; il réserve 15:00 « Sketch · Jeunes » ; le formulaire ne lui
propose pas « Chorale » ; le créneau apparaît à son nom chez lui et dans l'aperçu
d'Alice. Un second membre voit 15:00 « Pris », sans bouton. Alice passe la durée à
1 h 30 : la réservation de 15:00 reste, signalée « hors grille » à Alice seule.
Le 21 décembre, le volet Entraînements a disparu.

## Modèle

Champs ajoutés à `programmes/{id}`, tous facultatifs (absents = défauts de Q7) :

| Champ | Type | Sens |
| --- | --- | --- |
| `fin` | `string` (ISO) | dernier jour réservable, avant `jourJ` |
| `plages` | `{ jour: 0–6; debut: "HH:MM"; fin: "HH:MM" }[]` | plages par jour de la semaine (0 = dimanche) ; les jours réservables s'en déduisent |
| `duree` | `30 \| 60 \| 90 \| 120` | durée d'un créneau, en minutes |
| `quiAutorises` | `string[]` | valeurs de `QUI` permises ; vide = tout membre connecté |
| `ouvert` | `boolean` | `false` = brouillon ; absent = ouvert (programme d'avant U1) |

`debut` garde son sens : premier jour réservable, et jour où l'onglet apparaît
(lot 12). Les créneaux ne changent pas de forme.

Fonctions pures, nouveau fichier `src/lib/scene/saison.ts` :

| Fonction | Rôle |
| --- | --- |
| `saisonDe(p)` | la saison complète d'un programme, défauts compris |
| `joursReservables(saison, jourJ)` | les dates ISO entre `debut` et `fin` dont le jour de la semaine a une plage |
| `grilleDuJour(saison, date)` | les créneaux `{ debut, fin }` du jour |
| `lignesDuJour(saison, date, creneaux)` | grille et réservations fusionnées : libre, pris, hors grille |
| `horsGrille(saison, creneaux)` | les réservations hors des jours, des plages ou de la grille |
| `erreursSaison(saison, jourJ)` | « la fermeture doit être avant le jour J », « chaque jour coché a au moins une plage », « plage plus courte qu'un créneau »… |
| `FAMILLES`, `quiPermis(p)` | familles de groupes ; groupes proposés au formulaire |

`reservationsClosed` lit `fin` ; `currentProgramme` écarte les brouillons
(`ouvert === false`) : la page, l'onglet et le cron suivent ensemble.

Règle proposée (`firestore.rules`, sous `match /programmes/{id}`), le reste
inchangé :

```
// U1 (docs/spec-scene-saison.md) : un membre réserve dans une saison ouverte,
// pour des groupes permis par « Qui peut réserver » (liste vide = tout membre
// connecté) ; la coordination n'est pas limitée. Un get() par écriture.
// Miroir : canReserverPour (src/lib/access.ts).
function reservable(programmeId, qui) {
  let p = get(/databases/$(database)/documents/programmes/$(programmeId)).data;
  return p.get('ouvert', true) == true
    && (p.get('quiAutorises', []).size() == 0 || qui.hasOnly(p.quiAutorises));
}

match /creneaux/{cid} {
  allow read: if signedIn();
  allow create: if signedIn() && request.resource.data.auteurUid == request.auth.uid
    && (isCoordination() || reservable(id, request.resource.data.qui));
  allow update: if signedIn() && (isCoordination()
    || (resource.data.auteurUid == request.auth.uid && reservable(id, request.resource.data.qui)));
  allow delete: if signedIn() && (isCoordination() || resource.data.auteurUid == request.auth.uid);
}
```

Miroir client (`src/lib/access.ts`), en double comme le veut le CLAUDE.md :

```ts
/** Réserver pour ces groupes : la coordination toujours ; un membre si la saison
 *  est ouverte et que chaque groupe est permis (liste vide = tous).
 *  Miroir serveur : reservable() sous programmes/{id}/creneaux, firestore.rules. */
export function canReserverPour(
  user: AuthUser | null,
  profile: { poles?: string[] } | null,
  programme: { ouvert?: boolean; quiAutorises?: string[] },
  qui: string[],
): boolean
```

Les bornes de dates et de grille restent vérifiées côté client, comme le reste du
filtrage du site.

## Écrans

Écran de la planche : `bo-scene-reservations` (ordinateur, Back-Office) ;
libellés repris tels quels.

**Coordination** (onglet « Scène » de la section Évènements jusqu'au lot U6, puis
Back-Office › Évènements › Scène) :

- **En-tête** : petit libellé « Scène », titre « {nom} · réservations »,
  « Jour J : jeudi 24 décembre », « Modifier le programme » (nom et jour J). À
  droite : « Programme du jour J » (ouvre l'ordre de passage) et « Ouvrir les
  réservations », bouton plein à la couleur de la scène (`PLANNING_COLORS.scene`).
  Une fois ouvert, le bouton laisse place à « Réservations ouvertes du 1er octobre
  au 20 décembre ».
- **« Mettre en place la saison »** : Ouvertes (du … au …) ; Jours réservables
  (lun. → dim., boutons à bascule) ; Plages horaires (une pastille par plage,
  « sam. 10:00 – 12:00 », qui s'ouvre pour changer ou retirer ; « + Plage ») ;
  Durée d'un créneau (30 min, 1 h, 1 h 30, 2 h) ; Qui peut réserver ; la phrase
  « Deux créneaux qui se chevauchent restent refusés ; la coordination et les
  admins peuvent tout déplacer. » Cocher un jour lui donne une plage (celle du
  jour coché avant) ; décocher retire ses plages. Enregistrement à chaque
  changement, comme l'éditeur de setlist ; une erreur s'affiche sous le champ et
  rien n'est écrit.
- **« Aperçu de ce que verront les groupes »** : un jour, flèches ‹ › vers le jour
  réservable précédent ou suivant, les lignes du jour. Dessous, pour la
  coordination seule : « N réservations hors grille », avec Déplacer et Retirer.
- Le reste de la gestion d'aujourd'hui demeure : Masquer, Nouveau programme,
  Programmes masqués, avec un badge de plus, « Brouillon ». Un brouillon s'ouvre
  depuis sa ligne (« Préparer la saison ») ; un programme qu'on vient de créer
  s'ouvre directement sur sa saison.
- Avant U6, la coordination partage la page des membres : la saison s'y montre en
  entier tant que le programme est un brouillon ; une fois ouvert, elle se replie
  en une ligne (« Saison : 1er octobre → 20 décembre · sam., dim. · 1 h · Groupes,
  EDD, Jeunes, Louange — Modifier la saison ») au-dessus des volets.
- Ordinateur et tablette paysage : deux colonnes (saison à gauche, aperçu à
  droite), comme la planche. Tablette portrait et téléphone : la saison, puis
  l'aperçu dessous ; les pastilles passent à la ligne.

**Membres** (section Évènements, onglet du programme) : volets « Entraînements »
et « Programme {nom} » comme aujourd'hui. Entraînements = un bloc par jour
réservable à venir (« Samedi 10 octobre », le jour en toutes lettres), avec les
lignes de l'aperçu. « Réserver » ouvre le formulaire (Quoi ; Qui, limité aux
groupes permis ; Note). Sur sa réservation, ou sur toutes pour la coordination :
« Modifier » (et déplacer) et « Retirer ». Téléphone et tablette portrait : une
colonne ; tablette paysage et ordinateur : deux colonnes de jours.

Libellés : FR et 中文 pour tout l'écran, comme la scène aujourd'hui ; Timothée
relit le 中文.

## Ce qui sera construit — quatre tranches

### S1 — La règle (pur, aucun écran)
`src/lib/scene/saison.ts` ; type `Plage` et champs facultatifs de `Programme`
(`src/types/programme.ts`) ; `reservationsClosed` sur `fin` ; `currentProgramme`
écarte les brouillons (`src/lib/scene/dimanches.ts`).

### S2 — Droits, en double
`canReserverPour` (`src/lib/access.ts`) et la règle des créneaux
(`firestore.rules`) ; `QUI` gagne « Jeunes » et « Chorale » si la question 2 dit
oui. **À publier par Timothée.**

### S3 — L'écran de la coordination
Carte « Mettre en place la saison », aperçu, « Ouvrir les réservations », liste
hors grille, badge « Brouillon » (`SceneClient.tsx` et un composant
`SaisonForm.tsx`) ; `ProgrammeForm` garde le nom et le jour J (l'ouverture passe
dans la saison) ; écriture champ par champ (`updateProgramme`, déjà en
updateMask).

### S4 — L'écran des membres
`Entrainements.tsx` en grille (blocs par jour, lignes, « Réserver »),
`CreneauForm.tsx` sans heures, « Modifier » pour déplacer ; libellés FR et 中文.

## Tests (Playwright, trois appareils, écrits avant le code)

Nouveau fichier `tests/scene-saison.spec.ts` ; `tests/programme-scene.spec.ts`
adapté.

**Règle (fonctions pures)**
- Grille : 14:00–19:00 en 60 min → 5 créneaux ; en 90 → 14:00, 15:30, 17:00 ;
  plage plus courte qu'un créneau → aucun créneau et une erreur.
- Jours : samedi et dimanche du 01/10 au 20/12/2026 → 24 jours, du samedi
  3 octobre au dimanche 20 décembre ; jamais le jour J.
- Défauts d'un programme d'avant U1 : dimanche 14:00–19:00, 60 min, tous,
  fermeture le 20/12/2026.
- Lignes : une réservation 17:00–18:30 dans une grille d'1 h → 17:00 et 18:00
  « Pris », la réservation à son heure, « hors grille ».
- Erreurs : fermeture le jour J ou après ; jour coché sans plage ; plage dont la
  fin n'est pas après le début.
- `currentProgramme` : brouillon dont l'ouverture est passée → rien, même
  épinglé ; ouvert → lui ; champ absent → ouvert.
- `canReserverPour` : liste vide → tout membre ; groupe d'une famille permise →
  oui ; « Chorale » hors familles → non ; coordination → toujours ; brouillon →
  non pour un membre.

**Coordination**
- Brouillon : un membre n'a pas d'onglet ; la coordination voit la saison et
  l'aperçu ; « Ouvrir les réservations » écrit `ouvert: true` en un seul PATCH ;
  le membre voit alors l'onglet.
- Cocher « sam. » ajoute une plage et le samedi apparaît dans l'aperçu ; changer
  la durée met l'aperçu à jour ; une fermeture après le jour J affiche l'erreur et
  n'écrit rien.
- Hors grille : passer à 1 h 30 avec une réservation à 15:00 → « 1 réservation
  hors grille » ; elle reste en base ; « Déplacer » la pose sur un créneau libre.

**Membres**
- Blocs du samedi et du dimanche, « Libre · Réserver » ; réserver 15:00 écrit
  `debut` 15:00, `fin` 16:00 et l'auteur ; la ligne « Sketch · Jeunes » apparaît
  avec son nom.
- Le formulaire ne propose que les groupes permis ; un créneau pris n'a pas de
  bouton ; un créneau commencé aujourd'hui ne se réserve plus.
- Déplacer : l'auteur choisit un autre créneau libre ; un autre membre ne voit ni
  « Modifier » ni « Retirer ».
- Après la fermeture, le volet Entraînements disparaît (horloge simulée).
- 中文 : jours et libellés traduits.
- Captures regardées à l'œil sur les trois appareils (coordination et membres).

**Non-régression**
- Les tests des dimanches et du formulaire 17:00–18:00 sont réécrits pour la
  grille ; ordre de passage, droits, conflit, rappels, bascule et archivage ne
  bougent pas.
- `tests/back-office-coupe.spec.ts` : `/evenements/scene` reste en 404 sans
  l'interrupteur.

## Hors périmètre

- **Toujours** : un seul programme affiché à la fois ; chevauchement refusé ;
  aucune validation des demandes ; rappels fondus dans le rappel du matin ; rien
  sans compte ; derrière l'interrupteur jusqu'à la mise en ligne de tout le
  Back-Office.
- **Demander avant** : une saison sans jour J (la scène réservée toute l'année) ;
  limiter la personne et non seulement le « Qui » (droit nouveau sur le profil) ;
  une limite de créneaux par groupe ; prendre plusieurs créneaux d'un coup ; une
  liste d'attente. Le glisser d'un créneau dans le calendrier appartient au lot U8
  (`spec-calendrier.md`) et devra respecter la grille.
- **Jamais** : supprimer une réservation automatiquement ; une notification de
  plus ; une couleur nouvelle (`PLANNING_COLORS.scene` existe déjà).

## Questions ouvertes

1. « Ouvrir les réservations » publie la saison, qui reste un brouillon invisible
   des groupes avant (Q3) ? **Recommandation : oui.**
2. « Jeunes » et « Chorale » sont-ils de vrais groupes à ajouter à la liste
   « Qui », et « Louange » = Franco + 敬拜团 (Q5) ? **Recommandation : oui** ;
   sinon ces deux familles quittent l'écran.
3. « Qui peut réserver » limite le « Qui » de la réservation, pas la personne
   (Q4) ? **Recommandation : oui.**
4. Les membres voient tous les jours en liste, un bloc par jour, plutôt qu'un
   jour à la fois avec des flèches (Q10) ? **Recommandation : la liste.**
5. Une réservation = un créneau ; pour deux heures en créneaux d'1 h, on en prend
   deux (Q2) ? **Recommandation : oui.**
6. Jusqu'au lot U6, l'écran de la coordination reste dans l'onglet « Scène » de la
   section Évènements (Q12) ? **Recommandation : oui.**

## Commandes

```bash
npm test -- tests/scene-saison.spec.ts tests/programme-scene.spec.ts   # PW_PORT=3000 si un next dev tourne déjà
npm test -- tests/back-office-coupe.spec.ts
npx tsc --noEmit
npm run lint
```

## Image de fête (Timothée, 21/11/2026) — go du 21/11/2026

Mots de Timothée : « Il faudrait que pour les événements comme Pâques et Noël on puisse mettre une image pour que ça
s'affiche comme les événements épinglées. » Go : « Go fait tout en même temps » (21/11, nuit), après la proposition
ci-dessous, dont il a laissé les deux choix à la proposition (« si tu réponds juste go, je pars sur une image par
année, montrée sur la carte de la page Église seulement »).

Ce que le code montre : la fête est un document `programmes/{id}` (une édition par année, `src/types/programme.ts`),
sans image ; la carte est `src/app/evenements/CarteFete.tsx` (bandeau bleu), posée par `CalendrierClient.tsx`. Un
évènement épinglé (`CarteEpingle.tsx`) montre `images[0]` en 16/9 au-dessus du texte ; ses images sont des data-URL
JPEG compressées (`src/lib/utils/compressImage.ts`, formulaire `src/components/evenements/EvenementForm.tsx`), gardées
dans le document Firestore, sans Storage ni route API.

Décisions :
- **Une image par édition** (Noël 2026 a la sienne) : champ facultatif `image` (data-URL JPEG) dans `Programme`.
- **Où on la met** : back-office, écran de la fête (`src/app/back-office/evenements/scene/[fete]/`, `FeteGestion.tsx`),
  derrière `BACK_OFFICE` : choisir, aperçu 16/9, remplacer, retirer. Compression par `compressImage`, comme les
  évènements ; plafond de taille à fixer par la session pour que le document reste loin du mégaoctet de Firestore
  (décision déléguée, à écrire ici).
- **Qui** : ceux qui modifient déjà la fête (`isCoordination()`, `firestore.rules`, `programmes/{id}`). La règle ne
  filtre pas les champs : rien à publier. Si la session trouve le contraire, elle s'arrête sur ce point et l'écrit
  (publier `firestore.rules` revient à Timothée).
- **Affichage** : avec une image, `CarteFete` prend le gabarit de `CarteEpingle` avec image (image 16/9 en haut, carte
  claire, titre, date · « dans N jours », ligne d'état des réservations, puis « Réserver la Grande salle » et « Voir la
  fête ») ; sans image, le bandeau bleu reste tel quel. Image décorative (`alt=""`), le titre suit.
- **Pas de planche** : le gabarit existe déjà et Timothée l'a nommé ; captures aux quatre dispositions, thème sombre et
  中文, puis `critique-design`.
- **Hors périmètre** : la page « Voir la fête », la ligne des fêtes passées, une image commune à toutes les années.
- **À surveiller** : les lectures qui listent tous les `programmes` portent désormais l'image ; la session dit où ils
  sont lus et, si le poids gêne (liste de toutes les éditions), écarte le champ de ces lectures.

Tranches (petites et voisines : une seule session, un commit et une ligne d'Avancement par tranche) :
- **IF-1** — modèle (`image?`), lecture et écriture, champ dans l'écran de la fête, libellés fr et zh-CN.
- **IF-2** — `CarteFete` avec image, tests d'agencement (cinq projets, `SPECS_GRAND_ECRAN`), captures.
Tests : Playwright, session simulée (`tests/helpers/fakeSession.ts`), noms fictifs ; les specs des fêtes et de la page
Église voisines ; pas de suite complète.
- **IF-3** (go de Timothée du 21/11, nuit : « Go pour les deux ») — la carte ne passe plus par le bleu : l'édition
  garde un drapeau `aImage` (posé et retiré avec l'image, lu avec la liste) ; quand il est vrai, `CarteFete` prend
  tout de suite le gabarit avec image, avec un emplacement 16/9 neutre le temps que l'image arrive, sans saut de
  mise en page. Une édition sans drapeau se comporte comme aujourd'hui. `firestore.rules` : rien à changer attendu.

## Avancement

- 04/10/2026 : go (« Lance plusieurs agents si besoin pour coder les autres specs en même temps » ; questions sans
  réponse = recommandations). Branche locale `lot/u1-scene-saison` : `d96082d` S1 (la règle de la saison, pure),
  `290bb31` S2 (droits en double, `canReserverPour` et `reservable()`, règles à publier), `b681429` S3-S4
  commencés (écran de la coordination, grille des membres), **non testé**. Agents arrêtés par Timothée le 04/10 au
  soir ; rien fusionné dans `ui/apple-design`, rien poussé.
- 05/10/2026 : **S3 faite** (écran de la coordination), commit « feat(U1): S3 — l'écran de la coordination » sur `lot/u1-scene-saison`, local, rien
  poussé. Le wip de `b681429` côté coordination est repris, fini et testé : carte « Mettre en place la saison »
  (dates en toutes lettres posées sur le sélecteur natif, jours, plages, durée, qui ; écriture champ par champ,
  erreur sous le champ sans écriture ; une date en cours de frappe, année 0002…, n'écrit rien), aperçu jour par
  jour, « Ouvrir les réservations » en un PATCH, réservations hors grille (Déplacer, Retirer), badge « Brouillon »
  et « Préparer la saison », ligne repliée « Saison : … — Modifier la saison », « Modifier le programme » (nom et
  jour J). Choix : un bouton « Fermer » ramène à la page des membres (avant U6) ; l'ordre de passage s'ouvre sous
  l'en-tête. Tests : `tests/scene-saison.spec.ts` 45 × 3 appareils verts ; contre-épreuve sur le code d'avant S3
  (`290bb31`) : les 19 tests d'écran rouges ; `back-office-coupe` vert ; `tsc` et `lint` sans erreur ; captures
  regardées aux trois tailles. **Reste S4** (écran des membres) : le code de `b681429` (`Entrainements.tsx`,
  `CreneauForm.tsx`, `LigneJour.tsx`) n'est pas testé, et 7 tests de `tests/programme-scene.spec.ts` × 3 (bouton
  « Réserver un créneau », formulaire 17:00–18:00, « Scène libre », « Voir les dimanches passés », chevauchement,
  retrait par la coordination, course perdue) sont rouges : ce sont ceux que S4 réécrit pour la grille.
- 05/10/2026 : **S4 faite** (écran des membres), commit « feat(U1): S4 — l'écran des membres » sur
  `lot/u1-scene-saison`, local, rien poussé. **Les quatre tranches du lot U1 sont codées.** Le wip de `b681429` côté
  membres est repris et fini d'après les planches `scene-reserver-telephone` et `scene-reserver-feuille-telephone`
  (v17) : en-tête « Noël 2026 · Jour J · Réservations : du 3 octobre au 20 décembre » (premier et dernier jour
  réservables), volets de 44 px, « Voir les jours passés (n) », un bloc par jour (« Samedi 10 octobre »), lignes
  « Libre · Réserver », « Pris », « Quoi · Qui » et l'auteur ; sur sa réservation (toutes pour la coordination),
  « Modifier » et « Retirer » sous la ligne. « Réserver » ouvre une **feuille** (`CreneauForm.tsx`, en bas sur
  téléphone, centrée et étroite au-delà, comme les tâches) : le jour et le créneau rappelés, Quoi et Qui en
  pastilles, « Qui · les groupes permis pour cette saison » quand la saison limite, Note, Annuler · Réserver.
  « Modifier » ouvre la même feuille avec Jour et Créneau (les créneaux libres de la saison) ; le « Déplacer » de la
  coordination (hors grille, S3) passe dans cette feuille. Ordinateur : deux colonnes de jours ; tablette portrait et
  téléphone : une. Tests : `tests/scene-saison.spec.ts` + 13 tests membres × 3 appareils, 8 vus rouges sur
  ordinateur avant le code (les 5 autres décrivent du wip déjà juste : réservation d'un autre sans bouton, créneau
  commencé, Retirer, droits de la coordination, fermeture) puis verts ; les 9 tests de `tests/programme-scene.spec.ts`
  qui parlaient de « Réserver un créneau », du formulaire 17:00–18:00, de « Scène libre » et des « dimanches passés »
  réécrits pour la grille (chevauchement refusé à la relecture, course perdue, retrait par la coordination ; 3 rouges
  avant le code, ceux de la feuille) ;
  `tests/evenements.spec.ts` (onglet de la scène) idem. Suites `scene-saison`, `programme-scene`, `evenements`,
  `back-office-coupe` vertes sur les trois appareils ; `tsc` et `lint` sans erreur ; captures membres et feuille
  regardées aux trois tailles. Choix : l'auteur s'affiche en entier (« Prénom Nom » du profil, la planche abrégeait
  « Léa M. ») ; les groupes gardent l'ordre de `QUI` (EDD d'abord), comme S1. **Reste** : rien dans U1 ; la
  fusion dans `ui/apple-design` et la suite complète à l'intégration.
- 05/10/2026 (soir) : **lot fini et relu.** Deux relectures, 12 constats ; commit « fix(U1): relecture » sur
  `lot/u1-scene-saison`, local, rien poussé, rien fusionné. Corrigé, chaque fois avec un test vu rouge puis vert :
  un brouillon n'est plus annoncé dans « Prochain programme » (Q3) ; les créneaux chargés portent le programme à
  qui ils appartiennent et seule la dernière lecture compte (créer un programme ou ouvrir « Préparer la saison »
  ne montre plus, même un instant, les réservations du programme affiché, et « Retirer » ne vise plus un créneau
  d'un autre programme) ; la carte « Mettre en place la saison » suit le programme hors erreur et hors écriture
  en cours (jour J reporté : la fermeture par défaut suit ; un réglage d'un autre coordinateur n'est plus écrasé
  au clic suivant) ; « N réservations hors grille » ne compte que l'avenir ; un créneau qui commence feuille
  ouverte est refusé à l'enregistrement (« Ce créneau a déjà commencé : il ne se réserve plus. », Réserver,
  Modifier vers un autre créneau, Déplacer) ; « Retirer » qui échoue le dit sous la liste hors grille ; la feuille
  range les groupes **par famille, comme la planche** (Groupes, EDD, Jeunes, Louange, Chorale ; le choix « ordre
  de `QUI` » de S4 est abandonné ; l'ordre de passage garde `QUI`). Test des règles : la tranche `allow delete`
  n'était jamais lue, elle l'est. Nettoyé : 8 libellés morts (FR et 中文), le paramètre `options` de
  `QuiChecklist`, le `.catch` jamais atteint de la carte. Tests : prénom réel remplacé par « Noé L. » dans
  `tests/scene-saison.spec.ts`. Suites `scene-saison` (68 × 3), `programme-scene`, `evenements`,
  `back-office-coupe` vertes ; `tsc` et `lint` sans erreur ; feuille regardée aux trois tailles.
  **À trancher par Timothée** (rien ne bloque la fusion) : (1) un brouillon s'ouvre depuis sa ligne « Préparer la
  saison » (choix gardé) ; la phrase « la saison s'y montre en entier tant que le programme est un brouillon »
  (§ Écrans) veut-elle plutôt dire « ouvrir d'office l'écran de la saison quand la coordination arrive, qu'un
  brouillon existe et qu'aucun programme n'est affiché » ? Sinon, retirer la phrase à l'intégration.
  (2) `sundaysBetween` (`src/lib/scene/dimanches.ts`) n'a plus d'appelant hors de son test
  (`tests/programme-scene.spec.ts`) : le retirer avec son test, ou le garder. (3) `tests/programme-scene.spec.ts`
  et `tests/evenements.spec.ts` gardent des prénoms réels de l'équipe depuis avant U1 : à renommer dans un lot de
  tests. Relire le 中文 « 该时段已经开始，不能再预约。 ».
- Après le code : publier `firestore.rules` (règle des créneaux) ; à la mise en ligne, la coordination règle la
  saison de Noël 2026 puis l'ouvre. Téléphone des membres : planches `scene-reserver-telephone` et
  `scene-reserver-feuille-telephone` (version 17). Timothée relit le 中文 (dont « 本季允许的团体 », les groupes
  permis pour cette saison).
- **IF-1 fait (21/11/2026, session orchestratrice « Image de fête »)** : champ `image?` (data-URL JPEG) dans
  `Programme` ; bloc « Image » (图片) dans l'écran de la fête du back-office (`FeteGestion.tsx`, derrière
  `BACK_OFFICE`) : choisir, aperçu 16/9, « Remplacer l'image », « Retirer l'image » ; message distinct pour une
  image illisible (HEIC sous Chrome). `firestore.rules` relue : `programmes/{id}` ne filtre pas les champs, rien à
  publier. Décisions déléguées (session, 21/11) : **plafond** `compressImage(fichier, 1280, 250_000)` (plus grand
  côté 1 280 px, 250 000 caractères au plus, ≈ 190 Ko : document loin du mégaoctet) ; **poids** : `listProgrammes`
  lit par projection `select` tous les champs sauf `image` (liste typée `CHAMPS_LISTE` : TypeScript force à y
  ajouter tout futur champ), `getProgramme` par masque sans `image`, et l'image se lit seule par
  `lireImageEdition(id)`. Lectures en liste des `programmes` : page Église (`CalendrierClient`), page de la fête
  (`FeteClient`), `VersLaFete`, setlists (`setlists/page.tsx`), salles (`lib/salles/charger.ts`), tableau de bord
  (`lib/tableauDeBord/lecture.ts`), calendrier (`lib/calendrier/charger.ts`), back-office (`FeteGestion`) : aucune
  ne porte plus l'image. Restent côté serveur, non changés (Admin SDK, peu de documents) : le cron
  (`api/cron/reminders/route.ts:81`, toute la collection) et `lib/fetes/serveur.ts` (une édition à la fois ;
  écritures par `update`, l'image n'est jamais écrasée). Double de test : `select` et `mask.fieldPaths` simulés.
  Tests : `fete-image.spec.ts` (nouveau, 4 cas) et voisines (`scene-des-fetes`, `scene-paques-noel`,
  `evenements-fete`, `coherence`) sur trois appareils : 720 passés, 0 échec (10 min) ; après les corrections du
  relecteur, `fete-image`, `chants-fetes-setlist`, `fete-setlists-suivent`, `coherence` : 105 passés (1 min 30).
  Polices : aucun caractère chinois nouveau. Non vérifié : la projection sur le vrai Firestore (seul le double).
- **IF-2 fait (21/11/2026, même session)** : `CarteFete` lit l'image de l'édition par `lireImageEdition` ; avec
  image, gabarit de `CarteEpingle` avec image (image 16/9 en tête, carte claire `bg-card ring-1 ring-border`,
  titre, date · « dans N jours », ligne d'état, « Réserver la Grande salle » pleine et « Voir la fête » bordée,
  `data-image="1"`) ; sans image ou pendant la lecture, bandeau bleu inchangé ; aucun accent bleu ajouté.
  `CarteEpingle`, la page « Voir la fête » et `LigneFetePassee` non touchés. Décision déléguée (session, 21/11), sur
  `critique-design` : quand les réservations ne sont pas ouvertes, « Voir la fête » passe en pilule pleine (la carte
  garde toujours une action pleine, comme l'épinglé). Tests : `evenements-fete-image.spec.ts` (nouveau, dans
  `SPECS_GRAND_ECRAN`, cinq cas avec captures) + `evenements-fete`, `evenements-epingle`, `fete-image`, cinq
  projets : 162 passés, 0 échec (2 min). Captures aux cinq dispositions, sombre et 中文, triées par `regard` (rien
  de bloquant), 8 relues par `critique-design` (rien de bloquant).
  Restes (non faits, à décider) : (1) pendant la lecture de l'image la carte est bleue puis devient claire et
  grandit (≈ 200 px au téléphone) — piste : un booléen `aImage` écrit avec l'image et lu avec la liste, pour
  rendre d'emblée le gabarit clair avec un emplacement `bg-muted` ; (2) existait avant : carte dans le panneau
  de la liste en grand écran (gris sur gris en sombre), contour des pilules bordées à ≈ 1,3:1 sur tout le site,
  apostrophe droite de « jusqu'au » (`fr.json`) ; (3) l'enveloppe de la carte en rangée qui défile (fête + deux
  épinglés, tablette) n'a pas `h-full` (déjà vrai pour le bandeau bleu). Non vérifié : une vraie photo et le vrai
  Firestore (projection, masque).
- **IF-3 fait (21/11/2026, nuit, session orchestratrice IF-3)** : drapeau `aImage?: boolean` dans `Programme`, lu
  avec la liste (`CHAMPS_LISTE`, donc aussi `getProgramme`) ; `FeteGestion` l'écrit avec l'image (`{ image, aImage:
  true }`) et le retire avec elle (les deux dans le masque du PATCH). `CarteFete` : drapeau vrai → gabarit clair
  d'emblée, emplacement 16/9 fixe (`relative aspect-[16/9] bg-muted`, `data-testid="carte-fete-visuel"`) où l'image
  se pose en `absolute inset-0` (une photo en portrait n'agrandit pas la boîte : défaut vu par le relecteur, corrigé) ;
  `data-image-pret="1"` à l'arrivée. Sans drapeau : comme avant (une édition qui a déjà une image sans drapeau passe
  encore par le bleu jusqu'à un nouvel envoi ; pas de migration). **Décision déléguée (session, 21/11)** : lecture de
  l'image en erreur ou vide alors que le drapeau est vrai → l'emplacement neutre reste (aucun changement d'état ni
  saut ; texte et actions utilisables). `firestore.rules` relue : `programmes/{id}` sans filtre de champs, rien à
  publier. Tests : `evenements-fete-image` (f) image en portrait retardée par `page.route` — gabarit clair au premier
  rendu, aucun bandeau bleu vu par un `MutationObserver` posé avant le rendu, hauteur égale à 1 px près à l'arrivée ;
  (g) lecture en erreur ; `fete-image` : drapeau posé et retiré. `evenements-fete-image`, `evenements-fete`,
  `fete-image`, `eglise-entree`, cinq projets : 132 passés (2 min 20) ; après correction, `evenements-fete-image` et
  `evenements-epingle` : 90 passés (1 min 50). Captures de l'attente aux cinq dispositions triées par `regard` : rien
  de bloquant ; vu en passant, hors périmètre : « Eglise » sans accent dans la barre latérale réduite (tablette
  paysage). Méthode : les agents de `.claude/agents/` ne se sont pas chargés dans cette session (lancée hors du
  dépôt) ; `/tranche` a tourné avec des agents généraux qui lisaient chacun la fiche de leur rôle ; le second testeur
  n'a pas rendu son bilan, les specs ont été relancées par l'orchestratrice. Non vérifié : vraie photo, vrai Firestore.

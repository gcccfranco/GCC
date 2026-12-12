# Spec — Lot BA : un membre inscrit ses invités (« +N »)

- **Demande** : Timothée, 12/12/2026, après avis d'un membre de l'église (`docs/intent/navigation-2-0.md` § 3.5, réponse
  du 12/12) : « une personne extérieure s'inscrit par un membre qui la déclare en +1 (nom, prénom), sous la
  responsabilité de la personne qui l'a invitée » ; le site invité est abandonné ; le « +1 » devient un **« +N »** :
  le membre ajoute ses invités, encore plus tard si besoin, tous rattachés à lui ; **on sait toujours qui vient par
  qui**.
- **Planche** : `docs/planches/planche-inscription-invites.html` ([artefact](https://claude.ai/artifact/8c2JxejZvPvA69e2c7rDfW)), trois pistes aux
  trois tailles, la recommandée marquée.
- **Statut** : spec écrite le 12/12/2026 en session cloud ; **go de Timothée le 12/12/2026** (« tu peux go pour le
  BA »), avec ses réponses aux questions (§ 11). Branche `sous-domaines`.
- **Lié** : lot AY (`docs/spec-navigation-2.md` § 2.5) ferme l'inscription sans compte derrière son interrupteur
  `NEXT_PUBLIC_NAVIGATION_2` et laisse la case « sans compte » du formulaire à ce lot.
- **Hors lot** : un site ou une page pour les invités (abandonnés) ; le compte d'un invité ; l'inscription par
  formulaire externe (lot 11, inchangée) ; les réunions d'équipe (sans inscriptions).

## 1. Objectif et critères de succès

Un membre connecté s'inscrit à un évènement et y ajoute, nom par nom, les personnes extérieures qu'il amène. Chacune
prend une place, porte le nom de celui qui l'a invitée, et reste sous sa responsabilité. Il en ajoute ou en retire
plus tard. Le responsable de l'évènement voit, sous chaque membre, ses invités ; il peut en retirer un et exporter la
liste avec « Invité par ».

Critères (vérifiables en local, Firestore simulé, noms inventés) :
1. Membre, évènement ouvert : « S'inscrire » → feuille « Je viens » + « Ajouter un invité » (prénom et nom) ;
   confirmé, la fiche affiche « Inscrit · 2 invités » et, dessous,
   « Léa Martin » et « Tancrède Durand ».
2. Plus tard, même membre : « Ajouter un invité » ajoute une personne sans toucher aux autres ; « Retirer » sur un
   invité le retire seul (confirmation) ; le compteur de places suit (+1, −1).
3. Ajout refusé quand l'évènement est complet, fermé, pas encore ouvert, terminé ou commencé, ou quand le membre a
   atteint le nombre d'invités permis ; le retrait reste possible tant que l'évènement n'a pas commencé.
4. « Me désinscrire » d'un membre avec invités : la confirmation dit que ses invités sont aussi désinscrits ; les
   places reviennent toutes.
5. Responsable (organisateur, coordination, admin), sur la fiche et au Back-Office : chaque invité apparaît sous le
   membre qui l'a invité (« invité par Camille Bernard ») ; « Retirer » sur un invité ou sur une inscription
   entière ; l'export CSV a une ligne par personne et une colonne « Invité par ».
6. Un autre membre voit les noms des membres inscrits et, pour leurs invités, le nombre seulement (« + 2 ») ; il ne
   peut lire aucun nom d'invité, ni dans l'interface ni par l'API REST de Firestore (règle du § 4, essai réel).
7. Le formulaire d'évènement n'a plus la case « Les personnes sans compte peuvent s'inscrire » ; il a « Invités par
   membre » (0 à 10, 5 par défaut ; 0 = membres seulement).
8. Les inscriptions d'avant le lot (invités en nombre, sans nom ; inscriptions sans compte) s'affichent et se
   retirent toujours ; rien ne casse à la lecture d'un ancien document.
9. FR et 中文, thème clair et sombre, téléphone, tablette portrait et paysage, ordinateur, et 1 440 px pour la fiche.

## 2. Ce qui existe et se réutilise (vérifié dans le code le 12/12)

| Existant | Où | Ce que BA en fait |
|----------|----|-------------------|
| Invités **en nombre** (0 à 5) sur toute inscription de membre, comptés dans les places (`inscrits` = personnes + invités) | `Inscription.invites`, `src/types/evenement.ts` ; route `inscription` (borne 5) ; `refusInscription` (`src/lib/evenements/agenda.ts:140`) | Gardé : `invites` reste le **nombre** (lu partout : compteur, liste, export, `À faire`). Les noms s'ajoutent à côté (§ 3). La borne 5 devient le réglage « Invités par membre » |
| Transaction d'inscription : compteur et place dans la même transaction, refus traduits par `code` | `inscrire`, `src/lib/evenements/serveur.ts:68` ; `src/lib/evenements/inscription.ts` | Étendue : ajoute des invités nommés |
| Désinscription : soi-même avant le début, ou une inscription par qui gère | `src/app/api/evenements/desinscription/route.ts` | Étendue : retirer **un** invité (`inviteId`) |
| Feuille d'inscription : « S'inscrire » → menu « Invités » 0–5 → « Confirmer » ; pastille « Inscrit · 2 invités » ; « Me désinscrire » | `Inscriptions`, `src/app/evenements/[id]/Inscriptions.tsx` | Le menu devient la liste des invités nommés (piste retenue, § 6) |
| Liste des inscrits : « Nom · 2 invités · sans compte », « Retirer » pour qui gère | `ListeInscrits` (même fichier) ; `PanneauInscriptions` (fiche) ; `CarteInscrits` (`src/app/back-office/evenements/FicheGestion.tsx:143`) | Les invités nommés s'affichent sous leur membre pour qui gère ; inchangé pour les autres |
| Export CSV (Nom ; Invités ; sans compte ; Le) | `CarteInscrits.exporter` | Une ligne par personne, colonne « Invité par » |
| « À faire » du Back-Office : ligne « Inscriptions » (n sur N places) pour qui gère | `src/lib/tableauDeBord/aFaire.ts:166` | Inchangé (déjà le compte personnes + invités) |
| Rappel de la veille aux inscrits avec compte | `src/app/api/cron/reminders/route.ts:156` | Inchangé (les invités n'ont pas de compte ; le membre est prévenu) |
| Inscription sans compte (`sansCompte`, `nomLibre`, limite par adresse, plafond 60) | `serveur.ts`, `limiteAdresse.ts`, route `inscription` | Fermée par AY derrière son interrupteur ; BA retire la case du formulaire (§ 7) |
| Lecture des inscriptions : tout connecté | `firestore.rules`, `match /inscriptions/{iid}` ; `canSeeInscrits` (`src/lib/access.ts:436`) | Inchangée ; les noms des invités vont **ailleurs** (§ 4) |

## 3. Données

### 3.1 Un invité

```ts
// src/types/evenement.ts
export interface Invite {
  /** Court, tiré par le serveur ; sert au retrait d'un seul invité. */
  id: string;
  /** « Prénom et nom » en un seul champ (Q11) : 2 à 60 caractères, espaces rognés. */
  nom: string;
  /** ISO, quand le membre l'a ajouté. */
  le: string;
}
```

### 3.2 Où vivent les noms

- `evenements/{id}/inscriptions/{uid}` **ne change pas de forme** : `{ uid, nom, invites, createdAt }`. `invites` reste
  le nombre total d'invités du membre (nommés + anciens sans nom), lu par tout membre connecté, comme aujourd'hui.
- **Nouveau** : `evenements/{id}/invites/{uid}` = `{ parUid, parNom, liste: Invite[] }`, un document par membre qui
  invite, même identifiant que son inscription. Écrit par le serveur seul, dans la même transaction que
  l'inscription et le compteur. Lu par le membre lui-même et par qui gère l'évènement (§ 4).
- Pourquoi un document à part : les noms d'inscrits sont lisibles par tout connecté (choix du 17/09/2026) ; ceux de
  personnes extérieures, qui n'ont rien accepté de l'app, ne le sont que par qui en a besoin (proposition Q3). Une
  seule lecture de plus, et seulement pour le membre sur sa fiche et pour qui gère.
- **Anciens invités sans nom** : `invites - liste.length` (≥ 0). Ils restent comptés, s'affichent « 1 invité sans
  nom » et se retirent un par un (`inviteId: "sansNom"`). Aucune migration.

### 3.3 Le réglage de l'évènement

```ts
/** Invités qu'un membre peut inscrire avec lui (lot BA). Absent = 5 (la borne d'avant le lot). 0 = membres seulement. */
invitesParMembre?: number;   // entier 0 à 10
```

Écrit par le formulaire d'évènement (champ « Invités par membre »), comme `placesMax` ; aucune règle à changer pour
lui (`allow update` de l'organisateur et de la coordination le couvre déjà).

### 3.4 Combien de temps les noms restent

Aujourd'hui, une inscription reste tant que l'évènement existe, et ses documents restent même après sa suppression
(`deleteEvenement`, `src/lib/firebase/evenements.ts:193`, efface le seul document de l'évènement). Pour des noms de
personnes extérieures, proposition Q12 : le cron quotidien (`src/app/api/cron/reminders/route.ts`) lit les documents
`invites` (requête `collectionGroup`, quelques dizaines) et supprime ceux dont l'évènement n'existe plus ou est fini
depuis plus de 30 jours ; le nombre (`invites` de l'inscription) reste pour les comptes.

## 4. Droits et règle Firestore (à publier par Timothée)

| Geste | Qui | Où c'est tenu |
|-------|-----|---------------|
| Ajouter un invité à son inscription | le membre inscrit, si l'inscription est ouverte, qu'il reste des places et qu'il n'a pas atteint `invitesParMembre` | serveur (`inscrire`) |
| Retirer un de ses invités | le membre, tant que l'évènement n'a pas commencé | serveur (`desinscription`) |
| Retirer un invité ou une inscription entière | organisateur, coordination, admin (`canEditEvenement`), à tout moment | serveur |
| Lire les noms des invités | le membre qui les a invités ; organisateur, coordination, admin | **règle** + `canSeeNomsInvites` |
| Lire le nombre d'invités de chacun | tout membre connecté (inchangé) | règle `inscriptions` + `canSeeInscrits` |

**Changement de `firestore.rules`** (dans `match /evenements/{id}`, après `match /inscriptions/{iid}`) :

```
      // Invités nommés d'un membre (lot BA, docs/spec-inscription-invites.md) : un document par membre qui invite
      // (id = son uid). Lus par ce membre et par qui gère l'évènement (organisateur, coordination, admin) ;
      // écrits par le serveur seulement. Miroir : canSeeNomsInvites (src/lib/access.ts).
      match /invites/{uid} {
        allow read: if signedIn() && (uid == request.auth.uid || isCoordination()
          || get(/databases/$(database)/documents/evenements/$(id)).data.organisateurUid == request.auth.uid);
        allow write: if false;
      }
```

Miroir client (`src/lib/access.ts`) :

```ts
/** Les noms des invités d'un membre (lot BA) : ce membre, et qui gère l'évènement. Miroir : match /invites/{uid}. */
export function canSeeNomsInvites(user: AuthUser | null, profile: ProfilCoordination | null, e: EvenementDroits, parUid: string, backOffice = BACK_OFFICE): boolean {
  if (!user) return false;
  return user.uid === parUid || canEditEvenement(user, profile, e, backOffice);
}
```

- **Publication** : la règle ajoute une lecture et n'en retire aucune ; elle peut se publier dès que la tranche BA1
  est poussée, avant la mise en ligne. Sans elle, la lecture des noms reçoit un 403 : la liste montre le nombre seul
  (« Camille Bernard · 2 invités ») et dit que les noms n'ont pas pu être lus (§ 6.2, relecture de fin de lot).
- **Miroir côté client** : `canSeeNomsInvites` écrit la règle pour les tests ; dans l'app, seuls le panneau de la
  fiche et la carte du Back-Office lisent les noms de tous, et ils n'existent que pour qui gère (`canEditEvenement`,
  la même garde) ; le membre ne lit que son propre document.
- **Essai réel** (`.claude/rules/permissions.md`) : Timothée, connecté avec deux comptes, vérifie que le second ne
  lit pas `evenements/{id}/invites/{uid du premier}` (403) et que l'organisateur le lit.
- **La règle `evenements` à `signedIn()`** (AY § 2.5) reste au lot AY, au moment d'allumer son interrupteur ; BA n'y
  touche pas.

## 5. Serveur

### 5.1 `POST /api/evenements/inscription`

Corps : `{ evenementId, ajouter?: string[] }` (les noms) (au plus 10 par appel). Avec compte seulement pour les invités.

- Pas encore inscrit : crée l'inscription du membre avec les invités donnés (ou aucun).
- Déjà inscrit : **ajoute** les invités donnés à sa liste ; ne retire rien (le retrait passe par `desinscription`).
- Rejouable (décision déléguée, 12/12, relecture de fin de lot) : un nom déjà dans la liste du membre, à la casse
  près, ne s'ajoute pas deux fois. Une réponse perdue puis « Confirmer » ou « Ajouter » renvoyé ne double donc rien ;
  deux invités du même nom chez un même membre ne se distinguent pas (cas jugé assez rare pour le payer) : un même
  nom deux fois dans une requête ne compte qu'une fois, et la feuille le dit avant d'envoyer (« « Léa Martin » est
  déjà dans ta liste. »).
- Refus (409, `code` traduit) : ceux de `refusInscription` pour le total après ajout ; `tropDInvites` si la liste
  dépasserait `invitesParMembre` (absent = 5) ; `400` pour un nom vide, d'un seul caractère ou trop long.
- Évènement commencé (décision déléguée, 12/12, relecture adversariale) : un membre déjà inscrit n'ajoute plus
  d'invité, même quand les inscriptions sont « Ouvertes » d'office (409 `commencee`). La raison : l'écran ne l'offre
  plus après le début, et le membre ne pourrait plus retirer cet invité (5.2). Une inscription nouvelle reste
  possible « Ouvertes » d'office, comme avant le lot. Se défait en retirant une ligne de `inscrire`.
- Une même transaction lit l'évènement, l'inscription et le document `invites`, puis écrit les trois.
- Compatibilité d'un client resté en cache (PWA) : `invites: 0` sans `ajouter` est accepté comme avant ; `invites > 0`
  sans noms est refusé (`nomsInvites`). Le client resté en cache n'a pas la traduction de ce code : il montre son
  message d'erreur générique (« Inscription impossible. Réessaie. »), ce qui suffit (Q8 : aucun évènement n'a
  d'inscriptions aujourd'hui).
- Sans compte : inchangé tant que l'interrupteur d'AY est éteint (route ouverte pour les évènements déjà `sansCompte`),
  refusé interrupteur allumé (AY). Une personne sans compte n'a pas d'invités nommés.

### 5.2 `POST /api/evenements/desinscription`

Corps : `{ evenementId, inscriptionId?, inviteId? }`.

- Sans `inviteId` : comme aujourd'hui (soi-même avant le début, ou qui gère) ; supprime aussi le document `invites` du
  membre ; le compteur rend 1 + `invites`.
- Avec `inviteId` (un `id` de la liste, ou `"sansNom"`) : retire ce seul invité ; le compteur rend 1 ; `invites`
  baisse de 1. Le membre lui-même tant que l'évènement n'a pas commencé ; qui gère, à tout moment.
- Rejouable (décision déléguée, 12/12, relecture adversariale) : l'`id` d'un invité nommé qui n'est pas ou plus dans
  la liste ne lève plus 404 ; rien ne s'écrit et la réponse rend le compteur et la liste du moment, pour que l'écran
  retire la ligne après une réponse perdue. `"sansNom"` sans invité sans nom restant lève toujours 404
  (`inviteIntrouvable`) : rien ne distingue le même invité sans nom du suivant, un rejeu en retirerait un autre.

### 5.3 Lecture

`src/lib/firebase/evenements.ts` : `getInvites(evenementId, uid)` (un document) et `listInvites(evenementId)` (la
sous-collection, pour qui gère). Un 403 rend `null` / `[]`.

## 6. Écrans (planche : piste recommandée)

Les écrans suivent la piste recommandée de la planche, **A « L'accolade »** : le membre et ses invités forment un groupe,
montré de la même façon au membre qui inscrit et au responsable qui lit la liste. Les deux autres pistes : B « Le
compteur de l'accueil » (− 1 + qui ouvre autant de lignes de nom ; nombre et noms peuvent se contredire) et C « Les
places à table » (inscription seule d'abord, puis une place « + » à la fois ; lent le jour même). Si Timothée en
choisit une autre, ce § change, pas le reste.

### 6.1 Feuille du membre (`Inscriptions.tsx`)

- **Pas inscrit** : bouton plein « S'inscrire » (inchangé). Il ouvre la feuille : « Je viens » (le nom du profil),
  puis l'**accolade** (un filet à gauche qui réunit le membre et ses invités, comme les portées d'un système), vide,
  et « + Ajouter un invité » qui ajoute une ligne « Prénom et nom » ; chaque ligne a sa croix de 44 px. Pas de phrase de responsabilité (Q7, Timothée).
  « Confirmer » dit le total : « Confirmer · 3 places ».
- **Inscrit** : la pastille verte « Inscrit · 2 invités » (libellé d'aujourd'hui ; les noms dans la pastille la
  coupaient en deux au téléphone) ; dessous, le même groupe en lecture,
  chaque invité sur sa ligne avec « Retirer » ; « + Ajouter un invité » ouvre **une seule ligne** en place (sans
  nouvelle feuille) et « Ajouter » ; « Me désinscrire » à part, en bas.
- **Limites** : « 3 invités au plus » sous la liste quand le plafond est atteint (le bouton d'ajout disparaît) ;
  complet, fermé ou commencé : plus d'ajout, la raison s'affiche (`useRaisonInscription`), le retrait reste (sauf
  commencé).
- **Évènement « membres seulement »** (`invitesParMembre: 0`) : ni liste ni bouton d'ajout ; la feuille ne dit que
  « Je viens ».
- Ancien inscrit avec invités sans nom : une ligne « 2 invités sans nom » avec « Retirer » (un à la fois).
- Places restantes (« 12 places restantes ») sous le bouton, comme aujourd'hui.

### 6.2 Liste côté responsable (`PanneauInscriptions`, `CarteInscrits`)

- Chaque membre inscrit, puis, sous la même accolade, ses invités, chacun avec « invité par Camille Bernard » en
  petit (lisible seul, à l'export et pour un lecteur d'écran) et son « Retirer ».
- Compteur : « 18 sur 40 places · 12 personnes, 6 invités » (libellés d'aujourd'hui).
- « Retirer » sur la rangée d'un membre (un libellé court ; « Retirer l'inscription (avec 2 invités) » passait sur deux
  lignes au téléphone) : la confirmation dit « Ses 2 invités seront aussi retirés. »
- L'accolade n'entoure qu'un membre qui a des invités ; un membre venu seul reste une rangée simple.
- Export : `Nom ; Invité par ; Inscrit le` — une ligne par membre (« Invité par » vide), une par invité nommé, une
  par invité sans nom (« 1 invité sans nom », le libellé de l'écran), et « sans compte » dans « Invité par » pour une
  ancienne inscription sans compte.
- Noms pas encore lus, ou lecture refusée (règle pas publiée, réseau) : la liste montre le nombre seul (« Camille
  Bernard · 2 invités »), jamais « sans nom » ; un échec le dit (« Les noms des invités n'ont pas pu être lus.
  Recharge la page. ») et « Exporter » attend les noms. Même chose côté membre pour ses propres invités.

### 6.3 Liste vue par un autre membre (`ListeInscrits` sans `onRetirer`)

Inchangée : « Camille Bernard · 2 invités ». Aucun nom d'invité.

### 6.4 Formulaire d'évènement (`EvenementForm.tsx`)

La case « Les personnes sans compte peuvent s'inscrire » est remplacée par **« Invités par membre »** (menu 0 à 10, 5
par défaut ; « 0 — membres seulement »). Avec un lien externe, grisé comme les places. Un évènement d'équipe garde le
menu (décision déléguée, 12/12 : l'équipe choisit, 0 si elle veut rester entre elle). « Dupliquer » un évènement
qui avait « sans compte » crée un évènement sans (la case n'existe plus pour le voir ; l'original le garde).

### 6.5 Tout geste a son équivalent au toucher

Aucune action au survol ; « Retirer » est un bouton visible (pas un balayage seul) ; le champ « Prénom et nom » a
`autocomplete="off"` (ce n'est pas le nom de l'utilisateur) et `autocapitalize="words"`. L'accolade est un filet de
2 px à la couleur du texte secondaire (ou de la section, par `styleTexteService`), jamais un décor ; une classe dans
`globals.css`.

## 7. Ce que deviennent `sansCompte` et les inscriptions sans compte

- **Case du formulaire** : retirée (BA4). Un évènement qui a déjà `sansCompte: true` le garde en base ; tant que
  l'interrupteur d'AY est éteint, la route l'accepte encore (le site en ligne reste celui d'aujourd'hui pour Noël).
- **Interrupteur d'AY allumé** : plus aucune inscription sans compte (AY). Le code du chemin sans compte (`nomLibre`,
  `limiteAdresse.ts`, `PLAFOND_SANS_COMPTE`, `inscritsSansCompte`, champ « Ton nom ») **reste** tant que
  l'interrupteur existe ; il se retire au ménage qui suivra l'allumage (signalé, pas supprimé, CLAUDE.md).
- **Inscriptions sans compte déjà faites** : gardées, comptées, affichées « sans compte », retirables par qui gère,
  exportées. Elles disparaissent avec l'évènement passé, comme les autres.

## 8. Notifications

Aucune notification nouvelle (proposition Q6) : le responsable a déjà la ligne « Inscriptions » de « À faire » (n sur
N places), et un push par invité ajouté ferait du bruit. Le rappel de la veille part au membre, pas à ses invités
(ils n'ont pas de compte) : c'est à lui de les prévenir.

## 9. Tranches

Chaque tranche : tsc, lint, specs touchées et voisines sur les trois appareils, captures FR et 中文, clair et sombre.

### BA1 — Données, serveur, règle
- `Invite`, `invitesParMembre` (`src/types/evenement.ts`) ; lecture (`fromFsEvenement`, `getInvites`, `listInvites`).
- `inscrire` : `ajouter`, plafond par membre, document `invites` dans la transaction ; route d'inscription.
- Désinscription : `inviteId`, suppression du document `invites` avec l'inscription.
- `firestore.rules` (§ 4) et `canSeeNomsInvites` ; **le dire à Timothée** au commit.
- Purge des noms (§ 3.4).
- Tests (base simulée, comme `tests/evenements-equipe.spec.ts`) : ajout, ajout plus tard, plafond, complet, fermé
  (ajout refusé, retrait permis), commencé, retrait d'un invité, d'un invité sans nom, désinscription entière, client
  en cache (`invites: 2` sans noms), droits de `canSeeNomsInvites`.

### BA2 — La feuille du membre
- `Inscriptions.tsx` selon § 6.1 ; libellés § 10 ; `evenements.refus.tropDInvites`, `nomsInvites`.
- Tests : critères 1 à 4 sur les trois appareils ; un évènement FR et la fiche en 中文 ; `invitesParMembre: 0`.

### BA3 — Côté responsable
- `ListeInscrits` (invités sous leur membre, pour qui gère), `PanneauInscriptions`, `CarteInscrits`, export.
- Tests : critères 5 et 6 (un membre ordinaire ne voit aucun nom, et sa page ne demande aucun document `invites`
  d'un autre : requêtes observées ; le faux Firestore ne joue pas les règles, la règle se prouve par l'essai réel du
  § 4) ; export (lignes et colonnes).

### BA4 — Formulaire et fin de lot
- « Invités par membre » à la place de la case (§ 6.4), repris par « Dupliquer » (`?from=`) comme les places ;
  tests du formulaire mis à jour (la case disparaît).
- Captures des quatre dispositions et 1 440 px, FR et 中文, clair et sombre ; `relecteur` sur le diff du lot ;
  Safari d'iPhone et d'iPad au simulateur, en session locale (une session cloud n'en a pas : à faire par Timothée ou
  une session Desktop).

## 10. Libellés

| Clé (`evenements.`) | FR | 中文 |
|---------------------|----|------|
| `jeViens` | Je viens | 我参加 |
| `ajouterInvite` | Ajouter un invité | 添加同行 |
| `nomInvite` (champ) | Prénom et nom | 姓名 |
| `confirmerPlaces` | Confirmer · {{count}} place(s) | 确认 · {{count}} 个名额 |
| `invitePar` | invité par {{nom}} | 由 {{nom}} 邀请 |
| `invitesSansNom` | {{count}} invité(s) sans nom | {{count}} 位未留名同行 |
| `invitesAuPlus` | {{count}} invité(s) au plus | 最多 {{count}} 位同行 |
| `retirerInvite` (confirmation) | Retirer {{nom}} ? | 移除 {{nom}}？ |
| `desinscrireAvecInvites` | Tes {{count}} invités seront aussi désinscrits. | 你的 {{count}} 位同行也将一并取消报名。 |
| `retirerAvecInvites` | Ses {{count}} invités seront aussi retirés. | 其 {{count}} 位同行也将一并移除。 |
| `form.invitesParMembre` | Invités par membre | 每位成员可带同行 |
| `form.membresSeulement` | 0 — membres seulement | 0 — 仅限成员 |
| `refus.tropDInvites` | Tu as atteint le nombre d'invités permis. | 你已达到可带同行的上限。 |
| `refus.nomsInvites` | Recharge la page pour donner le nom de tes invités. | 请刷新页面后填写同行姓名。 |
| `backOffice.gestion.csv.invitePar` | Invité par | 邀请人 |

Pluriels par `_one` / `_other` comme les clés voisines. Le nom s'affiche tel que le membre l'a tapé. Après l'ajout des
clés chinoises : `python3 scripts/build-fonts.py`.

## 11. Questions, avec une proposition pour chacune

Réponses de Timothée (12/12/2026) : « Pour la Q7 je pense que c'est pas nécessaire d'ajouter la phrase ; Q8 y'a pas
d'événement avec inscription pour le moment ; Q10 y'a pas d'invités avec un compte. Sinon je suis ok avec tout le
reste. » Toutes les propositions sont donc retenues, sauf Q7.

- **Q1 — Combien d'invités par membre ?** Proposition : un réglage par évènement, « Invités par membre », 5 par défaut
  (la borne d'aujourd'hui), de 0 à 10. **Retenu.**
- **Q2 — Les invités comptent-ils dans les places ?** Proposition : oui, chacun une place, comme les invités
  d'aujourd'hui ; un ajout refusé quand il n'y a plus de place.
- **Q3 — Qui voit les noms des invités ?** Proposition : le membre qui invite, l'organisateur, la coordination, les
  admins ; les autres membres voient « + 2 ». Tenu par la règle du § 4 (document à part). **Retenu** (règle du § 4,
  publiée par Timothée).
- **Q4 — Un membre peut-il inscrire des invités sans venir lui-même ?** (un parent qui inscrit un ami de ses
  enfants, par exemple.) Proposition : non, la responsabilité suppose qu'il soit là ; ses invités partent avec sa
  désinscription. **Retenu.**
- **Q5 — Annulation.** Proposition : le membre retire un invité ou se désinscrit (avec ses invités) jusqu'au début de
  l'évènement, même quand les inscriptions sont fermées ; le responsable retire à tout moment.
- **Q6 — Notifications au responsable.** Proposition : aucune nouvelle ; « À faire » montre déjà les inscriptions.
- **Q7 — La phrase de responsabilité.** **Pas de phrase** (Timothée : « pas nécessaire ») ; le nom du membre est
  gardé avec chaque invité.
- **Q8 — Les inscriptions sans compte déjà faites et la case « sans compte »** : § 7. Proposition : case retirée,
  anciennes inscriptions gardées jusqu'à la fin de leur évènement, chemin sans compte fermé par AY. **Vérifié par
  Timothée** : aucun évènement n'a d'inscriptions pour le moment.
- **Q9 — Qui voit un évènement (« Toute l'église », « Membres seulement ») ?** Proposition : pas d'option « Membres
  seulement » sur la visibilité. Avec AY, plus personne ne voit l'app sans compte : « Toute l'église » veut dire tous
  les membres connectés, et la règle `evenements` passe à `signedIn()` à l'allumage. Ce qui distingue un évènement
  ouvert aux extérieurs est « Invités par membre » (0 = membres seulement). L'extérieur ne voit jamais l'évènement
  dans l'app : le membre lui transmet.
- **Q10 — Un invité qui a déjà un compte** (le membre tape le nom d'un membre). Aucune vérification : il n'y en a pas
  (Timothée).
- **Q11 — Un champ « Prénom et nom » ou deux ?** Proposition : un seul champ, obligatoire (2 caractères au moins) :
  un nom chinois (王明) ne se découpe pas en prénom et nom, et la feuille reste courte au téléphone. Le responsable
  et l'export ont le nom entier. **Retenu.**
- **Q12 — Combien de temps garder les noms des invités ?** Proposition : jusqu'à 30 jours après l'évènement, puis
  effacés par le cron (§ 3.4) ; le nombre reste. **Retenu.**

## 12. Avancement

| Date | Tranche | Commit | Tests | Note |
|------|---------|--------|-------|------|
| 12/12/2026 | Spec, brouillon | eb3d29a5 | — | Écrites en session cloud après lecture de § 3.5 du brief, du § 2.5 de la spec AY et du code des inscriptions. Attend les réponses aux questions et le go de Timothée. |
| 12/12/2026 | Planche et spec | 36c57479 | — | Planche (`/planche`, critique « à retoucher » : accolade qui mordait sur les noms, champs écrasés en B et C, pastille coupée au téléphone, corrigés à la main et recapturés) ; spec alignée sur la piste A ; conservation des noms (Q12) ajoutée après relecture du code. Relecteur non passé (limite du modèle) ; il passera en fin de lot. |
| 12/12/2026 | Réponses et go | (ce commit) | — | Q7 : pas de phrase de responsabilité ; Q8 : aucun évènement n'a d'inscriptions ; Q10 : aucun invité n'a de compte ; le reste retenu. Go pour le lot. |
| 12/12/2026 | BA1 + BA2 | (ce commit) | `inscription-invites`, `evenements`, `evenements-equipe` sur les trois appareils : 361 passés, 0 échec | Données, serveur (`inscrire` avec `ajouter`, `desinscrire` extrait de la route avec `inviteId`), règle `invites/{uid}` et `canSeeNomsInvites`, purge des noms au cron ; feuille du membre (accolade, lignes « Prénom et nom », ajout plus tard, retrait, désinscription confirmée avec ses invités). Commités ensemble : BA1 seule ne compile pas sans la feuille. **`firestore.rules` à publier par Timothée.** |
| 12/12/2026 | BA3 + BA4 + relecture | (ce commit) | `inscription-invites` (26 tests) et le test d'équipe repris, verts sur l'ordinateur ; suite des trois appareils en cours au moment du commit (ligne suivante) | BA3 : invités sous leur membre au Back-Office et sur la fiche (« invité par », retrait d'un seul), export une ligne par personne. BA4 : « Invités par membre » à la place de la case, repris par « Dupliquer » ; clé `form.sansCompte` retirée. Relecture de fin de lot (relecteur) : ajout rejouable, remise à zéro au changement de compte, lecture des noms ratée dite (jamais « sans nom »), 400 sur un id mal formé, plafond sans compte tenu, « Retirer » à 44 px et nommés ; tests du parcours du membre, de la purge et du passage à une équipe. Commités ensemble : mêmes fichiers. **`firestore.rules` à publier par Timothée** (inchangé depuis BA1). |
| 12/12/2026 | Contre-vérification des correctifs | (ce commit) | `inscription-invites` (31 tests) vert sur l'ordinateur ; « petit déj » de `planning-table` vert sur les trois appareils | Deux relecteurs puis deux réfutateurs (workflow) : libellé 中文 du petit déj changé par mégarde (rétabli), alerte « noms illisibles » sans invité sur la fiche (retirée), « Dupliquer » qui recopiait `sansCompte` (coupé), même nom deux fois dans une requête (compté une fois, signalé dans la feuille), « Retirer » sans nom distinct par membre, remise à zéro complète au changement de compte, réponse d'une action ignorée si le compte a changé, liste des inscrits masquée après déconnexion. Non couvert par un test : le changement de compte sur une fiche ouverte (la session simulée ne change pas en place ; vérifié à la lecture). |
| 12/12/2026 | Fin de lot | (ce commit) | 12 specs (`inscription-invites`, `evenements`, `evenements-equipe`, `agencement-v18-t2a`, `-t2b`, `-confirmations`, `back-office-admin`, `debordement-back-office`, `taches-evenements`, `pages-en-grand-evenements`, `evenements-2027`, `salles-evenement`) sur les trois appareils (et les cinq dispositions où elles tournent) : **1 421 passés, 0 échec**, 216 ignorés (propres à un appareil) | Captures : fiche du membre inscrit, feuille, Back-Office, formulaire, aux quatre dispositions et à 1 440 px, FR clair, FR sombre (tablette), 中文 sombre (téléphone, 1 440) : accolade lisible en clair et en sombre, aucun débordement, chinois complet. Signalé, d'avant le lot : au Back-Office en tablette, les cartes Inscrits et Période s'arrêtent avant le bord de la carte d'infos (grille `styles.colonnes`, colonne Tâches vide) ; la jauge 中文 joint par une virgule occidentale. Reste : **publier `firestore.rules`** (avant toute poussée vers `main`) et l'essai à deux comptes (Timothée) ; Safari d'iPhone et d'iPad au simulateur (session locale). |
| 12/12/2026 | Relecture adversariale — corrections | (ce commit) | `inscription-invites` (36 tests, et non 31 puis 30 comme écrit plus haut) sur les trois appareils : 108/108 ; suite du 12/12 au soir, 13 specs touchées et voisines sur les trois appareils (cinq dispositions là où elles tournent) : 1 493 passés, 191 sautés par leurs conditions, 3 échecs qui sont un seul test (`inscription-invites.spec.ts:183`, ×3), corrigé puis rejoué 108/108 | Verdict de la relecture : bon, dix mineurs. Corrigé : un membre déjà inscrit n'ajoute plus d'invité après le début, même « Ouvertes » d'office (§ 5.1, décision déléguée) ; le retrait d'un invité nommé est rejouable (§ 5.2) ; un nom fait d'espaces se dit avant l'envoi (« Écris le prénom et le nom de chaque invité. ») ; la purge lit chaque évènement une fois. Tests : l'assertion qui ne pouvait pas échouer (fiche, organisateur) devient deux tests avec une lecture refusée ; la branche « ajout refusé » de la fiche a son test (critère 3, que BA2 annonçait couvert sans l'être) ; prénoms qui recoupaient le planning remplacés (tests, planche, spec). Laissé : `canSeeNomsInvites` n'a d'appelant que les tests (miroir de la règle, signalé, non supprimé) ; les trois copies de la normalisation d'un nom. Règle `invites` : toujours à publier par Timothée. |

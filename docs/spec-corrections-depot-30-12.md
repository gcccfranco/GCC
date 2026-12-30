# Corrections du dépôt, rapport d'audit du 30/12/2026

Go de Timothée le 30/12/2026 (« fait ça dans une nouvelle session »), pour les points du rapport sauf le n° 9 (rendre le
dépôt privé : sa décision). Rien vers `main`. Branche `sous-domaines`.

## Ce que le lot change

| N° | Après la correction |
| --- | --- |
| 1 | « Partager toutes mes partitions » marche : les règles laissent chacun lister les siennes. Un partage qui échoue le dit dans la feuille. |
| 2 | Un abonnement aux notifications porte l'uid de son compte, dans son id et dans son champ `uid` (règles et serveur). |
| 3 | La cloche demande les notifications qui me visent et celles pour tous. |
| 4 | L'éditeur de setlist n'écrit plus par-dessus un changement fait ailleurs. |
| 5 | `npm run test:regles` exécute les règles dans l'émulateur Firestore ; GitHub le lance. |
| 6 | Rappels du matin : une partie qui rate n'emporte plus les autres, et la réponse la nomme. |
| 7 | Next, Firebase et firebase-admin à jour (tranche A9 de `spec-corrections-audit.md`). |
| 8 | Publication d'un trimestre : lecture et écriture dans une transaction. |
| 10 | Sept fichiers qui ne servaient qu'à leurs tests sont retirés. |
| 11 | « Aujourd'hui » est le jour de Paris. |
| 12 | Rappels de tâches : seules les fois récentes et « en cours » sont lues. |
| 13 | Une seule limite par adresse, `limiteAtteinte`. |

## Décisions déléguées

- **30/12, point 1** : le document de choix (`partitions/{uid}__choix`) ne porte ni `sharedWith` ni `ownerUid` ; la règle
  l'exige, pour qu'il n'entre jamais dans une liste de partitions. L'app ne les y a jamais écrits.
- **30/12, point 5** : firebase-tools est appelé par `npx` à une version fixe (15.40.0, la dernière qui accepte Java 21
  et Node 20), sans l'ajouter aux dépendances du site.
- **30/12, point 4** : l'éditeur n'envoie que les champs changés, avec la version lue. Si quelqu'un a changé autre chose,
  ou ajouté des chants à la fin (l'app Musiciens le fait), tout se garde sans rien demander. S'il a changé la même chose,
  rien ne s'écrit : bandeau « La setlist a été modifiée entre-temps », « Garder la mienne » ou « Prendre l'autre ». La
  saisie en attente reste à l'écran et sur l'appareil, retrouvée en rouvrant l'éditeur. Raison : l'enregistrement part
  2 s après chaque changement, une question à chaque croisement serait une gêne.
- **30/12, point 7** : `engines.node` à `24.x` (Firebase 13.5 demande Node 24.12, firebase-admin 14 Node 22) : Vercel et
  GitHub construisent donc avec Node 24. Next 16.4.6 et non 16.5 : la spec A9 demande 16.4.x, et `npm audit` est à zéro.
  `agentRules: false` : sans cela, `next dev` écrit un `AGENTS.md` à la racine à chaque démarrage.

## Index à créer (point 3)

Console Firebase → Firestore Database → Index → Composite → « Créer un index », deux fois. Rien à publier d'autre.

| Collection | Champ 1 | Champ 2 | Portée |
|---|---|---|---|
| `notifications` | `recipients` : Tableaux (*Arrays*) | `createdAt` : Décroissant | Collection |
| `notifications` | `everyone` : Croissant | `createdAt` : Décroissant | Collection |

Sans eux, rien ne casse : la cloche lit comme avant (les vingt dernières de toute l'église), et passe d'elle-même à la
nouvelle lecture au chargement suivant leur création (quelques minutes).

## Avancement
- **30/12/2026, points 1 et 2** : règles modifiées, essayées dans l'émulateur (5 cas) ; phrase d'échec dans la feuille de partage (test ajouté, téléphone et tablette). **Règles à publier par Timothée.**
- **30/12/2026, points 6, 8, 11, 12, 13** : faits. Le passage du matin tourne en entier dans l'émulateur
  (`scripts/test-serveur.ts`) : une partie en panne, des clés rendues, un envoi raté. Un envoi raté fait toujours répondre
  500 (visible dans Vercel), mais après tous les autres ; une partie annexe ratée répond 200, `ok: false`, `partiesRatees`.
- **30/12/2026, point 5** : `.github/workflows/regles.yml` lance `npm run test:regles` à chaque poussée sur `main` et sur
  `sous-domaines` qui touche aux règles ou au code serveur concerné (décision déléguée : la branche de travail aussi, pour
  savoir avant de publier les règles à la main).
- **30/12/2026, point 4** : fait (`src/lib/setlist/reprise.ts`, `modifierSetlist`), vu à l'œil sur téléphone et tablette.
  `tests/setlist-deux-personnes.spec.ts` ; douze specs voisines sur téléphone et tablette. Deux tests d'avant le lot
  étaient rouges dans le cloud (« quitter l'éditeur… », « une privée avec équipe prévient… ») parce qu'ils sortaient du
  site par `history.back()` : ils quittent maintenant par le bouton « Retour ». « dimanche-4 » (hauteur du champ de notes)
  y reste rouge, avec ou sans ce lot.
- **30/12/2026, point 3** : la cloche demande les notifications qui me visent et celles de tous (`requeteCloche`), une seule
  requête comme avant. Essayée dans l'émulateur (`scripts/test-regles.ts`) et au navigateur, avec et sans les index.
  **Index à créer par Timothée.**
- **30/12/2026, point 10** : les sept fichiers et leurs tests retirés (`git grep` : aucun écran, aucun import dynamique).
  Les droits du Back-Office (`widgetsPermis`), encore utilisés, gardent leurs tests. Les huit specs touchées passent sur
  téléphone et tablette.
- **30/12/2026, relecture** : deux défauts de l'éditeur corrigés, un test chacun. « Garder la mienne » ne vaut plus que pour
  les champs que j'ai changés ; un chant ajouté par quelqu'un d'autre entre au formulaire dès qu'il est vu, donc un envoi
  raté ne le perd plus. Une saisie reprise d'une visite précédente dit son jour, et se compare dès l'ouverture (décision
  déléguée : pas de limite d'âge, une saisie ne se jette pas sans le demander).
- **30/12/2026, point 7** : Next 16.2.6 → 16.4.6, firebase 12.13 → 13.5.1, firebase-admin 13.10 → 14.7.0, puis
  `npm audit fix` : **38 alertes avant (3 critiques), 0 après**. Sous Node 24 : build de production, lint, tsc et
  `npm run test:regles` (23 sur 23) passent.
- **30/12/2026, passe de fin** : les specs touchées et leurs voisines sur les cinq dispositions (765 tests passés, code des
  autres sessions compris), puis un tour large sur téléphone (317 passés). Next 16.4 met le titre de la page dans son annonceur
  de route : `pupitre-hors-ligne` ne le prend plus pour un message. Restent rouges, déjà avant ce lot : `pdf-droits` (huit cas
  « a le PDF » d'un chant, sur téléphone) et « dimanche-4 » (hauteur des notes, sur téléphone et tablette couchée, police du
  cloud). Suite complète et simulateur : pas lancés.
- **Règles, dans quel ordre** : le fichier du commit `fcac3350` (celui du site en ligne, plus les ajouts des lots BA et app
  Musiciens et ceux d'ici) peut se publier tout de suite. Celui de la tête de branche contient aussi
  `spec-corrections-audit-lot-3.md` : il ne se publie qu'après la mise en ligne, dans l'ordre que dit cette spec.

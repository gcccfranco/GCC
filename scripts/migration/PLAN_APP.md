# PLAN_APP — remplacement de Firestore par PostgreSQL

> Projet B. Ce document est un plan uniquement. Aucun code applicatif n'est modifié.

## 0. Objectif et contraintes

- Projet A terminé : les données Firestore ont été importées dans `gcc_import.*`.
- Firebase Auth reste le fournisseur d'identité.
- PostgreSQL/Drizzle devient la source de données applicative.
- Les routes PostgreSQL doivent reproduire les protections de `firestore.rules`.
- Aucun domaine ne passe en production sans :
  - gel des écritures,
  - export ciblé,
  - import idempotent,
  - vérification des comptes,
  - déploiement,
  - lecture seule Firestore comme sauvegarde,
  - plan de retour arrière.

## 1. Inventaire des accès Firestore

### 1.1 Navigateur — REST Firestore via `FS_BASE`

`FS_BASE` pointe vers `https://firestore.googleapis.com/v1/projects/gcclouange/databases/(default)/documents`.

| Fichier | Collection / sous-collection | Opérations | Table PG cible |
|---|---|---|---|
| `src/lib/firebase/evenements.ts` | `evenements` | lecture, création, modification, suppression | `gcc_import.evenements` |
| `src/lib/firebase/evenements.ts` | `evenements/{id}/inscriptions` | lecture | `gcc_import.evenement_inscriptions` |
| `src/lib/firebase/groupes.ts` | `groupes` | lecture, création, modification | `gcc_import.groupes` |
| `src/lib/firebase/programmes.ts` | `programmes` | lecture, création, modification, suppression | `gcc_import.programmes` |
| `src/lib/firebase/programmes.ts` | `programmes/{id}/creneaux` | lecture, création, modification, suppression | `gcc_import.programme_creneaux` |
| `src/lib/firebase/reservations.ts` | `reservations` | lecture, création, modification, suppression | `gcc_import.reservations` |
| `src/lib/firebase/planningGrille.ts` | `plannings/{key}/dimanches` | création, modification, suppression | `gcc_import.planning_dimanches` |
| `src/lib/firebase/planningHistorique.ts` | `plannings/{key}/history` | lecture, création, modification | `gcc_import.planning_history` |
| `src/lib/firebase/petitDej.ts` | `petitDej` | création, modification, suppression | `gcc_import.petit_dej` |
| `src/lib/firebase/partitions.ts` | `partitions/{uid}__{slug}` | lecture, création, modification, suppression | `gcc_import.partitions` |
| `src/lib/firebase/partitions.ts` | `partitions/{uid}__choix` | lecture, création, modification | `gcc_import.partition_choices` |
| `src/lib/firebase/harmonie.ts` | `harmonie/{slug}/rejets` | lecture, création, modification, suppression | `gcc_import.harmonie_rejets` |
| `src/lib/firebase/harmonie.ts` | `harmonie/{slug}/idees` | lecture, création, modification, suppression | **manquante** : `harmonie_idees` |
| `src/lib/firebase/sujets.ts` | `evenements/{id}/sujets` | lecture, création, modification, suppression | **manquante** : `evenement_sujets` |
| `src/lib/firebase/taches.ts` | `equipes/{equipe}/taches` | lecture, création, modification, suppression | **manquante** : `equipe_taches` |
| `src/lib/firebase/taches.ts` | `equipes/{equipe}/taches/{id}/fois` | lecture, création, modification | **manquante** : `equipe_tache_fois` |
| `src/lib/usage.ts` | `usage/{AAAA-MM}` | lecture, création, increment atomique | `gcc_import.usage` ou nouvelle table normalisée |
| `src/lib/usageLecture.ts` | `usage/{AAAA-MM}` | lecture | `gcc_import.usage` ou nouvelle table normalisée |
| `src/lib/firebase/setlists.ts` | helper générique `lireRequete` | requêtes structurées | aucune collection propre |

### 1.2 Lectures publiques directes Firestore

Ces modules ne passent pas par `FS_BASE`, mais utilisent directement l'URL REST Firestore.

| Fichier | Collection | Opération | Table PG cible |
|---|---|---|---|
| `src/lib/planning/grille.ts` | `plannings/{key}/dimanches` | lecture publique | `gcc_import.planning_dimanches` |
| `src/lib/planning/releases.ts` | `planningReleases/{key}_{year}` | lecture publique | `gcc_import.planning_releases` |
| `src/lib/petitdej/lignes.ts` | `petitDej` | lecture publique | `gcc_import.petit_dej` |

### 1.3 Admin SDK serveur

| Fichier | Collection(s) | Opérations | Table PG cible |
|---|---|---|---|
| `src/app/api/cron/reminders/route.ts` | `programmes`, `reservations`, `taches` (collection group), `evenements`, `users`, `equipes` | lecture, transaction, purge | `programmes`, `reservations`, `equipe_taches`, `evenements`, `users`, `equipes` |
| `src/app/api/equipes/groupes/route.ts` | `users`, `groupes` | lecture, modification | `users`, `groupes` |
| `src/app/api/equipes/rattachement/route.ts` | `users`, `equipes`, `groupes` | lecture, modification | `users`, `equipes`, `groupes` |
| `src/app/api/evenements/desinscription/route.ts` | `evenements`, `users` | lecture, transaction | `evenements`, `users` |
| `src/app/api/evenements/inscription/route.ts` | `evenements`, `evenements/{id}/inscriptions`, `users` | lecture, transaction | `evenements`, `evenement_inscriptions`, `users` |
| `src/app/api/fetes/droits/route.ts` | `users`, `groupes`, `programmes` | lecture | `users`, `groupes`, `programmes` |
| `src/app/api/fetes/musiques/route.ts` | `users`, `programmes` | lecture, modification | `users`, `programmes` |
| `src/app/api/fetes/saisir/route.ts` | `users`, `programmes`, `setlists` | lecture, création/modification | `users`, `programmes`, `setlists` |
| `src/app/api/planning/changements/route.ts` | `users`, `planningReleases`, `plannings/{key}/dimanches` | lecture, transaction | `users`, `planning_releases`, `planning_dimanches` |
| `src/app/api/planning/release/route.ts` | `users`, `planningReleases` | lecture, modification | `users`, `planning_releases` |
| `src/app/api/push/notify-audience/route.ts` | `users` | lecture | `users` |
| `src/app/api/push/notify-evenement/route.ts` | `evenements`, `users` | lecture | `evenements`, `users` |
| `src/app/api/push/notify-setlist/route.ts` | `users`, `notifLog` | lecture, création/modification, transaction | `users`, `notif_log` |
| `src/app/api/salles/conflit/route.ts` | `reservations` | lecture | `reservations` |
| `src/app/api/salles/annulation/route.ts` | `reservations`, `users` | lecture, modification | `reservations`, `users` |
| `src/app/api/setlist/presentation/route.ts` | `users` ; `setlists` déjà PG | lecture | `users`, `setlists` |
| `src/app/api/taches/assigne/route.ts` | `equipes/{equipe}/taches`, `users` | lecture | `equipe_taches`, `users` |
| `src/app/api/taches/fait/route.ts` | `equipes/{equipe}/taches`, `.../fois`, `users` | lecture, transaction | `equipe_taches`, `equipe_tache_fois`, `users` |
| `src/lib/equipes/serveur.ts` | `users`, `equipes`, `groupes` | lecture, modification | `users`, `equipes`, `groupes` |
| `src/lib/evenements/serveur.ts` | `users`, `evenements`, `evenements/{id}/inscriptions` | lecture, transaction | `users`, `evenements`, `evenement_inscriptions` |
| `src/lib/fetes/serveur.ts` | `users`, `groupes`, `programmes`, `setlists` | lecture, transaction | `users`, `groupes`, `programmes`, `setlists` |
| `src/lib/groupes/serveur.ts` | `users`, `groupes` | lecture, modification, batch | `users`, `groupes` |
| `src/lib/push/recipients.ts` | `users` ; `notifPrefs` déjà PG | lecture | `users`, `notif_prefs` |
| `src/lib/push/reserver.ts` | `notifLog` | création, lecture, transaction, suppression | `notif_log` |
| `src/lib/taches/serveur.ts` | `users`, `equipes/{equipe}/taches`, `.../fois` | lecture | `users`, `equipe_taches`, `equipe_tache_fois` |
| `src/lib/push/admin.ts` | helper Admin SDK | aucune collection propre | aucune |

### 1.4 Accès PostgreSQL déjà présents

Ces collections utilisent déjà `@/db` et `@/db/schema` :

- `users`
- `config`
- `coursProgres`
- `equipes`
- `setlists`
- `setlistHistory`
- `setlistVersions`
- `annotations`
- `absences`
- `notifications`
- `notifPrefs`
- `pushSubscriptions`
- `onboarding`
- `surveyResponses`
- `reports`
- `songProposals`

Ils doivent être réaudités pour les contrôles de route, mais ne sont pas des domaines Firestore à migrer.

### 1.5 Source de vérité des tables déjà actives

Pour ces tables, l'application utilise déjà PostgreSQL via `@/db`/`@/db/schema`. La colonne « Écriture PG » indique si l'application écrit aujourd'hui dans la table. La colonne « Firestore encore » indique si le même objet est écrit ou lu dans Firestore.

| Table PG | Écriture PG aujourd'hui | Firestore encore | Source de vérité aujourd'hui | Décision de transition |
|---|---|---|---|---|
| `users` | Oui : `saveProfile`, `upsertProfile`, création/patch des profils | Oui : routes serveur lisent/écrivent encore `users/{uid}` pour rattachement, groupes, profils organisigramme, notifications | **Partagée** : PG pour le navigateur, Firestore pour les routes serveur | PG devient source de vérité ; Firestore devient miroir en sens unique PG -> Firestore |
| `equipes` | Oui : `/api_test/equipes` et `/api_test/equipes/[id]` | Lecture serveur Firestore dans `equipes/serveur.ts`, `cron/reminders` | PG pour le navigateur ; Firestore pour les lectures serveur legacy | PG source ; faire lire les routes serveur depuis PG |
| `setlists` | Oui : `/api_test/setlists`, corbeille, duplication | Écriture serveur Firestore dans `fetes/serveur.ts` | **Partagée** : PG pour le navigateur, Firestore pour les setlists de fête | Basculer les écritures de fête vers PG avant de figer |
| `setlist_history` | Oui : `/api_test/setlists/[id]/history` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `setlist_versions` | Oui : `/api_test/setlists/[id]/versions` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `notifications` | Oui : `recordNotification` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `notif_prefs` | Oui : `/api_test/users/[uid]/notif-prefs` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `push_subscriptions` | Oui : `/api_test/push-subscriptions` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `onboarding` | Oui : `/api_test/onboarding/[uid]` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `survey_responses` | Oui : `/api_test/survey` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `reports` | Oui : `/api/report`, `/api_test/reports` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `song_proposals` | Oui : `/api_test/song-proposals` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `annotations` | Oui : `/api_test/annotations` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `config` | Oui : `/api_test/config/registration` | `firestore.rules` lit `config/app` pour l'inscription | PG pour l'application ; Firestore pour les règles | Synchroniser `registrationOpen` vers Firestore pendant la transition |
| `cours_progres` | Oui : `/api_test/users/[uid]/cours-progres` | Aucun appel applicatif Firestore trouvé | PG | PG source |
| `absences` | Oui : `/api_test/absences` | Aucun appel applicatif Firestore trouvé | PG | PG source |

`firestore.rules` lit `users/{uid}` pour presque toutes les décisions de droits. Tant que les règles restent publiées, PostgreSQL ne peut pas remplacer Firestore pour les droits sans synchroniser `users` vers Firestore ou sans retirer les règles. La stratégie recommandée est :

- PostgreSQL source de vérité pour le navigateur ;
- synchronisation **à sens unique PG -> Firestore** pour que les règles puissent encore lire les droits ;
- migration progressive des routes serveur vers PostgreSQL ;
- suppression de la synchronisation seulement après que les règles ne lisent plus `users`.

### Étape 0 immédiate : users

Avant tout autre domaine :

- `src/app/api/equipes/rattachement/route.ts` via `recalculerRattachement` écrit `users/{uid}` dans Firestore ;
- `src/app/api/equipes/groupes/route.ts` via `changerGroupe` écrit `users/{uid}` dans Firestore ;
- `src/lib/equipes/serveur.ts` met à jour `users/{uid}` ;
- `src/lib/groupes/serveur.ts` met à jour `users/{uid}` et `groupes/{id}`.

Ces routes passent à PostgreSQL en premier. Elles ne doivent plus écrire `users/{uid}` dans Firestore.

Après cette étape :

- PG est la source de vérité ;
- une copie PG -> Firestore est faite pour que `firestore.rules` puisse lire les droits ;
- aucune copie Firestore -> PG n'est faite.

Copie PG -> Firestore :

- reprise automatique sur erreur, avec un nombre limité de tentatives ;
- journal des échecs ;
- job de réconciliation qui compare PG et Firestore sans afficher de valeur ;
- la copie est considérée réussie seulement après vérification du champ `uid` et des champs de droits.

#### Script de comparaison read-only users

Créer, avant toute modification de données, un script de lecture seule qui compare :

- les 74 `users` de l'export ;
- les lignes `gcc_import.users` de PostgreSQL.

Sortie sans valeur :

- utilisateurs présents dans les deux ;
- utilisateurs présents seulement dans l'export ;
- utilisateurs présents seulement dans PostgreSQL ;
- par champ : nombre de divergences ;
- champs comparés : `email`, `firstName`, `lastName`, `planningName`, `serviceRoles`, `annonces`, `notify`, `equipes`, `plannings`, `dansEquipes`, `referentDe`, `coordination`, `groupe`, `remplitParRole`, `publieParRole`, `notifieParRole`, `sousEquipes`, `referentSous`, `lieuxLouange`, `lieuxRegie`, `joue`, `responsabilites`, `createdAt`.

Aucun uid, e-mail, nom ou valeur de champ ne doit être affiché.

#### Import des tables déjà actives

- Mode par défaut : `insert-only` pour les tables déjà actives.
- `insert-only` utilise `ON CONFLICT DO NOTHING` et conserve les lignes existantes.
- Une ligne existante dont le contenu diffère est inscrite au rapport, sans écraser.
- Un mode explicite `--upsert` est réservé à une décision documentée.
- L'import doit être idempotent par défaut.

#### Rapport de différence export/base

Pour chaque table active, produire un rapport sans afficher de valeur :

- nombre de lignes exportées ;
- nombre de lignes déjà présentes en base ;
- nombre de lignes insérées ;
- nombre de lignes différentes ;
- `max(updatedAt)` export ;
- `max(updatedAt)` base ;
- nombre de lignes avec `updatedAt` absent.

Le rapport doit afficher uniquement des comptes, noms de colonnes et horodatages maxima. Aucun e-mail, nom, uid ou contenu de données.

#### Synchronisation `users` pendant la transition

- PG est la source de vérité pour les profils créés/modifiés par le navigateur.
- Toute écriture PG `users` doit mettre à jour un miroir `users/{uid}` Firestore pour les règles.
- Les anciennes écritures Firestore `users/{uid}` sont supprimées dans l'étape 0, pas recopiées vers PG.
- La synchronisation doit être vérifiée sur `uid`, `responsabilites`, `plannings`, `dansEquipes`, `referentDe`, `equipes`, `coordination`, `groupe`, `sousEquipes`, `referentSous`, `lieuxLouange`, `lieuxRegie`, `joue`.
- Tant qu'un double système existe, un job de réconciliation PG -> Firestore doit comparer les deux bases sans afficher de valeurs.

## 2. Sécurité : reproduction des règles Firestore

### 2.1 Principe commun

- Chaque route PostgreSQL vérifie le jeton Firebase via `getSession` / `verifyIdToken`.
- La route charge le profil PG avec `getUser`.
- Elle applique les mêmes conditions que `firestore.rules`.
- La route valide les champs autorisés, pas seulement le droit global.
- Une erreur d'authentification donne 401 ; un droit insuffisant donne 403.
- Une route publique ne doit pas devenir authentifiée par accident.

La route doit utiliser `src/lib/server/auth.ts` et `src/lib/server/access.ts`. Avant migration, `src/lib/server/access.ts` doit être aligné sur les règles actuelles :

- `isCoordination` doit suivre `responsabilites` (`orga`) et les règles actuelles.
- `canEditPlanning` / `faitDesPlannings` doivent suivre `gerePlanning` / `gereUnPlanning`.
- `canTenirGroupe` doit tenir compte du président/VP (`referentDe` `comite:<g>`), pas seulement les admins.
- `estDeLEquipe` doit reproduire Louange élargi (`serviceRoles`, `groupe`) quand la règle l'exige.

### 2.2 Table des contrôles par collection navigateur

| Collection | Règle Firestore actuelle | Route PostgreSQL de remplacement | Vérification exacte |
|---|---|---|---|
| `users` | lecture connectée ; création soi-même avec droits vides ou admin ; update/delete admin | `/api/data/users` et `/api/data/users/[uid]` | token, admin, uid, email, inscription ouverte, champs droits vides |
| `coursProgres` | lecture soi-même/admin ; écriture soi-même | `/api/data/users/[uid]/cours-progres` | token, `uid == me.uid` ou admin |
| `equipes` | lecture connectée ; create/update/delete équipier ou référent | `/api/data/equipes` et `/api/data/equipes/[id]` | token, `equipes`, `dansEquipes`, `referentDe`, version |
| `groupes` | lecture connectée ; create admin ; update président/VP avec plafond | `/api/data/groupes/[id]` | token, admin ou `comite:<g>`, plafond VP 1-9, champs président/VP immuables hors admin |
| `equipes/{e}/taches` | membres lisent ; référents créent/modifient/suppriment | `/api/data/equipes/[e]/taches/[id]` | token, membre/référent, `equipe`, auteur |
| `equipes/{e}/taches/{id}/fois` | membres lisent ; référents ou responsable cochent | `/api/data/equipes/[e]/taches/[id]/fois/[date]` | token, membre/référent/responsable, état |
| `programmes` | lecture connectée ; create/update/delete coordination | `/api/data/programmes/[id]` | token, admin/`orga`, champs serveur |
| `programmes/{id}/creneaux` | lecture connectée ; create auteur + saison/réservation ; update/delete auteur ou coordination | `/api/data/programmes/[id]/creneaux/[cid]` | token, auteur, coordination, gestionnaire planning, saison, `qui` |
| `reservations` | lecture connectée ; create auteur + validation ; update auteur/coordination ; delete auteur/coordination | `/api/data/reservations/[id]` | token, auteur, coordination, validation complète, champs immuables |
| `evenements` | public si `pour=eglise`, sinon connecté ; create organisateur + droit public ; update organisateur/coordination ; compte rendu réunion | `/api/data/evenements/[id]` | token, `pour`, organisateur, coordination, salle, compteur immuable |
| `evenements/{id}/inscriptions` | lecture connectée ; écriture serveur uniquement | `/api/data/evenements/[id]/inscriptions` | route serveur, token pour l'appelant, transaction et compteur |
| `evenements/{id}/sujets` | lecture selon réunion ; create auteur ; update organisateur ou reprise ; delete auteur/organisateur | `/api/data/evenements/[id]/sujets/[sid]` | token, réunion, auteur, organisateur, champs affectés |
| `setlists` | lecture connectée ; create owner + catégorie autorisée ; update/delete règles complexes | `/api/data/setlists` existantes | reprendre `canCreateSetlistIn`, `canEditSetlist`, catégorie, visibilité, équipe, corbeille |
| `setlists/{id}/history` | lecture connectée ; create/update auteur + droit setlist | `/api/data/setlists/[id]/history` | token, auteur, droit setlist |
| `setlists/{id}/versions` | lecture connectée ; create/update/delete propriétaire | `/api/data/setlists/[id]/versions` | token, `uid == me.uid`, auteur |
| `harmonie/{slug}/rejets` | lecture connectée ; create auteur ; update auteur ; delete auteur/admin | `/api/data/harmonie/[slug]/rejets/[id]` | token, uid auteur, admin |
| `harmonie/{slug}/idees` | lecture connectée ; create auteur ; update auteur ; delete auteur/admin | `/api/data/harmonie/[slug]/idees/[id]` | token, uid auteur, admin |
| `annotations` | lecture/écriture si préfixe id == uid | `/api/data/annotations/[setlist]/[page]` | token, préfixe `uid__` |
| `partitions` | lecture propriétaire/sharedWith ; écriture propriétaire ; choix sans sharedWith | `/api/data/partitions/[id]` | token, préfixe uid, `ownerUid`, `sharedWith` |
| `pushSubscriptions` | lecture/écriture propriétaire | `/api/data/push-subscriptions` | token, préfixe uid |
| `notifLog` | aucune règle client | route serveur uniquement | jamais exposée au navigateur |
| `notifications` | lecture connectée ; écriture serveur | `/api/data/notifications` | token, ciblage recipients/everyone |
| `usage` | lecture admin ; create/update connecté ; delete interdit | `/api/data/usage/[month]` | token, admin pour lecture, mois `AAAA-MM` pour écriture |
| `notifPrefs` | lecture connectée ; écriture soi-même | `/api/data/users/[uid]/notif-prefs` | token, uid |
| `onboarding` | lecture/écriture soi-même | `/api/data/onboarding/[uid]` | token, uid |
| `backOffice` | lecture/écriture soi-même | `/api/data/back-office/[uid]` | token, uid |
| `config/app` | lecture publique ; écriture admin | `/api/data/config/registration` | public en lecture, admin en écriture |
| `planningReleases` | lecture publique ; écriture serveur | `/api/data/planning-releases/[id]` | public en lecture, serveur en écriture |
| `plannings/{key}/dimanches` | lecture publique ; écriture gestionnaire | `/api/data/plannings/[key]/dimanches/[date]` | public lecture, gestionnaire planning |
| `plannings/{key}/history` | lecture connectée ; create/update gestionnaire, auteur propre | `/api/data/plannings/[key]/history/[id]` | token, gestionnaire, auteur |
| `petitDej` | lecture publique ; create/update/delete règles détaillées | `/api/data/petit-dej/[id]` | token, auteur, planning Table, champs immuables |
| `songProposals` | lecture admin ; create connecté pending ; update/delete admin | `/api/data/song-proposals` | token, admin, auteur, status pending |
| `reports` | lecture/update/delete admin ; create serveur | `/api/data/reports` | admin pour lecture/modification ; route serveur pour create |
| `surveyResponses` | lecture soi-même/admin ; create/update soi-même ; delete admin | `/api/data/survey/[uid]` | token, uid, admin |

### 2.3 Cas non reproduits à l'identique

- `firestore.rules` lit directement des documents Firestore pour certaines validations. PostgreSQL doit faire les mêmes lectures avec `SELECT`.
- `firestore.rules` vérifie les champs d'un document résultant. La route doit charger l'ancien état puis valider le nouvel état.
- `firestore.rules` utilise `diff().affectedKeys()` et des règles de champs. La route doit avoir une liste blanche explicite.
- Les règles de setlists sont complexes ; elles doivent être déplacées dans un helper serveur unique, testé.
- `isCoordination` et `canEditPlanning` sont actuellement différents dans `src/lib/server/access.ts`. Ils doivent être corrigés avant la migration.
- `notifications` applique le ciblage côté client dans l'ancien modèle. La nouvelle route doit choisir : filtrage serveur recommandé, ou reproduction exacte du filtrage client. Le filtrage serveur est plus sûr.

### 2.4 Préfixe `api_test`

- `api_test` est un préfixe de test et ne doit pas rester dans une application de production.
- Avant production :
  - renommer les routes vers `/api/data/...` ;
  - mettre à jour tous les clients `fetchPostgresApi` ;
  - supprimer `src/app/api_test` ;
  - garder un seul namespace de route, sans doublon `/api_test`.
- Décision : `/api/data/...` est le namespace final.

### 2.5 Routes publiques, cache, débit et pool PostgreSQL

Routes publiques concernées :

- planning : `planningReleases`, `plannings/{key}/dimanches`
- petit-déjeuner : lecture `petitDej`
- événements : lecture des événements `pour=eglise`
- config : `registrationOpen`

Avant migration, vérifier les en-têtes de cache :

- ajouter `Cache-Control: public, s-maxage=<ttl>, stale-while-revalidate=<ttl>` pour les lectures publiques ;
- ne pas cacher les réponses dépendantes d'un token ;
- utiliser `Vary: Authorization` si une réponse varie selon l'utilisateur ;
- limiter le débit des écritures publiques/authentifiées (`usage`, inscription sans compte, petit-déjeuner).

Configuration actuelle `src/db/index.ts` :

- `new Pool({ connectionString: process.env.DATABASE_URL })`
- aucune valeur `max`, `idleTimeoutMillis`, `connectionTimeoutMillis` ;
- aucun adaptateur serverless/pgBouncer.

Risques :

- épuisement des connexions sur Vercel/serverless ;
- connexions ouvertes trop longtemps ;
- absence de délai de connexion ;
- mauvais comportement avec un pooler transactionnel.

Décision avant production :

- définir une taille de pool adaptée à la plateforme ;
- définir `idleTimeoutMillis` et `connectionTimeoutMillis` ;
- utiliser un pooler PostgreSQL si l'hébergement est serverless ;
- tester les routes publiques avec charge, cache et limitation de débit.

## 3. Ordre de migration domaine par domaine

L'ordre proposé est validé sous réserve des dépendances.

### 3.1 Petit-déjeuner

- Fichiers : `src/lib/firebase/petitDej.ts`, `src/lib/petitdej/lignes.ts`, routes planning/cron.
- Routes : `/api/data/petit-dej`, `/api/data/petit-dej/[id]`.
- Tests : lecture publique, create self, create pour quelqu'un avec planning Table, update/delete, uid vide.
- Succès : 20 lignes importées, 0 anomalie, règles identiques.

### 3.2 Groupes

- Fichiers : `src/lib/firebase/groupes.ts`, `src/lib/groupes/serveur.ts`, `src/app/api/equipes/groupes/route.ts`.
- Routes : `/api/data/groupes/[id]`, réutiliser `/api/data/equipes/groupes`.
- Tests : lecture connectée, admin create, président/VP update, plafond VP, delete interdit.
- Succès : 3 groupes, 0 FK orpheline.

### 3.3 Réservations

- Fichiers : `src/lib/firebase/reservations.ts`, routes salles.
- Routes : `/api/data/reservations`, `/api/data/reservations/[id]`.
- Tests : validation, auteur, coordination, fête, personnes, conflit de salle.
- Succès : 10 lignes, 0 anomalie.

### 3.4 Programmes + créneaux

- Fichiers : `src/lib/firebase/programmes.ts`, `src/lib/fetes/serveur.ts`, routes fêtes.
- Routes : `/api/data/programmes`, `/api/data/programmes/[id]`, `/api/data/programmes/[id]/creneaux/[cid]`.
- Tests : coordination, gestionnaire planning, auteur créneau, saison ouverte, fermeture.
- Succès : 2 programmes, 12 créneaux.

### 3.5 Évènements + inscriptions + sujets

- Fichiers : `src/lib/firebase/evenements.ts`, `src/lib/firebase/sujets.ts`, `src/lib/evenements/serveur.ts`.
- Routes : `/api/data/evenements`, `/api/data/evenements/[id]`, `/api/data/evenements/[id]/inscriptions`, `/api/data/evenements/[id]/sujets`.
- Tests : public `pour=eglise`, autorisations, inscriptions, compteur, sujets, reprise.
- Succès : 2 événements, 2 inscriptions importées, 4 parents absents rejetés.

### 3.6 Planning

- Fichiers : `src/lib/firebase/planningGrille.ts`, `src/lib/firebase/planningHistorique.ts`, `src/lib/planning/grille.ts`, `src/lib/planning/releases.ts`.
- Routes : `/api/data/planning-releases`, `/api/data/plannings/[key]/dimanches`, `/api/data/plannings/[key]/history`.
- Tests : lecture publique, gestionnaire planning, historique auteur, publication.
- Succès : 5 stubs, 58 dimanches, 18 historiques.

### 3.7 Partitions

- Fichiers : `src/lib/firebase/partitions.ts`.
- Routes : `/api/data/partitions/[id]`, `/api/data/partition-choices/[uid]`.
- Tests : owner, sharedWith, choix sans sharedWith, dérivation uid `__choix`.
- Succès : 21 partitions, 5 choix.

### 3.8 Usage

- Fichiers : `src/lib/usage.ts`, `src/lib/usageLecture.ts`.
- Routes : `/api/data/usage/[month]`.
- Tests : écriture concurrente, compteurs par appareil, lecture admin, clé inconnue, incrément borné.
- Succès : aucun compteur perdu.

### 3.9 notifLog + reserver.ts + notifications

- Fichiers : `src/lib/push/reserver.ts`, `src/app/api/push/notify-setlist/route.ts`, `src/lib/push/notifications.ts`, toutes les routes appelant `reserverEnvoi*`.
- Routes : aucune route HTTP `/api/notif-log` ; le serveur appelle Drizzle directement.
- Tests : anti-spam, jeton, reprise, notifications ciblées, concurrence.
- Succès : 2430 logs importés, 1312 notifications, aucune double notification.
- Le chantier `push/reserver.ts` est fusionné ici et n'a plus une étape séparée.
- Le serveur doit appeler Drizzle directement pour `notifLog`, sans passer par une route HTTP navigateur.
- Bascule de `notifLog` entre deux passages du cron : import delta juste avant le premier passage, puis gel des écritures Firestore.
- Un passage du cron ne doit jamais voir un mélange de bases pour une même clé.

### 3.10 Harmonie

- Fichiers : `src/lib/firebase/harmonie.ts`.
- Routes : `/api/data/harmonie/[slug]/rejets`, `/api/data/harmonie/[slug]/idees`.
- Tests : propriétaire, admin delete, update auteur.
- Succès : 1 rejet importé, idées nouvelles.

## 4. Procédure de bascule d'un domaine

### 4.1 Gel réel des écritures

- Déployer `firestore.rules` avec `allow write: if false` sur toutes les collections du domaine.
- Cette règle est aussi le mécanisme de « Firestore en lecture seule » après la bascule : la conserver pendant la fenêtre de retour arrière.
- Versionner `firestore.rules` à chaque gel.
- Garder le fichier de la version précédente pour revenir par redéploiement.
- Répéter le gel sur un projet Firebase de test avant le projet de production.
- Faire la bascule hors dimanche et hors horaire du cron.
- L'Admin SDK ignore `firestore.rules`. Le gel n'est donc complet que si les écritures serveur sont basculées dans le même déploiement ou protégées par un drapeau.
- Écritures serveur à basculer/protéger :
  - `src/app/api/cron/reminders/route.ts`
  - `src/app/api/equipes/groupes/route.ts`
  - `src/app/api/equipes/rattachement/route.ts`
  - `src/app/api/evenements/inscription/route.ts`
  - `src/app/api/evenements/desinscription/route.ts`
  - `src/app/api/fetes/musiques/route.ts`
  - `src/app/api/fetes/saisir/route.ts`
  - `src/app/api/planning/changements/route.ts`
  - `src/app/api/planning/release/route.ts`
  - `src/app/api/push/notify-setlist/route.ts`
  - `src/app/api/taches/assigne/route.ts`
  - `src/app/api/taches/fait/route.ts`
  - `src/lib/fetes/serveur.ts`
  - `src/lib/evenements/serveur.ts`
  - `src/lib/equipes/serveur.ts`
  - `src/lib/groupes/serveur.ts`
  - `src/lib/push/reserver.ts`
- Un drapeau serveur doit empêcher tout accès Firestore non migré pendant le gel.
- Attendre la fin des requêtes en cours.
- PWA : les anciens bundles peuvent continuer à appeler Firestore depuis le cache. Changer la version de `public/sw.js` (`CACHE`) pour forcer la mise à jour du service worker et des bundles.

### 4.2 Export ciblé

Avant tout export, prendre une vraie sauvegarde Firestore :

```powershell
gcloud firestore export gs://<bucket>/<date> --project=<project> --database='(default)'
```

Conditions :

- facturation activée sur le projet ;
- bucket Cloud Storage créé dans la même région ou compatible ;
- droits `datastore.importExportAdmin` et accès Storage ;
- journaliser l'URI de l'export et l'ID de l'opération ;
- vérifier l'opération jusqu'à `DONE`.

Cette sauvegarde est la seule base de restauration réelle. Le NDJSON est un export de travail, pas une sauvegarde de restauration.

Exemples :

```powershell
npx tsx scripts/migration/export.ts --collections petitDej --format ndjson --key <chemin-cle-firebase> --out scripts/migration/export
npx tsx scripts/migration/export.ts --collections evenements --groups inscriptions --format ndjson --key <chemin-cle-firebase> --out scripts/migration/export
npx tsx scripts/migration/export.ts --collections plannings --groups dimanches,history --format ndjson --key <chemin-cle-firebase> --out scripts/migration/export
```

Pour un domaine lié, exporter toutes les racines et sous-collections dans la même fenêtre.

Étape 0 bis : tester une restauration réelle sur un projet Firebase de test avant la première bascule.

### 4.3 Import idempotent

Avant chaque import PostgreSQL :

```powershell
pg_dump --format=custom --schema=gcc_import --file=<date>-gcc_import.dump <DATABASE_URL>
```

Le fichier est une sauvegarde PostgreSQL avant import. En cas d'échec, restaurer :

```powershell
pg_restore --clean --if-exists --dbname=<DATABASE_URL> <date>-gcc_import.dump
```

```powershell
Set-Location scripts\migration
npx tsx --env-file=../../.env.local import.ts --only petitDej
```

Pour plusieurs sources :

```powershell
npx tsx --env-file=../../.env.local import.ts --only evenements,inscriptions,sujets
```

L'import doit être relancé sans doublons. Tout rejet autre que `parent absent` doit arrêter la bascule.

Procédure de restauration réelle :

- Firestore : `gcloud firestore import gs://<bucket>/<date> --project=<project> --database='(default)'`, sur une base de test puis sur la base cible après validation.
- PostgreSQL : `pg_restore --clean --if-exists`.
- Tester les deux restaurations une fois sur un projet/test de base jetable.

### 4.4 Vérification

- Exécuter `scripts/migration/verify.sql`.
- Comparer les comptes au `manifest.json`.
- Vérifier les FK enfant -> parent.
- Vérifier les doublons composites.
- Vérifier les références texte orphelines.
- Vérifier les rejets attendus.

### 4.5 Déploiement

- Déployer le code PostgreSQL du domaine.
- Garder Firestore en lecture seule.
- Surveiller erreurs, rejets et comptes.
- Ne pas supprimer les données Firestore pendant la période de retour arrière.

### 4.6 Retour arrière

- Toute écriture PostgreSQL faite après la bascule est **perdue pour un retour Firestore** : il n'existe aucune synchronisation inverse automatique.
- Avant chaque bascule, sauvegarder Firestore pour le domaine.
- Définir une fenêtre d'observation, par exemple 24 h minimum, sans retour arrière après la première écriture PostgreSQL critique.
- Pendant cette fenêtre :
  - conserver Firestore en lecture seule ;
  - enregistrer les écritures PostgreSQL dans les journaux ;
  - vérifier les comptes et les erreurs.
- Pour revenir :
  - réactiver Firestore en écriture ;
  - désactiver PostgreSQL pour le domaine ;
  - restaurer la sauvegarde Firestore ;
  - réconcilier manuellement les écritures PostgreSQL, si elles sont disponibles.
- Une réconciliation automatique n'est pas garantie ; elle doit être décidée domaine par domaine.
- Ajouter une table `migration_state` :
  - `domain` text PRIMARY KEY
  - `status` text
  - `migrated_at` dateText
  - `rules_version` text
- Ajouter à `import.ts` un garde-fou : refuser de réimporter un domaine marqué `migré`.
- Le marqueur doit être vérifié avant tout `--only`, avec une option explicite de réimport délibéré.

### 4.7 Domaines liés

Les domaines liés doivent basculer ensemble :

- `setlists` + `setlist_history` + `setlist_versions`
- `evenements` + `evenements/inscriptions` + `evenements/sujets`
- `programmes` + `programmes/creneaux`
- `plannings` + `dimanches` + `history`
- `equipes` + `taches` + `fois`
- `harmonie` + `rejets` + `idees`
- `reservations` + `programmes` via `fete`
- `reservations` + `evenements` via la salle
- `petitDej` + `planning` Table (lien sur le droit, pas sur une donnée `plannings`)
- `users` + tous les domaines qui lisent les droits

Une bascule séparée créerait des références d'une base à l'autre.

#### Dépendances relevées dans `firestore.rules`

Chaque `get()` / `exists()` ci-dessous impose une lecture du document associé dans la même base :

- `users/{uid}` : `profile()` / `hasProfile()` ; toute règle de droits dépend de `users`.
- `config/app` : `registrationOpen` lors de la création d'un profil.
- `equipes/{equipe}/taches/{id}` : lecture de `responsableUid` pour autoriser une fois.
- `programmes/{id}` : lecture de `ouvert`, `fermees`, `quiAutorises` pour `reservable`.
- `evenements/{id}` : lecture de la réunion pour `estDeLaReunion` et les sujets.
- `setlists/{id}` : lecture de la setlist pour l'historique.

Dépendances applicatives supplémentaires, sans `get()` Firestore mais nécessaires à la cohérence :

- `reservations.fete` -> `programmes.id`
- `reservations.salle` -> `evenements.salle` (même salle, conflit et calendrier)
- `petitDej` -> planning Table : le lien porte sur le droit de remplir la grille Table, pas sur une ligne de `plannings`.
  Le code lit `canGererPetitDej` -> `canEditPlanning(..., "table")`.
  En mode actuel `BACK_OFFICE`, `canEditPlanning` passe par `org.colonnesRemplies(profile, "table")` ; en ancien mode, il lit `profile.plannings` / `remplitParRole`.
  Les règles actuelles utilisent `gerePlanning('table')` et donc `users.responsabilites`.
- `users` -> tous les domaines qui prennent des décisions de droit

Pour ces domaines, la bascule doit être atomique par groupe ou les routes doivent lire explicitement la base de chaque domaine à chaque étape.

### 4.8 Lectures multi-domaines pendant la transition

| Processus | Étape | Source des lectures |
|---|---|---|
| `cron/reminders` | Avant migration | Firestore pour toutes les collections |
| `cron/reminders` | Pendant migration | PostgreSQL pour les domaines migrés, Firestore pour les domaines non migrés |
| `cron/reminders` | Après migration | PostgreSQL pour tous les domaines ; `notifLog` via Drizzle |
| `fetes/*` | Avant migration | Firestore pour users, groupes, programmes, setlists |
| `fetes/*` | Pendant migration | PG pour users/setlists migrés, Firestore pour programmes/groupes non migrés |
| `fetes/*` | Après migration | PG pour tous les domaines |
| `planning/*` | Avant migration | Firestore pour users, planningReleases, dimanches |
| `planning/*` | Pendant migration | PG pour les domaines migrés, Firestore pour les domaines encore gelés |
| `planning/*` | Après migration | PG pour tous les domaines |

## 5. Tables manquantes

La vérification de `src/db/schema` confirme que les tables suivantes n'existent pas.

### 5.1 `evenement_sujets`

- `evenement_id` text NOT NULL, FK -> `evenements.id`
- `id` text NOT NULL
- `texte` text
- `auteur_uid` text
- `auteur_nom` text
- `cree_le` dateText
- `ordre` numberText
- `traite` booleanText
- `repris_dans` text
- `reprise_de` jsonText<unknown>
- PK `(evenement_id, id)`

### 5.2 `equipe_taches`

- `equipe_id` text NOT NULL, FK -> `equipes.id`
- `id` text NOT NULL
- `titre` text
- `responsable_uid` text
- `responsable_nom` text
- `echeance` text
- `repetition` jsonText<unknown>
- `lien` text
- `note` text
- `prevenir` jsonText<unknown>
- `evenement` jsonText<unknown>
- `auteur_uid` text
- `created_at` dateText
- `updated_at` dateText
- PK `(equipe_id, id)`

### 5.3 `equipe_tache_fois`

- `equipe_id` text NOT NULL
- `tache_id` text NOT NULL
- `date` text NOT NULL
- `par_uid` text
- `par_nom` text
- `le` dateText
- `etat` text
- `debut_le` text (source vide possible)
- FK `(equipe_id, tache_id)` -> `equipe_taches(equipe_id, id)`
- PK `(equipe_id, tache_id, date)`

### 5.4 `harmonie_idees`

- `harmonie_id` text NOT NULL, FK -> `harmonie.id`
- `id` text NOT NULL
- `uid` text
- `auteur` text
- `instrument` text
- `texte` text
- `avant` text
- `apres` text
- `fiche_id` text
- `passage` text
- `passage_nom` text
- `cree_le` dateText
- `modifie_le` dateText
- PK `(harmonie_id, id)`

Ces quatre collections n'ont aucune donnée de production à importer. Elles doivent être ajoutées au schéma et à la migration, mais pas au script d'import.

### 5.5 Parents « espaces de noms »

Toute première écriture d'un nouveau slug doit créer le parent avant l'enfant :

```sql
INSERT INTO gcc_import.harmonie (id) VALUES (?) ON CONFLICT DO NOTHING
INSERT INTO gcc_import.plannings (id) VALUES (?) ON CONFLICT DO NOTHING
```

Appliquer cette règle aux écritures :

- `harmonie_rejets`
- `harmonie_idees`
- `planning_dimanches`
- `planning_history`

Sans cette insertion préalable, la première écriture d'un nouveau slug viole la clé étrangère.

## 6. Usage : compteurs réels et table normalisée

`src/lib/usage.ts` envoie deux types de compteurs :

- `n` : nombre d'occurrences de la clé ;
- `j` : nombre de jours-appareils distincts pour la clé ;
- `d.<appareil>` : nombre de jours-appareils pour `telephone`, `tablette` ou `ordinateur`.

`_actif` est un compteur spécial : il envoie `j` et `d.<appareil>`, jamais `n`.

Les autres clés de `CLES_USAGE` envoient `n`, puis `j` et `d.<appareil>` lors du premier envoi de la clé pour ce jour/appareil.

### Option A — UPDATE atomique sur `usage.data`

- Conserve `gcc_import.usage.data` jsonText.
- Utilise une transaction SQL atomique avec `data::jsonb`, `jsonb_set`, `coalesce`.
- Évite la perte d'écriture sur la même clé.
- Plus simple pour une migration immédiate.
- Inconvénients :
  - requêtes SQL complexes ;
  - clés dynamiques difficiles à sécuriser ;
  - filtres et agrégations difficiles ;
  - un seul document mois ;
  - risque de type JSON incorrect.

### Option B — table normalisée `usage_counts`

Colonnes proposées :

- `month` text NOT NULL
- `key` text NOT NULL
- `metric` text NOT NULL
- `value` integer NOT NULL
- PK `(month, key, metric)`

Les métriques sont fermées :

- `n`
- `j`
- `telephone`
- `tablette`
- `ordinateur`

Chaque envoi utilise un `INSERT ... ON CONFLICT DO UPDATE` atomique :

```sql
INSERT INTO usage_counts (month, key, metric, value)
VALUES (...)
ON CONFLICT (month, key, metric)
DO UPDATE SET value = usage_counts.value + EXCLUDED.value
```

`integer` est justifié ici : les compteurs sont des incréments SQL atomiques, pas des JSON.

Recommandation : **option B**.

Validation serveur obligatoire :

- liste blanche de `key` : uniquement `CLES_USAGE`, plus `_actif` ;
- appareils dynamiques : uniquement `telephone`, `tablette`, `ordinateur` ;
- `metric` : uniquement `n`, `j`, `telephone`, `tablette`, `ordinateur` ;
- incréments bornés : entier positif, plafond défini par requête ;
- mois : format `AAAA-MM`;
- l'écriture est ouverte à tout utilisateur connecté, mais aucun champ libre n'est accepté.

### 6.1 Migration des données Usage

- Lire `gcc_import.usage.data`.
- Déplier chaque clé dynamique en lignes `(month, key, metric, value)`.
- Vérifier les totaux `n`, `j`, `telephone`, `tablette`, `ordinateur`.
- Conserver `usage.data` pendant la période de retour arrière.

## 7. notifLog et notify-setlist

### 7.1 Type de `lastSentAt`

- `lastSentAt` est traité comme un nombre de millisecondes depuis 1970.
- La colonne PG est `numberText`.
- Toute valeur doit être finie et dans la plage 2015-2035.
- Les valeurs hors plage sont rejetées avec `horodatage invalide`.

### 7.2 `recipientsCount`

`notify-setlist` doit lire :

- `notifLog.recipientsCount`
- jamais `notifLog.recipients`

`recipients` reste le champ JSON destiné aux futures listes d'uid.

### 7.3 Endroits à modifier

- `src/db/schema/notifLog.ts`
- `src/app/api/push/notify-setlist/route.ts`
- `src/lib/push/reserver.ts`
- `src/app/api/cron/reminders/route.ts`
- toutes les routes qui utilisent `reserverEnvoi*`

### 7.4 Colonne `jeton`

`prendreVerrou` écrit un champ `jeton` dans Firestore. `gcc_import.notif_log` ne possède pas encore cette colonne.

Avant migration :

- ajouter `jeton text` au schéma ;
- générer la migration ;
- valider les écritures de verrou.

## 8. push/reserver.ts : garanties actuelles

### 8.1 Garanties Firestore

- Une clé `notifLog/{id}` est réservée avant l'envoi.
- `create()` garantit qu'un seul appel crée la ligne.
- Si la ligne existe :
  - un jeton identique signifie que la réservation appartient à cet appel ;
  - sinon, une réservation plus vieille que `delaiMs` peut être reprise ;
  - une réservation récente reste bloquée.
- `rendreEnvoi` supprime uniquement si `jetonCreation` correspond.
- `marquerEnvoye` pose `envoyeLe` uniquement si `jetonCreation` correspond.
- `prendreVerrou` utilise le champ `jeton` pour les verrouillages.
- `reserverPourUidsJetons` réserve plusieurs uid en parallèle et rend les réservations déjà prises si une erreur survient.

### 8.2 Reproduction PostgreSQL

Table `notif_log` :

- PK `id`
- `jeton_creation` text
- `jeton` text
- `at` numberText
- `envoye_le` numberText
- autres champs de métadonnées

Transaction recommandée :

1. `INSERT ... ON CONFLICT DO NOTHING`.
2. Le transaction doit **COMMIT avant l'envoi de la notification**.
   - Aucun envoi ne doit avoir lieu dans une transaction PostgreSQL ouverte.
   - La réservation est donc visible par les autres passages du cron avant toute notification.
3. Si aucune ligne insérée :
   - `SELECT ... FROM notif_log WHERE id = ? FOR UPDATE`.
   - si aucune ligne est trouvée, refaire une boucle `INSERT ... ON CONFLICT DO NOTHING`, puis refaire le SELECT.
   - vérifier `jeton_creation` / `jeton`.
   - vérifier `envoye_le`.
   - comparer en code `at + delaiMs` avec `Date.now()`, les colonnes étant `numberText`.
   - si reprise, `UPDATE` la ligne avec le nouveau jeton.
4. Si la ligne est insérée :
   - retourner le jeton.
5. `rendreEnvoi` :
   - `DELETE WHERE id = ? AND jeton_creation = ?`.
6. `marquerEnvoye` :
   - `UPDATE ... SET envoye_le = ? WHERE id = ? AND jeton_creation = ?`.

Après plusieurs réservations, une erreur doit rendre les réservations prises par `DELETE ... WHERE id = ? AND jeton_creation = ?`, explicitement filtré sur le jeton. Ce rendu doit être fait hors de toute transaction d'envoi. Aucun rollback de transaction d'envoi ne doit être utilisé comme mécanisme de rendu.

Niveau d'isolation :

- `READ COMMITTED` + `SELECT FOR UPDATE` est le défaut.
- `SERIALIZABLE` est utilisé uniquement si les tests montrent un besoin, avec reprise sur l'erreur PostgreSQL `40001`.

La contrainte d'unicité `id` doit rester la clé de verrou.

### 8.3 Tests de concurrence

- Deux appels simultanés sur la même clé : un seul gagne.
- Deux appels avec deux jetons : la ligne ancienne n'est pas reprise avant le délai.
- Reprise après délai : un seul appel reprend.
- `rendreEnvoi` ne supprime pas une ligne reprise par un autre jeton.
- `marquerEnvoye` ne modifie pas une ligne reprise.
- Une erreur après plusieurs réservations rend toutes les réservations déjà prises.
- `prendreVerrou` / `rendreVerrou` avec jeton différent.
- Crash entre création de la réservation et envoi : la reprise fonctionne.
- Requête concurrente sur `envoye_le`.

## 9. Risques et points ouverts

### 9.1 Risques connus

- Les règles Firestore sont plus strictes que les helpers serveur actuels.
- `src/lib/server/access.ts` ne reflète pas toutes les règles actuelles.
- Les routes `/api_test` sont encore le chemin client.
- Les données liées doivent basculer ensemble.
- `notifLog` contient une logique de verrou non triviale.
- `usage` peut perdre des compteurs si une mise à jour JSON non atomique est utilisée.
- `taches`, `sujets`, `harmonie/idees` n'ont pas de table PG.
- Certaines règles utilisent des `get()` de documents associés ; PostgreSQL devra reproduire ces lectures.

### 9.2 Recommandations

- Ajouter une suite de tests serveur pour chaque règle avant toute migration.
- Centraliser les prédicats d'accès PostgreSQL dans `src/lib/server/access.ts`.
- Utiliser `/api/data/...` comme namespace final.
- Conserver Firestore en lecture seule pendant une période de retour arrière.
- Migrer les domaines simples avant les domaines transactionnels.
- Migrer `push/reserver.ts` en dernier.

### 9.3 Audit immédiat des helpers PostgreSQL

Le code actuel de `src/lib/server/access.ts` doit être corrigé avant toute nouvelle migration.

| Helper | Routes appelantes aujourd'hui | Comparaison avec `firestore.rules` | Écart | Sens | Risque |
|---|---|---|---|---|---|
| `isCoordination` | `/api_test/notifications/envois-manuels` ; usages internes `estDeLaReunion`, `peutGererEvenement`, setlists | Règles actuelles : admin ou `responsabilites` contient `orga` | `coordination`, `referentDe` louange/edd, `dansEquipes` orga sont aussi acceptés | Trop permissif | Ouvre programmes, réservations, événements |
| `canEditPlanning` | Aucun appel direct de route trouvé ; utilisé par `canGererPetitDej` | Règles : admin ou responsabilité `planning:<x>` | Lit l'ancien champ `plannings` | Trop permissif pour les anciennes valeurs, trop strict pour les responsabilités nouvelles | Mauvais accès aux grilles |
| `faitDesPlannings` | `/api_test/absences`, `/api_test/absences/[uid]/[id]` | Règles : admin ou au moins une responsabilité planning | Lit `plannings.length` | Même divergence que `canEditPlanning` | Absences ou planification accordées/refusées à tort |
| `canTenirGroupe` | Aucun appel direct trouvé dans `src` | Règles : admin ou `referentDe` contient `comite:<g>` | Retourne vrai seulement pour admin | Trop strict | Président/VP bloqués |
| `estDeLEquipe` | Aucun appel direct trouvé dans `src` | Règles : membre `dansEquipes`, Louange élargi via `serviceRoles` ou `groupe` | Inclut `referentDe` pour toute équipe, mais ne reproduit pas Louange élargi | Trop permissif sur les référents ; trop strict sur Louange | Accès équipes incorrect |

Les corrections doivent être faites avant de migrer les domaines qui utilisent ces helpers.

| Action | Règle Firestore | Comportement du code | Question à trancher |
|---|---|---|---|
| `isCoordination` | admin ou `responsabilites` contient `orga` | ancien `coordination`, référent Louange/EDD, orga | Règles ou code fait foi ? |
| `canEditPlanning` / `faitDesPlannings` | responsabilités `planning:<x>` | anciens `plannings` / `remplitParRole` | Garder l'ancien mode ou passer à `responsabilites` ? |
| `canTenirGroupe` | admin ou `referentDe` contient `comite:<g>` | admin seulement | Autoriser président/VP comme les règles ? |
| `estDeLEquipe` | `dansEquipes`, Louange élargi | `dansEquipes` + `referentDe`, sans Louange élargi | Garder `referentDe` ou reproduire Louange élargi ? |

### 9.4 Appelants de `lireRequete`

`src/lib/firebase/setlists.ts` expose `lireRequete`, utilisé par :

- `src/lib/firebase/harmonie.ts` : collections `rejets`, `idees`
- `src/lib/firebase/evenements.ts` : `evenements`, `inscriptions`
- `src/lib/firebase/programmes.ts` : `programmes`
- `src/lib/firebase/reservations.ts` : `reservations`
- `src/lib/firebase/taches.ts` : `taches`

`src/lib/server/donnees/requete.ts` est une autre fonction `lireRequete` pour les requêtes serveur internes, sans lien avec Firestore.

### 9.5 Points à valider

- Nom final du namespace API.
- Niveau d'isolation PostgreSQL choisi pour `notifLog`.
- Option Usage : table normalisée recommandée, à valider.
- Date de maintenance pour chaque domaine.
- Durée de conservation de Firestore en lecture seule.
- Politique de réconciliation des écritures faites pendant la bascule.

## 10. Matrice de tests

Pour chaque route migrée, tester la matrice suivante :

| Rôle | Lecture | Création | Modification | Suppression |
|---|---|---|---|---|
| Anonyme | public seulement | refus | refus | refus |
| Utilisateur connecté | selon règle | selon propriétaire/champ | selon propriétaire/champ | selon propriétaire/champ |
| Référent | selon équipe/groupe | selon règle | selon règle | selon règle |
| Coordination | selon droit `orga` | selon règle | selon règle | selon règle |
| Admin | accès admin | accès admin | accès admin | accès admin |

Cas à reprendre depuis `firestore.rules` :

- propriétaire ou auteur ;
- champ immuable ;
- liste blanche de champs ;
- `diff().affectedKeys()` ;
- `get()`/`exists()` d'un autre document ;
- plafonds, saisons, dates, salles ;
- uid vide ;
- visibilité publique ;
- `pour=eglise` ;
- `reprisDans` ;
- `maxVp` ;
- `sharedWith` ;
- `ownerUid` ;
- `responsabilites` ;
- `planning:<x>`.

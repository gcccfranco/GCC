# MAPPING — Firestore vers PostgreSQL

> Étape 1 uniquement. Ce document propose le modèle avant toute modification de schéma ou de script.

## Périmètre et source

- `manifest.json` confirme 31 fichiers NDJSON : 25 collections racines et 6 sous-collections.
- `structure.json` est généré par `analyse-export.cjs` et a été comparé à la reconstruction précédente.
- Les tables existantes sont dans `src/db/schema` et utilisent toutes le schéma PostgreSQL `gcc_import`.
- Les types `jsonText`, `booleanText`, `dateText` et `numberText` sont des colonnes texte customisées par Drizzle. Elles doivent rester respectées pour les tables existantes.
- Les nouvelles tables utilisent les types customisés existants (`jsonText`, `booleanText`, `numberText`, `dateText`) pour les champs non texte. `text` reste réservé aux chaînes, aux dates seules et aux identifiants.

## Convention du tableau

- `nullable` décrit la colonne PostgreSQL proposée, pas la présence dans tous les documents.
- `source` est le nom Firestore ; `PG` est le nom de la table.
- `FK` indique une relation réelle proposée. Seuls les liens enfant -> parent (sous-collection -> parent) ont une vraie FK. Les uid, authorId, ownerUid, etc. restent des textes vérifiés dans `verify.sql`, sans FK vers `users`.
- `unique` est la clé d'upsert proposée.

## Types source (`structure.json`)

Cette table reprend les types observés au niveau des colonnes PostgreSQL. `présence` est le pourcentage de documents où le champ est présent.

| Source | Colonne | Type(s) source | Présence |
|---|---|---|---:|
| `annotations` | `updatedAt` | timestamp | 100 % |
| `backOffice` | `tableauDeBord` | array | 100 % |
| `config` | `registrationOpen` | boolean | 100 % |
| `coursProgres` | `fini` | map | 100 % |
| `equipes` | `membres` | array | 100 % |
| `evenements` | `epingle` | boolean | 100 % |
| `evenements` | `expiresAt` | null | 100 % |
| `evenements` | `images` | array | 100 % |
| `evenements` | `inscrits` | integer | 100 % |
| `evenements` | `liens` | array | 100 % |
| `evenements` | `placesMax` | null | 100 % |
| `evenements` | `reunion` | boolean | 100 % |
| `evenements` | `salle` | null | 50 % |
| `evenements` | `sansCompte` | boolean | 100 % |
| `creneaux` | `qui` | array | 100 % |
| `history` | `at` | timestamp | 100 % |
| `history` | `changes` | array | 100 % |
| `inscriptions` | `invites` | integer | 100 % |
| `versions` | `choices` | map | 100 % |
| `versions` | `items` | map | 100 % |
| `versions` | `updatedAt` | timestamp | 100 % |
| `groupes` | `president` | map | 100 % |
| `groupes` | `roles` | array | 100 % |
| `groupes` | `vp` | array | 100 % |
| `notifLog` | `at` | integer | 96 % |
| `notifLog` | `envoyeLe` | integer | 37 % |
| `notifLog` | `lastSentAt` | integer | 4 % |
| `notifLog` | `partagePrevenus` | array | 0 % |
| `notifLog` | `recipients` | integer | 4 % |
| `notifLog` | `year` | integer | 0 % |
| `notifPrefs` | `annonces` | boolean | 3 % |
| `notifPrefs` | `evenements` | boolean | 1 % |
| `notifPrefs` | `petitDej` | boolean | 1 % |
| `notifPrefs` | `reminders` | boolean | 3 % |
| `notifPrefs` | `setlists` | boolean | 3 % |
| `notifPrefs` | `taches` | boolean | 1 % |
| `notifications` | `createdAt` | timestamp | 100 % |
| `notifications` | `everyone` | boolean | 100 % |
| `notifications` | `recipients` | array | 100 % |
| `onboarding` | `version` | integer | 91 % |
| `onboarding` | `vu` | boolean | 100 % |
| `partitions` | `choices` | map | 19 % |
| `partitions` | `content` | null, string | 81 % |
| `partitions` | `key` | null | 81 % |
| `partitions` | `partageTout` | array | 19 % |
| `partitions` | `sectionOrigins` | map | 8 % |
| `partitions` | `sharedTraits` | boolean | 81 % |
| `partitions` | `sharedWith` | array | 81 % |
| `partitions` | `structure` | null, array | 81 % |
| `partitions` | `traits` | array | 81 % |
| `partitions` | `updatedAt` | timestamp | 100 % |
| `planningReleases` | `annonces` | map | 100 % |
| `planningReleases` | `published` | array | 67 % |
| `planningReleases` | `updatedAt` | timestamp | 67 % |
| `programmes` | `annee` | integer | 50 % |
| `programmes` | `duree` | integer | 50 % |
| `programmes` | `ouvert` | boolean | 50 % |
| `programmes` | `passages` | array | 100 % |
| `programmes` | `plages` | array | 50 % |
| `programmes` | `quiAutorises` | array | 50 % |
| `programmes` | `visible` | boolean | 50 % |
| `reports` | `createdAt` | timestamp | 100 % |
| `reservations` | `personnes` | array | 10 % |
| `reservations` | `qui` | array | 50 % |
| `setlists` | `createdAt` | timestamp | 100 % |
| `setlists` | `editeurs` | array | 9 % |
| `setlists` | `fete` | map | 2 % |
| `setlists` | `isDraft` | boolean | 100 % |
| `setlists` | `isPrivate` | boolean | 100 % |
| `setlists` | `items` | array | 100 % |
| `setlists` | `majLe` | timestamp | 34 % |
| `setlists` | `moment` | null, string | 93 % |
| `setlists` | `ownerId` | string, null | 100 % |
| `setlists` | `rolesPartage` | map | 6 % |
| `setlists` | `updatedAt` | timestamp | 85 % |
| `songProposals` | `createdAt` | timestamp | 100 % |
| `surveyResponses` | `answers` | map | 100 % |
| `surveyResponses` | `createdAt` | timestamp | 100 % |
| `surveyResponses` | `submitted` | boolean | 100 % |
| `surveyResponses` | `updatedAt` | timestamp | 100 % |
| `usage` | `*` | map | 100 % |
| `usage` | `*.d` | map | 100 % |
| `usage` | `*.d.<device>` | integer | 100 % |
| `usage` | `*.j` | integer | 100 % |
| `usage` | `*.n` | integer | 100 % |
| `users` | `annonces` | array | 100 % |
| `users` | `coordination` | boolean | 4 % |
| `users` | `dansEquipes` | array | 77 % |
| `users` | `equipes` | boolean | 8 % |
| `users` | `joue` | array | 30 % |
| `users` | `lieuxLouange` | array | 57 % |
| `users` | `lieuxRegie` | array | 31 % |
| `users` | `notifieParRole` | array | 36 % |
| `users` | `notify` | array | 100 % |
| `users` | `plannings` | array | 8 % |
| `users` | `publieParRole` | array | 27 % |
| `users` | `referentDe` | array | 42 % |
| `users` | `referentSous` | array | 30 % |
| `users` | `remplitParRole` | array | 27 % |
| `users` | `responsabilites` | array | 14 % |
| `users` | `serviceRoles` | map | 81 % |
| `users` | `sousEquipes` | array | 57 % |

### Écart avec la reconstruction

- `structure.json` distingue les wrappers Firestore `timestamp` des maps. La reconstruction précédente les avait classés comme `PSCustomObject`, donc elle ne pouvait pas confirmer que `updatedAt`, `createdAt`, `at`, `majLe` étaient des timestamps.
- Les erreurs connues de la reconstruction étaient des classifications de tableaux : `backOffice.tableauDeBord`, `evenements.images/liens`, `creneaux.qui`, `notifications.recipients`, `notifLog.partagePrevenus`, `partitions.partageTout/sharedWith/structure`, `planningReleases.published`, `programmes.passages/quiAutorises`, `reservations.personnes/qui`, `setlists.editeurs` et les tableaux `users` étaient vus comme `Object[]`, `null` ou `String` au lieu du type exact `array`.
- `setlists.ownerId` était reconstruit comme `null,string` ; `structure.json` confirme `string,null`.
- `usage` était reconstruit comme des colonnes `_actif`, `cmd`, `ecran` ; `structure.json` montre des clés dynamiques `*`, avec des valeurs `map` contenant `d`, `j`, `n`. Le modèle `usage` doit donc utiliser une colonne `data jsonText`.

## Tables existantes déjà mappées

| Source Firestore | Table PG | Colonnes (source -> PG, type, nullable) | FK | Unicité |
|---|---|---|---|---|
| `annotations` (147) | `gcc_import.annotations` | `_id -> id text NOT NULL`; `strokes -> strokes text NULL`; `updatedAt -> updatedAt dateText NULL` | aucune | `id` |
| `backOffice` (1) | `gcc_import.back_office` | `_id -> id text NOT NULL`; `majLe -> majLe text NULL`; `tableauDeBord -> tableauDeBord jsonText<PreferencesBackOffice> NULL` | aucune | `id` |
| `config` (1) | `gcc_import.config` | `_id -> id text NOT NULL`; `registrationOpen -> registrationOpen booleanText NULL` | aucune | `id` |
| `coursProgres` (2) | `gcc_import.cours_progres` | `_id -> id text NOT NULL`; `fini -> fini jsonText<Record<string,string>> NULL` | aucune | `id` |
| `equipes` (13) | `gcc_import.equipes` | `_id -> id text NOT NULL`; `parNom -> parNom text NULL`; `parUid -> parUid text NULL`; `membres -> membres jsonText<MembreEquipe[]> NULL`; `updatedAt -> updatedAt text NULL` | aucune | `id` |
| `notifications` (1312) | `gcc_import.notifications` | `_id -> id text NOT NULL`; `title -> title text NULL`; `body -> body text NULL`; `url -> url text NULL`; `kind -> kind text NULL`; `recipients -> recipients jsonText<string[]> NULL`; `everyone -> everyone booleanText NULL`; `createdAt -> createdAt dateText NULL` | aucune | `id` |
| `notifPrefs` (70) | `gcc_import.notif_prefs` | `_id -> id text NOT NULL`; `lang -> lang text NULL`; `reminders -> reminders booleanText NULL`; `setlists -> setlists booleanText NULL`; `annonces -> annonces booleanText NULL`; `evenements -> evenements booleanText NULL`; `taches -> taches booleanText NULL`; `petitDej -> petitDej booleanText NULL` | aucune | `id` |
| `onboarding` (69) | `gcc_import.onboarding` | `_id -> id text NOT NULL`; `vu -> vu booleanText NULL`; `version -> version numberText NULL`; `le -> le text NULL`; `seenAt -> seenAt text NULL` | aucune | `id` |
| `pushSubscriptions` (43) | `gcc_import.push_subscriptions` | `_id -> id text NOT NULL`; `uid -> uid text NULL`; `endpoint -> endpoint text NULL`; `p256dh -> p256dh text NULL`; `auth -> auth text NULL`; `ua -> ua text NULL`; `createdAt -> createdAt text NULL` | aucune ; `uid` texte vérifié dans `verify.sql` | `id` |
| `reports` (72) | `gcc_import.reports` | `_id -> id text NOT NULL`; `kind -> kind text NULL`; `title -> title text NULL`; `description -> description text NULL`; `songSlug -> songSlug text NULL`; `songTitle -> songTitle text NULL`; `pageUrl -> pageUrl text NULL`; `authorId -> authorId text NULL`; `authorName -> authorName text NULL`; `authorEmail -> authorEmail text NULL`; `createdAt -> createdAt dateText NULL`; `status -> status text NULL` | aucune ; `authorId` texte vérifié dans `verify.sql` | `id` |
| `setlists` (208) | `gcc_import.setlists` | `_id -> id text NOT NULL`; `title -> title text NULL`; `leader -> leader text NULL`; `category -> category text NULL`; `date -> date text NULL`; `moment -> moment text NULL`; `notes -> notes text NULL`; `isDraft -> isDraft booleanText NULL`; `ownerId -> ownerId text NULL`; `createdAt -> createdAt dateText NULL`; `isPrivate -> isPrivate booleanText NULL`; `language -> language text NULL`; `items -> items jsonText<SetlistItem[]> NULL`; `updatedAt -> updatedAt dateText NULL`; `majLe -> majLe dateText NULL`; `presentationUrl -> presentationUrl text NULL`; `editeurs -> editeurs jsonText<string[]> NULL`; `rolesPartage -> rolesPartage jsonText<Record<string,...>> NULL`; `fete -> fete jsonText<...> NULL`; `supprimeeLe -> supprimeeLe text NULL`; `supprimeePar -> supprimeePar text NULL` | aucune ; `ownerId` texte vérifié dans `verify.sql` | `id` |
| `setlists/{id}/history` (290) | `gcc_import.setlist_history` | parent `setlistId -> setlistId text NOT NULL`; `_id -> id text NOT NULL`; `authorUid -> authorUid text NULL`; `authorName -> authorName text NULL`; `at -> at dateText NULL`; `changes -> changes jsonText<unknown[]> NULL` | `setlistId -> setlists.id`; `authorUid` texte vérifié dans `verify.sql` | `(setlistId, id)` |
| `setlists/{id}/versions` (17) | `gcc_import.setlist_versions` | parent `setlistId -> setlistId text NOT NULL`; `_id -> uid text NOT NULL`; `authorUid -> authorUid text NULL`; `authorName -> authorName text NULL`; `items -> items jsonText<Record<string,unknown>> NULL`; `choices -> choices jsonText<Record<string,string>> NULL`; `updatedAt -> updatedAt dateText NULL` | `setlistId -> setlists.id`; `authorUid` texte vérifié dans `verify.sql` | `(setlistId, uid)` |
| `songProposals` (15) | `gcc_import.song_proposals` | `_id -> id text NOT NULL`; `title -> title text NULL`; `youtubeUrl -> youtubeUrl text NULL`; `pdfUrl -> pdfUrl text NULL`; `authorId -> authorId text NULL`; `authorName -> authorName text NULL`; `createdAt -> createdAt dateText NULL`; `status -> status text NULL`; `setlistId -> setlistId text NULL`; `setlistTitre -> setlistTitre text NULL` | aucune ; `authorId` et `setlistId` textes vérifiés dans `verify.sql` | `id` |
| `surveyResponses` (6) | `gcc_import.survey_responses` | `_id -> id text NOT NULL`; `uid -> uid text NULL`; `authorEmail -> authorEmail text NULL`; `authorName -> authorName text NULL`; `createdAt -> createdAt dateText NULL`; `answers -> answers jsonText<SurveyAnswers> NULL`; `submitted -> submitted booleanText NULL`; `updatedAt -> updatedAt dateText NULL` | aucune ; `uid` texte vérifié dans `verify.sql` | `id` |
| `users` (74) | `gcc_import.users` | `_id -> id text NOT NULL`; `email -> email text NULL`; `firstName -> firstName text NULL`; `lastName -> lastName text NULL`; `planningName -> planningName text NULL`; `serviceRoles -> serviceRoles jsonText<Record<string,ServiceRole[]>> NULL`; `annonces -> annonces jsonText<string[]> NULL`; `notify -> notify jsonText<string[]> NULL`; `equipes -> equipes booleanText NULL`; `plannings -> plannings jsonText<string[]> NULL`; `dansEquipes -> dansEquipes jsonText<string[]> NULL`; `referentDe -> referentDe jsonText<string[]> NULL`; `coordination -> coordination booleanText NULL`; `groupe -> groupe text NULL`; `remplitParRole -> remplitParRole jsonText<string[]> NULL`; `publieParRole -> publieParRole jsonText<string[]> NULL`; `notifieParRole -> notifieParRole jsonText<string[]> NULL`; `sousEquipes -> sousEquipes jsonText<string[]> NULL`; `referentSous -> referentSous jsonText<string[]> NULL`; `lieuxLouange -> lieuxLouange jsonText<string[]> NULL`; `lieuxRegie -> lieuxRegie jsonText<string[]> NULL`; `joue -> joue jsonText<string[]> NULL`; `responsabilites -> responsabilites jsonText<string[]> NULL` | aucune | `id` |

### Écarts dans les tables existantes

| Source | Table PG | Écart |
|---|---|---|
| `notifLog` | `gcc_import.notif_log` | La table existe mais ne couvre pas tous les champs. `recipients` source est un entier, alors que la colonne existante est `jsonText<string[]>`. |
| `setlists` | `gcc_import.setlists` | `majLe` est présent dans l'export mais absent de la table. |
| `setlists/{id}/history` | `gcc_import.setlist_history` | 290 documents de `group__history.ndjson` correspondent à cette table après dérivation de `setlistId` et `id` depuis `_path`. |
| `plannings/{id}/history` | `gcc_import.planning_history` | 18 documents de `group__history.ndjson` nécessitent une table dédiée, distincte de `setlist_history`. |
| `evenements/{id}/sujets` | PG-only | Aucun fichier source dans le manifest. Rien à importer ; la table reste propre à PostgreSQL. |
| `absences` | `gcc_import.absences` | Table PG-only : aucun fichier `absences.ndjson` dans le manifest, rien à importer. |

## `notifLog` — table existante à compléter

| Source Firestore | Table PG | Colonnes (type, nullable) | FK | Unicité |
|---|---|---|---|---|
| `notifLog` (2430) | `gcc_import.notif_log` | `_id -> id text NOT NULL`; `at -> at numberText NULL`; `uid -> uid text NULL`; `date -> date text NULL`; `moment -> moment text NULL`; `kind -> kind text NULL`; `evenementId -> evenementId text NULL`; `pour -> pour text NULL`; `setlistId -> setlistId text NULL`; `tag -> tag text NULL`; `lastSentAt -> lastSentAt numberText NULL` (validé); `recipients -> recipientsCount numberText NULL` (nouveau, propriété camelCase); `envoyeLe -> envoyeLe numberText NULL` (nouveau); `jetonCreation -> jetonCreation text NULL` (nouveau); `partagePrevenus -> partagePrevenus jsonText<string[]> NULL` (nouveau); `planning -> planning text NULL` (nouveau); `tri -> tri text NULL` (nouveau); `year -> year numberText NULL` (nouveau) | aucune ; `uid`, `evenementId` et `setlistId` restent des textes vérifiés dans `verify.sql` | `id` |

`recipients` est le seul conflit de type : source entier, colonne existante `jsonText<string[]>`. Décision validée : ajouter la propriété Drizzle camelCase `recipientsCount` avec la colonne SQL `recipients_count numberText NULL`, et conserver `recipients` pour les futurs usages JSON. Ne pas écraser `recipients` avec un entier.

## Répartition des sous-collections

| Fichier | Racine `_path` | Modèle de chemin | Documents | Parents distincts | Table cible |
|---|---|---|---:|---:|---|
| `group__creneaux.ndjson` | `programmes` | `programmes/{id}/creneaux/{doc}` | 12 | 1 | `gcc_import.programme_creneaux` |
| `group__dimanches.ndjson` | `plannings` | `plannings/{id}/dimanches/{doc}` | 58 | 5 | `gcc_import.planning_dimanches` |
| `group__history.ndjson` | `setlists` | `setlists/{id}/history/{doc}` | 290 | 97 | `gcc_import.setlist_history` |
| `group__history.ndjson` | `plannings` | `plannings/{id}/history/{doc}` | 18 | 5 | `gcc_import.planning_history` |
| `group__inscriptions.ndjson` | `evenements` | `evenements/{id}/inscriptions/{doc}` | 6 | 4 | `gcc_import.evenement_inscriptions` |
| `group__rejets.ndjson` | `harmonie` | `harmonie/{id}/rejets/{doc}` | 1 | 1 | `gcc_import.harmonie_rejets` |
| `group__versions.ndjson` | `setlists` | `setlists/{id}/versions/{doc}` | 17 | 15 | `gcc_import.setlist_versions` |

`group__history.ndjson` contient donc 308 documents et 102 parents distincts au total : 97 `setlists` + 5 `plannings`. L'import doit le répartir selon le premier segment de `_path`.

### Parents manquants

| Sous-collection | Racine | Documents enfants | Parents distincts | Parents manquants | Enfants orphelins | Décision |
|---|---|---:|---:|---:|---:|---|
| `creneaux` | `programmes` | 12 | 1 | 0 | 0 | Importer |
| `dimanches` | `plannings` | 58 | 5 | 5 | 58 | Stub parent `plannings(id)` |
| `history` | `setlists` | 290 | 97 | 14 | 21 | Rejects : parent absent |
| `history` | `plannings` | 18 | 5 | 5 | 18 | Stub parent `plannings(id)` |
| `inscriptions` | `evenements` | 6 | 4 | 3 | 4 | Rejects : parent absent |
| `rejets` | `harmonie` | 1 | 1 | 1 | 1 | Stub parent `harmonie(id)` |
| `versions` | `setlists` | 17 | 15 | 5 | 5 | Rejects : parent absent |

- Les parents sont calculés avec `_path` privé de ses deux derniers segments.
- `plannings` : union des ids vus dans `dimanches` et `history`, puis une ligne stub `id` seule.
- `harmonie` : ligne stub `id` seule pour l'id vu dans `rejets`.
- `setlists`, `evenements`, `programmes` : aucun stub. Les enfants dont le parent n'existe pas sont rejetés avec la raison `parent absent`, comptés dans le rapport final.
- Avant toute insertion, vérifier la FK du parent. Une FK manquante doit être rejetée dans le rapport, jamais interrompre l'import par une erreur de contrainte.

### Union explicite des parents manquants

| Racine | Sous-collections | Parents manquants distincts |
|---|---|---:|
| `plannings` | `dimanches` (5) + `history` (5) | 5 |
| `harmonie` | `rejets` (1) | 1 |
| `evenements` | `inscriptions` (3) | 3 |
| `setlists` | `history` (14) + `versions` (5), intersection 4 | 15 |

Total attendu : `5 + 1 + 3 + 15 = 24` parents distincts manquants. Ce nombre doit correspondre aux 24 documents Firestore sans données constatés à l'export. Le script doit échouer si l'union diffère.

### Résultats attendus après import

| Résultat | Nombre attendu |
|---|---:|
| Stubs `plannings(id)` | 5 |
| Stubs `harmonie(id)` | 1 |
| `setlist_history` | 269 |
| `setlist_versions` | 12 |
| `evenement_inscriptions` | 2 |
| `planning_dimanches` | 58 |
| `planning_history` | 18 |
| `programme_creneaux` | 12 |
| `harmonie_rejets` | 1 |
| Rejets `parent absent` | 30 |

Les 30 rejets `parent absent` sont exactement `21 + 5 + 4` :

- 21 historiques de setlist dont le parent setlist n'existe pas ;
- 5 versions de setlist dont le parent setlist n'existe pas ;
- 4 inscriptions dont le parent événement n'existe pas.

Tout autre rejet doit être signalé séparément comme anomalie. Le script doit échouer si ces comptes ne correspondent pas aux résultats attendus sans explication.

### Comptage des collections racines

| Collection | Manifest | Lignes attendues en base |
|---|---:|---:|
| `annotations` | 147 | 147 |
| `backOffice` | 1 | 1 |
| `config` | 1 | 1 |
| `coursProgres` | 2 | 2 |
| `equipes` | 13 | 13 |
| `evenements` | 2 | 2 |
| `groupes` | 3 | 3 |
| `harmonie` | 0 | 1 stub |
| `notifLog` | 2430 | 2430 |
| `notifPrefs` | 70 | 70 |
| `notifications` | 1312 | 1312 |
| `onboarding` | 69 | 69 |
| `partitions` | 26 | 21 partitions + 5 choix |
| `petitDej` | 20 | 20 |
| `planningReleases` | 6 | 6 |
| `plannings` | 0 | 5 stubs |
| `programmes` | 2 | 2 |
| `pushSubscriptions` | 43 | 43 |
| `reports` | 72 | 72 |
| `reservations` | 10 | 10 |
| `setlists` | 208 | 208 |
| `songProposals` | 15 | 15 |
| `surveyResponses` | 6 | 6 |
| `usage` | 2 | 2 |
| `users` | 74 | 74 |

Pour chaque collection racine, le nombre de lignes de table doit égaler `manifest.json`, sauf les stubs `harmonie`/`plannings` et les rejets attendus de sous-collections.

### Comparaison de `history` avec `setlist_history`

| Racine | Champs présents | Type de `at` | Colonnes `setlist_history` |
|---|---|---|---|
| `setlists` | `at`, `authorName`, `authorUid`, `changes` | timestamp encodé | `setlistId`, `id`, `authorUid`, `authorName`, `at`, `changes` |
| `plannings` | `at`, `authorName`, `authorUid`, `changes` | timestamp encodé | Même forme de champs, mais `setlistId` serait sémantiquement faux |

Pour les 290 documents `setlists`, le chemin fournit `setlistId` et `id` ; les quatre champs de données correspondent exactement à `gcc_import.setlist_history` (`at dateText`, `changes jsonText<unknown[]>`). Pour les 18 documents `plannings`, la forme est la même mais le parent est un planning. Proposition à valider : nouvelle table `gcc_import.planning_history` avec `(planningId, id)`, exactement les mêmes types que `setlist_history` (`at dateText`, `changes jsonText<unknown[]>`).

## Règle de classification des partitions

La collection `partitions` contient 26 documents. La règle exacte est :

- choix : `_id.endsWith("__choix")`
- partition de chant : `_id` ne termine pas par `__choix`
- `uid` du choix : préfixe de `_id` avant le dernier `__choix`

Résultat sur l'export : 5 choix + 21 partitions = 26, aucun reste.

Le code existant lit ces deux formes séparément :

- `lireChoix(uid)` lit `partitions/${uid}__choix`.
- `lirePartition(uid, slug)` lit `partitions/${uid}__${slug}`.
- `lireMesPartitions` et `lirePartitionsPartageesAvecMoi` filtrent sur `ownerUid`/`sharedWith`, donc elles ne lisent pas les documents de choix.

La séparation en `gcc_import.partitions` + `gcc_import.partition_choices` est donc confirmée.

### Types `updatedAt`

- `partitions.updatedAt` et `partition_choices.updatedAt` : le code écrit `{ timestampValue: ... }` dans Firestore. `fromFsValue` décode ce timestamp en `Date`, puis le type applicatif accepte `Date | string`. `dateText` lit un `Date` et conserve la convention du schéma existant ; aucun besoin SQL de tri ou filtre n'est démontré.
- `planning_releases.updatedAt` : la route serveur écrit `new Date()` dans Firestore, donc un timestamp Firestore. `dateText` est suffisant ; aucun besoin SQL de tri ou filtre n'est démontré.

## Conversion des types personnalisés

Les règles ci-dessous viennent directement de `src/db/schema/import.ts`.

| Type Drizzle | Valeur Firestore décodée | Chaîne en base | Lecture |
|---|---|---|---|
| `dateText` | timestamp -> `Date` ; chaîne ISO -> `Date` après validation | `value.toISOString()` | `new Date(value)` ; une date invalide lève une erreur |
| `booleanText` | booléen natif | `true` -> `"true"`, `false` -> `"false"` | `"true"`, `"t"`, `"1"` -> vrai ; `"false"`, `"f"`, `"0"`, chaîne vide -> faux |
| `numberText` | nombre natif | `String(value)` | `Number(value)` ; une valeur non finie lève une erreur |
| `jsonText` | objet ou tableau | `JSON.stringify(value)` | `JSON.parse(value)` ; chaîne vide -> tableau vide `[]` |

Pour les champs source déjà en chaîne ISO, `dateText` normalise la valeur en ISO UTC. Pour les champs source `timestamp`, l'export fournit déjà une valeur ISO décodée ; le script doit produire un `Date` puis utiliser `dateText`.

### Règle `null` / absent

- Pour `jsonText`, `numberText`, `booleanText` et `dateText`, `null` Firestore et un champ absent donnent tous deux `NULL` SQL.
- Aucun `null` Firestore ne doit devenir la chaîne `"null"`.
- Aucun nombre non fini (`NaN`, `Infinity`) ne doit devenir `"NaN"` ou une chaîne similaire : le document est rejeté.
- Une valeur non valide pour `dateText` est rejetée avec la raison `horodatage invalide`.
- Les champs `text` suivent la même règle pour les valeurs `null`/absentes : `NULL` SQL, sauf si le code applicatif transforme explicitement `null` en valeur par défaut.

Comportement vérifié dans le code :

- `evenements.expiresAt`, `placesMax`, `salle` : le lecteur transforme `null` ou absence en `null`/absence sans distinction.
- `partitions.key`, `content`, `structure` : le lecteur utilise `?? null`, donc `null` et absence donnent `null`.
- `setlists.moment` : `null` et absence sont tous deux omis par `toSetlist`.
- `setlists.ownerId` : `null` et absence sont tous deux rendus comme `null` par la forme PostgreSQL.

Test de transformation à ajouter : trois lignes par colonne concernée — `null`, champ absent, valeur réelle — doivent produire `NULL`, `NULL`, valeur.

### Vérification des colonnes `dateText`

Le script de vérification a lu les NDJSON sans afficher de valeur. Une colonne est conforme si elle ne contient que des timestamps Firestore, des chaînes ISO complètes avec heure, ou des champs absents.

| Colonne | Timestamp / entier ms | ISO complète | Absent | Autre / date seule |
|---|---:|---:|---:|---:|
| `annotations.updatedAt` | 147 | 0 | 0 | 0 |
| `notifications.createdAt` | 1312 | 0 | 0 | 0 |
| `reports.createdAt` | 72 | 0 | 0 | 0 |
| `setlists.createdAt` | 208 | 0 | 0 | 0 |
| `setlists.updatedAt` | 177 | 0 | 31 | 0 |
| `setlists.majLe` | 71 | 0 | 137 | 0 |
| `setlist_history.at` | 290 | 0 | 0 | 0 |
| `setlist_versions.updatedAt` | 17 | 0 | 0 | 0 |
| `surveyResponses.createdAt` | 6 | 0 | 0 | 0 |
| `surveyResponses.updatedAt` | 6 | 0 | 0 | 0 |
| `songProposals.createdAt` | 15 | 0 | 0 | 0 |
| `notifLog.lastSentAt` | 99 entiers ms | 0 | 2331 | 0 |
| `evenements.createdAt` | 0 | 2 | 0 | 0 |
| `evenements.updatedAt` | 0 | 2 | 0 | 0 |
| `evenement_inscriptions.createdAt` | 0 | 6 | 0 | 0 |
| `groupes.updatedAt` | 0 | 3 | 0 | 0 |
| `harmonie_rejets.creeLe` | 0 | 1 | 0 | 0 |
| `partitions.updatedAt` | 26 | 0 | 0 | 0 |
| `partition_choices.updatedAt` | 5 | 0 | 0 | 0 |
| `petitDej.creeLe` | 0 | 20 | 0 | 0 |
| `petitDej.modifieLe` | 0 | 20 | 0 | 0 |
| `planning_releases.updatedAt` | 4 | 0 | 2 | 0 |
| `planning_dimanches.modifieLe` | 0 | 58 | 0 | 0 |
| `planning_history.at` | 18 | 0 | 0 | 0 |
| `programmes.updatedAt` | 0 | 2 | 0 | 0 |
| `programme_creneaux.createdAt` | 0 | 12 | 0 | 0 |
| `programme_creneaux.updatedAt` | 0 | 12 | 0 | 0 |
| `reservations.createdAt` | 0 | 10 | 0 | 0 |
| `reservations.updatedAt` | 0 | 10 | 0 | 0 |

`users.createdAt` n'existe pas dans l'export : aucune valeur à vérifier. La colonne existante `gcc_import.users.createdAt` reste hors import.

Pour `notifLog.lastSentAt`, les 99 entiers sont des millisecondes depuis 1970 : tous sont dans la plage 2015-2035. Aucun entier ne ressemble à des secondes. Le code compare `Date.now() - lastSentAt`, donc la colonne est traitée comme un nombre de millisecondes, pas comme une date.

## Plan de test de l'import

- Importer trois lignes par table sur une base locale ou jetable.
- Relire les lignes via les fonctions `src/lib/server/repo/*` existantes lorsque elles existent.
- Pour les nouvelles tables sans repo, utiliser une requête Drizzle de contrôle puis comparer les comptes et les colonnes.
- Vérifier les conversions `dateText`, `booleanText`, `numberText` et `jsonText`, y compris les valeurs absentes et nulles.

## Nouvelles tables proposées

| Source Firestore | Table PG | Colonnes (source -> PG, type, nullable) | FK | Unicité |
|---|---|---|---|---|
| `evenements` (2) | `gcc_import.evenements` | `_id -> id text NOT NULL`; `titre -> titre text NULL`; `type -> type text NULL`; `pour -> pour text NULL`; `date -> date text NULL`; `heure -> heure text NULL`; `heureFin -> heureFin text NULL`; `dateFin -> dateFin text NULL`; `lieu -> lieu text NULL`; `salle -> salle text NULL`; `description -> description text NULL`; `liens -> liens jsonText<unknown[]> NULL`; `images -> images jsonText<unknown[]> NULL`; `placesMax -> placesMax numberText NULL`; `inscriptions -> inscriptions text NULL`; `inscriptionDebut -> inscriptionDebut text NULL`; `inscriptionFin -> inscriptionFin text NULL`; `inscriptionOuverte -> inscriptionOuverte booleanText NULL`; `sansCompte -> sansCompte booleanText NULL`; `lienExterne -> lienExterne text NULL`; `contact -> contact text NULL`; `organisateurUid -> organisateurUid text NULL`; `organisateurNom -> organisateurNom text NULL`; `epingle -> epingle booleanText NULL`; `expiresAt -> expiresAt text NULL`; `compteRendu -> compteRendu jsonText<CompteRendu | null> NULL`; `deplacement -> deplacement jsonText<Deplacement | null> NULL`; `inscrits -> inscrits numberText NULL`; `inscritsSansCompte -> inscritsSansCompte numberText NULL`; `reunion -> reunion booleanText NULL`; `createdAt -> createdAt dateText NULL`; `updatedAt -> updatedAt dateText NULL` | aucune ; `organisateurUid` texte vérifié dans `verify.sql` | `id` |
| `evenements/{id}/inscriptions` (6) | `gcc_import.evenement_inscriptions` | parent `evenementId -> evenementId text NOT NULL`; `_id -> id text NOT NULL`; `uid -> uid text NULL`; `nom -> nom text NULL`; `invites -> invites numberText NULL`; `createdAt -> createdAt dateText NULL` | `evenementId -> evenements.id`; `uid` texte vérifié dans `verify.sql` | `(evenementId, id)` |
| `groupes` (3) | `gcc_import.groupes` | `_id -> id text NOT NULL`; `president -> president jsonText<Titulaire | null> NULL`; `vp -> vp jsonText<Titulaire[]> NULL`; `maxVp -> maxVp numberText NULL`; `roles -> roles jsonText<RoleGroupe[]> NULL`; `updatedAt -> updatedAt dateText NULL`; `parUid -> parUid text NULL`; `parNom -> parNom text NULL` | aucune ; `parUid` texte vérifié dans `verify.sql` | `id` |
| `harmonie` (0) | `gcc_import.harmonie` | `_id -> id text NOT NULL` | aucune | `id` |
| `harmonie/{id}/rejets` (1) | `gcc_import.harmonie_rejets` | parent `harmonieId -> harmonieId text NOT NULL`; `_id -> id text NOT NULL`; `suggestion -> suggestion text NULL`; `uid -> uid text NULL`; `auteur -> auteur text NULL`; `creeLe -> creeLe dateText NULL` | `harmonieId -> harmonie.id`; `uid` texte vérifié dans `verify.sql` | `(harmonieId, id)` |
| `partitions` — partitions (21) | `gcc_import.partitions` | `_id -> id text NOT NULL`; `ownerUid -> ownerUid text NULL`; `ownerName -> ownerName text NULL`; `base -> base text NULL`; `content -> content text NULL`; `structure -> structure jsonText<unknown> NULL`; `sectionOrigins -> sectionOrigins jsonText<unknown> NULL`; `jianpuChords -> jianpuChords jsonText<unknown> NULL`; `key -> key text NULL`; `traits -> traits jsonText<unknown> NULL`; `sharedWith -> sharedWith jsonText<unknown> NULL`; `sharedTraits -> sharedTraits booleanText NULL`; `updatedAt -> updatedAt dateText NULL` | aucune ; `ownerUid` texte vérifié dans `verify.sql` | `id` |
| `partitions` — choix (5) | `gcc_import.partition_choices` | `_id -> id text NOT NULL`; `uid -> uid text NOT NULL` (dérivé du préfixe avant `__choix`); `choices -> choices jsonText<unknown> NULL`; `partageTout -> partageTout jsonText<unknown> NULL`; `updatedAt -> updatedAt dateText NULL` | aucune ; `uid` texte vérifié dans `verify.sql` | `id` |
| `petitDej` (20) | `gcc_import.petit_dej` | `_id -> id text NOT NULL`; `dimanche -> dimanche text NULL`; `nom -> nom text NULL`; `uid -> uid text NULL`; `auteurUid -> auteurUid text NULL`; `creeLe -> creeLe dateText NULL`; `modifieLe -> modifieLe dateText NULL` | aucune ; `uid` et `auteurUid` textes vérifiés dans `verify.sql` | `id` |
| `planningReleases` (6) | `gcc_import.planning_releases` | `_id -> id text NOT NULL`; `published -> published jsonText<unknown> NULL`; `annonces -> annonces jsonText<unknown> NULL`; `updatedAt -> updatedAt dateText NULL`; `updatedBy -> updatedBy text NULL` | aucune ; `updatedBy` texte vérifié dans `verify.sql` | `id` |
| `plannings` (0) | `gcc_import.plannings` | `_id -> id text NOT NULL` | aucune | `id` |
| `plannings/{id}/dimanches` (58) | `gcc_import.planning_dimanches` | parent `planningId -> planningId text NOT NULL`; `_id -> id text NOT NULL`; `date -> date text NULL`; `modifieLe -> modifieLe dateText NULL`; `modifiePar -> modifiePar text NULL`; `batterie -> batterie text NULL`; `cajonBatterie -> cajonBatterie text NULL`; `choriste1 -> choriste1 text NULL`; `choriste2 -> choriste2 text NULL`; `choriste3 -> choriste3 text NULL`; `guitare -> guitare text NULL`; `guitariste -> guitariste text NULL`; `musiciens -> musiciens text NULL`; `orateur -> orateur text NULL`; `percussion -> percussion text NULL`; `pianiste -> pianiste text NULL`; `piano -> piano text NULL`; `ppt -> ppt text NULL`; `presidence -> presidence text NULL`; `sainteCene -> sainteCene text NULL`; `sono -> sono text NULL`; `sonoLive -> sonoLive text NULL`; `theme -> theme text NULL`; `traduction -> traduction text NULL` | `planningId -> plannings.id` | `(planningId, id)` |
| `plannings/{id}/history` (18) | `gcc_import.planning_history` | parent `planningId -> planningId text NOT NULL`; `_id -> id text NOT NULL`; `authorUid -> authorUid text NULL`; `authorName -> authorName text NULL`; `at -> at dateText NULL`; `changes -> changes jsonText<unknown[]> NULL` | `planningId -> plannings.id`; `authorUid` texte vérifié dans `verify.sql` | `(planningId, id)` |
| `programmes` (2) | `gcc_import.programmes` | `_id -> id text NOT NULL`; `nom -> nom text NULL`; `jourJ -> jourJ text NULL`; `debut -> debut text NULL`; `passages -> passages jsonText<unknown> NULL`; `createdBy -> createdBy text NULL`; `updatedAt -> updatedAt dateText NULL`; `fin -> fin text NULL`; `plages -> plages jsonText<unknown> NULL`; `duree -> duree numberText NULL`; `quiAutorises -> quiAutorises jsonText<unknown> NULL`; `ouvert -> ouvert booleanText NULL`; `fermees -> fermees booleanText NULL`; `fete -> fete text NULL`; `annee -> annee numberText NULL`; `modifiePar -> modifiePar text NULL`; `image -> image text NULL`; `aImage -> aImage booleanText NULL`; `visible -> visible booleanText NULL` | aucune ; `createdBy` texte vérifié dans `verify.sql` | `id` |
| `programmes/{id}/creneaux` (12) | `gcc_import.programme_creneaux` | parent `programmeId -> programmeId text NOT NULL`; `_id -> id text NOT NULL`; `dimanche -> dimanche text NULL`; `debut -> debut text NULL`; `fin -> fin text NULL`; `libre -> libre booleanText NULL`; `quoi -> quoi text NULL`; `qui -> qui jsonText<unknown> NULL`; `personnes -> personnes jsonText<unknown> NULL`; `note -> note text NULL`; `auteurUid -> auteurUid text NULL`; `auteurNom -> auteurNom text NULL`; `createdAt -> createdAt dateText NULL`; `updatedAt -> updatedAt dateText NULL` | `programmeId -> programmes.id`; `auteurUid` texte vérifié dans `verify.sql` | `(programmeId, id)` |
| `reservations` (10) | `gcc_import.reservations` | `_id -> id text NOT NULL`; `salle -> salle text NULL`; `date -> date text NULL`; `debut -> debut text NULL`; `fin -> fin text NULL`; `pour -> pour text NULL`; `quoi -> quoi text NULL`; `auteurUid -> auteurUid text NULL`; `auteurNom -> auteurNom text NULL`; `createdAt -> createdAt dateText NULL`; `updatedAt -> updatedAt dateText NULL`; `fete -> fete text NULL`; `qui -> qui jsonText<unknown> NULL`; `note -> note text NULL`; `personnes -> personnes jsonText<unknown> NULL`; `libre -> libre booleanText NULL` | aucune ; `auteurUid` et `fete` textes vérifiés dans `verify.sql` | `id` |
| `usage` (2) | `gcc_import.usage` | `_id -> id text NOT NULL`; `data -> data jsonText<Record<string, unknown>> NULL` (la colonne contient le document entier, toutes les clés dynamiques) | aucune | `id` |

## Colonnes NOT NULL sans valeur par défaut

| Table | Colonnes required | Remplissage |
|---|---|---|
| `gcc_import.absences` | `id`, `uid`, `du`, `au` | PG-only : aucune source. Aucun import ; aucune valeur inventée. |
| `gcc_import.annotations` | `id` | `_id` |
| `gcc_import.back_office` | `id` | `_id` |
| `gcc_import.config` | `id` | `_id` |
| `gcc_import.cours_progres` | `id` | `_id` |
| `gcc_import.equipes` | `id` | `_id` |
| `gcc_import.notif_log` | `id` | `_id` |
| `gcc_import.notif_prefs` | `id` | `_id` |
| `gcc_import.notifications` | `id` | `_id` |
| `gcc_import.onboarding` | `id` | `_id` |
| `gcc_import.push_subscriptions` | `id` | `_id` |
| `gcc_import.reports` | `id` | `_id` |
| `gcc_import.setlists` | `id` | `_id` |
| `gcc_import.setlist_history` | `setlistId`, `id` | `_path` |
| `gcc_import.setlist_versions` | `setlistId`, `uid` | `_path` |
| `gcc_import.song_proposals` | `id` | `_id` |
| `gcc_import.survey_responses` | `id` | `_id` |
| `gcc_import.users` | `id` | `_id` |
| `gcc_import.evenements` | `id` | `_id` |
| `gcc_import.evenement_inscriptions` | `evenementId`, `id` | `_path` |
| `gcc_import.groupes` | `id` | `_id` |
| `gcc_import.harmonie` | `id` | stub depuis `_path` |
| `gcc_import.harmonie_rejets` | `harmonieId`, `id` | `_path` |
| `gcc_import.partitions` | `id` | `_id` |
| `gcc_import.partition_choices` | `id`, `uid` | `_id` ; `uid` dérivé avant `__choix` |
| `gcc_import.petit_dej` | `id` | `_id` |
| `gcc_import.planning_releases` | `id` | `_id` |
| `gcc_import.plannings` | `id` | stub depuis `_path` |
| `gcc_import.planning_dimanches` | `planningId`, `id` | `_path` |
| `gcc_import.planning_history` | `planningId`, `id` | `_path` |
| `gcc_import.programmes` | `id` | `_id` |
| `gcc_import.programme_creneaux` | `programmeId`, `id` | `_path` |
| `gcc_import.reservations` | `id` | `_id` |
| `gcc_import.usage` | `id` | `_id` |

`users.createdAt` est absent de l'export mais nullable : aucun changement de schéma requis, la colonne reste `NULL`. Aucun autre champ NOT NULL sans défaut n'est laissé sans source.

## Parents fantômes

- `harmonie` n'a aucun document propre. Le chemin `harmonie/{id}/rejets/{doc}` fournit l'id parent. Proposition : créer une ligne `gcc_import.harmonie(id)` avec seulement l'id, puis une FK depuis `harmonie_rejets.harmonieId`. Cela conserve la relation et permet un upsert stable.
- `plannings` n'a aucun document propre. Les chemins `plannings/{id}/dimanches/{doc}` et `plannings/{id}/history/{doc}` fournissent l'id parent. Proposition : créer une ligne `gcc_import.plannings(id)` avec seulement l'id, puis des FK depuis `planning_dimanches.planningId` et `planning_history.planningId`.
- Si une ligne parent sans données est jugée inutile, la seconde option est de stocker `planningId`/`harmonieId` sans FK. La proposition ci-dessus privilégie une FK explicite et une vérification d'orphan.

## Décisions à valider

1. **`structure.json`** : exact et comparé à la reconstruction. Les écarts connus sont documentés dans la section « Écart avec la reconstruction ».
2. **`notifLog.recipients`** : décision validée — ajouter `recipientsCount` (`recipients_count numberText`) et laisser `recipients` JSON.
3. **`setlists.majLe`** : champ source absent de la table. Recommandation : ajouter `majLe dateText` pour préserver l'horodatage.
4. **`partitions`** : validé sous condition de la règle ci-dessus. Deux tables (`partitions`, `partition_choices`) sont nécessaires.
5. **Historique** : répartition calculée — 290 `setlists/{id}/history/{doc}` et 18 `plannings/{id}/history/{doc}`. Proposition à valider : importer les 290 dans `setlist_history` et les 18 dans une nouvelle `planning_history`.
6. **Parents fantômes** : décision validée — créer les lignes parent `harmonie(id)` et `plannings(id)` avec seulement l'id, avec une vraie FK depuis les enfants.
7. **Sous-collection `creneaux`** : les anciens créneaux sont importés dans `programme_creneaux`, même si le code actuel lit désormais `reservations`.
8. **Sous-collection `sujets`** : décision validée — aucune donnée à importer, cette table reste PG-only.
9. **`absences`** : décision validée — aucune donnée à importer, cette table reste PG-only.
10. **Champs absents dans l'export mais lus par le code** :
   - `evenements` : `inscriptionOuverte`, `compteRendu`, `deplacement`, `inscritsSansCompte`.
   - `programmes` : `fin`, `fermees`, `image`, `aImage` (plus `version` métadonnée REST).
   - `partitions` : `jianpuChords`.
   - `groupes` : `maxVp` et `roles[].droits.saisirFetes` peuvent être absents.
   Recommandation : colonnes nullable pour compatibilité future, sans inventer de valeur.
11. **FK vers `users`** : décision validée — aucune FK réelle vers `users`. Les uid, authorId, ownerUid, etc. restent des textes, avec les références orphelines comptées dans `verify.sql`.
12. **Date ISO en texte** : `createdAt`, `updatedAt`, `modifieLe`, `creeLe`, `createdAt` des réservations/événements sont des chaînes dans l'export. Recommandation : respecter les conventions existantes (`text` ou `dateText`) plutôt que convertir automatiquement toutes les chaînes en `timestamptz`.
13. **`notifLog.lastSentAt`** : décision validée — la colonne existante passe de `dateText` à `numberText`.

# Refonte du fonctionnement des sessions : diagnostic et proposition

*11/12/2026. Demande de Timothée : « revoir tout le fonctionnement, des règles que je t'ai fixées, parce que
j'ai l'impression que ça te limite trop et que je dépense plus de tokens que je ne devrais ». Décidé et appliqué
le 11/12/2026 (§ 6 et § 8).*

## 1. Ce qui a été lu

La documentation de Claude Code (code.claude.com/docs) fait **227 pages, 11 Mo, soit environ 3 millions de
jetons** : la lire en entier aurait coûté exactement ce qu'on cherche à économiser. Tout a été téléchargé, puis
lu par thème :

- **Lues** (≈ 35 pages) : vue d'ensemble, bonnes pratiques, coûts, fenêtre de contexte, cache de prompt, mémoire
  (CLAUDE.md, `.claude/rules/`), skills, hooks, réglages, sous-agents, workflows, équipes d'agents, messages entre
  sessions, Projects, `/goal`, tâches planifiées, sessions cloud, modèles et effort, advisor, MCP, commandes.
- **Écartées** : déploiement en entreprise, Bedrock, Vertex, Foundry, passerelles, marketplaces de plugins, Agent
  SDK, extensions d'IDE, journal des versions. Rien là-dedans ne touche à nos règles.

## 2. Ce que dit Anthropic, en neuf points

1. **CLAUDE.md : moins de 200 lignes, et seulement ce que Claude ne peut pas deviner du code** (commandes de
   test, pièges, décisions absentes du dépôt). Il se charge à chaque requête, « whether it's relevant or not ».
   Trop long, « the line gets lost » et l'adhérence baisse. *best-practices § Keep CLAUDE.md short ; memory § Write
   effective instructions.*
2. **Il se recharge aussi dans chaque sous-agent** (sauf Explore et Plan), sauf si l'agent porte
   `omitClaudeMd: true`. *sub-agents § What loads at startup.*
3. **Règle sans exception = hook ou interdiction, pas une phrase.** « If something has to happen every time, make
   it a hook, a deny rule, or a managed setting. CLAUDE.md is for guidelines. » Le reste : « most of the time, you
   want Claude to decide ». *best-practices § Deterministic and non-deterministic instructions.*
4. **Règles propres à une partie du code : `.claude/rules/` avec `paths:`**, chargées seulement quand Claude
   touche ces fichiers. Procédures longues : skills (seule la description est chargée d'office). *best-practices §
   Scope rules, § Put team procedures in skills.*
5. **Un sous-agent coûte des jetons et souvent du temps** : « a fresh subagent first has to gather context your
   conversation already had, so it can end up slower ». Il ne donne pas une meilleure réponse, sauf comme relecteur
   neuf. Garder dans la même conversation les phases qui partagent du contexte (planifier, coder, tester).
   *best-practices § Know what subagents cost ; sub-agents § Choose between subagents and main conversation.*
6. **Effort : `medium` par défaut sur tous les modèles 5.x**, « plenty for everyday feature work » ; `high` pour
   les cas délicats ; `max` « tends to overthink ». Fable n'est jamais le modèle par défaut. *best-practices §
   Change the model and effort ; model-config § Adjust effort level.*
7. **Cache** : 1 h pour la conversation principale sur abonnement, 5 min pour les sous-agents et workflows (réglable
   par `subagentPromptCacheTtl`). *prompt-caching § Which TTL each request gets.*
8. **Compaction automatique vers 400 000 jetons par défaut** sur les modèles à 1 M, réglée par Anthropic « pour
   réduire le coût des longues sessions ». `/clear` entre deux tâches sans rapport ne coûte rien.
   *model-config § Compaction near 400K ; costs § Manage context proactively.*
9. **Conseils devenus inutiles** (tableau « What you can stop doing ») : gérer le contexte agressivement, déléguer
   pour protéger le contexte, déléguer pour une meilleure réponse, écrire « continue, ne t'arrête pas », mettre
   IMPORTANT ou des majuscules. « Lines like that are more likely to cause over-work than fix a stall. »

## 3. Ce qui, chez nous, coûte ou freine

| Chez nous | Ce que dit la doc | Effet |
| :- | :- | :- |
| CLAUDE.md racine + `.claude/CLAUDE.md` : 285 lignes très longues, **29 600 caractères ≈ 8 000 jetons** | < 200 lignes courtes (point 1) | Relu à **chaque requête de chaque session et de chaque agent** (≈ 5 à 8 agents par tranche, ≈ 60 par audit) |
| La moitié du fichier (14 500 car.) est le § « Sessions cloud » : pilote, file, plafonds, règles d'économie, citations datées | Seulement ce que Claude ne peut pas deviner | Les règles d'économie coûtent elles-mêmes ≈ 4 000 jetons par requête, partout ; un `executant` n'en a que faire |
| Une session qui reçoit un go **ne code pas** : elle lance une orchestratrice, qui lance `/tranche` (executant → testeur → corrections → conseil Fable → relecteur Fable), puis crée la session de la tranche suivante ; un pilote tient la file | Garder planifier-coder-tester ensemble ; un agent neuf doit tout redécouvrir (point 5) | Chaque tranche repaie le démarrage d'une session cloud complète, puis chaque agent relit la spec et les fichiers déjà lus par le précédent. C'est le plus gros poste, et ce qui me freine le plus |
| Retouche de trois fichiers : `executant` + `testeur` obligatoires | Idem | Deux agents pour ce que la session ferait en trois éditions |
| `relecteur` en **Fable, effort high**, après chaque tranche | `medium` par défaut ; Fable sur choix explicite (point 6) | Le modèle le plus cher, un cran au-dessus du défaut, à chaque tranche |
| `directeur-artistique`, `critique-design`, `maquettiste` en effort high ; planche obligatoire pour tout changement d'apparence | Idem | Trois ou quatre agents, dont deux Opus, même pour un petit ajustement |
| `autoCompactWindow: 500000` (« filet ») | Le défaut est 400 000, réglé pour coûter moins (point 8) | Le filet fait **payer plus** que le défaut, à l'inverse du but |
| Passation écrite obligatoire avant 200 000 jetons | Compaction automatique ; `/clear` entre tâches | Rituel d'écriture et de relecture à chaque passage de main |
| « Un agent n'attend pas plus de 5 min, son cache expire » | Vrai pour un sous-agent, faux pour la session principale (1 h) (point 7) | Découpages inutiles côté session principale |
| « Ne pas s'arrêter », « Finishing work » | Conseil retiré ; `/goal` ou un hook `Stop` si besoin (point 9) | Pousse au sur-travail |
| Hook `UserPromptSubmit` qui affiche un rappel à chaque message | Un hook n'est utile que s'il applique quelque chose (point 3) | Coûte à chaque message, ne bloque rien |
| « Jamais pousser sur main », « jamais `git add -A` », « jamais `--force` » : des phrases | Hook ou interdiction (point 3) | Rien ne garantit la règle, et elle prend de la place dans le fichier |
| Suite complète (21 400 tests) en 32 morceaux confiés à plusieurs sessions Sonnet qui attendent | Une commande de fond ne lance aucun agent | Des sessions payées pour regarder tourner un script. Le dépôt est public : GitHub Actions est gratuit et peut découper la suite en parallèle sans un seul jeton |

Exemple mesuré dans cette session : chacun des trois agents Sonnet qui a lu cinq à dix pages de documentation a
consommé **≈ 145 000 jetons** pour 10 à 15 appels d'outils. Un agent coûte son contexte multiplié par ses tours.

**Ce qui était déjà juste** et reste : les skills dormants (`disable-model-invocation`, gratuits), `testeur` et
`chercheur` en Haiku, la lecture des gros documents par section, la sortie verbeuse des tests confiée à un agent,
le go avant de coder, `main` et `firestore.rules` réservés à Timothée.

## 4. Proposition

### 4.1 Le fonctionnement, en six règles

1. **Une session fait son lot de bout en bout et code elle-même** : spec, code, tests, commit, ligne d'Avancement.
   Plus de session orchestratrice qui ne code pas, plus de chaîne de sessions, plus de pilote ni de file à tenir.
2. **Agents seulement là où ils rapportent** : sortie de tests longue (`testeur`, Haiku), relecture neuve en fin de
   lot (`relecteur`), travail parallèle vraiment indépendant. La session juge elle-même quand.
3. **Une tâche nouvelle sans rapport = une session neuve** (ou `/clear`). Pas de passation écrite au-delà de la
   ligne d'Avancement de la spec, qui sert de toute façon.
4. **Le go reste** : un lot se code sur un go explicite de Timothée ; `main` sur son ordre du moment ;
   `firestore.rules` publié par lui. Ces deux interdits deviennent des **garde-fous techniques** (§ 4.3), plus des
   phrases.
5. **Planche seulement pour un nouvel écran ou une refonte** ; un ajustement visuel se fait, se capture et se
   montre.
6. **Questions** : la session tranche ce qui se défait facilement, et demande le reste à Timothée.

### 4.2 Le CLAUDE.md

Cible : **≈ 120 lignes, ≈ 8 000 caractères** (le quart de l'actuel).

- **Reste** : stack, commandes, architecture (pièges Firestore REST, `sw.js`, interrupteur du back-office,
  Vercel `main` seul), formats `.cho`, les règles dures en une ligne chacune, les tests (trois appareils, quatre
  dispositions), l'adresse des docs de référence.
- **Part dans `.claude/rules/` avec `paths:`** (chargé seulement quand on touche ces fichiers) : chants et 简谱
  (`content/songs/**`, `public/jianpu/**`, `scripts/jianpu/**`, `scripts/cho/**`), tests Playwright (`tests/**`,
  `playwright.config.ts`), PWA (`public/sw.js`), permissions (`src/lib/access.ts`, `firestore.rules`).
- **Part dans un document lu à la demande** (`docs/fonctionnement.md`) : environnement cloud, agent-desktop,
  agent-browser, sessions parallèles, suite complète.
- **Disparaît** : plafonds de chantiers, réveils du pilote, file, passation à 200 000, règle des 5 minutes,
  « ne pas s'arrêter », aiguillage détaillé des skills (`.claude/CLAUDE.md` passe de 4 800 à ≈ 600 caractères :
  les descriptions des skills font déjà l'aiguillage). Les dates et citations restent dans l'historique git.

### 4.3 Réglages (`.claude/settings.json`)

- **Retirer `autoCompactWindow: 500000`** (retour au défaut, 400 000, moins cher).
- **Retirer le hook `UserPromptSubmit`** (le rappel).
- **Ajouter un hook `PreToolUse`** qui refuse `git push` vers `main`, `push --force`, la suppression de branche,
  `git add -A` et `git add .`. Garantie réelle, zéro jeton tant qu'il ne bloque rien.
- **Option plus solide** : protéger `main` sur GitHub (fusion par pull request seulement). La mise en ligne devient
  « Timothée clique sur Merge », un ordre qu'aucune session ne peut se donner. Elle vaudrait aussi pour les fils de
  Projects, qui n'exécutent pas les hooks du dépôt.

### 4.4 Agents et modèles

| Agent | Aujourd'hui | Proposé |
| :- | :- | :- |
| `relecteur` | Fable, high, chaque tranche | **Opus, medium, une fois par lot** (Fable sur demande pour un cas qui résiste) |
| `directeur-artistique`, `critique-design` | Opus, high | Opus, **medium** |
| `maquettiste` | Sonnet, high | Sonnet, **medium** |
| `executant` | Sonnet, medium | Inchangé, pour les grosses modifications mécaniques seulement |
| `testeur`, `chercheur`, `regard` | Haiku / Sonnet | Inchangés, plus **`omitClaudeMd: true`** (leur consigne se suffit) |
| Workflow `/tranche` | Obligatoire pour toute tranche | Gardé comme outil, plus comme passage obligé |

### 4.5 Tests

- La session lance elle-même les specs qu'elle touche (trois appareils), en tâche de fond ou par le `testeur`.
- **Suite complète dans GitHub Actions** (gratuit pour un dépôt public, découpée en parallèle, rapport en
  artefact), au lieu de 32 morceaux confiés à des sessions. C'est un lot à part : il faut vérifier qu'elle tourne
  sans secrets (les tests simulent déjà Firebase).

### 4.6 Connecteurs (facultatif, réglage de ton compte)

Figma, Notion, Todoist et Google sont branchés sur ton compte : leurs consignes se chargent dans chaque session
de code. Le réglage du dépôt (`disableClaudeAiConnectors`) **n'agit pas en session cloud** (mcp § Disable
claude.ai connectors). Seul levier : déconnecter ceux dont tu ne te sers pas, sur claude.ai/customize/connectors.
Gain modeste ; à toi de voir selon ton usage dans le chat.

## 5. Mesurer avant et après

Dans une session Claude Code sur ton Mac (terminal ou appli de bureau) :

- `/usage` : répartition de ta consommation par skill, sous-agent et serveur MCP, avec une recommandation pour
  tout poste au-dessus de 10 % ;
- `/context all` : ce qui occupe le contexte au démarrage ;
- `/doctor prompt-audit` : consignes périmées ou contradictoires dans CLAUDE.md, rules, skills et agents.

Un relevé avant la refonte, un autre après deux ou trois lots.

## 6. Décisions à prendre

1. **Fonctionnement** : la session fait son lot de bout en bout (recommandé) ; ou garder pilote, orchestratrices
   et `/tranche` ; ou essayer **Projects** (bêta : un coordinateur lance des fils, avec mémoire de projet et
   tableau de suivi, ce qui remplace le pilote, mais ses fils n'exécutent pas les hooks du dépôt).
2. **Relecteur** : Opus medium une fois par lot (recommandé), ou Fable high à chaque tranche comme aujourd'hui.
3. **Garde-fou de `main`** : hook seul (recommandé pour commencer), ou hook + protection GitHub (fusion par PR).
4. **Suite complète dans GitHub Actions** : à spécifier comme lot à part (recommandé), ou garder les sessions.
5. **Planche** : seulement pour un nouvel écran ou une refonte (recommandé), ou pour tout changement d'apparence.

**Décisions de Timothée (11/12/2026)** : « go, je pense que c'est mieux d'avoir fable en relecteur, sinon pour les
autres recommandations je suis ok ». Donc : 1, la session fait son lot de bout en bout ; 2, **le `relecteur` reste
Fable** (modèle et effort high inchangés), mais passe **une fois par lot** au lieu de chaque tranche ; 3, garde-fou par
hook ; 4, suite complète dans GitHub Actions, lot AX à spécifier ; 5, planche seulement pour un nouvel écran ou une
refonte.

## 7. Mise en œuvre, sur go

Un seul lot, dans cette session, sans agent : réécrire le CLAUDE.md et `.claude/CLAUDE.md`, créer les quatre
fichiers de `.claude/rules/` et `docs/fonctionnement.md`, ajuster les agents et `settings.json`, alléger
`docs/orchestration.md` et le § État de la feuille de route. Contrôle : chaque règle supprimée est soit dans un
autre fichier, soit listée ici comme retirée ; le hook est essayé sur un faux push vers `main`.

## 8. Avancement

- **11/12/2026, fait** (branche `sous-domaines`, une session, sans agent) :
  - `CLAUDE.md` : 24 800 → 8 400 caractères (105 lignes) ; `.claude/CLAUDE.md` : 4 800 → 1 000.
  - `.claude/rules/` : `chants.md`, `tests.md`, `pwa.md`, `permissions.md`, chargés seulement avec leurs fichiers.
  - `docs/fonctionnement.md` : déroulé d'un lot, sessions parallèles, tests et suite complète, agent-desktop,
    agent-browser, dépenser moins.
  - `.claude/settings.json` : `autoCompactWindow` et le rappel `UserPromptSubmit` retirés ; hook `PreToolUse`
    `.claude/hooks/garde-git.py` (push vers `main` → confirmation de Timothée ; `--force`, suppression de branche,
    `git add -A`/`.`/`-u`, `commit -a` → refusés). Essayé sur vingt commandes types, puis en direct (`git add -A
    --dry-run` refusé).
  - Agents : `omitClaudeMd: true` pour `testeur`, `chercheur` (commandes graphify recopiées dans sa consigne),
    `regard` ; effort `medium` pour `directeur-artistique`, `critique-design`, `maquettiste` ; `relecteur` « une
    fois en fin de lot ». `/tranche` : relecture seulement avec `relire: true`.
  - `docs/orchestration.md` (§ 1, 3, 5, 6), `docs/reference-technique.md`, feuille de route (AW, AX, § « Fonctionnement
    depuis le 11/12/2026 ») mis à jour.
  - Branche : **`sous-domaines` devient la branche de travail commune** (Timothée, 11/12/2026 : « on va travailler
    sur celle là ») ; `claude/corrections-design` n'avance plus depuis le 29/11.
- **12/12/2026, relecture adversariale** : le garde-fou git laissait passer dix formes (`git checkout main && … && git
  push`, `git switch main; git push origin HEAD`, `--all`, une parenthèse, `&`, `then`, `--no-pager`, `-uf`, `git branch
  -d`, `git add -Av`). Réécrit : la commande se découpe en mots comme le fait le shell (un message de commit ou le
  corps d'un heredoc n'est pas une commande), chaque mot `git` ouvre une sous-commande, la branche où la commande
  passe compte pour un push sans cible. 54 formes rejouées à vide dans `tests/garde-git.spec.ts`.
- **Reste** : mesurer avec `/usage` et `/doctor prompt-audit` dans une session sur le Mac ; spécifier AX.

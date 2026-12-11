# Fonctionnement des sessions

À lire à la demande, par section. Les règles qui valent pour toute session sont dans `CLAUDE.md` ; ce fichier garde
ce qui ne sert que de temps en temps. Refonte du 11/12/2026 (`docs/spec-refonte-fonctionnement.md`, décidée par
Timothée) : fin du pilote, de la file des chantiers, des sessions orchestratrices et des passations écrites.

## Un lot, de bout en bout

1. Timothée demande. La session fait la planche si c'est un nouvel écran ou une refonte, puis la spec et ses
   tranches, et pose les questions.
2. Go. **La même session code**, tranche par tranche : code, tests touchés sur les trois appareils, captures si
   l'interface change, commit, ligne datée dans le § Avancement de la spec (avec la durée des tests), push.
3. Une grosse tranche mécanique et bien décrite peut partir à l'`executant` (ou par `/tranche`) ; une suite longue au
   `testeur`. La session lit le bilan et regarde elle-même ce qui compte.
4. Fin du lot : le `relecteur` (Fable) relit le diff du lot entier ; specs du lot et des pages touchées ; ligne
   d'index de la feuille de route ; on dit à Timothée ce qu'il peut vérifier en local.

La session passe à une session neuve quand elle change de sujet, pas à un nombre de jetons fixe : la compaction
automatique (vers 400 000 jetons, réglage par défaut) suffit pour un long lot. Le § Avancement de la spec dit où on en
est ; rien d'autre à écrire.

## Lancer une autre session

Pour un chantier vraiment parallèle (`create_session`) : `source_revision` et `outcome_branch` = `sous-domaines`
(branche commune), modèle Opus, une consigne courte (la spec, la section à lire, ce qui reste). Cinq sessions de code au plus en
même temps (`list_sessions` pour compter). Deux sessions peuvent travailler dans un même fichier si elles sont dans
des zones différentes : ajouts courts, aucun reformatage, `git pull --rebase` avant de coder, avant les tests finaux
et avant de pousser ; en cas de conflit dans un § Avancement, garder les deux lignes.

## Tests

- Chromium pour Playwright, s'il manque : `npx playwright install chromium` sur le Mac,
  `npx playwright install --with-deps chromium` en session cloud.
- Une tranche : les specs qu'elle touche et leurs voisines (celles qui lisent un fichier du diff par texte), sur les
  trois appareils ; après des corrections, seulement celles qui avaient échoué.
- **Suite complète** (≈ 21 400 tests, ≈ 8 h) : une fois, quand les chantiers en cours sont finis et avant une mise en
  ligne. Méthode actuelle : trente-deux morceaux (`--shard=k/32 --workers=2 --trace off`), un serveur neuf par
  commande ; détail et dernier résultat : `docs/tests/suite-2026-11-13-synthese.md`. Un lot à part doit la passer dans
  GitHub Actions (gratuit pour un dépôt public, aucun jeton) : voir la feuille de route.

## Regarder l'écran réel

- **agent-desktop**, en session cloud seulement (bureau Linux ; Timothée, 15/11/2026 : « J'autorise toutes les
  sessions à installer agent-desktop ») : le regard sur l'écran réel se fait avec agent-desktop, sur `next dev` de la branche. Installation : `npm install -g
  agent-desktop`, `apt-get install -y at-spi2-core openbox` (fait d'avance par le script de l'environnement, permis
  dans `.claude/settings.json`). Recette : `docs/spec-corrections-interface.md` § « Tranches et ordre » et
  `docs/parcours-oeil-2026-11-14.md` § Vérification. Compte invité de Timothée (14/11/2026) : lecture seule (la vraie
  base est partagée), identifiants hors dépôt, à lui demander.
- **Safari d'iPhone et d'iPad : le simulateur iOS** (Timothée, 11/12/2026 : « on va passer en local du coup avec
  xcode pour que ce soit le plus fiable possible »). Session **locale** dans Claude Desktop sur le Mac (Xcode et la
  plateforme iOS installés) : Claude lance `npm run dev`, ouvre l'adresse dans le Safari d'un iPhone ou d'un iPad
  simulé et le pilote ; le volet Simulateur montre l'écran en direct (doc d'Anthropic : « Test iOS apps in the
  simulator », bêta publique). Claude demande l'accord de Timothée la première fois qu'il prend la main sur un
  appareil. Appareils simulés seulement : le vrai iPhone, Timothée le regarde lui-même. Remplace `agent-browser`
  (règle du 06/12/2026, jamais essayée).

## Dépenser moins

Ce que dit la documentation d'Anthropic (détail et sources : `docs/spec-refonte-fonctionnement.md` § 2) :

- Chaque requête relit tout le contexte : une session chargée de trois sujets les repaie à chaque tour du quatrième.
  Session neuve (ou `/clear`) entre deux sujets sans rapport.
- Un agent coûte son contexte multiplié par ses tours, et doit redécouvrir ce que la session savait déjà : il sert
  pour le parallèle, une sortie verbeuse, une relecture neuve, pas pour « protéger le contexte ».
- Cache : une heure pour la session principale, cinq minutes pour un sous-agent ou un workflow.
- Effort `medium` par défaut ; `high` pour un cas délicat (le `relecteur` y reste, choix de Timothée).
- Mesurer, dans une session sur le Mac : `/usage` (part de chaque agent, skill et connecteur), `/context all`,
  `/doctor prompt-audit` (consignes périmées ou contradictoires). Contexte de départ des agents :
  `python3 scripts/mesure-contexte-agents.py` (`docs/orchestration.md` § 7).

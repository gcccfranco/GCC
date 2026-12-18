# CLAUDE.md — GCC Louange

Site de partitions de louange de l'église GCC, qui devient « GCC », l'app de l'église (vision :
`docs/intent/vision-site.md`). Suivi : `docs/feuille-de-route.md` (court ; l'historique de `docs/archive/` se lit par
`grep`, jamais en entier) et une spec par lot, `docs/spec-*.md`. Détail technique : `docs/reference-technique.md`, par
section. Environnement cloud, outils de regard, sessions parallèles, suite complète : `docs/fonctionnement.md`.

Stack : Next.js 16 (App Router) · TypeScript · Tailwind CSS + shadcn/ui · Firebase Auth + Firestore · Vercel

## Commandes
```bash
npm run dev          # Serveur de développement
npm run build        # build:index + next build
npm run build:index  # glyphes, songs-index.json, harmonie (détail : référence § Build)
npm run validate     # Valide les fichiers .cho (métadonnées, parsing)
npm run lint         # ESLint (flat config, eslint.config.mjs) ; échoue au premier avertissement
npx tsc --noEmit     # Vérification TypeScript (c'est ce que fait la CI, avec validate)
npm test             # Playwright (tests/), next dev sur :3100 ; npm test -- tests/x.spec.ts pour une spec
npm run jianpu:audit <slug>     # planche d'audit visuel d'une 简谱
python3 scripts/build-fonts.py  # polices chinoises, après tout ajout de texte chinois (Vercel ne peut pas le lancer)
```
Une seule suite Playwright à la fois (ports 3100 à 3103). Commandes de test rares : référence § Tests.

## Vérifier son travail
- tsc, lint, `npm run validate` pour un `.cho`, puis les specs Playwright touchées et leurs voisines, **sur les trois
  appareils** (ordinateur, téléphone, tablette). Règles des tests : `.claude/rules/tests.md`.
- **Régime de test d'un lot** (Timothée, 17/12/2026 ; l'emporte sur les deux lignes voisines) : pendant le travail, tsc, lint et les specs touchées sur téléphone et tablette seulement ; une seule passe sur les cinq dispositions à la fin du lot, avant la relecture ; à l'œil, iPhone et iPad seulement, dans le simulateur.
- Toute modification d'interface se regarde à l'œil, une capture par disposition au moins : téléphone, tablette
  portrait, tablette paysage, ordinateur, plus 1 440 px pour une page de lecture.
- Tester sur au moins un chant FR et un chant ZH avant de valider une étape.
- **Bonne version** (Timothée, 18/12/2026) : ce qui se montre et se teste, c'est la Navigation 2.0 (`NEXT_PUBLIC_NAVIGATION_2=1` ; specs par `BASE_URL_NAV2`) ; le serveur de test par défaut montre l'ancienne navigation.
- **Safari d'iPhone et d'iPad** : dans le simulateur iOS (Xcode), par le volet Simulateur de Claude Desktop, pour ce
  qui touche à l'iPhone ou à l'iPad (zones sûres, plein écran, app installée, gestes) et en fin de lot.

## Architecture : ce que le code ne dit pas
- **Chants** : `.cho` (ChordPro) dans `content/songs/`, parsés au build → `public/songs-index.json` (liste, recherche
  côté client). Nouveau chant : `docs/chants/00-nouveau-chant.md`. Format : `.claude/rules/chants.md`.
- **Setlists, profils, annonces** : Firestore, `src/lib/firebase/`, **par l'API REST seulement** (`fetch` + token
  Firebase Auth). Jamais le SDK WebChannel côté navigateur (bloqué sur certains réseaux) ; seul `firebase/auth` sert.
- **Comptes et rôles** : `users/{uid}` ; permissions client dans `src/lib/access.ts`, miroir serveur dans
  `firestore.rules`, toujours en double (`.claude/rules/permissions.md`).
- **Interrupteur du back-office** : `BACK_OFFICE` (`src/lib/backOffice.ts`), ouvert en local et en ligne ; toute
  nouvelle fonction de back-office passe derrière. Local et en ligne partagent **le même Firestore**.
- **Planning** : Google Sheet public lu en CSV (`src/lib/planning/sheets.ts`) + données statiques (`data.ts`).
- **PWA** : `public/sw.js` (push + cache hors ligne), cache versionné à la main (`.claude/rules/pwa.md`).
- **Hébergement** : Vercel, **seul `main` se déploie** ; `vercel.json` coupe les Previews (Timothée, 31/10/2026 :
  ne pas les réactiver). Une branche se vérifie en local.
- **Routes API** : toutes sous `src/app/api/` (liste : référence § Routes API).
- **Couleurs** : le CSS fait foi (`globals.css` : `--chord-color`, `--sec-*`, `--jianpu-color`).

## Règles
- **Go** : un lot se code sur un go explicite de Timothée, donné **après** la spec (« go », « feu vert », « vas-y pour
  le lot N ») ; une phrase au futur ou au conditionnel décrit un plan. Le go vaut pour toutes les tranches du lot, pas
  pour le lot suivant ni pour une mise en ligne. Dans le doute, demander « go pour le lot N ? ».
- **`main` = le site en ligne** : n'y pousser que sur un ordre explicite de Timothée, donné au moment même (un « oui »
  à une autre question n'en est pas un). Le hook `.claude/hooks/garde-git.py` lui demande de confirmer chaque push
  vers `main` et refuse `push --force`, la suppression de branche et l'indexation en bloc.
- **`firestore.rules`** se publie à la main par Timothée : le lui dire à chaque modification.
- **Git** : branche de travail commune **`sous-domaines`** (Timothée, 11/12/2026) ; une session qui a reçu une autre
  branche bascule dessus avant de travailler ;
  `git pull --rebase` avant chaque push ; indexer par nom ; un commit par lot ou par tranche, message en français.
  Ne jamais commiter `next-env.d.ts` ni `tsconfig.json` réécrits par un serveur de test, `test-results/`, `.next*/`.
  Un fichier sous `.claude/` s'indexe avec `git add -f`.
- **Dépôt public** : aucun nom réel de membre dans les tests, fixtures, specs ou commits.
- **Où travailler** (Timothée, 11/12/2026) : **en local**, dans une session Claude Desktop sur son Mac, pour avoir le
  simulateur iOS, le plus fiable. Une session cloud n'a ni Mac ni simulateur : elle le dit.
- **Base et secrets** : les tests ne touchent jamais la vraie base (partagée avec le site en ligne) ni de vraies
  notifications : tout se simule (`tests/helpers/fakeSession.ts`). Pour regarder l'app à l'œil, Timothée se connecte
  lui-même (aucun mot de passe tapé par Claude) et rien ne s'écrit dans la base. En session cloud, seules les
  variables `NEXT_PUBLIC_*` existent.
- **Gestes sur les quatre systèmes** (Windows, Android, iOS, macOS) : raccourcis par les évènements du navigateur
  (copy, paste), jamais par ⌘ seul ; Suppr et ⌫ font la même chose ; tout ce qui s'offre au survol a un équivalent au
  toucher ; les libellés disent ⌘ sur Apple, Ctrl ailleurs.
- **Design** : un nouvel écran ou une refonte commence par une planche (`/planche` : pistes aux trois tailles,
  recommandation marquée, questions), puis la spec, puis le code sur go. Un ajustement visuel se fait, se capture et
  se montre. Direction : « Sobre sur crème », à garder sobre mais moins fade et moins « document ». Zones gelées sauf
  demande explicite : `docs/audit-ui-apple-design.md` § 2 « Restent gelés ».
- **Questions** : trancher soi-même ce qui se défait facilement, en l'écrivant dans la spec (« décision déléguée,
  JJ/MM », avec la raison) ; demander à Timothée ce qui est difficile à défaire ou sort de ses décisions.
- **« Église » / « église »** (Timothée, 12/12/2026) : « Église » seulement comme nom d'écran (onglet, titre, renvoi à la page) ; « l'église » en minuscule dans toute phrase.
- **Ménage** (Timothée, 16/12/2026 : « ça va utiliser tout mon stockage sur mon mac ») : une session supprime ce qu'elle a créé dès qu'elle n'en a plus besoin (`test-results/`, `.next-coupe/`, `.next-retrait/`, `.next-nav2/`, builds de mesure, copies du dépôt, captures et films d'essai) et arrête ses serveurs ; jamais ce qu'elle n'a pas créé ; à la fin, elle dit la place libérée.
- Une nouvelle consigne durable de Timothée s'écrit ici, en une ligne, pas seulement en mémoire.

## Travailler économe (Timothée : « be limit usage aware »)
- **Une session fait son lot de bout en bout** et code elle-même : spec, code, tests, commit, ligne d'Avancement de
  la spec. Une tâche nouvelle sans rapport se fait dans une session neuve.
- **Agents** (`.claude/agents/`) seulement quand ils rapportent : `testeur` (Haiku) pour une suite longue,
  `chercheur` (Haiku) pour une recherche large, `executant` (Sonnet) pour une grosse modification mécanique, `regard`
  pour trier beaucoup de captures, `relecteur` (Fable) **une fois en fin de lot**, l'équipe design pour une planche.
  Un sous-agent garde son cache 5 minutes (la session, une heure) : une attente longue se fait dans la session ou en
  tâche de fond.
- **Workflows** : `/planche`, `/tranche` (outil, pas passage obligé), `/verifier-constats` ; `/audit-code`
  (≈ 60 agents) sur demande de Timothée seulement. Plus de trois agents à la fois : l'annoncer d'abord à Timothée.
- Un document de plus de 30 000 caractères se lit par section (`grep -n '^#'`, puis la plage).
- Cinq sessions de code au plus en même temps (accord de Timothée du 12/11/2026). Quand la limite des 5 h approche,
  ralentir plutôt que la faire tomber.

## Comportement
- « This code base is yours: what it's for and how it's built are your call, and you'll keep building it »
  (Timothée, 12/11/2026).
- Expliciter ses hypothèses ; devant un flou ou plusieurs lectures possibles, les nommer et demander.
- Le minimum de code qui résout le problème ; rien de spéculatif, pas d'abstraction pour un seul usage.
- Changements chirurgicaux : ne toucher que le nécessaire, suivre le style existant ; du code mort repéré se signale,
  ne se supprime pas.
- Des critères de succès vérifiables avant de commencer.

## Outils du dépôt
- Pas d'issues GitHub : suivi dans `docs/feuille-de-route.md` et une spec par lot ; `CONTEXT.md` et `docs/adr/` à la
  racine, créés au besoin.
- **graphify** (`graphify-out/`, reconstruit au démarrage d'une session cloud) : pour un symbole, `graphify explain
  "<Symbole>"` ; entre deux symboles, `graphify path "<A>" "<B>"` ; pour un chemin, un texte ou un libellé,
  `git grep -n`. Après une modification de code : `graphify update .`.

## Compact instructions
Garder : la spec et la tranche en cours, les décisions de Timothée et leurs mots, les commits faits, les tests lancés
et leur résultat, ce qui reste à faire.

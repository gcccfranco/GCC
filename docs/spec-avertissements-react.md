# Spec — Lot « avertissements React » : zéro avertissement ESLint, règles passées en erreur

- **Demande** : Timothée, 12/12/2026, après le compte rendu de la relecture adversariale (« 165 avertissements, aucun
  traité dans cette session ») : « et les avertissements ? », puis **« oui go pour le ménage des 26 et pour les
  134 »**. Le go vaut pour ce lot ; rien ne part sur `main`.
- **Statut** : spec écrite le 12/12/2026 en session cloud, après le go. Branche `sous-domaines`.
- **Hors lot** : toute refonte du lecteur (`PerformanceMode.tsx`), tout changement visible ; le React Compiler
  lui-même (non activé, et ce lot ne l'active pas).

## 1. Constat

`npm run lint` : 0 erreur, **165 avertissements** au 12/12/2026 (`de86844`, inchangé par la relecture).

| Famille | Nombre | Règle |
| --- | --- | --- |
| Ménage | 31 | 21 variables ou imports inutilisés, 5 `exhaustive-deps`, 2 `<img>`, 1 `alt` (PDF), 1 directive morte, 1 export anonyme |
| React Compiler | 134 | `set-state-in-effect` 64, `refs` 56, `immutability` 6, `purity` 4, `error-boundaries` 4 |

(Le compte rendu disait « 26 » : c'était 31, les 5 `exhaustive-deps` comptés à part.)

`eslint.config.mjs` tient les cinq règles React Compiler en avertissement « le temps de refactorer » ; il y en avait
une trentaine quand ce commentaire a été écrit. Un avertissement n'arrête rien : il s'en ajoute à chaque lot.

Les 134 tiennent dans 51 fichiers, dont deux portent 55 : `DemiPage.tsx` (32, dont 22 pour une seule expression) et
`PerformanceMode.tsx` (23).

## 2. Objectif et critères de succès

1. `npm run lint` : **0 erreur, 0 avertissement**.
2. Il ne s'en ajoute plus : `npm run lint` devient `eslint . --max-warnings 0` (il échoue au premier avertissement),
   et le bloc d'`eslint.config.mjs` qui tenait les cinq règles `react-hooks/*` en `warn` disparaît (elles reprennent
   le réglage d'`eslint-config-next` : erreur). La CI ne lance que `tsc` et `validate` (`CLAUDE.md` § Commandes) :
   cela n'arrête donc que la session qui lance `npm run lint` (§ 6, question ouverte).
3. `npx tsc --noEmit` : 0 erreur.
4. Aucun changement visible : les specs voisines de chaque fichier touché passent sur les trois appareils, sans test
   modifié autrement que pour un import inutilisé.
5. Chaque `eslint-disable` ajouté porte sa raison sur la même ligne, et le total est compté ici (§ 5).

## 3. Méthode, par motif

Le but n'est pas de faire taire la règle mais d'écrire ce qu'elle demande, là où cela ne change pas le comportement.

**A. « Dernière valeur » dans une ref, écrite pendant le rendu** (`xRef.current = x`, 24 endroits). La déclaration
reste, seule l'écriture change : `useInsertionEffect(() => { xRef.current = x; })`. Un effet d'insertion passe avant
tous les effets de mise en page et toutes les refs d'élément du même rendu, enfants compris : ce qui lit la ref dans
un gestionnaire, une minuterie ou un effet voit la même valeur qu'avant. Seule une lecture **pendant le rendu**
verrait l'ancienne, et c'est justement ce que la règle interdit. Pas de hook partagé (essayé, `useDernier`) : ESLint
ne sait une ref stable que si elle vient de `useRef` dans le composant, et il aurait fallu l'ajouter aux dépendances
d'une dizaine d'effets (décision déléguée, 12/12).

**B. Lecture d'une ref pendant le rendu** : un état à la place. `DemiPage` (la dernière coupe valide, gardée pendant
le glissement : 22 avertissements pour cette seule expression), `SetlistForm` (« l'équipe a déjà existé »),
`useMetronome` (le store de la position, créé une fois : `useState(creerPosStore)`).

**C. `setState` dans un effet** (64) :
- *remis à zéro quand une prop change*, *dérivé d'autres valeurs* → réglé pendant le rendu, sur la valeur précédente
  gardée en état (motif documenté par React) : `Navbar`, `ReportDialog`, `HarmonieDuChant`, `Notifier` (×2),
  `PlanningGrille`, `StatistiquesClient`, `PanneauMetronome`, `PageAccords`, `useZoneAssezLarge` ;
- *lu du navigateur après le montage, jamais réglé ensuite* → `useSyncExternalStore`, comme le dépôt le fait déjà à
  quinze endroits ; deux petits hooks partagés, `useMonte()` et `useLuAuNavigateur(lire, serveur)`
  (`src/hooks/useMonte.ts`) : `Navbar`, `MobileTabBar`, `PanneauOutils` (×2), `BarreRetourLecteur`, `Pupitre` (×2) ;
- *le reste est légitime* et garde son effet, avec une exception motivée (§ 5) : un chargement qui démarre dans
  l'effet, une valeur lue du stockage puis réglée par la personne, une mesure du rendu, une initialisation unique à
  l'arrivée des données. **Dans le lecteur**, toutes les remises à zéro restent des effets : l'ordre des effets y
  décide de la mise en page, et « aucun changement visible » passe avant.

**D. Pureté** (4) : le minuteur d'entraînement garde « maintenant » dans un état rafraîchi chaque seconde ; les deux
autres (`CustomizePanel`, `VoletHarmonie`) sont des faux positifs, l'appel part au toucher : exception.

**E. Immutabilité** (6) : `AncienTableau` (les séparateurs de mois se calculent avant la boucle), `PanneauChants`
(`scrollTo` au lieu d'écrire `scrollTop` sur la ref reçue), `useSelectionGrille` (la grille qui a la main se
reconnaît à son `useId`, plus à sa fonction), `DemiPage` (motif A) ; les deux du clavier du lecteur (`boutonIlot`,
`taper`, déclarées plus bas que `useEffectEvent`) sont des faux positifs : exception.

**F. `error-boundaries`** (4, `songs/[slug]/page.tsx`) : le `try` n'entoure plus que `loadSong`.

## 4. Tranches

| Tranche | Contenu | Vérification |
| --- | --- | --- |
| L0 | Ménage des 31 | specs dont un import change, et voisines |
| L1 | Hors lecteur | specs voisines par domaine |
| L2 | Lecteur : `DemiPage`, `PerformanceMode`, ses hooks, `PanneauMetronome`, `IndiceRappel` | specs du mode louange, sur les cinq dispositions |
| L3 | `npm run lint` à zéro avertissement toléré, `eslint.config.mjs`, Avancement | lint 0/0, tsc |

Pas de fichier source modifié pendant qu'une suite tourne (le serveur de test se recharge et fait échouer des tests
sans rapport : constaté le 12/12) : L1 à L3 ont été préparés dans une copie à part pendant la suite de L0.

## 5. Bilan et exceptions

Sur les 134 : **78 corrigés pour de bon**, **56 couverts par 53 exceptions motivées** (une ligne peut porter deux
avertissements).

| Règle | Exceptions | Raisons |
| --- | --- | --- |
| `set-state-in-effect` | 48 | chargement lancé par l'effet (12) ; lu du stockage, de l'adresse ou du navigateur après le montage, puis réglé par la personne ou figé (18) ; initialisation unique à l'arrivée des données (7) ; mesure du rendu (3) ; suivi ou remise à zéro laissés en effet, presque tous dans le lecteur (8) |
| `purity` | 2 | `Date.now()` et `Math.random()` appelés au toucher, pas au rendu |
| `immutability` | 2 | fonctions déclarées plus bas, appelées à la frappe |
| `refs` | 1 | une ref seulement transmise à `ref=` par une fonction de rendu |

Décision déléguée, 12/12 : des exceptions sur la ligne plutôt que la règle éteinte. La règle garde ainsi sa valeur
(un état remis à zéro ou dérivé dans un effet se règle mieux pendant le rendu : seize ont été réécrits), et chaque effet légitime dit
pourquoi il l'est. Si la règle gêne plus qu'elle n'aide, l'éteindre tient en une ligne d'`eslint.config.mjs`.

## 6. Questions ouvertes

- **Le lint dans la CI** : aujourd'hui seule une session le lance. Tant qu'il n'y est pas, « en erreur » n'arrête que
  la session qui lance `npm run lint`. À décider par Timothée (changer la CI se défait, mais c'est sa chaîne).

## 7. Avancement

| Date | Tranche | Commit | Tests | Notes |
| --- | --- | --- | --- | --- |
| 12/12/2026 | L0 — ménage des 31 | cbf91513 | 20 specs (celles dont un import change, et voisines) sur cinq dispositions : 1 694 passés, 253 sautés, 5 échecs qui sont un seul test (`agencement-v18-chants.spec.ts:75`) | Lint 165 → 134. L'échec ne vient pas du ménage : l'en-tête compte 384 chants, `public/songs-index.json` commité (généré le 29/10) en compte 383 (il lui manque 沙漠中的骆驼) ; index régénéré, le test passe 5/5. Index non commité : la régénération réécrit plus de mille lignes (artistes, liens), à faire par qui tient le répertoire. |
| 12/12/2026 | L1 — hors lecteur | e6a3b336 | tsc 0 ; suite ci-dessous | § 3 et § 5. |
| 12/12/2026 | L2 — lecteur | 1f42337b | tsc 0 ; essai rapide sur l'ordinateur (demi-page, métronome, entraînement, grille, accords) : 85 passés ; suite ci-dessous | § 3 et § 5. Safari d'iPhone et d'iPad : non vérifié (session cloud). |
| 12/12/2026 | L3 — zéro avertissement toléré | 989d2111 | `npm run lint` : 0 erreur, 0 avertissement ; tsc 0 | `eslint . --max-warnings 0` ; le bloc des cinq règles en `warn` retiré d'`eslint.config.mjs` ; `CLAUDE.md` § Commandes. Suite de L1 et L2 (26 specs du lecteur sur cinq dispositions, 22 specs des autres écrans sur trois appareils) lancée avant ce commit, bilan dans la ligne suivante. |
| 12/12/2026 | Suite de L1 et L2 | 7b513e49 | Lecteur, 26 specs, cinq dispositions (1 h 30) : 2 392 passés, 126 sautés, 19 échecs. Autres écrans, 22 specs, trois appareils (25 min) : 1 343 passés, 289 sautés, 9 échecs. `npm run lint` 0/0, tsc 0 | **Aucun échec ne vient du lot.** Les 28 se rangent ainsi. (1) `louange-reglages:123` « marge Chiffres » fr et zh, 10 : rouge connu depuis novembre (`spec-retouches-2026-11-21.md`). (2) `annotations-forscore` « (m) sortie à 8 s », 5 : le test ne connaissait pas l'envoi unique des réglages du compte 15 s après l'ouverture (`EnvoiReglagesCompte`, lot T5 du 11/12) ; test adapté (`users/<uid>/reglages/` n'est pas une écriture du crayon), rejoué 5/5. (3) `agencement-v18-chants:75`, 3 : index des chants commité en retard d'un chant, voir L0. (4) Sept cas rejoués deux fois sur la tête puis une fois sur le code d'avant le lot (`1f370d25`), **rouges à l'identique avant** : `pupitre-partitions:278` (téléphone : bouton Mode Louange large de 52 px au lieu de 44), `:365` (ordinateur, tablette couchée : Tab depuis Mode Louange n'atteint plus le bouton du sommaire), `:633` (téléphone, tablette : aucun `transform` vu pendant la bascule Liste / Partitions), `rappel-indice:178` (téléphone, 中文 : l'indice recouvre « Ensuite » en page 2), `louange-parcours-culte:86` (ordinateur : fermer Affichage par Échap change la page, 5 / 6 devient 6 / 7). Hérités d'autres lots, non corrigés ici : à reprendre. (5) Quatre instables, verts deux fois sur deux au rejeu : `ma-partition-traits:142`, `setlist-g:256`, `statistiques:253`, `dispositions-partition:1058`. |
| 12/12/2026 | Chantiers App Musiciens et refonte, sur le code final | (ce commit) | Les 34 specs ajoutées ou modifiées depuis `b8c6b9e` et pas encore rejouées après L1 et L2 (quatre de l'app Musiciens, `service-worker`, huit `navigation-2-*`, calendrier, évènements, salles, invités, `garde-git`, voisins), tous les appareils prévus (36 min) : 2 523 passés, 264 sautés, 1 échec | L'échec, `salles-liste:104` (ordinateur : le clic sur une salle n'a pas changé d'adresse), est une instabilité : 4 sur 4 au rejeu. Les 18 autres specs de ces chantiers étaient déjà dans la suite de la ligne précédente. Non couvert : Safari d'iPhone et d'iPad, règles Firestore sur la vraie base, suite complète (348 specs). |

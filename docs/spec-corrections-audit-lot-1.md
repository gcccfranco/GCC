# Corrections de l'audit, lot 1 : setlists, app Musiciens, mode louange

Go de Timothée le 30/12/2026 (« Go pour le lot 1 ») : corriger les 33 défauts de ce lot, avec leurs tests, et pousser sur
`sous-domaines` seulement. Rien vers `main`. Les numéros sont ceux de la liste de l'audit.

## Ce que le code exige désormais

1. **Une saisie en route n'est jamais perdue.** Quitter, publier, fermer une feuille ou revenir dans l'app garde ce qui
   est commencé ; « Terminé » reste sur la page tant que le changement n'est pas enregistré (n° 1, 7, 8, 9, 23, 61, 62, 145, 146, 166, 167).
2. **Deux écritures rapprochées se suivent** : la seconde attend la première et relit avant d'écrire (n° 19, 77).
3. **Une retouche ne remplace que ce qu'elle a lu** : si quelqu'un a changé le même champ entre-temps, un message le dit et
   rien n'est écrit (n° 76, 163).
4. **Un geste qui jette du travail demande d'abord, et dit sa portée** : « Défusionner », « Réinitialiser », « Tout
   effacer » (n° 4, 81).
5. **Un échec se voit et ne se fait pas passer pour un résultat** : lecture ratée ≠ liste vide, PDF jamais à trou, « Équipe
   prévenue » seulement si un appareil a reçu quelque chose (n° 22, 24, 78, 79, 80, 164, 165, 168, 169).
6. **Un chant que l'index ne connaît pas reste dans la setlist**, visible comme « introuvable » (n° 6).

## Décisions déléguées

- **30/12, n° 78** : un chant qui ne se charge pas arrête le PDF des partitions, le message le nomme. Raison : un PDF
  incomplet s'imprime sans qu'on s'en aperçoive. Un chant qui n'existe plus au répertoire ne se chargera jamais : le PDF
  part sans lui et le message le dit.
- **30/12, n° 79** : un envoi manuel qui n'a atteint aucun appareil ne lance pas le délai de 24 h, même si des comptes ont
  été trouvés. Raison : personne n'a rien reçu.
- **30/12, n° 166** : la feuille d'une ligne se ferme toujours pendant une écriture (pas de fenêtre bloquée si le réseau
  traîne) ; celle ouverte ensuite reste, et refuse d'écrire si sa ligne a bougé.
- **30/12, n° 8** : qui a quitté la page pendant « Publier » n'est pas ramené sur la setlist quand la publication finit.

## Avancement

- **30/12/2026, app Musiciens** : n° 1, 19 à 24, 108 (`tests/corrections-audit-musiciens.spec.ts`).
- **30/12/2026, éditeur** : n° 6 à 9, 80, 81, 167 à 170 (`tests/corrections-audit-editeur.spec.ts`).
- **30/12/2026, mode louange** : n° 4, 25, 60, 61, 62, 145, 146 (tests ajoutés à `annotations-forscore`, `louange-accords`,
  `louange-role-planning`, `ma-partition-reprise`).
- **30/12/2026, page de la setlist** : n° 76 à 79, 163 à 166 (`tests/corrections-audit-setlist.spec.ts`).
- Chaque test a été vu en échec sur l'ancien code. Aucun défaut écarté.
- **30/12/2026, relecture du lot** : six constats repris (historique qui retenait la retouche suivante, PDF bloqué par un
  chant retiré, mélange mis de côté qui suit la tonalité, formulaire de création, relecture de l'index, équipe notée
  prévenue à tort), un laissé : retoucher deux fois le même chant pendant la même écriture demande de réessayer, rien
  n'est perdu. Laissé aussi : un brouillon invisible peut rester si « Publier » échoue après le départ de la page ;
  le supprimer risquerait d'effacer une setlist publiée dont la réponse s'est perdue.
- **30/12/2026, passe finale du lot** (cinq dispositions, 2 574 tests réussis) : restaient `pdf-droits` (page d'un chant,
  réglé depuis par le lot 4) et des tests instables avant comme après le lot (`setlist-g`, `site-version-du-culte`,
  `ma-partition-reprise`).

## Suite du lot (go de Timothée le 30/12/2026 : « go pour la suite du lot 1 »)

Setlists seulement : n° 205, 274 à 286, 385 à 399, puis l'iPad (413, 415, 419, 420, 421). Hors de cette suite : 206 et
417 (corrigés par d'autres sessions), le mode louange et l'app Musiciens (lot 6).

### Ce que le code exige désormais

1. **La page d'une setlist attend l'enregistrement en route avant de lire** (n° 413).
2. **Une relecture ratée n'écrit rien** : la retouche le dit et la base ne bouge pas (n° 205). Un quota dépassé (429) se
   traite comme une absence de réseau : la copie de l'appareil sert, et reste à l'écran (n° 275).
3. **Ce qui n'a pas été lu se dit, avec « Réessayer »** : comptes de l'équipe, corbeille, setlists partagées, planning,
   chant de « Dernière phrase », historique entier (n° 276, 278, 280, 281, 282, 389, 390).
4. **Une opération qui échoue ne ferme pas ce qui permet de la refaire** : bandeau de la corbeille, ligne, fenêtre de
   suppression, liste déjà à l'écran (n° 277, 279, 391, 392).
5. **L'éditeur enregistre la dernière valeur, même remise comme avant**, sans attendre l'historique (n° 284, 285, 399).
6. **Sans réseau, la page Setlists montre les setlists gardées sur l'appareil** (n° 415).
7. **La zone de l'heure appartient à la barre d'outils** : les paroles ne passent plus dessous (n° 421).

### Décisions déléguées

- **30/12, n° 419** : une création quittée sans être publiée se garde sur l'appareil ; à la prochaine nouvelle setlist, un
  bandeau propose « La reprendre » ou « L'oublier ». Raison : une question à la sortie ne peut pas s'afficher sur le
  retour par le bord d'iOS.
- **30/12, n° 420** : la présidence ne choisit plus jamais une date passée ; sans séance à venir, la date ne bouge pas.
  Cause la plus probable : le trimestre de janvier n'était pas publié, donc ses séances n'étaient pas lues.
- **30/12, n° 398** : retirer la dernière section garde le comportement (tout le chant est joué), et l'éditeur l'écrit.
- **30/12, n° 421** : dans un navigateur, avec une zone sûre simulée, les boutons sont bien dessous ; c'est la bande
  au-dessus d'eux qui laissait voir les paroles. À confirmer sur l'iPad.

### Avancement

- **30/12/2026** : tous les numéros ci-dessus corrigés (388 l'était déjà par le lot). Tests :
  `tests/corrections-audit-suite.spec.ts`, vus en échec sur le code d'avant (sauf les deux de la Navigation 2.0, écrits après).
- **30/12/2026, relecture de la suite** : sept constats repris. Ignorer une création gardée ne l'efface plus (la reprendre
  garde les chants déjà choisis) ; les setlists gardées s'affichent aussi quand le réseau tombe en cours de route ; un
  envoi dont la réponse s'est perdue repart ; « Terminé » laisse 1,5 s à l'historique ; l'équipe du planning reste visible
  quand les comptes ne se lisent pas ; la saisie d'un compte ne passe pas à un autre ; deux tests durcis.
- **30/12/2026, passe finale de la suite** (19 specs, cinq dispositions) : 1 422 réussis. Le test des n° 276 et 385 ne savait
  pas ouvrir l'historique en deux volets : corrigé, vert partout. Restent deux tests de `setlist-deux-volets` (« Prévenir
  l'équipe » dans le ⋯, « Copier toutes les paroles »), qui échouaient déjà avant le lot ; et un test au clavier instable
  sous charge (`setlist-editeur-piste2`, vert dix fois sur dix seul).
- **31/12/2026, tests qui échouaient déjà ou par moments** (tests seuls, aucun changement du site) : les deux tests ci-dessus,
  `louange-role-regle`, `setlist-g:256`, `setlist-editeur-piste2`, `site-version-du-culte`, `ma-partition-reprise` passent dix
  fois de suite sur leurs appareils ; les six fichiers entiers : 379 réussis. Deux défauts du site signalés, pas corrigés :
  la liste de l'éditeur de setlist parle anglais au lecteur d'écran quand on déplace un chant (`ListeCourte.tsx`, sans
  `useAnnoncesTri`) ; sous charge, le mode louange affiche parfois une mise en page provisoire (0,5 à 0,9 s) avant la bonne.
- **31/12/2026, annonces du lecteur d'écran** (« Oui » de Timothée) : la liste de l'éditeur de setlist parle français ou
  chinois (`useAnnoncesTri` dans `ListeCourte.tsx`), deux tests vus rouges avant. Reste le mode d'emploi anglais de
  dnd-kit sur les pastilles de structure (`Reglages.tsx`) et l'ordre de passage (`OrdrePassage.tsx`) : il y est faux aussi
  (sur une pastille, Espace choisit), donc un texte à écrire, pas ce branchement.

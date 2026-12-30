# Corrections de l'audit, lot 4 : équipes, comptes, tâches et réunions, chants et tonalités

Go de Timothée le 30/12/2026 (« Go pour le lot 4 »), sur `sous-domaines` ; rien vers `main`. 39 constats de l'audit du
commit 05072eec, relus un par un dans le code avant correction. Les numéros sont ceux de la page « Constats de l'audit GCC ».

## Ce que le code exige maintenant

- **Équipes et groupes** : une équipe ne s'enregistre que si elle a été lue ; un groupe changé entre-temps se recharge ;
  une recopie de droits ratée se dit et se relance.
- **Comptes et profil** : une lecture ratée se dit, avec « Réessayer », et n'ouvre jamais un formulaire vide ; un réglage
  n'écrit que lui-même ; une responsabilité part de ce que la base dit, jamais de l'écran.
- **Tâches et réunions** : une fois changée par quelqu'un d'autre n'est pas écrasée ; un geste refusé remet l'état d'avant
  et le dit.
- **Tonalités** : une modulation (升调) est un écart, elle suit la tonalité du chant ; un chant mineur module vers des
  tonalités mineures ; la tonalité montrée partout est celle de l'équipe, sinon celle d'origine.
- **Harmonie et cours** : une écriture à la fois ; un refus se dit et rien de ce qui est tapé ne se perd.

## Décisions déléguées (30/12)

- **32** : quand la tonalité d'équipe change, les modulations suivent du même écart (un refrain un ton au-dessus le reste),
  dans l'éditeur, dans une fusion et par « Changer pour toute l'équipe ». Raison : c'est l'intention musicale, et la page
  de lecture le faisait déjà.
- **31** : la tierce à la basse s'écrit d'après l'accord (A/C#, jamais A/Db). Exception : quand le nom juste serait E#, B#,
  Cb ou Fb, on garde le nom courant (C#/F). Même règle dans `scripts/jianpu/overlay.py`.
- **36** : « Réinitialiser » du panneau Personnaliser ne remet que la structure, la seule chose que ce panneau montre.
- **86** : un sujet repris dans une réunion supprimée redevient « non traité » à la lecture, sans changer les règles ;
  s'il a déjà une copie dans une autre réunion, il n'est pas reproposé.
- **121** : la leçon ouverte à l'arrivée sur le cours ne change plus quand on touche « J'ai fini ».
- **Équipes** : « Recharger » repart de l'équipe relue. **Tâches** : relues au retour au premier plan après une minute.

## Suite du lot (45 constats)

Go de Timothée le 30/12/2026, même branche. Relus un par un dans le code avant correction.

- **Lectures** : comptes, inscriptions, questionnaire, idées d'harmonie, catalogue, cours, sons, réunions et prochaines
  setlists : une lecture ratée se dit, avec « Réessayer », et ne s'affiche jamais comme une liste vide ou un refus d'accès.
- **Accords** : un accord qu'on ne change pas garde son écriture (parenthèses, texte libre, « C#dim ») ; le panneau d'un
  accord lit la tonalité de la section et le capo ; un instrument seul se lit sans choix à faire.
- **Suppressions** : une réunion et ses sujets, une tâche et ses états partent d'un seul coup, ou pas du tout.

### Écartés, avec la raison

- **232** : déjà réglé par le n° 45 (les absences se lisent par personne, avec leur message d'échec).
- **290** : déjà réglé par le n° 85 et la suite (la relecture des tâches ne lève plus jamais d'erreur : rien à refaire deux fois).
- **291** : déjà réglé par le n° 91 (« Recharger » de « Nommer » repart des noms relus).
- **325** : déjà réglé par le n° 39 ; seul ajout, l'écran se relit après un échec en cours de route.

### Décisions déléguées (30/12)

- **313** : scan 简谱 affiché, Accords et Pinyin de la barre sont grisés (pas masqués : la barre ne bouge pas) ; Pinyin
  quitte la marge, comme en mode louange.
- **327** : une idée à moitié écrite est gardée tant que l'app reste ouverte, par compte, chant et tonalité ; pas sur l'appareil.
- **326** : « Modifier » une autre idée pendant une saisie demande dans la carte même : garder ou remplacer.
- **228** : pour une classe de l'EDD, « n'ont pas présidé » compte l'EDD entière (elle ne range pas ses membres par classe).
- **288, 404** : qui peut supprimer une réunion sans pouvoir retirer tous ses sujets retire les siens puis la réunion, comme
  avant. Sujets non lus : rien ne se supprime.
- **289** : un compte rendu changé entre-temps s'affiche ; rien n'est écrit, la personne décide.
- **292** : un référent de l'équipe retiré d'une sous-équipe reste dans l'équipe ; un simple membre en sort, comme avant.
- **406** : le message d'échec se lit dans la carte touchée, plus en haut de la page.

## Avancement

- 30/12/2026, équipes et groupes : 11, 91, 92, 93, 94, 195, 196, 197.
- 30/12/2026, tâches et réception : 85, 87, 88, 185, 186, 187.
- 30/12/2026, comptes et profil : 40, 41, 42, 43, 44, 45, 124, 125.
- 30/12/2026, chants et tonalités : 29, 30, 31, 32, 33, 34, 35, 36, 37.
- 30/12/2026, harmonie, cours, proposition, réunions : 38, 39, 86, 89, 120, 121, 122, 123.
- 30/12/2026, suite, comptes : 229, 230, 231, 233, 234, 235, 316, 317.
- 30/12/2026, suite, accords et harmonie : 237 à 243, 323, 324, 326 à 335.
- 30/12/2026, suite, chants et statistiques : 225, 226, 227, 228, 313, 314, 315.
- 30/12/2026, suite, tâches, réunions, équipes : 288, 289, 292, 293, 404, 405, 406.
- Tests : `tests/audit-lot-4-*.spec.ts`.
- 30/12/2026, suite, passe finale (81 specs touchées et voisines, cinq dispositions) : douze morceaux, les tests en
  retard mis à jour puis relancés (1 375 réussis, 0 échec). Captures en Navigation 2.0 : sur un scan, Accords et Pinyin
  étaient bloqués mais restaient noirs ; ils sont maintenant éteints et pâles, et le test 313 le vérifie.

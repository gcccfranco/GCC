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

## Avancement

- 30/12/2026, équipes et groupes : 11, 91, 92, 93, 94, 195, 196, 197.
- 30/12/2026, tâches et réception : 85, 87, 88, 185, 186, 187.
- 30/12/2026, comptes et profil : 40, 41, 42, 43, 44, 45, 124, 125.
- 30/12/2026, chants et tonalités : 29, 30, 31, 32, 33, 34, 35, 36, 37.
- 30/12/2026, harmonie, cours, proposition, réunions : 38, 39, 86, 89, 120, 121, 122, 123.
- Tests : `tests/audit-lot-4-*.spec.ts`.

# Corrections de l'audit, lot 2 : fêtes et scène, salles, évènements, calendrier

Go de Timothée le 30/12/2026 : corriger les 38 défauts de ce lot, avec leurs tests, et pousser sur `sous-domaines`
seulement. Rien vers `main`. Les numéros sont ceux de la liste de l'audit (commit audité : 05072eec).

## Ce que le code exige désormais

1. **Une lecture refusée n'est pas une liste vide.** `listProgrammes`, `listCreneaux`, `listEvenements`,
   `listInscriptions`, `listTachesSeules`, `listFois` lèvent ; `getProgramme`, `getEvenement`, `getInscription` ne
   rendent `null` que sur un 404. Chaque écran dit l'échec et propose « Réessayer ».
2. **Rien ne s'enregistre d'après une lecture qui a échoué** : une salle, une date de fête, une mise à la corbeille
   relisent d'abord ce dont elles dépendent, et renoncent si la relecture échoue.
3. **Une écriture part de ce qui est en base**, pas de la copie de l'ouverture de la page : champs changés seulement,
   ou précondition sur la version lue.
4. **Deux gestes rapprochés ne se perdent plus** : le second attend le premier, ou part de son résultat.
5. **Un échec se voit**, et dit ce qui est enregistré et ce qui ne l'est pas.

## Décisions déléguées

- **30/12, n° 49** : changer le jour J recale la date des setlists et ne met plus rien à la corbeille ; seul un ordre de
  passage changé le fait. Raison : un changement de date ne retire aucun passage.
- **30/12, n° 52** : l'échec du suivi des setlists a son propre message et son « Réessayer », qui ne réécrit pas la fête.
- **30/12, n° 50** : une même erreur reste sous le réglage qui l'a causée, même quand un autre réglage est touché ensuite.

## Avancement

- **30/12/2026, fêtes et scène** : n° 2, 3, 47, 49, 50, 51, 52, 53, 136, 138, 139, 140, 141 corrigés
  (`tests/audit-lot2-fetes.spec.ts`, rouge sur l'ancien code, vert sur téléphone et tablette).

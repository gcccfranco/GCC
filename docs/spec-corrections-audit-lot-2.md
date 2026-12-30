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
- **30/12, n° 48** : la liste des enregistrements d'un passage ne s'envoie plus entière, mais une opération (ajouter,
  modifier, retirer). Une page restée ouverte sur l'ancienne version reçoit « recharge la page » au lieu d'écrire.
- **30/12, n° 5 et 74** : avant de se dire libre, un jour hors de la fenêtre lue se lit en entier (réservations,
  évènements, fêtes) ; une seule de ces lectures ratée, et rien ne s'enregistre. Le planning garde ses données de secours.
- **30/12, n° 95 et 198** : passer par « Info » masque la date, la salle et les inscriptions sans les perdre ; elles ne
  s'écrivent pas tant que la catégorie est « Info ».
- **30/12, n° 97** : seuls les champs changés s'écrivent. Si la date, l'heure ou la salle changent, le moment lu à
  l'ouverture doit être encore en base ; sinon rien ne s'écrit et le formulaire le dit.
- **30/12, n° 26** : une place prise se refuse avec le nom de l'occupant, comme dans Salles ; la personne choisit une autre
  place. À l'ouverture, les places proposées tiennent compte de Salles, des évènements et de l'emploi fixe du jour visé.
- **30/12, n° 27, 115 et 116** : un évènement se relit à l'ouverture de la confirmation et avant d'écrire ; une tâche et
  son état, avant d'écrire. Déplacé, terminé ou supprimé par un autre : on le dit, le calendrier se relit à la fermeture.

- **30/12, n° 96, 118 et 161** : pendant un envoi, le formulaire ne se ferme pas, sans délai de garde. Raison : fermer avant
  la réponse ferait croire à un abandon alors que l'écriture peut passer ; une requête perdue finit par échouer d'elle-même.
- **30/12, relecture (fêtes)** : un réglage de saison qui échoue abandonne ceux déjà en file, calculés sur lui.

## Avancement

- **30/12/2026, fêtes et scène** : n° 2, 3, 47, 49, 50, 51, 52, 53, 136, 138, 139, 140, 141 corrigés
  (`tests/audit-lot2-fetes.spec.ts`, rouge sur l'ancien code, vert sur téléphone et tablette).
- **30/12/2026, fêtes, suite** : n° 48 et 137 corrigés (même fichier, et `tests/chants-fetes-serveur.spec.ts`).
- **30/12/2026, salles** : n° 5, 73, 74, 75, 159, 160, 161, 162 corrigés (`tests/audit-lot2-salles.spec.ts`).
- **30/12/2026, évènements** : n° 95, 96, 97, 98, 198, 199, 200 corrigés (`tests/audit-lot2-evenements.spec.ts`).
- **30/12/2026, calendrier** : n° 26, 27, 28, 115, 116, 117, 118, 119 corrigés (`tests/audit-lot2-calendrier.spec.ts`).

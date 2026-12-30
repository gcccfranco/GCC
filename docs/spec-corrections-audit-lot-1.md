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

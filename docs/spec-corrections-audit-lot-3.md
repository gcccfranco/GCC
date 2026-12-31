# Corrections de l'audit, lot 3 : planning, accueil, notifications, droits

Go de Timothée le 30/12/2026 (« Go pour le lot 3 »), sur `sous-domaines` ; rien vers `main`. 46 constats de l'audit du
commit 05072eec, relus un par un dans le code avant correction. Les numéros sont ceux de la page « Constats de l'audit GCC ».

## Ce que le code exige maintenant

- **Notifications** : un envoi a un délai maximal ; « Setlist prête » demande un profil, une date à venir et une équipe de
  30 personnes au plus, avec un nombre d'envois limité par personne et par heure ; un envoi raté est journalisé et nommé.
- **Grille de planning** : une grille non lue ne se modifie jamais et se dit illisible ; elle n'est jamais prise pour vide.
- **Accueil et À faire** : une lecture ratée se dit, avec « Réessayer » ; elle n'est jamais prise pour « rien ».
- **Droits** : toujours en double, `src/lib/access.ts` et `firestore.rules`.

## Décisions

- Timothée, 30/12 : le lien de présentation d'une setlist se pose par les personnes cochées Régie pour ce lieu dans
  l'organigramme (`lieuxRegie`) et par qui peut modifier la setlist ; le nom de planning ne donne plus ce droit (84, 133).
- Timothée, 30/12 : les règles ne lisent plus `equipes` ni `serviceRoles` (130) ; il contrôle les placements dans
  l'organigramme avant de publier.
- Décision déléguée, 30/12 : 30 personnes au plus par équipe de setlist (une grande équipe en compte une vingtaine) et
  10 envois par heure et par personne ; se change en une ligne.
- Décision déléguée, 30/12 : dès 2027, le Sheet se lit encore à côté de la grille de l'app, avec 8 secondes au plus : l'ôter
  toucherait toutes les pages pour un gain faible (63).
- Décision déléguée, 30/12 : les nombres affichés (pastilles, « À remplir ») se relisent après 2 secondes de calme et une fois
  par minute au plus ; sur l'Accueil resté ouvert, les setlists une fois par minute au plus, les évènements toutes les
  10 minutes. Chaque relecture coûte (18, 104, 106).
- Décision déléguée, 30/12 : « Recalculer depuis l'organigramme » nomme les référents nouveaux et attend la confirmation d'un
  admin, plutôt qu'un champ `referents` à part, qui demanderait de reprendre la base (129).

- Suite du lot (go de Timothée le 30/12/2026, « Oui »), décisions déléguées, 30/12 : avant d'écrire, un geste ne relit que les
  dimanches qu'il touche ; un refus qui arrive après avoir quitté la grille se dit sur la page où l'on est ; au toucher, la
  sélection de cases a ses boutons « Copier » et « Vider ».
- Décision déléguée, 30/12 : un appareil n'est abonné que pour un compte. Se déconnecter le désabonne (2 secondes d'attente au
  plus) ; pour un abonnement d'avant cette règle, la base dit à
  quel compte il est (287).
- Décision déléguée, 30/12 : une notification touchée demande avant de quitter une page où un champ a été modifié (401). Le
  cache de `sw.js` garde sa version : ce qu'il range n'a pas changé.

- Timothée, 31/12 (« Oui, montrer le vide ») : dès 2027, un dimanche à venir encore vide paraît au calendrier du Back-Office avec
  ses cases vides (67). Décision déléguée : seulement pour qui remplit ou publie ce planning, à qui ces cases s'adressent.

## Règles Firestore : ce qui change, à publier par Timothée

1. `equipes` : l'ancienne case du profil n'écrit plus l'organigramme ; seul un admin supprime une équipe (130, 132).
2. Louange (tâches, réunions) et setlists publiques : l'organigramme, le groupe ou un planning géré, plus `serviceRoles` (130).
3. Setlists : un profil est demandé à la création, 30 personnes au plus dans l'équipe (10).
4. Anciennes annonces et anciens créneaux de scène : écriture aux admins seuls (134).

Ordre : mettre l'app en ligne ; toucher « Recalculer depuis l'organigramme », qui inscrit aussi le groupe sur les profils où il
n'était que déduit des anciens rôles (les règles ne lisent que le champ `groupe`) ; vérifier que chacun est placé dans
l'organigramme (Régie comprise, lieu par lieu) ; puis publier.
L'app de ce lot marche avec les règles d'avant comme avec celles-ci.

## Suite du lot : constats mis de côté

- 298 : déjà corrigé, le jour vient de `jourDeParis()` partout.
- 373 : déjà couvert par la première partie ; un test le vérifie.
- 402, 403 : déjà corrigés dans le lot 4 (« Réessayer » dans les réglages ; seule la préférence touchée s'écrit).

## Reste ouvert

- 46, 83, 131 et 148 : corrigés dans une autre session, pas ici.

## Avancement

- 30/12/2026 : notifications (10, 151, 180, 181, 182, 183, 184), côté serveur et côté écran.
- 30/12/2026 : planning (63 à 66, 68 à 72, 149, 150, 152 à 158) ; tests `planning-lecture.spec.ts`.
- 30/12/2026 : accueil, À faire, cloche, calendrier (15 à 18, 67, 104 à 107, 147) ; tests `accueil-lectures.spec.ts`.
- 30/12/2026 : droits et règles (10, 84, 129, 130, 132 à 135) ; tests `acces-regles.spec.ts` et `npm run test:regles`.
- 30/12/2026, suite : planning à plusieurs (208, 268 à 272, 366 à 378, 425) ; tests `planning-a-plusieurs.spec.ts`.
- 30/12/2026, suite : accueil, Mes dates, À faire (207, 209 à 212, 297, 299 à 301, 418) ; tests `accueil-lectures.spec.ts`,
  `a-faire.spec.ts`, `navigation-2-dimanche.spec.ts`, `navigation-grand-ecran.spec.ts`, `pull-to-refresh.spec.ts`.
- 30/12/2026, suite : notifications (287, 400, 401) ; tests `notifications-appareil.spec.ts`.
- 30/12/2026, suite : relecture du lot entier, ses constats corrigés ; passe finale sur les cinq dispositions, specs touchées et
  voisines : 4 649 réussis, 16 échecs (6 tests) rejoués et réussis après mise à jour de quatre tests en retard sur des
  changements voulus ; aucun défaut de l'app. Pas de simulateur dans cette session : l'iPhone et l'iPad restent à regarder.
- 31/12/2026 : dimanches vides de 2027 au calendrier du Back-Office (67) ; tests `calendrier.spec.ts`, cinq dispositions.

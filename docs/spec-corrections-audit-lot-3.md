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

## Avancement

- 30/12/2026 : notifications (10, 151, 180, 181, 182, 183, 184), côté serveur et côté écran.

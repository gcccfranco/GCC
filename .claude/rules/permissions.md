---
paths:
  - "src/lib/access.ts"
  - "firestore.rules"
  - "src/lib/firebase/**"
---
# Permissions et Firestore

- Toute modification des permissions se fait **en double** : `src/lib/access.ts` (client) **et** `firestore.rules`
  (serveur). La liste des admins reste synchronisée avec `ADMIN_EMAILS` (`src/lib/access.ts`).
- `firestore.rules` est versionné ici mais **publié à la main par Timothée** dans la console Firebase : le lui dire à
  chaque modification.
- **Confidentialité (choix assumé)** : les rules autorisent `read: if signedIn()` sur toutes les setlists et tous les
  profils ; le filtrage (`isPrivate`, `canSeeSetlist`) est côté client. Ne pas le re-signaler comme faille sans
  nouvelle demande de durcissement.
- Un changement de droits se prouve par un essai réel, pas seulement par les tests simulés.
- Texte complet : `docs/reference-technique.md` § Données, comptes et confidentialité.

# Corrections de l'audit, lot 5 : hors-ligne, PDF, chinois, accessibilité, vitesse, apparence, documentation

Go de Timothée le 30/12/2026 (« Go pour corriger tous les défauts qu'il y a dans le constats de l'audit GCC », « go pour
corriger aussi les nouveaux défauts », « go aussi pour les défauts trouvés par le simulateur »), sur `sous-domaines` ; rien
vers `main`. 57 constats de l'audit du commit 05072eec, relus un par un dans le code avant correction.

## Ce que le code exige maintenant

- **Hors ligne** : un lien touché dans l'app n'attend jamais plus de 3 s quand la page est sur l'appareil ; une page n'est
  gardée qu'avec tous ses fichiers ; une correction de chant déployée remplace l'ancienne copie ; « N setlists copiées » ne
  s'affiche qu'une fois tout téléchargé, sinon « Copie incomplète ».

- **Planning** : quand un onglet du Google Sheet ne répond pas, la page qui le montre le dit (Groupes, EDD, Campus, les deux
  accueils), même sans copie en mémoire ; un onglet demandé trois fois à la fois ne part qu'une fois.

## Décisions déléguées (30/12)

- **54** : le délai ne joue ni sur la page où l'on est déjà (un filtre ne doit pas recharger la page), ni sans copie.
- **56** : un chant déjà gardé est relu au plus une fois en dix minutes ; les images des scans restent prises une fois.
- **194** : l'ordre d'éviction n'est tenu qu'à partir de 80 % du plafond, une fois par démarrage du service worker.

## Écartés, avec la raison

## À revoir sur l'iPhone et l'iPad

- 54 : app installée, une setlist déjà ouverte, réseau qui ne répond pas : elle s'ouvre en 3 s environ.
- 55 : Outils › « Copier mes setlists pour le hors-ligne », puis mode avion.

## Avancement

- **30/12/2026, hors-ligne (54, 55, 56, 142, 194)** : fait, cache v7. Essai réel sur build de production, réseau rendu
  muet par un proxy : avant, rien après 8 s ; maintenant, la copie en 3 s. `service-worker` et `app-musiciens-outils`.
- **30/12/2026, planning périmé (82, 191)** : fait. `audit-lot-5-planning` (nouvelle), `planning-sheet`, `navigation-2-accueil`.

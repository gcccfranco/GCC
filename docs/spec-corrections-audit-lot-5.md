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

- **PDF** (contenu seulement, mise en page gelée) : tout texte chinois sort dans une police chinoise, même sur un chant
  français ; le PDF liste compte comme l'écran (une transition sans numéro, une fusion avec ses titres et ses tonalités) ;
  la note d'un chant s'imprime ; le pinyin éteint ne s'imprime pas ; sur un scan 简谱, modulations, notes, nuances et
  transitions s'écrivent au-dessus ; un échec se dit et « Télécharger » refait vraiment l'essai ; 1 Mo de polices
  chinoises au lieu de 22. Un nouveau texte chinois : relancer `scripts/build-fonts.py`.
- **Calendrier** : « 20:00 – 01:00 » finit le lendemain.
- **Accessibilité** : toute feuille (`DrawerContent`, `DrawerPanneau`), toute fenêtre et tout panneau de GCC Louange prend
  le focus, le retient et le rend à ce qui l'a ouvert ; un ordre se change aussi au clavier (Espace, flèches), avec des
  annonces dans la langue ; chaque bouton sans texte a un nom, chaque champ est relié à son libellé ; 4,5:1 au moins.
- **Langue** : un refus du serveur porte un `code` et se lit dans la langue de l'app (`src/lib/refus.ts`) ; une phrase déjà
  traduite passe telle quelle (`ErreurDite`) ; les nombres s'écrivent selon la langue. Une route qui refuse avec un
  message nouveau : lui donner un `code` et sa clé `refus.*`.
- **Vitesse** : le planning (une vingtaine d'onglets) ne se lit pour l'accès Harmonie que si ni le rôle ni l'organigramme ne
  suffisent, et sa réponse sert six heures ; le calendrier ne demande les évènements passés que si on les montre ; le texte
  d'un chant (`/api/song/[slug]`) est calculé au build.

## Décisions déléguées (30/12)

- **54** : le délai ne joue ni sur la page où l'on est déjà (un filtre ne doit pas recharger la page), ni sans copie.
- **56** : un chant déjà gardé est relu au plus une fois en dix minutes ; les images des scans restent prises une fois.
- **194** : l'ordre d'éviction n'est tenu qu'à partir de 80 % du plafond, une fois par démarrage du service worker.

- **143** : les avertissements du scan suivent la langue de l'interface, pas celle du chant.
- **189** : un caractère rare (nom, note) hors des polices réduites fait revenir à la police entière, pour ce PDF.
- **265** : une ligne par passage qui a une consigne, au-dessus du scan, qui rétrécit d'autant.
- **364** : si la liste des scans ne se lit pas, l'export échoue et le dit, plutôt que d'imprimer un scan aux accords faux.
- **`pdf-droits`** (8 tests rouges avant ce lot) : le test cherchait l'ancien bouton « PDF » de la barre ; l'entrée est dans
  le ⋯ depuis RU-3. Test corrigé, code inchangé ; les cas « n'a pas le PDF » regardent de nouveau le bon endroit.
- **12** : le focus va à la feuille, jamais à un champ, pour ne pas ouvrir le clavier du téléphone.
- **99** : toucher à côté ne ferme pas la visite (elle serait marquée vue par mégarde).
- **102** : `--destructive` passe de 51 % à 44 % de clarté en thème clair ; les couleurs de `serviceColors.ts` ne changent
  pas, l'en-tête des grilles prend `serviceButtonFill`, déjà employé pour les boutons.
- **« Notes pour l'équipe »** (trouvé en route) : 4 px de plus, trois lignes se lisaient en défilant.
- **57 à 59, 144** : un refus sans code connu montre la phrase générale de l'écran, jamais le texte brut du serveur.
- **Focus rendu** (défaut de ce lot, corrigé) : une feuille qui se ferme ne reprend pas le focus à celle qu'elle vient
  d'ouvrir ; « Ici », dans la fiche d'un accord, refermait les idées d'harmonie.
- **90** : un onglet qui échoue n'est pas retenu ; la porte de GCC Louange relit un « pas musicien » retenu, pour qu'une
  personne tout juste inscrite au planning n'attende pas six heures.

## Écartés, avec la raison

- **190** (les deux langues dans toutes les pages) : environ 54 Ko compressés sur 455, au tout premier chargement
  seulement, puis gardés sur l'appareil. Charger le chinois à part ferait voir la page en français avant le chinois, et une
  personne hors ligne pourrait rester en français.
- **192** (le mode louange chargé avec la page d'une setlist) : mesuré sur un build, téléphone simulé (processeur ralenti
  quatre fois) : ce morceau prend 1 ms sur les 230 ms de calcul de la page. Reste 137 Ko compressés, une seule fois.
  Le charger à part le sortirait de la copie hors ligne : le mode louange pourrait manquer un dimanche sans réseau.

## À revoir sur l'iPhone et l'iPad

- 54 : app installée, une setlist déjà ouverte, réseau qui ne répond pas : elle s'ouvre en 3 s environ.
- 55 : Outils › « Copier mes setlists pour le hors-ligne », puis mode avion.
- 189, 362 : télécharger un PDF chinois depuis l'app installée (feuille de partage d'iOS), puis en mode avion.
- 267 : ouvrir le fichier `.ics` d'une veillée qui finit après minuit.
- 12, 13, 99, 101 : VoiceOver sur une feuille, « Ordre de mes sections », la visite, les panneaux de GCC Louange ; le
  clavier de l'iPhone ne s'ouvre pas tout seul.

## Avancement

- **30/12/2026, hors-ligne (54, 55, 56, 142, 194)** : fait, cache v7. Essai réel sur build de production, réseau rendu
  muet par un proxy : avant, rien après 8 s ; maintenant, la copie en 3 s. `service-worker` et `app-musiciens-outils`.
- **30/12/2026, planning périmé (82, 191)** : fait. `audit-lot-5-planning` (nouvelle), `planning-sheet`, `navigation-2-accueil`.
- **30/12/2026, PDF (143, 189, 261 à 267, 362 à 365)** : fait. `audit-lot-5-pdf` (nouvelle), `planning-export-modele`,
  `pdf-droits`, `export-pdf`, `pdf-ma-version`, `navigation-2-calendrier` ; vrai rendu regardé.
- **30/12/2026, accessibilité (12 à 14, 99 à 103, 178)** : fait. `audit-lot-5-accessibilite` (nouvelle) et huit specs
  voisines, téléphone et tablette.
- **30/12/2026, langue (57 à 59, 144)** : fait. `audit-lot-5-langue` (nouvelle), `coherence`, `usage-lecture`.
- **30/12/2026, vitesse (90, 188, 193)** : fait. `audit-lot-5-vitesse` (nouvelle), `app-musiciens-porte`, `harmonie-porte1`,
  `harmonie-porte2`, `navigation-2-calendrier`.

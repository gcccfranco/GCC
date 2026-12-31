# Chercher un chant par ses paroles

Constat 177 de l'audit du 30/12/2026. Go de Timothée le 31/12/2026 (« Go recherche paroles »), sur la proposition :
un fichier à part, chargé seulement à la première recherche qui en a besoin.

## Ce que le code exige

- `npm run build:index` écrit `public/paroles-index.json` : pour chaque chant, ses lignes chantées, sans
  accords ni pinyin ; un refrain répété à l'identique n'y est qu'une fois. 224 Ko, environ 76 Ko compressés. `songs-index.json` ne grossit pas.
- Le fichier se lit à la première recherche de **quatre lettres ou deux caractères chinois** au moins ; jamais à
  l'ouverture d'une page. Il reste en mémoire, et le service worker le garde (`sw.js`) : après une première recherche, elle
  marche hors ligne.
- La recherche ignore majuscules, accents, espaces, apostrophes, ponctuation et passages à la ligne (« jaime » trouve
  « J'aime »). Le résultat commence au début d'un mot. 你 trouve aussi 祢, et 他 trouve 祂.
- Les chants trouvés par titre, pinyin ou artiste restent en tête, dans le même ordre qu'avant. Les autres viennent
  ensuite sous « Dans les paroles », avec l'extrait trouvé en gras.
- Cinq endroits : la page Chants, l'ajout de chants à une setlist (site et GCC Musiciens), Rechercher de GCC Musiciens, « Tous les chants » du
  mode louange. Les filtres (langue, thème, tempo) et le tri s'appliquent aussi à ce groupe.
- Paroles illisibles (hors ligne, jamais cherchées sur l'appareil) : la recherche par titre marche, une ligne le dit.
  Sans réponse au bout de 15 s, même chose. Le retour du réseau réessaie seul.

## Décisions déléguées (31/12)

- **Pas de pinyin des paroles** : il doublerait le fichier ; le pinyin des titres se cherche déjà.
- **Pas de faute de frappe tolérée** dans les paroles : sur tout un texte, la tolérance rendrait des chants sans rapport.
- **« Proposer « … » »** (setlist de fête) reste offert dès qu'aucun titre ne répond, même si des paroles répondent.
- **Version du cache inchangée** : un fichier de plus suit une règle existante ; la changer viderait les copies hors ligne.
- **Paroles du catalogue seulement** : une version modifiée pour une setlist ne se cherche pas.

## À revoir sur l'iPhone et l'iPad

- Page Chants et GCC Musiciens : taper une phrase, clavier ouvert, faire défiler le groupe « Dans les paroles ».
- App installée, en mode avion après une première recherche : la recherche dans les paroles répond encore.

## Avancement
- **31/12/2026** : codé, relu (aucun bloquant ; neuf remarques, traitées). Specs touchées et voisines, cinq dispositions :
  476 passés, 19 sautés, un échec, `louange-tous-les-chants:183` (raccourci « / », 1 440 px), déjà vu à la passe d'avant et
  passé huit fois sur huit seul : sans doute la touche envoyée avant que la page l'écoute, à surveiller.
- Essai réel sur un build : fichier non lu avant la recherche, gardé après, recherche trouvée réseau coupé. Regardé dans la
  Navigation 2.0 : page Chants aux cinq tailles, éditeur et GCC Musiciens.

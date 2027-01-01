# Mode louange, iPhone couché : deux colonnes qui se suivent

Timothée, 01/01/2027 : « Prendre la piste 2 », de la planche `planches/planche-louange-iphone-couche.html`
([artefact](https://claude.ai/artifact/7ew38QtAViquCnLRxYNCNh)). **Spec écrite, pas de go : rien n'est codé.**

## 1. Le défaut

Une section ne se coupe jamais. Sur un iPhone couché (874 × 402), il reste 202 px de hauteur page 1 et 231 px ensuite. Le couplet 1
d'« Abba Père » en fait 415 : il part seul page 2, réduit à 56 %, et la page 1 ne montre que l'intro. 155 chants sur 386 (123
français, 32 chinois) ont au moins une section de cinq lignes ou plus.

## 2. Ce qui change

**Seulement** : téléphone couché (écran tactile, paysage, sous les seuils de `GRAND_ECRAN`, moins de 500 px de haut), pages de
texte en Ordre joué et Sections uniques, dans GCC et dans GCC Louange (même lecteur). Ne changent pas : téléphone debout, iPad,
ordinateur, vue Structure, scans 简谱, PDF.

1. **Deux colonnes, lues à gauche puis à droite.** Une section peut passer de l'une à l'autre : une seule coupure par page, entre
   deux lignes, deux lignes au moins de chaque côté. La partie de droite reprend le nom, suivi de « (suite) » / « （续） ».
2. **Jamais de section coupée entre deux pages.** La règle de `spec-deux-volets.md` (« Jamais : couper une section entre deux
   colonnes ou deux pages ») n'est levée que pour les colonnes, et seulement ici.
3. **Remplissage** : on ajoute la section suivante, entière, tant que la page reste à 80 % ou plus. Une section trop haute à elle
   seule prend la meilleure des deux dispositions, même sous 80 % (environ 70 % sur un iPhone SE).
4. **Une page qui tient en une colonne à 100 % y reste**, comme aujourd'hui (refrain et interlude d'« Abba Père » : la planche les
   montrait côte à côte).
5. **Page 1 en deux colonnes** : la petite rangée de repères des pages suivantes remplace le grand en-tête (29 px gagnés).
6. **Où couper** : d'abord entre deux sections, puis à une ligne vide, sinon où le texte reste le plus grand. Une ligne vide ou
   une limite de section l'emporte si elle coûte 3 % de taille au plus.

Attendu sur « Abba Père », 874 × 402 : 4 pages au lieu de 5 : intro et couplet 1 ; refrain et interlude ; couplet 2 ; pont.

## 3. Décisions

| | Décision | De qui |
|---|---|---|
| D1 | Piste 2 | Timothée, 01/01 |
| D2 | 80 % au plus bas pour réunir des sections | proposée, à confirmer avec le go |
| D3 | Petite rangée de repères page 1 | proposée, à confirmer avec le go |
| D4 | Traits du Crayon posés sur une page qui passe en deux colonnes : plus affichés sur l'iPhone couché, jamais effacés, annoncés par le bandeau « ancienne composition ». Les traits accrochés aux paroles suivent | proposée, à confirmer avec le go |
| D5 | Le réglage « 2 colonnes » apparaît aussi sur l'iPhone couché ; coupé, tout redevient comme aujourd'hui, anciens traits compris. Il suit déjà le compte : coupé sur l'iPad, il l'est aussi sur l'iPhone | déléguée, 01/01 : se défait en une ligne |

## 4. Comment

- **Calcul** (`columns.ts`, pur) : `paginateSuite`, à côté de `paginateColumns`. `PerfPage` reçoit `coupure?: { bloc, ligne }` ; le
  bloc coupé est le dernier de la colonne de gauche et le premier de celle de droite. Tout ce qui lit `cols.flat()` (clé de page,
  page courante, rappel, `pageAncree`) le compte une fois.
- **Hauteur de chaque ligne** : lue dans la copie de mesure en colonne (`data-trait-ligne`), plus le nom et les marges.
- **Largeur, le point délicat** : le site coupe les vers à la largeur de la colonne, **puis** réduit la page ; la planche supposait
  l'inverse. À 100 %, une colonne laisse 363 px au texte, et le vers le plus long en demande 394 : il passerait à la ligne, et le
  couplet grandirait. On mesure donc la copie à trois largeurs (÷ 1, ÷ 0,9, ÷ 0,8) et on garde la plus grande taille qui tient ;
  la page se pose à la largeur où elle a été mesurée. Les tailles réelles peuvent différer un peu de la planche (80 % au lieu de
  82 %). Ces copies n'existent que sur un téléphone couché.
- **Rendu** : `SectionView` reçoit la plage de lignes à montrer, sans renuméroter : retouches, traits et accords gardent leur ligne.
- **Crayon** : suffixe « x3 » dans la clé des seules pages en deux colonnes ; l'ancienne clé alimente le bandeau.
- **`firestore.rules`** : aucun changement.

## 5. Tranches

1. **LC-1, mise en page** : calcul, mesure, rendu, réglage « 2 colonnes ». Tests purs (coupure, 80 %, deux lignes au moins, ligne
   vide, section plus haute que l'écran) et à l'écran.
2. **LC-2, Crayon et voisins** : clé « x3 », bandeau, traits accrochés de part et d'autre de la coupure, demi-page, pastille
   « Ensuite », rotation (la page lue reste à l'écran), note et modulation d'une section coupée.
3. **LC-3, fin de lot** : cinq dispositions, relecture, guide si une capture change.

## 6. Critères de réussite

- « Abba Père » (FR) et un long chant ZH en texte, à 874 × 402, 956 × 440 et 667 × 375 : aucune ligne perdue, répétée ou coupée ;
  aucune section à cheval sur deux pages ; page 1 d'« Abba Père » avec l'intro et tout le couplet 1 (874 et 956).
- Les 386 chants à 874 × 402 : chaque ligne exactement une fois ; jamais plus de pages qu'aujourd'hui ; aucun texte plus petit
  qu'aujourd'hui **sauf** une page réunie, à 80 % au moins.
- Téléphone debout, iPad et ordinateur : mêmes pages et mêmes clés qu'avant.
- Un trait posé avant n'est ni effacé ni montré au mauvais endroit ; réglage coupé, il revient.

**Au simulateur** (impossible en session cloud) : zones sûres de l'iPhone couché, qui ôtent de la largeur aux colonnes ; lecture
réelle à 80 % ; Crayon près de la coupure ; rotation pendant qu'on joue.

## Avancement

- **01/01/2027** : planche, choix de la piste 2, spec. Attend le go.

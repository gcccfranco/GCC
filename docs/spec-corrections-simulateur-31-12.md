# Corrections du simulateur, 31/12/2026

Six défauts vus sur l'iPhone et l'iPad du simulateur (Navigation 2.0, commit 722c2005). Go de Timothée, 30/12 : « go aussi
pour les défauts trouvés par le simulateur ». Codé dans une session cloud, **sans simulateur** : ce qui dépend d'iOS est à
revérifier (§ 3). `firestore.rules` ne change pas. Rien n'est en ligne.

## 1. Corrections

| N° | Défaut | Cause | Correction |
|---|---|---|---|
| 1 | Liste d'une setlist : « Abba Père » joué en C montre « P ↗B » au lieu de « P ↗D » | `ListView.tsx` prenait la modulation dans la tonalité de l'équipe | Elle suit la tonalité jouée. Les partitions, le chant et la retouche étaient justes ; l'aperçu, les fusions et le PDF montrent la tonalité **et** la modulation de l'équipe, donc rien à changer |
| 2 | Accueil sans réseau après un seul lancement : « Cette page n'a pas encore été ouverte » | La première page se charge avant que le service worker soit actif : il ne la gardait pas | Cache `gcc-louange-v9` : `/accueil/` gardé à l'installation ; la page ouverte demande sa garde dès que le service worker la prend en charge (`app/layout.tsx`). Une page qui redirige n'est pas gardée |
| 3 | « Je joue » dans GCC reste sur l'appareil | Seule l'app Musiciens envoyait les réglages au compte | `roleSurCompte.ts` : le rôle va dans les réglages du compte avec sa date (`perf-role-le`) ; le plus récent gagne |
| 4 | Haut de page flou sur iPad (n° 424) | **Non prouvée.** Un défaut trouvé dans `BandeHeure.tsx` : la couleur, figée au premier toucher, restait libre après un passage clair/sombre ; une page d'une autre couleur faisait alors relire la bande, ce qui ramène le flou (relevés du 17/12) | Elle se fige de nouveau au toucher suivant. Un aller-retour clair/sombre en arrière-plan ne la libère plus |
| 5 | La barre d'état reste claire derrière une feuille (n° 423) | Sous l'heure il n'y a pas de page : iOS y met la couleur de la bande. Remonter le voile (61f6571e) n'y pouvait rien | La bande prend la couleur de la page sous le voile. **iPhone seulement** |
| 6 | « Enregistré » sur deux lignes ; exemple du titre un peu coupé | Mot limité à 48 px ; champ à la largeur exacte du texte (supposé) | Mot sur une ligne dès 375 px, rangée resserrée sous 400 px ; champ vide un peu plus large que l'exemple |

## 2. Décisions déléguées et limites (31/12)

- **N° 3** : au mode louange, si la question n'a jamais eu de réponse sur l'appareil, on attend le compte 2,5 s au plus avant
  de la poser. Rien ne change pendant qu'on joue. Si le compte met plus longtemps, la question se pose et la réponse, plus
  récente, l'emporte.
- **N° 3, dates** : un rôle appliqué sans geste (planning, vue de GCC Louange) n'est pas daté comme un choix. À dates égales,
  ou sans date des deux côtés (choix d'avant aujourd'hui), chaque appareil garde le sien jusqu'au prochain choix : rien ne
  dit lequel est le bon. Une horloge en avance ne bloque pas les choix suivants.
- **N° 5, iPad** : la barre d'état y reste claire. Sa couleur est figée exprès ; la changer ramènerait le flou.
- **N° 5, reste** : la barre d'état ne s'assombrit pas derrière la feuille « Ajouter un chant » de GCC Louange ni derrière le
  sommaire des cours d'harmonie, dont les voiles ont une autre teinte.
- **N° 6** : sous 375 px (très petits iPhone), le mot garde deux lignes, sinon la rangée déborde.
- **Hors lot** : garder les traits du Crayon pour jouer sans réseau (décision de Timothée). La première page d'« Abba Père »
  en paysage, qui ne montre que l'intro : **cause trouvée le 31/12, rien changé**. iPhone couché seulement (l'iPad passe en
  deux colonnes). Une section ne se coupe jamais (`paginateBlocks` et `pagesUneColonne`, `columns.ts`) : le couplet 1 (415 px)
  dépasse à lui seul l'écran (402 à 440 px, dont 120 px de barres). Il part donc page 2, réduit à 55 % environ sur un écran de
  402 px, et la page 1 garde l'en-tête et l'intro. Tout chant qui commence par une section courte puis une longue fait pareil.

## 3. À revérifier au simulateur, app installée

1. **Modulation**, iPhone : une setlist, « Abba Père », le jouer en C, vue Liste → « P ↗D ».
2. **Hors réseau**, iPhone et iPad : supprimer l'app et la réinstaller ; l'ouvrir une fois sur l'Accueil, attendre dix
   secondes, la fermer ; couper le réseau, la rouvrir → l'Accueil s'affiche. Refaire en ouvrant une setlist la première fois.
3. **« Je joue »**, deux appareils, même compte : choisir « Guitare » sur l'iPhone ; ouvrir le mode louange sur l'iPad →
   « Guitare » sans question. Changer sur l'iPad, revenir sur l'iPhone, rouvrir → le nouveau choix.
4. **Flou**, iPad : ouvrir l'app, toucher « Remplir », revenir, ouvrir une setlist, puis une autre ; regarder le logo, la
   cloche, « Accords » et « Louange » pendant 15 s. Refaire après être sorti sur l'écran d'accueil et revenu, puis après un
   passage clair → sombre. **Si c'est encore flou** : noter la page et, dans l'inspecteur Safari, si `[data-bande-heure]`
   porte un `style` avec une couleur (figée) ou non, et si cette couleur est celle du haut de la page.
5. **Voile**, iPhone : toucher un accord, puis ouvrir « Signaler un problème » → la barre d'état s'assombrit avec la page et
   redevient claire à la fermeture. iPad : elle reste claire, et rien ne devient flou.
6. **Crayon**, iPhone : mode louange, Crayon, un trait → « Enregistré » sur une ligne, rien de coupé à droite.
7. **Titre**, iPhone : nouvelle setlist → « ex. Culte du 25 mai » entier, puis en chinois.

## Avancement

- **31/12/2026** : six défauts codés, un commit chacun. Tests vus en échec sans la correction pour les n° 1 à 6 (n° 4 : le
  défaut trouvé dans le code, pas le flou lui-même).
- **31/12/2026, essai réel hors ligne** (build de production, Navigation 2.0, téléphone et tablette) : un seul lancement, réseau
  coupé, rechargement. L'Accueil, un chant et le planning s'affichent (6 sur 6) ; avec l'ancien cache, aucun des trois.
- **31/12/2026, relecture** : six constats repris (activation qui attendait le réseau, rôles appliqués sans geste, horloges,
  rôles sans date, bande de l'iPad figée sombre, rôle d'un autre compte du même appareil) ; deux écrits au § 2.
- **31/12/2026, passe finale** (16 specs, cinq dispositions) : 1 576 réussis, 42 sautés, 7 échecs. Cinq fois le même : l'envoi du
  rôle (n° 3) donnait à un compte sans réglages ceux d'un autre compte du même appareil ; corrigé par `premiersReglages`
  (9d8e83cc), puis 59 sur 59 sur les cinq dispositions. Les deux autres, une fois chacun sur ordinateur, ne se reproduisent pas (20
  sur 20 ensuite) : `app-musiciens-options` (deux appareils qui règlent au même instant) et `audit-lot6-crayon` n° 255.

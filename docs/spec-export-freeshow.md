# Spec : export d'une setlist pour FreeShow (régie)

Demande de Timothée du 01/11/2026 : « À l'église on utilise FreeShow, est-ce que seulement pour la régie, on peut
faire un export dans le format des documents FreeShow ? ». Réponses du même jour : **toute la setlist d'un coup**, au
format **`.project`**, chants chinois en **caractères + pinyin** ; bouton **pour la régie seulement** ; diapo de fin
**vide** (la régie y pose son image) ; **pas de traduction** des chants chinois (la régie l'ajoute à la main) ;
police **Century Gothic** par défaut. Lot **FS**. **Go le 01/11/2026, codé le même jour** (voir « Avancement »).

**Reprise du 30/12/2026** (Timothée, en joignant 12 projets : « ça c'est tous les fichiers .project qu'on a fait jusqu'à
maintenant, analyse les pour améliorer l'exportation freeshow ») : analyse au § « Ce que montrent les 12 projets »,
décisions FS2 et FS5 à FS8 mises à jour, chiffres avant et après au § « Avancement ».

## Ce que montrent les fichiers de la régie (7 projets, 13/09 → 01/11/2026 ; analyse du 01/11)

Lus dans le `data.json` de chaque archive (un `.project` est un zip : `data.json` + images), comparés à nos `.cho`
sur 22 chants (828 diapos).

- **Projet** : `project` (nom = date « 01/11/26 », `parent: "/"`, `created`/`modified` en **millisecondes**),
  `project.shows[]` = `{ id, index }` dans l'ordre du culte ; `shows` (un show par chant) ; `categories`
  (`presentation` = « Chants ») ; `files` (chemins des images, sur le poste de la régie). La régie ajoute
  elle-même annonces et bienvenue (shows d'images).
- **Show d'un chant** : `category: "presentation"`, `settings.activeLayout`, `template: null`, `meta` vide, une
  layout « Par défaut » qui liste les **groupes dans l'ordre chanté** ; une reprise réutilise le même groupe (même id).
- **Groupe** = une diapo de tête (`group`, `color`, `globalGroup`, `children: [ids]`) suivie de ses diapos filles
  (`group: null`). Une section du chant = un groupe.
- **Début et fin** : diapo de titre (`group: "."`, le titre seul) ; diapo vide de fin (`Rien`, image de fond posée
  par la régie dans la layout).
- **Noms et couleurs** : Couplet 1 `#39CCCC` (`verse`), Couplet 2 `#0074D9`, Couplet 3 `#001f3f`, Couplet 4
  `#7FDBFF`, Refrain 1 `#2ECC40` (`chorus`), Refrain 2 `#01FF70`, Pont `#FFFFFF` (`bridge`), Pont 2 `#d1d1d1`,
  Pré-refrain `#AAAAAA`, Dp `#FF4136` (dernière phrase).
- **Texte** : une zone `top:88px;left:50px;height:904px;width:1820px;`, `align-items:center`, `textFit:
  shrinkToFit`, `autoFontSize: 100` ; chaque ligne `text-align: center;`, style `font-size: 100px;font-weight:
  bold;text-transform: uppercase;font-family: 'Century Gothic';color: #f3f4f7;`. Fond des paroles : celui du thème
  FreeShow (aucune image dans les diapos de paroles).
- **Découpe (français)** : 788 diapos sur 1 078 ont 2 lignes, 217 une, 73 trois. Une ligne affichée fait ≈ 20
  caractères (90 % ≤ 29, max 47). Ponctuation de fin de ligne **retirée** (1 virgule restante sur 2 012 lignes).
  - Une ligne `.cho` de plus de ≈ 30 caractères → **une diapo, coupée en deux lignes** (479 cas ; coupure à la
    virgule 136 fois, sinon entre deux mots, vers le milieu) ;
  - deux lignes `.cho` courtes de suite → **une diapo, une ligne chacune** (115 cas) ;
  - une ligne courte seule → une diapo d'une ligne (141 cas).
- **Découpe (chinois, Interfranco 25/10)** : une **demi-phrase par diapo** (coupée à `，`), caractères (KaiTi 150 px)
  puis pinyin (Corbel 80 px) ; la traduction française en seconde zone est ajoutée à la main (hors export).

## Ce que montrent les 12 projets (13/09 → 20/12/2026)

Les 7 de la première analyse, plus le Baptême (04/10), la Sainte-cène, l'Intergroupe (29/11), Noël et le 18/10. 63 chants
projetés, lus par script **dans l'ordre joué seulement** : un show garde aussi, hors de cet ordre, des diapos laissées
par l'import PowerPoint (`font-size: 100px` seul, sans police), qui faussent les comptes si on les prend.

- **Fichier** : la régie enregistre un zip (`data.json` + images). FreeShow lit **les deux formes** : il reconnaît un zip à
  ses premiers octets, sinon il lit le fichier comme du JSON (`src/electron/data/import.ts`, dépôt public ChurchApps/FreeShow,
  branche principale, lu le 30/12). Le JSON brut reste donc bon. Son sélecteur accepte `.project`, `.shows`, `.json`, `.zip`.
- **Taille du texte** : dès qu'une zone porte `textFit`, FreeShow donne **une seule taille à toute la zone** : `autoFontSize` si
  le fichier la porte, sinon une taille calculée (`TextboxLines.svelte`, `Textbox.svelte`). Nos diapos chinoises, à
  `autoFontSize: 100`, sortaient donc à 100 px pour les caractères **et** le pinyin, au lieu de 150 et 80. La régie
  n'ajuste pas ces diapos (`textFit` absent ou `none`).
- **Style** : blanc `#FFFFFF` dans 9 projets, dont les deux derniers ; `#f3f4f7` dans 2 (01/11, Sainte-cène) ; brun `#6d5a3c` pour
  Interfranco seulement. Century Gothic 100 px depuis octobre (Corbel en septembre et au Baptême). Chinois : KaiTi
  150 px et pinyin Corbel **en majuscules**, 80 px (100 px au Baptême).
- **Groupes** : les groupes ajoutés par la régie à son FreeShow ont **le même identifiant dans tous les projets** (Couplet 2 =
  `52d1c2a2225`, Dp = `fc59f43ee44`…). Une diapo qui le porte suit le nom, la couleur et le raccourci réglés chez elle. Relevés
  en plus : Refrain 3 `#3D9970`, Final `#FFDC00`, Tag `#563f3e`, Pré-refrain = `pre_chorus`. Titre du chant : « . » 54 fois,
  « Titre » 4 fois.
- **Découpe (français)** : 479 diapos de deux lignes, 145 d'une, 1 de trois. Une ligne ne finit presque jamais sur un petit mot
  (« C'est une promesse / et pas une récompense »). Les lignes très longues de nos `.cho` font plusieurs diapos.
- **Découpe (chinois)** : les demi-phrases courtes partagent une diapo, séparées par une espace (« 奇异恩典 何等甘甜 »,
  « 圣哉 圣哉 圣哉 »), le pinyin par deux ; les plus longues restent seules. Pinyin **syllabe par syllabe** à l'Intergroupe
  (sauf « 日日夜夜 ») et à Noël : la question 1 du 01/11 est réglée dans notre sens.
- **Deux langues** : 232 diapos avec du chinois sur 505 ont une seconde zone. 94 viennent de chants chinois traduits en français
  (Interfranco, Intergroupe), 138 de chants **français traduits en chinois** (un à l'Intergroupe, huit à Noël), en KaiTi
  120 px sans pinyin.
- **Rare ou propre à un jour, non repris** : « Rien » au milieu d'un chant (5 chants sur 63), « Refrain 1.2 », « Refrain 1.5 »,
  « Dp R2 », « Couplet 1 moitié », sections de projet, shows à plusieurs layouts, image de bienvenue.
- **Nom** : la date pour un culte ; « Interfranco 25/10/26 » et « Intergroupe 29/11/26 » pour les rencontres.

## Décisions

| # | Décision |
| --- | --- |
| FS1 | Entrée **« Exporter pour FreeShow »** du menu **« ⋯ »** de la page d'une setlist (déplacée depuis un bouton en tête de page, dimanche-16, 03/11/2026 : choix produit validé, la régie doit savoir que c'est dans « ⋯ »), **pour la régie seulement**. Depuis le 30/12/2026, **toute l'équipe Régie** (`dansEquipes` ∋ `regie`), quel que soit le lieu coché, sur toute setlist non privée qu'elle peut déjà ouvrir : lieux, groupes, EDD, fêtes (Timothée : « Oui » à « Je montre le bouton d'export à toute la Régie, sur toute setlist non privée qu'elle peut ouvrir ? »). Back-office coupé : rôle `regie` du profil dans la catégorie. Le lien de présentation garde sa règle (`estRegieDeLaSetlist` : la Régie de ce lieu). Être inscrit au planning du jour sans être de l'équipe Régie ne suffit pas. Les **admins** le voient aussi (Timothée, 01/11/2026, après la mise en ligne) ; « peut modifier » seul ne suffit pas. Setlist privée : pas de bouton. Hors ligne : l'entrée reste (rien n'est écrit). |
| FS2 | **Toute la setlist d'un coup**, un fichier `.project` en JSON (pas de zip : aucune image), nommé `JJMMAA.project` d'après la date de la setlist (comme ceux de la régie) ; nom du projet `JJ/MM/AA`. Interfranco, Intergroupe, Noël et Pâques : le nom devant la date (décision déléguée, 30/12). Les passages d'une même fête ont donc le même nom de fichier. Type du fichier `application/octet-stream` : avec `application/json`, Safari sur iPad le nommait `030127.project.json` (audit, n° 417). Fabriqué **dans le navigateur** avec les chants déjà chargés : pas de route API, rien dans `firestore.rules`. |
| FS3 | Un **show par chant** dans l'ordre de la setlist (transitions exclues ; une fusion = un show, sections dans l'ordre de la fusion), `category: "presentation"`, catégorie « Chants » déclarée dans `categories`. Sections et ordre : `playedSections` (reprises comprises), la **version de la présidence** — même texte que « Copier les paroles », sauf les sections « (x2) » (FS11). |
| FS4 | Chaque show : diapo de **titre** (`group: "."`) ; un **groupe par section** (diapo de tête + filles), une reprise réutilise le même groupe ; diapo **vide de fin** `Rien`, sans image (la régie pose la sienne). Sections sans paroles (intro, instrumental) : aucune diapo. |
| FS5 | **Noms et couleurs des groupes** comme la régie : Couplet N, Refrain N, Pré-refrain, Pont (N), Post-refrain, Final, Tag, Dp (dernière phrase, `LAST_PHRASE`) ; couleurs relevées, `globalGroup` de la régie pour chacun (30/12, `GROUPES_GLOBAUX`) ; dans un autre FreeShow, un identifiant inconnu est ignoré et nos nom et couleur restent. Les noms suivent la section (`type`, `number`) et non son libellé libre (`主歌/Couplet (x2)` → Couplet 1). Sortes sans couleur relevée : gris `#AAAAAA`. |
| FS6 | **Style** : celui relevé ci-dessus, **Century Gothic** 100 px, gras, majuscules, blanc `#FFFFFF` (30/12, `#f3f4f7` avant), centré, à une taille fixe de 100 px (`autoFontSize`, comme la régie : FreeShow la prend sans mesurer). Chinois : caractères en **KaiTi 150 px**, pinyin en **Corbel 80 px** comme dans le projet Interfranco de la régie (correction du 01/11 : Century Gothic n'a sans doute pas les voyelles à tons ǎ ǐ ǒ ǔ ǚ), pinyin en majuscules, **sans ajustement automatique** (30/12 : il mettait tout à la même taille). Titre : ajusté, sans taille écrite, FreeShow la calcule. |
| FS7 | **Découpe en français** (refaite le 30/12) : paroles sans accords ni espaces parasites (règles de `lyricsText`), marques de reprise (« (x2) », « X2 », « (bis) ») et ponctuation de bord retirées. Une phrase finie (`.` `!` `?` `…`) ferme sa diapo, sauf une interjection d'un mot (« Oh ! Je T'adore »). Ligne > 30 caractères → une diapo de deux lignes, coupée à l'espace le plus proche du milieu ; une virgule ou un écho entre parenthèses vaut 20 % de la ligne d'avance, un petit mot en fin de ligne 20 % de retard. Ligne > 50 → coupée d'abord en deux de la même façon, chaque morceau suivant ensuite les règles d'une ligne ; il ne se réunit qu'avec un morceau de la même ligne. Ligne ≤ 30 → réunie avec la suivante de la même section si celle-ci fait aussi ≤ 30, sinon seule. Jamais deux sections sur une diapo. |
| FS8 | **Découpe en chinois** (refaite le 30/12) : une diapo par demi-phrase, coupée à `，` `、` `；` `：` `。` `！` `？` (ponctuation retirée), caractères puis pinyin. Après `，` ou `、`, les demi-phrases partagent la diapo tant que celles d'avant ont 4 caractères au plus et le tout 11 au plus : une espace entre les caractères, deux dans le pinyin. Une phrase de plus de 12 caractères sans ponctuation (elle dépasse l'écran à 150 px) se coupe entre deux mots, près du milieu, jamais après 在, 使, 给… ni avant 了, 的, 中… ; une lettre latine compte pour un demi-caractère. Pinyin syllabe par syllabe, comme nos `.cho`. Pas de traduction. |
| FS9 | La régie retouche ce qu'elle veut dans FreeShow : l'export donne un point de départ, pas un résultat figé. Aucune annonce, bienvenue ni image n'est générée. |
| FS10 | **Zone de traduction vide** (go du 30/12/2026) sous les paroles, là où la régie en met une : chants chinois à l'Interfranco, tous les chants à l'Intergroupe, chants français à Noël. Chant français → chinois en KaiTi 120 px (`top` 636,1) ; chant chinois → français en Corbel 70 px (`top` 702). Positions de l'Intergroupe et de Noël, les plus récentes (décision déléguée : celles de l'Interfranco diffèrent un peu). Aucune traduction n'est écrite. Laissée vide, elle ne montre rien ; les paroles sont alors un peu au-dessus du milieu. |
| FS11 | **Couplet, pré-refrain, refrain, pont ou final marqué « (x2) »** (go du 30/12/2026) : joué deux fois, sauf si l'ordre joué le répète déjà de suite. Un Tag ou une intro marqués restent joués une fois, comme chez la régie à Noël. Décision déléguée, 30/12 : « (x3) » et « (x4) » autant de fois qu'écrit (4 sections du recueil). |

### Qui voit la setlist, qui voit le bouton (30/12/2026, back-office ouvert)

`canSeeSetlist` et `peutExporterFreeShow` (`src/lib/access.ts`), exécutés pour chaque catégorie, setlist non privée. Un
membre de l'équipe Régie s'appelle ici « la régie » ; « son lieu » est un lieu coché pour lui à la Régie (`lieuxRegie`).

| Setlist | La régie la voit si… | Bouton, avant le 30/12 | Bouton, depuis |
| --- | --- | --- | --- |
| Culte Francophone, Intergroupe, Interfranco, Campus | c'est son lieu ; ou il sert à Louange dans ce lieu ; ou son nom est au planning ce jour-là | c'est son lieu | dès qu'elle la voit |
| Groupe Paix, Fidélité, Bonté | c'est son groupe ; ou son nom est au planning ce jour-là | jamais | dès qu'elle la voit |
| 中班, 大班, 高班 | il est aussi de l'équipe EDD ; ou son nom est au planning ce jour-là | jamais | dès qu'elle la voit |
| Noël, Pâques | toujours (tout compte connecté) | toujours | toujours |

- Créateur, équipe de la setlist et gestionnaire du planning la voient aussi ; cela ne donne pas le bouton.
- Admins : tout, bouton compris. Setlist privée : aucun bouton. Back-office coupé : rôle `regie` du profil dans la catégorie.
- **Voir sans bouton**, avant : la régie sans ce lieu coché, mais inscrite au planning du jour ou membre du groupe ou de l'EDD. C'est
  l'explication la plus probable de « on ne pouvait pas le faire partout ».
- **Entrée grisée** : avant le 30/12, un chant retiré du recueil la laissait grisée pour toujours, et la raison était dans un
  `title`, invisible au toucher. La raison s'écrit maintenant dans l'entrée ; un chant disparu n'empêche plus l'export (son
  titre reste, un message le nomme) ; un chant mal chargé est nommé et relu, sans fichier à trou.

## Vérification

- Tests unitaires de la fabrication (Playwright, sans navigateur : `test` sur les fonctions pures) : JSON valide,
  ordre des shows, reprises = même id de groupe, titres, Dp, découpe FR (ligne longue coupée, deux courtes réunies,
  virgule de coupe retirée) et ZH (demi-phrases, pinyin réparti).
- Spec Playwright sur les **trois appareils** : le bouton paraît pour un compte régie (fausse session,
  `tests/helpers/fakeSession.ts`, noms fictifs), pas pour un musicien, un admin sans rôle régie ni un visiteur ; le
  clic télécharge un `.project` dont le contenu est relu. 1 chant FR + 1 chant ZH au moins.
- **Essai réel par la régie** : importer l'export d'une setlist récente dans FreeShow et le comparer au fichier fait
  à la main ; régler les seuils de FS7 d'après ses retours.

## Avancement (01/11/2026)

- **Tranche 1** : `src/lib/setlist/freeshow.ts` (fonctions pures) — `fabriquerProjetFreeShow`, `decouperFrancais`,
  `decouperChinois`, `nomDeGroupe`, `nomFichierFreeShow` ; seuils `LIGNE_LONGUE`, `COUPE_VIRGULE_MIN/MAX`. Forme
  du JSON calée sur les `data.json` de la régie (ids de 11 caractères hexadécimaux, layout avec `children` en
  objet, zone du titre à part). `paroleDeLigne` sortie de `lyricsText` (`copyLyrics.ts`) pour un nettoyage commun.
  Tests purs : `tests/freeshow-fabrication.spec.ts`.
- **Tranche 2** : fonction `exporterFreeShow` (`ExportFreeShow.tsx`) appelée par une entrée du menu « ⋯ » (`ActionsPartagees`, `MenusSetlist.tsx`), dans les deux dispositions de la
  setlist, grisée tant que les chants chargent (dimanche-16 : ce n'était plus un bouton sous le lien de présentation) ; drapeau extrait en `estRegieDeLaSetlist` / `peutExporterFreeShow`
  (`src/lib/access.ts`), réutilisé par `peutChangerPresentation`. Test `tests/export-freeshow.spec.ts` (trois
  appareils + serveur coupé).
- **Exemple pour l'essai** : `docs/freeshow/011126.project` (Gloire à son nom, 主的喜乐是我力量, Abba Père ; ordre
  par défaut des chants, sans structure de présidence).
- **Choix faits en codant** (à revoir à l'essai si besoin) : une reprise se reconnaît au nom du groupe et à
  ses paroles (30/12 ; à l'`id` de la section avant) ; titre d'un chant chinois en KaiTi 150 px ; la découpe
  chinoise coupe aussi à `、`, `：`, `！`, `？` ; une ligne chinoise sans pinyin donne une diapo sans pinyin ;
  intro → « Intro », autre → « Autre » (gris) ; la route `/api/setlist/presentation` garde son propre calcul (elle
  croise le planning du jour), seul le client partage le drapeau.

### 30/12/2026 : d'après les 12 projets

Comparaison des projets avec l'export de nos `.cho`, groupe par groupe, sans compter titres, Dp et diapos vides. « Identique » :
mêmes mots et même coupure de ligne, sans tenir compte des accents, des majuscules ni de la ponctuation. Le reste vient
surtout de paroles différentes et de choix que la régie fait à l'oreille.

| | Avant | Après |
| --- | --- | --- |
| Français (38 chants, 663 diapos de la régie) : diapos identiques | 309 (47 %) | 402 (61 %) |
| Français : même texte sur la diapo, coupure de ligne à part | 453 (68 %) | 501 (76 %) |
| Français : nombre de diapos (régie 663) | 629 | 658 |
| Chinois (13 chants, 242 diapos de la régie) : diapos identiques | 147 (61 %) | 194 (80 %) |
| Chinois : nombre de diapos (régie 242) | 266 | 237 |
| Groupe global de la régie (220 groupes) | 135 (61 %) | 201 (91 %) |

- Français : seuils réglés sur une moitié des chants et contrôlés sur l'autre, gain des deux côtés. Chinois (13 chants
  seulement) : seuils choisis sur l'ensemble, le gain vient presque tout d'une moitié. Essayé et laissé : ne pas réunir une
  ligne qui revient dans la section (mieux sur une moitié, moins bien sur l'autre).
- Perdu au passage : trois chants chinois où la régie sépare des demi-phrases courtes que l'export réunit (« 我要赞美，跳舞赞美 » à
  l'Interfranco, « 道成为人，释放我们 » à Noël) ; en français, quelques chants perdent une ou deux diapos.
- Relecture (trois relecteurs, chacun contredit par un autre) : 14 constats confirmés, tous corrigés (diapo faite d'un
  guillemet ou d'un « Oh » seul, fin de ligne longue mêlée à la suivante, particule chinoise en tête de diapo, refrain
  réécrit compté comme un nouveau groupe, erreurs de cette spec). Laissé : le nom de groupe suit le type de la section
  et non son libellé (FS5), d'où un « Post-Refrain » nommé « Refrain 1 » dans `gloire-a-dieu.cho`.
- Recueil entier (385 chants) : aucune parole perdue, aucune diapo sans lettre, pinyin toujours aligné.
- Exemple régénéré : `docs/freeshow/011126.project` (Gloire à son nom, 主的喜乐是我力量, Abba Père, 日日夜夜).
- **À revérifier sur le Mac** : le nom du fichier dans Safari, iPhone et iPad (simulateur) ; l'ouverture de l'exemple dans
  FreeShow, la taille des caractères et du pinyin, les couleurs de groupes sur le poste de la régie.

### 30/12/2026, suite : les cinq questions tranchées

Timothée : « go pour tes recommandations sur les cinq questions ».

1. **Traduction** : zone vide déjà placée (FS10). FreeShow garde une zone vide à l'import et sa police quand on y tape ; lu
   dans son code, pas essayé.
2. **« (x2) »** : jouée deux fois (FS11).
3. **Diapo « Rien » au milieu** pendant un instrumental (5 chants sur 63) : non.
4. **Images** (bienvenue, fond de titre, annonces) : non, elles restent sur le poste de la régie.
5. **Réimport** : on laisse FreeShow créer « Abba Père 2 » ; remplacer effacerait les retouches.

Exemple à deux langues : `docs/freeshow/Intergroupe 291126.project` (Gloire à Dieu, 日日夜夜).

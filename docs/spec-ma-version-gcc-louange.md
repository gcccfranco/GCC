# Ma version dans GCC Louange (BC)

Statut : **BC-1 à BC-6 faites le 18/12/2026, BC-7 (a, b, c) faite le 19/12/2026** sur le go de Timothée (table
d'Avancement en fin de document). Reste le regard de Timothée sur son Mac pour BC-6 et BC-7 (sessions cloud, rien vu au
simulateur) et la mise en ligne, sur un ordre à part. Le cadrage du
17/12 (ci-dessous) reste valable ; la spec complète commence à « Spec du 18/12/2026 ».

## Demande (Timothée, 17/12/2026, mots gardés)

- « peut être qu'il faut aussi avoir la possibilité de modifier un accord dans l'application des musiciens aussi »
- « je pense que tous les trucs de partage de version et tout on déplace dans l'application et on retire de
  l'application principale »
- Sur « Adapter » : « le président de louange aussi l'utilise mais il a pas accès à l'application des musiciens »
- Sur la proposition résumée ci-dessous : « oui »

- **18/12/2026**, après la réponse « modifier les accords et les paroles n'existe pas encore dans GCC Louange (…) dans
  l'app, c'est le lot BC, pas commencé » : « je veux aussi que tu fasses ça ».

## Décidé le 17/12/2026

- **Ce qui va dans GCC Louange** : Ma version, avec ses retouches d'accords et de paroles et le choix des sections ; le
  partage d'une version ; le choix d'une version partagée ; « modifier un accord » depuis le lecteur.
- **Ce qui reste sur le site GCC** : « Adapter », la préparation officielle d'un chant pour toute la setlist. La
  présidence s'en sert, et elle n'a pas accès à GCC Louange (`estMusicien`, `src/lib/access.ts`).
- **Ordre** : d'abord construire dans l'app, puis le faire vérifier sur le Mac, et seulement ensuite retirer du site.
  La fonction n'est jamais absente des deux apps à la fois.
- **Données** : les deux apps lisent la même base. Rien n'est à migrer : les versions faites et partagées restent.

## Décidé le 18/12/2026

- **Le site affiche toujours la version du culte** (Timothée, 18/12/2026, avec le go de BC-6). Sans le menu « Je lis »,
  le site lit celle de la setlist, jamais une partition personnelle ou partagée ; celles-ci ne se lisent que dans GCC
  Louange. Raison : le site garde la préparation officielle, et quelqu'un sans accès à GCC Louange (la présidence) ne
  doit pas rester bloqué sur une ancienne version « Pour moi » sans menu pour en sortir.
- **Rien n'est supprimé dans la base** : partitions, partages, choix et anciennes « Ma version » restent.
- Cela vaut pour la vue Partitions de la setlist, la page du chant et tout lecteur encore servi par le site.

## Proposé, à confirmer dans la spec

- **Entrée** : par le Crayon, pas au simple toucher. Depuis F1 (`spec-corrections-app-installee.md`), toucher un accord
  ouvre l'accord ; en jouant, un toucher de travers ne doit rien modifier.
- **Fenêtre** : la fenêtre d'édition d'une ligne existante (`src/components/setlists/EditLineSheet.tsx`). Elle sait
  déjà changer un accord ou des paroles et proposer « Toutes les répétitions / Seulement ce passage ».
- **Passages** : depuis le lecteur, on touche un passage précis, donc « Seulement ce passage » par défaut.
- **Ordinateur** : la préparation se fait souvent au calme, au clavier. La fenêtre doit être soignée dans la
  disposition ordinateur de l'app.

## Avant de commencer

- **S2** de `spec-corrections-app-installee.md` (un refrain modifié à toutes ses répétitions) se diagnostique d'abord,
  sur le Mac. Ce lot bâtit sur la même fenêtre et la même gestion des passages.
- À relire : `spec-version-perso.md`, `spec-ma-partition.md` (MP-1 à MP-6, partage MP-4), `spec-app-musiciens.md`
  (D5, D6) et `spec-harmonie.md`. Harmonie est « jamais en mode louange » : vérifier que modifier un accord dans le
  lecteur n'y contrevient pas, puisque Harmonie parle des aides, pas des retouches.

## Questions ouvertes

- **Ouvrir GCC Louange à la présidence**, ce qui reviendrait sur D5 de `spec-app-musiciens.md` ? Depuis D6, le président
  de louange qui n'est pas musicien n'a plus de mode louange. Le lecteur a déjà une vue « présidence ». Décision de
  Timothée, sans urgence : le lot marche sans elle.

## Spec du 18/12/2026

### Ce qui existe aujourd'hui (relevé dans le code le 18/12)

- **Sur le site**, la retouche d'une ligne passe par le bouton Crayon, la barre `BarreCrayon` (Accord, Paroles, Terminé)
  et la feuille `EditLineSheet` : page d'un chant (`SongDetailClient.tsx`, `toucherLigne`, `retoucher`) et page d'une
  setlist (`SetlistDetailClient.tsx`, `editBase`, « Pour moi / Pour tout le culte »). « Pour moi » écrit ma partition
  (`mp.enregistrer`, collection `partitions`, `{uid}__{slug}`), avec une file hors ligne.
- **Dans GCC Louange**, le lecteur (`PerformanceMode`) ne sait pas toucher une ligne : `BlockRenderer` rend `SectionView`
  sans `onLineSelect`. Son Crayon (`annotateMode`, `BarreAnnotation`) trace des traits ; `spec-ma-partition.md` (MP-5)
  disait : au mode louange le Crayon trace seulement, la retouche reste sur la page de setlist. **Ce lot revient
  là-dessus**, à la demande de Timothée.
- « Ma version », dans le menu du chant, n'existe que dans une setlist et ouvre l'ordre de mes sections
  (`MyStructureSheet`). Toucher un accord ouvre le dictionnaire (F1).
- **Chant seul** (`LecteurChantSeul`) : le lecteur reçoit le chant d'origine, sans « Version lue » ni ma partition.
- **Partage** (MP-4) : partager, choisir une version partagée et garder une copie existent sur le site seulement
  (`PartagerMaPartition`, `MenuJeLis`). L'app lit déjà les versions partagées dans une setlist (Options › Version lue).

### Ce que le lot construit

Quatre tranches dans l'app, puis une vérification par Timothée, puis le retrait du site sur un go à part.

**BC-1. Retoucher une ligne dans une setlist.**
- Entrée : le Crayon du lecteur. Sa barre gagne deux outils, **Accord** et **Paroles**, à côté du stylo, du surligneur
  et de la gomme. Avec l'un des deux, on ne trace plus : chaque ligne de texte devient touchable (cadre pointillé, comme
  sur le site) et un toucher ouvre `EditLineSheet`, au-dessus du lecteur. « Terminé » quitte le Crayon comme aujourd'hui.
- Hors du Crayon rien ne change : toucher un accord ouvre toujours le dictionnaire, un toucher de travers ne modifie rien.
- La retouche est **pour moi** : elle s'écrit dans ma partition, jamais dans la setlist. Aucune question « Pour moi /
  Pour tout le culte » dans l'app (« Adapter » reste sur le site).
- Section jouée plusieurs fois : le choix « Toutes les répétitions / Seulement ce passage » s'affiche, « Seulement ce
  passage » d'avance (le passage touché, retrouvé par `memePassage`, comme S2).
- Après l'enregistrement, la version lue de ce chant passe à « la mienne » et la page se remet en place sur le passage
  retouché. Les traits accrochés au texte suivent (MP-5).
- La feuille garde tout ce qu'elle sait faire : remplacer, déplacer, ajouter, retirer un accord ; paroles et pinyin ;
  ligne instrumentale ; supprimer la ligne (avec confirmation).
- Technique : `PerformanceMode` reçoit `onLineSelect(itemIndex, ligne, sectionUid)` et le passe à `BlockRenderer` →
  `SectionView` (qui sait déjà le faire) ; `SetlistDetailClient` y branche la retouche qu'il a déjà pour la vue
  Partitions, destination « moi » forcée quand `app === "musiciens"`.

**BC-2. Chant seul : lire et retoucher ma version.**
- Le lecteur d'un chant seul lit ma partition si j'en ai une, et propose « Version lue » dans les Options (la mienne,
  l'originale, celles qu'on m'a partagées), comme dans une setlist.
- Le Crayon y a les mêmes deux outils. « Ma version » (ordre de mes sections) apparaît aussi dans le menu du chant.
- Technique : `LecteurChantSeul` charge `useMesPartitions` et `lire(...)` ; la retouche est un crochet
  `useRetoucheChant` écrit pour l'app. `SongDetailClient` n'est pas refait : sa retouche part avec BC-6.

**BC-3. Partager depuis l'app.**
- Options › Version lue : sur « la mienne », un bouton « Partager » ouvre la feuille de partage existante
  (`PartagerMaPartition` : équipe du dimanche, personnes, traits, toutes mes partitions) ; sur la version d'un autre,
  « Garder une copie ». Mêmes règles et mêmes écritures que sur le site.

**BC-4. Libellés et soin.**
- Menu du chant : « Ma version » devient « Ordre de mes sections » (c'est ce qu'elle ouvre) ; l'entrée « Sections »
  (aller à une section) ne change pas. Une ligne d'aide dans la barre du Crayon dit, à la première ouverture, que
  Accord et Paroles modifient « ma version ».
- La feuille est vérifiée et soignée sur ordinateur (clavier : Entrée enregistre, Échap ferme, Suppr et ⌫ pareil) et
  sur iPhone (clavier affiché, zone sûre).
- FR et 中文 pour tout nouveau libellé (`python3 scripts/build-fonts.py` si un caractère manque).

**BC-5. Vérification par Timothée**, sur son Mac et dans le simulateur, les deux apps installées.

**BC-6. Retrait du site, sur un go à part**, après BC-5 : « Pour moi » du Crayon (pages du chant et de la setlist),
le menu « Je lis » et le partage. « Adapter » et « Pour tout le culte » restent. La fonction n'est jamais absente des
deux apps à la fois.

### Décisions déléguées (18/12, faciles à défaire)

- **Entrée par la barre du Crayon** plutôt qu'une entrée de menu : un seul Crayon pour tout ce qui change ma partition,
  et le cadrage du 17/12 disait déjà « par le Crayon ». Si Timothée préfère une entrée « Modifier accords et paroles »
  dans le menu du chant, c'est un bouton à déplacer.
- **Pas de planche** : aucun nouvel écran, la feuille et la barre existent ; les deux outils ajoutés se montrent en
  captures (iPhone, iPad, ordinateur) avant BC-5. Une planche se fera si le résultat ne convient pas.
- **Page de scan 简谱** : les outils Accord et Paroles y sont grisés, avec la raison écrite (« Passe en Paroles pour
  modifier ») et un bouton qui bascule la page en paroles. Modifier les accords posés sur le scan n'est pas dans ce lot.
- **Je lis la version d'un autre** : la retouche suit la règle du site (`lecture.modifiable`) : il faut d'abord « Garder
  une copie », la barre le propose.
- **« Ordre de mes sections »** comme nouveau nom : à confirmer à l'œil par Timothée en BC-5.
- **Un bouton de la barre échange les outils** (décision déléguée, 18/12, BC-1) : la barre du Crayon n'a pas la place
  de deux outils de plus (mesuré : 24 px libres sur téléphone, 29 px sur tablette). Un bouton « Modifier accords et
  paroles » remplace donc les outils de trait (stylos, gomme, signes) par « Accord » et « Paroles », et « Revenir aux
  traits » les rend ; sur téléphone ce bouton est dans la barre du haut, à côté d'Annuler et Rétablir. Les traits déjà
  posés restent affichés pendant la retouche. Se défait en déplaçant un bouton.
- **Le cadre des lignes est un contour, pas une bordure** (décision déléguée, 18/12, BC-1) : la hauteur des lignes ne
  change pas quand on prend un outil, donc ni la mise en page ni les traits ne bougent.
- **Un toucher ne tourne jamais la page pendant la retouche** (décision déléguée, 18/12, BC-1) : il vise une ligne ;
  le balayage, les onglets de bord et les flèches de la barre tournent toujours la page. La loupe revient à 100 %.
- **Je lis la version du culte ou l'originale alors que j'ai ma partition** (décision déléguée, 18/12, BC-1) : la
  retouche est grisée, avec « Tu ne lis pas ta partition : rouvre-la pour la modifier » et le bouton « Lire ma
  partition ». Sinon la retouche écraserait ma partition par le texte lu. Sans partition à moi, la retouche crée la
  mienne à partir de ce que je lis.
- **La vue « Structure seule »** (décision déléguée, 18/12, BC-1) : pas de ligne à toucher, les deux outils sont
  grisés avec « Affiche les paroles pour modifier » et son bouton.
- **La feuille montre les accords comme le lecteur** (décision déléguée, 18/12, BC-1) : dans la tonalité affichée, capo
  et tonalité de mon compte compris ; l'accord s'enregistre ramené à la tonalité du chant.
- **Setlist ouverte depuis sa copie hors ligne** (décision déléguée, 18/12, BC-1) : comme sur le site et comme « Ordre
  de mes sections », la retouche n'est pas proposée (les partitions ne sont pas chargées), le Crayon garde ses traits.
  Réseau coupé après l'ouverture : la retouche attend dans la file et part au retour du réseau (critère 5).
- **Chant seul : la couche du dessous est le chant d'origine** (décision déléguée, 18/12, BC-2) : sans setlist il n'y a
  pas de version du culte ; « Version lue » propose la mienne, celles qu'on m'a partagées et le chant d'origine. Une
  partition retouchée dans une setlist se relit dans le chant seul par la même fusion que sur la page du chant.
- **Chant seul : « Seulement ce passage » quand ma structure rejoue la section** (décision déléguée, 18/12, BC-2) : dans
  l'ordre du chant, chaque section n'est jouée qu'une fois et le choix ne se pose pas. Une partition partagée se lit
  dans l'ordre du chant, comme sur la page du chant du site.
- **Chant seul : les traits du Crayon s'enregistrent dans ma partition** (décision déléguée, 18/12, BC-2) : avant le
  lot, le chant seul ne branchait pas l'enregistrement des traits ; lire ma partition les amène (MP-5), avec la même
  file d'attente hors ligne.
- **Partage : deux boutons sous la liste de « Version lue »** (décision déléguée, 18/12, BC-3) : « Partager ma
  partition… » dès que j'ai une partition de ce chant (la règle et les mots du menu « Je lis » du site), « Garder une
  copie » quand la version lue est celle d'un autre (confirmation si j'en ai déjà une). Les Options se ferment d'abord :
  la feuille de partage et la confirmation s'ouvrent sur le lecteur.
- **La feuille de partage est la feuille du bas à toutes les tailles dans l'app** (décision déléguée, 18/12, BC-3) : sur
  le site c'est un popover ancré au menu « Je lis », qui n'existe pas dans le lecteur. En chant seul, l'équipe proposée
  est celle du prochain culte qui joue ce chant (ce que fait déjà la page du chant).
- **La ligne d'aide se montre quand on prend Accord ou Paroles pour la première fois** (décision déléguée, 18/12,
  BC-4) : à l'ouverture du Crayon les deux outils ne sont pas encore à l'écran. « Accord et Paroles modifient ta version
  du chant, pour toi seul. Touche une ligne. » ; « Compris » ou un toucher sur une ligne la range ; retenue sur
  l'appareil (`perf-retouche-aide-vue`), comme l'aide des accords.
- **Clavier de la feuille** (décision déléguée, 18/12, BC-4) : Entrée fait le bouton principal de l'étape (valider
  l'accord, valider les paroles, puis enregistrer la ligne) ; Suppr et ⌫ retirent l'accord choisi, l'un comme l'autre,
  et rien d'autre (supprimer une ligne reste derrière son bouton et sa confirmation) ; un champ de texte garde Suppr et
  ⌫, une saisie chinoise en cours garde Entrée ; un bouton atteint par Tab garde Entrée ; Échap ferme la feuille sans
  quitter le Crayon. La feuille étant celle du site, le Crayon du site en profite aussi.
- **iPhone** (décision déléguée, 18/12, BC-4) : le bas de la feuille compte la zone sûre (`--sab`) ; la touche Entrée du
  clavier dit « OK » (`enterKeyHint`) et valide, pour ne pas chercher le bouton sous le clavier. Le déplacement de la
  feuille par le clavier d'iOS n'est pas touché (réglage du tiroir déjà tranché) : à regarder dans le simulateur.
- **Polices chinoises** (18/12, BC-4) : aucun caractère nouveau dans les libellés ajoutés (comparé au jeu d'avant le
  lot) ; `scripts/build-fonts.py` n'avait rien à refaire.
- **Technique de BC-1, telle que codée** (18/12) : le lecteur ne reçoit pas `onLineSelect(itemIndex, …)` mais une prop
  `retouche` (`RetoucheLecteur` : `onLigne(LigneTouchee, ligne)`, `onGarderCopie(slug)`) ; `LigneTouchee` porte le chant,
  sa position, le passage, l'outil et la tonalité affichée. La setlist et le chant seul y branchent chacun leur retouche.
- **Suite de la relecture** (décisions déléguées, 18/12) :
  - une partition pas encore lue (lecture en cours ou refusée) ne se réécrit jamais : Accord et Paroles sont grisés avec
    « Partition indisponible pour le moment », « Ordre de mes sections » et « Garder une copie » ne sont pas offerts, et
    l'écriture du chant seul refuse ;
  - une retouche part de ma partition telle qu'elle est, écritures en route comprises (`lireLocale`) : un trait tout
    juste tracé n'est plus perdu sur réseau lent ;
  - je lis une ancienne « Ma version » de la setlist alors que j'ai ma partition : même blocage que pour le culte ou
    l'origine ; une page sans chant à moi (enchaînement) : « Cette page ne se modifie pas ici » ;
  - `choisir` (`useMesPartitions`) écrit les choix l'un après l'autre : deux choix rapprochés s'écrivaient dans le
    désordre (défaut d'avant le lot, sur le site aussi) ;
  - feuille : Entrée tenue ne compte qu'une fois ; flèches et « Supprimer l'accord » à 44 px, « Seulement ce passage /
    Toutes les répétitions » avec sa zone de 44 px au toucher ; dans l'app la question dit « Supprimer cette ligne de ta
    version ? » ;
  - laissé tel quel et signalé : les touches du pavé d'accord (40 px), `role="status"` monté avec son texte, un conflit
    de fusion figé par une retouche (comme sur le site), les quatre copies de l'objet « ma partition réécrite », et
    `ecrireMaPartition` du site qui n'attend pas la lecture (d'avant le lot).
- **Corrections après la vérification au simulateur (BC-5, 18/12 ; Timothée : « Corrige tout même ce qui est hors
  lot »)**, décisions déléguées :
  - **cadres du lecteur** : un cadre pointillé par section et un filet entre deux lignes, posés dans l'interligne
    (`cadres-lecteur`, `globals.css`), à la place d'un contour tracé 2 px à l'intérieur de chaque ligne, qui barrait le
    haut des accords et faisait un cadre de la hauteur des lettres sur une Intro d'accords seuls. Toujours rien qui
    prenne de la place : les pages ne se recoupent pas en prenant l'outil. Le filet se dessine en `::after` (un
    fond) : `::before` porte le signe d'une ligne retouchée, qu'un filet posé là effaçait (relecture). La cible
    d'une ligne d'accords seuls (14 px de haut) déborde : 44 px quand rien ne la borde, 6 px de plus du côté d'une
    ligne de paroles, rien sur une autre ligne d'accords seuls (la seconde prenait le bas de la première,
    relecture). Les 44 px ne sont pas tenables pour une ligne d'accords serrée entre deux autres lignes sans changer
    la mise en page ;
  - **pavé d'accord** : « Annuler » et « Valider l'accord » restent collés au bas de la feuille quand le pavé dépasse
    (« / basse » ouvert sur iPad couché, Safari d'iPhone) ; la marge du bas et la zone sûre passent sur la feuille
    elle-même, pour que rien ne défile sous les boutons. Vaut aussi pour la feuille d'accord du calque 简谱 (12 px de
    sa marge du bas restent sur le pavé, que la marge négative des boutons reprend). Le titre de la feuille de la
    ligne gagne 8 px dessous (`pb-2`), le corps défilant n'ayant plus de marge haute ;
  - **flèches ↶ ↷** grisées (et ⌘Z sans effet) tant que l'outil Accord ou Paroles est pris : elles ne défont que des
    traits. Défaire une retouche resterait à construire (la retouche est déjà écrite) : on rouvre la ligne ;
  - **site, « Annuler » sur « Pour moi / Pour tout le culte »** : la feuille de la ligne se rouvre avec la retouche
    (`brouillon`), au lieu de la perdre ; une suppression annulée garde la retouche d'avant, une ligne instrumentale
    qu'on ajoutait se rouvre prête à valider (`apres`) ; la décision MP-3 du 12/11 (fermer la feuille avant la
    question) tient ;
  - **site, page derrière la feuille** (iPhone et iPad) : après le clavier, la page revient où elle était, que la
    feuille se ferme seule ou que la question « Pour moi / Pour tout le culte » la suive (`usePositionRendue`,
    `src/hooks/`, posé dans `EditLineSheet` et `ChoixDestination`). iOS fait défiler la page pour montrer le champ
    des paroles au-dessus du clavier et l'y laisse. La position se lit à la première feuille seulement et se rend
    400 ms après la dernière fermée, sauf si la page a changé entre-temps. Deux versions d'avant, jamais
    commitées : l'une lisait la position après le verrou de l'app installée (0) et renvoyait la page en haut, vue au
    simulateur ; l'autre la relisait à chaque feuille, donc déjà déplacée (relecture). Le test fait défiler la page
    comme le clavier, que Chromium n'a pas ;
  - **pavé d'accord, « / basse »** : ses touches viennent d'elles-mêmes au-dessus des boutons collés quand on
    l'ouvre (`scrollIntoView`), au lieu de s'ouvrir cachées dessous ;
  - **Options d'affichage rouvertes pendant qu'elles sortent** (« Garder une copie » les ferme, on y revient
    aussitôt) : elles repartent de leur première page, pas de la sous-page quittée ;
  - **libellés** : sur le site la suppression demande « Supprimer cette ligne ? » (le lieu se choisit après) ; la
    note d'une page de scan dit « La 简谱 est une image : affiche les paroles pour modifier. » ; « Ordre de mes
    sections » d'un chant seul ne parle plus de la présidence ; sous « Version lue » du mode louange du site,
    « Retenu sur ton compte » ;
  - **paroles en chinois** : un caractère ajouté ou retiré ne décale plus les accords posés après lui (`setLyrics`,
    par le début et la fin restés les mêmes). Le pinyin n'est pas recalculé : il faudrait un dictionnaire de pinyin
    dans l'app (plusieurs centaines de Ko) ; l'alerte « N mot(s) pinyin pour M caractère(s) » reste ;
  - **hors lot** : `Coquille` ne lit plus `window` au rendu du serveur (page Connexion) ; la mesure des pastilles
    d'iPadOS est gardée d'un évènement à l'autre et refaite au retour au premier plan ;
  - **hors lot, flou en haut de l'iPad** (Timothée, 18/12 : « sur l'ipad il y a toujours ce flou en haut ») : net
    au lancement, le flou d'iOS revient au retour de la fenêtre « Ouvrir GCC » et reste jusqu'à la fermeture de
    l'app. Rien ne change alors dans la page (défilement, hauteurs, zones sûres : sondés, identiques). Essayés au
    simulateur, sans effet : retirer puis remettre la bande de l'heure, une bande de 12 px (WebKit lit sa couleur
    dans le style au-delà de 10 px, par une capture de pixels en dessous ; elle mord de 4 px sur les barres de
    l'iPad, remise à 8 px), faire défiler puis revenir, une navigation sur place, la balise `viewport`. Seul un
    rechargement l'ôte : `BandeHeure` recharge donc la page sur iPad, app installée, quand ce retour arrive (il est
    le seul à donner `pagehide` puis `pageshow` sans quitter la page ; l'écran d'accueil ne donne que
    `visibilitychange`). Le lecteur rouvre son chant, à sa page (mémoire de l'app, D13). Décision déléguée, 18/12 :
    un rechargement d'une seconde vaut mieux qu'un voile sur les barres jusqu'au prochain lancement ; se défait en
    retirant les deux écouteurs. Rien sur iPhone, où le flou ne revient pas ;
  - **corrigé du même coup, iPadOS** : l'iPad tourné pendant que la fenêtre « Ouvrir GCC » est ouverte laissait
    l'app à la largeur d'avant au retour (un essai sur la balise `viewport` n'avait rien changé). Le rechargement
    au retour la remet à la bonne largeur (vu au simulateur, capture gardée) ;
  - **relevé, non corrigé** (hors de la retouche) : à 140 % de taille de texte sur téléphone, la première page ne
    porte que l'Intro (la pagination garde le couplet entier) ; en prenant le Crayon sur iPad, la barre plus haute
    de 13 px renvoie le dernier bloc d'une page pleine à la page suivante (déjà vrai avec les traits, d'avant le
    lot) ; dans la feuille d'une ligne chinoise, une virgule peut passer seule à la ligne ; la `Coquille` rend
    sans panneau épinglé côté serveur (sondé : aucun écart d'hydratation sur la page Connexion, seule à y passer) ;
    sur iPad, un chant d'une page s'est montré une fois en deux pages après un aller-retour à l'écran d'accueil
    (non reproduit en deux essais) ; `louange-tous-les-chants:159` est rouge sur téléphone, autant sur le commit
    d'avant le lot (copie à part, 3 sur 3) : le test rouvre le menu Setlist pendant qu'il se ferme.

### BC-6 : le retrait du site (18/12/2026), décisions déléguées

Go de Timothée pour BC-6 seule, avec la décision du 18/12 (« Décidé le 18/12/2026 », plus haut).

- **Là où un musicien sans droit sur la setlist avait « Pour moi » : rien** (décision déléguée, 18/12). Pas de bouton
  Crayon, pas de renvoi. Raisons : un renvoi mènerait à une porte fermée pour qui n'a pas l'app ; la barre est mesurée
  au pixel (repli B7) et un bouton de plus y coûte de la place au téléphone ; une fois le retrait du mode louange en
  place (`NEXT_PUBLIC_APP_MUSICIENS`), « Jouer dans GCC Louange » est dans la même barre pour les musiciens, et c'est là
  que le Crayon vit. **Limite, relevée à la relecture** : tant que cet interrupteur est éteint (son état par défaut),
  ce bouton n'existe pas, et un musicien n'a sur la setlist ni Crayon ni chemin vers l'app (il reste Profil › GCC
  Louange). À regarder par Timothée avant toute mise en ligne ; se défait en ajoutant un lien. Sur la page d'un chant,
  le Crayon n'existe plus pour personne.
- **Le Crayon du site garde son nom et sa place**, pour qui règle la setlist (`canEditSetlist`) seulement. Sa retouche
  va **à tout le culte, sans question** : la feuille « Pour moi / Pour tout le culte » n'avait plus qu'une réponse. La
  ligne d'aide du Crayon le dit : « La retouche vaut pour tout le culte : tout le monde la lit. » (铅笔：… 修改适用于
  整场聚会，所有人都会看到。). Avant, « Pour moi » était coché d'avance : un « Enregistrer » rapide ne touchait que
  soi ; maintenant il touche tout le monde, d'où la phrase. « Rétablir l'original » et l'historique marchent comme avant.
- **Le site lit la version du culte partout** : vue Partitions, sommaire, liste, PDF, page du chant (ouverte d'une
  setlist : sa version ; seule : le chant), lecteur du site (`?louange=1`, tant que le retrait du mode louange n'est pas
  en place). Ni ma partition, ni une partition partagée, ni une ancienne « Ma version » (`versions/{uid}`), ni mon
  choix « Je lis » n'y changent quoi que ce soit ; le signe des lignes changées par le culte reste. Fait à la source
  (`lectures`, `myItems`, `ancienneVue` de `SetlistDetailClient`, selon `app`) : le code partagé de l'app n'a pas bougé.
- **Le lecteur du site garde les traits du Crayon** (ils s'écrivent dans ma partition sans toucher à mon texte ni à mon
  partage) : ils ne sont pas dans les trois retraits. Les traits d'une partition partagée ne s'y voient plus.
- **Parti avec « Pour moi », et absent des deux apps** (à trancher par Timothée, voir « Reste à décider » plus bas) : ces gestes
  n'existaient que sur le site et supposaient d'y lire ma version. Les données restent dans la base et se lisent dans
  l'app ; ce sont les gestes qui manquent.
  1. « Essayer dans Ma version » d'Harmonie (une idée d'accords posée dans ma version, Crayon ouvert).
  2. Retoucher pour moi les accords du **calque 简谱** (l'app les affiche, ne les modifie pas : hors lot, BC-1).
  3. Régler un conflit (« Garder la mienne / Prendre celle du chant ») : l'app montre le conflit, sans les deux boutons.
  4. « Passer au culte » (ma ligne devient celle du culte) et « Revenir à la présidence » (effacer mes retouches d'un
     chant ; dans l'app on lit la version du culte par « Version lue », sans effacer la sienne).
  5. La tonalité retenue dans ma partition sur la page du chant, et le PDF « Ma version » de la setlist.
- **Code retiré** : `ChoixDestination.tsx`, les composants `MenuJeLis`, `LigneMaPartition`, `LignePartagee` (le fichier
  garde `libelleLecture`, que l'app utilise), « Ordre » de `BarreCrayon`, le Crayon de `SongDetailClient` et
  d'`ActionsChant`, `reglerConflit`, `handlePasserAuCulte`, `ligneDuCulte`, « Essayer » d'`IdeesDuChant`. Libellés
  retirés (FR et 中文) : `maPartition.jeLis`, `dansLaSetlist`, `retouchee`, `retoucheeSansDate`, `enAttente`,
  `maPartition.crayon.ordre`, `choixTitre`, `pourMoi`, `pourMoiAide`, `pourLeCulte`, `pourLeCulteAide`, `enregistrer`,
  `pasDansLeCulte`, `passagePasDansLeCulte`, `setlists.myVersion.revert`, `revertConfirm`. Aucun caractère chinois
  nouveau (`npm run validate` vert), `scripts/build-fonts.py` n'avait rien à refaire.
- **Code devenu mort, laissé et signalé** (partagé avec l'app, ou hors de la tranche) : dans `SongView`, `onConflit`
  et `onPasserAuCulte` (plus personne ne les passe) avec leurs libellés (`conflit`… restent affichés par l'app) ;
  `onEssayer` de `HarmonieDuChant` et `harmonie.essayer*` ; le mode popover (`children`) de `PartagerMaPartition` ;
  `brouillon` et `apres` d'`EditLineSheet` (reprise après « Annuler » de la question, BC-5) ; le groupe « Version » de
  la fenêtre « Quel PDF ? » (`aMaVersion` vaut toujours faux) ; `passerAuCulte`, `rangDansLaCourante` (`fusion.ts`), encore couverts par leurs tests de fonctions pures ; `resoudreConflit`
  (`lecture.ts`), sans appelant. (`memePassage.ts` est retiré depuis le 30/12.) Le libellé `harmonie.reporterJianpu` (rappel après « Essayer » sur un scan) est retiré.
- **Le Crayon ne reste pas ouvert quand le droit tombe** (relecture) : déconnexion, droits retirés ou copie hors ligne
  pendant qu'il est ouvert, la barre, l'aide et les lignes touchables partent avec le bouton (`crayonOuvert`).
- **`/guide`** : la section « Ma version d'un chant » décrit GCC Louange (Crayon › Modifier accords et paroles, Ordre de
  mes sections, Version lue, Partager, Garder une copie) et dit que le site montre la version du culte.
- **Permissions** : aucun changement dans `src/lib/access.ts` ni dans `firestore.rules` (rien à publier).

### Reste à décider (Timothée)

BC-6 laisse des gestes « pour moi » qui n'existent plus dans aucune des deux apps (liste sous « BC-6 », point « Parti
avec “Pour moi” »). La règle du 17/12 dit qu'une fonction n'est jamais absente des deux apps à la fois ; la décision du
18/12 (le site ne lit que la version du culte) les emporte pourtant, parce qu'ils supposaient de lire sa version sur le
site. Trois réponses possibles, par geste :

1. **Le construire dans GCC Louange avant la mise en ligne** (un lot BC-7) : régler un conflit (« Garder la mienne /
   Prendre celle du chant »), effacer mes retouches d'un chant, retoucher pour moi les accords du calque 简谱.
   Proposition : oui pour ces trois-là, ce sont des gestes d'entretien de sa propre version.
2. **Le rendre à qui règle le culte, sur le site** : « Essayer » une idée d'harmonie, pour tout le culte, Crayon ouvert.
   Proposition : à voir avec l'usage ; « Essayer dans Ma version » revient plutôt à l'app si Harmonie y entre un jour
   (aujourd'hui « jamais en mode louange »).
3. **L'abandonner** : « Passer au culte » (une ligne à moi qui devient celle du culte), la tonalité retenue dans ma
   partition sur la page du chant, le PDF « Ma version ». Proposition : abandon, la tonalité par appareil et le PDF du
   culte suffisent.

Autre point : tant que `NEXT_PUBLIC_APP_MUSICIENS` est éteint, la setlist du site n'a pas de bouton vers GCC Louange
(voir la première décision de BC-6).

**Décidé le 19/12/2026** (Timothée, ses mots : « Pour le essayer je pense qu'on le laisse sur l'application des
musiciens. On abandonne les 3 gestes et on activera quand on mettre le site en ligne ») :

- **« Essayer » une idée d'harmonie** : pas rendu au site ; c'est l'affaire de GCC Louange. État au 19/12 : le geste
  n'existe pas dans l'app non plus (`onEssayer` de `HarmonieDuChant` n'a plus d'appelant depuis BC-6,
  `appliquerDansLaSource` est gardé et testé). **Question ouverte** : le construire dans le volet Harmonie de l'app
  (« Essayer dans Ma version », écrit dans ma partition, pour moi seul) est un lot à part, sur spec et go.
- **Abandonnés** : « Passer au culte », la tonalité retenue dans ma partition sur la page du chant, le PDF « Ma
  version ». « Revenir à la présidence » reste abandonné aussi (non retenu le 18/12, pas redemandé). Leur code mort,
  listé sous BC-6, reste signalé et n'est pas supprimé sans demande.
- **`NEXT_PUBLIC_APP_MUSICIENS`** : allumé au moment de la mise en ligne, pas avant ; le bouton de la setlist du site
  vers GCC Louange arrive avec. Variable de Vercel, à poser par Timothée ou sur son ordre.

### BC-7 : Harmonie quitte le site, deux gestes reviennent dans l'app (spec du 18/12/2026, go le 18/12, faite le 19/12)

Réponse de Timothée à « Reste à décider » (18/12/2026, ses mots) : « Je pense que sur GCC l'harmonie tu peux la supprimer
et juste laisser harmonie pour les musiciens et je suis ok pour le 2 et 3 ».

Ce que ça tranche :
- **n° 1, « Essayer dans Ma version »** : sans objet sur le site, Harmonie le quitte. Pas reconstruit dans l'app (non
  demandé) ; à rouvrir si le besoin revient.
- **n° 2, accords du calque 简谱 pour moi** et **n° 3, régler un conflit** : à construire dans GCC Louange.
- **n° 4 et n° 5** (« Passer au culte », « Revenir à la présidence », tonalité de ma partition sur la page du chant,
  PDF « Ma version ») : non retenus, donc abandonnés. À dire si « Revenir à la présidence » (effacer mes retouches
  d'un chant) doit quand même revenir : l'app sait lire la version du culte, pas effacer la sienne.

**Ce qui existe aujourd'hui** (relevé dans le code) :
- Dans GCC Louange, Harmonie est déjà là : Outils › Harmonie, Théorie musicale, RD-2000 (`/musiciens/harmonie/…`), et
  les « Idées d'harmonie » du chant joué (`VoletHarmonieLouange`).
- Sur le site, il reste : le bouton « Harmonie » de la page d'un chant (colonne ou feuille des idées, ligne « Idées
  d'harmonie » de la marge Affichage), la puce « Harmonie » de chaque chant d'une setlist (`IdeesDuChant`, avec la
  modulation « pour tout le culte » de qui règle la setlist), « Ici » sur un accord touché, les étiquettes de section
  sur un scan 简谱, et les pages `/harmonie`, `/harmonie/cours`, `/harmonie/rd2000`.
- Les pages et l'entrée de navigation suivent déjà l'interrupteur du retrait (`NEXT_PUBLIC_APP_MUSICIENS`, T9 de
  `spec-app-musiciens.md`) : allumé, elles renvoient vers l'app. Les boutons des pages chant et setlist, eux, restent.

**BC-7a. Harmonie quitte le site.**
- Page d'un chant et page d'une setlist : plus de bouton ni de puce « Harmonie », plus de colonne ni de feuille des
  idées, plus de « Ici », plus d'étiquettes de section sur le scan. « Accords » (toucher un accord ouvre sa fiche) reste.
- Les pages `/harmonie…` du site : inchangées par cette tranche, elles partent avec l'interrupteur du retrait.
  **Proposition, à confirmer** : ne pas les retirer deux fois ; si Timothée veut qu'elles partent tout de suite, c'est
  une ligne de plus.
- Sans interrupteur, comme BC-6 (proposition) : un retrait décidé n'attend pas le retrait du mode louange.
- **Perdu au passage, à savoir** : la modulation appliquée à la setlist depuis une idée (qui règle le culte, panneau
  Harmonie de la setlist). Elle reste faisable à la main dans « Modifier » (升调 d'une section).
- Rien ne change dans l'app. `HarmonieDuChant` reste (l'app s'en sert) ; `IdeesDuChant` part.

**BC-7b. Les accords du calque 简谱, pour moi, dans l'app.**
- Aujourd'hui, sur une page de scan, Accord et Paroles sont grisés (« La 简谱 est une image : affiche les paroles pour
  modifier »). Après : **Accord** s'allume sur un scan ; un accord touché ouvre le pavé d'accord, comme sur le site
  avant BC-6 ; la retouche s'écrit dans ma partition (`jianpuChords`), jamais dans la setlist. Paroles reste grisé.
- Mêmes gardes que BC-1 : ma partition lue, je lis la mienne (sinon « Lire ma partition »), file d'attente hors ligne.

**BC-7c. Régler un conflit dans l'app.**
- Sous « Le chant a changé ici », les deux boutons « Garder la mienne » et « Prendre celle du chant », avec la même
  écriture que le site (`resoudreConflit`).
- **Proposition** : seulement Crayon ouvert sur « Modifier accords et paroles », pour qu'un toucher de travers en
  jouant ne décide rien (règle de BC-1). Hors du Crayon, la mention reste, sans boutons.

**Tests** : une spec par tranche, vue rouge d'abord ; BC-7a en absence sur le site et présence dans l'app (Navigation
2.0), les specs `harmonie-*` du site converties ou portées vers l'app ; BC-7b et BC-7c dans `app-musiciens-*`, FR et
ZH ; téléphone et tablette pendant le travail, une passe sur cinq dispositions à la fin, le relecteur une fois.
**À coder dans une session neuve** (celle-ci a fait BC-6 de bout en bout).

### BC-7a : Harmonie quitte le site (19/12/2026), décisions déléguées

Go de Timothée pour BC-7 (« Go BC-7 », 18/12/2026), propositions de la spec suivies : les pages `/harmonie…` du site
restent (elles suivent `NEXT_PUBLIC_APP_MUSICIENS`), aucun interrupteur, la modulation appliquée depuis une idée part.

- **Retiré du site** : le bouton « Harmonie » de la page d'un chant et sa colonne ou feuille des idées ; la puce
  « Harmonie » de chaque chant d'une setlist (et les puces « Harmonie · chant » d'une fusion), sa colonne et sa feuille
  (`IdeesDuChant`, supprimé) ; la ligne « Idées d'harmonie » de la marge Affichage (page chant et setlist) ; « Ici » du
  panneau d'un accord ; le nom de section touchable ; les étiquettes de section du scan 简谱. Fait à la source : ni `ici`
  ni `ideesEteintes` ne sont plus passés à `AccordsProvider` par `SongDetailClient` et `PartitionView`, le code partagé
  ne bouge pas. « Accords » reste : un accord touché ouvre sa fiche, scan compris.
- **La carte « Vers le chant suivant » revient dans l'app** (Timothée, 19/12/2026, « Oui ») : elle n'existait que dans le
  panneau Harmonie de la setlist du site. Le volet de GCC Louange la montre en bas, pour un chant d'une setlist qui en a
  un après lui (`VoletHarmonie`, `suivant`) ; pas pour le dernier chant, un chant seul ou une fusion, comme sur le site.
  Seule perte d'Harmonie : la modulation appliquée à la setlist, déjà acceptée.
- **Corrigé dans l'app au passage** (décision déléguée, 19/12) : « Ici » du panneau d'un accord ouvrait le volet au bon
  passage sans déplier l'idée qu'il nomme quand elle était sous « Voir plus » ; le site le faisait. `VoletHarmonie`
  transmet maintenant l'idée (`idee`). Et la feuille des idées porte `data-chant` comme la fenêtre (repère de test).
- **Constat, non corrigé** (hors tranche) : dans l'app, dès 768 px, le volet est une fenêtre qu'un toucher dehors ferme ;
  le panneau d'un accord touché dans une carte se pose à côté et la referme. Au téléphone (feuille), rien ne change.
- **`/guide`** : la section Harmonie dit que les idées d'un chant sont dans GCC Louange et plus sur les pages du site.
- **Libellés retirés** (FR et 中文) : `harmonie.idees` (« Harmonie » / « 和声 »). Aucun caractère chinois nouveau hors
  du `/guide` (`npm run validate` vert).
- **Code devenu mort, laissé et signalé** (partagé ou hors tranche) : `LigneIdeesHarmonie` (`MargeAffichage`) ;
  `useIdeesHarmonie` et `useColonneHarmonie` (`useColonneHarmonie.ts`, dont seuls `useZoneAssezLarge` et
  `useGrandEcranHarmonie` servent encore, pour la marge Affichage) ; `defilerSousLaBarre` (`HarmonieDuChant`) ; dans
  `AccordsProvider`, le chemin `ideesEteintes` / `reperes` / `useReperesDuScan` (plus personne ne passe
  `ideesEteintes`) ; dans `HarmonieDuChant`, `onModuler` et la disposition « colonne » (plus d'appelant), en plus
  d'`onEssayer` (BC-6) ; `appliquerDansLaSource` (`src/lib/harmonie/appliquer.ts`, couvert par
  `harmonie-appliquer.spec.ts` seulement) ; les classes `.bouton-harmonie` et `.libelle-harmonie` de `globals.css`.
  `useAllerAuPassage` reste : les fiches des pages `/harmonie…` du site y mènent encore.
- **Tests** : `tests/site-sans-harmonie.spec.ts` (Navigation 2.0, `SPECS_GRAND_ECRAN`) : absences sur la page d'un chant
  et d'une setlist, FR et ZH, et sur le scan, chacune après la lecture du compte et les accords à l'écran ; « Accords »
  ouvre la fiche sans « Ici » ; présence dans l'app, FR et ZH. Vue rouge sur le code d'avant (5 absences sur 5). Specs
  du site converties : `barre-chant`, `page-chant-reglages`, `chants-deux-volets`, `navigation-2-chant-barre`,
  `marge-affichage`, `harmonie-setlist` (absence ; le 升调 au-dessus du scan reste) ; portées dans l'app
  (`ouvrirIdeesApp`, `tests/helpers/musiciens.ts`) : `harmonie-idees`, `-regroupees`, `-porte1` (« Ici »), `-porte2`,
  `-volet-section`, `-jianpu` (étiquettes et « Ici » du scan), `notation-accords` (H7-2), `accords-toucher` (idées, au
  téléphone : voir le constat), `fusions-dp` (fusion). Supprimées, sans objet : `harmonie-colonne` (la colonne du site)
  et `harmonie-montrer` (« Montrer », absent de l'app : la page paginée ne défile pas) ; sans portage : « Le tag » cité
  avec sa fiche (idée de forme, que le volet de l'app ne propose pas) et la zone de toucher de 44 px des étiquettes du
  rail (mesurée sur le site ; dans le lecteur, la pastille touche le bord).

### BC-7b : les accords du calque 简谱, pour moi, dans l'app (19/12/2026), décisions déléguées

- **Fait** : sur une page de scan du lecteur, Crayon › « Modifier accords et paroles » › **Accord** s'allume ; la page
  devient tactile comme l'était le scan du site en Crayon (`JianpuSheet`, `onEditChords`) : un accord touché ouvre le
  pavé, une place libre sur une ligne d'accords en ajoute un, « Supprimer l'accord » l'efface. La retouche s'écrit
  dans ma partition (`jianpuChords`), jamais dans la setlist : setlist par `handleEditJianpu` (destination « moi »
  dans l'app), chant seul par `useRetoucheChant`. **Paroles** reste grisé sur un scan. Gardes de BC-1 : je lis une
  partition partagée ou autre chose que la mienne, ou la mienne n'est pas lue, Accord est grisé avec la même note ;
  hors ligne, pas de Crayon de retouche (comme les lignes) ; hors du Crayon, rien ne se touche pour écrire.
- **Affichage, ajouté au passage** (décision déléguée, 19/12) : le lecteur de l'app ne dessinait aucune retouche du
  calque, ni la mienne ni celle du culte (`blocks.ts` ne les transmettait pas). Le bloc du scan porte maintenant
  `chordEdits` (ceux de l'item lu : ma partition, sinon la setlist), comme la page de la setlist du site. Une setlist
  dont le culte avait retouché un accord du scan le montre donc aussi dans l'app.
- **Note quand Paroles est pris en arrivant sur un scan** (décision déléguée, 19/12) : « Sur la 简谱, seuls les
  accords se modifient : prends Accord, ou affiche les paroles. » (简谱上只能修改和弦：选「和弦」，或显示歌词。), avec
  « Afficher les paroles ». L'ancienne note « La 简谱 est une image… » (`performance.retouche.scan`) ne s'affiche plus :
  les deux lecteurs de l'app savent écrire le calque et le site ne passe pas `retouche` ; code et libellé morts,
  signalés (relecture).
- **Le pavé** (`JianpuChordSheet`) s'ouvre au-dessus du lecteur (`surLecteur`, comme la feuille d'une ligne).
- **Tests** : `app-musiciens-retouche` (setlist : FR et 中文, Paroles pris puis scan, hors du Crayon) et
  `app-musiciens-chant-seul` (FR et 中文, relu au rechargement ; partition partagée lue : Accord grisé) ; « rien n'est
  écrit dans la setlist » vérifié. Six vus rouges sur le code d'avant ; le septième (hors du Crayon, rien de
  touchable) couvre une garde déjà juste.

### BC-7c : régler un conflit dans l'app (19/12/2026)

- **Fait** : Crayon ouvert sur « Modifier accords et paroles » (Accord ou Paroles pris), la mention « Le chant a changé
  ici » porte « Garder la mienne » et « Prendre celle du chant » ; un appui réécrit ma partition par `resoudreConflit`
  (`lecture.ts`), la même écriture qu'avait le site (`partitions/`, jamais `setlists/`). Hors du Crayon, ou Crayon sur
  les traits, la mention reste sans boutons. Mêmes gardes que les lignes (`blocageRetouche`) ; setlist et chant seul.
- **La mention garde sa place dans le Crayon** quand elle a ses boutons (`SongView` : elle n'était rendue que hors du
  Crayon). Crayon pris sans le droit d'écrire (partition d'un autre…), elle s'efface comme avant.
- **Code mort repris** : `onConflit` de `SectionView` et `resoudreConflit` (`lecture.ts`) servent de nouveau ; celui de
  `SongView` (le composant, qui le relaie) reste sans appelant (relecture). Restent morts (BC-6) : `onPasserAuCulte`, `onEssayer` et les autres de la liste de BC-6 ; BC-7a en
  ajoute (liste dans « BC-7a »).
- **Tests** : `app-musiciens-retouche` (setlist, FR « Garder la mienne », 中文 « 采用诗歌的版本 ») et
  `app-musiciens-chant-seul` (chant seul, FR et 中文, « Prendre celle du chant ») ; « rien n'est écrit dans la setlist »
  vérifié ; 4 sur 4 vus rouges sur le code d'avant.

### BC-7 : relecture (19/12/2026), corrections

Relecteur une fois sur le lot (`d5d1146..7f08dc8`) : rien de bloquant, aucune écriture possible dans `setlists/` depuis
l'app, aucune garde contournable. Corrigé :
- **Calque, écriture lente** : une retouche du scan partait des accords reçus en props, en retard d'une écriture ; deux
  retouches rapprochées pouvaient perdre la première. `JianpuSheet` part de la dernière retouche envoyée tant que les
  props ne l'ont pas rattrapée (`memesRetouches`), et la montre tout de suite. Deux tests du Crayon du site attendent
  maintenant l'écriture (`expect.poll`) au lieu de la lire au moment où le scan change.
- **Conflit, lecture périmée** : `resoudreConflit` repart de ma partition locale (`lireLocale`, traits tout juste écrits
  compris) ; si son texte a changé depuis la lecture (un conflit réglé à l'instant), rien ne s'écrit, la page relit.
- **Version lue** : le lecteur montrait mes accords du calque quelle que soit la version lue. Il montre ceux de la
  partition lue (la mienne ou une partagée, `Lecture.jianpuChords`), ceux du culte, aucun pour l'origine.
- **Mise en page** : la mention de conflit prenait ses deux boutons en entrant dans le Crayon (la page mesurée sans
  eux pouvait déborder). Dans le lecteur de l'app, elle garde la place des boutons, invisibles, hors du Crayon
  (`reserverConflit`), mesure comprise.
- **Fenêtre des idées dès 768 px** (constat de BC-7a, qu'un `test.skip` cachait) : toucher le panneau d'un accord ne
  la ferme plus, et Échap ferme d'abord ce panneau (bulle ou feuille). `accords-toucher` tourne de nouveau partout.
- **Noms** : un nom réel de membre retiré de `site-sans-harmonie` et de `harmonie-idees` (inventés à la place).
- **Signalés, laissés** : `performance.retouche.scan` et `withMyJianpuItem` (plus appelé par la page, encore par
  `withChosenItem`) ; le compteur `cmd.setlist.idees` (`usageCles.ts`) n'est plus émis. Tous les scans ont un calque
  (`index.json` et `chords.json` : 191 chacun), Accord n'est donc jamais allumé sans rien à toucher.
- **À regarder au simulateur** : en prenant Accord sur un scan, le rail des étiquettes de section disparaît (le scan se
  décale ou change d'échelle) et le calque passe en lettres, comme sur le site avant.

### BC-8 : « Essayer dans Ma version » dans GCC Louange (19/12/2026)

Go de Timothée le 19/12/2026 (« Code le », en réponse à « Veux-tu que j'écrive la spec d'« Essayer dans Ma version » dans
GCC Louange ? ») : la spec et le code se font dans la même séance ; ce qui suit est décidé par délégation, facile à défaire.

**Ce que ça fait.** Dans le volet Harmonie de l'app (setlist et chant seul), chaque idée qui montre un « avant → après »
gagne le bouton « Essayer dans Ma version » (libellé qui existait, FR et 中文). Il réécrit les accords de cet endroit dans
**ma partition**, pour moi seul ; la setlist n'est jamais écrite. C'est le geste qu'avait le site avant BC-6
(`appliquerDansLaSource`), rebranché sur l'écriture de l'app.

**Décisions déléguées (19/12)** :
- **Mêmes gardes que le Crayon** (`blocageRetouche`) : pas de bouton quand je lis la partition d'un autre, quand je lis
  autre chose que la mienne alors que j'en ai une (le texte lu l'écraserait), quand ma partition n'est pas lue, hors
  ligne ou sans compte (le lecteur n'a alors pas de retouche), dans une fusion. Raison : une seule règle pour tout ce
  qui écrit ma partition.
- **Pas de bouton sur un chant lu sur son scan 简谱** : le texte n'y est pas montré, la retouche ne se verrait pas (le
  site le disait par un message, retiré avec BC-6) ; les accords du scan se retouchent par le Crayon (BC-7b).
- **Le volet se ferme** après « Essayer », feuille ou fenêtre : on voit tout de suite les accords changés.
- **Section répétée** : l'idée se pose dans la section du texte, donc dans toutes ses répétitions, comme sur le site
  d'avant. « Seulement ce passage » reste le geste du Crayon.
- **Hors du Crayon** : le volet ne s'ouvre que hors du Crayon ; le bouton est nommé et ne se touche pas par accident.
  Pour défaire : Crayon › Accord sur la ligne. Pas de bouton « Annuler » dédié (à ajouter si l'usage le demande).
- **`appliquerDansLaSource`** accepte un endroit dont la section n'est pas retrouvée dans la source quand chaque accord
  porte sa ligne (`srcLine`) : dans le lecteur, les sections sont des passages (identifiants d'occurrence), pas celles
  du texte.
- Aucun changement de permissions (`access.ts`, `firestore.rules`) : c'est l'écriture de ma partition qui existe déjà.

**Critères** : dans une setlist de l'app, « Essayer » écrit mon texte avec les accords de l'idée, paroles intactes,
aucune écriture de setlist, volet fermé ; pas de bouton sur un scan ni quand le Crayon serait bloqué ; pareil pour un
chant seul ; FR et 中文 ; le bouton tient dans la carte à 320 px.

### BC-8 : vérification et relecture (19/12/2026, session cloud), corrections

Relecteur une fois, sur le lot (`0f9f6fd9` jusqu'à l'arbre de travail) : rien de bloquant sur le chemin courant, deux
défauts hors de lui. Corrigé :
- **Réseau lent, deux idées de suite** : le volet se ferme tout de suite, mais le texte lu ne change qu'au retour de
  l'écriture (jusqu'à 10 s). Une seconde idée posée entre-temps repartait de l'ancien texte et effaçait la première.
  « Essayer » n'est plus offert tant qu'une écriture de ma partition est en route (`savingLine` dans la setlist,
  `enregistrement` pour un chant seul), et le volet lit les sections du moment, pas celles de son ouverture
  (`VoletHarmonieLouange`) : resté ouvert pendant l'écriture, il posait sinon la suivante un rang trop tôt sur une ligne
  que la première avait allongée (`[A2][A]` à la place de `[Dm][A2]`, vu rouge).
- **Chant présent deux fois dans la même tonalité, ou repris dans une fusion** : le volet est le même pour les deux
  (un par chant et par tonalité), et « Essayer » écrivait dans le texte du premier avec les lignes du second ; quand le
  culte n'en a retouché qu'un, l'idée tombait sur la ligne voisine ou n'écrivait rien. **Décision déléguée (19/12)** :
  pas de bouton dans ce cas (`useIcisDuLouange` : un groupe qui réunit les blocs de deux en-têtes n'a pas de position).
  Raison : on ne sait pas dans quel texte écrire, et le Crayon, lui, sait (il part de la ligne touchée). Dans deux
  tonalités, chaque passage a son volet et le bouton reste. Pour défaire : un volet par passage du chant dans la
  setlist (voir « Reste à décider »).
- **Ligne hors du texte** : depuis BC-8 un endroit se pose sans retrouver sa section ; une ligne au-delà de la fin du
  texte levait une erreur. `appliquerDansLaSource` la saute.
- **Une seule écriture du geste** : `poserLIdee` (`src/lib/harmonie/appliquer.ts`) pose tous les endroits d'une idée, du
  dernier au premier, et lit la tonalité dans le texte qu'elle réécrit ; la setlist et le chant seul l'appellent.
- **Tests** : « le bouton tient dans sa carte » se mesure à 320 px de large, FR et 中文 (le plus petit appareil des
  tests fait 412 px) ; l'accord posé se cherche par son nom exact sur la page, pas par un morceau de texte.

Vérifié sans rien corriger :
- **Tonalité** : la carte dit l'idée dans la tonalité jouée, ma partition la reçoit dans celle du chant (`keyOverride`
  d'une setlist, tonalité recommandée d'un chant seul ; capo, 升调 et tonalité de l'appareil passent par le même
  calcul, relu). Vu rouge en remplaçant le calcul par 0.
- **Section répétée** : un bloc du volet par section, les idées de son premier passage ; l'idée vaut pour toutes ses
  répétitions, aucune section n'est copiée (voulu).
- **Motif qui s'allonge, plusieurs endroits par ligne** : contrôle hors navigateur sur les 384 chants (10 147 idées,
  3 574 qui s'allongent) : poser du dernier au premier donne le même texte qu'une pose simultanée, sauf le cas
  ci-dessous.
- **Gardes** : pas de bouton sur un scan 简谱, quand je lis la partition d'un autre, quand je lis l'origine alors que
  j'ai la mienne, ni dans une setlist ouverte depuis sa copie hors ligne ; chacune vue rouge en la retirant. Réseau
  coupé après l'ouverture : l'idée passe par l'écriture du Crayon, donc par sa file d'attente (relu, pas testé pour ce
  geste).

Reste à décider (Timothée), rien de bloquant :
1. **Trois accords « 1 » de suite** (16 idées sur 10 147, une seule règle, « 6m pour le 1 répété ») : les deux endroits
   se chevauchent et « Essayer » écrit `D – Bm – Bm` là où la carte ne montre que `D – D2 → D – Bm`. Comportement de
   l'ancien site, laissé tel quel. Proposition : ne poser que l'endroit que la carte montre quand deux se chevauchent.
   **Fait le 20/12** (Timothée : « Go pour les deux premiers points ») : `poserLIdee` ne pose pas un endroit qui partage
   un accord avec un endroit déjà posé ; le premier gagne, c'est celui de la carte. Quatre « 1 » de suite, sans rien
   après : le premier et le troisième endroits ne se touchent pas, ils se posent tous les deux.
2. **Réseau lent** : après « Essayer », la page garde les anciens accords jusqu'au retour de l'écriture, sans signe
   « en cours » (le volet est fermé). Proposition : montrer l'idée tout de suite, comme le calque 简谱 depuis BC-7.
   **Fait le 20/12** (même go) : `useMesPartitions.enregistrer(p, toutDeSuite)` garde la version posée dans `montrees`,
   par-dessus `mes`, le temps de son écriture ; au retour elle en sort : acceptée, `mes` la porte ; refusée, la page
   revient au texte d'avant, avec le message d'échec. Décisions déléguées, 20/12 :
   - seul « Essayer » le demande : une ligne retouchée garde sa feuille ouverte, qui dit déjà « en cours », et les
     traits et le partage ne changent pas (le moins de comportements touchés) ;
   - « pas de Essayer pendant une écriture » reste : la page montre l'idée, mais le volet rouvert n'a pas de bouton tant
     que l'écriture n'est pas revenue (une idée montrée puis refusée partirait sinon avec la suivante) ;
   - cas laissé comme avant : je n'ai pas de partition et « Version lue » est posée sur le chant d'origine ou la version
     du culte ; le choix ne passe sur ma partition qu'une fois l'écriture acceptée, l'idée se voit donc à ce moment-là.
3. **Un volet par passage du chant dans la setlist** plutôt qu'un par chant et par tonalité : « Essayer » reviendrait
   pour un chant joué deux fois dans la même tonalité, et la carte « Vers le chant suivant » dirait le bon chant la
   seconde fois (aujourd'hui elle dit celui qui suit la première). Touche le volet de BC-7 : lot à part.
   **Laissé de côté le 20/12** (Timothée : « Laisse le de côté ») : le cas est rare (un chant deux fois dans la même
   setlist, dans la même tonalité). La garde reste : pas de « Essayer » sur ce chant, et la carte « Vers le chant
   suivant » dit le chant qui suit le premier passage. À reprendre comme un lot à part si le cas se présente.
4. **`tests/accords-toucher-agencement.spec.ts:105`** était rouge depuis BC-7a (il cherchait le bouton « Harmonie » du
   site, retiré) : vérifié rouge sur `0f9f6fd9`. **Porté dans l'app le 19/12** (Timothée : « oui » à « Je porte le test
   dans l'app ? ») : il ouvre les idées par `ouvrirIdeesApp`, comme son voisin de `accords-toucher.spec.ts`.
5. **Feuille des idées tirée en plein écran** (vu au simulateur, 19/12) : elle garde la marge basse de la mi-hauteur
   (50 dvh + zone sûre, voulue par JV-5a pour que le dernier bloc monte en haut) ; défilée jusqu'au bout, la moitié
   basse de l'écran est vide (445 px sur iPhone). Proposition : en plein écran, la marge se réduit à la zone sûre.
   **Fait le 20/12** (Timothée : « Et oui corrige ») : en plein écran la marge vaut 2 rem + zone sûre ; elle se réduit
   au rythme de la feuille qui monte (même durée et même courbe que vaul), pour que le bas de la liste ne saute pas.
   La mi-hauteur et la fenêtre de l'iPad ne changent pas.
6. **Après une écriture refusée** (403), la version refusée reste dans la mémoire de la page (`mesRef` de
   `useMesPartitions`, jamais remise en arrière) : la page ne la montre pas, mais une écriture suivante acceptée sur ce
   chant (un trait, ma structure) l'emporterait. Lu dans le code en suivant le refus du relais, pas vu se produire ;
   vient de « Enregistrement fiable », pas de BC-8. Proposition : remettre `mesRef` comme avant quand l'écriture lève.
   **Fait le 20/12** (Timothée : « Corrige le point 6 ») : `enregistrer` remet la version d'avant quand l'écriture
   lève, sauf si une écriture plus récente l'a déjà remplacée. Le défaut était réel : dans le test, « Essayer » refusé
   puis un trait accepté écrivaient l'idée refusée avec le trait. Vérifié par les tests seulement : le voir au
   simulateur demanderait une écriture acceptée dans la vraie base.
7. **Fiche d'un accord : l'instrument de la personne** (Timothée, 20/12/2026 : « quand on est pianiste et qu'on touche
   un accord il faut que ce soit l'accord piano et inversement pour la guitare »). **Fait le 20/12** dans
   `useInstrument` (dictionnaire d'accords : la fiche et la page Accords ; le catalogue Harmonie ne change pas). Avant,
   le dernier instrument regardé sur l'appareil passait d'abord, puis la guitare sauf pour qui tient le piano sans la
   guitare : un compte aux deux instruments (un admin) s'ouvrait sur la guitare, même pianiste. Décisions déléguées,
   20/12, faciles à défaire : (a) est pianiste ou guitariste qui l'a dit dans « Je joue » (`perf-role-preset`), sinon
   qui n'a qu'un des deux instruments à l'organigramme ; « Je joue » passe d'abord parce que c'est la personne qui le
   dit, sur cet appareil ; (b) l'instrument de la personne passe avant le dernier regardé, à chaque ouverture : un
   coup d'œil à l'autre instrument ne reste pas pour la fois suivante (en plein culte, la fiche doit être la bonne sans
   y penser). Le dernier regardé ne vaut plus que pour qui n'a pas un instrument à lui (batteur, les deux sans « Je
   joue », visiteur), et la guitare à défaut. À revoir si un pianiste veut garder la guitare d'une fiche à l'autre.
8. **Dernier bouton au ras de la zone sûre** (vu au simulateur, 20/12, iPhone 17e en 中文) : à mi-hauteur, quand la
   liste finit par « Ajouter une idée » (dernier chant de la setlist, sans carte « Vers le chant suivant »), ce bouton
   finit 1 px au-dessus de la zone sûre : pas dessous, mais sans air (12 à 13 px quand une carte finit la liste).
   Proposition : 12 px de plus sous la liste à mi-hauteur. **Fait le 20/12** (Timothée : « Oui ») : 0,75 rem de plus
   dans la marge basse de la feuille à mi-hauteur. Revu sur l'iPhone 17e en 中文 : « 添加灵感 » finit 12,9 px au-dessus
   de la zone sûre. Le plein écran (66 px) et la fenêtre de l'iPad (marge de 32 px, mesurée) ne changent pas.

### Hors du lot

- Ouvrir GCC Louange à la présidence (question ouverte ci-dessous) ; modifier pour tout le culte depuis l'app ;
  la planche « paroles qui remplissent la page » (iPad). (Les accords du calque 简谱, d'abord hors du lot, sont BC-7b.)

### Critères de succès

1. Dans une setlist de GCC Louange, Crayon › Accord, toucher un accord du deuxième refrain, le remplacer, enregistrer :
   seul ce passage change, la version lue est « la mienne », la setlist n'est pas modifiée (aucune écriture `setlists/`).
2. Même chose pour des paroles, sur un chant français et un chant chinois (pinyin gardé).
3. Hors du Crayon, toucher un accord ouvre le dictionnaire, rien ne s'écrit.
4. Chant seul : ma retouche se voit en rouvrant le chant, seul ou dans une setlist, sur un autre appareil.
5. Hors ligne : la retouche attend dans la file et part au retour du réseau.
6. Partage : la personne choisie voit ma version dans Options › Version lue et peut en garder une copie.
7. Rien ne dépasse et tout se touche (44 px) sur iPhone, iPad portrait et paysage, ordinateur.

### Tests

- Une spec par tranche (`tests/app-musiciens-retouche.spec.ts`, `-chant-seul`, `-partage`), base simulée
  (`ouvrirApp`, `tests/helpers/musiciens.ts`), FR et ZH, téléphone et tablette pendant le travail ; chaque test vu
  rouge avant. Voisines à relancer : `ma-partition-*`, `app-musiciens-*`, `louange-*`.
- Fin de lot : une passe sur les cinq dispositions, le relecteur, puis le simulateur (iPhone et iPad, les deux apps,
  FR et ZH, captures gardées).

## Avancement

| Date | Étape | Commit | Notes |
|---|---|---|---|
| 17/12/2026 | Demande notée | (ce commit) | Spec de cadrage seulement ; planche et spec complète à faire après le diagnostic de S2. |
| 18/12/2026 | Spec complète | (ce commit) | Timothée : « je veux aussi que tu fasses ça ». Six tranches, décisions déléguées notées. Code sur go. |
| 18/12/2026 | BC-1 : retouche dans une setlist de GCC Louange | (ce commit) | Go de Timothée pour BC-1 à BC-4. Crayon › « Modifier accords et paroles » › Accord ou Paroles, chaque ligne s'ouvre dans `EditLineSheet` au-dessus du lecteur, toujours pour moi (`partitions/`, jamais `setlists/`). `tests/app-musiciens-retouche.spec.ts` : 9 tests, FR et ZH, vus rouges d'abord, verts sur téléphone et tablette. |
| 18/12/2026 | BC-2 : chant seul, lire et retoucher ma version | (ce commit) | `useRetoucheChant` (`src/components/musiciens/`) : `LecteurChantSeul` lit ma partition, « Version lue » dans les Options, Crayon › Accord et Paroles, « Ma version » dans le menu du chant, traits enregistrés. `tests/app-musiciens-chant-seul.spec.ts` : 7 tests, FR et ZH, vus rouges d'abord, verts sur téléphone et tablette. |
| 18/12/2026 | BC-3 : partager depuis l'app | (ce commit) | Options › Version lue : « Partager ma partition… » ouvre `PartagerMaPartition` au-dessus du lecteur (setlist et chant seul), « Garder une copie » sur la version d'un autre. Mêmes écritures que sur le site, aucune règle changée. `tests/app-musiciens-partage.spec.ts` : 3 tests (deux sessions, FR et ZH), vus rouges d'abord, verts sur téléphone et tablette. |
| 18/12/2026 | BC-4 : libellés et soin | (ce commit) | « Ma version » du menu du chant et du panneau Outils devient « Ordre de mes sections » (我的段落顺序) ; ligne d'aide à la première prise d'Accord ou Paroles ; clavier de la feuille (Entrée, Échap, Suppr et ⌫) ; zone sûre. 6 tests ajoutés aux specs `-retouche` et `-chant-seul`, FR et ZH, vus rouges d'abord. Reste BC-5 (vérification de Timothée, simulateur iPhone et iPad) puis BC-6 sur un go à part. |
| 18/12/2026 | Relecture du lot (une fois) | `99a4fd0` | Aucun bloquant ; corrigé : écriture avant lecture de ma partition, trait en route perdu par une retouche, ordre des choix de « Version lue », Entrée tenue, cibles de 44 px, libellé de suppression. 9 tests ajoutés (7 vus rouges ; 2 couvrent des gardes déjà justes, vus rouges en cassant le code). `app-musiciens-partage` rejoint `SPECS_GRAND_ECRAN`. |
| 18/12/2026 | Passe finale, cinq dispositions | (ce commit) | 3 787 tests (`app-musiciens-*`, `ma-partition-*`, `louange-*`, `setlist-version`, `annotations-forscore`, `mode-louange-forscore`, `agencement-groupes`) : 3 623 réussis, 146 propres à un appareil, 18 échecs. 14 sont ceux de 4 tests déjà rouges avant le lot (`setlist-version:245`, `louange-role-regle:83` et `:173`, `louange-sections-uniques:301`) ; 4 passent relancés seuls (`annotations-forscore:959`, `app-musiciens-transitions:144`, `louange-barre-titre:137`, `louange-role-planning:489`). Vu sur capture et corrigé : l'anneau de focus du champ des paroles, rogné en haut de la feuille. Reste BC-5 (Timothée, simulateur) et BC-6. |
| 18/12/2026 | BC-5 : vérification au simulateur et corrections | (ce commit) | iPhone 18 Pro et iPad Air 11 pouces (iOS 27.2), app installée, Safari en contre-essai ; rien d'enregistré dans la base. Corrigé, détail dans « Corrections après la vérification au simulateur » : cadres des lignes, marge des feuilles et pavé d'accord, « Annuler » de la question, position de la page après le clavier (`usePositionRendue`), flou de l'iPad et largeur au retour de « Ouvrir GCC » (rechargement), hors lot compris (Timothée : « Corrige tout même ce qui est hors lot »). Relecture une fois, quatre constats corrigés (signe de marge effacé par le filet, deux lignes d'accords voisines, position relue à chaque feuille, brouillon perdu à « Annuler »). Passe finale sur cinq dispositions : 4 102 réussis, 169 ignorés, 17 échecs, soit 14 fois les quatre rouges d'avant le lot (`setlist-version:245`, `louange-role-regle:83` et `:173`, `louange-sections-uniques:301`), deux verts relancés seuls, et `louange-tous-les-chants:159` (téléphone, rouge aussi sur le commit d'avant) ; puis `app-installee-cadre`, `app-musiciens-porte`, `ma-partition-traits` : 128 réussis. Pas vu : stylet, VoiceOver, survol et clavier matériel de l'iPad, la partition d'un autre dans le simulateur ; thème sombre, vue Plan et enchaînement vus par tests seulement (réglages suivis sur le compte). Captures : `GCCLouange-captures/bc5-simulateur-18-12/` et `bc5-apres-corrections-18-12/`. Reste BC-6 sur un go à part. |
| 18/12/2026 | BC-6 : retrait du site | (ce commit) | Go de Timothée pour cette tranche, avec la décision du 18/12 (le site lit toujours la version du culte). Retirés du site : « Pour moi » du Crayon (page du chant, page de la setlist), le menu « Je lis », le partage ; restent « Adapter » (le Crayon de qui règle la setlist), pour tout le culte, sans question. Décisions déléguées et code laissé mort : « BC-6 : le retrait du site ». **Session cloud : ni Mac ni simulateur, rien vu sur iPhone ni iPad.** Tests : `tests/site-version-du-culte.spec.ts` (10 tests, Navigation 2.0 : un par chose retirée, absente du site et présente dans l'app ; la décision du 18/12 en FR et ZH), vue rouge sur le code d'avant (10 sur 10) puis verte ; les specs du site « pour moi » (`ma-partition-*`, `setlist-version`, `harmonie-ma-version`, `-setlist`, `-regroupees`, `-jianpu`, `adapter-sections`, `pdf-ma-version`, `barre-chant`, `setlist-hors-ligne`) deviennent des tests d'absence ou du Crayon du culte ; ce que l'app sait faire y est porté (`ma-partition-rangement`, `-partage`, signes de `-lecture`, `louange-passage-unique`, traits partagés). Relecture une fois : aucun bloquant, six points corrigés (absences ancrées sur la lecture de la partition, Crayon fermé quand le droit tombe, rubrique « Reste à décider »). Passe finale sur cinq dispositions : 4 496 tests, 17 échecs, soit 11 fois les trois rouges d'avant le lot (`louange-role-regle:83` et `:173`, `louange-sections-uniques:301`), 4 fois un test des traits partagés lancé dans sa version d'avant son passage à l'app (vert ensuite, 5 sur 5), et 2 verts relancés seuls (`annotations-forscore:959`, `jianpu-integration:99`). `setlist-version:245`, rouge avant, a été réécrit avec le fichier et passe. Rouges d'avant relevés en plus, vérifiés sur le code d'avant : `page-chant-a6:110` (téléphone), `look-louange:327` (tablette, FR et ZH). Reste : le regard de Timothée sur son Mac, « Reste à décider », la mise en ligne. |
| 19/12/2026 | BC-7a : Harmonie quitte le site | (ce commit) | Go de Timothée pour BC-7 (« Go BC-7 »). Retirés des pages chant et setlist du site : bouton et puce « Harmonie », colonne et feuille des idées, ligne « Idées d'harmonie » de la marge, « Ici », nom de section touchable, étiquettes du scan ; « Accords » reste. Dans l'app : « Ici » déplie l'idée nommée. Détail, pertes et code mort : « BC-7a ». **Session cloud : ni Mac ni simulateur.** Tests : `site-sans-harmonie` (14 tests sur téléphone et tablette, absences rouges sur le code d'avant) ; 18 specs voisines converties ou portées : 366 réussis, 0 échec sur téléphone et tablette ; ordinateur et 1 440 px sur les specs de barre : 84 réussis. |
| 19/12/2026 | BC-7b : accords du calque 简谱, pour moi, dans l'app | (ce commit) | Crayon › Accord sur un scan : le pavé, la retouche dans ma partition (`jianpuChords`), jamais dans la setlist ; Paroles grisé ; mêmes gardes que BC-1 ; setlist et chant seul. Le lecteur dessine maintenant les retouches du calque. Détail : « BC-7b ». **Session cloud : ni Mac ni simulateur.** Tests : 7 ajoutés (FR et 中文, setlist et chant seul), 6 vus rouges ; voisines (`app-musiciens-*`, `harmonie-jianpu`, `jianpu-sheet`, `louange-jianpu-*`, `setlist-version`) sur téléphone et tablette : 443 réussis, 0 échec. |
| 19/12/2026 | BC-7c : régler un conflit dans l'app | (ce commit) | « Garder la mienne » et « Prendre celle du chant » sous « Le chant a changé ici », Crayon ouvert sur Accord ou Paroles seulement ; écriture `resoudreConflit` dans ma partition ; setlist et chant seul. **Session cloud : ni Mac ni simulateur.** Tests : 4 ajoutés (FR et 中文), vus rouges ; voisines (`app-musiciens-retouche`, `-chant-seul`, `ma-partition-lecture`, `site-version-du-culte`) sur téléphone et tablette : 157 réussis, 1 échec passé relancé (BC-7c FR, tablette, 3 sur 3 puis 34 sur 34 ; délai d'écriture porté à 15 s). Passe finale et relecture : ligne suivante. |
| 19/12/2026 | BC-7 : relecture, passe finale | `70a4fc2`, `2a9d1b1`, `d883c31` | Relecteur une fois (Opus : la limite de dépense Fable était atteinte) : rien de bloquant, six points corrigés (détail : « BC-7 : relecture »). Passe finale sur cinq dispositions, 61 specs (`app-musiciens-*`, `ma-partition-*`, `harmonie-*`, `jianpu-*`, `louange-harmonie`, `louange-jianpu-*`, `site-sans-harmonie`, `site-version-du-culte`, `setlist-version`, `agencement-groupes` et les specs de la page du chant converties) : téléphone 680 réussis, 1 échec ; tablette 682, 0 ; ordinateur 701, 4 ; tablette paysage et 1 440 px 850, 2. Corrigés : quatre tests (BC-7c « Garder la mienne » qui n'attendait pas l'écriture, Adapter de `jianpu-integration` et AL-1 dans l'app, deux appareils) ; verts relancés seuls : `app-musiciens-transitions:144`, `ma-partition-traits` (b) (tablette paysage), `louange-jianpu-deux-colonnes:116` (1 440 px, 39 sur 39, vert aussi sur le code d'avant), `jianpu-integration:99` (1 440 px). Tour des specs corrigées sur cinq dispositions : 482 réussis, 1 instable connu. Captures regardées (une par disposition de ce qui change). **Session cloud : rien vu au simulateur.** |
| 19/12/2026 | BC-7 : « Vers le chant suivant » dans l'app | (ce commit) | Timothée : « Oui » (remettre la carte). Le volet Harmonie du lecteur finit par la transition vers le chant suivant de la setlist, comme l'ancien panneau du site. `harmonie-setlist` : 3 tests (FR et 中文, dernier chant sans carte), 2 vus rouges ; voisines (`louange-harmonie`, `harmonie-*` portées, `fusions-dp`) sur téléphone et tablette : 138 réussis. |
| 19/12/2026 | BC-7 : vérification au simulateur | (ce commit) | Sur le Mac. **Passe locale** : tsc, lint, validate verts ; les 28 specs du lot sur cinq dispositions, 1 444 tests : 1 390 réussis, 54 propres à un appareil, 0 échec (téléphone 335, tablette 343, ordinateur 348, tablette paysage 181, 1 440 px 183) ; les morceaux coupés par une veille du Mac (capot fermé) rejoués. **Simulateur** (iOS 27.2, iPhone 18 Pro et iPad Air 11 pouces, apps installées, derrière un relais qui refuse toute écriture : aucune écriture vers `partitions/` ni `setlists/`). Vu, site (app GCC installée, iPhone, FR et 中文) : page d'un chant et d'une setlist sans bouton ni puce « Harmonie », marge Affichage sans « Idées d'harmonie », menu « ⋯ » sans Harmonie, nom de section inerte, scan sans étiquettes, un accord ouvre sa fiche sans « Ici ». Vu, GCC Louange (iPhone et iPad) : le nom d'une section ouvre les idées (feuille au téléphone, fenêtre sur iPad) ; sur iPad, toucher un accord d'une carte ouvre sa fiche et la fenêtre reste ; « Vers le chant suivant » en bas du volet du premier chant ; « Ici » ouvre le volet sur l'idée nommée, dépliée ; scan : Accord allumé, Paroles grisé (FR, et 和弦 / 歌词 en 中文), le pavé au-dessus du lecteur, boutons hors de la zone sûre, portrait et paysage sur iPad, puis « Annuler ». Le scan ne bouge pas en prenant Accord : il se déplace à l'entrée dans le Crayon, quand le rail part (iPhone : de 354 à 392 px de large). **Corrigé** : la feuille des idées à mi-hauteur finissait sous la barre d'accueil de l'iPhone (dernier bouton à 12 px du bas) ; sa marge basse compte la zone sûre (`HarmonieDuChant`) ; `harmonie-*` du volet, `louange-harmonie`, `site-sans-harmonie` sur téléphone et tablette : 98 réussis (Chromium n'a pas de zone sûre : vu au simulateur seulement). **Pas vu** : un conflit « Le chant a changé ici » (aucun sur les chants ouverts) ; Safari d'iPhone et d'iPad, donc le site sur iPad (pas de session, et l'app GCC n'y est pas installée) ; le chant seul dans l'app ; le dernier chant sans carte (vu par test) ; thème sombre. **À décider** : sur un scan, l'aide de la première prise dit « Touche une ligne » alors qu'on y touche un accord. Captures : `GCCLouange-captures/bc7-simulateur-19-12/` (28). |
| 19/12/2026 | BC-7 : aide de la première prise sur un scan | (ce commit) | Timothée, 19/12 : « Change l'aide pour « Touche un accord » sur un scan ». Libellé propre au scan (`performance.retouche.aideScan`, FR et 中文 : « 点一个和弦来修改。 », aucun caractère nouveau pour les polices) ; sur les paroles, « Touche une ligne » reste. Test `app-musiciens-retouche` « première ouverture sur un scan 简谱 » (FR et 中文), vu rouge avant le code ; avec les deux tests BC-4 de l'aide : 20 réussis sur les cinq dispositions ; `app-musiciens-retouche` et `app-musiciens-chant-seul` sur téléphone et tablette : 102 réussis. Vu sur capture (téléphone et tablette, FR et 中文), **pas au simulateur**. |
| 19/12/2026 | BC-7 : l'aide se range au toucher d'un accord du scan | (ce commit) | Timothée, 19/12 : « Oui » à « Je range aussi l'aide quand on touche un accord du scan ? ». Avant, elle restait sous le pavé jusqu'à « Compris » ou au premier accord changé ; `JianpuSheet` prévient le lecteur quand un toucher ouvre le pavé (`onPaveOuvert`), qui range l'aide comme pour une ligne ; elle ne revient pas si le pavé se ferme sans rien changer. Test « première ouverture sur un scan 简谱 » complété (FR et 中文), vu rouge avant le code ; tests de l'aide et du scan : 35 réussis sur les cinq dispositions ; `app-musiciens-retouche`, `app-musiciens-chant-seul`, `jianpu-integration` sur téléphone et tablette : 198 réussis, 6 propres à un appareil ; tsc et lint verts. **Pas vu au simulateur.** |
| 19/12/2026 | BC-8 : « Essayer dans Ma version » dans le volet Harmonie de l'app (code ; vérification : ligne suivante) | (ce commit) | Go de Timothée « Code le » (19/12). Le bouton revient sur chaque idée qui a un avant → après, dans une setlist et pour un chant seul ; l'idée se pose dans ma partition (`onEssayer` de `RetoucheLecteur`, `IdeeEssayee`), mêmes gardes que le Crayon, pas sur un scan 简谱, le volet se ferme ; `appliquerDansLaSource` se passe de la section quand chaque accord porte sa ligne. Tests vus rouges puis verts : `harmonie-appliquer` (1), `app-musiciens-retouche` « BC-8 » (4 : FR, 中文, scan, je lis l'origine), `app-musiciens-chant-seul` « BC-8 » (2) : 14 réussis sur téléphone et tablette ; tsc vert, eslint vert sur les fichiers touchés ; vu sur capture (téléphone et tablette, FR et 中文). **Arrêté là sur demande de Timothée (« arrête toi là, push tout »), reste à faire en session cloud** : un test du chant joué dans une autre tonalité (`keyOverride` : l'idée s'écrit dans la tonalité d'origine), `npm run lint` entier, les specs voisines sur téléphone et tablette (`app-musiciens-*`, `harmonie-*`, `louange-harmonie`, `accords-toucher*`), la passe sur les cinq dispositions, la relecture de fin de lot. **Pas vu au simulateur.** |
| 19/12/2026 | BC-8 : vérification et relecture (session cloud) | (ce commit, après `b772f7c`) | Détail au § « BC-8 : vérification et relecture ». **Corrigé** : réseau lent (pas de « Essayer » pendant une écriture de ma partition, et le volet lit les sections du moment) ; chant présent deux fois dans la même tonalité ou repris dans une fusion (pas de bouton, décision déléguée) ; ligne hors du texte (sautée au lieu d'une erreur) ; une seule écriture du geste (`poserLIdee`). **Tests ajoutés** (14 ; 9 vus rouges, en cassant le code à la main ou sur le code d'avant la correction ; les 5 autres constatent ce qui marchait déjà : section jouée deux fois, seconde fois dans une autre tonalité, 320 px, deux endroits sur une ligne) : `app-musiciens-retouche` « BC-8 » (10 : autre tonalité avec un motif qui s'allonge, section jouée deux fois, chant présent deux fois, réseau lent, 320 px FR et 中文, partition d'un autre, copie hors ligne), `app-musiciens-chant-seul` (2 : tonalité recommandée, réseau lent), `harmonie-appliquer` (2). tsc, lint et validate (384 chants) verts. **Passe sur les cinq dispositions** (`app-musiciens-*`, `harmonie-*`, `louange-harmonie`, `accords-toucher*`, `site-sans-harmonie`), 1 599 tests : 1 540 réussis, 54 propres à un appareil, 5 échecs qui sont un seul test sur les cinq dispositions, `accords-toucher-agencement:105`, rouge depuis BC-7a (vérifié rouge sur `0f9f6fd9`) ; réussis par disposition : téléphone 357, tablette 362, ordinateur 366, tablette paysage 194, 1 440 px 196, plus 65 pour les deux specs à serveur propre. **Tablette paysage rejouée en entier** : au premier passage le lecteur ne s'est affiché dans aucun test (166 échecs, tous à l'ouverture du lecteur, site et app ; cause non trouvée, les captures d'échec ont été effacées par le passage suivant) ; une spec seule puis la disposition entière passent sur le même code. Avant, sur téléphone et tablette : 737 réussis, 31 propres à un appareil, le même rouge. Relecteur une fois, lancé pendant cette passe téléphone et tablette et non après la passe finale, pour qu'elle couvre ses corrections. **Vu sur capture** : le volet avec le bouton, FR et 中文, sur les cinq dispositions, et la carte à 320 px. **Pas vu** : le simulateur iOS (absent en session cloud), iPhone et iPad restent à voir en local ; le thème sombre ; la file d'attente hors ligne pour ce geste (relue, pas testée). **À décider** : les quatre points de « Reste à décider (Timothée) ». |
| 19/12/2026 | BC-8 : le test d'agencement de la fiche d'un accord, porté dans l'app | (ce commit) | Timothée, 19/12 : « oui » à « Je porte le test dans l'app ? ». `accords-toucher-agencement` « idées d'harmonie : l'accord proposé, puis son panneau » ouvrait les idées par le bouton « Harmonie » du site, retiré par BC-7a ; il les ouvre dans GCC Louange (`ouvrirIdeesApp`). Seule mesure, sur les cinq dispositions, de la fiche d'un accord ouverte depuis une carte d'idée : bulle sous l'accord et dans l'écran sur ordinateur, feuille du bas ailleurs, Échap ne ferme qu'elle. Rouge avant sur les cinq dispositions, vert après : la spec entière, 20 réussis sur les cinq dispositions ; tsc et lint verts. Le seul rouge de la passe BC-8 est donc levé (la passe entière n'a pas été rejouée). Vu sur capture (téléphone, tablette paysage, ordinateur, 1 440 px) ; sur ordinateur la capture attrape le sélecteur Guitare / Piano en pleine transition, gris : repris après une attente, « Piano » est bien choisi. **Pas vu au simulateur.** |
| 19/12/2026 | BC-8 : vérification au simulateur | (ce commit) | Sur le Mac. **Simulateur** : iOS 27.2 ; iPhone 18 Pro, iPhone 17e (le plus petit du simulateur, 390 px), iPad Air 11 pouces (M4) ; app GCC Louange installée, compte déjà connecté, serveur Navigation 2.0 derrière le relais qui refuse toute écriture ; une setlist de deux chants (un FR, un 中文 sur son scan) et les deux chants seuls. **Écriture refusée, lu dans le code avant de toucher** : le relais répond 403 dans la page ; `enregistrerOuMettreEnFile` ne garde en file que les échecs passagers (réseau, 408, 429, 5xx), un 403 lève : message d'erreur, jamais de file ; le service worker ne relaie que des GET. **Vu.** 1. Le nom d'une section ouvre le volet, feuille à mi-hauteur sur les deux iPhone, fenêtre sur iPad ; chaque idée à avant → après porte « Essayer dans Ma version » / « 在我的版本中试试 » (14 sur 14 pour le chant FR, 15 sur 15 pour le 中文), dans sa carte, à côté d'« Écouter » ; « Ne marche pas sur ce chant » dessous à droite en FR, sur la même rangée en 中文. 2. Fin de feuille à mi-hauteur : dernier bouton 12 px au-dessus de la zone sûre (iPhone 18 Pro), 13 px (iPhone 17e) ; tirée en plein écran, il est loin au-dessus (voir « Reste à décider », point 5). 3. iPad, portrait et paysage : fenêtre dans l'écran, bouton dans sa carte. 4. Chant seul : même bouton, même place (iPhone FR et 中文, iPad 中文 en paysage). 5. Le toucher : le volet se ferme tout de suite (feuille et fenêtre), les accords ne changent pas, « Échec de l'enregistrement — réessaie. » / « 保存失败——请重试。 » s'affiche 3 s au-dessus de la barre d'accueil ; au relais, 4 écritures refusées vers `partitions/` (une par toucher : setlist FR, setlist 中文 et chant seul sur iPhone, setlist FR sur iPad), aucune vers `setlists/`, le reste étant les préférences de notification et les compteurs d'usage ; file d'attente vide sur les trois appareils à la fin. 6. Pas de bouton sur le scan 简谱 (15 idées, aucune ne le porte) ni dans la setlist ouverte depuis sa copie hors ligne (lectures de la base coupées au relais, bandeau « Copie hors ligne », 14 idées sans bouton). 7. La fiche d'un accord touché dans une carte s'ouvre par-dessus le volet, dans l'écran (iPhone, iPad portrait et paysage) ; sélecteur Guitare / Piano filmé image par image sur iPhone : « Piano » dès la première image quand c'est le choix retenu, aucun glissement vu. 8. Thème sombre (iPhone, 中文) : volet sombre, bouton clair, lisible. **Corrigé** (deux défauts, test vu rouge puis vert, revus au simulateur). a. Au téléphone, « Fermer » de la fiche d'accord emportait la feuille des idées après un toucher dans la fiche (Guitare → Piano, puis « Fermer ») : au doigt, Radix ne juge le toucher extérieur qu'au clic, quand la fiche est déjà partie ; la feuille a la garde qu'avait la fenêtre (`onInteractOutside`, `HarmonieDuChant`) ; test `accords-toucher` « au doigt, « Fermer »… » (vrai toucher, `tap`), rouge sur téléphone, vert sur tablette où la fenêtre était gardée. b. Scan joué dans une autre tonalité que celle du chant (恒久恒久以前, en B, joué en A) : le volet disait la grille dans la tonalité d'origine et la chiffrait dans la jouée (« finit sur le 7m », aucune idée) ; `useIcisDuLouange` transpose les sections du texte vers la tonalité jouée ; test `app-musiciens-retouche` « chant lu sur son scan 简谱, joué dans une autre tonalité… », rouge sur téléphone et tablette ; défaut de JV-5c (13/11), pas de BC-8. tsc et lint verts ; `accords-toucher*`, `app-musiciens-retouche`, `app-musiciens-chant-seul`, `harmonie-jianpu`, `harmonie-idees`, `harmonie-regroupees`, `harmonie-fenetre-placement`, `louange-harmonie`, `site-sans-harmonie` sur téléphone et tablette : 301 réussis, 21 propres à un appareil, 0 échec (la passe sur les cinq dispositions n'a pas été rejouée). **Pas vu** : pas de bouton quand je lis la partition d'un autre, quand je lis l'origine alors que j'ai la mienne, pour un chant présent deux fois dans la même tonalité (le compte et la setlist ne s'y prêtent pas, et rien ne s'écrit derrière le relais : restent leurs tests) ; le sélecteur pour un pianiste sans choix retenu (ce compte s'ouvre sur Guitare) ; le message de refus en image sur iPad et pour le chant seul (lu dans la page, la capture arrive après ses 3 s) ; scan, copie hors ligne et thème sombre sur iPad ; le 中文 sur l'iPhone 17e ; Safari. Réglages des trois appareils remis comme avant. **À décider** : « Reste à décider », points 1 à 3, 5 et 6. Captures : `GCCLouange-captures/bc8-simulateur-19-12/` (36). |
| 20/12/2026 | BC-8 : suite de la vérification au simulateur | (ce commit) | Timothée, 20/12 : « quand on est pianiste et qu'on touche un accord il faut que ce soit l'accord piano et inversement pour la guitare. Et sinon regarde ce qui n'a pas été vu. Et oui corrige ». **Corrigé, chacun avec son test vu rouge puis vert** : (a) la marge de la feuille tirée en plein écran (point 5 : 78 px sous le dernier bouton sur l'iPhone 18 Pro au lieu de 445, 66 px sur le 17e ; filmé : le bas de la liste glisse sans saut) ; (b) la fiche d'un accord et la page Accords s'ouvrent sur l'instrument de la personne (point 7, deux décisions déléguées). **Vu au simulateur** (iOS 27.2, mêmes trois appareils, app installée derrière le relais qui refuse les écritures) : fiche d'accord sur Piano pour le compte « Je joue : pianiste », filmée image par image sans passage par Guitare, et de nouveau sur Piano après un coup d'œil à la guitare (iPhone 18 Pro ; 钢琴 sur le 17e ; iPad). Les trois gardes « pas de bouton », par des **lectures simulées dans le relais** (rien ne part, rien ne s'écrit) : partition d'un musicien fictif choisie comme lecture (14 idées, 0 bouton), l'origine lue alors que j'ai la mienne (10 idées, 0 bouton ; témoin : la mienne lue, 14 boutons), chant présent deux fois dans la même tonalité (14 idées, 0 bouton). Message de refus en image sur le chant seul (iPhone) et sur l'iPad. iPad : scan (fenêtre dans l'écran, grille dans la tonalité jouée, 15 idées, 0 bouton), copie hors ligne (bandeau, 14 idées, 0 bouton), thème sombre (bouton clair sur fenêtre sombre, contraste 15,2). iPhone 17e en 中文 : 15 boutons dans leur carte. **Safari de l'iPad** (il a une session) : fenêtre dans l'écran, 14 boutons dans leur carte, fiche sur Piano, « Fermer » laisse la fenêtre. **Écritures** : 2 `PATCH partitions/` refusées (une par toucher d'« Essayer »), aucune vers `setlists/`, file d'attente vide ; réglages et copie hors ligne des trois appareils remis comme avant. **Tests** : tsc et lint verts ; passe sur les cinq dispositions (17 specs, touchées et voisines) : 1 085 réussis, 67 propres à un appareil, 1 échec, le test du scan ajouté le 19/12, qui lisait les idées avant leur chargement (une fois sur trois sur ordinateur, disposition non jouée le 19) : il les attend maintenant, rejoué 25 fois sur les cinq dispositions, 25 verts. **Pas vu** : Safari de l'iPhone (pas de session : « Connecte-toi pour ouvrir GCC Louange », aucun mot de passe tapé) ; l'iPad en paysage pour ces points (vu le 19). **À décider** : points 1 à 3, 6 et 8 de la liste du § BC-8. Captures : `GCCLouange-captures/bc8-simulateur-20-12/` (23). |
| 20/12/2026 | BC-8 : point 6, la version refusée ne reste plus en mémoire | (ce commit) | Timothée, 20/12 : « Corrige le point 6 ». `useMesPartitions.enregistrer` posait la version à écrire dans `mesRef` avant l'écriture et ne la retirait pas quand l'écriture était refusée (403 : ni file, ni affichage) ; l'écriture suivante qui repart de `lireLocale` (un trait, un partage, ma structure) l'emportait. **Corrigé** : quand l'écriture lève, `mesRef` reprend la version d'avant (ou perd l'entrée, pour une partition neuve), sauf si une écriture plus récente l'a déjà remplacée. Une écriture mise en file (réseau, 5xx) garde sa version en mémoire, comme avant. **Test**, vu rouge puis vert sur téléphone et tablette : « Essayer » refusé (403) puis un trait accepté ; avant la correction, ma partition recevait le texte de l'idée refusée avec le trait. tsc et lint verts ; dix specs voisines (ma partition, retouche, chant seul, partage) sur les cinq dispositions : 650 réussis, 0 échec. **Pas vu au simulateur** : il faudrait une écriture acceptée dans la vraie base. **À décider** : points 1 à 3 et 8. |
| 20/12/2026 | BC-8 : point 8, de l'air sous la liste à mi-hauteur | (ce commit) | Timothée, 20/12 : « Oui » à « J'ajoute 12 px d'air sous la liste à mi-hauteur (point 8) ? ». 0,75 rem de plus dans la marge basse de la feuille des idées à mi-hauteur (`HarmonieDuChant`). **Test**, vu rouge puis vert sur téléphone (la feuille n'existe pas sur tablette, où c'est une fenêtre) : à mi-hauteur, défilée jusqu'au bout, au moins 11 px sous le dernier bouton (0,8 px avant). **Vu au simulateur** (iOS 27.2, app installée derrière le relais) : iPhone 17e en 中文, « 添加灵感 » finit 12,9 px au-dessus de la zone sûre (1 px avant) ; plein écran inchangé (66 px) ; iPad Air, fenêtre inchangée (même boîte, marge de 32 px). Aucune écriture vers `partitions/` ni `setlists/` ; réglages des deux appareils remis comme avant. tsc et lint verts ; onze specs voisines du volet sur les cinq dispositions : 735 réussis, 45 propres à un appareil, 0 échec. **Pas revu** : iPhone 18 Pro (même feuille, même marge). **À décider** : points 1 à 3. Capture : `GCCLouange-captures/bc8-simulateur-20-12/` (25). |
| 20/12/2026 | BC-8 : points 1 et 2, un seul endroit quand deux se chevauchent, l'idée montrée tout de suite | (ce commit) | Timothée, 20/12 : « Go pour les deux premiers points ». **Point 1** : `poserLIdee` ne pose pas un endroit qui partage un accord avec un endroit déjà posé ; test vu rouge (`[D]Un [Bm]deux [Bm]trois`) puis vert. **Point 2** : `useMesPartitions.enregistrer(p, toutDeSuite)` montre la version posée le temps de son écriture, demandé par « Essayer » seulement (setlist et chant seul) ; refusée, la page revient au texte d'avant. Quatre tests (setlist et chant seul, écriture acceptée et refusée), vus rouges puis verts sur téléphone et tablette. **Vu au simulateur** (iOS 27.2, app installée, relais qui refuse toute écriture, ici après 9 s d'attente) : iPhone 18 Pro, chant seul FR à trois « 1 » de suite, la ligne passe de « Em G D D2 D » à « Em G D Bm D » dès le toucher, puis revient avec « Échec de l'enregistrement » ; iPad Air, setlist FR, l'Intro change dès le toucher puis revient ; iPad Air, chant seul 中文 à quatre « 1 » de suite, « D D D D » devient « D Bm D D » puis revient. Trois écritures de `partitions/` refusées par le relais, aucune vers `setlists/`, file d'attente vide, réglages des appareils remis. tsc et lint verts ; 19 specs (touchées et voisines) sur les cinq dispositions : 1 022 réussis, 8 propres à un appareil, 0 échec. **Pas vu** : une écriture acceptée au simulateur (il faudrait écrire dans la vraie base), iPhone 17e, iPad en paysage, Safari. **À décider** : point 3 (un volet par passage). Captures et deux films : `GCCLouange-captures/bc8-simulateur-20-12/` (32). |
| 20/12/2026 | BC-8 : point 3 laissé de côté | (ce commit) | Timothée, 20/12 : « Laisse le de côté commit tout sur la branche et fait le ménage ». Rien de codé. Liste « Reste à décider » : points 1, 2 et 4 à 8 faits, point 3 laissé de côté ; les deux décisions déléguées du point 7 et les trois du point 2 restent à confirmer ou à défaire par Timothée. **Reste** : Safari sur iPhone (pas de session dans le simulateur, Timothée s'y connecte lui-même), l'iPad en paysage, et la mise en ligne sur un ordre à part. |

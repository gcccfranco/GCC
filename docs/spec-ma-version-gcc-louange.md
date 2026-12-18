# Ma version dans GCC Louange (BC)

Statut : **spec complète écrite le 18/12/2026, en attente du go de Timothée**. Rien n'est codé. Le cadrage du 17/12
(ci-dessous) reste valable ; la spec complète commence à « Spec du 18/12/2026 ».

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

### Hors du lot

- Ouvrir GCC Louange à la présidence (question ouverte ci-dessous) ; modifier pour tout le culte depuis l'app ;
  les accords du calque 简谱 ; la planche « paroles qui remplissent la page » (iPad).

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

# Relevé complet de l’interface de forScore (macOS, v15.2.6)

Relevé factuel de l’interface observée sur macOS (`forScore 15.2.6`, build `1502.6.0`, interface en français, fenêtre par défaut `1024 × 768 px`). Les captures associées se trouvent dans le dossier `captures/`. Les libellés exacts affichés par l’application figurent entre guillemets.

> Reçu de Timothée le 06/12/2026 (relevé fait par Antigravity sur son Mac). Les captures citées ne sont pas versionnées (dépôt public).

---

## 1. Écran de lecture

**Captures :**
- [01_ecran_lecture_barres_visibles.png](captures/01_ecran_lecture_barres_visibles.png)
- [02_ecran_lecture_barres_masquees.png](captures/02_ecran_lecture_barres_masquees.png)
- [03_ecran_lecture_page_2.png](captures/03_ecran_lecture_page_2.png)

### Ouverture et fermeture
- **Ouverture** : écran racine affiché au lancement de l’application (ou dès qu’on sélectionne une partition dans `« Partitions »`, `« Listes »`, `« Signets »` ou `« Rechercher »`).
- **Masquage / affichage des barres** : un clic simple au centre de la partition bascule entre l’état **barres visibles** et l’état **barres masquées**. Quand les barres sont masquées, il ne reste que la partition plein écran, les 3 boutons macOS de fenêtre en haut à gauche et l’ascenseur vertical gris sur le bord droit (si la page dépasse en hauteur).

### Disposition et contenu
- **Zone principale (`1024 × 768 px`)** : affichage de la page PDF sur fond blanc (ou bordure de page selon le mode d’ajustement). En mode par défaut observé sur fenêtre paysage (`1024 × 768 px`), la partition est ajustée en **largeur de la page**, avec une barre de défilement verticale sur le bord droit.
- **Barre supérieure** (visible quand les barres sont affichées, hauteur `42 px`, position `y ≈ 32 px` sous le bord haut) : composée de **3 îlots flottants en forme de pilule** (détail en section 2).
- **Barre de recherche de page (en bas au centre)** : visible uniquement quand les barres sont affichées **et** que le document contient au moins 2 pages (absente sur un document d’une seule page).
  - Position : centrée horizontalement, collée en bas (`y ≈ 740 px`, hauteur `26 px`, largeur proportionnelle au nombre de pages : `68 px` pour 2 pages, `136 px` pour 4 pages).
  - Contenu : un **point blanc circulaire plus grand avec ombre légère** indiquant la page courante, et un **petit point noir** pour chaque autre page (contrôle `AXSlider`, plage `1..N`).

### Interactions et comportements
| Action / Geste | Comportement observé |
|---|---|
| Clic au centre de la partition | Bascule l’affichage / le masquage simultané de la barre supérieure et de la barre de recherche de page en bas. |
| Clic sur le bord droit de la partition | En mode largeur de page avec défilement vertical : le 1er clic fait défiler vers la partie inférieure de la page courante ; le clic suivant (en bas de page) tourne à la page suivante (`p. 2 de 2`). |
| Clic sur le bord gauche de la partition | Remonte en haut de la page courante puis tourne à la page précédente (`p. 1 de 2`). |
| Clic sur un point de la barre de recherche de page (bas) | Saute directement à la page correspondante (gauche = page 1, droite = page 2). |
| Raccourcis clavier (menu `« Naviguer »`) | `« Page suivante »`, `« Page précédente »`, `« Partition suivante »`, `« Partition précédente »`, `« Revenir »`, `« Nouvel onglet »` (`⌘T`), `« Fermer l'onglet »` (`⇧⌘W`), `« Onglet suivant »` (`Tab`), `« Onglet précédent »` (`⇧Tab`). |

### États
- **Barres visibles** : les 3 îlots du haut et la barre de points en bas recouvrent légèrement le haut et le bas de la partition (fond semi-transparent).
- **Barres masquées** : 100 % de la surface affiche la partition, sans aucun contrôle flottant.
- **Document 1 page** : la barre de points du bas n’apparaît pas.
- **Document intégré (`« Manuel de présentation »`)** : certaines actions du menu `« Fichier »` (`« Liens »`, `« Boutons »`, `« Réorganiser »`, `« Rogner »`, `« Partager »`, `« Imprimer »`) et `« Utilitaires »` (`« Enregistrer »`) sont **désactivées** ; elles deviennent actives sur une partition de la bibliothèque.

---

## 2. Barre du haut (îlot par îlot)

**Capture :** [01_ecran_lecture_barres_visibles.png](captures/01_ecran_lecture_barres_visibles.png)

Barre flottante horizontale (`hauteur ≈ 42 px`) découpée en **3 pilules arrondies distinctes** sur fond clair translucide avec fine bordure grise.

### 2.1 Îlot gauche (`~175 × 36 px`, 4 boutons de `42 × 28 px`)
De gauche à droite :

| # | Icône (décrite) | Rôle / Panneau ouvert | Raccourci | Remarque |
|---|---|---|---|---|
| 1 | Note de musique (croche simple) | `« Partitions »` (panneau latéral gauche) | `⌘O` | Re-cliquer ferme le panneau. |
| 2 | Livre ouvert avec marque-page au centre | `« Signets »` (panneau latéral gauche) | `⌘B` | Re-cliquer ferme le panneau. |
| 3 | Trois traits horizontaux empilés | `« Listes »` (panneau latéral gauche) | `⌘L` | Re-cliquer ferme le panneau. |
| 4 | Nuage (contour) | `« Services »` (écran plein écran stockage cloud & fournisseurs) | — | Outil personnalisable de gauche ; disparaît automatiquement quand la zone de lecture rétrécit (panneau latéral ouvert ou fenêtre étroite). |

### 2.2 Îlot central (`~400 × 36 px`)
De gauche à droite :

| # | Élément / Icône | Libellé / Contenu | Action au clic |
|---|---|---|---|
| 1 | Cercle contenant 9 points en grille `3 × 3` (`38 × 34 px`) | Options d’affichage (`« Afficher les options de présentation »`) | Ouvre l’overlay plein écran translucide des options d’affichage. |
| 2 | Zone texte centrale (`~333 px` de large) | Ligne 1 (gras) : `« [Titre], p. X de Y »` (ex. `« À La Croix, p. 1 de 2 »`).<br>Ligne 2 (petit, gris, présente si compositeur renseigné) : `« [Compositeur] »` (ex. `« Hillsong »`). | Affiche le titre, la pagination courante et le compositeur. Sur une partition sans compositeur, seule la ligne 1 centrée verticalement est affichée. |
| 3 | Cercle contenant un chevron vers le bas (`38 × 34 px`) | Menu du morceau | Ouvre le menu contextuel flottant du morceau (11 entrées, voir section 9). |

### 2.3 Îlot droit (`~175 × 36 px`, 4 boutons de `42 × 28 px`)
De gauche à droite :

| # | Icône (décrite) | Rôle / Panneau ouvert | Raccourci | Remarque |
|---|---|---|---|---|
| 1 | Trait sinueux manuscrit (gribouillis) | `« Annoter »` (mode annotation) | — | Outil personnalisable de droite ; disparaît quand la zone de lecture rétrécit (panneau latéral ouvert ou fenêtre étroite). |
| 2 | Loupe | `« Rechercher »` (feuille modale centrée) | `⌘F` | — |
| 3 | **Icône dynamique** selon le dernier onglet utilisé : **pyramide de métronome** (`« Metronome »`), **diapason** (`« Hauteur »`) ou **cercle avec aiguille diagonale** (`« Tuner »`) | Fenêtre flottante des utilitaires audio (`« Metronome »` / `« Hauteur »` / `« Tuner »`) | — | L’icône dans la barre change visuellement dès qu’on change d’onglet dans le popover. |
| 4 | Mallette / boîte à outils (contour) | `« Outils »` (panneau latéral droit) | — | Re-cliquer (ou cliquer sur la partition assombrie) ferme le panneau. |

---

## 3. Panneau « Partitions »

**Captures :**
- [04_panneau_partitions.png](captures/04_panneau_partitions.png)
- [04b_partitions_menu_plus.png](captures/04b_partitions_menu_plus.png)
- [04c_partitions_mode_selection.png](captures/04c_partitions_mode_selection.png)
- [04d_partitions_importer_menu.png](captures/04d_partitions_importer_menu.png)
- [04e_partitions_bibliotheques.png](captures/04e_partitions_bibliotheques.png)
- [04f_partitions_infos_metadonnees.png](captures/04f_partitions_infos_metadonnees.png)

### Ouverture, position, taille et fermeture
- **Ouverture** : clic sur l’icône croche (1er bouton de l’îlot gauche) ou `⌘O`.
- **Position & taille** : panneau latéral gauche sombre (`323 × 768 px`). En fenêtre `1024 × 768 px` (mode barre latérale épinglée), il **pousse** la zone de lecture vers la droite (qui passe à `700 × 768 px`).
- **Fermeture** : re-cliquer sur l’icône croche, touche `Échap`, ou clic sur le bouton `« Afficher/masquer la barre latérale »` en bas à droite du panneau.

### Contenu, de haut en bas
1. **En-tête (`hauteur 42 px`)** :
   - À gauche : titre en blanc gras correspondant à l’onglet de filtre actif (par défaut `« Toutes les partitions »`).
   - À droite : pilule sombre contenant 2 boutons :
     - Cercle à 3 points horizontaux (`« Plus »`) — présent sur `« Toutes les partitions »`, `« Récents »` et `« Compositeurs »` ; absent sur `« Genres »`, `« Étiquette »` et `« Étiquettes »`.
     - Icône liste à puces (`« Liste »`) — active/désactive le mode sélection multiple.
2. **Rangée de filtres du haut (pilule flottante translucide centrée, 6 icônes de `34 × 25 px`, de gauche à droite)** :

| # | Icône (décrite) | Titre affiché dans l’en-tête | Contenu affiché | État par défaut |
|---|---|---|---|---|
| 1 | Feuilles superposées avec note de musique | `« Toutes les partitions »` | Liste alphabétique complète de toutes les partitions, groupées par lettre (`A`, `À`, `B`, …) avec index vertical à droite. | **Sélectionné** (pastille bleue). |
| 2 | Horloge avec flèche courbe anti-horaire | `« Récents »` | Sections repliables (chevron `v`) : `« Joué(s) récemment »` puis `« Ajouts récents »`. | Non sélectionné. |
| 3 | `x` suivi d’une signature manuscrite | `« Compositeurs »` | Liste alphabétique des compositeurs (`« [Nom], N objet(s) »`), groupée par lettre. | Non sélectionné. |
| 4 | Deux masques de théâtre (comédie et tragédie) | `« Genres »` | Liste des genres (si vide : `« Aucun Genres, 290 objets »`). | Non sélectionné. |
| 5 | Deux petites pastilles circulaires superposées | `« Étiquette »` | Liste des tags/étiquettes (avec section `« × »` → `« Aucun Étiquette, N objets »`). | Non sélectionné. |
| 6 | Étiquette de prix (contour) | `« Étiquettes »` | Liste des labels (si vide : `« Aucun Étiquettes, 290 objets »`). | Non sélectionné. |

3. **Liste des partitions** :
   - En-têtes de section alphabétiques (`« A »`, `« À »`, `« B »`, …) en gris clair (`hauteur 31 px`).
   - Chaque ligne (`hauteur 43 px`, ou `57 px` si ligne de métadonnées visible) contient :
     - Ligne 1 : titre de la partition (blanc, ou **bleu** si c’est la partition actuellement ouverte).
     - Ligne 2 : compositeur (gris, plus petit).
     - Ligne 3 (optionnelle, si renseignée) : mini-icône + valeur (ex. mini-métronome + `« 95 »`).
     - À droite : bouton bleu `(i)` (`« Plus d’infos »`) ouvrant la feuille `« Metadonnées »`.
   - **Index alphabétique vertical** sur l’extrême bord droit (`largeur 23 px`, caractères bleus séparés par des points `•`) : un clic ou glisser saute directement à la lettre/section correspondante.
4. **Boutons du bas (flottants en bas à droite du panneau)** :
   - Pilule gauche (2 boutons) :
     1. **Boîte avec flèche vers le bas** (`« télécharger »`) → ouvre un menu flottant (2 sections) :
        - `« Importer »` : `« Fichiers »`, `« Services »`
        - `« Ajouter des partitions »` : `« Magasin »`, `« Scanner »`, `« Modèles »`
     2. **Trois livres verticaux sur une étagère** → ouvre la feuille modale centrée `« Bibliothèques »` (`~480 × 530 px`) : en haut à droite `…` (`« Plus »`), `« Liste »`, `(×)` fermer ; liste avec icône livres bleus `« Toutes les bibliothèques »` / `« 290 objets »` + coche bleue `✓` ; bouton rond `+` centré en bas.
   - Bouton rond séparé à droite : **rectangle avec colonne latérale** (`« Afficher/masquer la barre latérale »`) → ferme/bascule le panneau latéral.

### Menu « Plus » (`…`) du panneau Partitions (`04b_partitions_menu_plus.png`)
Menu flottant sombre (`~195 × 250 px`) ancré sous `…`, 3 sections :
- `« Classement »` : `« Titre »` (icône `A` dans un cercle, coché `✓` par défaut), `« Plus récent »` (icône document/note), `« Tempo »` (icône métronome).
- `« Filtres »` : `« Filtres »`.
- `« Disposition »` : `« Présentation par liste »` (coché `✓` par défaut), `« Présentation en grille »`.

### Mode sélection multiple (`« Liste »`, `04c_partitions_mode_selection.png`)
- L’icône `« Liste »` devient **rouge**.
- Le bouton `…` à sa gauche devient un **cercle avec chevron vers le bas** (menu d’actions sur la sélection).
- Une **case à cocher circulaire vide** apparaît à gauche de chaque partition et les icônes `(i)` disparaissent à droite.
- Re-cliquer sur `« Liste »` quitte ce mode.

### Fiche « (i) » d’une partition : feuille « Metadonnées » (`04f_partitions_infos_metadonnees.png`)
- **Ouverture / fermeture** : clic sur le bouton `(i)` d’une ligne (ou `« Modifier »` dans le menu du morceau). Fermeture sans enregistrer via `(×)` en haut à gauche ; validation via le bouton rond bleu `✓` (`« OK »`) en haut à droite.
- **Position & taille** : feuille modale centrée sombre à 2 colonnes (`~693 × 748 px`) sur fond assombri.
- **Colonne gauche (`~225 px`)** :
  - En-tête : bouton `(×)`, titre `« Metadonnées »`, sous-titre avec le nom de la partition (ex. `« Aucune peur »`).
  - 4 onglets verticaux avec icônes bleues :
    1. `(i)` dans un cercle : `« Propriétés »` (sélectionné par défaut)
    2. Liste avec note de musique : `« Listes »` (champ `« Recherche »`, bouton `« trier »`, liste de toutes les setlists pour associer/dissocier la partition)
    3. Enceinte audio : `« Audio »` (en-tête `« Audio »`, bouton `…` désactivé si aucune piste, bouton `+` `« ajouter »`, bouton bleu `✓`)
    4. Prise MIDI circulaire à broches : `« MIDI »` (en-tête `« MIDI »`, bouton `+` `« Ajouter »`, bouton bleu `✓`, contrôle segmenté 3 onglets : `« Ouvrir »` [sélectionné par défaut], `« Envoyer »`, `« Réglages »`)
- **Colonne droite — Onglet « Propriétés » (de haut en bas)** :
  - En-tête : titre `« Propriétés »`, bouton `…` (`« Plus »` ouvrant le menu `« Partager »`, `« Récupérer… »`, séparateur, `« Nouvel onglet »`), bouton bleu `✓` (`« OK »`).
  - **Bloc aperçu** : vignette de la page PDF à gauche ; à droite : nom du fichier (`« Aucune peur.pdf »`), taille (`« 89 ko »`), pagination (`« Page 1 de 1 »`), 3 boutons (`<` `« Retour »` [désactivé sur 1 page], `>` `« Suivant »` [désactivé sur 1 page], icône livre bleu `« Magazine »`), curseur horizontal de défilement de pages en dessous.
  - **Tableau des 11 champs de métadonnées** (chaque ligne possède : icône grise à gauche + libellé + bouton carré arrondi bleu sélecteur de valeurs existantes + champ d’édition) :

| # | Icône | Libellé exact | Type de contrôle |
|---|---|---|---|
| 1 | `A` dans un cercle | `« Titre »` | Champ texte |
| 2 | `x` + signature | `« Compositeurs »` | Champ texte |
| 3 | Masques de théâtre | `« Genres »` | Champ texte |
| 4 | Deux pastilles circulaires | `« Étiquette »` | Champ texte |
| 5 | Étiquette de prix | `« Étiquettes »` | Champ texte |
| 6 | Carte d’identité | `« Identifiant »` | Champ texte |
| 7 | Étoile (contour) | `« Cote »` | Bouton `×` (effacer) + 5 étoiles cliquables |
| 8 | Cercle vide | `« Difficulté »` | Bouton `×` (effacer) + 3 pastilles circulaires |
| 9 | Chronomètre | `« Durée »` | Champ texte / durée |
| 10 | Métronome | `« Tempo »` | Champ numérique (ex. `« 95 »`) |
| 11 | Diapason | `« Tonalité »` | Sélecteur (valeur par défaut `« - »`) |

---

## 4. Panneau « Signets » et écran « Services » (îlot gauche)

### 4.1 Panneau « Signets » (`05_panneau_signets.png`)
- **Ouverture / fermeture** : clic sur l’icône livre ouvert (2e bouton de l’îlot gauche) ou `⌘B` ; fermeture en re-cliquant, `Échap`, ou bouton barre latérale.
- **Position & taille** : panneau latéral gauche sombre (`323 × 768 px`).
- **Contenu (de haut en bas)** :
  - En-tête : titre `« Signets »`, pilule droite `…` (`« Plus »`) + `« Liste »`.
  - Champ de recherche : icône loupe + placeholder `« Rechercher »`.
  - Pilule segmentée de **3 onglets** :
    1. Livre ouvert avec marque-page (`« signet »`, actif en bleu par défaut)
    2. Drapeau (`« drapeau »` — pages balisées)
    3. Liste avec en-tête (`« Liste en pointillés avec un rectangle d’en-tête »` — table des matières PDF)
  - Zone liste : vide sur une partition sans signet (fond sombre uni sans texte placeholder).
  - Boutons du bas : pilule gauche `[ + (ajouter) | grille/tableau avec … (modifier le tableau / index CSV) ]` + bouton rond séparé `« Afficher/masquer la barre latérale »`.

### 4.2 Écran « Services » (bouton nuage de l’îlot gauche, `06_panneau_services_nuage.png`)
- **Ouverture / fermeture** : clic sur l’icône nuage (4e bouton de l’îlot gauche) ou via `« Outils »` → `« Services »`. Fermeture **uniquement** par le bouton rond `(×)` en haut à droite (`Échap` ne le ferme pas).
- **Position & taille** : écran plein écran sombre à 2 colonnes (`1024 × 768 px`).
- **Colonne gauche (`320 px`)** :
  - Titre `« Services »`.
  - Section `« Stockage Cloud »` avec bouton bleu `(+)` à droite ouvrant un menu flottant : `« Services »`, `« Dropbox »`, `« Box »`, séparateur, `« Plus »`, `« Apps, En savoir plus… »`.
  - Section `« Fournisseurs de contenu »` : `« Musicnotes »`, `« Virtual Sheet Music »`, `« Presto Music »`, `« Carl Fischer »`, `« Presser »`, `« BriLee »`, `« Noteflight »` (chacun précédé de son logo bleu).
- **Zone droite (état vide par défaut)** : icône nuage barré centrée, titre gras `« Aucune sélection »`, sous-titre `« Choisissez un élément dans le menu pour commencer »`, bouton `(×)` en haut à droite.

---

## 5. Panneau « Listes » (Setlists)

**Captures :**
- [07_panneau_listes_dossiers.png](captures/07_panneau_listes_dossiers.png)
- [07b_listes_menu_plus.png](captures/07b_listes_menu_plus.png)
- [07c_listes_creer_menu.png](captures/07c_listes_creer_menu.png)
- [07d_listes_dossier_ouvert.png](captures/07d_listes_dossier_ouvert.png)
- [07e_liste_infos_renommer.png](captures/07e_liste_infos_renommer.png)
- [07f_liste_creer_dialogue.png](captures/07f_liste_creer_dialogue.png)
- [07g_liste_ouverte.png](captures/07g_liste_ouverte.png)
- [07h_liste_reordonner.png](captures/07h_liste_reordonner.png)
- [07i_liste_ajouter_morceau.png](captures/07i_liste_ajouter_morceau.png)

### 5.1 Niveau racine : Dossiers et Listes (`07_panneau_listes_dossiers.png`)
- **Ouverture / fermeture** : clic sur l’icône 3 traits horizontaux (3e bouton de l’îlot gauche) ou `⌘L` ; fermeture en re-cliquant, `Échap`, ou bouton barre latérale.
- **Position & taille** : panneau latéral gauche sombre (`323 × 768 px`).
- **Contenu (de haut en bas)** :
  - En-tête : titre `« Listes »`, pilule droite `…` (`« Plus »`) + `« Liste »`.
  - Liste des dossiers : chaque ligne (`43 px`) affiche une **icône dossier bleue**, le nom du dossier en blanc, le compteur en gris (`« N Listes »`), un bouton bleu `(i)` (`« Plus d’infos »`) et un chevron `>` gris à droite.
  - Boutons du bas : bouton rond `+` (`« ajouter »`) + bouton rond `« Afficher/masquer la barre latérale »`.
- **Menu « Plus » (`…`) au niveau racine (`07b_listes_menu_plus.png`)** :
  - `« Classement »` : `« Manuel »` (coché `✓` par défaut, icône flèches haut/bas + lignes), `« Titre »` (`A` cerclé), `« Peu joués »` (flèche courbe), `« Cote »` (étoile), `« Difficulté »` (cercle), `« Durée »` (chronomètre).
  - `« Regroupement »` : `« Afficher les dossiers »` (coché `✓` par défaut).
- **Bouton `(i)` d’un dossier** : ouvre une feuille modale centrée (`~484 px` de large) avec `(×)` à gauche, titre du dossier au centre, `✓` (`« OK »`) à droite, et une section `« Nom »` contenant le champ texte pré-rempli + bouton rond `×` (`« Effacer le texte »`).

### 5.2 Créer une liste ou un dossier (`07c_listes_creer_menu.png`, `07f_liste_creer_dialogue.png`)
- **À la racine de `« Listes »`** : cliquer sur `+` ouvre un menu flottant sombre (`143 × 58 px`) avec 2 entrées : `« Ajouter une liste »` et `« Ajouter un dossier »`.
- **À l’intérieur d’un dossier** : cliquer sur `+` ouvre directement la boîte de dialogue centrée `« Nommer cette liste: »` comprenant un champ texte focalisé (avec bouton de saisie), un bouton `« Créer »` et un bouton `« Annuler »`.

### 5.3 Dossier ouvert et renommage d’une liste (`07d_listes_dossier_ouvert.png`, `07e_liste_infos_renommer.png`)
- **Ouverture** : clic sur un dossier (ex. `« Séance de Louange »`).
- **En-tête** : bouton rond `<` (`« Précédent »`), titre du dossier, pilule `…` + `« Liste »`.
- **Lignes** : icône bleue de liste avec note de musique, nom de la liste, compteur (`« N objets »`), bouton bleu `(i)` et chevron `>`.
- **Renommer / déplacer une liste (clic sur `(i)` d’une liste, `07e_liste_infos_renommer.png`)** :
  - Feuille modale centrée (`~484 × 660 px`) : `(×)` fermer, nom de la liste en titre, bouton bleu `✓` (`« OK »`).
  - Section `« Nom »` : champ texte bleu éditable + bouton `×` effacer.
  - Section `« Dossier »` : `« Aucun Dossier »`, liste de tous les dossiers (avec coche bleue `✓` sur le dossier actuel), puis en bas `« Nouveau dossier... »` (icône dossier avec `+`).

### 5.4 Une liste ouverte (`07g_liste_ouverte.png`)
- **En-tête** : bouton `<` (`« Précédent »`), nom de la liste (ex. `« 22/03 »`), pilule `…` (`« Plus »`) + `« Liste »`.
- **Liste des morceaux** : titre en blanc, compositeur en gris, ligne de métadonnées optionnelle (ex. mini-métronome + tempo `172`, `76`, `128`, `147`), bouton bleu `(i)` à droite (ouvre les métadonnées du morceau).
- **Menu `…` (`« Plus »`) dans une liste ouverte** :
  - `« Classement »` : `« Manuel »`, `« Titre »`, `« Peu joués »`, `« Aléatoire »`, `« Tempo »`.
  - `« Filtres »` : `« Filtres »`.
  - `« Disposition »` : `« Présentation par liste »`, `« Présentation en grille »`.
- **Bas du panneau** : bouton rond `+` (`« ajouter »`) + bouton `« Afficher/masquer la barre latérale »`.

### 5.5 Réordonner les éléments (`07h_liste_reordonner.png`)
- **Activation** : clic sur l’icône `« Liste »` en haut à droite (devient rouge ; `…` devient un cercle avec chevron vers le bas).
- **Affichage** : à gauche de chaque ligne apparaît un cercle de sélection vide ; à droite, les boutons `(i)` sont remplacés par des **poignées de glisser-déposer à 3 traits horizontaux (`≡`)** (`« Réorganiser [Nom] »`). Ce même mode fonctionne aussi sur la liste des setlists à l’intérieur d’un dossier.

### 5.6 Ajouter un morceau à une liste (`07i_liste_ajouter_morceau.png`)
- **Ouverture** : clic sur `+` en bas d’une liste ouverte.
- **Position & taille** : grande feuille modale sombre à **2 colonnes** (`~770 × 690 px`) :
  - **Volet gauche (la liste en cours)** : bouton `(×)` fermer, titre de la liste, pilule `[ (+) | (…) ]`. Chaque morceau déjà présent affiche un bouton rond rouge `(-)` à gauche (retirer) et une poignée `≡` à droite (réordonner).
  - **Volet droit (sélecteur de morceaux)** : titre de l’onglet actif (par défaut `« Récents »`), pilule `[ ✓ cerclé (sélectionnés) | … (Plus) ]`, bouton bleu `✓` (`« OK »`). En dessous, une pilule de **7 icônes de filtre** : les 6 filtres de `« Partitions »` + une 7e icône **playlist** (pour piocher depuis une autre setlist). Cliquer un morceau l’ajoute à la liste de gauche.

---

## 6. Options d’affichage

**Capture :** [08_options_affichage.png](captures/08_options_affichage.png)

### Ouverture, position, taille et fermeture
- **Ouverture** : clic sur l’icône à 9 points en grille `3 × 3` (gauche de l’îlot central) ou menu `« Présentation »` → `« Afficher les options de présentation »`.
- **Position & taille** : **overlay plein écran (`1024 × 768 px`)** en verre dépoli floutant la partition ; colonne centrée de contrôles (`largeur 246 px`, hauteur `~590 px`).
- **Fermeture** : clic n’importe où dans la zone floutée en dehors des boutons (la touche `Échap` ne ferme pas cet écran).

### Contenu, de haut en bas (4 sections)

| Section | Boutons / Contrôles (de gauche à droite) | Icône / Forme | État par défaut observé | Action |
|---|---|---|---|---|
| **« Mode d’affichage »** | 2 pilules (`119 × 61 px`) | 1. Rectangle paysage avec page portrait centrée (bandes latérales).<br>2. Rectangle paysage avec page dépassant haut/bas. | 1. Inactif (gris foncé)<br>2. **Actif** (blanc) en fenêtre paysage | 1. Ajuster la page entière en hauteur.<br>2. Ajuster en largeur de page (avec défilement vertical). |
| **« Options »** | 3 pilules (`76 × 61 px`) | 1. Rectangle scindé verticalement en 2 pages.<br>2. Rectangle portrait scindé horizontalement en 2 moitiés.<br>3. Soleil levant sur ligne d’horizon. | 1. Inactif (gris foncé)<br>2. Inactif / atténué en mode largeur de page<br>3. Inactif (gris foncé) | 1. Mode deux pages (`2-Up`).<br>2. Mode demi-tourne (`Half-Turn`).<br>3. Filtre sépia / luminosité. |
| **« Navigation »** | 3 boutons ronds (`55 × 55 px`) | 1. Double flèche diagonale.<br>2. Cercle en pointillés (icône `Cue`).<br>3. Cercle avec ondes radio à droite (icône `Appareils`). | Tous inactifs (gris foncé) | 1. Passe en mode zoom / défilement plein écran sans barre (avec bouton rond bleu `(×)` `« Fermer »` en haut à droite).<br>2. Raccourci `« Cue »`.<br>3. Raccourci `« Appareils »`. |
| *(séparateur horizontal)* | — | — | — | — |
| **« Moniteur externe »** | Libellé + interrupteur (`AXSwitch`) à droite | Interrupteur standard | **Désactivé (`0`)** : tous les contrôles ci-dessous sont grisés. | Active/désactive la sortie sur écran externe. |
| ↳ *« Mode d’affichage »* | 2 pilules (`119 × 61 px`) | 1. Largeur de page.<br>2. Page entière. | 2. Sélectionné (blanc grisé) | Mode d’ajustement sur moniteur externe. |
| ↳ *« Options »* | 2 pilules (`119 × 61 px`) | 1. Deux pages côte à côte.<br>2. Soleil levant (sépia). | Inactifs (grisés) | Options 2-Up et sépia sur moniteur externe. |
| ↳ *Rotation* | 4 boutons ronds (`55 × 55 px`) | Flèche Haut (0°), Flèche Droite (90°), Flèche Bas (180°), Flèche Gauche (270°). | Flèche Haut sélectionnée (blanc grisé) | Orientation de l’affichage externe. |
| ↳ *Zoom* | Grande pilule curseur (`246 × 55 px`) | Loupe `(-)` à gauche, loupe `(+)` à droite, remplissage à 50 %. | `50 %` (grisé) | Niveau de zoom sur moniteur externe. |

---

## 7. Recherche

**Captures :**
- [10_recherche.png](captures/10_recherche.png)
- [10c_recherche_resultats.png](captures/10c_recherche_resultats.png)

### Ouverture, position, taille et fermeture
- **Ouverture** : clic sur l’icône loupe (2e bouton de l’îlot droit) ou `⌘F`.
- **Position & taille** : feuille modale centrée sombre (`~540 × 675 px`) sur fond assombri.
- **Fermeture** : clic sur le bouton rond `(×)` en haut à droite ou touche `Échap`.

### Contenu et états
- **En-tête** : titre centré `« Rechercher »` ; à droite : bouton rond **3 lignes horizontales décroissantes** (filtre) et bouton rond `(×)` (`« fermer »`).
- **Champ de saisie** : icône loupe, placeholder `« Recherche »`, bordure bleue quand focalisé (focus automatique à l’ouverture), bouton rond `×` (`« Effacer le texte »`) à droite.
- **État initial (champ vide, `10_recherche.png`)** :
  - Section `« Joué(s) récemment »` : jusqu’à 5 partitions récentes (titre blanc, compositeur gris, ligne métadonnée ex. métronome + `95`).
  - Section `« Toutes les partitions »` : liste alphabétique complète scrollable.
- **État avec saisie (ex. `« croix »`, `10c_recherche_resultats.png`)** :
  - Section `« Ce document »` : icône bleue document + loupe + `« Trouver 'croix' dans le document en cours... »` (recherche plein texte dans le PDF ouvert).
  - Section `« Résultats de recherche »` : icône bleue page + titre + compositeur pour chaque correspondance. Cliquer un résultat ouvre la partition et ferme la fenêtre.

---

## 8. Utilitaires audio : « Metronome », « Hauteur » et « Tuner »

**Captures :**
- [11a_metronome.png](captures/11a_metronome.png)
- [11b_hauteur.png](captures/11b_hauteur.png)
- [11c_tuner.png](captures/11c_tuner.png)

### Ouverture, position, taille et fermeture
- **Ouverture** : clic sur le 3e bouton de l’îlot droit (ou menu `« Utilitaires »` → `« Metronome »` / `« Hauteur »` / `« Tuner »`).
- **Position & taille** : fenêtre flottante sombre (`popover`, `273 × 419 px`) avec petite flèche triangulaire pointant vers le bouton de la barre du haut.
- **Fermeture** : clic en dehors du popover ou touche `Échap`.
- **Barre d’onglets commune (tout en haut du popover)** : contrôle segmenté à 3 onglets : `« Metronome »` | `« Hauteur »` | `« Tuner »` (l’onglet actif est surligné en **bleu** et mémorisé d’une ouverture à l’autre).

### 8.1 Onglet « Metronome » (`11a_metronome.png`)
De haut en bas :
1. En haut au centre : petite icône d’ondes radio `((•))` (synchronisation).
2. Ligne supérieure gauche / droite :
   - Gauche : signature rythmique cliquable (ex. `« 4 »` en gros blanc, `« /quatre »` en petit en dessous).
   - Droite : tempo cliquable (ex. `« 92 »` en gros blanc, `« /minute »` en petit en dessous).
3. Centre : **grande molette circulaire rotative** avec :
   - Encoche rotative noire sur l’anneau extérieur ;
   - Bouton `+` (haut gauche) et bouton `-` (gauche) sur l’anneau pour ajuster le tempo ;
   - Gros bouton circulaire central `« Cliquer »` (tap tempo).
4. Zone inférieure gauche / droite :
   - Gauche : compteur `« 0 »` / `« #Battements »` + pilule `« Autoturn »`.
   - Droite : compteur `« 0 »` / `« #Mesures »` + pilule `« Décompte »`.
5. Tout en bas : barre segmentée à 4 modes : `« Arrêt »` (actif par défaut, gris clair) | `« Sonore »` | `« Visible »` | `« Les deux »`.

### 8.2 Onglet « Hauteur » (`11b_hauteur.png`)
De haut en bas :
1. Ligne supérieure :
   - Gauche : pastille `« C »` (note sélectionnée).
   - Droite : 3 boutons circulaires d’octave : `(-)` (octave inférieure), `(○)` (octave médiane, cercle blanc actif), `(+)` (octave supérieure).
2. Centre : **roue chromatique circulaire** des 12 demi-tons (`C`, `#b`, `D`, `#b`, `E`, `F`, `#b`, `G`, `#b`, `A`, `#b`, `B`) entourant un bouton central circulaire muni d’une flèche pointant vers la note courante et d’une **icône haut-parleur** (déclenche la note de référence).
3. En bas à droite : bouton rond engrenage (`« réglages »`).

### 8.3 Onglet « Tuner » (`11c_tuner.png`)
De haut en bas :
1. Ligne supérieure :
   - Gauche : libellé `« C »` (transposition) + stepper `[- | +]` (bouton `-` **désactivé** sur `C`).
   - Droite : bouton `« 440 Hz »` (diapason de référence) + stepper `[- | +]`.
2. Centre : grande lettre bleue `« A »` avec indice d’octave gris `« 4 »`.
3. Bas : chiffre d’écart en cents `« 0 »` au-dessus d’une **jauge verticale bleue centrée** (aiguille d’accordage).
4. **État sans autorisation micro** : affiche une alerte modale par-dessus le popover : `« Aucun micro »` / `« L’accès au micro n’est pas autorisé. »` avec deux boutons `« Réglages de confidentialité »` et `« Annuler »`.

---

## 9. Menu du morceau (chevron de l’îlot central)

**Capture :** [09_menu_morceau.png](captures/09_menu_morceau.png)

- **Ouverture / fermeture** : clic sur le cercle à chevron vers le bas (à droite du titre dans l’îlot central). Fermeture via `Échap` ou clic extérieur.
- **Position & taille** : menu déroulant sombre (`206 × 329 px`) ancré juste sous le chevron.
- **Contenu exact (11 entrées en 6 groupes séparés par des traits horizontaux)** :
  1. `« Partager »`
  2. `« Baliser la page »`
  3. `« Modifier »` *(ouvre la feuille `« Metadonnées »` du morceau)*
  ---
  4. `« Afficher dans la bibliothèque »`
  5. `« Copier »`
  ---
  6. `« Ajouter à “22/03” »` *(raccourci vers la dernière setlist consultée)*
  7. `« Ajouter à une liste... »`
  ---
  8. `« Annuler l’action »`
  ---
  9. `« Nouvel onglet »`
  10. `« Nouvelle fenêtre »`
  ---
  11. `« Supprimer... »`

---

## 10. Panneau « Outils » et écrans de premier niveau

**Captures du panneau :**
- [12_panneau_outils_haut.png](captures/12_panneau_outils_haut.png)
- [12b_panneau_outils_bas.png](captures/12b_panneau_outils_bas.png)

### Ouverture, position, taille et fermeture
- **Ouverture** : clic sur l’icône mallette (4e bouton de l’îlot droit).
- **Position & taille** : tiroir latéral droit sombre superposé (`185 × 768 px`) qui assombrit la partition derrière lui. Liste défilable verticalement (en-tête `« Outils »` passe en petit centré au scroll).
- **Fermeture** : clic sur la partition assombrie à gauche ou touche `Échap`.

### Toutes les entrées (19 entrées en 3 sections) et leur écran de 1er niveau

#### Section « Modifier cette partition »

| # | Icône (bleue) | Libellé exact | Écran ouvert (position, taille, contenu de 1er niveau) | Capture |
|---|---|---|---|---|
| 1 | Trait sinueux | `« Annoter »` | Passe en **Mode Annotation** (barre d’outils double étage en haut, détail complet en section 11). | [13_mode_annotation.png](captures/13_mode_annotation.png) |
| 2 | Maillon de chaîne | `« Liens »` | **Plein écran sombre (`1024 × 768 px`)** : barre supérieure `(×)` + `« Liens »` (chevron `v`) à gauche, `(+)` [désactivé] + `« Enregistrer »` [désactivé] à droite. Deux pages côte à côte (départ à gauche, destination à droite), chacune avec son propre sélecteur de pages en points en bas. | [14_outils_liens.png](captures/14_outils_liens.png) |
| 3 | Flèche haut dans un cercle | `« Boutons »` | **Plein écran sombre 2 colonnes (`1024 × 768 px`)** : barre `(×)` + `« Boutons »` (`v`), `(+)` [désactivé], `« Enregistrer »` [désactivé]. À gauche : page courante. À droite (`« Configuration des boutons »`) : `« Action »` (`« Aucun »` `>`), champ `« Étiquette »`, `« Apparence »` (2 styles de bouton circulaire). | [15_outils_boutons.png](captures/15_outils_boutons.png) |
| 4 | Grille de 6 rectangles | `« Réorganiser »` | **Plein écran sombre (`1024 × 768 px`)** : barre `(×)` + `« Réorganiser »` ; pilule centrale `[Rotation droite | Rotation gauche | + ajouter | Annuler (désactivé) | Réinitialiser]` ; à droite `« Enregistrer »` et `« Enregistrer sous... »`. Grille de miniatures numérotées (`1`, `2`…) chacune munie en bas de 4 boutons ronds : `(×)` supprimer, `(↻)` pivoter, `(/)` barre oblique [désactivé p. 1], `(+)` dupliquer. Quitter affiche l’alerte `« Êtes-vous sûr? »` (`« Ne pas sauvegarder »` / `« Continuer »`). | [16_outils_reorganiser.png](captures/16_outils_reorganiser.png) |
| 5 | Icône de recadrage | `« Rogner »` | **Plein écran sombre (`1024 × 768 px`)** : barre `(×)` + titre/page (`« À La Croix, p. 2 de 2 »`) ; pilule centrale 5 icônes `[Grille 4 carrés | Ajuster/tourner | Recadrage auto | Ligne demi-tourne | (×) rouge annuler rognage]` ; à droite `<` (bleu), `>` (désactivé dernière page), bouton bleu `« Rogner »`. Sur le bord gauche : curseur vertical de sensibilité (icône lièvre en haut, tortue en bas). | [17_outils_rogner.png](captures/17_outils_rogner.png) |
| 6 | Carré avec flèche haut | `« Partager »` | **Feuille modale centrée (`~515 × 525 px`)** : titre `« Partager “À La Croix” »`, pilule haut gauche `[Partager | Imprimer]`, `(×)` haut droite. 3 cartes de format avec bouton `(…)` : `« PDF »` (aperçu brut), `« PDF annoté »` (aperçu avec annotations), `« 4SC »` (icône cube bleu). | [18_outils_partager.png](captures/18_outils_partager.png) |

#### Section « Ajouter des partitions »

| # | Icône (bleue) | Libellé exact | Écran ouvert (position, taille, contenu de 1er niveau) | Capture |
|---|---|---|---|---|
| 7 | Sac / boutique | `« Magasin »` | **Plein écran sombre (`1024 × 768 px`)** : bouton sac en haut à gauche, `(×)` en haut à droite ; observé en état chargement : logo `fs` bleu + `« Chargement... »`. | [19_outils_magasin.png](captures/19_outils_magasin.png) |
| 8 | Nuage | `« Services »` | Identique au bouton nuage de la barre du haut (voir section 4.2 : `« Stockage Cloud »` + `« Fournisseurs de contenu »`). | [06_panneau_services_nuage.png](captures/06_panneau_services_nuage.png) |
| 9 | Appareil photo | `« Scanner »` | **Plein écran sombre (`1024 × 768 px`)** : en haut `(×)` ; pilule centrale 4 sources `[Appareil photo (actif bleu) | Photothèque | Dossier | Document]` ; `« Enregistrer »` [désactivé]. À gauche dans la toile vide : bouton `(+)` d’ajout d’image. En bas : 2 boutons ronds (baguette magique, ajustement d’image). | [20_outils_scanner.png](captures/20_outils_scanner.png) |
| 10 | Document avec `+` | `« Modèles »` | **Feuille modale centrée (`~515 × 525 px`)** : `(×)`, `« Modèles »`, `(+)`, `« Enregistrer »` [désactivé]. Barre `« 1 page »` avec stepper `[- | +]`. Grille 2 colonnes de modèles (page blanche, portées musicales, doubles portées) avec bouton radio en bas à droite de chaque vignette. | [21_outils_modeles.png](captures/21_outils_modeles.png) |

#### Section « Plus »

| # | Icône (bleue) | Libellé exact | Écran ouvert (position, taille, contenu de 1er niveau) | Capture |
|---|---|---|---|---|
| 11 | Clavier piano | `« Piano »` | **Bandeau ancré en bas (`1024 × ~205 px`)** au-dessus duquel remonte la barre de recherche de page. Fine barre de contrôle (`34 px`) : poignée `≡`, bouton `∞` cerclé (Sustain), barre de défilement horizontale des octaves, engrenage réglages, `×` fermer. Clavier jouable (~2,5 octaves visibles). | [22_outils_piano.png](captures/22_outils_piano.png) |
| 12 | Microphone | `« Enregistrer »` | Sans permission micro : alerte centrée `« Microphone réglementé »` / `« Pour utiliser cette fonctionnalité, visitez l'appli Paramètres et autorisez Score à accéder au microphone de votre appareil. »` avec `« Annuler »` et `« Réglages »`. | [23_outils_enregistrer.png](captures/23_outils_enregistrer.png) |
| 13 | Cercle en pointillés | `« Cue »` | **Feuille modale centrée (`~515 × 525 px`)** : `…` (`« Plus »`) + `« Cue »` à gauche, `(×)` à droite. Section `« Statut »` : icône ordinateur + `« MacBook Air de [prénom] »` + menu déroulant `« Déconnecté »` (`↕`). | [24_outils_cue.png](captures/24_outils_cue.png) |
| 14 | Cercle avec ondes radio | `« Appareils »` | **Feuille modale centrée (`~515 × 640 px`)** : titre `« Appareils »`, `(×)`. Sections : `« Disponible »` (texte d’aide Bluetooth Smart), `« Favoris »`, `« Plus »` (`« Appareils bluetooth midi »` `>`, `« Manettes de jeu »` `>`, `« Télécommande watch »` `>`, `« AirPods »` `>`), bloc `« AirTurn »` `>` + texte explicatif. Pied de feuille : indicateur de chargement + `« Recherche... »` + interrupteur Bluetooth actif (`1`, bleu). | [25_outils_appareils.png](captures/25_outils_appareils.png) |
| 15 | Compteur / jauge | `« Tableau de bord »` | **Plein écran sombre 2 colonnes (`1024 × 768 px`)** : colonne gauche `« Tableau de bord »` (`« Statistiques »`, `« Objectifs »`, `« Rapports »`) ; zone droite `« Statistiques »` (engrenage, `(×)`, onglets `« Durée »`/`« Consultations »`, graphique en barres, `« Aujourd'hui »`, onglets `« Objets »`/`« Listes »`). Au 1er lancement, recouvert par l’écran de consentement `« Tableau de bord »` (`« Annuler »` / `« Continuer »`). | [26_outils_tableau_de_bord.png](captures/26_outils_tableau_de_bord.png) |
| 16 | Flèches circulaires | `« Synchronisation »` | **Feuille modale centrée (`~515 × 525 px`)** : `(×)`, titre `« Synchronisation »`. Section `« Réglages »` : interrupteur `« Synchroniser avec iCloud »` (actif `1`), ligne `« Stockage »` `>`, mention `« Dernière synchronisation : [date heure] »`. Section `« Assistance »` : interrupteur `« Activer l'historique »` (actif `1`), ligne `« Un problème ? »`. Bouton rouge `« Réinit. données de synchro. »`. | [27_outils_synchronisation.png](captures/27_outils_synchronisation.png) |
| 17 | Horloge / retour temps | `« Sauvegarde »` | **Feuille modale centrée (`~515 × 525 px`)** : titre `« Copies de sauvegarde »`, icône historique/journal en haut à gauche, `« Modifier »` et `(×)` en haut à droite. Section `« Objets »` : `« Suppressions récentes »` (`1 objet` `>`, icône corbeille bleue), `« Mise à jour récemment »` (`0 objets` `>`, icône boîte archive bleue). Section `« Copies de sauvegarde »` : `« Sauvegarde auto (précédente) »` (`6 Mo`), `« Sauvegarde auto »` (`5,9 Mo`). Bouton rond `+` centré en bas. | [28_outils_sauvegarde.png](captures/28_outils_sauvegarde.png) |
| 18 | Losange avec `?` | `« Assistance »` | **Feuille modale centrée scrollable (`~515 × 640 px`)** : `(×)`, icône d’app + `« forScore 15.2.6 »` / copyright, résumé `« Ma Bibliothèque »` (`290 partitions · 57,7 Mo`, `289 listes`, `2 copies de sauvegarde · 11,9 Mo`). Section `« Assistance »` : `« Manuel de présentation »`, `« Guide de l'utilisateur »`, `« Rubriques d'aide »`, `« Informations sur l'appareil »` `>`, `« Commentaires et assistance »` `>`. Section `« À propos de nous »` : `« Notre site web »`, `« Confidentialité »`, etc. | [29_outils_assistance.png](captures/29_outils_assistance.png) |
| 19 | Deux interrupteurs horizontaux | `« Réglages »` | **Feuille modale centrée scrollable (`~515 × 640 px`)** : bouton `(?)` aide à gauche, `« Réglages »`, `(×)` à droite. **6 sections** (voir tableau détaillé ci-dessous). | [30_outils_reglages.png](captures/30_outils_reglages.png), [30b_outils_reglages_bas.png](captures/30b_outils_reglages_bas.png) |

#### Contenu complet de premier niveau de « Réglages » (de haut en bas)
- **« Général »** (icônes bleu lavande) : `« Verrouillage automatique »` [interrupteur = activé `1`], `« Rechercher »` `>`, `« MIDI »` `>`, `« forScore Pro »`.
- **« Navigation »** (icônes rose saumon) : `« Suivant »` [interrupteur = activé `1`], `« Gestes »` `>`, `« Tourne de page et raccourcis »` `>`, `« Transitions de pages »` [`« Enrouler »` `↕`], `« Enchaînement des partitions »` [`« Listes »` `↕`], `« Avancement en mode deux pages »` [`« Plusieurs pages »` `↕`].
- **« Apparence »** (icônes pêche/orange clair) : `« Contrôles »` `>`, `« Menus »` `>`, `« Thème »` `>`.
- **« Metadonnées »** (icônes jaune pâle) : `« Classement »` `>`, `« Annotations PDF »` [`« Marche »` `>`].
- **« Annotation »** (icônes vert tendre) : `« Quitter le mode deux pages »` [interrupteur = désactivé `0`], `« Outils d'annotation »` `>`, `« Largeur variable »` [`« Min. »` `↕`].
- **« Plus »** (icônes bleu clair) : `« Accessibilité »` `>`, `« Options avancées »` `>`.

---

## 11. Mode annotation

**Captures :**
- [13_mode_annotation.png](captures/13_mode_annotation.png)
- [13b_annotation_calques.png](captures/13b_annotation_calques.png)
- [13c_annotation_tampons.png](captures/13c_annotation_tampons.png)
- [13d_annotation_formes.png](captures/13d_annotation_formes.png)

### Ouverture, disposition et fermeture
- **Ouverture** : clic sur l’icône trait sinueux (1er bouton de l’îlot droit) ou `« Outils »` → `« Annoter »` (au 1er lancement, bulle d’aide `« Outils d'annotation »` : *« Tirez ces poignées vers le haut ou le bas pour déplacer la barre d'outils. »* + bouton `« C’est bon ! »`).
- **Position & taille** : remplace la barre supérieure par une **barre d’outils claire translucide à 2 étages** (hauteur totale `~73 px`, largeur pleine fenêtre `1024 px`), déplaçable vers le haut ou le bas via les poignées `≡`.
- **Fermeture** :
  - `✓` (en haut à droite) enregistre et quitte.
  - `×` (en haut à gauche) quitte ; en cas de modification/action, ouvre l’alerte `« Êtes-vous sûr? »` avec case à cocher `« Ne plus demander »`, bouton `« Continuer »` et bouton rouge `« Ne pas sauvegarder »`.

### Étage 1 — Barre d’en-tête (de gauche à droite)
1. Poignée 3 traits gris `≡` (`« faire glisser »`).
2. Bouton `×` noir (`« Fermer »` / annuler).
3. Titre centré en gras : `« Page 1 (Couche 1) »` (page courante + calque actif).
4. Bouton `<` (`« Retour »` — page précédente), bouton `>` (`« Suivant »` — page suivante), bouton `✓` (`« sélectionné »` — enregistrer et quitter).
5. Poignée 3 traits gris `≡` (`« faire glisser »`).

### Étage 2 — Barre d’outils (de gauche à droite)

#### Groupe gauche (outils de tracé, séparé à droite par un filet vertical)
| # | Icône (décrite) | Outil | Popover / Sous-panneau au 2e clic |
|---|---|---|---|
| 1 | Symbole bémol `♭` | **Tampons** | Popover clair `« Tampons »` (`~245 × 460 px`, [13c_annotation_tampons.png](captures/13c_annotation_tampons.png)) : en-tête `…`, titre `« Tampons »` + `v`, `(×)` ; grille `5 × 8` de symboles musicaux (altérations `♭ ♯ ♮ 𝄫 𝄪`, chiffres `0–9`, nuances `ppp–sfz`, articulations, points d’orgue, coups d’archet…), pagination (8 points), curseur de taille (`40`), bouton pinceau/teinte + pastille de couleur. |
| 2 | Arc courbe (liaison) `⌒` | **Formes** | Popover clair `« Formes »` (`~205 × 505 px`, [13d_annotation_formes.png](captures/13d_annotation_formes.png)) : titre `« Formes »`, `(×)` ; liste verticale de formes (liaison haute `⌒` cochée `✓`, liaison basse `⌣`, crochets `⌈` `⌊`, crescendo `<`, decrescendo `>`, trait droit, flèche, ovale avec `…`, etc.), chacune avec sa pastille couleur à droite ; curseur d’épaisseur en bas (`22`). |
| 3–8 | 6 préréglages de stylos / surligneurs | **Préréglages de dessin** (dans l’ordre observé : trait fin rouge [actif par défaut, encadré gris avec `…`], trait fin bleu, trait fin noir, trait épais noir, trait épais blanc, point/surligneur jaune) | Un clic sélectionne ; un 2e clic sur le préréglage actif (marqué `…`) ouvre son éditeur de style. |
| 9 | `+` bleu | **Ajouter un préréglage** | Ajoute un nouveau préréglage de stylo/surligneur. |

#### Groupe droit (outils d’édition et calques, icônes bleues)
| # | Icône (décrite) | Libellé / Rôle | Détails |
|---|---|---|---|
| 1 | Règle graduée | Règle | Affiche/masque une règle droite sur la partition. |
| 2 | Cercle en pointillés | Sélection / Lasso (`« sélection circulaire »`) | Entoure et déplace/copie une zone d’annotations. |
| 3 | `A` + curseur texte `I` | Annotation texte (`« insérer du texte »`) | Ajoute ou édite un bloc de texte sur la page. |
| 4 | Gomme inclinée | `« Gomme »` | Efface les traits d’annotation. |
| 5 | Corbeille | Tout effacer (`« corbeille »`) | Efface les annotations du calque actif. |
| 6 | Flèche courbe gauche | Annuler | Annule la dernière action. |
| 7 | Flèche courbe droite | Rétablir | Rétablit l’action annulée. |
| 8 | Pile de feuillets | **Couches / Calques** (`13b_annotation_calques.png`) | Popover sombre (`~300 × 640 px`) : titre `« Couches »`, bouton `« Modifier »` [désactivé si 1 seul calque]. Deux sections : `« Calques de partition »` (`+`) et `« Calques de page »` (vignette damier encadrée de bleu, champ nom `« Couche 1 »`, 3 icônes bleues à droite : œil `« afficher »`, copie/duplication [désactivé], ajout/fusion ; bouton `+` en dessous). |

---

## 12. Différences visibles au redimensionnement de la fenêtre

**Captures :**
- [31_responsive_ipad_portrait.png](captures/31_responsive_ipad_portrait.png)
- [31b_responsive_ipad_partitions.png](captures/31b_responsive_ipad_partitions.png)
- [32_responsive_taille_minimale.png](captures/32_responsive_taille_minimale.png)
- [32b_responsive_min_partitions.png](captures/32b_responsive_min_partitions.png)

| Largeur testée | Barre du haut | Comportement des panneaux gauches (`Partitions` / `Signets` / `Listes`) | Affichage de la partition |
|---|---|---|---|
| **Desktop / iPad paysage (`1024 × 768 px`)** | 4 icônes à gauche (`Partitions`, `Signets`, `Listes`, `Services`), îlot central `~400 px`, 4 icônes à droite (`Annoter`, `Rechercher`, `Métronome/Hauteur/Tuner`, `Outils`). | **Barre latérale épinglée (`Split View`, `323 px`)** qui réduit la zone de lecture à `700 px`. Dès qu’elle est ouverte, les 2 outils personnalisables (`Services` et `Annoter`) **disparaissent** des îlots gauche/droite (3 + 3 icônes). | Mode largeur de page actif par défaut (défilement vertical). |
| **iPad portrait (`768 × 860 px`)** (`31`, `31b`) | Toujours **4 icônes à gauche + 4 icônes à droite** ; l’îlot central rétrécit (`~383 px`) et les 3 pilules se rapprochent. | **Changement de comportement** : le panneau (`323 px`) passe en **tiroir superposé (`overlay`)** qui recouvre la gauche de la partition et de la barre du haut sur fond assombri (ne pousse plus la partition). | La partition reste ajustée en largeur avec barre de défilement vertical. |
| **Largeur minimale Mac (`592 × 844 px`)** *(tentative `390 × 844` bloquée par macOS à `592 px`)* (`32`, `32b`) | Les 2 boutons personnalisables (`Services` à gauche et `Annoter` à droite) **disparaissent automatiquement** même sans panneau ouvert → **3 icônes à gauche + 3 icônes à droite**, îlot central resserré à `~296 px`. | Tiroir superposé (`overlay`, `323 px`) recouvrant plus de la moitié de la fenêtre. | La page portrait complète tient désormais en entier sans défilement vertical. |

---

## 13. Non vu

Éléments non observés ou impossibles à ouvrir dans les conditions de ce relevé sur macOS :
- **Mise en page iPhone (< 592 px de large)** : la fenêtre macOS Catalyst impose une largeur minimale de `592 px`, empêchant d’observer la mise en page compacte iPhone (~390 px).
- **Barre d’enregistrement audio active (`« Outils »` → `« Enregistrer »`)** et **accordeur en écoute micro active (`« Tuner »`)** : l’accès microphone n’étant pas autorisé pour forScore sur ce Mac, seuls les écrans d’alerte et l’état inactif ont été observés.
- **Contenu du menu du bouton filtre (3 lignes décroissantes) dans `« Rechercher »`** : ni le clic ni `AXPress` n’ont déployé son menu en session.
- **Contenu chargé de `« Magasin »`** : la vue est restée sur son écran de chargement (`« Chargement... »`) lors de la capture.
- **Sous-écrans de niveau 2 de `« Réglages »`** (conformément à la consigne de 1er niveau uniquement pour `« Outils »`) et sous-vues de `« Tableau de bord »` après acceptation du consentement (refusé pour ne pas activer la collecte).
- **États matériels externes** : sortie active sur un `« Moniteur externe »` physique branché, appareil `« Cue »` connecté en mode Meneur/Suiveur, pédale Bluetooth/AirTurn ou périphérique MIDI connecté.
- **États contextuels non présents sur la partition test** : barre d’onglets (`« Afficher la barre d'onglets »`) avec plusieurs onglets ouverts, bandeau `« Suivant »` (`Up Next`) en lecture de setlist, barre de lecture audio d’une piste liée, mode `« Présentation en grille »` dans `« Partitions »` / `« Listes »`, et vue détaillée des `« Filtres »` personnalisés.

---

## 14. Complément de Timothée (06/12/2026)

- Il a envoyé ensuite les captures des écrans de l'Outils un à un, déjà décrits au § 10 et au § 11 : annotation (calques,
  tampons, formes), Liens, Boutons, Réorganiser, Rogner, Partager, Magasin, Scanner, Modèles, Piano, Enregistrer (alerte
  micro), Cue, Appareils, Tableau de bord, Synchronisation, Sauvegarde, Assistance, Réglages ; puis la fenêtre étroite
  (panneau Partitions en tiroir par-dessus la partition, bouton Annoter puis nuage qui disparaissent de la barre).
- À noter sur ces captures : l'index alphabétique du panneau Partitions mêle lettres latines et caractères chinois
  (premiers caractères des titres), ce qui convient à notre bibliothèque bilingue.
- Ses mots : « après la version que tu as actuellement c'est la version sur mac, pour ipad et iphone c'est très
  similaire juste la taille du responsive qui change ». Le relevé vaut donc pour les trois appareils ; seule la
  largeur change la disposition (§ 12).


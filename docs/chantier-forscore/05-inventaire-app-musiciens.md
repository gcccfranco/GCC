# Inventaire : les fonctions d'un pupitre face au mode louange (06/12/2026)

**Statut : inventaire demandé par Timothée le 06/12/2026 (« oui fais ça »), pendant un brainstorm. Rien n'est décidé
à coder, aucune spec, aucun go.** Suite des pièces `01` à `04` de ce dossier (26/10/2026) : celles-ci décrivaient le
mode louange d'avant les lots L0 à L7, AO et MP ; ce document redit où on en est après eux.

- **Branche du chantier** : `sous-domaines` (Timothée, 06/12/2026 : « crée une nouvelle branche pour ce qu'on est
  en train de faire et appelle-la sous domaines »). Les sessions de ce chantier y restent et n'y basculent pas
  vers `claude/corrections-design`.
- **Base** : `main` au commit `679f3bb` (23/11/2026).
- **Liste des fonctions** : le document envoyé par Timothée le 06/12 (architecture et fonctions de forScore). Il
  n'est pas versionné ici (dépôt public) ; les fonctions sont redites en mots courants.
- **Méthode** : deux recherches par mots-clés (agents `chercheur`), puis relecture à la source des points qui
  comptent. **✔** = relu par la session principale ; sans marque = trouvé par mots-clés, à confirmer avant une spec.
- **Priorité** : *proposée*, à confirmer par Timothée. P0 = sans ça l'app Musiciens ne tient pas ; P1 = utile, tôt ;
  P2 = plus tard ; « — » = pas pour nous, ou déjà couvert autrement.

## 1. D'où vient la demande (brainstorm du 06/12/2026)

Mots de Timothée : alléger le site « en le séparant en plusieurs sous-domaines » ; trois buts, « la vitesse
ressentie, la maîtrise des données, et séparer les publics » ; « le mode louange on va le faire dans une application
à part avec l'onglet musicien » ; « un truc comme forScore […] adapté à notre utilisation pour qu'il y ait un meilleur
rendu que ce soit sur téléphone, tablette ou ordinateur » ; « il faut aussi qu'on puisse annoter et que les
annotations restent sur la partition du chant, et quand on l'ouvre dans une setlist ça apparaît ».

Ce qui se dessine, sans décision :

| Porte | Pour qui | Dedans |
| --- | --- | --- |
| App principale | tous les comptes | chants, setlists (créer, ouvrir), évènements, planning ; sans mode louange |
| App Musiciens (sous-domaine) | les musiciens | pupitre de scène : chants et setlists en lecture, mode louange, outils |
| Back-office (sous-domaine) | ceux qui y ont accès | le back-office |

Un seul code et un seul serveur, l'adresse choisit la porte. Hébergement visé : mini-PC à l'église derrière
Cloudflare, la base à côté plus tard. Ordre proposé : adresse de test sur le mini-PC, puis les portes (planche et
spec), puis les données zone par zone, puis la bascule du site en ligne.

## 2. Ce qui est déjà décidé (à ne pas rouvrir sans le dire)

- **26 et 27/10/2026** : mode louange « façon forScore », lots L0 à L7 (`docs/spec-mode-louange-forscore.md`) ;
  c'est le mode unique depuis le 27/10.
- **08/11/2026**, lot AO (`docs/spec-mode-louange-forscore-2.md`, § Hors périmètre) : restent **hors périmètre** le
  sépia, les réglages synchronisés entre appareils (« après la migration de la base »), le suivi du meneur (Cue), le
  pédalier, le son, la bibliothèque de partitions, les liens et boutons sur la page, le recadrage, le PDF.
- **11 au 13/11/2026**, lot MP (`docs/spec-ma-partition.md`) : « Ma partition », un document par personne et par
  chant, traits accrochés au texte.
- **13/11/2026** : l'aperçu de la page suivante est retiré à la demande de Timothée (`PerformanceMode.tsx:378`).

La demande du 06/12 rouvre plusieurs points du hors-périmètre (bibliothèque dans le pupitre, suivi du meneur,
sépia) : à trancher un par un (§ 6).

## 3. Inventaire

### 3.1 Bibliothèque des chants

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Vue liste et vue grille | partiel | `src/app/songs/SongListClient.tsx:37` | Liste avec index A-Z ; grille seulement sur l'accueil (`ChoisisUnChant.tsx:153`) | P2 |
| Tri alphabétique intelligent | partiel | `SongListClient.tsx:133-147` | Sans accents ni ponctuation, pinyin pour le chinois ; les articles (le, la, les) ne sont pas ignorés | P2 |
| Recherche | partiel | `src/lib/setlist/bibliotheque.ts:41-47` | Titre, pinyin, artiste ; ni paroles ni thèmes | **P1** (on retrouve un chant par ses mots) |
| Filtres combinables | partiel | `SongListClient.tsx:43-44, 160-164` | Langue et thème ; pas de tonalité ; le tempo seulement dans la bibliothèque de l'éditeur de setlist | P2 |
| Métadonnées visibles dans la liste | partiel | `SongListClient.tsx:412-415` | Tonalité seule ; ni tempo ni mesure | P2 |
| Récents, favoris | partiel | `SongListClient.tsx:45, 174` | Récents par appareil (`localStorage`) ; aucun favori | P2 |
| Thèmes par chant | oui | `SongListClient.tsx:164` | `{themes}` dans les `.cho`, sert de filtre | fait |
| Tempo, mesure, durée, référence du chant | partiel | `src/lib/chordpro/parser.ts:371-377` | Tempo (233 fichiers) et mesure (191) lus ; pas de durée ; CCLI dans un seul fichier, non lu | P2 |
| Bibliothèque ouverte depuis le lecteur | oui | `src/components/performance/ContenusMenus.tsx:158-185` | Menu « Mes setlists · Tous les chants » dans le mode louange (`docs/spec-louange-tous-les-chants.md`) | fait |

### 3.2 Setlists

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Dossiers, setlists passées | partiel | `src/app/setlists/page.tsx:495, 532` | Archives et catégories (Noël, Pâques) ; pas de dossiers | P2 |
| Ordre par glisser-déposer | oui | `src/components/setlists/SetlistForm.tsx:501` | dnd-kit | fait |
| Le même chant deux fois | oui ✔ | `docs/spec-ma-partition.md:221-228` | Chaque passage a son identifiant ; les dessins se montrent à chaque passage | fait |
| Entrées qui ne sont pas des chants | partiel | `src/lib/setlist/formItems.ts:61` | Un type « transition » à texte libre ; pas de prière, prédication, annonces | P1 (petit : le type existe) |
| Tonalité propre à la setlist, capo | oui | `src/lib/setlist/buildSetlistItems.ts:39` | `keyOverride` par chant ; capo par appareil dans le mode louange (`perf-capos`) | fait |
| Tempo propre à la setlist, note du meneur | partiel | `src/app/setlists/[id]/_components/ListView.tsx:352` | Notes par chant et par section ; pas de tempo propre à la setlist | P2 |
| Durée totale | non | — | Le chant ne porte pas de durée | P2 |
| Export et partage | partiel | `src/app/setlists/[id]/SetlistDetailClient.tsx:1103, 1824` | PDF, copie des paroles, partage par lien, export FreeShow ; « PDF fusionné » non vérifié | — |
| Droits (créer, modifier, voir) | oui | `src/lib/access.ts:750, 809` ; `firestore.rules:553` | Tout le monde crée et ouvre ; filtrage de lecture côté client (choix assumé) | fait |
| Projection | partiel | `src/app/setlists/[id]/_components/ExportFreeShow.tsx` | Export FreeShow et lien de présentation ; pas de projection propre | — (FreeShow le fait) |

### 3.3 Hors-ligne

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Mise en cache automatique d'une setlist ouverte | oui | `src/lib/setlist/gardeServices.ts:14-50` ; `public/sw.js:225` | Chants et scans 简谱 gardés par le service worker (plafond de 200 entrées) | fait |
| État « prête hors-ligne » | oui | `src/app/setlists/page.tsx:274-278` | Indicateur pour la prochaine setlist ; pas de bouton « préparer » | P1 (le rendre visible dans le pupitre) |
| Lecture sans réseau | oui | `src/lib/setlist/copieHorsLigne.ts:149` | Copie locale de 14 jours, lecture seule, scans absents signalés | fait |
| Bibliothèque entière hors-ligne | non | `public/sw.js:61` | Seuls l'index et les pages déjà ouvertes sont en cache | **P1** (un pupitre a tout le répertoire sous la main) |

### 3.4 Lecteur de scène

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Plein écran, barres à la demande | oui | `src/components/performance/ContenusMenus.tsx:318-331` | Lot L1 ; le toucher au centre n'a pas été relu ligne à ligne | fait |
| Zones de toucher et balayage | oui ✔ | `src/lib/performance/gestes.ts:4-23` | Zones 30 / 40 / 30 sur tablette, tiers ailleurs ; balayage ≥ 40 px | fait |
| Clavier et pédales | partiel | `src/components/performance/PerformanceMode.tsx:1732-1773` | Flèches, Page↑↓, Espace (ce qu'envoie une pédale Bluetooth) ; touches non réglables ; jamais essayé avec une vraie pédale | **P1** (essai réel), réglage P2 |
| Modes d'affichage | partiel | `src/lib/performance/columns.ts:43-48` | Une page, deux colonnes dès 960 px ; pas de défilement continu ni automatique | P2 |
| Demi-page | oui | `src/components/performance/DemiPage.tsx:18` | Avec filet réglable | fait |
| Pagination par écran, taille du texte | oui | `PerformanceMode.tsx:636, 1099` ; `src/lib/fontScalePref.ts` | Recalculée pour chaque écran | fait |
| 简谱 en image | partiel | `src/components/performance/PageScan.tsx:17` ; `src/lib/performance/tranchesScan.ts` | Découpe par système ; pas de rognage ni de zoom de l'image | P2 |
| Enchaînement des chants | oui | `PerformanceMode.tsx:1224, 1657` | Les pages se suivent sur toute la setlist | fait |
| « Ensuite : titre » en fin de chant | oui ✔ | `src/components/performance/PageScan.tsx:159` ; `src/locales/fr.json:756` | Pastille « Ensuite », touchable ; l'aperçu de page a été retiré le 13/11 | fait |
| Thèmes | partiel | `src/components/performance/hooks/useThemeScene.ts:5` | Clair et sombre ; ni sépia ni atténuation de la page | P2 (hors périmètre du 08/11) |
| Anti-veille | oui | `src/components/performance/hooks/useWakeLock.ts` | Redemandée au retour sur l'app | fait |
| Transitions de page | non | — | Tourne instantanée ; « réduire les animations » est respecté ailleurs (`globals.css:377`) ✔ | — |
| Navigation rapide | oui ✔ | `src/components/performance/CurseurPage.tsx:6-17` ; `PerformanceMode.tsx:1223` | Curseur avec un repère par chant, sommaire | fait |
| Transposition, capo, chiffres ou lettres | oui | `PerformanceMode.tsx:1984-1992` ; `src/lib/notationAccords.ts` | En direct dans le mode | fait |
| Plusieurs chants en onglets | non | — | Un chant à la fois | — |
| Dispositions par appareil | oui | `columns.ts:43` ; `gestes.ts:6, 12` | Seuils : tablette = petit côté ≥ 600 px, deux colonnes ≥ 960 px | fait |

### 3.5 Annotations (✔ relu par la session principale)

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| **Annotations gardées sur la partition du chant** | oui ✔ | `docs/spec-ma-partition.md:69-87` ; `src/lib/firebase/partitions.ts` | Un document par personne et par chant (`partitions/{uid}__{songSlug}`) | fait |
| **Elles apparaissent quand le chant est dans une setlist** | oui ✔ | `docs/spec-ma-partition.md:104-109` | Menu « Je lis : ma partition » sur la page du chant, la page de setlist et le mode louange ; depuis le lot BC (BC-6, 18/12/2026), « Version lue » dans GCC Louange seulement, le site lit la version du culte | fait |
| Elles suivent la mise en page de chaque écran | oui ✔ | `src/lib/annotations/ancres.ts:1-3` | Traits accrochés à la ligne : en em pour le texte, en fraction de largeur pour un scan | fait |
| Stylo, surligneur | oui ✔ | `src/lib/annotations/strokes.ts:13` | | fait |
| Texte | oui ✔ | `src/types/partition.ts:24` | | fait |
| Symboles | oui ✔ | `src/lib/annotations/tampons.ts:19-99` | Nuances (p, mf, f, ff), ×2, seul, tutti, soufflets, respiration, point d'orgue, flèche, cercle, trait | fait |
| Annuler, rétablir | oui | `src/lib/annotations/historique.ts` | Non relu | fait |
| Partage à des personnes choisies | oui ✔ | `docs/spec-ma-partition.md:83-84` | `sharedWith` ; les traits ne partent que si on le demande | fait |
| Couche commune à toute l'équipe | partiel | `docs/spec-ma-partition.md:96-97` | « Pour tout le culte » porte les accords et les paroles, pas les dessins ; le partage se fait personne par personne | P1 ou P2, à trancher |
| Calques à afficher ou masquer | non | — | | P2 |
| Liens de saut (vers le refrain) | non | — | Hors périmètre du 08/11 ; le sommaire et la structure du chant en tiennent lieu | P2 |
| Notes d'alerte | partiel | `src/lib/setlist/buildSetlistItems.ts:30-31` | Notes par section et par chant, affichées ; pas d'alerte à l'arrivée sur une page | P2 |
| Drapeaux sur une page | non | — | | — |

À savoir :
- Les **anciennes annotations**, rangées par setlist (`annotations/{uid}__{setlistId}__{pageKey}`,
  `src/lib/firebase/annotations.ts`), sont encore lues ; leur retrait est noté dans la spec (MP-6).
- Limite connue : le comportement des traits quand une ligne est ajoutée ou retirée dans ma partition (noté en MP-5).
- Les règles de `partitions` sont dans le dépôt (`firestore.rules:736`) ; **leur publication dans la console
  Firebase est à confirmer par Timothée**. Non publiées, l'enregistrement échoue.

La demande du 06/12 sur les annotations est donc **déjà construite**. Si l'app installée ne se comporte pas ainsi,
c'est un bogue à décrire (ou les règles non publiées, ou une ancienne version gardée par le cache).

### 3.6 Outils des musiciens

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Métronome | partiel | `src/lib/performance/sonMetronome.ts` ; `src/components/performance/BandeTemps.tsx` ; `hooks/useTaper.ts` | Sonore, visuel, tempo tapé ; le tempo du chant s'affiche (`PerformanceMode.tsx:154`) mais le départ est à 72 (`src/lib/performance/tempo.ts:8`) : à vérifier | P1 (partir du tempo du chant) |
| Accordeur, diapason | non | — | Un diapason (note de départ) était cité le 26/10 | P2 |
| Audio lié au chant | non | `src/app/songs/[slug]/SongDetailClient.tsx:661` | YouTube sur la page du chant seulement ; ni boucle ni vitesse | P2 |
| Enregistreur | non | — | | — |

### 3.7 Équipe, réglages, avancé

| Fonction | État | Preuve | Ce qui existe, ce qui manque | Priorité |
| --- | --- | --- | --- | --- |
| Suivi du meneur en temps réel | non ✔ | aucun `WebSocket` ni `EventSource` dans `src/` | Demande un serveur qui garde une connexion : impossible avec Firestore en REST seul, naturel avec le serveur de l'église | **P1**, après le serveur ; hors périmètre du 08/11 |
| Réglages gardés sur le compte | partiel | `PerformanceMode.tsx:507, 767, 844` ; `src/lib/notationAccords.ts:2` | Tous sur l'appareil (`localStorage`) : taille, capos, colonnes, paroles masquées, notation | **P0** pour un sous-domaine (§ 5) |
| Écran externe | non | — | | — (FreeShow) |
| MIDI | non | — | | — |
| Statistiques | partiel | `src/lib/usageCles.ts:29` ; `src/lib/stats/chantsJoues.ts` | Compteurs d'usage ; pas de statistiques de pratique | — |

## 4. Ce que ça dit

- **Le pupitre existe déjà.** Sur les 61 fonctions relevées : 27 présentes, 21 partielles, 13 absentes. Presque tout
  l'indispensable d'un lecteur de scène est là : plein écran, zones, demi-page, pagination par écran, « Ensuite »,
  anti-veille, hors-ligne, annotations par chant.
- **L'app Musiciens est donc d'abord un emballage** : une adresse, une entrée, ce qu'on y met et ce qu'on en retire.
  Ce n'est pas une réécriture du mode louange.
- **Les vrais manques**, par valeur : le suivi du meneur ; la bibliothèque entière hors-ligne ; la recherche par
  paroles ; un essai avec une vraie pédale ; les réglages sur le compte ; le métronome qui part du tempo du chant ;
  une couche de dessins commune à l'équipe ; le sépia.
- **« Un meilleur rendu sur téléphone, tablette, ordinateur »** n'est pas dans cette liste : c'est une affaire de
  mise en page et de bogues, pas de fonctions. Il faut des cas concrets (appareil, chant, ce qui cloche) avant d'en
  faire un lot.

## 5. Ce qu'un sous-domaine change

Pour le navigateur, une adresse nouvelle est un site neuf. À traiter dans la spec, quelle que soit la piste :

| Ce qui est gardé par adresse | Conséquence dans l'app Musiciens | Preuve |
| --- | --- | --- |
| La connexion | Une connexion de plus, sauf session commune (possible quand le serveur est le nôtre) | Firebase Auth garde la session par adresse |
| La copie hors-ligne des setlists et le cache | À refaire dans l'app où l'on joue ; rien ne vient de l'app principale | `copieHorsLigne.ts`, `public/sw.js` |
| Les réglages du mode louange | Remis à zéro : taille, capos, colonnes, notation | `localStorage`, § 3.7 |
| Les chants récents | Remis à zéro | `localStorage` |
| L'abonnement aux notifications | Un abonnement par app installée : choisir laquelle le porte | service worker par adresse |
| Les annotations, les setlists, les partitions | **Suivent**, elles sont dans la base | Firestore |

Sur iPhone, un lien d'une app installée vers une autre adresse s'ouvre en général dans Safari, pas dans l'autre app
installée : l'app Musiciens doit ouvrir elle-même chants et setlists.

## 6. Questions pour Timothée

1. ~~L'app Musiciens ouvre-t-elle aussi les chants et les setlists (un musicien n'installe qu'elle), ou seulement le
   mode louange ?~~ **Répondu le 06/12 (§ 7) : chants et setlists, création comprise.**
2. Quels points du hors-périmètre du 08/11 rouvres-tu : suivi du meneur, sépia, pédales, liens de saut ?
3. Les règles de `partitions` sont-elles publiées dans la console Firebase ?
4. Des cas concrets pour « un meilleur rendu » et pour les bogues de l'app installée : appareil, chant, ce qui cloche.
5. Deux branches du dépôt portent déjà une migration de la base et une mise en conteneurs (`database_migration`,
   `feature/ui-apple-design-containter`) : ce chantier doit s'accorder avec elles avant toute spec d'hébergement.

## 7. Réponses de Timothée (06/12/2026)

- **Ce que contient l'app Musiciens.** Ses mots : « ils peuvent avoir l'onglet bibliothèque qui est remplacé par
  chant et un autre onglet juste à côté pour les setlists, ce qui serait bien c'est que les musiciens puissent aussi
  créer des setlists depuis leur application si besoin et que ça se mette à jour l'application principale et
  inversement ». Donc : un onglet **Chants**, un onglet **Setlists** à côté (créer et modifier compris), le mode
  louange, et l'espace Musiciens d'aujourd'hui (Accords, Harmonie, Théorie musicale, RD-2000 :
  `docs/spec-espace-musiciens.md`).
- **La mise à jour dans les deux sens ne demande rien de plus** : les deux apps lisent et écrivent la même base. Une
  setlist créée dans l'une est dans l'autre à son prochain chargement. Il n'y a pas de copie à synchroniser, tant
  que les deux portes sortent du même code.
- **Planning, « mes services », évènements** : « il va chercher dans l'app principale ». L'app Musiciens ne les
  porte pas ; un musicien a donc deux apps, l'une pour jouer, l'autre pour s'organiser. Proposition qui en découle
  (à confirmer) : les notifications restent portées par l'app principale, où vivent le planning et les rappels.
- **Reste à trancher sur planche** (la demande change l'organisation des écrans, CLAUDE.md § Design) : la barre de
  l'app Musiciens sur les quatre dispositions (Chants · Setlists · Musiciens) ; où l'on entre dans le mode louange ;
  le passage vers l'app principale et le retour ; ce que l'app principale perd (mode louange, espace Musiciens) et
  ce qu'elle montre à la place sur une setlist.
- **Go pour la planche** (Timothée, 06/12/2026 : « go », en réponse à « Go pour la planche, dans une nouvelle
  conversation ? »). Elle se fait dans une session neuve, sur `sous-domaines`, par le workflow `/planche` ; cette
  session écrit ici le lien de l'artefact et les questions posées. Ni spec ni code : ils attendent leur go.
- **Planche publiée** (06/12/2026, session « planche app Musiciens ») : https://claude.ai/artifact/To8K2AinguQ8N8c2fxcwkf
  (fichier `docs/planches/planche-app-musiciens.html`). Trois pistes : **Coulisses** (recommandée : app sombre
  d'office, rond « Jouer » à la couleur du culte, pastille « GCC ↗ » pour sortir), Le classeur (intercalaires par
  setlist), Ce dimanche (le prochain culte d'abord). Une reprise après critique (titres coupés, contraste du rond
  « Jouer », onglet actif). Questions posées à Timothée : piste ; qui entre (équipe de louange entière, l'onglet
  Musiciens aux seuls musiciens ?) ; nom et icône (« GCC Musiciens » / « GCC 乐手 », ou « GCC Louange » si les
  choristes entrent) ; notifications portées par l'app principale ; « Jouer » sur un chant seul (lève la décision
  du 20/09 dans l'app Musiciens) ; sortie vers « Mes services » ; aucun lien « Jouer » dans l'app principale, une
  ligne d'installation dans Moi ; sombre d'office réglable ; non-musicien admis sans l'onglet Musiciens ;
  « Évènements » ou « Église » dans le groupe « Dans GCC ». Ni spec ni code : ils attendent leur go.
- **Réponse de Timothée à la planche** (06/12/2026, captures de forScore sur Mac à l'appui) : « nan je veux qu'il y
  ait la même présentation que forscore exactement la même. La fenetre partition il faut que ce soit la fenêtre des
  chants, les listes il faut que ce soit la fenêtre des setlists. Quand on appuie sur le bouton à coté de la barre
  centrale ça fasse le truc avec le mode d'affichage et tout. Et l'écran outil c'est l'écran avec tout ce dont les
  musiciens ont besoin. » Les trois pistes de la planche (barre d'onglets en bas) sont donc **écartées** : l'app
  Musiciens s'ouvre sur le lecteur plein écran, avec la barre du haut de forScore en trois îlots (à gauche Chants,
  Signets, Setlists ; au centre le titre, le bouton des options d'affichage et le menu du morceau ; à droite
  Recherche, Métronome/Diapason/Accordeur, Outils = l'espace Musiciens). La barre était décrite dans
  `01-releve-forscore.md` § 1 « Commandes, barre du haut », mais ni la consigne de la planche ni l'inventaire ne
  disaient de la reprendre. Prochaine étape : un relevé détaillé de l'interface (demandé à Antigravity par
  Timothée), puis la planche refaite sur ce modèle, sous le même go.
- **Planche refaite sur le modèle forScore** (06/12/2026, même session) : https://claude.ai/artifact/QjvhC1MHf37x6GVkxy78Kt
  (fichier `docs/planches/planche-app-musiciens-forscore.html`, d'après le relevé `06-releve-interface-forscore.md`).
  Une seule piste, « Pupitre de scène » : lecteur plein écran ; barre du haut en trois îlots (Chants · Sections ·
  Setlists ; options d'affichage, titre, menu du chant ; Annoter · Rechercher · Métronome/Diapason · Outils) ;
  panneaux de 323 px épinglés en paysage, en tiroir en portrait et au téléphone ; Outils = espace Musiciens et sortie
  vers l'app principale. Chrome noir et blanc, panneaux sombres, aucune couleur d'accent (le bleu reste l'accord).
  Deux variantes de détail : panneaux clairs, ou sombre d'office. Vingt questions sont posées dans la planche ; les
  principales l'ont été à Timothée : panneaux sombres ou clairs, thème par défaut, Signets devenus « Sections »,
  dossiers automatiques des setlists, onglets du popover, chant seul jouable, écran d'ouverture, non-musiciens admis.
- **Réponses de Timothée à la planche forScore** (06/12/2026) : « Sur le mode louange actuel, il y a des propositions
  de personnalisations même pour le style de partition et tout. Non les non musiciens n'ont pas accès au mode louange
  tout court donc à cette application. Sinon le reste je suis d'accord. » Donc : (1) les **Options d'affichage**
  reprennent **toutes** les personnalisations du mode louange actuel (menu Affichage, style de la partition, thème,
  colonnes, accords, paroles, pinyin, 简谱, capo, annotations…), y compris, ajout du même jour (« Mais aussi des couleurs
  d'accords et des couleurs de boutons différents »), le choix de la couleur des accords et de la couleur des
  boutons, à inventorier dans `src/components/performance/`
  pour la spec, pas seulement la liste de la planche ; (2) **les non-musiciens n'ont pas accès à l'app Musiciens**,
  comme ils n'ont pas accès au mode louange (la question 20 de la planche est tranchée dans ce sens) ; (3) toutes les
  autres propositions de la planche sont **validées** : panneaux sombres, thème clair par défaut avec Sombre et
  Sépia, aucune couleur d'accent, Signets → Sections, dossiers automatiques des setlists, Métronome et Diapason
  (accordeur plus tard), chant seul jouable, ouverture sur le dernier chant. Prochaine étape : la spec, sur un go.
- **Go pour la spec et retrait du mode louange du site principal** (Timothée, 06/12/2026 : « Du coup le mode louange il
  faut le retirer du site principal, go pour la spec »). Spec écrite : `docs/spec-app-musiciens.md` (neuf tranches, T9
  = retrait, qui ne part sur `main` qu'avec le sous-domaine branché). Le code attend un go.

## 8. État du brainstorm au 06/12/2026 (pour la session qui reprend)

Tout ce qui suit est une discussion : rien n'est décidé à coder.

### Hébergement et sous-domaines
- **Donné par Timothée** : un nom de domaine acheté, Cloudflare devant, hébergement sur un mini-PC à l'église, tenu
  par une personne, entretenu par Tailscale et un pont SSH ; la base sur le mini-PC à terme.
- **Avis rendu** : découper en sous-domaines n'allège pas le site en soi (Next ne charge déjà que la page ouverte) ;
  une porte cache des écrans, pas des données. La base sur le mini-PC est le plus gros morceau (`src/lib/firebase/` :
  27 fichiers, ≈ 3 400 lignes, 185 fichiers s'en servent ; 881 lignes de rules) : zone par zone, le back-office
  d'abord, la connexion Firebase gardée au début.
- **Ordre proposé** : une adresse de test sur le mini-PC (version construite de la branche), puis les portes, puis
  les données, puis la bascule du site en ligne.
- **Branches d'autres personnes, à accorder avant toute spec d'hébergement** : `feature/ui-apple-design-containter`
  (Docker et Traefik, dernier commit le 06/12), `database_migration` (03/12), `infra/containerisation-app` (31/10).
- **Vitesse** : les corrections P1 à P3 de `docs/audit-performance-2026-11-21.md` sont en ligne. Restent : afficher
  d'abord la dernière version connue, les lectures répétées des tâches, le socle commun de 620 Ko, la police pinyin,
  les colonnes au-delà de 1 400 px.

### Safari et app installée
- **Donné par Timothée** : des bogues « sur l'application installée », iPhone, iPad, Mac, « Android aussi ». Le point
  commun est donc l'app installée, pas Safari seul. **Aucun cas concret reçu** : c'est la première chose à obtenir.
- **Angle mort des tests** : la suite tourne sur `localhost`, où le service worker ne met rien en cache
  (`public/sw.js:43`) ; cache, mise à jour après une mise en ligne et retour de veille ne sont presque pas testés.
- **Mac de Timothée** : Xcode installé le 06/12/2026, simulateurs iOS 27.2 (iPhone 17, 17e, Air, 18 Pro, iPad (A16),
  iPad Air, iPad Pro, iPad mini). Seule cette version d'iOS est installée.
- **Pistes** : une fumée WebKit (deux projets, une quinzaine de specs), de préférence sur macOS ; de vrais appareils
  sur l'adresse de test ; `agent-browser` (Vercel Labs) à essayer pour piloter le Safari mobile du simulateur (README
  lu : Chrome par défaut, Safari de bureau non mentionné, simulateur iOS mentionné, prérequis non lus). Tout cela
  demande une session ouverte sur le Mac : une session cloud ne voit ni Safari ni le simulateur.
- Ajouter WebKit change la consigne du 14/09/2026 (« tous sous Chromium ») : à écrire dans `CLAUDE.md` une fois tranché.

### Branches du dépôt
- 21 branches sont entièrement contenues dans `main` (revérifié le 06/12, aucune demande de fusion ouverte).
  Timothée a accordé leur suppression (« oui tu peux les supprimer ») ; GitHub l'a refusée à la session cloud
  (403) : c'est à lui de la faire. **`paul` ne se supprime jamais.**
- La planche de l'app Musiciens est lancée dans la session « Planche · App Musiciens (sous-domaines) ».

### Cas concrets reçus de Timothée (06/12/2026)
1. **La barre d'onglets flotte au milieu de l'écran.** Photo du 29/11/2026, 16 h 42 : iPad tenu debout, app
   installée, page d'une setlist (vue Partitions). La barre Chants · Setlists · Planning · Église · Moi est posée
   sur le Couplet 3, vers 40 % de la hauteur, au lieu du bas. En haut, le texte semble aussi passer sous l'heure (à
   confirmer). Piste : c'est un comportement connu de WebKit en app installée, la couche `fixed` reste décalée de la
   hauteur du clavier après sa fermeture. Le code a déjà une parade, mais seulement à la fermeture d'une feuille
   (`src/hooks/useStandaloneScrollLock.ts:29-31`) ; un autre chemin (clavier ouvert hors d'une feuille, rotation)
   n'est pas couvert. **Non reproduit, cause non vérifiée.** Chromium ne le montre pas ; le simulateur iOS devrait.
2. **Chants fusionnés : pas de notes sous les sections.** Ses mots : « quand on fusionne 2 chants dans une setlist,
   normalement pour un chant on peut mettre des notes sous chaque section. Quand le chant est fusionné, on ne peut
   pas le faire ». Le type `fusion` est dans `src/lib/setlist/buildSetlistItems.ts:81-93` ; pourquoi les notes de
   section n'y sont pas offertes n'a pas été lu (manque de construction ou bogue : à vérifier).
D'autres images sont annoncées.
3. **Mode louange : une bande floue tout en haut.** Ses mots (06/12, sans image) : « quand on est dans le mode
   louange, il y a une fine, très, très fine barre tout en haut qui est floue et qui cache en fait une partie des
   paroles ». Appareil non précisé. Rien de lu dans le code pour ce cas.

Précisions de Timothée (06/12) : le cas 1 lui a été envoyé par quelqu'un d'autre, il ne sait pas ce qui a été fait
juste avant (« normalement, non » pour le clavier et la rotation) ; consigne : « Vérifie tous les chemins possibles ».
Le diagnostic des trois cas se fait dans la session « Diagnostic · app installée » (lecture seule, aucune correction
sans go), qui écrit `docs/diagnostic-app-installee-2026-12-06.md`.

### Planche du back-office (demande de Timothée, nuit du 06 au 07/12/2026)
Ses mots : « Il faut aussi faire une planche pour le back office, j'ai aucune idée de à quoi ça peut ressembler,
propose moi plusieurs modèles différents. Je sais pas si ça c'est bien ou pas et surtout plus pratique pour notre
utilisation. Lance dans une nouvelle session ». « Ça » : deux captures d'une application d'église de planification
des services (marthasit.com), un tableau de plusieurs semaines en lignes et de rôles en colonnes, à évaluer comme une
piste parmi d'autres, sans en reprendre l'habillage. La planche se fait dans la session « Planche · Back-office
(sous-domaines) », sur `sous-domaines` ; elle écrit ici le lien de l'artefact et les questions posées.
- **Planche publiée** (07/12/2026, session « Planche · Back-office (sous-domaines) ») :
  https://claude.ai/artifact/Mkg5GnC5FDk696TuyP3VsD (fichier `docs/planches/planche-back-office.html`). Trois modèles :
  **A. Le tableau des dimanches** (la référence adaptée : glisser pour échanger, case vide « + », « Annuler » ; un rôle
  à la fois au téléphone), **B. La semaine qui vient** (on ouvre sur dimanche prochain, ce qui manque, puis les semaines
  à venir en « complet / 2 trous »), **C. Une porte par équipe** (recommandée : chacun entre par ce qu'il tient, une
  équipe du culte ou un planning entier, avec ses tours, « qui sert quand », tâches, membres ; la coordination a
  « Toutes les portes », c'est-à-dire A). Un quatrième, « un seul calendrier », écarté. La référence évaluée à part
  (on prend le glisser, l'annulation, la case « + » ; on laisse le tableau large au téléphone et la pastille rouge).
  Une reprise après critique (un prénom réel retiré, « porte » définie, chinois coupé, cibles de 44 px). Questions posées
  à Timothée : qui s'en sert et sur quel appareil ; ce qu'on y fait chaque semaine ; ce qui est pénible aujourd'hui ;
  nom et icône de l'app (proposé « Coulisses » / « 后台 ») ; à quelle porte vont présidence, orateur, traduction,
  Sainte Cène ; glisser une case ou tout le dimanche. Ni spec ni code : ils attendent leur go.
- **Réponse de Timothée et spec** (07/12/2026) : avis rendu, ne pas refaire le back-office mais l'améliorer ; ses mots :
  « Généralement ils sont sur téléphone/tablette. Go pour la spec et push sur la branche sous domaine on va pas coder
  tout de suite ». Le modèle C (une porte par équipe) est donc retenu, bâti sur l'existant : `docs/spec-back-office-app.md`
  (six tranches BA1 à BA6, aucune règle Firestore nouvelle). Le code attend un go.

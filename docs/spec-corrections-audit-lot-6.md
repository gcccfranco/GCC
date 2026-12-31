# Corrections de l'audit, lot 6 : app Musiciens et mode louange

Go de Timothée le 30/12/2026 (« go pour corriger aussi les nouveaux défauts », « go aussi pour les défauts trouvés par le
simulateur »), sur `sous-domaines` ; rien vers `main`. 71 constats de l'audit du commit 05072eec (n° 201 à 204, 213 à 224,
244 à 260, 302 à 312, 336 à 361 et 414), relus un par un dans le code avant correction.

## Ce que le code exige maintenant

- **Ma partition ne s'écrase plus** (203, 204, 248) : chaque écriture est un changement (avant → après) reposé sur le
  document relu juste avant (`src/lib/partition/rebaser.ts`), avec sa version (`updateTime`). Deux lignes différentes
  changées sur deux appareils se gardent toutes les deux ; les traits s'ajoutent. « Enregistré » ne s'affiche que si les
  traits sont dans la base ou dans la file de l'appareil. Une liste de traits s'écrit toujours avec son point de départ
  (`depuis`, `reposerListe`), « Annuler » compris : jamais « ce que l'écran montre ». Une retouche rejouée plus tard porte
  l'heure où elle a été faite.
- **Enchaînement** (202, 249) : les traits vont dans ma partition de chaque chant ; tempo, mesure, accents et subdivision
  se règlent et se retiennent.
- **Réglages du compte** (201, 221 à 223) : ils partent avec le compte qui les a faits, clé par clé ; capo, tonalité et
  pages marquées de deux appareils se réunissent ; « Aucun » tient.
- **App hors ligne** (414) : l'app garde d'office son accueil, le dernier chant ouvert et la setlist ouverte, avec les scans.
  Lancée sans réseau, elle se rouvre dessus ; le panneau Setlists propose les copies de l'appareil. Cache v8.
- **Lignes insérées ou supprimées** (245) : les traits suivent leur ligne (`src/lib/annotations/decaler.ts`), aussi quand
  « Seulement ce passage » copie la section.
- **Crayon** : quand « Le doigt ne dessine pas » est allumé, un doigt posé avant le stylet ne compte pas ; un geste que le
  système interrompt n'est jamais enregistré ; la gomme au doigt attend un mouvement ou le lever.
- **Chant ajouté** pendant la louange : sa position n'est **jamais** un nombre entier (`positionApres`), c'est ce qui le
  distingue d'un chant de la setlist. Ajouté après le dernier, il en recevait un.
- **Une page quittée ou un choix fait pendant une attente** annule cette attente (253, 307, 337, 338).
- **Accès de l'app** (218, 219) : un planning ou un serveur qui ne répond pas ne met personne dehors et propose de
  réessayer ; seul un planning vraiment lu retire la reconnaissance.

## Traits du Crayon sans réseau (31/12)

Go de Timothée le 31/12/2026 (« Go pour garder les traits du Crayon sur l'appareil et les lire sans réseau ? » : oui). Vu au
simulateur : rouverte sans réseau, une setlist s'affichait sans ses traits, avec « Annotations indisponibles ».

- **Ce qui se garde** (`src/lib/partition/copieTraits.ts`) : ma partition de chaque chant (traits, et mon texte, auquel ils
  sont accrochés), celles qu'on partage avec moi, mon choix de lecture, et les annotations d'avant le 13/11 des pages vues.
  Les traits que leur auteur ne partage pas ne se gardent pas.
- **Quand** : à chaque lecture et à chaque écriture réussies, et avec la copie d'une setlist jamais ouverte (Outils,
  « Copier mes setlists » ; services des 14 jours).
- **Quand ça sert** : seulement si la base ne répond pas (réseau, délai, 5xx), jamais sur un refus. La file d'attente prime
  sur la copie. La base la remplace dès qu'elle répond, sauf ce qui a été changé entre-temps sur la page.
- **Effacé** à la déconnexion et au changement de compte ; au bout de 14 jours sinon.
- **Appareil plein** : la setlist reste gardée ; le lecteur dit une fois que les traits ne le sont pas, et Outils dit
  « Copie incomplète ».
- **Inchangé** : `firestore.rules` ; le Crayon reste caché dans une setlist ouverte sans réseau (`spec-ma-partition.md`). Un
  chant joué seul l'offre maintenant, puisque ses traits sont lus ; le trait passe par la file.

Décisions déléguées, 31/12 :

- **IndexedDB, dans une base à part**, pas `localStorage` : mesuré, un chant annoté pèse 13 Ko (20 traits), un chant très
  chargé 141 Ko (150 traits) ; quelques setlists rempliraient les 5 Mo de `localStorage`, où est la file d'attente.
- **Anciennes annotations par page** : rien ne s'y écrit plus en ligne depuis le 23/11/2026 (historique de `main`). Une setlist
  créée après le 08/12 (deux semaines de marge) n'en a pas : ni lecture, ni message, et des lectures Firestore en moins. Sur une
  setlist plus ancienne, une page jamais vue sur l'appareil garde le message : quelque chose peut y manquer.

## Décisions déléguées (30/12)

- **203, 204** : même ligne changée sur deux appareils : la plus récente gagne, sans message. Une page restée ouverte montre
  les changements de l'autre appareil à l'écriture suivante. Une lecture de plus par écriture.
- **201** : un réglage fait hors ligne juste avant de se déconnecter se perd si un autre compte se connecte sur l'appareil
  (le donner au suivant serait pire).
- **249** : remplace la note L4 de `spec-mode-louange-forscore.md` (« un chant fusionné n'a pas de réglage »).
- **214** : les anciens ordres, écrits sans rang, se lisent en numérotant les passages dans leur ordre.
- **216** : lire une autre version puis « Ordre de mes sections » : l'app propose de lire ma partition, ou d'en garder une copie.
- **220** : à l'ajout, la tonalité est la recommandée du chant, sinon celle du chant ; jamais la mienne.
- **245** : le trait d'une ligne supprimée passe à la ligne voisine, plutôt que de disparaître.
- **245, « Annuler »** : après une ligne insérée ou supprimée, « Annuler » du Crayon repart de zéro ; ses états d'avant
  visaient les anciennes lignes. De même si un autre appareil a retiré ou déplacé des traits.
- **203, file d'avant ce lot** : une retouche déjà en attente au moment de la mise à jour n'a ni départ ni heure ; si la
  base a changé la même ligne ou la tonalité, la base gagne. Une seule fois.
- **250** : les minutes s'appliquent en sortant du champ ou sur Entrée.
- **254** : « Marche » sans son ni bande allume la bande.
- **255** : les anciennes annotations ne disent pas leur chant ; si un autre chant de la setlist a les mêmes sections, l'app
  demande avant de recopier et laisse l'original.
- **256** : la page garde sa place jusqu'à la fin du premier trait au stylet.
- **338** : pas d'attente montrée sur le bouton « Mode louange » ; la page quittée ne laisse ni plein écran ni retour en trop.
- **340** : le batteur qui lit « Tout le chant » a sa propre mémoire d'Accords et de Paroles, sur l'appareil seulement ;
  choisir de nouveau son rôle la remet à zéro.
- **344** : toucher la page quand un menu du Crayon est ouvert ferme le menu, sans rien tracer.
- **345** : sur une page qui montre un chant ajouté, le Crayon dit « Indisponible » et ne trace rien.
- **414** : hors ligne, les boutons qui modifient une setlist restent visibles (rien n'est changé là).

## Écartés, avec la raison

- **311** (profil illisible : « Réservé aux musiciens ») : déjà corrigé, `acces.echec` montre « Réessayer ».
- **357** (« Annuler » de la pastille rallume accords ou paroles) : déjà corrigé, l'état d'avant les retient.

## Tranché par Timothée (31/12)

- **355** (en 6/8 et 12/8, choisir une subdivision ne change pas le son) : « Oui » au bloc caché. Dans une mesure composée (6/8,
  9/8, 12/8), le panneau Métronome ne montre plus « Subdivision » ; il revient dans une mesure simple, avec le choix retenu.
  Remplace « Ternaire d'office en 6/8 et 12/8 » de `spec-metronome.md`. `metronome-panneau`.

## Reste ouvert

- Rien : le n° 214 est corrigé aussi dans l'éditeur (30/12) ; une ancienne setlist y reçoit ses rangs à l'ouverture, et
  s'écrit avec eux au premier enregistrement.

## À revoir sur l'iPhone et l'iPad

- 246, 260 : écrire au stylet la main posée sur l'écran (l'iPad trie lui-même une partie des paumes).
- 247 : pincer pour agrandir avec la gomme prise.
- 256, 257 : écrire au stylet barre cachée, page 2, puis sur la moitié du haut en demi-page.
- 347 : un glisser parti du bord de l'écran, et une notification pendant un trait.
- 342 : tourner la tablette pendant qu'on corrige un texte (le clavier est ouvert).
- 338 : le plein écran n'existe pas sur l'iPhone ; à voir sur l'iPad.
- 414 : app installée, ouvrir une setlist, fermer l'app, mode avion, relancer : elle s'ouvre sur la setlist ; le panneau
  Setlists liste les copies ; « Les setlists » de la page hors ligne tombe au-dessus de la zone du bas.
- Traits sans réseau : tracer sur deux chants, un français et un chinois, puis fermer GCC Louange, mode avion, rouvrir : les
  traits sont là, sans message, sur chaque page. Pareil dans le mode louange du site. Puis « Copier mes setlists » sur l'iPad
  pour une setlist annotée sur l'iPhone, mode avion, l'ouvrir. Puis réseau rendu : un trait effacé ailleurs disparaît.
- 203, 204 : une retouche sur l'iPhone en mode avion, une autre sur l'iPad, puis le réseau.
- 217, 219 : écrans d'erreur, zones sûres.

## Relecture (30/12)

Neuf points, un seul bloquant : le deuxième trait sur une page restée ouverte retirait encore les traits de l'autre appareil.
Corrigés, chacun avec un test rouge avant (sauf 340 et le quatrième essai, relus seulement) : traits et « Annuler » (204,
245), heure d'une retouche rejouée (203), appareil prêté puis ouvert sans réseau (201), première visite avec un planning
illisible (218), mémoire du batteur par compte (340), quatre collisions de suite gardées en file (203). Deux tests anciens
suivent le nouveau comportement : `louange-je-joue` (« aucun » se retient) et `app-musiciens-chant-seul` (rang des passages).

## Avancement

- **30/12/2026, ma partition (203, 204, 248)** : fait. `audit-lot6-partition` (nouvelle).
- **30/12/2026, enchaînement et réglages (201, 202, 221 à 223, 249, 303)** : fait. `audit-lot6-enchainement`,
  `audit-lot6-reglages`, `audit-lot6-retrait` (nouvelles).
- **30/12/2026, app hors ligne (414)** : fait, cache v8. `audit-lot6-hors-ligne` (nouvelle), `service-worker`. Essai réel sur
  un build de production, réseau coupé, téléphone simulé : l'app se rouvre sur sa setlist et propose la copie.
- **30/12/2026, app Musiciens (213 à 220, 224, 302 à 312)** : fait. `audit-lot6-app` (nouvelle).
- **30/12/2026, mode louange (244 à 260, 336 à 361)** : fait. `audit-lot6-crayon` et `audit-lot6-louange` (nouvelles).
- **31/12/2026, passe finale** : sur un build de production, cinq dispositions pour les specs du lot et leurs voisines
  directes, téléphone et tablette pour les autres. Trouvé et corrigé : la vue du musicien, arrivée après l'ouverture (il
  entre sans attendre le planning, lot 5, n° 90), refaisait la mise en page et le lecteur reculait d'une page ; pendant 3 s
  il garde maintenant son rang de page dans le chant (`pageDeRang`, test dans `app-musiciens-porte`). Six tests se
  prenaient de vitesse ou cherchaient des rôles retirés : adaptés. Instable d'avant le lot : « / » pressé à l'instant où
  le lecteur s'ouvre (`louange-tous-les-chants`, 1 fois sur 30 sur l'ancien code).
- **31/12/2026, réunion avec « Je joue suit le compte »** : le premier envoi d'un compte sans réglages reprenait ceux laissés
  sur l'appareil par un autre (201 revenu) ; `premiersReglages` sert aux deux envois. `audit-lot6-reglages`,
  `app-musiciens-porte` (trois appareils) et `role-suit-le-compte` (téléphone, tablette) passent.
- **31/12/2026, traits du Crayon sans réseau** : codé. `audit-lot6-traits-hors-ligne` (nouvelle, rouge sur l'ancien code). Essai
  réel sur un build de production, serveur arrêté, tablette et téléphone simulés, un chant français et un chinois : les traits
  s'affichent dans GCC Louange et sur le site, sans message. Specs voisines, trois
  appareils : 1 716 réussis, 0 échec. Sur la version fusionnée avec `main` : 195 sur 195 (traits, hors ligne, partition).

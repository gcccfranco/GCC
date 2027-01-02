# Corrections de la vérification finale, 2/01/2027

Défauts vus sur l'iPhone et l'iPad du simulateur dans la nuit du 1er au 2/01/2027 (build de production, commit 6193cb57).
Go de Timothée, 30/12 : « go aussi pour les défauts trouvés par le simulateur ». Il ne couvre pas la mise en ligne. Codé
dans une session cloud, **sans simulateur** : § 4 à refaire. `firestore.rules` et les droits ne changent pas.

## 1. Ce que le code exige maintenant

**N° 1, réseau muet** (un wifi sans internet : la connexion s'ouvre, la réponse ne vient jamais).

- Firebase Auth relisait le compte sur le réseau avant de rendre celui de l'appareil (30 s), après avoir chargé un script de
  Google. Le script ne se charge plus (il ne sert qu'à une connexion par fenêtre, jamais utilisée) et la relecture
  s'abandonne après 2 s (`src/lib/firebase/restauration.ts`). Firebase traite cet abandon comme une coupure : il garde le
  compte de l'appareil. Seulement au lancement ; la connexion et les lectures suivantes gardent le `fetch` du navigateur.
- Le profil se lisait sans limite. Il a 20 s au plus (jeton, puis lecture). Jusque-là il est **en lecture**
  pour tous les écrans (`loading`), puis **non lu** (`echec`), jamais absent : ni « pas de compte », ni « pas musicien », ni
  « pas d'accès ». Après 5 s, ou 0,5 s si le réseau vient de se taire (`reseauMuet()`), il dit seulement qu'il **traîne**
  (`traine`) : les écrans qui ont une copie à montrer la montrent, le compte déjà reconnu entre dans GCC Louange.
  Les réglages du compte (`lireCompte`) ont la même limite.
- L'appareil d'abord, la réponse ensuite : copie d'une setlist, onglet Setlists, panneau Setlists de GCC Louange (après 3 s
  comme avant pour la setlist, tout de suite ou après 0,5 s si le réseau vient de se taire). L'Accueil n'a pas de copie du
  planning sur l'appareil : il dit qu'il n'a pas pu le lire, comme sans réseau, au lieu de ses cases grises.
- Un réseau muet qui revient n'envoie pas d'évènement `online`. Une lecture ratée se refait donc seule 10 s, 30 s, 1 min, puis
  toutes les 2 min après chaque échec (`src/hooks/useReessai.ts`), sans vider l'écran.
- Les copies restent liées au compte (`lireCopie` compare l'uid) et s'effacent à la déconnexion. Une copie ne se modifie pas.
- Une setlist arrivée avant le profil n'est jamais refusée : la copie montrée, ou le lecteur ouvert, reste en place ; sans
  copie, l'écran attend. Tant que le profil n'est pas lu, le lecteur d'une setlist ne fait que lire : ni Crayon, ni « Ma
  version », ni partage (une partition partirait sans nom d'auteur). Le panneau Setlists ne trie pas sans profil.
- Le profil lu par une partie de l'écran sert tout de suite aux autres, et « Réessayer » lance une nouvelle lecture même si la
  première attend encore. L'onglet Setlists relit aussi le planning, sinon « Mes services » reste incomplet.

**N° 2, bande de l'heure sur iPad** : en partant, iPadOS passe la page en sombre alors qu'elle se dit encore visible. La
couleur figée ne se libère plus que si le nouveau réglage tient 1,5 s, page visible (`BandeHeure.tsx`).

**N° 3** : un trait « En attente » repart aussi au retour dans l'app. **N° 4** : avant de poser « Je joue » pour la première
fois, GCC relit le compte (2,5 s au plus, comme avant). **N° 5** : « Je joue » se dit « Retenu sur ton compte » à qui est
connecté. **N° 6** : dans Outils, le résultat de « Copier mes setlists » passe sous le libellé.

## 2. Décisions déléguées (2/01)

- **N° 5, deux mentions seulement changent de sens** : dans GCC, « Ce que je lis » et « La page » restent sur l'appareil (seul
  le rôle suit le compte, 31/12) ; leur mention était juste et ne change pas. Aucun caractère chinois ajouté.
- **Relectures espacées** jusqu'à 2 min : un wifi sans internet peut durer tout un culte, et la base est comptée en lectures.
- **Limites connues** : sur un réseau très lent qui finit par répondre, la copie (ou l'Accueil « Lecture impossible ») peut passer avant
  la vraie page. Un compte désactivé n'est vu qu'à la lecture suivante, comme hors ligne. Après un vrai changement de thème sur
  iPad, la bande met 1,5 s à suivre.
- **Chant seul dans GCC Louange** : on peut y tracer et retoucher sans profil lu, comme hors ligne avant ce lot. Une partition
  neuve part alors sans nom d'auteur ; l'écriture suivante pose le nom (avant : jamais).
- **Vu en relecture, antérieur, non touché** : si Firestore répond mais pas le Google Sheet, une personne dont le seul accès
  vient d'une date servie au planning lit « Tu n'as pas accès » (`SetlistDetailClient.tsx`, `datesDuCompte`).
- **Trois secondes** restent prises par le service worker avant de servir la page gardée (`COURSE_MS`) : `sw.js` n'est pas
  touché.


## 3. Mesures et tests (2/01)

Build de production, Chromium en iPhone 15 et en iPad, service worker actif, faux Google qui accepte la connexion et ne répond
jamais. Secondes jusqu'à l'écran utile ; « retour » : du retour du réseau à l'écran à jour, sans rien toucher.

| Réseau muet | Avant | Après, iPhone | Après, iPad | Retour |
|---|---|---|---|---|
| GCC Louange, un chant | plus de 45 | 5,8 | 5,8 | |
| GCC Louange, une setlist | plus de 45 | 5,9 | 5,9 | |
| Une setlist déjà lue | plus de 45 | 5,4 | 5,4 | 17,4 |
| Onglet Setlists | plus de 45 | 5,8 | 5,8 | |
| Accueil (« Lecture impossible ») | plus de 45 | 5,8 | 5,8 | 16,4 |

Mesures du code définitif (`ef04dbd6`), 22 essais sur 22. Réseau coupé (iPhone) : 0,3 à 0,4 s. Réseau lent, 4 s par réponse : copie en 4,4 à 4,9 s, puis la vraie page, personne
déconnecté. Autre compte : la copie du premier ne s'affiche pas. Première ouverture sans copie : « Ton profil ne peut pas
être lu », puis la liste. Une page **jamais ouverte** sur cet appareil ne s'affiche pas sur un réseau muet : le navigateur
attend le serveur, le code de l'app n'est pas encore là (comme avant).

Tests : `tests/reseau-muet.spec.ts` (requêtes qui ne se terminent jamais), et un test par défaut 2 à 6 dans les specs de leur
écran. Relecture du lot : le profil qui traîne était pris pour « pas d'accès » quand la setlist arrivait avant lui ;
corrigé. Relecture de cette correction : retouche possible sans profil lu, « Réessayer » sans effet, listes vides ; corrigé,
six tests ajoutés en tout.

**Passe finale**, cinq dispositions, specs touchées et voisines : 2 600 réussis, 6 échecs sur trois tests.
- `reseau-muet` (2 échecs) : vrai défaut. Le délai de 5 s du profil repartait à chaque page montée, soit 11 s environ quand seul
  le profil ne répond pas. Il part maintenant de la requête (`profileDemandeLe`, `users.ts`). Les specs qui lisent le profil,
  relancées ensuite sur les cinq dispositions : 797 réussis, aucun échec.
- `pages-en-grand-accueil`, « Mode louange » (3 échecs) : test fragile sous charge, avant ce lot aussi. À charge égale,
  12 échecs sur 48 avec l'ancien code, 13 sur 48 avec le nouveau ; 9 sur 9 quand il tourne seul. Non touché.
- `reglages-contre-intuitifs`, n° 3 (1 échec) : non reproduit, ni seul, ni sous charge, ni à la relance.

## 4. Gestes à refaire au simulateur

Sur le build de production, iPhone et iPad, app installée, connecté. « Muet » : un réseau qui accepte la connexion sans répondre.

1. **N° 1.** En ligne, ouvrir un chant et une setlist dans GCC Louange, puis dans GCC la même setlist, l'onglet Setlists et
   l'Accueil. Quitter les deux apps. Rendre le réseau muet. Rouvrir chaque écran et compter : 6 s environ. Attendu : lecteur,
   copie, « Lecture impossible » sur l'Accueil ; jamais « pas d'accès », « réservé aux musiciens » ni l'écran de connexion.
   Rendre le réseau sans rien toucher : tout se met à jour en moins de 45 s (2 min après une longue coupure).
2. **N° 1, comptes.** Se déconnecter, rendre le réseau muet, rouvrir : aucune copie. Même chose avec un autre compte.
3. **N° 2, iPad.** Réglages en clair, app GCC installée, faire défiler une page. Sortir par l'écran d'accueil, attendre 5 s,
   revenir ; refaire trois fois, puis par le sélecteur d'apps. Attendu : haut de page net, couleur de la page. Passer l'iPad en
   sombre puis revenir : la bande suit en 2 s environ.
4. **N° 3.** Dans GCC Louange, tracer un trait réseau coupé (« En attente »), passer dans une autre app, remettre le
   réseau, revenir : « En attente » disparaît seul.
5. **N° 4.** Choisir « Je joue » sur l'iPhone, puis ouvrir GCC sur un iPad où la question n'a jamais été posée, et répondre
   seulement si elle apparaît : elle ne doit pas apparaître.
6. **N° 5.** Mode louange de GCC, Affichage : « Retenu sur ton compte » sous « Je joue », « Retenu sur cet appareil » sous
   « La page ».
7. **N° 6.** GCC Louange, Outils, « Copier mes setlists pour le hors-ligne » : le résultat se lit sous le libellé.

## 5. Suite du n° 1 : la partition ne s'affichait pas (2/01)

**Vu au simulateur** sur `da1aadd0`, réseau muet : GCC Louange rouverte sur un chant reste sur « Chargement… », le mode louange du
site sur « Mise en page… », sans fin.

**Cause.** `await document.fonts.ready` sans limite. Dans Safari, cette attente ne se termine pas tant que la page charge encore,
même si les polices sont là ; et la fiche de l'app (`manifest.webmanifest`), demandée au réseau, ne répondait jamais.

**Corrigé.**
- `src/lib/polices.ts` : 250 ms pour `ready`, puis on n'attend que les polices vraiment en route, 3 s au plus. Une police arrivée
  après refait la mesure. Crayon ouvert, les pages attendent sa fermeture ; les traits, eux, se recalent tout de suite. Tous les
  endroits qui attendaient `document.fonts.ready` y passent.
- Une police en route se reconnaît à `FontFace.loaded`, pas à `status` : Safari dit « error » pour une police en `swap` qui charge
  encore (mesuré sur iPhone et iPad simulés : « error » de 0 à 6 s, puis « loaded »).
- `public/sw.js` (cache v10) : les deux fiches viennent de l'appareil, puis se rafraîchissent.
- Les secondes en trop : l'app s'ouvre sur `/musiciens/`, puis va à la setlist par une seconde page, et chaque page attendait de
  nouveau 3 s (service worker) et 2 s (compte). Après une première attente sans réponse, et pendant 10 s, la suite prend la copie
  sans attendre (`silence` dans `sw.js`, `reseau-muet` dans `restauration.ts`). Une réponse du réseau annule tout.

**Tests.** `polices-qui-trainent.spec.ts` et les tests « réseau muet » de `service-worker.spec.ts` échouent sur l'ancien code.
`restauration-muette.spec.ts` couvre les 2 s, les 0,3 s et la remise à zéro. Chromium ne montre pas le défaut de Safari : il y est
simulé, la preuve est au simulateur.

**Laissé.** Onglet Setlists sur réseau muet (les copies disparaissent 3 s), GCC Louange déconnectée toute blanche sur réseau muet,
Crayon qui change la page sur petit iPhone couché : rien de simple et de sûr. `reseau-muet.spec.ts`, « setlist arrivée mais profil
pas lu », échoue au téléphone avant comme après ce lot (4 fois sur 4 de chaque côté).

> **Archive figée le 10/11/2026** (Timothée, 10/11/2026) : copie intégrale de `docs/feuille-de-route.md` tel qu'il était
> ce jour-là (183 793 caractères). Le suivi courant est dans `docs/feuille-de-route.md` (court). **Ne jamais lire ce
> fichier en entier** : `grep -n '^##' docs/archive/feuille-de-route-2026.md` pour les titres, puis
> `sed -n 'a,bp'` sur la section voulue. Rien ne s'ajoute ici ; les chemins relatifs (`intent/…`, `spec-….md`) partent de `docs/`.

# Feuille de route — GCC Louange → « GCC »

**Statut** : brainstorming du 14/09/2026 (conversation Timothée ↔ Christelle
le matin, puis entretien Timothée ↔ Claude en 8 tours le soir). Tout est
tranché ; **go donné le 14/09/2026 (soir)** pour les lots dans l'ordre : lots
1a, 1c, 2 et 3 codés (§ 1), **à valider en local par Timothée**, non commités.
Lot 1b codé le 17/09/2026 sans ce fichier ; lot 4 (look) = prochaine étape,
direction visuelle à choisir avec Timothée. **Nouvelle demande du 14/09/2026
(18:37)** : planning de la scène avant Noël (§ 3.K), lot **3 bis** placé avant
le look à cause de l'échéance ; sept paris acceptés le 14/09/2026, détails à l'entretien. La vision produit reste `intent/vision-site.md`
(décisions datées) ; ce document dit **quoi, quand, où**, et garde
l'historique.

**Mode de travail (Timothée, 14/09/2026)** : chaque lot démarre sur un « go »
explicite ; Timothée **teste en local** avant de laisser continuer ; la
réussite d'un lot = sa validation. Contraintes : le dimanche ne casse jamais,
coût nul (Vercel Hobby, un seul cron libre). La phrase « tu peux le coder » du 14/09/2026 avait été prise à tort pour un
feu vert (tranche S1 du lot 3, § 6) ; le go explicite est venu le soir même
(« commence à faire les modifications qu'il faut dans l'ordre qu'on a
décidé »), S1 est conservée.

**Cap (Timothée, 14/09/2026)** : « la nature de l'app va changer : ça va
regrouper tout ce qui est en lien avec notre église, tout sur l'app. » L'app
s'appelle **« GCC »**, organisée par sections (Louange, Planning,
Évènements…) ; le label contextuel de la navbar garde son rôle. **Toute
l'assemblée a un compte** (les équipes et pôles ont des rôles en plus) ;
**sans compte** on voit les chants et le calendrier de l'église, rien de
nominatif.

**État au 19/09/2026** : tout ce qui précède est commité sur `ui/apple-design`
(le lot 4 aussi, `de882b7`) ; `main` y est fusionné (`98a74fb`) ; la branche a plus
de 40 commits d’avance et **n’est pas poussée : rien n’est en ligne**. Look :
Timothée retient la piste « Verre · Encre » (5C de la planche du 19/09) et
demande des dérivés avec plus de relief (5C1, 5C2, 5C3 publiés, choix attendu).
Règles Firestore : publiées le 19/09/2026 (tout jusqu’au lot 17) ; la règle des
setlists privées du lot cohérence reste à republier.

**État au 24/10/2026** : les corrections issues de l'audit du 24/10/2026 se suivent dans
`spec-corrections-audit.md` ; les paragraphes datés ci-dessous restent l'historique.

**EN LIGNE le 20/09/2026** : `main` fusionné et poussé (`e5497cd`), look 5C1 et lot 18
codés le jour même, back-office coupé en ligne (`spec-mise-en-ligne.md`, « Mise en
ligne »). Ce qui suit est l'état du matin.

**État au 20/09/2026 (matin)** : lot 14 commité (`e13662e`), branche à 47 commits
d'avance, toujours rien en ligne. Timothée choisit le look **5C1 « Encre ·
Relief »** et transmet les retours de Christelle (`spec-look.md`, § 20/09/2026) ;
boutons tranchés le soir sur la page « 5C1 · retours 20-09 » de la planche
(**encre, couleur du culte quand l'écran lui appartient** ; pas de mode louange
sur un chant seul, la planche l'avait inventé). Il veut mettre en ligne **tout
sauf le back-office** : liste tranchée et élargie le soir à **la grille du
planning (lecture comprise) et à toute la section Évènements**, interrupteur,
annonces retirées, 5C1 d'abord puis une seule mise en ligne
(`spec-mise-en-ligne.md`, **lot 18**, quatre questions ouvertes, attend le go).
`origin/main` a un commit de David en plus (22 liens YouTube) à fusionner.

## Comment ce document évolue

- Une demande entre en partie 3 avec la date, les mots de la personne, ce que
  le code montre, et ce qui a été tranché.
- Chaque décision est aussi reportée dans `intent/vision-site.md`.
- Un lot passe de la partie 2 à la partie 1 quand il est livré, avec le commit.
- Ce qui est refusé reste en partie 5 (« Écarté »), avec la raison.

## 1. Fait (branche `ui/apple-design`)

| Quand | Quoi | Où | Commit |
| --- | --- | --- | --- |
| 13/09/2026 | Bugs gênants de l'audit : menu mobile, index A–Z, 中文, libellés de section | navbar, liste des chants, signalement | `b395745` |
| 13/09/2026 | Chantier 1 **Régie** : copie propre des paroles, sommaire latéral, lien de présentation (`spec-regie.md`) | vue partitions de la setlist, `/api/setlist/presentation` | `5397908` |
| 13/09/2026 | Chantier 2 **Mode louange** : nuancier, vue structure batteurs, choix du rôle, reprise des réglages, tonalité choisie, police Atkinson / Source Han Medium / Andika (`spec-mode-louange.md`) | `PerformanceMode.tsx`, `SongView.tsx`, `public/fonts/` | `5397908` |
| 14/09/2026 | Suite Playwright sur trois appareils (ordinateur, téléphone, tablette) | `playwright.config.ts`, `tests/` | `6c30235` |
| 14/09/2026 | Chantier 3 **Planning** : Interfranco / Intergroupe remplacent Groupes le dimanche (`spec-planning.md`) | `/planning` (accueil) | `6ab3aca` |
| 14/09/2026 | Chantier 4 **Setlist** : page unique, historique, tonalité recommandée (15 chants) (`spec-setlist.md`) | `SetlistForm.tsx`, `setlists/{id}/history`, `.cho` | commité le 15/09/2026 ; `firestore.rules` publiées (17/09/2026) |
| 14/09/2026 | **Lint réparé** : `.claude/**` et `graphify-out/**` ignorés, objet de règles limité aux `.{js,jsx,mjs,ts,tsx,mts,cts}` (`npm run lint` : 0 erreur, 50 avertissements préexistants en « warn ») | `eslint.config.mjs` | commité le 15/09/2026 |
| 15/09/2026 | Lot 6 **Évènements** : calendrier public, fiches, inscriptions avec invités et sans compte, fusion des annonces (migration par bouton), cloche, QR code, rappel de la veille (`spec-evenements.md`) | section `/evenements`, `api/evenements/*`, `notify-evenement`, `admin/migrer-annonces`, cron, `Navbar`, `access.ts` + `firestore.rules`, admin | commité le 15/09/2026 ; à valider ; `firestore.rules` publiées (17/09/2026) ; migration à lancer |
| 14–15/09/2026 | Lot 3 bis **Programmes de scène, onglet « Noël »** : rôle « événement », onglets par programme, entraînements du dimanche, ordre de passage, conflit, rappels (`spec-programme-scene.md`) | section `/evenements` (layout, `SceneClient`, `EvenementsTabs`), `SectionTabs`, `Navbar`, `access.ts` + `firestore.rules`, `api/scene/conflit`, `cron/reminders`, admin | commité le 15/09/2026 ; à valider ; `firestore.rules` publiées (17/09/2026) ; pôle à donner à Alice ; programme « Noël » à créer |
| 14/09/2026 | Lot 1a **Sainte cène** : index 11 lu, service dans Ce dimanche / onglet Culte / Mes services / rappels, visible si rempli (`spec-planning-petits-lots.md`) | `sheets.ts`, `names.ts`, `planning/page.tsx`, `planning/culte` | commité le 15/09/2026 ; à valider |
| 14/09/2026 | Lot 1c **Rappels regroupés** : une notification par personne et par échéance, services + rôles, FR / 中文 (langue dans `notifPrefs/{uid}.lang`), répétition Campus fondue, une entrée de cloche par destinataire | `reminderMessage.ts`, `cron/reminders`, `notifPrefs.ts`, `recipients.ts`, navbar | commité le 15/09/2026 ; à valider (cron en ligne) |
| 14/09/2026 | Lot 2 **Notification au président** : lien posé ou remplacé → push + cloche « Présentation prête » aux comptes au nom du président (sauf l'auteur), préférence « Setlist prête », anti-doublon par lien ; la régie voit « Président prévenu. » ou « aucun compte relié » (`spec-notif-president.md`) | `/api/setlist/presentation`, `presentationLink.ts`, `PresentationLink.tsx`, cloche | commité le 15/09/2026 ; à valider |
| 15/09/2026 | Lot 4 **Nouveau look** T0–T6 : direction A « Réglages », vignettes teintées, rouge du logo sur les boutons pleins, police du système, navigation par sections (barre du bas Louange · Planning · Évènements · Moi, page « Moi », menu compte), grand titre, index A–Z en lettre agrandie (`spec-look.md`, « Avancement ») | tout le site : `globals.css`, `tailwind.config.ts`, `layout.tsx`, `Navbar`, `MobileTabBar`, `SectionTabs`, `PageTitle`, `Group`, `Tile`, `/moi`, listes, pages secondaires | commité le 16/09/2026 (`de882b7`) ; à valider en local |
| 16/09/2026 | **Bug : le serveur local affichait l'ancien code.** Le service worker servait `/_next/static/*` en cache-first ; en production ces fichiers sont hashés, en développement non — la page arrivait à jour et le JavaScript venait du cache (barre du bas et look figés malgré les modifications). Corrigé : rien n'est mis en cache sur un serveur local, cache purgé à l'activation, `gcc-louange-v3` | `public/sw.js`, `tests/service-worker.spec.ts` (nouveau), `CLAUDE.md` | commité le 16/09/2026 (`de882b7`) |
| 16/09/2026 | Lot 4 **retour tactile** : Timothée trouve l'usage moins bon sur téléphone et tablette ; audit avant/après (la seule régression : les setlists injoignables, Mes services à deux taps) → barre du bas **Chants · Setlists · Planning · Évènements · Moi** (Q9 révisée dans `spec-look.md`), pilules de section à 40 px, commandes du chant à 36 px, catégorie et présidence sur la ligne de setlist ; **QR code retiré de l'onglet Évènements** (gardé sur la fiche d'un évènement pour l'organisateur) ; sélecteur de tonalité du chant réduit à la tonalité quand il est fermé sur tactile (six commandes ne tenaient plus à 390 px) | `MobileTabBar`, `SectionTabs`, `SongDetailClient`, `SetlistCard`, `CalendrierClient`, tests `look-navigation`, `look-louange` et `evenements` | commité le 16/09/2026 (`de882b7`) ; à valider en local |
| 17/09/2026 | Lot 8 **Nouveaux membres et 中文** A1–A4 : accueil de première connexion (5 écrans, une fois par compte), guide à jour et liens « Comment ça marche ? », écrans vides qui disent quoi faire, textes restés en français traduits, messages du serveur dans la langue du destinataire, planche de relecture du chinois publiée ; A5 (captures) après validation du look (`spec-nouveaux-membres.md`, « Avancement ») | `onboarding`, `guide`, `GuideLien`, `ReportDialog`, `PushPrompt`, `SongProposalDrawer`, `JianpuSheet`, routes `setlist/presentation` et `notify-evenement`, `firestore.rules`, locales | commité le 17/09/2026 ; à valider en local ; règle `onboarding/{uid}` publiée (17/09/2026) ; planche à relire |
| 16/09/2026 | Lot 7 **Tâches par pôle** T1–T4 : pôles DA / Média / Orga (Louange = rôle de service), page Tâches et page d'un pôle (en retard, cette semaine, plus tard, faites), tâches répétées, coche qui prévient un pôle ou la régie du dimanche, « Nouvelle tâche » au responsable, rappels dans la notification du jour, réunions de pôle dans le calendrier ; chacun ne voit que ses pôles (`spec-taches.md`, « Avancement ») | `/taches`, `lib/taches`, `api/taches/*`, `cron/reminders`, `access.ts` + `firestore.rules`, Moi, navbar, admin, `EvenementForm` | commité le 16/09/2026 ; à valider en local ; `firestore.rules` publiées (17/09/2026) ; pôles à cocher |
| 16/09/2026 | Lot 5 **Export PDF** P1–P3 : fenêtre « Quel PDF ? » (dernier choix par appareil), nuancier gris dans tous les PDF, couleurs par section comme l'écran (cadre fin, accords noirs), compact de la setlist (bandeau + sections uniques, un chant par page, bandeau au-dessus des scans, transition en bas de page) (`spec-export-pdf.md`, « Avancement ») | `PdfChoiceSheet`, `pdfStylePref`, `lib/pdf/colors` et `compact`, `StructureStripPDF`, `SongPDF`, `SetlistFullPDF`, pages chant et setlist | commité le 16/09/2026 ; à valider en local |
| 17/09/2026 | Lot **1b Petit déj** : lu dans le bloc « PETIT DÉJEUNER » de l'onglet existant `Franco_Table_PtD` (deux paires DATE / NOM, noms « A & B » séparés), ligne dans Ce dimanche **si la case est remplie**, service dans Mes services, fondu dans le rappel groupé, FR / 中文 (`spec-planning-petits-lots.md`) | `sheets.ts`, `names.ts`, `planning/page.tsx`, `reminderMessage.ts`, `serviceColors.ts`, locales | commité le 18/09/2026 (`b358afb`) ; 7 tests × 3 appareils ; à valider en local |
| 17/09/2026 | **Décisions** : capo conseillé **retiré** (§ 5), heure **« 12:00 »** partout (aucun « 12h00 » dans le code), **finition de l'index A–Z** revérifiée — elle était déjà livrée avec la tranche T0 du lot 4, la feuille de route disait le contraire | docs, `tests/songs-index.spec.ts` (18 verts) | fait |
| 17–18/09/2026 | Lot 9 **Harmonie en entier** — fondations (degrés, motifs, 40 règles), H1 catalogue, MV « seulement ce passage », 简谱 retouche d'accord, H2 idées par chant (chant + setlist), H3 idées de l'équipe, H4 transitions ; relu par un relecteur à contexte vierge, **12 défauts prouvés et corrigés** (`spec-harmonie.md`, « Avancement ») | `lib/harmonie/*`, `components/harmonie/*`, `/harmonie`, `scripts/build-harmonie.ts`, `firebase/harmonie.ts`, `lib/jianpu/retouches.ts`, `access.ts` + `firestore.rules`, page du chant, vue partitions, locales | commité le 18/09/2026 (`b358afb`) ; **suite complète 1331 verts** ; **`firestore.rules` à publier** ; fiches à valider famille par famille |
| 14/09/2026 | Lot 3 **Coup d'œil** S1–S3 : bandeau abrégé + nuances, menu « Affichage » (ordre joué / sections uniques / structure seule, par appareil, batteur → structure), sommaire par occurrence, « Dernière phrase » dans l'éditeur (section du chant adapté, badge masqué, historique) (`spec-coup-d-oeil.md`) | `SongView.tsx`, `PartitionView.tsx`, `SetlistOutline.tsx`, `SetlistFormRows.tsx`, `LastPhraseSheet.tsx`, `lastPhrase.ts`, `uniqueSections.ts`, `partitionLayoutPref.ts` | commité le 15/09/2026 ; à valider, résultat à montrer à Christelle |
| 18/09/2026 | Lot 11 **Inscription externe** : champ « Lien d'inscription externe » sur un évènement, le grand bouton ouvre le formulaire, `"externe"` testé en premier dans `refusInscription` (une règle pour la page et le serveur), QR inchangé vers la fiche GCC, formulaire qui refuse le lien si des gens sont déjà inscrits, et la notification « Inscriptions ouvertes » qui ne part plus pour un formulaire externe (`spec-inscription-externe.md`) | `types/evenement.ts`, `agenda.ts`, `rappel.ts`, `EvenementForm`, `Inscriptions`, `EvenementCard`, locales | codé en arbre isolé, commit `980a828`, fusionné le 18/09/2026 ; 10 tests × 3, suite évènements 79 × 3 ; **rien à publier** ; à valider en local |
| 18/09/2026 | Lot 12 **Noël / Pâques** : après le jour J, message pendant 7 jours puis archivage ; bascule automatique vers le programme suivant ; `visible` devient un épinglage ; un programme créé ne vole plus l'onglet ; le cron suit la même règle pure (`spec-programme-bascule.md`) | `lib/scene/dimanches.ts`, `SceneClient`, `EvenementsTabs`, `cron/reminders`, locales | codé en arbre isolé, commit `760c7b4`, fusionné le 18/09/2026 ; 43 tests × 3 ; **rien à publier** ; à valider en local |
| 18/09/2026 | Lot 13 **Tâches** : rythme « Chaque année », trois états À faire → En cours → Terminé sur le même cercle, relance en une ligne du rappel du matin après l'échéance (jamais une notification de plus) (`spec-taches-annuelles.md`) | `types/tache.ts`, `lib/taches/*`, `firebase/taches.ts`, `api/taches/fait`, `cron/reminders`, `TacheLigne`, `TacheForm`, locales | codé en arbre isolé, commit `f3017ce`, fusionné le 18/09/2026 ; 39 tests × 3 ; **rien à publier** ; à valider en local |
| 16–17/09/2026 | Lot 6 bis **Look de l’onglet Évènements** L1–L6 et retours du 17/09 (carte de gestion, « Fermées », noms des inscrits visibles des connectés) (`spec-evenements-look.md`) | `EvenementCard`, `EvenementClient`, `Inscriptions`, `EvenementForm`, `access.ts` + `firestore.rules` | `de882b7`, `b358afb` |
| 17/09/2026 | **Période d’inscription** P1–P4 : Automatique / Ouvertes / Fermées, ouverture et fin datées, raison affichée, ligne « Inscriptions ouvertes » du jour (`spec-inscriptions-periode.md`) | `types/evenement.ts`, `ChoixInscriptions`, `agenda.ts`, cron | `b358afb` |
| 17/09/2026 | **Avant / après dans l’historique des setlists** H1–H4 (`spec-historique-avant-apres.md`) | `lib/setlist/history.ts`, `SetlistHistory` | `b358afb` |
| 18/09/2026 | Lot 10 **Suppression groupée des setlists** S1–S3 (`spec-suppression-groupee.md`) | `setlists/page.tsx`, `firebase/setlists.ts` | `b2f180f` |
| 18/09/2026 | Lot 16 **Organigramme, source des pôles** O1–O5 (`spec-organigramme.md`) | `/equipes`, `api/equipes/*`, `lib/equipes/*`, admin, `access.ts` + `firestore.rules` | `4356b82` |
| 18/09/2026 | Lot 17 **Planning en grille** G1–G3 : lecture, droits cochés par un admin, écriture case par case, historique nommé ; **affichage trimestre par trimestre** (demande de Timothée du 18/09 au soir, contre « grille continue ») (`spec-planning-grille.md`) | `PlanningGrille`, `lib/planning/grille*.ts`, `planningGrille.ts`, admin, `access.ts` + `firestore.rules` | `3941418`, `ef3f014` |
| 19/09/2026 | **Fusion de `main`** (简谱 63–64, 50 planches en images, liens YouTube et correctifs de chants de David) ; index régénérés | `content/songs`, `public/jianpu`, `scripts/jianpu` | `98a74fb` |
| 19/09/2026 | **Audit complet** (spec vs code, cohérence du code, lien tâches ↔ évènements) : rapport https://claude.ai/artifact/77TtncfpDhky5eCv5NchbA ; planche de look https://claude.ai/artifact/HNDu1pSHipBnuG7MuDCqbR | — | — |
| 19/09/2026 | **Lot cohérence** : cinq bugs (profil qui effaçait `poles` / `equipes` / `plannings` d’un admin, réunions de pôle absentes de la cloche, Équipes et Harmonie injoignables, deux manifestes PWA, préférence « Annonces » morte) et les petites incohérences (setlist privée modifiable en REST, quatre `normalize`, deux pushs en français seul, casse des e-mails admin, `fontkit`) | `users.ts`, `useNotifications`, `Navbar`, `/moi`, `manifest.ts`, `types/user.ts`, `firestore.rules`, `push/messages.ts`, `tests/coherence.spec.ts` | `e2d4c54` ; **`firestore.rules` à republier** (setlists) |
| 19/09/2026 | Lot 17 **G4, G5, G6** : export CSV et PDF de toute grille, import initial par bouton admin, fin du repli 2026 du Culte, **les onze grilles remplies dans l’app** (Table + petit déj, EDD par classe, Campus matin / soir, Intergroupe, Interfranco, trois groupes, musiciens de Fidélité) (`spec-planning-grille.md`, « 19/09/2026 ») | `lib/planning/{grilles,sheets,csv,import,useGrilleApp}.ts`, `PlanningGrille`, `PlanningPDF`, pages du planning, `api/admin/importer-planning`, admin | à valider en local ; aucune règle à publier |
| 19/09/2026 | Lot 14 **Tâches ↔ évènements** : champ `evenement` facultatif sur la tâche, carte « Tâches » sous la fiche d'un évènement daté (membres d'un pôle et admins), « pour Noël 2026 » sur la ligne, copie des tâches à la duplication avec glissement des échéances ; une tâche liée ne se répète pas (`spec-taches-evenements.md`) | `types/tache.ts`, `TacheForm`, `TacheLigne`, `evenements/[id]/TachesEvenement.tsx`, `NouveauClient`, `lib/taches/echeances.ts` | `e13662e` ; à valider en local ; aucune règle à publier |
| 20/09/2026 | **Retours de Timothée après la mise en ligne** : barre d'onglets posée à 21 px du bas sur iPhone (elle flottait à 48 pt : marge ET zone sûre empilées) ; vue partitions ouverte en **« Ordre joué »** par défaut (« Sections uniques » reste au menu « ⋯ », Batteur → « Structure seule », PDF compact inchangé), et le bandeau porte les notes de la présidence quand le corps suit une structure perso ; 990 doublons iCloud « … 2 » retirés ; `performance-mode.spec.ts` stabilisé (le scroll-into-view de Playwright déplaçait la page pendant la transition du plein écran : artefact de test, pas un bug du site) | `globals.css`, `MobileTabBar.tsx`, `partitionLayoutPref.ts`, `SetlistDetailClient.tsx`, `SongView.tsx`, locales, `spec-coup-d-oeil.md`, `intent/vision-site.md` | `d03a150`, `e4a3089`, `ad47eb0` ; en ligne le 20/09/2026 |
| 20/09/2026 | **Barre d'outils de la setlist sur une seule ligne** (retour de Timothée, soir) : en vue partitions elle passait sur deux lignes sur son iPhone (374 pt de commandes pour 370 pt) et sur iPad en portrait (libellés texte dès 640 px). À partir de 390 px les neuf commandes tiennent (espacements entre groupes resserrés, aucune cible rétrécie) ; sous 390 px, « Adapter » et « Ma version » passent en tête du menu « ⋯ » ; **paysage compris** : les libellés n'apparaissent qu'à 1024 px, donc icônes sur tout téléphone dans les deux sens (jusqu'à 956 px) et sur iPad en portrait, libellés sur iPad en paysage et ordinateur | `SetlistDetailClient.tsx`, `tests/look-louange.spec.ts` (17 écrans, portrait et paysage, × trois appareils) | à valider par Timothée |
| 12/10/2026 | Lot **V19PARTAGE — partager une setlist hors planning** PS-A à PS-D : équipe choisie (`editeurs`, `rolesPartage`) qui voit et modifie, puce « Équipe » dans l'éditeur, setlists partagées dans la liste et l'aperçu, « Setlist prête » qui prévient l'équipe ; l'équipe ne supprime pas, ne change ni la visibilité ni la catégorie (`spec-partage-setlist.md`) | `lib/setlist/partage.ts`, `VoletEquipe`, `EnTeteEditeur`, `SetlistForm`, `setlists/page.tsx`, `api/push/notify-setlist`, `access.ts` + `firestore.rules`, locales | revue Opus faite le 12/10/2026 (catégorie réservée : choix faute de réponse) ; **`firestore.rules` à publier** ; **中文 à relire** |
| 12/10/2026 | Lot **V19PLANNING — gestes du planning et petit déj** PG-A à PG-F, PG-Z : « Copier le dimanche précédent » (pastille au survol, ⋯), « Remplir vers le bas », copier-coller au clavier (⌘C, ⌘V, ⌫, plage), « Prévenir des changements » (bannière, points, feuille, route `/api/planning/changements`), petit déj « Inscrire quelqu'un » (`spec-planning-gestes.md`) | `PlanningGrille`, `useSelectionGrille`, `FenetreCopie`, `BanniereGeste`, `PrevenirChangements`, `lib/planning/{gestes,prevenir,releases,messages}.ts`, `api/planning/changements`, `PetitDejCarte`, locales | revue Opus et passage complet faits le 12/10/2026 ; aucune règle à publier ; **中文 à relire** ; ⌘C/⌘V sous Safari et Firefox et « Prévenir » en local à essayer ; 17/10/2026, compat quatre systèmes (`any-pointer`, tablette avec trackpad, liste de vérifications à la main, spec section 11 bis) : `planning-clavier` vert, autres suites et relecture Opus **non faites** (arrêt demandé) ; lancer `tests/planning-clavier.spec.ts` sur le Mac |
| 12/10/2026 | Lot **V19EQUIPES — les pôles disparaissent, les équipes les remplacent** EQ-A à EQ-F : coordination cochée par un admin (plus de pôle « événement »), accès par équipe (`equipesDe`, `estDeLEquipe`, `estReferentDe`), tâches sous `equipes/{équipe}/taches` (cocher = le responsable, ou un référent pour « toute l'équipe »), Réunions + Tâches au Back-Office d'un simple membre, « Nouvel évènement » aux référents, organigramme sans pastille de pôle, route `/api/equipes/rattachement`, script de migration `scripts/poles-vers-equipes.ts` (à blanc par défaut), nettoyage (`spec-equipes-sans-poles.md`) | `lib/access.ts` + `firestore.rules`, `lib/taches/*`, `lib/equipes/{migration,organigramme}.ts`, `api/taches/*`, `api/equipes/rattachement`, `cron/reminders`, Personnes, Équipes, Back-Office, locales | passage complet sur trois appareils (cinq pour l'agencement) fait le 12/10/2026 ; **ne pas publier `firestore.rules` avant la migration** : relevé, règles, `--ecrire`, séance unique (§ « Ordre de la bascule ») ; **中文 à relire** |
| 17/10/2026 | Lot **V19GROUPES — un organigramme par groupe** (en cours) : OG-A (modèle et logique pure) et OG-B (droits recopiés depuis les rôles : remplir, publier, prévenir, notifier ; comité = équipe `comite-<groupe>` ; route `/api/equipes/groupes` ; écriture avec précondition ; Groupe Amour et Groupe Joie dans Notifier ; public Louange par le champ `groupe`) et OG-C (Back-Office › Équipes › Organigramme : sélecteur Église · Paix · …, mise en page A, fiche, formulaire du rôle, « Nommer » et plafond des VP, « Ajouter un titulaire », « Relier à un compte ») et OG-D (Équipes › Personnes : groupe, rôles, droits, « Changer de groupe » ; Planning › Sans compte : titulaires sans compte) faites ; OG-E (App › Équipes en lecture, « Toi ») faite ; OG-F (« Choisir » relié aux rôles) et OG-G (couleurs d'Amour et de Joie) faites : lot codé, règles à publier à la main (`spec-organigrammes-groupes.md`) | `lib/groupes/*`, `lib/access.ts` + `firestore.rules`, `lib/equipes/serveur.ts`, `lib/firebase/groupes.ts`, `api/equipes/groupes`, `api/planning/{release,changements}`, `api/push/notify-audience`, Notifier, `components/groupes/*`, `back-office/equipes`, locales | **ne pas publier `firestore.rules` avant la séance de bascule de V19EQUIPES** (même fichier, même séance) ; 中文 à relire |
| 23/10/2026 | **Correctif : la bascule « Liste \| Partitions » ne remonte plus sur l'en-tête** au début du défilement (téléphone, tablette portrait). Escamotée par un `transform`, elle sautait de ~164 px avant même de coller ; elle s'escamote désormais par son `top` collant, comme le panneau des partitions | `SetlistDetailClient.tsx`, `tests/setlist-g.spec.ts` | ce commit |
| 26/10/2026 | Chantier **Mode louange façon forScore** L0 à L7 (`spec-mode-louange-forscore.md`, `chantier-forscore/`) : forScore est le mode unique depuis le 27/10/2026 (l'ancien mode et le réglage de repli sont supprimés) ; barre à la demande, zones 30/40/30 et balayage, aperçu de la page suivante en tablette portrait, taille du texte mémorisée par chant avec avertissement, curseur de page ; bandes invisibles qui ne captent plus les touchers, bandeau « Ensuite » touchable, tempo dans la barre et liseré de métronome silencieux, inactif par défaut. **À essayer en local par Timothée** | `PerformanceMode.tsx`, `CurseurPage.tsx`, `LiseretTempo.tsx`, `src/lib/performance/` | `1733a04` et suivants |
| 27/10/2026 | Lot **Sous-équipes de l'EDD** (`spec-edd-sous-equipes.md`, back-office seulement) : cinq sous-équipes fixes (Professeurs louange, Professeurs cours, Pianistes, Guitaristes, Cajon), plusieurs par personne, pastilles à bascule dans le panneau du référent EDD, carte EDD rangée par sous-équipe (« Sans sous-équipe » en dernier) ; ancien texte `groupe` lu en repli ; affichage seul, aucun droit, `access.ts` et `firestore.rules` inchangés. 中文 à valider par Timothée | `src/lib/equipes/edd.ts`, `OrganigrammeEdd.tsx`, `EquipesClient.tsx`, `tests/edd-sous-equipes.spec.ts` | ce commit |
| 29/10/2026 | **Correctifs de la suite Playwright complète du 28-29/10** (13 215 verts, 10 rouges) : l'info-bulle flottante des accords faussait la mesure des coins de gomme 简谱 (test 3 de `jianpu-integration`, bulle masquée par `accords-aide-vue`) ; l'état vide du questionnaire en grand est une colonne centrée de 960 px (BO9), le test T5 la vérifie avec `colonne: 960`. Non reproduits en deux passes : hors ligne des setlists (3), `setlist-partage` « candidats et rôle », forScore L5 « taille mémorisée », T2b Réunions (lenteur du conteneur) | `tests/jianpu-integration.spec.ts`, `tests/agencement-v18-t5.spec.ts` | ce commit |

## 2. À construire, dans l'ordre validé le 14/09/2026

Chaque lot : spec courte soumise à Timothée, test écrit d'abord, captures
regardées sur les trois appareils (1 chant FR + 1 chant ZH quand un chant
s'affiche), un commit par lot, sur demande.

| # | Lot | Contenu tranché | Où | Taille |
| --- | --- | --- | --- | --- |
| 1 | **Planning, petits lots** (demandés pour T4) — **1a et 1c codés le 14/09/2026 ; 1b codé le 17/09/2026 sans attendre le Sheet de Christelle (go)** | (a) colonne **Sainte cène** : index 11 de `Franco_Louange`, service à part entière (Ce dimanche, onglet Culte, Mes services, rappels), visible seulement si remplie ; (b) **petit déj** : lu dans le bloc « PETIT DÉJEUNER » de l'onglet existant `Franco_Table_PtD` (17/09/2026 : « le lot 1b sans le sheet »), ligne dans Ce dimanche + Mes services + rappels, pas d'onglet ; le fichier à part de Christelle ne changera que le parseur ; (c) **rappels regroupés** : une seule notification par personne et par échéance (J-7, J-3, J-1) qui liste ses services avec le rôle, « Dimanche 20 septembre : Culte Franco (Piano) · Petit déj », FR et 中文 (langue à mémoriser côté serveur, voir § 7) ; ~~(d) liste admin des noms sans compte~~ : **existe déjà** (« Planning sans compte » dans l'administration), écarté | `sheets.ts`, `names.ts`, `planning/page.tsx`, `planning/culte`, `cron/reminders`, `notifPrefs` | 3 lots S |
| 2 | **Notification au président** — **codé le 14/09/2026** | Décidée le 14/09 (matin) : automatique quand le lien de présentation est posé ou remplacé ; retrait = rien ; sans compte relié = rien, la régie le voit | `/api/setlist/presentation`, `push/send` | S |
| 3 | **Structure « coup d'œil »** — **S1 à S3 codées le 14/09/2026 sur go** | **Bandeau** en tête de chaque chant de la vue partitions, **à la place de la ligne « ORDRE » actuelle** : structure abrégée (I, C1, C2…, Pr, R, P, Inst, F, Pm, Dp, « ×2 »), **nuance sous chaque étape**, notes et transitions ; **sections uniques** en dessous (chaque section une fois), réglage par appareil **activé par défaut** ; **batteurs** = bandeau seul, sans paroles ni accords ; **Dp** = étape « Dernière phrase » dans l'éditeur (section source + N dernières lignes, aperçu), **matérialisée comme une vraie section du chant adapté** (`contentOverride` + `sectionOrigins`, mécanisme du mode Adapter ; badge « Version modifiée » masqué quand seul un Dp a été ajouté — tranché le 14/09/2026) ; **menu d'affichage** de la vue partitions à trois positions « Ordre joué / Sections uniques / Structure seule », mémorisé par appareil, défaut « Sections uniques », « Structure seule » présélectionné si le rôle mémorisé du mode louange est Batteur ; **table d'abréviations** : I · C1 C2… · Pr · R · Po · P · Pm · F · Tag · Dp · ×2, sections « autre » = nom écrit ; **Pm** = pont musical (instrumental) ; abréviations françaises partout, même en 中文 ; **mode louange inchangé** (ordre joué, le Dp y apparaît comme une section). Règles des sections uniques et du bandeau : § 7. **Codé directement, résultat montré à Christelle par Timothée** | `PartitionView.tsx`, `SongView.tsx`, `JianpuStructureStrip.tsx`, `SetlistFormRows.tsx`, `formItems.ts`, `editSource.ts`, `ListView.tsx`, `SetlistOutline.tsx`, `sectionSteps.ts`, `history.ts` | M |
| 3 bis | **Planning de la scène avant Noël** (Christelle et Alice, 14/09/2026 à 18:37) — **position tranchée le 14/09/2026** : avant le look, parce que la scène se réserve dès novembre | Nouvel onglet **« Scène »** du planning, **rempli dans l'app** (pas de Google Sheet : « c'est plus simple directement sur GCCLouange ») — premier planning saisi dans l'app ; modèle visuel = onglet Campus, **deux volets** : (1) **Entraînements** : créneaux sur scène par jour (date, heure de début et de fin, groupe — entraînement franco, louange 25, chants EDD, spectacle… —, responsable, note), posés par tout membre connecté, modifiables par leur auteur et les admins, un créneau pris reste visible de tous avec son groupe ; (2) **Passage le jour J** : ordre de passage du jour de Noël (numéro, groupe, titre ou chant, durée, responsable), tenu par Alice (coordination) et les admins. Réservé aux connectés (nominatif). Sans rappel push dans un premier temps. Paris détaillés en § 3.K | nouvel onglet `src/app/planning/scene/` (déclaré dans `src/components/planning/PlanningTabs.tsx`), nouvelle collection Firestore + `firestore.rules` + `access.ts` (en double), `serviceColors.ts` (couleur d'onglet, fichier gelé : à valider) | M |
| 3 bis | **Programmes de scène, onglet « Noël »** — **codé dans la nuit du 14 au 15/09/2026**, refait en onglet unique le 15/09 (`spec-programme-scene.md`), 27 tests × 3 appareils, non commité, à valider ; vit dans la nouvelle **section « Évènements »** (tranché le 15/09/2026) | Un onglet par programme (nom, jour J 24/12/2026, réservations d'octobre au 20/12), affiché ou masqué par la coordination (rôle « événement » = Alice, + admins) ; volet **Entraînements** = dimanches (« Scène libre » si vide), créneaux 17:00–18:00 par défaut, Quoi / Qui en dur, refus des chevauchements + alerte des deux auteurs si un conflit passe ; volet **« Programme Noël »** = ordre de passage numéroté, à la main ; rappels fondus dans ceux du lot 1c ; après le 20/12 le programme seul | `planning/programme/[id]`, `planning/programmes`, `PlanningTabs`, `access.ts` + `firestore.rules`, `api/scene/conflit`, cron `reminders`, admin (pôle) | M |
| 3 ter | **Version perso d'un chant dans une setlist** (Timothée, 14/09/2026 soir) — **spec `spec-version-perso.md` tranchée le 14/09/2026 soir (position 3 ter, une retouche d'une section répétée touche toutes ses répétitions en V1, libellés), go donné le soir même, V1 + V2 + V3 codées le 15/09/2026 (18 tests × 3 appareils), à valider en local ; `firestore.rules` à publier** | Chaque musicien se fait **sa version** d'un chant de la setlist : sections choisies et ordonnées (C R P une fois chacune), accords et paroles retouchés, pour lui seul, **dans cette setlist seulement**, sans toucher la structure ni la version de la présidence (liste, bandeau, PDF, lien de présentation, copie des paroles inchangés) ; ses accords et paroles peuvent être **partagés sous son nom** (« Version de Christelle ») et choisis par les autres, chacun gardant son choix ; la structure perso ne se partage jamais ; le mode louange suit la version choisie et ma structure ; « Adapter » reste l'outil de la présidence. Trois tranches : V1 accords et paroles, V2 structure, V3 partage et sélecteur | sous-collection `setlists/{id}/versions/{uid}` + `firestore.rules` + `access.ts` (en double), `SetlistDetailClient.tsx`, `PartitionView.tsx`, `blocks.ts`, `PerformanceMode.tsx`, `SectionStructureEditor` réutilisé | M |
| 4 | **Nouveau look** (chantier 5) | Direction visuelle à rechoisir (sobre, moins fade, moins « document ») ; **nom « GCC »**, menu par sections ; toutes les pages, mis en ligne d'un bloc ; pages d'administration au nouveau style sans réorganisation — **planche du 15/09/2026** : trois directions (A Réglages, B Musique, C Crème relevée), fondations communes et sept décisions dans `spec-look.md`, planche https://claude.ai/artifact/3AXs4eYYCedEAYa8bgW8zL ; **tout tranché le 15/09/2026 au soir** (A Réglages, vignettes teintées, accent rouge du logo réservé aux boutons pleins, police système, onglets Louange · Planning · Évènements · Moi, page « Moi », grand titre replié, sombre noir pur, pilule d'outils du chant : détail `spec-look.md` § « Ce qui est construit », plan `tasks/plan.md`, six tranches T1–T6) ; **go donné le 15/09/2026 au soir, T0–T6 codées le jour même, à valider en local** (voir § 1) | tout le site ; `docs/audit-ui-apple-design.md` | L |
| 5 | **Export PDF** (chantier 6) — **spec `spec-export-pdf.md` écrite le 16/09/2026 après entretien (§ 3.N), go donné et codé le jour même (§ 1)** | Choix au téléchargement : **classique / couleurs par section / compact** (bandeau + sections uniques) ; pour un chant et pour la setlist. La « demande via GCC » de Christelle = couleurs par section | `SongPDF.tsx`, `SetlistFullPDF.tsx` | M |
| 6 | **Évènements** (nouveau module) — **spec écrite le 15/09/2026 (`spec-evenements.md`), 19 questions tranchées, **go donné le 15/09/2026, codé le jour même** (36 tests × 3, suite 663 verte), non commité, à valider** | Calendrier public (agenda par mois, rien de nominatif), fiche complète (titre, type sport / loisir / musique / église / info, pour toute l'église ou une section, dates, lieu, description, liens, images, places, contact), créée par la coordination ou par les détenteurs du droit d'annonces pour leur section ; **inscription avec compte + invités** (nombre), sans compte au choix de l'organisateur (nom + invités, via le serveur), « Complet » sans liste d'attente ; **évènements annuels** dupliqués à la main ; **QR code** (bibliothèque `qrcode`) ; push à la création + rappel la veille aux inscrits, préférence « Évènements » ; **annonces fusionnées** (type info épinglé, migration par bouton admin, badge transféré, entrée Annonces retirée) | section `/evenements` (public), `/evenements/[id]`, `/evenements/scene`, routes `api/evenements/*`, `notify-evenement`, cron, admin, `access.ts` + `firestore.rules` | L |
| 6 bis | **Look de l'onglet Évènements** (maquette de Timothée, 16/09/2026 : liste avec état d'inscription, fiche avec bannière et bouton plein, vue organisateur avec panneau des inscriptions, formulaire réordonné) — **spec écrite puis go le 16/09/2026** (`spec-evenements-look.md`, quatre recommandations retenues) ; **L1–L6 codées le 16/09/2026** (L6 : même carte blanche sur ordinateur, téléphone et tablette), non commité, à valider en local | `EvenementCard`, `EvenementClient`, `Inscriptions`, `EvenementForm` ; aucun champ nouveau | M |
| 7 | **Tâches par pôle** (nouveau module) — **spec `spec-taches.md` écrite le 16/09/2026 après entretien (§ 3.N), go donné et codé le jour même (§ 1)** | Pôles : **DA, Média, Orga, Louange, Événement**. Tâche = pôle, responsable, échéance, état, lien (fond Canva…) ; **rappel d'échéance** via le cron quotidien ; **chaîne** : tâche marquée faite → le pôle suivant est notifié (DA → régie). Cadré par un entretien à part | nouveau module | L |
| 8 | **Nouveaux membres et 中文** (chantier 7) — **spec `spec-nouveaux-membres.md` écrite le 16/09/2026 après entretien (§ 3.N), go donné le jour même ; A1–A4 codées le 17/09/2026 (§ 1), A5 après validation du look** | Accueil à la première connexion (nouveau style), guide plus visible, textes restés en français ; d'autant plus utile que l'assemblée entière arrive | onboarding, `/guide`, locales | M |
| 9 | **Harmonie : aides à la réharmonisation** (Timothée, 17/09/2026) — **go pour le lot entier le 17/09/2026 au soir ; H0 (69 fiches) écrit, H1 · MV · 简谱 · H2 · H3 · H4 codés le jour même** (`spec-harmonie.md`, « Avancement ») | Pour les **pianistes et guitaristes** (planning) et les admins : catalogue **« Harmonie »** (12 familles, 60 fiches et plus, 12 sensations × 7 moments × niveau, piano / guitare, capo, diagrammes, « Par où commencer », tous les exemples du répertoire) ; **« Idées d'harmonie »** sur un chant (règles automatiques « À vérifier en jouant », 5 puis « Voir plus », « Essayer dans Ma version », « Appliquer à la setlist » pour une modulation, « Ne marche pas sur ce chant ») ; **Ma version : « Seulement ce passage »** ; **retoucher un accord sur un scan 简谱** (Ma version et Adapter) ; idées de l'équipe ; transitions entre chants. Jamais en mode louange, aucun son. Sept lots : H0 fiches → H1 catalogue → MV → 简谱 → H2 suggestions → H3 idées → H4 transitions | `src/app/harmonie/`, `src/lib/harmonie/`, `src/components/harmonie/`, `content/harmonie/`, `docs/harmonie/`, `setlistVersions.ts`, `JianpuSheet.tsx`, `SongView.tsx`, `PartitionView.tsx`, `access.ts` + `firestore.rules` | L |
| 10 | **Suppression groupée des setlists** (Christelle, 18/09/2026) — tranché le 18/09/2026, **codé le 18/09/2026** (`spec-suppression-groupee.md`, `b2f180f`) | Bouton « Sélectionner » en tête de la liste des setlists ; cases à cocher sur les seules setlists qu'on a le droit de supprimer (les siennes, tout pour un admin) ; « Supprimer (3) » avec confirmation qui **nomme** les setlists. Aujourd'hui on ne supprime que depuis la fiche (`SetlistDetailClient`, menu ⋯) | `setlists/page.tsx`, `SetlistCard.tsx`, `firebase/setlists.ts` | S |
| 11 | **Inscription externe (Google Forms)** (Christelle, 18/09/2026) — tranché le 18/09/2026 | Champ « Lien d'inscription externe » sur un évènement : rempli, le grand bouton de la fiche devient « S'inscrire » et ouvre le formulaire (l'app ne compte ni places ni inscrits) ; le **QR continue de pointer vers la fiche GCC**, pas vers le Forms (l'affiche fait entrer dans l'app). Le champ `liens` existe déjà mais n'est pas un bouton d'inscription | `types/evenement.ts`, `EvenementForm`, `EvenementClient`, `agenda.ts` | S |
| 12 | **Noël / Pâques : archivage et bascule automatiques** (Timothée, 18/09/2026) — tranché le 18/09/2026 | Après le jour J, l'onglet affiche **7 jours** « Noël, c'est passé » sans programme ni réservations, puis **s'archive** ; s'il existe un autre programme dont les réservations sont ouvertes, l'onglet **bascule dessus** et prend son nom. Alice garde Afficher/Masquer. **Un seul programme à la fois conservé** parce que `overlaps()` ne compare que les créneaux du programme courant : deux onglets simultanés laisseraient deux groupes réserver la scène à la même heure sans alerte | `SceneClient.tsx`, `lib/scene/dimanches.ts` | S |
| 13 | **Tâches : rythme annuel, « en cours », relances** (Christelle, 18/09/2026) — tranché le 18/09/2026 | Rythme **« an »** ajouté à semaine / 2 semaines / mois (pas de bouton « dupliquer » : la tâche se regénère) ; trois états par échéance **À faire → En cours → Terminé** ; une tâche en cours reste dans la notification groupée du matin (« En cours depuis 3 jours ») **sans notification supplémentaire**, et **seulement après l'échéance dépassée** (règle du lot 1c). Aujourd'hui : fait / pas fait, rappels J-3, J-1 et **le lendemain** de l'échéance (rien le jour même, `messages.ts` l. 40-46), au responsable ou à tout le pôle | `types/tache.ts`, `lib/taches/*`, `cron/reminders` | M |
| 14 | **Tâches ↔ évènements** (Christelle, 18/09/2026) — tranché le 18/09/2026 ; **go de Timothée le 19/09/2026 sur les lectures (a) et (e) de l’audit** : champ `evenement` facultatif sur la tâche + bloc « Tâches » sur la fiche, et glissement des échéances à la duplication (pas de champ « J-14 », pas de modèle, pas de back office) ; **codé le 19/09/2026** (`e13662e`, `spec-taches-evenements.md`, 15 tests × 3 appareils), à valider en local | Lien **à sens unique** : une tâche peut pointer un évènement, avec une échéance **relative au jour J** (« J-14 ») ; bloc « Tâches » sur la fiche, visible des seuls membres d'un pôle, avec « Nouvelle tâche » pré-remplie ; dupliquer un évènement annuel propose de **dupliquer ses tâches**, échéances recalculées. Pas de « back office » séparé : la page *Tâches* est déjà réservée aux pôles | `types/tache.ts`, `EvenementClient`, `/taches` | M |
| 15 | **Petit déj dans l'app** (Christelle + Timothée, 18/09/2026 : « si c'est pas google sheets* » → « Le faire sur le site ») — tranché le 18/09/2026 ; **révisé le 03/10/2026, devenu le lot U3** (§ 3.U ; `spec-petit-dej.md` révisée le 04/10/2026 : inscriptions seule source, plus de repli sur le Sheet, écrivains de la Table et admins posent et retirent des lignes pour d'autres ; ce qui suit dans cette ligne est l'état du 18/09) | **Compte obligatoire** (« faut les forcer un peu à s'inscrire »). **Pas de compteur de places** : un dimanche est « Libre » ou porte une équipe ; s'inscrire ajoute une ligne pré-remplie à son nom, **réécrivable** (« Famille Chung ») ; chacun retire **sa** ligne, un admin n'importe laquelle. Notif du **mercredi** fondue dans le rappel du matin, seulement si le dimanche est libre, préférence « Petit déj » activée par défaut avec « Ne plus recevoir » dans le corps. Fusionné dans l'onglet **Table** (pas de 9ᵉ onglet). L'app fait foi, le Sheet reste lu en repli | `planning/table`, nouvelle collection Firestore, `reminderMessage.ts`, `notifPrefs` | M |
| 16 | **Organigramme, source des pôles** (Timothée, 18/09/2026 : « et aussi avoir un organigramme et tout ? ») — tranché le 18/09/2026 | Les 13 teams de l'onglet **ORGANIGRAMME** du Sheet (Orga, Comité Franco, DA, Médias, Développement, Régie, Traduction, Théologie, Événementiel, Décoration, Accueil J1, Louange, EDD), tenues **dans l'app** avec référent, membres et mention « en essai » ; placer quelqu'un dans une team **lui donne le pôle** (fin du cochage à la main). La matrice **TEAM MUSICIENS** n'est **pas** ressaisie : elle est **calculée** depuis `serviceRoles` (même information, 28 noms × 8 groupes), cases cliquables vers les fiches. Entrée « Équipes » dans *Moi*, pas un onglet de Planning | `/moi`, nouvelle page Équipes, `types/user.ts`, `access.ts` + `firestore.rules` | L |
| 17 | **[G1–G3 codés le 18/09/2026 ; G4, G5, G6 codés le 19/09/2026 : tous les plannings se remplissent dans l'app et s'exportent en CSV ou en PDF ; affichage trimestre par trimestre depuis le 18/09 au soir]** **Planning en grille dans l'app** (Timothée, 18/09/2026 : « on ouvre maintenant ») — tranché le 18/09/2026 ; **planche cliquable publiée et VALIDÉE le 18/09/2026** (« Le planning comme ça c'est OK ») : https://claude.ai/artifact/BFqAet6GiSsY5z3FyX4LLn — la forme est arrêtée, spec `spec-planning-grille.md` | Trois tranches : **(1) grille en lecture** (`Franco_Louange` affiché comme le Sheet, Christelle écrit toujours dans Google, risque nul) ; **(2) écriture sur le seul Culte Franco** (import initial par bouton admin, rattachement des noms par `planningName`, liste des non-rattachés ; export **CSV** ; le Sheet devient l'archive) ; **(3) les groupes et le reste**, seulement après trois dimanches sans incident. **Apparence** : grille complète sur ordinateur et tablette, **une carte par dimanche sur téléphone** (option B, 11 colonnes ne tiennent pas dans 390 px). **Droits** : nouveau champ `plannings: string[]` sur le profil, **coché par un admin planning par planning** (« il faudrait que l'admin puisse choisir qui est autorisé à modifier les plannings et lesquels »), sur le modèle de `annonces` et `notify` ; les autres **lisent seulement** — qui n'est pas dispo envoie un message, comme aujourd'hui (seul le petit déj permet de se retirer soi-même). **Trimestre conservé** (groupe + période + jour) en **bandeau** au-dessus d'une grille continue, sans couper en quatre. Saisie libre acceptée pour les noms sans compte (« Pasteur ZHOU »). Enregistrement **case par case**, historique nommé, **pas de fenêtre de conflit** | `planning/*`, nouvelle collection Firestore, `sheets.ts`, `types/user.ts`, `access.ts` + `firestore.rules`, admin | XL |
| 18 | **Mise en ligne, back-office coupé** (Timothée, 20/09/2026) — décisions prises le 20/09/2026, spec `spec-mise-en-ligne.md`, **attend le go** | Un interrupteur (`NEXT_PUBLIC_BACK_OFFICE`) coupe en ligne : tâches, équipes, **tout le planning en grille (lecture comprise)**, **toute la section Évènements**, scène, nouveaux blocs admin. Entrées masquées (barre du bas à quatre onglets), pages et routes en 404, planning = l'ancien tableau `PlanningTable` lu dans le Sheet seul, rappel du matin réduit aux services. Annonces retirées. **Après** le look 5C1 (`spec-look.md`, § 20/09/2026, tranches V1–V5), puis fusion dans `main` sur go explicite | `src/lib/backOffice.ts` (nouveau), navbar, barre du bas, « Moi », évènements, admin, `PlanningGrille`, `sheets.ts`, `cron/reminders`, `playwright.config.ts` | M |

Toujours vrai : **index A–Z balayable** : le balayage est codé et commité
depuis `b395745` (14/09/2026), revérifié le 15/09/2026 (Chromium, vrais
événements tactiles) ; sa **finition** (lettre visible sous le doigt, barre du
haut fixe pendant le geste, marge de défilement — décision D7 de
`spec-look.md`) a été codée dans la tranche T0 du lot 4 et commitée avec lui
(`de882b7`) : **rien ne reste**, revérifié le 17/09/2026 (18 tests verts sur
les trois appareils, `tests/songs-index.spec.ts`). Le **capo conseillé** est
**retiré** (§ 5, 17/09/2026). Idée « modifié depuis ta dernière visite ».

**Bug d'outillage — corrigé le 14/09/2026 (soir), sur le go du même soir,
exactement comme proposé ci-dessous ; `npm run lint` passe (0 erreur)** :
`npm run lint` échouait (« could not find plugin react-hooks »),
et la CI (`deploy.yml`, étape `npm run lint`) avec lui. Cause :
`eslint-config-next` 16 n'enregistre le plugin `react-hooks` que pour
`**/*.{js,jsx,mjs,ts,tsx,mts,cts}` — **pas `.cjs`** — alors que notre objet de
règles dans `eslint.config.mjs` (sans `files`) s'applique à tout fichier
linté. Depuis le 13/09/2026, les skills vendorisés apportent des `.cjs`
(`.claude/skills/brand/scripts/*.cjs`, `.claude/skills/design-system/scripts/*.cjs`) :
ESLint les linte, y applique `react-hooks/set-state-in-effect` sans plugin,
et s'arrête. Reproduit par `npx eslint --print-config
.claude/skills/design-system/scripts/generate-tokens.cjs`. **Correctif
proposé, deux lignes** : ajouter `.claude/**` (code tiers) et `graphify-out/**`
aux `ignores`, et donner à l'objet de règles `files:
["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"]` pour qu'il ne s'applique jamais là où
Next n'a pas enregistré ses plugins. Aucun effet sur le code de l'app.

Plus tard, déjà dit (14/09/2026) : **plannings remplis dans l'app** (Google
Sheets en attendant) ; **inscription au petit déj dans l'app** (Sheet en
attendant).

## 3. Demandes du 14/09/2026 — toutes tranchées

Conversation WhatsApp Timothée ↔ Christelle (responsable, guitariste).
Sondage de Christelle sur la structure « coup d'œil » : Jo et Eva
(pianistes) pour, Éloïse (guitariste) sans avis, Esther (pianiste) sans
réponse. Timothée (pianiste) suit la structure dans le mode louange.

### A. Structure « en 1 coup d'œil » → lot 3 (écran), lot 5 (PDF)

**Demande** : « avoir structure de la présidence (en abrégé ? R C1 C2… Dp) et
une ligne en dessous avec les nuances » ; « éviter de devoir slider les
partitions » ; « C Pr R P et Pm/Intro sur une seule page, ou 2 » ; « les
accords ça change pas entre un C1 et C2 ». Vue partitions **et** PDF.
Timothée : « je comptais changer ça aussi » ; batteurs : « surtout besoin de
la structure et des nuances ».

**Ce que le code montre** : vue liste = puces de structure aux noms complets ;
vue partitions = sections dépliées dans l'ordre joué, reprises imprimées en
entier, nuances sur chaque section, **une ligne « ORDRE »** (noms complets,
ordre joué) sous l'en-tête de chaque chant (`SongView.tsx`, c'est « la
structure en haut » de Christelle), et un bandeau pour les scans 简谱
(`JianpuStructureStrip`) ; mode louange = vue structure batteurs
(chantier 2) ; PDF = sections dépliées ; aucune abréviation.

**Tranché (14/09/2026, tours 4 à 6 et 8)** : bandeau + sections uniques,
réglage par appareil activé par défaut ; abréviations françaises partout ;
Dp = dernière phrase, étape dérivée définie par la présidence dans l'éditeur ;
Pm = pont musical ; batteurs = bandeau seul ; mode louange inchangé ; PDF
compact au téléchargement, avec le chantier 6.

### B. Colonne « Sainte cène » → lot 1a

**Demande** : « une colonne pour planifier une personne pour aider la
présidence lors de la sainte cène, tu peux mettre la modif pour que ça
affiche ? » — « c'est fait sur T4 ».

**Ce que la feuille montre** (CSV public, 14/09/2026) : en-tête « Sainte
cène » à l'**index 11** de `Franco_Louange`, après « Traducteur » ;
`fetchCulte` lit 0–10 ; à partir de l'index 12 les lignes T4 portent des notes
de travail → lire exactement 11. Libellé `planning.sainteCene` déjà présent
(pastille du premier dimanche du mois).

**Tranché** : service à part entière, libellé « Sainte cène », visible si
remplie, dans Mes services et les rappels.

### C. Nouvelle année du Google Sheet → réponse à Christelle, pas de code

**Demande** : « on duplique le Google Sheet et tu récupères le nouvel ID ? »
— proposition de Christelle : dupliquer **pour l'archive**, remettre à zéro
**le fichier actuel**.

**Ce que le code montre** : `SHEET_ID` fixe dans `sheets.ts` ; onglets lus par
leur **nom exact** (`Franco_Louange`, `Franco_Table_PtD`, `Paix_T1`,
`Paix _T2` — avec l'espace —, `Fidélité_Musicien`, `Bonté _T3`,
`Intergroupe`, `Interfranco`, `EDD`, `Campus_Louange`) ; dates JJ/MM sans
année, `inferYear` = année civile en cours (bascule tolérée de novembre à
février) ; rappels dédoublonnés par date complète.

**Réponse** : sa proposition marche **sans rien changer au code** : même
fichier, mêmes noms d'onglets (espaces compris), mêmes colonnes. Un nouveau
fichier par an obligerait à changer `SHEET_ID` et redéployer. `SHEET_ID`
reste en dur (rien de spéculatif). Les données de secours de `data.ts`
(2026) vieilliront : à régénérer un jour ou à retirer.

### D. Petit déjeuner sur un Google Sheet à part → lot 1b (codé le 17/09/2026)

**Demande** : « inscription directement sur un fichier Google Sheet, à part
du reste des plannings [beaucoup de gens y auront accès] ; faire apparaître
sur la page principale et envoyer des notifs de rappel comme d'hab ».
Christelle : « Sheets pour commencer ».

**Ce que la feuille et le code montrent** : le petit déj existe déjà dans
`Franco_Table_PtD` (vers la colonne R : « PETIT DÉJEUNER 2026 · DATE · NOM ·
DATE », ex. « 25/01 · Charlie & Isabelle »), **jamais lu**. `fetchSheet` lit
n'importe quel fichier public : second identifiant + parseur ; noms
multiples avec « & » via `splitNames`.

**Tranché** : accueil « Ce dimanche » + Mes services + rappels, pas d'onglet ;
fichier et colonnes à recevoir de Christelle. **Plus tard : inscription dans
l'app.**

**Repris le 17/09/2026** — Timothée : « le lot 1b sans le sheet ». On ne
l'attend plus : le bloc « PETIT DÉJEUNER » de `Franco_Table_PtD` est lu tel
qu'il est (deux paires DATE / NOM, noms écrits « A & B »). Le fichier à part,
s'il arrive, ne changera que `parsePetitDej`.

### E. Rappels par service → lot 1c

**Demande** : Timothée : « des notifs spécifiques pour chaque service, qui
envoie un message différent » — Christelle : « oui !! ».

**Ce que le code montre** : cron quotidien (`/api/cron/reminders`, 08:00 UTC,
seul cron déclaré, Hobby = 2 max), **même texte** « Tu sers demain (…) » pour
tous les services, **Prépa. Table comprise** (contrairement à ce qui a été dit
à Christelle : elle est déjà rappelée si la personne a un compte au bon nom
de planning). Le cron connaît service et rôle (`servantsForDate`).

**Tranché** : **une seule notification** par personne et par échéance, qui
liste ses services avec le rôle (deux notifications le même jour seraient
intrusives) ; échéances inchangées J-7, J-3, J-1 ; titre « Rappel de
service » ; la liste des noms sans compte **existe déjà** dans
l'administration (« Planning sans compte »), rien à construire.

### F. Pôle événement → lot 6

**Demande** : nouveau pôle (sport, loisir, musique en semaine) ; T4 géré par
Steph sur un Google Sheet ; à terme organiser et planifier dans l'app, QR
code vers le calendrier, inscription ; « les participants doivent-ils tous
avoir un compte ? ».

**Ce que le code montre** : rien pour les évènements ; existent annonces,
plannings (Sheets), page `notifier`, rôles par catégorie.

**Tranché (tours 1 à 3)** : vrai module dans l'app (pas de lecture du Sheet
de Steph) ; rôle « événement » + admins ; fiche complète ; inscription avec
compte + invités, sans-compte au choix de l'organisateur ; calendrier public
sans compte ; QR vers le calendrier fourni par l'app.

### G. Évènements annuels de l'église → lot 6

**Tranché** : même calendrier, type « église », visibles sans compte, en
général sans inscription.

### H. Tâches internes par pôle → lot 7

**Demande** : tâches répétitives et réunions par pôle ; « selon la date
butoir, une notif ; quand DA a terminé le fond PPT, ça notifie la régie »
(« pas de transfert d'image, juste un lien texte ») ; « que tout le monde
soit autonome ».

**Tranché** : module à part après les évènements ; rappel d'échéance via le
cron + chaîne « fait → pôle suivant » ; pôles DA, Média, Orga, Louange,
Événement (les services du dimanche restent des services du planning).

### I. « Demande via GCC pour pouvoir télécharger… » → lot 5

**Tranché** : c'est l'export PDF avec les sections en couleur, pour un chant
ou une setlist — déjà prévu (chantier 6).

### J. Remarqué en route

- « Prépa. Table du Seigneur » = **les personnes qui mettent les tables pour
  le déjeuner à l'église** (Timothée, 14/09/2026). La feuille
  « Préparation table déjeuner » dit la même chose : libellé conservé.
- Noms d'onglets fragiles (`Paix _T2` avec espace) : à dire à Christelle
  avant la remise à zéro annuelle.

### K. Planning de la scène avant Noël (18:37) → lot 3 bis (proposé)

**Demande** (Christelle, 14/09/2026 à 18:37, « j'en ai discuté avec Alice
puisqu'elle gère les entrainements/ordre de passage pour noël ») : « avoir sur
GCCLouange la possibilité de planifier les entrainements sur scène avant
noël. Comme la scène est très prisée en cette période (entrainement franco,
entraîneur louange 25, chants EDD, spectacle..) c'est mieux si on a un
planning qui permet à tous de planifier et voir quand il y a des créneaux
dispo sur scène » ; « si tu peux t'inspirer de l'onglet campus avec 2
volets : entrainements et passage le jour J ça serait top » ; « ça pas obligé
de passer par un sheets, c'est plus simple directement sur GCCLouange je
pense ? ».

**Ce que le code montre** : l'onglet Campus (`src/app/planning/campus/page.tsx`)
lit l'onglet `Campus_Louange` du Google Sheet (`fetchCampus`) et l'affiche en
deux volets « Louange / Répétition », groupés par jour, en lecture seule. Tous
les plannings du site sont lus depuis Google Sheets ; rien n'est saisi dans
l'app. L'écriture depuis l'app existe pour les setlists, les profils et les
annonces (Firestore en REST, `firestore.rules` + `access.ts`) : c'est le
modèle à suivre. Aucune notion de lieu ni de ressource (« la scène »)
n'existe.

**Tranché par la demande elle-même** : dans l'app, pas de Sheet (c'est le
premier des « plannings remplis dans l'app » déjà annoncés le 14/09/2026) ;
deux volets ; modèle visuel = Campus ; visible et remplissable par tous les
membres connectés.

**Tranché par Timothée le 14/09/2026 : les sept paris ci-dessous acceptés
tels quels**, puis entretien « grill » pour le reste :

1. **Qui pose un créneau** : tout membre connecté, avec son nom et son
   groupe ; seuls l'auteur et les admins le modifient ou le retirent.
   Variante : seulement les responsables (rôles de service).
2. **Chevauchements** : un créneau qui en chevauche un autre est refusé à
   l'enregistrement (la scène est unique) ; le créneau pris s'affiche avec
   son groupe et son nom. Variante : simple avertissement.
3. **Ordre de passage** : tenu par Alice et les admins. Alice reçoit le rôle
   « événement » du lot 6, créé dès maintenant (un seul champ, cf. § 7
   constat 12 : ne pas inventer un « coordinateur » de plus), sans rien
   d'autre du lot 6. Variante : admins seulement, Alice passe par Timothée.
4. **Durée de vie** : un « programme » (titre « Noël 2026 », date du jour J,
   période de réservation) créé par un admin ; l'onglet Scène montre le
   programme en cours et se réutilise chaque année (Pâques, spectacle…).
   Variante : Noël 2026 seulement, en dur.
5. **Rappels** : aucun push dans un premier temps ; plus tard, le cron
   quotidien pourrait rappeler « ta répétition sur scène est demain ».
6. **Place dans l'ordre** : lot 3 bis, avant le look — la scène se réserve
   dès novembre 2026 et le look est de taille L sans direction choisie ; la
   page sera reprise au nouveau look avec les autres. Variante : après le
   look.
7. **Onglet** : « Scène » à côté de Campus dans le planning, avec sa couleur
   dans `serviceColors.ts` (fichier gelé : ajout à valider) ; « Mes
   services » et les rappels ne le listent pas.

**Entretien « grill », tour 1 (14/09/2026, réponses de Timothée)** :
- Créneau : début et fin libres au quart d'heure, sans durée maximale ;
  réservable n'importe quand dans la période du programme (pas de plages
  d'ouverture).
- Deux listes de choix pour un créneau ou un passage : **Quoi** (Séance
  louange, Chant, Danse, Sketch, Spectacle) et **Qui** (EDD 小班, EDD 中班,
  EDD 大班, EDD 高班, Gp Bonté, Gp Fidélité, Gp Paix, Gp Amour, Gp Joie,
  Franco, 敬拜团).
- Jour J : **pas d'horaire ni de durée**, seulement l'ordre — « l'ordre de
  la brochure, digitalisé, pour avoir le déroulement sous la main ».
  Glisser-déposer accepté mais peu utile. Titre du volet : **« Ordre de
  Passage jour J »**, boutons « Entraînements » / « Jour J ».
- Chevauchement : refus côté client accepté ; si deux créneaux passent
  quand même à la même seconde, **notifier les deux auteurs**.
- Créneaux passés masqués (lien pour les voir). Couleur indigo `#3f51a3`.
  Champ `poles` avec la valeur « événement ».
- **Rappels voulus** (révise le pari 5) : prévenir le créateur de
  l'entraînement, ou les profs de la classe EDD concernée, « même principe
  que les notifications envoyées à la personne qui sert cette semaine ».
- Vue du volet Entraînements : maquette jetable des deux dispositions
  publiée (liste par jour / grille de la semaine, trois largeurs), à
  trancher au tour 2.
- Non compris au tour 1, reposés au tour 2 : pouvoirs d'Alice (Q7),
  plusieurs programmes (Q10) ; sans réponse : limite par groupe (Q12).

**Tour 2 (14/09/2026) — recommandations toutes acceptées, plus une règle** :
- **Les entraînements n'ont lieu que le dimanche** (Timothée). Un créneau se
  pose sur un dimanche de la période du programme, pas sur une date libre.
- Vue du volet Entraînements : **liste par jour (A)** partout, maquette vue
  (grille B écartée, possible plus tard).
- Listes Quoi / Qui **en dur dans le code**. Créneau = dimanche, début, fin,
  quoi, **un ou plusieurs qui** (cases à cocher), note d'une ligne
  facultative, auteur affiché. Passage du jour J = quoi, qui, titre libre.
- Rôle « événement » (Alice) = coordination complète : crée et modifie le
  programme, tient l'ordre de passage, déplace ou retire n'importe quel
  créneau (élargit le pari 4).
- **Un seul programme à la fois** ; après le jour J il reste affiché
  « terminé » jusqu'au programme suivant.
- Chevauchement passé malgré le refus client : détection **immédiate**
  (relecture après enregistrement, route serveur qui notifie les deux
  auteurs, push + cloche) et créneau marqué en rouge pour tous.
- **Rappels** fondus dans les rappels regroupés du lot 1c (J-7, J-3, J-1) —
  un dimanche, la ligne d'entraînement rejoint celle des services du même
  jour ; destinataires = l'auteur + les membres ayant un rôle dans le « qui »
  (Franco = Culte Francophone ; 中班 大班 高班 ; Gp Paix, Fidélité, Bonté) ;
  EDD 小班, Gp Amour, Gp Joie, 敬拜团 n'existent pas dans l'app → auteur
  seul. Rien à la création du créneau.
- Aucune limite par groupe. **3 bis se code avant 3 ter** (échéance Noël).

**Tour 3 (14/09/2026)** :
- L'onglet s'appelle **« Noël »** (pas « Scène »). Lecture de Claude, à
  confirmer : l'onglet porte le nom court du programme en cours (« Noël »),
  et « Scène » quand il n'y a pas de programme — le programme reste
  réutilisable.
- **Le jour J ne se réserve pas** ; il n'est pas un dimanche : **24 décembre
  2026**. La liste des entraînements ne montre que les dimanches de la
  période.
- Horaire pré-rempli **à partir de 17 h** (17:00–18:00, modifiable au quart
  d'heure).
- Sans réponse : dimanches vides affichés « Scène libre » (recommandation
  prise, à confirmer dans le récapitulatif).

**Tour 4 (14/09/2026, après le récapitulatif)** :
- Période de réservation : **d'octobre 2026 au dimanche 20 décembre**
  (dernier dimanche avant le 24). Douze dimanches.
- Le second volet s'appelle **« Programme Noël »** (plus « Jour J »).
- **À partir du lundi 21 décembre**, le volet Entraînements disparaît et
  l'onglet affiche directement le programme de Noël.
- Dimanches vides affichés « Scène libre » : **confirmé**.
- Nom de l'onglet suivant le programme : pas compris, reformulé au tour 5.

**Tour 5 (14/09/2026)** : « Le programme pour Noël on peut l'ajouter et le
modifier à la main ? » (oui, coordination) ; « des onglets qui s'affichent
et qui se cachent et Alice peut les activer ou non, pour pas trop tout
encombrer ». Lecture retenue, **à confirmer** : un onglet par programme,
nommé comme lui, affiché ou masqué par la coordination ; sans programme
affiché, pas d'onglet ; onglet « Programmes » pour la coordination.
Remplace « un seul programme à la fois » et « reste affiché terminé jusqu'au
suivant ». Spec : `spec-programme-scene.md`. **Go donné le 14/09/2026 (soir)** ; codé dans
la nuit (voir § 1 et § 6).

### L. Version perso d'un chant dans la setlist (Timothée, soir) → lot 3 ter (proposé)

**Demande** (Timothée, 14/09/2026 soir, dans l'app) : « Est-ce que ce serait
possible dans la setlist, qu'on modifie à notre guise seulement pour
l'utilisateur qui a choisi de changer ce qui est affiché, par exemple C R P
avec les accords et les paroles, sans que ça modifie la structure que la
présidence a choisie ». Entretien en quatre tours : c'est **choisir quelles
sections voir et dans quel ordre, et aussi retoucher les accords et les
paroles pour soi seul, ou bien les partager** ; partager = **une version à
mon nom que les autres voient et peuvent choisir**, chacun gardant la sienne
(pas un remplacement de la version commune) ; portée = **cette setlist
seulement**.

**Ce que le code montre** : tous les réglages de la vue partitions sont par
appareil (`localStorage`) ; le seul moyen de changer accords, paroles ou
structure est de modifier la setlist pour tout le monde (mode Adapter,
éditeur) ; les données perso par compte existent déjà (annotations du mode
louange, Firestore) ; toutes les vues passent par `itemAst` +
`resolveStructureOverride`, donc substituer deux champs d'un item suffit.
Détail : `spec-version-perso.md`.

**Tranché par Timothée (14/09/2026, soir)** : lot **3 ter**, avant le look
(mêmes fichiers que le coup d'œil, page reprise au nouveau look avec les
autres) ; en V1, une retouche dans une section répétée **touche toutes ses
répétitions** (hypothèse simplificatrice de la spec, d'abord refusée puis
confirmée : « je me suis trompé, c'était bien comme tu avais fait ») ;
libellés « Ma version », « Version de Christelle », « Présidence »,
« Partager ma version », « Sections ». **Go donné le 14/09/2026 (tard) ;
les trois tranches sont codées le 15/09/2026, à valider en local**
(avancement dans la spec).

### M. Lot 6 Évènements — entretien du 15/09/2026 → `spec-evenements.md`

**Déclencheur** : après la section Évènements du lot 3 bis, Timothée : « je
pense que tu peux coder tout ce qui est en rapport avec les évènements » ;
confirmé comme le lot 6, à faire avant 3 ter et le look. Deux tours (13 + 6
questions), toutes les recommandations acceptées : agenda par mois ; tout
public sauf les noms ; deux onglets (Calendrier public, programme connecté) ;
inscription compte + invités (nombre), fermeture au début, Complet sans liste
d'attente ; sans compte = nom + invités via le serveur ; liste des inscrits
pour organisateur / coordination ; champ « pour » (église ou section) qui
reprend le rôle des annonces ; push à la création si coché, rappel la veille,
préférence « Évènements » ; fusion des annonces avec migration par bouton
admin ; annuels dupliqués à la main ; QR code par bibliothèque ; organisateur
= créateur + contact libre ; droit d'annonces existant = création pour sa
section ; dates de fin facultatives ; passés sur trois mois ; barre du bas
inchangée. **Go pas encore donné.**

### N. Lots 5, 7 et 8 — entretien du 16/09/2026 → trois specs

**Déclencheur** : Timothée, 16/09/2026 : « Fait le 5, 7 et 8 », puis « si
besoin pose-moi des questions avec le skill grill me pour que ce soit plus
précis sur les specs ». Aucune spec n'existait : lu comme le départ des
specs, pas comme un go de code (règle du go par lot, § « Mode de travail »). Deux tours (Q1–Q23
puis Q24–Q33), **toutes les recommandations acceptées**.

- **Lot 5** (`spec-export-pdf.md`) : fenêtre « Quel PDF ? » (chant : Classique ·
  Couleurs par section ; setlist en vue partitions : + Compact), dernier choix
  retenu par appareil ; nuancier gris aussi dans le classique (constat 20) ;
  couleurs par section = comme l'écran ; compact = « Sections uniques »
  imprimé, en couleurs, un chant par page, bandeau au-dessus des scans ; pas
  de PDF « structure seule ». **Écart relevé en écrivant la spec** : l'écran
  « couleurs par section » est un cadre fin sans fond, accords en noir — pas
  l'encadré teinté décrit en Q3 ; la spec suit l'écran, à confirmer.
- **Lot 7** (`spec-taches.md`) : pôles DA, Média, Orga, Événement cochés par
  un admin, Louange = avoir un rôle de service ; tâche = titre, pôle,
  responsable facultatif, échéance (jour), faite / à faire, lien, note,
  « prévenir » ; répétition semaine / deux semaines / mois, une fois ratée
  disparaît quand la suivante arrive ; tous les connectés voient, les membres
  du pôle agissent ; **cible « régie » (constat 12) = la régie du service
  choisi le dimanche qui suit l'échéance, d'après le planning** ; rappels J-3,
  J-1, lendemain, dans la notification du jour ; « Nouvelle tâche » au
  responsable ; réunions = évènements réservés au pôle, sans inscription,
  rappel la veille au pôle ; « Mes tâches » dans Moi, entrée « Tâches » sur
  ordinateur, pas de sixième onglet.
- **Lot 8** (`spec-nouveaux-membres.md`) : accueil de 5 écrans (bienvenue,
  onglets, rôle, notifications, guide), vu une fois par compte, tous les
  comptes ; guide mis à jour (Évènements, scène, version perso, coup d'œil,
  Moi ; Annonces retirées), liens « Comment ça marche ? », écrans vides qui
  disent quoi faire ; captures sur téléphone **après validation du look** ;
  tout traduit sauf l'administration ; planche de relecture pour un
  sinophone (nom à donner).
- **Organisation** : le look est commité avant (`de882b7`) pour garder un
  commit par lot ; ordre 5 → 7 → 8.
- **Remise des specs (16/09/2026)** : Q3 « identique à l'écran » confirmé
  (cadre fin, accords noirs) ; lot 7 : « une personne qui n'est pas connectée
  ou qui n'est pas dans un pôle ne voit pas les tâches des pôles », puis
  **chacun voit les tâches de ses pôles** (admins : tout), filtrage côté
  serveur ; lot 8 : messages push du serveur dans la langue du destinataire ;
  **Timothée relit lui-même le 中文**. **Go : « Go pour tous les lots 5, 7
  et 8 »** → codés à la suite, un commit par lot, testés par Timothée
  ensuite.

### O. Avant / après dans l'historique des setlists (Timothée, 17/09/2026) → `spec-historique-avant-apres.md`

**Mots de Timothée** : « Pour le système d'historique des modifications c'est
possible de mettre en évidence ce qui a été rajouté et enlevé par rapport à la
structure précédente ? avoir un avant après ».

**Ce que le code montre** : une entrée d'historique ne garde que des phrases
(« Structure de … modifiée »), aucun état d'avant ni d'après ; les entrées déjà
écrites ne pourront pas en avoir.

**Tranché le 17/09/2026** : avant / après pour **la structure de chaque chant
et la liste des chants** (« Les deux ») ; en plus, **les notes seulement**
(« juste les structures, plus les notes »). Nuances, transitions, 升调, accords
et paroles adaptés gardent leur phrase seule. Q1–Q4 de la spec (quelles
notes, chant déplacé, ce qui est ouvert d'office, marques) : **« ok pour les
recommandations, go »** (17/09/2026). **H1–H3 codées le jour même** (captures
regardées), non commitées, à valider en local. Le soir : abréviations en double
(deux « Intro ») jugées « pas très grave » ; contre-épreuve des tests, test du
mode Adapter, suites relancées ; **go pour les fusions** (H4 : l'ordre mélangé
traité comme un chant, notes avec avant / après, nuances et transitions en
phrase seule), codé le soir même. 25 tests × 3 appareils.

### P. Harmonie : aides à la réharmonisation (Timothée, 17/09/2026) → `spec-harmonie.md`

**Mots de Timothée** : « Pour les musiciens (pianiste et guitariste) j'aimerais
mettre à leur disposition des aides pour qu'ils fassent des réharmonisations,
pour pouvoir ajouter du nouveau dans les chants. Soit une liste exhaustive de
tout ce qu'ils peuvent faire en progressions d'accords avec la sensation
associée (épique, tension…), soit, en fonction du chant, des recommandations
pour améliorer / réharmoniser / ajouter un petit plus. »

**Ce que le code montre** : 371 chants, tous avec accords et tonalité ; le
site sait situer un accord en degré (transposition) ; « Ma version » existe
mais une retouche touche toutes les répétitions ; aucune IA, aucun diagramme,
aucun son ; l'instrument n'est connu que par les plannings ; le site ne
connaît pas la mélodie ; sur un scan 简谱, chaque accord imprimé est repéré mais
n'est relié à aucun accord du `.cho`, et le 升调 ne s'y voit pas.

**Tranché le 17/09/2026** (entretien en sept tours) : former **et** inspirer
un dimanche ; préparation et répétition, **jamais en mode louange** ; **aucun
son** ; bilingue. **Les deux** : catalogue d'abord (12 familles, dont voicings,
rythme harmonique et boucles pour la prière libre ; notes tenues, épurer et
jouer à deux écartés), **le plus complet possible (60 fiches et plus)**, fiches
séparées par instrument sur une base commune, diagrammes, capo, « Par où
commencer », tous les exemples du répertoire ; puis suggestions par chant par
**règles automatiques** + **idées de l'équipe**. Accès : **pianistes et
guitaristes** (plannings) + admins. Fiches écrites par Claude, **validées par
Timothée famille par famille**, catalogue ouvert au fur et à mesure.
Modulation : « Appliquer à la setlist » (升调 existant). **Ma version apprend
« Seulement ce passage »** (« avant même que l'équipe le demande »). **Scans
简谱 : toucher un accord pour le changer, l'effacer ou en ajouter un**, dans Ma
version et Adapter. Sept lots, H0 → H1 → MV → 简谱 → H2 → H3 → H4. Les
trois questions ouvertes de la spec sont tranchées le jour même, propositions
acceptées : dans une version partagée, le dernier passage reste le dernier et
les autres se repèrent par leur rang ; chants les plus chantés comptés dans le
navigateur ; degrés en chiffres (1 4 5 6m b7).

### Q. Conversation Christelle du 17→18/09/2026 → lots 10 à 17

**Mots de Christelle** (WhatsApp, nuit du 17 au 18/09/2026, transmise en
captures par Timothée le 18/09) :

- **Cours de théologie** : « on pourra aussi s'inscrire via l'onglet évènement
  mais c'est ce que je trouvais que c'était mieux de pouvoir mettre un lien
  cliquable vers google forms ou sheets » ; « y'a un QR code que tu peux mettre
  sur les affiches ».
- **Lieu** : « possibilité que pour le lieu, si on met une adresse ça sort une
  liste déroulante d'adresse jsp s'il faut une api google maps ou quoi ? »
- **Petit déj** : « si c'est pas google sheets* » → Timothée : « Le faire sur le
  site » ; « du coup tout le monde doit se créer un compte alors ? » → « faut
  les forcer un peu à s'inscrire » → « ouais » ; « le petit déj, pas tout le
  monde est chaud pour faire ».
- **Tâches** : « les tâches c'est tjrs les mêmes à dupliquer et à remettre à la
  bonne date butoir de l'an prochain » ; « ça envoie notif au pôle concerné pour
  rappel de réaliser la tâche » ; « dès qu'il a fait il peut cliquer que c'est en
  cours ou terminé » ; « tant que c'est en cours, y'a des notifs ».
- **Tâches et évènements** : « faudrait voir si c'est mieux ou pas de relier »
  → Timothée : « je pense que c'est mieux » ; « les events annuels apparaissent
  aussi dans le calendrier event mais ils auront pas tous des inscriptions
  (genre 1e mai inscription, noel pas besoin, paques non plus) » ; « selon le
  profil si on est “interne” bah on peut ajouter des taches fin voir la vue back
  office/outil ».
- **Setlists** : « dans les setlist privés possibilité d'ajouter une
  fonctionnalité de supprimer sans forcément aller dans la setlist ? genre d'ici
  j'ai un bouton de suppression groupée ».
- **Lancement** : QR code affiché par les présidents de groupe, présentation aux
  groupes, « quand t'aurais la version 2.0 ? » ; « si y'a des choses à ajouter
  c'est ce mois qu'il faut le faire ».

**Mots de Timothée** (18/09/2026) : « Dit moi ce qu'il reste à faire […] il faut
faire en sorte que tout ce qui a été décidé puisse être fait sur le site » ;
« je vais lui montrer en local sur mon mac d'abord » ; « on ouvre maintenant
dans l'app » (plannings) ; « est ce que tu peux faire en sorte que le planning
qu'on fait sur le site ait la même apparence que le google sheet qu'on a
aujourd'hui. Et aussi avoir un organigramme et tout ? » ; « il faudrait que
l'admin puisse choisir qui est autorisé à modifier les plannings et lesquels » ;
« il faut que t'utilises tous les skills qui sont à ta disposition ».

**Ce que le code montre (18/09/2026)** :

- Le champ `liens` d'un évènement affiche déjà des liens cliquables, mais aucun
  n'est un **bouton d'inscription** ; le QR (`QrCodeLink`) pointe vers la fiche.
- Les rappels de tâche existent (J-3, J-1 et **le lendemain** de l'échéance —
  rien ne part le jour même, `lib/taches/messages.ts` l. 40-46 ; la ligne « jour J »
  de ce document était fausse, corrigée le 18/09/2026) et vont **au responsable, ou
  à tout le pôle** quand la tâche n'en a pas (`cron/reminders`, l. 113) : « notif
  au pôle concerné » est déjà fait. Manquent le rythme **annuel** (`Rythme` =
  semaine / 2semaines / mois) et l'état **en cours** (`Fois` = faite, ou rien).
- Aucun lien entre une tâche et un évènement.
- Une setlist ne se supprime que depuis sa fiche (`SetlistDetailClient`, menu ⋯).
- Le petit déj est **lu** dans `Franco_Table_PtD` (lot 1b), jamais écrit.
- `reservationsClosed` fait **déjà** disparaître les entraînements après le
  dernier dimanche avant le jour J ; rien ne se passe **après** le jour J,
  l'onglet reste jusqu'à ce qu'Alice le masque. `overlaps()` ne compare que les
  créneaux **du programme courant**.
- Le profil porte déjà des droits attribués par un admin, `annonces: string[]` et
  `notify: string[]` : le modèle exact demandé pour les plannings.
- `serviceRoles: Record<string, ServiceRole[]>` est **la matrice TEAM MUSICIENS**
  du Sheet, colonne pour colonne (28 noms × 8 groupes).
- L'onglet **ORGANIGRAMME** (`gid=496690710`) n'est **pas lu** : `sheets.ts` ne
  connaît que les 8 onglets de planning. `Franco_Louange` = 11 colonnes ×
  ~52 dimanches, coupé par trimestre ; les onglets de groupe portent l'horaire
  dans leur en-tête (« GROUPE PAIX · Janvier à Mars 2026 · Dimanche de 13h à
  14h30 ») et des noms fragiles (`Paix _T2`, `Bonté _T3`).

**Tranché (entretien « grill » en cinq tours, 18/09/2026, Q1–Q30)** : voir les
lots 10 à 17 de la partie 2. Les points qui ne se lisent pas dans un lot :

| # | Décision |
| --- | --- |
| Q1 | La V2.0 est **montrée en local sur le Mac de Timothée** d'abord, pas déployée dans l'urgence. `main` est à **25 commits** derrière `ui/apple-design` et la branche n'est pas poussée : rien de tout cela n'est en ligne. |
| Q2 | **QR code du site écarté** : « je vais créer un QRCode moi-même ». |
| Q5 | **Autocomplétion d'adresse abandonnée** (« on abandonne ça ») : ni API Google Maps, ni suggestion des lieux déjà saisis. Le lieu reste un champ libre. |
| Q7 | Relance d'une tâche « en cours » : **pas de notification supplémentaire** (règle du lot 1c), seulement une ligne dans le rappel du matin, après l'échéance. Proposition acceptée contre la lettre de la demande (« tant que c'est en cours, y'a des notifs »). |
| Q26 | Le Planning **reste à 8 onglets** : petit déj fondu dans « Table », organigramme sorti dans *Moi* sous « Équipes ». |
| Q28 | **Pas de fenêtre de conflit** sur la grille (« si on fait tout dans l'app on a pas besoin de ça ») : enregistrement case par case, l'historique nommé suffit à retrouver une modification écrasée. D'autant que seuls les autorisés écrivent. |
| Q29 | **Ordre** : 10 → 11 → 12 → 13 → 14 → 15 → 16 → 17, du plus court au plus long, un commit par lot. Décidé par Claude sur « fait ce que tu penses est le mieux ». |
| Q30 | **Planche cliquable** de la grille (ordinateur / téléphone) **avant** la spec du lot 17, pas avant les lots courts. |

### R. Demandes de Timothée du 19/09/2026 → audit, lot cohérence, lot 17 G4–G6, lot 14, look

**Mots de Timothée** : « J'aimerais savoir si toutes les fonctionnalités que je t'ai
demandées sont bien faites. J'ai l'impression qu'il y a des choses qui manquent, comme
l'exportation en CSV […] Fais un audit du code. Dis-moi les incohérences […] je voulais
lier les évènements et les tâches ensemble […] J'ai vu qu'il y avait des features qui ne
fonctionnent pas » ; puis « Normalement les règles sont publiées maintenant. Corrige » ;
« pour le planning il faudrait pouvoir modifier tous les plannings sur le site et pouvoir
les exporter en CSV ou en PDF » ; « en étant Admin, je ne pouvais pas enregistrer les
modifications que j'avais faites » ; « Corriger tous les problèmes du site » ; « pour les
idées d'harmonie il faudrait pouvoir avoir des fiches sur le site » ; « il faut que le
site bug le moins possible même quand il y a du monde de connecté » ; sur le look : « on
va partir sur 5. Verre […] mais je trouve qu'il y a trop de blocs / pastilles », puis « Je
pense partir sur 5C mais ça manque un peu de relief ».

**Ce que le code montrait** : 1 626 tests verts, mais G4 / G5 / G6 du lot 17, le lot 14
et le lot 15 sans code ; cinq bugs réels (dont `saveProfile` qui remplaçait le document
entier) ; l'enregistrement de la grille refusé tant que les règles `plannings/*` n'étaient
pas publiées, avec un message qui parlait de « droit retiré » ; le catalogue Harmonie
joignable seulement depuis l'onglet Chants ; neuf affirmations des docs contredites.

**Tranché et fait le 19/09/2026** : lot cohérence (`e2d4c54`) ; lot 17 G4, G5, G6 ;
Harmonie dans Moi et dans le menu du compte ; docs remises d'aplomb. **Lot 14** : go sur
les lectures (a) et (e) du rapport (champ `evenement` sur la tâche + bloc « Tâches » sur
la fiche ; glissement des échéances à la duplication), les lectures (b), (c), (d) restent
écartées. **Look** : piste « Verre · Encre » (5C) retenue, dérivés 5C1 / 5C2 / 5C3 publiés,
choix attendu avant toute spec. **Restent à trancher** : lot 15 (petit déj, spec prête),
tonalités mineures, les six écarts assumés du rapport, la mise en ligne (push, fusion
dans `main`), et la tenue en charge (quotas Firestore, lecture du Sheet).

### S. Retours de Timothée du 27/09/2026 (captures iPhone)

1. **Texte derrière les barres** (navbar, barre d'outils) → V8 de `spec-look.md`, option B
   tranchée sur planche, go donné, codé, commité et poussé le 27/09/2026.
2. **Texte agrandi, la page glisse à gauche et à droite** et 3. **accord de fin de ligne au
   niveau des paroles** (fr) : régressions de `dda9a9a` (26/09, David, « infi - nie » →
   « infinie » accords masqués). Go donné, corrigé le 27/09/2026 en gardant sa fonction
   (`tests/lignes-accords.spec.ts`), commité et poussé le 27/09/2026.
4. **Fusions et Dernière phrase (Dp)**, signalé le même jour, diagnostiqué, **tranché le
   27/09/2026** (quatre décisions, `docs/spec-fusions-dp.md`), **prévu la semaine suivante** :
   une fusion à structure mélangée ignore « Structure seule » (toujours l'ordre joué) ; pas de
   Dp sur une fusion (choix du lot 3, « absent = pas de Dp (fusions) ») ; la liste écrit
   « other » pour une Dp créée avant `226da23` ; un chant ouvert depuis la setlist perd sa
   version adaptée (Dp et mode Adapter), le lien ne la transmet pas.

### T. Demandes de Timothée du 01/10/2026

1. **Go pour les fusions et la Dp** (« Fait la spec ») : T1 à T4 de `spec-fusions-dp.md`
   codées le jour même, non commitées, à valider en local (§ Avancement de la spec).
2. **Idées d'harmonie absentes sur les chants fusionnés** : un bouton par chant de la fusion,
   même feuille qu'un chant seul, en lecture (T5 de `spec-fusions-dp.md`). Revient sur
   « pas de suggestions sur les fusions » du lot 9.
3. **Des cours dans Harmonie, validés par chacun à son rythme**, d'après son document
   « Cours Complet de Théorie Musicale pour Musiciens de Louange » (Claude Docs, 29/09/2026) :
   spec `docs/spec-cours-harmonie.md`, questions à trancher, pas de code avant le go.
4. **Les sons du piano sur le site, d'après un tableau XLSX** : le fichier déposé
   (« 20260709 Liste Maîtres de stage 09072026.xlsx ») est une liste de maîtres de stage en
   pharmacie, sans aucun son ; rien n'en a été lu au-delà des en-têtes. En attente du bon
   fichier (et du modèle de clavier).
5. **有一位神 : « le .cho et le .json ne sont pas sur la même gamme »**. Le .cho est en D, le
   scan est la version « C调 » de la gravure (original en D). Défaut réel, pas propre à ce
   chant : les pages ne passaient de tonalité au calque que si elle différait de celle du
   .cho, alors que le calque transpose depuis la tonalité gravée. Les **14 scans** gravés dans
   une autre tonalité que leur .cho montraient donc leurs accords d'origine dans la tonalité
   du .cho (page du chant, vue partitions, mode louange, PDF). Corrigé le 01/10/2026
   (`originalKey`, `tests/jianpu-tonalite-cho.spec.ts`), non commité.

**Suite du 02/10/2026** (commité le 02/10/2026, avec les correctifs du jour) :
- **Cours** : les 10 questions tranchées (chapitre = leçon, « J'ai fini », ordre libre,
  **pianistes et guitaristes**, progression vue par soi **et les admins**, texte dans le dépôt
  validé d'office, 中文 plus tard, en ligne). Go : C0, C1, C2, C4 codées
  (`spec-cours-harmonie.md` § Avancement). **Annexe 25 retirée** (« on le fera pas »).
  `firestore.rules` (`coursProgres`) **à publier**.
- **Sons du piano** : le bon fichier, `RD2000 Catalogue Sons.xlsx` (Roland RD-2000). Spec
  `spec-sons-rd2000.md`, questions tranchées (dans Harmonie, pianistes + admins, MIDI affiché,
  le classeur reste la source). « Fais tes recherches et corrige les incohérences » : copie
  corrigée contre la doc Roland (1 141 cellules, notes ★ intactes, MIDI vérifié sur les 1 155
  sons) et `RD2000 corrections.md` ; six points à confirmer. Go : S0 à S4 codées.
- **Les 14 scans** (« corrige ça ») : les 3 dont un 简谱 existe dans la tonalité du .cho sont
  remplacés (你是我的一切 D, 好喜欢与你在一起 Bb, 敬拜的心 F ; calques certifiés, numéros des
  étiquettes gardés) ; pour les 9 autres, Timothée : « il te suffit de transposer le JSON » —
  c'est ce que fait l'affichage depuis le 01/10 ; 从心合一 et 无价至宝 laissés. ⚠ Une retouche
  d'accord déjà posée sur l'un des 3 scans remplacés se lirait décalée (texte stocké dans
  l'ancienne tonalité gravée) : à vérifier dans Firestore.
- **Relevés du 01/10 corrigés** : mot coupé par un accord sur téléphone (« dou » / « leurs »,
  `ChordLine` regroupe les morceaux d'un mot), `**` bruts dans une idée d'harmonie (rendue comme
  la fiche), PDF d'une fusion dont un chant manque (chaque page garde sa structure).

### U. Demandes de Timothée du 03/10/2026 → Back-Office, grands écrans, petit déj, prototype

**Mots de Timothée** : « Mets à jour la branche par rapport au main. Le planning du petit déjeuner.
Toute la partie back-office dans un nouvel onglet/nouvelle partie du site. Avec un dashboard,
calendrier etc… Pour avoir une vue globale de ce qui se passe et de ce qu'il y a à faire. Faire en
sorte que le Dashboard soit personnalisable, avec des widgets et tout. Dans le Back-office, ajouter un
onglet pour voir quels chants apparaissent le plus dans les setlists, avec le nombre de fois, le
pourcentage etc… Je veux aussi que tu modifies les prototypes, le texte doit être en vecteur. » ;
puis « Faire en sorte que la version sur ordi du site prenne toute la place qu'il y a sur l'écran du
responsive, pour tablette aussi, il faut changer la disposition des pages » ; « il faut que tu me
proposes des idées de design avant de tout coder […] sous forme d'artefact ou sur figma » ; « Avant de
coder quoi que ce soit j'ai besoin que tu me montres tous les design ».

**Fait le jour même** : `main` fusionné dans la branche (`1d2c140`, 11 commits, sans conflit ; typage,
lint, 378 chants valides, `back-office-coupe` 70 verts × 3) ; doublons iCloud supprimés ; prototype
Figma refait **en texte vectoriel** sur les trois pages (images sans texte + calques texte Inter /
Noto Sans SC / Atkinson / Andika posés au pixel, flou sous la barre du bas ; 85 + 85 + 84 écrans),
chaîne rangée dans `scripts/figma/` (README) ; **planche des designs** publiée :
https://claude.ai/artifact/1d4ZW7Y9NVHcsLB9YrrbrA (14 écrans au départ, 34 dans la version 7 du soir,
tableau de bord manipulable ; générateur dans `scripts/planche/`).

**Tranché par l'entretien (deux tours)** :
- Petit déj = **lot 15** (`spec-petit-dej.md`), avec deux changements : les inscriptions deviennent la
  **seule source** (la case de la grille « Table » les affiche ; écrivains du planning Table et admins
  ajoutent ou retirent des lignes ; plus de secours par le Sheet).
- Une partie **« Back-Office »** (nom choisi par Timothée), visible de tout responsable (au moins un
  droit), chacun n'y voyant que ses modules ; elle reprend tâches, équipes, planning en écriture,
  gestion des évènements, scène, notifier, et **toute l'ancienne page Admin** (plus de section Admin),
  plus trois nouveautés : tableau de bord, calendrier, statistiques des chants. Sur téléphone et
  tablette en portrait : **sélecteur d'espace « App ↔ Back-Office »**.
- **Tableau de bord** : disposition par personne enregistrée sur son compte, défaut selon le rôle ;
  ajouter, retirer, réordonner (glisser **et** boutons), tailles, réglages par widget ; 10 widgets.
- **Calendrier** : toutes les sources activables + « Seulement moi » ; Mois (ordinateur, tablette),
  Agenda (téléphone) ; lecture, création depuis un jour, déplacement en glissant (évènements, tâches,
  créneaux de scène, réunions de pôle ; confirmation, « Prévenir les inscrits »).
- **Statistiques des chants** : **admins seulement** ; setlists publiées passées, un chant compté une
  fois par setlist, fusions comptées, transitions ignorées ; nombre, %, dernière fois, tonalité la plus
  jouée, tendance ; filtres période, service, langue, présidence ; « Jamais joués », « À redécouvrir ».
- **Grands écrans** : Chants = liste et recherche à gauche, partition et tous les réglages à droite ;
  avant de choisir, « Choisis un chant » et, pour un connecté, les chants de ses prochaines setlists ;
  Setlist = sommaire à gauche, **toutes les partitions à la suite** à droite (copier-coller), page
  « Modifier » gardée ; **2 colonnes seulement en mode louange** (un chant en 简谱 reste tel quel) ;
  tablette : barre du bas en portrait, barre latérale repliable en paysage ; lecture plafonnée vers
  1 440 px, grilles pleine largeur.
- Mise en ligne : tout sur `ui/apple-design`, puis validation, **retrait de l'interrupteur** et fusion.
- Ordre : petit déj → navigation grand écran → Chants et Setlist en deux volets + mode louange →
  Back-Office (sélecteur, modules, Admin fusionnée, tableau de bord) → statistiques → calendrier.

**Retours sur la planche (soir)** : **piste A** (une seule barre latérale), **réductible en icônes**
sur ordinateur comme sur tablette ; **iPad paysage = ordinateur**, à l'identique ; **téléphone et
tablette portrait = même modèle**, la tablette en plus grand ; **menu du Back-Office à 8 entrées** ;
les setlists montrées sur la page Chants suivent **la règle de l'onglet Setlists** (`canSeeSetlist`) ;
**barre du bas du Back-Office personnalisable** sur téléphone et tablette portrait (4 onglets au choix
plus « Plus », enregistrés sur le compte ; la barre de l'App reste fixe) ; **widget Calendrier** en
trois tailles (S les prochains jours, M la semaine, L le mois), sources réglables.

**Décisions de la réunion de l'équipe (transmises le soir) et troisième tour** :
- **Évènements** : le Sheet « [2026-2027] Calendrier des événements »
  (`12FxK1sMrk08bFrVnL7BjCTJd6FXTqvRXyZoyDYhgPU8`) fait foi jusqu'en décembre 2026 ; le calendrier de
  l'app le lit et se met à jour quand il change. **À partir de janvier 2027, les évènements se font
  sur le site**, sans import.
- **Planning 2027 dans le Back-Office** : colonnes et horaires de 2026 repris, **dates posées toutes
  seules** (tous les dimanches de l'année).
- **Export des plannings au modèle du Sheet** (celui de `SHEET_ID`, surtout les groupes) : **PDF et
  .xlsx**, **tous les plannings**, chacun au modèle de son onglet ; **logo de l'église** sous son nom,
  **pas de bas de page**.
- **Réservations de la scène** dans le Back-Office : la coordination **définit la saison** (dates
  d'ouverture et de fermeture, jours, plages horaires, durée d'un créneau, qui réserve) ; pas de
  validation de chaque demande.
- **Réunions** (pôles **et équipes de l'organigramme**) : une section **« Sujets à aborder »** (tout
  membre en ajoute jusqu'au début ; l'auteur, l'organisateur et les admins en retirent ; l'organisateur
  les ordonne et coche « traité ») ; **les sujets non traités restent en rouge**, et à la création
  d'une nouvelle réunion on propose de **les reprendre** (oui : importés ; non : ils restent en rouge
  dans l'ancienne) ; **lien Google Doc du compte rendu** collé par toute personne de la réunion ou un
  admin, les membres prévenus par une ligne du rappel du matin ; rappel la veille, dans le rappel du
  matin.
- **Mise en ligne** : rien avant la fin ; la scène part en même temps que tout le Back-Office.
- **Ordre des lots** (remplace celui des deux premiers tours) : scène → planning 2027 et export →
  petit déj → navigation grand écran → Chants et Setlist en deux volets + mode louange → Back-Office
  (sélecteur, modules, Admin fusionnée, tableau de bord) → statistiques → calendrier → évènements sur
  le site en janvier 2027.

**Demande du 04/10/2026** : « il faudrait aussi revoir l'onglet de création des setlists propose moi
des idées. et pour les setlists, retire setlist B, C et F, propose moi autre choses à la place ».
Planche version 8 (44 écrans) :
- **Setlist sur téléphone et tablette portrait** : A, B, C, D et F écartés ; restent E (la liste qui
  s'ouvre) et G (Liste et Partitions reliées) ; nouvelles : **H, le sommaire en tête** (une seule page :
  la liste complète en haut, les partitions à la suite, pastilles qui descendent à la section,
  « ↑ Sommaire » en fin de chant ; le grand écran empilé), **I, deux étages** (liste en haut, partitions
  en bas, poignée à trois crans), **J, vue d'ensemble** (pincer la partition la rétrécit en cartes avec
  les premières lignes). Toutes gardent les fonctions des vues Liste et Partitions.
- **Créer une setlist** (l'éditeur, `SetlistForm.tsx`) : une entrée **« Pour quel service ? »** (les
  prochains services sans setlist d'après le planning, préremplis ; « Autre setlist » ; « Repartir d'une
  setlist passée », la duplication qui existe déjà), puis trois pistes : **1, la bibliothèque à côté**
  (recherche et filtres à gauche, setlist à droite, glisser pour ajouter, réglages dépliés sous le
  chant), **2, les réglages du chant à droite** (la setlist reste une liste courte ; tonalité,
  structure, notes de section, fusion dans un volet à droite, en feuille sur téléphone et tablette),
  **3, modifier sur la setlist même** (mode modification, « + » entre deux chants, partition à jour en
  direct). Les chants passent avant le formulaire ; idées en plus : filtres langue, thème, tempo ;
  « joué le … » dans la recherche (option) ; « Fusionner avec le chant suivant » à la place du mode
  « Sélectionner » ; les chants déjà pris restent visibles, marqués « Dans la setlist ».

**Tranché le 04/10/2026 (quatrième tour)** :
- Setlist sur téléphone et tablette portrait : **G, Liste et Partitions reliées** (toucher un chant
  ouvre les partitions à ce chant ; « Liste » ramène à la même ligne ; glisser d'une vue à l'autre).
  E, H, I et J écartées.
- Éditeur : **piste 3 écartée** ; Timothée veut voir **une fusion des pistes 1 et 2** (planche
  version 10 : bibliothèque à gauche, setlist au milieu, réglages du chant à droite ; feuilles sur
  téléphone et tablette ; pistes 1 et 2 gardées à côté pour comparer).
- **« Pour quel service ? »** retenu comme entrée de la création.
- **Pas de « joué le … »** dans la recherche des chants (les statistiques restent aux admins).
- La fusion passe par un bouton **« Fusionner »** (à la place du mode « Sélectionner »).
- Retenus aussi : filtres langue, thème et tempo ; chants déjà pris gardés dans la recherche avec
  « Dans la setlist » ; aperçu des premières lignes ; « + » entre deux chants sur ordinateur.
- L'éditeur devient le **lot 5 bis**, juste après « Chants et Setlist en deux volets ».

**Tranché le 04/10/2026 (cinquième tour, fin de l'entretien)** :
- Éditeur de setlist : **piste 2** (la setlist à gauche, les réglages du chant à droite ; la
  bibliothèque s'ouvre à droite pour ajouter des chants ; feuilles sur téléphone et tablette). La
  fusion des pistes 1 et 2 et la piste 1 sont écartées.
- **« Fusionner »** : on choisit les chants à fusionner (pas d'office le chant suivant) ; le bouton
  remplace le mode « Sélectionner ».
- Barre latérale : **sur tablette en paysage, toujours réduite** (icônes) ; dans l'éditeur, réduite
  d'office sur un écran d'ordinateur de moins de 1 440 px (question posée pour la fusion à trois
  colonnes : à revoir dans la spec avec les deux colonnes de la piste 2).
- Écrans réunions, réservations de la scène et export avec logo : **validés**.
- Évènements jusqu'en décembre 2026 : l'app **relit le Sheet à chaque ouverture**, comme le planning.

**Suite** : specs lot par lot, dans l'ordre : scène → planning 2027 et export → petit déj →
navigation grand écran → Chants et Setlist en deux volets + mode louange + setlist G → éditeur (5 bis)
→ Back-Office → statistiques → calendrier → évènements sur le site en janvier 2027. Chaque lot : spec,
validation de Timothée, go explicite, code et tests Playwright sur les trois appareils, commit sur
demande. À préciser dans les specs : où commence « Fusionner » (réglages du chant, liste) ; si la barre
latérale de la tablette paysage peut se déplier à la demande. La planche montre encore la fusion, la
piste 1 et un iPad paysage à barre dépliée, désormais écartés : à aligner aux lots 4 et 5 bis.

**Specs écrites le 04/10/2026** (aucune validée, aucun go ; soumises à Timothée une à une, dans l'ordre ;
chacune finit par ses questions ouvertes, avec une recommandation) :

| Lot | Spec | Questions |
| --- | --- | --- |
| U1 scène, saison de réservation | `spec-scene-saison.md` | 6 |
| U2 planning 2027 et export PDF / .xlsx | `spec-planning-2027.md` | 11 |
| U3 petit déj (ex-lot 15, révisée) | `spec-petit-dej.md` | 8 |
| U4 navigation grand écran | `spec-navigation-grand-ecran.md` | 8 |
| U4 bis toutes les pages en grand (écrite le 05/10/2026, d'après la planche version 17) | `spec-pages-en-grand.md` | 5 |
| U5 Chants et Setlist en deux volets, mode louange 2 colonnes, setlist G | `spec-deux-volets.md` | 9 |
| U5 bis éditeur de setlist | `spec-editeur-setlist.md` | 10 |
| U6 Back-Office | `spec-back-office.md` | 14 |
| U7 statistiques | `spec-statistiques.md` | 7 |
| U8 calendrier | `spec-calendrier.md` | 9 |
| U9 évènements sur le site en janvier 2027 | `spec-evenements-2027.md` | 5 |

Réponses proposées aux trois points laissés aux specs : « Fusionner » commence dans les réglages du chant,
là seulement, et ouvre le choix des chants (U5 bis, Q1) ; la barre de la tablette paysage se déplie à la
demande, par-dessus la page, et se referme après le choix (U4, question 1) ; l'éditeur ne réduit plus la
barre d'office (U5 bis, Q2 : deux colonnes tiennent dès 1 280 px barre dépliée). **Planche alignée** :
version 11 (31 écrans : fusion, piste 1 et iPad à barre dépliée retirés, piste 2 sur iPad paysage ajoutée),
puis les écrans manquants de la piste 2 (bibliothèque, choix des chants à fusionner, liste sur téléphone).

**Tranché le 04/10/2026 (suite)** :
- **U2 validée, go** : réponses 1, 2, 4 à 11 « oui » (bibliothèque `write-excel-file` ajoutée ; export au modèle
  du Sheet à la place du CSV et de l'ancien PDF ; nom chinois de l'église en Ma Shan Zheng ; heures « 13:00 » ;
  Table en un tableau par trimestre ; dates d'Interfranco, Intergroupe et Campus qu'on peut retirer ; en-tête
  des groupes sur tous les exports ; colonnes Percussion et Cours ajoutées) ; la 3 tombe : **le chantier sera
  en ligne avant le 01/12/2026**.
- P1 (dates du Sheet) codé et commité en local (`b483d9d`), **pas poussé** : « je t'ai pas dit de push sur le
  main » — le correctif part sur `main` seulement quand Timothée le demande.
- **Coder toutes les specs, avec des agents en parallèle** (« Lance plusieurs agents si besoin pour coder les
  autres specs en même temps », « crée des agents pour coder les specs plus rapidement ») ; une question ouverte
  sans réponse prend la recommandation de sa spec, comme pour U2. Chaque agent code dans une copie à part
  (`git worktree`, ports de test à lui) ; son travail revient dans le dossier de Timothée **non commité**, pour
  qu'il teste en local ; aucun push. Vagues : U1, U2, U4 d'abord ; puis U3 (après U2), U5 et U5 bis (après U4),
  U6 (après U4) ; puis U7 et U8 (après U6) ; U9 en dernier.
- **Prototypes Figma après le code**, pas avant (« je veux que tu codes d'abord les specs et après tu fais les
  prototypes figma pas l'inverse ») : capturés sur le site codé, texte en vecteur, comme le 03/10.
- **Accueil sur grand écran** (« qu'est ce que tu as prévu pour la page d'accueil en mode ordinateur et paysage
  tablette ? ») : rien n'était prévu (Planning › Accueil restait une colonne de 672 px). Pistes dessinées sur la
  planche, version 14 : **A** « Ce dimanche » et « Pour moi » côte à côte (recommandée), **B** grille de cartes
  « pour moi » d'abord, **C** la colonne d'aujourd'hui ; ordinateur et iPad paysage. Choix attendu.
  Version 15 (« revois peut-être les dispositions en mode portrait tablette et téléphone ») : A et B aussi en
  tablette portrait (deux colonnes : prochain service et setlist côte à côte, puis « Ce dimanche » ; la page
  tient presque dans le premier écran) et sur téléphone (page entière, trait au bas du premier écran), plus le
  téléphone d'aujourd'hui pour comparer. Sur téléphone, **A** ramasse « Pour moi » en une carte (prochain
  service et setlist, « Ensuite » reste dans Mes services) pour que « Ce dimanche » entre dans le premier
  écran ; **B** garde les cartes complètes et résume « Ce dimanche » en une carte. Groupes et EDD : une ligne
  par groupe dans A et B, le détail reste dans leur onglet. Sans service à venir, « Pour moi » disparaît.
- **Toutes les pages en pleine largeur** sur ordinateur et iPad paysage (« il faudrait que toutes les pages du
  site ait une version ordinateur qui prend toute la taille de l'écran pareil pour l'ipad en paysage ») : les
  pages hors des specs (Setlists, Mes services, Moi, profil, guide, évènements, Harmonie, équipes, Mes tâches,
  connexion, contenu du Back-Office) sont dessinées sur la planche ; une spec de plus, **U4 bis — toutes les
  pages en grand**, suivra le choix des designs, à coder après U4. Règle proposée : une liste passe en deux volets
  (liste + détail), une lecture garde une colonne lisible accompagnée d'un sommaire, les grilles prennent toute la
  largeur, plus de colonne étroite au milieu de l'écran.
  Planche version 16 (05/10/2026, 82 écrans) : 36 écrans en rangées R8 à R14, chaque page sur ordinateur, iPad
  paysage et tablette portrait (un volet qui utilise la largeur) ; téléphone inchangé. Pages : Setlists,
  Évènements, Harmonie (catalogue, cours, sons du RD-2000), Mes services, Mes tâches, Moi, Mon profil, Guide,
  Équipes, Connexion et inscription, Back-Office › Messages › Réception. Onze questions à trancher, une par page
  (aperçu avant d'ouvrir une setlist, « Nouvel évènement » en encre, filtres d'Harmonie, équipe dans Mes services,
  fiche d'une tâche, carte du compte dans Moi, notifications dans Réglages, captures du guide, ordre des équipes,
  titre de la connexion, filtres de la Réception).

**Tranché le 05/10/2026** (réponses à la planche version 16) :
- **Accueil = piste A** sur ordinateur, iPad paysage, tablette portrait et téléphone (« Accueil : A ; Accueil
  téléphone : A ») : « Ce dimanche » et « Pour moi » côte à côte sur grand écran ; en tablette portrait, prochain
  service et setlist côte à côte puis « Ce dimanche » ; sur téléphone, « Pour moi » en une carte (prochain service
  et sa setlist) pour que « Ce dimanche » entre dans le premier écran ; Groupes et EDD en une ligne par groupe.
- **Les onze questions des pages en grand : recommandations** (« Je suis ok pour tout ») : aperçu à droite avant
  d'ouvrir une setlist (grand écran) ; « Nouvel évènement » en encre ; filtres d'Harmonie en rangées ; équipe du
  service dans Mes services ; fiche d'une tâche à lire avec « Modifier » ; carte du compte dans Moi ; notifications
  dans Moi › Réglages (plus dans le profil) ; captures du guide refaites une fois le code fait ; Louange et EDD en
  dernier dans Équipes ; « Connexion » au lieu de « Connexion présidents de séance » ; Réception en une liste avec
  filtres « Tout · Signalements · Propositions ». Moi perd aussi Notifier et Admin, rangés au Back-Office (U6, B2).
- **Équipes refaite** (« aucun écran est aussi grand, il faudrait pouvoir slide vers la gauche et vers la droite
  pour en voir plus ») : l'organigramme tient dans la hauteur de l'écran et défile de gauche à droite.
- **Téléphone pour toutes les pages** (« il manque aussi les rendus sur téléphone pour pas mal de choses ») :
  dessinés sur la planche, avec les tablettes portrait qui manquaient (cours, sons du RD-2000, inscription).
  Planche **version 17** (05/10/2026, 115 écrans) ; spec **U4 bis** écrite (`spec-pages-en-grand.md`, 5 questions).
  Alignés au passage sur des décisions déjà prises : Mes tâches = « À faire pour moi », les pages des pôles au
  Back-Office (U6, B3) ; agenda du téléphone en cartes à bannière (maquettes du 16/09) ; accords en noir dans la
  vue par section (20/09).
- **Planche version 17 validée** (« la planche me convient », 05/10/2026) ; les cinq questions de U4 bis
  prennent leurs recommandations (verset gardé en bas de l'accueil, aperçu de setlist par l'adresse, fiche de
  tâche en page sur téléphone, tableau d'une leçon en blocs empilés sur téléphone, filtres d'Harmonie avant
  « Par où commencer »). Le design du chantier est fini ; suite = le code des specs, dans une nouvelle
  conversation (point de reprise dans la mémoire de Claude).

**Remarqué en écrivant les specs (04/10/2026), deux défauts déjà en ligne** :
- **Accords retouchés sur un scan 简谱 effacés** : `FormItem` ne porte pas `jianpuChords`, `buildSetlistItems`
  ne l'écrit pas et `updateSetlist` réécrit `items` en entier ; un enregistrement dans « Modifier » efface les
  retouches de la présidence (mode Adapter). Correctif = T1 de U5 bis, ou à part si Timothée le veut avant.
- **Services fantômes à partir du 01/11/2026** : `inferYear` (`sheets.ts:48-55`) range en novembre et décembre
  les JJ/MM de janvier et février dans l'année suivante ; le Sheet gardant 2026, « Mes services » montrera
  dès le 01/11 des services de janvier-février 2027 qui n'existent pas, et le rappel du matin en enverra dès
  le 28/12. Correctif = P1 de U2, seul à pouvoir partir sur `main` avant le reste (U2, question 2).

**Codé le 05–06/10/2026 — tout le chantier U est sur `ui/apple-design`** (`2c64fbb`, en local, rien poussé ;
consigne de Timothée : « on va tout mettre sur la branche d'abord et après on va fusionner sur le main quand je te
le dirais »). Les onze specs (U1 à U9, U4 bis, U5 bis) codées par des agents en parallèle, une branche par lot,
tests écrits avant et vus rouges ; chaque lot relu deux fois (conformité à la spec, bugs et sécurité) puis corrigé ;
intégration des 14 branches sur `lot/u-integration`, fusionnée en avance rapide. Vérifié : suite complète sur les
cinq projets (ordinateur, téléphone, tablette, tablette paysage, ordinateur 1 440) 6 453 verts, aucun échec
persistant ; `tsc` 0 erreur, lint 0 erreur, 378 chants valides, build réussi. Les deux défauts ci-dessus sont
corrigés sur la branche (P1, U5 bis T1), **toujours en ligne** tant que `main` n'a pas reçu la branche. Non faits,
comme prévu : U9 B4 (ménage de février 2027, go à part), U4 N5 (écartée par U5 bis). Décision du relevé T0 :
Timothée a voulu **les trois groupes au même modèle d'export, en gras** (Fidélité suit Paix et Bonté ; seul le nom
de l'église reste en chinois). Chaque spec dit dans « Avancement » ce qui est fait et les choix pris faute de
réponse.

**À faire par Timothée, dans l'ordre** :
1. **Publier `firestore.rules`** dans la console Firebase, AVANT de tester en local (le local écrit dans le vrai
   Firestore) : créneaux de la scène (U1), retrait d'une date choisie (U2), `petitDej/{id}` (U3), sujets, compte
   rendu, réunions d'équipe et `backOffice/{uid}` (U6).
2. Une fois, après la publication : **Back-Office › Équipes › Organigramme › « Recalculer depuis l'organigramme »** (bas de page).
3. **Tester en local** (`npm install` déjà fait, puis `npm run dev`) : scène (saison, réservations), planning 2027
   (groupes, Culte, Interfranco/Intergroupe/Campus, « Choisir », export PDF et .xlsx à ouvrir dans Google Sheets),
   petit déj (Planning › Table, Mes services), barre latérale (réduire, recharger), setlist et Chants en deux
   volets, mode louange en 2 colonnes, setlist G sur téléphone (glisser), éditeur « Pour quel service ? » et piste
   2, Back-Office (sélecteur, tableau de bord à personnaliser, barre du bas, Tâches, Évènements, réunions avec
   sujets et compte rendu, Statistiques, Calendrier), pages en grand.
4. **Sur de vrais appareils** (Chromium ne remplace pas Safari) : iPad couché (barre en feuille, glissé, voile,
   liste des chants qui ne saute pas), téléphone (glisser Liste ↔ Partitions de la setlist G).
5. **Relire le 中文** des nouveaux libellés : `planning.saison.*`, `planning.annee.*`, `planning.choisir.*`,
   `planning.petitDej.*`, `push.types.*`, `backOffice.*`, `tableauDeBord.*`, `evenements.sujets` / `reprise` /
   `compteRendu`, les lignes des rappels (`src/lib/petitdej/rappel.ts`, `src/lib/reunions/rappels.ts`), 双栏, 目录.
6. **Choix à confirmer** (pris par les agents, détaillés dans l'« Avancement » de chaque spec) : nom de l'auteur
   d'un créneau en entier ou abrégé (U1) ; 2027 visible dès la première date posée sur Interfranco, Intergroupe,
   Campus (U2) ; la carte du petit déj garde tous les dimanches du trimestre, et la ligne du mercredi part souvent
   seule (U3) ; « Retour » vers la setlist en deux volets (U5, Q16 disait sans) ; un organisateur non responsable
   ne gère plus son évènement, seule la coordination (U6) ; en grand, sans évènement de l'app, le volet de droite
   de /evenements montre la première entrée du Sheet (intégration).
7. **À la mise en ligne, sur ordre** : retirer l'interrupteur `BACK_OFFICE`, fusionner sur `main`, pousser ; puis
   la coordination règle et ouvre la saison de Noël 2026 ; « Reprendre les noms du petit déj » une seule fois
   (jamais pendant les essais en local) ; côté évènements, les trois gestes de U9 (évènements d'essai, onglets 2027
   du Sheet, annonce par « Notifier ») ; le premier mercredi, vérifier qu'il part une seule notification par
   personne.

Tests connus pour être instables (anciens, pas du chantier) : `equipes.spec.ts` « 13 équipes »,
`reunions.spec.ts` « réordonne au clavier » sur téléphone, `setlist-g.spec.ts` « Liste ramène la ligne 1 » sous
charge. Prénoms réels encore présents dans `tests/programme-scene.spec.ts` et `tests/evenements.spec.ts` (d'avant).

### V. Retours de Timothée du 06/10/2026 soir → agencement v18, scène Pâques · Noël

**Mots de Timothée** (test local du chantier U) : « Je trouve que ces pages sont super mal agencés, l'utilisation
de l'espace est pas bonne, y'a des blancs qui ne sont pas comblés » ; « y'a des problèmes de cohérences partout » ;
pour la scène : « il faudrait deux onglets, un pour Pâques et l'autre pour Noël, et dans ces onglets-là la
coordination peut lancer les réservations de créneaux » ; « il faudrait que les réunions aient leurs onglets à
eux ». Planche v18 validée (« Je suis ok pour tout »), specs `spec-agencement-v18.md` et
`spec-scene-paques-noel.md` (`ebb4d82`), go le 06/10/2026.

**Codé le 06–08/10/2026 — sur `ui/apple-design`** (`8abdf167`, en local, rien poussé). Agencement : F1–F2
(composants communs `EnTetePage`, `OngletsRail`, `Pilules`, `BoutonNouveau`, `MenuActions`, `useConfirmer`,
`DeuxVolets` en liste-carte, halo du Back-Office ; les dix `window.confirm` passent par la fenêtre du site), T1 à
T11 (Tâches, Réunions en entrée à part, Évènements, Calendrier, Planning, Équipes, Messages, Statistiques, Tableau
de bord ; dans l'App : Évènements, Chants, Setlists, Mes services, Moi, Profil, Guide, Questionnaire, Harmonie),
puis Z (`PageTitle`, `EnTeteEntree`, `FilterButtons` supprimés ; règles communes vérifiées sur toutes les pages).
Scène : P1 à P9 (règle des fêtes, onglets Calendrier · Pâques · Noël, une semaine à la fois, « Mes réservations »,
réserver / déplacer / modifier / retirer ; au Back-Office, onglet de la fête, « Lancer les réservations », toutes
les réservations, « Préparer Noël 2027 »). Onze voies relues deux fois puis corrigées, intégration sur
`lot/v18-integration`, avance rapide. Vérifié : suite complète sur les cinq projets, 8 349 verts, aucun échec
persistant (5 instables passés à la relance : `navigation-grand-ecran` ×3, `setlist-g`, menu 中文 de T2a) ;
`tsc` sans erreur dans le code versionné. Pendant le codage, les tests des écrans voisins n'ont tourné que sur
« ordinateur » (choix de Timothée du 07/10/2026 pour aller plus vite) ; l'intégration a tout repassé sur les cinq.

**À faire par Timothée** :
1. **Rien à publier dans Firestore** : `firestore.rules` inchangé ; `access.ts` ne change que les entrées de menu
   affichées (Réunions à part, B15).
2. **Tester en local** (`npm run dev`) : toutes les pages en grand (barre dépliée et réduite, iPad paysage) et sur
   téléphone ; Back-Office › Tâches, Évènements, Réunions, Calendrier (agenda), Planning, Équipes, Messages,
   Statistiques, Tableau de bord (2 colonnes barre dépliée, 3 réduite) ; Évènements › Pâques et Noël dans l'App et
   au Back-Office (lancer les réservations, une semaine à la fois, Mes réservations).
3. **Relire le 中文** listé par chaque voie dans l'« Avancement » des deux specs (dont 会议, 卡片, `planning.gestion.*`,
   `planning.semaines.*`, `planning.barre.*`, `moi.apercus.*`, `taches.*`, `equipes.*`, les six confirmations de F2).
4. **Choix tranchés le 08/10/2026** (22 questions) → `docs/spec-retouches-v18.md`, **codés la nuit du 08/10/2026**
   (lots R en deux voies, E, F ; relus et corrigés ; suite complète 8 433 verts sur cinq projets, aucun échec
   persistant ; `ui/apple-design` = `f7afad39`, rien poussé) : « Partager » et Date · Heure · Lieu sur la fiche
   d'évènement, liste-carte qui tient dans la fenêtre, agenda du Calendrier, pilules ≈ 28 px à la souris, « Les
   plus joués », heures de l'accueil, 推荐新诗歌, ordre de passage protégé ; évènements réservés à un pôle (champ
   `reunion`, visibles des membres du pôle, notification) ; Fidélité en un seul planning (Guitariste, Batterie,
   reprise de repli depuis `Fidélité_Musicien`). Rien à publier dans Firestore. **Reste à Timothée** : relire le
   中文 (分享, 链接已复制, 日期 · 时间 · 地点, 推荐新诗歌, 活动、任务或会议, 已被 {{prenom}} 修改：请重新加载, 吉他) ;
   trancher la page Chants (même règle que R3 ?), la création d'un évènement de pôle par un simple membre du pôle
   (codé : non, seulement des réunions), la reprise de la présidence depuis l'ancien planning des musiciens, le
   seuil des trois colonnes de la fiche (codé : quand la fiche est sur une colonne) ; avant la mise en ligne,
   lancer `npx tsx scripts/releve-pianistes-fidelite.ts --firestore` (le Sheet seul donne un écart, le 13/09/2026)
   et cocher « Groupe Fidélité » aux profils qui avaient le droit `fideliteMusiciens`.
5. **Lot G (08/10/2026, go) : les réunions seulement au Back-Office** — codé, relu et fusionné (`d183ea65`) : plus
   aucune réunion dans Évènements de l'App ni sur l'accueil ; leurs liens (cloche, rappels, calendrier) mènent à
   Back-Office › Réunions, ouvert aussi au simple membre d'une équipe de l'organigramme (seule entrée Réunions).
   Laissé tel quel (D30) : un choriste ou un musicien du pôle Louange implicite ne trouve plus ces réunions que par
   une notification. **Piste de Timothée à instruire** : supprimer les pôles, puisque les équipes (TEAM) de
   l'organigramme existent déjà.
5. **À la mise en ligne, sur ordre** : poser `VERCEL_DEEP_CLONE=true` dans les variables du projet Vercel (sans
   historique git, « Nouveaux au répertoire » n'apparaît pas). En ligne, les trimestres du Planning passent en rail
   gris et Prépa. Table et Campus sont calés à gauche sous le titre.

Hors dépôt : `scripts/figma/data.ts` (non versionné, Figma en pause) importe encore `parseOrganigramme`, retiré
avec les importations ; à reprendre avec les prototypes.

### W. Demandes du 08/10/2026 → chantier « équipes et groupes »

Premier retour des responsables (dupliquer dans le planning, « Ajouter une ligne » du petit déj, chants des fêtes)
et demande de Timothée (« on supprime les pôles et on garde les TEAM » ; organigrammes des groupes, comités, rôles).
Grill en cinq rondes et planche v19 faits le 08/10/2026 : **tout est dans `docs/chantier-equipes-groupes/`**
(`decisions.md`, `cartographie.md`, `maquettes/`). Quatre lots : 1 pôles → équipes, 2 organigrammes des groupes,
3 gestes du planning et petit déj, 4 chants de Noël et de Pâques. Specs à écrire, puis go. Le travail se fait dans
les sessions cloud, directement sur `ui/apple-design`.

**Lot 4 (V19FETES, `docs/spec-chants-fetes.md`)** : CF-A à CF-G codées (le 18/10/2026 : CF-D éditeur et page d'une setlist de fête, CF-E liste Setlists et interrupteur) ; reste à Timothée : publier `firestore.rules` (ordre dans l'« Avancement » de la spec) et relire le 中文.

### X. Barre de la page d'un chant (Timothée, 18/10/2026) → `spec-barre-chant.md`

« Fais-moi des propositions de dispositions, essaie d'utiliser au maximum la place que tu as sur le volet à droite de
l'écran. » Planche à trois pistes (https://claude.ai/artifact/YQ9eoxRh7CmRsAtMgZ2TNw) ; **piste A « Une barre, tout
dedans » choisie**, Q5 à Q8 tranchées sur les recommandations, **go le 18/10/2026 pour T1, T2 et T3** : rangée pleine
largeur alignée sur la partition, Vidéo · PDF · Idées sortis du menu ⋯ (ordinateur, tablettes) ; seconde rangée
d'actions sur téléphone ; partition jusqu'à 900 px en deux volets. **T1, T2, T3 codées et poussées le 18/10/2026**
(détail et écarts dans l'« Avancement » de la spec), **à valider par Timothée**.

### Y. Fermer les réservations d'une fête avant la date (Timothée, 18/10/2026) → `spec-fermer-reservations.md`

« Il faudrait donner la possibilité de fermer les réservations pour Noël avant la date de fin. » Une fois lancée, une
édition ne se fermait que par la date (et pas du tout avant son ouverture). FR1 à FR4 tranchées sur les
recommandations : « Fermer » / « Rouvrir » au Back-Office (champ `fermees`), créneaux pris gardés, état « Fermées »
pour les membres, `reservable()` bloque aussi côté règles. **FR-A codée le 18/10/2026, à valider par Timothée** :
« Fermer » / « Rouvrir » dans la vue Saison, champ `fermees`, `etatEdition`, `reservable()` (**`firestore.rules` à
publier par Timothée**), 中文 à relire (voir l'« Avancement » de la spec).

### Z. Setlist au seul créateur, corbeille, absences (Timothée, 18/10/2026) → `spec-createur-corbeille-absences.md`

Trois lots : **SC1** modifier et supprimer = le créateur seul, les autres voient et dupliquent en privé ; **SC2**
corbeille des setlists supprimées (section de « Archives », restaurer, purge à 30 jours) ; **SC3** congés et absences
saisis dans le profil, « Choisir » du planning trie Disponibles puis « Absent ». **Spec écrite ; Q1–Q3, Q8–Q9, Q11 tranchées le 18/10/2026** (admins gardent les droits, l'équipe modifie,
fêtes inchangées, absences vues et saisies par qui fait les plannings et les admins, saisie en ligne),
**go le 18/10/2026 pour SC1, SC2, SC3 sans planche**, codés par une session orchestratrice. **SC1, SC2 et SC3 codés et
poussés le 18/10/2026** (détail dans l'« Avancement » de la spec), **à valider par Timothée** ; `firestore.rules`
**à publier à la main par Timothée** (droits des setlists, corbeille, absences) ; rien en ligne.

### AA. Accès bêta au Back-Office (Timothée, 19/10/2026) → `spec-acces-beta.md` — **abandonné le 19/10/2026**

« J'ajoute les personnes dedans comme ça ils ont accès au back office en entier. » Une équipe **Bêta** dans
l'organigramme ; ses membres ont les pouvoirs d'un admin (choix **B** du 19/10/2026), Back-Office compris, même en
ligne où l'interrupteur est coupé. Seuls les trois admins fondateurs y ajoutent quelqu'un. **Spec écrite, Q1–Q4 tranchées le
19/10/2026 sur les recommandations, go le 19/10/2026** (BT-A à BT-C, session orchestratrice ; pas de fusion dans
`main` sans ordre) ; en ligne seulement après la bascule V19EQUIPES et la fusion de la branche dans `main`.

**Abandonné le 19/10/2026** : Timothée a trouvé un autre moyen de donner ces permissions et ne veut plus de l'équipe
Bêta. BT-A, codé et poussé (`83ca30c`), est annulé par `52fb85e` ; BT-B, jamais poussé, supprimé ; BT-C jamais commencé.
Rien en ligne, rien à publier dans `firestore.rules`.

### AB. Idées d'harmonie répétées, dictionnaire d'accords (Timothée, 21/10/2026) → deux specs

« Quand on clique dessus pour un chant il y a beaucoup de choses qui se répètent » ; « une espèce de dictionnaire
d'accords sur le site pour aider les musiciens à savoir comment jouer l'accord ». Entretien (*grilling*) Q1 à Q20, le
21/10/2026. Deux lots (Q20) :
- **IR** — `spec-idees-regroupees.md` : une carte par fiche × même changement d'accords, sections listées, « Montrer
  1/3 », refus par carte. Spec écrite ; Q-IR1 tranchée (la personne choisit la section) ; go le 21/10/2026. **Codé et poussé le
  21/10/2026, à valider par Timothée** (détail : « Avancement » de la spec).
- **DA** — `spec-dictionnaire-accords.md` : guitare et piano, ouvert à tous, toucher un accord en lecture ouvre son
  doigté. **Spec écrite ; Q14 (emplacement de la page) ouverte** : Timothée revoit d'abord l'inventaire des accès du
  site (carte : https://claude.ai/artifact/RVnkQYaFbyyBgZ8ti4ET6s) ; planche https://claude.ai/artifact/TvcfEjNLGYC8QjJYBhnQND ; **go le 21/10/2026 pour DA-1 à DA-3 sauf les portes d'entrée de la page** (pas de bouton sur Chants ni d'entrée au menu tant que Q14 n'est pas tranchée ; `/accords` joignable par le panneau seulement), session orchestratrice. **DA-1 à DA-3 codés et poussés le 21/10/2026, à valider par Timothée** (détail : « Avancement » de la spec ; 26 accords sans doigté de guitare, tous dim9 et 7#11). Refonte des accès : chantier à part, non lancé.
- **DA-4** (02/11/2026) — « tous les voicings ? » : non ; **trois positions de guitare dans trois zones du manche** pour toute qualité courante (39 % des accords joués n'en ont que deux, dont F, Bm, Bb) et **trois renversements de la main droite au piano**, dans le panneau et sur `/accords`. Spec : § DA-4 de `spec-dictionnaire-accords.md` ; deux questions tranchées sur les recommandations (accords avec basse : une 2e forme pour seconde, tierce, quinte à la basse ; pas de planche) ; **go le 02/11/2026**, session orchestratrice. **Codé et poussé le 02/11/2026 (DA-4a, DA-4b), à valider par Timothée** ; **en ligne le 02/11/2026** (ordre de Timothée) : 92 % des accords joués à trois positions (61 % avant), renversements au piano (détail : « Avancement (DA-4) » de la spec).
- **Moi sans Harmonie** (Timothée, 02/11/2026 : « retire la section harmonie de l'onglet moi ») : l'aperçu Harmonie (cours, fiches, sons du RD-2000) quitte la page Moi ; Harmonie reste dans l'espace Musiciens (`spec-espace-musiciens.md`). `src/app/moi/page.tsx`, `ApercuHarmonie` retiré de `src/components/moi/Apercus.tsx`, six libellés `moi.apercus.*` devenus orphelins retirés (fr, 中文) ; tests `agencement-v18-moi`, `coherence` adaptés (118 verts, cinq projets). **En ligne le 02/11/2026** (ordre de Timothée).

### AC. Les accès viennent de l'organigramme (Timothée, 21/10/2026) → `spec-acces-organigramme.md`

« Maintenant qu'il y a l'organigramme ça change tout. Il faut changer le mode. » Entretien (*grilling*) A à F le
21/10/2026, tout tranché : l'organigramme seul donne les droits (plus de cases à la main, plus de rôles qu'on se donne),
trois admins fondateurs en dur ; Louange en trois sous-équipes (Présidence, Musiciens, Choristes) avec un
référent chacune et un référent Louange ; Régie à part ; « Où il sert » et « Ce qu'il joue » cochés sur la ligne du
membre ; être au planning d'une date ouvre la lecture de cette setlist ; coordination = référents Louange et EDD +
Orga ; migration par script à blanc. **Spec écrite ; préalable levé le 22/10/2026 : `firestore.rules` publié par Timothée, relevé de `poles-vers-equipes.ts` à « 0 opération » (rien à migrer, personne n'avait la coordination par un pôle) ; planche de
l'organigramme https://claude.ai/artifact/9vupGveKJDw5BnzGfHf1wV (style du site) ; rappel aux référents gardé ; go le 22/10/2026**, session orchestratrice ; `firestore.rules` à publier à la main.
**Codé et poussé les 22 et 23/10/2026 (AO-A à AO-F, `ui/apple-design`), à valider par Timothée** — derrière
`BACK_OFFICE`, le site en ligne garde l'ancien mode. Règles « ancien ∪ nouveau », compatibles avec le code en ligne :
à publier à la main quand il veut. Script `scripts/acces-vers-organigramme.ts` à lancer par lui, à blanc puis
`--ecrire`, avant la mise en ligne de la refonte. Écarts à confirmer : spec, « Avancement ».

### AD. Le rôle du Back-Office (Timothée, 23/10/2026) → planche, puis spec

« J'aime pas l'apparence du Dashboard […] j'ai l'impression que les données qu'on met servent à rien. » Planche du
tableau de bord (https://claude.ai/artifact/6SUhvx1m9gfUrYK1m6D39d : diagnostic, liste des données, pistes A, B,
C), puis « Peut-être revoir le rôle du backoffice ». Entretien (*grilling*) en quatre tours le 23/10/2026 ; définition
et décisions dans `intent/vision-site.md` § « Le rôle du Back-Office ». En bref : le Back-Office devient **les
coulisses de la préparation** du Culte Franco et des évènements publics (fiche par évènement, modèles qui se cochent
seuls, une partie par équipe, référent qui relance sur WeChat, aucune notification, souhait de services par
trimestre, accueil fixe à la place des widgets). La planche du tableau de bord est dépassée. **Go pour la vision et
la planche « Back-Office, les coulisses » le 23/10/2026** ; spec et lots ensuite ; aucun code sans go.
Planche publiée le 23/10/2026 : https://claude.ai/artifact/QBui5Mk4Ue84wjufRBEJ3R (accueil A/B, fiche du Culte Franco A/B,
fiche Noël, planning et souhaits, réunion d'équipe, jour J dans l'App ; cinq questions à trancher).
Questions de la planche tranchées sur les recommandations (« Prends tes recommandations », 23/10/2026) ; nombre par
trimestre : défaut par équipe, exceptions seulement, raison facultative, rien de bloqué. **Spec : `spec-coulisses.md`**
(lots CO1 à CO9, trois questions ouvertes) ; **aucun go**.
**Recadré le même jour** : « tout ce que je veux modifier c'est juste le Dashboard ». `spec-coulisses.md` **en pause** ;
lot **TB2** (`spec-tableau-de-bord-v2.md`, planche https://claude.ai/artifact/34HGM6n5LSXC14MkSWiuTK) : on garde les widgets
(choix B), on change leur contenu et la disposition par défaut, sans donnée nouvelle. **Corrigé le soir** : le Culte
Franco n'est pas un évènement ; planche version 3 (Ce dimanche, Plannings, Évènements, Tâches, Réunions, Comptes),
validée ; spec réécrite. Ensuite : essai par 2 ou 3 responsables avant toute autre refonte. **Go le 23/10/2026 ; TB2-a,
TB2-b, TB2-c codées et poussées sur `ui/apple-design` (24/10/2026), à valider par Timothée** (écarts et libellés 中文
à relire : « Avancement » de la spec) ; **TB2-corrections** (go le 24/10/2026) poussées le même jour : widget Évènements permis par
Évènements seul, inscriptions en pastille sur chaque ligne, captures stables, tests périmés après AO et OG-B repris, deux
tests instables expliqués (barre d'Alice sans Évènements ; compilation de `next dev` à la première demande).

### AE. Audit « à rude épreuve » et orchestration (Timothée, 24/10/2026) → `audit-2026-10-24.md`, `orchestration.md`

« Fais un audit du site, fais des tests comme un fou […] puis mets en place un plan pour déléguer certaines tâches à des
modèles moins coûteux. » Audit sans code du site : banc Playwright sur builds de production (513 pages, 382 chants,
fuzzing, hors ligne réel, réseau lent), audit du code en 11 dimensions avec contre-vérification, revue des captures.
Rapport : `audit-2026-10-24.md` (lots L0 à L9 proposés, questions à trancher) ; la partie sécurité, exploitable, est
remise **hors dépôt**. Orchestration : `orchestration.md`, agents `relecteur` et `regard`, workflows `/tranche`,
`/verifier-constats`, `/audit-code`. **Urgence** : un secret à révoquer (L0, détail hors dépôt).
**Go le 24/10/2026** (« Tranche par toi même », « corrige tout ce qui est à corriger ») : décisions C1 à C15 prises par
Claude sur délégation, **`spec-corrections-audit.md`** ; deux sessions orchestratrices, flux A « fond » et flux B
« surface », sur `ui/apple-design`. Banc d'essai versé dans `scripts/rude-epreuve/`.
Back-office : planche à trois pistes le même jour ; **go pour la piste A** (« tranche les questions toi-même et
code-la ») → **`spec-back-office-piste-a.md`** (cinq entrées, un écran « À faire » à la place des widgets, page par
équipe, Calendrier qui absorbe Évènements et Réunions), codée par le flux B après ses corrections ; essai par 2 ou 3
responsables sur un aperçu avant toute ouverture en ligne.
**Piste A codée le 25-26/10/2026** sur `ui/apple-design`, rien sur `main` : BO-A à BO-G puis vérification d'ensemble
(BO-F2), détail et « laissés » au § 4 de la spec ; aucune règle Firestore à publier pour ce lot. Avant la fusion,
Timothée : révoquer le secret (L0), publier `firestore.rules` (corrections de l'audit), vérifier les comptes admin, `VERCEL_DEEP_CLONE=true`,
fusionner `main` dans la branche ; puis l'essai BO5.
**26/10/2026** : « Prends la décision toi-même » sur les points restés ouverts → BO13 à BO18 dans la spec (absences en
conflit dans « À faire », « Tâche » et « sans compte » gardés, finitions, rouges antérieurs corrigés avant la fusion,
modalités de l'essai au § 5) ; tranche BO-H.

### AG. Droits simplifiés : la liste « Responsabilités » (Timothée, 29/10/2026) → `spec-responsabilites.md`

« Je veux changer parce que là c'est trop compliqué. » Après l'entretien (Q1 à Q23), l'organigramme continue de dire
qui sert où (setlists, Harmonie), et les droits de gestion passent dans une liste courte réglée par les admins :
gestionnaire d'un planning (grille entière), Comité Orga, référent d'équipe. Plus de colonnes de la Régie ni de
rôles de groupe qui publient. **Go le 29/10/2026**, lot **RS** (RS-A à RS-C) confié à une session orchestratrice ;
`firestore.rules` et script de reprise à passer par Timothée.

### AH. Page chant 简谱 et statistiques pour tous (Timothée, 30/10/2026) → `spec-jianpu-entete-statistiques.md`

« Le fait que le titre soit coupé ça fait un peu bizarre » ; statistiques « vues par tout le monde », par
groupe, sur la page du chant et à la création de setlist. Planche
(https://claude.ai/artifact/SkYcXaBfGRG3EdHLyCXFvs) : **piste A** retenue (en-tête gravé coupé en entier,
repris par le site ; deux colonnes sur grand écran) et toutes les recommandations validées le 30/10/2026.
Lots **JE** (JE-A à JE-C) et **ST** (ST-A à ST-D). Aucune règle Firestore à publier. Travail directement sur
`main` (consigne du 30/10/2026). **ST fait le 30/10/2026** (go « Fait la partie ST ») : page
`/songs/statistiques` ouverte à tout connecté, ligne et détail sur la page du chant, repères dans la
Bibliothèque de l'éditeur (détail dans la section « Avancement » de la spec). **JE fait le 31/10/2026** (go
« fait le lot JE ») : directives `{subtitle}` `{time}` `{bible}`, 190 pages recoupées sous l'en-tête gravé et
recertifiées à l'œil, en-tête du site repris ; deux colonnes seulement quand la colonne du chant dépasse
860 px (décision du 31/10/2026). Quatre références bibliques gravées douteuses à vérifier (spec, « Avancement »).

### AI. Statistiques par personne et par groupe (Timothée, 31/10/2026) → `spec-stats-personnes-groupes.md`

« Des stats par personnes que la personne concernée peut voir, et que les admins peuvent voir. Et aussi des
stats par groupes. » Pas de nouvelle page. Planche (https://claude.ai/artifact/LKps7YqsFPqSjDmpj21p1b) validée
le 31/10/2026 : « Mes présidences » dans Moi (personne + admins), filtre Présidence enrichi pour les admins,
résumé de groupe dans Statistiques (chants pour tous, présidences pour les admins). Lot **SP** (SP-A à SP-C),
**fait le 31/10/2026** (go de Timothée). Aucune règle Firestore.

### AJ. Rappel de structure du mode louange (Timothée, 31/10/2026) → `spec-rappel-structure-louange.md`

« La barre supérieure est un peu bizarre et pas très lisible » (mode louange, Prince de paix), Dp de couleurs
différentes, le même Dp une seule fois, « quelque chose pour chaque mode ». Planche
(https://claude.ai/artifact/F4KLwJYLVBnbTmWKuhi6JN) : piste C, adaptée à chaque mode ; questions tranchées par la
session sur « fais ce que tu penses est le mieux ». Lot **RS** (RS-A à RS-D). **Fait le 31/10/2026** et
**mis en ligne le même jour** sur ordre de Timothée (`main`, `3f85cda`) ; choix, chiffres et reste : « Avancement »
de la spec. Au passage :
paroles sans accords, l'espace après un accord était perdu (« àLui », 329 lignes dans 85 chants), corrigé et mis
en ligne le 31/10/2026 (`7a2c62c`).

### AK. Lectures Firestore sous le quota gratuit (Timothée, 31/10/2026) → `spec-lectures-firestore.md`

« Ça fait plusieurs fois qu'on atteint la limite, optimise firebase » : 62 000 lectures en 24 h pour 50 000
gratuites. Lot **LF**, go pour LF1 à LF5. **Codé le 31/10/2026** : LF1 setlists en copie sur l'appareil, relues
par delta sur `majLe` ; LF2 profils gardés 10 min ; LF3 « À faire » et pastilles gardés 10 min, vidés par les
écritures ; LF4 cloche bridée à une passe par minute ; LF5 fois des tâches en une requête par équipe. Tests :
`tests/lectures-firestore.spec.ts`. **Ordre de mise en ligne de LF5** (écart avec la spec, plus sûr) :
1. fusion dans `main` (sans la règle, repli tâche par tâche) ; 2. Timothée lance
`npx tsx --env-file=.env.local scripts/rattrapage-fois-equipe.ts` (`--essai` d'abord) ; 3. console Firebase ›
Firestore › Index › Champ unique : exemption pour `fois`, champ `equipe`, portée « Groupe de collections »,
croissant (pas créée seule ; sans elle, 400 et repli) ; 4. il publie la règle `{chemin=**}/fois/{date}` de
`firestore.rules`. Publiée avant le rattrapage, elle cacherait les fois anciennes ;
rattrapage avant la fusion, les fois cochées entre-temps resteraient sans `equipe`. Après la mise en ligne :
comparer la courbe « Utilisation » de la console sur 24 h.

### AL. Vidéo de bienvenue à la première connexion (Timothée, 01/11/2026) → `spec-video-bienvenue.md`

« Utilise https://github.com/latent-spaces/brag pour me faire une vidéo quand les gens se connectent pour la première
fois. » Tranché le jour même : **français seulement**, **dans l'écran Bienvenue** (à la place du logo) ; puis **une vidéo par disposition**
(téléphone, tablettes, ordinateur) et **sans son**. Vidéos faites (21 s, carré, captures du vrai site avec des noms
inventés), sources `scripts/video-bienvenue/`. Planche : https://claude.ai/artifact/C9JexoTnCrVbEnvUHXbkHL
(quatre questions, recommandations appliquées au go). **En ligne** : lot VB le 02/11/2026 (`0fa7940`), puis lot
**VB-R** (visite version 3, remontrée une fois à tous, `068fa12`, `main` = `c2eb512`) ; correctif de la boucle d'imports
du planning (`GRILLES`, trouvé en testant) en ligne aussi (`40704ba`). Restes signalés : clés `accueil.bonjour`,
`accueil.change`, `accueil.bienvenue.retour` orphelines ; `VERSION_VISITE` recopiée dans `tests/helpers/fakeSession.ts` ;
`navigation-grand-ecran.spec.ts:52` (cloche) en échec avant le lot, à regarder.
**Lot VB-E** (02/11/2026, en ligne, `main` = `ee83b27`) : la vidéo d'ouverture est remplacée par **un extrait sur chaque
écran** de la visite (logo seul sur Bienvenue ; onglets, musicien = tonalité puis Mode Louange, mélange recherche +
setlist, tâches, planning, aperçu), 16:9, sans son, en boucle, par disposition, en chinois aussi :
`public/accueil/extraits/`. Restes signalés : pas de test régie ni musicien + choriste ; hors ligne au premier passage,
l'affiche d'un extrait n'est pas encore en cache (cadre vide) ; sur iPhone SE et ordinateur 1280×720, l'extrait d'une
carte se voit en faisant défiler.

### AM. Espace Musiciens et scène des fêtes en un clic (Timothée, 02/11/2026) → `spec-espace-musiciens.md`

« Peut-être pour les musiciens créer un onglet comme le back office mais pour les musiciens » ; Pâques et Noël
« on peut pas gérer directement dans le back office ». Planche du 02/11/2026
(https://claude.ai/artifact/AEgKxRMpiRkGYrzkHaaL3T), Q1 à Q6 tranchées le jour même. Deux lots : **EM** — un
troisième espace « Musiciens » (Accords · Harmonie · Théorie musicale · RD-2000), pour qui joue d'un instrument
d'après le planning ou l'organigramme ; le non-musicien n'arrive au dictionnaire que par le panneau d'un accord,
comme aujourd'hui ; « Cours » devient « Théorie musicale » ; Harmonie quitte le menu du compte. **SF** — une entrée
« Scène » dans la barre latérale du Back-Office (coordination), une carte en tête d'À faire sur téléphone et
tablette en portrait. Aucune règle Firestore. **Codé le 02/11/2026** (go du jour) sur
`claude/espace-musiciens-scene` : EM `e50abce`, SF `8f9db55` ; **en ligne le 02/11/2026** (`main` = `780a849`, ordre de Timothée). Écarts et
deux tests rouges antérieurs aux lots : § État de la spec.

### AN. Pastilles « Int » et « Inst » au lieu de « Pm » (signalement du 06/11/2026) → `spec-abreviation-interlude.md`

Un membre signale que l'Interlude donne une pastille « Pm », qui se lit comme une sorte de Pont (« P ») ; il propose
« Tag » ou « Int ». « Tag » écarté : dans le corpus, les Tag sont de courtes reprises chantées, les interludes des
passages instrumentaux. **Tranché par Timothée le 07/11/2026 : interlude « Int », instrumental « Inst »** (revient
sur le constat 16 du § 7). Les « Dernière phrase – Pm » et l'historique déjà enregistrés restent lisibles, sans
migration. **Lot AB-I codé le 07/11/2026** (go du jour) sur `claude/cool-allen-pkzti6` (`b538acc`) ; **en ligne le 07/11/2026** (ordre de Timothée).

### AO. Mode louange façon forScore, apparence comprise (Timothée, 07/11/2026) → `spec-mode-louange-forscore-2.md`

« J'aime pas le mode louange, je trouve qu'il ressemble pas assez à forScore alors que je t'avais [dit] de faire tout
comme forScore, de la navigation à l'apparence etc. ; l'UI du mode louange est bof, que ce soit la vue des musiciens
ou autre. En gros tout le mode louange. » La « vue des musiciens » = les vues par rôle du mode louange (pianiste,
guitariste, choriste, batteur), précisé le jour même. Le chantier d'octobre (`spec-mode-louange-forscore.md`, L0–L7)
n'avait repris que les gestes et gardé l'apparence du site : captures de l'existant (barre haute sans commande, tout
dans la barre basse, tiroir de liste, longue feuille de réglages, cartes de section façon appli web, vue batteur en
cadres vides). Cette demande **rouvre toute l'apparence du mode louange** ; restent gelées les couleurs d'accords, de
sections et du 简谱, les calques 简谱 et le PDF. Planche du 07/11/2026 (`docs/planches/planche-mode-louange-forscore-2.html`,
https://claude.ai/artifact/AuYFVmjUN6UAZhUVxBHBr8) : A « Pupitre » recommandée, neuf questions à trancher.
**Vue par rôle proposée d'après le planning** (question du jour, étude `chantier-forscore/04-role-suggere.md`) :
**proposer, pas imposer** ; **cajon → vue Batteur** ; **rôle retenu par compte sur un iPad partagé** (tranché par
Timothée le 07/11/2026) ; **plusieurs services le même jour sont toujours dans des lieux différents** (jamais présidence
et piano au même service) : un service, un rôle. Restent ouverts : « Musicien » sans instrument, Percussion.
**Paroles du site dans le mode louange** (demande du 07/11/2026 : « les dispositions des paroles qui existent déjà
sur le site, le mode par défaut en bleu et le mode section en couleur ») : planche à part
(`docs/planches/planche-mode-louange-paroles-site.html`, https://claude.ai/artifact/EPfZA3RAvEXrE2cqzPXcCf),
vraies captures sous le chrome de la piste A. **Tranché par Timothée le 07/11/2026 (« comme tes propositions ») :**
(1) la page du mode louange garde **les paroles du site** sous la barre forScore, pas la « partition imprimée » de la
piste A (barre, menus, points, « Je joue », feuille de route du batteur gardés) ; (2) un appareil neuf démarre en
**Bleu** ; (3) les **pastilles de structure** restent en tête de chant, le menu Repères les reprend ; (4) le **chinois
reste rouge** en mode Bleu. **Nouvelle demande du même soir** : « propose-moi plus de dispositions pour les
partitions, pour que je choisisse ; on va mettre 3-4 types que les gens peuvent choisir sur le site » : le réglage
« Couleurs par section » deviendrait un choix entre 3 ou 4 dispositions, partagé par la page du chant, la vue
partitions et le mode louange (planche `docs/planches/planche-dispositions-partition.html`, en cours). **Premier
critère** (Timothée, même soir) : « les partitions doivent être lisibles, on doit pouvoir bien voir la structure
des chants et tout » : lisible de loin au pupitre, et le début, le type de chaque section, les reprises et l'ordre
joué visibles d'un coup d'œil. Planche publiée le 08/11/2026 (https://claude.ai/artifact/AuYFVmjUN6UAZhUVxBHBr8, carte 2) :
huit dispositions, quatre proposées. **Avant de choisir** (Timothée, 08/11/2026 : « corrige ça d'abord ») :
(1) la **coupure des vers au téléphone**, défaut du site actuel (`ChordLine.tsx:61-90` ne coupe qu'avant un accord :
escalier « Ton / E Nom… », mot seul « suivront ») : règle corrigée proposée (deux rangées équilibrées, de préférence
après une ponctuation, jamais un mot seul ; accord toujours sur sa syllabe, rangée d'accords vide repliée ; fin
d'accords sans paroles qui déborde un peu ; espaces resserrés si la ligne dépasse de 5 % au plus ; suite en retrait
de 1 em), montrée dans la planche pour les huit dispositions ; (2) la **marge de « Repères en marge »** resserrée au
téléphone. Corriger le site lui-même = un lot à part, sur go. **Choix de Timothée (08/11/2026, captures à l'appui) : quatre
dispositions au menu** — **Bleu** (l'actuelle, appareil neuf), **Repères en marge** (planche des dispositions,
n° 3), la **page de la piste B « Grille de scène »** de la planche forScore (bandes de section pleine largeur, grande
lettre de section dans la colonne de gauche, thème clair) et la **page de la piste A « Pupitre »** (partition
imprimée : titre gravé centré, ♩ et tonalité, repères encadrés). Écartées : Couleurs par section (sort du menu),
Bandeaux, Grille, Une section par écran, Pour chanter, Recueil. La règle de coupure corrigée vaut pour les quatre
(la capture de la piste A au téléphone montrait encore l'ancienne). **Puis (même jour) : « Couleurs par section »
reste aussi au menu** — cinq dispositions : Classique (ex-Bleu), Couleurs par section, Repères, Scène, Partition, avec
une miniature de la page à côté de chaque nom. **Réponses du 08/11/2026 aux questions de la spec** : choix dans les
options d'affichage du mode louange et le menu ⋯ de la page du chant, la vue partitions suit, retenu par appareil ;
débordement de 8 px avant de couper ; mots chinois de deux caractères par découpage automatique + liste d'exceptions
vérifiée ; **couleur des icônes de la barre au choix de chacun dans une palette** ; « Je joue » et pastille du
planning ; menu Repères ; deux colonnes actuelles en paysage et sur ordinateur ; « Musicien » : instrument de la case
du Campus ou du profil, sinon rien, Percussion → Batteur ; 简谱 : ligne coupée en deux au téléphone en portrait, une
feuille large en tablette paysage, une feuille plus grande sur ordinateur, début de chaque section noté par scan ;
**choriste et présidence : paroles avec pinyin par défaut sur un chant à scan, le 简谱 à leur choix** ; **pas de
sépia pour l'instant**. Spec : `spec-mode-louange-forscore-2.md` (écrite et contre-vérifiée le 08/11/2026 : lots CV, DP, FS, RP, JP, AN ;
en attente de go, lot par lot). **Go de Timothée le 08/11/2026 pour la vague 1** : CV, JP-A et FS-A + FS-B, trois
sessions de code en parallèle sur la branche de la session ; rien en ligne sans son ordre. **JP-A terminé le 08/11/2026** (données
seulement, rien de visible sur le site) : **190 scans sur 190** ont leurs lignes, barres de mesure et débuts de section
certifiés à l'œil (`public/jianpu/systemes.json`, `sections.json`) ; après relecture, sections de 29 chants et première
ligne de 14 scans corrigées ; 十字架, 大手牵着小手 et 荣耀至高神 découpés à la main (barres à l'œil, caches sur les lignes
imbriquées, décision 24 de la spec). **À trancher plus tard par Timothée** : cinq chants dont le `.cho` n'a pas les
mêmes accords que le scan (不停赞美你 : C dans le `.cho`, Cmaj7 gravé ; 是耶稣的名 : Emaj7 contre une triade gravée ;
我需要有你在我生命中 couplet 2, 只需要你 intro, 打开天窗 intro et interlude : réharmonisés dans le `.cho`) ; la vue
paroles et la vue 简谱 montrent donc des accords différents ; liste complète : `python3 scripts/jianpu/sections.py
controle`. **Vague 1 codée et relue le 09/11/2026** (rien en ligne) :
CV (coupure des vers, page du chant, vue partitions et mode louange, marque `v2` et bandeau des annotations) et FS-A +
FS-B (barre de titre forScore, rangée de points, couleur des icônes avec cercle chromatique étendue aux actions,
menus Setlist, Repères, Outils, Tempo, Options d'affichage) ; relecture indépendante (diffs, 195 captures, critique de
design), défauts confirmés corrigés par les deux sessions ; 592 tests verts sur les cinq projets. Captures et questions
en attente dans l'artefact (carte « À voir d'abord »). **Ouvert** : FS-E Demi-page (spec écrite, attend un go) ; une
passe sur tout le guide (plusieurs images ne correspondent plus au site) ; prévenir l'équipe avant la mise en ligne de
CV (annotations des pages dont la coupure change). **Questions de la vague 1 tranchées comme proposé** (Timothée,
09/11/2026 : « je suis ok avec toi » ; décision 26 de la spec). **Go du 09/11/2026 pour FS-E (demi-page) et pour la
vague 2, deux sessions à la fois** : DP et FS-C + FS-D + FS-E d'abord, puis RP et JP-B. **Vague 2, première paire codée le 09/11/2026**
(rien en ligne) : DP (cinq dispositions : Classique, Couleurs par section, Repères, Scène, Partition ; menu à miniatures
aux trois endroits) et FS-C + FS-D + FS-E (« Je joue » et rôle par compte, feuille de route du batteur, demi-page) ;
deux relectures indépendantes (code, 820 captures, critique de design contre les planches, constats contre-vérifiés),
corrections en cours dans les deux sessions. **Décisions du 09/11/2026** : la disposition « Repères » s'appelle
« Marge » (libellé seulement, décision 29) ; **couleur des accords au choix de chacun** (demande de Timothée,
décision 27 ; planche acceptée, décision 28 : une couleur par langue, dans les cinq dispositions, par compte sur
l'appareil, la couleur des icônes aussi par compte) ; spec du lot **CA**, **go le 09/11/2026**, après la seconde
relecture de DP. Import inutilisé de `fs` dans `SongView.tsx` (déjà sur `main`) retiré dans une session à part
(commit 8e6572a, branche `claude/laughing-cerf-hznlxc`) : à reprendre sur la branche de la session après DP, il partira
avec la prochaine mise en ligne (Timothée, 09/11/2026). **Fin de chantier pour l'instant** (Timothée, 09/11/2026 au soir :
« après la vague 2 je pense qu'on va s'arrêter », « on reprendra plus tard dans une nouvelle session ») : on finit la
vague 2 (corrections de DP, RP lancé le 09/11 au soir, puis JP-B), avec des relectures légères (un relecteur et les
captures regardées) ; **CA reporté**, go et spec gardés. **Pour reprendre** : lire « Avancement » de
`spec-mode-louange-forscore-2.md` (état de chaque lot), puis lancer CA (spec complète, section « CA ») et FS-F (décision 30, reportée le 09/11 : « plus tard »), sur un go chacun, et, sur nouveau
go, la vague 3 (JP-C, JP-D, AN) ; avant toute mise en ligne : **une relecture complète de toute la vague 2**
(Timothée, 09/11/2026 : « ok pour la relecture complète avant la mise en ligne » ; relecteurs par angle, suite des specs
touchées sur les cinq projets, captures triées, critique de design contre les planches, constats contre-vérifiés), passe sur le guide, relecture des libellés chinois
nouveaux par un responsable sinophone, prévenir l'équipe (coupure des vers et annotations rangées par disposition),
essai sur iPad. **Lot FS fini le 09/11/2026** (FS-C, FS-D, FS-E et
corrections ; relecture légère : bon, aucun défaut important). **À traiter à la relecture complète** (questions de la
session FS, avec la recommandation de la session d'origine ; **tranchées le 09/11/2026** par Timothée, « 1,2,3,4,5 »
aux recommandations de la session FS, décision 30 de la spec : repères par sorte de section, couleur personnelle gardée,
rond « Paroles » dans « Sur la page », colonne par colonne gardé, traits affichés rognés pendant la demi-page ; code des
points 1, 3 et 5 en tranche FS-F, en attente de go) : (1) feuille de route du batteur en Classique, repères à
la couleur de la langue alors que la planche les colore par sorte de section → suivre la planche ; (2) segment choisi
d'« Ordre des sections » à la couleur personnelle (décision 23) plutôt que neutre comme la planche → garder ; (3)
« Masquer les paroles » placé dans Je joue (hors planche ; il était dans les Options avant FS-C) → à trancher par
Timothée ; (4) demi-page en deux colonnes, colonne par colonne → garder ; (5) traits d'annotation masqués pendant la
demi-page → garder pour l'instant, rognés à leur place peut-être avec AN ; et deux tests à durcir
(`louange-demi-page.spec.ts:389-412`, coupe forcée en vue Structure ; clé `ap` demi-page coupée). Annotations : quand la
vue Structure ou la demi-page change la composition d'une page, les traits ne sont jamais supprimés, mais le bandeau ne
prévient que si la page garde les mêmes blocs ; à dire à l'équipe avec le reste. **Lot RP fini le 10/11/2026** (rôle proposé d'après le planning ; relecture
légère : un défaut important, la pastille qui pouvait surgir après un choix manuel, renvoyé à la session avec deux
mineurs et des tests). **À traiter à la relecture complète** (questions de la session RP, recommandation de la session
d'origine) : (1) en tablette portrait, la pastille centrée cache des pastilles de structure → dès md, la caler à droite
du bandeau ; (2) rôles sans vue (Orateur, Sono…) ignorés, Présidence + Orateur propose Présidence → garder ; (3) après
« Aucun », retirer aussi l'étiquette « d'après le planning » de Je joue → oui ; (4) la pastille dit « Batterie » à qui
joue du cajon → reprendre le mot du planning (« Cajon aujourd'hui · Passer en vue Batteur ») ; (5) zone `sr-only`
permanente pour que la pastille soit annoncée → oui. Hors lot : la page d'une setlist sans date plante (`formatDate`,
`SetlistDetailClient.tsx:1943`, antérieur à AO) → garde à ajouter. **Lot DP fini le 10/11/2026** (seconde relecture : 22 points,
« Marge », et la régression d'`accords-toucher:139` trouvée et corrigée : depuis DP-A la page du chant se recomposait
après l'hydratation et un premier toucher sur un accord chinois tombait dans le vide). **À traiter à la relecture
complète** (questions de la session DP) : (1) Scène coupe encore des vers que Classique garde entiers (téléphone, 1 024
px), à cause de la colonne de lettre → accepter, ou une colonne plus étroite en compact ; (2) un appareil qui n'est pas
en Couleurs par section voit la page changer après le chargement → accepter, ou lire le réglage avant la peinture ;
(3) la note ♩ en SVG aussi dans l'en-tête Classique de la page du chant et dans la barre du mode louange → oui, avec
FS-F ; (4) le Tag dans le cadre de section du PDF → garder celui d'« other » (aucun). Import inutilisé de `fs` retiré
(a200a80). **Lot JP-B codé le 10/11/2026** (简谱 en tranches dans le mode louange, tête de
feuille, demi-page sur les scans, données hors ligne ; relecture légère : un défaut important, les traits d'avant des
scans certifiés sans bandeau, renvoyé à la session avec trois mineurs). **À traiter à la relecture complète** (questions
de la session JP-B, recommandation de la session d'origine) : (1) en tablette paysage et sur ordinateur, un écran de scan
peut garder ~30 % de blanc → permettre une légère réduction (chiffres jamais sous 22 px) quand elle fait tenir une ligne
de plus, à essayer au pupitre ; (2) entourage de feuille sur ordinateur, comme la planche → oui ; (3) `AGENTS.md` écrit par
`next dev` au démarrage des serveurs de test → l'ignorer (`.gitignore`) ; et, non faits : `×2` lu par un lecteur d'écran,
ligne de crédit du scan dans la dernière tranche, repli « un toucher mène au premier écran », vérification de
`sections.json` / `marges.json` contre `index.json`, chiffres ≥ 17 px au téléphone en portrait (c'est JP-C). **Vague 2 terminée le 10/11/2026** (JP-B4, 319db5f : bandeau
L5 pour les traits d'avant les tranches, rechargement des données après échec, largeur sans les encoches ; spec
`louange-jianpu-tranches` relancée à la tête : 152 réussis sur les cinq projets, tsc vert). Rien en ligne : la branche
`claude/tender-johnson-99hadm` attend CA, FS-F, la relecture complète, puis l'ordre de Timothée.
**Annotations façon forScore** (Timothée, 08/11/2026 : « comment fonctionnent les annotations maintenant ? il faut que
ce soit comme forScore », puis « oui go » à la proposition) : lot à part, option (a) — les outils façon forScore
maintenant (appui long et stylet qui dessine seul, barre d'outils déplaçable, tourner les pages en annotant, stylos
préréglés, texte, tampons utiles au culte, annuler/rétablir), **sans changer le stockage** ; l'accrochage des traits à
la ligne ou à la section (pour qu'un trait ne bouge plus, comme sur un PDF) se fera **avec la migration de la base** ;
calques plus tard. Planche lancée le 08/11/2026 ; ce « go » vaut pour la planche, pas pour le code. Planche publiée le
08/11/2026 (https://claude.ai/artifact/AuYFVmjUN6UAZhUVxBHBr8, carte 3). **Tranché par Timothée le 08/11/2026** :
**piste A « Barre forScore »** (en annotation, la barre de titre devient la barre d'outils) et les autres propositions de
la planche ; **chacun choisit la couleur de ses stylos** et les règle à sa guise (couleur, épaisseur, transparence) ; **la
couleur personnelle vaut aussi pour toute la barre du mode louange et ses actions** (« pour les actions et tout »), pas
pour la page. Spec AN écrite (cinq tranches : enregistrement fiable, entrer et sortir, barre d'annotation, préréglages
et couleurs, texte et tampons) ; en attente de go, vague 3. **Le mode
louange suit le réglage du site** (Timothée, 07/11/2026 : « si sur le site ils sont en couleur par section, dans le
mode louange on le met en couleur par section ») : c'est déjà le cas, un seul réglage « Couleurs par section » par
appareil partagé par la page du chant, la vue partitions de la setlist et le mode louange (`src/lib/chartStylePref.ts`) ;
la refonte doit le garder (le bouton « Couleurs » de Display Options = ce même réglage). **Réglages par compte
(synchronisés entre appareils) : reportés** — Timothée, 07/11/2026 : la base de données est en cours de migration
hors de Firebase vers une base physique ; rien de nouveau n'est stocké dans Firestore d'ici là (le rôle « retenu par
compte sur un iPad partagé » se fait sur l'appareil, clé par compte, sans base). Rien n'est codé : planche,
puis spec, puis go.

## 4. Carte des modules de l'app « GCC »

À valider par Timothée avant toute spec de module (les modules existants ne
sont pas re-spécifiés).

| Module | Responsabilité | Dépend de | État |
| --- | --- | --- | --- |
| `comptes-roles` | Comptes de toute l'assemblée ; rôles de service existants + rôles de pôle (DA, Média, Orga, Louange, Événement), attribués par un admin | — | existant, à élargir |
| `notifications` | Push, cloche, préférences, cron quotidien (rappels, échéances) | `comptes-roles` | existant, à étendre (rappels regroupés, échéances de tâches) |
| `louange` | Chants, setlists, mode louange, PDF, coup d'œil | `comptes-roles` | existant ; lots 2, 3, 5 |
| `planning` | Lecture des Google Sheets, Mes services, rappels ; **planning de la scène saisi dans l'app** (créneaux + ordre de passage, lot 3 bis) ; à terme les autres plannings et inscriptions (petit déj) | `comptes-roles`, `notifications` | existant ; lot 1 ; lot 3 bis proposé |
| `evenements` | Calendrier public, fiches, inscriptions et invités, QR code, évènements annuels ; **section créée au lot 3 bis** avec le programme de scène (onglet « Noël ») | `comptes-roles`, `notifications` | section existante (3 bis) ; lot 6 |
| `taches` | Tâches par pôle, échéances, chaîne entre pôles | `comptes-roles`, `notifications` | lot 7 |

Ordre : `comptes-roles` (élargir) → `evenements` → `taches`. Le look (lot 4)
porte le nom « GCC » et le menu par sections dont ces modules ont besoin.

## 5. Écarté (14/09/2026)

- Lire le Google Sheet de Steph pour T4 : travail jetable, on construit le
  module.
- Inscription anonyme systématique aux évènements : au choix de l'organisateur,
  par évènement.
- Deux notifications de rappel le même jour : intrusif ; une seule regroupée.
- Sections uniques en mode louange : non, le dimanche on suit l'ordre joué.
- Dp comme simple étiquette : non, les accords et les paroles doivent
  s'afficher.
- Changer le libellé « Prépa. Table du Seigneur » : non, il est juste.
- Rendre `SHEET_ID` configurable : pas maintenant (rien de spéculatif).
- Lot 1d « liste admin des noms sans compte » : existe déjà
  (`src/app/admin/page.tsx`, « Planning sans compte ») ; regrouper par
  service n'apporte rien.
- Maquettes du coup d'œil avant de coder : Timothée préfère tester le résultat
  en local et le montrer à Christelle.

### AF. Visite de première connexion selon le rôle (Timothée, 22/10/2026) → `spec-visite-par-role.md`

« Je voudrais remettre [le guide de première connexion] et surtout en fonction du rôle de chacun dans
l'organigramme. » L'accueil du lot 8 devient une **visite** composée de cartes tirées du profil (service, équipes,
responsabilités), remontrée une fois à tous **avec l'interrupteur du back-office**, et qu'on revoit depuis Moi et le
Guide. Planche https://claude.ai/artifact/LCyntv9xNiqDHymUsBA14T ; **décisions VR1–VR12 prises le 22/10/2026 sur les
recommandations, spec écrite** ; tranches VR-A à VR-C ; **go le 22/10/2026, codé le 22/10/2026** (VR-A, VR-B, VR-C sur `ui/apple-design`, rien
sur `main`). Aucune règle Firestore à publier. Écart retenu par Timothée (22/10/2026) : back-office ouvert, la carte
service et les responsabilités lisent l'organigramme (lot AO), pas `serviceRoles` / `plannings` / `annonces`.
Tests : `tests/visite-par-role.spec.ts` (cinq projets), `nouveaux-membres` et `back-office-coupe` à jour. **Reste à
valider par Timothée** : relecture des textes 中文, regard sur les cartes (référent, responsabilités), la carte
« Revoir la visite » de Moi sur ordinateur (sous-ligne tronquée, comme ses voisines). Part en ligne avec
`NEXT_PUBLIC_BACK_OFFICE=1`.

### Écarté le 17/09/2026

- **Capo conseillé** (page du chant, setlist, mode louange) : **retiré**, plus
  en stand-by — « on retire l'idée du capo conseillé ». Le capo reste ce qu'il
  est aujourd'hui : choisi à la main en mode louange, retenu par chant sur
  l'appareil (`perf-capos`), et repris par les fiches guitare de l'harmonie
  (lot 9). Rien à coder, rien à défaire.
- **Heures écrites « 12h00 »** (la maquette des évènements du 16/09) : non, le
  site écrit **« 12:00 » partout**, planning compris ; la maquette ne l'emporte
  pas sur la cohérence du site. Aucun « 12h00 » dans le code (vérifié le
  17/09/2026), donc rien à changer.

### Écarté le 18/09/2026

- **QR code du site fourni par l'app** (page « Inviter » pour le lancement) :
  « pas besoin de ça, je vais créer un QRCode moi-même ».
- **Autocomplétion d'adresse sur le lieu d'un évènement** : « on abandonne ça ».
  Ni API Google Maps (payante, clé exposée, quota — contre la règle du coût nul),
  ni suggestion des lieux déjà saisis. Le lieu reste un champ libre.
- **Se retirer soi-même d'une case du planning** : non — « il faut envoyer un
  message si on est pas dispo ». Seul le **petit déj** permet de se retirer, parce
  qu'on s'y inscrit soi-même.
- **Deux onglets de programme de scène en même temps** (Noël et Pâques) : non,
  `overlaps()` ne compare que les créneaux du programme courant, deux programmes
  affichés laisseraient réserver la scène deux fois au même moment sans alerte.
  Remplacé par la bascule automatique (lot 12).
- **Fenêtre de conflit sur une case du planning** : non — « si on fait tout dans
  l'app on a pas besoin de ça ». Enregistrement case par case et historique nommé.
- **Notification de relance tant qu'une tâche est « en cours »** : non, une ligne
  dans le rappel groupé du matin après l'échéance (règle du lot 1c, une seule
  notification par personne et par jour).

## 6. Journal

- 14/09/2026 (matin) : conversation Timothée ↔ Christelle ; ce document est
  créé ; aucun feu vert.
- 14/09/2026 (soir) : Timothée confirme que l'app devient l'app de l'église
  entière (« Cap »). Entretien en 8 tours : comptes et visibilité, module
  évènements, tâches et plannings, coup d'œil (maquettes), détails du coup
  d'œil et Dp, PDF et planning, rappels et divers, pôles / mode louange /
  ordre. Tout est tranché ; l'ordre de la partie 2 est validé. Rien n'est
  codé : chaque lot attend son feu vert.
- 14/09/2026 (soir, suite) : Timothée craint des fonctionnalités redondantes
  ou en conflit → relecture adversariale par un relecteur à contexte vierge
  (§ 7), 20 constats ; deux affirmations corrigées (ligne ORDRE existante,
  liste admin existante). Go donné pour le coup d'œil (lot 3), après les
  arbitrages du § 7.
- 14/09/2026 (soir, fin) : arbitrages 1, 8, 13, 16 tranchés ; spec
  `spec-coup-d-oeil.md` écrite. **Erreur** : « tu peux le coder » pris pour un
  go → tranche S1 codée (abréviations, bandeau à la place de ORDRE, cas du
  scan, 12 tests verts sur trois appareils, captures regardées). Timothée :
  « je ne t'ai pas donné mon feu vert ». Arrêt immédiat ; il décide de garder
  ou de retirer S1.
- 14/09/2026 (soir, fin) : lint cassé diagnostiqué (les `.cjs` des skills
  vendorisés, voir § 2) ; correctif proposé, en attente de feu vert.
- 14/09/2026 (soir, go) : Timothée : « commence à faire les modifications
  qu'il faut dans l'ordre qu'on a décidé et oublie pas de corriger le lint
  aussi ». Faits dans l'ordre : lint réparé ; lot 1a (Sainte cène) ; lot 1c
  (rappels regroupés, langue mémorisée côté serveur) ; lot 2 (notification au
  président) ; lot 3 S2 et S3 (modes d'affichage, sommaire par occurrence,
  « Dernière phrase »). Chaque lot : test écrit d'abord, vu en échec, puis
  vert sur les trois appareils ; suite complète verte (420 tests) ; lint,
  validation des chants et tests du mode Adapter verts ; captures regardées.
  **Rien n'est commité** (commit sur demande) ; **tout est à valider en
  local**. Lot 1b non codé (fichier de Christelle à recevoir). Arrêt avant
  le lot 4 : la direction visuelle est à choisir avec Timothée.
  Écarts notés : nom du Dp « Dernière phrase – R » (abréviation, sans
  parenthèses ni numéro : contrainte du parseur) ; langue écrite aussi à la
  connexion, pas seulement au changement ; répétition Campus sans rôle dans
  le rappel.
- 14/09/2026 (message de Christelle de 18:37, transmis par Timothée après
  les lots codés du soir) : nouvelle demande, discutée avec Alice — planifier
  les entraînements sur scène avant Noël dans l'app, deux volets comme
  Campus (entraînements, passage le jour J), sans Google Sheet. Consignée en
  § 3.K, proposée en lot **3 bis** avant le look (échéance Noël). Rien n'est
  codé : position et paris à trancher par Timothée, puis go.
- 14/09/2026 (soir, tard) : demande de Timothée — **version perso d'un chant
  dans une setlist** (sections choisies et ordonnées, accords et paroles
  retouchés pour soi, partage sous son nom au choix, dans cette setlist
  seulement, sans toucher la version de la présidence). Entretien en quatre
  tours, intention confirmée (« go »), lu comme un go pour la spec :
  `spec-version-perso.md` écrite, consignée en § 3.L et proposée en lot
  **3 ter** avant le look. Puis tranché sur les trois points soumis :
  position 3 ter, retouche d'une section répétée = toutes ses répétitions
  en V1 (confirmé après un aller-retour), libellés. Go donné tard le soir.
- 15/09/2026 : lot **3 ter** codé en trois tranches sur ce go — V1 « Ma
  version » (accords et paroles par compte, mode louange), V2 « Sections »
  (structure perso, bandeau et liste sur la présidence), V3 partage et
  sélecteur « Présidence · Moi · Ruth K. » avec choix par compte. Test écrit
  d'abord et vu en échec à chaque tranche, 17 tests × 3 appareils verts,
  suites voisines vertes (117), lint et tsc propres, captures regardées.
  **Rien n'est commité ; à valider en local ; `firestore.rules` à publier.**
  Retour de Timothée après livraison : « Copier les paroles » seulement en
  suivant la setlist de la présidence → bouton masqué sur toute autre version
  (test ajouté, 18 tests × 3).
- 14–15/09/2026 (nuit, go) : lot 3 bis codé en quatre tranches, chaque
  tranche test-first (rouge puis vert sur les trois appareils) : rôle
  « événement » + programmes + onglets ; volet Entraînements ; ordre de
  passage avec glisser-déposer ; route de conflit + rappels fondus dans le
  cron. 25 tests × 3 appareils, suite complète verte (528), lint propre sur
  les fichiers du lot, chants valides, captures regardées. Tests lancés
  contre le serveur de travail (port 3000) parce que Next 16 refuse un
  second `next dev` dans le même dossier. **Non commité, à valider.**
  Écarts notés dans la spec (onglets après « Accueil », programme affiché
  d'emblée, aucun onglet sans programme).
- 15/09/2026 : test local de Timothée : « c'est pas bon », l'onglet par
  programme + page « Programmes » ne lui parle pas. Quatre questions →
  **onglet unique** « Scène », nommé comme le programme affiché, un seul à
  la fois, gestion en haut de la même page. Refait, 27 tests × 3 verts, un
  bug corrigé au passage (formulaire ouvert sans programme). Puis Timothée :
  « l'onglet qui se crée soit dans l'onglet évènement et non dans le
  planning » → **section « Évènements »** créée dans la barre principale
  (route `/evenements`, menu mobile, libellé « GCC Évènements »), l'onglet
  « Noël » y vit ; barre d'onglets extraite en composant partagé
  (`SectionTabs`). 27 tests × 3 verts, suite complète relancée.
- 15/09/2026 : Timothée : « tu peux coder tout ce qui est en rapport avec
  les évènements » → lu comme le lot 6, confirmé ; pas pris pour un go.
  Entretien en deux tours (19 questions, § 3.M), spec `spec-evenements.md`
  en quatre tranches (E1 calendrier et fiche, E2 création, E3 inscriptions,
  E4 fusion des annonces / cloche / QR / rappel). **Go donné le 15/09/2026** ;
  les quatre tranches codées le jour même, chacune rouge puis verte sur les
  trois appareils ; suite complète verte (663) ; captures regardées ;
  bibliothèque `qrcode` ajoutée ; page Annonces retirée (redirection). **Non
  commité, à valider en local.**
- 15/09/2026 (midi) : **commit de tout l'arbre** (« feat: planning, président, coup d'œil, setlist, scène (3 bis), version perso (3 ter) et évènements (6) ») sur `ui/apple-design`
  (lint, 1a, 1c, 2, 3, chantier setlist, 3 ter, 3 bis, 6) — un seul commit,
  les lots partageant trop de fichiers pour être séparés sans état cassé ;
  suite complète verte (663), lint sans erreur, 370 chants valides. Reste :
  validation locale, publication des règles, migration des annonces.

- 15/09/2026 : lot 4, planche de trois directions publiée et `spec-look.md`
  écrite (sept décisions D1–D7) ; **réponse de Timothée le soir** : A avec
  vignettes teintées, accent rouge du logo, index A–Z en lettre agrandie ;
  tour 2 de treize questions Q1–Q13 sur la même planche, **toutes tranchées le
  soir même** (propositions acceptées) ; spec consolidée, plan `tasks/plan.md`
  en six tranches ; **go donné le soir même, T0 puis T1–T6 codées dans la
  nuit** (tests verts sur trois appareils, non commité, à valider en local). Index A–Z :
  ligne « à caser tôt » corrigée (balayage déjà livré le 14/09), petit lot de
  finition proposé avant le look (D7).

- 16/09/2026 : commit du look et du travail non commité (`de882b7`, lot 4
  T0–T7, lot 6 bis, service worker) à la demande de Timothée (Q32), avant les
  lots 5, 7 et 8 ; `tsc` et lint propres, suite Playwright non relancée pour
  ce commit. Entretien des lots 5, 7 et 8 (§ 3.N), trois specs écrites ;
  réponses de Timothée à la remise, **go pour les trois lots**.

- 17/09/2026 : Timothée : **les règles Firestore sont publiées** (tâches,
  réunions de pôle, accueil compris). Demandes du jour : voir échouer les tests
  écrits après le code (Tâches, guide), corriger les accords d'un chant chinois
  qui passent à la ligne sur téléphone, faire les captures du guide (A5).
  Fait le jour même : tests vus en échec sur le code d'avant chaque lot (sauf
  les tests négatifs, refusés par le contrôle des permissions), test du 中文
  renforcé parce qu'il passait sur l'ancien code, accords chinois corrigés
  (`spec-nouveaux-membres.md`, « Avancement »). Puis retour sur l'onglet
  Évènements : carte de gestion de la maquette pour l'organisateur, état
  « Fermées » cohérent, formulaire (`spec-evenements-look.md` § 6). A5 attend
  la validation de ce look. Puis : noms des inscrits visibles de tout membre
  connecté (`access.ts` + `firestore.rules`, **règles à republier**) ; liste des
  évènements en grandes cartes comme la maquette (`spec-evenements-look.md` § 6).
  Nouvelle demande : période d'inscription (ouverture, fin, forçage, rappel du
  jour) : spec `spec-inscriptions-periode.md`, go le 17/09/2026, P1 à P4 codées
  (non commité, à valider en local).
  Nouvelle demande : avant / après dans l'historique des setlists (§ 3.O),
  structures et liste des chants, plus les notes : spec
  `spec-historique-avant-apres.md` écrite ; recommandations acceptées et go ;
  codé le jour même (H1 structures, H2 liste des chants, H3 notes), **non
  commité, à valider en local**.

- 17/09/2026 (suite) : demande de Timothée, aides à la réharmonisation pour
  pianistes et guitaristes (§ 3.P). Entretien en sept tours (skill
  *grilling*), tout tranché ; spec `spec-harmonie.md` écrite, lot 9 ajouté au
  § 2, **à relire** ; code après la validation des lots en cours.

- 17/09/2026 (soir, go) : Timothée : « Fait le lot 9 en entier, le lot 1b sans
  le sheet, fait la finition index A–Z, on retire l'idée du capo conseillé. Le
  format de l'heure en 12:00 ». Plan dans `tasks/plan-lot9.md` (celui du lot 4
  n'est pas touché). Traité dans l'ordre : **décisions** (capo retiré, heure
  « 12:00 » tranchée, index A–Z revérifié — sa finition D7 était déjà livrée
  avec la tranche T0 du lot 4, 18 tests verts sur trois appareils, la feuille
  de route disait le contraire) ; **lot 1b** lu dans le bloc « PETIT DÉJEUNER »
  de l'onglet existant `Franco_Table_PtD`, sans attendre le fichier de
  Christelle ; puis le **lot 9** tranche par tranche, dans la nuit du 17 au
  18/09/2026. Trois tranches ont été confiées à des agents en parallèle (Ma
  version « seulement ce passage », retouche d'accord sur scan 简谱, relecture
  du code d'harmonie) : Timothée l'avait proposé (« si t'as besoin de créer des
  agents […] fais-le »). Chaque tranche garde son test écrit d'abord, vu en
  échec, et ses captures regardées sur les trois appareils.

- 18/09/2026 (incident, réparé) : en ajoutant les libellés de l'harmonie, les
  deux fichiers de langue ont été **repris depuis `git HEAD`** — donc sans les
  libellés du 17/09, non commités (avant / après de l'historique, période
  d'inscription, retours du soir) : **30 clés effacées**, 36 tests rouges sur
  `setlist-history`, et des écrans qui affichaient `setlists.history.before`
  au lieu de « Avant ». Reconstruites **depuis ce que les tests exigent mot
  pour mot** ; vérifié ensuite qu'aucune clé de HEAD ne manque, qu'il n'y a
  aucun écart entre `fr.json` et `zh-CN.json`, et que tous les préfixes
  dynamiques résolvent. `setlist-history` 75/75 et `evenements` 69/69 verts.
  **À regarder en relecture locale** : un libellé qu'aucun test ne vérifie
  pourrait manquer encore — il s'afficherait comme `une.clé.en.points`.

- 18/09/2026 : Timothée transmet la conversation WhatsApp de la nuit avec
  Christelle (15 captures) et demande l'état des lieux plus l'intégration de
  tout ce qui y est décidé. État des lieux établi : `main` est à **25 commits**
  derrière `ui/apple-design`, la branche n'est pas poussée, **rien n'est en
  ligne** ; sept chantiers non commités dans l'arbre. Entretien « grill » en
  **cinq tours** (Q1–Q30, § 3.Q), tout tranché ; deux propositions écartées par
  Timothée (QR code du site, autocomplétion d'adresse), une recommandation
  maintenue contre la lettre de la demande (relances d'une tâche en cours), une
  simplification demandée par Timothée et acceptée (pas de fenêtre de conflit).
  Huit lots ajoutés en partie 2 (10 à 17). Sur « fait ce que tu penses est le
  mieux » : ordre du plus court au plus long, planche cliquable seulement avant
  le lot 17, et **commit de l'arbre** pour protéger les sept chantiers.
  Trouvé et corrigé au passage, résidu de l'incident du 18/09 : trois libellés
  d'harmonie (`endroits`, `ecartees`, `repertoireCompte`) écrits en 中文 sans le
  suffixe `_other` alors que les neuf autres pluriels du fichier l'ont — en
  chinois ils retombaient sur le français. Contrôles : `tsc` propre (la seule
  erreur vient de `.next/types`, artefact de développement qui cite une route
  supprimée), lint 0 erreur (54 avertissements préexistants), 370 chants
  valides, harmonie 74 tests verts sur trois appareils (un échec sur téléphone
  non reproductible seul : flottant sous charge).

- 19/09/2026 : `main` fusionné (`98a74fb`), suite complète verte (1 626). **Audit** en
  trois volets confiés à des agents (spec vs code, cohérence, lien tâches ↔ évènements),
  rapport et planche de look publiés. Sur le go de Timothée : **lot cohérence**
  (`e2d4c54`, tests rouges puis verts, suite complète verte : 1 656), puis **lot 17 G4,
  G5, G6** (export CSV et PDF, import initial, fin du repli 2026, onze grilles remplies
  dans l'app ; trois agents lancés pour Table / EDD / Campus ont été coupés par la limite
  de dépense avant d'écrire une ligne : tranches faites à la main), puis **lot 14** confié
  à un agent en arbre isolé, relu et intégré le soir même (`e13662e`). Docs corrigées (cette feuille, `CLAUDE.md`, trois specs,
  la vision). Look : 5 → 5A/5B/5C → 5C1/5C2/5C3 sur la planche, choix attendu.

- 26/09/2026 : **règles et outillage « Nouveau chant »** (`docs/spec-guidelines-cho.md`).
  Inventaire des 372 `.cho` et 795 partitions, trois audits par coordonnées (12 chants :
  fr couche texte 95 % même syllabe, zh scans 97,6 %, zh vectoriels 93,5 %, scan Word
  36/40 sur un autre mot), grill de 40 questions toutes tranchées par Timothée. Une seule
  source dans le repo : `docs/chants/00-nouveau-chant.md` (runbook), `01-format-cho.md`,
  `02-placement-accords.md`, `03-calque-jianpu.md` ; `CHORDPRO_GUIDELINES.md`, le dossier
  hors repo `Guidelines Chordpro/` et la Mission C obsolète retirés (skill `chord-placement`
  = pointeur). Outils `scripts/cho/` (`inspect`, `lint`, `pinyin`, `check`, `draft`) et
  `tests/nouveau-chant.spec.ts` (`PW_CHANT`). Aucun `.cho` modifié : les écarts du corpus
  sont dans `docs/chants/audit-corpus-2026-09-26.md`, chantier séparé.

- 27/09/2026 : **retours iPhone de Timothée** (§ 3 S). Barres opaques qui repeignent la
  page et son halo (V8, planche « Barres et texte », option B) ; accords de fin de ligne et
  débordement du texte agrandi corrigés (régressions de `dda9a9a`) ; poussé. Fusions et Dp
  tranchés (`spec-fusions-dp.md`), prévus la semaine suivante.

- 01/10/2026 : **demandes de Timothée** (§ 3 T). Go fusions et Dp : T1 à T4 codées, plus
  les idées d'harmonie par chant de fusion ; 有一位神 et les 13 autres scans gravés dans une
  autre tonalité que leur .cho corrigés ; spec des cours d'Harmonie écrite ; sons du piano en
  attente du bon fichier. Rien commité.

- 02/10/2026 : **suite des demandes du 01/10** (§ 3 T) : cours d'Harmonie (C0–C2, C4) et sons
  du RD-2000 (S0–S4) codés sur go, avec des agents pour l'import du cours, la correction du
  classeur et le remplacement de trois scans ; trois défauts relevés la veille corrigés. Rien
  commité.

- 03–04/10/2026 : **chantier Back-Office, grands écrans, petit déj, setlist** (§ 3 U). `main` fusionné
  (`1d2c140`), prototype Figma en texte vectoriel, planche des designs (version 10 puis 11), entretien en
  cinq tours, puis les dix specs U1 à U9 écrites le 04/10 (U1 par Claude, les autres par des agents en
  parallèle, relues et raccordées entre elles). Deux défauts déjà en ligne relevés. Rien codé, rien commité.

- 05–06/10/2026 : **chantier U codé** (§ 3 U, « Codé le 05–06/10/2026 ») : 62 tranches, 11 lots relus et
  corrigés, intégration verte, `ui/apple-design` = `2c64fbb` (144 commits, rien poussé). Deux coupures par la
  limite d'usage, relances sans rien refaire. Reste : publier les règles, tester en local, puis la mise en ligne
  sur ordre.

- 06–08/10/2026 : **agencement v18 et scène Pâques · Noël** (§ 3 V) : retours du test local, planche v18
  validée, deux specs, puis 24 tranches + Z en onze voies, relues et corrigées, intégration verte (8 349 verts
  sur cinq projets), `ui/apple-design` = `8abdf167` (rien poussé). Coupures par la limite d'usage et pour les
  cours de Timothée, relances sans rien refaire ; disque du Mac saturé par les caches des copies de travail
  (114 Go), nettoyé.

- 08/10/2026 (nuit) : **retouches v18** (§ 3 V, point 4) : 22 choix tranchés, `spec-retouches-v18.md`, go, quatre
  voies codées, relues et corrigées, intégration verte (8 433 verts), `ui/apple-design` = `f7afad39` (rien poussé).

- 08/10/2026 : **relevé des écarts du 27/09 appliqué sur `main`** (consigne du 08/10, go donné pour tous les lots), lots 1 à 14 sur 14 poussés. Chaque accord est remesuré sur la partition comme dans l'audit du corpus et placé comme elle (syllabe en français, caractère en chinois), la partition l'emportant sur un choix du relevé ; forme corrigée sur tout le chant ; reprises chinoises marquées non dépliées (règle ajoutée à 01). Rapport et avancement : `docs/chants/releve-2026-09-27-corrections.md`.
- 11/10/2026 : **corrections après le relevé** (« Corrige tous les problèmes », sur `main` puis fusion dans `ui/apple-design` ; spec `docs/spec-corrections-apres-releve.md`). Site : alternatives `[X (Y)]` transposées en entier, `{section_id}` qui garde l'identifiant d'une section dont le type change, `尾声/Final` et son abréviation, copie des paroles chinoises sans l'espace de tenue, mot latin d'une ligne chinoise jamais coupé, tonalité lisible sur téléphone, accords de fin de ligne gardés dans l'écran ; rouges d'avant le relevé (export CSV, équipes, retour à la liste). Chants : pinyin relu contre pypinyin (334 syllabes dans 107 chants, 61 exceptions ajoutées à 01), coquilles, sections remises sous la directive de leur type avec `{section_id}` (identifiants inchangés), orthographe des accords (12 chants et leurs calques). Restent à Timothée les insertions de sections (intros, interludes, refrains repris) : elles décalent les identifiants des setlists enregistrées.

- 08–10/10/2026 : **chantier 简谱, lot 1 « 简谱 par défaut »** (`spec-jianpu-integration.md`) : go et ordre de mise en
  ligne de Timothée (session cloud) ; L1-T1 à L1-T5 codées sur `main`, relecture critique avant le push (une régression
  corrigée : le rappel « À reporter sur la partition 简谱 » sur les chants français), **en ligne** (`24def353`) ; L1-T6 :
  `origin/main` fusionné dans `ui/apple-design` (`2467e46d`), cale K2 posée sur la branche. Coupures par la limite de
  dépense, relances sans rien refaire. Écarts à valider et rouges connus : « Avancement » de la spec.
- 12–17/10/2026 : **chantier 简谱, lot 3 « piste A partout »** (`spec-jianpu-integration.md`, `ui/apple-design`) : L3-T1a
  à L3-T1e (recadrage certifié à l'œil, 189 / 189), L3-T2a (scan en encre), L3-T2b (fenêtre : en-tête gravé coupé),
  L3-T2c (messages P7, K4), L3-T3 (page chant : en-tête du site, segment « 简谱 · Paroles »), L3-T4 (setlist, vue
  Partitions : en-tête d'un chant en paroles au-dessus du scan), L3-T5a (mode louange : scan entre les barres, K1 ;
  en-tête d'une ligne), L3-T5b (mode louange en paysage : structure en colonne à gauche, scan sur toute la hauteur),
  L3-T6 (PDF de setlist : scan coupé sous l'en-tête gravé, calque décalé, K4 en tête de page) faites et vérifiées par
  Opus ; L3-T7 partie cloud (18/10/2026) : `PW_SLUGS=all` 955 / 955 sur trois appareils, `jianpu-integration` vert sur
  cinq projets, planches clair et sombre et captures aux cinq projets regardées ; trois défauts du calque gelé, d'avant le
  lot, à trancher. Reste en local (Timothée) : mesure iOS, suite complète. Questions ouvertes : « Avancement » de la spec.
- 23/10/2026 : **rôle du Back-Office** redéfini (§ 3.AD) : planche du tableau de bord, entretien en quatre tours,
  vision écrite ; planche « Back-Office, les coulisses » publiée ; spec `spec-coulisses.md` (CO1 à CO9), mise en pause ; lot TB2 du tableau de bord seul. Rien de codé.
- 01/11/2026 : **export FreeShow** (lot FS) : sept projets de la régie décortiqués, réponses de Timothée (setlist entière en `.project`, chinois + pinyin, bouton régie seule, fin vide, pas de traduction, Century Gothic) ; spec `spec-export-freeshow.md` (FS1 à FS9). Rien de codé, go attendu.
- 01/11/2026 : **lot FS codé** sur `claude/export-freeshow` (go du jour) : fabrication du `.project` dans le navigateur (`src/lib/setlist/freeshow.ts`), bouton « Exporter pour FreeShow » pour la régie seule ; exemple à essayer dans FreeShow : `docs/freeshow/011126.project`. Pas en ligne ; seuils de découpe à régler après l'essai de la régie.
- 02/11/2026 : **espace Musiciens et scène des fêtes** (AM) : planche, Q1 à Q6 tranchées, spec `spec-espace-musiciens.md` ; lots EM (`e50abce`) et SF (`8f9db55`) codés sur `claude/espace-musiciens-scene` (go du jour), en ligne le jour même (`780a849`) : troisième espace Musiciens (Accords · Harmonie · Théorie musicale · RD-2000), Harmonie hors du menu du compte, « Cours » → « Théorie musicale » ; entrée Scène du Back-Office et carte d'À faire pour la coordination. Passes complètes : EM 1 029 verts puis corrections, SF 765 verts ; deux tests rouges antérieurs aux lots (spec, § État).
- 02/11/2026 : **équipe design** (demande de Timothée) : skills `impeccable` (allégé), `unslop`, `avoid-ai-design`, `web-design-guidelines` (consignes figées) installés après scan SkillSpector et contre-vérification ; agents `directeur-artistique`, `maquettiste`, `critique-design` et workflow `/planche` (`docs/orchestration.md` § 4). Aucun code du site touché.
- 02/11/2026 : **audit du design** par l'équipe design (demande de Timothée : « la DA est correcte, voir ce qui va et ce qui ne va pas ») : 314 captures, 93 constats retenus après contre-vérification, six visibles au premier coup d'œil ; rapport `audit-design-2026-11-02.md` (§ 4 : quatre chantiers proposés, § 5 : questions à trancher). Rien de codé, go attendu.
- 03/11/2026 : planches de corrections (sept groupes, propositions et recommandations), revue des 28 constats « à confirmer » (18 confirmés, 9 écartés, 1 gelé) ; préférences provisoires de Timothée, à valider après avoir tout vu : surface C (fond gris), contrôles B (trois), titres C (mixte), halos B (porteurs de couleur) — `audit-design-2026-11-02.md` § 5 bis. Audit des 55 pages restantes en cours. Rien de codé.
- 03/11/2026 : **go de Timothée** sur les corrections du design, « comme recommandé pour tout » (lot CD) : spec `spec-corrections-design.md` et 17 annexes (204 entrées, tranches T1a à T5), branche `claude/corrections-design`, rien sur `main`.
- 07/11/2026 : **lot CD codé jusqu'au bout** sur `claude/corrections-design` (rien sur `main`) : T4a échelle de texte B
  (12 / 13 / 15 / 17 / 22 / 30 px, plus de taille au pixel hors exceptions) et plancher (12 px, gris à 13 px dès
  1 024 px) ; T4b largeurs L1 (liste seule en colonne de 720 px alignée à gauche, en-tête à la même largeur, Mes
  services, fiche de gestion d'un évènement, Scène sur tablette, Setlists et page d'une setlist en tablette) ; T5 guide
  en 中文 (13 captures) et avis de langue unique dans Harmonie ; questions de T4 tranchées par la session (consigne de
  Timothée). Passes de tests divisées en sessions parallèles ; suite complète (18 403 tests, six sessions) : rouges
  réglés sauf trois antérieurs à T4 et T5 (`spec-corrections-design.md`, « Fin de lot »). Traductions 中文 à faire relire
  (Harmonie, 复制链接). **À valider en local par Timothée**, puis mise en ligne sur son ordre.
- 07/11/2026 : **pastilles Int et Inst** (AN) : signalement d'un membre (« Pm » se confond avec « P »), Timothée tranche « Int + Inst » ; spec `spec-abreviation-interlude.md`, lot AB-I codé sur `claude/cool-allen-pkzti6` (go du jour, `b538acc`), en ligne le jour même (ordre de Timothée).
- 07/11/2026 : **Tu es notre Dieu en A** : signalement d'un membre du 08/10/2026 (« la gamme originale est A et non D ») ; le fichier suivait la feuille de l'église en D. Go de Timothée : accords transposés de D en A, places inchangées, `{source}` gardée, ligne `#` d'explication dans le fichier. Les setlists où le chant est resté « tonalité d'origine » passent de D à A. Codé sur `claude/cool-allen-pkzti6` (`dba7002`), en ligne le jour même (ordre de Timothée).
- 07/11/2026 (soir) : **retouches V1 à V6** de la validation de Timothée sur écran large (go « 1 à 6 avec l'option A ») :
  index A–Z des Chants à hauteur de la liste ; case vide du dimanche (À faire) en « — » qui ouvre sa case du planning ;
  Setlists avec l'aperçu de la première setlist d'emblée ; fiche de Mes services en setlist + équipe ; colonne des
  partitions d'une setlist à 860 px centrée ; 简谱 centrée malgré les marges inégales des scans (`marges.json`). Tests
  ciblés en quatre sessions (2 659 tests), rouges réglés. Validé par Timothée en local, puis **lot CD en ligne le
  07/11/2026** (ordre de Timothée) : `main` fusionné dans la branche (Moi sans Harmonie, AB-I, Tu es notre Dieu en A,
  saison de scène gardés), puis `main` avancé jusqu'à elle.
- 08/11/2026 : **formulaire de réunion à part et retouches iPhone** (go « tout puis main ») : « une réunion n'est pas un
  évènement » → `ReunionForm` (sans bannière, fin, inscriptions ni « Plus d'options », liens visibles, prévenir allumé) ;
  champs date et heure du site qui débordaient sur iPhone (apparence native retirée, pictogramme) ; « Date de fin |
  Heure de fin » ; chevrons au lieu des triangles natifs. Spec `spec-corrections-design.md` ; rendu iOS à vérifier sur
  l'iPhone (Chromium seul ici).

## 7. Relecture adversariale (14/09/2026)

Relecteur à contexte vierge (skill `doubt-driven-development`), chargé de
démolir les parties 2 à 5 contre un contrat (pas de doublon, respect du
modèle de données des setlists, zones gelées, Hobby, permissions en double,
dimanche intouchable, trois appareils, FR + 中文). Cross-modèle : Gemini et
Codex ne sont pas installés ; relecture mono-modèle, chaque constat relu
contre le code. Classement : **agir** (le plan change), **arbitrer**
(question à Timothée), **compromis** (accepté tel quel), **bruit**.

| # | Constat | Classe | Résolution | Lot |
| --- | --- | --- | --- | --- |
| 1 | Une étape « Dp » inventée hors du modèle (`dp:…`) n'est pas résolue par `resolveStructureOverride` (uid inconnu → étape ignorée) et **disparaîtrait à l'enregistrement automatique de l'éditeur** (`toFormItem` → `buildSetlistItems`). | agir + arbitrer | **Matérialiser le Dp comme une vraie section** du chant adapté (`contentOverride` + `sectionOrigins`, comme les copies du mode Adapter) : tous les consommateurs (éditeur, PDF, mode louange, copie, sommaire) la voient sans code. Revers : la copie ne suit pas une correction ultérieure du `.cho`. **Tranché** : section du chant adapté, badge « Version modifiée » masqué quand seul un Dp a été ajouté. | 3 |
| 2 | Dp « rendue partout » vs PDF gelé et mode louange inchangé ; entre les lots 3 et 5 le PDF ignorerait une étape à part. | agir | Réglé par 1 : une section réelle sort dans le PDF et le mode louange sans toucher à leur code ; « mode louange inchangé » = ordre joué, pas « sans Dp ». | 3 |
| 3 | La vue partitions a **déjà** une ligne « ORDRE » (`SongView.tsx`, noms complets) ; le bandeau ferait une 4ᵉ représentation (avec puces de la vue liste, sommaire, bandeau 简谱). | agir | Le bandeau **remplace** la ligne ORDRE ; une seule fonction d'abréviation partagée par bandeau, sommaire, vue liste, bandeau 简谱 et PDF compact. Documents corrigés. | 3 |
| 4 | La liste des noms sans compte **existe déjà** (`admin/page.tsx`, « Planning sans compte »). | agir | Lot 1d écarté. Documents corrigés. | 1 |
| 5 | Sections uniques vs mode Adapter (qui vise une **occurrence** tapée), sommaire (défilement indexé par rang) et réglages **par occurrence** (notes, transitions, modulations). | agir | Règles : (a) en mode édition (Adapter), ordre joué forcé ; (b) sommaire indexé par section, pas par rang ; (c) une section n'est réimprimée que si une occurrence change de tonalité (unique par section **et** tonalité) ; (d) notes, transitions et nuances d'occurrence vivent dans le bandeau, le corps ne porte que ce qui est commun. | 3 |
| 6 | Rappels « FR et 中文 » : le serveur ne connaît pas la langue (choisie dans le navigateur) ; la cloche écrit un texte par fournée. | agir | La langue est mémorisée dans `notifPrefs/{uid}` (écrite par le client au changement) ; une entrée de cloche par destinataire. | 1c |
| 7 | Notification au président : type de préférence, trace dans la cloche, anti-doublon, auto-notification et homonymes non définis. | agir | Préférence « Setlist prête » ; `notifLog` `presentation-{setlistId}-{empreinte du lien}` ; l'auteur du lien n'est pas notifié ; nouveau `BellKind` ; tous les comptes d'un même nom sont notifiés. | 2 |
| 8 | Deux vues batteur (mode louange : noms complets agrandis ; vue partitions : bandeau abrégé) et la vue partitions ignore le rôle mémorisé. | agir + arbitrer | Même modèle d'étapes (`resolveSectionOccurrences` + `isRepeatOf`) ; « abréviations partout » se limite aux structures **en ligne** (bandeau, sommaire, vue liste, PDF compact), la vue structure du mode louange garde ses noms complets. **Tranché** : menu d'affichage à trois positions (Ordre joué / Sections uniques / Structure seule), par appareil, présélectionné par le rôle mémorisé. | 3 |
| 9 | Pastille « Sainte Cène » calculée (premier dimanche) vs colonne du Sheet. | compromis | Deux informations différentes (le dimanche de cène ; la personne qui aide) : la pastille reste, le nom s'affiche dès que la case est remplie, quel que soit le dimanche. | 1a |
| 10 | `fetchSheet` ne lit qu'un onglet du fichier fixe ; cache keyé par nom d'onglet. | agir | `fetchSheet(fileId, tab)` avec cache `${fileId}/${tab}` ; second identifiant en constante ; la colonne R de `Franco_Table_PtD` est explicitement ignorée. | 1b |
| 11 | Le rappel « Répétition Campus » reste une 2ᵉ notification ; `servantsForDate` donne un rôle technique, pas « Piano ». | agir | Corps construit par `findMyServices` (libellés « Piano », « Guitare »…), répétition Campus fondue dans le même message ; services Campus toujours exclus des rappels (règle conservée). | 1c |
| 12 | Rôle « événement », pôle « Événement », pôle « Louange » vs `serviceRoles` / `annonces` / `notify` : plusieurs représentations d'un même droit ; cible « régie » de la chaîne DA → régie non définie. | arbitrer (plus tard) | Un seul champ `poles` fixé dans la carte des modules avant le lot 6 ; « Louange » dérivé de `serviceRoles` ; cible « régie » **tranchée le 16/09/2026** : la régie du dimanche d'après le planning (`spec-taches.md`). | 6–7 |
| 13 | Évènements « église » publics vs annonces (texte, section, épinglé) vs planning (dimanches spéciaux, réservé aux connectés) : trois canaux pour une même date. | arbitrer | **Tranché** : les annonces fusionnent dans le calendrier (page Annonces supprimée, annonce sans date = entrée épinglée) ; migration au lot 6. | 6 |
| 14 | Inscriptions sans compte et places max : écritures anonymes et comptage concurrent. | agir | Lot 6 : inscriptions via route serveur (Admin SDK), comptage transactionnel, `events` en lecture publique, protection contre l'abus. | 6 |
| 15 | Nouveaux envois automatiques (échéances, chaîne, évènements) sans type de préférence. | agir | `NOTIF_TYPES` gagne `evenements` et `taches`, filtrés comme les autres. | 6–7 |
| 16 | Table d'abréviations incomplète (post-refrain, final, tag, interlude, sections « autre » à nom libre, 中文) ; « Pm » vs nuance « instrumental » ; type « final » inexistant. | agir + arbitrer | **Tranché** : I · C1 C2… · Pr · R · Po (post-refrain) · P (pont) · ~~Pm (interlude / instrumental)~~ Int (interlude) · Inst (instrumental), *revu le 07/11/2026 (§ 3.AN)* · F (final) · Tag · Dp · ×2 ; sections « autre » = nom écrit (ex. 间奏). La nuance « instrumental » reste une nuance (jouer sans voix), ~~Pm~~ Int / Inst est une section. | 3 |
| 17 | Le bandeau « nuance sous chaque étape + notes + transitions » ne tient pas sur une ligne à 390 px. | agir | Bandeau en grille qui passe à la ligne (étape = abréviation au-dessus de sa nuance) ; notes et transitions sur une ligne fine en dessous, pas en ligne ; **testé sur les trois appareils** avec un pire cas (fusion mélangée, 12 étapes). | 3 |
| 18 | Menu par sections vs barre du bas à 4 onglets figée et navigation sans compte (pas d'entrée vers le calendrier public). | arbitrer (lot 4) | Prérequis écrit du lot 4 : correspondance sections → onglets et navigation anonyme. | 4 |
| 19 | Règle `onboarding/{uid}` à rétablir (permissions en double) ; l'inscription est centrée sur le nom de planning alors que l'assemblée arrive au lot 6. | agir | Lot 8 : règle rétablie. Lot 6 : parcours d'inscription **sans** nom de planning déplacé en prérequis (`comptes-roles`). | 6, 8 |
| 20 | « Compact » n'a pas de sens pour un chant seul ; nuancier absent du PDF ; l'impression navigateur de la vue partitions est déjà un second export. | agir | Compact réservé au PDF de la setlist ; le lot 5 aligne les nuances du PDF sur le nuancier ; l'impression navigateur reste telle quelle. | 5 |

Bilan : 15 constats font changer le plan, 4 arbitrés par Timothée le soir
même (1, 8, 13, 16), 2 à arbitrer au moment de leur lot (12, 18), 1 compromis.
Aucun bruit : le relecteur avait raison partout où il a affirmé un fait.

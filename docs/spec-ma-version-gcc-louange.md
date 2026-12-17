# Ma version dans GCC Louange (BC)

Statut : **à spécifier**. Demande notée le 17/12/2026. Rien n'est codé. Le lot suit la règle du CLAUDE.md : planche,
spec complète, puis go de Timothée, dans une session neuve.

## Demande (Timothée, 17/12/2026, mots gardés)

- « peut être qu'il faut aussi avoir la possibilité de modifier un accord dans l'application des musiciens aussi »
- « je pense que tous les trucs de partage de version et tout on déplace dans l'application et on retire de
  l'application principale »
- Sur « Adapter » : « le président de louange aussi l'utilise mais il a pas accès à l'application des musiciens »
- Sur la proposition résumée ci-dessous : « oui »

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

## Avancement

| Date | Étape | Commit | Notes |
|---|---|---|---|
| 17/12/2026 | Demande notée | (ce commit) | Spec de cadrage seulement ; planche et spec complète à faire après le diagnostic de S2. |

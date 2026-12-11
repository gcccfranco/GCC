---
paths:
  - "content/songs/**"
  - "public/jianpu/**"
  - "scripts/jianpu/**"
  - "scripts/cho/**"
  - "src/components/jianpu/**"
  - "docs/chants/**"
---
# Chants et 简谱

- **Nouveau chant depuis une partition** (fr ou zh, `.cho` + calque 简谱) : `docs/chants/00-nouveau-chant.md`, seul point
  d'entrée ; outils `scripts/cho/` (`inspect`, `lint`, `pinyin`, `check`, `draft`) ; décisions dans
  `docs/spec-guidelines-cho.md`. Aucun accord ne se place à l'œil : `check.py` mesure, et tout doute s'écrit
  `{needs_review: …}`.
- ChordPro : `[accord]paroles`, `{directive: valeur}` en en-tête ; règles dans `docs/chants/01-format-cho.md` et
  `docs/chants/02-placement-accords.md`. `npm run validate` après toute modification d'un `.cho`.
- Tonalité recommandée : `{recommended_key: D}` sous `{key}`, **validée par Timothée** (`docs/tonalites-recommandees.md`) ;
  affichée par défaut, et un chant ajouté à une setlist y démarre.
- Chinois : `[C]caractères   pinyin` (trois espaces au moins entre caractères et pinyin). Après tout ajout de texte
  chinois : `python3 scripts/build-fonts.py` (Vercel ne peut pas le lancer ; `npm run validate` signale un caractère
  manquant).
- Jianpu simple : `{jianpu: 3 3 5 6 5}` sur la ligne juste au-dessus des paroles.
- Partition 简谱 : **l'image du scan** avec un calque des accords (`src/components/jianpu/JianpuSheet.tsx`,
  `public/jianpu/`). Le bloc `{start_of_jianpu}…{end_of_jianpu}` est encore lu par le parseur mais plus rendu.
- Une 简谱 se vérifie **à l'œil** : `npm run jianpu:audit <slug>` sort des PNG dans `scripts/jianpu/debug/`, à regarder,
  jamais à croire sur parole (protocole : `scripts/jianpu/LOOP.md`).

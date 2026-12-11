# Skills

58 skills dans `.claude/skills/` : 22 visibles, que leur description suffit à choisir, et 36 dormants
(`disable-model-invocation: true`), lancés par `/nom` ou ouverts par chemin (`.claude/skills/<nom>/SKILL.md`) pour
un besoin précis. Quel skill à quel moment : tableau de `docs/orchestration.md` § 4. En cas de conflit, le
`CLAUDE.md` racine gagne.

- Un skill de plus de 10 000 caractères s'ouvre par section.
- Un skill ajouté est dormant par défaut, prend une ligne dans ce tableau et se scanne avant d'être commité :
  `python3 scripts/scan-skills.py` (SkillSpector : `uv tool install git+https://github.com/NVIDIA/skillspector.git`).
  `--maj` accepte toutes les alertes d'un bloc : ne le lancer qu'après les avoir lues une à une, y compris celles
  des 19 skills du 10/11/2026 au soir, ajoutés sans scan sur consigne de Timothée.
- Versions allégées (`impeccable`, `stageshow`, `web-design-guidelines`) et skills retirés le 10/11/2026 : ne rien
  réinstaller en version complète sans décision de Timothée.

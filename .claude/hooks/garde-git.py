#!/usr/bin/env python3
"""Garde-fou git (hook PreToolUse sur Bash), décidé par Timothée le 11/12/2026.

- Pousser sur `main` : demande la confirmation de Timothée à l'écran (`ask`) ; c'est son ordre du moment.
  Compte aussi un push sans cible (ou `HEAD`) quand on est sur `main` ou que la commande y passe avant
  (`git checkout main && … && git push`), et `git push --all`.
- Refusé (`deny`) : `push --force` et variantes (`-f`, `-uf`, `+ref`), suppression d'une branche (distante, ou
  `git branch -d` / `-D`), indexer en bloc (`git add -A`, `--all`, `.`, `-u`, `-Av`, `git commit -a`) : on indexe
  par nom.
Silencieux (sortie 0, rien d'écrit) pour tout le reste. En cas d'erreur, il laisse passer.

Lecture de la commande (relecture du 12/12/2026) : elle se découpe en mots comme le fait le shell (les guillemets
tiennent, un message de commit ne compte pas), puis chaque mot `git` ouvre une sous-commande, où qu'il soit : après
`&&`, `;`, `|`, `&`, une parenthèse, `then`, `env`, `time`… Le texte donné à `bash -c` ou à `eval` est relu de même.
Essais : `tests/garde-git.spec.ts`.
"""
import json
import os
import re
import shlex
import subprocess
import sys

SHELLS = ("bash", "sh", "zsh", "dash", "eval")
OPERATEURS = re.compile(r"^[();<>|&]+$")


def decide(decision, reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": decision,
        "permissionDecisionReason": reason,
    }}, ensure_ascii=False))
    sys.exit(0)


def current_branch(cwd):
    try:
        return subprocess.run(["git", "symbolic-ref", "--short", "-q", "HEAD"], cwd=cwd or None,
                              capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception:
        return ""


def sans_heredocs(command):
    """La commande sans le corps de ses heredocs (`<<'FIN' … FIN`) : c'est du texte donné à une commande."""
    lignes, sortie, fin = command.split("\n"), [], None
    for ligne in lignes:
        if fin is not None:
            if ligne.strip() == fin:
                fin = None
            continue
        sortie.append(ligne)
        m = re.search(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1", ligne)
        if m:
            fin = m.group(2)
    return "\n".join(sortie)


def mots(command):
    """Les mots de la commande, opérateurs du shell à part ; les guillemets tiennent."""
    command = sans_heredocs(command)
    try:
        lex = shlex.shlex(command, posix=True, punctuation_chars=True)
        lex.whitespace_split = True
        lex.commenters = ""
        return list(lex)
    except ValueError:  # guillemet non fermé : au mieux
        return re.split(r"\s+|(?=[();|&])|(?<=[();|&])", command)


def git_parts(command, profondeur=0):
    """Chaque sous-commande git du texte, en liste de mots, sous-commande git en tête."""
    segment, courant, shell = [], None, False
    parts = []

    def ferme():
        nonlocal courant
        if courant:
            parts.append(courant)
        courant = None

    for brut in mots(command) + [";"]:
        if OPERATEURS.match(brut):
            ferme()
            segment, shell = [], False
            continue
        mot = brut.strip("`{}")
        if mot.startswith("$("):
            mot = mot[2:]
        nom = os.path.basename(mot)
        if nom == "git":
            ferme()
            courant = []
        elif courant is not None:
            courant.append(brut)
        elif nom in SHELLS and not segment:
            shell = True
        elif shell and profondeur < 3 and re.search(r"\s", brut):  # bash -c "git push origin main"
            parts.extend(git_parts(brut, profondeur + 1))
        if nom not in ("env", "time", "command", "exec", "sudo", "nohup", "then", "do", "else", "!") \
                and not re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", mot):
            segment.append(mot)

    for words in parts:
        while words and words[0].startswith("-"):  # git -C dir …, git --no-pager …
            words = words[2:] if words[0] in ("-C", "-c", "--git-dir", "--work-tree", "--namespace") else words[1:]
        if words:
            yield words


def court(flags, lettres):
    """Un drapeau court porte une de ces lettres, seul ou combiné (`-f`, `-uf`)."""
    return any(re.fullmatch(r"-[A-Za-z]+", f) and any(l in f for l in lettres) for f in flags)


def main():
    data = json.load(sys.stdin)
    command = (data.get("tool_input") or {}).get("command") or ""
    if "git" not in command:
        return
    cwd = data.get("cwd")
    sur_main = current_branch(cwd) == "main"
    for words in git_parts(command):
        sub, args = words[0], words[1:]
        flags = [a for a in args if a.startswith("-") and a != "-"]
        refs = [a for a in args if not a.startswith("-")]

        if sub in ("add", "stage") and (court(flags, "Au") or any(
                a in ("--all", "--update", "--no-ignore-removal", ".", "./", ":/", "*") for a in args)):
            decide("deny", "Indexer par nom (CLAUDE.md, Règles) : `git add <fichier> …`, jamais en bloc. "
                           "next-env.d.ts, tsconfig.json réécrits par un serveur de test, test-results/ et .next*/ "
                           "ne se commitent pas.")
        if sub == "commit" and (court(flags, "a") or "--all" in flags):
            decide("deny", "`git commit -a` indexe tout : indexer par nom avec `git add <fichier> …`, puis `git commit`.")
        if sub == "branch" and (court(flags, "dD") or "--delete" in flags):
            decide("deny", "Jamais de suppression de branche (CLAUDE.md, Règles).")
        if sub in ("checkout", "switch") and "--" not in args:
            # La branche où l'on sera pour la suite de la commande. Dans le doute (`-`, rien de lisible), on reste
            # prudent : un chemin restauré (`git checkout src/x.ts`) ne fait pas quitter `main`.
            cible = refs[0] if refs else ""
            if cible == "main" or "-" in args or cible.startswith("@{"):
                sur_main = True
            elif cible and not os.path.exists(os.path.join(cwd or ".", cible)):
                sur_main = False
        if sub != "push":
            continue
        if court(flags, "f") or any(f in ("--force", "--force-with-lease", "--force-if-includes", "--mirror")
                                    or f.startswith("--force-with-lease=") for f in flags) \
                or any(r.startswith("+") for r in refs[1:]):
            decide("deny", "Jamais de `push --force` (CLAUDE.md, Règles) : `git pull --rebase`, puis un push normal.")
        if court(flags, "d") or "--delete" in flags or any(r.startswith(":") for r in refs[1:]):
            decide("deny", "Jamais de suppression de branche (CLAUDE.md, Règles).")
        targets = refs[1:]  # refs[0] est le dépôt distant
        vers_main = any(re.search(r"(^|:)(refs/heads/)?main$", r) for r in targets) \
            or "--all" in flags or "--branches" in flags \
            or (sur_main and (not targets or any(re.fullmatch(r"(HEAD|@)(:.*)?", r) and ":" not in r for r in targets)))
        if vers_main:
            decide("ask", "Pousser sur `main` met le site en ligne : seulement sur l'ordre de Timothée, donné à "
                          "l'instant (CLAUDE.md, Règles). Timothée confirme ici.")


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:
        sys.exit(0)

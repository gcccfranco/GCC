#!/usr/bin/env python3
"""Garde-fou git (hook PreToolUse sur Bash), décidé par Timothée le 11/12/2026.

- Pousser sur `main` : demande la confirmation de Timothée à l'écran (`ask`) ; c'est son ordre du moment.
- Refusé (`deny`) : `push --force` et variantes, suppression d'une branche distante ou `git branch -D`,
  indexer en bloc (`git add -A`, `--all`, `.`, `-u`, `git commit -a`) : on indexe par nom.
Silencieux (sortie 0, rien d'écrit) pour tout le reste. En cas d'erreur, il laisse passer.
"""
import json
import re
import shlex
import subprocess
import sys


def decide(decision, reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": decision,
        "permissionDecisionReason": reason,
    }}, ensure_ascii=False))
    sys.exit(0)


def current_branch(cwd):
    try:
        return subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=cwd or None,
                              capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception:
        return ""


def git_parts(command):
    """Chaque sous-commande git du texte, en liste de mots, sous-commande git en tête."""
    for chunk in re.split(r"&&|\|\||;|\||\n", command):
        try:
            words = shlex.split(chunk)
        except ValueError:
            words = chunk.split()
        while words and re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", words[0]):  # VAR=x git …
            words = words[1:]
        if not words or words[0] != "git":
            continue
        words = words[1:]
        while words and words[0] in ("-C", "-c", "--git-dir", "--work-tree"):  # git -C dir …
            words = words[2:]
        if words:
            yield words


def main():
    data = json.load(sys.stdin)
    command = (data.get("tool_input") or {}).get("command") or ""
    if "git" not in command:
        return
    cwd = data.get("cwd")
    for words in git_parts(command):
        sub, args = words[0], words[1:]
        flags = [a for a in args if a.startswith("-")]
        refs = [a for a in args if not a.startswith("-")]

        if sub == "add" and any(a in ("-A", "--all", ".", "-u", "--update", ":/", "*") for a in args):
            decide("deny", "Indexer par nom (CLAUDE.md, Règles) : `git add <fichier> …`, jamais en bloc. "
                           "next-env.d.ts, tsconfig.json réécrits par un serveur de test, test-results/ et .next*/ "
                           "ne se commitent pas.")
        if sub == "commit" and any(re.fullmatch(r"-[A-Za-z]*a[A-Za-z]*", f) or f == "--all" for f in flags):
            decide("deny", "`git commit -a` indexe tout : indexer par nom avec `git add <fichier> …`, puis `git commit`.")
        if sub == "branch" and any(f in ("-D", "--delete") or re.fullmatch(r"-[A-Za-z]*D[A-Za-z]*", f)
                                   for f in flags):
            decide("deny", "Jamais de suppression de branche (CLAUDE.md, Règles).")
        if sub != "push":
            continue
        if any(f in ("-f", "--force", "--force-with-lease", "--force-if-includes", "--mirror")
               or f.startswith("--force-with-lease=") for f in flags) or any(r.startswith("+") for r in refs[1:]):
            decide("deny", "Jamais de `push --force` (CLAUDE.md, Règles) : `git pull --rebase`, puis un push normal.")
        if "-d" in flags or "--delete" in flags or any(r.startswith(":") for r in refs[1:]):
            decide("deny", "Jamais de suppression de branche (CLAUDE.md, Règles).")
        targets = refs[1:]  # refs[0] est le dépôt distant
        on_main = current_branch(cwd) == "main"
        vers_main = any(re.search(r"(^|:)(refs/heads/)?main$", r) for r in targets) or (
            on_main and (not targets or "HEAD" in targets))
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

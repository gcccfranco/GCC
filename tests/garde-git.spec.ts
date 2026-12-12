import { execFileSync, spawnSync } from "child_process";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { expect, test } from "@playwright/test";

// Garde-fou git (`.claude/hooks/garde-git.py`, CLAUDE.md § Règles) : un push vers `main` demande la confirmation de
// Timothée (`ask`) ; `push --force`, la suppression d'une branche et l'indexation en bloc sont refusés (`deny`) ;
// le reste passe en silence. Relecture du 12/12 : dix formes passaient (`git checkout main && … && git push`,
// `--all`, `-uf`, une parenthèse, `&`, `then`, `--no-pager`, `git branch -d`, `git add -Av`…). Le hook est rejoué
// à vide : aucune commande git n'est lancée, aucun navigateur n'est ouvert.

const HOOK = join(__dirname, "..", ".claude", "hooks", "garde-git.py");
// Deux dossiers hors du dépôt : l'un n'est pas un dépôt (la branche courante n'est pas `main`), l'autre est sur `main`.
const HORS = mkdtempSync(join(tmpdir(), "garde-hors-"));
const MAIN = mkdtempSync(join(tmpdir(), "garde-main-"));
execFileSync("git", ["init", "-q", "-b", "main", MAIN]);
writeFileSync(join(MAIN, "LISEZMOI.md"), "essai\n");

function verdict(commande: string, cwd: string): string {
  const r = spawnSync("python3", [HOOK], { input: JSON.stringify({ tool_input: { command: commande }, cwd }), encoding: "utf-8" });
  expect(r.status, r.stderr).toBe(0);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "passe";
}

const DEMANDE: [string, string][] = [
  ["git push origin main", HORS],
  ["git push origin sous-domaines:main", HORS],
  ["git push origin HEAD:refs/heads/main", HORS],
  ["git checkout main && git merge sous-domaines && git push", HORS],
  ["git switch main; git push origin HEAD", HORS],
  ["git checkout - && git push", HORS],
  ["git push origin --all", HORS],
  ["(git push origin main)", HORS],
  ["git fetch & git push origin main", HORS],
  ["if true; then git push origin main; fi", HORS],
  ["git --no-pager push origin main", HORS],
  ["git -C /ailleurs push origin main", HORS],
  ["env A=1 git push origin main", HORS],
  ["time git push origin main", HORS],
  ["bash -c 'git push origin main'", HORS],
  ["git status\ngit push origin main", HORS],
  ["cat <<'FIN'\ndu texte\nFIN\ngit push origin main", HORS],
  ["echo $(git push origin main)", HORS],
  ["/usr/bin/git push origin main", HORS],
  ["git push", MAIN],
  ["git push origin", MAIN],
  ["git push -u origin HEAD", MAIN],
  ["git checkout LISEZMOI.md && git push", MAIN],
];
const REFUSE: string[] = [
  "git push -f origin sous-domaines",
  "git push -uf origin sous-domaines",
  "git push --force-with-lease origin sous-domaines",
  "git push origin +sous-domaines",
  "git push origin :vieille",
  "git push -d origin vieille",
  "git branch -d vieille",
  "git branch -D vieille",
  "git branch --delete vieille",
  "git add -A",
  "git add -Av",
  "git add .",
  "git add -u",
  "git stage -A",
  "git commit -am message",
];
const PASSE: [string, string][] = [
  ["git push -u origin sous-domaines", HORS],
  ["git push", HORS],
  ["git push origin HEAD", HORS],
  ["git pull --rebase && git push origin sous-domaines", HORS],
  ["git checkout sous-domaines && git push", MAIN],
  ["git checkout main -- src/x.ts && git push origin sous-domaines", HORS],
  // Un message de commit ou un motif de recherche qui cite ces commandes n'en est pas une.
  ["git add src/a.ts && git commit -m 'garde : git push origin main demande, git add -A refusé' && git push -u origin sous-domaines", HORS],
  ["git commit -m \"$(cat <<'FIN'\nLe garde-fou voit git checkout main && git merge x && git push\nFIN\n)\"", HORS],
  ["git commit -q -F - <<'FIN'\nLe garde-fou voit git add -Av, git branch -d et git push origin main\nFIN\ngit log --oneline -1", HORS],
  ["grep -rn 'git push origin main' docs", HORS],
  ["git add -f .claude/hooks/garde-git.py", HORS],
  ["git branch -a", HORS],
  ["git log --oneline -5 origin/main", HORS],
  ["git diff main...HEAD --stat", HORS],
  ["git fetch origin main && git merge main", HORS],
  ["git commit --amend -m message", HORS],
];

test.describe("garde-fou git", () => {
  for (const [commande, cwd] of DEMANDE) {
    test(`demande confirmation${cwd === MAIN ? " (sur main)" : ""} : ${JSON.stringify(commande)}`, () => {
      expect(verdict(commande, cwd)).toBe("ask");
    });
  }
  for (const commande of REFUSE) {
    test(`refuse : ${JSON.stringify(commande)}`, () => {
      expect(verdict(commande, HORS)).toBe("deny");
    });
  }
  for (const [commande, cwd] of PASSE) {
    test(`laisse passer${cwd === MAIN ? " (sur main)" : ""} : ${JSON.stringify(commande)}`, () => {
      expect(verdict(commande, cwd)).toBe("passe");
    });
  }
});

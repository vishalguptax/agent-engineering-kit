import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { projectScripts } from "./scan.js";
import { readTargetFile, type Target } from "./target.js";

export const CHECK_SCRIPT = ".agent-kit/check.sh";
export const ANTI_CHEAT_SCRIPT = ".agent-kit/anti-cheat.sh";
export const CHECKS_CONF = ".agent-kit/checks.conf";
export const PROTECTED_LIST = ".agent-kit/protected";
export const PRE_COMMIT_HOOK = ".git/hooks/pre-commit";
/** The one line a pre-commit hook needs to run the checks. `prefix` is the kit's folder inside the repository ("apps/web/"). */
export function hookLine(prefix = ""): string {
  return `sh "$(git rev-parse --show-toplevel)/${prefix.replace(/[\\"$`]/g, "\\$&")}${CHECK_SCRIPT}" --staged`;
}
export const HOOK_LINE = hookLine();

const CHECKS_HEADER = `# Commands to run before each commit, one per line as "name: command", in two tiers:
#   [fast]  quick checks such as lint and type-check. With continuous checking on, they also run after each edit.
#   [gate]  slower checks such as tests and build. Lines before any section header count as [gate].
# In a monorepo, [gate apps/web] runs its commands inside apps/web, and only when something in it changed.
# Every command must pass for the commit to go through. Lines starting with # are ignored.
# In a [fast] command, {files} becomes the edited files (or "." for the whole project), e.g. "lint: npx eslint {files}".
# Run them yourself any time with: sh .agent-kit/check.sh (or sh .agent-kit/check.sh --fast)
`;

export const PROTECTED_TEMPLATE = `# Files agents must not change while building: one shell glob per line (* also matches /).
# The feature skill adds a plan's acceptance tests here. Remove a line to allow changes again.
`;

export const PRE_COMMIT_SCRIPT = `#!/bin/sh
# Agent Engineering Kit: run the project's checks before each commit (see .agent-kit/checks.conf).
exec ${HOOK_LINE}
`;

/** checks.conf: the header, then the user's confirmed commands (or commented examples if there are none). */
export function renderChecksConf(commands: string): string {
  const body = commands.trim();
  return body ? `${CHECKS_HEADER}\n${body}\n` : `${CHECKS_HEADER}# Examples:\n# [fast]\n# lint: npm run lint\n#\n# [gate]\n# test: npm test\n`;
}

/** Check commands from the project's own scripts (package.json scripts, then Makefile targets), sorted into tiers. */
export function suggestChecks(target: Target): string {
  const { scripts, makeTargets } = projectScripts(target);
  const fast: string[] = [];
  const gate: string[] = [];
  const pick = (tier: string[], name: string, candidates: string[]) => {
    const script = candidates.find((c) => scripts.has(c));
    if (script) tier.push(`${name}: ${scripts.get(script)}`);
  };
  pick(fast, "format", ["format:check", "fmt:check", "check:format"]);
  pick(fast, "lint", ["lint"]);
  pick(fast, "typecheck", ["typecheck", "type-check", "check-types", "tsc"]);
  pick(gate, "test", ["test"]);
  pick(gate, "build", ["build"]);
  if (fast.length + gate.length === 0) {
    for (const name of ["lint", "typecheck"]) if (makeTargets.includes(name)) fast.push(`${name}: make ${name}`);
    for (const name of ["check", "test"]) if (makeTargets.includes(name)) gate.push(`${name}: make ${name}`);
  }
  const sections = [["[fast]", fast], ["[gate]", gate]] as const;
  return sections
    .filter(([, lines]) => lines.length > 0)
    .map(([header, lines]) => `${header}\n${lines.join("\n")}\n`)
    .join("\n");
}

/** Whether the installer may write .git/hooks/pre-commit, or why the user should add the hook line themselves. */
export type HookPlacement = { kind: "write" } | { kind: "manual"; reason: string; line: string } | { kind: "no-git" };

/** The target's folder inside its git repository, with a trailing slash: "" at the top level or outside git. */
export function gitPrefix(target: Target): string {
  const result = spawnSync("git", ["rev-parse", "--show-prefix"], { cwd: target.root, encoding: "utf8" });
  return result.status === 0 ? result.stdout.replace(/\n$/, "") : "";
}

/**
 * Git never lets a clone install hooks, so neither does the installer on its behalf: the hook is written only when
 * everything it runs comes from the kit. A project that already has its own checks.conf or check.sh (e.g. a cloned
 * repo) gets the line to add by hand, after reading them. "Our hook" is recognised by its exact content, never by
 * the install record, which the project could have forged.
 */
export function hookPlacement(target: Target, kitCheckScript: string, kitAntiCheatScript: string | null = null): HookPlacement {
  const git = (...args: string[]) => spawnSync("git", args, { cwd: target.root, encoding: "utf8" });
  const inside = git("rev-parse", "--is-inside-work-tree");
  if (inside.error || inside.status !== 0) return { kind: "no-git" };
  const prefix = gitPrefix(target);
  const manual = (reason: string): HookPlacement => ({ kind: "manual", reason, line: hookLine(prefix) });
  const hooksPath = git("rev-parse", "--git-path", "hooks").stdout.trim();
  if (git("config", "core.hooksPath").stdout.trim() !== "") return manual("this repo sets core.hooksPath");
  for (const [marker, tool] of [[".husky", "husky"], ["lefthook.yml", "lefthook"], [".pre-commit-config.yaml", "the pre-commit framework"]]) {
    if (existsSync(path.join(target.root, marker))) return manual(`this repo uses ${tool}`);
  }
  if (prefix !== "") return manual("this folder is inside a larger repository, which has one set of git hooks for all of it");
  if (hooksPath !== ".git/hooks") return manual("this checkout keeps its git hooks outside the project folder (a worktree or submodule)");
  const hook = readTargetFile(target, PRE_COMMIT_HOOK);
  if (hook === PRE_COMMIT_SCRIPT) return { kind: "write" };
  if (hook !== null) return manual("this repo already has a pre-commit hook");
  if (readTargetFile(target, CHECKS_CONF) !== null) {
    return manual(`this project already has its own ${CHECKS_CONF}, which the hook would run on every commit. Read it first`);
  }
  for (const [file, kitVersion] of [[CHECK_SCRIPT, kitCheckScript], [ANTI_CHEAT_SCRIPT, kitAntiCheatScript]] as const) {
    const script = readTargetFile(target, file);
    if (script !== null && script !== kitVersion) {
      return manual(`this project already has its own ${file}, which the hook would run on every commit. Read it first`);
    }
  }
  return { kind: "write" };
}

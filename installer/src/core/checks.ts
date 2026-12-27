import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { OLD_STATE_DIR, readTargetFile, type Target } from "./target.js";

export const CHECK_SCRIPT = ".dayonekit/check.sh";
/** Where check.sh was before 3.0. Teammates' git hooks and CI still call it there, so an update keeps a copy. */
export const OLD_CHECK_SCRIPT = `${OLD_STATE_DIR}/check.sh`;
export const ANTI_CHEAT_SCRIPT = ".dayonekit/anti-cheat.sh";
export const ANTI_CHEAT_ALLOW = ".dayonekit/anti-cheat.allow";
export const CHECKS_CONF = ".dayonekit/checks.conf";
export const PROTECTED_LIST = ".dayonekit/protected";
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
# Run them yourself any time with: sh .dayonekit/check.sh (or sh .dayonekit/check.sh --fast)
`;

export const PROTECTED_TEMPLATE = `# Files agents must not change while building: one shell glob per line (* also matches /).
# The feature skill adds a plan's acceptance tests here. Remove a line to allow changes again.
`;

export const PRE_COMMIT_SCRIPT = `#!/bin/sh
# DayOneKit: run the project's checks before each commit (see .dayonekit/checks.conf).
# A branch from before the kit's 3.0 update still has it in .agent-kit.
root=$(git rev-parse --show-toplevel)
if [ ! -f "$root/${CHECK_SCRIPT}" ] && [ -f "$root/${OLD_CHECK_SCRIPT}" ]; then exec sh "$root/${OLD_CHECK_SCRIPT}" --staged; fi
exec ${HOOK_LINE}
`;

/** The hook as kits before 3.0 wrote it; until 1.9.1 under the project's old name. */
const HOOKS_BEFORE_3 = ["DayOneKit", "Agent Engineering Kit"].map(
  (name) => `#!/bin/sh\n# ${name}: run the project's checks before each commit (see ${OLD_STATE_DIR}/checks.conf).\nexec sh "$(git rev-parse --show-toplevel)/${OLD_CHECK_SCRIPT}" --staged\n`,
);

/** Whether a git hook is exactly the kit's, as written now or by an earlier version. */
export function isKitHook(text: string | null): boolean {
  return text !== null && [PRE_COMMIT_SCRIPT, ...HOOKS_BEFORE_3].includes(text);
}

/** Whether a checks.conf has at least one command, not only comments and section headers. */
export function hasCommands(conf: string): boolean {
  return conf.split("\n").some((line) => line.trim() !== "" && !/^\s*[#[]/.test(line));
}

/** checks.conf: the header, then the user's confirmed commands (or commented examples if there are none). */
export function renderChecksConf(commands: string): string {
  const body = commands.trim();
  return body ? `${CHECKS_HEADER}\n${body}\n` : `${CHECKS_HEADER}# Examples:\n# [fast]\n# lint: npm run lint\n#\n# [gate]\n# test: npm test\n`;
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
  if (isKitHook(hook)) return { kind: "write" };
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

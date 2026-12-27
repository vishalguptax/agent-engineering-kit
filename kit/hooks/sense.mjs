#!/usr/bin/env node
// DayOneKit — sense hook (continuous checks).
// After the agent edits a file, runs the [fast] checks (sh .agent-kit/check.sh --fast <file>) and sends only the
// failures back to the agent, trimmed. Runs only when the Harness Profile asks for continuous checking
// (.agent-kit/harness.conf: "verification: continuous", or "mode: strict"); a passing check prints nothing.
// Usage: node .agent-kit/sense.mjs --from <tool> [--format]   (the tool's after-edit hook JSON arrives on stdin)
//   --format  first runs .agent-kit/format.mjs on the same edit, so formatting and checking happen in order.
// It never blocks the agent: whatever happens, it exits 0.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { devNull } from "node:os";
import path from "node:path";

/** This runtime, for running another script: on a computer without Node that's the DayOneKit program (see run.sh). */
const RUNTIME = process.versions.bun ? [process.execPath, `--config=${devNull}`, "--no-env-file", `--tsconfig-override=${devNull}`] : [process.execPath];

/** The project's own checks must not inherit the switch run.sh sets for this script. */
const { BUN_BE_BUN: _, ...CHECK_ENV } = process.env;

const MAX_LINES = 40;
const CHECK_TIMEOUT_MS = 100_000;

const hookSpecific = (hookEventName) => (text) => ({ hookSpecificOutput: { hookEventName, additionalContext: text } });

/** Each tool's after-edit hook contract, from its hooks docs (see docs/supported-tools.md). */
const TOOLS = {
  claude: {
    // Cursor and Devin also run .claude/settings.json hooks; their own entries do the work there.
    skip: () => Boolean(process.env.CURSOR_VERSION || process.env.DEVIN_PROJECT_DIR),
    root: (payload) => process.env.CLAUDE_PROJECT_DIR || payload.cwd,
    file: (payload) => payload.tool_input?.file_path,
    feedback: hookSpecific("PostToolUse"),
  },
  // Codex hooks carry the patch text, not the file, so the [fast] checks run on the whole project.
  codex: { root: (payload) => payload.cwd || process.cwd(), file: () => undefined, feedback: hookSpecific("PostToolUse") },
  // Cursor, Devin and Copilot don't document the edited file's key in their tool input.
  cursor: { root: (payload) => process.env.CURSOR_PROJECT_DIR || payload.cwd || process.cwd(), file: () => undefined, feedback: (text) => ({ additional_context: text }) },
  devin: { root: (payload) => process.env.DEVIN_PROJECT_DIR || payload.cwd || process.cwd(), file: () => undefined, feedback: hookSpecific("PostToolUse") },
  copilot: { root: (payload) => payload.cwd || process.cwd(), file: () => undefined, feedback: (text) => ({ additionalContext: text }) },
  gemini: {
    root: (payload) => process.env.GEMINI_PROJECT_DIR || payload.cwd || process.cwd(),
    file: (payload) => payload.tool_input?.file_path,
    feedback: hookSpecific("AfterTool"),
  },
  augment: {
    root: (payload) => process.env.AUGMENT_PROJECT_DIR || payload.cwd || process.cwd(),
    file: (payload) => payload.tool_input?.path ?? payload.file_changes?.[0]?.path,
    feedback: hookSpecific("PostToolUse"),
  },
};

function main() {
  const from = process.argv[process.argv.indexOf("--from") + 1];
  const tool = TOOLS[from];
  if (!tool || tool.skip?.()) return;
  const raw = readFileSync(0, "utf8");
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return;
  }
  if (!payload || typeof payload !== "object") return;

  const root = projectRoot(tool.root(payload));
  if (!root || !existsSync(path.join(root, ".agent-kit/check.sh"))) return;
  if (process.argv.includes("--format") && existsSync(path.join(root, ".agent-kit/format.mjs"))) {
    spawnSync(RUNTIME[0], [...RUNTIME.slice(1), path.join(root, ".agent-kit/format.mjs"), "--from", from], { cwd: root, input: raw, stdio: ["pipe", "ignore", "ignore"], timeout: 30_000 });
  }
  if (!wantsContinuousChecks(root)) return;

  const edited = tool.file(payload);
  const relative = typeof edited === "string" && edited !== "" ? insideRoot(root, edited) : undefined;
  if (relative === null) return;
  const files = relative === undefined ? [] : [relative.startsWith("-") ? `./${relative}` : relative];
  const check = spawnSync("sh", [".agent-kit/check.sh", "--fast", ...files], { cwd: root, env: CHECK_ENV, encoding: "utf8", timeout: CHECK_TIMEOUT_MS });
  if (check.error || check.status === null || check.status > 1) {
    const why = check.status === null || check.error?.code === "ETIMEDOUT" ? `they took longer than ${CHECK_TIMEOUT_MS / 1000} s` : check.error?.code ?? `check.sh exited ${check.status}`;
    warn(`couldn't run the [fast] checks (${why}), so this edit wasn't checked.`);
    return;
  }
  if (check.status !== 1) return;
  const header = "The project's [fast] checks fail after this edit (sh .agent-kit/check.sh --fast). Fix these before moving on:";
  process.stdout.write(`${JSON.stringify(tool.feedback(trim(header, `${check.stdout}${check.stderr}`)))}\n`);
}

/** The Harness Profile's switch for this hook: continuous checking, or Strict mode (which forces it). */
function wantsContinuousChecks(root) {
  let conf;
  try {
    conf = readFileSync(path.join(root, ".agent-kit/harness.conf"), "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") warn(`couldn't read .agent-kit/harness.conf (${error.code}), so continuous checking is off.`);
    return false;
  }
  const settings = new Map();
  for (const raw of conf.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (line === "") continue;
    const match = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (match) settings.set(match[1].toLowerCase(), match[2].toLowerCase());
    else warn(`ignored "${raw.trim()}" in .agent-kit/harness.conf (expected "key: value").`);
  }
  for (const [key, allowed] of [["verification", ["final", "continuous"]], ["mode", ["quick", "standard", "strict"]]]) {
    const value = settings.get(key);
    if (value !== undefined && !allowed.includes(value)) warn(`.agent-kit/harness.conf has "${key}: ${value}"; use one of ${allowed.join(", ")}.`);
  }
  return settings.get("verification") === "continuous" || settings.get("mode") === "strict";
}

/**
 * The folder the kit is installed in: the nearest one with .agent-kit/check.sh, up to the git top level (in a monorepo it can
 * be a package). Outside git, the folder itself; null when it doesn't exist.
 */
function projectRoot(start) {
  if (typeof start !== "string" || start === "" || !existsSync(start)) return null;
  const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: start, encoding: "utf8" });
  if (top.status !== 0) return realpathSync(start);
  const stop = realpathSync(top.stdout.trim());
  let dir = realpathSync(start);
  while (dir !== stop && !existsSync(path.join(dir, ".agent-kit/check.sh")) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  return dir;
}

/** The edited file relative to the root (POSIX separators), or null if it's outside the project or missing. */
function insideRoot(root, file) {
  const absolute = path.resolve(root, file);
  if (!existsSync(absolute)) return null;
  const relative = path.relative(root, realpathSync(absolute));
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return relative.split(path.sep).join("/");
}

/** One line on stderr: tools show it to the user or in their logs, never to the agent as an instruction. */
function warn(message) {
  process.stderr.write(`DayOneKit sense hook ${message}\n`);
}

/** The header plus the output, at most MAX_LINES lines in all. */
function trim(header, output) {
  const lines = output.trimEnd().split("\n");
  const room = MAX_LINES - 1;
  if (lines.length <= room) return [header, ...lines].join("\n");
  const shown = lines.slice(0, room - 1);
  return [header, ...shown, `… ${lines.length - shown.length} more lines: run sh .agent-kit/check.sh --fast to see them all.`].join("\n");
}

try {
  main();
} catch {
  // A checking problem must never interrupt the agent.
}
process.exitCode = 0;

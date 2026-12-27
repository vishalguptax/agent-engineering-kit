#!/usr/bin/env node
// DayOneKit — stop-gate hook.
// When the agent is about to finish, runs `sh .agent-kit/check.sh` and, if it fails, tells the agent to keep going
// with the failure summary. Gives up (and says so loudly) after 3 blocks in a row, so it can never loop forever.
// Only checks when the working tree changed since the last result, or the agent committed since the last stop, so a
// question-and-answer turn costs nothing.
// Usage: node .agent-kit/stop-gate.mjs --from <tool>   (the tool's stop-hook JSON arrives on stdin)
// Anything unexpected (another tool's payload, no checks, no git) allows the stop: it exits 0 with no output.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

/** The project's own checks must not inherit the switch run.sh sets for this script. */
const { BUN_BE_BUN: _, ...CHECK_ENV } = process.env;

const MAX_BLOCKS = 3;
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const MAX_LINES = 40;
const CHECK_TIMEOUT_MS = 540_000;
/** Background work that may still be editing files; a stop while one runs is a pause, not the end of the work. */
const CLAUDE_EDITING_TASKS = new Set(["subagent", "workflow", "teammate"]);

/**
 * Each tool's stop-hook contract, from its hooks docs (see docs/supported-tools.md). `gaveUp` is the message shown
 * to the user when the gate gives up; tools whose docs show no such field get none (the last block already told
 * the agent to report it). `isPaused` is set only where the stop input documents work still in flight.
 */
const TOOLS = {
  claude: {
    // Cursor and Devin also run .claude/settings.json hooks; their own entries do the work there.
    skip: () => Boolean(process.env.CURSOR_VERSION || process.env.DEVIN_PROJECT_DIR),
    root: (payload) => process.env.CLAUDE_PROJECT_DIR || payload.cwd,
    isContinuation: (payload) => payload.stop_hook_active === true,
    isPaused: (payload) => Array.isArray(payload.background_tasks) && payload.background_tasks.some((task) => CLAUDE_EDITING_TASKS.has(task?.type)),
    block: (reason) => ({ decision: "block", reason }),
    gaveUp: (message) => ({ systemMessage: message }),
  },
  codex: {
    root: (payload) => payload.cwd || process.cwd(),
    isContinuation: (payload) => payload.stop_hook_active === true,
    block: (reason) => ({ decision: "block", reason }),
    gaveUp: null,
  },
  cursor: {
    root: (payload) => process.env.CURSOR_PROJECT_DIR || payload.cwd || process.cwd(),
    isContinuation: (payload) => Number(payload.loop_count) > 0,
    block: (reason) => ({ followup_message: reason }),
    gaveUp: null,
  },
  devin: {
    root: (payload) => process.env.DEVIN_PROJECT_DIR || payload.cwd || process.cwd(),
    isContinuation: (payload) => payload.stop_hook_active === true,
    block: (reason) => ({ decision: "block", reason }),
    gaveUp: null,
  },
  copilot: {
    root: (payload) => payload.cwd || process.cwd(),
    isContinuation: (payload) => payload.stop_hook_active === true,
    block: (reason) => ({ decision: "block", reason }),
    gaveUp: null,
  },
  antigravity: {
    // The workspace, not cwd: cwd is the agent's command folder and can move into another repository.
    root: (payload) => (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : undefined) || payload.cwd || process.cwd(),
    isContinuation: (payload) => payload.continuationActive === true,
    isPaused: (payload) => payload.fullyIdle === false,
    block: (reason) => ({ decision: "continue", reason }),
    gaveUp: null,
  },
  gemini: {
    root: (payload) => process.env.GEMINI_PROJECT_DIR || payload.cwd || process.cwd(),
    isContinuation: (payload) => payload.stop_hook_active === true,
    block: (reason) => ({ decision: "deny", reason }),
    gaveUp: null,
  },
};

function main() {
  const from = process.argv[process.argv.indexOf("--from") + 1];
  const tool = TOOLS[from];
  if (!tool || tool.skip?.()) return;
  let payload;
  try {
    payload = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return;
  }
  if (!payload || typeof payload !== "object") return;
  if (tool.isPaused?.(payload)) return;

  const root = projectRoot(tool.root(payload));
  if (!root || !existsSync(path.join(root, ".agent-kit/check.sh"))) return;
  const store = stateStore(root);
  const head = headCommit(root);
  const fingerprint = treeFingerprint(root, head) ?? newCommitFingerprint(root, head, store.read());
  if (fingerprint === null) {
    // Remember where a clean tree was, so a commit the agent makes later is recognised as new work.
    if (head && existsSync(path.join(root, ".agent-kit/checks.conf")) && store.read().head !== head) store.write({ ...store.read(), head });
    return;
  }

  // Several tools read each other's hook files, so two copies can run for one stop: the second steps aside.
  if (!store.lock()) return;
  try {
    gate(tool, payload, root, fingerprint, { ...store, write: (state) => store.write({ ...state, head }), get writable() { return store.writable; } });
  } finally {
    store.unlock();
  }
}

function gate(tool, payload, root, fingerprint, store) {
  const state = store.read();
  if (state.fingerprint === fingerprint && ["pass", "gave-up", "unchecked"].includes(state.result)) return;
  // Without a place to keep count, the tool's own "already continued" flag is the loop guard.
  if (!store.writable && tool.isContinuation(payload)) return;

  const check = spawnSync("sh", [".agent-kit/check.sh"], { cwd: root, env: CHECK_ENV, encoding: "utf8", timeout: CHECK_TIMEOUT_MS });
  if (check.error || check.status === null) {
    // Allow the stop (a hook must never trap the agent), but don't let it pass as verified.
    const why = check.error?.code === "ETIMEDOUT" || check.status === null ? `they took longer than ${CHECK_TIMEOUT_MS / 1000} s` : `${check.error?.code ?? "unknown error"}`;
    warn(`couldn't run the project's checks (${why}), so this stop was allowed and the work is NOT verified.`);
    if (tool.gaveUp) print(tool.gaveUp(`DayOneKit stop-gate couldn't run the project's checks (${why}). Tell the user the work is NOT verified.`));
    return;
  }
  if (check.status === 0 && /^nothing was checked: /m.test(check.stdout)) {
    // Not a pass. Said once, then again only after a real result, so it doesn't repeat on every turn.
    const message = check.stdout.trim();
    if (state.result !== "unchecked") {
      warn(`${message}. This work is NOT verified by the gate.`);
      if (tool.gaveUp) print(tool.gaveUp(`DayOneKit stop-gate: ${message}. This work is NOT verified by the gate.`));
    }
    store.write({ fingerprint, result: "unchecked", blocks: 0 });
    return;
  }
  if (check.status === 0) {
    store.write({ fingerprint, result: "pass", blocks: 0 });
    return;
  }
  const blocks = (state.result === "fail" ? state.blocks : 0) + 1;
  const summary = trim(`${check.stdout}${check.stderr}`);
  if (blocks > MAX_BLOCKS) {
    store.write({ fingerprint, result: "gave-up", blocks: 0 });
    if (tool.gaveUp) print(tool.gaveUp(`DayOneKit stop-gate: the project's checks still fail after ${MAX_BLOCKS} attempts, so this stop was allowed. Tell the user the work is NOT verified:\n${summary}`));
    return;
  }
  // Without a saved count, the tool's own "already continued" flag is what stops a loop.
  if (!store.write({ fingerprint, result: "fail", blocks }) && tool.isContinuation(payload)) return;
  const last = blocks === MAX_BLOCKS ? " This is the last block: if you can't fix it now, stop and tell the user the work is NOT verified, with this output." : "";
  print(tool.block(`The project's checks fail (sh .agent-kit/check.sh), so the work isn't done. Fix the cause, not the checks, then finish. (stop-gate block ${blocks} of ${MAX_BLOCKS})${last}\n${summary}`));
}

/**
 * The folder the kit is installed in: the nearest one with .agent-kit/check.sh, from the folder the tool reports up to the git
 * top level (in a monorepo it can be a package). Null outside git.
 */
function projectRoot(start) {
  if (typeof start !== "string" || start === "" || !existsSync(start)) return null;
  const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: start, encoding: "utf8" });
  if (git.status !== 0) return null;
  const top = realpathSync(git.stdout.trim());
  let dir = realpathSync(start);
  while (dir !== top && !existsSync(path.join(dir, ".agent-kit/check.sh")) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  return dir;
}

function headCommit(root) {
  const head = spawnSync("git", ["rev-parse", "--verify", "-q", "HEAD"], { cwd: root, encoding: "utf8" });
  return head.status === 0 ? head.stdout.trim() : undefined;
}

/**
 * For a clean tree: a fingerprint when HEAD is a commit made here since the last stop, else null. The reflog tells a
 * commit from a pull or a branch switch, whose code isn't the agent's to fix.
 */
function newCommitFingerprint(root, head, state) {
  if (!head || !state.head || state.head === head) return null;
  const log = spawnSync("git", ["reflog", "-50", "--format=%H %gs"], { cwd: root, encoding: "utf8" });
  const entries = log.status === 0 ? log.stdout.split("\n") : [];
  const seen = entries.findIndex((entry) => entry.startsWith(state.head));
  const isNewWork = entries.slice(0, seen === -1 ? entries.length : seen).some((entry) => /^\w+ commit/.test(entry));
  return isNewWork ? `commit-${head}` : null;
}

/**
 * The last commit and the changes since (tracked diffs, plus untracked files' names, sizes and times); null if clean.
 * When git can't diff, a one-off value, so the checks run rather than trusting an old result.
 */
function treeFingerprint(root, head) {
  const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const status = git("status", "--porcelain", "--untracked-files=all", "--", ".");
  if (status.status !== 0 || status.stdout.trim() === "") return null;
  // Before the first commit there's no HEAD: compare with git's empty tree.
  const diff = git("diff", head ? "HEAD" : EMPTY_TREE, "--no-ext-diff", "--binary", "--", ".");
  if (diff.status !== 0) return `unknown-${Date.now()}`;
  const hash = createHash("sha256").update(`${head}\n`).update(status.stdout).update(diff.stdout);
  for (const file of git("ls-files", "-z", "--others", "--exclude-standard").stdout.split("\0").filter(Boolean)) {
    try {
      const { size, mtimeMs } = statSync(path.join(root, file));
      hash.update(`${file}\0${size}\0${mtimeMs}\0`);
    } catch {
      hash.update(`${file}\0gone\0`);
    }
  }
  return hash.digest("hex");
}

/** .agent-kit/state/stop-gate.json, written only when .agent-kit and state are real directories inside the project. */
function stateStore(root) {
  const kitDir = path.join(root, ".agent-kit");
  const dir = path.join(kitDir, "state");
  const file = path.join(dir, "stop-gate.json");
  const lockDir = path.join(dir, "stop-gate.lock");
  const safe = () => {
    try {
      if (!lstatSync(kitDir).isDirectory()) return false;
      if (!existsSync(dir)) mkdirSync(dir);
      return lstatSync(dir).isDirectory() && realpathSync(dir) === dir && (!existsSync(file) || lstatSync(file).isFile());
    } catch {
      return false;
    }
  };
  let writable = safe();
  let locked = false;
  return {
    get writable() {
      return writable;
    },
    /** mkdir is atomic, so only one copy gets the lock; one older than the check timeout was left by a crash. */
    lock() {
      if (!writable) return true;
      try {
        if (existsSync(lockDir) && Date.now() - lstatSync(lockDir).mtimeMs > CHECK_TIMEOUT_MS + 60_000) rmSync(lockDir, { recursive: true });
        mkdirSync(lockDir);
        locked = true;
        return true;
      } catch (error) {
        if (error.code !== "EEXIST") warn(`couldn't take its lock ${lockDir} (${error.code}), so this stop wasn't checked.`);
        return false;
      }
    },
    unlock() {
      if (locked) rmSync(lockDir, { recursive: true, force: true });
    },
    read() {
      if (!writable) return {};
      try {
        const data = JSON.parse(readFileSync(file, "utf8"));
        return {
          fingerprint: typeof data.fingerprint === "string" ? data.fingerprint : undefined,
          result: ["pass", "fail", "gave-up", "unchecked"].includes(data.result) ? data.result : undefined,
          blocks: Number.isInteger(data.blocks) && data.blocks >= 0 ? data.blocks : 0,
          head: typeof data.head === "string" ? data.head : undefined,
        };
      } catch {
        return {};
      }
    },
    /** False when the state couldn't be saved; from then on the tool's own loop flag applies. */
    write(state) {
      if (!writable) return false;
      try {
        const ignore = path.join(dir, ".gitignore");
        // lstat, not exists: a dangling symlink must not be followed out of the project.
        if (!isPresent(ignore)) writeFileSync(ignore, "*\n", { flag: "wx" });
        writeFileSync(file, `${JSON.stringify(state)}\n`);
        return true;
      } catch (error) {
        warn(`couldn't save its state in ${file} (${error.code}); the tool's own loop limit applies instead.`);
        writable = false;
        return false;
      }
    },
  };
}

function isPresent(file) {
  try {
    lstatSync(file);
    return true;
  } catch {
    return false;
  }
}

/** One line on stderr: tools show it to the user or in their logs, never to the agent as an instruction. */
function warn(message) {
  process.stderr.write(`DayOneKit stop-gate ${message}\n`);
}

function trim(output) {
  const lines = output.trimEnd().split("\n");
  if (lines.length <= MAX_LINES) return lines.join("\n");
  return `${lines.slice(0, MAX_LINES).join("\n")}\n… ${lines.length - MAX_LINES} more lines: run sh .agent-kit/check.sh to see them all.`;
}

function print(output) {
  process.stdout.write(`${JSON.stringify(output)}\n`);
}

try {
  main();
} catch {
  // A hook problem must never trap the agent: allow the stop.
}
process.exitCode = 0;

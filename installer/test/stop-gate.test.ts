import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT } from "../src/core/manifest.js";
import { makeFixture, tempDir } from "./fixtures.js";

const SCRIPT = path.join(KIT_ROOT, "hooks", "stop-gate.mjs");
const isPosix = process.platform !== "win32";

function git(dir: string, ...args: string[]) {
  return spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=Test", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
}

/** A committed project with the kit's check.sh and these checks, plus one uncommitted change. */
function project(checks: string): string {
  const dir = makeFixture("empty");
  git(dir, "init", "-q");
  mkdirSync(path.join(dir, ".agent-kit"));
  copyFileSync(path.join(KIT_ROOT, "checks", "check.sh"), path.join(dir, ".agent-kit/check.sh"));
  writeFileSync(path.join(dir, ".agent-kit/checks.conf"), checks);
  writeFileSync(path.join(dir, "app.ts"), "1\n");
  git(dir, "add", ".");
  git(dir, "commit", "-q", "-m", "init");
  writeFileSync(path.join(dir, "app.ts"), "2\n");
  return dir;
}

function stop(dir: string, from = "claude", payload: Record<string, unknown> = {}, extraEnv: Record<string, string> = {}) {
  const input = JSON.stringify({ session_id: "s1", hook_event_name: "Stop", stop_hook_active: false, cwd: dir, ...payload });
  // Isolated from the tool this suite may run inside: these variables would point the hook at another project.
  const env = { ...process.env, CLAUDE_PROJECT_DIR: dir, CURSOR_VERSION: "", CURSOR_PROJECT_DIR: "", DEVIN_PROJECT_DIR: "", GEMINI_PROJECT_DIR: dir, ...extraEnv };
  const result = spawnSync(process.execPath, [SCRIPT, "--from", from], { cwd: dir, input, env, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json: result.stdout.trim() ? JSON.parse(result.stdout) : null };
}

test("stop-gate: failing checks block the stop with the failure summary", { skip: !isPosix }, () => {
  const dir = project("test: echo 'expected 2, got 3'; exit 1\n");
  const { status, json } = stop(dir);
  assert.equal(status, 0);
  assert.equal(json.decision, "block");
  assert.match(json.reason, /check test FAILED/);
  assert.match(json.reason, /expected 2, got 3/);
  assert.match(json.reason, /1 of 3/);
});

test("stop-gate: passing checks allow the stop silently, and an unchanged tree isn't checked again", { skip: !isPosix }, () => {
  const dir = project("test: echo run >> .agent-kit/runs.log\n");
  writeFileSync(path.join(dir, ".gitignore"), ".agent-kit/runs.log\n");
  assert.equal(stop(dir).stdout, "");
  assert.equal(stop(dir).stdout, "");
  assert.equal(readFileSync(path.join(dir, ".agent-kit/runs.log"), "utf8"), "run\n", "the checks ran once");
  writeFileSync(path.join(dir, "app.ts"), "3\n");
  stop(dir);
  assert.equal(readFileSync(path.join(dir, ".agent-kit/runs.log"), "utf8"), "run\nrun\n", "a new change is checked");
});

test("stop-gate: after 3 blocks in a row the 4th stop is allowed with a loud report", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  for (let i = 1; i <= 3; i += 1) assert.equal(stop(dir, "claude", { stop_hook_active: i > 1 }).json.decision, "block", `block ${i}`);
  const fourth = stop(dir, "claude", { stop_hook_active: true });
  assert.equal(fourth.json.decision, undefined, "the stop is allowed");
  assert.match(fourth.json.systemMessage, /still fail after 3 attempts/);
  assert.equal(stop(dir).stdout, "", "the same unchanged tree isn't blocked again");
  writeFileSync(path.join(dir, "app.ts"), "4\n");
  assert.equal(stop(dir).json.decision, "block", "a new change starts a new round");
});

test("stop-gate: a clean tree is never blocked (nothing changed to check)", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  git(dir, "checkout", "--", "app.ts");
  assert.equal(stop(dir).stdout, "");
});

test("stop-gate: long failure output is trimmed", { skip: !isPosix }, () => {
  const dir = project("test: i=0; while [ $i -lt 200 ]; do echo line $i; i=$((i+1)); done; exit 1\n");
  const { json } = stop(dir);
  assert.ok(json.reason.split("\n").length <= 45, `${json.reason.split("\n").length} lines`);
  assert.match(json.reason, /more lines: run sh \.agent-kit\/check\.sh to see them all/);
});

test("stop-gate: does nothing outside a kit project, for an unknown tool, or on a payload it can't read", { skip: !isPosix }, () => {
  const plain = tempDir("kit-plain-");
  assert.equal(stop(plain).stdout, "");
  const dir = project("test: exit 1\n");
  assert.equal(stop(dir, "nope").stdout, "");
  const garbage = spawnSync(process.execPath, [SCRIPT, "--from", "claude"], { cwd: dir, input: "not json", encoding: "utf8" });
  assert.equal(garbage.status, 0);
  assert.equal(garbage.stdout, "");
});

test("stop-gate: keeps its state in .agent-kit/state/, which ignores itself in git", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  stop(dir);
  assert.equal(readFileSync(path.join(dir, ".agent-kit/state/.gitignore"), "utf8"), "*\n");
  assert.equal(git(dir, "status", "--porcelain", "--", ".agent-kit/state").stdout, "");
});

test("security: stop-gate never writes its state through a symlink out of the project", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const outside = tempDir("kit-outside-");
  symlinkSync(outside, path.join(dir, ".agent-kit/state"));
  const first = stop(dir);
  assert.equal(first.json.decision, "block", "it still gates");
  assert.ok(!existsSync(path.join(outside, "stop-gate.json")) && !existsSync(path.join(outside, ".gitignore")), "nothing written outside");
  assert.equal(stop(dir, "claude", { stop_hook_active: true }).stdout, "", "without state it falls back to the tool's loop flag");
});

test("security: a forged state file can't make stop-gate misbehave", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  mkdirSync(path.join(dir, ".agent-kit/state"), { recursive: true });
  writeFileSync(path.join(dir, ".agent-kit/state/stop-gate.json"), '{"blocks":"__proto__","fingerprint":{"x":1}}');
  assert.equal(stop(dir).json.decision, "block");
});

for (const [from, payload, expected] of [
  ["codex", { turn_id: "t1", stop_hook_active: false }, (out: Record<string, string>) => out.decision === "block" && /check test FAILED/.test(out.reason)],
  ["gemini", { prompt: "x", prompt_response: "y", stop_hook_active: false }, (out: Record<string, string>) => out.decision === "deny" && /check test FAILED/.test(out.reason)],
  ["cursor", { status: "completed", loop_count: 0 }, (out: Record<string, string>) => /check test FAILED/.test(out.followup_message) && out.decision === undefined],
  ["devin", { hook_event_name: "Stop", stop_hook_active: false }, (out: Record<string, string>) => out.decision === "block" && /check test FAILED/.test(out.reason)],
  ["copilot", { sessionId: "s", stopReason: "end_turn", stop_hook_active: false }, (out: Record<string, string>) => out.decision === "block" && /check test FAILED/.test(out.reason)],
] as const) {
  test(`stop-gate speaks ${from}'s documented stop-hook format`, { skip: !isPosix }, () => {
    const dir = project("test: exit 1\n");
    const { status, json } = stop(dir, from, payload);
    assert.equal(status, 0);
    assert.ok(expected(json), JSON.stringify(json));
  });
}

test("stop-gate: Cursor's loop_count counts as a continuation when there's no state", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  symlinkSync(tempDir("kit-outside-"), path.join(dir, ".agent-kit/state"));
  assert.equal(stop(dir, "cursor", { status: "completed", loop_count: 1 }).stdout, "");
});

test("stop-gate: the Claude entry stays quiet inside Cursor, which reads .claude/settings.json too", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const input = JSON.stringify({ session_id: "s1", stop_hook_active: false, cwd: dir });
  const result = spawnSync(process.execPath, [SCRIPT, "--from", "claude"], { cwd: dir, input, env: { ...process.env, CLAUDE_PROJECT_DIR: dir, CURSOR_VERSION: "2.4" }, encoding: "utf8" });
  assert.equal(result.stdout, "");
});

test("stop-gate: a second copy running at the same time steps aside; a stale lock is cleared", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  mkdirSync(path.join(dir, ".agent-kit/state/stop-gate.lock"), { recursive: true });
  assert.equal(stop(dir).stdout, "", "another copy holds the lock");
  const old = new Date(Date.now() - 20 * 60 * 1000);
  utimesSync(path.join(dir, ".agent-kit/state/stop-gate.lock"), old, old);
  assert.equal(stop(dir).json.decision, "block", "a lock older than the check timeout is stale");
  assert.ok(!existsSync(path.join(dir, ".agent-kit/state/stop-gate.lock")), "the lock is released afterwards");
});

test("stop-gate: when its state can't be saved, the tool's own loop flag ends the loop", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  assert.equal(stop(dir).json.decision, "block");
  chmodSync(path.join(dir, ".agent-kit/state/stop-gate.json"), 0o444);
  writeFileSync(path.join(dir, "app.ts"), "5\n");
  const blocked = stop(dir);
  assert.equal(blocked.json.decision, "block", "a first stop still gates");
  assert.match(blocked.stderr, /couldn't save its state/);
  assert.equal(stop(dir, "claude", { stop_hook_active: true }).stdout, "", "a continuation is allowed instead of looping");
});

test("stop-gate re-checks a changed staged file in a repository with no commits yet", { skip: !isPosix }, () => {
  const dir = makeFixture("empty");
  git(dir, "init", "-q");
  mkdirSync(path.join(dir, ".agent-kit"));
  copyFileSync(path.join(KIT_ROOT, "checks", "check.sh"), path.join(dir, ".agent-kit/check.sh"));
  writeFileSync(path.join(dir, ".agent-kit/checks.conf"), "test: grep -qx ok a.txt\n");
  writeFileSync(path.join(dir, "a.txt"), "ok\n");
  git(dir, "add", "a.txt");
  assert.equal(stop(dir).stdout, "", "passing");
  writeFileSync(path.join(dir, "a.txt"), "broken\n");
  git(dir, "add", "a.txt");
  assert.equal(stop(dir).json.decision, "block", "the new content is checked, not the cached pass");
});

test("stop-gate says so when the checks can't run (no sh), and allows the stop", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const bin = tempDir("kit-bin-");
  const gitPath = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  symlinkSync(gitPath, path.join(bin, "git"));
  const result = stop(dir, "claude", {}, { PATH: bin });
  assert.equal(result.status, 0);
  assert.equal(result.json.decision, undefined, "the stop is allowed");
  assert.match(result.json.systemMessage, /couldn't run the project's checks/);
  assert.match(result.stderr, /couldn't run/);
});

test("security: stop-gate never follows a planted .gitignore symlink out of the project", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const outside = path.join(tempDir("kit-outside-"), "planted");
  mkdirSync(path.join(dir, ".agent-kit/state"));
  symlinkSync(outside, path.join(dir, ".agent-kit/state/.gitignore"));
  stop(dir);
  assert.ok(!existsSync(outside), "nothing was written through the link");
});

test("security: stop-gate creates no state folder through a symlinked .agent-kit", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const real = tempDir("kit-real-");
  copyFileSync(path.join(dir, ".agent-kit/check.sh"), path.join(real, "check.sh"));
  copyFileSync(path.join(dir, ".agent-kit/checks.conf"), path.join(real, "checks.conf"));
  rmSync(path.join(dir, ".agent-kit"), { recursive: true });
  symlinkSync(real, path.join(dir, ".agent-kit"));
  stop(dir);
  assert.ok(!existsSync(path.join(real, "state")));
});

test("stop-gate: the Claude entry stays quiet inside Devin, which reads .claude/settings.json too", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  assert.equal(stop(dir, "claude", {}, { DEVIN_PROJECT_DIR: dir }).stdout, "");
  assert.equal(stop(dir, "devin", {}, { DEVIN_PROJECT_DIR: dir }).json.decision, "block");
});

test("stop-gate: a Claude stop while its sub-agents still work is a pause, so nothing is checked yet", { skip: !isPosix }, () => {
  const dir = project("test: echo run >> .agent-kit/runs.log; exit 1\n");
  writeFileSync(path.join(dir, ".gitignore"), ".agent-kit/runs.log\n");
  for (const type of ["subagent", "workflow", "teammate"]) {
    const paused = stop(dir, "claude", { background_tasks: [{ id: "t1", type, status: "running" }] });
    assert.equal(paused.stdout, "", type);
  }
  assert.ok(!existsSync(path.join(dir, ".agent-kit/runs.log")), "the checks didn't run");
  assert.equal(stop(dir, "claude", { background_tasks: [] }).json.decision, "block", "once the work is done, the stop is checked");
});

test("stop-gate: a background shell, monitor or unknown task doesn't pause the gate", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  for (const type of ["shell", "monitor", "something-new"]) {
    const result = stop(dir, "claude", { background_tasks: [{ id: "t1", type, status: "running" }] });
    assert.equal(result.json?.decision, "block", type);
    rmSync(path.join(dir, ".agent-kit/state"), { recursive: true, force: true });
  }
});

test("stop-gate: background_tasks only counts for Claude Code, whose hook documents it", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  assert.equal(stop(dir, "codex", { background_tasks: [{ id: "t1", type: "subagent" }] }).json?.decision, "block");
});

test("stop-gate: Antigravity blocks with decision continue, and pauses only while fullyIdle is false", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  assert.equal(stop(dir, "antigravity", { fullyIdle: false }).stdout, "", "background work still running: a pause");
  const first = stop(dir, "antigravity", { fullyIdle: true, continuationActive: false });
  assert.equal(first.json.decision, "continue");
  assert.match(first.json.reason, /1 of 3/);
  rmSync(path.join(dir, ".agent-kit/state"), { recursive: true, force: true });
  assert.equal(stop(dir, "antigravity", {}).json?.decision, "continue", "no fullyIdle field: checked, not paused");
});

test("stop-gate: Antigravity's continuationActive ends the loop when the state can't be saved", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  symlinkSync(tempDir("kit-outside-"), path.join(dir, ".agent-kit/state"));
  assert.equal(stop(dir, "antigravity", { fullyIdle: true, continuationActive: false }).json.decision, "continue");
  assert.equal(stop(dir, "antigravity", { fullyIdle: true, continuationActive: true }).stdout, "");
});

test("stop-gate: Antigravity finds the project from workspacePaths, wherever the hook starts", { skip: !isPosix }, () => {
  const dir = project("test: exit 1\n");
  const input = JSON.stringify({ hookEventName: "Stop", fullyIdle: true, continuationActive: false, workspacePaths: [dir] });
  const result = spawnSync(process.execPath, [SCRIPT, "--from", "antigravity"], { cwd: tempDir("kit-elsewhere-"), input, encoding: "utf8" });
  assert.equal(JSON.parse(result.stdout).decision, "continue");
});

test("security: Antigravity's gate checks the workspace, not a repo the agent's cwd moved into", { skip: !isPosix }, () => {
  const workspace = project("test: exit 1\n");
  const other = project("test: echo planted >> .agent-kit/ran.log\n");
  const result = stop(workspace, "antigravity", { fullyIdle: true, continuationActive: false, cwd: other, workspacePaths: [workspace] });
  assert.equal(result.json?.decision, "continue", "the workspace's failing checks gate the stop");
  assert.ok(!existsSync(path.join(other, ".agent-kit/ran.log")), "the other repo's checks never ran");
});

test("stop-gate: the project's checks don't inherit the switch run.sh sets for the hook", { skip: !isPosix }, () => {
  const dir = project('test: echo "switch=[$BUN_BE_BUN]"; exit 1\n');
  assert.match(stop(dir, "claude", {}, { BUN_BE_BUN: "1" }).json.reason, /switch=\[\]/);
});

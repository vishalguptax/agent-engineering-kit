import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT } from "../src/core/manifest.js";
import { makeFixture, tempDir } from "./fixtures.js";

const SCRIPT = path.join(KIT_ROOT, "hooks", "sense.mjs");
const isPosix = process.platform !== "win32";

/** A git project with the kit's check.sh, these checks, and (optionally) a Harness Profile setting. */
function project(checks: string, harness: string | null = "verification: continuous\n"): string {
  const dir = makeFixture("empty");
  spawnSync("git", ["init", "-q"], { cwd: dir });
  mkdirSync(path.join(dir, ".dayonekit"));
  mkdirSync(path.join(dir, "src"));
  writeFileSync(path.join(dir, "src/a.ts"), "x\n");
  copyFileSync(path.join(KIT_ROOT, "checks", "check.sh"), path.join(dir, ".dayonekit/check.sh"));
  writeFileSync(path.join(dir, ".dayonekit/checks.conf"), checks);
  if (harness !== null) writeFileSync(path.join(dir, ".dayonekit/harness.conf"), harness);
  return dir;
}

function sense(dir: string, from: string, payload: unknown, args: string[] = [], env: Record<string, string> = {}) {
  const result = spawnSync(process.execPath, [SCRIPT, "--from", from, ...args], {
    cwd: dir,
    input: JSON.stringify(payload),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, CURSOR_VERSION: "", DEVIN_PROJECT_DIR: "", ...env },
    encoding: "utf8",
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json: result.stdout.trim() ? JSON.parse(result.stdout) : null };
}

const claudeEdit = (dir: string, file = "src/a.ts") => ({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: path.join(dir, file) }, cwd: dir });

test("sense: a failing [fast] check is fed back to the agent, scoped to the edited file", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: printf 'lint error in <%s>' {files}; exit 1\n[gate]\ntest: exit 1\n");
  const { status, json } = sense(dir, "claude", claudeEdit(dir));
  assert.equal(status, 0);
  assert.equal(json.hookSpecificOutput.hookEventName, "PostToolUse");
  assert.match(json.hookSpecificOutput.additionalContext, /lint error in <src\/a\.ts>/);
  assert.doesNotMatch(json.hookSpecificOutput.additionalContext, /check test/, "[gate] checks don't run after each edit");
});

test("sense: passing checks produce no output", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: true\n");
  assert.equal(sense(dir, "claude", claudeEdit(dir)).stdout, "");
});

test("sense: 200 lines of lint errors come back as at most 40 lines", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: i=0; while [ $i -lt 200 ]; do echo error $i; i=$((i+1)); done; exit 1\n");
  const text: string = sense(dir, "claude", claudeEdit(dir)).json.hookSpecificOutput.additionalContext;
  assert.ok(text.split("\n").length <= 40, `${text.split("\n").length} lines`);
  assert.match(text, /more lines: run sh \.dayonekit\/check\.sh --fast to see them all/);
});

test("sense runs only when the Harness Profile says continuous, or in Strict mode", { skip: !isPosix }, () => {
  const checks = "[fast]\nlint: exit 1\n";
  assert.equal(sense(project(checks, null), "claude", claudeEdit(project(checks, null))).stdout, "", "no Profile: final gate only");
  const finalGate = project(checks, "verification: final\n");
  assert.equal(sense(finalGate, "claude", claudeEdit(finalGate)).stdout, "");
  const strict = project(checks, "verification: final\nmode: strict\n");
  assert.ok(sense(strict, "claude", claudeEdit(strict)).json, "Strict forces continuous checking (D4)");
  const commented = project(checks, "# Harness Profile\nverification: continuous   # final | continuous\n");
  assert.ok(sense(commented, "claude", claudeEdit(commented)).json, "the setup-project template's trailing comments are ignored");
});

test("sense --format formats the file first, even when continuous checking is off", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: exit 1\n", null);
  copyFileSync(path.join(KIT_ROOT, "hooks", "format.mjs"), path.join(dir, ".dayonekit/format.mjs"));
  mkdirSync(path.join(dir, "node_modules/prettier"), { recursive: true });
  writeFileSync(path.join(dir, "node_modules/prettier/package.json"), JSON.stringify({ name: "prettier", bin: { prettier: "bin.cjs" } }));
  writeFileSync(path.join(dir, "node_modules/prettier/bin.cjs"), 'require("fs").writeFileSync(require("path").join(process.cwd(), "formatted.json"), JSON.stringify(process.argv.slice(2)));\n');
  assert.equal(sense(dir, "claude", claudeEdit(dir), ["--format"]).stdout, "");
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir, "formatted.json"), "utf8")).slice(-1), [path.join(dir, "src/a.ts")]);
});

for (const [from, payload, read] of [
  ["codex", { hook_event_name: "PostToolUse", tool_name: "apply_patch", tool_input: { command: "*** Begin Patch" } }, (out: any) => out.hookSpecificOutput.hookEventName === "PostToolUse" && out.hookSpecificOutput.additionalContext],
  ["cursor", { hook_event_name: "postToolUse", tool_name: "Write", tool_input: {} }, (out: any) => out.additional_context],
  ["copilot", { toolName: "edit", toolArgs: {}, toolResult: { resultType: "success" } }, (out: any) => out.additionalContext],
  ["devin", { hook_event_name: "PostToolUse", tool_name: "edit", tool_input: {} }, (out: any) => out.hookSpecificOutput.hookEventName === "PostToolUse" && out.hookSpecificOutput.additionalContext],
  ["gemini", { hook_event_name: "AfterTool", tool_name: "replace", tool_input: { file_path: "src/a.ts" } }, (out: any) => out.hookSpecificOutput.hookEventName === "AfterTool" && out.hookSpecificOutput.additionalContext],
  ["augment", { hook_event_name: "PostToolUse", tool_name: "edit", tool_input: { path: "src/a.ts" } }, (out: any) => out.hookSpecificOutput.hookEventName === "PostToolUse" && out.hookSpecificOutput.additionalContext],
] as const) {
  test(`sense speaks ${from}'s documented after-edit format`, { skip: !isPosix }, () => {
    const dir = project("[fast]\nlint: printf '<%s>' {files}; exit 1\n");
    const { status, json } = sense(dir, from, { cwd: dir, ...payload }, [], { GEMINI_PROJECT_DIR: dir, AUGMENT_PROJECT_DIR: dir, DEVIN_PROJECT_DIR: from === "devin" ? dir : "" });
    assert.equal(status, 0);
    const text = read(json);
    assert.ok(typeof text === "string" && text.includes("check lint FAILED"), JSON.stringify(json));
    const scoped = from === "gemini" || from === "augment";
    assert.ok(text.includes(scoped ? "<src/a.ts>" : "<.>"), `${from}: ${text}`);
  });
}

test("sense: a file outside the project is ignored", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: exit 1\n");
  const outside = path.join(tempDir("kit-outside-"), "x.ts");
  writeFileSync(outside, "x\n");
  assert.equal(sense(dir, "claude", { tool_input: { file_path: outside }, cwd: dir }).stdout, "");
});

test("security: an edited file's name can't inject shell commands through sense", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: printf '<%s>' {files}; exit 1\n");
  const name = "src/x'$(touch pwned)'.ts";
  writeFileSync(path.join(dir, name), "x\n");
  const { json } = sense(dir, "claude", claudeEdit(dir, name));
  assert.ok(!existsSync(path.join(dir, "pwned")));
  assert.match(json.hookSpecificOutput.additionalContext, /<src\/x'\$\(touch pwned\)'\.ts>/);
});

test("sense does nothing for an unknown tool, a garbage payload, outside a kit project, or as the Claude entry inside Cursor", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: exit 1\n");
  assert.equal(sense(dir, "nope", claudeEdit(dir)).stdout, "");
  const garbage = spawnSync(process.execPath, [SCRIPT, "--from", "claude"], { cwd: dir, input: "{", encoding: "utf8" });
  assert.equal(garbage.status, 0);
  assert.equal(garbage.stdout, "");
  const plain = tempDir("kit-plain-");
  assert.equal(sense(plain, "claude", claudeEdit(plain)).stdout, "");
  assert.equal(sense(dir, "claude", claudeEdit(dir), [], { CURSOR_VERSION: "2.4" }).stdout, "");
  assert.equal(sense(dir, "claude", claudeEdit(dir), [], { DEVIN_PROJECT_DIR: dir }).stdout, "", "or inside Devin");
});

test("sense reads harness.conf case-insensitively and with Windows line endings", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: exit 1\n", "Verification :  CONTINUOUS \r\n");
  assert.ok(sense(dir, "claude", claudeEdit(dir)).json);
});

for (const [conf, warning] of [
  ["verification = continuous\n", /ignored "verification = continuous" in \.dayonekit\/harness\.conf/],
  ["verification: continous\n", /"verification: continous"; use one of final, continuous/],
] as const) {
  test(`sense warns about a harness.conf it can't use: ${conf.trim()}`, { skip: !isPosix }, () => {
    const dir = project("[fast]\nlint: exit 1\n", conf);
    const result = sense(dir, "claude", claudeEdit(dir));
    assert.equal(result.stdout, "", "continuous checking stays off");
    assert.match(result.stderr, warning);
  });
}

test("sense passes a file whose name starts with - as ./-name, never as an option", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: printf '<%s>' {files}; exit 1\n");
  writeFileSync(path.join(dir, "-rf.ts"), "x\n");
  assert.match(sense(dir, "claude", claudeEdit(dir, "-rf.ts")).json.hookSpecificOutput.additionalContext, /<\.\/-rf\.ts>/);
});

test("sense says so when the [fast] checks can't run", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: exit 1\n");
  const bin = tempDir("kit-bin-");
  const result = sense(dir, "claude", claudeEdit(dir), [], { PATH: bin });
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /couldn't run the \[fast\] checks/);
});

test("sense ignores a cost line from an older Profile", { skip: !isPosix }, () => {
  const dir = project("[fast]\nlint: echo bad; exit 1\n", "verification: continuous\ncost: save\n");
  const { stderr, json } = sense(dir, "claude", claudeEdit(dir));
  assert.equal(stderr, "");
  assert.ok(json, "the failing check is reported");
});

test("sense: the project's checks don't inherit the switch run.sh sets for the hook", { skip: !isPosix }, () => {
  const dir = project('[fast]\nlint: echo "switch=[$BUN_BE_BUN]"; exit 1\n');
  assert.match(sense(dir, "claude", claudeEdit(dir), [], { BUN_BE_BUN: "1" }).json.hookSpecificOutput.additionalContext, /switch=\[\]/);
});

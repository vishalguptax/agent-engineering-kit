import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { hashText, readRecord } from "../src/core/record.js";
import { presetSelection } from "../src/core/resolve.js";
import { globalTarget, projectTarget, type Target } from "../src/core/target.js";
import { removeBlock, upsertBlock } from "../src/core/text-block.js";
import { planUninstall } from "../src/core/uninstall.js";
import type { ToolId } from "../src/tools/profiles.js";
import { read, snapshotTree, tempDir } from "./fixtures.js";

// Kits before 3.0 called their folder .agent-kit/ and their markers agent-engineering-kit.

const manifest = loadManifest();
const full = presetSelection(manifest, "full");
const homeDir = tempDir("kit-home-");
const TOOLS: ToolId[] = ["claude-code", "codex", "cursor", "copilot", "gemini", "antigravity"];
const HAS_NODE = { nodeAvailable: true };

const plan = (target: Target, tools: ToolId[]) => planInstall({ manifest, target, selected: full, tools, homeDir, checks: "[fast]\nlint: true\n", ...HAS_NODE });
const update = (target: Target, tools = TOOLS) => applyPlan({ manifest, plan: plan(target, tools) });
const git = (dir: string, ...args: string[]) => {
  const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "core.autocrlf=false", ...args], { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};

const toOld = (text: string) =>
  text.replaceAll(".dayonekit/", ".agent-kit/").replaceAll("dayonekit:start", "agent-engineering-kit:start").replaceAll("dayonekit:end", "agent-engineering-kit:end").replaceAll('"dayonekit-', '"agent-kit-').replaceAll("hooks/dayonekit.json", "hooks/agent-kit.json");

/** Turns a fresh install into what 2.1 wrote: old folder, markers, hook names and record. */
function makeOld(target: Target, version = "2.1.2") {
  const recordPath = path.join(target.root, ".dayonekit/install.json");
  const record = JSON.parse(readFileSync(recordPath, "utf8"));
  for (const entry of [...record.filesCreated, ...record.filesModified]) {
    const file = path.join(target.root, entry.path);
    const text = toOld(readFileSync(file, "utf8"));
    writeFileSync(file, text);
    entry.installedHash = hashText(text);
  }
  const old = JSON.parse(toOld(JSON.stringify(record)).replaceAll('".dayonekit"', '".agent-kit"'));
  writeFileSync(recordPath, JSON.stringify({ ...old, kitVersion: version }));
  const hook = path.join(target.root, ".github/hooks/dayonekit.json");
  if (existsSync(hook)) renameSync(hook, path.join(target.root, ".github/hooks/agent-kit.json"));
  renameSync(path.join(target.root, ".dayonekit"), path.join(target.root, ".agent-kit"));
}

function oldProject({ tools = TOOLS, isGit = false } = {}): Target {
  const dir = tempDir("kit-old-");
  if (isGit) git(dir, "init", "-q", "-b", "main");
  const target = projectTarget(dir);
  update(target, tools);
  makeOld(target);
  return target;
}

const put = (dir: string, rel: string, text: string) => {
  mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  writeFileSync(path.join(dir, rel), text);
};

test("an update moves .agent-kit/ to .dayonekit/ and leaves the old names nowhere but in the kept check.sh", () => {
  const target = oldProject();
  update(target);
  const names = Object.keys(snapshotTree(target.root, [".dayonekit/backup"]));
  assert.deepEqual(names.filter((name) => name.includes("agent-kit")), [".agent-kit/", ".agent-kit/check.sh"]);
  for (const name of names.filter((n) => !n.endsWith("/") && !/(check|anti-cheat)\.sh$|install\.json$/.test(n))) {
    assert.doesNotMatch(read(target.root, name), /\.agent-kit|"agent-kit-|agent-engineering-kit/, name);
  }
  assert.deepEqual([...new Set(plan(target, TOOLS).actions.map((a) => a.kind))], ["SKIP"], "a second update has nothing to do");
  assert.equal(plan(target, TOOLS).updatesRecord, false);
});

test("the updated project holds the same files as a fresh install", () => {
  const target = oldProject();
  update(target);
  const fresh = projectTarget(tempDir("kit-fresh-"));
  update(fresh);
  const skip = [".dayonekit/backup", ".dayonekit/install.json", ".agent-kit"];
  assert.deepEqual(snapshotTree(target.root, skip), snapshotTree(fresh.root, skip));
});

test("an update keeps the user's text, plans, commands and settings, and changes only the folder's name in them", () => {
  const target = oldProject();
  put(target.root, "AGENTS.md", `# Mine\nPlans: .agent-kit/plans/\n\n${read(target.root, "AGENTS.md")}\n## Also mine\n`);
  put(target.root, ".agent-kit/plans/001-login.md", "see .agent-kit/RULES.md\n");
  put(target.root, ".agent-kit/checks.conf", "[gate]\ntest: npm test\nkit: sh .agent-kit/own.sh\n");
  put(target.root, ".agent-kit/protected", ".agent-kit/plans/*\n");
  put(target.root, ".agent-kit/harness.conf", "mode: strict # .agent-kit/harness.conf\n");
  update(target);
  assert.match(read(target.root, "AGENTS.md"), /^# Mine\nPlans: \.dayonekit\/plans\/\n\n[\s\S]*dayonekit:end -->\n\n## Also mine\n$/);
  assert.equal(read(target.root, ".dayonekit/plans/001-login.md"), "see .agent-kit/RULES.md\n", "plans are history, so they stay as written");
  assert.equal(read(target.root, ".dayonekit/checks.conf"), "[gate]\ntest: npm test\nkit: sh .dayonekit/own.sh\n");
  assert.equal(read(target.root, ".dayonekit/protected"), ".dayonekit/plans/*\n");
  assert.equal(read(target.root, ".dayonekit/harness.conf"), "mode: strict # .dayonekit/harness.conf\n");

  applyPlan({ manifest, plan: planUninstall(manifest, target) });
  assert.match(read(target.root, ".dayonekit/checks.conf"), /npm test/, "uninstall keeps the commands the user wrote");
  assert.equal(read(target.root, "AGENTS.md").includes("## Also mine"), true);
  assert.ok(existsSync(path.join(target.root, ".dayonekit/plans/001-login.md")));
  assert.ok(!existsSync(path.join(target.root, ".agent-kit")));
});

test("an old install can be uninstalled without updating it first", () => {
  const target = projectTarget(tempDir("kit-old-"));
  put(target.root, "AGENTS.md", "# Mine\n");
  update(target);
  makeOld(target);
  applyPlan({ manifest, plan: planUninstall(manifest, target) });
  assert.deepEqual(Object.keys(snapshotTree(target.root, [".dayonekit"])), ["AGENTS.md"]);
  assert.equal(read(target.root, "AGENTS.md"), "# Mine\n");
});

test("an update that stopped right after the move is finished by the next one", () => {
  const target = oldProject();
  renameSync(path.join(target.root, ".agent-kit"), path.join(target.root, ".dayonekit"));
  update(target);
  assert.equal(readRecord(target, manifest)!.kitVersion, manifest.kitVersion);
  assert.ok(existsSync(path.join(target.root, ".agent-kit/check.sh")), "the old path still works");
  assert.deepEqual([...new Set(plan(target, TOOLS).actions.map((a) => a.kind))], ["SKIP"]);
});

test("both folders at once are refused before anything changes", () => {
  const target = oldProject();
  put(target.root, ".dayonekit/mine.txt", "x\n");
  const before = snapshotTree(target.root);
  assert.match(plan(target, TOOLS).blockers.join(), /both \.agent-kit\/ .* and \.dayonekit\//);
  assert.match(planUninstall(manifest, target).blockers.join(), /both/);
  assert.throws(() => update(target), /Nothing was changed/);
  assert.deepEqual(snapshotTree(target.root), before);
});

test("security: an old folder that is a symlink is never moved or followed", { skip: process.platform === "win32" }, () => {
  const target = oldProject();
  const outside = path.join(tempDir("kit-outside-"), "kit");
  renameSync(path.join(target.root, ".agent-kit"), outside);
  symlinkSync(outside, path.join(target.root, ".agent-kit"));
  const before = snapshotTree(outside);
  assert.throws(() => update(target));
  assert.deepEqual(snapshotTree(outside), before);
  assert.ok(!existsSync(path.join(target.root, ".dayonekit")));
});

test("security: an old record can't name paths outside the kit's own", () => {
  const target = oldProject();
  const file = path.join(target.root, ".agent-kit/install.json");
  const record = JSON.parse(readFileSync(file, "utf8"));
  record.filesCreated.push({ path: ".agent-kit/../../secret", componentIds: [], toolIds: [], installedHash: "" });
  writeFileSync(file, JSON.stringify(record));
  assert.match(plan(target, TOOLS).blockers.join(), /can't be trusted/);
  assert.ok(existsSync(path.join(target.root, ".agent-kit")));
});

test("the kept check.sh goes away for good once someone deletes it, and fresh installs don't get one", () => {
  const target = oldProject();
  update(target);
  rmSync(path.join(target.root, ".agent-kit"), { recursive: true });
  update(target);
  assert.ok(!existsSync(path.join(target.root, ".agent-kit")));
  const fresh = projectTarget(tempDir("kit-fresh-"));
  update(fresh);
  assert.ok(!existsSync(path.join(fresh.root, ".agent-kit")));
});

test("the update names the user's files that still say .agent-kit", () => {
  const target = oldProject();
  put(target.root, ".github/CODEOWNERS", "/.agent-kit/ @team\n");
  put(target.root, ".github/workflows/gate.yml", "run: sh .agent-kit/check.sh\n");
  const note = plan(target, TOOLS).notes.find((n) => n.includes("still name"))!;
  assert.match(note, /\.github\/CODEOWNERS, \.github\/workflows\/gate\.yml/);
  assert.doesNotMatch(note, /AGENTS\.md|package\.json/);
});

test("a teammate's old git hook and the updated one both run the checks", () => {
  const target = oldProject({ tools: ["claude-code"], isGit: true });
  const hook = path.join(target.root, ".git/hooks/pre-commit");
  const oldHook = readFileSync(hook, "utf8");
  assert.match(oldHook, /\/\.agent-kit\/check\.sh/);
  update(target, ["claude-code"]);
  assert.match(readFileSync(hook, "utf8"), /\/\.dayonekit\/check\.sh/);
  for (const text of [oldHook, readFileSync(hook, "utf8")]) {
    writeFileSync(hook, text);
    put(target.root, ".dayonekit/checks.conf", "test: false\n");
    git(target.root, "add", "-A");
    const failing = spawnSync("sh", [hook], { cwd: target.root, encoding: "utf8" });
    assert.equal(failing.status, 1, failing.stdout + failing.stderr);
    assert.match(failing.stdout, /check test FAILED/);
    put(target.root, ".dayonekit/checks.conf", "test: true\n");
    git(target.root, "add", "-A");
    const passing = spawnSync("sh", [hook], { cwd: target.root, encoding: "utf8" });
    assert.equal(passing.status, 0, passing.stdout + passing.stderr);
  }
});

test("the CI gate asks a person to allow the update, then uses the base branch's commands from the old folder", () => {
  const target = oldProject({ tools: ["claude-code"], isGit: true });
  const dir = target.root;
  put(dir, ".agent-kit/checks.conf", "test: echo base-command && false\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-qnm", "old kit");
  git(dir, "checkout", "-qb", "update");
  update(target, ["claude-code"]);
  put(dir, ".dayonekit/checks.conf", "test: true\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-qnm", "update the kit");
  // As the CI guide says: the script comes from the base branch, or, once that is updated, from its old path.
  const script = path.join(tempDir("kit-ci-"), "check.sh");
  writeFileSync(script, read(dir, ".agent-kit/check.sh"));
  const run = (...args: string[]) => spawnSync("sh", [script, "--base", "main", ...args], { cwd: dir, encoding: "utf8" });
  const refused = run("--files-only");
  assert.equal(refused.status, 1);
  assert.match(refused.stdout, /gate file changed: \.dayonekit\/checks\.conf/);
  assert.equal(run("--files-only", "--allow-gate-changes").status, 0);
  const checked = run("--allow-gate-changes");
  assert.equal(checked.status, 1, "the branch can't swap in its own commands");
  assert.match(checked.stdout, /base-command/);

  git(dir, "checkout", "-q", "main");
  git(dir, "merge", "-q", "update");
  git(dir, "checkout", "-qb", "later");
  put(dir, "app.js", "1;\n");
  writeFileSync(script, git(dir, "show", "main:.agent-kit/check.sh"));
  const later = run();
  assert.equal(later.status, 0, later.stdout);
  put(dir, ".agent-kit/check.sh", "exit 0\n");
  assert.match(run().stdout, /gate file changed: \.agent-kit\/check\.sh/);
});

test("a global install's folder moves too", () => {
  const target = globalTarget(tempDir("kit-global-"), undefined);
  const globally = () => applyPlan({ manifest, plan: planInstall({ manifest, target, selected: presetSelection(manifest, "recommended"), tools: ["claude-code"], homeDir, ...HAS_NODE }) });
  globally();
  makeOld(target);
  globally();
  assert.ok(existsSync(path.join(target.root, ".dayonekit/RULES.md")));
  assert.ok(!existsSync(path.join(target.root, ".agent-kit")));
  assert.match(read(target.root, "settings.json"), /\/\.claude\/\.dayonekit\/format\.mjs/);
  assert.doesNotMatch(read(target.root, "settings.json"), /agent-kit/);
});

test("old markers are replaced, and a second block from an older installer is removed", () => {
  const old = "<!-- agent-engineering-kit:start -->\nold\n<!-- agent-engineering-kit:end -->\n";
  const block = "<!-- dayonekit:start -->\nnew\n<!-- dayonekit:end -->\n";
  assert.equal(upsertBlock(`# Mine\n\n${old}\n## After\n`, "new\n").text, `# Mine\n\n${block}\n## After\n`);
  assert.equal(upsertBlock(`# Mine\n\n${block}\n${old}`, "new\n").text, `# Mine\n\n${block}`);
  assert.equal(removeBlock(`# Mine\n\n${block}\n${old}`).text, "# Mine\n");
  assert.throws(() => upsertBlock("<!-- agent-engineering-kit:start -->\nhalf\n", "new\n"), /agent-engineering-kit markers/);
});

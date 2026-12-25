import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyPlan } from "../src/core/apply.js";
import { HARNESS_CONF, HARNESS_DEFAULTS, harnessAnswers, renderHarnessConf } from "../src/core/harness.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { hasChanges, planInstall } from "../src/core/plan.js";
import { readRecord } from "../src/core/record.js";
import { presetSelection } from "../src/core/resolve.js";
import { globalTarget, projectTarget } from "../src/core/target.js";
import { planUninstall } from "../src/core/uninstall.js";
import type { ToolId } from "../src/tools/profiles.js";
import { makeFixture, read, snapshotTree, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const INSTALLER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALL_HOOK_TOOLS: ToolId[] = ["claude-code", "codex", "cursor", "copilot", "gemini", "augment"];

function install(dir: string, selected: string[], options: { harness?: ReturnType<typeof harnessAnswers>; tools?: ToolId[] } = {}) {
  const plan = planInstall({ manifest, target: projectTarget(dir), selected, tools: options.tools ?? ["claude-code"], checks: "test: true\n", harness: options.harness, homeDir: tempDir("kit-home-") });
  assert.deepEqual(plan.blockers, []);
  applyPlan({ manifest, plan });
  return plan;
}

function uninstall(dir: string) {
  const plan = planUninstall(manifest, projectTarget(dir));
  assert.deepEqual(plan.blockers, []);
  applyPlan({ manifest, plan });
}

test("harness.conf with the defaults is exactly the harness-setup skill's template", () => {
  const skill = readFileSync(path.join(KIT_ROOT, "skills", "harness-setup", "SKILL.md"), "utf8");
  const template = skill.slice(skill.indexOf("```text\n") + 8, skill.indexOf("```", skill.indexOf("```text\n") + 8));
  const dedented = template.split("\n").map((line) => line.replace(/^ {3}/, "")).join("\n").trimEnd();
  assert.equal(renderHarnessConf(HARNESS_DEFAULTS).trimEnd(), dedented);
  assert.match(renderHarnessConf({ ...HARNESS_DEFAULTS, verification: "continuous" }), /^verification: continuous #/m, "a long value still has a space before its comment");
});

test("harness answers accept only the known settings and values", () => {
  assert.deepEqual(harnessAnswers({ mode: "strict" }), { ...HARNESS_DEFAULTS, mode: "strict" });
  assert.throws(() => harnessAnswers({ mode: "turbo" }), /mode must be one of quick, standard, strict/);
  assert.throws(() => harnessAnswers({ cost: "save" }), /Unknown Harness Profile setting "cost"/);
  assert.throws(() => harnessAnswers({ shell: "rm -rf /" }), /Unknown Harness Profile setting "shell"/);
  assert.throws(() => harnessAnswers("verification: continuous"), /must be an object/);
});

test("the Profile step pre-fills harness.conf, which stays the user's: never recorded, updated or removed", () => {
  const dir = makeFixture("empty");
  const selected = presetSelection(manifest, "harness-lite");
  const plan = install(dir, selected, { harness: harnessAnswers({ verification: "continuous" }) });
  const action = plan.actions.find((a) => a.path === HARNESS_CONF);
  assert.equal(action?.kind, "CREATE");
  assert.match(read(dir, HARNESS_CONF), /^verification: continuous/m);
  assert.ok(!JSON.stringify(readRecord(projectTarget(dir), manifest)).includes("harness.conf"), "not in the install record");

  writeFileSync(path.join(dir, HARNESS_CONF), "mode: strict\n");
  const again = install(dir, selected, { harness: harnessAnswers({}) });
  assert.equal(again.actions.find((a) => a.path === HARNESS_CONF)?.kind, "SKIP");
  assert.equal(read(dir, HARNESS_CONF), "mode: strict\n");
  assert.ok(again.notes.some((n) => /harness\.conf already exists/.test(n)), again.notes.join("\n"));

  uninstall(dir);
  assert.equal(read(dir, HARNESS_CONF), "mode: strict\n", "uninstall leaves the Profile");
});

test("harness-lite: install then uninstall restores the project byte for byte (without the Profile step)", () => {
  const dir = makeFixture("existing-settings");
  const original = snapshotTree(dir, [".agent-kit"]);
  install(dir, presetSelection(manifest, "harness-lite"), { tools: ALL_HOOK_TOOLS });
  uninstall(dir);
  assert.deepEqual(snapshotTree(dir, [".agent-kit"]), original);
  assert.ok(!existsSync(path.join(dir, HARNESS_CONF)));
});

test("running the installer twice with the same choices changes nothing the second time", () => {
  const dir = makeFixture("existing-settings");
  const selected = presetSelection(manifest, "harness-full");
  install(dir, selected, { tools: ALL_HOOK_TOOLS, harness: harnessAnswers({}) });
  const second = planInstall({ manifest, target: projectTarget(dir), selected, tools: ALL_HOOK_TOOLS, checks: "test: true\n", harness: harnessAnswers({}), homeDir: tempDir("kit-home-") });
  assert.equal(hasChanges(second, () => true), false, second.actions.filter((a) => a.kind !== "SKIP").map((a) => `${a.kind} ${a.path}`).join("\n"));
});

test("no harness.conf without a component that reads it, or in a global install", () => {
  const dir = makeFixture("empty");
  install(dir, ["rules", "instructions"], { harness: harnessAnswers({}) });
  assert.ok(!existsSync(path.join(dir, HARNESS_CONF)));
  const home = tempDir("kit-global-");
  const plan = planInstall({ manifest, target: globalTarget(home), selected: ["rules", "harness-setup"], tools: ["claude-code"], harness: harnessAnswers({}), homeDir: home });
  assert.ok(!plan.actions.some((a) => a.path.endsWith("harness.conf")));
  assert.ok(plan.notes.some((n) => /Harness Profile is per project/.test(n)), plan.notes.join("\n"));
});

test("Full is every component, and the older preset names still install what they did", () => {
  const lite = presetSelection(manifest, "harness-lite");
  for (const id of ["kickoff", "harness-setup", "stop-gate", "anti-cheat", "checks", "instructions", "rules"]) assert.ok(lite.includes(id), id);
  assert.ok(!lite.includes("sense-hook"));
  for (const name of ["full", "harness-full"]) assert.deepEqual(presetSelection(manifest, name).sort(), manifest.components.map((c) => c.id).sort(), name);
});

function cli(...args: string[]) {
  const home = tempDir("kit-cli-home-");
  const result = spawnSync(process.execPath, ["--import", "tsx", "src/index.ts", ...args], { cwd: INSTALLER, encoding: "utf8", env: { ...process.env, HOME: home, USERPROFILE: home } });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

test("--list-components lists every component with its summary", () => {
  const { code, out } = cli("--list-components");
  assert.equal(code, 0);
  for (const component of manifest.components) assert.ok(out.includes(component.id) && out.includes(component.summary), component.id);
  assert.match(out, /Presets: recommended, minimal, full\n/);
});

test("--help lists only the current presets, and the older --preset harness-lite still installs", () => {
  assert.match(cli("--help").out, /recommended \| minimal \| full\n/);
  const dir = makeFixture("empty");
  const { code, out } = cli("--target", dir, "--preset", "harness-lite", "--tools", "claude-code", "--yes");
  assert.equal(code, 0, out);
  assert.ok(existsSync(path.join(dir, ".agent-kit/stop-gate.mjs")));
  assert.ok(existsSync(path.join(dir, ".claude/skills/kickoff/SKILL.md")));
});

test("with the Profile step, install then uninstall leaves only the user's harness.conf", () => {
  const dir = makeFixture("existing-settings");
  const original = snapshotTree(dir, [".agent-kit"]);
  install(dir, presetSelection(manifest, "harness-lite"), { tools: ALL_HOOK_TOOLS, harness: harnessAnswers({}) });
  uninstall(dir);
  assert.deepEqual(snapshotTree(dir, [".agent-kit"]), original);
  assert.equal(read(dir, HARNESS_CONF), renderHarnessConf(HARNESS_DEFAULTS));
});

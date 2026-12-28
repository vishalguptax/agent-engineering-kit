import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { HARNESS_CONF } from "../src/core/harness.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { nextSteps } from "../src/core/next-steps.js";
import { planInstall } from "../src/core/plan.js";
import { readRecord } from "../src/core/record.js";
import { presetSelection, resolveSelection } from "../src/core/resolve.js";
import { scan } from "../src/core/scan.js";
import { projectTarget } from "../src/core/target.js";
import { makeFixture, read, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const homeDir = tempDir("kit-home-");
const text = () => readFileSync(path.join(KIT_ROOT, "skills/setup-project/SKILL.md"), "utf8");

test("setup-project scans without edits, proposes once with sources, and applies only what was approved", () => {
  const order = ["## 1. Scan (no edits)", "## 2. Propose", "## 3. Apply only what was approved", "## 4. Report"].map((h) => text().indexOf(h));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), order.join());
  for (const part of ["**project-conventions**", "**code-explorer**", "one message", "the file it came from", "never rewrite", "Without a yes, change nothing"]) assert.ok(text().includes(part), part);
});

test("setup-project changes parts through the installer: preview first, the full list, the installed version", () => {
  for (const part of ["--dry-run", "`--components` replaces the current choice", "every part to keep", "dayonekit@<kitVersion>", "print the command", "pre-commit hook", "`name: command`"]) assert.ok(text().includes(part), part);
  assert.match(text(), /Run each check command once[^\n]*before saving/);
  assert.match(text(), /Don't write a new skill or agent unless/);
});

test("harness-setup is an older name for setup-project, also in the older presets", () => {
  assert.ok(resolveSelection(manifest, ["harness-setup"]).selected.includes("setup-project"));
  assert.ok(manifest.retiredSkills.includes("harness-setup"));
  for (const preset of ["everything", "harness-lite", "harness-full"]) for (const id of ["setup-project", "kickoff"]) assert.ok(presetSelection(manifest, preset).includes(id), `${preset}: ${id}`);
});

test("an update from 3.0 replaces harness-setup, and keeps kickoff, the Profile and the user's text", () => {
  const dir = makeFixture("empty");
  const target = projectTarget(dir);
  const recommended30 = [...presetSelection(manifest, "recommended"), "kickoff"];
  applyPlan({ manifest, plan: planInstall({ manifest, target, selected: recommended30, tools: ["claude-code", "codex"], homeDir }) });
  for (const skills of [".claude/skills", ".agents/skills"]) renameSync(path.join(dir, skills, "setup-project"), path.join(dir, skills, "harness-setup"));
  const record = path.join(dir, ".dayonekit/install.json");
  writeFileSync(record, readFileSync(record, "utf8").replaceAll("setup-project", "harness-setup").replace(/"kitVersion": "[^"]+"/, '"kitVersion": "3.0.0"'));
  mkdirSync(path.join(dir, ".dayonekit"), { recursive: true });
  writeFileSync(path.join(dir, HARNESS_CONF), "mode: strict\n");
  const profile = "## Harness Profile\n- Default mode: Strict\n";
  writeFileSync(path.join(dir, "AGENTS.md"), `${profile}\n${read(dir, "AGENTS.md")}`);

  const update = () => planInstall({ manifest, target, selected: resolveSelection(manifest, readRecord(target, manifest)!.components).selected, tools: ["claude-code", "codex"], homeDir });
  const plan = update();
  assert.deepEqual(plan.actions.filter((a) => a.kind === "CONFLICT").map((a) => a.path), []);
  applyPlan({ manifest, plan });
  for (const skills of [".claude/skills", ".agents/skills"]) {
    assert.ok(existsSync(path.join(dir, skills, "setup-project/SKILL.md")), skills);
    assert.ok(existsSync(path.join(dir, skills, "kickoff/SKILL.md")), skills);
    assert.ok(!existsSync(path.join(dir, skills, "harness-setup/SKILL.md")), skills);
  }
  assert.equal(read(dir, HARNESS_CONF), "mode: strict\n");
  assert.ok(read(dir, "AGENTS.md").startsWith(profile));
  assert.deepEqual([...new Set(update().actions.map((a) => a.kind))], ["SKIP"], "a second update has nothing to do");
});

test("the installer's last step names setup-project when it's installed, and project-conventions otherwise", () => {
  const scanned = scan(manifest, projectTarget(makeFixture("empty")));
  const last = (selected: string[]) => nextSteps(scanned, selected, ["codex"]).at(-1)?.command ?? "";
  assert.match(last(presetSelection(manifest, "recommended")), /^Use the setup-project skill/);
  assert.match(last(["rules", "instructions", "project-conventions"]), /^Use the project-conventions skill/);
  assert.match(last(presetSelection(manifest, "minimal")), /project section of AGENTS\.md/);
  assert.doesNotMatch(last(presetSelection(manifest, "minimal")), /skill/, "Minimal installs no skills");
});

test("a better pattern is only suggested, with its risk and effort, and setup never refactors code", () => {
  const section = /\*\*Better patterns\*\*[^\n]*/.exec(text())?.[0] ?? "";
  for (const part of ["at most 3", "none is a normal answer", "problem it causes today", "**Risk**", "**Effort**", "Keep the current pattern"]) assert.ok(section.includes(part), part);
  assert.match(text(), /Never change the project's code during setup/);
  const kickoff = readFileSync(path.join(KIT_ROOT, "skills/kickoff/SKILL.md"), "utf8");
  assert.match(kickoff, /\*\*Pattern:\*\*[^\n]*risk and effort[^\n]*current pattern/);
});

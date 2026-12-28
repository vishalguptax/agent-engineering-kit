import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { projectTarget } from "../src/core/target.js";
import { makeFixture, read, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const skill = (name: string) => readFileSync(path.join(KIT_ROOT, "skills", name, "SKILL.md"), "utf8");

test("the harness skills point to the rulebook's asking rules instead of repeating them", () => {
  for (const name of ["setup-project", "kickoff"]) {
    const text = skill(name);
    assert.match(text, /§11 of `\.dayonekit\/RULES\.md`/, name);
    assert.doesNotMatch(text, /\*\*G[1-4]\*\*|\*\*Never ask\*\*/, `${name}: a second copy can drift from §11`);
    assert.match(text, /\*\*Recommended\*\*/, name);
  }
});

test("kickoff sends one message: what it understood, up to 3 questions, and a use-the-defaults option", () => {
  const text = skill("kickoff");
  assert.match(text, /\*\*one\*\* message/i);
  assert.match(text, /What I understood/);
  assert.match(text, /Use my Profile defaults and go/);
  for (const option of ["Single session", "Sub-agents", "Fresh session", "Quick", "Standard", "Strict", "Final gate", "Continuous"]) assert.ok(text.includes(option), option);
  assert.doesNotMatch(text, /each option shows its speed and token cost/i);
  assert.match(text, /unusually long or expensive/);
  assert.match(text, /only when the slices touch different files/i, "sub-agents are offered only for independent slices");
  assert.match(text, /\.dayonekit\/sessions\/NNN-handoff\.md/, "a fresh session gets a handoff file");
  assert.match(text, /ready-to-paste prompt/i);
  assert.match(text, /Set up a Profile for this project/, "the first-task offer (D2)");
  assert.match(text, /mode: strict/, "Strict switches on continuous checks for the task (D4)");
  assert.match(text, /remember this for this project/i);
  assert.match(text, /Never fan out/i);
});

test("RULES.md has §11 Decision gates, and the AGENTS block points to it", () => {
  const rules = readFileSync(path.join(KIT_ROOT, "rules", "RULES.md"), "utf8");
  assert.match(rules, /^## 11\. Decision Gates/m);
  const section = rules.slice(rules.indexOf("## 11. Decision Gates"), rules.indexOf("## Appendix A"));
  for (const part of ["G1", "G2", "G3", "G4", "**Never ask**", "at most 3 questions", "**Recommended**", "Harness Profile", "Always ask before", "trivial tasks", "the code, config or docs can answer", "already answered", "style choices"]) assert.ok(section.includes(part), part);
  const block = readFileSync(path.join(KIT_ROOT, "instructions", "agents-block.md"), "utf8");
  assert.match(block, /§11 decision gates/);
  assert.match(block, /\*\*kickoff\*\* skill/);
  assert.match(block, /## Harness Profile/);
});

/** Tokens, roughly: characters ÷ 4 (no tokenizer dependency). The 1.2.3 block was 2,317 characters. */
const tokens = (text: string) => Math.ceil(text.length / 4);
const BLOCK_1_2_3_TOKENS = Math.ceil(2317 / 4);

test("the AGENTS block costs at most 150 tokens more than in 1.2.3", () => {
  const block = readFileSync(path.join(KIT_ROOT, "instructions", "agents-block.md"), "utf8");
  const extra = tokens(block) - BLOCK_1_2_3_TOKENS;
  assert.ok(extra <= 150, `${extra} tokens over 1.2.3`);
});

test("setup-project asks at most 5 questions and writes both Profile files", () => {
  const text = skill("setup-project");
  assert.match(text, /at most 5 questions/i);
  // Agents follow the section because it is always loaded; with only harness.conf they never opened it (live trial, plan 006).
  assert.match(text, /## Harness Profile/);
  assert.match(text, /outside the kit's marked block/);
  assert.match(text, /\.dayonekit\/harness\.conf/);
  for (const setting of ["Ask policy", "Default mode", "Execution", "Verification", "Always ask before"]) assert.ok(text.includes(setting), setting);
});

test("setup-project's harness.conf keys and values are the ones the hooks read", () => {
  const text = skill("setup-project");
  const sense = readFileSync(path.join(KIT_ROOT, "hooks", "sense.mjs"), "utf8");
  assert.match(text, /^\s*verification: final\s+# final \| continuous$/m);
  assert.match(text, /^\s*mode: standard\s+# quick \| standard \| strict$/m);
  assert.ok(sense.includes('settings.get("verification") === "continuous"') && sense.includes('settings.get("mode") === "strict"'));
});

test("harness skills use no tool-specific syntax", () => {
  for (const name of ["setup-project", "kickoff"]) {
    const text = skill(name);
    assert.doesNotMatch(text, /AskUserQuestion|\$ARGUMENTS|CLAUDE_PROJECT_DIR|(^|\s)\/[a-z-]+\b(?!\/)/m, name);
  }
});

test("a user-edited Harness Profile in AGENTS.md survives a kit update byte for byte", () => {
  const dir = makeFixture("empty");
  const install = () => {
    const plan = planInstall({ manifest, target: projectTarget(dir), selected: ["rules", "instructions", "setup-project"], tools: ["codex"], homeDir: tempDir("kit-home-") });
    assert.deepEqual(plan.blockers, []);
    applyPlan({ manifest, plan });
  };
  install();
  const profile = "## Harness Profile\n- Ask policy: never ask, use the Profile\n- Default mode: Strict\n- Always ask before: deleting files, migrations\n";
  const agents = read(dir, "AGENTS.md");
  const edited = agents.replace("## Workflow Preferences", `${profile}\n## Workflow Preferences`);
  assert.notEqual(edited, agents, "the template has a Workflow Preferences section to sit next to");
  writeFileSync(path.join(dir, "AGENTS.md"), edited.replace("These rules apply to every task", "OLD KIT TEXT"));
  install();
  const after = read(dir, "AGENTS.md");
  assert.ok(after.includes(profile), "the Profile is unchanged");
  assert.ok(!after.includes("OLD KIT TEXT") && after.includes("These rules apply to every task"), "the kit's block was updated");
});

test("no kit text still offers the removed Cost setting", () => {
  for (const text of [skill("setup-project"), skill("kickoff"), readFileSync(path.join(KIT_ROOT, "rules", "RULES.md"), "utf8")]) assert.doesNotMatch(text, /\*\*Cost\*\*|^\s*cost:|verification, cost|final gate, balanced/m);
});

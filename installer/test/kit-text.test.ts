import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT } from "../src/core/manifest.js";
import { isManualOnlySkill } from "../src/render/skill.js";

const kit = (file: string) => readFileSync(path.join(KIT_ROOT, file), "utf8");
const skill = (name: string) => kit(`skills/${name}/SKILL.md`);
const description = (name: string) => /^description: (.*)$/m.exec(skill(name))![1];
const block = kit("instructions/agents-block.md");
const rules = kit("rules/RULES.md");

test("the agent may start every skill except ship-change, which commits and pushes", () => {
  const manual = readdirSync(path.join(KIT_ROOT, "skills")).filter((name) => isManualOnlySkill(skill(name), name));
  assert.deepEqual(manual, ["ship-change"]);
});

test("learn starts on a repeatable lesson only, asks once after the task, and saves nothing without a yes", () => {
  for (const part of ['"always"', '"never"', '"remember this"', "one-off"]) assert.ok(description("learn").includes(part), part);
  const text = skill("learn");
  for (const part of ["Finish the current task first", "one message", "**Yes**", "**Edit**", "**No**", "exact text", "in this session"]) assert.ok(text.includes(part), part);
  assert.match(text, /Without a yes, change nothing/);
  assert.match(block, /\*\*learn\*\* skill/);
});

test("plan approval has one rule: features and changes across several modules, not a clear small fix", () => {
  for (const [name, text] of [["block", block], ["rules", rules]]) {
    assert.match(text, /change across several modules/, name);
    assert.match(text, /clear small fix/, name);
    assert.doesNotMatch(text, /beyond a trivial|anything non-trivial/, name);
  }
});

test("the size limit for a small fix is only in quick-fix", () => {
  assert.match(skill("quick-fix"), /more than about 6 files, more than 2 modules/);
  assert.doesNotMatch(skill("kickoff"), /more than a few files|two modules/);
  assert.match(skill("kickoff"), /step 1 of the \*\*quick-fix\*\* skill/);
  assert.doesNotMatch(block, /multi-file/);
});

test("the agent stops after 3 failed attempts, everywhere", () => {
  assert.doesNotMatch(rules, /2–3 failed/);
  assert.match(rules, /After 3 failed attempts/);
});

test("the always-loaded rules say to judge a suggestion before agreeing, and that the user decides", () => {
  assert.match(block, /Judge my suggestions on evidence[^\n]*before[^\n]*wait[^\n]*my decision stands/);
  const detail = /\*\*Judge suggestions before agreeing\.\*\*[^\n]*/.exec(rules)?.[0] ?? "";
  for (const part of ["Don't invent objections", "before you build it", "do it anyway", "still needs its own approval"]) assert.ok(detail.includes(part), part);
});

test("skill descriptions don't compete or name other people's skills", () => {
  assert.match(description("project-conventions"), /existing project/);
  assert.doesNotMatch(description("project-conventions"), /new project/);
  assert.doesNotMatch(description("feature"), /Matt Pocock/);
});

test("feature uses the design and clean-up agents only when the change is big enough", () => {
  assert.match(skill("feature"), /When it spans several modules or adds a new interface, use the \*\*code-architect\*\* agent/);
  assert.match(skill("feature"), /for a large diff, use the \*\*code-simplifier\*\* agent/);
});

test("test-analyzer reads AGENTS.md, which every tool gets", () => assert.match(kit("agents/test-analyzer.md"), /from AGENTS\.md \/ CLAUDE\.md/));

test("design first: follow the design a project has, existing screens included; propose DESIGN.md only when there is none", () => {
  assert.match(block, /Before new UI, find and follow the project's design; if there's none, propose a `DESIGN\.md` and wait[^\n]*§7/);
  const ui = rules.slice(rules.indexOf("## 7. Frontend"), rules.indexOf("## 8. "));
  for (const part of ["the existing screens", "No new file, no question", "ask which one to keep", "Before any UI code, propose a `DESIGN.md` once", "just build it", "prototype", "60 lines", "point to them instead of copying values", "an unrelated product"]) assert.ok(ui.includes(part), part);
  assert.doesNotMatch(ui, /React|Tailwind|shadcn|Svelte|Vue/, "any stack");
  for (const name of ["new-project", "feature"]) assert.match(skill(name), /`DESIGN\.md`[^\n]*§7|§7[^\n]*`DESIGN\.md`/, name);
});

test("the finished screen is looked at once: the reviewer doesn't open the browser again", () => {
  assert.match(rules, /Check the result in the running app, at the screen sizes it supports[^\n]*once/);
  assert.match(kit("agents/frontend-reviewer.md"), /Don't open the browser again/);
});

test("ship-change commits on a branch, not on the default branch, unless told otherwise or the repository is empty", () =>
  assert.match(skill("ship-change"), /on the default branch \(`main`, `master`[^\n]*already has commits, create a new branch first[^\n]*unless/));

test("feature checks a review finding against the code before fixing it", () =>
  assert.match(skill("feature"), /Check each finding against the code[^\n]*Drop a wrong one[^\n]*not even an extra guard[^\n]*Fix the confirmed/));

test("quick-fix's description says when to use it, not its steps", () => {
  assert.match(description("quick-fix"), /^Use for /);
  assert.doesNotMatch(description("quick-fix"), /verify loop/);
});

test("cost is mentioned only before unusually long or expensive work, and never lowers quality", () => {
  const gates = rules.slice(rules.indexOf("## 11. Decision Gates"));
  assert.match(gates, /unusually long or expensive[^\n]*rough estimate[^\n]*confirm/);
  assert.match(gates, /Never skip a check or lower quality to save tokens/);
  assert.doesNotMatch(gates, /each option shows its speed and token cost/);
});

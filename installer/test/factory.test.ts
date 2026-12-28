import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { presetSelection } from "../src/core/resolve.js";

const REPO = path.join(KIT_ROOT, "..");
const manifest = loadManifest();
const skill = (name: string) => readFileSync(path.join(KIT_ROOT, "skills", name, "SKILL.md"), "utf8");
const doc = (file: string) => readFileSync(path.join(REPO, file), "utf8");

test("new-project asks at most 3 questions, and ends with a running skeleton, a passing test and real checks", () => {
  const text = skill("new-project");
  assert.match(text, /at most 3 questions/);
  for (const part of ["see the test fail", "checks.conf", '"checks passed", not "nothing was checked"', "Never commit secrets", "Don't commit unless asked"]) assert.ok(text.includes(part), part);
});

test("factory refuses an uncheckable spec, stops where a person decides, and never merges at level 4", () => {
  const text = skill("factory");
  assert.match(text, /Every \*\*Done When\*\* item[\s\S]*Name each item that doesn't, and stop/);
  for (const area of ["payments", "secrets", "deleting data", "migrations", "dependencies", "CODEOWNERS", ".dayonekit/"]) assert.ok(text.includes(area), area);
  assert.match(text, /3 attempts at the same problem/);
  assert.match(text, /Never add `--allow-gate-changes`/);
  assert.match(text, /\*\*Level 4 ends here\.\*\* Don't merge/);
});

test("level 5 needs an open folder, host enforcement, no bypass and a rollback, and names what's missing", () => {
  const text = skill("factory").split("## 5.")[1];
  for (const part of ["say which, and finish at level 4", "`CODEOWNERS` leaves without an owner", "require_code_owner_review", "required_status_checks", "can skip those rules", "roll it back", "only a person opens a folder"]) assert.ok(text.includes(part), part);
});

test("factory and kickoff are not installed by default; setup-project and new-project are", () => {
  const recommended = presetSelection(manifest, "recommended");
  assert.ok(!recommended.includes("factory") && !recommended.includes("checks") && !recommended.includes("kickoff"));
  for (const id of ["setup-project", "new-project"]) assert.ok(recommended.includes(id), id);
  assert.match(skill("kickoff"), /Never recommend Hand it over/);
});

test("kickoff asks what's being started only when it isn't clear, and offers no check it can't run", () => {
  const text = skill("kickoff");
  assert.match(text, /\*\*What are you starting\?\*\* Only when the request doesn't show it: New project .* New module or package .* Feature .* Fix/);
  assert.match(text, /Offer Continuous only if `\.dayonekit\/sense\.mjs` exists/);
});

test("the verifier plans its proof from the spec before it reads the author's tests", () => {
  const text = readFileSync(path.join(KIT_ROOT, "agents/verifier.md"), "utf8");
  assert.match(text, /Before reading the author's tests[\s\S]*one combination/);
  assert.ok(text.indexOf("Start from the spec") < text.indexOf("Run checks in order"));
});

test("the new skills use no tool-specific syntax", () => {
  for (const name of ["new-project", "factory"]) assert.doesNotMatch(skill(name), /AskUserQuestion|\$ARGUMENTS|CLAUDE_PROJECT_DIR|(^|\s)\/[a-z-]+\b(?!\/)/m, name);
});

test("every link in the README and docs points to a file and heading that exist", () => {
  const slug = (heading: string) => heading.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s/g, "-");
  for (const file of ["README.md", "docs/start-here.md", "docs/ci-gate.md", "docs/how-it-works.md", "docs/working-habits.md"]) {
    for (const [, link] of doc(file).matchAll(/\]\((?!https?:|mailto:)([^)\s]+)\)/g)) {
      const [target, anchor] = link.split("#");
      const linked = target ? path.join(path.dirname(file), target) : file;
      assert.ok(existsSync(path.join(REPO, linked)), `${file}: ${link}`);
      if (anchor && linked.endsWith(".md")) assert.ok([...doc(linked).matchAll(/^#+ (.+)$/gm)].some(([, h]) => slug(h) === anchor), `${file}: ${link}`);
    }
  }
});

test("the README leads to each situation in one click", () => {
  for (const anchor of ["new-project", "existing-project", "monorepo-and-teams", "several-repositories", "how-much-to-hand-over"]) assert.ok(doc("README.md").includes(`docs/start-here.md#${anchor}`), anchor);
  assert.ok(doc("README.md").indexOf("docs/start-here.md#new-project") < doc("README.md").indexOf("## Supported tools"));
});

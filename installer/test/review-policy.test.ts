import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { installablePaths } from "../src/core/layout.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { resolveSelection } from "../src/core/resolve.js";
import { globalTarget, projectTarget } from "../src/core/target.js";
import { planUninstall } from "../src/core/uninstall.js";
import type { ToolId } from "../src/tools/profiles.js";
import { makeFixture, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const selected = resolveSelection(manifest, ["review-policy"]).selected;

function plan(dir: string, tools: ToolId[]) {
  return planInstall({ manifest, target: projectTarget(dir), selected, tools, homeDir: tempDir("kit-home-") });
}

const paths = (tools: ToolId[]) => plan(makeFixture("empty"), tools).actions.map((a) => a.path);

test("review policy: REVIEW.md for Claude Code, Copilot and Kilo; .cursor/BUGBOT.md for Cursor's Bugbot", () => {
  for (const tool of ["claude-code", "copilot", "kilo"] as ToolId[]) assert.ok(paths([tool]).includes("REVIEW.md"), tool);
  const cursor = paths(["cursor"]);
  assert.ok(cursor.includes(".cursor/BUGBOT.md") && !cursor.includes("REVIEW.md"));
  const both = paths(["claude-code", "copilot", "cursor"]);
  assert.equal(both.filter((p) => p === "REVIEW.md").length, 1, "one shared REVIEW.md");
});

test("review policy: tools whose reviewer reads no review file get nothing, and the preview says so", () => {
  const result = plan(makeFixture("empty"), ["zed", "codex"]);
  const written = result.actions.map((a) => a.path);
  assert.ok(!written.includes("REVIEW.md") && !written.includes(".cursor/BUGBOT.md"));
  assert.ok(result.notes.some((n) => n.startsWith("Review policy: none of the selected tools")), result.notes.join("\n"));
});

test("review policy is per project: a global install leaves it out, with a note", () => {
  const home = tempDir("kit-home-");
  const result = planInstall({ manifest, target: globalTarget(home), selected, tools: ["claude-code"], homeDir: home });
  assert.ok(!result.actions.some((a) => a.path.endsWith("REVIEW.md")));
  assert.ok(result.notes.some((n) => /review policy/i.test(n)), result.notes.join("\n"));
});

test("review policy stays under Kilo's 10,000-character limit and is in the recommended preset", () => {
  assert.ok(readFileSync(path.join(KIT_ROOT, "review/REVIEW.md"), "utf8").length < 10_000);
  assert.ok(manifest.presets.recommended.includes("review-policy"));
});

test("review policy: a project's own REVIEW.md and BUGBOT.md keep their text through install and uninstall", () => {
  const dir = makeFixture("empty");
  const own = "# Review rules\n\nTreat any change under migrations/ as Important.\n";
  writeFileSync(path.join(dir, "REVIEW.md"), own);
  mkdirSync(path.join(dir, ".cursor"));
  writeFileSync(path.join(dir, ".cursor/BUGBOT.md"), own);
  const install = plan(dir, ["claude-code", "cursor"]);
  assert.deepEqual(install.blockers, []);
  applyPlan({ manifest, plan: install });
  for (const file of ["REVIEW.md", ".cursor/BUGBOT.md"]) {
    const text = readFileSync(path.join(dir, file), "utf8");
    assert.ok(text.startsWith(own) && text.includes("agent-engineering-kit:start"), file);
  }
  applyPlan({ manifest, plan: planUninstall(manifest, projectTarget(dir)) });
  for (const file of ["REVIEW.md", ".cursor/BUGBOT.md"]) assert.equal(readFileSync(path.join(dir, file), "utf8"), own, file);
});

test("security: install records may claim only the documented review files", () => {
  const allowed = installablePaths(manifest, projectTarget(makeFixture("empty")));
  assert.ok(allowed.has("REVIEW.md") && allowed.has(".cursor/BUGBOT.md"));
  assert.ok(!allowed.has("docs/REVIEW.md") && !allowed.has(".github/BUGBOT.md"));
});

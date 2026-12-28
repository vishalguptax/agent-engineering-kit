import { test } from "node:test";
import assert from "node:assert/strict";
import { loadManifest } from "../src/core/manifest.js";
import { blockersFor, presetSelection, resolveSelection, suggestedComponents } from "../src/core/resolve.js";

const manifest = loadManifest();

/** The gates that change how a session runs, and handing over a whole task: only the harness presets add them. */
const HARNESS = ["anti-cheat", "stop-gate", "sense-hook", "factory", "notify"];

test("presets resolve to their listed components (plus required ones)", () => {
  assert.deepEqual(presetSelection(manifest, "minimal").sort(), ["format-hook", "instructions", "rules"]);
  const recommended = ["rules", "instructions", "review-policy", "code-explorer", "code-architect", "verifier", "code-simplifier", "test-analyzer", "silent-failure-hunter", "security-reviewer", "feature", "quick-fix", "verify-change", "ship-change", "learn", "project-conventions", "format-hook", "secret-guard", "setup-project", "new-project"];
  assert.deepEqual(presetSelection(manifest, "recommended").sort(), [...recommended].sort(), "recommended is 1.2's set plus the review policy (1.4) and the approach skills (1.6), without kickoff since 3.1");
  assert.deepEqual(presetSelection(manifest, "everything").sort(), manifest.components.map((c) => c.id).filter((id) => !HARNESS.includes(id)).sort());
  assert.throws(() => presetSelection(manifest, "nope"), /Unknown preset "nope"/);
});

test("selecting /feature pulls in its dependencies transitively and explains why", () => {
  const { selected, reasons } = resolveSelection(manifest, ["feature"]);
  for (const id of ["verifier", "code-simplifier", "security-reviewer", "project-conventions", "rules"]) {
    assert.ok(selected.includes(id), `${id} should be selected`);
  }
  assert.deepEqual(reasons["verifier"], ["feature"]);
  assert.deepEqual(reasons["feature"], undefined, "explicitly chosen components have no auto-reason");
  assert.ok(reasons["rules"]?.includes("feature"));
});

test("/ship-change pulls in /verify-change, which pulls in the verifier agent", () => {
  const { selected, reasons } = resolveSelection(manifest, ["ship-change"]);
  assert.ok(selected.includes("verify-change") && selected.includes("verifier"));
  assert.deepEqual(reasons["verifier"], ["verify-change"]);
});

test("required components are always selected", () => {
  const { selected, reasons } = resolveSelection(manifest, []);
  assert.deepEqual(selected, ["rules"]);
  assert.deepEqual(reasons["rules"], ["required"]);
});

test("unknown component ids are an error, not silently ignored", () => {
  assert.throws(() => resolveSelection(manifest, ["feture"]), /Unknown component "feture"/);
});

test("a component cannot be deselected while a selected component depends on it", () => {
  const { selected } = resolveSelection(manifest, ["feature"]);
  assert.deepEqual(blockersFor(manifest, selected, "verifier"), ["feature"]);
  assert.deepEqual(blockersFor(manifest, selected, "feature"), []);
  assert.deepEqual(blockersFor(manifest, ["learn", "rules"], "rules"), ["required"]);
});

test("suggested components join the recommended preset only", () => {
  assert.ok(!presetSelection(manifest, "recommended").includes("frontend-reviewer"));
  assert.ok(presetSelection(manifest, "recommended", ["frontend-reviewer"]).includes("frontend-reviewer"));
  assert.ok(!presetSelection(manifest, "minimal", ["frontend-reviewer"]).includes("frontend-reviewer"));
  assert.deepEqual(suggestedComponents(manifest, { hasFrontend: true }), ["frontend-reviewer"]);
  assert.deepEqual(suggestedComponents(manifest, { hasFrontend: false }), []);
});

test("a renamed component id from the pre-release installer still resolves to its new name", () => {
  assert.deepEqual(resolveSelection(manifest, ["claude-snippet", "instructions"]).selected.filter((id) => id === "instructions"), ["instructions"]);
});

test("the 1.2 component id \"ship\" still resolves, to ship-change (Claude Code has its own built-in /ship)", () => {
  assert.ok(resolveSelection(manifest, ["ship"]).selected.includes("ship-change"));
  assert.ok(manifest.retiredSkills.includes("ship"));
});

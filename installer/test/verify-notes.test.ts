import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { projectTarget } from "../src/core/target.js";
import { planUninstall } from "../src/core/uninstall.js";
import { makeFixture, read, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const NOTES = ".agent-kit/verify.md";
const kitFile = (...parts: string[]) => readFileSync(path.join(KIT_ROOT, ...parts), "utf8");

test("the verifier starts from the project's verify notes, which can't excuse a check", () => {
  const text = kitFile("agents", "verifier.md");
  assert.ok(text.includes(`\`${NOTES}\``));
  assert.match(text, /never turns? a failed or skipped check into a PASS/);
});

test("verify-change offers to save the notes, writes them only after approval, and keeps secrets out", () => {
  const text = kitFile("skills", "verify-change", "SKILL.md");
  assert.ok(text.includes(`\`${NOTES}\``));
  assert.match(text, /only after I approve/);
  assert.match(text, /no secrets/i);
});

test("the project's verify notes are never created by the installer, and survive an update and an uninstall byte for byte", () => {
  const dir = makeFixture("empty");
  const homeDir = tempDir("kit-home-");
  const install = () => {
    const plan = planInstall({ manifest, target: projectTarget(dir), selected: ["verify-change"], tools: ["claude-code"], homeDir });
    assert.deepEqual(plan.blockers, []);
    applyPlan({ manifest, plan });
  };
  install();
  assert.ok(!existsSync(path.join(dir, NOTES)), "the installer never creates it");
  const notes = "# How to verify this project\n\n- Start: npm run dev\n";
  writeFileSync(path.join(dir, NOTES), notes);
  install();
  assert.equal(read(dir, NOTES), notes, "after an update");
  applyPlan({ manifest, plan: planUninstall(manifest, projectTarget(dir)) });
  assert.equal(read(dir, NOTES), notes, "after an uninstall");
});

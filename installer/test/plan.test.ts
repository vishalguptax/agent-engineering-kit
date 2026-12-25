import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { applyPlan } from "../src/core/apply.js";
import { hashText, readRecord } from "../src/core/record.js";
import path from "node:path";
import { INSTALLER_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall, type Action } from "../src/core/plan.js";
import { presetSelection, resolveSelection } from "../src/core/resolve.js";
import { globalTarget, projectTarget } from "../src/core/target.js";
import { markersFor } from "../src/core/text-block.js";
import type { ToolId } from "../src/tools/profiles.js";
import { makeFixture, snapshotTree, tempDir } from "./fixtures.js";

const MARKER_START = markersFor("html").start;
const manifest = loadManifest();
const recommended = presetSelection(manifest, "recommended");
const homeDir = tempDir("kit-home-");

function plan(dir: string, tools: ToolId[], selected = recommended) {
  return planInstall({ manifest, target: projectTarget(dir), selected, tools, homeDir });
}

function byPath(actions: Action[]): Record<string, Action> {
  return Object.fromEntries(actions.map((a) => [a.path, a]));
}

test("(a) empty folder, Claude Code: everything is a CREATE, AGENTS.md is the hub, and planning writes nothing", () => {
  const dir = makeFixture("empty");
  const before = snapshotTree(dir);
  const result = plan(dir, ["claude-code"]);
  assert.deepEqual(result.blockers, []);
  assert.ok(result.actions.every((a) => a.kind === "CREATE"), result.actions.map((a) => `${a.kind} ${a.path}`).join("\n"));
  const actions = byPath(result.actions);
  for (const p of [
    "AGENTS.md",
    "CLAUDE.md",
    ".agent-kit/RULES.md",
    ".agent-kit/plan-template.md",
    ".agent-kit/agents/verifier.md",
    ".claude/agents/verifier.md",
    ".claude/skills/feature/SKILL.md",
    ".claude/skills/quick-fix/SKILL.md",
    ".agent-kit/format.mjs",
    ".claude/settings.json",
  ]) {
    assert.ok(actions[p], `expected an action for ${p}`);
  }
  assert.ok(actions["AGENTS.md"].after!.startsWith("## Project Overview"), "new AGENTS.md starts with the project template");
  assert.ok(actions["AGENTS.md"].after!.includes(MARKER_START));
  assert.equal(actions["CLAUDE.md"].after, `${MARKER_START}\n@AGENTS.md\n${markersFor("html").end}\n`);
  assert.match(actions[".claude/agents/verifier.md"].after!, /tools: "Read, Grep, Glob, Bash"/);
  const settings = JSON.parse(actions[".claude/settings.json"].after!);
  assert.equal(settings.hooks.PostToolUse[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.agent-kit/format.mjs" --from claude');
  assert.ok(settings.permissions.deny.includes("Read(./.env)"));
  assert.deepEqual(snapshotTree(dir), before);
});

test("Codex + Cursor + Gemini: one shared skills folder, each tool's own agent format, hooks only where documented", () => {
  const dir = makeFixture("empty");
  const result = plan(dir, ["codex", "cursor", "gemini"]);
  assert.deepEqual(result.blockers, []);
  const paths = result.actions.map((a) => a.path);
  assert.ok(paths.includes(".agents/skills/feature/SKILL.md"));
  assert.ok(!paths.some((p) => p.startsWith(".claude/")), "nothing for Claude Code");
  assert.ok(paths.includes(".codex/agents/verifier.toml"));
  assert.ok(!paths.some((p) => p.startsWith(".cursor/agents/")), "Cursor reads .codex/agents, so it isn't written twice");
  assert.ok(paths.includes(".gemini/agents/verifier.md"));
  assert.ok(paths.includes(".cursor/hooks.json") && paths.includes(".cursorignore") && paths.includes(".geminiignore"));
  const gemini = JSON.parse(byPath(result.actions)[".gemini/settings.json"].after!);
  assert.deepEqual(gemini.context.fileName, ["GEMINI.md", "AGENTS.md"]);
  assert.ok(result.notes.some((n) => n.startsWith("OpenAI Codex:") && /format hook/.test(n)), "the missing Codex hook is explained");
  assert.ok(!paths.includes("CLAUDE.md"));
});

test("Codex: only the side-effect skills (ship-change, learn) get agents/openai.yaml; skills the agent may start get none", () => {
  const paths = plan(makeFixture("empty"), ["codex"]).actions.map((a) => a.path);
  for (const name of ["learn", "ship-change"]) assert.ok(paths.includes(`.agents/skills/${name}/agents/openai.yaml`), name);
  for (const name of ["feature", "quick-fix", "verify-change"]) assert.ok(!paths.includes(`.agents/skills/${name}/agents/openai.yaml`), `${name}: the agent may start it`);
  const claudeOnly = plan(makeFixture("empty"), ["claude-code"]).actions.map((a) => a.path);
  assert.ok(!claudeOnly.some((p) => p.endsWith("/agents/openai.yaml")), "only Codex reads it");
  const together = plan(makeFixture("empty"), ["claude-code", "codex"]).actions.map((a) => a.path);
  assert.ok(together.includes(".agents/skills/ship-change/agents/openai.yaml"));
  assert.ok(!together.some((p) => p.startsWith(".claude/skills/") && p.endsWith("/agents/openai.yaml")), "not in Claude's folder");
});

test("Claude + Codex + Cursor: Cursor's double view of the skills is explained, not hidden", () => {
  const result = plan(makeFixture("empty"), ["claude-code", "codex", "cursor"]);
  assert.ok(result.notes.some((n) => n.startsWith("Cursor: reads both .claude/skills and .agents/skills")), result.notes.join("\n"));
});

test("(b) existing settings, CLAUDE.md and a custom agent: MERGE, APPEND and CONFLICT with diffs", () => {
  const dir = makeFixture("existing-settings");
  const actions = byPath(plan(dir, ["claude-code"]).actions);
  const settings = actions[".claude/settings.json"];
  assert.equal(settings.kind, "MERGE");
  assert.match(settings.diff, /\+.*Read\(\.\/secrets\/\*\*\)/);
  assert.match(settings.diff, /\+.*PostToolUse/);
  assert.equal(JSON.parse(settings.after!).model, "opus");
  assert.equal(actions["CLAUDE.md"].kind, "APPEND");
  assert.ok(actions["CLAUDE.md"].after!.startsWith(`# Acme\n\nUse pnpm.\n\n${MARKER_START}\n@AGENTS.md\n`));
  assert.equal(actions["AGENTS.md"].kind, "CREATE");
  assert.equal(actions[".claude/agents/verifier.md"].kind, "CONFLICT");
  assert.match(actions[".claude/agents/verifier.md"].diff, /^-My own verifier\.$/m);
});

test("(c) only AGENTS.md: the block goes into it and CLAUDE.md just imports it", () => {
  const actions = byPath(plan(makeFixture("agents-only"), ["claude-code"], ["instructions"]).actions);
  assert.equal(actions["AGENTS.md"].kind, "APPEND");
  assert.ok(actions["AGENTS.md"].after!.startsWith("# Agents\n\nRun `uv run pytest`.\n\n" + MARKER_START));
  assert.equal(actions["CLAUDE.md"].kind, "CREATE");
});

test("(e) invalid settings.json blocks the install with an explanation", () => {
  const dir = makeFixture("invalid-settings");
  const result = plan(dir, ["claude-code"]);
  assert.equal(result.blockers.length, 1);
  assert.match(result.blockers[0], /\.claude\/settings\.json is not valid JSON \(line \d+/);
  assert.deepEqual(plan(dir, ["claude-code"], ["learn"]).blockers, [], "components that don't touch settings.json can still install");
});

test("tool warnings: Zed is told when an earlier-priority rules file hides AGENTS.md", () => {
  const dir = makeFixture("empty");
  writeFileSync(path.join(dir, ".rules"), "my rules\n");
  assert.ok(plan(dir, ["zed"], ["instructions"]).notes.some((n) => n.startsWith("Zed: Zed reads only the first rules file")));
});

test("global mode installs under ~/.claude for Claude Code only, with project paths rewritten", () => {
  const home = tempDir("kit-home-");
  mkdirSync(path.join(home, ".claude"));
  const result = planInstall({ manifest, target: globalTarget(home), selected: recommended, tools: ["claude-code"], homeDir: home });
  const actions = byPath(result.actions);
  assert.ok(actions["skills/feature/SKILL.md"], "no .claude/ prefix inside ~/.claude");
  assert.ok(actions["agents/verifier.md"]);
  assert.ok(!actions["AGENTS.md"], "no AGENTS.md hub globally");
  assert.match(actions["skills/feature/SKILL.md"].after!, /`~\/\.claude\/\.agent-kit\/RULES\.md`/);
  assert.match(actions["CLAUDE.md"].after!, /`~\/\.claude\/\.agent-kit\/RULES\.md`/);
  assert.match(actions["CLAUDE.md"].after!, /`~\/\.claude\/\.agent-kit\/agents\/X\.md`/);
  assert.match(actions["skills/feature/SKILL.md"].after!, /`\.agent-kit\/plans\//, "plans stay in each project");
  assert.match(actions["skills/verify-change/SKILL.md"].after!, /`sh \.agent-kit\/check\.sh`/, "checks stay in each project");
  assert.ok(!actions["CLAUDE.md"].after!.includes("## Project Overview"), "no project template globally");
  const settings = JSON.parse(actions["settings.json"].after!);
  assert.equal(settings.hooks.PostToolUse[0].hooks[0].command, 'node "$HOME/.claude/.agent-kit/format.mjs" --from claude');
  const withCodex = planInstall({ manifest, target: globalTarget(home), selected: recommended, tools: ["claude-code", "codex"], homeDir: home });
  assert.match(withCodex.blockers.join(), /Claude Code only/);
});

test("every kit doc path that installed skills, agents and instructions mention is installed too", () => {
  for (const [tools, preset] of [[["claude-code"], "everything"], [["codex", "cursor"], "everything"], [["windsurf", "zed"], "recommended"], [["claude-code"], "minimal"]] as [ToolId[], string][]) {
    const actions = plan(makeFixture("empty"), tools, presetSelection(manifest, preset)).actions;
    const installed = new Set(actions.map((a) => a.path));
    const mentioned = actions.flatMap((a) => a.after?.match(/\.agent-kit\/[\w./-]+\.md/g) ?? []).filter((p) => !p.endsWith("/X.md") && !/\/sessions\/\w+-handoff\.md$/.test(p));
    // .agent-kit/verify.md is the project's own, saved by the agent after approval, so the installer never writes it.
    const missing = [...new Set(mentioned)].filter((p) => !installed.has(p) && p !== ".agent-kit/verify.md");
    assert.deepEqual(missing, [], `${tools.join("+")} (${preset}): mentioned but not installed`);
  }
});

test("the kit installs nothing under docs/, which belongs to the project", () => {
  for (const tools of [["claude-code"], ["codex", "cursor", "copilot", "gemini", "windsurf", "zed"]] as ToolId[][]) {
    const actions = plan(makeFixture("empty"), tools, presetSelection(manifest, "everything")).actions;
    assert.deepEqual(actions.filter((a) => a.path.startsWith("docs/")).map((a) => a.path), [], tools.join("+"));
  }
});

test("the always-loaded instructions block stays small and inlines its rules instead of importing the rulebook", () => {
  const agentsMd = byPath(plan(makeFixture("empty"), ["claude-code"]).actions)["AGENTS.md"].after!;
  const block = agentsMd.slice(agentsMd.indexOf(MARKER_START));
  // Every tool loads this block into every session; ~4 characters per token keeps it near 1k tokens.
  assert.ok(block.length <= 4000, `the block is ${block.length} characters`);
  assert.doesNotMatch(block, /@\S*RULES\.md/, "no @-import of the rulebook");
  assert.match(block, /`\.agent-kit\/RULES\.md`/, "points to the rulebook for on-demand reading");
});

test("a project install keeps the installer's backups out of git, and leaves an existing .agent-kit/.gitignore alone", () => {
  const actions = byPath(plan(makeFixture("empty"), ["claude-code"], ["rules"]).actions);
  assert.equal(actions[".agent-kit/.gitignore"]?.after, "backup/\n");
  const dir = makeFixture("empty");
  mkdirSync(path.join(dir, ".agent-kit"));
  writeFileSync(path.join(dir, ".agent-kit/.gitignore"), "backup/\nlocal/\n");
  assert.equal(byPath(plan(dir, ["claude-code"], ["rules"]).actions)[".agent-kit/.gitignore"].kind, "SKIP");
  const home = tempDir("kit-home-");
  mkdirSync(path.join(home, ".claude"));
  const global = planInstall({ manifest, target: globalTarget(home), selected: recommended, tools: ["claude-code"], homeDir: home });
  assert.ok(!global.actions.some((a) => a.path.endsWith(".gitignore")), "~/.claude isn't a project repo");
});

test("every rulebook section that the block, skills and agents cite exists", () => {
  const rules = readFileSync(path.join(INSTALLER_ROOT, "..", "kit", "rules", "RULES.md"), "utf8");
  const sections = new Set([...rules.matchAll(/^## (\d+)\./gm)].map((m) => m[1]));
  const actions = plan(makeFixture("empty"), ["claude-code", "codex"], presetSelection(manifest, "everything")).actions;
  const cited = actions.filter((a) => a.path !== ".agent-kit/RULES.md").flatMap((a) => [...(a.after ?? "").matchAll(/§(\d+)/g)].map((m) => `${a.path} §${m[1]}`));
  assert.ok(cited.length > 0);
  assert.deepEqual(cited.filter((c) => !sections.has(c.split("§")[1])), []);
});

test("plans in docs/plans/ from an earlier version: the preview says how to keep that folder, unless the project already says where plans go", () => {
  const dir = makeFixture("empty");
  mkdirSync(path.join(dir, "docs/plans"), { recursive: true });
  writeFileSync(path.join(dir, "docs/plans/001-login.md"), "# Login\n");
  const hint = (selected = recommended, projectInfo?: { workflow?: string }) =>
    planInstall({ manifest, target: projectTarget(dir), selected, tools: ["claude-code"], homeDir, projectInfo }).notes.find((n) => n.includes("docs/plans/"));
  assert.match(hint() ?? "", /add "- Plans: docs\/plans\/" under Workflow Preferences/);
  assert.equal(hint(["rules"]), undefined, "without the feature skill nothing writes plans");
  assert.equal(hint(recommended, { workflow: "- Plans: docs/plans/" }), undefined, "the answers being installed already say where");
  writeFileSync(path.join(dir, "AGENTS.md"), "## Workflow Preferences\n- Plans: docs/plans/\n");
  assert.equal(hint(), undefined, "AGENTS.md already says where");
  assert.equal(plan(makeFixture("empty"), ["claude-code"]).notes.find((n) => n.includes("docs/plans/")), undefined, "no old plans, no note");
});

test("updating a 1.2 install replaces the ship skill with ship-change (Claude Code won't load a project /ship)", () => {
  const dir = makeFixture("empty");
  const target = projectTarget(dir);
  const first = planInstall({ manifest, target, selected: ["rules", "ship-change"], tools: ["claude-code"], homeDir: tempDir("kit-home-") });
  applyPlan({ manifest, plan: first });
  const old = "---\nname: ship\ndescription: x\n---\nold\n";
  mkdirSync(path.join(dir, ".claude/skills/ship"), { recursive: true });
  writeFileSync(path.join(dir, ".claude/skills/ship/SKILL.md"), old);
  const recordFile = path.join(dir, ".agent-kit/install.json");
  const record = JSON.parse(readFileSync(recordFile, "utf8"));
  record.components = record.components.map((id: string) => (id === "ship-change" ? "ship" : id));
  record.filesCreated.push({ path: ".claude/skills/ship/SKILL.md", componentIds: ["ship"], toolIds: ["claude-code"], installedHash: hashText(old) });
  record.createdDirs.push(".claude/skills/ship");
  writeFileSync(recordFile, JSON.stringify(record));
  const update = planInstall({ manifest, target, selected: resolveSelection(manifest, readRecord(target, manifest)!.components).selected, tools: ["claude-code"], homeDir: tempDir("kit-home-") });
  assert.deepEqual(update.blockers, []);
  assert.equal(update.actions.find((a) => a.path === ".claude/skills/ship/SKILL.md")?.kind, "REMOVE");
  applyPlan({ manifest, plan: update });
  assert.ok(!existsSync(path.join(dir, ".claude/skills/ship")));
  assert.ok(existsSync(path.join(dir, ".claude/skills/ship-change/SKILL.md")));
});

test("Cline + Codex: Cline gets the skills in a folder its docs list (.agents/skills isn't one)", () => {
  const paths = plan(makeFixture("empty"), ["cline", "codex"]).actions.map((a) => a.path);
  const clineReads = [".cline/skills", ".clinerules/skills", ".claude/skills"];
  assert.ok(paths.some((p) => clineReads.some((dir) => p === `${dir}/feature/SKILL.md`)), paths.filter((p) => p.endsWith("SKILL.md")).join("\n"));
  assert.ok(paths.includes(".agents/skills/feature/SKILL.md"), "Codex still gets its own");
});

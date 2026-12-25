import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import { loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { readRecord } from "../src/core/record.js";
import { presetSelection } from "../src/core/resolve.js";
import { projectTarget } from "../src/core/target.js";
import { runSetup, runWizard } from "../src/wizard.js";
import { makeFixture, read, snapshotTree, tempDir } from "./fixtures.js";

const manifest = loadManifest();

/** Runs the wizard with scripted answers (one per line) and returns its exit code and everything it printed. */
async function wizard(answers: string[], cwd = tempDir("kit-cwd-")) {
  const input = new PassThrough();
  const output = new PassThrough();
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  input.end(answers.map((a) => `${a}\n`).join(""));
  const code = await runWizard(manifest, { input, output, cwd, homeDir: tempDir("kit-home-") , machine: { pathEnv: "", appsDir: null }});
  return { code, printed };
}

test("guided project install: preset, explanation, project info, per-conflict choice, confirm", async () => {
  const dir = makeFixture("existing-settings");
  const { code, printed } = await wizard([
    "1", // a project folder
    dir,
    "", // keep the detected tools (Claude Code)
    "", // Recommended preset
    "?12", // explain /feature
    "5", // try to uncheck the code-simplifier: blocked by /feature
    "", // accept the list
    "y", // add a project section
    "Invoicing API.",
    "", // keep suggested stack
    "", // keep suggested commands
    "",
    "",
    "", // no do/don't
    "Plans live in planning/.", // workflow preferences
    "",
    "", // no notes
    "", // no Harness Profile now
    "s", // conflict on verifier.md: save the kit's version alongside
    "y", // apply
  ]);
  assert.equal(code, 0, printed);
  assert.match(printed, /What it is: A slash command that walks the agent/);
  assert.match(printed, /can't be removed while .*\/feature/i);
  assert.match(printed, /CONFLICT .claude\/agents\/verifier\.md/);
  assert.match(printed, /Done: \d+ file\(s\) changed/);
  assert.equal(read(dir, ".claude/agents/verifier.md"), "---\nname: verifier\n---\nMy own verifier.\n");
  assert.ok(existsSync(path.join(dir, ".claude/agents/verifier.md.kit-new")));
  assert.ok(read(dir, "AGENTS.md").includes("## Project Overview\nInvoicing API.\n- Tech stack: JavaScript/Node.js (pnpm)"));
  assert.ok(read(dir, "AGENTS.md").includes("## Workflow Preferences\nPlans live in planning/.\n"));
});

test("answering no at the final question writes nothing", async () => {
  const dir = makeFixture("empty");
  const before = snapshotTree(dir);
  const { code, printed } = await wizard(["1", dir, "", "2", "", "n", "n"]);
  assert.equal(code, 1);
  assert.match(printed, /Cancelled/);
  assert.deepEqual(snapshotTree(dir), before);
});

test("an existing install offers update / add-remove / uninstall, and uninstall restores the project", async () => {
  const dir = makeFixture("agents-only");
  const original = snapshotTree(dir);
  assert.equal((await wizard(["1", dir, "", "2", "", "n", "y"])).code, 0);
  assert.ok(readRecord(projectTarget(dir), manifest));

  const update = await wizard(["1", dir, "1"]);
  assert.match(update.printed, /Nothing to change/);

  const { code, printed } = await wizard(["1", dir, "3", "y"]);
  assert.equal(code, 0, printed);
  assert.deepEqual(snapshotTree(dir, [".agent-kit"]), original);
});

test("relative paths resolve against the working directory and bad folders are asked again", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await wizard(["1", "/no/such/folder", path.basename(dir), "", "2", "", "n", "y"], path.dirname(dir));
  assert.equal(code, 0, printed);
  assert.match(printed, /does not exist/);
  assert.ok(existsSync(path.join(dir, "AGENTS.md")));
});

test("input ending early cancels cleanly without writing", async () => {
  const dir = makeFixture("empty");
  const before = snapshotTree(dir);
  const { code, printed } = await wizard(["1", dir]);
  assert.equal(code, 1);
  assert.match(printed, /Nothing was written/);
  assert.deepEqual(snapshotTree(dir), before);
});

test("the tools step toggles tools by number and explains what each gets", async () => {
  const dir = makeFixture("empty");
  // Generic is pre-selected (nothing detected); add Claude Code (1) and Codex (2), drop Generic (19), explain Windsurf (8).
  const { code, printed } = await wizard(["1", dir, "1", "2", "19", "?8", "", "2", "", "n", "y"]);
  assert.equal(code, 0, printed);
  assert.match(printed, /Windsurf \/ Devin Desktop\n  Rules: Reads the kit's block in AGENTS\.md\./);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.tools, ["claude-code", "codex"]);
});

test("the presets come from the manifest, and the optional Profile step pre-fills harness.conf", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await wizard([
    "1", // a project folder
    dir,
    "", // keep the detected tools
    "4", // Harness lite preset
    "", // accept the list
    "n", // no project section
    "", // no check commands
    "y", // pre-fill the Harness Profile
    "", // ask: kickoff (default)
    "3", // mode: strict
    "", // execution: single (default)
    "2", // verification: continuous
    "", // cost: balanced (default)
    "y", // apply
  ]);
  assert.equal(code, 0, printed);
  assert.match(printed, /4\) Harness lite \(kickoff skill, harness-setup skill, Stop-gate hook, Anti-cheat checks\)/);
  assert.match(printed, /5\) Harness full/);
  const conf = read(dir, ".agent-kit/harness.conf");
  assert.match(conf, /^mode: strict /m);
  assert.match(conf, /^verification: continuous /m);
  assert.match(conf, /^ask: kickoff /m);
  assert.ok(existsSync(path.join(dir, ".agent-kit/check.sh")), "the preset's checks dependency is installed");
});

test("skipping the Profile step writes no harness.conf (the agent offers it at the first task)", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await wizard(["1", dir, "", "4", "", "n", "", "n", "y"]);
  assert.equal(code, 0, printed);
  assert.ok(!existsSync(path.join(dir, ".agent-kit/harness.conf")));
});

/** The quick setup (the default with no flags), run in `cwd` with scripted answers. */
async function setup(answers: string[], cwd: string, homeDir = tempDir("kit-home-")) {
  const input = new PassThrough();
  const output = new PassThrough();
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  input.end(answers.map((a) => `${a}\n`).join(""));
  const code = await runSetup(manifest, { input, output, cwd, homeDir, machine: { pathEnv: "", appsDir: null } });
  return { code, printed };
}

test("quick setup: Enter installs the Recommended set into the current folder", async () => {
  const dir = makeFixture("existing-settings");
  const { code, printed } = await setup([""], dir);
  assert.equal(code, 0, printed);
  assert.match(printed, /Tools found: +Claude Code/);
  assert.match(printed, /Will install the Recommended set:\n  Engineering rules, Agent instructions \(AGENTS\.md\), Review policy \(REVIEW\.md\), 7 agents, 9 skills, Auto-format hook, Secret guard\n/);
  assert.match(printed, /1\) Install +\(Enter\)/);
  assert.match(printed, /Done: \d+ file\(s\) changed/);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.components.sort(), presetSelection(manifest, "recommended").sort());
});

test("quick setup: conflicting files are kept and counted; nothing of the user's is overwritten", async () => {
  const dir = makeFixture("existing-settings");
  const mine = read(dir, ".claude/agents/verifier.md");
  const { printed } = await setup([""], dir);
  assert.match(printed, /1 file differs from the kit's version and is kept \(Customize to decide\)/);
  assert.equal(read(dir, ".claude/agents/verifier.md"), mine);
});

test("quick setup: Show the changes first prints the plan, then asks", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await setup(["3", "y"], dir);
  assert.equal(code, 0, printed);
  assert.match(printed, /CREATE +AGENTS\.md/);
  assert.match(printed, /Install these changes\? \[Y\/n\]/);
  assert.ok(existsSync(path.join(dir, "AGENTS.md")));
});

test("quick setup: Cancel, or input ending, writes nothing", async () => {
  for (const answers of [["4"], ["3", "n"], []]) {
    const dir = makeFixture("empty");
    const before = snapshotTree(dir);
    const { code } = await setup(answers, dir);
    assert.equal(code, 1, answers.join(","));
    assert.deepEqual(snapshotTree(dir), before);
  }
});

test("quick setup: Customize hands over to the guided steps", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await setup(["2", "1", dir, "", "2", "", "n", "y"], dir);
  assert.equal(code, 0, printed);
  assert.match(printed, /Where should the kit go\?/);
  assert.match(printed, /Start from a preset:/);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.components.sort(), presetSelection(manifest, "minimal").sort());
});

test("quick setup: an existing install updates by default, or says there's nothing to change", async () => {
  const dir = makeFixture("empty");
  await setup([""], dir);
  const { code, printed } = await setup([""], dir);
  assert.equal(code, 0, printed);
  assert.match(printed, /already installed here/);
  assert.match(printed, /1\) Update +\(Enter\)/);
  assert.match(printed, /Nothing to change/);
});

test("quick setup in the home folder goes to the guided steps, which ask for a project folder", async () => {
  const home = tempDir("kit-home-");
  const { printed } = await setup([], home, home);
  assert.match(printed, /Where should the kit go\?/);
  assert.doesNotMatch(printed, /Will install the Recommended set/);
});

// ---------- more scenarios: every path a user can take, including wrong answers ----------

test("quick setup: a wrong answer is asked again", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await setup(["9", "abc", "1"], dir);
  assert.equal(code, 0, printed);
  assert.equal((printed.match(/Please type a number from 1 to 4/g) ?? []).length, 2);
  assert.ok(existsSync(path.join(dir, "AGENTS.md")));
});

test("quick setup: Uninstall restores the project exactly", async () => {
  const dir = makeFixture("existing-settings");
  const original = snapshotTree(dir, [".agent-kit"]);
  await setup([""], dir);
  const { code, printed } = await setup(["3"], dir);
  assert.equal(code, 0, printed);
  assert.deepEqual(snapshotTree(dir, [".agent-kit"]), original);
});

test("quick setup: Update puts back a kit file that was deleted", async () => {
  const dir = makeFixture("empty");
  await setup([""], dir);
  const skill = path.join(dir, ".agents/skills/feature/SKILL.md");
  assert.ok(existsSync(skill));
  rmSync(skill);
  const { code, printed } = await setup([""], dir);
  assert.equal(code, 0, printed);
  assert.match(printed, /Done: \d+ file\(s\) changed/);
  assert.ok(existsSync(skill));
});

test("quick setup: a broken settings.json stops with the reason and writes nothing", async () => {
  const dir = makeFixture("invalid-settings");
  writeFileSync(path.join(dir, "CLAUDE.md"), "# Go service\n");
  const before = snapshotTree(dir);
  const { code, printed } = await setup([""], dir);
  assert.equal(code, 1);
  assert.match(printed, /Can't continue until this is fixed/);
  assert.match(printed, /settings\.json/);
  assert.deepEqual(snapshotTree(dir), before);
});

test("quick setup: a forged install record is refused, with the reason", async () => {
  const dir = makeFixture("empty");
  mkdirSync(path.join(dir, ".agent-kit"));
  writeFileSync(path.join(dir, ".agent-kit/install.json"), JSON.stringify({ schemaVersion: 2, kitVersion: "1.0.0", mode: "project", components: ["rules"], tools: ["generic"], filesCreated: [{ path: "../outside.txt", componentIds: ["rules"], toolIds: ["generic"], installedHash: "x" }], filesModified: [], createdDirs: [], backups: [] }));
  const before = snapshotTree(dir);
  const { code, printed } = await setup([], dir);
  assert.equal(code, 1);
  assert.match(printed, /install record/);
  assert.deepEqual(snapshotTree(dir), before);
});

test("quick setup: a frontend project also gets the frontend reviewer", async () => {
  const dir = makeFixture("empty");
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ dependencies: { react: "19.0.0" } }));
  const { printed } = await setup([""], dir);
  assert.match(printed, /8 agents, 9 skills/, "7 agents normally, plus the frontend reviewer");
  assert.ok(readRecord(projectTarget(dir), manifest)!.components.includes("frontend-reviewer"));
});

test("guided: skipping the project description writes the empty template, not answers", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await wizard(["1", dir, "", "2", "", "n", "y"]);
  assert.equal(code, 0, printed);
  const expected = planInstall({ manifest, target: projectTarget(tempDir("kit-twin-")), selected: presetSelection(manifest, "minimal"), tools: ["generic"], homeDir: tempDir("kit-home-") });
  const template = expected.actions.find((a) => a.path === "AGENTS.md")!.after!;
  assert.equal(read(dir, "AGENTS.md"), template);
});

test("guided: a global install goes into ~/.claude for Claude Code", async () => {
  const home = tempDir("kit-home-");
  const input = new PassThrough();
  const output = new PassThrough();
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  input.end(["2", "2", "", "y"].map((a) => `${a}\n`).join(""));
  const code = await runWizard(manifest, { input, output, cwd: tempDir("kit-cwd-"), homeDir: home , machine: { pathEnv: "", appsDir: null }});
  assert.equal(code, 0, printed);
  assert.ok(existsSync(path.join(home, ".claude/CLAUDE.md")));
  assert.ok(existsSync(path.join(home, ".claude/.agent-kit/RULES.md")));
});

test("guided: a conflict answered 'use the kit's' replaces the file and backs it up; a wrong answer is asked again", async () => {
  const dir = makeFixture("existing-settings");
  const { code, printed } = await wizard(["1", dir, "", "1", "", "n", "", "x", "u", "y"]);
  assert.equal(code, 0, printed);
  assert.match(printed, /Please type k, u or s/);
  assert.doesNotMatch(read(dir, ".claude/agents/verifier.md"), /My own verifier/);
  const backups = readdirSync(path.join(dir, ".agent-kit/backup"));
  assert.equal(read(path.join(dir, ".agent-kit/backup", backups[0]), ".claude/agents/verifier.md"), "---\nname: verifier\n---\nMy own verifier.\n");
});

test("guided: a wrong Profile answer is asked again", async () => {
  const dir = makeFixture("empty");
  const { code, printed } = await wizard(["1", dir, "", "4", "", "n", "", "y", "7", "", "", "", "", "", "y"]);
  assert.equal(code, 0, printed);
  assert.match(printed, /Please type a number from 1 to 3/);
  assert.match(read(dir, ".agent-kit/harness.conf"), /^ask: kickoff /m);
});

test("guided: removing a part from an existing install removes its files", async () => {
  const dir = makeFixture("empty");
  await wizard(["1", dir, "", "1", "", "n", "", "y"]);
  assert.ok(existsSync(path.join(dir, ".agents/skills/learn/SKILL.md")));
  const learn = manifest.components.findIndex((c) => c.id === "learn") + 1;
  const { code, printed } = await wizard(["1", dir, "2", "", String(learn), "", "", "y"]);
  assert.equal(code, 0, printed);
  assert.ok(!existsSync(path.join(dir, ".agents/skills/learn/SKILL.md")));
});

test("guided: custom check commands are written to checks.conf in tiers", async () => {
  const dir = makeFixture("empty");
  const checks = manifest.components.findIndex((c) => c.id === "checks") + 1;
  const { code, printed } = await wizard(["1", dir, "", "2", String(checks), "", "n", "[fast]", "lint: true", "[gate]", "test: true", "", "y"]);
  assert.equal(code, 0, printed);
  assert.match(read(dir, ".agent-kit/checks.conf"), /\[fast\]\nlint: true\n\[gate\]\ntest: true\n$/);
});

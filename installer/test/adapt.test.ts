import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import { applyPlan } from "../src/core/apply.js";
import { loadManifest } from "../src/core/manifest.js";
import { findParentInstall, planPackage } from "../src/core/package-install.js";
import { planInstall } from "../src/core/plan.js";
import { readRecord } from "../src/core/record.js";
import { projectTarget } from "../src/core/target.js";
import { runSetup } from "../src/wizard.js";
import { makeFixture, read, snapshotTree, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const HOME = tempDir("kit-home-");

async function setup(answers: string[], cwd: string, homeDir = HOME) {
  const input = new PassThrough();
  const output = new PassThrough();
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  input.end(answers.map((a) => `${a}\n`).join(""));
  const code = await runSetup(manifest, { input, output, cwd, homeDir, machine: { pathEnv: "", appsDir: null } });
  return { code, printed };
}

function install(dir: string, selected: string[], more: object = {}) {
  applyPlan({ manifest, plan: planInstall({ manifest, target: projectTarget(dir), selected, tools: ["claude-code"], homeDir: HOME, ...more }) });
}

const APP = JSON.stringify({ scripts: { test: "vitest" } });

/** A git monorepo with the kit at its root and an apps/web package. */
function monorepo(): { dir: string; web: string } {
  const dir = makeFixture("empty");
  spawnSync("git", ["init", "-q"], { cwd: dir });
  install(dir, ["rules", "instructions", "checks"]);
  const web = path.join(dir, "apps/web");
  mkdirSync(web, { recursive: true });
  writeFileSync(path.join(web, "package.json"), APP);
  return { dir, web };
}

test("no AI tool in the project: quick setup offers the ones on this computer", async () => {
  const home = tempDir("kit-home-");
  mkdirSync(path.join(home, ".claude"));
  const mine = makeFixture("empty");
  const { printed } = await setup(["", ""], mine, home);
  assert.match(printed, /No AI tool is set up in this project/);
  assert.deepEqual(readRecord(projectTarget(mine), manifest)!.tools, ["claude-code"]);
  const generic = makeFixture("empty");
  await setup(["2", ""], generic, home);
  assert.deepEqual(readRecord(projectTarget(generic), manifest)!.tools, ["generic"]);
});

test("Update offers the commands of an app added after the install, when checks.conf has none", async () => {
  const dir = makeFixture("empty");
  install(dir, ["rules", "checks"]);
  const conf = read(dir, ".agent-kit/checks.conf");
  writeFileSync(path.join(dir, "package.json"), APP);
  const no = await setup(["1", "n"], dir);
  assert.match(no.printed, /test: npm run test/);
  assert.equal(read(dir, ".agent-kit/checks.conf"), conf);
  await setup(["1", "y"], dir);
  assert.equal(read(dir, ".agent-kit/checks.conf"), `${conf}\n[gate]\ntest: npm run test\n`);
});

test("Update never touches a checks.conf that has commands, and the CLI only mentions new ones", async () => {
  const dir = makeFixture("empty");
  install(dir, ["rules", "checks"], { checks: "mine: true" });
  writeFileSync(path.join(dir, "package.json"), APP);
  const before = read(dir, ".agent-kit/checks.conf");
  await setup(["1"], dir);
  assert.equal(read(dir, ".agent-kit/checks.conf"), before);

  const empty = makeFixture("empty");
  install(empty, ["rules", "checks"]);
  writeFileSync(path.join(empty, "package.json"), APP);
  const plan = planInstall({ manifest, target: projectTarget(empty), selected: ["rules", "checks"], tools: ["claude-code"], homeDir: HOME });
  assert.match(plan.notes.join("\n"), /checks\.conf has no commands[\s\S]*test: npm run test/);
  assert.equal(plan.actions.find((a) => a.path === ".agent-kit/checks.conf")!.kind, "SKIP");
});

test("Update offers a tool the project started using since", async () => {
  const dir = makeFixture("empty");
  install(dir, ["rules", "instructions"]);
  mkdirSync(path.join(dir, ".cursor"));
  const { printed } = await setup(["1", "y"], dir);
  assert.match(printed, /Also install for Cursor/);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.tools, ["claude-code", "cursor"]);
});

test("a package under a root install gets only its own project section", async () => {
  const { dir, web } = monorepo();
  const { code, printed } = await setup([""], web);
  assert.equal(code, 0, printed);
  assert.match(printed, /already installed for the whole repository/);
  assert.match(printed, /\[gate apps\/web\]\n *test: npm run test/);
  assert.deepEqual(Object.keys(snapshotTree(web)).sort(), ["AGENTS.md", "CLAUDE.md", "package.json"]);
  assert.match(read(web, "AGENTS.md"), /^## Project Overview\n- Tech stack: JavaScript\/Node\.js\n\n## Commands\n- test: `npm run test`\n$/);
  assert.equal(read(web, "CLAUDE.md"), "@AGENTS.md\n");
  assert.ok(existsSync(path.join(dir, ".agent-kit/install.json")));
});

test("a package's own files are added to, never replaced, and a second run changes nothing", async () => {
  const { web } = monorepo();
  writeFileSync(path.join(web, "AGENTS.md"), "# Web\n");
  writeFileSync(path.join(web, "CLAUDE.md"), "# Mine\n");
  await setup([""], web);
  assert.match(read(web, "AGENTS.md"), /^# Web\n\n## Project Overview\n/);
  assert.equal(read(web, "CLAUDE.md"), "# Mine\n\n@AGENTS.md\n");
  const before = snapshotTree(web);
  assert.match((await setup([""], web)).printed, /Nothing to change/);
  assert.deepEqual(snapshotTree(web), before);
});

test("a package can still have its own full install", async () => {
  const { web } = monorepo();
  await setup(["2", ""], web);
  assert.ok(readRecord(projectTarget(web), manifest));
});

test("a parent install outside this git repository doesn't count", () => {
  const { web } = monorepo();
  assert.ok(findParentInstall(manifest, projectTarget(web)));
  spawnSync("git", ["init", "-q"], { cwd: web });
  assert.equal(findParentInstall(manifest, projectTarget(web)), null);
});

test("security: a package's symlinked instruction file stops the plan before anything is written", { skip: process.platform === "win32" }, () => {
  const { web } = monorepo();
  const outside = path.join(tempDir(), "secret.md");
  writeFileSync(outside, "secret\n");
  symlinkSync(outside, path.join(web, "AGENTS.md"));
  const parent = findParentInstall(manifest, projectTarget(web))!;
  const plan = planPackage(projectTarget(web), parent);
  assert.match(plan.blockers.join(), /symlink/);
  assert.throws(() => applyPlan({ manifest, plan }));
  assert.equal(existsSync(path.join(web, "CLAUDE.md")), false);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { knownJsonAdditions } from "../src/core/layout.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { hasNode } from "../src/core/node.js";
import { planInstall } from "../src/core/plan.js";
import { readRecord } from "../src/core/record.js";
import { resolveSelection } from "../src/core/resolve.js";
import { projectTarget } from "../src/core/target.js";
import { planUninstall } from "../src/core/uninstall.js";
import type { ToolId } from "../src/tools/profiles.js";
import { makeFixture, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const isPosix = process.platform !== "win32";
const HOOKS = ["format-hook", "stop-gate", "sense-hook"];
const RUNNER = ".agent-kit/run.sh";

function install(dir: string, nodeAvailable: boolean, components = HOOKS, tools: ToolId[] = ["claude-code", "cursor", "codex"]) {
  const plan = planInstall({ manifest, target: projectTarget(dir), selected: resolveSelection(manifest, components).selected, tools, homeDir: tempDir("kit-home-"), nodeAvailable });
  assert.deepEqual(plan.blockers, []);
  return applyPlan({ manifest, plan });
}

const text = (dir: string, file: string) => readFileSync(path.join(dir, file), "utf8");
const commands = (dir: string) =>
  [".claude/settings.json", ".cursor/hooks.json", ".codex/hooks.json"].flatMap((file) => [...text(dir, file).matchAll(/"command": "((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string)).filter((c) => c.includes(".agent-kit"));

test("without Node every hook entry goes through run.sh; with Node nothing changes", () => {
  const without = makeFixture("empty");
  install(without, false);
  assert.ok(existsSync(path.join(without, RUNNER)));
  assert.ok(commands(without).length >= 5);
  for (const command of commands(without)) assert.match(command, /^sh "?[^"]*\.agent-kit\/run\.sh"? (format|sense|stop-gate)\.mjs --from \w+( --format)?$/);
  assert.ok(commands(without).includes('sh "$CLAUDE_PROJECT_DIR/.agent-kit/run.sh" stop-gate.mjs --from claude'));

  const withNode = makeFixture("empty");
  install(withNode, true);
  assert.ok(!existsSync(path.join(withNode, RUNNER)));
  for (const command of commands(withNode)) assert.match(command, /^node /);
});

test("moving to run.sh replaces the old entries, stays when a teammate with Node updates, and uninstalls cleanly", () => {
  const dir = makeFixture("empty");
  install(dir, true);
  const before = commands(dir).length;
  install(dir, false);
  assert.equal(commands(dir).length, before, "no entry twice");
  assert.ok(commands(dir).every((c) => c.startsWith("sh ")));
  const target = projectTarget(dir);
  const again = planInstall({ manifest, target, selected: readRecord(target, manifest)!.components, tools: ["claude-code", "cursor", "codex"], homeDir: tempDir("kit-home-"), nodeAvailable: true });
  assert.deepEqual(again.actions.filter((a) => a.kind !== "SKIP").map((a) => `${a.kind} ${a.path}`), []);
  applyPlan({ manifest, plan: planUninstall(manifest, target) });
  assert.ok(!existsSync(path.join(dir, RUNNER)));
  assert.ok(!existsSync(path.join(dir, ".claude/settings.json")));
});

test("security: an install record may only claim run.sh entries the kit writes", () => {
  const known = JSON.stringify(knownJsonAdditions(projectTarget(makeFixture("empty"))));
  assert.match(known, /run\.sh\\\\\\" stop-gate\.mjs --from claude|run\.sh\\" stop-gate\.mjs --from claude/);
  const dir = makeFixture("empty");
  install(dir, false);
  const file = path.join(dir, ".agent-kit/install.json");
  writeFileSync(file, readFileSync(file, "utf8").replaceAll("stop-gate.mjs --from claude", "../../evil.mjs --from claude"));
  assert.throws(() => readRecord(projectTarget(dir), manifest), /can't be trusted/);
});

test("hasNode: always under Node; the standalone program looks on the PATH", { skip: !isPosix }, () => {
  const bin = tempDir("kit-bin-");
  assert.equal(hasNode(false, { PATH: "" }), true);
  assert.equal(hasNode(true, { PATH: bin }), false);
  assert.equal(hasNode(true, {}), false);
  writeFileSync(path.join(bin, "node"), "#!/bin/sh\n");
  assert.equal(hasNode(true, { PATH: bin }), false, "not executable");
  chmodSync(path.join(bin, "node"), 0o755);
  assert.equal(hasNode(true, { PATH: `:${bin}` }), true);
});

/** A project with run.sh and one script, and a PATH without Node. */
function runnerProject() {
  const dir = tempDir("kit run ");
  mkdirSync(path.join(dir, ".agent-kit"));
  copyFileSync(path.join(KIT_ROOT, "hooks/run.sh"), path.join(dir, RUNNER));
  writeFileSync(path.join(dir, ".agent-kit/hello.mjs"), "import { readFileSync } from 'node:fs'; console.log('node', process.argv.slice(2).join(','), readFileSync(0, 'utf8'));\n");
  const bin = tempDir("kit-bin-");
  for (const tool of ["dirname", "basename"]) writeFileSync(path.join(bin, tool), `#!/bin/sh\nexec /usr/bin/${tool} "$@"\n`, { mode: 0o755 });
  const run = (env: NodeJS.ProcessEnv) => spawnSync("/bin/sh", [path.join(dir, RUNNER), "hello.mjs", "--from", "claude"], { input: "{}", encoding: "utf8", env: { PATH: bin, HOME: dir, ...env } });
  return { dir, run };
}

test("run.sh uses Node when it's there, passing arguments and stdin", { skip: !isPosix }, () => {
  const result = runnerProject().run({ PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin` });
  assert.equal(result.stdout.trim(), "node --from,claude {}");
  assert.equal(result.status, 0);
});

test("run.sh falls back to the DayOneKit program, told not to load the project's own settings; with neither it says so and exits 0", { skip: !isPosix }, () => {
  const { dir, run } = runnerProject();
  const nothing = run({});
  assert.equal(nothing.status, 0);
  assert.equal(nothing.stdout, "");
  assert.match(nothing.stderr, /hello\.mjs didn't run, because this computer has neither Node\.js nor the DayOneKit program/);

  mkdirSync(path.join(dir, ".dayonekit/bin"), { recursive: true });
  writeFileSync(path.join(dir, ".dayonekit/bin/dayonekit"), '#!/bin/sh\necho "bun=$BUN_BE_BUN args=$*"\n', { mode: 0o755 });
  assert.equal(run({}).stdout.trim(), `bun=1 args=--config=/dev/null --no-env-file --tsconfig-override=/dev/null ${dir}/.agent-kit/hello.mjs --from claude`);

  const elsewhere = tempDir("kit elsewhere ");
  mkdirSync(path.join(elsewhere, "bin"));
  writeFileSync(path.join(elsewhere, "bin/dayonekit"), "#!/bin/sh\necho custom\n", { mode: 0o755 });
  assert.equal(run({ DAYONEKIT_HOME: elsewhere }).stdout.trim(), "custom");
});

test("with neither Node nor the program, Claude Code tells the user that the stop-gate didn't check the work", { skip: !isPosix }, () => {
  const { dir } = runnerProject();
  const bin = tempDir("kit-bin-");
  for (const tool of ["dirname", "basename"]) writeFileSync(path.join(bin, tool), `#!/bin/sh\nexec /usr/bin/${tool} "$@"\n`, { mode: 0o755 });
  const run = (args: string[], env: NodeJS.ProcessEnv = {}) => spawnSync("/bin/sh", [path.join(dir, RUNNER), ...args], { input: "{}", encoding: "utf8", env: { PATH: bin, HOME: dir, ...env } });
  const stop = run(["stop-gate.mjs", "--from", "claude"]);
  assert.equal(stop.status, 0);
  assert.match(JSON.parse(stop.stdout).systemMessage, /NOT verified/);
  assert.equal(run(["stop-gate.mjs", "--from", "codex"]).stdout, "", "a tool whose docs show no such field gets none");
  assert.equal(run(["stop-gate.mjs", "--from", "claude"], { CURSOR_VERSION: "2" }).stdout, "", "Cursor's own entry speaks there");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { applyPlan } from "../src/core/apply.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { presetSelection, resolveSelection } from "../src/core/resolve.js";
import { globalTarget, projectTarget } from "../src/core/target.js";
import { planUninstall } from "../src/core/uninstall.js";
import type { ToolId } from "../src/tools/profiles.js";
import { makeFixture, snapshotTree, tempDir } from "./fixtures.js";

const SCRIPT = path.join(KIT_ROOT, "hooks", "notify.mjs");
const manifest = loadManifest();
const isPosix = process.platform !== "win32";
type Command = [string, string[]];
const { commandsFor, statusOf } = (await import(pathToFileURL(SCRIPT).href)) as {
  commandsFor: (system: string, status: string, title: string, text: string) => Command[][];
  statusOf: (payload: unknown) => { status: string; text: string } | null;
};

/** Runs the hook with stand-ins for every notification program, and returns what they were called with. */
function notify(payload: unknown, env: Record<string, string> = {}, script = SCRIPT, silent = false): string {
  const bin = tempDir("kit-bin-");
  const log = path.join(bin, "log");
  for (const name of ["osascript", "afplay", "notify-send", "canberra-gtk-play", "paplay"]) {
    writeFileSync(path.join(bin, name), `#!/bin/sh\nfor a in ${name} "$@"; do printf '<%s>' "$a"; done >> "${log}"\necho >> "${log}"\n`);
    chmodSync(path.join(bin, name), 0o755);
  }
  const clean = { CI: "", CURSOR_VERSION: "", DEVIN_PROJECT_DIR: "", DAYONEKIT_NOTIFY: "", WSL_DISTRO_NAME: "", TERM_PROGRAM: "", KITTY_WINDOW_ID: "", HOME: tempDir("kit-home-") };
  const result = spawnSync(process.execPath, [script, "--from", "claude"], { input: typeof payload === "string" ? payload : JSON.stringify(payload), env: { ...process.env, ...clean, PATH: `${bin}:${process.env.PATH}`, ...env }, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "", "output could be read by the tool as an answer");
  // The programs run after the hook has exited, so the agent never waits for them.
  for (let i = 0; i < (silent ? 6 : 20) && !(existsSync(log) && readFileSync(log, "utf8").split("\n").length > 2); i++) spawnSync("sleep", ["0.05"]);
  return existsSync(log) ? readFileSync(log, "utf8") : "";
}
const event = (notification_type: string, extra = {}) => ({ hook_event_name: "Notification", notification_type, cwd: "/work/my-shop", message: "Claude wants to run: cat secret-plan.txt", ...extra });

test("notify: needs you, finished and stopped each get their own status; anything else gets none", () => {
  const status = (payload: unknown) => statusOf(payload)?.status;
  for (const type of ["permission_prompt", "elicitation_dialog", "elicitation_url_dialog", "agent_needs_input", "quota_auto_resume_stale"]) assert.equal(status(event(type)), "waiting", type);
  for (const type of ["idle_prompt", "agent_completed"]) assert.equal(status(event(type)), "finished", type);
  assert.equal(status(event("quota_auto_resume_disabled")), "stopped");
  assert.match(statusOf({ hook_event_name: "StopFailure", error: "rate_limit" })!.text, /usage limit/);
  assert.match(statusOf({ hook_event_name: "StopFailure", error: "server_error" })!.text, /error/);
  for (const payload of [event("auth_success"), event("toString"), event("shell_completed"), { hook_event_name: "Stop" }, {}, null]) assert.equal(statusOf(payload), null, JSON.stringify(payload));
});

test("notify: shows the status and the folder's name, never what the agent said or ran", { skip: !isPosix }, () => {
  const log = notify(event("permission_prompt"));
  assert.match(log, /Claude Code: my-shop/);
  assert.match(log, /Waiting for your answer/);
  assert.doesNotMatch(log, /secret-plan/);
});

test("notify: silent when switched off, in CI, and for tools that run Claude's hooks as well", { skip: !isPosix }, () => {
  for (const env of [{ DAYONEKIT_NOTIFY: "off" }, { CI: "true" }, { CURSOR_VERSION: "3.0" }, { DEVIN_PROJECT_DIR: "/x" }] as Record<string, string>[]) assert.equal(notify(event("idle_prompt"), env, SCRIPT, true), "", JSON.stringify(env));
  for (const payload of ["not json", "", "null", "[]"]) assert.equal(notify(payload, {}, SCRIPT, true), "");
});

test("notify: only the sound where the terminal already shows Claude Code's own banner", { skip: process.platform !== "darwin" }, () => {
  const log = notify(event("idle_prompt"), { TERM_PROGRAM: "ghostty" });
  assert.match(log, /<afplay>/);
  assert.doesNotMatch(log, /osascript/);
});

test("notify: a project's hook leaves it to the personal one, so there's one notification", { skip: !isPosix }, () => {
  const home = tempDir("kit-home-");
  mkdirSync(path.join(home, ".claude/.dayonekit"), { recursive: true });
  const personal = path.join(home, ".claude/.dayonekit/notify.mjs");
  copyFileSync(SCRIPT, personal);
  assert.equal(notify(event("idle_prompt"), { HOME: home }, SCRIPT, true), "");
  assert.notEqual(notify(event("idle_prompt"), { HOME: home }, personal), "");
});

test("notify: a folder name can't run code on any system", () => {
  const evil = `x"; $(touch EVIL) \`touch EVIL\` '); ’); Start-Process calc #\n`;
  for (const system of ["darwin", "linux", "win32"]) {
    for (const [program, args] of commandsFor(system, "waiting", evil, "Waiting.").flat()) {
      const text = program === "powershell.exe" ? Buffer.from(args.at(-1)!, "base64").toString("utf16le") : args.filter((a) => a.startsWith("x")).join();
      assert.doesNotMatch(text, /touch EVIL\)|`|Start-Process calc #|’|\$\(/, `${system}: ${text}`);
    }
  }
});

test("notify: the real Windows notification runs without an error", { skip: isPosix }, () => {
  for (const [program, args] of commandsFor("win32", "finished", "Claude Code: my-shop", "Finished.").flat()) {
    const result = spawnSync(program, args, { encoding: "utf8", timeout: 60_000 });
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /Exception|error/i);
  }
});

function install(target: ReturnType<typeof projectTarget>, tools: ToolId[]) {
  const plan = planInstall({ manifest, target, selected: resolveSelection(manifest, ["notify"]).selected, tools, homeDir: tempDir("kit-home-") });
  assert.deepEqual(plan.blockers, []);
  applyPlan({ manifest, plan });
  return plan;
}
const json = (dir: string, file: string) => JSON.parse(readFileSync(path.join(dir, file), "utf8"));

test("notify installs for Claude Code and Copilot CLI, and names the other tools' own setting", () => {
  const dir = makeFixture("empty");
  const plan = install(projectTarget(dir), ["claude-code", "copilot", "codex", "cursor", "zed"]);
  const { hooks } = json(dir, ".claude/settings.json");
  assert.match(hooks.Notification[0].matcher, /permission_prompt.*idle_prompt/);
  assert.equal(hooks.Notification[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.dayonekit/notify.mjs" --from claude');
  assert.equal(hooks.StopFailure.length, 1);
  assert.equal(json(dir, ".github/hooks/dayonekit.json").hooks.notification[0].matcher, "permission_prompt|elicitation_dialog");
  for (const name of ["OpenAI Codex", "Cursor", "Zed"]) assert.ok(plan.notes.some((n) => n.startsWith(name) && /notification/i.test(n)), `${name}: ${plan.notes.join("\n")}`);
});

test("notify: uninstall restores the project byte for byte", () => {
  const dir = makeFixture("existing-settings");
  const before = snapshotTree(dir, [".dayonekit"]);
  install(projectTarget(dir), ["claude-code", "copilot"]);
  applyPlan({ manifest, plan: planUninstall(manifest, projectTarget(dir)) });
  assert.deepEqual(snapshotTree(dir, [".dayonekit"]), before);
});

test("notify also installs for one person, in ~/.claude", () => {
  const home = tempDir("kit-global-");
  install(globalTarget(home), ["claude-code"]);
  const file = [path.join(home, "settings.json"), path.join(home, ".claude/settings.json")].find((f) => existsSync(f))!;
  assert.match(readFileSync(file, "utf8"), /\$HOME\/\.claude\/\.dayonekit\/notify\.mjs/);
});

test("notify is a personal choice: in Full, never in the default install", () => {
  assert.ok(presetSelection(manifest, "full").includes("notify"));
  for (const preset of ["recommended", "minimal", "everything"]) assert.ok(!presetSelection(manifest, preset).includes("notify"), preset);
});

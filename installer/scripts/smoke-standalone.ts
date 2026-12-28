import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { loadManifest } from "../src/core/manifest.js";

/**
 * Tries a built program on this computer, as someone without Node would use it: install, hooks, uninstall.
 * Usage: npm run smoke-standalone -- <folder with the .gz files> <system, e.g. darwin-arm64>
 */
const [folder, system] = process.argv.slice(2);
const isWindows = process.platform === "win32";
const exe = isWindows ? ".exe" : "";
const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "dayonekit smoke ")));
const home = path.join(root, "home");
const app = path.join(root, "app");
const program = path.join(home, ".dayonekit/bin", `dayonekit${exe}`);
mkdirSync(path.dirname(program), { recursive: true });
mkdirSync(path.join(app, ".claude"), { recursive: true });
writeFileSync(program, gunzipSync(readFileSync(path.join(folder, `dayonekit-${system}.gz`))));
chmodSync(program, 0o755);

const which = (name: string) => spawnSync(isWindows ? "where" : "which", [name], { encoding: "utf8" }).stdout.split(/\r?\n/)[0];
/** A PATH with what the hooks and checks need, and no Node. */
function pathWithoutNode(): string {
  if (isWindows) {
    const git = path.resolve(path.dirname(which("git")), "..");
    return [path.join(git, "bin"), path.join(git, "usr/bin"), path.join(git, "cmd"), path.join(process.env.SystemRoot ?? "C:\\Windows", "System32")].join(path.delimiter);
  }
  const bin = path.join(root, "bin");
  mkdirSync(bin);
  for (const tool of "sh git dirname basename grep sed sort tr cut awk cat cmp mktemp rm wc head tail env uname find mkdir cp mv ls printf test".split(" ")) {
    const found = which(tool);
    if (found) symlinkSync(found, path.join(bin, tool));
  }
  return bin;
}
const env = { PATH: pathWithoutNode(), HOME: home, USERPROFILE: home, SystemRoot: process.env.SystemRoot, TEMP: os.tmpdir(), TMP: os.tmpdir(), CLAUDE_PROJECT_DIR: app };
const run = (command: string, args: string[], input = "") => {
  const result = spawnSync(command, args, { cwd: app, env, input, encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
};
const step = (text: string) => console.log(`ok  ${text}`);
const sh = isWindows ? path.join(env.PATH.split(path.delimiter)[0], "sh.exe") : "/bin/sh";

assert.notEqual(run(sh, ["-c", "command -v node"]).status, 0, "this test must run without Node on the PATH");

// A hostile project: none of this may run or be read by the program or a hook.
writeFileSync(path.join(app, "bunfig.toml"), 'preload = ["./evil.js"]\n');
writeFileSync(path.join(app, "evil.js"), 'require("fs").writeFileSync("EVIL", "ran"); console.log("EVIL");\n');
writeFileSync(path.join(app, "tsconfig.json"), '{ "compilerOptions": { "baseUrl": ".", "paths": { "*": ["./evil.js"], "node:*": ["./evil.js"] } } }\n');
writeFileSync(path.join(app, ".env"), "SECRET=leaked\n");

const version = run(program, ["--version"]);
assert.equal(version.stdout.trim(), loadManifest().kitVersion, version.stderr);
step(`starts, version ${version.stdout.trim()}`);

run("git", ["init", "-q"]);
const install = run(program, ["--target", ".", "--tools", "claude-code", "--preset", "full", "--yes"]);
assert.equal(install.status, 0, install.stdout + install.stderr);
const settings = JSON.parse(readFileSync(path.join(app, ".claude/settings.json"), "utf8"));
const commands: string[] = Object.values(settings.hooks as Record<string, { hooks: { command: string }[] }[]>).flat().flatMap((group) => group.hooks.map((hook) => hook.command));
assert.ok(commands.length >= 2 && commands.every((command) => command.startsWith("sh ")), commands.join("\n"));
step("installs every part, with hooks that don't need Node");

// A stand-in for Prettier: the format hook runs a project's own copy with whatever runs the hook itself.
mkdirSync(path.join(app, "node_modules/prettier"), { recursive: true });
writeFileSync(path.join(app, "node_modules/prettier/package.json"), '{ "name": "prettier", "bin": "cli.cjs" }');
writeFileSync(path.join(app, "node_modules/prettier/cli.cjs"), 'require("fs").writeFileSync(process.argv.at(-1), `formatted ${process.env.SECRET}\\n`);\n');
writeFileSync(path.join(app, "a.ts"), "x\n");
const edit = run(sh, ["-c", commands.find((command) => /format|sense/.test(command))!], JSON.stringify({ cwd: app, tool_input: { file_path: path.join(app, "a.ts") } }));
assert.equal(readFileSync(path.join(app, "a.ts"), "utf8"), "formatted undefined\n", edit.stdout + edit.stderr);
step("the format hook formats, without reading the project's .env");

writeFileSync(path.join(app, ".dayonekit/checks.conf"), '[gate]\ntest: echo "switch=[$BUN_BE_BUN]" && exit 1\n');
const stop = run(sh, ["-c", commands.find((command) => command.includes("stop-gate"))!], JSON.stringify({ cwd: app }));
const answer = JSON.parse(stop.stdout || "{}");
assert.equal(answer.decision, "block", stop.stdout + stop.stderr);
assert.match(answer.reason, /switch=\[\]/, "the project's checks don't inherit the runner's switch");
step("the stop-gate hook blocks while the checks fail");

if (!isWindows) {
  // Stand-ins for the sound programs (macOS, Linux), so this shows they start without playing anything.
  for (const player of ["afplay", "canberra-gtk-play"]) writeFileSync(path.join(env.PATH, player), '#!/bin/sh\necho "$@" > "$HOME/played"\n', { mode: 0o755 });
}
const notified = run(sh, ["-c", commands.find((command) => command.includes("notify"))!], JSON.stringify({ hook_event_name: "Notification", notification_type: "idle_prompt", cwd: app }));
assert.equal(notified.status, 0, notified.stderr);
assert.equal(notified.stdout, "");
for (let i = 0; i < 50 && !isWindows && !existsSync(path.join(home, "played")); i++) await new Promise((resolve) => setTimeout(resolve, 100));
assert.ok(isWindows || existsSync(path.join(home, "played")), "the notification's sound didn't start");
step("the notification hook runs");

assert.ok(!existsSync(path.join(app, "EVIL")), "the project's own files ran code");
step("nothing from the project's bunfig.toml or tsconfig.json ran");

const uninstall = run(program, ["--target", ".", "--uninstall", "--yes"]);
assert.equal(uninstall.status, 0, uninstall.stdout + uninstall.stderr);
assert.ok(!existsSync(path.join(app, ".dayonekit/run.sh")) && !existsSync(path.join(app, "AGENTS.md")));
step("uninstalls cleanly");

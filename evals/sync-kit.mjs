#!/usr/bin/env node
// Builds the with-kit arm: installs the kit for Claude Code into a temp project with the real installer
// (installer/dist), then turns what it wrote into this folder's plugin parts:
//   .claude/skills, .claude/agents -> skills/, agents/
//   .claude/settings.json hooks    -> hooks/hooks.json (plus the SessionStart hook in kit-session.mjs)
//   every other installed file     -> payload/, copied into each run's workspace by kit-session.mjs
// Usage: node evals/sync-kit.mjs [--preset <name>]   (default: recommended, what a quick setup installs)
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const installer = path.join(here, "..", "installer", "dist", "index.js");
const presetFlag = process.argv.indexOf("--preset");
const preset = presetFlag === -1 ? "recommended" : process.argv[presetFlag + 1];

const project = mkdtempSync(path.join(tmpdir(), "agent-kit-eval-"));
writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "fixture", private: true, scripts: { test: "node --test" } }));
const install = spawnSync(process.execPath, [installer, "--target", project, "--tools", "claude-code", "--preset", preset, "--yes"], {
  encoding: "utf8",
});
if (install.status !== 0) {
  process.stderr.write(install.stdout + install.stderr);
  process.exit(1);
}

for (const generated of ["skills", "agents", "hooks", "payload"]) rmSync(path.join(here, generated), { recursive: true, force: true });

const claudeDir = path.join(project, ".claude");
for (const part of ["skills", "agents"]) {
  if (existsSync(path.join(claudeDir, part))) cpSync(path.join(claudeDir, part), path.join(here, part), { recursive: true });
}

const settingsFile = path.join(claudeDir, "settings.json");
const { hooks = {}, ...otherSettings } = existsSync(settingsFile) ? JSON.parse(readFileSync(settingsFile, "utf8")) : {};
hooks.SessionStart = [...(hooks.SessionStart ?? []), { hooks: [{ type: "command", command: 'node "${CLAUDE_PLUGIN_ROOT}/kit-session.mjs"' }] }];
mkdirSync(path.join(here, "hooks"));
writeFileSync(path.join(here, "hooks", "hooks.json"), `${JSON.stringify({ hooks }, null, 2)}\n`);

const payload = path.join(here, "payload");
for (const name of readdirSync(project)) {
  if (name === ".claude" || name === "package.json") continue;
  cpSync(path.join(project, name), path.join(payload, name), { recursive: true });
}
const agentsMd = readFileSync(path.join(project, "AGENTS.md"), "utf8");
const block = agentsMd.match(/<!-- agent-engineering-kit:start -->[\s\S]*<!-- agent-engineering-kit:end -->\n?/);
if (!block) throw new Error("AGENTS.md has no kit block");
writeFileSync(path.join(payload, "AGENTS.md"), block[0]);
if (block[0].length > 9_000) console.warn(`Warning: the AGENTS.md block is ${block[0].length} characters; hook context is capped at 10,000.`);

rmSync(project, { recursive: true, force: true });
console.log(`Synced the "${preset}" preset into ${path.relative(process.cwd(), here) || "."}/ (skills, agents, hooks, payload).`);
for (const key of Object.keys(otherSettings)) {
  console.log(`Not in the with-kit arm: settings.json "${key}" (a plugin can't set it).`);
}

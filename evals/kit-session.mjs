#!/usr/bin/env node
// SessionStart hook for the with-kit arm. Copies the installed project files (.agent-kit/, AGENTS.md, CLAUDE.md,
// REVIEW.md) into the run's workspace, as if the kit had been installed and committed there, and adds the AGENTS.md
// rules block to Claude's context, which is what CLAUDE.md's `@AGENTS.md` import does in a real project.
import { appendFileSync, cpSync, existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const payload = path.join(process.env.CLAUDE_PLUGIN_ROOT, "payload");
const project = process.env.CLAUDE_PROJECT_DIR || process.cwd();

cpSync(payload, project, { recursive: true, force: false });

const gitInfo = path.join(project, ".git", "info");
if (existsSync(gitInfo)) {
  const lines = readdirSync(payload).map((name) => `/${name}`);
  appendFileSync(path.join(gitInfo, "exclude"), `${lines.join("\n")}\n`);
}

const agentsMd = readFileSync(path.join(payload, "AGENTS.md"), "utf8");
process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: `Contents of ${path.join(project, "AGENTS.md")} (project instructions, imported by CLAUDE.md):\n\n${agentsMd}`,
    },
  }),
);

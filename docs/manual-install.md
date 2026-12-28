# Installing by hand

**Prefer the installer** (`npx dayonekit`). It does all of this for you, in each tool's own format, safely and reversibly. Without Node.js, use `curl -fsSL https://dayonekit.vishalg.in/install.sh | bash`, or `irm https://dayonekit.vishalg.in/install.ps1 | iex` in PowerShell. Use this page only if you can't run either.

> Files you copy by hand aren't recorded, so the installer can't update or uninstall them later. Put the `AGENTS.md` block between the markers shown below, so a later installer run replaces it instead of adding a second copy.

## 1. The core (every tool)

| From `kit/` | To your project |
|---|---|
| `rules/RULES.md` | `.dayonekit/RULES.md` |
| `templates/plan-template.md` | `.dayonekit/plan-template.md` |
| `agents/*.md` | `.dayonekit/agents/` (the agents' instructions; tools without sub-agents follow these) |
| `skills/*/` | `.agents/skills/` (read by most tools; see the table below) |

Then add the contents of `kit/instructions/agents-block.md` to the end of `AGENTS.md` (create it if needed), wrapped in markers:

```md
<!-- dayonekit:start -->
…contents of kit/instructions/agents-block.md…
<!-- dayonekit:end -->
```

If a file already exists with different content, compare the two before deciding which to keep. That's enough for any tool that reads `AGENTS.md` and `.agents/skills/`.

## 2. Per tool

| Tool | Also do this |
|---|---|
| Claude Code | Add a marked block containing `@AGENTS.md` to `CLAUDE.md` (same markers as above). Copy `skills/*/` to `.claude/skills/` and `agents/*.md` to `.claude/agents/` (Claude Code doesn't read `.agents/skills/`). In each agent, replace `access: read-only` with `tools: Read, Grep, Glob, Bash`, and remove `access: edit`. |
| Gemini CLI | In `.gemini/settings.json`, set `"context": { "fileName": ["GEMINI.md", "AGENTS.md"] }` (keep any names already there). |
| Kiro | Copy `skills/*/` to `.kiro/skills/`. |
| Aider | Add `read: AGENTS.md` to `.aider.conf.yml`. |
| Others | Nothing more for rules and skills. Sub-agent folders and formats differ per tool; [supported-tools.md](supported-tools.md) lists each one, or let the installer write them. |

## 3. Safety (optional)

- **Secret guard.** For Claude Code, add `"Read(./.env)"`, `"Read(./.env.*)"` and `"Read(./secrets/**)"` to `permissions.deny` in `.claude/settings.json`. For tools with an ignore file (`.cursorignore`, `.geminiignore`, `.codeiumignore`, `.aiignore`, `.augmentignore`, `.aiderignore`, `.kiroignore`), add `.env`, `.env.*` and `secrets/`, one per line. Kiro also needs `.kiroignore` added to its `kiroAgent.agentIgnoreFiles` setting. Check JSON files are still valid.
- **Format on edit.** Copy `hooks/format.mjs` to `.dayonekit/format.mjs`. It needs Node.js, or `hooks/run.sh` and the DayOneKit program (see [how-it-works.md](how-it-works.md#without-nodejs)).
- **Pre-commit checks.** Copy `checks/check.sh` to `.dayonekit/check.sh`, list your commands in `.dayonekit/checks.conf` as `name: command` lines (under `[fast]` for lint and type-check, `[gate]` for tests and build), and add `sh "$(git rev-parse --show-toplevel)/.dayonekit/check.sh" --staged` to `.git/hooks/pre-commit`.
- **Anti-cheat checks.** Copy `checks/anti-cheat.sh` to `.dayonekit/anti-cheat.sh`; `check.sh` runs it when it's there.
- **Notifications hook.** Copy `hooks/notify.mjs` to `.dayonekit/`, then add a `Notification` and a `StopFailure` hook to `.claude/settings.json` that call `node "$CLAUDE_PROJECT_DIR/.dayonekit/notify.mjs" --from claude`.
- **Stop-gate and continuous checks hooks.** Copy `hooks/stop-gate.mjs` and `hooks/sense.mjs` to `.dayonekit/`, then add each tool's hook entry as [how-it-works.md](how-it-works.md) and [supported-tools.md](supported-tools.md) describe (they call `node .dayonekit/stop-gate.mjs --from <tool>` and `node .dayonekit/sense.mjs --from <tool>`). Easier: let the installer write them.

## 4. Finish

1. Install Matt Pocock's skills: `/plugin install mattpocock-skills@claude-plugins-official` in Claude Code, or `npx skills@latest add mattpocock/skills` for other tools (not both). Then run `/setup-matt-pocock-skills` once in the repo.
2. Fill in the project section of `AGENTS.md` (above the kit's block) using Appendix A of the rulebook, or ask the agent: *"Use the setup-project skill."* It shows you its suggestions before it saves anything.
3. Restart your tools and check the skills appear.
4. Commit `AGENTS.md`, `.dayonekit/`, the tool folders and `GLOSSARY.md` so your team shares them.

## All projects (global, Claude Code only)

Put the files in `~/.claude/` instead: `agents/`, `skills/`, `.dayonekit/` (`RULES.md`, `plan-template.md`, `agents/`), and the block from step 1 in `~/.claude/CLAUDE.md` (no `AGENTS.md` globally). Then, in the block, the skills and the agents, change the paths of those three so they point into `~/.claude`: `` `.dayonekit/RULES.md `` → `` `~/.claude/.dayonekit/RULES.md ``, and the same for `plan-template.md` and `agents/`. Leave `.dayonekit/plans/` and `.dayonekit/check.sh` as they are: those belong to each project.

Project files win over global ones when names clash.

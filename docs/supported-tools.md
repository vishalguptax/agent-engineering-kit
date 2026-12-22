# Supported tools

<!-- Generated from installer/src/tools/profiles.ts by `npm run docs` in installer/. Don't edit by hand. -->

Pick your tools in the installer (or pass `--tools a,b,c`; `--list-tools` prints this list). The kit is written once and installed in each tool's own format. Shared files such as `AGENTS.md` and `.agents/skills/` are written once for every tool that reads them.

- **✓** the installer writes it.
- **as reference** the tool has no file-based sub-agents, so the skills tell it to read `.agent-kit/agents/<name>.md` and do that review itself.
- **note** it can't be set safely from the project, so the preview tells you exactly what to do.
- **—** the tool doesn't support it. The optional pre-commit checks still apply, whichever tool made the change.
- In the post-edit feedback, blocking stop and question UI columns, each mark links to the tool's doc page that shows it.

Only behaviour the tools' own docs describe is used. Global installs (`--global`) are Claude Code only.

| Tool | id | Rules | Skills | Agents | Format on edit | Secret guard | Post-edit feedback | Blocking stop | Question UI |
|---|---|---|---|---|---|---|---|---|---|
| Claude Code | `claude-code` | ✓ | ✓ | ✓ | ✓ | ✓ | [✓](https://code.claude.com/docs/en/hooks#posttooluse-decision-control) | [✓](https://code.claude.com/docs/en/hooks#stop-decision-control) | [✓](https://code.claude.com/docs/en/hooks#askuserquestion) |
| OpenAI Codex | `codex` | ✓ | ✓ | ✓ | note | note | [✓](https://learn.chatgpt.com/docs/hooks) | [✓](https://learn.chatgpt.com/docs/hooks) | [note](https://learn.chatgpt.com/guides/best-practices) |
| Cursor | `cursor` | ✓ | ✓ | ✓ | ✓ | ✓ | [✓](https://docs.grok.com/build/agents-window/hooks) | [✓](https://docs.grok.com/build/agents-window/hooks) | [✓](https://cursor.com/changelog/2-4) |
| GitHub Copilot | `copilot` | ✓ | ✓ | ✓ | note | note | [✓](https://docs.github.com/en/copilot/reference/hooks-reference) | [✓](https://docs.github.com/en/copilot/reference/hooks-reference) | [✓](https://code.visualstudio.com/docs/agents/reference/tools-reference) |
| Gemini CLI | `gemini` | ✓ | ✓ | ✓ | note | ✓ | [✓](https://geminicli.com/docs/hooks/reference) | [✓](https://geminicli.com/docs/hooks/reference) | [✓](https://geminicli.com/docs/tools/ask-user) |
| Google Antigravity | `antigravity` | ✓ | ✓ | ✓ | note | note | [note](https://antigravity.google/docs/hooks) | [✓](https://antigravity.google/docs/hooks/) | [✓](https://antigravity.google/docs/hooks) |
| Grok Build | `grok` | ✓ | ✓ | as reference | — | note | [—](https://docs.grok.com/build/features/hooks) | [—](https://docs.grok.com/build/features/hooks) | [—](https://docs.grok.com/build/features/hooks) |
| Windsurf / Devin Desktop | `windsurf` | ✓ | ✓ | as reference | note | ✓ | [✓](https://docs.devin.ai/cli/extensibility/hooks/overview) | [✓](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks) | [note](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks) |
| Kiro | `kiro` | ✓ | ✓ | ✓ | note | ✓ | [note](https://kiro.dev/docs/hooks/actions) | [note](https://kiro.dev/docs/hooks/types) | [—](https://kiro.dev/docs/tools) |
| opencode | `opencode` | ✓ | ✓ | ✓ | note | note | [note](https://opencode.ai/docs/build/plugins/server.md) | [—](https://opencode.ai/docs/build/plugins/server.md) | [✓](https://opencode.ai/docs/tools.md#question) |
| Kilo Code | `kilo` | ✓ | ✓ | ✓ | — | note | [note](https://kilo.ai/docs/automate/extending/plugins) | [—](https://kilo.ai/docs/automate/extending/plugins) | [✓](https://kilo.ai/docs/automate/tools) |
| JetBrains Junie | `junie` | ✓ | ✓ | ✓ | — | ✓ | [note](https://junie.jetbrains.com/docs/junie-cli-hooks.html) | [note](https://junie.jetbrains.com/docs/junie-cli-hooks.html) | [✓](https://junie.jetbrains.com/docs/junie-cli-subagents.html) |
| Augment Code | `augment` | ✓ | ✓ | ✓ | note | ✓ | [✓](https://docs.augmentcode.com/cli/hooks) | [—](https://docs.augmentcode.com/cli/hooks) | [—](https://docs.augmentcode.com/cli/permissions) |
| Cline | `cline` | ✓ | ✓ | as reference | — | note | [note](https://docs.cline.bot/sdk/plugins.md) | [—](https://docs.cline.bot/sdk/plugins.md) | [✓](https://docs.cline.bot/tools-reference/all-cline-tools.md) |
| Zed | `zed` | ✓ | ✓ | as reference | — | note | [—](https://zed.dev/docs/tasks.md) | [—](https://zed.dev/docs/tasks.md) | [—](https://zed.dev/docs/ai/tools.md) |
| Amp | `amp` | ✓ | ✓ | as reference | — | note | [note](https://ampcode.com/docs/plugin-api) | [note](https://ampcode.com/docs/plugin-api) | [note](https://ampcode.com/docs/plugin-api) |
| Warp | `warp` | ✓ | ✓ | as reference | — | note | [—](https://docs.warp.dev/agents/) | [—](https://docs.warp.dev/agents/) | [✓](https://docs.warp.dev/agents/local-agents/interacting-with-agents/agent-questions/) |
| Aider | `aider` | note | — | — | — | ✓ | [note](https://aider.chat/docs/usage/lint-test.html) | [—](https://aider.chat/docs/config/aider_conf.html) | [—](https://aider.chat/docs/config/options.html) |
| Any other agent (AGENTS.md) | `generic` | ✓ | ✓ | as reference | — | — | [—](https://agents.md/) | [—](https://agents.md/) | [—](https://agents.md/) |

## Claude Code

- **Rules:** Reads AGENTS.md through a one-line @AGENTS.md import in CLAUDE.md.
- **Skills:** Skills in .claude/skills (or a shared folder it also reads).
- **Agents:** Agents in .claude/agents (or a shared folder it also reads).
- **Format on edit:** After-edit hook in .claude/settings.json.
- **Secret guard:** Deny rules in .claude/settings.json.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .claude/settings.json. ([docs](https://code.claude.com/docs/en/hooks#posttooluse-decision-control))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .claude/settings.json. ([docs](https://code.claude.com/docs/en/hooks#stop-decision-control))
- **Question UI:** The agent can ask multiple-choice questions with AskUserQuestion. ([docs](https://code.claude.com/docs/en/hooks#askuserquestion))
- **Detected by:** `CLAUDE.md`, `.claude`
- **After installing:** run /agents and type / to check the agents and skills loaded.
- **Docs** (checked 2026-12-22): <https://code.claude.com/docs/en/memory>, <https://code.claude.com/docs/en/skills>, <https://code.claude.com/docs/en/sub-agents>, <https://code.claude.com/docs/en/hooks>

## OpenAI Codex

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .codex/agents (or a shared folder it also reads).
- **Format on edit:** Codex hooks don't report which file was edited (only the patch text), so the kit doesn't install a format hook for Codex. The optional pre-commit check covers formatting.
- **Secret guard:** Codex blocks file access through permission profiles in .codex/config.toml, which also change its whole sandbox policy. If you want it, add a profile that denies "**/.env*" yourself.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .codex/hooks.json. Codex runs project hooks only in a trusted project, after you review them with /hooks (again whenever a kit update changes them). Its hooks don't name the edited file, so the [fast] checks run on the whole project. ([docs](https://learn.chatgpt.com/docs/hooks))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .codex/hooks.json. Codex runs project hooks only in a trusted project, after you review them with /hooks (again whenever a kit update changes them). ([docs](https://learn.chatgpt.com/docs/hooks))
- **Question UI:** Codex's plan mode asks clarifying questions, but no question tool is documented; the agent asks with numbered options. ([docs](https://learn.chatgpt.com/guides/best-practices))
- **Detected by:** `.codex`
- **Docs** (checked 2026-12-22): <https://learn.chatgpt.com/docs/agent-configuration/agents-md>, <https://learn.chatgpt.com/docs/build-skills>, <https://learn.chatgpt.com/docs/agent-configuration/subagents>, <https://learn.chatgpt.com/docs/hooks>

## Cursor

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .cursor/agents (or a shared folder it also reads).
- **Format on edit:** After-edit hook in .cursor/hooks.json.
- **Secret guard:** Entries in .cursorignore.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .cursor/hooks.json. Cursor's postToolUse input doesn't document the edited file, so the [fast] checks run on the whole project. Project hooks need a trusted workspace. ([docs](https://docs.grok.com/build/agents-window/hooks))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .cursor/hooks.json. Cursor can't block a stop, so the gate sends the failures as a follow-up message instead (at most 3 in a row). ([docs](https://docs.grok.com/build/agents-window/hooks))
- **Question UI:** The agent can ask multiple-choice questions with the ask question tool. ([docs](https://cursor.com/changelog/2-4))
- **Detected by:** `.cursor`, `.cursorrules`, `.cursorignore`
- **Docs** (checked 2026-12-22): <https://docs.grok.com/build/agents-window/rules>, <https://docs.grok.com/build/agents-window/skills>, <https://docs.grok.com/build/agents-window/subagents>, <https://docs.grok.com/build/agents-window/hooks>, <https://docs.grok.com/build/agents-window/reference/ignore-file>

## GitHub Copilot

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .github/skills (or a shared folder it also reads).
- **Agents:** Agents in .github/agents (or a shared folder it also reads).
- **Format on edit:** Copilot's hook input doesn't document which file was edited, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting.
- **Secret guard:** Copilot can't be told to skip .env from inside the repo. Use content exclusion in your GitHub repository or organization settings (not supported in VS Code agent mode).
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .github/hooks/agent-kit.json. Copilot's hook input doesn't document the edited file, so the [fast] checks run on the whole project. Hooks in VS Code are a preview and need a trusted folder. ([docs](https://docs.github.com/en/copilot/reference/hooks-reference))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .github/hooks/agent-kit.json. Copilot CLI and the cloud agent document blocking a stop; VS Code doesn't yet, so there the verify skill and the pre-commit checks are the fallback. ([docs](https://docs.github.com/en/copilot/reference/hooks-reference))
- **Question UI:** The agent can ask multiple-choice questions with askQuestions (VS Code). ([docs](https://code.visualstudio.com/docs/agents/reference/tools-reference))
- **Detected by:** `.github/copilot-instructions.md`, `.github/instructions`, `.github/agents`, `.github/prompts`, `.github/skills`
- **Docs** (checked 2026-12-22): <https://code.visualstudio.com/docs/agent-customization/custom-instructions>, <https://code.visualstudio.com/docs/agent-customization/agent-skills>, <https://code.visualstudio.com/docs/agent-customization/custom-agents>, <https://docs.github.com/en/copilot/reference/customization-cheat-sheet>

## Gemini CLI

- **Rules:** Reads AGENTS.md once it's added to context.fileName in .gemini/settings.json.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .gemini/agents (or a shared folder it also reads).
- **Format on edit:** Gemini CLI's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting.
- **Secret guard:** Entries in .geminiignore.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .gemini/settings.json. Gemini CLI only loads .gemini/settings.json in a trusted folder, and warns before running a project hook for the first time. ([docs](https://geminicli.com/docs/hooks/reference))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .gemini/settings.json. Gemini CLI only loads .gemini/settings.json in a trusted folder, and warns before running a project hook for the first time. ([docs](https://geminicli.com/docs/hooks/reference))
- **Question UI:** The agent can ask multiple-choice questions with ask_user. ([docs](https://geminicli.com/docs/tools/ask-user))
- **Detected by:** `GEMINI.md`, `.gemini`
- **After installing:** on the free tier it was replaced by Antigravity CLI on 2026-06-18 (paid and API-key use continue). If you've moved, run the installer again and pick Google Antigravity.
- **Docs** (checked 2026-12-22): <https://geminicli.com/docs/cli/gemini-md>, <https://geminicli.com/docs/cli/skills>, <https://geminicli.com/docs/core/subagents>, <https://geminicli.com/docs/cli/gemini-ignore>

## Google Antigravity

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .agents/agents (or a shared folder it also reads).
- **Format on edit:** Antigravity's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting.
- **Secret guard:** Set a deny rule for read_file(.env) in Antigravity's permission settings (Settings UI, or ~/.gemini/antigravity-cli/settings.json for the CLI).
- **Post-edit feedback:** Antigravity's PostToolUse hook can't send text back to the agent, so there's no feedback after edits; the verify skill and the pre-commit checks still run the [fast] checks. ([docs](https://antigravity.google/docs/hooks))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .agents/hooks.json. Workspace hooks are blocked in Restricted Mode until you trust the project's folders, and they fail open: if the script can't run, the stop is allowed. The hook runs .agent-kit/stop-gate.mjs by a project-relative path, as Antigravity's own examples do; its docs don't say which folder hooks start in. ([docs](https://antigravity.google/docs/hooks/))
- **Question UI:** The agent can ask multiple-choice questions with ask_question. ([docs](https://antigravity.google/docs/hooks))
- **Detected by:** `.agents/rules`, `.agents/workflows`, `.agents/hooks.json`, `.agents/mcp_config.json`, `.agent`
- **Docs** (checked 2026-12-22): <https://antigravity.google/docs/rules>, <https://antigravity.google/docs/skills>, <https://antigravity.google/docs/subagents>, <https://antigravity.google/docs/permissions>

## Grok Build

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .grok/skills (or a shared folder it also reads).
- **Agents:** Grok Build's custom agent file format isn't documented yet. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Grok Build has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Add a deny rule for reading .env to [permission] rules in .grok/config.toml.
- **Post-edit feedback:** Grok Build has no hook that can send feedback to the agent after an edit; the verify skill and the pre-commit checks cover it. ([docs](https://docs.grok.com/build/features/hooks))
- **Blocking stop:** Grok Build has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://docs.grok.com/build/features/hooks))
- **Question UI:** Grok Build has no documented question tool; the agent asks with numbered options. ([docs](https://docs.grok.com/build/features/hooks))
- **Detected by:** `.grok`
- **Docs** (checked 2026-12-22): <https://docs.grok.com/build/features/project-rules>, <https://docs.grok.com/build/features/skills-plugins-marketplaces>, <https://docs.grok.com/build/features/permissions>

## Windsurf / Devin Desktop

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Cascade has no file-based sub-agents. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Devin Desktop (formerly Windsurf) now reads hooks from .devin/hooks.v1.json, and its hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it (and removes the one kit 1.2 wrote in .devin/hooks.json). The optional pre-commit check covers formatting.
- **Secret guard:** Entries in .codeiumignore. Devin Local's own file tools don't honour ignore files; to keep it out of .env, list it in .gitignore and turn off Gitignore access in its settings.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .devin/hooks.v1.json. Devin's hook input doesn't document the edited file, so the [fast] checks run on the whole project. Hooks don't run in Restricted Mode. ([docs](https://docs.devin.ai/cli/extensibility/hooks/overview))
- **Blocking stop:** A stop hook that keeps the agent working while the checks fail, in .devin/hooks.v1.json. Hooks don't run in Restricted Mode. ([docs](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks))
- **Question UI:** Devin lists an ask_user_question tool but doesn't document multiple-choice options. ([docs](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks))
- **Detected by:** `.windsurf`, `.devin`, `.windsurfrules`, `.codeiumignore`
- **Docs** (checked 2026-12-22): <https://docs.devin.ai/desktop/devin-local/customizations>, <https://docs.devin.ai/cli/extensibility/hooks/overview>, <https://docs.devin.ai/desktop/context-awareness/devin-ignore>

## Kiro

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .kiro/skills (or a shared folder it also reads).
- **Agents:** Agents in .kiro/agents (or a shared folder it also reads).
- **Format on edit:** Kiro's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting.
- **Secret guard:** Entries in .kiroignore. Kiro only uses .kiroignore after you add it to the kiroAgent.agentIgnoreFiles setting (IDE only).
- **Post-edit feedback:** Kiro's IDE adds hook output to the agent's context but its CLI ignores it, so the kit doesn't install a hook; the verify skill and the pre-commit checks run the [fast] checks. ([docs](https://kiro.dev/docs/hooks/actions))
- **Blocking stop:** Kiro's docs disagree on whether a Stop hook can block, so the kit doesn't install one; the verify skill and the pre-commit checks are the fallback. ([docs](https://kiro.dev/docs/hooks/types))
- **Question UI:** Kiro has no documented question tool; the agent asks with numbered options. ([docs](https://kiro.dev/docs/tools))
- **Detected by:** `.kiro`, `.kiroignore`
- **Docs** (checked 2026-12-22): <https://kiro.dev/docs/steering/>, <https://kiro.dev/docs/skills/>, <https://kiro.dev/docs/custom-agents/creating/>, <https://kiro.dev/docs/kiroignore/>

## opencode

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .opencode/skills (or a shared folder it also reads).
- **Agents:** Agents in .opencode/agents (or a shared folder it also reads).
- **Format on edit:** opencode formats edited files with its own built-in formatters; configure them under "formatter" in opencode.json if needed.
- **Secret guard:** opencode already denies reading .env and .env.* by default. If you keep secrets elsewhere, add them under "permission" > "read" in opencode.json.
- **Post-edit feedback:** opencode runs JavaScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks. ([docs](https://opencode.ai/docs/build/plugins/server.md))
- **Blocking stop:** opencode has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://opencode.ai/docs/build/plugins/server.md))
- **Question UI:** The agent can ask multiple-choice questions with question. ([docs](https://opencode.ai/docs/tools.md#question))
- **Detected by:** `opencode.json`, `opencode.jsonc`, `.opencode`
- **Docs** (checked 2026-12-22): <https://opencode.ai/docs/instructions/>, <https://opencode.ai/docs/skills/>, <https://opencode.ai/docs/agents/>, <https://opencode.ai/docs/permissions/>

## Kilo Code

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .kilo/agents (or a shared folder it also reads).
- **Format on edit:** Kilo Code has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Add "permission": { "read": { "*.env": "deny" } } to kilo.jsonc (the installer doesn't edit files with comments).
- **Post-edit feedback:** Kilo runs JavaScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks. ([docs](https://kilo.ai/docs/automate/extending/plugins))
- **Blocking stop:** Kilo Code has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://kilo.ai/docs/automate/extending/plugins))
- **Question UI:** The agent can ask multiple-choice questions with question. ([docs](https://kilo.ai/docs/automate/tools))
- **Detected by:** `kilo.jsonc`, `kilo.json`, `.kilo`, `.kilocode`
- **Docs** (checked 2026-12-22): <https://kilo.ai/docs/customize/agents-md>, <https://kilo.ai/docs/customize/skills>, <https://kilo.ai/docs/customize/custom-subagents>, <https://kilo.ai/docs/customize/context/kilocodeignore>

## JetBrains Junie

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Agents in .junie/agents (or a shared folder it also reads).
- **Format on edit:** JetBrains Junie has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Entries in .aiignore. Junie ignores .aiignore in Brave Mode.
- **Post-edit feedback:** Junie runs hooks only from ~/.junie/config.json or a file passed with --config-location, not from the project, so add a PostToolUse hook there yourself (see its docs). ([docs](https://junie.jetbrains.com/docs/junie-cli-hooks.html))
- **Blocking stop:** Junie runs hooks only from ~/.junie/config.json or a file passed with --config-location, not from the project. Its Stop hook can block; add one there yourself (see its docs). ([docs](https://junie.jetbrains.com/docs/junie-cli-hooks.html))
- **Question UI:** The agent can ask multiple-choice questions with AskUserQuestion. ([docs](https://junie.jetbrains.com/docs/junie-cli-subagents.html))
- **Detected by:** `.junie`, `.aiignore`
- **Warning** (if `.junie/AGENTS.md` exists): Junie's IDE uses .junie/AGENTS.md instead of the root AGENTS.md when it exists, so it won't see the kit's rules. Add a line to .junie/AGENTS.md that says to follow the root AGENTS.md.
- **After installing:** Junie: trust this project, because Junie reads .agents/skills only in trusted projects.
- **Docs** (checked 2026-12-22): <https://junie.jetbrains.com/docs/guidelines-and-memory.html>, <https://junie.jetbrains.com/docs/agent-skills.html>, <https://junie.jetbrains.com/docs/junie-cli-subagents.html>

## Augment Code

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .augment/skills (or a shared folder it also reads).
- **Agents:** Agents in .augment/agents (or a shared folder it also reads).
- **Format on edit:** Augment's hook "command" is a script path and its working directory isn't defined, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting.
- **Secret guard:** Entries in .augmentignore.
- **Post-edit feedback:** An after-edit hook that sends the [fast] checks' failures to the agent, in .augment/settings.json. ([docs](https://docs.augmentcode.com/cli/hooks))
- **Blocking stop:** Augment Code has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://docs.augmentcode.com/cli/hooks))
- **Question UI:** Augment Code has no documented question tool; the agent asks with numbered options. ([docs](https://docs.augmentcode.com/cli/permissions))
- **Detected by:** `.augment`, `.augmentignore`, `.augment-guidelines`
- **Docs** (checked 2026-12-22): <https://docs.augmentcode.com/cli/rules>, <https://docs.augmentcode.com/cli/skills>, <https://docs.augmentcode.com/cli/subagents>, <https://docs.augmentcode.com/cli/hooks>

## Cline

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .cline/skills (or a shared folder it also reads).
- **Agents:** Cline's custom agent file format isn't documented yet. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Cline has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Cline's .clineignore is being deprecated and doesn't block reads. To keep Cline out of .env, add its documented PreToolUse guard hook (.clinerules/hooks/PreToolUse, with Enable Hooks on), or install its "Block Ignored File Access" plugin, which uses .gitignore but doesn't block shell commands.
- **Post-edit feedback:** Cline's hooks are TypeScript SDK plugins (CLI and Kanban only), not shell hooks, and the kit doesn't ship one; the verify skill and the pre-commit checks run the [fast] checks. ([docs](https://docs.cline.bot/sdk/plugins.md))
- **Blocking stop:** Cline has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://docs.cline.bot/sdk/plugins.md))
- **Question UI:** The agent can ask multiple-choice questions with ask_question. ([docs](https://docs.cline.bot/tools-reference/all-cline-tools.md))
- **Detected by:** `.clinerules`, `.cline`, `.clineignore`
- **Docs** (checked 2026-12-22): <https://docs.cline.bot/customization/cline-rules>, <https://docs.cline.bot/customization/skills>, <https://docs.cline.bot/features/subagents>

## Zed

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Zed has no file-based sub-agents. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Zed has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Deny agent access to .env with agent.tool_permissions in your Zed settings.
- **Post-edit feedback:** Zed has no hook that can send feedback to the agent after an edit; the verify skill and the pre-commit checks cover it. ([docs](https://zed.dev/docs/tasks.md))
- **Blocking stop:** Zed has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://zed.dev/docs/tasks.md))
- **Question UI:** Zed has no documented question tool; the agent asks with numbered options. ([docs](https://zed.dev/docs/ai/tools.md))
- **Detected by:** `.rules`, `.zed`
- **Warning** (if `.rules` or `.cursorrules` or `.windsurfrules` or `.clinerules` or `.github/copilot-instructions.md` or `AGENT.md` exists): Zed reads only the first rules file it finds, and this project has one that comes before AGENTS.md, so Zed won't see the kit's rules. Move that file's content into AGENTS.md if you use Zed.
- **Docs** (checked 2026-12-22): <https://zed.dev/docs/ai/instructions>, <https://zed.dev/docs/ai/skills>, <https://zed.dev/docs/ai/tool-permissions>

## Amp

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Amp creates sub-agents through its plugin API, not files. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Amp has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Amp has no ignore file; disable file reads of .env through a tool.call plugin or amp.tools.disable.
- **Post-edit feedback:** Amp runs TypeScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks. ([docs](https://ampcode.com/docs/plugin-api))
- **Blocking stop:** Amp's agent.end plugin event can start another turn but can't block one, and the kit doesn't ship a plugin; the verify skill and the pre-commit checks are the fallback. ([docs](https://ampcode.com/docs/plugin-api))
- **Question UI:** Amp plugins can show a selection dialog, but the agent has no documented question tool; it asks with numbered options. ([docs](https://ampcode.com/docs/plugin-api))
- **Detected by:** `.amp`
- **Docs** (checked 2026-12-22): <https://ampcode.com/docs/customize/agents-md>, <https://ampcode.com/docs/customize/skills>

## Warp

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Warp's agent profiles are set in the app, not files. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Warp has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Restrict file reads in your Warp agent profile's permissions.
- **Post-edit feedback:** Warp has no hook that can send feedback to the agent after an edit; the verify skill and the pre-commit checks cover it. ([docs](https://docs.warp.dev/agents/))
- **Blocking stop:** Warp has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://docs.warp.dev/agents/))
- **Question UI:** The agent can ask multiple-choice questions with Agent questions. ([docs](https://docs.warp.dev/agents/local-agents/interacting-with-agents/agent-questions/))
- **Detected by:** `WARP.md`, `.warp`
- **Docs** (checked 2026-12-22): <https://docs.warp.dev/agents/cli/configuration/>, <https://docs.warp.dev/agents/capabilities/skills/>

## Aider

- **Rules:** Aider doesn't read AGENTS.md by itself. Add "read: AGENTS.md" to .aider.conf.yml (or run aider --read AGENTS.md).
- **Skills:** Aider has no skills support.
- **Agents:** Aider has no sub-agents.
- **Format on edit:** Aider has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Entries in .aiderignore.
- **Post-edit feedback:** Aider has no hooks, but it lints after each edit: set lint-cmd to "sh .agent-kit/check.sh --fast" in .aider.conf.yml (it passes the edited files) to get the [fast] checks. ([docs](https://aider.chat/docs/usage/lint-test.html))
- **Blocking stop:** Aider has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://aider.chat/docs/config/aider_conf.html))
- **Question UI:** Aider has no documented question tool; the agent asks with numbered options. ([docs](https://aider.chat/docs/config/options.html))
- **Detected by:** `.aider.conf.yml`, `.aiderignore`
- **Docs** (checked 2026-12-22): <https://aider.chat/docs/usage/conventions.html>, <https://aider.chat/docs/config/options.html>

## Any other agent (AGENTS.md)

- **Rules:** Reads the kit's block in AGENTS.md.
- **Skills:** Skills in .agents/skills (or a shared folder it also reads).
- **Agents:** Generic agents get the agent instructions as reference files. The skills point to .agent-kit/agents/ instead.
- **Format on edit:** Any other agent (AGENTS.md) has no documented after-edit hook; use the pre-commit checks.
- **Secret guard:** Any other agent (AGENTS.md) has no way to block file reads.
- **Post-edit feedback:** Any other agent (AGENTS.md) has no hook that can send feedback to the agent after an edit; the verify skill and the pre-commit checks cover it. ([docs](https://agents.md/))
- **Blocking stop:** Any other agent (AGENTS.md) has no hook that can keep the agent from finishing; the verify skill and the pre-commit checks are the fallback. ([docs](https://agents.md/))
- **Question UI:** Any other agent (AGENTS.md) has no documented question tool; the agent asks with numbered options. ([docs](https://agents.md/))
- **Docs** (checked 2026-12-22): <https://agents.md/>, <https://agentskills.io/specification>

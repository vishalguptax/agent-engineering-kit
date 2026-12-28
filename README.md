<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vishalguptax/dayonekit/main/.github/assets/banner-dark.png">
  <img src="https://raw.githubusercontent.com/vishalguptax/dayonekit/main/.github/assets/banner-light.png" alt="DayOneKit: one shared setup for every AI coding agent" width="100%">
</picture>

# DayOneKit

**One shared setup for every AI coding agent on your team.** You wouldn't let a new teammate ship without a first day. DayOneKit gives your AI agents one: the rules, skills, sub-agents and real checks of a careful senior engineer, from plan to ship. It works for one person, a team or a whole company, with [Claude Code](https://dayonekit.vishalg.in/setup/claude-code/), [Codex](https://dayonekit.vishalg.in/setup/codex/), [Cursor](https://dayonekit.vishalg.in/setup/cursor/), [Copilot](https://dayonekit.vishalg.in/setup/copilot/), [Gemini CLI](https://dayonekit.vishalg.in/setup/gemini/) and [13 more tools](https://dayonekit.vishalg.in/setup/), with any language, in new and existing projects.

- **Plan first.** The agent writes a plan, and builds only after you approve it.
- **Small steps, test first.** Every changed line traces to your request.
- **Proof, not "should work".** It runs your project's real checks and shows the output.
- **A second look.** Separate agents simplify the code and review it for weak tests, hidden errors and security.
- **It learns.** Correct a mistake once, and the lesson becomes a rule.

**[Website](https://dayonekit.vishalg.in)** · **[Start here](https://dayonekit.vishalg.in/start/)** · **[Guides](https://dayonekit.vishalg.in/guides/)** · **[Sponsor](https://github.com/sponsors/vishalguptax)**

*DayOneKit was called Agent Engineering Kit until version 1.9.1. [What changes if you use it already](CHANGELOG.md).*

## Quick start

Paste this into your coding agent, in your project:

```text
Install DayOneKit in this project. Read and follow https://dayonekit.vishalg.in/install.md and ask me before anything that changes my files.
```

Your agent reads the project first, so the setup **fits it**: what it does, its stack, real commands, folders and conventions. It asks only what the code can't tell it, shows you every change, and installs after you say yes.

### Without an agent, to update, or in CI

The prompt uses this installer, and you can run it yourself. In your project's folder, on macOS, Linux or Git Bash:

```sh
curl -fsSL https://dayonekit.vishalg.in/install.sh | bash
```

On Windows, in PowerShell:

```powershell
irm https://dayonekit.vishalg.in/install.ps1 | iex
```

They need nothing else: the script ([install.sh](install.sh) or [install.ps1](install.ps1)) downloads one program (about 50 MB), checks its SHA-256, puts it in `~/.dayonekit` and starts the setup. If you have [Node.js](https://nodejs.org) 18 or newer, this does the same without the download:

```sh
npx dayonekit
```

It shows what it found and what it will install, then asks one question:

<img src="https://raw.githubusercontent.com/vishalguptax/dayonekit/main/.github/assets/setup.png" alt="The DayOneKit setup in a terminal: it found Claude Code and Cursor, a TypeScript project and its lint, typecheck and test commands, and offers Install, Customize, Show the changes first, or Cancel." width="760">

It fills in the stack and commands it can detect. For the rest, it ends with one line to paste into your agent.

Nothing is written before you answer. Files that change are backed up first, and `AGENTS.md`, `CLAUDE.md` and settings files are merged, never overwritten.

Run it again at any time to **update**, **add or remove parts**, or **uninstall**. Running it twice with the same choices changes nothing, and uninstall removes only what the kit added.

| Every choice, step by step | Scripts and CI |
|---|---|
| **Customize…**, or `npx dayonekit --terminal`: folder or global (`~/.claude`), tools, parts, a project description, checks, and a decision for each conflicting file | `npx dayonekit --target ./my-app --tools claude-code,codex,cursor --preset recommended --yes`. `--list-tools` prints the tool ids |

You can also [install by hand](docs/manual-install.md).

## What are you starting?

New to AI coding tools? Do [Your first 10 minutes](docs/start-here.md#your-first-10-minutes).

| Situation | Guide |
|---|---|
| A project from scratch | [New project](docs/start-here.md#new-project) |
| A feature, module or fix in an existing project | [Existing project](docs/start-here.md#existing-project) |
| One repository with several apps or teams | [Monorepo and teams](docs/start-here.md#monorepo-and-teams) |
| Work across several repositories | [Several repositories](docs/start-here.md#several-repositories) |
| Handing over a whole task (optional) | [How much to hand over](docs/start-here.md#how-much-to-hand-over) |
| Checks nobody can skip | [Run the gate in CI](docs/ci-gate.md) |

Guides that help with or without the kit:
- [How to use AI coding agents properly](https://dayonekit.vishalg.in/guides/how-to-use-ai-coding-agents/)
- [One real change, from plan to commit](https://dayonekit.vishalg.in/guides/ai-coding-agent-workflow/)
- [What an AI software factory is](https://dayonekit.vishalg.in/guides/ai-software-factory/), and how to start small
- [Boris Cherny's Claude Code setup](https://dayonekit.vishalg.in/guides/boris-cherny-claude-code-setup/), from their own posts

## Supported tools

`AGENTS.md` holds the rules for every tool, and shared folders like `.agents/skills/` are written once. Each tool gets what it supports:

| Tool | Rules | Skills | Sub-agents | Format on edit | Secret guard |
|---|---|---|---|---|---|
| Claude Code | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cursor | ✓ | ✓ | ✓ | ✓ | ✓ |
| OpenAI Codex | ✓ | ✓ | ✓ | note | note |
| GitHub Copilot | ✓ | ✓ | ✓ | note | note |
| Gemini CLI, Kiro | ✓ | ✓ | ✓ | note | ✓ |
| Antigravity, opencode | ✓ | ✓ | ✓ | note | note |
| Windsurf / Devin Desktop | ✓ | ✓ | as reference | note | ✓ |
| Junie, Augment, Kilo Code | ✓ | ✓ | ✓ | varies | varies |
| Grok Build, Cline, Zed, Amp, Warp | ✓ | ✓ | as reference | — | note |
| Aider | note | — | — | — | ✓ |
| Any other agent that reads AGENTS.md | ✓ | ✓ | as reference | — | — |

"As reference" means the tool has no sub-agents, so the skills tell it to read the agent's instructions and do that review itself. "Note" means it can't be set safely from the project, so the installer tells you the exact steps. The full, generated matrix with reasons and doc links is in [docs/supported-tools.md](docs/supported-tools.md).

## What's inside

| Part | What it does |
|---|---|
| **Engineering rules** | The rulebook (`.dayonekit/RULES.md`): stack, workflow, principles, code quality, testing, security, UI, a review checklist, debugging and git. Reference only: skills and agents open the section they need |
| **Agent instructions** | A short block in `AGENTS.md` (about 700 tokens) with the always-on rules as pass/fail lines and what "done" means, for every tool, between markers so it can be updated or removed cleanly (Claude Code gets a one-line `@AGENTS.md` import in `CLAUDE.md`) |
| **Agents** | Task-shaped helpers, each with one job and its own context:<br>`code-explorer` (maps existing code) and `code-architect` (designs the change)<br>`verifier` (runs real checks, reports evidence) and `code-simplifier` (cleans up without changing behavior)<br>`test-analyzer`, `silent-failure-hunter`, `security-reviewer`, and optional `frontend-reviewer` (focused reviews) |
| **Skills** | `feature` (plan to review, for bigger work), `quick-fix` (small changes), `verify-change` (proof it works), `ship-change` (commits + PR), `learn` (turns a correction into a rule), and `project-conventions` (detects your stack and commands) |
| **Approach skills** | `new-project` (from an empty folder to a running app with one test), `setup-project` (scans your project after installing, suggests rules, checks and parts, and saves only what you approve) and `kickoff` (in Full: one message before non-trivial work, with what it understood, at most 3 questions, or "use my Profile defaults") |
| **Factory skill** (optional) | `factory`: hand over an approved spec, get back a finished branch with proof |
| **Auto-format hook** | Formats every file the agent edits with *your* project's formatter (`.dayonekit/format.mjs`, run by Node) |
| **Review policy** | `REVIEW.md`, and `.cursor/BUGBOT.md` for Cursor: what an automatic code reviewer should look for |
| **Secret guard** | Keeps agents' file tools away from `.env` files and `secrets/`, in the tools that support it |
| **Pre-commit checks** (optional) | Runs the commands in `.dayonekit/checks.conf` (`[fast]` lint and type-check, `[gate]` tests and build) before each commit and refuses changes to protected files such as acceptance tests |
| **Anti-cheat checks** (optional) | Fails the checks when a change adds `@ts-ignore`, `eslint-disable` and the like, skips a test or deletes one, unless the line says why with `dayonekit: allow` |
| **Stop-gate hook** (optional) | Keeps the agent working while the checks fail (at most 3 times in a row), in the tools whose docs confirm a blocking stop hook |
| **Continuous checks hook** (optional) | After each edit, runs the `[fast]` checks and sends only the failures back to the agent, when your Harness Profile asks for it |
| **Notifications hook** (optional) | A sound and a desktop notification when the agent needs you, has finished, or was stopped by an error, on macOS, Windows and Linux. For Claude Code, and Copilot CLI when it needs you; for other tools, the installer names their own setting. `DAYONEKIT_NOTIFY=off` turns it off |

Full details for each part are in [docs/components.md](docs/components.md). The presets are `recommended` (the default), `minimal` and `full` (every part); `--list-components` lists every part.

## Who does what

The kit doesn't duplicate Matt Pocock's skills; it builds on them.

| Need | Comes from |
|---|---|
| Rules & principles | kit: engineering rules |
| Align before coding | Matt: `/grill-with-docs`, `/grill-me`, `grilling` |
| Shared vocabulary / decisions | Matt: `domain-modeling` → `GLOSSARY.md`, ADRs |
| Understand existing code | kit: `code-explorer` |
| Design | kit: `code-architect` + Matt: `codebase-design`, `/improve-codebase-architecture` |
| Build | Matt: `tdd` |
| Debug | Matt: `diagnosing-bugs` |
| Review | Matt: `code-review` (or built-in `/code-review`) + kit: `test-analyzer`, `silent-failure-hunter`, `security-reviewer`, `frontend-reviewer` |
| Verify | kit: `verifier`, `/verify-change` (and Claude Code's built-in `/verify` for running the app) |
| Clean up | kit: `code-simplifier`, or built-in `/simplify` |
| Detect stack/commands | kit: `project-conventions` |
| Formatting & secrets safety | kit: hook + secret guard |
| Commit/PR | kit: `/ship-change` |
| Learn from mistakes | kit: `/learn` |
| Long tasks across sessions | Matt: `/handoff` |

## Daily usage

| Situation | Do this |
|---|---|
| New project | "Start a new project: …" (the `new-project` skill) |
| New feature / change across several modules | `/feature <description>` (or "use the feature skill" in tools without slash commands) |
| Hand over a whole task | "Use the factory skill for plan 012" |
| Small, contained fix | `/quick-fix <description>` |
| Before saying it's done | `/verify-change` |
| Just want to think it through | `/grill-with-docs` |
| Bug | Describe it; the agent uses `diagnosing-bugs` (or say "diagnose this") |
| Before committing | "review the diff" (code-review) → `/ship-change` |
| Agent made a mistake you corrected | the agent offers to save the lesson, or `/learn <lesson>` |
| Every few days | `/improve-codebase-architecture` |
| Session getting long | `/handoff`, then continue in a new session |

**Tips:**
- Start in your tool's plan mode when not using `/feature`.
- Keep `AGENTS.md` short, and never skip verification.
- Make the workflow fit your team: add a **Workflow Preferences** section to the project part of `AGENTS.md` (where plans go, the test policy, commit style, when to ask first). The skills read it before their own defaults, and updates never touch it.
- Prefer permission allowlists over `--dangerously-skip-permissions`.
- Review any third-party skill or MCP server before installing it.
- Don't also install Superpowers or another full workflow framework; overlapping instructions make the agent inconsistent.

## Repository layout

```
dayonekit/
├── kit/          what gets installed: rules, AGENTS.md block, agents, skills, hook, checks
├── install.sh    installs without Node.js: downloads, checks and starts the installer
├── install.ps1   the same, for PowerShell on Windows
├── installer/    the installer (terminal setup and CLI); built code in installer/dist
├── docs/         documentation about the kit and the installer
└── site/         the website, built by scripts/build-site.mjs and deployed to GitHub Pages
```

| Document | For |
|---|---|
| [docs/components.md](docs/components.md) | Every installable part: what it is, when it's used, files |
| [docs/supported-tools.md](docs/supported-tools.md) | What each AI tool gets, and why |
| [docs/how-it-works.md](docs/how-it-works.md) | How the installer merges, backs up, updates, uninstalls, and stays safe |
| [docs/install-with-an-agent.md](docs/install-with-an-agent.md) | What your AI agent follows when you paste the install prompt |
| [docs/start-here.md](docs/start-here.md) | What to do in your situation: new project, existing project, monorepo, several repositories, handing over a task |
| [docs/ci-gate.md](docs/ci-gate.md) | Running the checks in CI, where an agent can't skip or edit them |
| [docs/manual-install.md](docs/manual-install.md) | Installing without the installer |
| [docs/working-habits.md](docs/working-habits.md) | Habits and plugins for the people using the agent (from Boris Cherny and others) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Developing the installer, adding a component or a tool, running tests |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version |

## Notes

- **`npx` downloads only the installer and the kit** (about 120 kB, no dependencies). `install.sh` and `install.ps1` download a program that carries its own runtime, which is why it's bigger and needs no Node.js.
- **The installer needs nothing extra.** It doesn't install Matt Pocock's skills or run any plugin command; the final screen gives you the commands to paste. Once running, it makes no network calls.
- **Renamed Matt Pocock skills:** Matt's repo changes often. If a skill used by `/feature` gets renamed, update [`kit/skills/feature/SKILL.md`](kit/skills/feature/SKILL.md). `/feature` falls back to §2 of the rulebook if a skill is missing.
- **Windows:** the installer and the hooks run on Node, or on the DayOneKit program from `install.ps1` (PowerShell) or `install.sh` (Git Bash). The checks, and the hooks on a computer without Node.js, are POSIX `sh` scripts, which Git for Windows provides.
- **Pre-commit checks have limits:** `.git/hooks` isn't shared by clones (each developer installs it), `git commit --no-verify` skips it, and `checks.conf` runs on every commit, so review changes to it like code. [Run the gate in CI](docs/ci-gate.md) to close those gaps.

## Sponsor

The kit is free and open source. If it saves you time, consider [sponsoring the project](https://github.com/sponsors/vishalguptax). It pays for keeping up with 18 tools that change every month.

## Credits

The kit stands on other people's work:
- **[Boris Cherny](https://x.com/bcherny/status/2007179832300581177)** (creator of Claude Code): plan first, one shared instructions file that learns from mistakes, the code-simplifier and verifier agents, the format-on-edit hook, and verification as the main lever.
- **[Matt Pocock's skills](https://github.com/mattpocock/skills)**: aligning by grilling, shared domain language (`GLOSSARY.md`), TDD, disciplined debugging, code review and deep-module design. The feature skill uses them when they're installed.
- **[The Karpathy guidelines](https://github.com/multica-ai/andrej-karpathy-skills)**: think before coding, simplicity first, surgical changes, goal-driven execution.
- **[Superpowers](https://github.com/obra/superpowers)** (Jesse Vincent) and **[Addy Osmani's agent-skills](https://github.com/addyosmani/agent-skills)**: the spec → plan → build → verify → review → ship lifecycle and test-first discipline.
- **[Anthropic's frontend-design](https://github.com/anthropics/claude-plugins-official)** guidance, for the UI rules.

## License

[MIT](LICENSE)

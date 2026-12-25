# Agent Engineering Kit

**Make your AI coding agents ship clean, maintainable code instead of AI slop.** It works with Claude Code, Codex, Cursor, Copilot, Gemini CLI, Antigravity, Windsurf, Kiro, opencode and [more](docs/supported-tools.md), with any tech stack, in new and existing projects.

Left alone, coding agents guess APIs, sprawl across files and call untested work "done". This kit gives them the habits of a careful senior engineer, and a safe installer puts it into your project in a couple of minutes, in each tool's own format:
- **Plan first.** Align before coding, and make small, surgical changes.
- **Verify with evidence.** Real checks, not "should work".
- **Clean up and review.** A simplify pass and focused reviewers for tests, silent failures, security and UI, plus a rule file that learns from your corrections.
- **Enforce it (optional).** A git pre-commit check runs your project's own lint and tests, whichever agent made the change. Hooks can also run quick checks after each edit and keep the agent working while the checks fail.
- **Asks you how, once.** Before non-trivial work the agent asks at most 3 questions (mode, sub-agents or a fresh session, when checks run), each with a recommended answer, and remembers your answers per project in a Harness Profile.

Website: **[agentengineeringkit.vishalg.in](https://agentengineeringkit.vishalg.in)**

Built on the workflows of Boris Cherny and Matt Pocock, and on principles from the Karpathy guidelines, Superpowers and Addy Osmani's agent-skills (see [Credits](#credits)).

## Quick start

**Let your AI agent install it.** Paste this into your coding agent (Claude Code, Codex, Cursor, Copilot, Gemini CLI…) in your project:

```text
Install the Agent Engineering Kit in this project. Read and follow https://raw.githubusercontent.com/vishalguptax/agent-engineering-kit/main/docs/install-with-an-agent.md. Ask me before anything that changes my files.
```

The agent reads your project to work out its stack, commands, folders and conventions, shows you what it found and where it found it, asks only what the code can't tell it, and then runs the installer with your approval. It never guesses, and it never copies kit files by hand, so backups, update and uninstall all work.

**Or run the installer yourself.** You need [Node.js](https://nodejs.org) 18 or newer. In your terminal, run:

```sh
npx agent-engineering-kit
```

There's nothing to clone or install first. Run it inside your project folder. It shows what it found and what it will install, then asks one question:

```text
┌   Agent Engineering Kit  1.7.0
│
◇  Found in ~/code/my-app
│  Tools found:  Claude Code, Cursor
│  Stack:        TypeScript (pnpm)
│  Checks:       lint, typecheck, test (from your project's files)
│
◇  Will install the Recommended set
│  Engineering rules, Agent instructions (AGENTS.md), 7 agents, 9 skills, Auto-format hook, Secret guard
│  → 26 file(s) created, 1 merged or updated, nothing of yours overwritten
│
◆  What next?
│  ● Install  (Enter)
│  ○ Customize…
│  ○ Show the changes first
│  ○ Cancel
│  ↑↓ move · enter select
```

Press Enter and you're done (↑↓ and Enter pick another option; Esc cancels without writing anything). Files that change are backed up first; `AGENTS.md`, `CLAUDE.md` and settings files are merged, never overwritten. Run it again later to **update** or **uninstall**.

| Want every choice? | Scripting or CI? |
|---|---|
| **Customize…**, or `npx agent-engineering-kit --terminal`: folder or global (`~/.claude`), tools, parts, a project description, checks, the Harness Profile, and a decision per conflicting file. | `npx agent-engineering-kit --target ./my-app --tools claude-code,codex,cursor --preset recommended --yes` |

`--list-tools` prints the tool ids. Without `--tools`, the installer uses the tools it finds in the project (or the ones from the last install).

## What are you starting?

Prefer a nicer page than Markdown? The same guide is on the website: **[Start here](https://agentengineeringkit.vishalg.in/start/)**. New to AI coding tools? Do [Your first 10 minutes](docs/start-here.md#your-first-10-minutes).

| Situation | Guide |
|---|---|
| A project from scratch | [New project](docs/start-here.md#new-project) |
| A feature, module or fix in an existing project | [Existing project](docs/start-here.md#existing-project) |
| One repository with several apps or teams | [Monorepo and teams](docs/start-here.md#monorepo-and-teams) |
| Work across several repositories | [Several repositories](docs/start-here.md#several-repositories) |
| Handing over a whole task (software factory, black box) | [How much to hand over](docs/start-here.md#how-much-to-hand-over) |
| Checks nobody can skip | [Run the gate in CI](docs/ci-gate.md) |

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

Run it again at any time to **update**, **add or remove parts**, or **uninstall**. Uninstall removes only what the kit added and keeps your own edits. Removing one tool keeps the files your other tools still use. Running it twice with the same choices changes nothing. You can also [install by hand](docs/manual-install.md). From a clone of this repo, `node installer/dist/index.js` does the same as `npx agent-engineering-kit`.

## What's inside

| Part | What it does |
|---|---|
| **Engineering rules** | The rulebook (`.agent-kit/RULES.md`): stack, workflow, principles, code quality, testing, security, UI, a review checklist, debugging and git. Reference only: skills and agents open the section they need |
| **Agent instructions** | A short block in `AGENTS.md` (about 700 tokens) with the always-on rules as pass/fail lines and what "done" means, for every tool, between markers so it can be updated or removed cleanly (Claude Code gets a one-line `@AGENTS.md` import in `CLAUDE.md`) |
| **Agents** | Task-shaped helpers, each with one job and its own context:<br>`code-explorer` (maps existing code) and `code-architect` (designs the change)<br>`verifier` (runs real checks, reports evidence) and `code-simplifier` (cleans up without changing behavior)<br>`test-analyzer`, `silent-failure-hunter`, `security-reviewer`, and optional `frontend-reviewer` (focused reviews) |
| **Skills** | `feature` (plan file + full pipeline), `quick-fix` (small changes), `verify-change` (proof it works), `ship-change` (commits + PR), `learn` (turns a correction into a rule), and `project-conventions` (detects your stack and commands) |
| **Approach skills** | `new-project` (from an empty folder to a running app with one test), `kickoff` (one message before non-trivial work: what it understood, at most 3 costed questions, or "use my Profile defaults") and `harness-setup` (asks once how the agent should work here and saves it as the `## Harness Profile` in `AGENTS.md`) |
| **Factory skill** (optional) | `factory`: hand over an approved spec, get back a finished branch with proof |
| **Auto-format hook** | Formats every file the agent edits with *your* project's formatter (`.agent-kit/format.mjs`, run by Node) |
| **Secret guard** | Stops agents from reading `.env` files and `secrets/` |
| **Pre-commit checks** (optional) | Runs the commands in `.agent-kit/checks.conf` (`[fast]` lint and type-check, `[gate]` tests and build) before each commit and refuses changes to protected files such as acceptance tests |
| **Anti-cheat checks** (optional) | Fails the checks when a change adds `@ts-ignore`, `eslint-disable` and the like, skips a test or deletes one, unless the line says why with `agent-kit: allow` |
| **Stop-gate hook** (optional) | Keeps the agent working while the checks fail (at most 3 times in a row), in the tools whose docs confirm a blocking stop hook |
| **Continuous checks hook** (optional) | After each edit, runs the `[fast]` checks and sends only the failures back to the agent, when your Harness Profile asks for it |

Full details for each part are in [docs/components.md](docs/components.md). The presets are `recommended` (the default), `minimal`, `everything`, `harness-lite` (kickoff, harness-setup, stop-gate and anti-cheat) and `harness-full` (all of it); `--list-components` lists every part.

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
| New feature / multi-file change | `/feature <description>` (or "use the feature skill" in tools without slash commands) |
| Hand over a whole task | "Use the factory skill for plan 012" |
| Small, contained fix | `/quick-fix <description>` |
| Before saying it's done | `/verify-change` |
| Just want to think it through | `/grill-with-docs` |
| Bug | Describe it; the agent uses `diagnosing-bugs` (or say "diagnose this") |
| Before committing | "review the diff" (code-review) → `/ship-change` |
| Agent made a mistake you corrected | `/learn <lesson>` |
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
agent-engineering-kit/
├── kit/          what gets installed: rules, AGENTS.md block, agents, skills, hook, checks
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

- **`npx` downloads only the installer and the kit** (about 100 kB, no dependencies).
- **The installer needs nothing extra.** It doesn't install Matt Pocock's skills or run any plugin command; the final screen gives you the commands to paste. Once running, it makes no network calls.
- **Renamed Matt Pocock skills:** Matt's repo changes often. If a skill used by `/feature` gets renamed, update [`kit/skills/feature/SKILL.md`](kit/skills/feature/SKILL.md). `/feature` falls back to §2 of the rulebook if a skill is missing.
- **Windows:** the installer and the format hook run on Node, so they work as is. The optional pre-commit check is a POSIX `sh` script, which Git for Windows provides.
- **Pre-commit checks have limits:** `.git/hooks` isn't shared by clones (each developer installs it), `git commit --no-verify` skips it, and `checks.conf` runs on every commit, so review changes to it like code. [Run the gate in CI](docs/ci-gate.md) to close those gaps.

## Credits

The kit stands on other people's work:
- **[Boris Cherny](https://x.com/bcherny/status/2007179832300581177)** (creator of Claude Code): plan first, one shared instructions file that learns from mistakes, the code-simplifier and verifier agents, the format-on-edit hook, and verification as the main lever.
- **[Matt Pocock's skills](https://github.com/mattpocock/skills)**: aligning by grilling, shared domain language (`GLOSSARY.md`), TDD, disciplined debugging, code review and deep-module design. The feature skill uses them when they're installed.
- **[The Karpathy guidelines](https://github.com/multica-ai/andrej-karpathy-skills)**: think before coding, simplicity first, surgical changes, goal-driven execution.
- **[Superpowers](https://github.com/obra/superpowers)** (Jesse Vincent) and **[Addy Osmani's agent-skills](https://github.com/addyosmani/agent-skills)**: the spec → plan → build → verify → review → ship lifecycle and test-first discipline.
- **[Anthropic's frontend-design](https://github.com/anthropics/claude-plugins-official)** guidance, for the UI rules.

## License

[MIT](LICENSE)

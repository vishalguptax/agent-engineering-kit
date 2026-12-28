# Components

<!-- Generated from installer/kit.manifest.json by `npm run docs` in installer/. Don't edit by hand. -->

Everything the installer can put into a project, grouped the way the installer shows it. Source files live in [`kit/`](../kit).

| Preset | Installs |
|---|---|
| recommended | Engineering rules, Agent instructions (AGENTS.md), Review policy (REVIEW.md), code-explorer agent, code-architect agent, verifier agent, code-simplifier agent, test-analyzer agent, silent-failure-hunter agent, security-reviewer agent, /feature workflow, /quick-fix, /verify-change, /ship-change, /learn, project-conventions skill, Auto-format hook, Secret guard, setup-project skill, new-project skill |
| minimal | Engineering rules, Agent instructions (AGENTS.md), Auto-format hook |
| full | Engineering rules, Agent instructions (AGENTS.md), Review policy (REVIEW.md), code-explorer agent, code-architect agent, verifier agent, code-simplifier agent, test-analyzer agent, silent-failure-hunter agent, security-reviewer agent, frontend-reviewer agent, /feature workflow, /quick-fix, /verify-change, /ship-change, /learn, project-conventions skill, Auto-format hook, Secret guard, Pre-commit checks, Anti-cheat checks, Stop-gate hook, Continuous checks hook, Notifications hook, setup-project skill, kickoff skill, new-project skill, factory skill |

Dependencies are added automatically; required components are always installed.

## Rules

### Engineering rules

`rules` · always installed · The rulebook: plan first, keep it simple, verify before saying done.

- **What it is:** One Markdown file with the kit's principles: think before coding, plan, make surgical changes, verify with real checks, simplify, and review your own diff. It works for any tech stack and any AI tool.
- **When it's used:** As a reference. The instructions block in AGENTS.md carries the short, always-on rules; skills and agents open the one section of the rulebook they need, so it doesn't cost tokens in every session.
- **Example:** `You don't trigger it. Once installed, the agent follows it automatically.`
- **Installs:** `.dayonekit/RULES.md`; `.dayonekit/plan-template.md`

## Project instructions

### Agent instructions (AGENTS.md)

`instructions` · A short block in AGENTS.md that switches the rules on for every tool.

- **What it is:** Adds a marked block to AGENTS.md, which almost every AI coding tool reads: the core rules as short, checkable lines (about 700 tokens), what "done" means, when the agent may ask you things (the decision gates), and when to use the kickoff, feature, quick-fix, verify-change, ship and learn skills. Claude Code gets a one-line @AGENTS.md import in CLAUDE.md, and Gemini CLI a one-line setting, so they read it too. The block sits between marker comments, so it can be updated or removed cleanly.
- **When it's used:** Your tools load it at the start of every session.
- **Example:** `Open AGENTS.md after install: the block is between <!-- dayonekit:start --> and <!-- dayonekit:end -->.`
- **Also installs:** Engineering rules
- **Installs:** a marked block in `AGENTS.md` (plus a `@AGENTS.md` import in `CLAUDE.md` for Claude Code and a setting for Gemini CLI)

### Review policy (REVIEW.md)

`review-policy` · Tells your tools' AI code reviewers what to flag, what to skip, and to back every finding with a file and line.

- **What it is:** A short marked block of review instructions, written where each tool's code reviewer looks: REVIEW.md at the project root (Claude Code's /code-review and Code Review, GitHub Copilot code review, Kilo Code) and .cursor/BUGBOT.md (Cursor's Bugbot). It asks reviewers to report bugs, swallowed errors, weakened tests, new suppressions, security gaps and changes outside the task; to skip what your automated checks already catch, style and generated files; and to cite path:line for every finding, with at most five minor ones. Your own review instructions in those files are kept.
- **When it's used:** Whenever one of those reviewers reviews a change. Most read the copy on your default branch, so it takes effect once it's merged.
- **Example:** `Run /code-review in Claude Code, or open a pull request with Copilot review on: findings come with a path:line, without lint nits.`
- **Installs:** a marked block in the file each selected tool's code reviewer reads: `REVIEW.md` (Claude Code, GitHub Copilot, Kilo Code) or `.cursor/BUGBOT.md` (Cursor's Bugbot) (project installs only)

## Agents

### verifier agent

`verifier` · A strict QA subagent that runs the real checks and reports evidence.

- **What it is:** An agent that finds your project's format, lint, type-check, test and build commands, runs them, exercises the changed behavior the way that kind of project needs (web, API, job, mobile, desktop, CLI, data, infrastructure and more), cheapest proof first, and reports PASS/FAIL with the actual output. It reads and runs things but does not edit code.
- **When it's used:** Before the agent says a task is done. /verify-change and /feature use it automatically.
- **Example:** `"Use the verifier subagent to check this change."`
- **Installs:** the `verifier` agent in each selected tool's agent format, plus `.dayonekit/agents/verifier.md`

### code-simplifier agent

`code-simplifier` · Cleans up working code without changing what it does.

- **What it is:** An agent that goes over only the code changed in the current task. It removes dead code, duplication, needless abstraction and narration comments, then re-runs the checks.
- **When it's used:** After an implementation works and before review. /feature uses it (Claude Code's built-in /simplify is an alternative).
- **Example:** `"Run the code-simplifier on what we just built."`
- **Installs:** the `code-simplifier` agent in each selected tool's agent format, plus `.dayonekit/agents/code-simplifier.md`

### security-reviewer agent

`security-reviewer` · A read-only security audit of the current change.

- **What it is:** An agent that checks the diff for leaked secrets, injection, XSS, missing auth checks, path traversal, unsafe dependencies and similar issues, and reports only concrete findings.
- **When it's used:** For changes that touch auth, user input, APIs, files, secrets, payments or dependencies. /feature and /ship-change call it when relevant.
- **Example:** `"Have the security-reviewer look at this diff."`
- **Installs:** the `security-reviewer` agent in each selected tool's agent format, plus `.dayonekit/agents/security-reviewer.md`

### code-explorer agent

`code-explorer` · Maps how existing code works before anything is changed.

- **What it is:** A read-only agent that traces an area of the codebase end to end (entry points, data flow, key files, patterns to reuse) and reports back with file:line references, so the main conversation's context stays clean.
- **When it's used:** At the start of a feature or change in unfamiliar code. /feature runs it first.
- **Example:** `"Use the code-explorer subagent to map how checkout works."`
- **Installs:** the `code-explorer` agent in each selected tool's agent format, plus `.dayonekit/agents/code-explorer.md`

### code-architect agent

`code-architect` · Designs how a change should fit the codebase, before code is written.

- **What it is:** A read-only agent that turns the task and the explorer's findings into one implementation blueprint: files to touch, interfaces, data flow, test plan, and build order in small verifiable slices. It recommends the simplest design that reuses existing patterns.
- **When it's used:** After exploring, when a change spans several modules or adds an interface. /feature uses it to draft the plan you approve.
- **Example:** `"Have the code-architect design the CSV export."`
- **Installs:** the `code-architect` agent in each selected tool's agent format, plus `.dayonekit/agents/code-architect.md`

### silent-failure-hunter agent

`silent-failure-hunter` · Finds errors that get swallowed or hidden in the change.

- **What it is:** A read-only reviewer that looks for empty catches, ignored error codes, unawaited promises, and fallbacks that make a failure look like success, and reports each with a concrete fix.
- **When it's used:** When reviewing changes with error handling, I/O, network, parsing, or async code. /feature and /ship-change call it when relevant.
- **Example:** `"Run the silent-failure-hunter on this diff."`
- **Installs:** the `silent-failure-hunter` agent in each selected tool's agent format, plus `.dayonekit/agents/silent-failure-hunter.md`

### test-analyzer agent

`test-analyzer` · Checks that the tests really prove the change works.

- **What it is:** A read-only reviewer that maps every changed behavior to the tests that cover it, flags missing edge cases and error paths, and catches skipped, weakened or flaky tests.
- **When it's used:** Before declaring a change done or opening a PR. /feature and /ship-change call it on every change.
- **Example:** `"Have the test-analyzer check coverage for this change."`
- **Installs:** the `test-analyzer` agent in each selected tool's agent format, plus `.dayonekit/agents/test-analyzer.md`

### frontend-reviewer agent

`frontend-reviewer` · Reviews UI changes: design system, accessibility, states, responsiveness.

- **What it is:** A read-only reviewer for UI changes. It checks the change follows the project's DESIGN.md or existing components, handles loading/empty/error states, is accessible and responsive, and doesn't hurt performance. It reads the code and the verification results, so the browser isn't opened twice.
- **When it's used:** When a change touches components, pages, styles, or client-side code. Pre-selected when the installer detects a frontend stack.
- **Example:** `"Have the frontend-reviewer check the new settings page."`
- **Installs:** the `frontend-reviewer` agent in each selected tool's agent format, plus `.dayonekit/agents/frontend-reviewer.md`

## Workflows/Skills

### /feature workflow

`feature` · The full pipeline: explore → align → design → build test-first → verify → simplify → review.

- **What it is:** A slash command that walks the agent through the whole lifecycle for a feature. It explores the code, interviews you, designs a blueprint, waits for your approval, builds with TDD, then runs the verifier, code-simplifier and the reviewers before reporting.
- **When it's used:** For any new feature or change across several modules. The agent starts it for such work (after kickoff), or you type /feature.
- **Example:** `/feature add CSV export to the reports page`
- **Also installs:** Engineering rules, project-conventions skill, code-explorer agent, code-architect agent, verifier agent, code-simplifier agent, test-analyzer agent, silent-failure-hunter agent, security-reviewer agent
- **Needs (not installed by the tool):** Matt Pocock's skills plugin (grilling, tdd, code-review, …). Without it, /feature falls back to the rules file.
- **Installs:** the `feature` skill in each selected tool's skills folder

### /quick-fix

`quick-fix` · Small, contained fixes with a quick verify loop.

- **What it is:** A skill for clear, small changes: it sizes the change first, reproduces a bug with a failing test, makes the smallest correct fix, and verifies. If the change grows past about 6 files or 2 modules, it stops and switches to /feature.
- **When it's used:** For bug fixes and small changes where the solution is obvious. The agent starts it for such work, or you type /quick-fix.
- **Example:** `/quick-fix the date picker shows yesterday in UTC+ timezones`
- **Also installs:** Engineering rules, /verify-change
- **Installs:** the `quick-fix` skill in each selected tool's skills folder

### /verify-change

`verify-change` · Prove a change works, fixing and retrying until it passes.

- **What it is:** Runs the verifier subagent. If something fails because of the current change, the agent fixes the root cause, reruns only the failed check (up to 3 attempts), then runs everything once more, and never weakens tests to get a pass. It uses the testing tools you already have, and asks before installing one. When it had to work out how to run your project, it offers to save that in .dayonekit/verify.md, so the next check starts from it.
- **When it's used:** Before saying anything is done, or whenever you want proof.
- **Example:** `/verify-change`
- **Also installs:** verifier agent
- **Needs (not installed by the tool):** Optional: Matt Pocock's diagnosing-bugs skill for hard failures.
- **Installs:** the `verify-change` skill in each selected tool's skills folder

### /ship-change

`ship-change` · Focused commits and a pull request description.

- **What it is:** Checks that verification and review have passed, creates a branch if you're on the main one, groups the changes into focused commits with clear messages, and writes a PR description. It only pushes or opens a PR if you ask it to.
- **When it's used:** When you're ready to commit.
- **Example:** `/ship-change pr`
- **Also installs:** /verify-change, test-analyzer agent, silent-failure-hunter agent, security-reviewer agent
- **Needs (not installed by the tool):** Optional: Matt Pocock's code-review skill for the review gate.
- **Installs:** the `ship-change` skill in each selected tool's skills folder

### /learn

`learn` · Turn a correction into a permanent project rule, once you approve it.

- **What it is:** When you correct something that could happen again, the agent finishes the task, then shows you the lesson as one specific rule and where it would go: a check, a skill's step or AGENTS.md. You choose Yes, Edit or No, and it saves only what you approve. It stays quiet about one-off corrections.
- **When it's used:** The agent starts it after a repeatable correction, or when you say "always", "never" or "remember this". You can also type /learn.
- **Example:** `/learn always use the apiClient wrapper, never fetch directly`
- **Installs:** the `learn` skill in each selected tool's skills folder

### project-conventions skill

`project-conventions` · Detects your stack, real commands and conventions before writing code.

- **What it is:** A read-only skill that looks at your manifests, scripts, CI and a few existing files to learn how your project is built and written, so new code matches it.
- **When it's used:** The agent uses it automatically in new projects or unfamiliar areas. /feature runs it first.
- **Example:** `"Use the project-conventions skill and fill in the project section of AGENTS.md."`
- **Also installs:** Engineering rules
- **Installs:** the `project-conventions` skill in each selected tool's skills folder

### setup-project skill

`setup-project` · Fits the kit to your project: scans it, suggests rules, checks and parts, and saves only what you approve.

- **What it is:** A skill that reads your project and sends one message with what it suggests: the project section of AGENTS.md, check commands, kit parts to add or remove, and at most 5 questions about how the agent should work (your Harness Profile). Every suggestion names the file it came from. If it finds a pattern that causes a real problem, it can suggest a better one with its risk and effort; keeping yours is always an option, and it never changes your code. The Profile is saved in AGENTS.md (outside the kit's block) and in .dayonekit/harness.conf for the hooks; the installer never overwrites either.
- **When it's used:** Once, right after installing. Run it again when the project changes or to change your settings.
- **Example:** `"Use the setup-project skill" → a list of suggestions → you approve 1, 2 and 4 → only those are saved.`
- **Also installs:** Engineering rules, Agent instructions (AGENTS.md), project-conventions skill
- **Installs:** the `setup-project` skill in each selected tool's skills folder

### kickoff skill

`kickoff` · Before non-trivial work, agrees with you how it's done (mode, sub-agents or a fresh session, when checks run) in one message.

- **What it is:** A skill the agent uses at the start of any non-trivial task. It sends one message: what it understood and how big the change is, up to 3 questions (one option marked Recommended), and a last option to use your Profile defaults and go. It asks only what your Harness Profile doesn't already decide, never for trivial tasks. It can split independent slices across sub-agents, or write a handoff file and a ready-to-paste prompt for a fresh session, but only when you choose that. When the agent may ask you, and when it must not, is in the rulebook (§11).
- **When it's used:** Automatically, before the first edit of a feature or a change across several modules.
- **Example:** `"Add CSV export" → "I understood: … (3 files). Mode: Standard (Recommended) / Strict … Execution: single session (Recommended) / fresh session … or use my Profile defaults and go."`
- **Also installs:** Agent instructions (AGENTS.md), setup-project skill
- **Installs:** the `kickoff` skill in each selected tool's skills folder

### new-project skill

`new-project` · Starts a project from scratch: a running skeleton with one passing test before any feature.

- **What it is:** A skill for an empty folder, or a new package in an existing repository. It asks up to 3 questions (what comes first, which stack, where it runs), builds the smallest version that runs, adds one test, and fills in AGENTS.md and the check commands, so the next task starts from a project that works.
- **When it's used:** When you start a new app, service, library or package.
- **Example:** `"Start a new project: a booking page for my salon."`
- **Also installs:** Engineering rules
- **Installs:** the `new-project` skill in each selected tool's skills folder

### factory skill

`factory` · Hand over an approved spec and get back a finished branch with proof (level 4, or level 5 in folders you open).

- **What it is:** A skill for handing over a whole task. It refuses to start unless every Done When item has a check. Then it builds on its own branch without questions, stops at anything a person must decide (sign-in, payments, deleting data, dependencies), and ends with evidence for every item. Level 5, the black box, lets the result merge without a person reading the code, only in folders you opened in CODEOWNERS and only when GitHub enforces the CI gate.
- **When it's used:** Only when you ask for it, or choose "Hand it over" at kickoff.
- **Example:** `"Use the factory skill for plan 012, and open a pull request."`
- **Also installs:** /feature workflow, Pre-commit checks, Anti-cheat checks
- **Needs (not installed by the tool):** git
- **Installs:** the `factory` skill in each selected tool's skills folder

## Hooks & Safety

### Auto-format hook

`format-hook` · Formats every file Claude edits, using your project's own formatter.

- **What it is:** A small Node script plus an after-edit hook for the tools that document one (Claude Code, Cursor, Windsurf). After each edit it runs the formatter your project already has (Prettier, Biome, ruff, gofmt, rustfmt, …). It never blocks the agent and does nothing if no formatter is found.
- **When it's used:** Automatically, after every file edit in those tools. For other tools, use the optional pre-commit check.
- **Example:** `Nothing to trigger. Edited files simply come out formatted.`
- **Needs (not installed by the tool):** Node.js 18+ or the DayOneKit program from install.sh (it runs the hook); Your project's formatter (optional)
- **Installs:** `.dayonekit/format.mjs` and an after-edit hook for each tool that documents one

### Secret guard

`secret-guard` · Stops Claude from reading .env files and secrets/.

- **What it is:** Keeps agents out of .env files and a secrets/ folder in each tool's own way: deny rules in Claude Code's settings, and ignore files for Cursor, Gemini CLI, Windsurf, Kiro, Junie, Augment and Aider. For tools that can't be configured from the repo, the installer tells you what to set.
- **When it's used:** Always active once installed.
- **Example:** `If an agent tries to read .env, the read is refused.`
- **Installs:** deny rules or ignore-file entries for each tool that supports them

### Pre-commit checks

`checks` · Runs your project's checks before every commit, whichever AI tool (or person) made the change.

- **What it is:** A small script, .dayonekit/check.sh, that runs the commands you list in .dayonekit/checks.conf (format, lint, type-check, test) and refuses commits that change files listed in .dayonekit/protected, such as acceptance tests an agent must not weaken. A git pre-commit hook runs it, so it works the same for every tool. If your repo already manages hooks (husky, lefthook, pre-commit), the installer shows the one line to add instead. When no commands are set up it says "nothing was checked", never "passed". With --base it checks a whole branch using the base branch's settings, so CI can run a gate the agent can't edit (docs/ci-gate.md).
- **When it's used:** On every git commit, and whenever the verify skill runs.
- **Example:** `git commit → "check test: npm test … FAILED" → the commit is stopped until the tests pass.`
- **Needs (not installed by the tool):** git; A POSIX shell (Git for Windows includes one)
- **Installs:** `.dayonekit/check.sh`, `.dayonekit/checks.conf`, `.dayonekit/protected`, and a git pre-commit hook when it's safe to add

### Anti-cheat checks

`anti-cheat` · Fails the checks when a change silences an error or skips or deletes a test instead of fixing it.

- **What it is:** A small script, .dayonekit/anti-cheat.sh, that the pre-commit checks run. It looks only at the lines a change adds and fails on new suppression comments (such as @ts-ignore, @ts-expect-error, eslint-disable, # noqa, # type: ignore, nolint, @SuppressWarnings), newly skipped tests (such as it.skip, xit, pytest.skip, @Disabled, @Ignore, t.Skip) and deleted test files. When one is intended, add "dayonekit: allow" and the reason to that line, or list a deleted test in .dayonekit/anti-cheat.allow, so a reviewer sees it. It's a tripwire, not a guarantee: renamed tests, emptied tests or edited test-runner config aren't caught, so the reviewer agents still matter.
- **When it's used:** Whenever the checks run: on every commit, when the verify skill runs, and at the stop-gate if it's installed.
- **Example:** `An agent adds // @ts-ignore → "anti-cheat: new suppression: src/api.ts:42" → the commit is stopped until the error is really fixed.`
- **Also installs:** Pre-commit checks
- **Needs (not installed by the tool):** git; A POSIX shell (Git for Windows includes one)
- **Installs:** `.dayonekit/anti-cheat.sh`, which `.dayonekit/check.sh` runs (project installs only)

### Stop-gate hook

`stop-gate` · Keeps the agent working while the project's checks fail, instead of letting it say "done".

- **What it is:** A small Node script plus a stop hook for the tools whose docs confirm one (Claude Code, Codex, Cursor, Copilot CLI, Gemini CLI). When the agent is about to finish, it runs .dayonekit/check.sh; if a check fails, the agent gets the failure summary and keeps going. It gives up after 3 tries in a row and tells the agent to report the work as not verified, so it never loops. It only runs the checks when files changed since its last result, or the agent committed since its last stop, so a question-and-answer turn costs nothing.
- **When it's used:** Every time the agent tries to finish a turn in those tools. Elsewhere, the verify skill and the pre-commit checks do the same job.
- **Example:** `The agent says it's done → the tests fail → "The project's checks fail … (stop-gate block 1 of 3)" → it fixes the test and finishes.`
- **Also installs:** Pre-commit checks
- **Needs (not installed by the tool):** Node.js 18+ or the DayOneKit program from install.sh (it runs the hook); git
- **Installs:** `.dayonekit/stop-gate.mjs` and a stop hook for each tool whose docs confirm one (project installs only)

### Continuous checks hook

`sense-hook` · After each edit, runs your quick checks and tells the agent only what failed.

- **What it is:** A small Node script plus an after-edit hook for the tools whose docs confirm one (Claude Code, Codex, Cursor, Copilot, Gemini CLI, Augment). After each edit it runs the [fast] checks in .dayonekit/checks.conf (lint, type-check), on just the edited file where the tool says which file it was, and sends back only the failures, trimmed to 40 lines. A passing check costs nothing. It runs only when your Harness Profile asks for continuous checking (or in Strict mode), so the default stays a single final check that saves tokens.
- **When it's used:** After every file edit, when .dayonekit/harness.conf says "verification: continuous" or "mode: strict".
- **Example:** `The agent edits api.ts → "check lint FAILED: npx eslint src/api.ts … 'user' is never used" → it fixes it right away instead of at the end.`
- **Also installs:** Pre-commit checks
- **Needs (not installed by the tool):** Node.js 18+ or the DayOneKit program from install.sh (it runs the hook)
- **Installs:** `.dayonekit/sense.mjs` and an after-edit hook for each tool whose docs confirm one (project installs only)

### Notifications hook

`notify` · Plays a sound and shows a desktop notification when the agent needs you, has finished, or was stopped by an error.

- **What it is:** A small Node script plus a notification hook for Claude Code and Copilot CLI (Copilot: only when it needs you). It uses what macOS, Windows and Linux already have, and shows only the status and the folder's name, never your code or messages. Other tools, such as Codex and Cursor, have their own notifications; the installer tells you which setting to turn on.
- **When it's used:** In Claude Code, when you seem to be away: about 6 seconds after it asks something, about a minute after it finishes, or at once when an error or usage limit stops it. Install it with --global to have it in all your projects, or set DAYONEKIT_NOTIFY=off to turn it off for yourself.
- **Example:** `You switch to your browser → a sound and "Claude Code: my-shop. Waiting for your answer or approval."`
- **Needs (not installed by the tool):** Node.js 18+ or the DayOneKit program from install.sh (it runs the hook); Linux: notify-send, and canberra-gtk-play or paplay for the sound
- **Installs:** `.dayonekit/notify.mjs` and a notification hook for Claude Code and Copilot CLI

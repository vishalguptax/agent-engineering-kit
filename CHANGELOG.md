# Changelog

This project follows [Semantic Versioning](https://semver.org). The kit version lives in `installer/kit.manifest.json` (`kitVersion`) and is written into every install record.

## 3.1.0 — 2026-12-29

Clearer skills, and one step that fits the kit to your project. Run `npx dayonekit@latest` and choose **Update**.

- **New `setup-project` skill.** After installing, tell your agent *"Use the setup-project skill."* It scans the project and suggests the project section of `AGENTS.md`, check commands, kit parts and work preferences, and saves only what you approve. If a pattern in your code causes a real problem, it can suggest a better one with its risk and effort. It never changes your code.
- **It replaces `harness-setup`.** Update swaps the skill and keeps your Harness Profile. The old name still works in `--components`.
- **The agent judges your suggestions before it agrees.** If another way is clearly better, it says why before building yours, and waits. Then you decide; "do it anyway" is enough. Risky actions still need their own approval.
- **`learn` starts by itself** when you correct something that could happen again, or say "always", "never" or "remember this". It asks once, after the task, and saves only what you approve.
- **One rule for plan approval:** a feature or a change across several modules needs an approved plan; a clear small fix doesn't.
- **`kickoff` is now only in Full.** Existing installs keep it.
- **Fewer sub-agents for small features:** `feature` uses the design and clean-up agents only when the change is big enough.
- **A design before the first screen.** In a project with no UI yet, the agent proposes a short `DESIGN.md` and waits for your answer; "just build it" is fine. Where a design or screens already exist, it follows them, and asks only if they conflict.
- **One look at the finished screen:** `frontend-reviewer` reads the code and doesn't open the browser a second time.
- **`ship-change` commits on a new branch** when you're on the main branch, unless you or the project say to commit to main.
- **Review findings get checked before they're fixed:** `feature` drops a finding that's wrong and says why, instead of adding code for a problem that can't happen.
- **`quick-fix` starts more reliably** for bug fixes and small changes.
- **Less talk about cost.** `kickoff` no longer lists the token cost of every option. The agent gives a rough estimate, and asks first, only when the work will be unusually long or expensive, and never lowers quality to save tokens.
- **New, optional: notifications.** A sound and a desktop notification on macOS, Windows and Linux when Claude Code needs you, has finished while you were away, or was stopped by an error or usage limit; for Copilot CLI, when it needs you. It's in Full, or tick it under **Add or remove components** in the installer; with `--global` it covers all your projects.
- **A guide to the agents:** [Which agent does what](docs/start-here.md#which-agent-does-what).

## 3.0.0 — 2026-12-28

The kit's folder and markers now use the project's name. Run `npx dayonekit@latest` in your project and choose **Update**.

- **`.agent-kit/` is now `.dayonekit/`.** Update moves the whole folder, with your check commands, plans and settings, and changes the hooks to match. Commit the result as one change.
- **The markers in `AGENTS.md` and other shared files** are now `<!-- dayonekit:start -->` and `<!-- dayonekit:end -->`. Update replaces the old ones. In your own text around them it changes only the folder's name, so agents don't look for the old one.
- **`dayonekit: allow`** is the new way to allow one line in the anti-cheat checks. `agent-kit: allow` still works.
- **Hooks and CI keep working:** if you use the kit's checks, a copy of `check.sh` stays in `.agent-kit/`, because teammates' git hooks and your CI still call it there. Once nothing does, delete it, and updates won't bring it back.
- **What you need to change yourself:** Update lists files of yours that still name `.agent-kit`. Start with `CODEOWNERS`: until it names `.dayonekit/`, nobody has to review changes to your checks.
- **The CI check on the pull request that updates the kit** reports changed gate files, as it should. A person reviews and allows it, as for any change to the gate. See [Updating to 3.0](docs/ci-gate.md#updating-to-30).
- **A run that fails partway puts everything back,** so an update or uninstall either finishes or changes nothing.

## 2.1.2 — 2026-12-28

- **The new logo in the terminal too:** the setup and `install.sh` show the clearer logo, and `install.ps1` now has the same colours and layout as they do.

## 2.1.1 — 2026-12-28

- **Uninstall keeps your text after an update:** if you added text or settings to a file the kit shares with you, such as `AGENTS.md` or `.claude/settings.json`, and then updated the kit, uninstall deleted the whole file or put back your original without them. Now it removes only the kit's parts. This also works for projects an older version updated: uninstall with 2.1.1 or newer. Copies of the files it removed are in `.agent-kit/backup/`.

## 2.1.0 — 2026-12-28

- **Install from PowerShell, without Node.js:** `irm https://dayonekit.vishalg.in/install.ps1 | iex` works on Windows x64. It downloads the same program as `install.sh`, checks it and starts the same setup. The checks, and the hooks on a computer without Node.js, also need Git for Windows; the script says so when it's missing.

## 2.0.2 — 2026-12-28

- **A clearer logo:** the 1 inside the D is bigger, and its edges are sharp at small sizes. The installer and the kit's files work as in 2.0.1.

## 2.0.1 — 2026-12-28

The website moved to [dayonekit.vishalg.in](https://dayonekit.vishalg.in). The installer and the kit's files work as in 2.0.0.

- **New address in the install prompt and command:** `curl -fsSL https://dayonekit.vishalg.in/install.sh | bash`.

## 2.0.0 — 2026-12-27

Agent Engineering Kit is now **DayOneKit**: one shared setup for every AI coding agent on your team. The rules, skills and checks work as in 1.9.1.

- **The command is now `npx dayonekit`.** Run it in your project and choose **Update**. The old command stays at 1.9.1.
- **Your existing install keeps working.** The `.agent-kit/` folder and the `agent-engineering-kit:start` and `:end` markers in `AGENTS.md` keep their names on purpose: that's how the installer finds and updates its own part of your files.
- **Scripts and CI:** replace `agent-engineering-kit` with `dayonekit` in the command. The options are the same.
- **A new logo:** a D with a 1 cut out of it, for day one.
- **Install without Node.js:** `curl -fsSL https://agentengineeringkit.vishalg.in/install.sh | bash` works on macOS, Linux and Git Bash on Windows. It downloads one program, checks it and starts the same setup. `npx dayonekit` stays.
- **Hooks without Node.js:** when the computer that installs has none, hooks run through `.agent-kit/run.sh`, with whatever each teammate has. Installs made with Node don't change.
- **A new look for the setup,** with the logo and brand colours. The commands at the end have no border around them, so they copy cleanly.
- **`--version`** prints the version.
- **Fixed a blocked first commit.** With Codex and the full preset, the anti-cheat check stopped the first commit because of the kit's own Codex agents.

## 1.9.1 — 2026-12-27

A new website, and a way to support the project. The installer and the kit's files work as in 1.9.0.

- **A new website.** The homepage shows a change going from plan to ship, and the docs now have search, a menu of every page and a dark mode that you can switch. Every address stays the same.
- **A new logo**, on the website, the icons and the README.
- **You can sponsor the project** on [GitHub Sponsors](https://github.com/sponsors/vishalguptax). The kit stays free and open source.

## 1.9.0 — 2026-12-27

The setup now fits your project, however you install it.

- **A new `AGENTS.md` starts with your stack and commands.** Running `npx agent-engineering-kit` used to leave that section empty. It now fills in what your project's files show, and leaves the rest open. An `AGENTS.md` you already have gets no new facts.
- **The last step is one line to paste into your agent.** It completes the project section from your code and shows you a draft first.
- **The install prompt is now the recommended way to start.** `npx agent-engineering-kit` stays for updating, uninstalling, CI and installing without an agent.
- **Fixed the link in the install prompt.** It ended with a full stop, which some tools read as part of the address and got a "not found" page.
- **Script names with unusual characters are left out** of the commands written to `AGENTS.md`, so a downloaded project can't slip instructions in through one.

## 1.8.0 — 2026-12-26

The agent now knows how to check any kind of project, not only APIs, command-line tools, web pages and libraries.

- **A way to check each kind of change:** jobs and webhooks, mobile, desktop, data migrations, infrastructure, AI features and hardware too. It uses test data, never production, and only previews infrastructure changes.
- **It uses the tools you have.** Your choice comes first, then the project's own tool, then one already on your computer. If there is none, it recommends one in plain words and installs nothing without your yes.
- **Cheapest proof first.** Screenshots are only for changes you can see, and the verifier stops once the change is proven.
- **Fewer repeated checks.** While fixing a failure, the agent reruns only the check that failed. One full pass still comes last.

## 1.7.1 — 2026-12-25

Simpler settings, and fixes from trying the new skills with live agents. Nothing you've set up stops working.

- **"Start a new project" now asks first.** Without the skill's name, the agent could build a whole app without a question. The always-on rules now point to `new-project`.
- **`factory` may write the plan's Build log.** Its own rules told it not to touch that folder.
- **The Cost setting is gone.** Nothing used it. A `cost:` line in an existing file is ignored.
- **Three presets: Recommended, Minimal and Full.** Full really is every part, which "Everything" wasn't. `--preset everything`, `harness-lite` and `harness-full` still work and install what they did.
- **The rules for when the agent may ask are in one place,** the rulebook (§11), with a short version in `AGENTS.md`. The skills no longer carry their own copies.

## 1.7.0 — 2026-12-25

This release also brings everything in 1.6.0 and 1.5.1, which weren't published on their own: support for any project, and checks you can trust. See the [changelog](https://github.com/vishalguptax/agent-engineering-kit/blob/main/CHANGELOG.md).

### Hand over a whole task (levels 4 and 5)
- **New `factory` skill, optional.** You approve a spec and get back a finished branch with evidence. It refuses to start if a "Done When" item has no check, and stops at anything a person must decide.
- **Level 5, the black box,** lets work merge without a person reading the code, only in folders you open. GitHub enforces it through `CODEOWNERS` and a required CI gate, so the agent can't open a folder itself. It's off until you set it up.
- **The verifier starts from the spec.** It decides how to prove each item before it reads the author's tests, and tries one combination of features.

## 1.6.0 — 2026-12-25

### Works with any project
- **[Start here](docs/start-here.md):** one page with what to do for a new project, an existing one, a monorepo with teams, or several repositories. It has a walkthrough for beginners, a guide by role and examples for each language. The website has it as a [page](https://agentengineeringkit.vishalg.in/start/) too, made from the same file.
- **New `new-project` skill:** from an empty folder to a running app with one passing test.
- **Setup understands monorepos.** It lists each package and suggests its checks in its own section.
- **Check suggestions for Python, Go, Rust, Java and .NET,** only for tools your files show you use.
- **Run setup inside a package** of a repository that has the kit, and it adds only that package's own section, not a second copy of the rules.
- **Update looks again.** It offers AI tools you started using since, and check commands if you have none. It never changes a `checks.conf` that has commands.
- **No AI tool in the project yet?** Setup offers the ones on your computer.

### Changed
- `kickoff`, `harness-setup` and `new-project` are now in Recommended, so the agent asks how you want to work before bigger tasks. Existing installs keep the parts they have.
- `kickoff` asks what you're starting when that isn't clear, and offers checks after every edit only when they're installed.

## 1.5.1 — 2026-12-25

### Checks you can trust
Tested on 23 kinds of project, the checks could pass without checking anything. These are fixed:
- **No commands set up is no longer a pass.** `check.sh` says "nothing was checked", and the stop-gate tells you once that the work isn't verified. Neither blocks you.
- **The kit works in a monorepo package.** Installed in a subfolder such as `apps/web`, the checks, anti-cheat, stop-gate and continuous checks now find their own folder, and the suggested pre-commit line has the right path. Before, they looked only at the repository root and did nothing.
- **Work the agent commits is still checked.** The stop-gate now runs when the agent has committed since its last stop. Pulls and branch switches don't count.
- **`npm init`'s placeholder test is never suggested as a check.** It always fails, so it blocked the first commit of a new project.

### A gate the agent can't edit
- **`check.sh --base <ref>`** checks everything a branch changed, committed or not. It takes the commands, the protected list and anti-cheat from the base branch, and fails when the branch changes the gate's own files until a person allows it. If nothing was checked, it fails.
- **New guide: [Run the gate in CI](docs/ci-gate.md)**, with a GitHub Actions workflow. It compares files before running any code from the pull request.
- **Fewer ways around the checks:** moving or linking a protected file, hiding code with `.gitattributes`, renaming a test so it no longer runs, and `it.only` are now caught. With `--base`, `agent-kit: allow` also needs a person's approval.

### Monorepo checks
- `checks.conf` sections can be limited to a folder: `[gate apps/web]` runs its commands inside `apps/web`, only when something in it changed. `[gate apps/web packages/ui]` also runs them when `packages/ui` changed. Existing files work as before.

### Docs
- Corrected statements left over from older versions: the browser installer, a missing `DESIGN.md`, and format-on-edit for Windsurf.

## 1.5.0 — 2026-12-25

### The agent remembers how to verify your project
- **`verify-change` offers to save how your project is run and checked.** When it had to work out how to start or exercise the project, it ends with a short note for `.agent-kit/verify.md`: how to start it, how to exercise it, and what can't be tested here. It writes the file only after you approve, and never with secrets.
- **The verifier starts from that note** instead of working it out each time, and reports any note that no longer works. A note can't excuse a failed or skipped check.
- The file is yours: the installer never creates, updates or removes it. Commit it to share it with your team. Nothing changes for projects without one.

## 1.4.0 — 2026-12-22

### New component: review policy (in the Recommended preset)
- **One short set of review instructions, written where each tool's AI code reviewer reads it:** `REVIEW.md` at the project root (Claude Code's `/code-review` and Code Review, GitHub Copilot code review, Kilo Code) and `.cursor/BUGBOT.md` (Cursor's Bugbot). It asks reviewers to report bugs, swallowed errors, weakened tests, new suppressions, security gaps and changes outside the task. They skip what your automated checks already catch, style and generated files, and cite a `path:line` for every finding, with at most five minor ones. It's under Kilo's 10,000-character limit.
- It's a marked block: your own review instructions in those files are kept on update and uninstall. Most reviewers read the copy on your default branch, so it takes effect once merged. Project installs only; tools without such a reviewer get nothing.
- The Recommended preset now has one more component. Existing installs keep their components until you add it with Customize….

### Instructions: plainer, and only as much work as the task needs
Following current guidance from Anthropic, OpenAI and Devin: plain wording over emphasis, short instructions, and a fresh reviewer only where it helps. No new steps, modes or options.
- **Verification scales with the task, never below quality.** Only a typo, text or comment change is checked in the same session. Any change to logic, quick fix or feature, still goes to the separate verifier agent, which hasn't seen how the code was written.
- **A trivial change gets a trivial check.** For a typo, text or a comment, the agent runs only the check that covers it, once, not the whole suite. In the measurement set, a one-word typo fix cost 42% more with the kit (7 turns against 4) because the always-on "Done means" rules made it run the tests.
- **The verifier starts skeptical.** It assumes the change is broken until the evidence says otherwise, and doesn't count the author's summary as evidence.
- **Tests that contradict the requirement are reported, not "fixed".** The agent explains the conflict and asks, instead of changing the test or the code just to get a pass (RULES §5 and the verifier).
- **Reviewers judge the code fresh.** The feature skill gives each reviewer agent the diff, the plan's Done When items and the rules, not the writer's reasoning. Reviewers report only issues with a `path:line`.
- **The code-explorer step runs only when it pays:** for unfamiliar or wide areas, not for code the agent has already read.
- **`learn` steers "always/never" lessons to a check** rather than another instruction line.
- **The agent can start the feature and quick-fix skills itself.** The rules and kickoff already sent non-trivial work to `feature` and small fixes to `quick-fix`, but both were manual-only, so in tools that honour that setting the agent couldn't follow its own instructions. They do the coding you asked for, and `feature` still waits for your plan approval. `ship-change` (commits, pull requests) and `learn` (edits your rules) stay manual-only, as tools' docs advise for workflows with side effects. You can still type `/feature` or `/quick-fix`.
- **Parallel sub-agents are capped and scoped.** When you choose sub-agents at kickoff, there are at most 3–5. Each is briefed with its slice, its Done When items and the files it owns, and changes no others. This follows Claude Code's agent-teams guidance: start with 3–5, and two agents editing the same file overwrite each other.
- **No more capitals for emphasis** ("Use PROACTIVELY", "STOP"). Current models over-apply emphasised rules. "Use proactively" stays in agent descriptions, as Claude Code's and Cursor's docs recommend.

### Installer
- **A global install follows `CLAUDE_CONFIG_DIR`.** Since Claude Code 2.1.347, setting it stops `~/.claude` instructions from loading, so the kit now installs into that folder when it's set. A value that isn't an absolute path (such as one starting with `~`, which Claude Code doesn't expand) is refused with an explanation.

### Internal
- **A measurement set for maintainers** in `evals/` (not published): ten everyday tasks with deterministic graders, run with and without the kit through `claude plugin eval`. At each new model generation, try removing one kit step and keep the removal if the results hold. First baseline (Claude Opus 5.5, 3 runs per arm, about $9): 9 of 10 cases scored full marks with and without the kit, so the set needs harder cases. The kit's one measured gain was showing test evidence before saying done, at about 26% more cost, which the trivial-change rule above addresses. See `evals/README.md` for the command and its cost.

### Tools
- **Google Antigravity gets the stop-gate.** Its Stop hook now documents the loop guard (`continuationActive`), the working folder (`cwd`) and whether background work is still running (`fullyIdle`), so the kit installs the gate in `.agents/hooks.json`. Your own hooks in that file are kept. While Antigravity still has background work running, a stop is a pause and isn't checked.
- **Cline gets its skills where it looks.** Cline's docs list `.cline/skills`, `.clinerules/skills` and `.claude/skills`, not `.agents/skills`. With Cline and Codex selected together, the kit could put the shared skills in `.agents/skills`, which Cline never reads.
- **Gemini CLI:** the installer now notes that the free tier moved to Antigravity CLI on 2026-06-18.
- **Doc links updated for moved pages:** Cursor's docs now redirect to docs.grok.com (Grok Build), and so do xAI's. VS Code's Copilot customization, Devin Local, Warp skills and OpenCode instructions pages moved too. Every profile was re-checked on 2026-12-22.

## 1.3.1 — 2026-12-22

### Fixes
- **Codex agents no longer claim a read-only sandbox they don't get.** Codex ignores `sandbox_mode` in a custom agent file ([docs](https://developers.openai.com/codex/subagents)), so the kit stops writing it. For Codex, the reviewer agents' own instructions ("you never edit files") are the only safeguard, as for other tools without a documented switch.
- **Skills that only run when you ask now stay that way in Codex and Devin.** `feature`, `quick-fix`, `learn` and `ship-change` get Codex's `agents/openai.yaml` with `allow_implicit_invocation: false` ([docs](https://developers.openai.com/codex/skills)), and `triggers: ["user"]` in their `SKILL.md` for Devin ([docs](https://docs.devin.ai/cli/extensibility/skills/overview)). Before, both tools could start them on their own.
- **The stop-gate waits while Claude Code's sub-agents are still working.** Claude Code runs sub-agents in the background, so a stop can be a pause rather than the end of the work. When the stop lists a running sub-agent, workflow or teammate (`background_tasks`, [docs](https://code.claude.com/docs/en/hooks#stop-input)), the gate lets it pass without running the checks on half-finished work. It checks the next stop. Background shell commands, such as a dev server, don't count.

## 1.3.0 — 2026-12-08

### Setup in one question (the browser installer is gone)
- **`npx agent-engineering-kit` is now a quick terminal setup** in the current folder: it shows the tools, stack and checks it found, then what it will install, and asks one question: Install (Enter), Customize…, Show the changes first, or Cancel. On an existing install it offers Update, Customize…, Uninstall or Cancel.
- **It looks and works like a modern setup tool:** a step-by-step gutter, arrow-key menus, Space to toggle parts (grouped by kind, with the focused part explained underneath), colour, and a closing box with each follow-up command on its own line. Esc or Ctrl+C cancels and writes nothing. In CI, with piped input or `TERM=dumb` it falls back to plain numbered prompts; `NO_COLOR` turns colour off. No new dependencies.
- **Customize…** (or `--terminal`) opens the guided steps: folder or global, tools, preset, parts, project description, checks, the Harness Profile, and a decision per conflicting file. You type a folder path (Enter keeps the current one) instead of browsing every folder on the disk.
- **The browser GUI is removed.** It was long (8 screens) and unreliable: its local server stopped when a background browser tab missed its heartbeat, so scanning, filling in suggestions and previewing could fail mid-way. There's no local web server any more. Every flag still works; `--no-open` is accepted and does nothing.

### Renamed: `/ship` is now `/ship-change`
- **Claude Code now has a built-in `/ship`** and refuses to load a project skill with that name ("Not loaded: your /ship"). The kit's skill is now `ship-change`; updating removes the old `ship` folder, and `--components ship` still works.

### The agent asks you how, once
- **New `kickoff` skill.** Before non-trivial work the agent sends one message: what it understood and how big the change is, at most 3 questions whose answers change the work (mode, single session vs sub-agents vs a fresh session, when checks run), each option with its speed and token cost and one marked Recommended, and a last option to use your defaults and go. It never asks for trivial tasks. A fresh session gets a handoff file in `.agent-kit/sessions/` and a ready-to-paste prompt; sub-agents are offered only for slices that touch different files.
- **New `harness-setup` skill and the Harness Profile.** Asked once per project (offered at the first non-trivial task, never forced): at most 6 questions, saved as a `## Harness Profile` section in `AGENTS.md` (outside the kit's block) and in `.agent-kit/harness.conf` for the hooks. Both are yours: the installer never overwrites or removes them.
- **Decision gates.** The `AGENTS.md` block (now about 700 tokens, +134) and the new `RULES.md` §11 say exactly when the agent may ask (setup, kickoff, plan approval, and a short list of mid-task reasons) and what it must never ask.

### Sensors in the loop
- **Tiered checks.** `checks.conf` takes `[fast]` (lint, type-check) and `[gate]` (tests, build) sections. A full run does fast, then gate; `check.sh --fast <file>` runs only the fast ones, and `{files}` in a command becomes the edited files. A file without headers runs exactly as before.
- **New `anti-cheat` component.** `check.sh` fails when a change adds a suppression (such as `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `# noqa`, `# type: ignore`, `nolint`, `@SuppressWarnings`), skips a test (such as `it.skip`, `xit`, `pytest.skip`, `@Disabled`, `@Ignore`, `t.Skip`) or deletes a test file. Add `agent-kit: allow` and the reason to an intended line, or list an intended deletion in `.agent-kit/anti-cheat.allow`. It's a tripwire, not a guarantee: renamed or emptied tests and test-runner config changes aren't caught.
- **New `stop-gate` hook.** When the agent tries to finish, it runs `check.sh` and keeps the agent working while it fails, at most 3 times in a row, then tells it to report the work as not verified. It only re-checks when files changed, so a question-and-answer turn costs nothing. Installed for Claude Code, Codex, Cursor (as a follow-up message), Copilot and Gemini CLI.
- **New `sense-hook` (continuous checks).** After each edit it runs the `[fast]` checks and sends back only the failures, trimmed to 40 lines, when your Profile says "continuous" (or in Strict mode). Installed for Claude Code, Codex, Cursor, Copilot, Gemini CLI and Augment. With the format hook too, Claude Code gets one entry that formats, then checks.
- Each tool's hook support was checked against its official docs; [supported-tools.md](docs/supported-tools.md) has new columns for post-edit feedback, blocking stop and question UI, each linked to the doc page. Tools without a documented hook get a note and the verify-skill and pre-commit fallback. When a project already has its own `checks.conf`, the preview warns that these hooks will run it.

### Installer
- **New presets `harness-lite`** (kickoff, harness-setup, stop-gate, anti-cheat) **and `harness-full`** (everything). The `recommended`, `minimal` and `everything` presets are unchanged.
- **`--list-components`** lists every component and preset; the help and the guided steps read the presets from the manifest.
- **Optional Harness Profile step** in the guided steps, which pre-fills `.agent-kit/harness.conf`. Skip it and the agent offers to ask at the first task.

### Fixes
- **Windsurf is now Devin Desktop,** which reads hooks from `.devin/hooks.v1.json`. The kit now installs the stop-gate and continuous checks there. Its hook input doesn't document the edited file, so the format hook for Windsurf is no longer installed, and updating removes the entry kit 1.2 wrote in the old `.devin/hooks.json`. The secret-guard note explains that Devin Local's own file tools don't honour ignore files.
- **Projects reached through a symlink** (such as anything under `/tmp` on macOS, or a project folder linked from another disk) can be updated and uninstalled again. Kit 1.2 recorded the folders it created relative to the symlinked path, so the next run refused its own record as untrusted; 1.3.0 records real paths and repairs such records when they point inside the project.
- **Cline's secret-guard note** now matches its docs: `.clineignore` is being deprecated and doesn't block reads; use Cline's PreToolUse guard hook or its "Block Ignored File Access" plugin.

### Internal
- The CLI tests no longer depend on what's installed in your home folder.

## 1.2.3 — 2026-10-09

### Fixes
- **Upgrading with plans in `docs/plans/`:** the preview now says that new plans go to `.agent-kit/plans/` and gives the one line to add to Workflow Preferences to keep using `docs/plans/`. It stays quiet once the project (or the answers being installed) says where plans go.
- **GUI scan:** long labels such as `.claude/settings.json` no longer run into their value.

## 1.2.2 — 2026-10-09

### Fixes
- **Installer backups stay out of git.** Project installs now add `.agent-kit/.gitignore` with `backup/`, so committing `.agent-kit/` doesn't also commit the copies of your files the installer made. An existing `.agent-kit/.gitignore` is left as it is.

### Internal
- A test checks that every rulebook section the block, skills and agents cite (§2, §8, …) exists, so renumbering `RULES.md` can't silently break them.
- CI fails if this repo's own kit install is out of date with `kit/`.

## 1.2.1 — 2026-10-09

### Fixes
- **The installer's scan no longer shows a "docs/" row.** Since 1.2.0 the kit installs nothing under `docs/`, so whether a project has that folder doesn't matter.

### Docs
- **The README credits its sources in a Credits section,** each with a link and what the kit took from it: Boris Cherny, Matt Pocock's skills, the Karpathy guidelines, Superpowers, Addy Osmani's agent-skills and Anthropic's frontend-design.

## 1.2.0 — 2026-10-09

### Leaner for every session
- **The always-on rules are now about 600 tokens instead of about 7,000.** The kit block in `AGENTS.md` carries the core rules inline as pass/fail lines (before coding, while coding, and what "done" means), and no longer `@`-imports the whole rulebook into every Claude Code session. Tools without `@`-imports used to get only a pointer; now every tool gets the same rules.
- **The rulebook is reference.** Skills and agents open the one section they need (§2 workflow, §8 review checklist, §9 debugging, …). Rules repeated in the skills, the block or the plan template were removed from it, so each rule lives in one place; it is half its old size. The setup notes for humans moved to [docs/working-habits.md](docs/working-habits.md), and they are no longer installed into projects.
- **`check.sh` prints only failures,** each with its command and output. A passing run is one line: `checks passed: lint, test`.

### Out of your docs/ folder
- **The kit's files now live in `.agent-kit/`:** `RULES.md`, `plan-template.md` and `agents/` move there from `docs/agent-engineering/`, and the feature skill writes plans to `.agent-kit/plans/` by default. Nothing the kit installs goes in `docs/` any more, so a project's own docs folder (or docs site) stays its own.
- **Updating from 1.0 or 1.1 moves them for you.** The old copies are removed if you haven't edited them, along with `docs/` folders the kit created that are now empty. Existing plans in `docs/plans/` stay where they are; add `- Plans: docs/plans/` to Workflow Preferences to keep using that folder.

## 1.1.0 — 2026-10-09

### Install with your AI agent
- **A copy-paste prompt** (top of the README) lets your coding agent install the kit. It follows [docs/install-with-an-agent.md](docs/install-with-an-agent.md): it works out the stack, commands, folders, conventions and team rules from the project itself, shows you what it found and where, asks only what the code can't tell it, and runs the installer with your approval. Every fact must come from a file or a command; nothing is guessed.
- **New CLI flags** so an agent (or a script) never needs the interactive installer: `--checks <file>` sets the pre-commit commands, and `--resolve <path>=<choice>` picks keep / kit / kit-new for one conflicting file.

### Skills
- **Renamed to avoid clashing with built-in commands:** `fix` is now `quick-fix` (GitHub Copilot Chat has a built-in `/fix`), and `verify` is now `verify-change` (a project `verify` skill would replace Claude Code's built-in `/verify`). Update removes the old skills; the old ids still work in `--components`.
- **Work in projects without tests, git or CI:** the skills and the verifier say what to do instead (an observable check, the list of changed files, what couldn't be verified) rather than stopping or pretending.
- **Workflow Preferences:** an optional section in the project part of `AGENTS.md` (where plans go, test policy, commit style, when to ask first). Every skill reads it before its own defaults; the installer form and wizard have a field for it.

### Fixes
- Updating an install whose skills were renamed no longer reports the install record as untrusted.

## 1.0.0 — 2026-10-09

First public release.

### Kit
- **Engineering rules:** one rulebook (`docs/agent-engineering/RULES.md`) covering planning, simplicity, surgical changes, verification, security, an anti-slop checklist and a definition of done, switched on by a short marked block in `AGENTS.md`.
- **Plan template** with must-haves, no-gos, rabbit holes and a binary "Done When"; the `feature` skill writes plans to `docs/plans/` so work resumes across sessions and tools.
- **Agents:** `code-explorer`, `code-architect`, `verifier`, `code-simplifier`, `test-analyzer`, `silent-failure-hunter`, `security-reviewer`, and optional `frontend-reviewer` (pre-selected when a frontend stack is detected).
- **Skills:** `feature`, `fix`, `verify`, `ship`, `learn`, `project-conventions`, written in neutral wording so they read correctly in any tool.
- **Auto-format hook** (`.agent-kit/format.mjs`, run by Node, so it works on Windows) and a **secret guard** that keeps agents out of `.env` files and `secrets/`.
- **Optional pre-commit checks** (`checks`, in the Everything preset): `.agent-kit/check.sh` runs the commands in `.agent-kit/checks.conf` and refuses commits that change protected files.
- Follows Matt Pocock's conventions (`GLOSSARY.md`, with `CONTEXT.md` still recognized) and respects a project's `DESIGN.md`.

### Every AI coding tool
- **Pick your tools:** Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Antigravity, Grok Build, Windsurf / Devin Desktop, Kiro, opencode, Kilo Code, Junie, Augment, Cline, Zed, Amp, Warp, Aider, or any agent that reads `AGENTS.md`. Tools used in the project are pre-selected. See [docs/supported-tools.md](docs/supported-tools.md).
- **`AGENTS.md` is the hub.** Claude Code gets a one-line `@AGENTS.md` import in `CLAUDE.md`; Gemini CLI gets `AGENTS.md` added to `context.fileName`, keeping `GEMINI.md`.
- **Written once, rendered per tool:** skills go to `.agents/skills/` and to a tool's own folder only where needed; agents are rendered into each tool's format (Markdown variants and Codex TOML), with read-only agents marked using each tool's documented field. Tools without sub-agents follow `docs/agent-engineering/agents/<name>.md` instead.
- Only behaviour the tools' own docs describe is used; anything else is a note in the preview with the exact steps.

### Installer
- **Runs with `npx agent-engineering-kit`.** Nothing to clone; about 100 kB with no dependencies.
- **Three front ends on one core:** a local GUI, a terminal wizard (`--terminal`, used automatically over SSH) and a scriptable CLI (`--tools`, `--preset`, `--components`, `--dry-run`, `--yes`, `--uninstall`, `--list-tools`).
- **Installs anywhere:** into any project for any of the tools, or globally into `~/.claude` for Claude Code.
- **Choose and preview:** pick tools and components with presets and dependency handling, add optional project info, then review a dry-run preview with diffs, the tools that read each file, and a choice per conflict.
- **Merges without overwriting:** JSON settings get format-preserving text edits; `AGENTS.md`, `CLAUDE.md` and ignore files get marked blocks.
- **Reversible:** backups, an install record, update, add or remove tools and components (shared files stay while a tool still needs them), and an uninstall that keeps your edits.
- **Hardened against untrusted projects:** path-safety checks, the install record validated (paths, backups and JSON entries), atomic exclusive writes, a git hook written only when everything it runs comes from the kit, and a token-protected localhost server with a strict CSP.

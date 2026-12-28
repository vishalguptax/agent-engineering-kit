# How the installer works

This page is about installing. What happens afterwards, while your agent works, is on [the website, as flowcharts](https://dayonekit.vishalg.in/architecture/).

The installer puts the contents of [`kit/`](../kit) into a project (or `~/.claude` for Claude Code) without breaking or silently overwriting what's already there, in the format of each AI tool you pick. It reads the kit's files live, so edits to `kit/` show up the next time you run it.

## Five ways to run it

| You have | Run |
|---|---|
| An AI coding agent | Paste the prompt from the [README](../README.md#quick-start). The agent follows [install-with-an-agent.md](install-with-an-agent.md): it gathers the project details from evidence, confirms them with you, and runs the CLI below. |
| A terminal | `npx dayonekit` in your project folder: the quick setup. |
| A terminal, without Node.js | `curl -fsSL https://dayonekit.vishalg.in/install.sh \| bash` in your project folder, or `irm https://dayonekit.vishalg.in/install.ps1 \| iex` in PowerShell: the same setup. |
| A terminal, and you want every choice | `npx dayonekit --terminal`, or **Customize…** in the quick setup. |
| A script or CI | `npx dayonekit --target ./my-app --tools claude-code,codex --preset recommended --yes` |

From a clone of this repo, use `node installer/dist/index.js` in place of `npx dayonekit`.

All of them use the same core logic, so they behave identically.

### Without Node.js

`install.sh` finds your system, downloads the DayOneKit program for it from the GitHub release, checks its SHA-256 against the release's `SHA256SUMS`, and puts it in `~/.dayonekit/bin`. Then it starts the setup in the current folder. It uses no `sudo` and doesn't edit your shell profile; if `~/.local/bin` is already on your `PATH`, it adds a `dayonekit` command there. `install.ps1` does the same in PowerShell on Windows, without changing your `PATH`.

- **Flags** go after `-s --`: `curl -fsSL https://dayonekit.vishalg.in/install.sh | bash -s -- --target . --preset recommended --yes`. In PowerShell: `& ([scriptblock]::Create((irm https://dayonekit.vishalg.in/install.ps1))) --target . --preset recommended --yes`.
- **To read it first:** `curl -fsSLO https://dayonekit.vishalg.in/install.sh`, open the file, then `bash install.sh`. In PowerShell, `irm https://dayonekit.vishalg.in/install.ps1` alone prints the script.
- **Settings:** `DAYONEKIT_VERSION` picks a version, `DAYONEKIT_HOME` another folder, and `DAYONEKIT_DOWNLOAD_URL` a mirror with the release files.
- **Systems:** macOS and Linux (including Alpine, which needs `apk add libstdc++`) on x64 and arm64, and Windows x64 in PowerShell or Git Bash. On Windows, the checks, and the hooks without Node.js, also need [Git for Windows](https://git-scm.com/download/win), because they are `sh` scripts. On Windows on ARM, use `npx dayonekit`.
- **Hooks:** when the computer that installs has no Node.js, the hook entries call `.dayonekit/run.sh`. It runs the hook with Node if a teammate has it, or else with the DayOneKit program. On a computer with neither, the hook lets the agent go on; Claude Code then tells you that the stop-gate didn't check the work.
- **To update,** run the same command again. **To remove the program,** delete `~/.dayonekit`, and `~/.local/bin/dayonekit` if it links there; projects keep working, except for their hooks on computers without Node.js.

### Flags

```
--target <path>          Install into this project folder
--global                 Install into ~/.claude, or $CLAUDE_CONFIG_DIR when set (Claude Code only; applies to all your projects)
--preset <name>          recommended | minimal | full
                         (default: recommended, or what is already installed when updating)
--components a,b,c       Exact components (dependencies are added automatically)
--tools a,b,c            AI tools to install for (default: the ones the project uses,
                         or the ones from the last install). --list-tools shows the ids.
--dry-run                Show what would change; write nothing
--yes                    Don't ask for confirmation
--on-conflict <choice>   keep (default) | kit | kit-new, for files that differ from the kit
--resolve <path>=<choice>  The choice for one conflicting file; repeat for more
--checks <file>          Commands for the pre-commit checks, one "name: command" per line,
                         under [fast] (lint, type-check) or [gate] (tests, build)
--project-info <file>    Markdown describing your project, added to AGENTS.md once,
                         outside the kit's block (it stays yours)
--uninstall              Undo the kit's changes using the install record
--terminal               Every choice, step by step (instead of the quick setup)
--list-tools             Show the supported AI tools and what each one gets
--list-components        Show every component and preset
--version                Show the version
```

Exit codes: `0` done or nothing to do, `1` stopped (error, blocker, or you said no), `2` bad flags.

## The setup, step by step

**Quick setup** (`npx dayonekit`, `install.sh` or `install.ps1`, in your project folder):
1. **What it found:** the AI tools the project uses (files such as `.cursor/`, `.codex/`, `CLAUDE.md`; tools only installed on this computer aren't assumed), the stack, and check commands from your scripts.
2. **What it will install:** the Recommended set (plus the frontend reviewer when a frontend stack is found) and how many files it creates, merges or updates. Files that differ from the kit's version are kept, and the count says so.
3. **One choice:** **Install** (Enter), **Customize…**, **Show the changes first** (every file with its stamp and diff, then a yes/no), or **Cancel**. Nothing is written before this answer.
4. **Done:** what changed, where the backup is, and the steps the installer doesn't do itself (installing Matt Pocock's skills, restarting your tools, filling in the project section of `AGENTS.md`).

If the kit is already installed, the choice is **Update** (Enter), **Customize…**, **Uninstall** or **Cancel**. Run from your home folder, it goes straight to the guided steps, which ask for a project folder.

**Guided steps** (**Customize…** or `--terminal`), as numbered prompts:
1. **Where it goes:** a project folder (type a path; Enter keeps the current one), or `~/.claude` for all your projects (Claude Code only).
2. **What's already there:** a scan of `.claude/`, `settings.json`, skills, agents, `CLAUDE.md`, `AGENTS.md`, the glossary, git status, the stack, the AI tools and Matt Pocock's skills. If the kit is installed: update, add or remove parts or tools, or uninstall.
3. **AI tools** (project installs): toggle by number; `?8` shows what tool 8 gets.
4. **Preset:** the presets from the manifest (Recommended, Minimal, Full). The older names `everything`, `harness-lite` and `harness-full` still work with `--preset`.
5. **Components:** toggle by number; `?6` explains component 6. Dependencies are added for you, and you can't remove one another selected part needs.
6. **About your project** (optional): what it does, stack, commands, key folders, conventions, do/don't, workflow preferences and notes, pre-filled from `package.json`, lockfiles and `Makefile`. Then the pre-commit check commands (sorted into `[fast]` and `[gate]`) if you chose them, and the Harness Profile (4 questions, optional) if you chose a part that reads it.
7. **Preview:** every file with its stamp (CREATE, MERGE, APPEND, UPDATE, SKIP, CONFLICT, REMOVE) and diff; for each conflict, `k` keep mine, `u` use the kit's (yours is backed up), or `s` save the kit's as `<name>.kit-new`.
8. **Confirm, then done.**

## Where things go

`AGENTS.md` is the hub: almost every tool reads it. Everything else the kit owns lives in `.dayonekit/`, so your `docs/` folder stays yours. The kit block in `AGENTS.md` holds the always-on rules (about 700 tokens, loaded in every session; tests keep it under 1k and within 150 tokens of 1.2.3); the rulebook is reference that skills and agents open one section at a time. Each tool then gets its own files only where it can't read a shared one:

```
AGENTS.md                              kit block (marked) + your project section
CLAUDE.md                              Claude Code only: a marked block containing @AGENTS.md
.agents/skills/<name>/SKILL.md         skills, shared by most tools
.claude/skills, .kiro/skills, ...      only for tools that don't read .agents/skills
.claude/agents, .codex/agents/*.toml,  agents, in each tool's format
  .gemini/agents, .github/agents, ...
.dayonekit/RULES.md                    the rulebook (reference, read a section at a time)
.dayonekit/plan-template.md
.dayonekit/agents/*.md                 each agent's instructions, for tools without sub-agents
.dayonekit/plans/                      your plans, written by the feature skill (yours to keep)
.dayonekit/verify.md                   how to start and exercise your project, saved by verify-change
                                       once you approve it (yours to keep)
.dayonekit/                            also install.json, backup/, format.mjs, .gitignore (keeps
                                       backup/ out of git), and (optional) check.sh, checks.conf,
                                       protected
```

**Choosing shared folders.** Each tool profile lists the skill and agent folders the tool reads, preferred first. Tools are processed in a fixed order: a tool that already reads a chosen folder is covered; otherwise its preferred folder is added. The same choices always give the same layout. Some tools read several folders (Cursor reads `.claude/skills` and `.agents/skills`), so with certain combinations they list a kit skill twice; the copies are byte-identical, and the preview says which tool is affected.

**Agent formats.** The kit's agents have one canonical frontmatter (`name`, `description`, `access: read-only|edit`). Each format keeps only the fields its tool documents: Claude Code gets a tool list, Cursor `readonly`, opencode and Kilo `permission.edit: deny`, and Codex a TOML file (Codex ignores `sandbox_mode` in an agent file, so for Codex the agent's own instructions are the read-only safeguard). Tools without sub-agents read `.dayonekit/agents/<name>.md` when a skill says "use the X agent".

The full per-tool table is in [supported-tools.md](supported-tools.md).

## Your tool's own built-ins

Several tools now ship commands that overlap parts of the kit. They work alongside it; this is when to use which.

| Tool | Built-in | Kit part it overlaps | Use |
|---|---|---|---|
| Claude Code | `/code-review` | reviewer agents | Either. `/code-review` follows the kit's `REVIEW.md` block (review-policy) |
| Claude Code | `/simplify`, `/verify` | code-simplifier, verify-change | `/verify` runs your app; verify-change runs your project's checks too. Use both before a PR |
| Claude Code, Codex | `/goal` | stop-gate | The stop-gate is a hook, so it applies even without a goal set |
| Codex, Copilot CLI, Junie, Cursor | `/review` | reviewer agents | Either. Codex's GitHub review reads `AGENTS.md`; Copilot's code review reads `REVIEW.md` |
| Cursor | Bugbot | reviewer agents | Bugbot reads the kit's `.cursor/BUGBOT.md` block |
| Codex, Copilot CLI | `/plan` | feature skill's plan | Either. The feature skill also keeps the plan in `.dayonekit/plans/` |
| Google Antigravity | `/learn` | learn skill | Both are named learn, and which one `/learn` starts hasn't been checked. The kit's proposes each change for your approval |
| OpenSpec, Kiro specs | spec-driven planning | feature skill's plan | Pick one planning flow per change |

Kilo Code reads only the first 10,000 characters of `REVIEW.md`. The kit's block is about 1,700 characters with its markers and goes after your own text, so keep your own review notes under about 8,000 characters.

## How your files are changed

- **Copies** (agents, skills, rules, hook):
  - A new file is created.
  - An identical file is skipped.
  - A file you've changed is a conflict, and you decide.
  - A file the kit installed earlier that you haven't touched is simply updated.
- **JSON settings** (`.claude/settings.json`, `.cursor/hooks.json`, `.devin/hooks.json`, `.gemini/settings.json`, and for the harness hooks `.codex/hooks.json`, `.github/hooks/dayonekit.json`, `.augment/settings.json`). The kit's entries (deny rules, an after-edit hook, `AGENTS.md` in Gemini's `context.fileName`) are added only if missing; nothing of yours is removed or changed. The edit is made in place as text, so your indentation, line endings and one-line arrays stay as they were. Invalid JSON stops the install with the line and column of the problem, and the file is never overwritten. Fix it, or deselect the parts that change that file.
- **AGENTS.md and CLAUDE.md.** The kit's block goes between `<!-- dayonekit:start -->` and `<!-- dayonekit:end -->`. On a re-run or update, the content between the markers is replaced, never appended twice. CLAUDE.md (only when Claude Code is selected) gets a marked block containing just `@AGENTS.md`, below anything you already have. An update from before 3.0 also replaces the old `agent-engineering-kit` markers.
- **Ignore files** (`.cursorignore`, `.geminiignore`, `.aiderignore`…) get a block between `# dayonekit:start` and `# dayonekit:end`.
- **Project info.** What you type goes above the kit's block in AGENTS.md as a normal section, and it's yours. It's added once (never if a `## Project Overview` heading already exists in AGENTS.md or CLAUDE.md), never changed by re-runs, and never removed by uninstall.
- **Pre-commit checks** (optional). `checks.conf` and `protected` are created once and then belong to you; updates never overwrite them. `check.sh` runs the `[fast]` checks, then the `[gate]` ones (lines before any header count as `[gate]`, so a 1.2 file runs as before); `check.sh --fast <file>` runs only `[fast]`, with `{files}` in a command replaced by the edited files. A section can be limited to a folder: `[gate apps/web]` runs its commands inside `apps/web`, only when something there changed. When no command ran, `check.sh` says "nothing was checked" instead of passing. `check.sh --base <ref>` checks a whole branch with the base branch's own settings, for [CI](ci-gate.md). With the anti-cheat component, `check.sh` also runs `.dayonekit/anti-cheat.sh`. `.git/hooks/pre-commit` is written only when there's no existing pre-commit hook, no `core.hooksPath`, no husky / lefthook / pre-commit framework, and the hooks folder is inside the project. Otherwise, and when the kit is in a subfolder of a repository, the preview shows the one line to add to your own hook.
- **Notifications hook** (optional). An entry for the events that mean you're needed, in `.claude/settings.json` (Claude Code) and `.github/hooks/dayonekit.json` (Copilot CLI). It calls `.dayonekit/notify.mjs`, which starts your system's own sound and notification programs and shows only the status and the folder's name. In a shared project, a teammate can turn it off for themselves with `DAYONEKIT_NOTIFY=off`. It doesn't reach you over SSH. If you also have it in `~/.claude`, only that one runs. Some other tools have their own notifications: in Codex, set `tui.notifications` in `~/.codex/config.toml`; in Cursor, use Settings > General > Notifications; in Gemini CLI, set `general.enableNotifications` in `~/.gemini/settings.json`; in Antigravity, turn on "Enable notifications for agent".
- **Harness hooks** (optional). The stop-gate and continuous checks hooks add an entry to each selected tool's own hook file (`.claude/settings.json`, `.codex/hooks.json`, `.cursor/hooks.json`, `.github/hooks/dayonekit.json`, `.gemini/settings.json`, `.augment/settings.json`), the same way as the format hook; tools without a documented hook get a note. They're per project, so global installs leave them out. With both the format hook and the continuous checks hook, Claude Code gets one entry that formats and then checks, because it runs an event's hooks in parallel.
- **Harness Profile.** `.dayonekit/harness.conf`, if you fill in the Profile step, is created once and never recorded: updates and uninstall never touch it, and neither does a later run with different answers.
- **Global installs** (Claude Code only) put everything under `~/.claude` and rewrite the project-relative paths to point there: the rules import, the rules path inside skills, and the hook command. The preview shows the rewritten text.

**Running the installer twice with the same choices changes nothing, not even the install record.**

## Backups, the install record, and uninstall

- **Backups.** Before writing, every file that will change is copied to `<target>/.dayonekit/backup/<UTC timestamp>/`. The installer never deletes backups, and `.dayonekit/.gitignore` keeps them out of git (they hold copies of your own files).
- **The install record.** `<target>/.dayonekit/install.json` records:
  - the kit version, the components and the tools;
  - every file created or modified, with a hash of how the installer left it, and which components and tools need it;
  - the exact JSON entries it added, so they can be taken out again;
  - the original backup of each modified file;
  - the folders it created.
- **Update.** Re-plans against the current `kit/` files, so you review the changes like any install. Files the kit no longer installs are removed, using the uninstall rules below.
- **Removing a tool or component** removes only what nothing else still needs. `AGENTS.md` and a shared skills folder stay while any selected tool reads them.
- **Uninstall** only touches files listed in the record:
  - A file the kit created that you haven't changed is deleted.
  - A file it modified that you haven't changed is restored from its original backup.
  - A file you've edited since loses only the kit's parts (its marked block, its JSON entries), or is kept as yours.
  - Empty folders the kit created are removed.
- **Installs from the pre-release (Claude-only) installer** are converted on the next run: the old record (`.claude/.kit-install.json`) is read, the kit's block moves from CLAUDE.md to AGENTS.md (CLAUDE.md keeps a marked `@AGENTS.md` import), and the rulebook moves to `.dayonekit/RULES.md`. Files you edited are kept or shown as conflicts, and everything appears in the preview first.
- **Installs from 1.0 and 1.1** had the rulebook, plan template and agent instructions in `docs/agent-engineering/`. Update moves them to `.dayonekit/` and removes the old copies you haven't edited (an edited one is kept as yours), plus any `docs/` folders the kit created that are now empty. Plans you wrote in `docs/plans/` are not moved; the preview reminds you to keep them there by adding `- Plans: docs/plans/` to Workflow Preferences, or move them yourself.

## Safety

- **It writes only inside the chosen folder** (or `~/.claude`). Every path is resolved and checked:
  - no `..` escapes;
  - no symlinked folders leading outside;
  - it never reads or writes through a symlink.

  Files are written via a fresh, exclusive temp file and renamed into place.
- **The install record is treated as untrusted**, because a cloned repo could ship a forged one. Every path in it must be one the installer could have written for some tool and component, every JSON entry it says the kit added must be one the kit actually writes, and backups must live under `.dayonekit/backup/` (or the pre-release `.claude/.kit-backup/`). `.git/` paths are accepted only as files the kit created, never restored from a backup. Otherwise the installer refuses to act and explains why.
- **It touches nothing it shouldn't.** It never deletes files it didn't create, makes no network calls, and never runs plugin or package-manager commands. The only external commands it runs are read-only `git` queries (`status`, `rev-parse`, `config core.hooksPath`).
- **Git hooks only for the kit's own code.** Git never lets a cloned repo install hooks, and neither does the installer on its behalf: it writes `.git/hooks/pre-commit` only when `.dayonekit/check.sh` and `checks.conf` come from the kit. If the project already has its own, you get the line to add after reading them. A hook is recognised as the kit's by its exact content, never by the install record, and uninstall leaves any other hook alone.
- **The format hook runs your project's formatter,** the same trust you give a project when you let an agent edit it. In a project you don't trust, a global install would run that project's formatter (e.g. its `node_modules/.bin/prettier`) when an agent edits a file there.
- **No server, no network.** The installer runs entirely in your terminal; since 1.3.0 there's no local web server or browser page.

## Known limitations

- **Windows is not yet tested by hand.** The code paths exist: no chmod, and Node hooks (no bash needed). The optional pre-commit check uses `sh`, which Git for Windows includes.
- **Only Claude Code has been run end to end.** The other tools' files follow their official docs (linked in [supported-tools.md](supported-tools.md)) and are checked by format tests, but haven't been loaded by each tool here.
- **Global installs are Claude Code only.** Other tools would need the whole home folder as the write root, which would weaken the containment checks.
- **Symlinked files stop the install.** If CLAUDE.md (or another target file) is a symlink, the installer won't write through it. The preview explains which file; deselect the parts that write it, or replace the symlink with a real file.

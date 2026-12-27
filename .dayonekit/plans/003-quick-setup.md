# Plan 003: Quick terminal setup replaces the browser GUI

> Written for the feature skill. Ships in the same release as plan 002 (1.3.0), per the user's choice.
> Status: Done (2026-12-08). Approved by choosing the "Remove GUI, quick terminal setup" option and its preview; the arrow-key look by a second choice.

## Problem
The browser installer is hard to use (8 screens) and unreliable: its local server shuts itself down when it misses heartbeats, which browsers throttle in background tabs, so scanning, filling in suggestions and previewing stop working mid-flow. It is also a second front end to build, test and check in a browser on every release.

## Design
- **Default (`npx agent-engineering-kit`, interactive terminal):** a quick setup for the current folder:
  1. One screen of what was detected: tools, stack, suggested checks.
  2. The plan in one line: the Recommended set and counts (created, merged, conflicts kept).
  3. One choice: Install (Enter) · Customize… · Show the changes first · Cancel.
  4. The result and next steps.
- **Already installed:** Update (Enter) · Customize… · Uninstall · Cancel.
- **Customize…** hands over to the existing guided wizard (folder or global, tools, preset, components, project info, checks, Harness Profile, per-file conflicts).
- **The home folder, or a folder that can't be scanned:** goes straight to the guided wizard, which asks for a folder.
- **Flags are unchanged.** `--terminal` opens the guided wizard directly. `--no-open` is still accepted, so old scripts don't break, and does nothing.
- **Removed:** `installer/ui/`, `installer/src/server/`, their tests, the root `DESIGN.md` (the GUI's design system) and its sync test; `installer/ui` leaves the npm package.
- **Docs:** README, how-it-works, CONTRIBUTING, `installer/README.md`, AGENTS.md (project part), the website's install text, and CHANGELOG 1.3.0.

## Requirements
- R1 (Must): With no flags in an interactive terminal, Enter installs the Recommended set into the current folder; nothing is written before that answer.
- R2 (Must): "Show the changes first" prints the full plan, then asks to confirm.
- R3 (Must): Conflicting files are kept by default and the summary says how many; Customize decides per file.
- R4 (Must): An existing install offers Update by default; nothing to change → says so.
- R5 (Must): Cancel and end of input write nothing.
- R6 (Must): No browser, server or network code remains; no new dependencies.
- R7 (Must): Every flag keeps working (`--no-open` accepted).

## No-Gos
- No new front end; no change to the core (plan, apply, record, uninstall).

## Done When
- Wizard tests: Enter installs Recommended; Show changes → confirm; Cancel writes nothing; Customize reaches the guided steps; an existing install updates; the home folder goes to the guided wizard; conflicts are kept and counted.
- `--no-open` still parses; `--help` no longer mentions a GUI or browser.
- `git grep` finds no GUI/browser installer references outside CHANGELOG history and plans.
- `npm test` (root), `npm run typecheck`, `npm run build`; dist, generated docs and site rebuilt; CI self-install dry run says "Nothing to change".

## Build log
- 2026-12-08: Built. `runSetup` quick flow (`src/wizard.ts`); browser GUI removed (`installer/ui/`, `src/server/`, their tests, root `DESIGN.md` + sync test; `installer/ui` out of the npm package); `--no-open` kept as a no-op. Mid-build the user asked for a polished terminal look: new `src/ui.ts` with an interactive renderer (gutter, symbols, colour, arrow-key select/multiselect with group headings and the focused item explained, yes/no, line editor, closing box, Esc/Ctrl+C cancel with the terminal restored) and a plain renderer that reproduces the numbered prompts exactly (pipes, CI, TERM=dumb); NO_COLOR honoured. Same release: `ship` → `ship-change` (Claude Code's built-in /ship blocks a project /ship), Windsurf → Devin `.devin/hooks.v1.json` stop/sense hooks (format hook now a note; the 1.2 `.devin/hooks.json` entry is removed on update), Cline secret-guard note per its docs. Found and fixed in testing: the quick setup hid a forged-record error behind the guided steps; summary lines and commands were cut off (now wrapped, commands on their own line); width 0 from pseudo-terminals. Verified: scenario tests for every path (plain and interactive, by keypresses), plus real pseudo-terminal runs of the built binary: quick install, re-run, repair, uninstall, guided install with the Profile, cancel.

---
name: setup-project
description: Fit the kit to this project after installing it - scan the code, then propose the AGENTS.md project section, check commands, kit parts to add or remove, and how the agent should work (the Harness Profile) - and save only what the user approves. Use when the user asks to set up the kit or change its settings, right after an install, or when they accept the kickoff offer to set up a Profile. Not for creating a new app; that's new-project.
---

# Set up the project — scan, propose, save what's approved

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** section, take priority over the steps below. Setup describes the project as it is. **Never change the project's code during setup.**

If the user wants only their work preferences changed, do just the preference parts of steps 2 and 3.

## 1. Scan (no edits)
- Use the **project-conventions** skill to find the stack, the real commands and the conventions. For a large codebase, use the **code-explorer** agent for the areas that matter.
- Read what's already set up: `AGENTS.md`, `.dayonekit/install.json` (installed parts, tools, `kitVersion`), `.dayonekit/checks.conf`, and the Profile (`## Harness Profile` in `AGENTS.md`, `.dayonekit/harness.conf`).
- If the folder has no code yet, stop and suggest the **new-project** skill.

## 2. Propose in one message
Leave out any part with nothing to change. For each item, name the file it came from. If you couldn't find something, say so; don't guess.

1. **Project section** of `AGENTS.md` (Appendix A in `.dayonekit/RULES.md` has the format): the exact text. If one exists, show specific edits; never rewrite it.
2. **Check commands** for `.dayonekit/checks.conf`, one `name: command` per line: quick ones under `[fast]`, slow ones under `[gate]`. They need the `checks` part, which also adds a pre-commit hook that blocks a commit when they fail: say so.
3. **Kit parts** to add or remove, only where the project gives a reason, for example `frontend-reviewer` for a UI, or `checks` when there are commands to run. Suggest a project-specific skill only for a repeated process you found written down, such as a release procedure.
4. **Better patterns**, only if you found a real problem: at most 3, and none is a normal answer. For each, give the problem it causes today with a file as proof, the change, its **Risk** (what could break), its **Effort** (small, medium or large, and the files affected), and your recommendation. The first option is always "Keep the current pattern". A difference in taste isn't a problem.
5. **Preferences:** ask at most 5 questions, only those the project or the Profile doesn't already answer. If only `harness.conf` exists, write the `AGENTS.md` section from it and ask nothing. Each question has 2–4 options; mark one **Recommended**, with a one-line reason from step 1. If your tool has a question tool, use it; otherwise number the options.

| Setting | Options (default first) |
|---|---|
| **Ask policy** | Ask at kickoff only, for non-trivial work · Ask at kickoff for everything non-trivial, even when the Profile decides · Never ask, use the Profile |
| **Default mode** | Standard (feature workflow) · Quick (quick-fix) · Strict (feature workflow, all reviewers, checks after every edit) |
| **Execution** | Single session (cheapest) · Sub-agents for independent slices (faster, more tokens) · Fresh session per plan (a handoff file and a ready-to-paste prompt) |
| **Verification** | Final gate only (saves tokens; good for frontier models) · Continuous: quick checks after every edit (for cheaper models or risky code) |
| **Always ask before** | Always: destructive commands, dependency changes, pushing. Offer to add more (deleting files, migrations, public API changes) |

End with: approve all, approve some (which numbers), or change something.

## 3. Apply only what was approved
Without a yes, change nothing. Approving one item doesn't approve the others.

- **Project section:** save the approved text in `AGENTS.md`, outside the kit's marked block.
- **Checks:** Run each check command once, with the user's OK, before saving it. If it fails today, report it and leave it out. Skip any that deploys, publishes or changes data.
- **Parts:** change them with the installer, never by hand. `--components` replaces the current choice, so list every part to keep plus the new ones. Use the installed version, so setup isn't also an update:
  ```sh
  npx dayonekit@<kitVersion> --target . --components <full list> --dry-run
  ```
  Show the preview, then run it with `--yes` instead of `--dry-run`. Pass new check commands as a file with `--checks <file>`; if `checks.conf` already exists, edit it directly. Without Node.js, use `~/.dayonekit/bin/dayonekit`. If neither works or there's no network, print the command for the user. If `install.json` is missing, the kit was copied by hand or installed for all projects: say so, and skip this item.
- **Better pattern:** add one line to **Conventions** in `AGENTS.md` for new code. Moving existing code to it is separate work: offer it as its own task with the **feature** skill.
- **New skill:** Don't write a new skill or agent unless the user approved that one.
- **Preferences:** save both files together. In `AGENTS.md`, outside the kit's marked block, next to **Workflow Preferences**:
  ```md
  ## Harness Profile
  - Ask policy: kickoff only, non-trivial work
  - Default mode: Standard
  - Execution: single session; offer sub-agents when slices are independent
  - Verification: final gate
  - Always ask before: deleting files, adding dependencies, migrations, pushing
  ```
  And the same choices in `.dayonekit/harness.conf`, for the hooks. Keep every key; values are lowercase:
   ```text
   # Harness Profile for the kit's hooks. The same choices are in AGENTS.md under "## Harness Profile".
   ask: kickoff            # kickoff | always | never
   mode: standard          # quick | standard | strict
   execution: single       # single | parallel | fresh
   verification: final     # final | continuous
   ```

## 4. Report
What changed, what was left out and why, and what you couldn't verify. Say that these files belong in Git, that kit updates keep them, and that running this skill again proposes only what's different.

When you may ask, and how: §11 of `.dayonekit/RULES.md`. This setup is the one time you may ask more than 3 questions.

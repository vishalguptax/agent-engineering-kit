---
name: harness-setup
description: Set up how the agent works in this project - when it asks, the default mode, single session vs sub-agents vs fresh sessions, when checks run, and what it must always ask before - by asking the user once and saving the answers as the Harness Profile. Use only when the user asks (e.g. "set up my harness", "change my harness settings") or accepts the kickoff offer to set up a Profile.
---

# Harness setup — ask once, remember for this project

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** section, take priority over the steps below.

This runs once per project. Afterwards the agent follows the Profile and doesn't ask these questions again, until the user asks to change it.

## 1. Look before asking (no edits)
- Read `AGENTS.md` (a `## Harness Profile` section may already exist) and `.agent-kit/harness.conf` (the installer may have pre-filled it). If both exist, show the current Profile and ask only what the user wants to change.
- If only `harness.conf` exists, write the `AGENTS.md` section from it (step 3) and show it; ask nothing else unless the user wants changes.
- Look at the repo for evidence for each recommendation: project size, test suite speed (`.agent-kit/checks.conf`), CI, how risky the code is (payments, auth, migrations), how many independent modules there are.

## 2. Ask (at most 5 questions, in at most 2 batches)
Ask the questions below. If your tool has a question tool, use it; otherwise ask in plain text with numbered options. Each question has 2–4 options; mark one **Recommended** with a one-line reason from what you found in step 1. Skip a question the repo or the user has already answered.

| Setting | Options (default first) |
|---|---|
| **Ask policy** | Ask at kickoff only, for non-trivial work · Ask at kickoff for everything non-trivial, even when the Profile decides · Never ask, use the Profile |
| **Default mode** | Standard (feature workflow) · Quick (quick-fix) · Strict (feature workflow, all reviewers, checks after every edit) |
| **Execution** | Single session (cheapest) · Sub-agents for independent slices (faster, more tokens) · Fresh session per plan (a handoff file and a ready-to-paste prompt) |
| **Verification** | Final gate only (saves tokens; good for frontier models) · Continuous: quick checks after every edit (for cheaper models or risky code) |
| **Always ask before** | Always: destructive commands, dependency changes, pushing. Offer to add more (deleting files, migrations, public API changes) |

## 3. Save the Profile (both files, together)
1. In `AGENTS.md`, outside the kit's marked block, next to **Workflow Preferences**, write or replace:
   ```md
   ## Harness Profile
   - Ask policy: kickoff only, non-trivial work
   - Default mode: Standard
   - Execution: single session; offer sub-agents when slices are independent
   - Verification: final gate
   - Always ask before: deleting files, adding dependencies, migrations, pushing
   ```
2. Write `.agent-kit/harness.conf` with the same choices, for the hooks. Keep every key; values are lowercase:
   ```text
   # Harness Profile for the kit's hooks. The same choices are in AGENTS.md under "## Harness Profile".
   ask: kickoff            # kickoff | always | never
   mode: standard          # quick | standard | strict
   execution: single       # single | parallel | fresh
   verification: final     # final | continuous
   ```
   Commit it: the Profile belongs to the project, and the installer never overwrites or removes it.
3. Show both and say how to change them later: ask for the harness-setup skill again, or edit either file (keep them in sync).

When you may ask, and how: §11 of `.agent-kit/RULES.md`. This setup is the one time you may ask more than 3 questions.

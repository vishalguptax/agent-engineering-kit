---
name: kickoff
description: At the start of non-trivial work, agree with the user how it will be done - mode, single session vs sub-agents vs a fresh session, and when checks run - in one short message, asking only what the project's Harness Profile doesn't already decide. Use before the first edit of any feature or change across several modules; never for trivial tasks.
---

# Kickoff — agree how the work is done, in one message

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** and **Harness Profile** sections, take priority over the steps below.

**Skip this skill** for trivial work (a typo, a one-line fix, a question): just do it. "Non-trivial" means anything over the limit in step 1 of the **quick-fix** skill.

## 1. Read the Profile (no edits)
- Read the `## Harness Profile` section in `AGENTS.md`, or `.dayonekit/harness.conf` if there's no section.
- **Ask policy "never"**, or the Profile already decides every question below: don't ask. Say in one line what you'll do ("Standard mode, single session, final gate: per your Profile") and start.
- **Ask policy "always"**: ask the questions below even when the Profile decides them, with the Profile's choice as the **Recommended** option.
- **No Profile yet:** use the defaults (Standard, single session, final gate), and add one option to your message: "Set up a Profile for this project (5 quick questions, asked once)". If the user picks it, use the **setup-project** skill. If they decline, don't offer it again in this session.

## 2. Send **one** message, before any edit
1. **What I understood:** the goal in one line, and your size estimate (files and modules touched).
2. **Up to 3 questions,** only those whose answer changes the work. Each has 2–4 options; each option shows its speed and token cost; one is marked **Recommended** with a one-line reason. If your tool has a question tool, use it; otherwise use plain text with numbered options.
3. **A last option:** "Use my Profile defaults and go."

The questions to choose from (at most 3):
- **What are you starting?** Only when the request doesn't show it: New project (the **new-project** skill) · New module or package (the feature skill, copying its neighbours) · Feature (the feature skill) · Fix (the quick-fix skill).
- **Mode:** Quick (the quick-fix skill: fastest, fewest tokens) · Standard (the feature skill) · Strict (the feature skill, every reviewer, and continuous checks: slowest, most tokens, safest for risky code) · Hand it over (the **factory** skill, if installed: you approve the spec, the agent does the rest and brings proof). Never recommend Hand it over; the user chooses it.
- **Execution:**
  - Single session: cheapest; slowest on big tasks.
  - Sub-agents in parallel: faster wall-clock, more tokens. Offer it only when the slices touch different files.
  - Fresh session: best when this context is already heavy or the task is long. You write a handoff file and a ready-to-paste prompt (step 4).
- **Verification:** Final gate only (fewest tokens) · Continuous: quick checks after every edit (catches mistakes early; costs tokens on every edit). Offer Continuous only if `.dayonekit/sense.mjs` exists; without it, Strict means every reviewer, and checks run at the end.
- **Pattern:** only when this task would build on a pattern that causes a real problem. Name the problem, the better option, and its risk and effort; the other option is to keep the current pattern.
- **Scope:** only when the request is ambiguous: one focused question.

If the user answers "remember this for this project", update both Profile files (`## Harness Profile` in `AGENTS.md` and `.dayonekit/harness.conf`) with their OK.

## 3. Apply the answers
- **Strict:** while the task runs, set `mode: strict` in `.dayonekit/harness.conf` (create the file with that one line if it doesn't exist), so the after-edit checks run; put the file back as it was when the task is done.
- **Continuous** (for this task only): set `verification: continuous` the same way, and restore it afterwards.
- **Sub-agents:** split the plan's slices across at most 3–5 sub-agents, each in its own worktree or branch where your tool supports that. Brief each one with its slice, its Done When items and the files it owns; it changes no others. Each one runs the **verify-change** skill on its slice; you merge their work and run the final gate (`sh .dayonekit/check.sh`). If your tool has no sub-agents, do the slices one by one. Never fan out without the user choosing it here or in the Profile.

## 4. Fresh session: hand off
1. Write `.dayonekit/sessions/NNN-handoff.md` (NNN = next number in that folder): the goal, the plan file if there is one, what's done, the next slice, open decisions, and the commands to verify.
2. Print a ready-to-paste prompt, for example:
   ```text
   Resume from .dayonekit/sessions/003-handoff.md. Read it, the plan it names, and git log -15, then build the next slice only.
   ```
3. Stop, and tell the user to start a new session with that prompt.

## 5. After kickoff
Once the user has answered, or said "use the defaults" or "just do it", don't ask again until the next gate: plan approval, or one of the mid-task cases in §11 of `.dayonekit/RULES.md`.

---
name: kickoff
description: At the start of non-trivial work, agree with the user how it will be done - mode, single session vs sub-agents vs a fresh session, and when checks run - in one short message, asking only what the project's Harness Profile doesn't already decide. Use before the first edit of any feature or multi-file change; never for trivial tasks.
---

# Kickoff — agree how the work is done, in one message

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** and **Harness Profile** sections, take priority over the steps below.

**Skip this skill** for trivial work (a typo, a one-line fix, a question): just do it. "Non-trivial" means anything the **quick-fix** skill wouldn't take: more than a few files or two modules, or an approach that isn't obvious.

## 1. Read the Profile (no edits)
- Read the `## Harness Profile` section in `AGENTS.md`, or `.agent-kit/harness.conf` if there's no section.
- **Ask policy "never"**, or the Profile already decides every question below: don't ask. Say in one line what you'll do ("Standard mode, single session, final gate: per your Profile") and start.
- **Ask policy "always"**: ask the questions below even when the Profile decides them, with the Profile's choice as the **Recommended** option.
- **No Profile yet:** use the defaults (Standard, single session, final gate, balanced), and add one option to your message: "Set up a Profile for this project (6 quick questions, asked once)". If the user picks it, use the **harness-setup** skill. If they decline, don't offer it again in this session.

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
- **Verification:** Final gate only (fewest tokens) · Continuous: quick checks after every edit (catches mistakes early; costs tokens on every edit). Offer Continuous only if `.agent-kit/sense.mjs` exists; without it, Strict means every reviewer, and checks run at the end.
- **Scope:** only when the request is ambiguous: one focused question.

If the user answers "remember this for this project", update both Profile files (`## Harness Profile` in `AGENTS.md` and `.agent-kit/harness.conf`) with their OK.

## 3. Apply the answers
- **Strict:** while the task runs, set `mode: strict` in `.agent-kit/harness.conf` (create the file with that one line if it doesn't exist), so the after-edit checks run; put the file back as it was when the task is done.
- **Continuous** (for this task only): set `verification: continuous` the same way, and restore it afterwards.
- **Sub-agents:** split the plan's slices across at most 3–5 sub-agents, each in its own worktree or branch where your tool supports that. Brief each one with its slice, its Done When items and the files it owns; it changes no others. Each one runs the **verify-change** skill on its slice; you merge their work and run the final gate (`sh .agent-kit/check.sh`). If your tool has no sub-agents, do the slices one by one. Never fan out without the user choosing it here or in the Profile.

## 4. Fresh session: hand off
1. Write `.agent-kit/sessions/NNN-handoff.md` (NNN = next number in that folder): the goal, the plan file if there is one, what's done, the next slice, open decisions, and the commands to verify.
2. Print a ready-to-paste prompt, for example:
   ```text
   Resume from .agent-kit/sessions/003-handoff.md. Read it, the plan it names, and git log -15, then build the next slice only.
   ```
3. Stop, and tell the user to start a new session with that prompt.

## When the agent may ask (the decision gates)
Full detail: §11 of `.agent-kit/RULES.md`.
- **G1** Project setup: the **harness-setup** skill, once.
- **G2** Kickoff of non-trivial work: this skill, only for what the Profile doesn't decide.
- **G3** Plan approval.
- **G4** Mid-task, only when the plan is proven wrong, the scope outgrows the appetite, the next step is irreversible or on the "always ask before" list, the context is nearly full (offer a fresh session, step 4), or 3 attempts at the same failure have failed.

**Never ask** about trivial tasks, anything the code, config or docs can answer, anything the Profile or this session already answered, or style the codebase already shows.

**How to ask:** one batched message per gate with at most 3 questions, each with a **Recommended** option. After "use the defaults" or "just do it", don't ask again until the next gate.

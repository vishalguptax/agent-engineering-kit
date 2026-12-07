# Plan 002: Full harness — sensors, decision gates and a per-project Harness Profile

> Written for the feature skill at `.agent-kit/plans/002-full-harness.md`. One file per piece of work, so any session or tool can resume it.
> Status: Built through slice 9; stopped at slice 10 for review (2026-11-30)

## Problem
The kit is strong on **guides** (AGENTS.md block, RULES.md, skills, agents, plan template) but weak on **sensors**. Its deterministic checks are either silent (`format.mjs` always exits 0 and reports nothing) or late (`check.sh` runs only when the agent chooses to, or at pre-commit). Most of the enforcement is inferential (reviewer agents), so rules decay over long sessions.

Agents also pick their own *way of working* without asking: one long session vs sub-agents, a fresh session vs pushing on, final-gate vs continuous checks. Those choices decide speed and token cost, and the user never gets a say.

In the user's words: the agent should "ask how it should be done … whether it should use this method or this method … make it faster or save tokens … ask for use of multi-agents or to run another session with a given prompt … ask users not often, only when they start anything, and set up the rules for their projects only after asking." Every part must be **modular**, so users install only what they want.

## Appetite
Three releases, each shippable on its own:
- **v1.3:** Harness Profile, kickoff gate, sensors in the loop.
- **v1.4:** session state, handoff prompts, architecture sensors.
- **v1.5:** harness audit and telemetry.

Build v1.3 first and stop for review before starting v1.4.

## Design

### 1. Harness Profile (asked once per project, then remembered)
A new `harness-setup` skill interviews the user **once per project** and writes the answers to a `## Harness Profile` section in the project part of `AGENTS.md`, next to Workflow Preferences.
- The section sits outside the kit's markers, so kit updates never touch it.
- Run it again only when the user asks, for example with `/harness-setup` or "change my harness settings".
- The interview is at most 6 questions, in one or two batches. Each question offers 2–4 options with one marked **Recommended**, and a reason based on what the agent found in the repo.
- Hooks read the matching settings from `.agent-kit/harness.conf`, which the skill writes alongside.

| Setting | Options (recommended default in bold) |
|---|---|
| Ask policy | **Ask at kickoff only for non-trivial work** / ask for everything non-trivial / never ask, use the profile |
| Default mode | Quick / **Standard** / Strict |
| Execution default | **Single session** / sub-agents for parallel slices / fresh session per plan |
| Verification cadence | **Final gate only** (saves tokens; good for frontier models) / continuous after edits (for cheaper models or risky code) |
| Cost posture | Save tokens / **Balanced** / Max quality |
| Hard stops | Always: destructive commands, dependency changes, pushing. User can add more |

Example of the written section:
```md
## Harness Profile
- Ask policy: kickoff only, non-trivial work
- Default mode: Standard
- Execution: single session; offer sub-agents when slices are independent
- Verification: final gate
- Cost: balanced
- Always ask before: deleting files, adding dependencies, migrations, pushing
```

### 2. Kickoff gate (the "ask how it should be done" rule)
This is a few lines in the AGENTS.md block plus a `kickoff` skill. When a **non-trivial** task starts and the Profile doesn't already decide everything, the agent sends **one** message before any edit. That message has three parts:
1. **What it understood:** the goal in one line, and its size estimate (files and modules).
2. **Up to 3 questions,** only the ones whose answer changes the work. Each question has 2–4 options. Each option shows its speed and token cost, and one option is marked **Recommended** with a one-line reason.
3. **A last option:** "Use my Profile defaults and go."

The question menu (the agent picks at most 3):
- **Mode:** Quick (quick-fix) / Standard (feature) / Strict (feature + all reviewers + continuous sensors).
- **Execution:**
  - Single session: cheapest, slowest on big tasks.
  - Sub-agents in parallel: faster wall-clock, more tokens. Only offered when slices are independent.
  - Fresh session: the agent writes a handoff file and a ready-to-paste prompt. Best when the context is already heavy or the task is long.
- **Verification:** final gate only / continuous.
- **Scope check:** only when the request is ambiguous. One focused question, as today.

If the tool has a question UI (for example Claude Code's ask-user tool), the agent uses it. Otherwise it asks in plain text with numbered options.

The answer can be "remember this for this project", in which case the agent updates the Harness Profile (with the user's OK).

### 3. Strict ask rules (when asking is allowed, and when it isn't)
These rules go in the AGENTS block (target ≤150 extra tokens) and in full in `RULES.md` §11 *Decision gates*.

**Ask only at these gates:**
- G1: project setup (once).
- G2: kickoff of non-trivial work.
- G3: plan approval (exists today).
- G4: mid-task, but only when one of these is true:
  - the plan is proven wrong;
  - the scope exceeds the appetite;
  - the next action is irreversible or on the hard-stop list;
  - the context is near full (offer a handoff);
  - 3 attempts on the same failure have failed.

**Never ask about:**
- trivial tasks;
- anything the code, config or docs can answer;
- anything the Profile or this session already answered;
- style choices the codebase already shows.

**How to ask:**
- At most one batched question message per gate and at most 3 questions.
- Every question has a recommended default.
- After "use defaults" or "just do it", don't ask again until the next gate.

### 4. Sensors in the loop (modular)
- **`checks.conf` tiers:** `[fast]` checks (lint and type-check, scoped to the edited file where possible) and `[gate]` checks (tests and build). A file with no section headers keeps working as `[gate]` (backward compatible).
- **`sense-hook`:** a post-edit hook (`.agent-kit/sense.mjs`) that runs the `[fast]` checks and feeds back only the failures, trimmed (for example the first 40 lines). It only runs when the Profile says "continuous".
- **`stop-gate`:** a hook that blocks the agent from finishing while `check.sh` fails. It has a loop guard (Claude Code's `stop_hook_active`, plus a retry cap) and falls back to the verify skill and pre-commit for tools that can't block.
- **`anti-cheat`:** deterministic diff checks in `check.sh` that flag:
  - new suppression comments (`@ts-ignore`, `eslint-disable`, `# type: ignore`, `nolint`, `@SuppressWarnings`);
  - newly skipped tests (`.skip`, `xit`, `@Disabled`, `pytest.mark.skip`);
  - deleted test files.

  An allowlist comment handles intended cases.
- **`boundaries` (v1.4):** detects the stack and scaffolds an architecture sensor (dependency-cruiser for JS/TS, import-linter for Python, ArchUnit for JVM, depguard for Go).
  - The agent proposes the layer rules from the code, and the user approves them.
  - Each rule's error message says how to fix the violation.

### 5. Session state and handoff (v1.4)
- **`session-state`:**
  - Plans get a machine-readable `done-when.json` next to them. The agent may only flip `passes`, and the file is added to `.agent-kit/protected` while building.
  - `.agent-kit/progress.md` keeps a short dated log.
  - The AGENTS block gets a session-start routine: read progress, the active plan and `git log -15`, then run the init/dev command from the Profile if one is set.
- **`handoff` skill:** writes `.agent-kit/sessions/NNN-handoff.md` (state, next slice, open decisions) and prints a ready-to-paste prompt, for example:
  ```text
  Resume plan 002 from .agent-kit/sessions/003-handoff.md. Start with the session-start routine, then build slice 4 only.
  ```
  It's offered at kickoff (execution = fresh session) and at G4 (context near full). This replaces the core dependency on Matt Pocock's `/handoff`, but if `/handoff` is installed, the skill defers to it.

### 6. Multi-agent execution
When a plan's slices touch disjoint files, kickoff may offer to **split the slices across sub-agents**.
- Each sub-agent gets its own worktree or branch where the tool supports that.
- Each one runs `verify-change`, and the main agent merges and runs the gate.
- Tools without sub-agents get the "as reference" fallback the kit already uses.
- The agent never fans out without the user's choice at kickoff or a Profile default.

### 7. Maintenance (v1.5)
- **`harness-audit` skill:**
  - maps every always-on rule to a sensor or marks it "inferential only";
  - flags guides and sensors that contradict each other, stale rules, and Profile settings no hook honours;
  - proposes fixes, applied only after approval.
- **`telemetry` (opt-in):** hooks append one line per sensor failure to `.agent-kit/telemetry.jsonl` (gitignored), and `harness-audit` summarises which sensors fire most.

### 8. Installer and manifest
- **New components:** `harness-setup`, `kickoff`, `sense-hook`, `stop-gate`, `anti-cheat`, `boundaries`, `session-state`, `handoff`, `harness-audit`, `telemetry`. Each has a plain-English "What is this?" and declares its `dependsOn`, for example:
  - `sense-hook` → `checks`;
  - `kickoff` → `instructions`.
- **New presets** (the existing presets stay unchanged, so current installs see no surprise):
  - `harness-lite`: kickoff + harness-setup + stop-gate + anti-cheat;
  - `harness-full`: everything.
- **Capability matrix:** gets columns for post-edit feedback, blocking stop and question UI, with a doc link per tool, generated into `docs/supported-tools.md` as today.
- **Installer form and wizard:** gain an optional "Harness Profile" step that pre-fills the same answers. Skipping it means the agent asks at first use via `harness-setup`.

## Requirements
- R1 (Must): Every new part is a separate component in `kit.manifest.json`, selectable in the GUI, the wizard and `--components`. Uninstall removes only what it added.
- R2 (Must): `harness-setup` asks once per project, writes `## Harness Profile` to `AGENTS.md` outside the kit markers, and writes `.agent-kit/harness.conf`. Neither is overwritten on update.
- R3 (Must): The kickoff gate asks at most one batched message of at most 3 questions, each with a recommended option and a cost/speed note, and only for non-trivial work the Profile doesn't decide.
- R4 (Must): The decision-gate rules (§3 above) are in the AGENTS block (≤150 extra tokens) and in full in `RULES.md` §11.
- R5 (Must): Kickoff can offer sub-agents (only for independent slices) and a fresh session with a generated, ready-to-paste prompt.
- R6 (Must): `checks.conf` supports `[fast]` and `[gate]` tiers and stays backward compatible.
- R7 (Must): `stop-gate` blocks finishing while gate checks fail, with a loop guard, on every tool whose docs confirm blocking. Other tools get a documented fallback.
- R8 (Must): `anti-cheat` fails `check.sh` on new suppressions, newly skipped tests or deleted tests, with an allowlist escape.
- R9 (Must): `sense-hook` feeds back only failures, trimmed, and runs only when the Profile says continuous.
- R10 (Flexible): `session-state` and the `handoff` skill (v1.4).
- R11 (Flexible): the `boundaries` scaffolding for JS/TS first, other stacks after (v1.4).
- R12 (Flexible): `harness-audit` and `telemetry` (v1.5).
- R13 (Must): Zero runtime dependencies. Hooks are Node or POSIX sh calling the project's own tools.
- R14 (Must): No Claude-only syntax in kit content (existing convention).

## No-Gos
- No asking during trivial tasks, and no question that the code or the Profile can answer.
- No automatic fan-out to sub-agents or new sessions without the user's choice.
- No new runtime dependencies, and no installing linters into user projects without approval.
- No changes to the existing `recommended`, `minimal` and `everything` presets' behaviour.
- No hosted service, account or network calls from hooks.

## Rabbit Holes
- **Spike — hook capabilities per tool.**
  - *Investigate:* which tools support post-edit feedback to the model, blocking stop hooks, prompt-submit context injection and a question UI, with the payload shapes.
  - *Success:* a Spike results table in this plan with a doc link per cell (no code before approval); slices 4–5 encode it in `profiles.ts`, and `capabilities.ts` derives the columns.
  - *Boundary:* half a day. Unknown → "note" with manual steps, never a guess.
- **Bound — scoping `[fast]` checks to one file.** Only for tools whose CLI takes file args (eslint, ruff, biome, prettier --check). Otherwise run the whole command and trim the output.
- **Patch — stop-gate infinite loop.** Honour `stop_hook_active` and cap at 3 blocks per session, then allow the stop with a loud report.
- **Cut — LLM-judged sensors inside hooks.** Inferential review stays in the agents.
- **Bound — Profile wording.** The always-on cost must stay ≤150 tokens. Detail goes in RULES §11.

## Done When
- `npx agent-engineering-kit --list-components` (new flag) → lists every component, including the v1.3 ones, each with its summary.
- Installing the `harness-lite` preset into a fixture project without the Profile step, then uninstalling it → the fixture is byte-identical to its original. With the Profile step → identical except `.agent-kit/harness.conf`, which stays (D5).
- Running the installer twice with the same choices → the second run reports zero changes.
- An `AGENTS.md` with a user-edited `## Harness Profile`, after a kit update → the section is unchanged.
- `checks.conf` with no section headers → `check.sh` runs every line, as in 1.2.3 (existing tests still pass).
- `check.sh` on a diff adding `// @ts-ignore` → exits 1, naming the file and line. With the allowlist comment → exits 0.
- `check.sh` on a diff adding `it.skip(` or deleting a `*.test.*` file → exits 1.
- The Claude Code stop hook with a failing gate → returns a block with the failure summary. On the 4th consecutive block → allows the stop.
- `sense.mjs` on an edit with 200 lines of lint errors → outputs ≤40 lines. With a passing lint → outputs nothing.
- The kit block in `AGENTS.md` → at most 150 tokens more than in 1.2.3 (characters ÷ 4, checked by a new size test against the 1.2.3 baseline).
- `kickoff/SKILL.md` and `harness-setup/SKILL.md` → contain the gate list, the never-ask list, the max-3-questions rule and the recommended-option rule (checked by a content test).
- `docs/supported-tools.md` → has columns for post-edit feedback, blocking stop and question UI, each cell with a doc link or "note".
- `npm test`, `npm run typecheck` and `npm run build` → pass. `installer/dist/` and the generated docs → up to date.

## Slices
1. **Spike:** hook capabilities per tool from official docs, recorded in the plan's Spike results; turned into `profiles.ts` specs + `capabilities.ts` columns + `docs/supported-tools.md` in slices 4–5 (R7, R9; Done When 12).
2. **Tiered `checks.conf`:** backward-compatible parsing in `check.sh` (`--fast [file…]`), tiered `suggestChecks`/`renderChecksConf` (R6; DW 5; D6). Test first.
3. **`anti-cheat`:** `.agent-kit/anti-cheat.sh`, run by `check.sh` when present, with the allowlist; new artifact kind (R8; DW 6, 7). Test first.
4. **`stop-gate`** component: renderer in `render/hooks.ts`, loop guard, fallbacks (R7; DW 8).
5. **`sense-hook`** component: `sense.mjs`, output trimming, the Profile cadence switch (R9; DW 9).
6. **`harness-setup`** skill: the Profile section and `harness.conf` writing, and preservation on update (R2; DW 4).
7. **`kickoff`** skill, the AGENTS block lines and RULES §11 (R3, R4, R5; DW 10, 11).
8. **Manifest entries, presets, `--list-components`, presets read from the manifest in all three front ends, the `userOwned` record flag, GUI and wizard Profile step, components doc** (R1; DW 1, 2, 3; D5).
9. **CHANGELOG 1.3.0,** bump `kitVersion`, rebuild `dist/` and the site (DW 13).
10. **STOP for review.** v1.4 (R10, R11) and v1.5 (R12) get their own plans.

## Detail check
| Detail from the request | Where it landed |
|---|---|
| Make the kit a "full harness" | Design §4–7, R6–R12 |
| Modular: users choose what to use | R1, Design §8 (separate components + presets) |
| Ask how it should be done before starting | Design §2 kickoff gate, R3 |
| Stricter: ask "this method or that method" | Design §2 question menu, §3 rules, R4 |
| Faster or save tokens | Cost notes per option; Profile cost posture; final-gate default |
| Ask about multi-agents | Design §6, R5 |
| Ask about running another session with a given prompt | Design §5 handoff skill, R5, R10 |
| Ask "not often, only when needed / when starting" | Design §3 gate list + never-ask list, No-Gos |
| Set up rules per project only after asking the user | Design §1 Harness Profile, R2 |
| "Many other things" | Hard stops, scope check, context-full handoff, 3-failure stop (§3 G4) |

## Done When evidence (2026-11-30; independent verifier run, then re-run after the review fixes)
| # | Item | Evidence | Result |
|---|---|---|---|
| 1 | `--list-components` | lists all 5 new components with summaries; presets line includes harness-lite, harness-full | PASS |
| 2 | harness-lite install → uninstall | fixture byte-identical except `.agent-kit/backup/` (the uninstall's own backup, as in every round-trip test); with the Profile step, `harness.conf` stays (test) | PASS |
| 3 | second run, same choices | "Nothing to change" (CLI and `hasChanges`, harness-full + 6 tools) | PASS |
| 4 | user-edited Profile survives update | real 1.2.3 install → 1.3.0 update: Profile diff empty | PASS |
| 5 | headerless `checks.conf` | runs every line, as in 1.2.3 | PASS |
| 6 | `// @ts-ignore` | exit 1 `src/a.ts:2`; with `agent-kit: allow` exit 0 | PASS |
| 7 | `it.skip(` / deleted `*.test.*` | exit 1 each | PASS |
| 8 | Claude stop hook | blocks 1–3 with summary (3rd says NOT verified), 4th allows with `systemMessage` | PASS |
| 9 | sense, 200 lint lines | exactly 40 lines; passing lint → no output | PASS |
| 10 | block size | +131 tokens (JS length ÷ 4) over 1.2.3; ≤150 | PASS |
| 11 | skill content | both skills: G1–G4, never-ask, max 3, Recommended (content test) | PASS |
| 12 | supported-tools columns | 3 columns × 19 tools, every cell linked | PASS |
| 13 | test / typecheck / build | root `npm test`: installer 303/303, site 38/38; typecheck 0; dist and generated docs unchanged by rebuild; CI's self-install dry run: "Nothing to change" | PASS |

**Not verified:** the GUI in a browser (light, dark, phone width): the Chrome extension wasn't connected (API driven instead); the hooks inside live Codex, Cursor, Copilot, Gemini CLI and Augment sessions (shapes follow their docs; only the Claude command was run, via `sh -c`); Windows.

## Decisions (Phase 1, 2026-11-29)
- **D1 Profile storage:** both. `## Harness Profile` in `AGENTS.md` for agents; `.agent-kit/harness.conf` (`key: value` lines) for hooks. `harness-setup` always writes both together.
- **D2 Setup timing:** offered, not forced. On the first non-trivial task with no Profile, the kickoff message adds one option, "Set up a Profile for this project (6 quick questions)". If declined, the agent uses the defaults and doesn't offer again that session. It also runs when called by name or "change my harness settings".
- **D3 Default ask policy:** kickoff only, for non-trivial work the Profile doesn't decide.
- **D4 Strict mode:** forces continuous sensing for that task, whatever the cadence setting. The agent writes `mode: strict` to `harness.conf` for the task and sets it back afterwards; `sense.mjs` treats `mode: strict` as continuous.
- **D5 Ownership:** the Profile section and `harness.conf` are the user's. Only the `harness-setup` skill writes them at run time. The installer's optional Profile step writes a pre-filled `harness.conf` once (create-only) and records it as **user-owned**: never updated, never removed on uninstall. The skill fills the AGENTS.md section from it on first use. Uninstall leaves both.
- **D6 Check tiers:** `check.sh` (no flag), `check.sh --staged` (pre-commit) and the stop-gate run `[fast]` then `[gate]`. `check.sh --fast [file…]` runs only `[fast]` (what `sense.mjs` calls). Lines before any header count as `[gate]`, so a 1.2.3 file runs exactly as before. Existing `checks.conf` files are never rewritten (create-only); new installs get suggested commands sorted into tiers (format/lint/typecheck → fast; test/build → gate).

## Spike results (slice 1, official docs checked 2026-11-29)
Legend: **yes** = documented; **note** = possible only with a caveat or manual step (the user is told what to do); **no** = the docs say it can't, or nothing exists. "Install" = what the kit's installer writes in v1.3.

| Tool | Post-edit feedback | Blocking stop | Prompt context | Question UI | v1.3 install |
|---|---|---|---|---|---|
| Claude Code | yes: `PostToolUse` → `hookSpecificOutput.additionalContext`; path `tool_input.file_path` ([hooks#posttooluse-decision-control](https://code.claude.com/docs/en/hooks#posttooluse-decision-control)) | yes: `Stop` → `decision:"block"`+`reason`; `stop_hook_active`; built-in cap 8 ([hooks#stop-decision-control](https://code.claude.com/docs/en/hooks#stop-decision-control)) | yes: `UserPromptSubmit` ([hooks#userpromptsubmit](https://code.claude.com/docs/en/hooks#userpromptsubmit)) | yes: `AskUserQuestion` ([hooks#askuserquestion](https://code.claude.com/docs/en/hooks#askuserquestion)) | sense + stop, `.claude/settings.json` |
| OpenAI Codex | yes: `PostToolUse` → `additionalContext`; no path field (patch text only), so whole-command fallback; project must be trusted ([docs/hooks](https://learn.chatgpt.com/docs/hooks)) | yes: `Stop` → `decision:"block"`; `stop_hook_active`; no cap documented ([docs/hooks](https://learn.chatgpt.com/docs/hooks)) | yes ([docs/hooks](https://learn.chatgpt.com/docs/hooks)) | note: plan mode asks questions; no tool documented ([best-practices](https://learn.chatgpt.com/guides/best-practices)) | sense + stop, `.codex/hooks.json` (+ note: trust the project) |
| Cursor | yes: `postToolUse` → `additional_context` (`afterFileEdit` has no output) ([agent/hooks](https://cursor.com/docs/agent/hooks)) | yes (follow-up, not block): `stop` → `followup_message`; `loop_limit` default 5 ([agent/hooks](https://cursor.com/docs/agent/hooks)) | no: `beforeSubmitPrompt` only allows/blocks ([agent/hooks](https://cursor.com/docs/agent/hooks)) | yes: "ask question tool" ([changelog 2.4](https://cursor.com/changelog/2-4)) | sense + stop, `.cursor/hooks.json` (`loop_limit: 3`) |
| GitHub Copilot | yes: `postToolUse` → `additionalContext` ([hooks-configuration](https://docs.github.com/en/copilot/reference/hooks-configuration)); VS Code: preview ([vscode hooks](https://code.visualstudio.com/docs/copilot/customization/hooks)) | yes (CLI/cloud): `agentStop` → `decision:"block"`; cap 8. note (VS Code): blocking not documented ([hooks-configuration](https://docs.github.com/en/copilot/reference/hooks-configuration)) | no: output dropped ([hooks-configuration](https://docs.github.com/en/copilot/reference/hooks-configuration)) | yes (VS Code `askQuestions`) / note (CLI) ([tools-reference](https://code.visualstudio.com/docs/agents/reference/tools-reference)) | sense + stop, `.github/hooks/agent-kit.json` |
| Gemini CLI | yes: `AfterTool` → `additionalContext`; path `tool_input.file_path` ([hooks/reference#aftertool](https://geminicli.com/docs/hooks/reference)) | yes: `AfterAgent` → `decision:"deny"`; `stop_hook_active`; no cap ([hooks/reference#afteragent](https://geminicli.com/docs/hooks/reference)) | yes: `BeforeAgent` ([hooks/reference#beforeagent](https://geminicli.com/docs/hooks/reference)) | yes: `ask_user` ([tools/ask-user](https://geminicli.com/docs/tools/ask-user)) | sense + stop, `.gemini/settings.json` |
| Antigravity | no: `PostToolUse` output is `{}` ([docs/hooks#posttooluse](https://antigravity.google/docs/hooks)) | note: `Stop` → `decision:"continue"`, but hook cwd and loop guard undocumented ([docs/hooks#stop](https://antigravity.google/docs/hooks)) | note: `PreInvocation` `injectSteps` ([docs/hooks#preinvocation](https://antigravity.google/docs/hooks)) | yes: `ask_question` ([docs/hooks](https://antigravity.google/docs/hooks)) | notes only |
| Windsurf / Devin | yes: `PostToolUse` → `additionalContext` in `.devin/hooks.v1.json` ([hooks/overview](https://docs.devin.ai/cli/extensibility/hooks/overview)) | yes: `Stop` → `decision:"block"`; `stop_hook_active`; no cap ([lifecycle-hooks#stop](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks)) | yes ([lifecycle-hooks](https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks)) | note: `ask_user_question` named, choices undocumented | notes only in v1.3 (see Out of scope 1) |
| Kiro | note: IDE adds stdout to context, CLI ignores it ([hooks/actions](https://kiro.dev/docs/hooks/actions)) | note: docs conflict (types page says it blocks, IDE 1.0 page says it can't) ([hooks/types](https://kiro.dev/docs/hooks/types)) | yes ([hooks/types](https://kiro.dev/docs/hooks/types)) | no | notes only |
| Augment | yes: `PostToolUse` → `additionalContext`; path `file_changes[].path` ([cli/hooks](https://docs.augmentcode.com/cli/hooks)) | no: `Stop` runs in the background ([cli/hooks](https://docs.augmentcode.com/cli/hooks)) | no ([cli/hooks](https://docs.augmentcode.com/cli/hooks)) | no | sense, `.augment/settings.json`; stop → fallback |
| Junie | note: works, but project hook files are ignored (only `~/.junie/config.json` or `--config-location`) ([junie-cli-hooks](https://junie.jetbrains.com/docs/junie-cli-hooks.html)) | note: same; `Stop` blocks, `stop_hook_active`, cap 8 ([junie-cli-hooks#stop-hook-blocking-and-retries](https://junie.jetbrains.com/docs/junie-cli-hooks.html)) | yes ([junie-cli-hooks](https://junie.jetbrains.com/docs/junie-cli-hooks.html)) | yes: `AskUserQuestion` ([junie-cli-subagents](https://junie.jetbrains.com/docs/junie-cli-subagents.html)) | notes (manual steps) |
| Cline | note: TS/JS SDK plugins only, not VS Code/JetBrains ([sdk/plugins#hooks](https://docs.cline.bot/sdk/plugins.md)) | no ([sdk/plugins#hooks](https://docs.cline.bot/sdk/plugins.md)) | note: `beforeRun` once per run | yes: `ask_question` ([all-cline-tools](https://docs.cline.bot/tools-reference/all-cline-tools.md)) | notes only |
| opencode | note: JS/TS plugin; result reaching the model undocumented ([plugins/server](https://opencode.ai/docs/build/plugins/server.md)) | no | yes (plugin) | yes: `question` ([tools#question](https://opencode.ai/docs/tools.md)) | notes only |
| Kilo | note: JS/TS plugin `tool.execute.after` ([plugins#hooks-reference](https://kilo.ai/docs/automate/extending/plugins)) | no: `session.idle` is observe-only | note (plugin) | yes: `question` ([automate/tools](https://kilo.ai/docs/automate/tools)) | notes only |
| Amp | note: TS plugin `tool.result` ([plugin-api](https://ampcode.com/docs/plugin-api)) | note: `agent.end` → `continue` (new turn, cap 5), not a block ([plugin-api](https://ampcode.com/docs/plugin-api)) | note (plugin `agent.start`) | note: plugin UI only | notes only |
| Grok Build | no: `PostToolUse` stdout ignored ([features/hooks](https://docs.x.ai/build/features/hooks)) | no: `Stop` is passive ([features/hooks](https://docs.x.ai/build/features/hooks)) | no | no | fallback |
| Aider | note: built-in `lint-cmd`/`auto-lint`, `test-cmd`/`auto-test` in `.aider.conf.yml` ([lint-test](https://aider.chat/docs/usage/lint-test.html)) | no | no | no | note: set `lint-cmd` to `sh .agent-kit/check.sh --fast` |
| Warp | no (no hooks documented) | no | no | yes: Agent questions ([agent-questions](https://docs.warp.dev/agents/local-agents/interacting-with-agents/agent-questions/)) | fallback |
| Zed | no (only a `create_worktree` task hook) ([tasks#hooks](https://zed.dev/docs/tasks.md)) | no | no | no | fallback |
| Generic | no | no | no | no | fallback |

**Fallback** for every tool without a blocking stop: the verify-change skill runs `check.sh` before "done", and the pre-commit hook runs it again.

**What the spike changes in the design**
- **S1 One entry runs format, then sense.** Claude Code runs matching hooks *in parallel* ([hooks#hook-handler-fields](https://code.claude.com/docs/en/hooks#hook-handler-fields)), and no other tool documents an order. When `format-hook` and `sense-hook` are both selected, Claude Code gets one entry, `sense.mjs --from claude --format`, which runs `format.mjs` on the same payload before the `[fast]` checks; deselecting `sense-hook` brings the plain format entry back. Cursor keeps both entries because they are on different events (`afterFileEdit` vs `postToolUse`); no other tool has both hooks.
- **S2 Feedback channel:** `additionalContext` (or each tool's equivalent) everywhere, never `decision:"block"` on post-edit. Codex replaces the tool result on block.
- **S3 Loop guard:** our cap of 3 always applies (tracked in `.agent-kit/state/`), and `stop_hook_active` is honoured where it exists. Built-in caps (Claude Code and Copilot 8, Cursor `loop_limit`) are a backstop only; Cursor's entry sets `loop_limit: 3`.
- **S4b Double runs:** Cursor and Copilot (CLI and VS Code) also run every matching hook in `.claude/settings.json`. The Claude entries skip themselves when `CURSOR_VERSION` is set, and `stop-gate.mjs` takes an atomic lock so a parallel second copy steps aside.
- **S4 Shared config files:** VS Code Copilot reads `.claude/settings.json`; Grok reads `.claude/settings.json` and `.cursor/hooks.json`; Devin reads `.claude/settings.json`. Both new scripts take `--from <tool>`, exit 0 silently on any payload they don't recognise, and never assume `$CLAUDE_PROJECT_DIR` is set.
- **S5 Project root:** from `CLAUDE_PROJECT_DIR`, `GEMINI_PROJECT_DIR` or the payload's `cwd`, then `git rev-parse --show-toplevel`; refuse to run outside it.
- **S6 Scoped `[fast]`:** only where the payload gives the path (Claude Code, Gemini, Augment). Codex, Cursor and Copilot run the whole `[fast]` command and trim the output.
- **S7 Question UI** is informational only (a docs column). Kit text says "use your tool's question tool if it has one, otherwise numbered options" and names no tool (R14).
- **S8 Plugin-only tools** (Cline, opencode, Kilo, Amp) get notes in v1.3. JS plugins could be a later plan.

## Out of scope (noticed, not fixed here)
1. **The Windsurf format hook may be stale.** The kit writes `.devin/hooks.json` with `post_write_code`, but the linked page now redirects to Devin Local docs describing `.devin/hooks.v1.json` with `PostToolUse` entries. This is a 1.2.3 issue that needs its own fix (and then Windsurf gets sense + stop).
2. **Cline's secret-guard note is outdated:** it mentions "replacing .clineignore with a guard hook", and hooks are now SDK plugins.
3. **Codex's format-hook note** says hooks don't report the edited file. That's still true (patch text only), so no change, but the `codex_hooks` flag is now a deprecated alias.

## Code check (Phase 0, 2026-11-29)
Conflicts between this plan and the code, and how the plan now handles them:
1. **`--list-components` doesn't exist** (only `--list-tools`; unknown flags exit 2). → Slice 8 adds it.
2. **No AGENTS-block size test exists** (Done When 10 said "existing"). → Slice 7 adds one: tokens ≈ characters ÷ 4 (no tokenizer dependency), baseline = the 1.2.3 block. The section list line gains "§11", which counts toward the 150.
3. **One file, one owner:** `mergeDesired` throws when two components want different versions of a file, so `anti-cheat` can't edit `check.sh`. → `anti-cheat` ships `.agent-kit/anti-cheat.sh`; `check.sh` (owned by `checks`) runs it when present. `anti-cheat` depends on `checks`.
4. **Artifact kinds are a closed union** (`manifest.ts`) and `HookSpec` only covers the format hook. → New artifact kinds `stop-gate`, `sense-hook`, `anti-cheat`; new per-tool specs `stopHook` and `editFeedbackHook` in `profiles.ts`; new paths and JSON entries added to `installablePaths` and `knownJsonAdditions`, or existing install records get rejected / stale entries aren't removed.
5. **Capabilities are derived from `profiles.ts`**, and doc links are per tool. → The spike data lives in `profiles.ts` (each new spec carries its own `docs` URL); `capabilities.ts` derives the new columns; `tools-doc.ts` prints the link per cell.
6. **`checks` is project-only** (left out of global installs). → `stop-gate` and `sense-hook` depend on `checks`; global installs leave them out with a note.
7. **Create-only files are still recorded and removed on uninstall when unedited.** → New `userOwned` flag on a desired file / record entry: never removed (D5). Done When 2 excludes a pre-filled `harness.conf` only if the Profile step was used.
8. **The only user-section logic keys on `## Project Overview`.** → The installer doesn't write the Profile section at all (D5); the skill does.
9. **`checks.conf` is create-only.** → Tiers are opt-in for existing installs (D6); the GUI/wizard checks field and `suggestChecks` emit headers.
10. **The stop-gate's block counter needs state, and `.agent-kit/.gitignore` is create-only (`backup/` only).** → State goes in `.agent-kit/state/`; `stop-gate.mjs` creates it at run time with a `.gitignore` containing `*` (refusing symlinks), so existing installs get it too and the installer writes nothing there.
11. **Preset names are hard-coded** in `args.ts` USAGE, the wizard's 1/2/3 menu and `app.js`'s three buttons. → Slice 8 makes all three read the manifest's presets.
12. **The GUI "project" step shows only when `instructions` or `checks` is selected**, and `server.ts` ignores unknown request fields. → The Profile step gets its own visibility rule (any harness component selected) and `planRequest` parses a validated `harness` object.
13. **All kit workflow skills set `disable-model-invocation: true`.** → Neither sets it: `kickoff` must fire at task start, and `harness-setup` must be startable by the agent when the user accepts the kickoff offer (D2); its description limits it to that or an explicit request. Kit text names skills, not `/slash` syntax (R14).
14. **Format and sense hooks both run after an edit.** → The spike checks whether hooks on the same event run in order or in parallel; if parallel, `sense.mjs` runs the formatter step itself first or the format entry is chained.

## Build log
- 2026-11-30: Simplify, verify, review. code-simplifier: 4 small cleanups. Verifier: 13/13 Done When PASS. Fixed from the reviews (each test-first): `check.sh` passes `--fast` files as arguments (`{files}` → `"$@"`, quoted placeholders normalised), so a file name can't run commands even when `checks.conf` quotes it; repos with no commits (empty-tree base) in `check.sh`, `anti-cheat.sh` and the stop-gate fingerprint; `anti-cheat.sh` fails loudly when git can't list changes; more suppression/skip patterns; stop-gate: failed state writes fall back to the tool's loop flag (no infinite loop), timeouts/missing `sh` and lock errors are reported, no writes through a symlinked `.gitignore` or `.agent-kit`; sense: warns on unusable `harness.conf` lines/values and on checks that can't run; preview warns when the new hooks will run a project's pre-existing `checks.conf`; wizard wording; tests pin the `recommended` preset, isolate the stop-gate env, cover the upgrade order, stale-entry removal, `-file` names, CRLF/case. Known anti-cheat limits documented (renames, emptied tests, test-runner config). Tests 303/303 + site 38/38.
- 2026-11-30: Slice 9 done. 1.3.0: `kitVersion`, both `package.json`s and the lockfile; CHANGELOG 1.3.0 entry; README, `docs/how-it-works.md`, `docs/install-with-an-agent.md`, `docs/manual-install.md` updated (presets, tiers, anti-cheat, harness hooks, Profile; "about 600 tokens" → "about 700" in docs, manifest and site text); `dist/` rebuilt; generated docs regenerated; site rebuilt offline (38 pages, live numbers untouched); this repo's own kit install refreshed so CI's "Nothing to change" check passes. `npm test` (root): installer 274/274, site 38/38; type-check clean.
- 2026-11-29: Slice 8 done. Presets `harness-lite` (kickoff, harness-setup, stop-gate, anti-cheat + dependencies) and `harness-full` (every component); 1.2 presets unchanged. `--list-components` (by category, with summaries and presets); `--help`, the wizard menu and the GUI buttons read presets from the manifest. `src/core/harness.ts` (settings, defaults, validation, `renderHarnessConf` = the skill's template, test-enforced). Optional Profile step in the wizard (5 questions, y/N) and the GUI (opt-in fieldset on the project step; `select` styled with existing tokens); server validates `harness` (400 on unknown settings/values). `userOwned` files: created once, never recorded, so never updated or removed (D5); a differing existing `harness.conf` is kept with a note; global installs get a note. Checks prompts mention `[fast]`/`[gate]`. GUI capability chips for the 3 new columns. Exercised: GUI server API scan → plan with a Profile. NOT verified: the GUI visually (the Chrome extension wasn't connected). Tests 274/274.
- 2026-11-29: Slice 7 done. `kit/skills/kickoff/SKILL.md` (skip for trivial; read the Profile; one message: understood + size, ≤3 costed questions with Recommended, "Use my Profile defaults and go"; first-task Profile offer (D2); Strict/continuous per task via `harness.conf` (D4); sub-agents only for slices on different files, never without the user's choice; fresh session writes `.agent-kit/sessions/NNN-handoff.md` + a ready-to-paste prompt; gate rules). `RULES.md` §11 Decision Gates. AGENTS block: "When to ask" + §11 in the section list, +134 tokens over 1.2.3 (new size test, characters ÷ 4). Component `kickoff` (depends on `instructions`, `harness-setup`). `plan.test.ts` now also skips `/NNN-` placeholder paths (files the agent creates at run time). Tests 262/262.
- 2026-11-29: Slice 6 done. `kit/skills/harness-setup/SKILL.md` (look first; at most 6 questions in 2 batches with a Recommended option and repo-based reason; writes `## Harness Profile` outside the kit block and `.agent-kit/harness.conf`; fills the section from a pre-filled `harness.conf`; carries G1–G4, the never-ask list, max 3 per gate, Recommended). Component `harness-setup` (depends on `rules`), no `disable-model-invocation` (see Code check 13). Test: a user-edited Profile survives a kit update byte for byte (DW4). Found and fixed: `sense.mjs` didn't strip the template's trailing `# …` comments, so `verification: continuous` wouldn't have switched it on (test added). Tests 258/258.
- 2026-11-29: Slice 5 done. `kit/hooks/sense.mjs`: adapters for claude/codex/cursor/copilot/gemini/augment; runs only with `verification: continuous` or `mode: strict` in `harness.conf`; file-scoped `--fast` where the payload names the file (Claude, Gemini, Augment), whole project otherwise; output ≤40 lines; ignores files outside the project; `--format` runs `format.mjs` first. Installer: `sense-hook` component (depends on `checks`, project-only), per-tool entries, and the single Claude format+sense entry (S1), reversible. Exercised: CLI install, then the generated Claude command via `sh -c` (silent without a Profile, scoped failure with continuous, silent once fixed). Tests 253/253.
- 2026-11-29: Slice 4 done. Exact hook shapes re-verified from official docs (Claude Code, Codex, Cursor, Copilot, Gemini CLI, Augment). `kit/hooks/stop-gate.mjs`: adapters for claude/codex/cursor (`followup_message`)/copilot/gemini (`deny`); checks only when the tree changed since the last result; cap 3 then allow (Claude: `systemMessage`; the 3rd block tells the agent to report "NOT verified"); state in `.agent-kit/state/` (self-ignoring, symlink-safe, forged-state-safe); atomic lock so a second copy (tools that also read `.claude/settings.json`) steps aside; the Claude entry skips itself under Cursor. Profiles: `senseHook`/`stopHook`/`questionUi` for all 19 tools, each with a doc link; `src/render/harness-hooks.ts`; layout, `knownJsonAdditions`, `installablePaths`; capabilities + linked cells in `docs/supported-tools.md`; `stop-gate` component (depends on `checks`, project-only). Exercised: CLI install into a scratch repo, then the generated Claude command via `sh -c` blocked, then allowed. Tests 235/235.
- 2026-11-29: Slice 3 done. `kit/checks/anti-cheat.sh` (new lines only; suppressions, skipped tests, deleted test files; `agent-kit: allow` line comment and `.agent-kit/anti-cheat.allow` for deletions; ignores `*.md` and `.agent-kit/`; handles git-quoted names, verified in sh and dash). `check.sh` runs it when present (not with `--fast`). New `anti-cheat` artifact kind and component (depends on `checks`; project-only, global gets a note); `installablePaths`; `hookPlacement` refuses to auto-write the git hook when the project ships its own `anti-cheat.sh` (security test). `resolve.test.ts`: `everything` = all components except the 1.3 harness ones, per the No-Go on existing presets. Docs regenerated. Tests 213/213.
- 2026-11-29: Slice 2 done. `check.sh`: `[fast]`/`[gate]` tiers (fast first; headerless = gate), `--fast [file…]`, `{files}` (single-quoted, injection-tested), unknown section/option errors; verified under sh and dash, shellcheck clean. `suggestChecks` emits tiers (+ `build` → gate); new `checks.conf` header. Also isolated `cli.test.ts` from the real home folder (it failed on machines with Matt Pocock's skills installed). Tests 192/192.
- 2026-11-29: Slice 1 spike done from official docs for all 19 tools (Spike results, S1–S8). v1.3 installs sense hooks for 6 tools and stop hooks for 5; the rest get notes or the fallback. No code changed.
- 2026-11-29: Phase 0 code check (14 conflicts, see Code check) and Phase 1 interview (D1–D6) done; plan updated.
- 2026-11-29: Draft written from research on harness engineering (Böckeler's guides/sensors, OpenAI's Codex harness, Anthropic's long-running harnesses, Stripe Minions, the Specmatic cost experiment) and a review of kit 1.2.3.

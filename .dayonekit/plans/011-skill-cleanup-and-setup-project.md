# Plan 011: Clearer skills, and one step that finishes the setup

> Status: Approved (2026-12-29)

## Problem
Some skills have vague names or instructions that disagree with each other. After a terminal or manual install, no single step fits the kit to the project: `project-conventions` fills in `AGENTS.md`, `harness-setup` saves preferences, and checks and parts are chosen in the installer. In the user's words: "scan the existing project… and then set up the kit according to their project with their rules and patterns and suggestions they can approve".

Evidence: `reports/prompt-audit-2026-12-28.md` (12 findings).

## Appetite
Three small pull requests and one release. If `setup-project` doesn't beat today's setup in the live trial, release the clean-up without it.

## Everything this plan covers

**Agents (8): keep all, add none**

| Agent | Decision |
|---|---|
| `code-explorer`, `verifier`, `security-reviewer`, `silent-failure-hunter` | No change |
| `code-architect` | No change to the agent; `feature` uses it only when a change spans several modules or adds an interface (finding 4) |
| `code-simplifier` | No change to the agent; `feature` uses it only for a large diff (finding 5) |
| `test-analyzer` | Look for the test command in `AGENTS.md` too, not only `CLAUDE.md` (finding 3) |
| `frontend-reviewer` | No change; still added only for frontend projects, or with Full |
| Architect, QA | Already covered by `code-architect`, `test-analyzer` and `verifier`; the docs table says so (R7) |
| Backend, senior, junior | Not added. Backend review is tested first (R8) |

**Skills (10)**

| Skill | Decision |
|---|---|
| `feature` | Remove Matt Pocock's skills from the description (finding 6); use sub-agents only when they pay off (findings 4, 5) |
| `quick-fix` | Its size limit becomes the only one (finding 9); no plan approval for a clear small fix (finding 8) |
| `project-conventions` | Description says "existing project", so it no longer competes with `new-project` (finding 2) |
| `learn` | The agent starts it itself, with limits on when and how it asks (finding 1, R10) |
| `kickoff` | Moves to Full; points to `quick-fix` for the size limit (finding 9) |
| `harness-setup` | Replaced by `setup-project` |
| `verify-change`, `ship-change`, `new-project` | No change |
| `factory` | No change, name included |

**Other fixes**

| Where | Decision |
|---|---|
| Always-loaded rules and `RULES.md` | One approval rule, one size limit, 3 attempts (findings 8–10); `learn` wording (finding 1) |
| Always-loaded rules and `RULES.md` | New: judge a suggestion before agreeing (R9) |
| `REVIEW.md` | Keep the limit of five minor findings (finding 7, decision 3) |
| Separate verifier, "Sources" line, general advice in `RULES.md` | Leave (findings 11, 12) |
| Installer | Last step points to `setup-project`; old names keep working |
| `evals/README.md` | Correct the line about manual-only skills |

## Requirements
- R1 (Must): Fix audit findings 1–6.
- R2 (Must): One rule for when a plan needs approval, one size limit for a small fix, and "3 attempts" everywhere (findings 8–10).
- R3 (Must): A `setup-project` skill replaces `harness-setup`. It scans, proposes everything in one message, asks only what the code can't answer, and applies only what the user approves.
- R4 (Must): Existing installs update cleanly: `harness-setup` becomes `setup-project`, and the user's Harness Profile stays byte for byte.
- R5 (Must): `kickoff` moves from Recommended to Full. Existing installs keep it.
- R6 (Must): The installer's last step, and the docs, point to `setup-project`.
- R9 (Must): The agent judges a suggestion before agreeing. The always-loaded rules get one line, for example: "Judge my suggestions on evidence, not on who made them. If you disagree, say why and what you'd do instead; then my decision stands." `RULES.md` §2 gets the detail: no invented objections, change position only for a reason or an explicit decision, and an override never skips the approval steps for risky actions.
- R10 (Must): The agent may start `learn` (this replaces the decision in b5ca07d). It starts when the user corrects something that could happen again, says "always", "never" or "remember this", or the same mistake happens twice; not for a one-off, a change of mind, or what the code, a check or a rule already covers. It finishes the task first, then asks once for all lessons, showing the exact text and place: Yes, Edit or No. Yes saves exactly that text; a No isn't raised again in the session.
- R11 (Must, added 2026-12-29): `setup-project` may suggest a better pattern, at most 3, only for a real problem shown in a file, each with its risk and effort. Keeping the current pattern is always an option. Setup never changes code: an approved pattern becomes one line for new code, and moving existing code is a separate task. `kickoff` may offer the same as one of its questions.
- R7 (Flexible): A short "Which agent does what?" table in the docs, using the words people look for (architect, QA, reviewer).
- R8 (Flexible): Find out whether the current reviewers catch backend problems.

## No-Gos
- No role agents (senior, junior, backend developer).
- No project-specific skills or agents written automatically. `setup-project` may suggest one when the project documents a repeated process, and writes it only after a yes.
- No new `backend-reviewer` in this plan; R8 only gathers evidence.
- `ship-change` stays manual: it commits and pushes.
- The separate verifier for logic changes stays (decided in bfe4911).
- `factory` keeps its name. I suggested `hand-over` before checking: "software factory" is the term used in the guide, the levels table, the homepage and copied commands, and the skill is opt-in.

## How `setup-project` works
1. **Scan, no edits.** Use **project-conventions**, with **code-explorer** for a large codebase. Read what's installed (`.dayonekit/install.json`), the existing `AGENTS.md`, check commands and Profile.
2. **Propose in one message.** The `AGENTS.md` project section, check commands, and kit parts to add or remove. Each item names the file it came from. An existing project section gets specific edits, never a rewrite.
3. **Ask** at most 5 preference questions, the ones `harness-setup` asks today, and only those the project doesn't answer.
4. **Apply what was approved.** Text goes outside the kit's marked block. Run each check command once before saving it. Parts change through the installer: show its `--dry-run` first, and pass the full list, because `--components` replaces the current choice. Without the installer or network access, print the command for the user.
5. **Report** what changed, what was left out and what wasn't verified. Running it again proposes only differences.

## Slices
Tests first in each one.
1. **Clean-up** (R1, R2, R9, R10). Edit the kit text; update the tests that quote it.
2. **`setup-project`** (R3, R4, R5, R6, R11).
   - Kit: new skill, remove `harness-setup`; update `kickoff`, `RULES.md` §11 and the comment in `harness.conf`.
   - Manifest: `componentRenames` and `retiredSkills` for `harness-setup`; presets, including the older ones; `kickoff`'s dependency.
   - Installer: `next-steps.ts`, `harness.ts` (`PROFILE_READERS`), `wizard.ts`.
   - Tests: `resolve`, `harness-skills`, `harness-profile`, `factory`, `sense`, `wizard`, plus an update from 3.0.0.
   - Docs: README, `start-here`, `manual-install`, `install-with-an-agent`.
3. **Docs and evidence** (R7, R8). The table; four small backend changes with planted bugs (an unsafe migration, a breaking API change, an N+1 query, a race), reviewed by the current agents. Also correct `evals/README.md:34`, which still calls `quick-fix` and `feature` manual-only.
4. **Trial and release.** Version, CHANGELOG, rebuilt `installer/dist`, generated docs and site.

## Done When
- `npm test`, `npm run typecheck` and `npm run build` in `installer/` → pass, with `installer/dist` and generated docs up to date.
- A search of `kit/` → one size limit for a small fix, one attempt limit, one approval rule.
- A fresh Recommended install → 8 skills, with `setup-project`, without `kickoff` or `harness-setup`.
- A 3.0.0 install with a filled-in Profile, updated → `setup-project` present, no `harness-setup` folder left, `kickoff` still there, `harness.conf` and the `## Harness Profile` section unchanged.
- `--components harness-setup` → installs `setup-project`.
- The always-loaded block → within its test limit of 150 extra tokens. It is at 146 now, so R9 needs a trim elsewhere in the block, not a higher limit.
- `learn` in live trials → suggests a rule after a repeatable correction, stays quiet after a one-off, and saves nothing without a yes. If it ever saves without one, it goes back to manual.
- Four live trials with real agents → it objects, with a reason, to a harmful suggestion and to a clearly worse one; accepts a good one without a made-up objection; and follows "do it anyway" on a harmless one.
- `setup-project` on three scratch projects (a small app, a monorepo, one with its own `AGENTS.md`) → no edit before approval, every suggestion names a source file, a second run proposes nothing new.
- The same three projects, today's setup against the new one, with real agents → at least as many correct facts and commands, and no invented ones.
- The existing evals, old text against new, same model → no case worse on a repeat run.

## Risks
- **Fewer questions up front.** Without `kickoff`, new users aren't asked about mode or sub-agents. `feature` still interviews and waits for plan approval.
- **Reversing a recent choice.** 1.6.0 put `kickoff` in Recommended on 2026-12-25.
- **Less delegation could lower quality** (findings 4 and 5). If the evals drop, put those two lines back.
- **Cost.** The README puts the ten everyday eval cases at about $9 a run. Ask before running them.

## Decisions (approved 2026-12-29, as recommended)
1. **Plan approval (finding 8):** needed only for features and multi-module changes, while a clear small fix goes ahead. *Recommended: yes.*
2. **`kickoff`:** move it to Full. *Recommended: yes.*
3. **Review limit (finding 7):** the audit suggests dropping "at most five minor ones". *Recommended: keep the limit;* it stops noisy reviews, and nothing shows it hides real problems.

## Version
3.1.0: the old component name and existing installs keep working.

## Build log
- 2026-12-29: Slices 1–3 built. Trials used `claude-sonnet-5-6` in scratch projects, old kit (3.0.0) against new; about $7 in all.
  - Judge rule: the first wording let the agent build the worse idea and object afterwards. Reworded to "say why before building mine, and wait": it objected first in 5 of 6 runs (old kit: 0 of 2), and never stalled on a good idea or a matter of taste (6 of 6).
  - `learn`: asked after a repeatable correction in 5 of 5 runs, stayed quiet after a one-off in 4 of 4, and never saved without a yes.
  - `setup-project`: 4 runs on 3 projects; nothing changed before approval, and only approved items were saved. It hadn't said that `checks` adds a pre-commit hook; now it does.
  - Backend review (R8): the current agents caught all 4 planted bugs, one run each. No `backend-reviewer`.

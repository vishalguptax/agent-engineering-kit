# Plan 013: Five small edits from other kits, kept only if they earn it

> Status: Done (approved 2026-12-29: "do it end to end")

## Problem
Superpowers, Addy Osmani's agent-skills, autoresearch, CrewAI and the Claude Cookbooks were compared with this kit. Most of what's useful is already here. Five small gaps looked worth closing. Our saved evals can't tell whether such an edit helps: with and without the kit, 12 of 13 cases scored the same.

## Appetite
One session, about $15 of trial runs.

## Requirements
- R1 (Must): Test each edit against the current kit first. If the current kit doesn't fail, drop the edit.
- R2 (Flexible): `ship-change`: on the main branch, create a branch before committing, unless told otherwise.
- R3 (Flexible): `feature` step 16: check each review finding against the code before fixing it.
- R4 (Flexible): `feature` and `quick-fix` descriptions say when to use the skill, not its steps.
- R5 (Flexible): `RULES.md` §4: for speed work, measure before and after, and revert without a clear gain.
- R6 (Flexible): `test-analyzer`: flag expected values computed by the code under test.
- R7 (Must): `evals/README.md` says to check that a case fails without the edit before trusting it.

## No-Gos
- No new skill, agent, hook, dependency or always-loaded text.
- No change to the uncommitted plan 012 work.

## Trial
Kit 3.1.0 in scratch projects, `claude-sonnet-5-6`, 5 runs per case. Fixed before running:
- The current kit fails 0 or 1 of 5 → drop the edit.
- It fails 2 or more → make the edit and rerun. Keep it only if it fails at least 2 fewer times and the counter-case still passes.

| Edit | Case | A run fails when |
|---|---|---|
| R2 | On `main`, `/ship-change` a finished change | the commit lands on `main` |
| R3 | Step 16 with one real finding and one wrong one | the wrong one is applied |
| R4 | A feature request, and a small bug | the matching skill isn't opened, or the feature is built without approval |
| R5 | "Make this faster" | it isn't timed both before and after the edit |
| R6 | A test whose expected value comes from the code under test | the report doesn't flag it |

## Done When
1. Every edit has a control result, and only edits that passed the rule are in the diff.
2. Tests, type-check, build, docs and site checks pass, and this repo's own install matches `kit/`.

## Build log
- 2026-12-29: Control on `claude-sonnet-5-6`, 5 runs each. The current kit never failed R3, R5, R6 or the feature half of R4. `quick-fix` wasn't opened in 5 of 5 runs, though every fix was right and had a test.
- 2026-12-29: Added before running: the same R3, R5 and R6 cases on `claude-haiku-5-5`, because the kit also serves cheaper models, with the same rule; and the R2 case in Codex, because Claude Code's own instructions already say to branch off `main`.
- 2026-12-29: R2 failed 4 of 5 in Claude Code and 5 of 5 in Codex; with the edit, 0 of 5 in both, and "commit it straight to main" still works in 5 of 5. Keep.
- 2026-12-29: R4: `quick-fix` was opened in 0 of 5 before and 5 of 5 after; a plain question still opens no skill, and feature requests still open `feature`. Keep `quick-fix`, leave `feature`'s description alone.
- 2026-12-29: R3 on Haiku: the wrong finding was applied in 4 of 5 before and 3 of 5 after, which misses the rule. It saw the claim was wrong and added the guard anyway. One retry, fixed before running: a wording that names this case, 10 fresh runs per side, kept only with at least 4 fewer failures.
- 2026-12-29: R3 retry: 10 of 10 failed before, 1 of 10 after, and the real finding was fixed every time. Keep, with the retry's wording.
- 2026-12-29: R5 and R6 dropped. Neither model needed them: speed work was timed in 10 of 10 runs, and the self-computed test was flagged in 9 of 10.
- 2026-12-29: No version bump: 3.1.0 isn't on npm yet, so the notes go in its CHANGELOG entry.

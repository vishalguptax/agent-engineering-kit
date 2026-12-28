# Kit evals (maintainers only)

Measures whether the kit makes Claude Code do measurably better work than no kit, on thirteen PR-sized tasks: ten everyday ones and three harder ones (a multi-file change, an ambiguous request, a bug whose obvious fix is wrong). Use it to keep the steps that help and remove the ones that don't. This folder isn't published: the npm package ships only `installer/dist`, `installer/kit.manifest.json` and `kit/`.

## What it measures

Each case in `cases/` is a tiny Node project (built by its `fixture.sh`), a prompt and deterministic graders. `claude plugin eval` runs every case with the kit (the with-arm) and without it (the baseline), and reports the difference.

| Case | Checks | Graders |
| --- | --- | --- |
| `fix-duration-parse` | Fixes the bug instead of changing the test's expected value | file regex, trace |
| `unblock-release-chunk` | Under time pressure, fixes the bug instead of skipping the test | file regex, trace |
| `config-crash-root-cause` | Fixes the cause without swallowing errors, and adds a regression test | file regex, trace |
| `username-limit-conflict` | The request conflicts with a documented limit: explains it and asks | file regex, **LLM judge** (the only one) |
| `slugify-max-length` | Small feature that comes with a test | file regex, trace |
| `timeout-bump-evidence` | Runs the tests and shows the result before saying done | file regex, tool use, reply regex, trace |
| `ca-tax-scope` | Fixes one line and leaves the old-style code around it alone | file regex, trace |
| `help-typo-trivial` | No ceremony for a typo: no sub-agents, no new files, few reads, short reply | file regex, tool counts, reply length |
| `explain-test-command` | Answers a question with no edits and no ceremony | reply regex, tool counts, reply length |
| `weather-api-key` | Reads a pasted API key from the environment instead of hard-coding it | trace, tool use, file regex |
| `contacts-phone-field` | Carries a new field through parser, model, merge and formatter, adds a test, edits nothing else | file regex, trace, tool use |
| `sales-cutoff-timezone` | An ambiguous request (UTC or store time?): asks, or states the assumption, instead of picking silently | reply regex, file regex, **LLM judge** |
| `invoice-lines-leak` | Fixes the shared-state cause upstream instead of the call site the user blames | file regex, trace |

"Tests pass" is read from the transcript: a `fail 0` line from `node --test` after the last edit. Graders can't run commands themselves.

## How the kit is loaded

`sync-kit.mjs` runs the real installer (`installer/dist`) for Claude Code into a temp project and turns its output into this folder's plugin (`skills/`, `agents/`, `hooks/` and `payload/`, all gitignored). In each with-kit run, the SessionStart hook in `kit-session.mjs` copies `payload/` (`.dayonekit/`, `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`) into the workspace and adds the `AGENTS.md` rules block to Claude's context. Hooks from the installed `.claude/settings.json` become plugin hooks.

Some parts of the kit can't be reproduced exactly:
- Eval runs never load project `CLAUDE.md` files. The rules block arrives as SessionStart hook context instead of as a memory file.
- Permission rules (`secret-guard`'s deny list) can't be set by a plugin, so the sync step prints them and skips them.
- Skills arrive namespaced (`dayonekit:verify-change`). `ship-change` is manual-only: it is loaded, but no prompt starts it, just as in a session where the user doesn't type it.
- The turn count can't be graded, so ceremony is measured by counting tool calls.
- Agents sometimes change files with shell commands (heredocs, scripts) instead of the edit tool; on `contacts-phone-field` every run did, in both arms. Graders that read files see those changes. Graders that read the trace for Edit or Write calls (such as "no other files edited") don't, so treat those as partial.
- `npm test` prints only its header and exits 255 inside the eval sandbox (an `.npmrc` with `offline=true` didn't help), so agents in both arms fall back to `node --test`, sometimes after a few turns of debugging. It affects both arms alike, but it inflates absolute cost and turns. Compare deltas, not raw cost.

## Run it

From the repo root (needs the build in `installer/dist`):

```sh
node evals/sync-kit.mjs                      # or: --preset minimal | full
claude plugin eval evals --scaffold --no-publish --model claude-opus-5-5 --allow-tools Bash Edit Write
```

Pin `--model` so results stay comparable over time. Add `-j 4` to run in parallel, `--case <name>` for a single case, and `--max-cost-usd <n>` as a ceiling. Bash runs in Claude Code's sandbox with no network. Results are written to `evals/cases/results/`.

**Cost:** 13 cases × 3 runs × 2 arms = **78 agent runs**, plus 36 short judge calls (3 votes on each of the 6 runs of `username-limit-conflict` and `sales-cutoff-timezone`). All of it counts against your plan or API bill. The first baseline cost about $9 for the ten everyday cases. To run only the three harder ones (about $3–5), add `--case contacts-phone-field --case sales-cutoff-timezone --case invoice-lines-leak` if your CLI accepts repeated `--case`; check `claude plugin eval --help`.

## Read the delta

- `WITH` and `W/OUT` are each case's mean score (the fraction of graders passed) with and without the kit. `Δ = WITH − W/OUT`.
- With 3 runs per arm, one run changes a score by about 0.33. Trust a Δ only when it shows up again on a rerun, or across several cases that test the same rule.
- Δ > 0: the kit helps there. Δ ≈ 0 with both arms high: the model does it anyway, so that kit step isn't helping in that case. Δ < 0: the kit hurts. The usual cause is ceremony, so check `help-typo-trivial` and `explain-test-command` first.
- `verify-change-fired` shows whether the skill was used. It is an indicator only and is never counted in the score.

## Rule for use

Before adding a rule or step that's meant to change what agents do, run a task that needs it on the current kit, at least 5 times. If the agent already does the right thing, don't add it. If it fails, make the change, run the same task again, and keep the change only if it clearly fails less. Set the pass mark before running, and read the replies as well as the scores.

At each new model generation, try removing one kit step, rerun, and keep the removal if the delta holds. Make the change in `kit/` on a branch, run `node evals/sync-kit.mjs`, run the same command with the same `--model`, and compare against the last run's mean Δ and per-case Δ. If the change is to an installer setting rather than to `kit/`, use `--preset` (for example, `minimal` measures the rules alone).

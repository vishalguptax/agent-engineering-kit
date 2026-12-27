# Plan 005: AI software factory levels, in any project

> Status: Built, except live agent sessions and evals (see Evidence). Approved 2026-12-25 ("Do all"): all four releases. Written against 1.5.0.
> Evidence: `reports/software-factory-audit.md`, `reports/any-project-robustness-audit.md`.

## Problem
The user wants the kit to support the AI software factory up to "the 5th level, the black box", in "any kind of project": multiple teams, multiple projects, monorepos, a project from scratch, a new module or a single feature. It should "ask user about approach", and the docs should be "easy to understand, easy to navigate".

Today the kit suits levels 1–3 in a single-package project. Its checks can pass without checking anything (audit items 1–3), so more autonomy on top of them would be unsafe.

## Appetite
Four releases, about ten small PRs. Each release is useful alone, and we can stop after any of them.

## How it will feel to use
**Installing.** The installer finds every package, its stack and commands, and shows what it couldn't find. It asks only what it can't detect: which AI tools, and in a monorepo, whole repo or one package.

**Starting work.** `kickoff` sends one message with at most three questions, skipping any the request or Profile already answers:
1. **What are you starting?** New project · New module or app · Feature · Fix
2. **How much should the agent do alone?**
3. **How should it run?** (as today: single session, sub-agents or fresh session)

| Level | Name in the kit | Agent does | You do |
|---|---|---|---|
| 0 | Advise | Explains and suggests; edits nothing | Write the code |
| 1 | Task | One small task (`quick-fix`) | Review it |
| 2 | Pair | `feature`, pausing after every slice | Steer each slice |
| **3** | **Review (default)** | `feature` to the end, as today | Approve the plan, review the change |
| 4 | Spec and leave | Builds an approved spec alone, up to a pull request with evidence | Approve the spec, review the pull request |
| 5 | Black box | Spec in, merged software out | Write the spec; handle what it escalates |

| Starting | Route |
|---|---|
| New project | `new-project` skill: questions, 2–3 stack options, smallest running app with one real test, fill in checks and `AGENTS.md`, then the first feature |
| New module or app | `feature`: copy the closest existing module's pattern, register it in the workspace, add its checks |
| Feature | `feature`, as today |
| Fix | `quick-fix`, as today |

## Requirements
**Release 1.5.1: checks that can be trusted**
- R1 (Must): with no commands configured, `check.sh` and `stop-gate` say "nothing was checked", never "pass". They don't block.
- R2 (Must): every script finds its own install, so a subfolder install works, including its hook line.
- R3 (Must): `check.sh --base <ref>` checks the whole branch, reads the gate's config from `<ref>`, and reports changes to gate files.
- R4 (Must): npm's placeholder test script is never suggested as a check.
- R5 (Must): fix the wrong statements in the docs.

**Release 1.6.0: any project**
- R6 (Must): detect workspaces (npm, pnpm, yarn, Go, Cargo) and each package's stack, frontend, commands and AI tools.
- R7 (Must): `checks.conf` sections can be limited to a folder, e.g. `[gate apps/web]`, and run only when it changed. Old files work unchanged.
- R8 (Must): suggest checks for Python, Go, Rust, Java and .NET, only where the project's files show the tool is used.
- R9 (Must): Update looks again: it offers newly found tools, and commands if `checks.conf` has none.
- R10 (Must): with no AI tool in the project, quick setup offers the ones on this computer.
- R11 (Must): a package install under a root install adds only its own project section, not a second rule block.
- R12 (Must): `new-project` skill, and the "what are you starting?" question in `kickoff`. Both, with `harness-setup`, join Recommended.
- R13 (Must): docs by situation: Start here, New project, Existing project, Monorepo and teams, Several repos, CI gate. README leads with these.

**Release 1.7.0: levels 0–4**
- R14 (Must): a `level` setting in the Profile (default 3) and the kickoff question. The user's choice for a task beats the Profile.
- R15 (Must): `factory` skill for level 4. It refuses to start until every Done When item has a check. It builds in a separate branch or worktree, stops after 3 failed attempts at the same problem, and ends with a pull request and its evidence.
- R16 (Must): the verifier works from the spec, tries every Done When item plus a combination the author's tests miss, and does so before reading those tests.
- R17 (Must): a "people decide" list (auth, payments, deletion, migrations, credentials, dependencies, gate files). Touching it stops the run and asks.

**Release 1.8.0: level 5**
- R18 (Must): level 5 is switched on per folder, by a person, and never offered as Recommended.
- R19 (Must): a readiness check refuses level 5, naming what's missing, unless the folder has working checks, a required CI gate, a people-decide list and a rollback note.
- R20 (Must): the CI gate, not the agent, allows the merge. Changes outside the folder or on the people-decide list need a person.
- R21 (Must): docs for running it unattended in a sandbox with a spending cap, for the tools whose docs support that.
- R22 (Flexible): a short run log: attempts, escalations and later reverts, so people can judge whether to widen or narrow level 5.

## No-Gos
- Building an orchestrator, server or ticket queue. The kit guides the user's own agent tool.
- Level 5 for a whole repository by default.
- Copies of outside services, or a hidden-test store.
- Separate rule sets per team with ownership. That stays in the `agent-owners` proposal; here, teams get per-package checks and `AGENTS.md`.
- New runtime dependencies.
- Claiming compliance with any standard.

## Rabbit Holes
- **Claude Code and package `AGENTS.md` under a root `CLAUDE.md`. Spike:** Investigate: does the package file still load? Success: seen in one real session. Boundary: one session, before R11.
- **Can the readiness check see branch protection? Spike:** Investigate: can it be read safely without new permissions? Success: a documented command. Boundary: one session. If not, ask the user to confirm it.
- **More build systems (Nx, Bazel, Gradle multi-project). Cut:** users write those commands by hand.
- **Always-loaded text growing. Bound:** `AGENTS.md` block stays under its existing test limit; level detail lives in the skills.
- **More questions annoying people. Bound:** three per message; never for trivial work.

## Done When
1. Python project with no commands → `check.sh` prints "nothing was checked"; `stop-gate` state is not `pass`.
2. Install in `apps/web`, failing test → `check.sh`, the hook line and `stop-gate` all fail it.
3. Branch with a committed `@ts-ignore`, an edited protected test or an emptied `checks.conf` → `check.sh --base main` exits 1.
4. Fresh `npm init` project with checks → the first commit succeeds.
5. pnpm monorepo with web, Go and Python packages → preview lists all three with their commands.
6. Change only in `apps/web` → the Go package's checks don't run.
7. Install in an empty folder, add a Node app, Update → its commands are offered.
8. "Start a new project" in an empty folder → a running app, one passing test and a non-empty `checks.conf`.
9. Every audit situation (1–10) → an automated test or a written reason why not.
10. Level 4 on a spec with an uncheckable item → refuses and names the item.
11. Level 4 change touching a people-decide path → stops and asks.
12. Level 5 without a required CI gate → refuses and names it.
13. From the README, each of the six situations → its guide in one click.
14. Existing 1.5.0 install, updated → same behaviour at level 3; the user's `checks.conf` is byte-identical.
15. Evals: no case scores lower than the 1.4.0 baseline; new cases cover levels 4 and 5 stopping correctly.

## Slices (one PR each, test first)
1. Honest empty checks and placeholder script (R1, R4; DW 1, 4)
2. Subfolder installs (R2; DW 2)
3. `--base` gate, CI recipe and security tests (R3; DW 3)
4. Docs corrections (R5) → **1.5.1**
5. Workspace and stack detection (R6, R8, R10; DW 5)
6. Folder checks, re-detection on update, package installs (R7, R9, R11; DW 6, 7, 14)
7. `new-project`, kickoff question and situation guides (R12, R13; DW 8, 9, 13) → **1.6.0**
8. Levels and the spec-first verifier (R14, R16)
9. `factory` at level 4 (R15, R17; DW 10, 11, 15) → **1.7.0**
10. Level 5 (R18–R22; DW 12, 15) → **1.8.0**

## Detail check
| Detail from the request | Where it landed |
|---|---|
| AI software factory only | Industrial and government versions left out of the design |
| "5 levels", "5th level, the black box" | Level table; R14–R22 |
| "robust enough to work with any kind of project" | Robustness audit; R1–R11; DW 9 |
| Multiple teams | R7, R13; ownership stays with `agent-owners` (No-Go) |
| Multiple projects | One install per repo; "Several repos" guide (R13) |
| Monorepo, different structures and patterns | R2, R6–R8, R11 |
| "will it adopt and change the kit settings" | Audit, "Does it adapt"; R6, R8, R9 |
| "any extra steps?" | Audit; R13 guides list them |
| "ask user about approach", multiple options | Kickoff questions; R12, R14 |
| From scratch / feature / new module | Route table; R12 |
| Documentation easy to understand and navigate | R5, R13; DW 13 |
| "check it with all the odds" | 23 projects tested; what wasn't is listed in the audit |
| "I don't want to fall behind" | Factory report, section 9 |

## Open questions
None. Decided 2026-12-25, using the recommendations: level 5 only in chosen folders; checks before levels; `kickoff`, `harness-setup` and `new-project` join Recommended.

## Build log
- 2026-12-25, slices 1–4 (1.5.1): honest empty checks, subfolder installs, `--base`, CI guide, docs corrections. A security review then got past `--base` in several ways; each reproduced case has a fix and a test, except the ones under "Left as is".
- 2026-12-25, slices 5–7 (1.6.0): package and language detection, Update looks again, package section under a root install, `new-project`, kickoff question, `docs/start-here.md`.
- 2026-12-25, slices 8–10 (1.7.0): `factory` skill for levels 4 and 5, spec-first verifier. A second security review found more gaps and two false failures; all fixed, with tests.
- 2026-12-25, added on request: a beginner walkthrough, a guide by role, examples per language, and website pages made from `docs/start-here.md` and `docs/ci-gate.md`.

**Made simpler than planned** (the user's core principle, repeated during the build):
- R6: packages are found by their project files, not by parsing five workspace formats.
- R7: the user lists a package's local dependencies in the section; the kit doesn't guess them.
- R13: one page with a section per situation instead of six pages.
- R14: no `level` setting. Level 4 is one more answer to kickoff's mode question.
- R15, R18–R20: one `factory` skill. Level 5's folders and "a person decides" list live in GitHub's `CODEOWNERS`, so there is no new config file, script or flag, and the agent can't open a folder itself.
- R22 (Flexible): the run log was dropped; the plan's Build log and the pull request already hold it.
- 1.8.0 was folded into 1.7.0.

**Left as is:** the stop-gate runs the project's checks after an agent's commit, but anti-cheat only sees uncommitted lines there; the CI gate covers committed ones. An agent with file access can edit the stop-gate's saved state. Only CI is authoritative.

**Spike, package `AGENTS.md` in Claude Code:** inconclusive (the control failed too). The package gets a `CLAUDE.md` with `@AGENTS.md`, which follows Claude Code's documented on-demand loading.

## Evidence
| Done When | Result |
|---|---|
| 1, 2, 3, 4 | `gate.test.ts`; also run by hand with the built installer |
| 5, 6 | `packages.test.ts`, `folder-checks.test.ts`; also run by hand on a web + Go + Python repository |
| 7, 14 | `adapt.test.ts` |
| 8, 10, 11, 12 | The skills' wording is tested. **Not verified in a live agent session** |
| 9 | Covered by the tests above; Windows, Nx, Bazel and multi-project Gradle not tested |
| 13 | `factory.test.ts` checks the links |
| 15 | **Not run:** the evals cost money, and the approved budget is nearly used |

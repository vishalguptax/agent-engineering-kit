---
name: factory
description: Hand over an approved spec and get back a finished, checked pull request, without questions in between (level 4), or let it merge without a person reading the code in folders the user has opened for that (level 5, the black box). Use only when the user asks for it by name, or chooses "Hand it over" at kickoff.
---

# Factory — hand over the spec, get back proof

The project's instructions (`AGENTS.md`, `CLAUDE.md`) take priority over the steps below.

- **Level 4:** the user approves the spec, you do the rest, and a person reviews the result.
- **Level 5, the black box:** the same, but nobody has to read the code, because the checks decide. Only when the user asks for level 5, and only in folders they have opened (step 5).

## 1. Ready? If not, refuse and name what's missing
- An approved plan in `.agent-kit/plans/`. If there's none, write one with the **feature** skill's phases 0–2 first; that's where questions belong.
- Every **Done When** item names a command, a test or an observable result that proves it. Name each item that doesn't, and stop. Never invent a check for it yourself.
- `sh .agent-kit/check.sh` says "checks passed" before you change anything.
- The work happens on its own branch, in its own worktree if your tool supports that.

## 2. A person decides
Stop and ask before touching any of these, even if the plan needs them:
- sign-in, permissions, payments, personal data, secrets;
- deleting data, or database migrations;
- dependencies;
- CI, `CODEOWNERS`, `.agent-kit/` (except the plan's Build log), and the plan's acceptance tests;
- anything on the Profile's "always ask before" list.

If the approved plan names the exact change, that is the decision: go on, and list it in the report.

## 3. Build without questions
1. Follow the **feature** skill from phase 3 to phase 6, one slice at a time. Commit each slice to the branch. Approving the spec for this skill is permission for that, not for anything on `main`.
2. When a small detail is open, take the simplest option that fits the plan, and write it in the Build log.
3. Stop, and report where you are, when the plan proves wrong, the scope outgrows it, or 3 attempts at the same problem have failed. A clear stop is a good result; a guess isn't.

## 4. Prove it, then hand it back
1. Use the **verifier** agent in a fresh context. Give it only the plan and the branch, not your summary.
2. Run `sh .agent-kit/check.sh --base <main branch>`. Never add `--allow-gate-changes`; that's for people.
3. Open a pull request if the user asked for one when handing over; otherwise leave the branch and offer to. It contains:
   - each Done When item with its evidence;
   - the choices you made, and anything from step 2;
   - what isn't verified;
   - how to undo it.
4. **Level 4 ends here.** Don't merge.

## 5. Level 5 only: may this merge without a person?
Check all of these yourself, on the main branch. If one is missing or you can't see it, say which, and finish at level 4.
- **The folder is open:** every changed file is in a folder that `CODEOWNERS` leaves without an owner, and everything else has one.
- **The gate covers it:** `.agent-kit/checks.conf` has commands for that folder, or for the whole project, and the change adds no suppressions.
- **The host enforces it:** the main branch requires a code owner's review and the CI gate. On GitHub: `gh api repos/{owner}/{repo}/rules/branches/<main branch>` shows `require_code_owner_review: true` and the gate under `required_status_checks`. If the project uses older branch protection instead, ask the user to confirm both.
- **You can't bypass it:** you aren't using an account that can skip those rules. If you can't tell, ask.
- **It can be undone:** the plan says how to roll it back, and you have checked that it works.

Then turn on the host's auto-merge for the pull request. Never merge it directly, never use an admin override, and never edit these settings: only a person opens a folder.

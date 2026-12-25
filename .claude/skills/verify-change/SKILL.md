---
name: "verify-change"
description: "Prove a change works - run the project's real format, lint, type-check, test, and build commands and exercise the actual behavior, fixing and retrying until it passes. Use before claiming any task is done, or when the user asks to verify, test, or check the work."
---

# Verify a change

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** section if there is one, take priority over the steps below.

1. Run all checks and exercise the real behavior of the current change: for a trivial change (a typo, text or a comment), do it yourself in this session; for any change to logic, use the **verifier** agent, which hasn't seen how the code was written. If `.agent-kit/check.sh` exists, it must pass too (`sh .agent-kit/check.sh`). Where the project lacks something, verify with what it has instead of skipping:
   - **No tests** for the changed code: exercise the behavior directly (run the command, call the endpoint, open the screen) and show the result.
   - **No lint, type-check, or build step:** say so; don't invent one.
   - **Not a git repository:** list the files you changed yourself, since `git diff` can't.
   - **Can't run something here** (needs credentials, hardware, a service): say exactly what wasn't run and how the user can check it.
2. If anything fails because of the current change:
   - find the root cause (the **diagnosing-bugs** skill if available, for anything non-obvious) and fix it — never by weakening tests, skipping checks, adding suppression comments, or swallowing errors;
   - run verification again;
   - repeat until it passes, or until 3 attempts on the same failure; then stop and report.
3. Pre-existing failures unrelated to the change: don't fix them silently; report them separately.
4. Final output: the verifier's result table, what was fixed, and an explicit list of anything NOT verified.
5. If starting or exercising the project took working out that its docs don't explain, or a note in `.agent-kit/verify.md` proved wrong, end with the lines you'd save there, so the next check starts from them. Write them only after I approve. Keep it under about 30 lines: how to start the project and tell it's ready, how to exercise it, and what can't be tested here and why. Only steps that worked in this session; no secrets, only the names of the variables needed.

Never say "done", "works", or "fixed" without this evidence.

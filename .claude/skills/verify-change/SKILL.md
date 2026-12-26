---
name: "verify-change"
description: "Prove a change works - run the project's real format, lint, type-check, test, and build commands and exercise the actual behavior, fixing and retrying until it passes. Use before claiming any task is done, or when the user asks to verify, test, or check the work."
---

# Verify a change

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including its **Workflow Preferences** section if there is one, take priority over the steps below.

1. Run all checks and exercise the real behavior of the current change: for a trivial change (a typo, text or a comment), do it yourself; for any change to logic, use the **verifier** agent. Fix problems you already see before starting it, and tell it any tool I named. If `.agent-kit/check.sh` exists, it must pass too (`sh .agent-kit/check.sh`). Where the project lacks something, verify with what it has instead of skipping:
   - **No tests** for the changed code: exercise the behavior directly and show the result.
   - **No lint, type-check, or build step:** say so; don't invent one.
   - **Not a git repository:** list the files you changed yourself.
   - **Can't run something here** (needs credentials, hardware, a service): say exactly what wasn't run and how the user can check it.
2. **Pick the tool to exercise it** in this order: what I or `.agent-kit/verify.md` say; what the project already uses; one already installed or connected, preferring one whose steps can be re-run. If the verifier couldn't reach a tool you have (a browser MCP, for example), do its listed checks yourself and add the results. Cover an important user flow with a lasting test if a suite exists.
   If there is none, ask me once, in plain words: what it does, why you recommend it, and that I can choose "I'll check it myself". Start from Playwright for web and Electron, Maestro for mobile, the platform's own UI test tools for other desktop apps. Check its current docs first. Never install anything without my yes; if you can't ask, report the check as not verified.
3. If anything fails because of the current change:
   - find the root cause (the **diagnosing-bugs** skill if available, for anything non-obvious) and fix it — never by weakening tests, skipping checks, adding suppression comments, or swallowing errors;
   - rerun only the check that failed; after 3 attempts on the same failure, stop and report;
   - once it passes, run the full verification from step 1 again. Only a full pass counts.
4. Pre-existing failures unrelated to the change: don't fix them silently; report them separately.
5. Final output: the verifier's result table, what was fixed, and an explicit list of anything NOT verified.
6. If starting or exercising the project took working out that its docs don't explain, or a note in `.agent-kit/verify.md` proved wrong, end with the lines you'd save there, so the next check starts from them. Write them only after I approve. Keep it under about 30 lines: how to start the project and tell it's ready, how to exercise it and with which tool, and what can't be tested here and why. Only steps that worked in this session; no secrets, only the names of the variables needed.

Never say "done", "works", or "fixed" without this evidence.

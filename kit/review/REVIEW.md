## Review instructions (Agent Engineering Kit)

Use these when reviewing a change in this repository. The project's own instructions (`AGENTS.md`, `CLAUDE.md`) still apply.

### Report
- Bugs: wrong logic, unhandled edge cases or error paths, race conditions, broken contracts with callers.
- Errors that are swallowed or turned into wrong results: empty catch blocks, ignored return codes, fallbacks that hide a failure.
- Tests weakened to pass: deleted, skipped or loosened tests, removed assertions, snapshots updated without a reason, values hard-coded to satisfy a test.
- New suppressions of type or lint errors (such as `@ts-ignore`, `eslint-disable`, `# noqa`, `# type: ignore`, `nolint`) without a stated reason that holds.
- Security: secrets or credentials in code, input not validated at a boundary, missing authorization checks, user input used unsafely in queries, shell commands, file paths or HTML.
- Changes outside the task: unrelated refactors, renames, reformatting or dependency changes mixed into the diff.
- Placeholders presented as finished: `TODO: implement`, stubs, mock data in production code paths.

### Don't report
- What the project's automated checks already enforce, such as formatting, lint and type errors.
- Style preferences that the surrounding code doesn't already establish.
- Generated files, lockfiles and vendored code.

### Evidence and volume
- Give each finding a `path:line` and say what goes wrong and when. A claim about behavior needs the code that shows it, not a guess from names.
- Lead with the most serious findings, and report at most five minor ones.

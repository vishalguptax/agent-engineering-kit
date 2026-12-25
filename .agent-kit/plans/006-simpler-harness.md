# 006: Simpler harness settings (1.7.1)

> Status: Done. Approved by the owner on 2026-12-25 ("do all and release").

Three simplifications from the audit of past versions. Rule: nothing a project already set up stops working.

| Change | How existing projects keep working |
|---|---|
| No Cost setting | The hook ignores a `cost:` line |
| Presets: recommended, minimal, full | `olderPresets` in the manifest keeps the old names and contents |
| Asking rules only in the AGENTS block and RULES §11 | No rule removed; the skills link to §11 |

## Tried and dropped: the Profile in one file
With the Profile only in `.agent-kit/harness.conf`, live agents never opened it and broke an "always ask before" rule in 3 of 3 runs. With the section in `AGENTS.md`, they kept it in 3 of 3 (`claude-haiku-5-5`, `AGENTS.md` passed as instructions). So both files stay. One file could work only if it's `AGENTS.md`, with the hooks reading it.

## Done When
1. The full test suite, type-check and shellcheck pass.
2. The published 1.7.0 updates to this version, and an existing Profile section and `harness.conf` stay byte for byte.
3. `new-project` and `factory` (level 4) are tried in a live session, within the remaining evals budget.

## Evidence (2026-12-25)
- Live runs, `claude-haiku-5-5`, scratch projects:
  - `factory`, level 4: built on its own branch with evidence, `main` untouched; refused a spec whose Done When item had no check.
  - `new-project`, named: running tool, one passing path test, "checks passed".
  - "Start a new project: ..." without the skill's name: built an app without asking (1 of 1). After pointing the AGENTS block to the skill: asked 3 questions and wrote no file (3 of 3).
- Published 1.7.0 with an existing Profile updated to this version: `harness.conf` and the section unchanged.
- Not verified: level 5 on a real repository, Windows, the full evals, other models and tools.

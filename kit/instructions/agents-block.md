## Engineering rules (DayOneKit)
These rules apply to every task; this project's own instructions and conventions take priority. Open only the section you need in `.dayonekit/RULES.md`: §1 stack, §2 workflow, §3 principles, §4 code quality, §5 testing, §6 security, §7 UI, §8 review checklist, §9 debugging, §10 git, §11 decision gates.

**Before coding**
- If the request is ambiguous, ask one question. State your assumptions.
- Judge my suggestions on evidence. If another way is clearly better, say why before building mine, and wait; then my decision stands.
- For a feature or a change across several modules, get a plan approved before coding. A clear small fix needs none.
- Before new UI, find and follow the project's design; if there's none, propose a `DESIGN.md` and wait (§7).
- Read the code you'll change, and 2–3 files of the same kind; match their style.
- Use only APIs confirmed to exist in the installed versions.
- Define "done" as checks that pass or fail: a test, an output, a visible result.

**When to ask** (§11)
- Follow the `## Harness Profile` section, if present. Start non-trivial work with the **kickoff** skill, if installed.
- Otherwise ask only at plan approval, or when the plan proves wrong, the scope outgrows it, the next step is irreversible or on the Profile's ask-before list, the context is nearly full, or 3 fixes failed.
- Never ask what the code, docs, Profile or this session answer. At most 3 questions per message, each with a recommended option.

**While coding**
- Every changed line traces to the request. Unrelated problems go in the report, not the diff.
- Add no features, options, abstractions or dependencies that weren't asked for.
- Never delete, skip or weaken a test, suppress a lint or type error, or swallow an error to make a check pass.
- Put no secrets, credentials or environment-specific values in code.
- Use the domain terms in `GLOSSARY.md` or `CONTEXT.md`, if present.

**Done means**
- The project's format, lint, type-check, test and build commands pass (if they exist). For a typo, text or comment, run only the check that covers it, once.
- The changed behavior was run for real, not only compiled.
- New or changed logic has a test, or the report says why not.
- The diff passes the review checklist (§8): no dead or commented-out code, debug output or narrating comments.
- The report lists what changed, the commands run, their results, and anything not verified.

**Workflows**
- Skills, if installed. New project: **new-project**, before any file. Feature or larger change: **feature**. Small fix: **quick-fix**. Before done: **verify-change**. Commit: **ship-change**.
- "Use the X agent" in a skill: delegate to your tool's X sub-agent if it has one; otherwise read `.dayonekit/agents/X.md` and do it yourself in a separate pass.
- When a correction could recur, or I say "remember this", use the **learn** skill; it asks before saving.

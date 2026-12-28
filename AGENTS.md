## Project Overview
DayOneKit: rules, agents, skills and hooks that make AI coding agents ship clean code, plus a safe terminal installer (quick setup, guided steps, CLI) that puts them into any project in each tool's format.
- Tech stack: TypeScript (strict, ES2022, NodeNext) on Node.js 18+, npm, tests with node:test via tsx, no runtime dependencies. Kit content is Markdown, a Node script and a POSIX sh script. No linter/formatter configured.

## Commands
Run these inside `installer/`:
- Install: `npm install`
- Test: `npm test` (from the repo root, `npm test` does the same)
- Single test file: `npx tsx --test test/<name>.test.ts`
- Type-check: `npm run typecheck`
- Build: `npm run build` (commit `installer/dist/`)
- Regenerate docs: `npm run docs` (commit `docs/components.md`, `docs/supported-tools.md`)
- Run the quick setup from source: `npm run dev` (in a scratch project folder); dry-run against a scratch dir: `npx tsx src/index.ts --target /tmp/x --dry-run`
- Programs for computers without Node: `npm run standalone -- --only linux-x64`, then `npm run smoke-standalone -- standalone linux-x64`
- Website: `npm run dev` or `npm run build` inside `website/` (own packages), then `node scripts/check-site.mjs website/dist` from the repo root
- Website text (from the repo root): `node scripts/build-site.mjs --offline` refreshes `site/`; its tests run with `npm test`

## Key Directories
- `kit/`: what gets installed (agents, checks, hooks, instructions, rules, skills, templates)
- `installer/src/core/`: scan, plan, apply, merge, uninstall, record, path safety (no UI code)
- `installer/src/cli.ts` (flags) and `installer/src/wizard.ts` (quick setup + guided steps): the front ends
- `installer/src/tools/profiles.ts`: per-tool profiles; `installer/src/render/`: per-tool format renderers
- `installer/kit.manifest.json`: every component and preset
- `install.sh`, `install.ps1` (PowerShell): install without Node; download the program that `installer/scripts/build-standalone.ts` builds
- `installer/test/`: node:test tests and fixtures
- `docs/`: user docs (`components.md` and `supported-tools.md` are generated)
- `website/`: the website (Astro and Starlight; homepage drawings in `website/src/home/`). Never add its packages to the installer
- `site/`: the text of the website's pages, which `website/scripts/prepare.mjs` reads; `scripts/build-site.mjs` fills its `bake:` regions; page titles, descriptions, FAQs and per-tool search terms are in `scripts/site-content.json`

## Conventions
- Kit content is written for every tool: no Claude-only syntax; canonical frontmatter only.
- Tests use `node:test` + `node:assert/strict`, one file per core module in `installer/test/`.
- Read and write target files only through `resolveInside` / `readTargetFile`; treat the target project as untrusted.

## Do / Don't (learned from past mistakes)
- Do update `installer/kit.manifest.json` when adding or removing a kit file; add `globalRewrites` for project-relative paths.
- Do commit a rebuilt `installer/dist/` and regenerated docs (tests fail if they're stale), and the rebuilt site after changing `CHANGELOG.md`, `install.sh`, `install.ps1`, `kit/`, the manifest or the version (`node scripts/build-site.mjs --offline`).
- Don't add runtime dependencies without opening an issue first.
- Do write the test first for any logic change, and add a security test for any new file operation.

## Workflow Preferences
- Bump `kitVersion` and add a CHANGELOG entry for user-visible changes.
- In the same PR as a user-visible change, update every page it affects: `README.md`, `docs/` and the website. Search them for the old behavior and for places that list similar features.
- One concern per PR; describe what, why, how tested, risks.
- Check website changes in a browser: light, dark, phone width.

<!-- dayonekit:start -->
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
<!-- dayonekit:end -->

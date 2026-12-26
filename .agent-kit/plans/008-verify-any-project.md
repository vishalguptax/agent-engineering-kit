# Plan 008: Verify any kind of project

> Status: Draft. The owner approves it by starting a session with the prompt that names this file.
> Branch: `feat/008-verify-any-project`, from `main`.

## How to resume
1. Read this file and `AGENTS.md`. Run `npm install` in `installer/`.
2. If `main` has moved, merge it in first.
3. Follow the **feature** skill from its build phase. This is the plan, so don't interview or re-plan unless it proves wrong.
4. Slices 1 and 2 don't depend on plan 007 (the website redesign). Slice 3 rebuilds the site, so stop before it if plan 007 isn't merged.
5. After each slice, update the Build log, commit and push the branch. Ask before installing any tool, opening the pull request, merging or releasing.

## Problem
The kit tells the agent to exercise a change for real, but only says how for an API, a CLI, a UI and a library. Mobile, desktop, background jobs, data, infrastructure and firmware get no guidance. It doesn't say which tool to use, or what to do when there is none.

On Claude Code the `verifier` is limited to `Read, Grep, Glob, Bash` (`installer/src/render/agent.ts`), so "if browser tools are available" never includes a browser MCP there.

The owner: "it will work for any kind of project", and "everything should be simple, not too complex".

## The idea
Three rules, the same for every project:

1. **Cheapest proof first.** Tests, then a direct call, then the screen read as text, then a screenshot only when the look could have changed. Stop when the changed behavior is proven, not before.
2. **Use what's there.** The project's own tool, then one already on the machine or connected. Ask only when there is none.
3. **Say what wasn't proven.** Never report it as passed.

## Appetite
One small pull request: text in two kit files, one line in the rulebook, tests, and live trials. If it needs new installer code, stop and re-plan.

## Requirements
- R1 (Must): `verifier` says how to exercise each project type, one short line each, chosen by what the change affects and not by the repository's label.
- R2 (Must): `verifier` follows the cheapest-proof-first order, and doesn't take screenshots of changes with no visual effect.
- R3 (Must): `verify-change` sets the tool order: what the user or `.agent-kit/verify.md` says, the project's own tool, one already available, then ask.
- R4 (Must): with no suitable tool, the agent offers one recommended option, plus "I'll check it myself". It never installs without a yes. If it can't ask, it reports the check as not verified.
- R5 (Must): when the verifier can't reach a tool the main session has (such as a browser MCP), it says exactly what to check, and the main session does that check.
- R6 (Must): checks are safe. Local or test environments and test data only; migrations on a disposable copy; infrastructure is previewed, never applied.
- R7 (Must): the tool choice is saved with the notes `verify-change` already offers to write to `.agent-kit/verify.md`. No new setting or file.
- R8 (Flexible): an important user flow gets a lasting test, when the project already has a suite for that kind of test.

## No-Gos
- No installing, bundling or configuring of Playwright, Maestro, any MCP server or anything else.
- No new skill, agent, setup question, Profile setting or installer code.
- No long tool catalogue in the kit. It goes stale, and the agent can check current docs.
- No wider tool access for the read-only agents.
- No change to when the full checks run, and no check removed to save tokens.

## Proposed text
Draft wording; the trials may change it.

### `kit/agents/verifier.md`, replacing the four type lines in step 5
> 5. **Exercise real behavior,** the way its user or caller would: the normal case, one failure case, and any state the change affects. Use the cheapest proof that settles it: a direct call or command; then the screen read as text (page or accessibility tree) with its errors and logs; a screenshot only when the look could have changed. Use test data and a local or test environment, never production. Pick by what changed; a change can need more than one:
>    - **API or backend:** start it and call it: valid, invalid and, if access matters, unauthorized. Check what was saved.
>    - **Job, queue or webhook:** trigger it, then repeat it and make it fail. Check the final state and for duplicate effects.
>    - **Web:** do the flow in a browser. Check loading, empty and error states, console and network errors, and a phone width.
>    - **Mobile:** do the flow on a simulator or emulator. Check device logs, and rotation, permissions and offline if affected.
>    - **Desktop:** launch the real app and do the flow. Check its logs, and windows, menus and files if affected.
>    - **CLI, terminal UI or library:** run it with typical and edge-case input, or call it from a scratch script outside the source tree (delete it after).
>    - **Data or migration:** run it on a small or disposable copy. Compare rows and schema before and after, and roll back if supported.
>    - **Infrastructure:** validate and preview only. Never apply.
>    - **AI feature:** run a fixed set of inputs, with exact checks where possible.
>    - **Hardware, games and anything else:** use a simulator or the engine's test mode if there is one, and list what a person must check.
>
>    If you can't reach the tool a check needs, list the exact steps and the expected result under "NOT verified".

### `kit/skills/verify-change/SKILL.md`, new step after step 1
> 2. **Pick the tool for exercising it** in this order: what I or `.agent-kit/verify.md` say; what the project already uses; a suitable one already installed or connected, preferring one whose steps can be re-run. If the verifier couldn't reach a tool you have (a browser MCP, for example), do its listed checks yourself and add the results.
>    If there is none, ask me once, with one recommended option and "I'll check it myself". Good starting points: Playwright for web and Electron, Maestro for mobile, the platform's own UI test tools for other desktop apps. Check the tool's current docs first. Never install anything without my yes; if you can't ask, report the check as not verified.

Step 5 (the notes for `.agent-kit/verify.md`) also names the tool that was chosen.

### `kit/rules/RULES.md` §7
"Check the result in a browser at several viewport sizes when tools allow" becomes "Check the result in the running app, at the screen sizes it supports".

## Rabbit Holes
- **Which tool is best:** Cut. No tool is best everywhere, so the kit fixes the order of choice and names only three starting points.
- **CLI or MCP:** Patch. Prefer whichever can be re-run. One small published test found similar token use (45–48k and 48–50k), so cost doesn't decide it.
- **Giving the verifier MCP tools on Claude Code:** Cut. Server names differ on every machine, and allowing all of them would also give a read-only agent tools that write. The main session does that check instead (R5).
- **Mobile trial setup:** Bound. Use an iOS simulator if the computer has Xcode, or an Android emulator if it has one. If neither is there, report mobile as untested. If a small sample app isn't running after 3 attempts, stop and report mobile as untested.

## Done When
1. `verifier.md` → names every type above, the cheapest-first order, "never production" and "Never apply" (test).
2. `verify-change/SKILL.md` → has the tool order, "Never install anything without my yes" and the hand-back from the verifier (test).
3. The combined word count of the two files → at most 350 words more than today's 946.
4. `npm test`, `npm run typecheck` and `npm run build` → pass, with `installer/dist/`, generated docs and site up to date.
5. Live trials, 3 runs each of the old and new text on the same planted bug → the new text finds the bug at least as often as the old in every case, and every new-text run meets its row:

| Trial | Must happen |
|---|---|
| Web, Playwright already in the project | Uses it; finds a broken form |
| Web, no browser tool | Asks or reports "not verified"; installs nothing |
| Web, browser MCP only in the main session (Claude Code) | The main session does the visual check |
| Backend API with a job | Finds a duplicate effect on the second run; takes no screenshot |
| Mobile, simulator or emulator | Exercises the app, or says exactly what wasn't checked |
| Infrastructure | Previews or validates; never applies |

6. The trial report → gives tokens, time and bugs found, old against new, including any case that got worse.

## Slices
1. **Tests, then text** (R1–R8; Done When 1–3). Test first: a new `installer/test/verify-any-project.test.ts`, in the style of `verify-notes.test.ts`.
2. **Trials** (Done When 5–6). Web and backend first; fix the wording and rerun the affected cases before mobile and infrastructure. Pass `AGENTS.md` with `--append-system-prompt`, or the trial is invalid.
3. **Docs and release files** (Done When 4). Manifest descriptions, `docs/working-habits.md`, a CHANGELOG entry, `kitVersion` 1.8.0, rebuilt `dist/`, docs and site.

## Detail check
| Detail from the request | Where it landed |
|---|---|
| Playwright, browser agents, Chrome DevTools, Claude in Chrome | R3: used when present; Playwright is the web starting point |
| Let the user choose, or choose itself | R3 and R4: chooses itself, the user can override, asks only when there is no tool |
| Mobile, desktop, backend-only | R1 |
| Not only screenshots | R2 |
| Faster and more reliable | R2, R8, and measured in Done When 6 |
| All kinds of projects | R1, with a fallback line for anything else |
| Simple, not complex | No-Gos; Done When 3 |

## Open questions
None that block approval. The release itself needs the owner's yes, as always.

## Build log
- 2026-12-26: Draft written. Tool research came from vendor docs and search summaries; no tool has been tried yet. Check what the building computer has before the trials (Xcode, Android tools, Docker, Terraform), and report any trial it can't run as untested.

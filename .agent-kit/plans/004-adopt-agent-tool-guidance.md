# Plan 004: Adopt current agent-tool guidance across every supported tool

> Status: Done (1.4.0 on branch feat/1.4.0-adopt-guidance; approved 2026-12-22: all recommendations accepted — 1.3.1 for slices 1–3, review policy in `recommended`, explorer step conditional)
> Researched 2026-12-22. Every claim below comes from a vendor's own docs or changelog, fetched that day (raw pages where possible). Claims checked again by hand are marked ✔. Copies are in the session scratchpad (`docs/`, `research-a|b|c/`, `verify/`).

## Problem
The kit installs into 19 tools. In the last six months several of them changed things the kit depends on. Four tools now read a review-instructions file. Codex ignores the setting the kit uses to make its agents read-only. Codex and Devin ignore the kit's manual-only skill flag. Antigravity's stop hook now has the fields the kit was waiting for. Cursor's docs now redirect to "Grok Build". Vendors also publish new advice on how to write instructions. The user asked to gather everything worth adopting and to plan it carefully, "for every agent and every AI provider", not only Claude Code.

## Appetite
About 4–5 days, as 7 small PRs (one concern each). Slices 1–3 fix things that are wrong today; do them first. Slices 4–7 add value. Slice 8 is an optional measurement spike.

## Findings by tool (only what affects the kit)
| Tool | Finding | Source |
|---|---|---|
| **Codex** | ✔ `sandbox_mode`, `approval_policy`, `model_provider` and `mcp_servers` "don't override the parent configuration when placed in a custom agent file". The kit's `sandbox_mode = "read-only"` (`installer/src/render/agent.ts:67`) does nothing. | developers.openai.com/codex/subagents |
| Codex | ✔ A skill becomes manual-only through `agents/openai.yaml` → `policy: allow_implicit_invocation: false`. The kit doesn't write this, so `ship-change`, `feature`, `quick-fix` and `learn` can start on their own in Codex. | developers.openai.com/codex/skills |
| Codex | ✔ Since CLI 0.176.0 the model sees skill **names and locations only**, not descriptions: "give it a name that describes the task". | same |
| Codex | ✔ GitHub review reads a `## Code Review Rules` section in the AGENTS.md closest to the change, plus the root file. "Leave mechanical checks in CI." | developers.openai.com/codex/integrations/github |
| Codex | Stop input has `stop_hook_active` only. No field for background work and no block cap. Hooks are trusted by content hash; the kit already warns about this. | developers.openai.com/codex/hooks |
| Codex | GPT-6 Astra blog: "the same instructions can lead to unnecessary testing". Strong boundary wording means "Astra could take it too seriously and may stop work". Keep skill descriptions "as short as possible". | developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra |
| **Claude Code** | ✔ `/code-review` and Code Review read the root `REVIEW.md` from the **default/base branch**. It changes what is flagged, not the format. | code.claude.com/docs/en/code-review-customize |
| Claude Code | ✔ Stop input `background_tasks` (`subagent`, `workflow`, `teammate`, `shell`, `monitor`, …). Subagents run in the background by default, so a Stop can mean "paused", not "done". The kit's stop-gate would run checks on half-finished work. | code.claude.com/docs/en/hooks |
| Claude Code | ✔ 2.1.347, breaking: when `CLAUDE_CONFIG_DIR` is set, `~/.claude` instructions stop loading. The kit's global install always writes `~/.claude` (`installer/src/core/target.ts:23`). | CHANGELOG |
| Claude Code | ✔ Best practices: drop IMPORTANT/ALL CAPS ("mostly makes Claude over-apply the rule"). "Use proactively" in agent descriptions is still recommended. A reviewer should "report gaps that affect correctness and skip style". | code.claude.com/docs/en/best-practices, sub-agents |
| **GitHub Copilot** | ✔ Code review "also reads custom instructions from CLAUDE.md, GEMINI.md, and REVIEW.md". It reads them from the **head branch**. Custom agents: `infer` is retired, replaced by `disable-model-invocation`/`user-invocable`. Stop block cap is 8. | docs.github.com/…/use-code-review, hooks-configuration |
| **Kilo Code** | `REVIEW.md` at the root (behind a toggle), read from the **base branch**, **cut off after 10,000 characters**. | kilo.ai docs |
| **Cursor → "Grok Build"** | ✔ cursor.com/docs/* returns 308 → docs.grok.com/build/agents-window/*. Same `.cursor/` paths. Bugbot reads `.cursor/BUGBOT.md` (root and nested). Project rules apply to Bugbot only if BUGBOT.md links to them. Limits: 30k characters per file, 100k in total. Stop cap: `loop_limit`, default 5. | docs.grok.com/build/agents-window/bugbot, hooks |
| **Google Antigravity** | Stop input `fullyIdle` ("false if active background tasks are still running") and loop guard `continuationActive`. The kit skipped Antigravity's stop hook because "its working folder and loop guard aren't documented"; the loop guard is now documented. Rules budget: 20,000 tokens (an always-on rule over budget is cut down to its description). Built-in `/learn` (possible clash with the kit's `learn` skill). Supports Agent Plugins 1.1.0 portable hooks. | antigravity.google/docs/hooks, rules |
| **Gemini CLI** | Replaced by Antigravity CLI for unpaid and Google One users since 2026-06-18. The Gemini Code Assist **GitHub app** is shutting down for consumers. Paid/API-key Gemini CLI continues (v0.74.1, 17 Dec). | geminicli.com/docs; Google Developers blog 2026-05-19 |
| **Devin Desktop** | Devin Local replaces Cascade. Manual-only skills: `triggers: [user]`. "Rules and AGENTS should be kept as small as possible." | docs.devin.ai |
| **Junie** | Stop hook with `stop_hook_active`, cap 8 (`JUNIE_STOP_HOOK_BLOCK_CAP`). `/review` reads project guidelines and review skills. `JUNIE_HOME`. | junie.jetbrains.com/docs |
| **Augment** | Review reads AGENTS.md plus `.augment/code_review_guidelines.yaml` (YAML, its own schema). Stop hooks can't block. | docs.augmentcode.com |
| **Kiro / OpenCode / Zed / Amp / Warp / Cline / Aider** | No review file. OpenCode and Zed honour `disable-model-invocation`. Kiro warns past 40k characters per steering file. Amp caps continuations at 5. Warp: `WARP.md` beats AGENTS.md. Cline doesn't list `.agents/skills`. Aider: no changes. | vendor docs |
| **Standards** | Agent Skills spec has no manual-only field (only name, description, license, compatibility, metadata, allowed-tools). AGENTS.md defines no home-folder variable. | agentskills.io, agents.md |

**Not official, so not acted on:** "Claude Code handbooks" (all third-party). OpenSpec is a third-party tool; it coexists with the kit (its skills are named `openspec-*`, so no clash) and is covered only in docs.

## What the kit already gets right (no change)
- The Codex re-trust warning (`profiles.ts:149`). Zed's "first rules file wins" warning. The `@AGENTS.md` import for Claude Code.
- The stop-gate's 3 blocks stays under every documented cap: Claude 8, Copilot 8, Junie 8, Cursor/Grok 5, Amp 5.
- Plans already outlive the session (`.agent-kit/plans/`).

## Requirements
**Correctness fixes (things the kit gets wrong today)**
- R1 (Must): **No false "read-only" on Codex.** Drop `sandbox_mode` from Codex agent files. The read-only promise for Codex becomes "by instruction only" in `docs/supported-tools.md` and in the preview the installer shows. Same audit for every other agent format: does the tool honour what the kit writes? (Claude `tools`: yes. Cursor `readonly`: yes per docs. OpenCode `permission.edit: deny`: check.)
- R2 (Must): **Manual-only skills stay manual in every tool that has a switch.**
  - Codex: write `agents/openai.yaml` with `policy.allow_implicit_invocation: false` beside each skill whose canonical frontmatter has `disable-model-invocation: true`.
  - Devin: `triggers: [user]` is a field in the shared SKILL.md. Spike first: do other tools reject unknown frontmatter keys? Claude Code ignores them; claude.ai uploads reject them, but the kit doesn't upload.
  - Tools with no switch (Antigravity, Kiro, Cline, …): list them in supported-tools.md as "may start these on their own".
- R3 (Must): **The stop-gate never judges unfinished work.**
  - Claude Code: allow the stop when `background_tasks` has a `subagent`, `workflow` or `teammate` entry. `shell`/`monitor` entries don't count (a dev server would otherwise switch the gate off for good). Unknown types don't count either.
  - Antigravity: allow the stop when `fullyIdle === false`.
  - Codex, Copilot, Cursor, Devin, Gemini, Junie: no such field is documented, so behaviour stays the same. The docs table says so.

**Adopt**
- R4 (Must): **One review policy, written where each tool's reviewer reads it.** One canonical file, `kit/review/review-rules.md`, kept **under 10,000 characters** (Kilo's cut-off). The installer writes it inside managed-block markers, so the user's own content survives:
  | Target | Tools |
  |---|---|
  | root `REVIEW.md` | Claude Code, GitHub Copilot, Kilo |
  | `.cursor/BUGBOT.md` | Cursor/Grok Build Bugbot |
  | `## Code Review Rules` section | Codex (Spike: a short pointer to REVIEW.md vs the full rules inside the AGENTS.md block, which costs every tool context in every session) |
  | nothing new | Junie, OpenCode, Augment (they read AGENTS.md) |

  Content is calibration, not a copy of RULES.md §8:
  - Don't report what CI/`check.sh` already enforces (every vendor says this).
  - Always check for weakened tests, suppressions, swallowed errors, secrets, and changes outside the plan.
  - Claims need a `file:line` citation.
  - Cap nits.

  It uses no vendor's severity labels.
- R5 (Must): **Plain instructions, per every vendor's advice.**
  - Lowercase the emphasis in kit content (`PROACTIVELY`, `AFTER`, `STOP`) and keep "use proactively" (Claude, Cursor).
  - Give the reviewer agents that lack it the noise control ("report only what affects correctness, security or the plan; skip style; cite file:line").
  - Re-read the AGENTS.md block against the Astra blog. Keep the "done means checks pass" rules: they are the kit's purpose, and the stop-gate makes them deterministic anyway.
  - Inputs: `/doctor prompt-audit` (Claude) plus the OpenAI, Anthropic and Devin guidance above. Adopt a finding only when it matches a cited source. List the rest in the PR as declined.
- R6 (Must): **Skill names that describe the task** (Codex now sees names only). Model-invoked skills are kickoff, verify-change, project-conventions and harness-setup. Decide each against the Codex rule. Renaming means migrating installed copies, as the kit did for `ship` → `ship-change`.
- R7 (Must): **Profile refresh.**
  - Cursor docs URLs → docs.grok.com and the display name "Cursor (Grok Build)". Spike: is the kit's separate `grok` profile now the same product?
  - Gemini CLI note: the free tier moved to Antigravity CLI.
  - Antigravity: install the stop-gate now that the loop guard is documented (Spike: the working folder).
  - Antigravity `/learn` clash check.
  - Cline: re-check whether it reads `.agents/skills`.
  - Update the `checked` dates.
- R8 (Must): **Respect config-home variables where the kit writes a home folder.** Global install: `CLAUDE_CONFIG_DIR` (absolute path → target that folder; a value starting with `~` → refuse with a clear message, since Claude Code doesn't expand it either). The home-skills collision check reads `COPILOT_HOME`/`JUNIE_HOME`/`KILO_CONFIG_DIR` where the profile uses those folders. Codex skills live in `~/.agents/skills`, **not** under `CODEX_HOME`, so nothing changes there.
- R9 (Flexible): **Docs: "Works with your tool's built-ins".** A table of each tool's built-ins that overlap kit parts (Claude `/code-review` `/simplify` `/verify` `/goal`; Codex `/review` `/plan` `/goal`; Copilot CLI `/review` `/security-review` `/plan`; Grok Build `/review` and Bugbot; Junie `/review`; Antigravity `/learn`) and which to use when. Spec-driven tools (OpenSpec, Kiro specs): pick one planning flow per change.
- R10 (Flexible, maintainer-only): **Measure the kit.** `claude plugin eval` on the kit's skills, with and without the kit, plus `/skill-doctor`. Claude-only tooling, but it measures the shared skill text. Needs a token-spend decision first.

## No-Gos
- Removing "use proactively" (Claude and Cursor docs both recommend it).
- Renaming `verify-change` to `verify`. In Claude Code it would replace the bundled `/verify`. Codex's names-only rule is handled under R6 instead.
- Path-scoped rules for RULES.md sections. RULES.md isn't always loaded, so nothing is gained.
- Tool-specific skill frontmatter in the shared SKILL.md beyond what R2's spike clears.
- Augment's YAML review file (its own schema), Gemini's `.gemini/styleguide.md` (the consumer GitHub app is shutting down), and Agent Plugins 1.1.0 hooks (only Antigravity so far). All three are re-checked at the next profile refresh.
- Copying OpenSpec or Kiro spec formats.
- Vendor settings that belong to the user or org: auto mode, `/goal`, Claude Ship, Bugbot autofix.

## Rabbit Holes
- **Review file, branch semantics differ** (Claude/Kilo read the base or default branch, Copilot reads the head branch). **Patch:** the closing message says "takes effect for reviews once merged to your default branch".
- **Review file, existing `REVIEW.md` or `BUGBOT.md`.** **Patch:** append inside markers through the existing conflict flow. Never overwrite.
- **Codex review section in AGENTS.md.** **Spike.** Investigate: does a 2-line section that points to `REVIEW.md` get followed by Codex GitHub review? Success: one test PR (or the docs say so). Boundary: 2 h. If it doesn't work: Cut, and document it.
- **Devin `triggers` field (R2).** **Spike.** Investigate: does any supported tool reject or misread an unknown SKILL.md key? Success: a docs-backed answer for every tool that reads `.agents/skills`. Boundary: 2 h. If unsure: Cut, and document it.
- **Cursor/Grok product merge (R7).** **Bound:** half a day to establish facts from primary sources (the rename is confirmed only by the redirect and the page text; the date comes from the press). No profile merge in this plan; only links, the name and notes.
- **Antigravity stop-gate (R7).** **Spike:** the working-folder field in the hook input. If it's undocumented: Cut again, but keep the note up to date.
- **Skill renames (R6).** **Bound:** rename only if the current name fails the Codex rule. Every rename gets a migration and a `--components` alias.

## Done When
1. `renderAgent(readOnly, "codex-toml")` → no `sandbox_mode` line. supported-tools.md row for Codex agents → "read-only by instruction only".
2. A Codex install → `.agents/skills/ship-change/agents/openai.yaml` contains `allow_implicit_invocation: false`. `verify-change` has no such file.
3. Stop-gate, Claude payload with `background_tasks:[{type:"subagent"}]` and failing checks → no output, exit 0, check.sh not run. With `[{type:"shell"}]` → it blocks as today. Antigravity payload with `fullyIdle:false` → it allows the stop.
4. Dry-run with Claude Code + Copilot → the plan lists `REVIEW.md`. With Cursor → `.cursor/BUGBOT.md`. With only Zed → neither. `wc -m kit/review/review-rules.md` < 10000.
5. Install, update, then uninstall on a project with its own `REVIEW.md` and `BUGBOT.md` → the user's lines are byte-identical afterwards.
6. `grep -rnw 'PROACTIVELY\|AFTER\|STOP' kit/` → nothing. All 8 agent descriptions still contain "proactively".
7. `CLAUDE_CONFIG_DIR=/tmp/cfg` global dry-run → targets `/tmp/cfg`. `'~/cfg'` → non-zero exit naming the variable.
8. Every `docs:` URL in `profiles.ts` returns 200 without a cross-domain redirect (a script in the PR checks this).
9. `npm test` and `npm run typecheck` pass. `dist/`, the generated docs and the site are rebuilt and committed. CHANGELOG entry per slice. `kitVersion` bumped.

## Slices (one PR each, in order; test first in each)
1. **Codex read-only honesty** (R1; DW 1). `test/render.test.ts:65,71` change on purpose: the assertion moves from "has sandbox_mode" to "has no sandbox_mode". That's a spec change, not a weakened test, and the PR says so.
2. **Manual-only skills** (R2; DW 2). Codex `openai.yaml`, plus the Devin spike result. Security test: the new file is written through `resolveInside`.
3. **Stop-gate and unfinished work** (R3; DW 3). `test/stop-gate.test.ts`.
4. **Profile refresh** (R7; DW 8). Includes the Antigravity stop-gate if its spike passes.
5. **Plain instructions and skill names** (R5, R6; DW 6).
6. **Review policy** (R4; DW 4–5). Biggest slice. Codex spike first.
7. **Config homes** (R8; DW 7).
8. *(Optional)* **Docs: built-ins and measurement** (R9, R10).

## Detail check
| Detail from the request | Where it landed |
|---|---|
| New Claude workflows, docs, guides | Findings (Claude rows); R3–R5, R8 |
| "check if anything is useful" | Findings, Requirements, No-Gos with reasons |
| Handbook "really existing?" | Third-party only; not acted on |
| openspec.dev | Third-party; R9 coexistence note; No-Go on copying |
| "check everything very carefully" | Every finding cites a vendor page. ✔ items checked by hand. Earlier claims corrected: "use proactively" stays, path-scoped rules give nothing |
| "not only Claude Code … every agent and every AI provider" | Findings table covers all 19 profiles. R1, R2, R4, R6, R7 are driven by other tools |
| "plan it very carefully for adoption" | Slices, Rabbit Holes with bounds, binary Done When |

## Open questions
1. Start with the three correctness fixes (slices 1–3) as a **1.3.1** release, and ship the rest as **1.4.0**? (Recommended: yes.)
2. Put the review policy in the `recommended` preset? (Recommended: yes. It's inert until a reviewer reads it.)
3. Feature skill Phase 0 always sends the code-explorer agent. Anthropic says a fresh subagent "can end up slower" and doesn't give a better answer; OpenAI's Astra blog warns against blanket "before every edit, read X" rules. Make it conditional ("when the area is unfamiliar or wide")? (Recommended: yes, in slice 5.)

## Scope decision for 1.4.0 (approved 2026-12-22: "keep everything modular, nothing complex")
- **Only wording inside existing files:** R5, R6, R11–R15 and the conditional explorer step. No new modes, options, settings or agents.
- **One new optional component:** R4 review policy, written to root `REVIEW.md` (Claude Code, Copilot, Kilo) and `.cursor/BUGBOT.md` (Cursor/Grok Build). **Cut:** the Codex `## Code Review Rules` spike (Codex keeps using AGENTS.md).
- **R7:** profile corrections only.
- **R8:** `CLAUDE_CONFIG_DIR` only (the global install is Claude-only). **Cut:** the other tools' home variables.
- **R9:** a short docs table only.
- **R10 is back, maintainer-only:** a measurement set of about 10 realistic tasks with pass/fail graders, run with and without the kit (`claude plugin eval`). It lives in the repo, isn't shipped in the npm package, and costs tokens only when a maintainer runs it. Purpose: keep only the parts that measurably help, and try removing one step at each model generation.

## Additions from the "How to code in 2027" reel (approved 2026-12-22)
Assessed 2026-12-22. Sources: the vendor docs above, and `reports/Multi agent coding workflows 2026.md`, which is consistent with them on every point checked here.

| Reel step | Verdict | Why | Kit today |
|---|---|---|---|
| 1. Orchestrator splits the ask | Already true | The lead agent already plans and delegates. Claude decides on its own; Codex delegates when asked or when AGENTS.md says so | `feature` plan + slices |
| 2. Parallel worker agents write code | Skip for routine work | Codex docs caution against parallel edits. Cognition (Apr 2026): "writes stay single-threaded". Parallel writers paid off only with disjoint files and a mechanical oracle | `kickoff` offers sub-agents only for slices touching different files |
| 3. Separate verifier, "built first" | Do (mostly have it) | Anthropic: "A fresh reviewer does help, because it hasn't seen your reasoning". "Built first" = acceptance tests before code | verifier agent, test-first, protected tests |
| 4. Orchestrator writes evals, Judge agent scores 94% | Skip | The agent writes the tests it is then graded on, which is the ImpossibleBench gaming setup. An LLM judge isn't deterministic (Anthropic: prompt/agent hooks "aren't deterministic"), and evaluators "talk themselves into approving". The 94% is labelled "illustrative" in the reel itself | Done When approved by a human, protected tests, stop-gate |
| 5. You review only verified output | Do, but read the diff | Practitioners who reviewed only plans reversed in 2026 | Report requires evidence |
| 6. Memory agent writes CLAUDE.md rules | Partly | Learning from mistakes: yes. Writing automatically into CLAUDE.md: no. The file grows (adherence drops past ~200 lines), it's Claude-only, and the reel's own examples ("always run verifier before merge", "never skip…") are exactly what Anthropic says belongs in a hook, not an instruction line | `learn` skill proposes a fix, you approve it |

Approved requirements (R13 worded as "explain and ask", not a hard stop):
- R11: **Skeptical verifier.** Start from "assume it's broken until shown otherwise". Exercise the real behaviour. Report artifacts (command output, response, screenshot).
- R12: **Clean-context review briefs.** `feature` Phase 6 gives reviewer agents only the diff, the plan's Done When and the rules, never the writer's reasoning. Spec compliance first, quality second.
- R13: **"Tests contradict the spec → stop and report"** in RULES §5 and the verifier, with explicit permission to stop the task.
- R15: **Verification scales with the mode.** Quick: the main agent runs the checks inline. Standard/Strict: the separate verifier agent. No new option; it uses the existing modes.
- R14: **`learn` routes always/never rules to enforcement.** When a correction is an "always/never" rule, propose a check (checks.conf, anti-cheat, a hook) rather than another instruction line. Keep instruction files short.

## Build log
- 2026-12-22: Research across all 19 tool profiles and the open standards. The plan was redrafted tool-neutral after the user asked not to focus only on Claude Code.
- 2026-12-22: Slices 1–3 built test-first, as 1.3.1.
  - **Slice 1 (Codex read-only):** `sandbox_mode` dropped. `render.test.ts` now asserts it's absent (a spec change, per the plan).
  - **Slice 2 (manual-only skills):** Codex `agents/openai.yaml` (`allow_implicit_invocation: false`) beside the 4 manual-only skills, only in folders Codex reads. Devin `triggers: ["user"]` in the shared SKILL.md.
    - Devin spike result: Devin documents `triggers` (docs.devin.ai/cli/extensibility/skills/overview). The shared SKILL.md already carried one field outside the spec (`disable-model-invocation`) without problems, and Claude Code documents that it ignores unknown fields. Accepted.
    - Frontmatter writer now supports a string list (flow sequence).
    - New security test: a forged record can't use the policy file name outside Codex's skill folders.
  - **Slice 3 (stop-gate):** Claude `background_tasks` with `subagent`/`workflow`/`teammate` → stop allowed, checks not run. `shell`/`monitor`/unknown → checked as before. Other tools unchanged. Antigravity moves to slice 4 with its spike.
  - **Release:** `kitVersion`, both `package.json`s, the lockfile and the README banner → 1.3.1. CHANGELOG 1.3.1. `dist/` rebuilt, docs regenerated, site rebuilt offline (only the version and changelog changed; live numbers untouched). This repo's own install updated (4 skills), and `--dry-run` → "Nothing to change".
  - **Verified:**
    - `npm test` (root): installer 347/347, site tests pass. Type-check clean.
    - Real install into a scratch git repo with `--tools codex,windsurf`: 4 `openai.yaml` files, `triggers` present, no `sandbox_mode` in any `.codex/agents/*.toml`. Uninstall removed them all.
  - **Not verified:** a live Codex or Devin session honouring the switches (no session run).
- 2026-12-22: Slice 4 (R7) committed.
  - Antigravity stop-gate: the spike passed (`cwd` and `workspacePaths` documented; loop guard `continuationActive`; `fullyIdle`). Open assumption: the folder a hook command runs in isn't documented; the kit uses a project-relative command, as Antigravity's own examples do.
  - Cline: `.agents/skills` removed (a real bug: Cline + Codex put the skills where Cline never looks).
  - Gemini CLI free-tier note. Links: no cross-domain redirects left.
- 2026-12-22: Slice 5 (R5, R6, R11–R15, Q3) committed. Wording only: 12 kit files, +20/−17 lines.
  - **R6 decision:** no renames. Codex sees names only, but the model-invoked skills are named by what they do (verify-change, project-conventions, harness-setup), and `kickoff` is triggered by name from the AGENTS.md block itself.
  - **R12:** kept to one sentence (diff + Done When + rules, not the writer's reasoning). The two-stage review was dropped to keep it simple.
  - **Reviewer noise control:** silent-failure-hunter and security-reviewer already had it. frontend-reviewer got `path:line` only (style is part of its job). test-analyzer got the line.
  - **Not run:** `/doctor prompt-audit`. It's an interactive Claude Code command; run `/doctor prompt-audit kit/` to cross-check.
- 2026-12-22: **Slice 6 (R4, review policy).**
  - Writes `REVIEW.md` (Claude Code, Copilot, Kilo) and `.cursor/BUGBOT.md`. The block is 1,611 characters.
  - In the recommended preset: the tests that pinned the 1.2 set were updated on purpose (resolve, apply, wizard indices).
- 2026-12-22: **Slice 7 (R8, `CLAUDE_CONFIG_DIR`).** An absolute value becomes the global target; `~` or a relative value is refused. Checked with the built installer.
- 2026-12-22: **The research session's verdict** (`reports/verdict-for-1.4.0.md`):
  - #5 adopted as one edited kickoff sentence (3–5 sub-agents; each owns its files). Checked against agent-teams.md.
  - #4, #6, #8, #9 skipped (#9's smoke check: single source, unmeasured).
  - Its catch, the stale Codex line in `docs/how-it-works.md`, is fixed.
- 2026-12-22: **Independent reviews** (sub-agents, given only the diff, Done When and the rules):
  - Security: nothing critical/high/medium. Two Low items on Antigravity: the root now prefers `workspacePaths`, with a new security test; the relative hook path is noted in the profile.
  - Tests: 5 gaps closed with new tests.
  - Open by design: Kilo's 10,000-character cut can drop the kit block when the user's own `REVIEW.md` text is long (documented). `installablePaths` allows `openai.yaml` for every skill in Codex folders (hash-gated, low risk).
- 2026-12-22: **R9 (docs table)** and **R10 (evals/, built by a sub-agent and reviewed here).** The measurement set passes `claude plugin validate` and has never been run (cost).
- 2026-12-22: **1.4.0 release commit.** `npm test`: installer 361/361, site 38/38. Self-install: Nothing to change. `npm pack`: evals/ excluded.
- **Found by the evals agent, not fixed (it predates this plan):** the AGENTS.md block tells the agent to use the feature and quick-fix skills, which are manual-only (`disable-model-invocation`), so in Claude Code the agent can't start them itself; only the user can, by typing /feature or /quick-fix.
- 2026-12-22: **First measurement** (research session, Opus 5.5, 3 runs per arm; $11.12 of the user's $15 cap; `reports/review-and-baseline-1.4.0.md`, not committed).
  - **Baseline:** 9 of 10 cases at 1.0 in both arms (the set is at its ceiling). The only gain was evidence before "done", +0.17. The kit cost +26%, of which about $0.02 per run is fixed context. A typo fix cost +42% (7 vs 4 turns) because "Done means" made the agent run the tests.
  - **Acted on:** one "Done means" sentence: a trivial change runs only the check that covers it, once. A duplicate rule line was removed to stay in the token budget.
  - **Re-check:** typo case +23% (5 vs 4 turns, 0 test runs in 3/3). Evidence gain held (Δ +0.25).
  - **Eval artifact:** `npm test` exits 255 in the sandbox for both arms. The `.npmrc` fix didn't take, so it was reverted and documented in the README.
  - **Open, needs the user:** measure `--preset minimal` (about $10, over the remaining cap) for the fixed-context overhead; add 2–3 harder cases, since the set can't show much at its ceiling.
- 2026-12-22: **R15 narrowed.** The user's priority: saving tokens must never lower quality. Only a typo, text or comment change is verified in-session; every logic change, quick fix included, goes to the separate verifier, since agents rate their own work too highly (Anthropic). Hold any rule or description trims, and `--preset minimal`, until harder eval cases can show a quality drop.
- 2026-12-22: **Three harder eval cases added** (multi-file, ambiguous time zone, obvious-fix-is-wrong). Validated offline; not run. They're the prerequisite for any future token trimming. 1.3.1 PR opened (#2, CI green on Node 18 and 22).
- 2026-12-22: **Harder cases run** (3 per arm, $3.10; total $14.22 of $15).
  - Still at the ceiling: Δ 0 on all three. contacts 0.90/0.90 was a grader misfire.
  - Unscored quality: in invoice-lines-leak, 2 of 3 with-kit runs found a second leak (quote `notes`) and added a regression test; the baseline found it 0 of 3 times (+61% cost). That's directional only (n=3).
  - Fixed `phone-test-added` to read the test file: every contacts run, in both arms, wrote files with shell commands, so trace graders for Edit/Write can't see them (noted in the README).
  - **Not adopted:** an AGENTS.md line telling agents to edit files only with their edit tool, so hooks run.
    - Both arms did shell writes, so it's model behaviour, not the kit's.
    - It isn't measured.
    - The always-on block is at its token budget.
    - The checks that matter still see shell edits: the stop-gate and pre-commit run check.sh on the whole tree. Only the per-edit format and sense hooks miss them.

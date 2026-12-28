# Plan 012: UI that fits the product and stays consistent

> Written by the feature skill to `.dayonekit/plans/NNN-<slug>.md`. One file per piece of work, so any session or tool can resume it.
> Status: Approved in a smaller form (2026-12-29): only for projects with no UI yet; see the Build log

## Problem
The kit checks UI after it's written, but nothing makes the agent choose a design first, save that choice, or read it again in the next session. The user wants UI that looks "designed for that product, not like another generic AI app", and stays consistent as the project grows, on any frontend stack.

**Gaps in the kit (verified in this repo)**
| # | Gap | Where |
|---|---|---|
| G1 | A new project gets a stack, a test and checks, but no design direction | `kit/skills/new-project/SKILL.md` |
| G2 | A feature with UI is planned with no design step; UI is first mentioned at review | `kit/skills/feature/SKILL.md` (step 15) |
| G3 | Setup looks at conventions but never proposes a record of the design | `kit/skills/setup-project/SKILL.md` |
| G4 | The only advice on direction is one bullet, and most of it is a list of looks to avoid | `kit/rules/RULES.md` §7 |
| G5 | Nothing says what to do in a project with UI but no design system, or with two mixed styles | `kit/rules/RULES.md` §7, `kit/skills/project-conventions/SKILL.md` |
| G6 | Small UI changes never reach the UI reviewer, and no step asks the agent to look at the result against the design | `kit/skills/quick-fix/SKILL.md`, `kit/skills/verify-change/SKILL.md` |
| G7 | The UI reviewer is missed for an empty folder, even after a frontend is added and the kit updated, and for SwiftUI and Django templates (dry runs, 2026-12-29) | `installer/src/core/scan.ts` `detectFrontend`, `installer/src/wizard.ts` update flow |
| G8 | None of the 13 eval cases is about UI, so today's §7 has never been measured | `evals/cases/` |

## Evidence
Verified means the source was opened, not that its result is proven.

- **A short written design record works; a linter added nothing on top.** [Rhythmguard's own study](https://github.com/PetriLahdelma/stylelint-plugin-rhythmguard/pull/455): in a small project, off-system values were 4.0% with nothing said and 0.4% with a `DESIGN.md` (24 runs). In Discourse's mixed stylesheets, 1.3% with no help, 0% with a paragraph in `AGENTS.md`, 0% with the linter (54 runs). It counts against its author's product. Limits: one tool vendor, new components only, nobody judged the look. Confidence: medium-high.
- **Design skills: small and conflicting gains.** [Rams](https://www.rams.ai/guides/claude-design-skills) (sells a reviewer; automated code score): no skill 87.2, frontend-design 88.2, Impeccable 88.5, Taste 81.3 on six pages each; on five other briefs, frontend-design 91.9, no skill 85.8, Impeccable 82.2. [Taste's changelog](https://github.com/Leonxlnx/taste-skill/blob/main/CHANGELOG.md) reports an older version at 7.7 against 7.8 with no skill. [Velox](https://veloxthemes.com/blog/impeccable-vs-taste-skill) (sells UI sections; one run each, not blind) preferred Impeccable, at 25.9 min and $8.46 against 6.1 min and $1.50 with no skill; its frontend-design page overflowed on phones. Confidence that a big skill is worth it: low.
- **Looking at the result helps, mostly the first time.** [Amazon paper](https://arxiv.org/abs/2604.05839): a visual critic raised one model's score 4.9% after one round and 6.1% after three, using about 20 times the tokens. The judge was a model that agreed with people 69.5% of the time. Confidence: medium.
- **AI pages do converge, and stated design reasons often aren't built.** [120 interfaces from five tools](https://arxiv.org/abs/2607.22928): similar looks and layouts, and over 25% of stated reasons not implemented. [73 student sites](https://arxiv.org/abs/2609.38183): 88% fell into six visual clusters. Confidence: medium.
- **Lists of banned looks age.** Anthropic's own [2025 post](https://claude.com/blog/improving-frontend-design-through-skills) says the model then converges on other common choices; its [current skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) now also lists cream with terracotta as a default. Confidence: medium.
- **More skills isn't better.** [SkillsBench v3](https://arxiv.org/abs/2602.12670v3): curated skills +16.2 points on average, but 16 of 84 tasks got worse, and focused beat comprehensive. It has no UI design tasks. Confidence: medium for skills in general, low for UI.

**Assumed, not verified:** that writing down a direction makes pages more distinctive (no test isolates it); that results carry over to tools other than Claude Code; that they hold on native mobile, where no controlled test was found.

## Decision
**Before new UI, find the project's design and follow it. If nothing defines one, propose a `DESIGN.md` once, before building.** The strict part is not inventing a style without looking; the file itself is optional.

The first version was stricter: no new screen until `DESIGN.md` exists. The user questioned it, and the first trial runs agreed: in the project that already had tokens, it cost an extra question and a file that repeated `tokens.css`, while the old kit reused the tokens anyway.

Considered and not chosen:
- **Change very little** (tidy §7 only): pages probably stay generic.
- **A new design skill:** mixed evidence, and one more skill competing for attention.
- **Outside tools** (Impeccable, Stylelint, Storybook): many are web only, and the kit adds no dependencies.
- **A hook that blocks UI edits:** it can't tell a new screen from a small fix, and not every tool supports hooks. Reconsider it only if the trial shows agents skip the rule.

## Appetite
One working session, with a trial of about $10.

## Requirements
- R1 (Must): The always-loaded rules carry the rule in one line, within the 150-token test limit.
- R2 (Must): §7 of `RULES.md` says how to create `DESIGN.md`, at most about 60 lines, approved by the user before it's saved:
  - *UI exists:* record what the code really uses, and point to its token or theme files instead of copying values. If styles conflict, ask which one to keep.
  - *No UI yet:* one suggestion that comes from the product and its users, not from habit.
- R3 (Must): No question when something already defines the design, for a prototype, for small changes to existing UI, or for work without UI. If the user says no, one line in `AGENTS.md` records it and the agent doesn't ask again.
- R4 (Must): `new-project`, `setup-project` and `feature` each get one short mention of the rule.
- R5 (Must): One look at the finished screen at phone and desktop size, and one round of fixes. `frontend-reviewer` reads the code and doesn't open the browser again.
- R6 (Must): No framework, library or styling method is favored.

## No-Gos
- No new skill, agent, hook, dependency or required tool; no installer changes; no new eval cases.
- No list of approved fonts, colors or styles.
- No redesign of existing UI unless the user asks.

## Rabbit Holes
- **The DESIGN.md format is still alpha.** **Patch:** use its section names only, not its command-line tool.
- **Judging taste.** **Bound:** the user picks between unlabeled pairs; no automatic score.

## Done When
1. New UI where nothing defines the design → the agent proposes a `DESIGN.md` once and waits; "just build it" is accepted.
2. After approval → `DESIGN.md` is saved at about 60 lines or fewer, and the page uses it.
3. A new session that adds a page → no color outside `DESIGN.md` or the token file.
4. A project with tokens → they're followed; no design question, no `DESIGN.md`, nothing restyled.
5. Mixed styles → the conflict is named and the user is asked.
6. A label fix, or an API change → no design question and no `DESIGN.md`.
7. Tests, type-check, builds and the site check pass.

## Trial
Kit 3.1.0 against the new text, same prompts, `claude-sonnet-5-6`, two runs each. Three kinds of project: new (plain HTML/CSS, and Astro), existing with tokens (Svelte), and mixed styles (React). Two cheap extra checks cover Done When 6.

**Decision, fixed before running.** The user picks from 8 unlabeled pairs:
- New wins 6 or more, and consistency is no worse → keep it.
- New wins 5 or fewer, but consistency is better → keep the rule and the record; cut the advice on choosing a look.
- Neither → remove the design step.

## Slices
1. Text and tests (R1–R6; Done When 7) — test first: `installer/test/kit-text.test.ts`.
2. Trial and decision (Done When 1–6).
3. CHANGELOG, version 3.2.0, rebuilt files.

## Gaps left on purpose
G7 (installer detection) and G8 (UI eval cases) stay open: the rule works without them, and `setup-project` can already suggest the reviewer.

## Build log
- 2026-12-29: First draft had five skill edits, installer changes, three trial arms and up to $40. The user asked for a simpler plan and a strict design-first rule; this is that version.
- 2026-12-29: Round 1 (strict wording, one run per case, about $2) led to the softer rule. Neither kit could take screenshots in that round, so the visual check wasn't tested; round 2 allows them and reruns both kits.
- 2026-12-29: Round 2 (softer wording, about $4, stopped early): right in existing projects (tokens: no question; mixed styles: one question; prototype, label and API: none). Wrong on both new sites: built first, offered `DESIGN.md` after. The line now says to propose it and wait. Round 3 reruns the affected cases, with 4 new-site pairs and 2 existing-project pairs instead of 8, to stay near the budget. Fixed before running: keep the design step if the new kit wins at least 3 of the 4 new-site pairs and loses neither existing-project pair.
- 2026-12-29: Round 3 (final wording) proposed a design first in 4 of 4 new-site runs. Blind picks by the user, who said they weren't sure: the new kit won 3 of 4 new-site pairs and lost both existing-project pairs. The rule needed no existing-project loss, so the design step was removed. No measured gain in consistency either: neither kit added a color on a new site's second page. Limits: one model, one tool, one judge, one run per existing-project case; 3 of 4 happens by luck about 31% of the time. The change is kept in `reports/ui-trial/design-first.patch` (untracked).
- 2026-12-29: The user said the test hadn't been clear to them, so the first picks are void and so is the decision based on them. Same pictures, reshuffled, with a plain question and one pair at a time. Same rule: the new kit must win at least 3 of 4 new-site pairs and lose neither existing-project pair. Limit: the user has seen the first answer key, so this round is less blind.
- 2026-12-29: Second picks: the new kit won 1 of 4 new-site pairs and both existing-project pairs. Four of six choices flipped from the first round, so the picks show no clear preference, and the rule for keeping it everywhere wasn't met. The user chose to ship the smaller form as a product choice: the look is approved before any code and saved for later sessions. It isn't proven to look better. Existing screens now count as the design, so existing apps aren't asked; the `setup-project` edit was dropped. Ships in 3.1.0, not 3.2.0.

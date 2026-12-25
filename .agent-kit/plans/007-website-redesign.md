# Plan 007: Website redesign, README and release

> Status: Done on 2026-12-26. Approved by the owner on 2026-12-25 ("build it and release the website"), including the homepage design (`mockups/website/motion.html`), green and the square tick logo. The mockup was removed before the merge.
> Replaces the look from plan 001 ("The Review Copy").

## Progress
Update this table and the Build log after every slice. A new session starts at the first row that isn't Done.

| # | Slice | Status | Commit | Evidence |
|---|---|---|---|---|
| 0 | Baseline | Done | this commit | Site 42/42, typecheck clean, installer 291/427 with 133 skipped and 3 failing on Windows only; the same commit passes on Linux (CI run 51787319897) |
| 1 | Foundation and homepage | Done | "Site: new design" | Home matches the mockup at 375, 1024 and 1440px, light and dark; Lighthouse mobile 100 in all four; keyboard, no-JS and reduced motion checked |
| 2 | Existing pages | Done | "Site: new design" | 47 of 47 site tests; `check-site.mjs` finds no problems; no sideways overflow on 40 pages at 375, 1024 and 1440px |
| 3 | Deep setup pages | Done | "Site: real installer output on three setup pages" | New test runs the installer for each of the three tools and compares every file, printed line and excerpt; 50 of 50 site tests |
| 4 | Guides | Done | "Site: four new guides" | All 28 outside links answer 200, and each quote was found on its source page; 44 pages, `check-site.mjs` finds no problems, no sideways overflow at 375 and 1024px |
| 5 | README and banner | Done | "README: new opening and banner" | Banner tests seen failing first, then passing; both images under 200 kB; GitHub rendering previewed in light and dark; sample output taken from the real 1.7.1 quick setup |
| 6 | Full check, owner's preview | Done | #7 | 57 of 57 site tests; Lighthouse mobile 100 in all four on five pages; four reviewers done and findings fixed. The owner said yes |
| 7 | Release and live check | Done | #7 and a follow-up commit | Both workflows passed; 43 of 43 live pages answer 200 with the new design and a share image; the live `/install.md` matches the repository |

Status is one of: To do, Building, Done, Blocked (say why in the Build log).

## How to resume
1. Read this file, `AGENTS.md`, and `mockups/website/motion.html` (the approved design). The other mockups are rejected options.
2. Everything needed is on the branch, so any computer works: clone, check out `feat/007-website-redesign`, run `npm install` in `installer/`. The build needs Node.js 18+ and Google Chrome (for images). `launch-kit.md`, `reports/`, `research_notes/` and `website-brief.md` exist only on the owner's first computer and aren't needed; if present, leave them alone.
3. The branch starts from `origin/main` at 1.7.1. If `main` has moved, merge it in first.
4. Follow the **feature** skill from phase 3. Phases 0 to 2 are done: this is the approved plan, so don't interview or re-plan unless it proves wrong.
5. Finish a slice before ending a session. After slices 2 and 4 is a good place to start a fresh one.

## What the owner has allowed
- Commits on the branch, pushing it, and opening the pull request.
- Merging to `main`, which deploys the site, **after** one preview and a yes (slice 6).
- Not allowed without asking: a version bump or npm release, new dependencies, DNS or repository settings, posting anywhere.

## Problem
The site "looks so nested and so complicated": ten menu links, numbered sections, column rules, stamps, margin notes. It also doesn't target what people search for: "best Claude Code setup", "best Codex setup", "best AI agent workflow setup", "Boris Cherny setup", "how to use AI agents properly". A search for the project's own name didn't find it (checked 2026-12-25, not with Google).

## Appetite
Slices 0 to 7, each checked before the next. Everything goes live in one release, so visitors never see two designs mixed.

## Requirements
- R1 (Must): the approved homepage, built for real.
- R2 (Must): every existing page (39 plus the 404) moves to the new design at the same URL, with no loss of facts.
- R3 (Must): green and the square tick everywhere: header, browser and home-screen icons, share images, README.
- R4 (Must): one title, heading and purpose per search (table below), and the errors found are fixed.
- R5 (Must): four new guides, sourced and useful without installing the kit.
- R6 (Must): `/install.md`, a short address for the agent prompt.
- R7 (Must): the Claude Code, Codex and Cursor pages gain real depth: output and file excerpts from an actual install.
- R8 (Flexible): the other 16 setup pages lead with what differs for that tool, with less repeated text.
- R9 (Must): the README opens with a banner in the new look, for GitHub's light and dark themes, and its text matches the kit and site today.

## Every page

| Pages | What changes | Main search |
|---|---|---|
| `/` | New design. Title "Best AI Coding Agent Setup: Claude Code, Codex, Cursor" | best AI agent setup |
| `/start/` | Heading "How to set up AI coding agents in your project" (now "Start here") | set up AI agents in a project |
| `/install/` | Same two tabs as the homepage, then CI, global, update, uninstall | install the kit |
| `/how-it-works/` | New layout, same content | what the installer changes |
| `/rules/`, `/agents/`, `/skills/`, `/safety/` | New layout and pixel icons, same content | AGENTS.md template, review sub-agents, agent skills, .env guardrails |
| `/tools/` | Simpler table, readable on phones | supported AI coding tools |
| `/setup/` | New title, so it stops competing with the homepage | setup by tool |
| `/setup/claude-code/`, `codex/`, `cursor/` | R7 | best Claude Code / Codex / Cursor setup |
| 16 other `/setup/…/` | R8. Fix "The best your coding agent setup" and "the six skills" | best <tool> setup |
| `/guides/` and 8 guides | New reading layout, same content, links to the new guides | unchanged |
| `/changelog/`, `/404.html` | New layout | none |
| **New** `/guides/boris-cherny-claude-code-setup/` | What he has published, each point linked to his own post, and how to do it in any tool. Says he isn't affiliated | Boris Cherny setup |
| **New** `/guides/how-to-use-ai-coding-agents/` | Habits for the person: plan, small changes, proof, review. From `docs/working-habits.md` | how to use AI agents properly |
| **New** `/guides/ai-coding-agent-workflow/` | One real change followed from plan to ship, with its actual output | best AI agent workflow |
| **New** `/guides/ai-software-factory/` | What it means, the levels of handing over, what stays with people. From `docs/start-here.md` | AI software factory |

**Menu:** Docs, Guides, Changelog, GitHub, plus an Install button. Docs opens `/start/`; docs pages share one quiet side list (Start, Install, Rules, Agents, Skills, Safety, Tools, How it works), a dropdown on phones.

## Design system
- `site/DESIGN.md` is rewritten: Instrument Sans and Geist Mono (both open licence, self-hosted), green accent, square-pixel graphics, two soft glows.
- Homepage only: the moving figure and the closing squares. Inner pages get the header, type, icons and plain space, nothing that moves by itself.
- The `style.css` rules for the old look are deleted, not overridden.

### Values from the approved mockup
| | Light | Dark |
|---|---|---|
| Background | `#fff` | `#0e100f` |
| Text | `#101312` | `#eef1ef` |
| Quiet text | `#5f6663` | `#9fa8a4` |
| Lines and dots | `#d8dcda` | `#2f3533` |
| Panels | `#f3f5f4` | `#171a19` |
| Green | `#00965a` | `#35d98b` |

- Headings: weight 600, letter-spacing -0.018em for the `h1` and -0.014em for `h2`. The owner found tighter spacing hard to read; don't tighten it.
- `#00965a` on white is for graphics and large marks. Check contrast before using it for small text.
- Tick icon: the 8×6 square grid `tick` in the mockup's `icons` object. The browser tab uses `#00b36b`, which shows on light and dark tabs.
- Leave out of the real site: `demo.js`, the bottom switcher bar, the blue and pink options.
- The mockup's `#` links are placeholders; each needs its real page.

## README and banner
- **Banner:** the tick made of squares, loose squares falling into order, the name, and "The complete setup for AI coding agents". No version, counts or star numbers, so it can't go stale.
- **Files:** `.github/assets/banner-light.png` and `banner-dark.png`, 2560×800 shown at full width, under 300 kB each, made by `scripts/build-site.mjs` like the share images. Chosen by theme with `<picture>`, using full `https://raw.githubusercontent.com/…/main/…` addresses, because npm shows the same README. Alt text says the name and tagline.
- **Text:** open with what the site's hero says, the agent prompt first, npx second. Check every count, preset, file number and sample output against the current installer (the sample output still says 1.7.0). Link the setup pages and the new guides. Mention the software factory as optional. Remove repetition; keep Credits complete.
- **Order:** the README keeps the long GitHub link for the prompt until `/install.md` is live, then switches in a small follow-up commit.
- npm shows the new README only at the next version. That's fine; don't bump for it.

## What planning found
- Homepage title and heading never said "setup". The Cursor page shares about 83% of its words with the Claude Code page, other setup pages about 67%.
- `/setup/` and the homepage compete for "best AI coding agent setup".
- Errors: "The best your coding agent setup" (`h1`, `setupBody`), "the six skills" (`setupFiles`; the kit has 10, Recommended installs 9), one build date for every sitemap entry.
- Google Search Console: the domain `vishalg.in` has verification records. The owner has the login.
- Another project is listed as "Agent Engineering Kit" on Agensi, so always pair the name with "AI coding agents".
- The published npx 1.7.1 passed in scratch projects: existing settings, empty folder, folder with spaces, second run, uninstall. Not tested: Windows, the interactive menu, an agent following the prompt to the end.
- Mockup checked at 375px and desktop in both themes. Not checked: reduced motion, keyboard use, Lighthouse, the installer preview after its last edit.
- `factory` isn't in the Recommended preset. Say it's optional wherever it appears.
- Pages builds from `main` when the paths in `.github/workflows/pages.yml` change; add `docs/install-with-an-agent.md` there. A push to `main` without a new version doesn't publish to npm.

## No-Gos
- No URL changes or removed pages. No invented numbers, testimonials or tool logos.
- No runtime dependency, framework, tracker or third-party script.
- No pages made only for a keyword; four guides, not forty.
- No promise of a ranking.
- Not here: the uninstall bug (backups left visible to git) and the look of the installer in the terminal.
- No version bump: the kit itself doesn't change.
- `mockups/` doesn't reach `main`: it's on the branch only so the design travels with the plan. Delete it in slice 6, before the pull request.

## Rabbit Holes
- **Animation speed. Bound:** plain canvas, stops when settled or off screen. If mobile Lighthouse drops below 95, simplify the animation, not the target.
- **Boris Cherny's words. Patch:** use his own posts and talks; leave out anything only found in second-hand write-ups.
- **Sitemap dates. Patch:** every page shows the build date today. Keep dates only where a real one exists (guides), and leave them out elsewhere.
- **Tests that describe the old site. Patch:** change a test only where this plan changes the behaviour (sitemap dates, page list), never to get a pass.
- **`/install.md`. Patch:** generated from `docs/install-with-an-agent.md`, relative links made absolute, so there is one source. The README keeps the GitHub link until the new one is live.

## Done When
1. `node scripts/build-site.mjs --offline` then `npm test` → all pass, no old test skipped.
2. All 39 existing URLs and the 4 guides exist and are in `sitemap.xml` and `llms.txt`.
3. Titles (max 60) and descriptions (max 155) are unique; each page has one `h1`; no internal link is broken (`check-site.mjs`).
4. `grep` finds no Newsreader, red-pen colour, `§` label, "six skills" or "The best your" in `site/`, apart from the changelog's history.
5. Every page type at 375px and 1440px, light and dark → no sideways scroll, readable, checked in a browser.
6. With reduced motion on, the homepage shows finished shapes; with JavaScript off, all text and the install command are readable.
7. Keyboard alone reaches and uses the menu, tabs, copy buttons and questions, with visible focus.
8. Lighthouse mobile ≥ 95 in all four categories on `/`, `/setup/claude-code/`, `/start/`, `/tools/` and one guide.
9. `/install.md` has the same instructions as the docs file (tested), and an agent given the new prompt in a scratch project completes a preview.
10. Every claim about Boris Cherny links to his own published words.
11. `npm pack --dry-run` lists no `site/` or `mockups/` file.

12. The README shows the right banner in GitHub's light and dark themes on the branch, and its counts, commands and links are correct (each checked against the installer or opened).
13. After release: the live homepage, one page of each type, `/install.md`, `sitemap.xml` and an old deep link answer 200 with the new design.

## Slices
0. **Baseline:** on the branch, `npm install` in `installer/`, then `npm test` passes before any change.
1. **Foundation and homepage** (R1, R3; Done When 5–8 for `/`): fonts, `style.css`, header, footer, icons, `app.js`, homepage, `site/DESIGN.md`.
2. **Existing pages** (R2, R4, R6, R8; 2–5, 9): docs layout, generated blocks, titles and headings, sitemap, `/install.md`, share images, error fixes. Test first: `/install.md`, the skill count, the generic heading, sitemap dates.
3. **Deep setup pages** (R7): run the installer for each of the three tools in a scratch project and use the real output. Test first: the file lists match what the installer writes.
4. **Guides** (R5; 2, 10): the four guides, linked from the homepage, `/guides/` and related pages.
5. **README and banner** (R3, R9; 12). Test first: the README's banner addresses point at files that exist.
6. **Full check and preview** (1–12): verify, simplify, review with the reviewer agents, delete `mockups/`, push, open the pull request, wait for CI. Then stop and show the owner the site running locally, the four guides and the README.
7. **Release** (13): on the owner's yes, merge, watch both workflows, check the live site, switch the README to `/install.md`, set the status to Done.

## Owner's part
- Resubmit the sitemap in Google Search Console, and note today's positions so progress can be measured.
- Upload the new share image under the GitHub repository's Settings → Social preview.
- Posts on Show HN, Reddit, dev.to and awesome-lists (`launch-kit.md` can be updated). For the broad searches this matters more than anything on the page.

## Detail check
| Request | Where it landed |
|---|---|
| Simple, minimal, modern, beautiful | R1, R2, Design system |
| Graphics, animation, icons, subtle gradients | R1, homepage only |
| Not a Claude look; own colour and logo (approved) | R3 |
| Install button to a section, shortened prompt | R1, `/install/` |
| Rank for setup, workflow and Boris Cherny searches | R4, R5, R7, Owner's part |
| "Software factory" | Homepage section, guide |
| Every page, plus new ones | "Every page" |
| Update the README, add a good-looking banner | R9, README and banner, slice 5 |
| Build and release | "What the owner has allowed", slices 6–7 |
| Start in a new session, with tracking | Progress, How to resume |
| Uninstall leaves backups in git | No-Go here, separate fix |

## Open questions
None blocking.

## Build log
- 2026-12-25: planned and approved, with four rounds of homepage mockups. Nothing built yet.
- 2026-12-25, slice 0: built on Windows 11 this time. A fresh clone there turned line endings into CRLF and failed tests that compare files, so this clone uses `core.autocrlf=false`. Three installer tests can't pass on Windows and are unrelated (they need `dash`, a line break in a folder name, and POSIX symlink paths), and 133 skip themselves there. CI on Linux covers all of them: https://github.com/vishalguptax/agent-engineering-kit/actions/runs/51787319897. From here on, "tests pass" locally means everything except those three; CI has the final word.
- `check-site.mjs`, named in Done When 3, doesn't exist in the repository. It's added in slice 2.
- 2026-12-25, slices 1 and 2 (one commit: they share the stylesheet and the build script): new design on every page. Decisions made while building:
  - The file lists on setup pages now come from the installer's own plan (`planInstall`), so they can't go out of date. "The six skills" is gone for good.
  - Setup pages show the questions people search for once, as the page's content. Before, the same answers appeared twice.
  - The old homepage's six questions moved to `/install/`; the homepage has the mockup's five.
  - On phones the header shows Docs, Guides and Install. Changelog and GitHub are in the footer.
  - The mockup could be scrolled 84px sideways between 801 and 1160px. Fixed.
  - Outdated facts corrected: `/ship` is `/ship-change`, "How it works" described the old browser wizard, and the format guide showed a Windsurf hook that no longer works.
  - Tests changed only where the plan changes behavior: sitemap dates, `/install/` has an FAQ, `renderImages` lost an unused argument.
  - `build-site.mjs` finds Chrome on Windows too.
- 2026-12-25, slice 3: the Claude Code, Codex and Cursor pages show every file, the installer's output and file excerpts, all taken from a real install at build time, so they can't go out of date. The docs list says "Get started", because Lighthouse marks "Start" as an unclear link (SEO 92 on two pages).
- 2026-12-25, slice 4: four guides, linked from the homepage, `/guides/`, setup pages and docs.
  - **Boris Cherny posted a new setup thread on 23 December 2026 that reverses much of the January one** (plan mode, terminal tabs, a list of allowed commands). The guide leads with December and shows January as what changed. `docs/working-habits.md` now says its list comes from January.
  - The workflow guide follows a real run of the `feature` skill in an example project. An agent stood in for the person who approves, and the guide says so. The review found two bugs that 13 passing tests had missed.
  - Company results in the software factory guide are marked as their own accounts.
- 2026-12-25, slice 5: README opens with the banner, the hero text and the agent prompt. The old sample said 26 files and 1.7.0; the real numbers are 33 and 1.7.1. The prompt keeps the GitHub link until `/install.md` is live.
- 2026-12-25, prompt check: a fresh agent given only the new prompt, with a local address, reached the preview in a scratch project and wrote nothing.
- 2026-12-26, slice 6: checked, simplified and reviewed (tests, silent failures, security, facts). Pull request #7.
  - **Must-fix, fixed:** the generic setup page's share image said "The your coding agent setup".
  - **Fixed:** if `app.js` failed to load, the install panel hid the npx command. A failed load now gives the no-script layout.
  - **Fixed:** several pages said you see every change as a diff. The quick setup shows counts, and the changes on request, so the text now says that. The Safety page now says what the secret guard can't stop.
  - **Tests added:** the 43 published addresses, each kind of problem `check-site.mjs` reports, unknown `data-bake` names, and stricter checks of the installer output. The Pages workflow now runs `check-site.mjs` before it deploys.
  - **Left for the owner:** `installer/kit.manifest.json` says Windsurf gets the format hook and mentions "the verify skill". Both show on `/safety/`. The kit doesn't change in this plan.
  - Three installer tests fail on Windows only (a missing `dash`, a line break in a folder name, a symlinked path). They failed before this branch too.
- 2026-12-26, slice 7: merged as #7 after the owner's yes and checked live. The prompt in the README and in `docs/install-with-an-agent.md` now uses `/install.md`. No version bump and no npm release.

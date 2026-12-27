# Plan 009: Rename to DayOneKit

## Goal
The project is called **DayOneKit** everywhere people meet it, with its own logo, and nobody's existing install breaks.

Line under the name: "One shared setup for every AI coding agent on your team."

## Changes
1. Name in the installer, kit files, docs, README, website and structured data: "Agent Engineering Kit" → "DayOneKit".
2. Command and npm package: `agent-engineering-kit` → `dayonekit`. Repository links: `vishalguptax/dayonekit`.
3. New logo: header, favicon, app icons, README banners, share images.
4. Homepage and README opening speak to teams and solo builders, in new and existing projects.
5. Version 2.0.0, because the command people type changes.

## What stays, and why
- **Markers `<!-- agent-engineering-kit:start/end -->`.** The installer finds its own block with them. Changing them would add a second block to every existing `AGENTS.md`, and uninstall would miss the old one.
- **The `.agent-kit/` folder, `agent-kit:` allow comments and hook ids.** They are in people's repositories already, and the name still describes the content.
- **The website address.** `agentengineeringkit.vishalg.in` is inside install prompts people have copied. It moves in a separate change, once the new domain exists and the old one redirects.
- **History:** old CHANGELOG entries and earlier plans.

## Done means
- `npm test`, type-check and build pass; `node installer/dist/index.js --target . --dry-run` says nothing to change.
- A project installed with 1.9.1 updates to 2.0.0 with one block in `AGENTS.md`, and uninstalls cleanly.
- The old name is left only in the places listed above.
- The website builds, `check-site.mjs` passes, and it was looked at in light, dark and phone width.

## Order when merging
1. Claim `dayonekit` on npm and set up Trusted Publishing for it: the release workflow can't create a new package.
2. Rename the GitHub repository (old links redirect).
3. Merge. The workflows publish 2.0.0 and deploy the website.
4. `npm deprecate agent-engineering-kit "Renamed to dayonekit. Run: npx dayonekit"`.

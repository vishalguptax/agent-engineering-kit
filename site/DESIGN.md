---
version: alpha
name: Agent Engineering Kit site
description: The look of the site before 1.9.1. The live site is built from website/ and styled in website/src/styles/docs.css and website/src/home/home.css; site/ now only holds page text. Plain pages, large quiet type, one green, and pictures built from small squares that fall into order. Tokens are implemented in site/style.css; colors with a -dark suffix are the dark-mode values.
colors:
  background: "#ffffff"
  text: "#101312"
  text-soft: "#5f6663"
  line: "#d8dcda"
  panel: "#f3f5f4"
  primary: "#00965a"
  primary-text: "#00774a"
  background-dark: "#0e100f"
  text-dark: "#eef1ef"
  text-soft-dark: "#9fa8a4"
  line-dark: "#2f3533"
  panel-dark: "#171a19"
  primary-dark: "#35d98b"
  primary-text-dark: "#35d98b"
typography:
  display:
    fontFamily: Instrument Sans, system-ui, sans-serif
    fontSize: clamp(38px, 4.7vw, 62px)
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: -0.018em
  page-title:
    fontFamily: Instrument Sans, system-ui, sans-serif
    fontSize: clamp(34px, 4vw, 48px)
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.018em
  section-title:
    fontFamily: Instrument Sans, system-ui, sans-serif
    fontSize: clamp(25px, 2.5vw, 31px)
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.014em
  lead:
    fontFamily: Instrument Sans, system-ui, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: Instrument Sans, system-ui, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
  code:
    fontFamily: Geist Mono, ui-monospace, Menlo, Consolas, monospace
    fontSize: 0.88em
    fontWeight: 400
    lineHeight: 1.7
rounded:
  button: 12px
  panel: 16px
  install-panel: 18px
spacing:
  page: 1160px
  docs-text: 780px
  guide-text: 740px
  section: 64px
  section-home: clamp(64px, 9vw, 112px)
components:
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.background}"
    rounded: "{rounded.button}"
    padding: 15px 26px
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
---

# Agent Engineering Kit site

This file follows the [DESIGN.md format](https://github.com/google-labs-code/design.md). It covers the website only, not the installer in the terminal. Tokens are CSS custom properties in [`style.css`](style.css).

## Overview

**Loose squares fall into order.** That's what the kit does to an agent's work, and it's the only idea in the pictures: the tick logo, the icons, the homepage figure and the closing field are all made of the same small squares. Everything else stays out of the way: a white (or near-black) page, large headings, short text and a lot of space.

The homepage tells the story once. Every other page is for reading, so it has the header, the type and the icons, and nothing that moves by itself.

## Colors

- `primary` is the green, and the only accent. It's for graphics: squares, bullets, the focus ring, the current item in the side list.
- **Never set small text in `primary` in light mode.** `#00965a` on white is about 3.8:1. Use `primary-text` (5.6:1) if small text must be green. In dark mode both are the same.
- `text-soft` is for leads and secondary text (5.9:1 on white, 5.4:1 on a panel).
- `line` is for hairlines and resting dots, never for text.
- The favicon uses `#00b36b`, which shows on both light and dark browser tabs.

## Typography

- **Instrument Sans** (one variable file, weights 400–600, preloaded) for everything except code. **Geist Mono** for code, commands and file names. Both are self-hosted under the Open Font License.
- Headings are weight 600 in sentence case. The letter-spacing above is as tight as it goes: tighter was tried and was hard to read.
- Text columns stay under about 75 characters.

## Layout

- The page is at most 1160px wide, with 24px at the sides.
- **Docs pages** have a quiet side list on the left. Below 800px it becomes a dropdown above the text.
- **Guides, the changelog and the 404 page** are one centred column.
- Sections are separated by space. No numbers, labels or rules between them.
- Nothing scrolls sideways at 375px except the inside of a code block or a table.

## Shapes and depth

Panels and buttons have rounded corners; squares never do. There are no shadows and no borders around boxes: a panel is a slightly darker fill. Rows are separated by a 1px `line`.

There are exactly two gradients, both a soft green glow on the homepage: one behind the figure, one under the closing squares.

## Components

- **Icons:** 9×9 grids of squares in [`squares.js`](squares.js), ink with green for the part that matters. Write `<svg data-icon="rules"></svg>` in a page and the build draws it. They're decoration, so the text next to them says the same thing.
- **Command** (`.cmd`): a panel with the command and a Copy button. No `$`.
- **Install panel** (`.get`): two tabs, the prompt for an agent first, the command second. The build makes it, so every page has the same one.
- **Points** (`.points`) for lists that aren't a sequence, **steps** (`.steps-list`) for ones that are.
- **Support marks** in tables: a full square (set up), half (as reference), an outline (a note tells you what to do), a line (not supported). Shape carries the meaning, not only color, and each one has text for screen readers.
- **Questions** are `<details>`, with a plus made of two bars.

## Motion

- Homepage only. The figure plays the six steps once, in under 5 seconds, rests on the tick, then follows the scroll. It stops drawing when it settles or leaves the screen.
- Icons and the closing field fall into place once, when first seen.
- With `prefers-reduced-motion: reduce`, every shape is shown finished.
- Without JavaScript, all text and both ways to install are readable.

## Do's and don'ts

- **Do** take every fact, number and tool name from a repo file or the build script, which marks the regions it generates with `bake:` comments.
- **Do** keep each page to one `h1` and ordered headings.
- **Do** use tokens for every color and font.
- **Don't** add photos, tool logos, testimonials or user counts.
- **Don't** add a second accent, another gradient or a shadow.
- **Don't** let a picture carry information that isn't also in text.

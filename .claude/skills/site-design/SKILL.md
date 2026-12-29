---
name: site-design
description: Apply the Independent Tribunal "public docket" design system when changing any page, component, page generator CSS or interactive widget on this site. Use whenever a task touches app/, public/*.css, public/*.js UI, templates/, or the <style> blocks in scripts/*.mjs, or when someone says a page looks generic, "too AI", "too Claude", or needs to look modern or fresh.
---

# Site design: the public docket

The look is: an open court record, marked up with a red pen and a highlighter. White paper, near-black ink, one vermilion accent, yellow for emphasis, square corners, Schibsted Grotesk for reading, IBM Plex Mono for docket metadata.

## Before writing CSS

1. Read `DESIGN.md` (tokens, rules, exceptions). It is short.
2. Find the CSS you are changing at its source: `public/site-shell.css` (tokens, header, footer, read-aloud), `app/globals.css` (homepage and about), the `<style>` block in `legalPage` in `scripts/build-data.mjs` (every article page), or the page-specific blocks in `scripts/profiles.mjs`, `research.mjs`, `categories.mjs`, `commentary.mjs` and `forensics.mjs`.

## While writing

- Use `var(--it-*)` tokens only. If a colour you need is missing, add a token to `public/site-shell.css` and document it in `DESIGN.md`. Do not inline a hex value.
- These are the defaults generic AI pages reach for, and they are banned here. Each has a replacement:
  - cream or beige backgrounds → `--it-paper` or `--it-paper-2`;
  - a serif italic accent word in a headline → `<em>`, which renders as a highlighter;
  - purple, indigo or blue gradients → an ink slab or `--it-mark`;
  - rounded cards with drop shadows → a 1px ink border and `--it-mark` on hover;
  - gold small-caps labels with a hairline → `.kicker` / mono labels;
  - a pill on every chip → `--it-r`;
  - emoji icons → none, or `→` / `↗`.
- Labels, dates, statuses, source lines and table heads: `font:500 12px/1.5 var(--it-mono); text-transform:uppercase; letter-spacing:.05em`.
- Headings: `font-weight:700–800; letter-spacing:-.02em` (h1 down to -.05em at display sizes); `text-wrap:balance`.
- Never name a class `overline`, `underline`, `truncate` or any other Tailwind utility name in `app/`. Tailwind is loaded there, and a matching utility will quietly add styles (the old homepage drew stray lines this way).
- Keep satire, disclaimers and evidence-level styling legible. Design never hides a caveat.

## Illustrations

A long page gets three to six SVG drawings by default, one of them marked `og: true` for the share preview. Follow "Illustrations" in `DESIGN.md`. Look at each one rendered at 390px, and at the page's card in `public/og/`.

## Before you finish

1. `npm test` must pass. `tests/design-system.test.mjs` guards tokens, banned fonts and the old palette.
2. Build (`npm run build:pages`), serve `dist/client` (for example `python3 -m http.server` in that folder), and screenshot every page type you changed at 390×844 and 1440×900 with Playwright. Look at the screenshots.
3. Check for horizontal overflow at 390px: `document.documentElement.scrollWidth` must equal `clientWidth`.
4. Contrast: text tokens are AA on `--it-paper`. If you put text on `--it-paper-2`, `--it-mark` or the ink slab, check the ratio (4.5:1 for body text).

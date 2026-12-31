# Design system: "the public docket"

The site should look like an open court record that has been marked up by a reader with a red pen and a highlighter. It should not look like a generic AI-generated page. This file is the source of truth for every agent and person who touches UI. The tokens live in `public/site-shell.css`, which every page loads.

## Why it changed (December 2026)

Before this, the site used the stock "AI landing page" look:
- a cream background, navy and muted gold;
- DM Sans with an Instrument Serif italic accent word;
- gold small-caps labels with a hairline before them;
- a sudden purple band, and rounded cards with soft shadows;
- a monogram "seal".

Each page generator also invented its own palette. Readers recognise that look and discount it. The new system has fewer pieces, and every piece has a job.

## Tokens (use these, never raw hex)

| Token | Value | Job |
|---|---|---|
| `--it-paper` | `#ffffff` | Page background |
| `--it-paper-2` | `#f3f3ef` | Quiet boxes: notes, scope, archived |
| `--it-ink` | `#0d0d0d` | Headings, rules, primary buttons, the footer slab |
| `--it-ink-2` | `#2b2b28` | Body text |
| `--it-muted` / `--it-faint` | `#5e5e58` / `#6b6b65` | Metadata, captions (both pass WCAG AA on white) |
| `--it-line` | `#dcdcd6` | Hairlines between rows |
| `--it-accent` | `#d92d16` | The red pen: the brand square, current nav item, quote bars, link underlines. 4.8:1 on white |
| `--it-accent-ink` | `#b0220f` | Red used as small text (kickers, counts) |
| `--it-accent-dark` | `#ff5a3c` | Red on the ink slab |
| `--it-slab-line` | `#3a3a36` | Hairlines on the ink slab |
| `--it-mark` | `#ffe94a` | The highlighter: emphasis in headlines, hover on cards, text selection, read-aloud current line |
| `--it-ok` / `--it-warn` / `--it-bad` | green / amber / red | Status only, never decoration |
| `--it-focus` | `#1d4ed8` | Keyboard focus ring |
| `--it-sans` | Schibsted Grotesk (self-hosted, OFL) | Everything you read |
| `--it-mono` | IBM Plex Mono (self-hosted, OFL) | Docket metadata: kickers, dates, sources, statuses, table heads |
| `--it-r` | `2px` | The only corner radius |

The legacy names `--navy`, `--gold`, `--cream`, `--text`, `--muted`, `--line`, `--font-sans` and `--font-serif` are aliases to these tokens, so older page CSS still resolves. Write new CSS against the `--it-*` names.

## Rules

1. **One accent.** Red marks things; it does not fill large areas. The only exception is the brand square. Use yellow `--it-mark` for emphasis, never a second brand colour.
2. **Emphasis in a headline is a highlighter, not an italic serif.** `h1 em` and `h2 em` render as upright ink text on a yellow band. Do not colour `em` red or purple.
3. **Square corners, no shadows, no gradients.** Separate things with 1px rules (`--it-line`) or a 2px ink rule for a section start. Cards have a 1px ink border, and on hover they get `--it-mark`.
4. **Two type voices.** Schibsted Grotesk for reading. Weight 700–800 with tight tracking (−0.02 to −0.05em) for headings, 400 for body at 18px/1.65. Plex Mono, uppercase, 12–12.5px, +0.04–0.06em for labels. No serif faces. No small-caps labels with hairlines.
5. **Kickers** are mono text after a small red square (`.kicker`), never underlined.
6. **Dark slabs** (`--it-ink` background) are for one big statement per page (homepage New System) and the footer. Text on them uses `#fff`, `#d6d6cf` and `#a3a39b`, with `--it-accent-dark` for red.
7. **Fonts are self-hosted** in `public/fonts/`. Do not add Google Fonts or other CDN font links (privacy policy, and one fewer third party).
8. **Phone first.** Every page must have no horizontal scroll at 390px. The header nav is a single scrollable rail. Do not let it wrap into a second block.

## Illustrations

Long pages carry three to six SVG drawings by default, spread through the page. Files live in `data/illustrations/`; `scripts/illustrations.mjs` checks and draws them.

- **One drawing, one fact.** Lead with the number or contrast that makes people stop. If it needs a paragraph to understand, it is the wrong drawing.
- **Format:** `viewBox="0 0 720 H"`, with H about 600–800 so it also fits a share preview. Text is at least 22 units, which is about 11px on a phone.
- **Classes only, no raw colours:** `f-` fills and `s-` strokes with `ink`, `ink-2`, `paper`, `paper-2`, `muted`, `line`, `slab`, `mark`, `red`, `red-dark`, `red-ink`; `none` for no fill. Text is `t-h` (headline), `t-b` (words) or `t-m` (labels), one line per `<text>`.
- **Be fair inside the drawing.** People share drawings without the page. If someone has an answer to the point, put it in the drawing. Mark a redrawn document as redrawn. Do not draw real people's faces.
- **Say it in words too:** alt text, a caption with the source, and a full text equivalent.

## Share previews

Every page has a 1200×630 JPEG in `/og/`, drawn at build time by `scripts/share-cards.mjs` with the same tokens. The card has to be worth reading by itself: title, one finding, up to three facts, and the date checked. A page with its own landscape JPEG keeps it. A page with a drawing marked `og: true` shows it beside the title. Set the wording with `card` in the page's data file (see `data/README.md`).

## Exceptions

- `data/new-system/onepager.html` is synced from the New System repo and keeps its own scoped style. Restyle it there, not here.
- The legal notice at the top of `/research/palestine-action/` has Broadway lights and a flamingo mariachi band, at the owner's request. The band keeps its own colours and the bulbs use a gradient. Since 31 December 2026 the band is drawn in 3D with three.js, ported from `src/band.js` in PlanetaryCouncil/operation-naza-line (source `scripts/flamingo-band-3d.mjs`, bundled to `public/flamingo-band-3d.js`). `public/flamingo-band.js` loads it only when the band nears the screen, keeps the flat SVG band when WebGL is unavailable, and holds the flamingos still for `prefers-reduced-motion`. The legal text itself follows the normal rules and stays plain.
- `templates/uk-timeline.html` keeps its scroll-driven era colours. Its paper, ink, accent and fonts come from the tokens.

## Checking a change

```bash
npm test
```

`tests/design-system.test.mjs` fails on the old palette, banned font families, Google Fonts links or missing tokens. For visual changes, screenshot at 390px and 1440px, and check that nothing overflows (see `.claude/skills/site-design/SKILL.md`).

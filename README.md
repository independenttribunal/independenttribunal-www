# Independent Tribunal — WWW

The public landing page for Independent Tribunal: rapid, independent peer resolution for everyday disputes.

This repository contains the informational WWW experience. The interactive application and its backend will live in a separate repository.

Independent Tribunal is currently a work-in-progress demo. There is no active juror network or live dispute service yet.

## Community

- Telegram (most current): [t.me/IndependentTribunal](https://t.me/IndependentTribunal)
- X / Twitter: [@independentTrib](https://x.com/independentTrib)
- WWW source: [independenttribunal/independenttribunal-www](https://github.com/independenttribunal/independenttribunal-www)

## Data first, for humans and AI agents

The Legal affairs hub (timelines, references, policies) lives in [`/data`](data/README.md) as JSON and Markdown. Each push to `main` validates it and rebuilds the pages, plus machine-readable outputs. [Latest changes](https://independenttribunal.org/latest-changes/) is regenerated from the last 100 commits. Do not copy that list into this file.

- [`/llms.txt`](https://independenttribunal.org/llms.txt): start here if you are an AI agent
- [`/data/index.json`](https://independenttribunal.org/data/index.json): every dataset, with coverage
- [`/legal/`](https://independenttribunal.org/legal/): editorial, terrorism, moderation and privacy policies
- [`/research/`](https://independenttribunal.org/research/): Barclays5, Filton6, the terrorist-connection add-on and Hansard debates, proscription litigation, hunger strikes and Prairieland
- [`Speech offences`](https://independenttribunal.org/research/speech-offences/): 45 sourced case records covering Hamas-related proceedings, journalism, symbols, Palestine Action expression and meetings, communications, performance and protest conditions, with a separate Jersey comparator, dated outcomes and a coverage audit
- [`Evgeny Lebedev`](https://independenttribunal.org/research/evgeny-lebedev-peerage-and-media-ownership/): media ownership, peerage vetting, official testimony and published responses; includes ten adversarial challenges, labelled satire and defamation-law links
- [`Roger Hallam`](https://independenttribunal.org/research/roger-hallam/): selected court record and public background, with judgments separated from reporting and self-description
- [`Mental health in the UK`](https://independenttribunal.org/research/mental-health-uk/): labelled satire and commentary, first-principles questions, dated official figures and benefits-law context
- Open justice: [`Super-injunctions`](https://independenttribunal.org/research/super-injunctions/), [`Anonymity orders`](https://independenttribunal.org/research/anonymity-orders/) (PPT, with the Guardian report), and [`Jigsaw identification`](https://independenttribunal.org/research/jigsaw-identification/) (Craig Murray, including the 2022 appeal)

All six research dossiers, source annotations, Hansard material and the historical brochure commentary are maintained here under Independent Tribunal. Nothing depends on the former Barclays5 repository or subdomain. July 2026 narratives are clearly dated, with subsequent updates presented first. See [`data/README.md`](data/README.md) before updating a dossier.

## Local development

### Shared page layout

All HTML pages use the same header and footer from `shared/site-shell.mjs`, styled by `public/site-shell.css`. React pages wrap their content in `app/site-frame.tsx`; generated pages call the same renderer. Menu links live in `data/navigation.json`, and community/contact links come from `data/site.json`. Keep page-specific navigation and provenance inside the content, not in separate site headers or footers. Tests compare every generated page and both React pages against the shared renderer.

### Illustrations by default

A long page gets a few drawings, so that a reader can follow it by scrolling. When you write or substantially extend a page, add three to six SVGs of its most striking facts, and mark the best one `og: true` so it also appears in the share preview.

Each drawing is one file in `data/illustrations/`, 720 wide, using the site's colours and fonts through a small set of classes. Place it with `artworks` in the page's data. The build checks it, draws it on the page, and saves a copy at `/illustrations/<name>.svg`. A drawing makes factual claims, so check every number and quotation in it as you would in the text. See [`DESIGN.md`](DESIGN.md) for the drawing rules and [`data/README.md`](data/README.md) for the fields.

Requires Node.js `>=22.13.0`.

```bash
npm install
npm run dev
```

Run `npm test` to build and verify the rendered pages and generated data. `npm run data` rebuilds just the data outputs.

## Publishing

GitHub Actions publishes `main` to [independenttribunal.org](https://independenttribunal.org/).
`npm run build:pages` exports the homepage and About page, together with the generated research, legal and data pages, into `dist/client` for GitHub Pages.
The root `CNAME` preserves the custom domain. The default build remains compatible with Sites hosting.

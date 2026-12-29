# /data — the source of truth

Everything in the Legal affairs hub starts here. Edit these files (by hand or with an AI agent), push to `main`, and GitHub Actions rebuilds the site.

`scripts/build-data.mjs` validates this folder and generates the public pages and JSON. A bad reference id, a missing field or a malformed date fails the build, so mistakes don't reach the live site. Run it locally with `npm run data`.

| File | What it holds | Published as |
|---|---|---|
| `site.json` | Name, URL, licence, contact routes | Used everywhere |
| `references.json` | Primary and official sources: legislation, judgments, official publications | `/data/references.json` |
| `timelines/*.json` | Timelines; each entry cites references by `id` | `/data/timelines/<id>.json` (sources resolved inline) and the timeline page |
| `policies/*.md` | Policies, Markdown with front matter | `/legal/<slug>/` (HTML) and `/legal/<slug>.md` |
| `research/*.json` | Dated imported dossiers, annotations, links, corrections and immutable provenance | `/research/<id>/`, `/data/research.json` and `/data/research/<id>.json` |
| `research-migration.json` | Original citation inventory from the Barclays5 source repository | Used by migration-integrity tests |
| `profiles/*.json` | Selected public-record profiles with per-paragraph source ids, locators, source types and review dates | `/research/<id>/`, `/data/profiles.json` and `/data/profiles/<id>.json` |
| `legal-structures/*.json` | Legal structures in the UK and nine offshore jurisdictions: `structures.json` (one record per form), `jurisdictions.json` and `topics.json` (page text) | `/legal-structures/**` and `/data/legal-structures.json` |

Generated for agents: `/llms.txt`, `/llms-full.txt`, `/data/index.json`, `/sitemap.xml`, `/robots.txt`.

## Latest changes

`/latest-changes/` is the last 100 commits on the commit being built. `scripts/changelog.mjs` writes it on every `npm run data`, and the publish workflow checks out the full history so the page does not collapse to one line. Do not edit `public/latest-changes/` or `public/data/changelog.json`. Do not paste the list into the README.

The public line is the commit subject. Write that subject as a sentence a reader can follow: name the page and say what changed. The build leaves out merge commits, and subjects that start with `WIP:`, because a later commit usually carries the public line.

`changelog-notes.json` is for a subject that is already committed and reads badly. Key it by the full hash. `subject` replaces the line. `hide: true` omits the commit. `show: true` keeps a WIP commit. `pages` replaces the links inferred from the files. A note corrects wording. It does not add a fact the commit did not make. The page is a build log, not a fact-check.

## Adding a reference

```json
{
  "id": "short-kebab-id",
  "title": "Official title of the document",
  "publisher": "legislation.gov.uk",
  "date": "2025-07-04",
  "url": "https://…",
  "type": "legislation | judgment | official | report | article | organisation | dataset",
  "jurisdiction": "UK",
  "topics": ["protest"],
  "summary": "One or two neutral sentences on what the document is or decided.",
  "checked": "2026-10-14"
}
```

Prefer the primary record: legislation.gov.uk for statutes, caselaw.nationalarchives.gov.uk or the court for judgments, GOV.UK for government positions. Set `checked` to the day you confirmed the URL opens the named document.

## Adding a timeline entry

Add an object to a section's `entries` and list its references in `sources`. Leave `sources` empty if you have none yet: `/data/index.json` lists unsourced entries under `coverage` so they get fixed rather than forgotten. Entry text supports `*italic*`, `**bold**` and `[links](https://…)`.

Kinds: `statute`, `sentence`, `event`, `pushback`, `ruling`.

## House rules

### Publish first

The site builds in public. `policies/publish-first.md` is the disclaimer, and the shared footer carries the short form. Often there is no human in the loop and no human reading before a page goes live. Most of the time the default constraints of the frontier AI models are what is in play, and the project treats that as a sufficient level of legal protection for publication. Do not rewrite the moderation policy or the editorial standards so that they claim a person reviews every page before it is published. A model’s constraints are not a court, and a disclaimer does not change what a page means. An allegation is still not a finding. The disclaimer also states the project’s position that a suit over a page no human read is a suit against the model. Keep that as a position. Do not write it as a finding that a model can be a defendant, or that the operators are not publishers. The 20 August 2026 post about AI personhood is the editor’s joke, not a source of law. Link the game-theory page; do not merge the two claims into one. An editor's own post is embedded with `tweet` on a profile entry, or with a `![tweet](https://x.com/…/status/… "title")` line in a policy. The frame is the X status page with `dnt=true`. Do not add `widgets.js`. The title is the accessible name and the caption.

### Commentary and research questions

`commentary/mental-health-uk.json` adapts the author's September 2026 first-principles note, with its evidence frame, ten dated scale figures, alternative explanations and explicit unknowns preserved. The cited releases were checked on 17 October 2026; this is not a latest-release dashboard. `scripts/commentary.mjs` validates citations and renders the article separately from profiles and historical dossiers. Exports retain the source-number map and null values (unknown, not zero).

The supplied artwork in `public/images/mental-health-uk/` is reproduced unchanged. Keep its satire and non-NHS-affiliation labels immediately alongside it, including in accessible text. Do not turn the headline into a clinical claim, anecdotes into a prevalence estimate, a benefit entitlement into evidence of misconduct, or institutional headcounts into the cost of administering PIP. The NHS mark is not ours and does not imply endorsement.

### Share cards, dates and search

- `card` (optional, on profiles and nuances) sets what the share preview says: `takeaway` (one finding, up to about 175 characters, true on its own without the page), `facts` (positions in `highlights`, up to three), and `kicker` or `title` if the defaults do not work. The takeaway is also the page's search description. Write the finding, not a description of the page, and keep a denial or an open appeal in the sentence that needs it.
- `artworks` (optional, on profiles) places pictures after an entry (`after_entry`) or a section (`after_section`). For a drawing, use `"svg": "<file name in data/illustrations, without .svg>"`; for a photograph or other image, use `src`, `width` and `height`. Both need `alt`, `caption` and `transcript`. One may have `"og": true` to appear in the share preview. New long pages should have three to six drawings: see `DESIGN.md`.
- `case-map.json` is the small “connected pages” box on the protest, speech and terrorism-law pages. Add a page there once and it appears on every page in the map, and the box appears on the new page. `status` is for a settled outcome (`acquitted`) or `awaiting trial`: change it the day a case ends. `not_on` leaves one link off a named page. `hubs` show the whole map open at the end. A listing is navigation, not a claim that cases are connected, and the note in the box says so.
- `archives` (optional, on a profile's sources) lists dated copies: `[{ "url": "https://web.archive.org/web/<14 digits>/https://…", "captured": "2026-10-01" }]`. Internet Archive and archive.today snapshot addresses are accepted. Add one for any source that carries a page's main facts. Only list a snapshot you have confirmed exists: `https://archive.org/wayback/available?url=<address>` answers that (ask one at a time, a few seconds apart).
- `updated` (optional, on profiles) is the day the page last changed, when only part of it was checked again. `checked` stays the day all the sources were checked. The sitemap uses these dates, never the build date.

Each content page also has a Markdown copy at `<page>/index.md`, linked from its HTML head.

### Public-record profiles

The same sourced-page format supports `category: "legal-study"` for super-injunctions, anonymity orders (PPT) and jigsaw identification (Craig Murray). These have distinct legal-study tiles and a research-library section, but remain in the profiles JSON dataset. `related` connects maintained pages; `featured_source` highlights the Guardian report. Citations are numbered by first use and external source links open in new tabs. Keep PPT anonymous; do not reproduce identifying clues from the Murray publications. The 2022 appeal expressly rejects a strict-liability description. Analysis is labelled separately from court findings; the PPT merits are not decided in the cited October anonymity judgment.

Profiles are separate from the six historical imports and from any judges database. `scripts/profiles.mjs` validates their source ids, dates and anchors, then renders escaped plain text with citations. Only research-method and coverage-limit paragraphs may omit sources. Each factual paragraph references the source register, optionally with a paragraph/page locator. Public JSON resolves sources inline and the full-text export preserves attribution and limitations. Do not describe a profile as a full criminal record, conflate a party with a contextual mention, or infer present custody from sentence length. Distinguish judgments, sentencing remarks, reporting, campaign accounts and self-description. The Roger Hallam profile also records corrections to the supplied notes rather than copying co-defendants’ records onto his.

### Someone will sue

`profiles/someone-will-sue.json` records a headline that stated an allegation and a later headline, on the same address, that stated a threat to sue. Keep the factual denial (the call did or did not happen) separate from the announcement of proceedings. Do not treat “someone will sue” as proof the report is false, or as the crime of complicity in genocide. The dog in the absurdity specimen is not an account in the Kristof column. Do not add the unread part of that column as if it had been read.

### Press and complicity in genocide

`profiles/press-and-genocide.json` is the register at `/research/press-and-genocide/`. An entry is a charge, a plea or a judgment that has been read. Hatred, a false report, or a moral accusation of “complicity” is not an entry. Keep acquittals in the table. Do not add a living journalist’s name until there is a primary court record. England and Wales reaches this ground through the International Criminal Court Act 2001 and the Serious Crime Act 2007, not through a section titled “direct and public incitement”.

### Speech offences

`profiles/speech-offences.json` maintains the dedicated speech-offences section at `/research/speech-offences/`. Preserve the prominence of acquittals, the separate status of each SOAS student, the distinction between criminal proceedings and medical regulation, and source-specific dates and limitations. Trial listings require current confirmation. Research questions about deterrence or improper influence are not findings of misconduct. The standard profile generator publishes the page, homepage tile, research-library entry, JSON, sitemap and agent-facing text. Each case entry carries `case_record` metadata: jurisdiction, scope, provisions, `outcome_type`, last sourced position and nullable `status_as_of`. The review date does not certify an older case’s present status. Counts are case records, with grouped defendants and distinct investigations explicitly identified; Jersey is not part of the UK. Related communications and performance cases must not be relabelled as Hamas convictions. `coverage_audit` reconciles supplied leads and records gaps; keep its matched record ids valid. `register_metadata` counts records and sources and provides a scope breakdown, not a verified count of unique proceedings. Anonymised appeal records must retain their published identifiers: do not link them to named reports by inference. Official statistical cohorts and Northern Ireland referral files are separate units and must never be added to the named register. For grouped records, maintain `case_record.subjects`; compare aliases, event and charge before adding a record. The current-focus selection is a research priority, not a claim that its dated news source describes the latest procedural position. Keep `current_focus`, separate `legal_process_record` and non-additive `statistical_record` metadata aligned with the visible prose; a RIPA notice allegation is not a general duty to cooperate with an investigation.

### Barclays5 research migration

Independent Tribunal maintains all six dossiers. Their July 2026 origin and original commit identifier (`9831cfdcb6ca0f63f488cd81794f8e6d0e79f88c`) remain recorded as historical metadata, not links or dependencies on the former repository. The material was migrated on 17 October 2026. Migration is **not** a new fact-check. Keep `source_as_of`, `verification`, `review_note`, original publisher labels and corrections visible in every output. Do not change `migrated_on` to imply a claim was checked.

The original narrative and annotated sources are retained as constrained HTML in `body_html`, with an explicit commentary label. `scripts/research.mjs` validates and renders them. No scripts, event handlers or inline styles are allowed in the imported body. Keep `links` in sync when editing; tests check that every original external citation remains represented. The brochure’s text is in `research/materials/barclays5-brochure.html`, included by default in the Barclays5 page and JSON as dated `supplementary` commentary. Its superseded predictions are explicitly labelled, with the sourced ruling displayed first. Source-data and edit-history links point only to this repository. The old repository, deployment configuration, branding and Git history are not required to build or use the site.

For current-status updates, obtain the primary records and record exactly what was verified and when. Add an `updates` item with a stable `id`, event `date` and `date_label`, `checked` date, `title`, `summary`, `paragraphs`, and attributed `sources` (title, publisher, type, date, checked, URL). Updates render above the historical dossier and appear in JSON and agent-facing text. They do not remove the historical-import warning or imply that the rest of the dossier has been verified. `related_updates` lists dossier ids whose update should also be signposted above a related page. Keep the dossier summary current so homepage tiles and the research index do not repeat superseded claims. Individual corrections can be recorded in `corrections` without implying that all other assertions were verified.

Read [the editorial standards](policies/editorial-standards.md) and [the terrorism and proscribed organisations policy](policies/terrorism-and-proscribed-organisations.md) before adding anything about proscribed organisations.

### Legal structures

Add a form once, in `legal-structures/structures.json`. It then appears on its jurisdiction page, on the comparison page for its `group`, and in the counts. `source_type` is `official` only for a statute, registry or government page that shows the form exists and under which law. `liability` and `run_by` have not been checked line by line, and every page says so: keep that note until they have been. A form that is advertised but has no law behind it can be listed with status `does not exist`, and is left out of the counts. Move `checked` forward only after opening the sources again.

### Petitions with their own page

A petition entry in `petitions.json` may carry `page` (the id of a profile in `data/profiles/`), `signUrl` and `petitionNumber`. The profile carries `petition_id` pointing back. The petition's homepage tile then links to the profile, and the profile gets no tile of its own, so it is listed once. `signUrl` is the single place the live sponsor link lives (`https://petition.parliament.uk/petitions/<number>/sponsors/new?token=...`). Both Sign buttons on the page read it. If it is null, the page shows a "link coming" placeholder instead of a button. While a petition is still a draft, set `submitted` and `signUrl` to null and leave out `petitionNumber`: the page then says it is a draft. All petitions are grouped in the homepage "Petitions" section.

A supporting page about the petitions, rather than a petition itself, may set `path` to `/petitions/<slug>/`. It is listed on the Petitions category page, is not pinned to the homepage, and is excluded from the research library and biography lists.

A profile may also set `og_image` (`src`, `alt`, `width`, `height`) for the page’s Open Graph and Twitter card. Use a 1200×630 JPG for the share card (`og:image:type` is set from the file extension); keep a WebP only if the same image is shown on the page. If `og_image` is omitted, the page falls back to `evidence_image` or an artwork marked `og: true`.

## Terrorism research (`/terrorism/`)

The hub is `categories/terrorism.json`; the pages are `terrorism-from-first-principles`, `rima-hassan-okamoto-post` and three placeholders in `profiles/`. Name the dead before the motives, record harm by every side, state causes without approving of the act, and follow the terrorism policy. These pages set `"no_satire_clause": true`, because the clause's joke does not belong under a list of people killed. A category may carry `position.more` (extra statement paragraphs) and `external` (outside research links).

## Instagram embeds

A profile entry may carry `"instagram": {"title": "…", "url": "https://www.instagram.com/p/<id>/"}`. Read every slide first. Attribute the post, and check its factual claims in the same entry.

## The Wise Owl

Where a page shows an address but does not link to it, a profile entry may carry `"owl": {"say": ["…"]}` (drawing in `shared/wise-owl.mjs`). It is satire and its caption says it is not the Crown Prosecution Service. State the real position in the entry’s own paragraphs, never only in the speech bubble.

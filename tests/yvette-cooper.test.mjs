import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { EVIDENCE_LEVELS, validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "yvette-cooper";

test("Yvette Cooper profile: attributed, unpinned, no finding asserted", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, undefined, "a person profile, not a legal study");
  assert.equal(p.pinned, undefined);
  assert.match(p.scope, /not a finding/);
  assert.match(p.scope, /No right of reply was sought/);
  assert.match(p.status_note, /Health and Social Care Secretary since 20 July 2026/);
  assert.match(p.status_note, /had not given judgment by 31 December 2026/);
  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /utm_source|Review log|Corrections log/);
  assert.doesNotMatch(all, /members-api\.parliament\.uk\/api\/Members\/5099\/Biography/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of ["widely-reported", "the-question", "biography", "timeline", "cps-warnings", "contempt", "statements", "lobbying", "donations", "supreme-court", "safeguards", "media", "foi", "limits", "satirical-commentary"]) assert.ok(sections.has(s), s);
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  assert.ok(entries.get("timeline-table").table.rows.length >= 30);
  assert.equal(entries.get("mechanisms").table.rows.length, 5);
  assert.match(entries.get("complaint-cooper").paragraphs.map((x) => x.text).join(" "), /unknown/);
  assert.match(entries.get("menon").paragraphs.map((x) => x.text).join(" "), /not an acquittal/);
  // Register corrections verified against Parliament's own record
  const donations = sections.get("donations").entries.flatMap((e) => e.paragraphs.map((x) => x.text)).join(" ");
  assert.match(donations, /Registered 27 June 2023/);
  assert.match(donations, /£469,242/);
  assert.match(donations, /£79,469\.11/);
  assert.match(donations, /£47,842\.24/);
  assert.match(donations, /ID 5099 belongs to Miatta Fahnbulleh/);
  // Legislation cited as legislation; judgments as judgments
  for (const s of p.sources) {
    if (/legislation\.gov\.uk/.test(s.url)) assert.equal(s.type, "Legislation", s.id);
    if (/caselaw\.nationalarchives/.test(s.url)) assert.match(s.type, /^Judgment/, s.id);
  }
});

test("Yvette Cooper page renders and is linked from related pages", async () => {
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>Yvette Cooper<\/h1>/);
  assert.match(html, /id="contempt"/);
  assert.match(html, /id="timeline"/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "unique HTML anchors");
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), m[1]);
  for (const related of ["rajiv-menon-kc", "craig-murray"]) {
    const p = await json(`data/profiles/${related}.json`);
    assert.ok(p.related.some((r) => r.id === id), related);
  }
});

test("Evidence levels: validated, shown on the page and used with care", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const paras = p.sections.flatMap((s) => s.entries.flatMap((e) => e.paragraphs.map((para) => ({ entry: e.id, ...para }))));
  const labelled = paras.filter((para) => para.evidence);
  assert.ok(labelled.length >= 60, `labelled ${labelled.length}`);
  for (const para of labelled) assert.ok(EVIDENCE_LEVELS[para.evidence], para.entry);
  for (const para of paras.filter((x) => ["foi-ago", "foi-cps", "foi-home-office", "lobbying-questions", "comparison"].includes(x.entry))) assert.equal(para.evidence, undefined, para.entry);
  const level = (entry, i) => paras.filter((x) => x.entry === entry)[i].evidence;
  assert.equal(level("warning-publication", 0), "reported_judicial");
  assert.equal(level("warning-timing", 0), "reported_documentary");
  assert.equal(level("complaint-cooper", 0), "signed");
  assert.equal(level("divisional-court", 0), "found");
  // Murray's funding and membership claims are quoted and checked, never adopted
  const murray = paras.filter((x) => x.entry === "murray-assertions").map((x) => x.text).join(" ");
  assert.match(murray, /gives no source/);
  assert.match(murray, /no entry of £215,000/);
  assert.match(murray, /LFI parliamentary supporter/);
  assert.match(murray, /his opinion/);
  assert.match(murray, /five days before the Observer column/);
  // The 2026 Lubner payments belong to member 5099, not Cooper
  assert.match(paras.filter((x) => x.entry === "register-id").map((x) => x.text).join(" "), /under member 5099[^.]*\. They are not on Cooper’s register/);

  const errors = [];
  validateProfile({ ...p, sections: [{ ...p.sections[0], entries: [{ ...p.sections[0].entries[0], paragraphs: [{ ...p.sections[0].entries[0].paragraphs[0], evidence: "proven" }] }] }] }, (m) => errors.push(m));
  assert.ok(errors.some((m) => /unknown evidence level proven/.test(m)));

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /class="profile-evidence-level profile-evidence-reported-judicial" title="[^"]+">Ruling as reported<\/span>/);
  assert.match(html, /id="evidence-scale"/);
  assert.match(await read("public/llms-full.txt"), /Evidence level: Ruling as reported\./);
});

test("Widely reported block leads the page, attributed and framed as reported", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.sections[0].id, "widely-reported");
  assert.equal(p.highlights[0].target, "widely-reported");
  assert.equal(p.featured_source, "guardian-cps");
  assert.equal(p.pinned, undefined);
  const entries = new Map(p.sections[0].entries.map((e) => [e.id, e]));
  const lead = entries.get("lead-reports").paragraphs;
  assert.deepEqual(lead.map((x) => x.evidence), ["reported_judicial", "reported_documentary"]);
  assert.match(lead[0].text, /^The Guardian, 17 May 2026/);
  assert.match(lead[1].text, /^Declassified UK, 19 May 2026/);
  const who = entries.get("who-reported").paragraphs[0].text;
  for (const outlet of ["Independent", "Jewish News", "Novara Media", "the Canary", "Morning Star"]) assert.ok(who.includes(outlet), outlet);
  assert.match(who, /Original reporting:.*Follow-ups/);
  const position = entries.get("tribunal-position").paragraphs.map((x) => x.text).join(" ");
  assert.match(position, /The Independent Tribunal considers it a serious question/);
  assert.match(position, /not a finding/);
  assert.match(position, /no court has found that the article was a contempt/);
  assert.match(position, /Tribunal is following up/);
  assert.ok(entries.get("tribunal-position").paragraphs[2].links.some((l) => l.url.endsWith("#foi")));
  const html = await read(`public/research/${id}/index.html`);
  assert.ok(html.indexOf('id="widely-reported"') < html.indexOf('id="the-question"'));
});

test("Independent Tribunal naming, Palestine Action link, Murray post, disclaimer and collapsible background", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /(?<!Independent )(?<!and )Tribunal(?:’s|'s)?(?!s)\b/);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.summary_links[0].url, "/research/palestine-action/");
  assert.match(p.summary, /Palestine Action/);
  const bio = p.sections.find((s) => s.id === "biography");
  assert.equal(bio.title, "Background and history");
  assert.equal(bio.collapsed, true);
  const murray = p.sections.flatMap((s) => s.entries).find((e) => e.id === "murray-assertions");
  const linked = murray.paragraphs.flatMap((x) => x.links ?? []);
  assert.ok(linked.some((l) => l.url === "https://www.craigmurray.org.uk/archives/2025/08/yvette-cooper-is-lying/" && l.text === "Yvette Cooper Is Lying"));
  assert.equal(p.sources.find((s) => s.id === "murray").title, "Yvette Cooper is Lying");
  assert.equal(p.sources.find((s) => s.id === "murray").date, "2025-08-12");

  const html = await read(`public/research/${id}/index.html`);
  const heroStart = html.indexOf('<div class="profile-hero">');
  const hero = html.slice(heroStart, html.indexOf("</div>", heroStart));
  assert.ok(hero.indexOf("profile-disclaimer") > hero.indexOf("<h1>"), "disclaimer sits under the title");
  assert.ok(hero.indexOf("profile-disclaimer") < hero.indexOf("proscription of"), "disclaimer sits before the summary");
  assert.match(hero, /<h1>Yvette Cooper<\/h1>/);
  assert.match(hero, /class="profile-disclaimer" role="note"><p>This page draws only on publicly available sources and media reporting\.<\/p>/);
  assert.match(hero, /class="lede"[^>]*>[\s\S]*href="\/research\/palestine-action\/">Palestine Action<\/a>/);
  assert.match(hero, /href="\/research\/palestine-action\/">Palestine Action<\/a>/);
  const bioHtml = html.slice(html.indexOf('id="biography"'), html.indexOf('id="timeline"'));
  assert.match(bioHtml, /<details class="profile-collapse">/);
  assert.doesNotMatch(bioHtml, /<details[^>]*\sopen/);
  assert.match(bioHtml, /<summary>[\s\S]*Background and history[\s\S]*<\/summary>/);
  assert.match(bioHtml, /id="career-summary"/);
  assert.match(html, /location\.hash/);
  assert.match(html, /href="https:\/\/www\.craigmurray\.org\.uk\/archives\/2025\/08\/yvette-cooper-is-lying\/"[^>]*>Yvette Cooper Is Lying<\/a>/);
});

test("Satirical commentary sits at the bottom, after sources, and is labelled as satire", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.pinned, undefined);
  const satire = p.sections.find((s) => s.id === "satirical-commentary");
  assert.equal(satire.after_sources, true);
  assert.equal(satire.title, "Satirical commentary");
  const art = p.artworks.find((a) => a.after_section === "satirical-commentary");
  assert.equal(art.src, "/images/ministry-of-truth-compliance-authority.webp");
  assert.equal(art.width, 1200);
  assert.match(art.alt, /Ministry of Truth Compliance Authority/);
  assert.match(art.alt, /White House/);
  assert.match(art.alt, /Big Ben/);
  assert.match(art.caption, /Satire/);
  assert.match(art.caption, /Independent Tribunal/);
  assert.match(art.caption, /not been investigated or charged/);
  assert.match(art.transcript, /FROM THE OFFICE TO THE JAIL/);

  const html = await read(`public/research/${id}/index.html`);
  const satireAt = html.indexOf('id="satirical-commentary"');
  assert.ok(satireAt > html.indexOf('id="sources"'), "after the source register");
  assert.ok(satireAt > html.indexOf('id="related"'), "after related links");
  assert.match(html, /href="#satirical-commentary"/);
  assert.match(html, /src="\/images\/ministry-of-truth-compliance-authority\.webp"/);
  assert.match(html, /not as a finding or an allegation of fact/);
});

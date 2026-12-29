import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const slug = "uklfi-case-register";
const read = (p) => fs.readFile(path.join(root, p), "utf8");
const json = async (p) => JSON.parse(await read(p));

const CASE_IDS = [
  "chelsea-and-westminster-hospital",
  "rio-cinema-eurovision",
  "barts-health-nhs-trust",
  "co-op-agm-boycott",
  "open-university-ancient-palestine",
  "british-museum-gallery-labels",
  "great-vegan-gathering-scouts",
  "dr-rahmeh-aladwan-gmc",
  "dr-ghassan-abu-sittah-gmc",
  "charity-commission-uklfi-trust",
  "sra-complaint-pilc-elsc",
  "bsb-complaint-uklfi-patrons",
];

const REQUIRED_FIELDS = [
  "Date",
  "Target",
  "What was alleged",
  "Legal basis",
  "What the institution did",
  "Final outcome",
  "UKLFI’s response",
  "Sources",
  "Last checked",
];

test("uklfi-case-register JSON schema, permanent anchors and uniform 9-field records", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  assert.equal(p.id, slug);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.checked, "2026-12-25");

  const entries = p.sections.flatMap((s) => s.entries);
  const byId = new Map(entries.map((e) => [e.id, e]));

  assert.ok(byId.has("entity-distinction"), "missing entity-distinction entry");
  assert.ok(byId.has("register-summary"), "missing register-summary entry");
  assert.ok(byId.has("limits-note"), "missing limits-note entry");

  for (const id of CASE_IDS) {
    const entry = byId.get(id);
    assert.ok(entry, `missing case entry: ${id}`);
    assert.ok(entry.table && Array.isArray(entry.table.rows), `case ${id} must have structured field table`);
    const fieldNames = entry.table.rows.map((r) => r[0]);
    for (const f of REQUIRED_FIELDS) {
      assert.ok(fieldNames.includes(f), `case ${id} missing required field "${f}"`);
    }
  }
});

test("uklfi-case-register accuracy guardrails and sister-site scope split", async () => {
  const raw = await read(`data/profiles/${slug}.json`);
  const p = JSON.parse(raw);

  // Sister-site link present, without duplicating ICC or 2011/2014/2017/2019 MoJ leak details
  assert.ok(raw.includes("https://warcrimes.planetarycouncil.org/uklfi/"), "missing warcrimes sister-site link");
  assert.ok(!raw.includes("2014"), "should not duplicate 2014 leaked MoJ doc details");
  assert.ok(!raw.includes("2017"), "should not duplicate 2017 leaked MoJ doc details");
  assert.ok(!raw.includes("2019"), "should not duplicate 2019 leaked MoJ doc details");

  // Entity distinction: UKLFI Limited (07396781) vs UKLFI Charitable Trust (1169041)
  assert.ok(raw.includes("07396781"), "missing UKLFI Limited Companies House number");
  assert.ok(raw.includes("1169041"), "missing UKLFI Charitable Trust charity number");
  assert.ok(raw.includes("CE008714"), "missing UKLFI Charitable Trust CIO number");

  // British Museum guardrail: edits predated 6 February 2026 letter
  assert.ok(raw.includes("6 February 2026"), "missing British Museum letter date");
  assert.ok(raw.includes("did not cause"), "must state UKLFI letter did not cause BM label edits");
  assert.ok(raw.includes("The Art Newspaper"), "missing The Art Newspaper corroboration");

  // Open University guardrail: March 2026 reversal after >600 academics
  assert.ok(raw.includes("600 academics"), "missing >600 academics protest in OU case");
  assert.ok(raw.includes("Reversed / U-turn"), "missing OU reversal outcome");

  // Scouts guardrail: causation stays open; opinion stays labelled and outside the register
  assert.ok(raw.includes("did not directly say whether UKLFI’s letter was the reason"), "Scouts entry must keep causation open");
  assert.equal(p.sections.find((s) => s.id === "editors-opinion")?.entries[0].kind, "Honest opinion");

  // SRA complaint guardrail: complaint/investigation not a finding + UKLFI SLAPP denial + no published outcome
  assert.ok(raw.includes("NOT a regulatory finding"), "SRA entry must clarify it is not a finding");
  assert.ok(raw.includes("UKLFI has not conducted any activity that can be described as a SLAPP"), "missing UKLFI SLAPP denial");

  // Charity Commission guardrail: no published outcome found
  assert.ok(raw.includes("No published outcome found"), "missing Charity Commission no published outcome note");

  // Failures / rejections included: Abu-Sittah MPTS clearance, Co-op rejection, BSB declination
  assert.ok(raw.includes("9 January 2026"), "missing Abu-Sittah MPTS clearance date");
  assert.ok(raw.includes("Declined to investigate"), "missing BSB refusal to investigate");

  // Naming rule: never bare "Tribunal" except inside statutory names or "Independent Tribunal"
  const stripped = raw
    .replace(/Independent Tribunal/g, "")
    .replace(/Medical Practitioners Tribunal Service/g, "")
    .replace(/Interim Orders Tribunal/g, "")
    .replace(/Solicitors Disciplinary Tribunal/g, "")
    .replace(/Tribunal Decision challenged/g, "");
  assert.ok(!/\bTribunal\b/.test(stripped), "found bare 'Tribunal' outside statutory/title names");

  // Source type rule: only 'legislation', 'judgment', or 'key source'
  for (const s of p.sources) {
    assert.ok(["legislation", "judgment", "key source"].includes(s.type), `invalid source type ${s.type} on ${s.id}`);
  }
});

test("uklfi-case-register built HTML, category listing, cross-links and homepage exclusion", async () => {
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.includes("UK Lawyers for Israel (UKLFI): UK domestic case register"));
  for (const id of CASE_IDS) {
    assert.ok(html.includes(`id="${id}"`), `built HTML missing anchor id="${id}"`);
  }

  // Listed in freedom-of-speech category
  const fosHtml = await read("public/freedom-of-speech/index.html");
  assert.ok(fosHtml.includes(`/research/${slug}/`), "missing from freedom-of-speech category HTML");

  // Bidirectional cross-links
  for (const other of ["rahmeh-aladwan", "someone-will-sue"]) {
    const otherHtml = await read(`public/research/${other}/index.html`);
    assert.ok(otherHtml.includes(`/research/${slug}/`), `missing backlink on ${other}`);
  }

  // NOT pinned to homepage
  const home = await read("data/home-sections.json");
  assert.ok(!home.includes(slug), "must NOT be pinned to data/home-sections.json");
});

test("written-out addresses become links and the White Rabbit stays satire", async () => {
  const { autolink } = await import("../scripts/profiles.mjs");
  const same = (x) => x;
  assert.equal(autolink("See (/research/x/).", same), 'See (<a href="/research/x/">/research/x/</a>).');
  assert.match(autolink("at a.example.org/uklfi/.", same), /href="https:\/\/a\.example\.org\/uklfi\/"[^>]*>a\.example\.org\/uklfi\/<\/a>\.$/);
  // Naming a bare domain must not link to it (the Czech Elbit page relies on this).
  assert.equal(autolink("the address: czechelbit10.org.", same), "the address: czechelbit10.org.");

  const html = await read(`public/research/${slug}/index.html`);
  for (const id of CASE_IDS) assert.ok(html.includes(`<a href="#${id}">#${id}</a>`), `summary table must link to ${id}`);
  const p = await json(`data/profiles/${slug}.json`);
  const rabbit = p.sections.find((s) => s.id === "editors-opinion").entries.find((e) => e.id === "white-rabbit");
  assert.equal(rabbit.kind, "Satirical commentary");
  assert.match(rabbit.paragraphs[0].text, /not a provider of regulated legal advice/);
  assert.match(html, /none of the sources on this page records a finding that UKLFI broke the law/);
});

test("the regulator section keeps the contempt finding apart from UKLFI and the questions live on their own page", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  const s = p.sections.find((x) => x.id === "who-regulates");
  assert.deepEqual(s.entries.map((e) => e.id), ["parliament", "same-name", "foi-request"]);
  assert.match(s.entries[0].paragraphs[1].text, /Those cases had nothing to do with UKLFI/);
  assert.match(s.entries[1].paragraphs.at(-1).text, /no published decision on whether the charity follows this guidance/);
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.includes('href="/research/who-regulates-the-regulators/#foi-request"'));
});

test("the Cuba post is quoted exactly, read fairly and kept out of the case register", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  const section = p.sections.find((s) => s.id === "evidence-first");
  const text = JSON.stringify(section);
  assert.match(section.intro, /not one of the register’s cases/);
  assert.match(text, /the post does not say that the strike was lawful, and it does not call for war/);
  assert.match(text, /No court has ruled on it/);
  assert.equal(section.entries.find((e) => e.id === "editor-reads-post").kind, "Honest opinion");
  assert.match(text, /52% disapproved, 26% approved and 22% were unsure/);
  const quote = section.entries[0].paragraphs.find((x) => x.quote);
  assert.match(quote.text, /should wait for evidence of the threat it was meant to address\.$/);
});

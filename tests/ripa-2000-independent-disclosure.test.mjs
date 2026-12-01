import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "ripa-2000-independent-disclosure";

test("RIPA independent-disclosure study: proposal not a right, McKenzie and s.53 caveats", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.title, "RIPA 2000: Cooperation Without Institutional Trust");
  assert.equal(p.subtitle, "The right to question the terms of cooperation");
  assert.equal(p.pinned, undefined);
  assert.match(p.summary, /not an existing right/);
  assert.match(p.summary, /section 53/);
  assert.match(p.status_note, /not legal advice/);
  assert.match(p.status_note, /criminal offence/);
  assert.doesNotMatch(JSON.stringify(p), /Review log|Corrections log|utm_source/);
  assert.doesNotMatch(JSON.stringify(p.sources), /utm_/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of [
    "the-question",
    "the-position",
    "statutory-framework",
    "permission",
    "mckenzie",
    "self-incrimination",
    "seize-and-sift",
    "proposed-protocol",
    "unresolved-question",
    "declaration",
    "oversight",
    "where-this-sits",
    "limits",
  ]) assert.ok(sections.has(s), s);

  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (entryId) => {
    const e = entries.get(entryId);
    assert.ok(e, entryId);
    return e.paragraphs.map((x) => x.text).join(" ");
  };

  assert.match(text("opening"), /[Nn]either the subsection nor that judgment gives the recipient a unilateral right/);
  assert.match(text("opening"), /Knowingly failing to make the disclosure required by a valid notice is an offence/);
  assert.match(entries.get("position-points").kind, /not current law/);
  assert.match(text("position-points"), /not a demand for immunity/);
  assert.match(text("alternative-recipients"), /It is not a right of the person served to nominate the recipient/);
  assert.match(text("conditions"), /Necessity is therefore section 49\(2\)\(b\)/);
  assert.match(text("conditions"), /Proportionality is section 49\(2\)\(c\)/);
  assert.match(text("conditions"), /Section 49\(2\)\(d\) is a separate condition/);
  assert.match(text("the-offence"), /five years/);
  assert.match(text("the-offence"), /Terrorism Act 2006/);
  assert.match(text("the-offence"), /Policing and Crime Act 2009/);
  assert.match(text("the-offence"), /not among the statutory defences/);
  assert.match(text("secrecy"), /tipping-off/);
  assert.match(text("schedule-two"), /Circuit judge/);
  assert.match(text("ntac"), /prior written advice of NTAC/);
  assert.match(text("mckenzie-holding"), /does not speak to section 49 notices/);
  assert.match(text("mckenzie-holding"), /does not require external technical specialists/);
  assert.match(text("mckenzie-facts"), /question, as the court framed it/);
  assert.match(text("rvsa-entry"), /very limited/);
  assert.match(text("andrews-entry"), /entirely proportionate/);
  assert.match(text("cjpa-entry"), /independent counsel/);
  assert.match(text("lawcom-entry"), /Recommendation 52/);
  assert.match(entries.get("protocol-table").kind, /not current law/);
  assert.match(text("protocol-table"), /remains an offence under section 53/);
  assert.equal(entries.get("protocol-table").table.rows.length, 6);
  assert.match(text("the-question-stated"), /article 8/);
  assert.match(text("the-question-stated"), /not a holding that the question has already been answered in the recipient’s favour/);
  assert.match(entries.get("declaration-text").kind, /Stated position/);
  assert.match(text("declaration-text"), /Respect for the law does not require unconditional trust/);
  assert.match(text("declaration-text"), /does not authorise anyone to treat a valid section 49 notice as optional/);
  assert.match(text("ipco-figures"), /108 applications/);
  assert.match(text("ipco-figures"), /66 approvals granted in 2018/);
  assert.match(text("not-legal-advice"), /not legal advice/);
  assert.match(text("what-was-not-seen"), /Padellec/);
  assert.match(entries.get("not-legal-advice").kind, /Coverage limitation/);

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.match(sources.get("ripa49").url, /^https:\/\/www\.legislation\.gov\.uk\/ukpga\/2000\/23\/section\/49$/);
  assert.match(sources.get("mckenzie").url, /^https:\/\/www\.bailii\.org\/ew\/cases\/EWHC\/Admin\/2016\/102\.html$/);
  assert.match(sources.get("rvsa").url, /^https:\/\/www\.bailii\.org\/ew\/cases\/EWCA\/Crim\/2008\/2177\.html$/);
  assert.match(sources.get("andrews").url, /^https:\/\/caselaw\.nationalarchives\.gov\.uk\/ewhc\/admin\/2011\/1966/);
  assert.match(sources.get("cop").url, /^https:\/\/assets\.publishing\.service\.gov\.uk\//);
  assert.match(sources.get("hra").url, /^https:\/\/www\.legislation\.gov\.uk\/ukpga\/1998\/42\/schedule\/1$/);
  assert.match(sources.get("lawcom396").url, /^https:\/\/assets\.publishing\.service\.gov\.uk\//);

  assert.ok(p.related.some((r) => r.id === "who-decides-the-defence"));
  assert.ok(p.related.some((r) => r.id === "judge-in-your-own-cause"));
  assert.ok(p.related.some((r) => r.id === "speech-offences"));
  assert.ok(p.related.some((r) => r.id === "who-is-watching-the-watchdogs"));

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<section class="profile-related" id="related">/);
  assert.match(html, /id="satire-clause"/);
  assert.doesNotMatch(html, /class="profile-archived"/);
  assert.doesNotMatch(html, /Review log|Corrections log|utm_source/);
  assert.ok(html.includes('href="/research/who-decides-the-defence/"'));
  assert.ok(html.includes('href="/research/judge-in-your-own-cause/"'));
  assert.ok(html.includes('href="/judicial-system/"') || html.includes('href="https://independenttribunal.org/judicial-system/"'));
  assert.match(html, /Not legal advice/);
  assert.match(html, /unilateral right/);
  assert.match(html, /Knowingly failing/);

  const numbers = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(numbers, p.sources.map((_, i) => i + 1));

  const { tiles } = await json("public/data/tiles.json");
  const tile = tiles.find((t) => t.id === id);
  assert.ok(tile);
  assert.equal(tile.kind, "study");
  assert.notEqual(tile.pinned, true);
  assert.ok(tiles[0].id !== id, "not pinned at the top of the homepage grid");

  for (const path of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt", "public/llms-full.txt"]) {
    const body = await read(path);
    assert.ok(body.includes(`/research/${id}/`), path);
  }

  const cat = await json("data/categories/judicial-system.json");
  assert.ok(cat.chapters.some((ch) => ch.href === `/research/${id}/`));
});

test("RIPA study uses Independent Tribunal, not a bare Tribunal, for this site", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const text = JSON.stringify(p);
  assert.match(text, /The Independent Tribunal’s position/);
  assert.match(text, /attributed to the Independent Tribunal/);
  assert.doesNotMatch(text, /(?<!Independent )(?<!and )Tribunal(?:’s|'s)?(?!s)\b/);
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /id="declaration-text"/);
  assert.match(html, /<h3>The Independent Tribunal’s position<\/h3>/);
});

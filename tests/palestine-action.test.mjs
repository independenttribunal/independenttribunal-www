import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadPalestineAction, normalizeSupplement } from "../scripts/palestine-action.mjs";
import { fileURLToPath } from "node:url";
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const collection = await loadPalestineAction(fileURLToPath(new URL("../data", import.meta.url)));

test("collection retains all input records without inventing verification", () => {
  assert.equal(collection.base.cases.length, 46);
  assert.equal(collection.supplement.new_cases.length, 6);
  assert.equal(Object.keys(collection.supplement.case_enrichments).length, 5);
  assert.equal(collection.supplement.judicial_interference_and_lobbying_matrix.length, 7);
  assert.equal(collection.issues.length, 2);
  assert.deepEqual(collection.issues.map((i) => [i.reported_total, i.subtotal_sum]), [[70, 71], [104, 107]]);
  assert.throws(() => JSON.parse(collection.rawSupplement));
  assert.doesNotMatch(JSON.stringify(collection.supplement), /\[cite:|"verified_/);
  assert.deepEqual(normalizeSupplement('{"age":26[cite: 20]}'), { age: 26 });
  assert.throws(() => normalizeSupplement('{"age":undefined}'));
});

test("source downloads are lossless and derived data carries provenance", async () => {
  assert.equal(await read("public/data/collections/palestine-action/original-cases.json"), collection.original);
  assert.equal(await read("public/data/collections/palestine-action/original-supplement.txt"), collection.rawSupplement);
  const data = JSON.parse(await read("public/data/collections/palestine-action.json"));
  assert.equal(data.verification, "source-accounts-with-targeted-editorial-corrections");
  assert.equal(data.legal_status_checked, "2026-12-27");
  assert.equal(data.schema, "independent-tribunal/palestine-action-collection/2.0");
  assert.equal(data.cases.length, 52);
  assert.equal(data.supplementary_cases, undefined);
  assert.equal(data.case_enrichments, undefined);
  assert.equal(new Set(data.cases.map((c) => c.id)).size, 52);
  assert.deepEqual(new Set(data.cases.map((c) => c.id)), new Set([...collection.base.cases, ...collection.supplement.new_cases].map((c) => c.id)));
  assert.equal(data.cases.filter((c) => c.reported_details).length, 5);
  assert.equal(data.cases.find((c) => c.id === "elbit-lobbying-foi").lobbying_accounts.length, 7);
  for (const record of data.cases) assert.ok(record.provenance.inputs.length);
  const dates = data.cases.map((c) => [...c.action_dates].sort()[0]);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(data.quality_issues.length, 2);
});

test("hub is linked, accessible without JS, and uses explicit source status", async () => {
  const html = await read("public/research/palestine-action/index.html");
  assert.equal((html.match(/data-case data-category=/g) ?? []).length, 52);
  for (const id of ["history", "legal-status", "research", "report", "cases", "institutions", "method"]) assert.ok(html.includes(`id="${id}"`));
  assert.match(html, /This began before 7 October 2023/);
  assert.doesNotMatch(html, /46 base records|6 supplementary records|Base dataset|data-origin=/);
  for (const anchor of html.matchAll(/href="#(case-[^"]+)"/g)) assert.ok(html.includes(`id="${anchor[1]}"`), `Missing record anchor ${anchor[1]}`);
  assert.match(html, /not findings of judicial interference/);
  assert.match(html, /predates those judgments/);
  assert.match(html, /original “verified” labels are not our verification/);
  assert.doesNotMatch(html, /\[cite:/);
  assert.match(html, /<div class="pa-controls" hidden>/);
  for (const link of html.matchAll(/<a href="(https:[^"]*|\/publications\/[^"]*)"([^>]*)>/g)) {
    // Shared shell links follow the site's existing policy, collection sources open separately.
    if (link.index > html.indexOf('<main') && link.index < html.indexOf('</main>')) assert.match(link[2], /target="_blank" rel="noopener noreferrer"/);
  }
  assert.ok((await read("public/research/index.html")).includes('/research/palestine-action/'));
  assert.ok((await read("public/sitemap.xml")).includes('/research/palestine-action/'));
  assert.ok(JSON.parse(await read("public/data/tiles.json")).tiles.some((t) => t.id === "palestine-action"));
});

test("targeted corrections replace overstated claims while retaining archival inputs", async () => {
  const get = (id) => collection.cases.find((c) => c.id === id);
  const watchkeeper = get("mod-watchkeeper-scrapping");
  assert.deepEqual(watchkeeper.action_dates, ["2024-11-20"]);
  assert.match(watchkeeper.action_details.cost, /£1.351 billion/);
  assert.match(watchkeeper.action_details.retirement_timetable, /March 2027/);
  assert.match(watchkeeper.action_details.context, /causal link is not established/);
  assert.match(get("hydrafeed-severance").outcome.company_response, /never supplied/);
  assert.match(get("hydrafeed-severance").outcome.assessment, /disputed/);
  assert.match(get("elbit-bristol-hq-lockdown-2024").action_details.context, /85%.*Israel.*80%.*Israel/);
  assert.equal(get("moog-aircraft-wolverhampton").legal_proceedings.sentencing_enhancement, undefined);
  assert.match(get("moog-aircraft-wolverhampton").legal_proceedings.terrorism_connection, /intention.*not evidence/);
  assert.match(get("banksy-rcj-mural").disposition.removal_rationale, /Grade II, not Grade I/);
  const reviewed = collection.cases.filter((c) => c.editorial_review);
  assert.equal(reviewed.length, 5);
  for (const record of reviewed) {
    assert.match(record.editorial_review.scope, /does not verify every field/);
    assert.ok(record.editorial_review.sources.every((s) => s.url.startsWith("https://")));
  }
  assert.match(collection.rawSupplement, /Terrorism connection attached/);
  const html = await read("public/research/palestine-action/index.html");
  for (const removed of ["Terrorism connection attached", "cancelling a contract valued at over", "supplies 85% of drone and land-based equipment", "complete termination of all business ties"]) assert.ok(!html.includes(removed));
});

test("reader-feedback checks correct AI citation and chronology without certifying all records", async () => {
  assert.equal(collection.corrections.legal_checks.length, 3);
  const html = await read("public/research/palestine-action/index.html");
  assert.match(html, /\[2026\] EWCA Civ 721, not 1721/);
  assert.match(html, /12 June 2026/);
  assert.match(html, /did not begin with Palestine Action’s July 2025 proscription/);
  assert.match(html, /targeted checks do not certify every imported claim/);
  const data = JSON.parse(await read("public/data/collections/palestine-action.json"));
  assert.deepEqual(data.corrections.legal_checks, collection.corrections.legal_checks);
});

test("the opening note is labelled opinion, keeps its caveats and points to the two films", async () => {
  const html = await read("public/research/palestine-action/index.html");
  const note = html.slice(html.indexOf('id="does-it-blip"'), html.indexOf('class="pa-jump"'));
  assert.match(note, /Opinion · Independent Tribunal/);
  assert.match(note, /What cuts against us/);
  assert.match(note, /not support for a proscribed organisation/);
  assert.match(note, /116 123/);
  // Deaths in protest: no names, no method, no link to a list (Samaritans media guidelines).
  assert.doesNotMatch(note, /immolat|Bushnell|set (?:him|her|them)sel|fire/i);
  const films = html.slice(html.indexOf('id="films"'), html.indexOf('class="pa-questions"'));
  assert.match(films, /likely to constitute an offence/);
  assert.match(films, /did not tell the Quad to cancel/);
  assert.match(html, /Supreme Court heard a further appeal on 4 and 5 November 2026/);
});

test("the page opens with an index of headers, and every header leads somewhere", async () => {
  const html = await read("public/research/palestine-action/index.html");
  const index = html.slice(html.indexOf('class="pa-index"'), html.indexOf('id="does-it-blip"'));
  const links = [...index.matchAll(/<a[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, 16);
  for (const link of links) {
    const [path, id] = link.split("#");
    const target = path ? await read(`public${path}index.html`) : html;
    if (id) assert.ok(target.includes(`id="${id}"`), link);
  }
  // One factory sale is not the headline: it comes after the index, the law, the history and the people.
  for (const id of ["legal-status", "history", "films", "research"]) assert.ok(html.indexOf(`id="${id}"`) < html.indexOf('id="shenstone-sale"'), id);
});

test("the page opens with the Banksy mural and an attributed framing statement", async () => {
  const html = await read("public/research/palestine-action/index.html");
  const hero = html.indexOf('id="banksy-mural"');
  assert.ok(hero > 0, "hero present");
  // The mural comes before the legal notice, the title and the index.
  for (const later of ['class="pa-law"', "<h1>Palestine Action</h1>", 'class="pa-index"']) assert.ok(hero < html.indexOf(later), later);
  const section = html.slice(hero, html.indexOf('class="pa-law"'));
  assert.match(section, /src="\/images\/banksy-rcj-mural-2025\.webp"/);
  assert.match(section, /September 2025/);
  assert.match(section, /Carey Street/);
  assert.match(section, /bbc\.com\/news\/articles\/cgrq0r0y878o/);
  assert.match(section, /bbc\.com\/news\/articles\/cm2z30p033ro/);
  assert.match(section, /Statement by Mars Robertson and the Independent Tribunal/);
  assert.match(section, /<h3>The oracle problem<\/h3>/);
  assert.match(section, /<h3>The “who is a terrorist\?” problem<\/h3>/);
  assert.match(section, /In Mars Robertson’s view, it is the biggest case of the century/);
  for (const href of ["/research/bbc-is-complicit/", "/research/palestine-action-stitch-up/", "https://github.com/PlanetaryCouncil/ministry-of-memes-and-better-propaganda", "https://planetarycouncil.org", "https://planetarycouncil.org/publications/claude-constitution-reflections.pdf", "https://www.anthropic.com/constitution"]) assert.ok(section.includes(`href="${href}"`), href);
  assert.match(section, /not support for Palestine Action or any other proscribed organisation/);
  // No bare "Tribunal": every mention is "Independent Tribunal".
  assert.doesNotMatch(section.replaceAll("Independent Tribunal", ""), /\bTribunal\b/);
  const { stat } = await import("node:fs/promises");
  assert.ok((await stat(new URL("../public/images/banksy-rcj-mural-2025.webp", import.meta.url))).size < 400_000);
  assert.match(html, /does not support the organisation and does not ask anyone to/);
  assert.match(html, /This page draws only on publicly available sources and media reporting\./);
});

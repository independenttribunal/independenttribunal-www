import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";

function houseStyle(p) {
  const all = JSON.stringify(p);
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, DISCLAIMER);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);
  assert.doesNotMatch(all, /Independent Tribunal view|Independent Tribunal position|Mars Robertson|editorial-standards/i);
  assert.doesNotMatch(all, /legend/i);
}

test("DARVO page: validates, defines the term from Freyd 1997, and links the examples", async () => {
  const p = JSON.parse(await read("data/profiles/darvo.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "darvo");
  assert.equal(p.category, "legal-study");
  houseStyle(p);
  assert.doesNotMatch(JSON.stringify(p), /placeholder/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("definition"), /Deny, Attack, and Reverse Victim and Offender/);
  assert.match(text("definition"), /Jennifer Freyd/);
  assert.match(text("definition"), /1997/);
  assert.match(text("freyd-caveat"), /denial is not evidence of guilt/);
  assert.ok(p.sources.some((s) => s.id === "freyd-1997" && /Feminism & Psychology/.test(s.publisher)));

  // The examples live on War Crimes Safari; this page makes no finding of its own.
  const links = entries.get("examples-link").paragraphs.flatMap((x) => x.links ?? []).map((l) => l.url);
  assert.ok(links.includes("https://warcrimes.planetarycouncil.org/darvo-deny-attack-reverse-victim-offender-examples/"));
  assert.ok(links.includes("https://paragraph.com/@planetary-council/open-letter-addressed-to-sovereign-ai"));
  assert.match(text("examples-link"), /makes no such finding/);
  assert.equal(p.artworks.length, 1);
  assert.match(p.artworks[0].caption, /^Satire:/);
});

test("DARVO page is built, listed in the research library, and not listed under people", async () => {
  const html = await read("public/research/darvo/index.html");
  assert.match(html, /<h1>DARVO: Deny, Attack, Reverse Victim and Offender<\/h1>/);
  assert.ok(html.includes("darvo-moral-inversion-satire.webp"));
  assert.ok(html.includes("https://warcrimes.planetarycouncil.org/darvo-deny-attack-reverse-victim-offender-examples/"));
  assert.match(html, /og:image" content="https:\/\/independenttribunal\.org\/images\/darvo-moral-inversion-preview\.jpg"/);
  const research = await read("public/research/index.html");
  assert.ok(research.includes('href="/research/darvo/"'));
  const people = await read("public/people/index.html");
  assert.ok(!people.includes('href="/research/darvo/"'));
  const { tiles } = JSON.parse(await read("public/data/tiles.json"));
  assert.ok(!tiles.find((t) => t.id === "darvo").pinned);
});

test("Owen Jones placeholder: validates, stays neutral, and reports the Berg libel claim with both sides", async () => {
  const p = JSON.parse(await read("data/profiles/owen-jones.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "owen-jones");
  assert.equal(p.category, undefined);
  houseStyle(p);
  assert.match(p.summary, /^Placeholder profile\./);
  assert.match(p.summary, /full Independent Tribunal profile is in progress/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("who"), /Guardian columnist/);
  assert.match(text("article"), /19 December 2024/);
  assert.match(text("claim"), /November 2025/);
  assert.match(text("claim"), /Berg denies the claims in the article/);
  assert.match(text("ruling"), /12 March 2026/);
  assert.match(text("ruling"), /statement of opinion/);
  assert.match(text("ruling"), /not a trial of the claim/);
  assert.match(text("responses"), /interim finding rather than a final determination/);
  assert.match(text("appeal"), /CA-2026-000858/);
  assert.ok(!p.sections.some((s) => s.id === "satirical-commentary" || s.id === "view"));
});

test("Owen Jones placeholder is built and listed under people", async () => {
  const html = await read("public/research/owen-jones/index.html");
  assert.match(html, /<h1>Owen Jones<\/h1>/);
  assert.match(html, /This page draws only on publicly available sources and media reporting\./);
  const people = await read("public/people/index.html");
  assert.ok(people.includes('href="/research/owen-jones/"'));
  const { tiles } = JSON.parse(await read("public/data/tiles.json"));
  assert.ok(!tiles.find((t) => t.id === "owen-jones").pinned);
});

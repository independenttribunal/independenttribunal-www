import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Umer Khalid profile: validates, keeps house style, attributes claims and includes the MoJ response", async () => {
  const p = JSON.parse(await read("data/profiles/umer-khalid.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "umer-khalid");
  assert.equal(p.pinned, undefined);
  assert.equal(p.category, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);
  assert.doesNotMatch(all, /Independent Tribunal view|Independent Tribunal position|Mars Robertson|editorial-standards/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  // Both sides: his account and the Ministry of Justice reply.
  assert.match(text("guardian-account"), /crawling on my hand/);
  assert.match(text("family-response"), /The Prison Service caters to all disabilities/);
  // The bail ruling is reported as a ruling known from media, not inspected.
  assert.ok(entries.get("bail-ruling").paragraphs.every((x) => x.evidence === "reported_judicial"));
  assert.match(text("bail-ruling"), /21 April 2026/);
  // He denies the charges; the page says so and gives the trial date.
  assert.match(text("charges"), /denied charges/);
  assert.match(text("charges"), /18 January 2027/);
  // The two accounts of the shower gap are flagged, not merged.
  assert.match(text("mee-account"), /26 days/);
  assert.match(text("mee-account"), /20 weeks/);
  // Palestine Action is described without support for it.
  assert.match(text("charges"), /does not express any view in support/);

  // Satire sits in its own labelled section, after the sources, with a disclaimer and no sourced claims.
  const satire = p.sections.find((s) => s.id === "satirical-commentary");
  assert.equal(satire.title, "Satirical commentary");
  assert.equal(satire.after_sources, true);
  assert.match(satire.intro, /^Satire\./);
  assert.match(satire.intro, /dark satire/);
  assert.match(satire.intro, /not a finding about this case/);
  assert.ok(satire.entries.every((e) => e.kind === "Satirical commentary"));
  assert.match(satire.entries[0].paragraphs.map((x) => x.text).join(" "), /cannot stand trial/);
  assert.match(satire.entries[0].paragraphs[1].text, /not a legal argument/);
  // The satire phrase does not leak into the sourced sections or the summary.
  const sourced = JSON.stringify([p.summary, p.subtitle, p.sections.filter((s) => s.id !== "satirical-commentary")]);
  assert.doesNotMatch(sourced, /cannot stand trial/i);
});

test("Umer Khalid profile is built, listed under people, and its satire sits after the sources", async () => {
  const html = await read("public/research/umer-khalid/index.html");
  assert.match(html, /<h1>Umer Khalid<\/h1>/);
  assert.ok(html.indexOf('id="satirical-commentary"') > html.indexOf('id="sources"'));
  const people = await read("public/people/index.html");
  assert.ok(people.includes('href="/research/umer-khalid/"'));
  const { tiles } = JSON.parse(await read("public/data/tiles.json"));
  assert.ok(!tiles.find((t) => t.id === "umer-khalid").pinned);
});

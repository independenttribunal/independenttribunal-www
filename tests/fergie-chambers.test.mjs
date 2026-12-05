import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Fergie Chambers profile separates charges from allegations, attributes both sides, and is not pinned", async () => {
  const p = JSON.parse(await read("data/profiles/fergie-chambers.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "fergie-chambers");
  assert.equal(p.category, undefined);
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.match(p.subtitle, /Extradition proceedings ongoing/);
  assert.equal(p.highlights[0].value, "Extradition proceedings ongoing");
  assert.match(p.summary, /does not require endorsing their political beliefs/);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /utm_source/);
  assert.doesNotMatch(all, /Last reviewed|open to corrections/);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /bed-wetting|bedwetting|medication|institution/i);

  for (const id of ["overview", "biography", "documentary", "extradition-proceedings", "procedural-concerns", "timeline", "statement"]) {
    assert.ok(p.sections.some((s) => s.id === id), id);
  }
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("charges"), /money laundering, rioting and conspiracy to riot/);
  assert.match(text("charges"), /no terrorism charge has been reported/);
  assert.match(text("government-step"), /not a judicial decision to extradite/);
  assert.match(text("translation"), /substantial \[and\] inadvertent/);
  assert.match(text("translation"), /alleges bad faith/);
  assert.match(text("bail-history"), /surrender his passport/);
  assert.match(text("his-position"), /Garzón/);
  assert.match(text("his-position"), /Martínez/);
  assert.match(text("us-position"), /declined to comment/);
  assert.match(text("statement-text"), /presumption of innocence is not conditional on political agreement/);
  assert.match(text("issues"), /questions for investigation, not findings/);
  assert.ok(entries.get("limits"));

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("guardian-2026-11-18").url, "https://www.theguardian.com/us-news/2026/nov/18/fergie-chambers-extradition-request-translation");
  assert.equal(sources.get("sundance-2026").url, "https://fest26-wp.festival.sundance.org/blogs/2026-sundance-film-festival-all-about-the-money/");
});

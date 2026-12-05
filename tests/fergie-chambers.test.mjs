import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Fergie Chambers profile separates charges from allegations, attributes both sides, states its position, and is not pinned", async () => {
  const p = JSON.parse(await read("data/profiles/fergie-chambers.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "fergie-chambers");
  assert.equal(p.category, undefined);
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.match(p.subtitle, /Extradition proceedings ongoing/);
  assert.equal(p.highlights[0].value, "Extradition proceedings ongoing");
  assert.match(p.summary, /Independent Tribunal supports him and believes he is innocent/);
  assert.match(p.status_note, /Status as of 5 December 2026/);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /utm_source/);
  assert.doesNotMatch(all, /Last reviewed|open to corrections/);
  assert.doesNotMatch(all, /\b[Tt]he Tribunal\b/);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, "").replace(/Tribunal Constitucional|tribunalconstitucional|del Tribunal|El Tribunal|resolución firme del Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);
  assert.doesNotMatch(all, /bed-wetting|bedwetting|medication|mental institution/i);

  for (const id of ["overview", "position", "biography", "documentary", "extradition-proceedings", "legal-framework", "translation-forensics", "procedural-concerns", "precedent", "detention", "institutions", "evidence-register", "timeline", "statement"]) {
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

  // Round 2: position, legal framework and evidence
  assert.equal(p.sections[1].id, "position");
  assert.equal(p.sections[1].title, "The Independent Tribunal’s position");
  assert.match(text("position-text"), /believes he is innocent/);
  assert.match(text("position-text"), /refuse the extradition/);
  assert.match(text("position-text"), /This is a position, not a finding/);
  assert.equal(p.sections.find((s) => s.id === "biography").collapsed, true);
  assert.match(text("lep"), /podrá denegarse/);
  assert.match(text("lep"), /may refuse/);
  assert.doesNotMatch(all, /which would (make it unlawful|bar extradition) under Spanish law/);
  assert.match(text("asylum"), /suspenderá, hasta la decisión definitiva, la ejecución del fallo/);
  assert.match(text("asylum"), /not the court proceedings themselves/);
  assert.match(text("treaty"), /manifestly ill-founded/);
  assert.match(text("treaty"), /incendiary/);
  assert.match(text("charges"), /complaint or indictment/);
  assert.match(text("stc-32-2003-case"), /did not itself refuse extradition/);
  assert.match(text("stc-32-2003-comparison"), /did not deny extradition/);
  assert.match(text("interpol"), /not an international arrest warrant/);
  assert.match(text("detention-record"), /133 days/);
  assert.match(text("detention-questions"), /not findings that the detention was unlawful/);
  assert.match(text("hearing-account"), /court observation and commentary/);
  assert.match(text("evidential-integrity"), /complies with its own declared legal standards/);
  assert.match(text("october-7-statements"), /No faction of the Palestinian resistance/);
  const reg = entries.get("evidence-register-table").table;
  assert.equal(reg.rows.length, 16);
  for (const row of reg.rows) assert.match(row[1], /^(Obtained|Public|Reported|Not obtained)/);
  assert.ok(!reg.rows.some((row) => /^Obtained/.test(row[1])), "Independent Tribunal holds none of the case documents");
  const pairs = entries.get("translation-table").table;
  assert.equal(pairs.rows.length, 4);
  assert.equal(pairs.rows.filter((r) => /^Accepted/.test(r[3])).length, 3);
  assert.match(text("translation"), /345-page report/);

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("guardian-2026-11-18").url, "https://www.theguardian.com/us-news/2026/nov/18/fergie-chambers-extradition-request-translation");
  assert.equal(sources.get("sundance-2026").url, "https://fest26-wp.festival.sundance.org/blogs/2026-sundance-film-festival-all-about-the-money/");
});

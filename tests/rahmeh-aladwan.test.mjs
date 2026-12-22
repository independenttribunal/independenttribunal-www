import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");

const slug = "rahmeh-aladwan";

test("Dr Rahmeh Aladwan page validates and records all five arrests, six charges, MPTS hearings and limits", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  validateProfile(p, (message) => assert.fail(message));
  const e = entriesOf(p);
  const sources = new Map(p.sources.map((s) => [s.id, s]));

  // Exact disclaimer and source hygiene.
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.ok(sources.size >= 15);
  for (const s of p.sources) {
    assert.ok(s.publisher && s.type && s.checked, s.id);
    assert.match(s.url, /^https:\/\//, s.id);
  }

  // Five arrests corroborated in table and entries.
  const arrestsTable = e.get("arrests-table").table;
  assert.equal(arrestsTable.rows.length, 5);
  const arrestsJson = JSON.stringify(arrestsTable);
  for (const d of ["21 October 2025", "4 December 2025", "22 December 2025", "15 January 2026", "26 March 2026"]) {
    assert.ok(arrestsJson.includes(d), d);
  }
  assert.equal(e.get("arrest-2-and-3-december-2025").tweet.url, "https://x.com/doctor_rahmeh/status/2135420835129184263");

  // Six charges, statutory reporting discrepancy, and court dates.
  const chargesText = textOf(e.get("the-six-charges"));
  assert.match(chargesText, /section 12\(1\)/);
  assert.match(chargesText, /section 12\(1A\)/);
  assert.match(chargesText, /Public Order Act 1986/);
  assert.match(chargesText, /21 July 2025/);
  assert.match(chargesText, /19 November 2025/);
  assert.match(chargesText, /not findings of guilt|pleaded not guilty/i);

  const courtsText = textOf(e.get("court-appearances"));
  for (const item of ["27 March 2026", "Westminster Magistrates", "24 April 2026", "Mrs Justice Cheema-Grubb", "28 August 2026", "15 March 2027", "Bristol Crown Court"]) {
    assert.ok(courtsText.includes(item), item);
  }

  // GMC / MPTS hearings and self-reported 2026 reviews.
  assert.match(textOf(e.get("first-iot-september-2025")), /25 September 2025/);
  assert.match(textOf(e.get("first-iot-september-2025")), /no interim order/i);
  assert.match(textOf(e.get("second-iot-november-2025")), /26 November 2025/);
  assert.match(textOf(e.get("second-iot-november-2025")), /15-month interim suspension/);
  assert.equal(e.get("six-monthly-reviews-2026").tweet.url, "https://x.com/doctor_rahmeh/status/2117276250439913857");
  assert.match(textOf(e.get("six-monthly-reviews-2026")), /HTTP 403/);

  // Distinction from separate doctors.
  const distText = textOf(e.get("separate-cases"));
  assert.match(distText, /Dr Rehiana Ali/);
  assert.match(distText, /Dr Ellen Kriesels/);

  // Limits, and no opinion, correction or satire sections.
  assert.match(textOf(e.get("limits-note")), /was seen|not seen/i);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /Independent Tribunal view/i);

  // Built HTML checks: exact disclaimer and no bare "Tribunal".
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(
    html.replace(/Independent Tribunal|Medical Practitioners Tribunal Service|Interim Orders Tribunal|GMC Tribunal/g, ""),
    /\bTribunal\b/
  );

  // Chapter placement right after Amira Abdelhamid, cross-linked, and not on the homepage.
  const chapters = (await json("data/categories/speech-offences.json")).chapters.map((ch) => ch.href);
  assert.equal(chapters.indexOf(`/research/${slug}/`), chapters.indexOf("/research/amira-abdelhamid/") + 1);
  assert.ok((await read("public/speech-offences/index.html")).includes(`/research/${slug}/`));
  for (const related of ["speech-offences", "amira-abdelhamid", "tony-greenstein", "stephen-gray", "marieha-hussain-coconut-placard", "acquittal-legal-certainty-paradox"]) {
    assert.ok((await read(`public/research/${related}/index.html`)).includes(`/research/${slug}/`), related);
  }
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

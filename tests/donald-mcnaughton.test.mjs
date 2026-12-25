import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");

const slug = "donald-mcnaughton";

test("PC Donald McNaughton: sourced MDP misconduct decision, split findings and 5-year warning", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  validateProfile(p, (message) => assert.fail(message));
  const e = entriesOf(p);

  // Exact disclaimer and primary GOV.UK Chair's Decision source.
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const srcById = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(
    srcById.get("mdp-chair-decision-2026")?.url,
    "https://assets.publishing.service.gov.uk/media/6b2a9993ced9b24e634cd3b1/PC_McNaughton_MDP_Chair_s_Finding_and_Outcome_.pdf",
  );
  assert.equal(
    srcById.get("govuk-mdp-hearings")?.url,
    "https://www.gov.uk/guidance/ministry-of-defence-police-misconduct-hearings",
  );

  // Panel & venue details.
  const panelText = textOf(e.get("panel-and-jurisdiction"));
  assert.match(panelText, /2121 Donald McNaughton/);
  assert.match(panelText, /RAF Wyton/);
  assert.match(panelText, /23 and 24 November 2026/);
  assert.match(panelText, /Sarah Johnson/);

  // Allegation 1: 3 posts, gross misconduct, Equality Act 2010 ss. 13 & 26, no animus.
  const a1 = e.get("allegation-1-transgender");
  assert.equal(a1.table.rows.length, 3);
  assert.ok(JSON.stringify(a1.table).includes("cutting the balls off"));
  const a1Text = textOf(a1);
  assert.match(a1Text, /gross misconduct/i);
  assert.match(a1Text, /did not show “animus”/);
  assert.match(a1Text, /sections 13 and 26 of the Equality Act 2010/);

  // Allegation 2: 9 posts, misconduct, Christmas meme included.
  const a2 = e.get("allegation-2-labour");
  assert.equal(a2.table.rows.length, 9);
  assert.ok(JSON.stringify(a2.table).includes("Before Labour bans it I’d like to wish everyone a Merry Christmas"));
  const a2Text = textOf(a2);
  assert.match(a2Text, /disrespectful and uncourteous towards Labour supporters/);
  assert.match(a2Text, /overtly politically partisan/);
  assert.match(a2Text, /misconduct rather than gross misconduct/);

  // Allegation 3: xenophobia rejected on Equality and Diversity, misconduct under Authority, Respect and Courtesy.
  const a3Text = textOf(e.get("allegation-3-robin-hood"));
  assert.match(a3Text, /Robin twatt steals from the Brits to give migrants more!/);
  assert.match(a3Text, /rejected the Equality and Diversity breach/);
  assert.match(a3Text, /attack on the Government’s financial policy/);

  // Outcome: defence submissions, 5-year final written warning, non-binding training recommendation, appeal right.
  const subText = textOf(e.get("submissions-and-mitigation"));
  assert.match(subText, /open admissions/);
  assert.match(subText, /out of character/);
  const sanc = e.get("seriousness-and-sanction");
  assert.equal(sanc.table.rows.length, 6);
  const sancAll = JSON.stringify(sanc);
  assert.match(sancAll, /five years/i);
  assert.match(sancAll, /passed vetting/i);
  assert.match(sancAll, /Equality and Diversity training/);
  assert.match(sancAll, /right of appeal/);

  // Comparison table and limits, and no opinion / Independent Tribunal view section.
  assert.ok(e.get("case-comparison").table.rows.length >= 6);
  const limitsText = textOf(e.get("limits-note"));
  assert.match(limitsText, /not seen/i);
  assert.match(limitsText, /No criminal investigation, arrest, or prosecution/);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /Independent Tribunal view/i);

  // Built HTML checks: exact disclaimer and no bare "Tribunal".
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(
    html.replace(
      /Independent Tribunal|Ministry of Defence Police \(Conduct, Performance and Appeals Tribunals\) Regulations 2020|Ministry of Defence Police Appeals Tribunals? Regulations?|Police Appeals Tribunals?|Medical Practitioners Tribunal Service|Interim Orders Tribunals?/g,
      "",
    ),
    /\bTribunal\b/,
  );

  // Chapter placement right after Dr Eastland Staveley, cross-linked, and not on the homepage.
  const chapters = (await json("data/categories/speech-offences.json")).chapters.map((ch) => ch.href);
  assert.equal(chapters.indexOf(`/research/${slug}/`), chapters.indexOf("/research/eastland-staveley/") + 1);
  assert.ok((await read("public/speech-offences/index.html")).includes(`/research/${slug}/`));
  for (const related of ["eastland-staveley", "stephen-gray", "rahmeh-aladwan"]) {
    assert.ok((await read(`public/research/${related}/index.html`)).includes(`/research/${slug}/`), related);
  }
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

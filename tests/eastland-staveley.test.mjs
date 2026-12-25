import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");

const slug = "eastland-staveley";

test("Dr Eastland Staveley page validates and records GMC suspension, screenshots, context, comparison and limits", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  validateProfile(p, (message) => assert.fail(message));
  const e = entriesOf(p);
  const sources = new Map(p.sources.map((s) => [s.id, s]));

  // Exact disclaimer and source hygiene.
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.ok(sources.size >= 14);
  for (const s of p.sources) {
    assert.ok(s.publisher && s.type && s.checked, s.id);
    assert.match(s.url, /^https:\/\//, s.id);
  }

  // Exact screenshot quote and caveat that original Facebook post was not seen.
  const shotText = textOf(e.get("the-screenshots"));
  assert.ok(shotText.includes("not enough but I’m sure they can add 2 more"));
  assert.match(shotText, /circulated screenshot|neither original facebook thread was archived/i);

  // Secondary "joke" attribution and no evidence of IDF service.
  const jokeText = textOf(e.get("joke-claim-and-idf"));
  assert.match(jokeText, /MPACUK/);
  assert.match(jokeText, /WordsOfJustice/);
  assert.match(jokeText, /no direct public statement/i);
  assert.match(jokeText, /no primary or reputable media evidence.*IDF/i);

  // Contextual link to warcrimes.planetarycouncil.org/children-sniped/
  const ctxEntry = e.get("children-sniped-context");
  assert.ok(
    ctxEntry.paragraphs.some((para) =>
      (para.links ?? []).some((l) => l.url === "https://warcrimes.planetarycouncil.org/children-sniped/")
    )
  );
  assert.match(textOf(ctxEntry), /no evidence that Dr Staveley served in the IDF/i);

  // GMC register & MPTS suspension + Medical Act 1983 s. 41A + Good medical practice.
  const gmcText = textOf(e.get("gmc-mpts-suspension"));
  assert.match(gmcText, /7074971/);
  assert.match(gmcText, /14 Dec(?:ember)? 2026/);
  assert.match(gmcText, /9 months/);
  assert.match(gmcText, /not a finding of fact or a finding of misconduct/i);

  const statText = textOf(e.get("statutory-framework"));
  assert.match(statText, /section 41A/);
  assert.match(statText, /Medical Act 1983/);
  assert.match(statText, /Good medical practice/);

  // Embedded Dr Rahmeh Aladwan tweet & side-by-side comparison table.
  assert.equal(e.get("aladwan-tweet").tweet.url, "https://x.com/doctor_rahmeh/status/2136089020278943953");
  const compTable = e.get("comparison-table").table;
  assert.ok(compTable.rows.length >= 7);
  assert.ok(JSON.stringify(compTable).includes("Dr Rahmeh Aladwan"));
  assert.ok(JSON.stringify(compTable).includes("Dr Eastland Christopher Staveley"));

  // Limits, and no opinion / Independent Tribunal view section.
  const limitsText = textOf(e.get("limits-note"));
  assert.match(limitsText, /HTTP 403/);
  assert.match(limitsText, /not seen/i);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /Independent Tribunal view/i);

  // Built HTML checks: exact disclaimer and no bare "Tribunal".
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(
    html.replace(/Independent Tribunal|Medical Practitioners Tribunal Service|Interim Orders Tribunals?|Medical Practitioners Tribunal|GMC Tribunal/g, ""),
    /\bTribunal\b/
  );

  // Chapter placement right after Dr Rahmeh Aladwan, cross-linked, and not on the homepage.
  const chapters = (await json("data/categories/speech-offences.json")).chapters.map((ch) => ch.href);
  assert.equal(chapters.indexOf(`/research/${slug}/`), chapters.indexOf("/research/rahmeh-aladwan/") + 1);
  assert.ok((await read("public/speech-offences/index.html")).includes(`/research/${slug}/`));
  for (const related of ["rahmeh-aladwan", "speech-offences", "amira-abdelhamid", "tony-greenstein"]) {
    assert.ok((await read(`public/research/${related}/index.html`)).includes(`/research/${slug}/`), related);
  }
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

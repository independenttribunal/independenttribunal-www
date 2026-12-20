import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "tony-greenstein";

test("the Tony Greenstein page records the section 12(1) acquittal from the judgment and the reports, and stays sources-only", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("ewca-48").url, "https://caselaw.nationalarchives.gov.uk/ewca/crim/2026/48");
  assert.equal(sources.get("jc-verdict").url, "https://www.thejc.com/news/uk/tony-greenstein-cleared-inviting-support-hamas-bfbjrlik");
  assert.equal(sources.get("bbc-verdict").url, "https://www.bbc.co.uk/news/articles/cwym4gg7vr1o");
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);
  // The posts as quoted by the Court of Appeal, and the charge under section 12(1).
  assert.equal(quotes("posts-quoted").length, 3);
  assert.ok(quotes("posts-quoted").every((q) => q.includes("Full support for the Gaza Ghetto Uprising")));
  assert.match(textOf(e.get("charge")), /contrary to Section 12\(1\) of the Terrorism Act 2000/);
  assert.match(textOf(e.get("statute")), /section 12\(1A\)/);
  // Prosecution and defence positions, the pre-trial rulings and the verdict.
  assert.match(textOf(e.get("prosecution-opening")), /can only have meant support for Hamas/);
  assert.match(textOf(e.get("defence-evidence")), /as an organisation I do not support it/);
  assert.match(textOf(e.get("appeal-decision")), /refused leave to appeal on all three grounds/);
  assert.match(textOf(e.get("verdict-report")), /not guilty after two hours and 11 minutes/);
  assert.match(textOf(e.get("verdict-report")), /unanimous/);
  // The Press Association comparison is stated without claiming the BBC credited PA.
  assert.match(textOf(e.get("pa-syndication")), /does not credit Press Association/);
  // Limits, and no opinion, praise, correction or history sections.
  assert.match(textOf(e.get("limits-note")), /transcript of the evidence/);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /deserves (special )?credit|Independent Tribunal view/i);
  const html = await read("public/research/" + slug + "/index.html");
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  // Listed as a chapter of Speech offences, cross-linked, and not on the homepage.
  assert.ok((await read("public/speech-offences/index.html")).includes("/research/" + slug + "/"));
  for (const related of ["speech-offences", "acquittal-legal-certainty-paradox", "marieha-hussain-coconut-placard", "grossly-offensive", "hypothetical-offended-person"]) assert.ok((await read("public/research/" + related + "/index.html")).includes("/research/" + slug + "/"), related);
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

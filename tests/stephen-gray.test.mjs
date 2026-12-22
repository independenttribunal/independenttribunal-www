import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "stephen-gray";

test("the Stephen Gray page records the section 127 conviction and the dismissed appeal from the reports, and stays sources-only", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("yahoo-ruling").url, "https://uk.news.yahoo.com/ex-policeman-darlington-loses-appeal-132900725.html");
  assert.equal(sources.get("fsu-x").url, "https://x.com/SpeechUnion/status/2134995048102007281");
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);
  // The repost and the statute.
  assert.ok(quotes("post-text").some((q) => q.includes("Fun facts about Bacon! People who eat bacon have a lower chance of marrying a nine-year-old!")));
  assert.match(textOf(e.get("statute")), /Section 127\(1\)\(a\) of the Communications Act 2003/);
  assert.match(textOf(e.get("statute")), /conviction for malicious communication/);
  assert.match(textOf(e.get("statute")), /No report read for this page says he was charged under the Malicious Communications Act 1988/);
  // Conviction, hearing and ruling.
  assert.match(textOf(e.get("conviction")), /30 April/);
  assert.match(textOf(e.get("conviction")), /District Judge Steven Hood/);
  assert.match(textOf(e.get("hearing-date")), /John Beggs KC/);
  assert.match(textOf(e.get("hearing-date")), /Shada Mellor/);
  assert.ok(quotes("article-10").includes("“It is not in any meaningful sense legitimate political comment, nor is it intended to be.”"));
  assert.match(textOf(e.get("peripheral")), /peripheral matters/);
  assert.ok(quotes("mens-rea").some((q) => q.includes("all fair-minded members of a multiracial, multicultural society")));
  assert.match(textOf(e.get("outcome")), /£2,000/);
  assert.match(textOf(e.get("outcome")), /High Court/);
  assert.doesNotMatch(JSON.stringify(p), /case stated to the High Court/);
  assert.match(textOf(e.get("fsu-quotation")), /promote division and racial hatred/);
  // Limits, and no opinion, praise, correction or history sections.
  assert.match(textOf(e.get("limits-note")), /transcript/);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /hilarious|GRUBA|Independent Tribunal view|cannot say that about the bacon/i);
  const html = await read("public/research/" + slug + "/index.html");
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  // Listed as a chapter of Speech offences right after Tony Greenstein, cross-linked, and not on the homepage.
  const chapters = (await json("data/categories/speech-offences.json")).chapters.map((ch) => ch.href);
  assert.equal(chapters.indexOf("/research/" + slug + "/"), chapters.indexOf("/research/tony-greenstein/") + 1);
  assert.ok((await read("public/speech-offences/index.html")).includes("/research/" + slug + "/"));
  for (const related of ["speech-offences", "grossly-offensive", "hypothetical-offended-person", "marieha-hussain-coconut-placard", "tony-greenstein"]) assert.ok((await read("public/research/" + related + "/index.html")).includes("/research/" + slug + "/"), related);
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "amira-abdelhamid";

test("the Amira Abdelhamid page quotes her posts from the IPSO ruling in single blocks and stays sources-only", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("ipso").url, "https://www.ipso.co.uk/rulings/21943-23/");
  assert.equal(sources.get("mee-2026").url, "https://www.middleeasteye.net/news/uk-academic-wins-compensation-after-university-refers-her-prevent-social-media-posts-october-7");
  assert.equal(sources.get("newarab").url, "https://www.newarab.com/news/uk-academic-abdelhamid-cost-speaking-out-palestine");
  assert.equal(sources.get("mee-x").url, "https://x.com/MiddleEastEye/status/2135111033777782986");
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);
  // Each post is one blockquote, not split line by line.
  assert.equal(quotes("post-7-october").length, 1);
  assert.ok(quotes("post-7-october")[0].includes("You call it terrorism. We call it legitimate struggle against siege, occupation, settler colonialism, slow violence and genocide… the blood of Palestinians in the past and the future is also on your hands and those like you who legitimise the racist (and antisemitic) state of Israel."));
  assert.equal(quotes("post-10-october").length, 2);
  assert.ok(quotes("post-10-october").every((q) => q.includes("I support the Palestinian resistance in ALL its forms")));
  assert.ok(quotes("her-reply-to-jc")[0].includes("Any statement or imputation published by you and/or the Jewish Chronicle that I endorse terrorism would be false and seriously defamatory."));
  for (const id of ["post-7-october", "post-10-october", "other-posts", "her-reply-to-jc"]) for (const q of quotes(id)) assert.ok(!q.includes("\n"), id);
  // The quoted posts, as reproduced in IPSO ruling 21943-23, open the page, before the timeline.
  assert.equal(p.sections[0].id, "the-posts");
  assert.deepEqual(p.sections[0].entries.map((x) => x.id).slice(0, 2), ["post-7-october", "post-10-october"]);
  for (const e of p.sections[0].entries) for (const x of e.paragraphs) assert.ok(x.sources.length && x.sources.every((s) => s.id === "ipso" || s.id === "mee-2024" || s.id === "newarab"), e.id);
  const html0 = await read("public/research/" + slug + "/index.html");
  assert.ok(html0.indexOf('id="the-posts"') > 0 && html0.indexOf('id="the-posts"') < html0.indexOf('id="timeline"'));
});

test("the Amira Abdelhamid page records the arrest, the dropped case, the IPSO findings and the settlement as the sources give them", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  const e = entriesOf(p);
  // Arrest grounds are not invented.
  assert.match(textOf(e.get("suspected-offence")), /None of the sources read for this page names the offence/);
  assert.match(textOf(e.get("suspected-offence")), /Counter Terrorism Policing South East declined to comment/);
  assert.match(textOf(e.get("raid")), /powder eyeliner/);
  assert.match(textOf(e.get("custody-bail")), /12 hours in police custody/);
  assert.match(textOf(e.get("custody-bail")), /approximately seven months/);
  // CPS.
  assert.match(textOf(e.get("dropped")), /dropped a case against an academic/);
  assert.match(textOf(e.get("dropped")), /ALL CHARGES AGAINST AMIRA ABDELHAMID/);
  assert.match(textOf(e.get("dropped")), /No CPS statement, decision letter or statement of reasons was found/);
  // University.
  assert.match(textOf(e.get("jc-article")), /We have notified the appropriate authorities about this specific incident/);
  assert.match(textOf(e.get("suspension-prevent")), /bringing the university's name into disrepute and supporting a proscribed group/);
  // IPSO.
  assert.match(textOf(e.get("ipso-findings")), /articles do not need to be balanced/);
  assert.match(textOf(e.get("ipso-findings")), /possible actions of members of the public/);
  assert.match(textOf(e.get("ipso-findings")), /The complaint was not upheld/);
  // Settlement and the reporting discrepancy.
  assert.match(textOf(e.get("acas-settlement")), /does not comment on individual employment cases/);
  assert.match(textOf(e.get("reporting-wording")), /has been awarded compensation at an employment tribunal/);
  assert.match(textOf(e.get("reporting-wording")), /reaches settlement/);
  assert.equal(e.get("reporting-wording").tweet.url, "https://x.com/MiddleEastEye/status/2135111033777782986");
  // Comparison with Tony Greenstein.
  assert.equal(e.get("comparison-table").table.rows.length, 6);
  assert.match(JSON.stringify(e.get("comparison-table").table), /section 12\(1\)/);
  // Limits, and no opinion, correction or history sections.
  assert.match(textOf(e.get("limits-note")), /not seen/);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /Independent Tribunal view/i);
  const html = await read("public/research/" + slug + "/index.html");
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  // Chapter right after Stephen Gray, cross-linked, and not on the homepage.
  const chapters = (await json("data/categories/speech-offences.json")).chapters.map((ch) => ch.href);
  assert.equal(chapters.indexOf("/research/" + slug + "/"), chapters.indexOf("/research/stephen-gray/") + 1);
  assert.ok((await read("public/speech-offences/index.html")).includes("/research/" + slug + "/"));
  for (const related of ["speech-offences", "tony-greenstein", "reflective-essay-paradox-kcl-prevent", "marieha-hussain-coconut-placard", "stephen-gray", "acquittal-legal-certainty-paradox"]) assert.ok((await read("public/research/" + related + "/index.html")).includes("/research/" + slug + "/"), related);
  assert.ok(!(await read("data/home-sections.json")).includes(slug));
});

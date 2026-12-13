import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "marieha-hussain-coconut-placard";

test("the coconut placard page quotes the Met posts and the judge as reported, and stays sources-only", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  // The two Met posts are quoted verbatim and linked to their X status URLs.
  assert.equal(sources.get("met-reply-1111").url, "https://x.com/metpoliceuk/status/1723360950508507197");
  assert.equal(sources.get("met-post-1115").url, "https://x.com/metpoliceuk/status/1724751588181311695");
  assert.deepEqual(quotes("met-reply"), ["“Officers are actively looking for these individuals and will take proactive action when they are identified.”"]);
  assert.ok(quotes("met-interview")[0].includes("interviewed under caution on suspicion of a racially aggravated public order offence"));
  // The later Met post is only described as the solicitors describe it.
  assert.match(textOf(e.get("met-later")), /text of that post was not retrieved/);
  // The judge and the verdict.
  assert.match(textOf(e.get("verdict")), /District Judge Vanessa Lloyd found Ms Hussain not guilty/);
  assert.ok(quotes("verdict").some((q) => q.includes("part of the genre of political satire")));
  assert.ok(e.get("verdict").paragraphs.every((x) => !x.quote || x.evidence === "reported_judicial" || x.sources.some((s) => s.id === "bbc-complaint")));
  // The 2026 regulator outcome and the authorities' responses are present.
  assert.match(textOf(e.get("tra-hearing")), /no case to answer/);
  assert.match(textOf(e.get("tra-statements")), /Department for Education/);
  assert.match(textOf(e.get("responses")), /Independent Office for Police Conduct/);
  // Limits, and no opinion section or history sections.
  assert.match(textOf(e.get("limits-note")), /welfare check/);
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  const html = await read("public/research/" + slug + "/index.html");
  assert.ok(html.includes('property="og:image" content="https://independenttribunal.org/images/marieha-hussain-coconut-placard-preview.jpg"'));
  assert.ok(html.includes("/images/marieha-hussain-coconut-placard.webp"));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(JSON.stringify(p), /unhinged|bonkers|flabbergast/i);
  // Listed as a chapter of Speech offences and cross-linked from related pages.
  assert.ok((await read("public/speech-offences/index.html")).includes("/research/" + slug + "/"));
  for (const related of ["grossly-offensive", "hypothetical-offended-person", "speech-offences"]) assert.ok((await read("public/research/" + related + "/index.html")).includes("/research/" + slug + "/"), related);
});

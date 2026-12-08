import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "hypothetical-offended-person";

test("the hypothetical offended person page quotes Collins and Cobban and labels satire", async () => {
  const p = await json(`data/profiles/${slug}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);
  assert.ok(quotes("collins-quote").some((q) => q.includes("criminal liability would turn on an unforeseeable contingency")));
  assert.ok(quotes("standard")[0].includes("reasonably enlightened, but not perfectionist, contemporary standards"));
  assert.match(textOf(e.get("cobban-facts")), /welcomed and did not find offensive but amusing/);
  assert.match(textOf(e.get("cobban-q3")), /“YES.”/);
  assert.match(textOf(e.get("supreme-court")), /does not raise an arguable point of law/);
  // The draft's "prosecution legally possible? Yes" table is recast so it does not suggest guilt.
  assert.deepEqual(e.get("minister-table").table.columns, ["Outcome", "Does it decide whether the offence is committed?"]);
  assert.ok(e.get("minister-table").table.rows.every((r) => r[1] === "No"));
  // Maximum penalty as in the current statute.
  assert.match(textOf(e.get("statute")), /six months/);
  // Section 4A is the contrast: it needs actual harassment, alarm or distress.
  const rows = e.get("other-table").table.rows;
  assert.ok(rows.find((r) => r[0].includes("s 4A"))[2].startsWith("Yes"));
  // Satire sits at the bottom, after the sources, with a disclaimer.
  const satire = p.sections.find((s) => s.id === "satirical-commentary");
  assert.equal(satire.title, "Satirical commentary");
  assert.equal(satire.after_sources, true);
  assert.match(satire.intro, /^Satire\./);
  const html = await read(`public/research/${slug}/index.html`);
  assert.ok(html.indexOf('id="sources"') < html.indexOf('id="satirical-commentary"'));
  assert.ok(html.includes('property="og:image" content="https://independenttribunal.org/images/hypothetical-offended-person-preview.jpg"'));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  // Listed in the Speech offences category and cross-linked from the related chapters.
  assert.ok((await read("public/speech-offences/index.html")).includes(`/research/${slug}/`));
  for (const related of ["grossly-offensive", "absurdity-paradox", "hypothetical-reader", "advance-speech-rulings"]) assert.ok((await read(`public/research/${related}/index.html`)).includes(`/research/${slug}/`), related);
});

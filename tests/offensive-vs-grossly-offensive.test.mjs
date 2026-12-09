import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "offensive-vs-grossly-offensive";

test("offensive or grossly offensive: threshold, invented scores, freedom of speech chapter", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.category, "legal-study");
  assert.equal(p.checked, "2026-12-08");
  assert.match(p.status_note, /not legal advice/);
  assert.match(p.summary, /did not remove the word menacing/);
  assert.match(JSON.stringify(p), /section 127\(2\)\(a\) and \(b\)/);
  assert.match(JSON.stringify(p), /Single Observer Paradox is a name proposed/);
  assert.doesNotMatch(JSON.stringify(p), /commonly three/);
  assert.doesNotMatch(JSON.stringify(p), /OSA repealed the grossly offensive|removed the word menacing|menacing was removed/i);

  const scores = p.sections.find((s) => s.id === "spectrum").entries.find((e) => e.id === "invented-scores");
  assert.equal(scores.kind, "Satirical commentary");
  assert.match(scores.table.caption, /Invented/);
  assert.equal(scores.table.rows.length, 5);

  const speech = await json("data/categories/freedom-of-speech.json");
  const chapter = speech.chapters.find((ch) => ch.href === `/research/${id}/`);
  assert.ok(chapter);
  assert.ok(chapter.links.some((l) => l.href === `/research/${id}/#threshold`));
  assert.ok(chapter.links.some((l) => l.href === `/research/${id}/#single-observer`));
  assert.equal(speech.checked, "2026-12-08");

  const gross = await json("data/profiles/grossly-offensive.json");
  assert.ok(gross.related.some((r) => r.id === id));
  assert.ok(gross.related.some((r) => r.id === "hypothetical-offended-person"));

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /grossly offensive or of an indecent, obscene or menacing character/);
  assert.match(html, /id="threshold"/);
  assert.match(html, /id="single-observer"/);
  assert.match(html, /id="satire-clause"/);
  assert.match(html, /href="\/research\/grossly-offensive\/"/);
  const speechHtml = await read("public/freedom-of-speech/index.html");
  assert.match(speechHtml, new RegExp(`/research/${id}/`));
  const grossHtml = await read("public/research/grossly-offensive/index.html");
  assert.match(grossHtml, /\/research\/hypothetical-offended-person\//);
  assert.match(grossHtml, new RegExp(`/research/${id}/`));
});

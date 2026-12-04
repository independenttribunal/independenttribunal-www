import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "criminal-appeals-england-wales";

test("criminal appeals study: unsafe test, routes, diagram, naming and Brand limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting. It is not legal advice.");
  assert.equal(p.interactive.id, "appeal-route-diagram");
  assert.equal(p.interactive.script, "/appeal-route-diagram.js");
  assert.doesNotMatch(JSON.stringify(p), /Review log|Corrections log|utm_source/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of ["the-question", "unsafe-not-only-law", "who-can-appeal", "the-route", "why-so-many-layers", "beyond-the-court-of-appeal", "brand-inspiration", "limits"]) assert.ok(sections.has(s), s);

  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");

  assert.match(text("why-this-page"), /not limited to errors of law/);
  assert.match(text("the-statutory-test"), /shall allow an appeal against conviction if they think that the conviction is unsafe/);
  assert.match(text("pendleton-fresh-evidence"), /whether the conviction is safe and not whether the accused is guilty/);
  assert.match(text("lurking-doubt"), /most exceptional circumstances/);
  assert.match(text("lurking-doubt"), /Cooper \[1969\] 1 QB 267/);
  assert.match(text("a-court-not-a-tribunal"), /Court of Appeal \(Criminal Division\)/);
  assert.match(text("ag-reference-acquittal"), /shall not affect the trial/);
  assert.match(text("renewal"), /within 14 days/);
  assert.match(text("loss-of-time"), /subject to any direction which the Court of Appeal may give to the contrary/);
  assert.match(text("waiting-times"), /targets for old cases, not typical times to resolution/);
  assert.match(text("brand-appeal-lodged"), /3 December 2026/);
  assert.match(text("how-the-route-applies"), /Nothing here predicts or comments on the outcome/);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<div class="profile-interactive" id="appeal-route-diagram">/);
  assert.match(html, /<script src="\/appeal-route-diagram\.js" defer><\/script>/);
  assert.ok(html.includes('href="/research/who-holds-the-conscience/#finality-and-retrials"') || html.includes('href="https://independenttribunal.org/research/who-holds-the-conscience/#finality-and-retrials"'));
  assert.ok(html.includes("https://independenttribunal.org/nuances/more-than-minor/"));
  assert.match(html, /This page draws only on publicly available sources and media reporting\. It is not legal advice\./);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? html;
  const bare = main.replace(/Independent Tribunal/g, "").match(/\bTribunal\b/g) ?? [];
  const publisherOnly = (main.match(/Courts and Tribunals Judiciary/g) ?? []).length;
  assert.ok(bare.length <= publisherOnly, `bare Tribunal mentions: ${bare.length}, publisher mentions: ${publisherOnly}`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

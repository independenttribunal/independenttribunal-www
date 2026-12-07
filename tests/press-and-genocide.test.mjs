import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "press-and-genocide";

test("press and genocide: the line, the domestic route, and the decided cases", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.title, "Press and complicity in genocide");
  assert.match(p.reader_notice, /not a finding that any living journalist/);
  assert.match(p.summary, /Convictions and acquittals/);

  const blob = JSON.stringify(p);
  assert.match(blob, /more than a mere vague or indirect suggestion/);
  assert.match(blob, /section 52/);
  assert.match(blob, /Schedule 6, paragraph 42/);
  assert.match(blob, /whether or not any offence capable of being encouraged/);
  assert.match(blob, /Not guilty of conspiracy/);
  assert.match(blob, /Not guilty, on 1 October 1946/);
  assert.match(blob, /Twelve years on each count, concurrent/);
  assert.match(blob, /Life reduced to 30 years/);
  assert.doesNotMatch(blob, /the British press is guilty|journalists are complicit in genocide/i);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>Press and complicity in genocide<\/h1>/);
  assert.match(html, /id="direct-not-hatred"/);
  assert.match(html, /id="register-table"/);
  assert.match(html, /id="not-yet-entered"/);
  assert.match(html, /profile-reader-notice/);
  assert.match(html, /not a finding that any living journalist/);
  assert.match(html, /exterminated root and branch/);
  assert.match(html, /Hans Fritzsche/);
  assert.doesNotMatch(html, /the British press is guilty/i);

  for (const file of ["public/sitemap.xml", "public/llms.txt"]) {
    assert.ok((await read(file)).includes(`/research/${id}/`), file);
  }
  const speech = await read("public/freedom-of-speech/index.html");
  assert.match(speech, /href="\/research\/press-and-genocide\/#the-register"/);
  const complicity = await read("public/uk-complicity/index.html");
  assert.match(complicity, /href="\/research\/press-and-genocide\/#register-table"/);
  assert.match(complicity, /does not allege that any living journalist/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "someone-will-sue";

test("someone will sue: the headline swap is not a finding, and the dog is not the specimen", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.title, "Someone will sue");
  assert.match(p.reader_notice, /does not find that the warning call happened/);

  const blob = JSON.stringify(p);
  assert.match(blob, /Netanyahu was ‘warned about October 7 by UAE president’/);
  assert.match(blob, /Netanyahu to sue over claim UAE leader warned of him of October 7/);
  assert.match(blob, /no warning was given to the prime minister/);
  assert.match(blob, /does not depend on the report being false/);
  assert.match(blob, /blood libel about rape/);
  assert.match(blob, /does not become that specimen by sharing the word/);
  assert.doesNotMatch(blob, /The Times is complicit in genocide/i);
  assert.doesNotMatch(blob, /we find that the call happened|we find that the call did not happen/i);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>Someone will sue<\/h1>/);
  assert.match(html, /id="the-swap"/);
  assert.match(html, /src="https:\/\/platform\.twitter\.com\/embed\/Tweet\.html\?dnt=true&amp;id=2098161212257116204"/);
  assert.match(html, /id="not-an-answer"/);
  assert.match(html, /id="not-the-specimen"/);
  assert.match(html, /profile-reader-notice/);
  assert.match(html, /href="https:\/\/web.archive.org\/web\/20260908154214\//);
  assert.match(html, /href="\/research\/absurdity-paradox\/"/);
  assert.match(html, /href="\/research\/press-and-genocide\/"/);

  const speech = await read("public/freedom-of-speech/index.html");
  assert.match(speech, /href="\/research\/someone-will-sue\/#not-an-answer"/);
  assert.ok((await read("public/sitemap.xml")).includes(`/research/${id}/`));
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "lying-to-the-police";

test("lying to the police: nuance, not a licence to lie, featured stays at four", async () => {
  const n = await json(`data/nuances/${id}.json`);
  assert.equal(n.featured, false);
  assert.equal(n.order, 7);
  assert.match(n.summary, /does not advise anyone to lie/);
  assert.match(n.why_it_matters, /does not advocate lying/);
  assert.match(JSON.stringify(n), /solely on an inference/);
  assert.match(JSON.stringify(n), /six months/);
  assert.match(JSON.stringify(n), /beyond reasonable doubt/);
  assert.match(JSON.stringify(n), /more likely than not/);
  assert.match(JSON.stringify(n), /not existing law/);
  assert.match(JSON.stringify(n), /No freedom-of-information request has been sent/);
  assert.doesNotMatch(JSON.stringify(n), /PEACE model comprises|investigators may misrepresent evidence by/);
  assert.doesNotMatch(JSON.stringify(n), /College of Policing page on investigative interviewing was opened/);

  const html = await read(`public/nuances/${id}/index.html`);
  assert.match(html, /<h1>Lying to the police<\/h1>/);
  assert.match(html, /You do not have to say anything/);
  assert.match(html, /id="offences"/);
  assert.match(html, /id="further-research"/);
  assert.match(html, /href="\/research\/cash-for-honours-inquiry\/#legal-nuances"/);
  assert.match(html, /Not legal advice/);

  const index = await read("public/nuances/index.html");
  assert.match(index, new RegExp(`/nuances/${id}/`));

  const { nuances } = await json("public/data/nuances.json");
  assert.equal(nuances.filter((x) => x.featured).length, 4);
  assert.equal(nuances.find((x) => x.id === id).featured, false);
});

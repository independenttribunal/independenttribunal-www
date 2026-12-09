import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "designation-without-the-judgment";

test("designation without the judgment: one source, proposed terms, not a finding", async () => {
  const n = await json(`data/nuances/${id}.json`);
  assert.equal(n.featured, false);
  assert.equal(n.order, 8);
  assert.match(n.rule, /not independent evidence/);
  assert.match(JSON.stringify(n), /Algorithmic extraterritoriality/);
  assert.match(JSON.stringify(n), /They are not doctrines/);
  assert.match(JSON.stringify(n), /No request has been sent/);
  assert.match(JSON.stringify(n), /does not support any organisation/);
  assert.doesNotMatch(JSON.stringify(n), /FATF Recommendation 6 requires/);

  const html = await read(`public/nuances/${id}/index.html`);
  assert.match(html, /<h1>A list can travel without the judgment<\/h1>/);
  assert.match(html, /eg-terr-830c829068ff8250edd977333a29c221f146ded6/);
  assert.match(html, /href="\/research\/muslim-league-poland-egypt\/"/);
  assert.match(html, /Not legal advice/);

  const { nuances } = await json("public/data/nuances.json");
  assert.equal(nuances.filter((x) => x.featured).length, 4);
  assert.equal(nuances.find((x) => x.id === id).featured, false);
});

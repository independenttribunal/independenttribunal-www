import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const load = async (id) => {
  const p = JSON.parse(await read(`data/profiles/${id}.json`));
  return { p, entry: (x) => p.sections.flatMap((s) => s.entries).find((e) => e.id === x) };
};
const text = (e) => e.paragraphs.map((x) => x.text).join(" ");

test("the gatekeeping page keeps its routes, gates and count", async () => {
  const { entry } = await load("gatekeeping-appeals");
  assert.equal(entry("routes-table").table.rows.length, 9);
  assert.equal(entry("gates-table").table.rows.length, 7);
  assert.match(text(entry("supreme-court-count")), /119 refusals and 34 grants/);
  assert.match(text(entry("magistrates-bill")), /no report of a final vote/);
  const html = await read("public/research/gatekeeping-appeals/index.html");
  assert.ok(html.includes('href="/research/plainly-wrong-obviously-wrong/"'));
  assert.ok(html.includes('href="/research/criminal-appeals-england-wales/"'));
});

test("the plainly wrong page keeps the standards apart", async () => {
  const { entry } = await load("plainly-wrong-obviously-wrong");
  assert.equal(entry("ladder-table").table.rows.length, 7);
  assert.equal(entry("justices-doubt").table.rows.length, 7);
  assert.match(text(entry("plainly-meaning")), /no reasonable judge could have reached/);
  // "Major intellectual aberration" was said about section 69(3)(d), not about "obviously wrong".
  assert.match(text(entry("obviously-meaning")), /quoted for the wrong thing/);
  assert.match(text(entry("wednesbury-case")), /It lost\./);
  const html = await read("public/research/plainly-wrong-obviously-wrong/index.html");
  assert.ok(html.includes('href="/research/gatekeeping-appeals/"'));
});

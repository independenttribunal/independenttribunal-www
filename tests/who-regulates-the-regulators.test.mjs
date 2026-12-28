import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const id = "who-regulates-the-regulators";

test("the regulators page keeps the questions, the MP's reply and the caveats", async () => {
  const p = JSON.parse(await read(`data/profiles/${id}.json`));
  const entry = (x) => p.sections.flatMap((s) => s.entries).find((e) => e.id === x);
  assert.equal(entry("mp-questions").table.rows.length, 3);
  assert.equal(entry("foi-request").table.rows.length, 7);
  const text = entry("mp-questions").paragraphs.map((x) => x.text).join(" ");
  assert.match(text, /without political pressure/);
  assert.match(text, /not to back everything in it/);
  assert.match(entry("limits-note").paragraphs[0].text, /does not mean nothing was done/);
  // The published letter carries its writer's home address and phone number. Never copy them here.
  const html = await read(`public/research/${id}/index.html`);
  assert.doesNotMatch(html, /EH12|0758|0785/);
  for (const a of ["the-chain", "mp-questions", "foi-request", "where-to-complain"]) assert.ok(html.includes(`id="${a}"`), a);
});

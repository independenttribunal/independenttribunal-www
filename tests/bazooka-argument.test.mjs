import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");

test("the bazooka page quotes the official record and corrects the meme", async () => {
  const p = JSON.parse(await read("data/profiles/bazooka-argument.json"));
  const entry = (x) => p.sections.flatMap((s) => s.entries).find((e) => e.id === x);
  const text = (x) => entry(x).paragraphs.map((y) => y.text).join(" ");
  assert.match(text("the-bazooka"), /The S&P at almost 7,000/);
  assert.match(text("the-question"), /the way I want to answer the question/);
  // She said it in the next member's time, not straight after Nadler's question.
  assert.match(text("fact-check"), /did not say it in Nadler’s time/);
  // Later she did say there were pending investigations. Leaving that out would be unfair.
  assert.match(text("the-real-answer"), /We have pending investigations in our office/);
  assert.match(text("fair-hearing"), /three million pages/);
  assert.match(text("origin"), /primary school friend from Poland, nickname Thunder/);
  assert.match(text("origin"), /higherdimensional shapeshifter/);
  // The original write-up is credited, and its second example stays careful.
  assert.match(text("origin"), /first written up on War Crimes Safari on 24 December 2026/);
  assert.match(text("near-the-hospital"), /organ claim is not proven/);
  assert.equal(entry("the-song").video.id, "_vGonMV2oWU");
  const html = await read("public/research/bazooka-argument/index.html");
  assert.ok(html.includes('href="/research/darvo/"'));
  assert.ok(html.includes("CHRG-119hhrg62874.pdf"));
  assert.ok(html.includes("/images/bazooka-argument-satire.webp"));
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const load = async (id) => JSON.parse(await readFile(new URL(`../data/profiles/${id}.json`, import.meta.url), "utf8"));
const text = (p, id) => p.sections.flatMap((s) => s.entries).find((e) => e.id === id).paragraphs.map((x) => x.text).join(" ");

test("the Google page keeps its scale claims and its limits", async () => {
  const p = await load("google-power-and-influence");
  assert.match(text(p, "the-size"), /Of the 150 countries with usable data, 144 collected less/);
  assert.match(text(p, "lobbying"), /It does not\. The shocking thing is how little/);
  assert.match(text(p, "the-ruling"), /The sanctions themselves are still in force/);
  assert.match(text(p, "un-letter"), /That does not prove there is none/);
});

test("the Nimbus page marks leaks as leaks and gives Google's answer", async () => {
  const p = await load("project-nimbus");
  assert.match(p.disclaimer, /We have not seen the contract/);
  assert.match(text(p, "google-says"), /categorically wrong/);
  assert.match(text(p, "the-ministry"), /no evidence Google Cloud technology is being used for targeting/);
  assert.match(text(p, "the-whistleblower"), /cites no specific evidence/);
});

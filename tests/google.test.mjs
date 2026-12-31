import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const load = async (id) => JSON.parse(await readFile(new URL(`../data/profiles/${id}.json`, import.meta.url), "utf8"));
const text = (p, id) => p.sections.flatMap((s) => s.entries).find((e) => e.id === id).paragraphs.map((x) => x.text).join(" ");

test("the Google page keeps its scale claims and its limits", async () => {
  const p = await load("google");
  assert.match(text(p, "the-size"), /Of the 150 countries with usable data, 144 collected less/);
  assert.match(text(p, "lobbying"), /It does not\. The shocking thing is how little/);
  assert.match(text(p, "the-ruling"), /The sanctions themselves are still in force/);
  assert.match(text(p, "un-letter"), /That does not prove there is none/);
});

test("the Nimbus section marks leaks as leaks and gives Google's answer", async () => {
  const p = await load("google");
  assert.match(p.status_note, /leaked documents/);
  assert.match(text(p, "google-says"), /categorically wrong/);
  assert.match(text(p, "the-ministry"), /no evidence Google Cloud technology is being used for targeting/);
  assert.match(text(p, "the-whistleblower"), /cites no specific evidence/);
});

test("both old addresses forward to the one Google page", async () => {
  for (const old of ["google-power-and-influence", "project-nimbus"]) {
    const html = await readFile(new URL(`../public/research/${old}/index.html`, import.meta.url), "utf8");
    assert.ok(html.includes("/research/google/"));
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = JSON.parse(await readFile(new URL("../data/profiles/filton-evidence.json", import.meta.url), "utf8"));
const text = JSON.stringify(page);
const entry = (id) => page.sections.flatMap((s) => s.entries).find((e) => e.id === id);

test("Filton evidence gives both sides and claims no finding of wrongdoing", () => {
  assert.match(JSON.stringify(entry("missing-cameras")), /prosecution accepted that the footage did not show everything/);
  assert.match(JSON.stringify(entry("missing-cameras")), /denied missing anything/);
  assert.match(JSON.stringify(entry("readings")), /We looked for a court, regulator or official review that agreed, and found none/);
  assert.match(JSON.stringify(entry("not-shown")), /Nothing we have read shows/);
});

test("Filton evidence uses job titles, not the names of officers or guards", () => {
  for (const name of [/\bGrant\b/, /\bTanner\b/, /\bUddin\b/, /\bVolante\b/, /\bMosely\b/, /\bHammersley\b/, /\bCrawley\b/, /\bWebber\b/]) assert.doesNotMatch(text, name);
});

test("Filton evidence respects the court orders and warns jurors", () => {
  assert.match(JSON.stringify(entry("what-this-is")), /If you are a juror/);
  assert.match(JSON.stringify(entry("orders")), /hearings held without the jury on 1 and 2 December 2025/);
  assert.doesNotMatch(text, /300 pages|kept in the dark|declassifieduk/i);
  assert.ok(page.live_case_record.restrictions_found && page.live_case_record.signed_off);
});

test("Filton evidence keeps the corrections made after outside review", () => {
  assert.match(JSON.stringify(entry("collection")), /does not say whether that footage was recovered/);
  assert.match(JSON.stringify(entry("missing-cameras")), /Camera 24 faced a walkway/);
  assert.match(JSON.stringify(entry("orders")), /saying that a piece of evidence came from one of those people/);
  assert.match(JSON.stringify(entry("must-still-exist")), /against sentence, so it does not add time/);
  assert.equal(page.no_satire_clause, true);
  assert.ok(!page.related.some((r) => r.id === "sean-middlebrough"));
});

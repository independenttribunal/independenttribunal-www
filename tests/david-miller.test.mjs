import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("David Miller profile states the ruling precisely and keeps its limits", async () => {
  const p = JSON.parse(await read("data/profiles/david-miller.json"));
  validateProfile(p, (message) => assert.fail(message));
  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  const table = JSON.stringify(entries.get("the-win").table);
  assert.match(table, /already in section 10 of the Equality Act 2010/);
  assert.match(table, /right or wrong is not the issue/);
  assert.match(text("what-he-lost"), /culpable and blameworthy/);
  // A prosecution that may be live: no posts repeated, no view on the merits.
  assert.match(text("private-prosecution"), /found no reported outcome/);
  assert.doesNotMatch(JSON.stringify(p), /de-Zionised|live in fear|DismantleZionism/);
  // Praise is labelled as opinion.
  assert.equal(entries.get("opinion").kind, "Independent Tribunal assessment");
  assert.match(await read("public/people/index.html"), /\/research\/david-miller\//);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Thames Water strategy v0.2: ranked routes, verified bottleneck, labelled advice", async () => {
  const p = JSON.parse(await read("data/profiles/thames-water-legal-strategy.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.sections[0].id, "verdict");
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("bottleneck"), /qualified ouster of common law remedies and not an absolute ouster/);
  assert.match(text("bottleneck"), /Thames Water Utilities Ltd/);
  assert.match(text("bottleneck"), /8–9 February 2027/);
  assert.match(entries.get("recommended-plan").kind, /not legal advice/);
  assert.match(text("recommended-plan"), /has never needed to be tested/);
  const rows = entries.get("routes-ranked").table.rows;
  assert.match(rows.at(-1)[0], /Withholding/);
  assert.match(rows.at(-1)[4], /Weakest/);
  assert.equal(entries.get("reported-case").paragraphs[1].quote, true);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.match(sources.get("roberts-coa").title, /\[2026\] EWCA Civ 222/);
});

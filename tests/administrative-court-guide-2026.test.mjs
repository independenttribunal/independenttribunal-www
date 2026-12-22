import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const id = "administrative-court-guide-2026";

test("Administrative Court Guide study: changes, record, reporting and labelled opinion", async () => {
  const p = JSON.parse(await read(`data/profiles/${id}.json`));
  validateProfile(p, (message) => assert.fail(message));
  assert.deepEqual(p.sections.map((s) => s.id), ["the-changes", "the-record", "reporting", "enforcement", "limits"]);
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (entry) => entries.get(entry).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("practical-effective"), /not rights that are theoretical or illusory but rights that are practical and effective/);
  assert.match(text("practical-effective"), /not a ruling about court guides/);
  assert.match(text("apparent-errors"), /The judiciary has not said so/);
  assert.match(text("courts-side"), /no increase in staff or judges/);
  for (const e of ["our-view", "the-questions"]) assert.equal(entries.get(e).kind, "Independent Tribunal assessment");
  const cited = new Set(p.sections.flatMap((s) => s.entries).flatMap((e) => e.paragraphs).flatMap((x) => x.sources.map((s) => s.id)));
  for (const s of p.sources) assert.ok(cited.has(s.id), `uncited source ${s.id}`);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<table/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

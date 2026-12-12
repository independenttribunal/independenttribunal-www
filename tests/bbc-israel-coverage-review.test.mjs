import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "bbc-israel-coverage-review";

test("BBC Israel coverage review: neutral, attributed, no position section, not pinned", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const blob = JSON.stringify(p);
  assert.doesNotMatch(blob, /\bthe Tribunal\b/);
  assert.doesNotMatch(blob, /Corrections log|Review log|Version history/i);
  assert.ok(!p.sections.some((s) => s.id === "it-position"), "no Independent Tribunal position section");
  assert.doesNotMatch(blob, /beyond unthinkable/);
  assert.doesNotMatch(blob, /BBC is complicit|BBC’s complicit/i);
  for (const name of ["Michael Prescott", "Majdal Shams", "Robbie Gibb", "Raffi Berg", "Owen Jones", "MintPress"]) assert.match(blob, new RegExp(name));
  assert.deepEqual(p.sections.map((s) => s.id), ["gb-news-reports", "leaked-memo", "staff-letter", "raffi-berg", "berg-v-jones", "bbc-review", "gaza-context", "commentary", "limits"]);
  for (const r of ["dispatches-britains-gaza-secrets-exposed", "owen-jones", "darvo"]) assert.ok(p.related.some((x) => x.id === r), r);
});

test("BBC Israel coverage review: Berg v Jones is reported as an interim ruling on preliminary issues", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const sec = p.sections.find((s) => s.id === "berg-v-jones");
  const text = JSON.stringify(sec);
  assert.match(text, /\[2026\] EWHC 564 \(KB\)/);
  assert.match(text, /Steyn/);
  assert.match(text, /statement of opinion rather than fact/);
  assert.match(text, /not a strike-out/);
  assert.match(text, /interim finding rather than a final determination/);
  assert.ok(p.sources.some((s) => s.url === "https://caselaw.nationalarchives.gov.uk/ewhc/kb/2026/564" && /Judgment/.test(s.type)));
  // MintPress claims are attributed, with its own caveat quoted.
  assert.match(JSON.stringify(p.sections.find((s) => s.id === "raffi-berg")), /does not claim that Berg or anyone at the BBC is a plant/);
  // Limits note is explicit about what was not done.
  assert.match(JSON.stringify(p.sections.find((s) => s.id === "limits")), /No right of reply was sought/);
});

test("BBC Israel coverage review: rendered page", async () => {
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/9vA2e3RLAUM"/);
  assert.match(html, /profile-video profile-video-portrait/);
  assert.doesNotMatch(html, /<video/);
  assert.match(html, /This page draws only on publicly available sources and media reporting\./);
  const tiles = (await json("public/data/tiles.json")).tiles;
  const tile = tiles.find((t) => t.id === id);
  assert.ok(tile, "tile exists");
  assert.ok(!tile.pinned, "not pinned");
});

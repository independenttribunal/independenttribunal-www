import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "bbc-israel-coverage-review";

test("BBC Israel coverage review: attributed sources, Independent Tribunal position, Pompeo embed", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const blob = JSON.stringify(p);
  assert.match(blob, /Independent Tribunal/);
  assert.doesNotMatch(blob, /\bthe Tribunal\b/);
  assert.doesNotMatch(blob, /Corrections log|Review log/i);
  assert.match(blob, /Michael Prescott/);
  assert.match(blob, /Majdal Shams/);
  assert.match(blob, /74,594/);
  assert.match(blob, /“beyond unthinkable”/);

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

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const id = "prairieland-what-was-in-the-box";
const profile = JSON.parse(await read(`data/profiles/${id}.json`));
const entry = (name) => profile.sections.flatMap((s) => s.entries).find((e) => e.id === name);

test("the sentences in the table add up to the total the page gives", () => {
  // Months: Song, Rueda, six at 50 years, Sanchez Estrada; then the seven who pleaded guilty.
  const trial = [1200, 840, ...Array(6).fill(600), 360].reduce((a, b) => a + b);
  const pleas = [180, 180, 110, 110, 72, 22].reduce((a, b) => a + b);
  assert.equal(trial, 500 * 12);
  const words = (months) => `${Math.floor(months / 12)} years${months % 12 ? ` ${months % 12} months` : ""}`;
  assert.deepEqual(entry("table").table.rows.slice(3).map((r) => r[2]), [words(trial), words(trial + pleas), words(trial + pleas + 72)]);
});

test("the page puts the shooting before the box, and labels the cartoon and the opinion", async () => {
  const order = profile.sections.map((s) => s.id);
  assert.ok(order.indexOf("night") < order.indexOf("box"));
  assert.match(JSON.stringify(entry("shooting")), /hit him in the neck/);
  assert.match(profile.artworks[0].caption, /Commentary, not evidence/);
  assert.equal(entry("view").kind, "Independent Tribunal assessment");
  assert.match(JSON.stringify(entry("law")), /not a complete defence/);
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /A\. Which crime\?/);
  assert.match(html, /\/images\/prairieland-what-was-in-the-box\.webp/);
});

test("the study and the earlier dossier link to each other", async () => {
  assert.match(await read("public/research/prairieland/index.html"), new RegExp(`href="/research/${id}/"`));
  assert.match(await read(`public/research/${id}/index.html`), /href="\/research\/prairieland\/"/);
});

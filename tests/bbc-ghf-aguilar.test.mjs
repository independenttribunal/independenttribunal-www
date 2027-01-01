import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";

test("GHF crush case study sets the BBC article beside Tony Aguilar's account, attributed and with the video embedded", async () => {
  const p = await json("data/profiles/bbc-ghf-aid-site-crush.json");
  validateProfile(p, (m) => assert.fail(m));
  assert.equal(p.disclaimer, DISCLAIMER);
  assert.equal(p.checked, "2027-01-01");
  assert.equal(p.pinned, undefined);
  const ids = p.sections.map((s) => s.id);
  assert.equal(ids.indexOf("aguilar-contrast"), ids.indexOf("headline-vs-body") + 1);
  const sec = p.sections.find((s) => s.id === "aguilar-contrast");
  const raw = JSON.stringify(sec);
  assert.match(raw, /armed and affiliated with Hamas/);
  assert.match(raw, /instigated by armed Hamas operatives who infiltrated/);
  assert.match(raw, /On the 28th of May, we submitted a report/);
  assert.match(raw, /site number three in particular was dangerous/);
  assert.match(raw, /on the 16th of July, 20 people died/);
  assert.match(raw, /categorically false/);
  const video = sec.entries.find((e) => e.id === "aguilar-video").video;
  assert.equal(video.provider, "youtube");
  assert.equal(video.id, "uKpkZNAFwkc");
  assert.ok(sec.entries.find((e) => e.id === "side-by-side").table.rows.length >= 5);
  assert.doesNotMatch(JSON.stringify(p), /\btoxic\b|\bfraud\b|\bthe Tribunal\b|Corrections log/i);
  const html = await read("public/research/bbc-ghf-aid-site-crush/index.html");
  assert.ok(html.includes("youtube-nocookie.com/embed/uKpkZNAFwkc"));
  assert.ok(html.includes('id="aguilar-contrast"'));
  assert.ok(html.includes(DISCLAIMER));
});

test("BBC is complicit links the GHF crush case study and the Aguilar contrast", async () => {
  const p = await json("data/profiles/bbc-is-complicit.json");
  validateProfile(p, (m) => assert.fail(m));
  assert.equal(p.checked, "2027-01-01");
  const sec = p.sections.find((s) => s.id === "bbc-article-case-studies");
  const e = sec.entries.find((x) => x.id === "ghf-crush-aguilar");
  assert.ok(e);
  const raw = JSON.stringify(e);
  assert.match(raw, /\/research\/bbc-ghf-aid-site-crush\/#aguilar-contrast/);
  assert.match(raw, /On the 28th of May, we submitted a report/);
  const html = await read("public/research/bbc-is-complicit/index.html");
  assert.ok(html.includes("/research/bbc-ghf-aid-site-crush/#aguilar-contrast"));
});

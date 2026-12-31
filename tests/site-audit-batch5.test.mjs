import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["defences-withdrawn-from-jury", "who-holds-the-conscience", "plainly-wrong-obviously-wrong", "palestine-action-stitch-up", "administrative-court-guide-2026", "speech-law-reform"];

test("Site audit batch 5 (31 December 2026): six pages carry the exact disclaimer, the new checked date and the updated facts", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    assert.equal(p.pinned, undefined, slug + " pinned unchanged");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
    assert.ok(!html.includes(DISCLAIMER + " It is not legal advice."), slug + " disclaimer variant");
    assert.ok(!html.includes("It is general information, not legal advice."), slug + " general-information variant");
  }

  const pa = await json("data/profiles/palestine-action-stitch-up.json");
  assert.ok(!pa.sections.some((s) => s.id === "corrections"), "stitch-up correction log removed");
  assert.match(JSON.stringify(pa), /scheduled for 6 January 2027/);
  assert.match(pa.status_note, /does not express support for any proscribed organisation/);

  const speech = await json("data/profiles/speech-law-reform.json");
  assert.match(JSON.stringify(speech), /status on 31 December 2026/);

  const conscience = await json("data/profiles/who-holds-the-conscience.json");
  const itv = conscience.sources.find((s) => s.id === "itv-wassmer");
  assert.equal(itv.archives[0].captured, "2026-03-26");
});

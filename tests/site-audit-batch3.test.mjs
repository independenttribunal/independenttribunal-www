import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["reflective-essay-paradox-kcl-prevent", "who-decides-the-defence", "new-pornography-offences", "craig-wright-docket", "judicial-epistemic-integrity", "thames-water-legal-strategy"];

test("Site audit batch 3 (31 December 2026): six pages carry the exact disclaimer, the new checked date and the updated facts", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const raw = JSON.stringify(p);
    assert.ok(!raw.includes(DISCLAIMER + " It is not legal advice."), slug + " disclaimer variant");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
    assert.ok(!html.includes(DISCLAIMER + " It is not legal advice."), slug + " rendered disclaimer variant");
  }

  const cw = JSON.stringify(await json("data/profiles/craig-wright-docket.json"));
  assert.match(cw, /holds no recorded information falling within scope/);
  assert.match(cw, /31 December 2026/);
  assert.doesNotMatch(cw, /does not say whether the CPS has replied|CPS thread was not retrieved/);

  const je = JSON.stringify(await json("data/profiles/judicial-epistemic-integrity.json"));
  assert.match(je, /6 January 2027/);
  assert.doesNotMatch(je, /Awaiting judgment/);

  const tw = await json("data/profiles/thames-water-legal-strategy.json");
  const twRaw = JSON.stringify(tw);
  assert.match(twRaw, /£48\.5 million/);
  assert.match(twRaw, /about £8 off the average bill/);
  assert.doesNotMatch(twRaw, /had not located the Thames Water figure/);
  assert.equal(tw.pinned, true);
  assert.ok(tw.sources.find((s) => s.id === "itv").archives?.length);

  const wd = JSON.stringify(await json("data/profiles/who-decides-the-defence.json"));
  assert.doesNotMatch(wd, /early 2027/);

  const np = JSON.stringify(await json("data/profiles/new-pornography-offences.json"));
  assert.match(np, /As at 31 December 2026 the provision remains prospective/);
});

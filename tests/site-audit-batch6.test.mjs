import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["collateral-purpose", "private-prosecution-staying-in-control", "terrorist-connection-add-on", "hansard-record", "anonymity-orders", "who-is-watching-the-watchdogs", "aggressive-begging", "calling-fraud-a-fraud", "regulated-riots", "public-order", "super-injunctions", "roger-hallam"];

test("Site audit batch 6 (31 December 2026): twelve pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    assert.equal(p.pinned, undefined, slug + " pinned unchanged");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }

  for (const slug of ["aggressive-begging", "calling-fraud-a-fraud"]) {
    const p = await json("data/profiles/" + slug + ".json");
    assert.ok(!p.sections.some((s) => s.id === "fact-check"), slug + " correction log removed");
  }
  const riots = await json("data/profiles/regulated-riots.json");
  assert.ok(!riots.sections.some((s) => s.id === "fact-check"));
  assert.ok(!JSON.stringify(riots).includes('"title": "Corrections"'));
  const itv = riots.sources.find((s) => s.id === "itv");
  assert.equal(itv.archives[0].captured, "2024-11-20");

  const anon = await json("data/profiles/anonymity-orders.json");
  assert.match(JSON.stringify(anon), /3 November 2026/);
  assert.match(JSON.stringify(anon), /\[2026\] EWHC 2818 \(KB\)/);
  assert.ok(!/Walliams/i.test(JSON.stringify(anon)));

  const tc = await json("data/profiles/terrorist-connection-add-on.json");
  assert.match(JSON.stringify(tc), /scheduled for 6 January 2027/);
  assert.match(JSON.stringify(tc), /10 December 2026 that the driver had been sentenced/);
  assert.match(tc.status_note, /does not express support for any proscribed organisation/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["criminal-appeals-england-wales", "filton-evidence", "acquittal-legal-certainty-paradox", "judge-in-your-own-cause", "gatekeeping-appeals", "reporting-limits"];

test("Site audit batch 4 (31 December 2026): six pages carry the exact disclaimer, the new checked date and the updated facts", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    assert.equal(p.pinned, undefined, slug + " pinned unchanged");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
    assert.ok(!html.includes(DISCLAIMER + " It is not legal advice."), slug + " disclaimer variant");
  }

  const filton = await json("data/profiles/filton-evidence.json");
  assert.ok(!filton.sections.some((s) => s.id === "corrections"), "filton corrections section removed");
  assert.equal(filton.sources.find((s) => s.id === "ctp-london").url, "https://www.counterterrorism.police.uk/counter-terrorism-policing-london/");

  const gk = JSON.stringify(await json("data/profiles/gatekeeping-appeals.json"));
  assert.match(gk, /6 January 2027/);

  const ca = JSON.stringify(await json("data/profiles/criminal-appeals-england-wales.json"));
  assert.match(ca, /when we checked on 31 December 2026/);
});

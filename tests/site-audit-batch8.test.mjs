import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["disclaimer-level-three", "message-ultra", "absurdity-paradox", "craig-murray", "citizens-statement-of-concern", "defamation-game-theory", "dan-bilzerian", "evgeny-lebedev-peerage-and-media-ownership", "hypothetical-reader", "house-of-lords-appointments-commission", "peter-cruddas", "transgender-prisoners-womens-estate-timeline"];

test("Site audit batch 8 (31 December 2026): twelve pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const trans = await json("data/profiles/transgender-prisoners-womens-estate-timeline.json");
  const text = JSON.stringify(trans);
  assert.match(text, /of whom 57 were trans men/);
  assert.match(text, /Transgender_prisoners_-_2025-26_v2\.ods/);
  const citizens = await json("data/profiles/citizens-statement-of-concern.json");
  assert.match(JSON.stringify(citizens), /Independent Tribunal must be willing to investigate/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["jigsaw-identification", "anarchist-cookbook-section-58", "border-device-laws", "not-conducive-to-the-public-good", "offensive-vs-grossly-offensive", "shand-v-kemkers", "who-speaks-at-the-world-court", "epstein-files", "muslim-league-poland-egypt", "google", "terrorism-from-first-principles", "richard-heart"];

test("Site audit batch 7 (31 December 2026): twelve pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const conducive = await json("data/profiles/not-conducive-to-the-public-good.json");
  assert.equal(conducive.pinned, true, "pinned flag unchanged");
  assert.match(JSON.stringify(conducive), /performed at the OVO Arena Wembley on 30 October 2026/);

  const terrorism = await json("data/profiles/terrorism-from-first-principles.json");
  assert.match(terrorism.status_note, /we support none/);
  const muslim = await json("data/profiles/muslim-league-poland-egypt.json");
  assert.match(muslim.status_note, /takes no position/);
  const google = await json("data/profiles/google.json");
  assert.match(google.status_note, /leaked documents/);
});

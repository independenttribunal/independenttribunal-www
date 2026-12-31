import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["ripa-2000-independent-disclosure", "fahad-ansari", "press-and-genocide", "someone-will-sue", "jeremy-corbyn-gaza-inquiry-letter", "sean-middlebrough", "raccoon", "there-is-food-in-gaza", "rima-hassan-okamoto-post", "czech-elbit-10", "ulm-5", "prairieland-what-was-in-the-box"];

test("Site audit batch 9 (31 December 2026): twelve pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const corbyn = await json("data/profiles/jeremy-corbyn-gaza-inquiry-letter.json");
  assert.ok(corbyn.status_note.includes("The letter’s description of events in Gaza, including the word genocide, is Jeremy Corbyn’s. It is not a court finding recorded here, and it is not a finding by Independent Tribunal."));
  assert.match(JSON.stringify(corbyn), /118,703/);
  const rima = await json("data/profiles/rima-hassan-okamoto-post.json");
  assert.match(JSON.stringify(rima), /contesting the conviction on appeal/);
  const sue = await json("data/profiles/someone-will-sue.json");
  assert.match(JSON.stringify(sue), /NIS 2.6 million/);
});

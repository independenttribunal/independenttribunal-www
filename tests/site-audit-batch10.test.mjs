import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["algeria-1954-1962", "kashmir-conflict", "northern-ireland-troubles", "bazooka-argument", "clive-lewis", "tom-watson", "dispatches-britains-gaza-secrets-exposed", "fergie-chambers", "quds-news-network", "advance-speech-rulings", "special-independent-attorney-general", "hypothetical-offended-person"];
const kept = {
  "algeria-1954-1962": "Explaining is not justifying. To explain is to name causes. To justify is to say the act was warranted. We do the first and never the second.",
  "kashmir-conflict": "Explaining is not justifying. To explain is to name causes. To justify is to say the act was warranted. We do the first and never the second.",
  "northern-ireland-troubles": "Explaining is not justifying. To explain is to name causes. To justify is to say the act was warranted. We do the first and never the second.",
  "bazooka-argument": "This page mixes a true story from an official record with humour and opinion. The two are kept apart.",
  "clive-lewis": "Independent research, not a court or parliamentary determination. Allegations and interpretations are attributed; no criminal or regulatory breach is established.",
  "tom-watson": "Independent research, not a court or parliamentary determination. Allegations and interpretations are attributed; no criminal or regulatory breach is established.",
};

test("Site audit batch 10 (31 December 2026): twelve pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
    if (kept[slug]) assert.ok(p.status_note.includes(kept[slug]), slug + " keeps the earlier disclaimer in the status note");
  }
  const fergie = await json("data/profiles/fergie-chambers.json");
  assert.match(JSON.stringify(fergie), /petitioned the Irish High Court/);
  const advance = await json("data/profiles/advance-speech-rulings.json");
  assert.match(advance.status_note, /needs 4 more supporters/);
});

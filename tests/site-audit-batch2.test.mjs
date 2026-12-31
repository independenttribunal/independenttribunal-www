import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["speech-offences", "yvette-cooper", "cash-for-honours-inquiry", "robinson-v-murphy", "frameworks-of-truth", "poac-structural-dependence"];

test("Site audit batch 2 (31 December 2026): six pages carry the disclaimer, the new checked date and the updated facts", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    assert.equal(p.pinned, undefined, slug + " not pinned");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const so = await json("data/profiles/speech-offences.json");
  const soRaw = JSON.stringify(so);
  assert.match(soRaw, /22 February 2027/);
  assert.match(soRaw, /no further action/);
  assert.doesNotMatch(soRaw, /cps\.gov\.uk\/cy\/node\/25340/);
  assert.equal(so.register_metadata.source_count, so.sources.length);
  const srcs = Object.fromEntries(so.sources.map((s) => [s.id, s]));
  for (const id of ["hajsaad-sentence", "hussain-ctp-primary", "jweid-charge"]) assert.ok(srcs[id].archives?.length, id);
  assert.match(srcs["ryan-cps"].url, /^https:\/\/web\.archive\.org\//);

  const yc = JSON.stringify(await json("data/profiles/yvette-cooper.json"));
  assert.match(yc, /6 January 2027/);
  assert.doesNotMatch(yc, /22 December 2026|by 22 December/);

  const rm = await json("data/profiles/robinson-v-murphy.json");
  assert.equal(rm.sources.find((s) => s.id === "sra-transparency").url, "https://www.sra.org.uk/sra/how-we-work/privacy-data-information/disclosure-policy/transparency/");

  const poac = await json("data/profiles/poac-structural-dependence.json");
  assert.ok(!poac.sections.flatMap((s) => s.entries).some((e) => e.kind === "Correction"));
});

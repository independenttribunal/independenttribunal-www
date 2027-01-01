import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["petition-wording", "andreas-malm", "umer-khalid", "owen-jones", "marieha-hussain-coconut-placard", "bbc-ghf-aid-site-crush", "bbc-muhammad-bhar-headline", "randy-fine", "victimless-crimes", "anthony-bamford", "charlotte-owen", "conrad-black", "ian-botham", "jeffrey-archer", "jo-johnson"];
const htmlPath = (slug) => slug === "petition-wording" ? "public/petitions/wording/index.html" : "public/research/" + slug + "/index.html";

test("Site audit batch 11a (31 December 2026): fifteen pages carry the exact disclaimer and the new checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, slug === "bbc-ghf-aid-site-crush" ? "2027-01-01" : "2026-12-31", slug + " checked date");
    const html = await read(htmlPath(slug));
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const owen = await json("data/profiles/owen-jones.json");
  assert.match(owen.status_note, /30 December 2026/);
  const fine = await json("data/profiles/randy-fine.json");
  const usc = fine.sources.find((s) => s.id === "usc-1091");
  assert.match(usc.url, /govinfo.gov/);
  const newsmax = fine.sources.find((s) => s.id === "newsmax-dogs");
  assert.ok(newsmax.archives?.length >= 1);
});

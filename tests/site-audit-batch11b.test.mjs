import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";
const slugs = ["michael-spencer", "michelle-mone", "cancelled-screenings-and-broadcasts", "tony-greenstein", "amira-abdelhamid", "rahmeh-aladwan", "stephen-gray", "darvo", "eastland-staveley", "donald-mcnaughton", "uklfi-case-register", "david-miller", "who-regulates-the-regulators", "reflective-essays-catalogue"];

test("Site audit batch 11b (31 December 2026): final fourteen pages carry the exact disclaimer and 2026-12-31 checked date", async () => {
  for (const slug of slugs) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER, slug + " disclaimer");
    assert.equal(p.checked, "2026-12-31", slug + " checked date");
    const html = await read("public/research/" + slug + "/index.html");
    assert.ok(html.includes(DISCLAIMER), slug + " rendered disclaimer");
  }
  const amira = await json("data/profiles/amira-abdelhamid.json");
  const ipso = amira.sources.find((s) => s.id === "ipso");
  assert.ok(ipso.archives?.length >= 1, "amira ipso archive");
});

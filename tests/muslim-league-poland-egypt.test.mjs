import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

test("the Poland–Egypt listing study keeps designation, identity and recognition apart", async () => {
  const p = await json("data/profiles/muslim-league-poland-egypt.json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.checked, "2026-12-09");
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("four-questions"), /listing under that law is not a conviction/);
  assert.match(text("date-conflict"), /9 November 2026/);
  assert.match(text("date-conflict"), /10 November 2026/);
  assert.match(text("date-conflict"), /does not choose between those dates/);
  assert.match(text("which-body"), /Islamic League in Poland/);
  assert.match(text("which-body"), /did not check the current entry/);
  assert.match(text("polish-response"), /not a finding/);
  assert.match(text("organisation-account"), /not a finding that it does/);
  assert.match(text("eu-listing"), /does not decide anything about Liga Muzułmańska w RP/);
  assert.match(text("open-questions"), /gazette/);
  assert.match(text("register-number"), /number 158/);
  assert.match(text("register-number"), /6 January 2004/);
  assert.match(text("one-source"), /one source/);
  assert.match(text("one-source"), /12 November 2026/);
  assert.match(text("isb-mab"), /Islamic Society of Britain/);
  assert.match(text("isb-mab"), /does not name the Polish organisation/);
  assert.match(text("open-questions"), /HL6275/);
  assert.doesNotMatch(JSON.stringify(p), /HL6275 has been tabled|question HL6275, tabled/);
  assert.match(text("removal-ground"), /grossly violates/);
  assert.equal(entries.get("open-questions").kind, "Coverage limitation");
  assert.equal(entries.get("ldsf-account").paragraphs[0].evidence, "supported");
  assert.equal(entries.get("eu-listing").paragraphs[0].evidence, "checked");
  const html = await read("public/research/muslim-league-poland-egypt/index.html");
  assert.match(html, /<h1>Liga Muzułmańska w RP and Egypt’s 2026 terrorist list<\/h1>/);
  assert.ok(html.includes('href="/research/hamas-deproscription/"'));
  assert.ok(html.includes("Islamic League in Poland"));
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt", "public/llms-full.txt"]) {
    assert.ok((await read(file)).includes("/research/muslim-league-poland-egypt/"), file);
  }
  const tiles = (await json("public/data/tiles.json")).tiles;
  assert.equal(tiles.find((t) => t.id === p.id).kind, "study");
});

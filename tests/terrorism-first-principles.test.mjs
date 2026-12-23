import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const json = async (p) => JSON.parse(await read(p));
const PLACEHOLDERS = ["northern-ireland-troubles", "algeria-1954-1962", "kashmir-conflict"];
const PAGES = ["terrorism-from-first-principles", "rima-hassan-okamoto-post", ...PLACEHOLDERS];
const profile = (id) => json(`data/profiles/${id}.json`);

test("the terrorism hub states the position, links every page and the outside research", async () => {
  const html = await read("public/terrorism/index.html");
  assert.match(html, /decisively against violence of any kind/);
  assert.match(html, /we don’t tell you what to think/);
  assert.match(html, /Explaining is not justifying/);
  for (const id of PAGES) assert.ok(html.includes(`/research/${id}/`), id);
  for (const url of ["https://planetarycouncil.org/publications/psychology-of-war-crimes-and-genocide.pdf", "https://warcrimes.planetarycouncil.org/"]) assert.ok(html.includes(`href="${url}"`), url);
  assert.ok(html.includes('href="/legal/terrorism-and-proscribed-organisations/"'));
  const home = await json("data/home-sections.json");
  assert.deepEqual(home.sections.find((s) => s.id === "terrorism").tiles.toSorted(), PAGES.toSorted());
});

test("the record names the dead and keeps the two examples apart", async () => {
  const html = await read("public/research/terrorism-from-first-principles/index.html");
  for (const name of ["Moshe Weinberg", "Yossef Romano", "David Berger", "Ze’ev Friedman", "Eliezer Halfin", "Mark Slavin", "Amitzur Shapira", "Kehat Shorr", "Andre Spitzer", "Yakov Springer", "Yossef Gutfreund", "Anton Fliegerbauer", "Aharon Katzir", "Dora Bloch", "Ida Borochovich"]) assert.ok(html.includes(name), name);
  assert.match(html, /pilgrims from Puerto Rico/);
  assert.match(html, /They are not equivalent/);
  assert.match(html, /None was convicted of a terrorist offence/);
  assert.match(html, /The strongest case against our view/);
});

test("the Hassan page reports a verdict that is not final and quotes the post with its context", async () => {
  const p = await profile("rima-hassan-okamoto-post");
  const text = JSON.stringify(p);
  assert.match(text, /The verdict is not final/);
  assert.match(text, /killed 26 people at Lod Airport/);
  assert.match(text, /did not say that Lod is a forbidden subject/);
  assert.match(text, /We have not read the judgment/);
});

test("the three case pages are marked as placeholders and record harm by every side", async () => {
  for (const id of PLACEHOLDERS) {
    const p = await profile(id);
    assert.match(p.summary, /^Placeholder page\./, id);
    assert.match(p.status_note, /^Placeholder, opened/, id);
    assert.match(p.card.takeaway, /^Placeholder:/, id);
    assert.equal(p.highlights[0].value, "Placeholder", id);
    assert.ok(p.sections.at(-1).entries.some((e) => e.kind === "Coverage limitation"), id);
  }
  assert.match(JSON.stringify(await profile("northern-ireland-troubles")), /British security forces.*366/);
  assert.match(JSON.stringify(await profile("algeria-1954-1962")), /Torture by the French state/);
  assert.match(JSON.stringify(await profile("kashmir-conflict")), /Indian forces often used excessive force/);
});

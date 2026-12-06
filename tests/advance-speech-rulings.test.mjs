import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "advance-speech-rulings";
const petitionId = `${id}-petition`;

test("advance rulings page: Collins is the criminal test, not the defamation test", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (entry) => entries.get(entry).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("yardstick"), /reasonably enlightened, but not perfectionist, contemporary standards/);
  assert.match(text("yardstick"), /It is not the defamation test/);
  assert.equal(entries.get("tests-table").table.rows.length, 3);
  assert.equal(entries.get("eight-areas").table.rows.length, 8);
  for (const x of entries.get("design").paragraphs) assert.match(x.text, /^PROPOSAL\./);
});

test("advance rulings petition fits Parliament's form; its page matches its stage", async () => {
  const pet = (await json("data/petitions.json")).find((x) => x.id === petitionId);
  assert.ok(pet.title.length <= 80 && pet.action.length <= 300 && pet.details.length <= 500);
  const html = await read(`public/research/${id}/index.html`);
  for (const t of [pet.title, pet.action, pet.details]) assert.ok(html.includes(t));
  assert.equal(pet.petitionNumber, "789876");
  assert.equal([...html.matchAll(/<a class="petition-sign" href="([^"]+)"/g)].filter((m) => m[1] === pet.signUrl).length, 3, "three live sign buttons");
  assert.doesNotMatch(html, /not yet submitted|not open for signatures/);
});

test("the homepage groups every petition in one section", async () => {
  const home = await json("data/home-sections.json");
  const petitions = await json("data/petitions.json");
  assert.deepEqual(home.sections.find((s) => s.id === "petitions").tiles, petitions.map((p) => p.id));
});

test("the Petitions and Freedom of speech categories are published and in the navigation", async () => {
  const nav = (await json("data/navigation.json")).links.map((l) => l.href);
  for (const category of ["petitions", "freedom-of-speech"]) {
    assert.ok(nav.includes(`/${category}/`), category);
    const html = await read(`public/${category}/index.html`);
    for (const ch of (await json(`data/categories/${category}.json`)).chapters) assert.ok(html.includes(`href="${ch.href}"`), ch.href);
  }
  // Every petition we run is on the Petitions page.
  const html = await read("public/petitions/index.html");
  for (const p of await json("data/petitions.json")) assert.ok(html.includes(`href="${p.href}"`), p.id);
});

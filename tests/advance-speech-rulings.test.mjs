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
  for (const x of entries.get("design").paragraphs) assert.match(x.text, /^PROPOSAL\./);
});

test("advance rulings petition fits Parliament's form; its page matches its stage", async () => {
  const pet = (await json("data/petitions.json")).find((x) => x.id === petitionId);
  assert.ok(pet.title.length <= 80 && pet.action.length <= 300 && pet.details.length <= 500);
  const html = await read(`public/research/${id}/index.html`);
  for (const t of [pet.title, pet.action, pet.details]) assert.ok(html.includes(t));
  if (pet.submitted === null) {
    assert.match(html, /draft, not yet submitted/);
    assert.ok(!html.includes('<a class="petition-sign"'), "a draft has no sign button");
  }
});

test("the homepage groups every petition in one section", async () => {
  const home = await json("data/home-sections.json");
  const petitions = await json("data/petitions.json");
  assert.deepEqual(home.sections.find((s) => s.id === "petitions").tiles, petitions.map((p) => p.id));
});

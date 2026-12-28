import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Epstein Files page keeps each document separate from the inference drawn from it", async () => {
  const p = JSON.parse(await read("data/profiles/epstein-files.json"));
  validateProfile(p, (message) => assert.fail(message));
  const entries = p.sections.find((s) => s.id === "favourite-evidence").entries;
  const text = (id) => entries.find((e) => e.id === id).paragraphs.map((x) => x.text).join(" ");
  assert.deepEqual(entries.map((e) => e.id), ["spy-memo", "torture-video", "acid-drums", "khashoggi-tip"]);
  assert.match(text("spy-memo"), /not an FBI conclusion/);
  assert.match(text("torture-video"), /has not been charged/);
  assert.match(text("torture-video"), /What it does not show: what the video was/);
  assert.match(text("acid-drums"), /RO Plant/);
  assert.match(text("acid-drums"), /May 2013/);
  assert.match(text("acid-drums"), /body-disposal theory is speculation/);
  assert.match(text("khashoggi-tip"), /not from a prosecutor/);
  assert.match(text("khashoggi-tip"), /60 days/);
  assert.match(text("khashoggi-tip"), /What it does not show: that Epstein was connected to 9\/11/);
  const html = await read("public/research/epstein-files/index.html");
  // The tip names private people without evidence. Never repeat those names.
  assert.doesNotMatch(html, /Styron|Nitke|Rumsey|Elia\b|Bridgewater/);
  assert.match(html, /Favourite evidence/);
  assert.match(html, /Most interesting papers/);
  for (const id of ["EFTA00090314", "EFTA00774231", "EFTA00666117", "EFTA01223564", "EFTA00276784", "EFTA01971762", "EFTA01109916", "EFTA00104025"]) assert.ok(html.includes(`/${id}.pdf"`), id);
  assert.match(await read("public/people/index.html"), /href="\/research\/epstein-files\/"/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("QNN page: exact headline, attributed position, separated propositions, and the MBFC and CPJ findings", async () => {
  const p = JSON.parse(await read("data/profiles/quds-news-network.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "quds-news-network");
  assert.equal(p.title, "Quds News Network (QNN): Independent Volunteer Grassroots Palestinian Youth Media");
  assert.equal(p.pinned, undefined);
  assert.equal(p.category, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.match(p.summary, /^According to the Independent Tribunal’s analysis, Quds News Network is independent volunteer grassroots Palestinian youth media\./);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /utm_source/);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  for (const id of ["overview", "origin", "mutation", "propositions", "own-words", "journalists", "content", "checkers", "citation-laundering", "open-questions"]) {
    assert.ok(p.sections.some((s) => s.id === id), id);
  }
  assert.match(text("position"), /According to the Independent Tribunal’s analysis/);
  assert.match(entries.get("position").kind, /position, not a verified fact/);
  assert.match(text("position"), /not independently verified/);
  assert.match(text("position"), /paid per submission/);

  assert.match(text("ap-passage"), /reputation for being affiliated with Palestinian terror group Islamic Jihad/);
  assert.match(text("ap-passage"), /regarded by Palestinians as being linked with Hamas/);
  const mbfc = entries.get("mbfc").table;
  assert.ok(mbfc.rows.some((r) => /Islamic Jihad only/.test(r[2])));
  assert.match(text("mbfc"), /according to the Associated Press in 2015/);

  const cpj = entries.get("cpj").table;
  assert.equal(cpj.rows.length, 9);
  assert.ok(cpj.rows.every((r) => /privately owned/.test(r[2]) && r[3] === "Yes"));
  assert.match(text("cpj"), /19 May 2025/);

  const assess = entries.get("evidence-assessment").table;
  assert.equal(assess.rows.filter((r) => r[1] === "Not established").length, 2);
  assert.ok(assess.rows.some((r) => r[1] === "Not independently verified"));
  assert.match(text("journalists-table"), /does not show that QNN as an organisation/);
  assert.ok(entries.get("journalists-table").table.rows.some((r) => r[0] === "Rula Hassanein"));
  assert.match(text("responses-welcome"), /no right of reply was sought/);
  assert.ok(p.related.some((r) => r.id === "hamas-deproscription"));
  assert.ok(p.related.some((r) => r.id === "who-is-watching-the-watchdogs"));
  assert.ok(!p.related.some((r) => /bbc/.test(r.id)));
});

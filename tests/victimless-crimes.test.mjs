import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

test("the victimless crimes study adds the layered readings without changing the labelled assessment", async () => {
  const p = await json("data/profiles/victimless-crimes.json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const ids = p.sections.map((s) => s.id);
  for (const id of ["definitions", "public-order", "comparisons", "thought-experiment", "readers", "counterfactuals", "arguments", "reform", "plain-english", "routes"]) assert.ok(ids.includes(id), id);
  assert.ok(ids.indexOf("thought-experiment") < ids.indexOf("readers"));
  const satire = p.sections.find((s) => s.id === "satirical-commentary");
  assert.equal(satire.after_sources, true);
  assert.ok(satire.entries.every((e) => e.kind === "Satirical commentary"));
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  // The proposed principle keeps the classification given in commit 11f4e8a.
  assert.equal(entries.get("substantive-wrongdoing").kind, "Independent Tribunal assessment");
  // No new opinion section.
  assert.ok(!p.sections.some((s) => s.entries.some((e) => e.kind === "Independent Tribunal assessment" && e.id !== "substantive-wrongdoing")));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("ordinary-reader"), /should be able to rely upon what they read in an Act of Parliament/);
  assert.match(text("enforcer-reading"), /would that person have been likely to have feared for their safety/);
  assert.match(text("court-reading"), /if they happened to come upon it/);
  assert.match(text("reader-of-enforcement"), /hypothetical reasonable person interpreting a hypothetical bystander/);
  assert.equal(entries.get("layered-questions").kind, "Research method");
  assert.ok(entries.get("layered-questions").paragraphs.every((x) => x.text.endsWith("?")));
  assert.match(text("ag-reference"), /shall not affect the trial/);
  assert.match(text("ag-reference"), /Any function of the Attorney General may be exercised by the Solicitor General/);
  assert.match(text("counterpossibles"), /vacuously true/);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.match(sources.get("jr222").url, /uksc\/2024\/35$/);
  assert.match(sources.get("nw").url, /ewca\/crim\/2010\/404$/);
  const html = await read("public/research/victimless-crimes/index.html");
  for (const id of ["readers", "layered-questions", "counterpossibles", "impossible-presence", "plain-restatement", "ag-reference", "satirical-commentary"]) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.ok(html.includes('href="/research/criminal-appeals-england-wales/"'));
  const visible = html.replace(/<[^>]+>/g, " ");
  assert.ok(!/(?<!Independent )Tribunal/.test(visible.replace(/Tribunals/g, "")));
});

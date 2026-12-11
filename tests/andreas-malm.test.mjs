import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("Andreas Malm profile: validates, keeps house style, and states the UK and France claims precisely", async () => {
  const p = JSON.parse(await read("data/profiles/andreas-malm.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "andreas-malm");
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);
  assert.doesNotMatch(JSON.stringify([p.title, p.subtitle, p.summary, p.scope]), /eco-?terror/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  // UK: an ETA cancellation, with the Home Office's own description of it.
  assert.match(text("uk-decision"), /Electronic Travel Authorisation/);
  assert.match(text("uk-decision"), /It is not a ban on coming to the UK/);
  // France: arrest, administrative ban and removal; no criminal charge reported.
  assert.match(text("france-grounds"), /administrative detention/);
  assert.match(text("france-removal"), /Stockholm/);
  assert.match(entries.get("two-claims").paragraphs[0].text, /None of the reports reviewed describes a criminal charge/);
  // The quotation comes from the person who said it, and is marked as a quotation.
  const quote = entries.get("france-arrest").paragraphs.find((x) => x.quote);
  assert.match(quote.text, /^Marius Bickhardt, a PhD student/);
  assert.match(quote.text, /Uber Eats delivery guys/);
  // No opinion or assessment section: the page stays independent.
  assert.ok(!entries.has("view-text"));
  assert.ok(!p.sections.some((s) => s.id === "view"));
  assert.doesNotMatch(all, /legend/i);
  // Beaud’s analysis is attributed, and sits with the France reactions it contrasts with.
  const beaud = entries.get("france-beaud");
  assert.ok(beaud);
  assert.match(beaud.paragraphs.map((x) => x.text).join(" "), /law expert and a professor of public law/);
  assert.match(beaud.paragraphs[0].text, /To invoke academic freedom, there must be an academic subject/);
  assert.match(beaud.paragraphs[1].text, /dangerous precedent for civil liberties/);
  const france = p.sections.find((s) => s.id === "france");
  assert.ok(france.entries.findIndex((e) => e.id === "france-beaud") > france.entries.findIndex((e) => e.id === "france-reaction"));
  assert.doesNotMatch(all, /chilling/i);
  assert.doesNotMatch(all, /Independent Tribunal view|Independent Tribunal position|Mars Robertson|editorial-standards|Opinion is labelled/i);
});

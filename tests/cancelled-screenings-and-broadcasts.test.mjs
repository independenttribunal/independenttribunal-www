import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");
const slug = "cancelled-screenings-and-broadcasts";

test("the cancelled screenings page covers the four episodes, quotes official responses and stays sources-only", async () => {
  const p = await json("data/profiles/" + slug + ".json");
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.pinned, undefined);
  const e = entriesOf(p);
  const quotes = (id) => e.get(id).paragraphs.filter((x) => x.quote).map((x) => x.text);

  // Home Office / Operation Recomply, 19 December 2026 Guardian report.
  assert.match(textOf(e.get("derby")), /Quad in Derby two days before/);
  assert.match(textOf(e.get("derby")), /13 November/);
  assert.ok(quotes("accusations").some((q) => q.includes("this is clearly an intimidation tactic")));
  assert.ok(quotes("derby-responses").some((q) => q.includes("keep communities safe")));
  assert.match(textOf(e.get("derby-responses")), /did not tell the Quad to cancel/);
  assert.match(textOf(e.get("derby-responses")), /platform to support proscribed organisations/);
  assert.ok(quotes("bbfc").some((q) => q.includes("likely to constitute an offence under the Terrorism Act 2000")));

  // Gaza: Doctors Under Attack.
  assert.match(textOf(e.get("doctors-bbc")), /perception of partiality/);
  assert.match(textOf(e.get("doctors-channel4")), /2 July/);

  // BAFTA speeches.
  assert.match(textOf(e.get("bafta-film-davies")), /free Palestine/);
  assert.match(textOf(e.get("bafta-film-ecu")), /did not raise an issue of editorial standards/);
  assert.match(textOf(e.get("bafta-tv-speech")), /will you drop us from the BAFTAs screening later tonight/);
  assert.match(textOf(e.get("bafta-tv-speech")), /edited in the BBC’s broadcast rather than omitted entirely/);

  // Glastonbury Corbyn film; the "weaponisation" framing is attributed.
  assert.ok(quotes("corbyn-decision").some((q) => q.includes("Glastonbury is about unity and not division")));
  assert.match(textOf(e.get("corbyn-weaponised")), /commentators/);
  assert.match(textOf(e.get("corbyn-weaponised")), /does not adopt either/);

  // Limits, no opinion or history sections.
  assert.ok(e.has("limits-note"));
  assert.ok(!p.sections.some((s) => /Tribunal view|opinion|correction|history|satir/i.test(s.title)));
  assert.doesNotMatch(JSON.stringify(p), /shocking|horrible|unimaginable/i);

  const html = await read("public/research/" + slug + "/index.html");
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.doesNotMatch(html.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.ok(!JSON.stringify(await json("data/home-sections.json")).includes(slug), "not pinned to the homepage");

  // Chapter of Freedom of speech, and cross-linked from the BBC page.
  assert.ok((await read("public/freedom-of-speech/index.html")).includes("/research/" + slug + "/"));
  assert.ok((await read("public/research/bbc-is-complicit/index.html")).includes("/research/" + slug + "/"));
  assert.ok(html.includes("/research/bbc-is-complicit/"));
  assert.ok(html.includes("/freedom-of-speech/"));
});

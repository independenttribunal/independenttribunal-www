import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "cash-for-honours-inquiry";

test("Cash for Honours page: framing, attribution, limits and legal-nuance section", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.pinned, undefined);
  assert.equal(p.archived, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.og_image.src, "/images/cash-for-honours-inquiry-preview.jpg");
  assert.equal(p.og_image.width, 1200);
  assert.equal(p.og_image.height, 630);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section|utm_source/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");

  // The dedicated section carries the requested title and the Perjury Act, PCJ, s 5(2), SFO and Saunders material.
  const nuances = p.sections.find((s) => s.id === "legal-nuances");
  assert.equal(nuances.title, "Integrity of the system: legal nuances");
  for (const e of ["question", "caution", "perjury", "pcj", "wpt", "witness-statements", "compelled", "other-regimes", "comparison", "for", "against", "questions"]) {
    assert.ok(nuances.entries.some((x) => x.id === e), e);
  }
  assert.match(text("question"), /Mars Robertson/);
  assert.match(text("caution"), /You do not have to say anything/);
  assert.match(text("caution"), /Fifth Amendment is a clause of the US Constitution/);
  assert.match(text("perjury"), /lawfully sworn as a witness/);
  assert.match(text("perjury"), /judicial proceeding/);
  assert.match(text("pcj"), /tendency to pervert/);
  assert.match(text("wpt"), /six months/);
  assert.match(text("witness-statements"), /section 89|Section 89/);
  assert.match(text("compelled"), /recklessly/);
  assert.match(text("compelled"), /2\(8AA\)/);
  assert.match(text("compelled"), /sixteen votes to four/);
  assert.match(text("against"), /Article 6/);
  assert.match(text("questions"), /QUESTIONS, NOT FINDINGS/);
  assert.match(entries.get("comparison").table.caption, /How a knowingly false statement is treated/);

  // Facts that the supplied dossier got wrong or left out are corrected in the text.
  assert.match(text("blair"), /three times/);
  assert.match(text("blair"), /not under caution/);
  assert.match(text("cps"), /insufficient evidence to provide a realistic prospect of conviction against any individual/);
  assert.match(text("arrests"), /February 2007/);
  assert.match(text("loan-reporting"), /closed|loophole/);
  assert.doesNotMatch(all, /August 2007/);

  // Everyone arrested was cleared, denials are on the page, and the limits note says so.
  const rows = entries.get("arrests").table.rows.map((r) => r.join(" "));
  assert.equal(rows.length, 4);
  for (const name of ["Des Smith", "Lord Levy", "Sir Christopher Evans", "Ruth Turner"]) assert.ok(rows.some((r) => r.includes(name)), name);
  assert.ok(rows.every((r) => /not charged|would not be charged/i.test(r)), "each row records no charge");
  assert.match(text("limits"), /released without charge/);
  assert.match(text("limits"), /do not say that any honour was sold/);

  // Cross-links, and listing once in the power section only, never pinned to the featured tiles.
  const related = p.related.map((r) => r.id);
  for (const r of ["special-independent-attorney-general", "judicial-epistemic-integrity", "frameworks-of-truth"]) assert.ok(related.includes(r), r);
});

test("Cash for Honours page: listed once on the homepage, in the power section, with a share card", async () => {
  const sections = await json("data/home-sections.json");
  const homes = JSON.stringify(sections);
  assert.equal(homes.split(`"${id}"`).length - 1, 1, "listed exactly once");
  const power = sections.sections.find((s) => s.id === "power");
  assert.ok(power.tiles.includes(id));
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>Cash for Honours, 2006–07/);
  assert.match(html, /Integrity of the system: legal nuances/);
  const og = `https://independenttribunal.org/images/${id}-preview.jpg`;
  assert.ok(html.includes(`property="og:image" content="${og}"`));
  assert.ok(html.includes('property="og:image:width" content="1200"'));
  assert.ok(html.includes('property="og:image:height" content="630"'));
  assert.ok(html.includes('href="/research/special-independent-attorney-general/"'));
  assert.ok(html.includes('href="/research/judicial-epistemic-integrity/"'));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, "unique HTML anchors");
  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.filter((t) => t.id === id).length, 1, "one tile");
});

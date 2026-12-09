import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const json = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
const entriesOf = (p) => new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
const textOf = (entry) => entry.paragraphs.map((x) => x.text).join(" ");

test("the stitch-up page rests on Hansard and the judgments, and keeps the critics' word attributed", async () => {
  const p = await json("data/profiles/palestine-action-stitch-up.json");
  validateProfile(p, (message) => assert.fail(message));
  const e = entriesOf(p);
  // Three organisations, not four; the Legion sits inside the RIM entry.
  assert.match(textOf(e.get("order-contents")), /“including Russian Imperial Legion”\. The Legion is part of the third entry, not a fourth organisation\./);
  // Hansard wording, not the press paraphrase.
  assert.ok(textOf(e.get("points-of-order")).includes("The Chair is not responsible for the forming of such motions."));
  assert.match(textOf(e.get("division")), /Ayes 385, Noes 26 \(Division 252\)/);
  assert.equal(e.get("combinations").table.rows.length, 8);
  assert.equal(e.get("combinations").table.rows.filter((r) => r[1] === "Yes").length, 2);
  // The counter-evidence is given its full weight.
  assert.ok(textOf(e.get("panel-ruling")).includes("we are satisfied that the decision to proscribe Palestine Action was disproportionate."));
  assert.ok(textOf(e.get("after")).includes("“may have been borderline”"));
  assert.equal(e.get("precedent").kind, "Counter-evidence");
  // Our views are labelled; the US designation is SDGT, not FTO.
  for (const id of ["our-position", "vote-view", "judges-view", "impact-view"]) assert.equal(e.get(id).kind, "Our commentary");
  assert.match(textOf(e.get("abroad")), /Specially Designated Global Terrorist/);
  // No family-link insinuation in our own voice, and no support for a proscribed organisation.
  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /Elbit-linked|Goldman|JP Morgan/);
  assert.match(p.status_note, /does not express support for any proscribed organisation/);
});

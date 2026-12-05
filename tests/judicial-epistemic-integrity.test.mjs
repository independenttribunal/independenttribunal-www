import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "judicial-epistemic-integrity";

test("judicial integrity study: exact quotes, fair record, labelled proposal, cross-links", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.interactive.script, "/severability-diagram.js");
  assert.doesNotMatch(JSON.stringify(p), /Review log|Corrections log|Version history|utm_source|images\.openai\.com/);

  const entries = new Map(p.sections.flatMap((s) => s.entries).map((e) => [e.id, e]));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  assert.match(text("para-161"), /Thirdly, on a fair analysis, Palestine Action has little or nothing in common with the suffragettes or the anti-apartheid or Iraq War protest groups/);
  assert.match(text("para-205"), /It is not, as it claims, a direct action civil disobedience protest group like the suffragettes operating transparently in the open\./);
  assert.match(text("para-160"), /The first factor to be considered in favour of proscription is the nature of Palestine Action\./);
  assert.match(text("other-grounds"), /closed judgment dealing with the closed materials/);
  assert.match(text("e-v-sshd"), /material \(not necessarily decisive\) part/);
  assert.match(text("henderson"), /cannot reasonably be explained or justified/);
  assert.match(text("cpr-52"), /unjust because of a serious procedural or other irregularity/);
  assert.match(text("open-side"), /I have advised, I have incited, I have conspired/);
  assert.match(text("walton-bombing"), /the perpetrators were never caught/);
  assert.match(text("status"), /Awaiting judgment/);
  assert.match(text("permission"), /Ground 1 only/);
  assert.match(text("unhinged"), /In the Independent Tribunal’s view/);
  assert.match(text("fair-reading"), /does not allege dishonesty/);
  assert.match(text("independence-and-reality"), /It cannot mean independence from factual reality\./);
  for (const s of ["severability", "proposal", "three-categories"]) assert.match(JSON.stringify(p.sections.find((x) => x.id === s)), /PROPOSAL|proposal/);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<div class="profile-interactive" id="severability-diagram">/);
  assert.match(html, /id="satire-clause"/);
  assert.ok(html.includes("https://independenttribunal.org/judicial-system/"));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);

  for (const page of ["research/palestine-action/index.html", "judicial-system/index.html", "research/who-holds-the-conscience/index.html", "research/criminal-appeals-england-wales/index.html", "nuances/more-than-minor/index.html"]) {
    assert.ok((await read(`public/${page}`)).includes("/research/judicial-epistemic-integrity/"), page);
  }
  const { tiles } = await json("public/data/tiles.json");
  assert.ok(!tiles.find((t) => t.id === id)?.pinned);
});

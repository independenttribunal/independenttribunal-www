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
  assert.match(text("status"), /judgment as scheduled/);
  assert.match(text("permission"), /Ground 1 only/);
  assert.match(text("unhinged"), /In the Independent Tribunal’s view/);
  assert.match(text("fair-reading"), /does not allege dishonesty/);
  assert.match(text("independence-and-reality"), /It cannot mean independence from factual reality\./);
  assert.match(text("independence-and-reality"), /In the Independent Tribunal’s view/);
  assert.match(text("accuracy-not-equivalence"), /does not argue that the comparison with the suffragettes settles whether the decision to proscribe/);
  assert.match(text("accuracy-not-equivalence"), /legal treatment must be the same/);
  assert.match(text("proposed-triggers"), /factual premise in the reasoning/);
  assert.match(text("proposed-triggers"), /settled, publicly verifiable record/);
  assert.match(text("proposed-triggers"), /the first factor to be considered in favour of proscription/);
  assert.match(text("proposed-triggers"), /In the Independent Tribunal’s assessment, paragraphs 161 and 205/);
  assert.match(text("asymmetry"), /asymmetry of verification/);
  assert.match(text("over-correction"), /hunt for imperfect analogies/);
  assert.match(text("evaluative-not-findings"), /evaluative comparisons rather than as adjudicated findings of fact/);
  assert.match(text("multi-factor"), /rarely rest on a single factual sentence/);
  assert.match(text("relitigation-costs"), /closed or national-security material/);
  assert.match(text("four-steps"), /original judgment should remain publicly accessible/);
  assert.match(text("status"), /31 December 2026/);
  assert.match(text("primary-sources-list"), /Court of Appeal judgment, 15 June 2026/);
  assert.ok(p.sources.some((s) => s.id === "tna-photos" && s.url === "https://www.nationalarchives.gov.uk/education/resources/suffragettes-on-file/campaign-in-photographs/"));
  assert.match(text("the-judgment"), /Lady Carr of Walton-on-the-Hill/);
  assert.match(text("the-judgment"), /Sir Geoffrey Vos/);
  assert.match(text("paras-149-150"), /characterises itself as a non-violent “direct action protest group” which follows in the footsteps of the suffragettes/);
  assert.match(text("paras-149-150"), /that premise is seriously flawed/);
  assert.match(text("paras-149-150"), /not a sustainable proposition to portray Palestine Action as a non-violent organisation/);
  assert.match(text("para-205"), /It is a covert organisation that operates using secret cells to avoid the detection and prosecution of those using violence to destroy the property of third parties\./);
  assert.match(text("courts-distinction"), /sledgehammers/);
  assert.match(text("courts-distinction"), /do not vouch their sincerity by accepting the penalties/);
  assert.match(text("wspu-organisation"), /Christabel felt the times demanded sterner measures/);
  assert.match(text("historical-scale"), /337 incidents/);
  assert.match(text("historical-scale"), /Arson of Tea Pavilion, Kew Gardens/);
  assert.match(text("historical-scale"), /From pavement chalking to arson, window breaking, and bombing/);
  assert.doesNotMatch(text("historical-scale"), /at least four people killed|four people were killed/);
  assert.doesNotMatch(JSON.stringify(p), /beyond ultra wild|ultra wild/);
  assert.match(text("why-this-page"), /neatly severable/);
  assert.match(text("other-grounds"), /did not turn on the Suffragette comparison alone/);
  assert.ok(p.sources.some((s) => s.id === "judiciary-pdf" && s.url === "https://www.judiciary.uk/wp-content/uploads/2026/06/Final-open-judgment-Ammori-v-SSHD.pdf"));
  for (const s of ["severability", "proposal", "three-categories"]) assert.match(JSON.stringify(p.sections.find((x) => x.id === s)), /PROPOSAL|proposal/);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<div class="profile-interactive" id="severability-diagram">/);
  assert.match(html, /id="satire-clause"/);
  assert.match(html, /id="accuracy-not-equivalence"/);
  assert.match(html, /id="proposed-triggers"/);
  assert.match(html, /id="asymmetry"/);
  assert.match(html, /id="objections"/);
  assert.ok(html.includes("https://www.nationalarchives.gov.uk/education/resources/suffragettes-on-file/campaign-in-photographs/"));

  assert.ok(html.includes("https://independenttribunal.org/judicial-system/"));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);

  for (const page of ["research/palestine-action/index.html", "judicial-system/index.html", "research/who-holds-the-conscience/index.html", "research/criminal-appeals-england-wales/index.html", "nuances/more-than-minor/index.html"]) {
    assert.ok((await read(`public/${page}`)).includes("/research/judicial-epistemic-integrity/"), page);
  }
  const { tiles } = await json("public/data/tiles.json");
  assert.ok(!tiles.find((t) => t.id === id)?.pinned);
});

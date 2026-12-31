import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "who-decides-the-defence";
const title = "Could, Not Would: Who Decides Whether a Defence Reaches the Jury";

test("who decides the defence: verified authorities, grey zone, Wang paradox, two models and limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.title, title);
  assert.match(p.summary, /makes no finding that any judge in any case was wrong/);
  for (const r of ["defences-withdrawn-from-jury", "acquittal-legal-certainty-paradox", "roger-hallam", "public-order", "speech-offences", "collateral-purpose", "frameworks-of-truth", "judge-in-your-own-cause", "who-holds-the-conscience"]) assert.ok(p.related.some((x) => x.id === r), r);

  const blob = JSON.stringify(p);
  assert.doesNotMatch(blob, /Review log|Corrections log|confirmed by/);
  // AG's Reference No 1 of 2023 para 64, verbatim
  assert.match(blob, /A judge may withdraw a defence from a jury if no reasonable jury properly directed could reach a particular conclusion\. We emphasise that a judge must exercise considerable caution before taking that step\./);
  assert.match(blob, /there are no circumstances in which a judge is entitled to direct a jury to return a verdict of guilty/);
  assert.match(blob, /properly directed could not properly convict upon it/);
  assert.match(blob, /does not itself analyse whether “could” is a prediction or a normative standard/);
  assert.match(blob, /The Advocate to the Court submitted/);
  assert.match(blob, /must belong to the damage, not to the defendant/);
  assert.match(blob, /conviction was nonetheless upheld under the proviso/);
  assert.match(blob, /Solicitor General v Warner/);
  assert.doesNotMatch(blob, /EWHC 918 \(Admin\)|\[2023\] KB 37|\[2024\] 1 WLR 3205/);
  assert.match(blob, /Hutchinson v Newbury Magistrates’ Court/);
  assert.match(blob, /speculative loss of a chance of a perverse acquittal/);
  assert.match(blob, /now applies in Scotland and Northern Ireland/);
  assert.match(blob, /scheduled for 2027/);
  assert.match(blob, /not a description of any real trial or person/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of ["two-functions", "could", "procedure", "grey-zone", "circularity", "wang-paradox", "protest-cases", "reasonable-excuse", "jury-equity", "comparative", "justifications", "two-models", "reform-proposals", "appellate-policing", "question", "lawful-routes", "limits"]) assert.ok(sections.has(s), s);
  assert.equal(sections.get("grey-zone").entries[0].table.rows.length, 3);
  assert.equal(sections.get("two-models").entries[0].table.columns.length, 3);
  assert.ok(sections.get("justifications").entries[0].table.rows.length >= 10);
  assert.ok(sections.get("justifications").entries[0].table.rows.some((r) => r[0] === "Emotionally driven verdicts"));
  assert.ok(sections.get("justifications").entries[0].table.rows.some((r) => r[0] === "Preventing a political platform"));
  assert.ok(sections.get("justifications").entries[0].table.rows.some((r) => r[0] === "Avoiding lengthy trials"));
  assert.equal(sections.get("wang-paradox").entries.find((e) => e.id === "thought-experiment").kind, "Thought experiment");

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("ag23").url, "https://caselaw.nationalarchives.gov.uk/ewca/crim/2024/243");
  assert.equal(sources.get("ag22").url, "https://caselaw.nationalarchives.gov.uk/ewca/crim/2022/1259");
  assert.equal(sources.get("warner").url, "https://caselaw.nationalarchives.gov.uk/ewhc/kb/2024/918");
  assert.equal(sources.get("webster").url, "https://caselaw.nationalarchives.gov.uk/ewca/crim/2026/9");
  assert.equal(sources.get("ja-s20d").url, "https://www.legislation.gov.uk/ukpga/1974/23/section/20D");

  assert.match(blob, /Section 40 of the Criminal Procedure and Investigations Act 1996/);
  assert.match(blob, /does not convert an ordinary section 40 ruling/);
  assert.match(blob, /material change of circumstances/);
  assert.match(blob, /R v G; R v J/);
  assert.match(blob, /archived at its original address/);
  assert.match(blob, /Section 78 of the Police and Criminal Evidence Act 1984/);
  assert.equal(p.archived, undefined);
  assert.equal(p.evidence_image.src, "/images/judge-jury-defence-gatekeeping.png");

  assert.equal(p.interactive.script, "/two-models-diagram.js");
  const js = await read("public/two-models-diagram.js");
  assert.match(js, /getElementById\("two-models-diagram"\)/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/);

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, new RegExp(`<h1>${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h1>`));
  assert.match(html, /id="satire-clause"/);
  assert.match(html, /<div class="profile-interactive" id="two-models-diagram">/);
  assert.match(html, /id="procedure"/);
  assert.ok(html.includes(p.evidence_image.src));
  for (const href of ["defences-withdrawn-from-jury", "acquittal-legal-certainty-paradox", "roger-hallam"]) assert.ok(html.includes(`href="/research/${href}/"`), href);
  const firstCitations = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(firstCitations, p.sources.map((_, i) => i + 1));

  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.find((t) => t.id === id).kind, "study");
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt"]) assert.ok((await read(file)).includes(`/research/${id}/`), file);

  for (const other of ["defences-withdrawn-from-jury", "acquittal-legal-certainty-paradox", "speech-offences", "collateral-purpose", "frameworks-of-truth", "public-order", "roger-hallam", "hypothetical-reader"]) {
    const o = await json(`data/profiles/${other}.json`);
    assert.ok((o.related ?? []).some((r) => r.id === id), other);
  }
});

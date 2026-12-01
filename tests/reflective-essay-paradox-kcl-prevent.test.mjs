import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "reflective-essay-paradox-kcl-prevent";

test("reflective essay paradox: attributed account, statute, guidance, thought experiment and limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.archived, undefined);
  assert.equal(p.title, "The Reflective Essay Paradox: Niamh Grant, KCL and Prevent");
  assert.match(p.summary, /makes no finding that KCL acted unlawfully or discriminated/);
  assert.match(p.status_note, /have not been obtained/);
  for (const r of ["speech-offences", "acquittal-legal-certainty-paradox", "collateral-purpose"]) assert.ok((p.related ?? []).some((x) => x.id === r), r);

  const blob = JSON.stringify(p);
  assert.doesNotMatch(blob, /Review log|Corrections log|confirmed by/);
  assert.match(blob, /appears to be the basis/);
  assert.match(blob, /Where does legitimate reflection end and compelled ideological conformity begin/);
  assert.match(blob, /particular regard/);
  assert.match(blob, /section 43\(1\) of the Education \(No\. 2\) Act 1986/);
  assert.match(blob, /section A1\(1\) of the Higher Education and Research Act 2017/);
  assert.match(blob, /“one consistent and proportionate threshold/);
  assert.match(blob, /not a duty to achieve the aim|is not a duty to achieve the aim/);
  assert.match(blob, /amended the three-step framework/);
  assert.match(blob, /categories overlap and sum to more than 10,293/);
  assert.match(blob, /not an NAO-stated percentage/);
  assert.match(blob, /not proof of discrimination/i);
  assert.match(blob, /subject access request/);
  assert.match(blob, /does not apply here/);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.match(p.summary, /Independent Tribunal/);
  assert.match(p.status_note, /drafts only and have not been sent/);
  assert.match(blob, /can a student successfully complete a reflective essay by concluding, after genuine and rigorous reflection, that the university itself was wrong/i);
  assert.match(blob, /Independent Tribunal/);
  assert.doesNotMatch(blob, /(?<!Independent )Tribunal/);
  assert.match(blob, /personal reflection paper/);
  assert.match(blob, /Hypothetical illustration of the incentive structure/);

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("novara").url, "https://novaramedia.com/2026/11/26/kings-college-london-made-a-pro-palestine-student-write-an-essay-as-punishment-then-reported-her-to-prevent-for-it/");
  assert.equal(sources.get("ctsa-s31").url, "https://www.legislation.gov.uk/ukpga/2015/6/section/31");
  assert.equal(sources.get("ofs-aug26").date, "2026-08-05");
  assert.equal(sources.get("ho-stats").date, "2026-08-06");

  const table = p.sections.find((s) => s.id === "counterfactual").entries[0].table;
  assert.equal(table.rows.length, 7);
  assert.ok(table.rows.some((r) => /Jesus/.test(r[0])) && table.rows.some((r) => /Socrates/.test(r[0])) && table.rows.some((r) => /Martin Luther King/.test(r[0])));
  assert.equal(p.sections.find((s) => s.id === "foi").entries[0].table.rows.length, 10);
  const practice = p.sections.find((s) => s.id === "foi").entries.find((e) => e.id === "foi-practice-drafts");
  assert.equal(practice.table.rows.length, 12);
  assert.match(practice.title, /not sent/);
  const compulsory = p.sections.find((s) => s.id === "compulsory-reflection");
  assert.match(compulsory.title, /Compulsory Reflection: the evolution of an educational tool into an instrument of institutional enforcement/);
  assert.equal(compulsory.entries.find((e) => e.id === "compulsory-reflection-timeline").table.rows.length, 9);
  assert.equal(compulsory.entries.find((e) => e.id === "behaviour-or-belief").table.rows.length, 3);
  assert.equal(sources.get("kcl-outcomes").url, "https://www.kcl.ac.uk/professional-services/student-conduct-appeals/non-academic-misconduct-disciplinary-outcomes");
  assert.equal(sources.get("asher-2008").url, "https://d-scholarship.pitt.edu/concern/etds/3848cb15-2677-4725-aa2e-c001d05a7cd3");

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>The Reflective Essay Paradox: Niamh Grant, KCL and Prevent<\/h1>/);
  assert.match(html, /id="satire-clause"/);
  assert.match(html, /id="counterfactual"/);
  assert.match(html, /id="compulsory-reflection"/);
  assert.match(html, /id="kcl-disciplinary-outcomes"/);
  assert.match(html, /id="foi-practice-drafts"/);
  assert.match(html, /id="behaviour-or-belief"/);
  assert.match(html, /id="evaluating-effectiveness"/);
  assert.ok(p.highlights.some((h) => h.target === "evaluating-effectiveness"));
  assert.match(p.summary, /evaluates the effectiveness of reflective essays as a disciplinary penalty/);
  assert.equal((p.summary_links ?? []).some((l) => l.url.endsWith("#evaluating-effectiveness")), true);
  const evalEntry = p.sections.flatMap((s) => s.entries).find((e) => e.id === "evaluating-effectiveness");
  assert.match(evalEntry.title, /How would a university know the penalty had worked/);
  assert.match(JSON.stringify(evalEntry), /question 12/);
  assert.match(JSON.stringify(evalEntry), /has not found a published King/);
  assert.ok(html.includes("https://www.kcl.ac.uk/professional-services/student-conduct-appeals/non-academic-misconduct-disciplinary-outcomes"));
  assert.doesNotMatch(html, /utm_source=chatgpt/);
  for (const href of ["speech-offences", "acquittal-legal-certainty-paradox", "collateral-purpose"]) assert.ok(html.includes(`href="/research/${href}/"`), href);
  const firstCitations = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(firstCitations, p.sources.map((_, i) => i + 1));

  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.find((t) => t.id === id).kind, "study");
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt"]) assert.ok((await read(file)).includes(`/research/${id}/`), file);

  const speech = await json("data/profiles/speech-offences.json");
  assert.ok((speech.related ?? []).some((r) => r.id === id));
  const acq = await json("data/profiles/acquittal-legal-certainty-paradox.json");
  assert.ok((acq.related ?? []).some((r) => r.id === id));
});

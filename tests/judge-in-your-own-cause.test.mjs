import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "judge-in-your-own-cause";
const title = "Judge in Your Own Cause? Who Decides Whether a Judge Is Biased";

test("judge in your own cause: convention, Porter test, appeal, models, registers and limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.title, title);
  assert.match(p.summary, /makes no finding that any judge in any case was biased or should have recused/);
  for (const r of ["who-decides-the-defence", "frameworks-of-truth", "who-is-watching-the-watchdogs", "collateral-purpose", "hypothetical-reader", "who-holds-the-conscience"]) {
    assert.ok(p.related.some((x) => x.id === r), r);
  }

  const blob = JSON.stringify(p);
  assert.doesNotMatch(blob, /Review log|Corrections log|confirmed by/);
  assert.match(blob, /it is conventional for applications for recusal on the basis of apparent bias to be heard by the very judge in question/);
  assert.match(blob, /Neither side before us commented on the appropriateness of that convention/);
  assert.match(blob, /The question is whether the fair-minded and informed observer, having considered the facts, would conclude that there was a real possibility that the tribunal was biased/);
  assert.match(blob, /unlikely to be helpful/);
  assert.match(blob, /no man is to be a judge in his own cause should be held sacred/);
  assert.match(blob, /manifestly and undoubtedly be seen to be done/);
  assert.match(blob, /there is now no difference between the common law test of bias and the requirements under Article 6/);
  assert.match(blob, /Inconvenience, costs and delay do not, however, count/);
  assert.match(blob, /with extreme reluctance/);
  assert.match(blob, /Individual Justices, rather than the Court, decide recusal issues/);
  assert.match(blob, /ohne dessen Mitwirkung/);
  assert.match(blob, /not appropriate or feasible to publish a Register of Interests/);
  assert.match(blob, /10 September 2026/);
  assert.match(blob, /Bias in a judge’s decision-making/);
  assert.match(blob, /Civil Justice Council/);
  assert.match(blob, /That sentence is not a quotation from a judgment or from the Guide/);
  assert.doesNotMatch(blob, /Gersamia/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of ["the-question", "the-maxim", "two-tracks", "the-test", "who-decides", "not-discretionary", "the-paradox", "justifications", "two-models", "comparative", "registers", "how-to", "residual", "limits"]) {
    assert.ok(sections.has(s), s);
  }
  assert.ok(sections.get("justifications").entries[0].table.rows.length >= 6);
  assert.ok(sections.get("two-models").entries[0].table.rows.length >= 6);
  assert.equal(sections.get("how-to").entries[0].table.columns.length, 3);

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("resolution").url, "https://caselaw.nationalarchives.gov.uk/ewca/civ/2013/1515");
  assert.equal(sources.get("porter").url, "https://publications.parliament.uk/pa/ld200102/ldjudgmt/jd011213/magill-5.htm");
  assert.equal(sources.get("pinochet").url, "https://publications.parliament.uk/pa/ld199899/ldjudgmt/jd990115/pino01.htm");
  assert.equal(sources.get("awg").url, "https://caselaw.nationalarchives.gov.uk/ewca/civ/2006/6");
  assert.equal(sources.get("otkritie").url, "https://caselaw.nationalarchives.gov.uk/ewca/civ/2014/1315");
  assert.equal(sources.get("zpo45").url, "https://www.gesetze-im-internet.de/zpo/__45.html");
  assert.equal(sources.get("jcio").url, "https://www.complaints.judicialconduct.gov.uk/what_can_i_complaint_about/");

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, new RegExp(`<h1>${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h1>`));
  assert.match(html, /id="satire-clause"/);
  for (const href of ["who-decides-the-defence", "who-is-watching-the-watchdogs", "frameworks-of-truth", "collateral-purpose"]) {
    assert.ok(html.includes(`href="/research/${href}/"`), href);
  }
  const firstCitations = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(firstCitations, p.sources.map((_, i) => i + 1));

  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.find((t) => t.id === id).kind, "study");
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt"]) {
    assert.ok((await read(file)).includes(`/research/${id}/`), file);
  }

  for (const other of ["who-decides-the-defence", "frameworks-of-truth", "who-is-watching-the-watchdogs", "collateral-purpose", "hypothetical-reader", "who-holds-the-conscience"]) {
    const o = await json(`data/profiles/${other}.json`);
    assert.ok((o.related ?? []).some((r) => r.id === id), other);
  }
});

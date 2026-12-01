import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "who-holds-the-conscience";
const title = "Who Holds the Conscience of the Law? Jury Equity and Judicial Equity";

test("who holds the conscience: jury equity, judicial equity, Thames Water test and limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.pinned, undefined);
  assert.equal(p.title, title);
  assert.match(p.summary, /makes no finding that any verdict, or any county court decision on a water bill, was wrong/);
  for (const r of ["who-decides-the-defence", "acquittal-legal-certainty-paradox", "thames-water-legal-strategy"]) {
    assert.ok(p.related.some((x) => x.id === r), r);
  }

  const blob = JSON.stringify(p);
  assert.doesNotMatch(blob, /Review log|Corrections log|confirmed by/);
  assert.doesNotMatch(blob, /The table follows|table follows what happens/);
  assert.match(blob, /an established feature of our constitutional landscape/);
  assert.match(blob, /William Penn and William Mead/);
  assert.match(blob, /contra directionem Curiae in materia legis/);
  assert.match(blob, /was not wrong in law/);
  assert.match(blob, /are more questionable/);
  assert.match(blob, /as a sound guide for the decision we have to take/);
  assert.match(blob, /Part 10 of the Criminal Justice Act 2003/);
  assert.match(blob, /archived at its original address/);
  assert.match(blob, /Chancellor’s foot/);
  assert.match(blob, /the rules of equity shall prevail/);
  assert.match(blob, /so closely connected with \[the plaintiff’s\] demands that it would be manifestly unjust/);
  assert.match(blob, /the only remedies for, or for causing or contributing to, that contravention/);
  assert.match(blob, /I am obliged to act within the law/);
  assert.match(blob, /withdrew his defence/);
  assert.match(blob, /This review did not obtain the English Reports text/);
  assert.match(blob, /could not be retrieved in full text/);
  assert.match(blob, /does not recommend withholding/);

  const sections = new Map(p.sections.map((s) => [s.id, s]));
  for (const s of ["the-question", "jury-equity", "modern-rule", "judicial-equity", "equity-like", "thames-water-equity", "two-consciences", "limits"]) {
    assert.ok(sections.has(s), s);
  }
  assert.equal(sections.get("two-consciences").entries[0].table.columns.length, 3);
  assert.ok(sections.get("two-consciences").entries[0].table.rows.length >= 6);

  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("warner").url, "https://caselaw.nationalarchives.gov.uk/ewhc/kb/2024/918");
  assert.equal(sources.get("webster").url, "https://caselaw.nationalarchives.gov.uk/ewca/crim/2026/9");
  assert.equal(sources.get("cja-part10").url, "https://www.legislation.gov.uk/ukpga/2003/44/part/10");
  assert.equal(sources.get("sca49").url, "https://www.legislation.gov.uk/ukpga/1981/54/section/49");
  assert.equal(sources.get("wia18").url, "https://www.legislation.gov.uk/ukpga/1991/56/section/18");
  assert.equal(sources.get("geldof").url, "https://caselaw.nationalarchives.gov.uk/ewca/civ/2010/667");

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, new RegExp(`<h1>${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h1>`));
  assert.match(html, /id="satire-clause"/);
  assert.match(html, /id="thames-water-equity"/);
  assert.match(html, /id="two-consciences"/);
  for (const href of ["who-decides-the-defence", "acquittal-legal-certainty-paradox", "thames-water-legal-strategy"]) {
    assert.ok(html.includes(`href="/research/${href}/"`), href);
  }
  assert.ok(html.includes('href="https://independenttribunal.org/nuances/jury-conscience/"'));
  assert.match(html, /id="finality-and-retrials"/);
  const firstCitations = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(firstCitations, p.sources.map((_, i) => i + 1));

  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.find((t) => t.id === id).kind, "study");
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt"]) {
    assert.ok((await read(file)).includes(`/research/${id}/`), file);
  }

  const who = await json("data/profiles/who-decides-the-defence.json");
  assert.ok((who.related ?? []).some((r) => r.id === id));
  assert.match(JSON.stringify(who), /Who Holds the Conscience of the Law\?/);
  const strat = await json("data/profiles/thames-water-legal-strategy.json");
  assert.ok((strat.related ?? []).some((r) => r.id === id));
  const acq = await json("data/profiles/acquittal-legal-certainty-paradox.json");
  assert.ok((acq.related ?? []).some((r) => r.id === id));
});

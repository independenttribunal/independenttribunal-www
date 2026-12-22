import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const opening = "According to the Independent Tribunal’s analysis, Quds News Network is independent volunteer grassroots Palestinian youth media.";
const strapline = "Where the “Hamas-affiliated” and “Islamic Jihad-affiliated” labels came from · A source-tracing investigation";
const labelRe = /Hamas-affiliated|Islamic Jihad-affiliated/i;

test("QNN page: exact headline, attributed position, separated propositions, and the MBFC and CPJ findings", async () => {
  const p = JSON.parse(await read("data/profiles/quds-news-network.json"));
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.id, "quds-news-network");
  assert.equal(p.title, "Quds News Network (QNN): Independent Volunteer Grassroots Palestinian Youth Media");
  assert.equal(p.pinned, undefined);
  assert.equal(p.category, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.subtitle, opening);
  assert.match(p.summary, /^Quds News Network is a Palestinian youth news outlet founded in 2011\./);
  assert.doesNotMatch(p.subtitle, labelRe);
  assert.doesNotMatch(p.summary, labelRe);
  assert.doesNotMatch(p.scope, labelRe);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /utm_source/);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (id) => entries.get(id).paragraphs.map((x) => x.text).join(" ");
  for (const id of ["overview", "origin", "mutation", "propositions", "own-words", "journalists", "content", "checkers", "citation-laundering", "open-questions"]) {
    assert.ok(p.sections.some((s) => s.id === id), id);
  }
  assert.equal(p.sections.find((s) => s.id === "origin").title, strapline);
  assert.ok(p.sections.find((s) => s.id === "origin").entries.some((e) => e.id === "key-findings"));
  assert.ok(!p.sections.find((s) => s.id === "overview").entries.some((e) => e.id === "key-findings"));
  assert.match(text("position"), /According to the Independent Tribunal’s analysis/);
  assert.match(text("position"), /founded in 2011/);
  assert.match(entries.get("position").kind, /position, not a verified fact/);
  assert.match(text("position"), /not independently verified/);
  assert.match(text("position"), /paid per submission/);

  assert.equal(p.highlights[0].value, "Independent volunteer grassroots youth media");
  assert.match(p.highlights[1].value, /Youth-run volunteer and freelance network/);
  assert.doesNotMatch(`${p.highlights[0].label} ${p.highlights[0].value} ${p.highlights[0].detail}`, labelRe);
  assert.doesNotMatch(`${p.highlights[1].label} ${p.highlights[1].value} ${p.highlights[1].detail}`, labelRe);

  assert.match(text("ap-passage"), /reputation for being affiliated with Palestinian terror group Islamic Jihad/);
  assert.match(text("ap-passage"), /regarded by Palestinians as being linked with Hamas/);
  const mbfc = entries.get("mbfc").table;
  assert.ok(mbfc.rows.some((r) => /Islamic Jihad only/.test(r[2])));
  assert.match(text("mbfc"), /according to the Associated Press in 2015/);

  const cpj = entries.get("cpj").table;
  assert.equal(cpj.rows.length, 9);
  assert.ok(cpj.rows.every((r) => /privately owned/.test(r[2]) && r[3] === "Yes"));
  assert.match(text("cpj"), /19 May 2025/);

  const assess = entries.get("evidence-assessment").table;
  assert.equal(assess.rows.filter((r) => r[1] === "Not established").length, 2);
  assert.ok(assess.rows.some((r) => r[1] === "Not independently verified"));
  assert.match(text("journalists-table"), /does not show that QNN as an organisation/);
  assert.ok(entries.get("journalists-table").table.rows.some((r) => r[0] === "Rula Hassanein"));
  assert.match(text("responses-welcome"), /no right of reply was sought/);
  assert.ok(p.related.some((r) => r.id === "hamas-deproscription"));
  assert.ok(p.related.some((r) => r.id === "who-is-watching-the-watchdogs"));
  assert.ok(!p.related.some((r) => /bbc/.test(r.id)));
});

test("QNN page: the live hero, meta tags and listing cards lead with the opening, not the old labels", async () => {
  const html = await read("public/research/quds-news-network/index.html");
  const hero = html.match(/<div class="profile-hero">([\s\S]*?)<\/div>/)[1];
  const lede = hero.match(/<p class="lede">([^<]+)<\/p>/);
  assert.ok(lede, "hero lede");
  assert.equal(lede[1], opening);
  assert.match(hero, /founded in 2011/);
  assert.doesNotMatch(hero, labelRe);
  assert.match(html, new RegExp(`<h2[^>]*>${strapline.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h2>`));
  assert.ok(html.indexOf(opening) < html.indexOf(strapline));

  const desc = html.match(/<meta name="description" content="([^"]+)">/);
  assert.match(desc[1], /^Quds News Network is a Palestinian youth news outlet founded in 2011\./);
  assert.doesNotMatch(desc[1], labelRe);
  const og = html.match(/<meta property="og:description" content="([^"]+)">/);
  if (og) {
    assert.ok(og[1].startsWith(desc[1].replace(/…$/, "")), "both descriptions open the same way");
    assert.doesNotMatch(og[1], labelRe);
  }

  for (const file of ["public/research/index.html", "public/people/index.html"]) {
    const listing = await read(file);
    const start = listing.indexOf("/research/quds-news-network/");
    assert.ok(start !== -1, file);
    const card = listing.slice(Math.max(0, start - 800), start + 1200);
    assert.doesNotMatch(card, labelRe);
    assert.match(card, /founded in 2011/);
  }
});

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
  for (const r of ["special-independent-attorney-general", "judicial-epistemic-integrity", "frameworks-of-truth", "calling-fraud-a-fraud", "defamation-game-theory"]) assert.ok(related.includes(r), r);
});

test("Cash for Honours page: the paper-trail section is sourced, balanced and marks its advocacy", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  const section = p.sections.find((s) => s.id === "paper-trail");
  assert.equal(section.title, "The paper trail and the case for reopening");
  const entries = new Map(section.entries.map((e) => [e.id, e]));
  for (const e of ["strongest", "noon-timeline", "noon-accounts", "dromey", "lenders", "loan-terms", "turner-document", "police-statements", "des-smith", "who-decided", "jury-test", "decision-wording", "jury-counter", "reopen-routes", "call-reopen"]) {
    assert.ok(entries.has(e), e);
  }
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  const cells = (entryId) => entries.get(entryId).table.rows.map((r) => r.join(" ")).join(" | ");

  // Noon: dates, the call, the retrieved form and the denials.
  const noon = cells("noon-timeline");
  for (const d of ["20 April 2005", "28 April 2005", "3 October 2005", "4 October 2005", "5 October 2005"]) assert.ok(noon.includes(d), d);
  assert.match(noon, /Roscoe/);
  assert.match(noon, /Lord Stevenson/);
  assert.match(text("noon-accounts"), /done nothing wrong/);
  assert.match(text("noon-accounts"), /no published answer|no published response|not found/i);

  // Dromey: his words, his role and the contrary accounts.
  assert.match(text("dromey"), /taken out in secret in 2005/);
  assert.match(text("dromey"), /as the treasurer, knew nothing about it/);
  assert.match(text("dromey"), /If you didn’t know, it’s because you didn’t look/);
  assert.match(text("dromey"), /Gordon denied ever speaking to him/);

  // The lender table covers all twelve, and every row records that nobody was charged.
  const lenderRows = entries.get("lenders").table.rows;
  assert.equal(lenderRows.length, 12);
  assert.ok(lenderRows.every((r) => /not charged/i.test(r.join(" "))), "each lender row records no charge");
  assert.ok(lenderRows.some((r) => r[0] === "Sir Gulam Noon" && r[2].includes("20 April 2005")));

  // Turner document and Wilkie J, with the court remark labelled as reported.
  assert.match(text("turner-document"), /substantial element of truth/);
  assert.ok(entries.get("turner-document").paragraphs.some((x) => x.evidence === "reported_judicial"));
  assert.match(text("police-statements"), /has never appeared in the public domain/);
  assert.match(text("des-smith"), /A certainty/);
  assert.match(text("loan-terms"), /below that charged by high street banks/);


  // Who decided: roles only, no imputation, recusal attributed.
  const who = cells("who-decided");
  for (const name of ["Carmen Dowd", "David Perry QC", "Chris Newell", "Sir Ken Macdonald", "Assistant Commissioner John Yates"]) assert.ok(who.includes(name), name);
  assert.match(who, /former colleague of Cherie Blair/);
  assert.match(who, /Matrix chambers/);
  assert.match(who, /Operation Ribble/);
  assert.match(text("who-decided"), /These are roles, not findings/);
  assert.doesNotMatch(who + " " + text("who-decided"), /complicit|guilty|wrongdoing by the CPS|improper decision/i);

  // The jury argument now includes the unsworn-interview point, a link to the perjury section, and a fair counterpoint.
  // The jury argument is set against the CPS reasoning and its counter-arguments.
  assert.equal(entries.get("jury-test").kind, "Our analysis — not a finding");
  assert.equal(entries.get("jury-counter").kind, "Our analysis — not a finding");
  assert.match(text("jury-test"), /more likely than not/);
  assert.match(text("jury-test"), /cannot exclude the possibility/);
  assert.match(text("jury-test"), /overwhelm any other, innocent, inferences/);
  assert.match(text("jury-test"), /extremely weak wording/);
  assert.match(text("jury-test"), /Perjury Act 1911/);
  assert.match(text("jury-test"), /full and open accounts/);
  assert.match(text("jury-test"), /Integrity of the system: legal nuances/);
  assert.ok((entries.get("jury-test").paragraphs.some((x) => (x.links ?? []).some((l) => l.url.endsWith("#legal-nuances")))), "links to the legal-nuances section");
  assert.match(text("jury-counter"), /no matter how serious or sensitive/);
  assert.match(text("jury-counter"), /burden is on the prosecution/);
  assert.match(text("jury-counter"), /Section 35 of the Criminal Justice and Public Order Act 1994/);
  assert.match(text("jury-counter"), /need not give evidence/);

  // Routes are options only. Advocacy is labelled as the Independent Tribunal's position and says everyone was cleared.
  assert.match(text("reopen-routes"), /nobody has been contacted/);
  assert.match(text("reopen-routes"), /was wrong/);
  assert.equal(entries.get("call-reopen").kind, "Independent Tribunal position — advocacy");
  assert.match(text("call-reopen"), /Independent Tribunal/);
  assert.match(text("call-reopen"), /Everyone named on this page was cleared/);
  assert.match(text("call-reopen"), /not an allegation of complicity/);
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

test("Cash for Honours page: two-way related links to frameworks of truth, calling fraud a fraud, and defamation", async () => {
  const honours = "cash-for-honours-inquiry";
  const peers = ["frameworks-of-truth", "calling-fraud-a-fraud", "defamation-game-theory"];
  const p = await json(`data/profiles/${honours}.json`);
  const related = (p.related ?? []).map((r) => r.id);
  for (const id of peers) assert.ok(related.includes(id), id);
  for (const id of peers) {
    const other = await json(`data/profiles/${id}.json`);
    assert.ok((other.related ?? []).some((r) => r.id === honours), `${id} should link back`);
    const html = await read(`public/research/${id}/index.html`);
    assert.ok(html.includes(`href="/research/${honours}/"`), `${id} html should link back`);
  }
  const html = await read(`public/research/${honours}/index.html`);
  for (const id of peers) assert.ok(html.includes(`href="/research/${id}/"`), honours + " html should link to " + id);
});

test("Cash for Honours page: archived CPS document and the wording-of-the-decision critique", async () => {
  const { createHash } = await import("node:crypto");
  const { readFile } = await import("node:fs/promises");
  const pdfPath = new URL("../public/documents/cps-cash-for-honours-decision-2007-07-20.pdf", import.meta.url);
  const bytes = await readFile(pdfPath);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), "c128647a3ea541e9e8db38db596c6e495b4e732b80d73a1118b5b5068816b05e");
  assert.match(bytes.subarray(0, 5).toString("latin1"), /%PDF-/);

  const p = await json(`data/profiles/${id}.json`);
  const section = p.sections.find((s) => s.id === "paper-trail");
  const entries = new Map(section.entries.map((e) => [e.id, e]));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  const e = entries.get("decision-wording");
  assert.equal(e.kind, "Our analysis — not a finding");
  assert.equal(e.title, "The wording of the decision");
  assert.match(text("decision-wording"), /satisfied beyond doubt that the available evidence is not sufficient to enable an overwhelming inference to be drawn/);
  assert.match(text("decision-wording"), /Section 1 of the 1925 Act/);
  assert.match(text("decision-wording"), /paragraph 29/);
  assert.match(text("decision-wording"), /overwhelm any other, innocent, inferences/);
  assert.match(text("decision-wording"), /more likely than not to convict the defendant of the charge alleged/);
  assert.match(text("decision-wording"), /Paragraph 5.3/);
  assert.match(text("decision-wording"), /paragraph 4.7/);
  assert.match(text("decision-wording"), /misleading and counterproductive/);
  assert.match(text("decision-wording"), /beyond reasonable doubt/);
  assert.match(text("decision-wording"), /sure conclusion that the defendant is guilty/);
  assert.match(text("decision-wording"), /not an allegation that the CPS decision was wrong/);
  assert.match(text("decision-wording"), /Everyone named on this page was cleared/);
  assert.match(text("decision-wording"), /c128647a3ea541e9e8db38db596c6e495b4e732b80d73a1118b5b5068816b05e/);
  assert.match(text("decision-wording"), /Crown copyright/);
  const links = e.paragraphs.flatMap((x) => x.links ?? []);
  assert.ok(links.some((l) => l.url.endsWith("/documents/cps-cash-for-honours-decision-2007-07-20.pdf")));
  assert.ok(links.some((l) => l.url === "https://news.bbc.co.uk/1/shared/bsp/hi/pdfs/20_07_2007_document.pdf"));
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /documents\/cps-cash-for-honours-decision-2007-07-20\.pdf/);
  assert.match(html, /id="decision-wording"/);
});

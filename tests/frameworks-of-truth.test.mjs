import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import test from "node:test";
import { validateProfile, profileText } from "../scripts/profiles.mjs";

const id = "frameworks-of-truth";
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

test("truth framework's title matches its argument and separates findings, incentives and proposals", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.title, "Frameworks of truth: what does the system reward?");
  assert.equal(p.category, "legal-study");
  assert.match(p.scope, /not the later confession/);
  assert.match(p.status_note, /Disbarred and the finding as Final/);
  assert.match(p.status_note, /not found a published appeal decision/);
  const entries = new Map(p.sections.flatMap((s) => s.entries).map((entry) => [entry.id, entry]));
  const text = (entry) => entries.get(entry).paragraphs.map((p) => p.text).join(" ");
  assert.match(text("register-record"), /Core Duty 3/);
  assert.ok(!entries.has("editorial-method"), "no editing log on the published page");
  assert.match(text("existing-mitigation"), /already lists prompt self-reporting/);
  assert.match(text("our-incentive-argument"), /narrower than saying it received no weight/);
  assert.match(text("counterargument"), /did not relieve the tribunal/);
  assert.match(text("satire-not-a-loophole"), /cease acting without revealing/);
  assert.match(entries.get("five-labels").kind, /not an existing legal classification/);
  assert.deepEqual(entries.get("five-labels").table.rows.map((r) => r[0]), ["Asserted", "Signed", "Supported", "Checked", "Found"]);
});

test("all four images match the reviewed files, are named by case number and carry transcripts", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const review = await json("data/reviews/frameworks-of-truth.json");
  const html = await read(`public/research/${id}/index.html`);
  assert.equal(p.artworks.length, 4);
  for (const art of p.artworks) {
    const bytes = await readFile(new URL(`../public${art.src}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), review.input.images.find((a) => a.src === art.src).sha256);
    const start = html.indexOf(`<section class="profile-section" id="${art.after_section}">`);
    const end = html.indexOf("</section>", start);
    const position = html.indexOf(`<img src="${art.src}"`);
    assert.ok(position > start && position < end, art.after_section);
    assert.equal(html.split(`<img src="${art.src}"`).length - 1, 1);
    assert.ok(art.alt && art.caption && art.transcript);
    assert.match(art.src, /^\/images\/(case-2024-1532-|misleading-)/);
    assert.doesNotMatch(art.caption, /user-supplied|reproduced unchanged/i);
    assert.ok(profileText({ ...p, url: `/research/${id}/` }).includes(art.transcript));
    if (art.src.endsWith(".png")) {
      assert.equal(bytes.readUInt32BE(16), art.width);
      assert.equal(bytes.readUInt32BE(20), art.height);
    }
  }
  assert.equal((html.match(/<summary>Read the image text<\/summary>/g) ?? []).length, 4);
  assert.match(html, /href="\/images\/misleading-professional-rules.jpg" target="_blank" rel="noopener noreferrer"/);
});

test("truth framework has ordered source links and appears in discovery and machine exports", async () => {
  const p = await json(`public/data/profiles/${id}.json`);
  const html = await read(`public/research/${id}/index.html`);
  const numbers = [...new Set([...html.matchAll(/aria-label="Source (\d+):/g)].map((m) => Number(m[1])))];
  assert.deepEqual(numbers, p.sources.map((_, i) => i + 1));
  const anchors = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(anchors).size, anchors.length);
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(anchors.includes(m[1]), m[1]);
  for (const file of ["public/research/index.html", "public/sitemap.xml", "public/llms.txt", "public/llms-full.txt"]) assert.ok((await read(file)).includes(`/research/${id}/`), file);
  assert.equal((await json("public/data/tiles.json")).tiles.find((t) => t.id === id).kind, "study");
  for (const section of p.sections) for (const entry of section.entries) for (const para of entry.paragraphs) for (const ref of para.sources) assert.ok(ref.url && ref.title && ref.publisher);
  assert.ok((await read("public/llms-full.txt")).includes("Label: Checked"));
  assert.equal(p.artworks.length, 4);
});

test("section artwork rejects missing transcripts, unsafe paths and nonexistent placement", async () => {
  const p = await json(`data/profiles/${id}.json`);
  for (const mutate of [
    (p) => { p.artworks = {}; },
    (p) => { p.artworks[0].after_section = "absent"; },
    (p) => { p.artworks[0].transcript = ""; },
    (p) => { p.artworks[0].src = "/images/../private.png"; },
    (p) => { p.artworks[0].width = 0; },
  ]) {
    const copy = structuredClone(p);
    mutate(copy);
    assert.throws(() => validateProfile(copy, (message) => { throw new Error(message); }));
  }
});

test("the implication and silence section keeps hypotheticals and reported cases labelled", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const section = p.sections.find((s) => s.id === "implication");
  assert.ok(section, "implication section present");
  const entries = new Map(section.entries.map((e) => [e.id, e]));
  const text = (eid) => entries.get(eid).paragraphs.map((x) => x.text).join(" ");
  assert.match(entries.get("landlord-lodger").kind, /^Hypothetical/);
  assert.match(entries.get("spice-girls").kind, /as reported/);
  assert.match(text("ivey-edge-sorting"), /not whether Mr Ivey thought of it as cheating/);
  assert.match(text("ivey-edge-sorting"), /not convicted/);
  assert.match(text("landlord-lodger"), /only or principal home/);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  for (const sid of ["fraud-act-s2", "fraud-act-s3", "wia-144", "wia-61", "wia-sch4a"]) assert.match(sources.get(sid).url, /^https:\/\/www\.legislation\.gov\.uk\//);
  for (const rid of ["thames-water", "calling-fraud-a-fraud"]) assert.ok(p.related.some((r) => r.id === rid), rid);
});

test("Ivey: the casino's naivety is answered from the trial judgment", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const entry = p.sections.find((s) => s.id === "implication").entries.find((e) => e.id === "ivey-edge-sorting");
  const paras = entry.paragraphs;
  const naive = paras.find((x) => /could have protected itself/.test(x.text));
  assert.ok(naive, "immaterial-protection quote present");
  assert.ok(naive.sources.some((s) => s.id === "ivey-trial"));
  const reading = paras.find((x) => /^Our reading/.test(x.text));
  assert.match(reading.text, /reportedly settled/);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.match(sources.get("ivey-trial").url, /^https:\/\/caselaw\.nationalarchives\.gov\.uk\/ewhc\/qb\/2014\/3394$/);
});

test("Robinson v Murphy is tied to the standard of proof, quoting the judgment and not calling it a finding of lying", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const entry = p.sections.find((s) => s.id === "framework").entries.find((e) => e.id === "robinson-v-murphy");
  const text = entry.paragraphs.map((x) => x.text).join(" ");
  assert.match(text, /The judge did not find that Mr Robinson was lying/);
  assert.match(text, /did not come across to me as an obviously evasive or dishonest witness/);
  assert.match(text, /these reasonable doubts as to Mr Robinson’s liability for contempt/);
  assert.match(text, /“beyond improbable” was part of a submission, not a finding/);
  assert.match(text, /does not apply the civil standard, the balance of probabilities/);
  assert.ok(entry.paragraphs.some((x) => x.links?.some((l) => l.url === "https://independenttribunal.org/research/robinson-v-murphy/")));
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /href="https:\/\/independenttribunal\.org\/research\/robinson-v-murphy\/"[^>]*>Robinson v Murphy<\/a> page/);
});

test("both Freedom of Information requests about training materials are recorded with links and status", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const section = p.sections.find((s) => s.id === "foi-requests");
  assert.ok(section, "FOI section present");
  assert.ok(p.sections.findIndex((s) => s.id === "foi-requests") < p.sections.findIndex((s) => s.id === "process"));
  const rows = section.entries.find((e) => e.id === "foi-training-materials").table.rows;
  assert.deepEqual(rows.map((r) => r[0]), ["Ministry of Justice", "Legal Services Board"]);
  assert.ok(rows.every((r) => r[1] === "25 November 2026"));
  assert.match(rows[0][2], /because you have not provided your full name/);
  assert.match(rows[1][2], /20261125-01/);
  const sources = new Map(p.sources.map((s) => [s.id, s]));
  assert.equal(sources.get("foi-moj").url, "https://www.whatdotheyknow.com/request/training_materials_about_framewo");
  assert.equal(sources.get("foi-lsb").url, "https://www.whatdotheyknow.com/request/training_materials_about_framewo_2");
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /href="https:\/\/www\.whatdotheyknow\.com\/request\/training_materials_about_framewo"[^>]*>Ministry of Justice request on WhatDoTheyKnow<\/a>/);
  assert.match(html, /href="https:\/\/www\.whatdotheyknow\.com\/request\/training_materials_about_framewo_2"[^>]*>Legal Services Board request on WhatDoTheyKnow<\/a>/);
  assert.doesNotMatch(html, /Independent Tribunal view/);
});

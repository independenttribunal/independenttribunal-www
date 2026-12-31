import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "bbc-is-complicit";
const oldPath = "bbc-israel-coverage-review";

test("BBC is complicit: headline, labelled opinion first, sourced record after, section order", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.id, id);
  assert.equal(p.title, "BBC is complicit");
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.deepEqual(p.sections.map((s) => s.id), [
    "assessment", "independent-reporting", "cfmm", "double-down-news", "raffi-berg", "berg-v-jones", "staff-letter",
    "editorial-bias-2025", "bbc-review", "pompeo", "gaza-context", "bbc-article-case-studies", "limits", "satirical-commentary",
  ]);
  const a = p.sections[0];
  assert.match(a.intro, /opinion/i);
  assert.match(a.intro, /Mars Robertson and the Independent Tribunal/);
  assert.match(a.intro, /not a universally agreed conclusion/);
  assert.ok(a.entries.every((e) => e.kind === "Independent Tribunal assessment"));
  const text = JSON.stringify(a);
  assert.match(text, /“BBC is complicit\.”/);
  assert.match(text, /one of the biggest enablers of the genocide/);
  assert.match(text, /It is sad, because the BBC is widely considered reputable and trustworthy, especially in the UK/);
  assert.match(text, /Their complicity is sickening to the core/);
  assert.match(text, /perfect example of DARVO/);
  assert.match(text, /BBC rejects allegations of bias/);
  assert.match(text, /no court has made such a finding/);
  assert.match(text, /not a claim about the motives/);
  assert.match(p.reader_notice, /opinion of Mars Robertson and the Independent Tribunal/);
  assert.match(p.reader_notice, /The BBC rejects allegations of bias/);
  // the sourced sections hold only sourced paragraphs, apart from the limits note and the satire
  for (const s of p.sections.slice(1)) {
    if (s.id === "limits" || s.id === "satirical-commentary" || s.id === "bbc-article-case-studies") continue;
    for (const e of s.entries) for (const para of e.paragraphs) assert.ok(para.sources.length, `${e.id} paragraph needs a source`);
  }
  assert.ok(!p.sections.some((s) => s.id === "it-position"));
  assert.doesNotMatch(JSON.stringify(p), /\bthe Tribunal\b/);
  assert.doesNotMatch(JSON.stringify(p), /Corrections log|Review log|Version history|Procedural own goal/i);
  assert.doesNotMatch(JSON.stringify(p), /beyond unthinkable/);
});

test("BBC is complicit: links to Dispatches, Owen Jones and DARVO", async () => {
  const p = await json(`data/profiles/${id}.json`);
  for (const r of ["dispatches-britains-gaza-secrets-exposed", "owen-jones", "darvo"]) assert.ok(p.related.some((x) => x.id === r), r);
  const links = JSON.stringify(p);
  assert.match(links, /\/research\/darvo\//);
  assert.match(links, /\/research\/owen-jones\//);
});

test("BBC is complicit: CfMM figures are attributed, caveated and paired with the BBC response", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const cfmm = JSON.stringify(p.sections.find((s) => s.id === "cfmm"));
  assert.match(cfmm, /Despite Gaza suffering 34x more casualties than Israel, BBC gave Israeli deaths 33 times more coverage per fatality/);
  assert.match(cfmm, /279 Palestinians vs 201 Israelis/);
  assert.match(cfmm, /3,873 BBC online articles and 32,092 TV and radio segments/);
  assert.match(cfmm, /7 October 2023 to 6 October 2024/);
  assert.match(cfmm, /42,010 Palestinians and 1,246 Israelis/);
  assert.match(cfmm, /reliance on AI/);
  assert.match(cfmm, /counting words/);
  assert.match(cfmm, /Muslim Council of Britain/);
  assert.ok(p.sources.some((s) => s.url === "https://cfmm.org.uk/resource/bbc-on-gaza-israel-one-story-double-standards/"));
  assert.match(cfmm, /almost four times more often/);
  assert.match(cfmm, /almost 18 times more/);
  // the CfMM finding is the first study in the sourced record, after the independent reporting links
  assert.equal(p.sections[2].id, "cfmm");
});

test("BBC is complicit: Double Down News, then Berg clip and MintPress, then the rest; Berg v Jones is an interim ruling", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const ddn = p.sections.find((s) => s.id === "double-down-news");
  assert.match(ddn.intro, /Richard Sanders/);
  assert.match(ddn.intro, /opinion/);
  assert.equal(ddn.entries[0].video.id, "2ROBqQGhHsE");
  const berg = p.sections.find((s) => s.id === "raffi-berg");
  assert.deepEqual(berg.entries.map((e) => e.id), ["berg-clip", "mintpress", "dropsite"]);
  assert.match(JSON.stringify(berg), /does not claim that Berg or anyone at the BBC is a plant/);
  assert.match(JSON.stringify(berg), /Berg and the BBC deny the allegations/);
  const case_ = JSON.stringify(p.sections.find((s) => s.id === "berg-v-jones"));
  assert.match(case_, /\[2026\] EWHC 564 \(KB\)/);
  assert.match(case_, /Steyn/);
  assert.match(case_, /statement of opinion rather than fact/);
  assert.match(case_, /not a strike-out/);
  assert.match(case_, /interim finding rather than a final determination/);
  const letter = JSON.stringify(p.sections.find((s) => s.id === "staff-letter"));
  assert.match(letter, /performing PR for the Israeli government and military/);
  assert.match(letter, /had no formal role in any of the discussions or decisions/);
  const eb = JSON.stringify(p.sections.find((s) => s.id === "editorial-bias-2025"));
  assert.match(eb, /resigned/);
  assert.match(eb, /error of judgement/);
  assert.match(eb, /complete nonsense/);
  assert.match(eb, /criticism from all sides/);
  assert.ok(p.sources.some((s) => s.url === "https://en.wikipedia.org/wiki/2025_BBC_editorial_bias_allegations"));
  assert.match(JSON.stringify(p.sections.find((s) => s.id === "limits")), /No right of reply was sought/);
});

test("BBC is complicit: satire is labelled, last, and keeps the Procedural Own Goal graphic out", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const satire = p.sections.at(-1);
  assert.equal(satire.id, "satirical-commentary");
  assert.equal(satire.title, "Satirical commentary");
  assert.equal(satire.after_sources, true);
  assert.match(satire.intro, /^Satire\./);
  assert.match(satire.intro, /BBC as a public institution/);
  assert.match(satire.intro, /not a statement of fact/);
  assert.match(satire.intro, /the BBC rejects allegations of bias/);
  assert.ok(satire.entries.every((e) => e.kind === "Satirical commentary"));
  assert.equal(p.artworks.length, 1);
  const art = p.artworks[0];
  assert.equal(art.src, "/images/spin-of-the-year-bbc-satire.webp");
  assert.equal(art.after_entry, "satire-spin-of-the-year");
  assert.ok(satire.entries.some((e) => e.id === art.after_entry));
  assert.match(art.alt, /Spin of the Year/);
  assert.match(art.caption, /^Satire\./);
  assert.match(art.transcript, /PROPAGANDA AWARD/);
  assert.doesNotMatch(JSON.stringify(p), /procedural-own-goal|Alleged CIA and MOSSAD agent/i);
  await read("public/images/spin-of-the-year-bbc-satire.webp");
});

test("BBC is complicit: rendered page, satire after the source register, redirect from the old address", async () => {
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<h1>BBC is complicit<\/h1>/);
  assert.match(html, /This page draws only on publicly available sources and media reporting\./);
  assert.match(html, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/2ROBqQGhHsE"/);
  assert.match(html, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/9vA2e3RLAUM"/);
  assert.match(html, /profile-video profile-video-portrait/);
  assert.doesNotMatch(html, /<video/);
  assert.ok(html.indexOf('id="assessment"') < html.indexOf('id="cfmm"'));
  assert.ok(html.indexOf('id="cfmm"') < html.indexOf('id="double-down-news"'));
  assert.ok(html.indexOf('id="double-down-news"') < html.indexOf('id="raffi-berg"'));
  assert.ok(html.indexOf('id="raffi-berg"') < html.indexOf('id="staff-letter"'));
  assert.ok(html.indexOf('id="sources"') < html.indexOf('id="satirical-commentary"'));
  assert.match(html, /<img src="\/images\/spin-of-the-year-bbc-satire\.webp" alt="Satirical graphic headed “Spin of the Year”/);
  assert.match(html, /href="\/research\/darvo\/"/);
  assert.match(html, /href="\/research\/owen-jones\/"/);

  const old = await read(`public/research/${oldPath}/index.html`);
  assert.match(old, /<meta http-equiv="refresh" content="0; url=\/research\/bbc-is-complicit\/">/);
  assert.match(old, /<link rel="canonical" href="https:\/\/[^"]+\/research\/bbc-is-complicit\/">/);
  assert.match(old, /<meta name="robots" content="noindex">/);
  assert.match(old, /href="\/research\/bbc-is-complicit\/"/);

  const tiles = (await json("public/data/tiles.json")).tiles;
  assert.ok(tiles.find((t) => t.id === id), "tile exists");
  assert.ok(!tiles.find((t) => t.id === id).pinned, "not pinned");
  assert.ok(!tiles.some((t) => t.id === oldPath), "old id is not listed");
});

test("redirect_from is validated: only /research/<slug>/ addresses that do not collide with a page", async () => {
  const { validateProfile } = await import("../scripts/profiles.mjs");
  const p = await json(`data/profiles/${id}.json`);
  const errors = [];
  validateProfile({ ...p, redirect_from: ["/research/ok-old-name/"] }, (m) => errors.push(m));
  assert.deepEqual(errors, []);
  for (const bad of [[], ["https://example.com/"], ["/research/bbc-is-complicit/"], ["/other/old/"]]) {
    const e = [];
    validateProfile({ ...p, redirect_from: bad }, (m) => e.push(m));
    assert.ok(e.some((m) => /redirect_from/.test(m)), JSON.stringify(bad));
  }
});

test("BBC is complicit: Pompeo clip sits just before the Gaza context section, with the verified wording and its context", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const ids = p.sections.map((s) => s.id);
  assert.equal(ids[ids.indexOf("gaza-context") - 1], "pompeo");
  const sec_ = p.sections.find((s) => s.id === "pompeo");
  const sec = sec_;
  assert.match(sec.intro, /not evidence about the BBC/);
  const e = sec.entries[0];
  assert.equal(e.video.id, "9vA2e3RLAUM");
  assert.equal(e.video.orientation, "portrait");
  const text = e.paragraphs.map((x) => x.text).join(" ");
  assert.match(text, /they don’t write about the victims of Gaza, right\?”/);
  assert.match(text, /I should be a little more precise\. There were victims in Gaza/);
  assert.match(text, /Anadolu English on 14 January 2026/);
  assert.match(text, /MirYam Institute Israel Security Briefing/);
  assert.match(text, /Mediaite reported the remarks on 13 January 2026/);
  assert.ok(!p.sections.some((s) => s.id === "commentary"), "the old commentary section is gone");
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/9vA2e3RLAUM"/);
  assert.ok(html.indexOf('id="bbc-review"') < html.indexOf('id="pompeo-clip"'));
  assert.ok(html.indexOf('id="pompeo-clip"') < html.indexOf('id="gaza-context"'));
});

test("BBC is complicit: independent reporting box links the four primary pieces and the Owen Jones page", async () => {
  const html = await read(`public/research/${id}/index.html`);
  const box = html.slice(html.indexOf('id="independent-reporting"'), html.indexOf('id="cfmm"'));
  for (const href of [
    "https://www.youtube.com/watch?v=2ROBqQGhHsE",
    "https://www.mintpressnews.com/bbc-israel-coverage-raffi-berg-cia-mossad-links/288909/",
    "https://www.dropsitenews.com/p/bbc-civil-war-gaza-israel-biased-coverage",
    "/research/owen-jones/",
    "https://cfmm.org.uk/resource/bbc-on-gaza-israel-one-story-double-standards/",
    "https://institute.aljazeera.net/en/ajr/article/3250",
  ]) assert.ok(box.includes(`href="${href}"`), href);
  assert.match(box, /not a finding of the Independent Tribunal/);
  assert.match(box, /does not claim that Berg or anyone at the BBC is a plant/);
  assert.match(box, /The headline is MintPress News’s own characterisation/);
});

test("BBC coverage case studies: category lists the overview and the published case studies, and says the list is in progress", async () => {
  const c = await json("data/categories/bbc-coverage-case-studies.json");
  assert.equal(c.path, "/bbc-coverage-case-studies/");
  assert.equal(c.title, "BBC coverage case studies");
  assert.match(c.intro, /in progress/);
  assert.deepEqual(c.chapters.map((ch) => ch.href), ["/research/bbc-is-complicit/", "/research/bbc-muhammad-bhar-headline/", "/research/bbc-ghf-aid-site-crush/"]);
  const hub = await read("public/bbc-coverage-case-studies/index.html");
  assert.match(hub, /href="\/research\/bbc-is-complicit\/"/);
  assert.match(hub, /href="\/research\/bbc-muhammad-bhar-headline\/"/);
  assert.match(hub, /href="\/research\/bbc-ghf-aid-site-crush\/"/);
  const p = await json(`data/profiles/${id}.json`);
  const sec = p.sections.find((s) => s.id === "bbc-article-case-studies");
  assert.doesNotMatch(JSON.stringify(sec), /in progress/);
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /href="\/bbc-coverage-case-studies\/"/);
  assert.equal(p.pinned, undefined);
});

test("BBC case studies: opinion is labelled, headlines are attributed, sister-site links are disclosed", async () => {
  for (const [slug, needle] of [["bbc-muhammad-bhar-headline", /The lonely death of Gaza man with Down’s syndrome/], ["bbc-ghf-aid-site-crush", /US- and Israel-backed/]]) {
    const p = await json(`data/profiles/${slug}.json`);
    assert.equal(p.sections[0].id, "assessment");
    assert.match(p.reader_notice, /opinion of Mars Robertson and the Independent Tribunal/);
    const html = await read(`public/research/${slug}/index.html`);
    assert.match(html, needle);
    assert.match(html, /warcrimes\.planetarycouncil\.org/);
    assert.match(html, /War Crimes Safari is a project of the Planetary Council/);
    assert.match(html, /href="\/bbc-coverage-case-studies\/"|href="\/research\/bbc-is-complicit\/"/);
  }
});

test("BBC is complicit: Al Jazeera Journalism Review letter report is linked and attributed", async () => {
  const p = await json(`data/profiles/${id}.json`);
  const src = p.sources.find((s) => s.id === "ajr-staff-letter");
  assert.equal(src.url, "https://institute.aljazeera.net/en/ajr/article/3250");
  assert.equal(src.date, "2025-07-02");
  const box = JSON.stringify(p.sections.find((s) => s.id === "independent-reporting"));
  assert.match(box, /Al Jazeera Journalism Review’s account of the July 2025 open letter/);
  assert.match(box, /carries no BBC response/);
  assert.equal(p.pinned, undefined);
  assert.doesNotMatch(JSON.stringify(p), /\bthe Tribunal\b/);
});

test("BBC is complicit: audit fixes of 31 December 2026", async () => {
  const p = await json(`data/profiles/${id}.json`);
  assert.equal(p.checked, "2026-12-31");
  assert.match(p.card.takeaway, /^Mars Robertson and the Independent Tribunal assess/);
  assert.doesNotMatch(JSON.stringify(p), /editors of Independent Tribunal/);
  assert.doesNotMatch(p.reader_notice, /Everything below the assessment is sourced reporting/);
  assert.match(p.reader_notice, /satirical commentary at the end is labelled separately/);
  const all = JSON.stringify(p);
  assert.doesNotMatch(all, /explains and evidences|work in progress|starting point for this page|but they show/);
  assert.ok(!p.sources.some((s) => /unispal\/wp-content|mObxc3crVhw/.test(s.url)));
  const urls = Object.fromEntries(p.sources.map((s) => [s.id, s.url]));
  assert.equal(urls["un-coi-genocide"], "https://docs.un.org/en/A/HRC/60/CRP.3");
  assert.equal(urls["icj-order-summary"], "https://www.icj-cij.org/sites/default/files/case-related/192/192-20240126-sum-01-00-en.pdf");
  assert.equal(urls["us-red-sea-spies"], "https://theus.tv/red-sea-spies-raffi-berg-in-conversation-with-rabbi-michael-laitner");
  assert.ok(p.sources.find((s) => s.id === "caseboard-berg").archives.length >= 1);
  assert.match(all, /75,009, with 176,849 injured/);
  assert.match(all, /trial date had been set for 3 May 2027/);
  assert.match(all, /deposition on 19–20 January 2027/);
  assert.match(all, /as of 31 December 2026/);
  assert.match(all, /188 pages/);
  assert.match(all, /Ofcom found that the programme broke the rule/);
  assert.match(all, /accept Ofcom’s decision in full/);
  assert.match(all, /Executive Complaints Unit upheld complaints/);
  assert.match(all, /Basic journalistic tenets have been lacking/);
  assert.match(all, /before Easter/);
  assert.match(all, /thematicreview@bbc\.co\.uk/);
  assert.ok(!p.sections.some((s) => ["leaked-memo", "gb-news-reports"].includes(s.id)));
  const eb = p.sections.find((s) => s.id === "editorial-bias-2025");
  assert.ok(eb.entries.some((e) => e.id === "the-phrase-in-context"));
  assert.ok(eb.entries.some((e) => e.id === "bbc-response-2025"));
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /<meta name="description" content="Mars Robertson and the Independent Tribunal assess/);
  assert.doesNotMatch(html, /editors of Independent Tribunal/);
  assert.equal(p.pinned, undefined);
});

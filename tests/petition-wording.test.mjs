import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "petition-wording";

test("petition wording page: moved trust and standards, listed under /petitions/", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.path, "/petitions/wording/");
  assert.equal(p.pinned, undefined);
  assert.equal(p.petition_id, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section|utm_source/i);
  assert.ok(!all.includes("774890"), "the older June sponsor link is not on the page");
  assert.doesNotMatch(all, /\+44 ?7|marsxrobertson|Monika/);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  for (const s of ["trust", "the-wording", "standards", "limits"]) assert.ok(p.sections.some((x) => x.id === s), s);

  assert.match(text("trust-note"), /none of the petition’s text/);
  assert.match(text("trust-note"), /design bug/);
  assert.match(text("trust-note"), /bug and became a feature/);
  assert.match(text("trust-note"), /If you just send the link, then the text will not be there/);
  assert.match(text("trust-note"), /did not say the design would change/);
  assert.ok(p.artworks.some((a) => a.after_entry === "trust-note" && a.src.endsWith(".webp") && a.alt && a.transcript));
  assert.match(p.artworks[0].transcript, /\[link redacted\]/);

  assert.match(text("where-to-read"), /Special Independent Attorney General page/);
  assert.match(text("where-to-read"), /advance rulings page/);
  assert.match(text("standards-entry"), /active legal proceedings/);
  assert.match(text("standards-entry"), /Special Independent Attorney General page also covers/);
  assert.match(text("offer-to-serve"), /volunteers to serve, if necessary and desirable/);
  assert.match(text("offer-to-serve"), /asking for someone to be given a job/);
  assert.match(text("limits-note"), /does not report a rejection/);
  assert.match(text("limits-note"), /character limits/);

  for (const sid of ["pet-standards", "pet-help", "pet-sign-page", "pc-correspondence", "pet-text", "asr-text"]) {
    assert.ok(p.sources.some((s) => s.id === sid), sid);
  }
  assert.ok(p.related.some((r) => r.id === "special-independent-attorney-general"));
  assert.ok(p.related.some((r) => r.id === "advance-speech-rulings"));
});

test("petition wording page renders at /petitions/wording/ and is listed on the petitions index", async () => {
  const html = await read("public/petitions/wording/index.html");
  assert.ok(html.includes("<h1>The wording of the petitions</h1>"));
  assert.ok(html.includes('href="/petitions/"') && html.includes("Independent Tribunal · Petitions"));
  assert.ok(html.includes("/research/special-independent-attorney-general/"));
  assert.ok(html.includes("/research/advance-speech-rulings/"));
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.ok(html.includes('src="/images/petitions-committee-reply-text-not-shown.webp"'));
  assert.ok(!html.includes("774890"));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "unique HTML anchors");
  assert.ok(ids.includes("trust") && ids.includes("standards") && ids.includes("trust-note"));

  const index = await read("public/petitions/index.html");
  assert.ok(index.includes('href="/petitions/wording/"'));
  assert.ok(index.includes("The wording of the petitions"));

  const sitemap = await read("public/sitemap.xml");
  assert.ok(sitemap.includes("https://independenttribunal.org/petitions/wording/"));
  assert.ok(!sitemap.includes("https://independenttribunal.org/research/petition-wording/"));

  const { tiles } = await json("public/data/tiles.json");
  assert.equal(tiles.find((t) => t.id === "petition-wording"), undefined, "not on the homepage");
  const featured = (await json("data/home-sections.json")).featured;
  assert.ok(!featured.includes("petition-wording"));

  const exported = (await json("public/data/profiles.json")).profiles.find((x) => x.id === "petition-wording");
  assert.equal(exported.url, "https://independenttribunal.org/petitions/wording/");
});

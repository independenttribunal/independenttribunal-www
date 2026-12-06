import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "special-independent-attorney-general";
const petitionId = "special-independent-attorney-general-petition";
const SIGN = "https://petition.parliament.uk/petitions/789822/sponsors/new?token=WycPbYSwcJFxUQLwXunt";

test("Special Independent Attorney General page: petition box, trust section, sources, case studies framed as concerns", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.pinned, undefined);
  assert.equal(p.petition_id, petitionId);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  assert.equal(p.og_image.src, "/images/special-independent-attorney-general-preview.jpg");
  assert.equal(p.og_image.width, 1200);
  assert.equal(p.og_image.height, 630);
  assert.match(p.og_image.alt, /Please sign the petition/);
  assert.match(p.og_image.alt, /789822/);

  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section|utm_source/i);
  assert.ok(!all.includes("774890"), "the older June sponsor link is not on the page");
  assert.doesNotMatch(all, /\+44 ?7|marsxrobertson|Monika/);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  assert.deepEqual(p.sections.map((s) => s.id).slice(0, 2), ["trust", "why"]);
  for (const s of ["trust", "why", "case-studies", "model", "volunteer", "standards", "limits"]) assert.ok(p.sections.some((x) => x.id === s), s);

  assert.match(text("trust-note"), /none of the petition’s text/);
  assert.match(text("trust-note"), /design bug/);
  assert.match(text("trust-note"), /bug and became a feature/);
  assert.match(text("trust-note"), /If you just send the link, then the text will not be there/);
  assert.match(text("trust-note"), /did not say the design would change/);
  assert.equal(entries.get("the-text").petition_cta, true);
  assert.ok(p.artworks.some((a) => a.after_entry === "trust-note" && a.src.endsWith(".webp") && a.alt && a.transcript));
  assert.match(p.artworks[0].transcript, /\[link redacted\]/);

  assert.match(text("hc306-entry"), /inherent tensions/);
  assert.match(text("hl118-entry"), /entirely independently of Government/);
  assert.match(text("section-7"), /shall not be instituted except by or with the consent of the Attorney General/);
  assert.match(text("ago-entry"), /15 September 2021/);
  assert.match(text("law-commission"), /HC 1433, Law Com No 423/);
  assert.match(text("law-commission"), /should retain the contempt function/);
  assert.match(text("law-commission"), /judicially reviewable/);
  assert.match(text("mcgarry-cases"), /Cameron/);
  assert.match(text("mcgarry-cases"), /Patel/);

  // Case studies are concerns, not findings, and carry the Johnson J ruling.
  assert.match(entries.get("cooper").kind, /concern/);
  assert.match(text("cooper"), /did not prevent a fair trial/);
  assert.match(text("cooper"), /do not describe a finding of contempt/);
  assert.match(entries.get("streeting").kind, /concern/);
  assert.match(text("streeting"), /No court has found contempt/);
  assert.match(text("streeting"), /Defence Secretary/);
  assert.doesNotMatch(text("streeting"), /useful idiots/);
  assert.match(text("case-limits"), /Nothing here says that any named person committed contempt/);

  assert.ok(entries.get("design").kind.startsWith("Proposal (Independent Tribunal)"));
  for (const para of entries.get("design").paragraphs) assert.match(para.text, /^PROPOSAL\./);
  assert.match(text("us-counsel"), /§ 600\.1/);
  assert.match(text("us-counsel"), /Criticisms/);
  assert.match(text("volunteer-entry"), /Mars Robertson volunteers to serve, if necessary and desirable/);
  assert.match(text("standards-entry"), /active legal proceedings/);
  for (const sid of ["pet-standards", "hc306", "mcgarry", "lc-report", "cfr600", "us-wiki"]) assert.ok(p.sources.some((s) => s.id === sid), sid);
});

test("petitions.json: signUrl is the one place the sign link lives, and the page uses it", async () => {
  const petitions = await json("data/petitions.json");
  const pet = petitions.find((x) => x.id === petitionId);
  assert.equal(pet.page, id);
  assert.equal(pet.petitionNumber, "789822");
  assert.equal(pet.signUrl, SIGN);
  assert.equal(pet.submitted, "2026-12-06");
  assert.equal(pet.title, "Establish a Special Independent Attorney General for ministerial conflicts");
  assert.match(pet.action, /^Create a statutory Special Independent Attorney General, accountable to Parliament/);
  assert.match(pet.details, /volunteers to serve, if necessary and desirable\.$/);

  const html = await read(`public/research/${id}/index.html`);
  assert.ok(html.includes(`<a class="petition-sign" href="${SIGN}"`), "live sign button");
  assert.ok(!html.includes('class="petition-sign petition-sign--pending"'), "no pending button once the link is set");
  assert.ok(html.includes('id="sign"'), "above-the-fold sign lead");
  assert.match(html, /The purpose of this page is to give the necessary background for the latest petition/);
  assert.ok(html.includes("Please sign the petition"), "top button wording");
  assert.ok(html.indexOf('id="sign"') < html.indexOf("<h1>"), "lead is above the heading, so above the Listen player");
  assert.ok(html.indexOf('id="sign"') < html.indexOf('id="petition"'), "lead is above the petition box");
  assert.ok(html.indexOf('id="petition"') < html.indexOf('id="trust"'), "petition box stays below the hero, before the trust section");
  assert.match(html, /Petition 789822 is at the sponsor stage/);
  assert.equal([...html.matchAll(/class="petition-sign"/g)].length, 3, "buttons in the lead, the box and the trust section");
  assert.equal([...html.matchAll(/<a class="petition-sign" href="/g)].filter((m, _, arr) => html.slice(m.index, m.index + 400).includes(SIGN)).length, 3, "all three buttons use signUrl");

  const og = "https://independenttribunal.org/images/special-independent-attorney-general-preview.jpg";
  assert.ok(html.includes(`property="og:image" content="${og}"`));
  assert.ok(html.includes('property="og:image:width" content="1200"'));
  assert.ok(html.includes('property="og:image:height" content="630"'));
  assert.ok(html.includes('property="og:image:type" content="image/jpeg"'));
  assert.match(html, /property="og:title" content="[^"]+Independent Tribunal"/);
  assert.ok(html.includes('property="og:description"'));
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(html.includes(`name="twitter:image" content="${og}"`));
  const preview = await readFile(new URL("../public/images/special-independent-attorney-general-preview.jpg", import.meta.url));
  assert.equal(preview[0], 0xff, "JPEG magic");
  await readFile(new URL("../public/images/special-independent-attorney-general-preview.webp", import.meta.url));
  assert.ok(preview.length > 1000, "preview image is present");
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "unique HTML anchors");
  assert.ok(html.includes("This page draws only on publicly available sources and media reporting."));
  assert.ok(!html.includes("774890"));

  const exported = await json("public/data/petitions.json");
  assert.equal(exported.petitions.find((x) => x.id === petitionId).signUrl, SIGN);
});

test("the petition is listed once on the homepage, as a petition tile, and not featured", async () => {
  const { tiles } = await json("public/data/tiles.json");
  const mine = tiles.filter((t) => t.id === petitionId || t.id === id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].kind, "petition");
  assert.equal(mine[0].href, `/research/${id}/`);
  assert.ok(!mine[0].external);
  assert.ok(!mine[0].pinned);
  assert.equal(mine[0].signUrl, undefined);
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  const response = await worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  const home = await response.text();
  assert.equal([...home.matchAll(new RegExp(`href="/research/${id}/"`, "g"))].length, 1, "one homepage link");
  const featured = (await json("data/home-sections.json")).featured;
  assert.ok(!featured.includes(petitionId));
  assert.ok(home.includes("Establish a Special Independent Attorney General for ministerial conflicts"));
  const profiles = (await json("public/data/profiles.json")).profiles;
  assert.equal(profiles.find((x) => x.id === id).petition.signUrl, SIGN);
});

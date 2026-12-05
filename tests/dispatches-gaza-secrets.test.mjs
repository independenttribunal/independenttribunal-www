import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "dispatches-britains-gaza-secrets-exposed";

test("Dispatches page: programme record, attributed claims, responses, related post and limits", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.pinned, undefined);
  assert.equal(p.category, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");
  const all = JSON.stringify(p);
  assert.doesNotMatch(all.replace(/Independent Tribunal/g, ""), /\bTribunal\b/);
  assert.doesNotMatch(all, /version history|amendment log|correction log|corrections section|utm_source/i);

  const entries = new Map(p.sections.flatMap((s) => s.entries.map((e) => [e.id, e])));
  const text = (entryId) => entries.get(entryId).paragraphs.map((x) => x.text).join(" ");
  for (const s of ["overview", "reported", "responses", "adjacent", "reception", "social-post", "questions", "limits"]) assert.ok(p.sections.some((x) => x.id === s), s);

  assert.match(text("programme"), /first shown on Thursday 24 September 2026/);
  assert.match(text("programme"), /Ramita Navai/);
  assert.match(text("programme"), /Karim Shah/);
  assert.ok(entries.get("programme").table.rows.some((r) => r[0] === "First shown" && /24 September 2026, 11:05pm/.test(r[1])));
  assert.match(text("cameron"), /carefully considered all the information/);
  assert.match(text("wck"), /does not recommend the suspension of any extant export licenses to Israel/);
  assert.match(text("method"), /one designed to produce a result that no violations are taking place/);
  assert.match(text("licences"), /around 30 licences/);
  assert.match(text("fcdo"), /among the most robust and rigorous in the world/);
  assert.match(text("lammy"), /nearly six weeks/);
  assert.match(text("israel"), /strict accordance with international law/);
  assert.match(text("alhaq"), /\[2025\] EWHC 1615 \(Admin\)/);
  assert.match(text("raf-flights"), /solely/);
  assert.match(text("ig-post-entry"), /could not retrieve the caption/);
  assert.match(text("ig-post-entry"), /does not suggest that it is about the documentary/);
  assert.match(text("limits-note"), /not watched the programme in full/);
  for (const e of ["fcdo", "lammy", "israel"]) assert.ok(entries.get(e).paragraphs.length >= 1, e);
  // quotations are separated from framing and carry sources
  for (const para of p.sections.flatMap((s) => s.entries.flatMap((e) => e.paragraphs))) if (para.quote) assert.match(para.text, /^“.*”$/s);
  assert.ok(p.artworks.some((a) => a.src === "/images/dispatches-related-instagram-post.webp" && a.alt && a.transcript));

  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /Britain’s Gaza Secrets Exposed/);
  assert.ok(html.includes("https://www.instagram.com/p/Dgibkl4x8pM/"));
  assert.ok(html.includes("https://www.channel4.com/programmes/britains-gaza-secrets-exposed-dispatches"));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "unique HTML anchors");
  for (const related of ["who-is-watching-the-watchdogs", "judicial-epistemic-integrity"]) assert.ok(html.includes(`/research/${related}/`), related);
  assert.ok((await read("public/research/who-is-watching-the-watchdogs/index.html")).includes(`/research/${id}/`));
  assert.ok((await read("public/uk-complicity/index.html")).includes(`/research/${id}/`));
  const { tiles } = await json("public/data/tiles.json");
  assert.ok(!tiles.find((t) => t.id === id)?.pinned);
});

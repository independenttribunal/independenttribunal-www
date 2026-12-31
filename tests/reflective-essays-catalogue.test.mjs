import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "reflective-essays-catalogue";

test("Catalogue of Compulsory Reflective Essays: schema, sources, cross-links and neutrality rules", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.equal(p.category, "legal-study");
  assert.equal(p.checked, "2026-12-31");
  assert.equal(p.pinned, undefined);
  assert.equal(p.disclaimer, "This page draws only on publicly available sources and media reporting.");

  const raw = JSON.stringify(p);
  assert.doesNotMatch(raw, /Independent Tribunal view|Review log|Corrections log|utm_source|utm_/i);

  // Check required sections exist
  const sectionIds = new Set(p.sections.map((s) => s.id));
  for (const s of [
    "catalogue-overview",
    "uk-universities",
    "prevent-safeguarding",
    "professional-regulators",
    "polish-censorship-history",
    "what-sources-say",
    "limits",
  ]) {
    assert.ok(sectionIds.has(s), `missing section ${s}`);
  }

  // Check cross-linking both ways with KCL reflective essay paradox page
  assert.ok(
    p.related.some((r) => r.id === "reflective-essay-paradox-kcl-prevent"),
    "catalogue must link to reflective-essay-paradox-kcl-prevent",
  );
  const kcl = await json("data/profiles/reflective-essay-paradox-kcl-prevent.json");
  assert.ok(
    kcl.related.some((r) => r.id === id),
    "KCL page must link back to reflective-essays-catalogue",
  );

  // Not pinned to homepage sections
  const home = await read("data/home-sections.json");
  assert.doesNotMatch(home, new RegExp(id));

  // Built HTML exists and contains key content and disclaimer
  const html = await read(`public/research/${id}/index.html`);
  assert.match(html, /Catalogue of Compulsory Reflective Essays/);
  assert.match(html, /This page draws only on publicly available sources and media reporting./);
  assert.match(html, /GUKPPiW/);
  assert.match(html, /Sawati v General Medical Council/);
  assert.match(html, /Police \(Conduct\) Regulations 2020/);
});

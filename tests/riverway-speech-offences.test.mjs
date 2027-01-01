import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const DISCLAIMER = "This page draws only on publicly available sources and media reporting.";

test("Reginald D. Hunter biography page validates, renders and links from Speech offences", async () => {
  const p = await json("data/profiles/reginald-d-hunter.json");
  validateProfile(p, (message) => assert.fail("reginald-d-hunter: " + message));
  assert.equal(p.biography, true);
  assert.equal(p.disclaimer, DISCLAIMER);
  assert.equal(p.checked, "2027-01-01");
  assert.equal(p.pinned, undefined);
  const raw = JSON.stringify(p);
  assert.match(raw, /127\(1\)\(a\) and \(3\)/);
  assert.match(raw, /23 December 2025/);
  assert.match(raw, /15–16 December 2026/);
  assert.match(raw, /Sam Grodzinski KC/);
  assert.match(raw, /Rebecca Chalkley KC/);

  const html = await read("public/research/reginald-d-hunter/index.html");
  assert.ok(html.includes(DISCLAIMER));
  assert.ok((await read("public/speech-offences/index.html")).includes("/research/reginald-d-hunter/"));
});

test("Speech offences register includes Riverway Law essay cases with verified statuses", async () => {
  const so = await json("data/profiles/speech-offences.json");
  validateProfile(so, (message) => assert.fail("speech-offences: " + message));
  const records = new Map(so.sections.flatMap((s) => s.entries).filter((e) => e.case_record).map((e) => [e.id, e.case_record]));

  assert.equal(records.get("reginald-d-hunter").outcome_type, "procedural-termination");
  assert.equal(records.get("reginald-d-hunter").status_as_of, "2026-12-16");
  assert.equal(records.get("dylan-evans").outcome_type, "hung-jury");
  assert.equal(records.get("dylan-evans").status_as_of, "2026-09-30");
  assert.equal(records.get("majid-freeman").outcome_type, "hung-jury");
  assert.equal(records.get("cotte-verdict").outcome_type, "acquittal");
  assert.equal(records.get("greenstein-verdict").outcome_type, "acquittal");

  const raw = JSON.stringify(so);
  assert.match(raw, /Wedging the Fence Open/);
  assert.match(raw, /Filton 24/);
  assert.match(raw, /15 June 2026/);
  assert.match(raw, /6 January 2027/);
});

test("Fahad Ansari and Tony Greenstein pages carry 31 December 2026 essay cross-references", async () => {
  for (const slug of ["fahad-ansari", "tony-greenstein"]) {
    const p = await json("data/profiles/" + slug + ".json");
    validateProfile(p, (message) => assert.fail(slug + ": " + message));
    assert.equal(p.disclaimer, DISCLAIMER);
    assert.match(JSON.stringify(p), /Wedging the Fence Open/);
  }
});

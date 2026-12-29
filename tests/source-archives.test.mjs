import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateProfile } from "../scripts/profiles.mjs";

const load = async () => JSON.parse(await readFile(new URL("../data/profiles/filton-evidence.json", import.meta.url), "utf8"));

test("every Real Media source on the Filton evidence page has a dated archived copy", async () => {
  const page = await load();
  const reports = page.sources.filter((s) => s.publisher === "Real Media");
  assert.ok(reports.length >= 12);
  for (const s of reports) assert.ok(s.archives?.some((copy) => copy.url.endsWith(s.url)), `${s.id} has no archived copy of its own address`);
});

test("an archived copy must be a dated snapshot, not a search page", async () => {
  const page = await load();
  page.sources[0].archives = [{ url: "https://web.archive.org/web/2026/https://example.org/", captured: "2026-10-01" }];
  assert.throws(() => validateProfile(page, (message) => { throw new Error(message); }), /archived copy/);
});

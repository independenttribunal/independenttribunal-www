import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const heading = "Statement by Mars Robertson and the Independent Tribunal";
const body = "We believe the BBC is complicit. The BBC is part of a complicit UK system: the UK regime is complicit, and through the Five Eyes, propaganda and the whitewashing of genocide, the BBC is complicit with it. This is our stated position; the sourced record it rests on is set out below.";
const disclaimer = "This page draws only on publicly available sources and media reporting.";

test("BBC is complicit shows the attributed statement after the summary and before the case studies", async () => {
  const p = JSON.parse(await read("data/profiles/bbc-is-complicit.json"));
  validateProfile(p, (m) => assert.fail(m));
  assert.deepEqual(p.signed_statement, { heading, body });
  assert.equal(p.disclaimer, disclaimer);
  assert.ok(p.sections.some((s) => s.id === "limits"));

  const html = await read("public/research/bbc-is-complicit/index.html");
  const block = '<section class="profile-signed-statement" id="signed-statement" aria-labelledby="signed-statement-title"><h2 id="signed-statement-title">' + heading + "</h2><p>" + body + "</p></section>";
  assert.equal(html.split(block).length - 1, 1);
  const at = html.indexOf(block);
  const summary = html.indexOf("Mars Robertson and the Independent Tribunal assess that the BBC is complicit");
  assert.ok(summary >= 0 && summary < at, "statement follows the summary");
  for (const id of ["assessment", "independent-reporting", "bbc-article-case-studies", "limits"]) {
    const section = html.indexOf('<section class="profile-section" id="' + id + '"');
    assert.ok(section > at, "statement precedes " + id);
  }
  assert.ok(html.includes('<aside class="profile-disclaimer" role="note"><p>' + disclaimer + "</p></aside>"));
  const md = await read("public/research/bbc-is-complicit/index.md");
  assert.ok(md.includes(heading) && md.includes(body));
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../public/research/palestine-action/index.html", import.meta.url), "utf8");
const start = html.indexOf('<section id="shenstone-sale"');
const section = html.slice(start, html.indexOf('<section class="pa-questions"', start));

test("Shenstone sale section is on the Palestine Action hub, linked from the jump nav", () => {
  assert.ok(start > 0, "missing #shenstone-sale");
  assert.match(html, /<nav class="pa-jump"[^>]*>.*href="#shenstone-sale"/);
  assert.ok(html.indexOf('id="legal-status"') < start, "section should follow the legal-status note");
  for (const id of ["shenstone-what-happened", "shenstone-companies-house", "shenstone-breal-israel", "shenstone-campaign-claim", "shenstone-question", "shenstone-accounts", "shenstone-hermes", "shenstone-earlier-sites", "shenstone-timeline", "shenstone-limits", "shenstone-sources"]) {
    assert.ok(section.includes(`id="${id}"`), `missing #${id}`);
  }
});

test("Shenstone sale section keeps campaign claims attributed and checked against the records", () => {
  assert.match(section, /a change of owner, not a reported closure/);
  assert.match(section, /does not describe the factory shutting down or moving/);
  assert.match(section, /None of the Breal quotations the Independent Tribunal found uses the words “any other arms exports to Israel”/);
  assert.match(section, /operating loss of £460,996/);
  assert.match(section, /after tax was £256,499/);
  assert.match(section, /<td>£2,484,692<\/td>/);
  assert.match(section, /not involved in the Hermes 450 programme/);
  assert.match(section, /Whether the protests caused the sale is a campaign claim, not a finding/);
  assert.match(section, /does not invite support for it/);
});

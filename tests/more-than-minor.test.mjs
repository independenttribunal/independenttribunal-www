import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "more-than-minor";

test("more than minor: nuance page, fact-checked claims, timeline link", async () => {
  const n = await json(`data/nuances/${id}.json`);
  assert.equal(n.id, id);
  assert.equal(n.featured, false);
  assert.equal(n.pinned, undefined);
  assert.equal(n.title, "The “More Than Minor” Paradox");
  assert.match(n.summary, /Parliamentary approval of secondary legislation does not guarantee its legal validity/);
  assert.match(n.rule, /does not enlarge that power/);

  const blob = JSON.stringify(n);
  assert.doesNotMatch(blob, /Corrections log|Review log|confirmed by/);
  assert.match(blob, /while approving the draft Regulations laid before the House on 27 April/);
  assert.match(blob, /not aware of any examples of this approach being taken in the past/);
  assert.match(blob, /Economic Note/);
  assert.match(blob, /up to 50%/);
  assert.match(blob, /James Cleverly/);
  assert.match(blob, /Yvette Cooper/);
  assert.match(blob, /href":\s*"\/research\/yvette-cooper\//);
  assert.match(blob, /paragraph 126/);
  assert.match(blob, /AC-2023-LON-001944/);
  assert.match(blob, /CA-2024-001242/);
  assert.match(blob, /Lord Justice Underhill/);
  assert.match(blob, /Lord Justice Dingemans/);
  assert.match(blob, /Lord Justice Edis/);
  assert.doesNotMatch(blob, /The committee identified the legislative approach as unprecedented/);
  assert.match(blob, /These are questions, not assertions/);
  assert.match(blob, /Independent Tribunal/);
  assert.doesNotMatch(blob, /the Tribunal[^']|the Tribunal's/);
  assert.match(blob, /libertyhumanrights\.org\.uk/);
  assert.match(blob, /publiclawproject\.org\.uk/);
  assert.match(blob, /Public Order Act 2023/);
  assert.match(blob, /not automatically invalidated/);

  const sections = new Map((n.sections ?? []).map((s) => [s.id, s]));
  for (const s of ["executive-summary", "lords-13-june", "defining-vs-redefining", "why-approval-did-not-save", "what-was-reversed", "conclusion"]) {
    assert.ok(sections.has(s), s);
  }
  assert.ok(sections.get("lords-13-june").subsections.some((x) => x.id === "amended-motion"));
  assert.equal(sections.get("grounds-outcome").table.columns.length, 4);
  assert.equal(sections.get("grounds-outcome").table.rows.length, 4);
  assert.ok((n.research_questions?.groups ?? []).length >= 4);

  const html = await read(`public/nuances/${id}/index.html`);
  assert.match(html, /<h1>The “More Than Minor” Paradox<\/h1>/);
  assert.match(html, /id="lords-13-june"/);
  assert.match(html, /id="further-research"/);
  assert.match(html, /href="\/research\/yvette-cooper\/"/);
  assert.match(html, /href="https:\/\/www\.libertyhumanrights\.org\.uk\/"/);
  assert.match(html, /href="https:\/\/publiclawproject\.org\.uk\/"/);
  assert.match(html, /while approving the draft Regulations/);
  assert.match(html, /Questions for further Independent Tribunal research/);
  assert.match(html, /Not legal advice/);
  const timeline = await read("public/uk-timeline/index.html");
  assert.match(timeline, /Funkylicious nuance/);
  assert.match(timeline, /href="\/nuances\/more-than-minor\/"/);
  assert.match(timeline, /id="serious-disruption-regulations-2023"/);
  assert.match(timeline, /id="liberty-regulations-quashed-2025"/);
  assert.match(timeline, /id="liberty-v-home-secretary-2025"/);

  const index = await read("public/nuances/index.html");
  assert.match(index, /href="\/nuances\/more-than-minor\/"/);

  const judiciary = await read("public/judicial-system/index.html");
  assert.match(judiciary, /href="\/nuances\/more-than-minor\/"/);

  const { tiles } = await json("public/data/tiles.json");
  assert.ok(tiles.some((t) => t.id === id && t.kind === "nuance"));
  const { nuances } = await json("public/data/nuances.json");
  assert.equal(nuances.filter((x) => x.featured).length, 4);
  assert.equal(nuances.find((x) => x.id === id).featured, false);

  for (const file of ["public/sitemap.xml", "public/llms.txt"]) {
    assert.ok((await read(file)).includes(`/nuances/${id}/`), file);
  }
});

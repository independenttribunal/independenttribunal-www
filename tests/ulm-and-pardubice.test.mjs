import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateProfile } from "../scripts/profiles.mjs";
import { instagramPostId } from "../shared/instagram-embed.mjs";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const json = async (p) => JSON.parse(await read(p));
const POST = "https://www.instagram.com/p/DhTRRYmE9zC/";

test("the Czech page embeds the campaign post with its claims checked beside it", async () => {
  const p = await json("data/profiles/czech-elbit-10.json");
  const post = p.sections.flatMap((s) => s.entries).find((e) => e.id === "campaign-post");
  assert.equal(post.instagram.url, POST);
  const text = post.paragraphs.map((x) => x.text).join(" ");
  assert.match(text, /do not endorse/);
  assert.match(text, /only where the offender intentionally caused someone’s death/);
  const html = await read("public/research/czech-elbit-10/index.html");
  assert.ok(html.includes(`<iframe src="${POST}embed/"`));
  assert.match(html, /loading="lazy"/);
  assert.match(await read("data/policies/privacy.md"), /embeds a post from Instagram/);
});

test("the Czech and Ulm pages are separate cases and never tie the accused to a banned group", async () => {
  for (const id of ["czech-elbit-10", "ulm-5"]) {
    const p = await json(`data/profiles/${id}.json`);
    validateProfile(p, (m) => assert.fail(m));
    const own = JSON.stringify([p.title, p.subtitle, p.summary, p.scope, p.card, p.highlights, p.sections]);
    assert.doesNotMatch(own, /Palestine Action/, id);
    // The campaign site may be shown as plain text, never as a link.
    for (const file of ["index.html", "index.md"]) assert.doesNotMatch(await read(`public/research/${id}/${file}`), /(?:href="|https?:\/\/)[^"\s]*czechelbit10\.org/, id);
    assert.match(own, /[Aa]ccused, not convicted/, id);
    assert.match(own, /We do not name the accused/, id);
  }
  const collection = await read("public/research/palestine-action/index.html");
  assert.match(collection, /href="\/research\/ulm-5\/"/);
  assert.match(collection, /A separate case\. Terrorism charged from the start/);
});

test("the Wise Owl explains the unlinked address and is marked as satire, not the CPS", async () => {
  const html = await read("public/research/czech-elbit-10/index.html");
  assert.match(html, /We can still show the address: czechelbit10\.org\./);
  assert.match(html, /we do not show support to the organisation\. We show support to the people involved\./);
  assert.match(html, /presumed innocent and are owed a fair trial/);
  assert.match(html, /Satire\. The owl is invented and does not speak for the Crown Prosecution Service/);
  assert.match(html, /<svg class="wise-owl-art"[^>]*role="img"[^>]*aria-label=/);
  assert.match(await read("public/research/czech-elbit-10/index.md"), /Satire, the Wise Owl/);
});

test("the Ulm page compares three legal labels", async () => {
  const p = await json("data/profiles/ulm-5.json");
  const table = p.sections.flatMap((s) => s.entries).find((e) => e.id === "table").table;
  assert.deepEqual(table.rows.map((r) => r[0]), ["Filton, UK", "Ulm, Germany", "Pardubice, Czech Republic"]);
  assert.match(JSON.stringify(p), /never sold anything to Israel/);
  assert.match(JSON.stringify(p), /114 deliveries/);
});

test("only a plain Instagram post address can be embedded", () => {
  assert.equal(instagramPostId(POST), "DhTRRYmE9zC");
  for (const url of [`${POST}?img_index=13`, "https://instagram.com.evil.example/p/abc/", "http://www.instagram.com/p/abc/", undefined]) assert.equal(instagramPostId(url), null);
});

import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { validateProfile } from "../scripts/profiles.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));
const id = "rajiv-menon-kc";

test("Rajiv Menon KC page has a satirical commentary poster after the sources", async () => {
  const p = await json(`data/profiles/${id}.json`);
  validateProfile(p, (message) => assert.fail(message));
  assert.doesNotMatch(JSON.stringify(p), /Review log|Corrections log/);

  const satire = p.sections.find((s) => s.id === "satirical-commentary");
  assert.equal(satire.after_sources, true);
  assert.equal(satire.title, "Satirical commentary");
  assert.match(satire.intro, /remain stayed/);
  const para = satire.entries.find((e) => e.id === "satire-poster").paragraphs[0];
  assert.equal(para.kind ?? satire.entries[0].kind, "Satirical commentary");
  assert.match(para.text, /Independent Tribunal/);
  assert.match(para.text, /not as a finding or an allegation of fact/);
  assert.match(para.text, /remain stayed pending his jurisdictional appeal/);
  assert.match(para.text, /no final contempt judgment/);
  assert.equal(para.links[0].text, "Ministry of Memes and Better Propaganda");
  assert.equal(para.links[0].url, "https://github.com/PlanetaryCouncil/ministry-of-memes-and-better-propaganda");

  const art = p.artworks.find((a) => a.after_section === "satirical-commentary");
  assert.equal(art.src, "/images/barristers-on-trial.webp");
  assert.equal(art.width, 1200);
  assert.equal(art.height, 1200);
  assert.match(art.alt, /barristers go on trial for a closing speech/i);
  assert.match(art.alt, /CCTV/);
  assert.match(art.alt, /Ministry of Memes and Better Propaganda/);
  assert.match(art.caption, /^Satire\./);
  assert.match(art.caption, /Independent Tribunal/);
  assert.match(art.caption, /Ministry of Memes and Better Propaganda/);
  assert.match(art.caption, /not as a finding or an allegation of fact/);
  assert.match(art.caption, /remain stayed pending his jurisdictional appeal/);
  assert.match(art.caption, /No final contempt judgment has been given/);
  assert.match(art.transcript, /BARRISTERS GO ON TRIAL FOR A CLOSING SPEECH/);
  assert.match(art.transcript, /RIGHT TO ADVOCATE: REVOKED/);
  assert.match(art.transcript, /JURY CONSCIENCE: INVALID/);
  assert.match(art.transcript, /MINISTRY OF MEMES AND BETTER PROPAGANDA/);

  const image = await stat(new URL("../public/images/barristers-on-trial.webp", import.meta.url));
  assert.ok(image.size > 10_000 && image.size < 150_000, `webp was ${image.size} bytes`);

  const html = await read(`public/research/${id}/index.html`);
  const satireAt = html.indexOf('id="satirical-commentary"');
  assert.ok(satireAt > html.indexOf('id="sources"'), "after the source register");
  assert.ok(satireAt > html.indexOf('id="related"'), "after related links");
  assert.match(html, /href="#satirical-commentary"/);
  assert.match(html, /src="\/images\/barristers-on-trial\.webp"/);
  assert.match(html, /href="https:\/\/github\.com\/PlanetaryCouncil\/ministry-of-memes-and-better-propaganda"/);
  assert.match(html, /not as a finding or an allegation of fact/);
  assert.match(html, /<summary>Read the image text<\/summary>/);
});

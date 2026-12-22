import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateCategory } from "../scripts/categories.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

const chapterHrefs = [
  "/research/who-decides-the-defence/",
  "/research/judge-in-your-own-cause/",
  "/research/who-holds-the-conscience/",
  "/research/acquittal-legal-certainty-paradox/",
  "/research/speech-offences/",
  "/research/transgender-prisoners-womens-estate-timeline/",
  "/research/hypothetical-reader/",
  "/research/collateral-purpose/",
  "/research/frameworks-of-truth/",
  "/research/ripa-2000-independent-disclosure/",
  "/research/criminal-appeals-england-wales/",
  "/research/judicial-epistemic-integrity/",
  "/research/administrative-court-guide-2026/",
];

test("the Judiciary on Trial category groups the structural court studies and is in the nav", async () => {
  const c = await json("data/categories/judicial-system.json");
  assert.equal(c.id, "judicial-system");
  assert.equal(c.path, "/judicial-system/");
  assert.equal(c.title, "The Judiciary on Trial");
  assert.match(c.lede, /gatekeeper/);
  assert.match(c.intro, /Independent Tribunal’s position/);
  assert.match(c.intro, /collapsing under the weight of its own design/);
  assert.equal(c.chapters.length, 13);
  assert.deepEqual(c.chapters.map((ch) => ch.href), chapterHrefs);
  assert.ok(c.related.some((l) => l.href === "/speech-offences/"));
  assert.ok(c.related.some((l) => l.href === "/research/"));
  assert.doesNotMatch(JSON.stringify(c), /reflective-essay-paradox-kcl-prevent/);
  assert.doesNotMatch(JSON.stringify(c), /pinned/);

  const html = await read("public/judicial-system/index.html");
  assert.match(html, /<h1>The Judiciary on Trial<\/h1>/);
  assert.match(html, /Independent Tribunal · Research category/);
  assert.ok(html.includes('rel="canonical" href="https://independenttribunal.org/judicial-system/"'));
  for (const href of chapterHrefs) assert.ok(html.includes(`href="${href}"`), href);
  assert.ok(html.includes("same gatekeeping pattern"));
  assert.ok(html.includes("/research/who-decides-the-defence/#justifications"));

  assert.ok((await read("public/sitemap.xml")).includes("https://independenttribunal.org/judicial-system/"));
  assert.ok((await read("public/llms.txt")).includes("[The Judiciary on Trial](https://independenttribunal.org/judicial-system/)"));
  assert.equal((await json("public/data/categories/judicial-system.json")).chapters.length, 13);
  assert.ok((await json("data/navigation.json")).links.some((l) => l.href === "/judicial-system/" && l.label === "Judiciary on trial"));
  const headerHasNav = html.includes('href="/judicial-system/"');
  assert.ok(headerHasNav, "category page header should include its own nav link");

  const research = await read("public/research/index.html");
  assert.ok(research.includes("Research categories"));
  assert.ok(research.includes('href="/judicial-system/"'));
  assert.ok(research.includes("The Judiciary on Trial"));

  const { tiles } = await json("public/data/tiles.json");
  const pinned = tiles.filter((t) => t.pinned).map((t) => t.id);
  assert.deepEqual(pinned, ["not-conducive-to-the-public-good", "thames-water-legal-strategy", "thames-water"]);
  for (const href of chapterHrefs) {
    const id = href.replace(/^\/research\//, "").replace(/\/$/, "");
    const tile = tiles.find((x) => x.id === id);
    if (tile) assert.notEqual(tile.pinned, true, id);
  }

  const defence = await read("public/research/who-decides-the-defence/index.html");
  assert.match(defence, /id="justifications"/);
  assert.match(defence, /Emotionally driven verdicts/);
  assert.match(defence, /Preventing a political platform/);
  assert.match(defence, /Avoiding lengthy trials/);
  assert.match(defence, /competing institutional considerations/);
  assert.match(defence, /same gatekeeping pattern/);
  assert.ok(defence.includes('href="https://independenttribunal.org/research/judge-in-your-own-cause/"'));
  assert.ok(defence.includes('href="https://independenttribunal.org/judicial-system/"'));

  const recusal = await read("public/research/judge-in-your-own-cause/index.html");
  assert.match(recusal, /same gatekeeping pattern as this page/);
  assert.ok(recusal.includes('href="https://independenttribunal.org/research/who-decides-the-defence/"'));
  assert.ok(recusal.includes('href="https://independenttribunal.org/judicial-system/"'));

  const equity = await read("public/research/who-holds-the-conscience/index.html");
  assert.match(equity, /same gatekeeping pattern, seen from different doors/);
  assert.ok(equity.includes('href="https://independenttribunal.org/judicial-system/"'));

  const errors = [];
  const targets = new Map([["/research/who-decides-the-defence/", new Set(["justifications"])]]);
  validateCategory({ ...c, file: "judicial-system.json", chapters: [{ title: "x", summary: "y", href: "/research/who-decides-the-defence/#nowhere" }, { title: "x", summary: "y", href: "/research/missing/" }], related: [] }, targets, (_, m) => errors.push(m));
  assert.deepEqual(errors, ["unknown anchor /research/who-decides-the-defence/#nowhere", "unknown page /research/missing/"]);
});

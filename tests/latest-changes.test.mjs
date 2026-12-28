import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { classifyCommit, publicSubject } from "../scripts/changelog.mjs";

const read = (path) => readFile(new URL(`../public/${path}`, import.meta.url), "utf8");

test("merge commits and WIP subjects stay off the public log", () => {
  assert.equal(classifyCommit({ parents: ["a", "b"], subject: "Merge pull request #39 from independenttribunal/add-ripa-independent-disclosure", note: null }), "hide");
  assert.equal(classifyCommit({ parents: ["a"], subject: "WIP: Ulm 5 page, Czech update and Instagram embed", note: null }), "hide");
  assert.equal(classifyCommit({ parents: ["a"], subject: "WIP: Ulm 5 page", note: { show: true } }), "show");
  assert.equal(classifyCommit({ parents: ["a"], subject: "Add a page", note: { hide: true } }), "hide");
  assert.equal(publicSubject("Add files via upload", { subject: "Add the Filton 6 reporting-restrictions illustration." }), "Add the Filton 6 reporting-restrictions illustration.");
});

test("publishes the latest changes page from git history", async () => {
  const html = await read("latest-changes/index.html");
  const log = JSON.parse(await read("data/changelog.json"));
  assert.match(html, /<h1>Latest changes<\/h1>/);
  assert.match(html, /<title>Latest changes — Independent Tribunal<\/title>/);
  assert.equal(log.commits.length, 100);
  const dates = log.commits.map((commit) => commit.date);
  assert.deepEqual(dates, [...dates].sort((a, b) => b.localeCompare(a)));
  assert.equal(html.match(/<li id="/g).length, 100);
  assert.ok(log.commits.every((commit) => /^[0-9a-f]{40}$/.test(commit.hash) && commit.subject && commit.date));
  assert.ok(!log.commits.some((commit) => /^WIP:/i.test(commit.subject) || /^Merge pull request /.test(commit.subject) || /^Merge remote-tracking /.test(commit.subject)));
  const stitch = log.commits.find((commit) => commit.short === "3846efd");
  assert.ok(stitch, "the stitch-up commit is inside the last 100 on this checkout");
  assert.ok(stitch.pages.some((page) => page.href === "/research/palestine-action-stitch-up/"));
  assert.match(html, /href="\/research\/palestine-action-stitch-up\/"/);
  assert.match(html, /href="https:\/\/github.com\/independenttribunal\/independenttribunal-www\/commit\/3846efd/);
  assert.match(await read("sitemap.xml"), /\/latest-changes\/</);
  assert.match(await read("llms.txt"), /\/latest-changes\//);
  const index = JSON.parse(await read("data/index.json"));
  assert.ok(index.datasets.some((dataset) => dataset.id === "changelog" && dataset.count === 100));
});

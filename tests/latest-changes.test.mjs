import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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
  // Every listed commit links to GitHub and to its pages. No single commit is
  // named here: each one leaves the list after 100 more.
  const linked = log.commits.filter((commit) => commit.pages.length);
  assert.ok(linked.length > 0, "at least one listed commit links to a page");
  for (const commit of log.commits) {
    assert.ok(html.includes(`href="https://github.com/independenttribunal/independenttribunal-www/commit/${commit.short}`), `${commit.short} links to GitHub`);
    for (const page of commit.pages) assert.ok(html.includes(`href="${page.href}"`), `${commit.short} links to ${page.href}`);
  }
  // A commit that adds a research profile links to that profile's page.
  let added = 0;
  for (const commit of linked.filter((item) => !item.noted)) {
    const files = execFileSync("git", ["diff-tree", "--no-commit-id", "--name-status", "-r", "-M", commit.hash], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
    for (const [, id] of files.matchAll(/^A\tdata\/profiles\/([a-z0-9-]+)\.json$/gm)) {
      added += 1;
      assert.ok(commit.pages.some((page) => page.href === `/research/${id}/`), `${commit.short} links to the page it added: ${id}`);
    }
  }
  assert.ok(added > 0, "the last 100 commits include a new research page");
  assert.match(await read("sitemap.xml"), /\/latest-changes\/</);
  assert.match(await read("llms.txt"), /\/latest-changes\//);
  const index = JSON.parse(await read("data/index.json"));
  assert.ok(index.datasets.some((dataset) => dataset.id === "changelog" && dataset.count === 100));
});

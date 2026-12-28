// Latest changes: the last 100 commits, written at data-build time.
// The public line is the commit subject. data/changelog-notes.json can replace
// a subject that is already committed. It cannot add a fact the commit did not make.
//
// Left out: merge commits, and subjects that start with "WIP:" (a later commit
// usually carries the public line). Set "show": true on a note to keep a WIP commit.

import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const LIMIT = 100;
const SCAN = 800;
const PAGE_CAP = 12;

export function classifyCommit({ parents, subject, note }) {
  if (note?.hide) return "hide";
  if (parents.length > 1) return "hide";
  if (/^WIP:/i.test(subject) && !note?.show) return "hide";
  return "show";
}

export function publicSubject(subject, note) {
  const text = (note?.subject ?? subject).replace(/\s+/g, " ").trim();
  return text;
}

function git(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
}

function parseNameStatus(text) {
  const files = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    files.push({ status: parts[0][0], path: parts[parts.length - 1] });
  }
  return files;
}

async function loadNotes(root) {
  try {
    const raw = JSON.parse(await readFile(join(root, "data/changelog-notes.json"), "utf8"));
    return raw.commits && typeof raw.commits === "object" ? raw.commits : {};
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

function longDate(iso) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${months[month - 1]} ${year}`;
}

function pageFromJson(text, fallbackHref) {
  const data = JSON.parse(text);
  const href = typeof data.path === "string" && data.path.startsWith("/") ? data.path : fallbackHref;
  const title = data.title || data.name;
  if (!title || !href) return null;
  return { href, title };
}

function pagesFor(files, show) {
  const found = [];
  const seen = new Set();
  const add = (page) => {
    if (!page?.href || seen.has(page.href)) return;
    seen.add(page.href);
    found.push(page);
  };
  let legalStructures = false;
  for (const file of files) {
    if (file.status === "D") continue;
    const path = file.path;
    let match;
    try {
      if ((match = path.match(/^data\/profiles\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(`data/profiles/${match[1]}.json`), `/research/${match[1]}/`));
      } else if ((match = path.match(/^data\/categories\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(path), null));
      } else if ((match = path.match(/^data\/nuances\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(path), `/nuances/${match[1]}/`));
      } else if ((match = path.match(/^data\/policies\/([a-z0-9-]+)\.md$/))) {
        const title = show(path).match(/^title:\s*(.+)$/m)?.[1]?.trim();
        add(title ? { href: `/legal/${match[1]}/`, title } : null);
      } else if ((match = path.match(/^data\/commentary\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(path), `/research/${match[1]}/`));
      } else if ((match = path.match(/^data\/research\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(path), `/research/${match[1]}/`));
      } else if ((match = path.match(/^data\/tribunals\/([a-z0-9-]+)\.json$/))) {
        add(pageFromJson(show(path), `/independent-tribunals/${match[1]}/`));
      } else if (path.startsWith("data/legal-structures/")) {
        legalStructures = true;
      } else if (path.startsWith("data/timelines/")) {
        add({ href: "/uk-timeline/", title: "UK timeline" });
      } else if (path.startsWith("data/forensics/")) {
        add({ href: "/forensics/", title: "Forensics" });
      } else if (path.startsWith("data/new-system/")) {
        add({ href: "/new-system/", title: "The New System" });
      } else if (path === "data/petitions.json") {
        add({ href: "/petitions/", title: "Petitions" });
      } else if (path === "data/home-sections.json" || path === "app/page.tsx") {
        add({ href: "/", title: "Home" });
      } else if (path.startsWith("app/about/")) {
        add({ href: "/about", title: "About" });
      } else if (path.startsWith("data/collections/palestine-action/")) {
        add({ href: "/research/palestine-action/", title: "Palestine Action" });
      }
    } catch {
      // A file that is not valid JSON at this commit does not become a link.
    }
  }
  if (legalStructures) add({ href: "/legal-structures/", title: "Legal structures" });
  return found;
}

function selectPages(files, show) {
  const added = pagesFor(files.filter((file) => file.status === "A"), show);
  const pages = added.length ? added : pagesFor(files, show);
  if (pages.length > PAGE_CAP) return { pages: [], many: true };
  return { pages, many: false };
}

export async function loadChangelog({ root, rev = "HEAD", limit = LIMIT } = {}) {
  const notes = await loadNotes(root);
  let resolved;
  try {
    resolved = git(root, ["rev-parse", rev]).trim();
  } catch {
    throw new Error(`changelog: git rev-parse ${rev} failed. The Latest changes page needs the repository history.`);
  }
  const log = git(root, ["log", resolved, "-n", String(SCAN), "--pretty=format:%H%x1f%P%x1f%ad%x1f%s", "--date=short"]);
  const cache = new Map();
  const show = (commit, path) => {
    const key = `${commit}:${path}`;
    if (!cache.has(key)) cache.set(key, git(root, ["show", `${commit}:${path}`]));
    return cache.get(key);
  };
  const commits = [];
  for (const line of log.split("\n")) {
    if (!line.trim()) continue;
    const [hash, parentsRaw, date, subject] = line.split("\x1f");
    const parents = parentsRaw ? parentsRaw.split(" ") : [];
    const note = notes[hash] ?? null;
    if (classifyCommit({ parents, subject, note }) === "hide") continue;
    const files = parseNameStatus(git(root, ["diff-tree", "--no-commit-id", "--name-status", "-r", "-M", hash]));
    const linked = Array.isArray(note?.pages) && note.pages.length
      ? { pages: note.pages.filter((page) => page?.href && page?.title).slice(0, PAGE_CAP), many: false }
      : selectPages(files, (path) => show(hash, path));
    commits.push({
      hash,
      short: hash.slice(0, 7),
      date,
      date_label: longDate(date),
      subject: publicSubject(subject, note),
      noted: Boolean(note?.subject),
      pages: linked.pages,
      many_pages: linked.many,
    });
    if (commits.length === limit) break;
  }
  if (!commits.length) throw new Error("changelog: git history produced no public commits.");
  // A rebased commit keeps its original author date, so git order can put an
  // older date above a newer one. The page is read by day, newest day first.
  commits.sort((a, b) => b.date.localeCompare(a.date));
  return { rev: resolved, commits };
}

export async function publishChangelog({ root, put, page, escapeHtml, site, built }) {
  const log = await loadChangelog({ root });
  await put("data/changelog.json", {
    generated: built,
    about: "The last 100 public commits on the commit this site was built from. Merge commits and subjects that start with WIP: are omitted. A subject from data/changelog-notes.json replaces the git subject and is marked noted.",
    rev: log.rev,
    source_repo: site.source_repo,
    commits: log.commits,
  });
  const byDate = [];
  for (const commit of log.commits) {
    const group = byDate.at(-1);
    if (!group || group.date !== commit.date) byDate.push({ date: commit.date, label: commit.date_label, commits: [commit] });
    else group.commits.push(commit);
  }
  const item = (commit) => {
    const commitUrl = `${site.source_repo}/commit/${commit.hash}`;
    const links = commit.pages.map((p) => `<a href="${escapeHtml(p.href)}">${escapeHtml(p.title)}</a>`).join(" · ");
    const extra = [links, commit.many_pages ? "Many pages" : "", commit.noted ? "Wording corrected" : ""].filter(Boolean).join(" · ");
    return `<li id="${escapeHtml(commit.short)}"><time datetime="${escapeHtml(commit.date)}"><a href="${escapeHtml(commitUrl)}">${escapeHtml(commit.short)}</a></time>${escapeHtml(commit.subject)}${extra ? `<br><span class="src">${extra}</span>` : ""}</li>`;
  };
  const body = `<div class="kicker">Independent Tribunal · The record</div>
<h1>Latest changes</h1>
<p class="lede">The last ${log.commits.length} changes on this build, taken from the git history. The line is the commit subject. Merges and work-in-progress commits are left out.</p>
<p>This is a build log, not a fact-check. A commit message can be incomplete. The page it names is the record.</p>
${byDate.map((group) => `<h2 id="d-${group.date}">${escapeHtml(group.label)}</h2>\n<ol class="history">${group.commits.map(item).join("")}</ol>`).join("\n")}`;
  await put("latest-changes/index.html", page({
    title: "Latest changes",
    description: "The last 100 changes to Independent Tribunal, taken from the git history of this build.",
    path: "/latest-changes/",
    meta: `<p class="meta">Built from <a href="${escapeHtml(`${site.source_repo}/commit/${log.rev}`)}">${escapeHtml(log.rev.slice(0, 7))}</a> · <a href="/data/changelog.json">JSON</a> · <a href="${escapeHtml(`${site.source_repo}/blob/main/data/changelog-notes.json`)}">wording notes</a></p>`,
    body,
  }));
  return log;
}

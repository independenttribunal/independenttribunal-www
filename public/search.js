// Site search. No server, no third parties: the build writes /search-index.json from the
// exported pages, and this script fetches it the first time a reader opens search.
// Loaded on every page by the shared site footer. Shortcuts: "/" or Ctrl/Cmd+K.
(() => {
  if (window.__siteSearch) return;
  window.__siteSearch = true;
  const INDEX_URL = "/search-index.json";
  const HL_KEY = "siteSearch.highlight";
  const MAX = 60;

  // Fold case, accents and typographic quotes so "Ammori" finds "Ammori’s" and "cafe" finds "café".
  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"').replace(/[–—]/g, "-").toLowerCase();
  const here = location.pathname.replace(/index\.html$/, "");

  let index = null;
  let loading = null;
  const load = () => loading ??= fetch(INDEX_URL).then((r) => {
    if (!r.ok) throw new Error(`search index ${r.status}`);
    return r.json();
  }).then((data) => {
    index = data.records.map((r) => ({ ...r, ft: fold(r.t), fh: fold(r.h), fp: fold(r.p) }));
    return index;
  });

  // "exact phrase" in quotes is one term; everything else splits on spaces. Every term must match.
  const parse = (q) => {
    const terms = [];
    for (const m of fold(q).matchAll(/"([^"]+)"|(\S+)/g)) {
      const t = (m[1] ?? m[2]).trim();
      if (t) terms.push(t);
    }
    return terms;
  };
  const count = (hay, t) => { let n = 0, i = 0; while ((i = hay.indexOf(t, i)) !== -1) { n++; i += t.length; } return n; };

  const search = (q) => {
    const terms = parse(q);
    if (!terms.length || !index) return { results: [], total: 0, pages: 0, terms };
    const hits = [];
    for (const r of index) {
      let score = 0;
      let ok = true;
      for (const t of terms) {
        const inText = count(r.ft, t), inHead = r.fh.includes(t), inPage = r.fp.includes(t);
        if (!inText && !inHead && !inPage) { ok = false; break; }
        score += Math.min(inText, 8) + (inHead ? 12 : 0) + (inPage ? 6 : 0);
      }
      if (!ok) continue;
      if (terms.length > 1 && r.ft.includes(terms.join(" "))) score += 15;
      if (r.u.split("#")[0] === here) score += 4;
      score -= Math.min(r.t.length / 4000, 6); // a long block that mentions a word once is a weaker hit
      hits.push({ r, score });
    }
    hits.sort((a, b) => b.score - a.score);
    // Keep at most four blocks per page so one long page does not fill the list.
    const perPage = new Map();
    const out = [];
    for (const h of hits) {
      const page = h.r.u.split("#")[0];
      const n = perPage.get(page) ?? 0;
      if (n >= 4) continue;
      perPage.set(page, n + 1);
      out.push(h.r);
      if (out.length >= MAX) break;
    }
    return { results: out, total: hits.length, pages: new Set(hits.map((h) => h.r.u.split("#")[0])).size, terms };
  };

  // A window of text around the first match, built with text nodes only (no HTML from the index).
  const snippet = (r, terms) => {
    let at = -1;
    for (const t of terms) { const i = r.ft.indexOf(t); if (i !== -1 && (at === -1 || i < at)) at = i; }
    const from = Math.max(0, at - 70);
    const text = (from > 0 ? "…" : "") + r.t.slice(from, from + 220) + (from + 220 < r.t.length ? "…" : "");
    return markText(text, terms);
  };
  const markText = (text, terms) => {
    const frag = document.createDocumentFragment();
    const f = fold(text);
    let i = 0;
    while (i < text.length) {
      let best = -1, len = 0;
      for (const t of terms) { const j = f.indexOf(t, i); if (j !== -1 && (best === -1 || j < best)) { best = j; len = t.length; } }
      if (best === -1) { frag.append(text.slice(i)); break; }
      frag.append(text.slice(i, best));
      const m = document.createElement("mark");
      m.textContent = text.slice(best, best + len);
      frag.append(m);
      i = best + len;
    }
    return frag;
  };

  // ---- dialog ----
  const dialog = document.createElement("dialog");
  dialog.className = "ss-dialog";
  dialog.setAttribute("aria-label", "Search the site");
  dialog.innerHTML = `<div class="ss-head"><label class="ss-label" for="ss-input">Search Independent Tribunal</label>
    <input id="ss-input" class="ss-input" type="search" autocomplete="off" spellcheck="false" placeholder="Try: Division 252, Chamberlain, section 13" aria-describedby="ss-help" aria-controls="ss-results">
    <button type="button" class="ss-close" aria-label="Close search"><span class="ss-close-esc" aria-hidden="true">Esc</span><span class="ss-close-label" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>Close</span></button></div>
    <p id="ss-help" class="ss-help">Every word must appear. Put "an exact phrase" in quotes. Results link to the paragraph.</p>
    <p class="ss-status" role="status" aria-live="polite"></p>
    <ol id="ss-results" class="ss-results"></ol>`;
  const input = dialog.querySelector(".ss-input");
  const list = dialog.querySelector(".ss-results");
  const status = dialog.querySelector(".ss-status");

  const render = () => {
    const q = input.value.trim();
    list.replaceChildren();
    if (!q) { status.textContent = ""; return; }
    if (!index) { status.textContent = "Loading the index…"; return; }
    const { results, total, pages, terms } = search(q);
    status.textContent = total ? `${total} matching block${total === 1 ? "" : "s"} on ${pages} page${pages === 1 ? "" : "s"}${total > results.length ? `; showing the best ${results.length}` : ""}.` : "No matches. Try fewer or shorter words.";
    for (const r of results) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = r.u;
      a.className = "ss-hit";
      const page = document.createElement("span");
      page.className = "ss-page";
      page.textContent = r.u.split("#")[0] === here ? `This page · ${r.p}` : r.p;
      const head = document.createElement("strong");
      head.className = "ss-heading";
      head.append(markText(r.h || r.p, terms));
      const text = document.createElement("span");
      text.className = "ss-snippet";
      text.append(snippet(r, terms));
      a.append(page, head, text);
      a.addEventListener("click", () => {
        try { sessionStorage.setItem(HL_KEY, JSON.stringify(terms)); } catch { /* private mode */ }
        if (r.u.split("#")[0] === here) { dialog.close(); setTimeout(() => highlight(terms, r.u.split("#")[1]), 0); }
      });
      li.append(a);
      list.append(li);
    }
  };

  let timer;
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(render, 90); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { const first = list.querySelector("a"); if (first) { e.preventDefault(); first.click(); } }
    if (e.key === "ArrowDown") { const first = list.querySelector("a"); if (first) { e.preventDefault(); first.focus(); } }
  });
  list.addEventListener("keydown", (e) => {
    const links = [...list.querySelectorAll("a")];
    const i = links.indexOf(document.activeElement);
    if (e.key === "ArrowDown" && i < links.length - 1) { e.preventDefault(); links[i + 1].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); (i > 0 ? links[i - 1] : input).focus(); }
  });
  dialog.querySelector(".ss-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  // Phones: keep the dialog inside the visible area while the on-screen keyboard is open.
  // iOS Safari shrinks and shifts the visual viewport for the keyboard without resizing the
  // layout viewport, so a full-screen dialog sized in vh/dvh would extend behind the keyboard.
  const vv = window.visualViewport;
  const fitViewport = () => {
    if (!vv || !dialog.open) return;
    dialog.style.setProperty("--ss-vvh", `${Math.round(vv.height)}px`);
    dialog.style.setProperty("--ss-vvt", `${Math.round(vv.offsetTop)}px`);
  };
  vv?.addEventListener("resize", fitViewport);
  vv?.addEventListener("scroll", fitViewport);
  let rootOverflow = "";
  const unlock = () => {
    document.documentElement.classList.remove("ss-open");
    document.documentElement.style.overflow = rootOverflow;
    dialog.style.removeProperty("--ss-vvh");
    dialog.style.removeProperty("--ss-vvt");
  };
  dialog.addEventListener("close", unlock);

  const open = () => {
    if (!dialog.isConnected) document.body.append(dialog);
    if (!dialog.open) {
      rootOverflow = document.documentElement.style.overflow;
      document.documentElement.classList.add("ss-open");
      document.documentElement.style.overflow = "hidden"; // no background scroll behind the dialog
      dialog.showModal();
    }
    fitViewport();
    input.focus({ preventScroll: true });
    input.select();
    if (!index) load().then(render).catch(() => { status.textContent = "Search could not load. Your browser’s find on page (Ctrl/Cmd+F) still works."; });
  };

  // ---- highlight the words on the page a result opened ----
  const SKIP = "script,style,nav,header,footer,dialog,mark.ss-mark,[aria-hidden='true']";
  const clearMarks = () => document.querySelectorAll("mark.ss-mark").forEach((m) => m.replaceWith(...m.childNodes));
  function highlight(terms, id) {
    const main = document.getElementById("main-content");
    if (!main || !terms?.length) return;
    clearMarks();
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement.closest(SKIP) || !n.nodeValue.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = [];
    while (walker.nextNode() && nodes.length < 4000) nodes.push(walker.currentNode);
    let marked = 0;
    for (const node of nodes) {
      if (marked > 300) break;
      const f = fold(node.nodeValue);
      if (!terms.some((t) => f.includes(t))) continue;
      const frag = markText(node.nodeValue, terms);
      frag.querySelectorAll("mark").forEach((m) => { m.className = "ss-mark"; marked++; });
      // A closed <details> would hide the match; open it.
      node.parentElement.closest("details:not([open])")?.setAttribute("open", "");
      node.replaceWith(frag);
    }
    const target = id ? document.getElementById(decodeURIComponent(id)) : null;
    const marks = [...main.querySelectorAll("mark.ss-mark")];
    const first = target ? marks.find((m) => target.contains(m) || (target.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)) : marks[0];
    (first ?? target)?.scrollIntoView({ block: "center" });
    first?.classList.add("ss-current");
  }

  document.addEventListener("keydown", (e) => {
    const typing = e.target.closest?.("input,textarea,select,[contenteditable='true']");
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) { e.preventDefault(); open(); }
    if (e.key === "Escape" && !dialog.open) clearMarks();
  });

  const start = () => {
    document.querySelectorAll(".global-search").forEach((b) => { b.hidden = false; b.addEventListener("click", open); });
    let terms = null;
    try { terms = JSON.parse(sessionStorage.getItem(HL_KEY)); sessionStorage.removeItem(HL_KEY); } catch { /* none */ }
    if (terms) highlight(terms, location.hash.slice(1));
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

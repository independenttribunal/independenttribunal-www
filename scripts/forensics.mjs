import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

export const forensicPath = "/forensics/sovereign-ai/";
export const normalizeExtract = (text) => text.replace(/\s+/g, " ").trim();

// Context is common to both versions and must surround the edit in source order.
export function validateChangeContext(change, pages) {
  const excerpts = change.after.split("\n");
  if (!Array.isArray(change.context) || change.context.length !== excerpts.length) throw new Error("Expected context for every diff hunk");
  if (change.before && excerpts.length !== 1) throw new Error("Replacement must have one diff hunk");
  change.context.forEach((context, i) => {
    if (!Array.isArray(context.before) || !Array.isArray(context.after) || !context.before.length && !context.after.length) throw new Error("Diff hunk needs surrounding context");
    for (let version = 0; version < 2; version++) {
      const source = pages[version][change.pages[version] - 1];
      const edit = version === 0 ? change.before : excerpts[i];
      const ordered = [...context.before, ...(edit ? [edit] : []), ...context.after];
      let offset = 0;
      for (const text of ordered) {
        if (typeof text !== "string" || !text.trim()) throw new Error("Empty context excerpt");
        const normalized = normalizeExtract(text);
        const index = source?.indexOf(normalized, offset) ?? -1;
        if (index < 0) throw new Error(`Context missing or out of order: ${change.id}, v${version + 1}`);
        offset = index + normalized.length;
      }
    }
  });
}

export async function loadForensics(dataDir) {
  const dir = join(dataDir, "forensics", "sovereign-ai");
  const record = JSON.parse(await readFile(join(dir, "record.json"), "utf8"));
  if (record.id !== "sovereign-ai" || !/^\d{4}-\d{2}-\d{2}$/.test(record.checked)) throw new Error("Invalid forensic record identity/date");
  if (record.versions.map(v=>v.id).join(",") !== "v1,v2,v3" || record.changes.length !== 9) throw new Error("Expected three versions and the original nine grouped edits");
  const pages = [];
  for (const v of record.versions) {
    if (!/^[A-Za-z]\*{8}$/.test(v.author_masked)) throw new Error("Expected a masked PDF author initial");
    if (!/^guidance-v[123]\.pdf$/.test(v.file) || v.text_file !== v.file.replace(/pdf$/, "txt")) throw new Error("Unsafe forensic source path");
    const bytes = await readFile(join(dir, v.file));
    if (bytes.length !== v.bytes || createHash("sha256").update(bytes).digest("hex") !== v.sha256) throw new Error(`Evidence hash mismatch: ${v.id}`);
    pages.push((await readFile(join(dir, v.text_file), "utf8")).split("\f").slice(0, v.pages).map(normalizeExtract));
    if (pages.at(-1).length !== v.pages) throw new Error(`Evidence page count mismatch: ${v.id}`);
  }
  for (const url of [...Object.values(record.links), ...Object.values(record.december.sources), ...record.versions.flatMap((v) => [v.url, v.archive_url]).filter(Boolean)]) {
    if (new URL(url).protocol !== "https:") throw new Error("Forensic links require HTTPS");
  }
  const ids = new Set();
  const checkExcerpt = (text, version, page) => {
    if (!pages[version][page - 1]?.includes(normalizeExtract(text))) throw new Error(`Excerpt absent from ${record.versions[version].id} page ${page}: ${text}`);
  };
  for (const c of record.changes) {
    if (!/^c\d{2}$/.test(c.id) || ids.has(c.id) || !c.title || !c.kind || !c.analysis) throw new Error("Invalid forensic change");
    ids.add(c.id);
    if (c.before) checkExcerpt(c.before, 0, c.pages[0]);
    for (const excerpt of c.after.split("\n")) checkExcerpt(excerpt, 1, c.pages[1]);
    validateChangeContext(c, pages);
  }
  for (const p of record.unchanged_passages) for (let v = 0; v < 2; v++) checkExcerpt(p.text, v, p.pages[v]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.december.checked) || !record.december.changes.length) throw new Error("Missing December evidence");
  for (const c of record.december.changes) {
    if (!/^dec-\d{2}$/.test(c.id) || ids.has(c.id) || !c.title || !c.kind || !c.note || !c.after || c.pages.length !== 2) throw new Error("Invalid December change");
    ids.add(c.id);
    c.pages.forEach((p,i)=>{ if (!pages[i+1][p-1]) throw new Error("Invalid December source page"); });
    if (c.before) checkExcerpt(c.before, 1, c.pages[0]);
    checkExcerpt(c.after, 2, c.pages[1]);
  }
  for (const item of [record.december.funding, record.december.notification])
    for (let i=0;i<2;i++) checkExcerpt(item.excerpt,i+1,item.pages[i]);
  return record;
}

export function forensicTile(r) {
  return {kind:"forensics", id:r.id, title:r.title, label:r.subtitle, summary:r.summary, tags:["uk", "forensics", "ai", "foi", "procurement"], href:forensicPath, uk:true};
}

export function publicForensics(r) {
  const {id,title,subtitle,summary,checked,versions} = r;
  return {id,title,subtitle,summary,checked,versions,links:{foi:r.links.foi,letter:r.links.letter},
    changes:r.changes.map(({analysis,...c})=>c), december:r.december};
}
export function forensicText(r,site) {
  return "## "+r.title+"\nURL: "+site.url+forensicPath+"\nSupporting evidence\n"+JSON.stringify(publicForensics(r),null,2);
}

// Longest-common-subsequence matching preserves exact text and marks changed words.
export function wordDiff(before,after) {
  const tokens=s=>s.match(/\s+|[\p{L}\p{N}’']+|[^\s\p{L}\p{N}’']/gu)??[];
  const a=tokens(before??""),b=tokens(after);
  const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
    dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const left=[],right=[];let i=0,j=0;
  while(i<a.length||j<b.length) {
    if(i<a.length&&j<b.length&&a[i]===b[j]) {
      left.push({text:a[i++],changed:false});right.push({text:b[j++],changed:false});
    } else if(i<a.length&&(j===b.length||dp[i+1][j]>=dp[i][j+1])) left.push({text:a[i++],changed:true});
    else right.push({text:b[j++],changed:true});
  }
  return {before:left,after:right};
}
export async function publishForensics({record:r,dataDir,put,page,escapeHtml:e,site}) {
  const link=(url,label)=>'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(label)+' ↗</a>';
  for(const v of r.versions) {
    await put("forensics/sovereign-ai/"+v.file,await readFile(join(dataDir,"forensics",r.id,v.file)));
    await put("forensics/sovereign-ai/"+v.text_file,await readFile(join(dataDir,"forensics",r.id,v.text_file),"utf8"));
  }
  await put("data/forensics/sovereign-ai.json",{...publicForensics(r),url:site.url+forensicPath});
  await put("forensics/index.html",page({title:"forensics",path:"/forensics/",seo:{type:"CollectionPage",date:r.december.checked},card:{kicker:"Supporting evidence",title:"Forensics"},description:"Document comparisons, source files and archives.",
    body:'<p class="kicker">Independent Tribunal · supporting evidence</p><h1>forensics</h1><p class="lede">Document differences, sources and metadata.</p><ul class="policy-list"><li><h2><a href="'+forensicPath+'">'+e(r.title)+' →</a></h2><p>'+e(r.summary)+'</p><p class="meta">3 guidance files · 2 comparisons</p></li></ul>'}));
  const highlighted=tokens=>tokens.map(t=>t.changed?'<mark>'+e(t.text)+'</mark>':e(t.text)).join("");
  const row=(kind,tokens)=>{
    const tag=kind==="removed"?"del":"ins";
    return '<div class="diff-row '+kind+'"><span class="diff-sign" aria-label="'+kind+'">'+(kind==="removed"?"−":"+")+'</span><'+tag+'>'+highlighted(tokens)+'</'+tag+'></div>';
  };
  const contextRow=text=>'<div class="diff-row context"><span class="diff-sign" aria-label="unchanged context"> </span><span class="diff-text">'+e(text)+'</span></div>';
  const renderChanges=(items,versions)=>items.map((c,i)=>{
    const pages=versions.map((v,n)=>link(forensicPath+v.file+"#page="+c.pages[n],v.id+" p"+c.pages[n])).join(" → ");
    const hunks=c.after.split("\n").map((after,n)=>{
      const diff=wordDiff(c.before,after);
      const context=c.context?.[n] ?? {before:[],after:[]};
      return context.before.map(contextRow).join("")+(c.before?row("removed",diff.before):"")+row("added",diff.after)+context.after.map(contextRow).join("");
    }).join("");
    return '<article class="forensic-change" id="'+c.id+'"><h3><span class="change-number">'+String(i+1).padStart(2,"0")+'</span> '+e(c.title)+'</h3><div class="forensic-diff"><div class="diff-header"><span>'+e(c.kind)+'</span><span>'+pages+'</span></div>'+hunks+'</div>'+(c.note?'<p class="forensic-small">'+e(c.note)+'</p>':"")+'</article>';
  }).join("");
  const metadataRow=(label,fn)=>'<tr><th scope="row">'+label+'</th>'+r.versions.map(v=>'<td>'+fn(v)+'</td>').join("")+'</tr>';
  const style='<style>'+
    '.forensic-content{font:15px/1.6 var(--it-sans)}.forensic-content h1,.forensic-content h2,.forensic-content h3{font-family:var(--it-sans);letter-spacing:normal}'+
    '.forensic-content h1{font-size:clamp(30px,5vw,42px);margin-bottom:.4rem}.forensic-content h2{font-size:21px;margin:2rem 0 .8rem}.forensic-content h3{font-size:16px;font-weight:600;margin:0 0 .7rem}'+
    '.forensic-links,.diff-legend{display:flex;flex-wrap:wrap;gap:.5rem 1.2rem;font-size:13px;margin:.8rem 0}'+
    '.forensic-table{overflow-x:auto;border:1px solid var(--line);border-radius:var(--it-r);background:white}.forensic-table table{width:100%;border-collapse:collapse;font-size:13px}.forensic-table th,.forensic-table td{padding:.6rem .75rem;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}.forensic-table th{font-weight:600}.forensic-table thead{background:var(--it-paper-2)}.forensic-table tr:last-child>*{border-bottom:0}'+
    '.forensic-files table{table-layout:fixed}.forensic-files th:first-child{width:22%}.forensic-files td{overflow-wrap:anywhere}.forensic-files code{font-size:11px;overflow-wrap:anywhere}.forensic-files details{margin-top:.4rem}.forensic-files summary{cursor:pointer;font-weight:600}.forensic-small{font-size:12px;color:var(--muted);margin:.6rem 0}'+
    '.forensic-change{margin:1.8rem 0;scroll-margin-top:1rem}.change-number{font:600 13px var(--it-mono);color:var(--muted)}.forensic-diff{border:1px solid var(--line);border-radius:var(--it-r);overflow:hidden;background:white}'+
    '.diff-header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem 1rem;background:var(--it-paper-2);border-bottom:1px solid var(--line);padding:.5rem .75rem;font:12px/1.6 var(--it-mono)}'+
    '.diff-row{display:grid;grid-template-columns:30px minmax(0,1fr);font:13px/1.7 var(--it-mono)}.diff-row del,.diff-row ins,.diff-text{display:block;text-decoration:none;white-space:pre-wrap;overflow-wrap:anywhere;padding:.5rem .7rem}.diff-sign{text-align:center;padding:.5rem 0;user-select:none}.diff-row.context{background:#fff;color:#424a53}.context .diff-sign{background:var(--it-paper-2)}'+
    '.removed{background:#ffebe9}.removed .diff-sign{background:#ffd7d5;color:#82071e}.added{background:#e6ffec}.added .diff-sign{background:#ccffd8;color:#116329}.diff-row mark{color:inherit;border-radius:2px}.removed mark{background:#ffcecb}.added mark{background:#abf2bc}'+
    '.diff-legend span{padding:1px 6px;border-radius:var(--it-r)}.diff-legend .exact{background:#abf2bc}.diff-legend .context{background:white;border:1px solid var(--line)}'+
    '.forensic-switch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem;margin:1.25rem 0}.forensic-switch a{display:block;border:1px solid var(--it-ink);padding:.6rem .75rem;line-height:1.35;text-decoration:none;font-weight:700;color:var(--it-ink)}.forensic-switch a span{display:block;font:12px/1.5 var(--it-mono);margin-top:.25rem}.forensic-switch a[aria-current="true"],.forensic-switch a:hover{background:var(--it-mark)}.forensic-switch a:focus-visible{outline:2px solid var(--it-focus);outline-offset:2px}.forensic-panel[hidden]{display:none}.forensic-funding{background:var(--it-paper-2);border-top:2px solid var(--it-ink);padding:1rem}'+
    '@media(max-width:600px){.forensic-table th,.forensic-table td{padding:.5rem}.forensic-files table{font-size:12px}.forensic-files th:first-child{width:25%;overflow-wrap:anywhere}.forensic-files th,.forensic-files td{padding:.4rem}.forensic-switch a{padding:.55rem}.forensic-switch a span{font-size:11px}.diff-row{font-size:12px;grid-template-columns:23px minmax(0,1fr)}}'+
    '</style>';
  const names=["v1 · original","v2 · September","v3 · December"];
  const legend='<div class="diff-legend"><span class="removed">− removed</span><span class="added">+ added</span><span class="exact">darker = exact words changed</span><span class="context">white = unchanged context</span></div>';
  const panels=[{id:"comparison", title:"nine wording changes", versions:r.versions.slice(0,2), items:r.changes},
    {id:"update-2",title:"ten changes in the December guidance",versions:r.versions.slice(1),items:r.december.changes}];
  const panel=(p,j)=>'<section class="forensic-panel" id="'+p.id+'"><h2>'+e(p.title)+'</h2>'+legend+
    '<p class="forensic-small">'+(j===0?'Nearby wording is shown for context, with PDF line wrapping normalised. Only the changed passages are coloured.':'Selected passages from the PDFs. Notes below each diff explain what changed; this is not a complete redline.')+'</p>'+
    '<div class="forensic-table"><table><thead><tr><th>#</th><th>change</th><th>pages '+p.versions[0].id+' → '+p.versions[1].id+'</th></tr></thead><tbody>'+
    p.items.map((c,i)=>'<tr><td>'+String(i+1).padStart(2,"0")+'</td><td><a href="#'+c.id+'">'+e(c.title)+'</a></td><td>'+c.pages[0]+' → '+c.pages[1]+'</td></tr>').join("")+
    '</tbody></table></div>'+renderChanges(p.items,p.versions)+(j===1?
    '<aside class="forensic-funding"><h3>Supplier notification · unchanged wording</h3><p>'+e(r.december.notification.note)+'</p><div class="forensic-links">'+
    link(forensicPath+p.versions[0].file+"#page="+r.december.notification.pages[0],"v2 p10")+link(forensicPath+p.versions[1].file+"#page="+r.december.notification.pages[1],"v3 p11")+'</div></aside>'+
    '<aside class="forensic-funding"><h3>Funding discrepancy · not a change between the PDFs</h3><p>'+e(r.december.funding.note)+'</p><div class="forensic-links">'+
    link(forensicPath+p.versions[0].file+"#page=1","v2 p1")+link(forensicPath+p.versions[1].file+"#page=1","v3 p1")+
    link(r.december.sources.programme,"programme page")+link(r.december.sources.announcement,"2 December announcement")+link(r.december.sources.budget,"Budget")+'</div></aside>':"")+'</section>';
  const body=style+'<div class="forensic-content"><p class="kicker"><a href="/forensics/">forensics</a> · supporting evidence</p><h1>'+e(r.title)+'</h1><p>'+e(r.subtitle)+'</p>'+
    '<div class="forensic-links">'+link(r.links.foi,"original FOI")+link(r.links.letter,"open letter")+'</div>'+
    '<nav class="forensic-switch" aria-label="Guidance comparisons"><a href="#comparison">Update 1 <span>Original → September</span></a><a href="#update-2">Update 2 <span>September → December</span></a></nav>'+
    '<section id="documents"><h2>the three files</h2><div class="forensic-table forensic-files"><table><thead><tr><th scope="col">PDF metadata</th>'+names.map(n=>'<th scope="col">'+e(n)+'</th>').join("")+'</tr></thead><tbody>'+
    metadataRow("sources",v=>link(v.url,"original PDF")+"<br>"+(v.archive_url?link(v.archive_url,"web archive")+"<br>":"")+link(forensicPath+v.file,"preserved copy"))+
    metadataRow("PDF author metadata (masked)",v=>e(v.author_masked))+
    metadataRow("created",v=>e(v.created))+metadataRow("archive capture",v=>e(v.archive_timestamp??"Not verified"))+
    metadataRow("pages",v=>v.pages)+metadataRow("bytes",v=>v.bytes.toLocaleString("en-GB"))+
    metadataRow("SHA-256",v=>'<details><summary>file fingerprint</summary><code>'+v.sha256+'</code><p>'+link(forensicPath+v.text_file,"extracted text")+'</p></details>')+
    '</tbody></table></div><p class="forensic-small">PDF creation timestamps are metadata, not publication dates. The original, archived and preserved copies of v1 and v2 matched byte-for-byte on '+e(r.checked)+'. V3 is marked “Last updated: '+e(r.versions[2].label_date)+'” and was obtained from the official programme page on '+e(r.december.downloaded)+'. The Wayback capture from '+e(r.versions[2].archive_timestamp)+' matched the preserved v3 PDF byte-for-byte. Its first publication date was not verified. Version numbers are comparison labels.</p></section>'+
    panels.map(panel).join("")+'</div><script defer src="/sovereign-ai-tabs.js"></script>';
  await put("forensics/sovereign-ai/index.html",page({title:r.title,description:r.summary,path:forensicPath,seo:{type:"Article",date:r.december.checked,json:"/data/forensics/sovereign-ai.json"},card:{kicker:"Document forensics"},
    meta:'<p class="meta">checked '+e(r.december.checked)+' · <a href="/data/forensics/sovereign-ai.json">structured JSON</a> · <a href="'+site.source_repo+'/commits/main/data/forensics/sovereign-ai">edit history</a></p>',body}));
}

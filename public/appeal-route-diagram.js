// The criminal appeal route from the Crown Court, England and Wales. Static diagram: no data leaves the page.
(() => {
  const root = document.getElementById("appeal-route-diagram");
  if (!root) return;
  const style = document.createElement("style");
  style.textContent = `
    .ar-wrap { margin:1.5rem 0; padding:1.25rem; border:1px solid var(--it-line); border-left:3px solid var(--it-accent); background:var(--it-paper-2); }
    .ar-wrap h3 { margin:0 0 .3rem; }
    .ar-wrap > p.ar-sub { margin:.2rem 0 1rem; font:14px/1.5 var(--it-sans); color:var(--it-muted); }
    .ar-flow { display:flex; flex-direction:column; align-items:stretch; max-width:46rem; margin:0 auto; }
    .ar-box { background:#fff; border:1px solid var(--it-ink); border-radius:var(--it-r); padding:.7rem .9rem; font:15px/1.45 var(--it-sans); }
    .ar-box b.ar-label { display:block; font:500 12px/1.4 var(--it-mono); text-transform:uppercase; letter-spacing:.05em; color:var(--it-accent-ink); margin-bottom:.15rem; }
    .ar-box strong { font-weight:700; }
    .ar-arrow { text-align:center; font:500 12.5px/1.3 var(--it-mono); color:var(--it-muted); padding:.35rem 0; }
    .ar-arrow::before { content:"↓"; display:block; font-size:18px; color:var(--it-ink); line-height:1; }
    .ar-split { display:grid; grid-template-columns:1fr 1fr; gap:.8rem; }
    .ar-split .ar-box { border-style:solid; }
    .ar-end { background:var(--it-paper); border:1px dashed var(--it-muted); }
    .ar-side { margin-top:1.2rem; display:grid; grid-template-columns:repeat(3,1fr); gap:.8rem; }
    .ar-side .ar-box { border-top:4px solid var(--it-mark); }
    .ar-note { margin:1rem 0 0; font:13px/1.5 var(--it-sans); color:var(--it-muted); }
    @media (max-width: 720px) { .ar-split, .ar-side { grid-template-columns:1fr; } }
  `;
  document.head.appendChild(style);
  const box = (label, text, cls = "") => `<div class="ar-box ${cls}"><b class="ar-label">${label}</b>${text}</div>`;
  const arrow = (text) => `<div class="ar-arrow">${text}</div>`;
  root.innerHTML = `<div class="ar-wrap" role="figure" aria-label="Diagram of the criminal appeal route from the Crown Court to the Court of Appeal (Criminal Division), with renewal, the Supreme Court and the Criminal Cases Review Commission">
    <h3>The appeal route from the Crown Court</h3>
    <p class="ar-sub">A map of the ordinary route for a convicted defendant in England and Wales, not a timetable and not legal advice. Deadlines are set by the Criminal Appeal Act 1968 and the Criminal Procedure Rules.</p>
    <div class="ar-flow">
      ${box("Start", "<strong>Crown Court:</strong> conviction by a jury, sentence, or both.")}
      ${arrow("Within 28 days: of conviction (conviction appeal) or of sentence (sentence appeal)")}
      ${box("Notice", "<strong>Appeal notice (Form NG)</strong> with written grounds. Late notices need an application to extend time, with reasons.")}
      ${arrow("Usually decided on the papers")}
      ${box("Filter 1 · Single judge", "<strong>Single judge of the Court of Appeal</strong> grants leave, grants limited leave, refuses leave, or refers the application to the full court.")}
      <div class="ar-split" style="margin-top:.8rem">
        ${box("If leave is granted", "The case goes to a full appeal hearing.")}
        ${box("If leave is refused", "The applicant may <strong>renew</strong> within 14 days of being served with the refusal. The renewed application goes to the full court.")}
      </div>
      ${arrow("Renewal granted, or leave already granted")}
      ${box("Filter 2 and merits · Full court", "<strong>Full court of the Court of Appeal (Criminal Division)</strong>, two or three judges. Conviction appeals are decided by at least three. It decides a renewed application for leave and, if leave is given, the appeal itself.")}
      <div class="ar-split" style="margin-top:.8rem">
        ${box("Appeal allowed", "Conviction quashed (a retrial may be ordered, s.7); or a verdict for a lesser offence substituted (s.3); or sentence reduced. On a defendant’s sentence appeal, the overall sentence cannot be made more severe (s.11(3)).")}
        ${box("Appeal dismissed, or renewal refused", "The conviction and sentence stand. A loss-of-time direction is possible after a refused renewal (s.29).", "ar-end")}
      </div>
    </div>
    <div class="ar-side">
      ${box("Alternative to leave", "<strong>Trial judge’s certificate</strong> that the case is fit for appeal, within 28 days (ss.1(2)(b), 11(1A)).")}
      ${box("Further appeal", "<strong>Supreme Court</strong>, only if the Court of Appeal certifies a point of law of general public importance and leave is given (s.33).")}
      ${box("Later review", "<strong>Criminal Cases Review Commission</strong> can refer a case back if new evidence or argument creates a real possibility the Court of Appeal would not uphold it.")}
    </div>
    <p class="ar-note">Prosecution routes, such as appeals against terminating rulings during a trial, Attorney General’s references and retrials after acquittal for serious offences, are separate and are set out in the article.</p>
  </div>`;
})();

// Proposed judicial severability framework. Static diagram: no data leaves the page.
(() => {
  const root = document.getElementById("severability-diagram");
  if (!root) return;
  const style = document.createElement("style");
  style.textContent = `
    .sv-wrap { margin:1.5rem 0; padding:1.25rem; border:1px solid var(--line, var(--it-line)); border-left:3px solid var(--gold, var(--it-accent)); background:var(--it-paper-2); }
    .sv-wrap h3 { margin:0 0 .3rem; }
    .sv-label { display:inline-block; margin:0 0 .6rem; padding:.15rem .5rem; font:700 12px/1.4 var(--it-sans); letter-spacing:.06em; text-transform:uppercase; border:1px dashed var(--muted, var(--it-muted)); }
    .sv-wrap > p { margin:.2rem 0 1rem; font:14px/1.5 var(--it-sans); color:var(--muted, var(--it-muted)); }
    .sv-row { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); gap:.8rem; align-items:stretch; margin:0 0 1.3rem; position:relative; }
    @media (max-width: 720px) { .sv-row { grid-template-columns:1fr; } }
    .sv-row:not(:last-child)::after { content:"↓ yes"; position:absolute; left:1rem; bottom:-1.25rem; font:12px/1 var(--it-sans); color:var(--muted, var(--it-muted)); }
    .sv-row.sv-turn::after { content:"↓ no, or unclear"; }
    .sv-q, .sv-out { padding:.65rem .8rem; background:#fff; border:1px solid var(--line, var(--it-line)); border-radius:var(--it-r); font:14px/1.45 var(--it-sans); }
    .sv-q { border-left:4px solid var(--navy, var(--it-ink)); }
    .sv-out { border-left:4px solid var(--gold, var(--it-accent)); }
    .sv-out.sv-end { border-left-color:#8b1e1e; background:#fbf1f1; }
    .sv-out.sv-ok { background:#f3f6f1; }
    .sv-q b, .sv-out b { display:block; font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--muted, var(--it-muted)); margin-bottom:.15rem; }
    .sv-key { margin-top:.4rem; font:13px/1.5 var(--it-sans); color:var(--muted, var(--it-muted)); }
  `;
  document.head.appendChild(style);
  const row = (n, q, outLabel, out, cls = "", turn = false) => `<div class="sv-row${turn ? " sv-turn" : ""}"><div class="sv-q"><b>Step ${n}</b>${q}</div><div class="sv-out ${cls}"><b>${outLabel}</b>${out}</div></div>`;
  root.innerHTML = `<div class="sv-wrap" role="figure" aria-label="Proposed judicial severability framework, a proposal by the Independent Tribunal, not an existing legal test">
    <span class="sv-label">Proposal · not an existing legal test</span>
    <h3>The judicial severability test (proposed)</h3>
    <p>Read down the left column. Each box on the right says when you stop at that step. Otherwise follow the arrow down. Navy edge: the question. Gold edge: the outcome.</p>
    ${row(1, "An error is identified in a judgment. Is it <strong>objectively verifiable</strong>: a matter of record, document or history that can be checked, not a matter of judgment?", "If no", "A matter of evaluation. Use the ordinary appeal routes (CPR 52.21(3): wrong, or unjust because of a serious irregularity).")}
    ${row(2, "Did the error play a <strong>material</strong> part in the reasoning, even if it was not decisive? (Compare E v SSHD [2004] EWCA Civ 49 at [66].)", "If no: localised error", "Correct it. The judgment otherwise stands.", "sv-ok")}
    ${row(3, "Can the conclusion stand on reasons that are <strong>genuinely independent</strong> of the error, shown and not just assumed?", "If yes: material but severable", "Formally acknowledge the error. The conclusion may stand on the independent reasons.", "sv-ok", true)}
    <div class="sv-row"><div class="sv-q"><b>Step 4 · if no, or unclear</b>Systemic integrity failure (proposed category). A <strong>rebuttable presumption of compromised reliability</strong> applies: the burden falls on showing that the rest is reliable.</div><div class="sv-out sv-end"><b>Outcome</b>An independent reviewing court re-examines the whole judgment. If the reasoning cannot safely be separated from the error, the judgment is set aside in its entirety. The original stays public, with its later status clearly marked.</div></div>
    <p class="sv-key">Steps 1 to 3 track existing law on material mistakes of fact. Step 4 and the presumption are the Independent Tribunal’s proposal.</p>
  </div>`;
})();

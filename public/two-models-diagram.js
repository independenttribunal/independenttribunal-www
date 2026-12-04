// Two models of who decides whether a defence reaches the jury. Static diagram: no data leaves the page.
(() => {
  const root = document.getElementById("two-models-diagram");
  if (!root) return;
  const style = document.createElement("style");
  style.textContent = `
    .tm-wrap { margin:1.5rem 0; padding:1.25rem; border:1px solid var(--line, var(--it-line)); border-left:3px solid var(--gold, var(--it-accent)); background:var(--it-paper-2); }
    .tm-wrap h3 { margin:0 0 .3rem; }
    .tm-wrap > p { margin:.2rem 0 1rem; font:14px/1.5 var(--it-sans); color:var(--muted, var(--it-muted)); }
    .tm-grid { display:grid; grid-template-columns:1fr 1fr; gap:1.2rem; }
    @media (max-width: 720px) { .tm-grid { grid-template-columns:1fr; } }
    .tm-lane h4 { margin:0 0 .6rem; font:700 15px/1.3 var(--it-sans); letter-spacing:.02em; text-transform:uppercase; }
    .tm-step { position:relative; padding:.65rem .8rem; margin:0 0 1.4rem; background:#fff; border:1px solid var(--line, var(--it-line)); border-radius:var(--it-r); font:14px/1.45 var(--it-sans); }
    .tm-step:not(:last-child)::after { content:"↓"; position:absolute; left:50%; bottom:-1.35rem; transform:translateX(-50%); color:var(--muted, var(--it-muted)); font-size:16px; }
    .tm-step.judge { border-left:4px solid var(--navy, var(--it-ink)); }
    .tm-step.jury { border-left:4px solid var(--gold, var(--it-accent)); }
    .tm-step.gate { background:#eef1f7; }
    .tm-step b { display:block; font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--muted, var(--it-muted)); margin-bottom:.15rem; }
    .tm-split { display:grid; grid-template-columns:1fr 1fr; gap:.5rem; margin:0 0 1.4rem; }
    .tm-split .tm-step { margin:0; }
    .tm-split .tm-step::after { display:none; }
    .tm-key { margin-top:.6rem; font:13px/1.5 var(--it-sans); color:var(--muted, var(--it-muted)); }
    .tm-key span { display:inline-block; width:.8rem; height:.8rem; vertical-align:-.1rem; margin:0 .3rem 0 .8rem; }
  `;
  document.head.appendChild(style);
  const step = (who, label, text, extra = "") => `<div class="tm-step ${who} ${extra}"><b>${label}</b>${text}</div>`;
  root.innerHTML = `<div class="tm-wrap" role="figure" aria-label="Two models of who decides whether a defence reaches the jury">
    <h3>Two models, side by side</h3>
    <p>A map, not a recommendation. Navy edge: the judge decides. Gold edge: the jury decides.</p>
    <div class="tm-grid">
      <div class="tm-lane"><h4>Gatekeeper model (current law)</h4>
        ${step("judge", "1 · Evidence", "Defence evidence is called; the judge takes it at its highest.")}
        ${step("judge", "2 · Gate", "Could a reasonable jury, properly directed, find the defence made out? Considerable caution; no substituting the judge’s view (AG’s Reference No 1 of 2023, [64]).", "gate")}
        <div class="tm-split">
          ${step("judge", "No", "Defence withdrawn. Evidence relevant only to it may be excluded.")}
          ${step("jury", "Yes", "Defence left; prosecution must disprove it.")}
        </div>
        ${step("jury", "3 · Verdict", "The jury decides the remaining issues and returns the verdict. No directed conviction (Wang, [18]).")}
      </div>
      <div class="tm-lane"><h4>Jury-first model (critics’ composite)</h4>
        ${step("judge", "1 · Evidence", "Defence evidence is called.")}
        ${step("judge", "2 · Gate", "Is there any evidence at all on each element, however tenuous? Withdraw only if none, or a technical requirement is missing (Cinous dissent; Nicholson as quoted in 2023).", "gate")}
        <div class="tm-split">
          ${step("judge", "None", "Defence withdrawn.")}
          ${step("jury", "Some", "Defence left with directions on its strict legal limits; more context heard.")}
        </div>
        ${step("jury", "3 · Verdict", "The jury weighs the defence and returns the verdict.")}
      </div>
    </div>
    <p class="tm-key">In both models the judge decides what the defence means in law, and an acquittal is final.</p>
  </div>`;
})();

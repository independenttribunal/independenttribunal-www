// The on/off switch for the flamingo mariachi band on /research/palestine-action/, and the loader for its 3D version
// (scripts/flamingo-band-3d.mjs, bundled into /flamingo-band-3d.js). The flat SVG band stays if WebGL is unavailable
// or the 3D code fails to load.
(() => {
  const band = document.querySelector(".pa-band");
  if (!band || band.dataset.flamingosReady) return;
  band.dataset.flamingosReady = "1";
  const law = band.closest(".pa-law");
  const control = document.querySelector(".pa-flamingo-control");
  const toggle = document.querySelector("#pa-flamingo-switch");
  const KEY = "independent-tribunal.flamingos";

  const savedOn = () => {
    try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
  };
  let enabled = savedOn();
  let observer = null, near = !("IntersectionObserver" in window);
  let loading = false, module3d = null, instance = null, webgl = null;

  function disconnect() {
    if (observer) { observer.disconnect(); observer = null; }
  }
  function mount() {
    if (!enabled || instance || !module3d) return;
    instance = module3d.mountFlamingoBand(band) || null;
  }
  function load() {
    if (!enabled || !near || instance) return;
    if (module3d) { mount(); return; }
    if (loading) return;
    if (webgl === null) {
      const probe = document.createElement("canvas");
      try { webgl = !!(window.WebGL2RenderingContext && probe.getContext("webgl2")) || !!probe.getContext("webgl"); } catch { webgl = false; }
    }
    if (!webgl) return;
    loading = true;
    import("/flamingo-band-3d.js?v=switch-1").then((m) => {
      loading = false;
      module3d = m;
      mount(); // does nothing if the visitor switched the flamingos off while the code was loading
    }).catch(() => { loading = false; });
  }
  function observe() {
    if (!enabled) return;
    if (near) { load(); return; }
    if (observer) return;
    observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        near = true;
        disconnect();
        load();
      }
    }, { rootMargin: "300px" });
    observer.observe(band);
  }
  function apply() {
    band.hidden = !enabled;
    if (law) law.classList.toggle("pa-flamingos-off", !enabled);
    if (toggle) toggle.setAttribute("aria-pressed", String(enabled));
    if (enabled) observe();
    else {
      disconnect();
      if (instance) { instance.stop(); instance = null; }
    }
  }
  if (toggle) {
    toggle.addEventListener("click", () => {
      enabled = !enabled;
      try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch { /* storage unavailable: keep the choice for this visit */ }
      apply();
    });
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY && e.key !== null) return;
    const next = savedOn();
    if (next !== enabled) { enabled = next; apply(); }
  });
  apply();
  if (control) control.hidden = false;
})();

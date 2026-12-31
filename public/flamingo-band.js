// Loads the 3D flamingo mariachi band (scripts/flamingo-band-3d.mjs, bundled into /flamingo-band-3d.js)
// on /research/palestine-action/. The flat SVG band stays if WebGL is unavailable or the 3D code fails to load.
(() => {
  const band = document.querySelector(".pa-band");
  if (!band || band.dataset.mounted3d) return;
  const probe = document.createElement("canvas");
  let ok = false;
  try { ok = !!(window.WebGL2RenderingContext && probe.getContext("webgl2")) || !!probe.getContext("webgl"); } catch { ok = false; }
  if (!ok) return;
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    import("/flamingo-band-3d.js?v=walk-1").then((m) => m.mountFlamingoBand(band)).catch(() => {});
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: "300px" });
    io.observe(band);
  } else start();
})();

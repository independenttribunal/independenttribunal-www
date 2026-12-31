// The 3D flamingo mariachi band for the legal notice at the top of /research/palestine-action/.
// Ported from PlanetaryCouncil/operation-naza-line (src/band.js), where the same five flamingos
// are modelled in three.js from scaled spheres and walk and dance along the briefing button.
// Here they walk and dance from left to right along the border, returning from the left as they leave the right edge.
// Loaded only by flamingo-band.js, and only when the band is near the screen.
import {
  Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, MeshStandardMaterial,
  OrthographicCamera, Quaternion, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from "three";

// All five face right while walking. A common speed keeps the spacing between them.
const WALK_SPEED = 30;
const STRIDE = 18;
const EDGE_MARGIN = 70;

// The bottom of each flamingo's planted foot. One foot of every flamingo is always planted here,
// while the body bobs and the other foot steps above it.
const FOOT_SOLE = 2.1 - 2;

export function mountFlamingoBand(el) {
  if (!el || el.dataset.mounted3d) return false;
  const canvas = document.createElement("canvas");
  let gl = null;
  try { gl = canvas.getContext("webgl2", { alpha: true, antialias: true }) || canvas.getContext("webgl", { alpha: true, antialias: true }); } catch { gl = null; }
  if (!gl) return false; // the flat SVG band stays
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true }); } catch { return false; }
  el.dataset.mounted3d = "1";
  canvas.className = "pa-band-3d";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new Scene(), camera = new OrthographicCamera(0, 1, 112, 0, 0.1, 800);
  camera.position.z = 400;
  scene.add(new HemisphereLight(0xfffaff, 0xffbcc8, 2.1));
  const key = new DirectionalLight(0xfff6de, 2.45);
  key.position.set(-3, 6, 5); scene.add(key);
  // One draw call for all five articulated figures. Local +Z faces the audience.
  const parts = new InstancedMesh(new SphereGeometry(1, 16, 12), new MeshStandardMaterial({ roughness: 0.64 }), 1000);
  parts.frustumCulled = false; scene.add(parts);
  const matrix = new Matrix4(), size = new Vector3(), up = new Vector3(0, 1, 0), tint = new Color();
  let count = 0;
  function put(center, q, w, h, r, color) {
    matrix.compose(center, q, size.set(w, h, r));
    parts.setMatrixAt(count, matrix); parts.setColorAt(count++, tint.set(color));
  }
  function player(i, t, X) {
    const pink = 0xff599e, rose = 0xe72775, light = 0xff92ba, black = 0x20152b, gold = 0xffb714;
    // Walk to the right: step, bob, nod and sway a little.
    const tempo = 5.2 + i * 0.31, phaseT = t * tempo + i * 1.71;
    const beat = Math.sin(phaseT), swing = Math.sin(t * 12 + i);
    const yaw = 1.28 + 0.12 * Math.sin(t * 1.3 + i * 0.9);
    const rot = new Quaternion().setFromAxisAngle(up, yaw);
    let yOffset = 0;
    const at = (x, y, z) => new Vector3(x, y, z).applyQuaternion(rot).add(new Vector3(X, yOffset, 0));
    const ball = (x, y, z, w, h, r, color) => put(at(x, y, z), rot, w, h, r, color);
    function rod(a, b, r, color) {
      const A = at(...a), B = at(...b), diff = B.clone().sub(A), len = diff.length();
      put(A.lerp(B, 0.5), new Quaternion().setFromUnitVectors(up, diff.normalize()), r, len / 2 + r * 0.68, r, color);
    }
    const lift = 1;
    const phase = (t * tempo) / Math.PI; // two steps per beat cycle, as in the walking band
    const bob = 1.6 * Math.sin(phase * Math.PI) ** 2 + 0.55 * beat;
    for (const side of [-1, 1]) {
      const f = (phase / 2 + (side === 1 ? 0.5 : 0)) % 1;
      const forward = f < 0.5 ? 0.5 - 2 * f : -0.5 + (1 - Math.cos((f - 0.5) * 2 * Math.PI)) * 0.5;
      const z = forward * STRIDE * lift, foot = 2.1 + (f < 0.5 ? 0 : 9 * lift * Math.sin((f - 0.5) * 2 * Math.PI));
      const x = side * 6, joint = [x, 19 + foot * 0.4, z * 0.48 - 5 - foot * 0.42];
      rod([x, 41 + bob, 0], joint, 2.15, light); rod(joint, [x, foot, z], 1.85, pink);
      ball(x, foot, z + 4, 2.7, 2, 6.5, light);
    }
    yOffset = bob;
    ball(0, 46, -17, 8, 6, 12, rose); ball(0, 46, 0, 15, 14, 21, pink);
    for (const side of [-1, 1]) ball(side * 12, 46, -4, 5, 9, 15, rose);
    // An S curve in the neck, a hooked bill, and a double gold hat band.
    const nod = beat * 1.5;
    for (let k = 0; k <= 14; k++) {
      const f = k / 14;
      ball(0, 53 + f * (30 + nod), 10 + 6 * Math.sin(f * 6) + 5 * f, 4.45, 4.5, 4.45, light);
    }
    yOffset += nod;
    ball(0, 84, 15, 10.6, 10.5, 10.6, pink);
    for (const sign of [-1, 1]) {
      ball(sign * 7, 85, 21, 4, 4.4, 3.2, 0xfff6df);
      ball(sign * 7.8, 85, 23, 2.35, 3, 2, black);
    }
    ball(0, 82, 27, 5.8, 4.5, 8, 0xffdba6); rod([0, 82, 32], [0, 75, 35], 3.8, black);
    ball(0, 94, 14, 25, 3.5, 24, black); ball(0, 94, 14, 25.7, 1.65, 24.7, gold);
    ball(0, 98, 14, 12, 10, 12, black); ball(0, 98, 14, 12.6, 1.9, 12.6, gold);
    yOffset -= nod;
    const arm = (s, to) => rod([s * 13, 49, 2], to, 4.3, pink);
    if (i === 2) {
      for (const s of [-1, 1]) {
        const y = 57 + s * 7 * swing;
        arm(s, [s * 21, y, 10]); rod([s * 21, y, 10], [s * 27, y + 10, 12], 2, black);
        ball(s * 27, y + 12, 12, 5.6, 7, 5.6, s === 1 ? gold : 0x21d88b);
      }
    } else if (i === 0) {
      rod([0, 76, 34], [0, 67, 44], 2.6, gold); ball(0, 68, 37, 5, 5, 7, gold);
      ball(0, 67, 44, 9, 9, 3, gold); ball(0, 67, 46, 6.6, 6.6, 1.6, 0xa74b08);
      for (const s of [-1, 1]) arm(s, [s * 3, 65, 34]);
    } else {
      const violin = i === 4, r = violin ? 7 : i === 3 ? 14 : 11;
      const y = violin ? 61 : 45;
      rod([-7, y, 21], [26, y + 18, 21], 3.2, 0x6e291c);
      ball(27, y + 19, 21, 4, 5, 4, black);
      ball(-8, y, 22, r, r, 5, 0xc15a16); ball(3, y + 5, 22, r * 0.77, r * 0.77, 5, 0xf79c20);
      ball(-2, y + 3, 27, r * 0.36, r * 0.36, 1, black);
      arm(1, [18, y + 13, 21]); arm(-1, [-8, y + 4 * swing, 28]);
      if (violin) rod([-15 + swing * 5, 46 + swing * 8, 30], [7 + swing * 5, 79 + swing * 8, 30], 1.4, 0xffefce);
    }
  }

  el.append(canvas);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let last = -100, time = 0.9, width = 0, height = 0, ground = 0, visible = true, frame = 0, still = false;
  let stopped = false, observer = null;
  const onMotionChange = () => { still = false; };
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    frame = 0;
    observer?.disconnect();
    reduce.removeEventListener?.("change", onMotionChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    el.classList.remove("modelled"); canvas.remove(); delete el.dataset.mounted3d;
    parts.geometry.dispose(); parts.material.dispose(); parts.dispose(); renderer.dispose();
    renderer.forceContextLoss();
  }
  function onContextLost(e) { e.preventDefault(); stop(); }
  function draw(now) {
    if (stopped) return;
    if (!el.isConnected || gl.isContextLost()) { stop(); return; }
    frame = requestAnimationFrame(draw);
    if (!visible || document.hidden || now - last < 32) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    // Put the planted feet exactly on the top edge of the black border below the band.
    const rect = canvas.getBoundingClientRect();
    const border = el.parentElement?.querySelector(":scope > .pa-law-lights");
    let g = border && rect.height > 0 ? (border.getBoundingClientRect().top - rect.top) / rect.height : .98;
    if (!(g > 0 && g <= 1)) g = .98;
    if (width !== w || height !== h || Math.abs(g - ground) > .0001) {
      width = w; height = h; ground = g; still = false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      // Align the soles with the border and keep room above the hats throughout the dance.
      const unitsTall = 124, unitsWide = unitsTall * rect.width / rect.height;
      camera.top = FOOT_SOLE + unitsTall * ground; camera.bottom = camera.top - unitsTall; camera.left = 0; camera.right = unitsWide;
      camera.updateProjectionMatrix();
    }
    if (reduce.matches && still) return;
    still = reduce.matches;
    if (!still) time += Math.min(60, now - last) / 1000;
    last = now;
    // Space the five flamingos evenly around the loop, with every flamingo fully visible at the start
    // and in the still pose for reduced motion.
    const loop = camera.right;
    const distance = (time - 0.9) * WALK_SPEED;
    count = 0;
    for (let i = 0; i < 5; i++) {
      const x = (((((i + 0.5) / 5) * loop - 6 + distance) % loop) + loop) % loop;
      player(i, time, x);
      // As a flamingo leaves on the right, draw its leading part entering on the left.
      if (x + EDGE_MARGIN > loop) player(i, time, x - loop);
      if (x - EDGE_MARGIN < 0) player(i, time, x + loop);
    }
    parts.count = count; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
    renderer.render(scene, camera); el.classList.add("modelled");
  }
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver((entries) => { visible = entries.some((e) => e.isIntersecting); });
    observer.observe(el);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  reduce.addEventListener?.("change", onMotionChange);
  frame = requestAnimationFrame(draw);
  return { stop };
}

/* the places the page goes: sky, portal, growing window, live demo, companion, status pill, tilt. */
import { clamp, mix, range, smooth, outCubic, spring, pull, nums } from "./core.js";

/* ---- colour journey. data-sky="#fffaf0" on a section, or stops inside a track: data-sky="0 #cfe8ff, .5 #ffb27a, 1 #141a3c".
   The page colour (--bg) glides between them and the ink (--ink) flips by itself so text stays readable. */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const lab = (h) => { h = h.trim().replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3"); const n = parseInt(h.slice(1), 16), r = lin((n >> 16) / 255), g = lin(((n >> 8) & 255) / 255), b = lin((n & 255) / 255), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const rgb = ([L, a, b]) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.round(clamp(gam(clamp(v))) * 255)); };
export function sky(P) {
  const S = P.all("[data-sky]").map((el) => { const q = el.dataset.sky.split(",").map((s) => { const m = s.trim().split(/\s+/); return m.length > 1 ? [+m[0], lab(m[1])] : [0, lab(m[0])]; }); return { el, q, track: P.tracks.find((t) => t.el === el), top: el.dataset.skyJoin === "cut" }; });
  if (!S.length) return null; let was = "", dark = null;
  const at = (s, p) => { const q = s.q; if (p <= q[0][0]) return q[0][1]; for (let i = 1; i < q.length; i++) if (p <= q[i][0]) { const t = smooth(range(p, q[i - 1][0], q[i][0])); return q[i - 1][1].map((v, j) => mix(v, q[i][1][j], t)); } return q[q.length - 1][1]; };
  return { name: "sky", step() {
    let c = null; const H = P.h;
    S.forEach((s) => { const r = P.rect(s.el); if (r.top > H * 0.75 && c) return; const v = at(s, s.track ? s.track.p : clamp((H * 0.5 - r.top) / r.height)); if (!c) { c = v; return; } const t = s.top ? (r.top <= 1 ? 1 : 0) : smooth(range(H * 0.75 - r.top, 0, H * 0.55)); if (t > 0) c = c.map((x, j) => mix(x, v[j], t)); });
    if (!c) return; const k = rgb(c).join(" "); if (k === was) return; was = k; P.root.style.setProperty("--bg-rgb", k); P.root.style.setProperty("--bg", `rgb(${k})`);
    /* flips at the lightness where white and near-black text are equally readable */
    const d = dark ? c[0] < 0.64 : c[0] < 0.6; if (d !== dark) { dark = d; P.root.classList.toggle("on-dark", d); P.emit("ink", { dark: d }); }
  } };
}

/* ---- portal: fly through an opening. <div data-portal data-range="0 .8" style="--x:50%;--y:46%"> with layers inside.
   data-depth="1" is the wall with the hole, 3 is just outside, 30 is the horizon. The camera moves from here to past the wall. */
export function portal(P, el) {
  const L = P.all("[data-depth]", el).map((e) => ({ e, d: +e.dataset.depth || 1 })); const far = +(el.dataset.through || 1.02), s = spring(0);
  return { name: "portal", el, step(T, dt) {
    if (!P.near(el, 0.2)) return; const p = P.progress(el), cam = P.calm ? (p > 0.3 ? far : 0) : smooth(p) * far;
    pull(s, P.calm || !P.pointer.seen ? 0 : clamp((P.pointer.x - P.w / 2) / P.w, -0.5, 0.5), 30, 0.9, dt);
    for (const l of L) { const q = l.d - cam, k = q > 0.02 ? l.d / q : 99, show = q > 0.03 && k < 40; l.e.style.visibility = show ? "visible" : "hidden"; if (!show) continue; l.e.style.transform = `translate3d(${(-s.x * 40) / l.d}px,0,0) scale(${(k * 1.06).toFixed(4)})`; if (l.d <= 1.01) l.e.style.opacity = clamp((14 - k) / 6); }
    el.style.setProperty("--through", clamp(cam / far).toFixed(4)); el.classList.toggle("is-through", cam >= 0.97);
  } };
}

/* ---- grow: something small on the page becomes the whole screen. data-grow data-range=".3 .9" */
export function grow(P, el) {
  const from = () => { const c = P.win.getComputedStyle(el); return { w: parseFloat(c.getPropertyValue("--w0")) || 60, h: parseFloat(c.getPropertyValue("--h0")) || 60, r: parseFloat(c.getPropertyValue("--r0")) || 24, y: parseFloat(c.getPropertyValue("--y0")) || 0 }; }; let last = -1;
  return { name: "grow", el, step() { if (!P.near(el.parentElement, 0.2)) return; const p = P.calm ? (P.progress(el) > 0.4 ? 1 : 0) : smooth(P.progress(el)); if (Math.abs(p - last) < 0.0004) return; last = p; const f = from(); el.style.width = mix(f.w, 100, p) + "%"; el.style.height = mix(f.h, 100, p) + "%"; el.style.borderRadius = mix(f.r, 0, range(p, 0.6, 1)) + "px"; el.style.transform = `translate(-50%,-50%) translateY(${(1 - p) * f.y}%)`; el.style.setProperty("--grown", p.toFixed(3)); el.classList.toggle("is-full", p > 0.985); } };
}

/* ---- live demo: a real, working copy of the product, with a camera.
   <div data-demo data-size="1200 760"><div data-ui> real html </div></div>
   Steps are anywhere in the same track: <li data-step data-look="#inbox" data-zoom="1.5" data-tap="#send">
   Inside the ui, data-from="1" data-to="2" shows things only in those steps (class is-now).
   The page tells the story until the visitor takes over: click it and it is theirs, camera back, everything works. */
export function demo(P, el) {
  const ui = el.querySelector("[data-ui]"), doc = el.ownerDocument, [W, H] = nums(el.dataset.size, [1200, 760]), t = P.trackOf(el), scope = t ? t.el : el.closest("section") || P.root;
  const steps = P.all("[data-step]", scope).map((e) => ({ e, look: e.dataset.look, zoom: +e.dataset.zoom || 0, tap: e.dataset.tap })), parts = P.all("[data-from]", el).map((e) => ({ e, a: +e.dataset.from, z: +(e.dataset.to ?? 99) }));
  const c = { x: spring(W / 2), y: spring(H / 2), k: spring(1), px: spring(W * 0.7), py: spring(H * 0.8) }; let cur = -1, theirs = false, tapped = 0;
  Object.assign(ui.style, { width: W + "px", height: H + "px", transformOrigin: "0 0", position: "absolute", left: 0, top: 0 });
  let hand = null; if (steps.some((s) => s.tap)) { hand = doc.createElement("div"); hand.className = "demo-hand"; hand.setAttribute("aria-hidden", "true"); hand.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 2.5v16.2l4.3-4 2.6 6.1 2.9-1.2-2.6-6h6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'; ui.append(hand); }
  const local = (q) => { const e = ui.querySelector(q); if (!e) return null; let x = 0, y = 0, n = e; while (n && n !== ui) { x += n.offsetLeft - (n.offsetParent === ui ? 0 : 0); y += n.offsetTop; n = n.offsetParent; if (n && n !== ui && !ui.contains(n)) break; } return { x, y, w: e.offsetWidth, h: e.offsetHeight, e }; };
  const api = { name: "demo", el, get step_() { return cur; }, take(on = true) { if (theirs === on) return; theirs = on; el.classList.toggle("is-theirs", on); P.emit(on ? "take" : "release", {}, el); }, go(i) { set(i); } };
  const set = (i) => { if (i === cur) return; cur = i; tapped = P.time + 1.1; steps.forEach((s, j) => { s.e.classList.toggle("is-now", j === i); s.e.classList.toggle("is-done", j < i); }); parts.forEach((q) => q.e.classList.toggle("is-now", i >= q.a && i <= q.z)); el.dataset.now = i; P.emit("step", { index: i, name: steps[i] && steps[i].e.dataset.name }, el); };
  P.on(el, "pointerdown", () => api.take(true)); P.on(el, "focusin", () => api.take(true));
  const btn = P.all("[data-demo-back]", scope); btn.forEach((b) => P.on(b, "click", () => api.take(false)));
  steps.forEach((s, i) => { if (s.e.matches("button,[role=button]")) P.on(s.e, "click", () => { if (t) { const r = t.el.getBoundingClientRect(), y = (P.opt.scroller ? P.opt.scroller.scrollTop : P.win.scrollY) + (r.top - P.top) / P.k + (t.el.offsetHeight - P.h) * ((i + 0.5) / steps.length); (P.opt.scroller || P.win).scrollTo({ top: y, behavior: P.calm ? "auto" : "smooth" }); } else set(i); }); });
  api.step = (T, dt) => {
    if (!P.near(el, 0.3)) return; const p = P.progress(el);
    if (steps.length && t) { const by = steps.findIndex((s) => { const b = P.beatOf(s.e); return b && b.on; }); const i = by >= 0 ? by : Math.min(steps.length - 1, Math.floor(p * steps.length)); if (i !== cur) { if (theirs && cur >= 0) api.take(false); set(i); } } else if (cur < 0) set(0);
    const r = { width: el.clientWidth, height: el.clientHeight }, fit = Math.min(r.width / W, r.height / H), s = steps[cur]; let x = W / 2, y = H / 2, k = fit;
    if (!theirs && s && s.look) { const q = local(s.look); if (q) { k = Math.min(fit * (s.zoom || 9), (r.width * 0.94) / q.w, (r.height * 0.94) / q.h); k = Math.max(k, fit); x = q.x + q.w / 2; y = q.y + q.h / 2; } }
    const hw = r.width / 2 / k, hh = r.height / 2 / k; x = hw * 2 >= W ? W / 2 : clamp(x, hw, W - hw); y = hh * 2 >= H ? H / 2 : clamp(y, hh, H - hh);
    if (P.calm || c.k.x === 1) { c.x.x = x; c.y.x = y; c.k.x = k; } else { pull(c.x, x, 44, 0.95, dt); pull(c.y, y, 44, 0.95, dt); pull(c.k, k, 40, 0.95, dt); }
    ui.style.transform = `translate(${(r.width / 2 - c.x.x * c.k.x).toFixed(2)}px,${(r.height / 2 - c.y.x * c.k.x).toFixed(2)}px) scale(${c.k.x.toFixed(5)})`;
    if (hand) { const q = s && s.tap && !theirs ? local(s.tap) : null; hand.style.opacity = q ? 1 : 0; if (q) { pull(c.px, q.x + q.w * 0.6, 46, 0.86, dt); pull(c.py, q.y + q.h * 0.6, 46, 0.86, dt); const press = T > tapped && T < tapped + 0.18; hand.style.transform = `translate(${c.px.x}px,${c.py.x}px) scale(${press ? 0.82 : 1})`; if (T > tapped && tapped > 0) { tapped = -tapped; q.e.classList.add("is-tapped"); P.win.setTimeout(() => q.e.classList.remove("is-tapped"), 260); P.emit("tap", { index: cur, target: s.tap }, el); } } }
  };
  return api;
}

/* ---- companion: your mascot, or any object, travelling with the visitor.
   <div data-friend><img ...></div> and, where it should sit, <span data-perch data-mood="asleep" style="width:90px"></span>
   It flies between perches on a spring, squashes with speed, looks at the pointer. CSS reads --look-x, --look-y, --speed and [data-mood]. */
export function friend(P, el) {
  const perches = P.all("[data-perch]").map((e) => ({ e, r: nums(e.dataset.range, null) })), s = { x: spring(), y: spring(), k: spring(0), r: spring(), q: spring() }; let cur, first = true, base = 0;
  return { name: "friend", el, step(T, dt) {
    let best = null, bd = 1e9; for (const p of perches) { const b = P.beatOf(p.e); if (b && !b.on) continue; if (p.r) { const t = P.trackOf(p.e); if (!t || t.p < p.r[0] || t.p > p.r[1]) continue; } const r = P.rect(p.e); if (!r.width || r.bottom < 0 || r.top > P.h) continue; const d = Math.abs(r.top + r.height / 2 - P.h * 0.5) - (p.e.dataset.perch === "first" ? 1e4 : 0); if (d < bd) { bd = d; best = { p, r }; } }
    if ((best && best.p) !== cur) { cur = best && best.p; el.dataset.mood = cur ? cur.e.dataset.mood || "" : ""; P.emit("perch", { mood: el.dataset.mood }, el); }
    base = el.offsetWidth || 80; const to = best ? { x: best.r.left + best.r.width / 2, y: best.r.top + best.r.height / 2, k: best.r.width / base, r: +(cur.e.dataset.tilt || 0) } : { x: s.x.x, y: -base * 1.5, k: s.k.x, r: 0 };
    if (first || P.calm) { s.x.x = to.x; s.y.x = to.y; s.k.x = to.k; first = false; }
    pull(s.x, to.x, 52, 0.66, dt); pull(s.y, to.y, 52, 0.66, dt); pull(s.k, to.k, 60, 0.8, dt);
    const v = Math.hypot(s.x.v, s.y.v), lean = clamp(s.x.v / 60, -24, 24); pull(s.r, to.r + lean, 40, 0.8, dt); pull(s.q, clamp(v / 5200, 0, 0.18), 90, 0.7, dt);
    const lx = clamp((P.pointer.x - s.x.x) / 380, -1, 1), ly = clamp((P.pointer.y - s.y.x) / 380, -1, 1); el.style.setProperty("--look-x", lx.toFixed(2)); el.style.setProperty("--look-y", ly.toFixed(2)); el.style.setProperty("--speed", clamp(v / 1600).toFixed(2));
    el.style.transform = `translate3d(${s.x.x.toFixed(1)}px,${(s.y.x + (P.calm ? 0 : Math.sin(T * 1.7) * 3)).toFixed(1)}px,0) translate(-50%,-50%) rotate(${s.r.x.toFixed(2)}deg) scale(${(s.k.x * (1 - s.q.x)).toFixed(4)},${(s.k.x * (1 + s.q.x)).toFixed(4)})`;
  } };
}

/* ---- status pill: <div data-status><span data-status-text></span><a>…</a></div>, and data-say="…" on any section or beat */
export function status(P, el) {
  const S = P.all("[data-say]"), out = el.querySelector("[data-status-text]") || el; let was = null;
  return { name: "status", el, step() { let best = null; for (const s of S) { const b = P.beatOf(s); if (b ? !b.on : 0) continue; const r = s.getBoundingClientRect(), y = P.top + P.h * P.k * 0.5; if (r.top <= y && r.bottom >= y) best = s; } const t = best ? best.dataset.say : ""; if (t === was) return; was = t; el.classList.add("is-changing"); P.win.setTimeout(() => { out.textContent = t; el.classList.toggle("is-empty", !t); el.classList.remove("is-changing"); }, 160); } };
}

/* ---- tilt: <div data-tilt="8"> leans toward the pointer. data-float="6" makes it hover. */
export function tilt(P, el) {
  const a = +(el.dataset.tilt || 0), f = +(el.dataset.float || 0), x = spring(), y = spring(), ph = Math.random() * 6;
  return { name: "tilt", el, step(T, dt) { if (P.calm || !P.near(el, 0)) return; const r = P.rect(el), dx = clamp((P.pointer.x - r.left - r.width / 2) / (r.width * 0.9), -1, 1), dy = clamp((P.pointer.y - r.top - r.height / 2) / (r.height * 0.9), -1, 1), near = P.pointer.seen && Math.abs(dx) < 1 && Math.abs(dy) < 1; pull(x, near ? dx : 0, 60, 0.7, dt); pull(y, near ? dy : 0, 60, 0.7, dt); el.style.transform = `perspective(1200px) translate3d(0,${(Math.sin(T * 1.2 + ph) * f).toFixed(2)}px,0) rotateX(${(-y.x * a + Math.sin(T * 0.7 + ph) * f * 0.1).toFixed(2)}deg) rotateY(${(x.x * a + Math.cos(T * 0.6 + ph) * f * 0.12).toFixed(2)}deg)`; } };
}

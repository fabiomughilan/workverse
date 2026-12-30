/* core: one clock, springs, scroll tracks, beats. Every other file hangs off this. */
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const range = (x, a, b) => clamp((x - a) / (b - a || 1e-6));
export const smooth = (t) => t * t * (3 - 2 * t);
export const outCubic = (t) => 1 - Math.pow(1 - t, 3);
export const back = (t) => 1 + 2.6 * Math.pow(t - 1, 3) + 1.6 * Math.pow(t - 1, 2);

/* A spring keeps its speed when the target changes, so nothing ever jumps.
   stiffness 40 = heavy, 80 = settled, 150 = light, 300 = twitch. damping 1 = no overshoot, .6 = one soft overshoot. */
export const spring = (x = 0) => ({ x, v: 0 });
export const pull = (s, to, stiffness, damping, dt) => {
  s.v += ((to - s.x) * stiffness - s.v * 2 * damping * Math.sqrt(stiffness)) * dt;
  s.x += s.v * dt;
  return s.x;
};

/* "0.2 0.6" -> [.2,.6] */
export const nums = (s, d = []) => (s == null || s === "" ? d : String(s).trim().split(/[\s,]+/).map(Number));
export const json = (el, attr) => {
  const s = el.getAttribute(attr);
  if (!s) return {};
  try {
    return s.trim()[0] === "{" ? JSON.parse(s) : JSON.parse(el.ownerDocument.querySelector(s).textContent);
  } catch (e) {
    console.warn("[living] cannot read " + attr, el, e.message);
    return {};
  }
};

export function createPage(root, opt = {}) {
  const win = root.ownerDocument.defaultView;
  const calm = opt.calm ?? win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const off = [];
  const on = (t, e, f, o) => (t.addEventListener(e, f, o), off.push(() => t.removeEventListener(e, f, o)));
  const all = (q, e = root) => [...e.querySelectorAll(q)];
  const P = {
    root, win, calm, on, off, all, opt,
    phone: false, w: 0, h: 0, k: 1, top: 0, time: 0,
    quality: opt.quality ?? 1, // 1 full, .5 lowest. The clock below lowers it by itself on slow machines
    pointer: { x: -9999, y: -9999, seen: 0, down: 0 },
    parts: [],
    add: (part) => (P.parts.push(part), part),
    emit: (name, detail, el = root) => el.dispatchEvent(new win.CustomEvent("living:" + name, { bubbles: true, detail })),
  };

  /* Works in a normal window, inside a scrolling box, and on a canvas that is zoomed out. */
  const box = opt.scroller || null;
  P.rect = (el) => {
    const r = el.getBoundingClientRect(), k = P.k, t = P.top;
    return { left: (r.left - P.left) / k, top: (r.top - t) / k, width: r.width / k, height: r.height / k, right: (r.right - P.left) / k, bottom: (r.bottom - t) / k };
  };
  const measure = () => {
    if (box) {
      const r = box.getBoundingClientRect();
      P.k = r.width / (box.clientWidth || r.width) || 1;
      P.w = box.clientWidth; P.h = box.clientHeight; root.style.setProperty("--screen", P.h + "px"); P.top = r.top; P.left = r.left;
    } else {
      P.k = 1; P.w = win.document.documentElement.clientWidth || win.innerWidth; P.top = 0; P.left = 0;
      /* design tools show a page in one very tall window: pretend it is a normal screen */
      const tall = win.innerHeight > (opt.maxScreen ?? 1700); P.h = tall ? 900 : win.innerHeight; tall ? root.style.setProperty("--screen", P.h + "px") : root.style.removeProperty("--screen");
    }
    P.phone = P.w < (opt.phone ?? 760);
    root.classList.toggle("is-phone", P.phone);
  };
  measure();
  on(win, "resize", measure, { passive: true });
  root.classList.add("is-living");
  root.classList.toggle("is-calm", calm);

  on(win, "pointermove", (e) => {
    P.pointer.x = (e.clientX - P.left) / P.k; P.pointer.y = (e.clientY - P.top) / P.k; P.pointer.seen = P.time || 0.001;
  }, { passive: true });

  P.near = (el, screens = 0.4) => {
    const r = el.getBoundingClientRect(), a = P.top, H = P.h * P.k;
    return r.bottom > a - H * screens && r.top < a + H * (1 + screens) && r.width > 0;
  };

  /* Tracks: a tall section with a pinned screen inside. --p runs 0 to 1 while it is pinned. */
  const tracks = all("[data-track]").map((el) => {
    const beats = all("[data-beat]", el).map((b) => {
      const [a, z] = nums(b.dataset.beat, [0, 1]);
      return { el: b, a, z, u: -1, on: null };
    });
    return { el, beats, p: 0, goal: 0, last: -1, set: 0 };
  });
  P.tracks = tracks;
  P.trackOf = (el) => { const t = el.closest("[data-track]"); return tracks.find((x) => x.el === t) || null; };
  P.beatOf = (el) => { const b = el.closest("[data-beat]"); for (const t of tracks) for (const x of t.beats) if (x.el === b) return x; return null; };
  /* How far along is this element? Its beat if it sits in one, else its track, else its trip up the screen.
     data-range="a b" picks a slice of that. */
  P.progress = (el) => {
    if (!el.__living) el.__living = { beat: P.beatOf(el), track: P.trackOf(el), r: nums(el.dataset.range, null) };
    const m = el.__living;
    let p;
    if (m.track && el.dataset.of !== "view") p = m.beat && el.dataset.of !== "track" ? m.beat.u : m.track.p;
    else { const r = P.rect(el); p = calm ? 1 : range(P.h - r.top, 0, P.h * 0.75 + r.height * 0.5); }
    return m.r ? range(p, m.r[0], m.r[1]) : clamp(p);
  };

  const stepTracks = (dt) => {
    for (const t of tracks) {
      if (!P.near(t.el, 1)) { if (t.set) { const r = P.rect(t.el); t.goal = r.top > 0 ? 0 : 1; t.p = t.goal; } else continue; }
      const r = P.rect(t.el);
      t.goal = clamp(-r.top / Math.max(1, r.height - P.h));
      /* the first frame lands where the visitor is; after that it glides */
      t.p = !t.set || calm ? t.goal : t.p + (t.goal - t.p) * (1 - Math.exp(-(opt.glide ?? 9) * dt));
      t.set = 1;
      if (Math.abs(t.p - t.last) > 0.00005) { t.last = t.p; t.el.style.setProperty("--p", t.p.toFixed(4)); }
      t.beats.forEach((b, i) => {
        const u = clamp((t.p - b.a) / (b.z - b.a || 1));
        const live = (t.p >= b.a || b.a <= 0) && (t.p < b.z || b.z >= 1);
        if (live !== b.on) {
          b.on = live; b.el.classList.toggle("is-on", live); b.el.classList.toggle("is-past", t.p >= b.z && b.z < 1);
          if (live) P.emit("beat", { index: i, name: b.el.dataset.name || "" }, b.el);
        }
        if (Math.abs(u - b.u) > 0.0004 || b.u < 0) { b.u = u; b.el.style.setProperty("--u", u.toFixed(4)); }
      });
    }
  };

  /* The clock. At most `fps` frames a second, off when the tab is hidden, and it lowers drawing quality if frames run late. */
  let raf = 0, last = 0, dead = false, slow = 0, good = 0;
  const gap = 1000 / (opt.fps ?? 60) - 2;
  const frame = (dt) => {
    P.time += dt;
    stepTracks(dt);
    for (const part of P.parts) {
      try { part.step && part.step(P.time, dt); }
      catch (e) { console.error("[living] a part stopped:", part.name || part, e); part.step = null; }
    }
  };
  const tick = (now) => {
    if (dead) return;
    raf = win.requestAnimationFrame(tick);
    if (now - last < gap) return;
    const real = last ? now - last : 16;
    last = now;
    if (real < 200) {
      if (real > 26) { if (++slow > 45 && P.quality > 0.5) { P.quality = Math.max(0.5, P.quality - 0.2); slow = 0; P.emit("quality", P.quality); } good = 0; }
      else if (++good > 90) { slow = 0; good = 0; }
    }
    frame(clamp(real / 1000, 0.001, 0.05));
  };
  P.start = () => { if (opt.manual) return; cancelAnimationFrame(raf); last = 0; raf = win.requestAnimationFrame(tick); };
  on(win.document, "visibilitychange", () => (win.document.hidden ? cancelAnimationFrame(raf) : P.start()));
  /* for filming and tests: move the page on by hand */
  P.step = (dt = 1 / 60) => frame(dt);
  P.pause = () => cancelAnimationFrame(raf);
  P.destroy = () => {
    dead = true; cancelAnimationFrame(raf);
    P.parts.forEach((p) => p.stop && p.stop());
    off.forEach((f) => f());
    root.classList.remove("is-living", "is-calm");
  };
  return P;
}

/* Small WebGL helper shared by the drawing parts. */
export function program(gl, vs, fs) {
  const sh = (t, s) => {
    const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x));
    return x;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); gl.useProgram(p);
  const cache = {};
  return { p, u: (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
}
export const image = (src) => new Promise((ok, no) => {
  const i = new Image();
  if (!/^(data|blob):/.test(src)) i.crossOrigin = "anonymous";
  i.onload = () => ok(i); i.onerror = () => no(new Error("could not load " + src)); i.src = src;
});

/* formations: where every card in the flock wants to be.
   A formation is (i, c) => [x, y, z, turnX, turnY, turnZ, width, height, opacity, bend].
   x and y are pixels from the middle of the screen (y goes up). z is pixels toward the visitor.
   c = { t time, p progress 0..1, n how many cards, W, H screen, b {x,y,w,h} the anchor, r [4 random numbers for this card], size, ratio, points }.
   Register your own with Living.formation("name", fn). */
import { clamp, outCubic, smooth } from "./core.js";
const TAU = Math.PI * 2;
const gone = (c, w = 14) => [c.b.x, c.b.y, -500, 0, 0, 0, w, w * 1.4, 0, 0];
export const FORMS = {
  none: (i, c) => gone(c),
  /* pours up and out of the anchor, like water from a source */
  fountain: (i, c) => {
    const r = c.r, u = (r[0] + c.t * 0.075) % 1, e = outCubic(u), a = (r[1] - 0.5) * 2.5, d = c.H * (0.35 + 0.75 * r[2]), w = c.size * (0.25 + u * 0.85);
    return [c.b.x + Math.sin(a) * e * d * 1.4, c.b.y + Math.cos(a * 0.8) * e * d * 0.95, u * 300 - 60, Math.sin(c.t + i) * 0.6, Math.sin(c.t * 0.8 + i * 2) * 0.8, (r[3] - 0.5) * 1.6, w, w * c.ratio, clamp(u * 7) * clamp((1 - u) * 5), 0.25];
  },
  /* the same, backwards: everything is swallowed by the anchor */
  drain: (i, c) => {
    const r = c.r, u = 1 - ((r[0] + c.t * 0.06) % 1), e = smooth(u), a = (r[1] - 0.5) * 3, d = c.H * (0.5 + 0.7 * r[2]), w = c.size * (0.18 + e * 0.82);
    return [c.b.x + Math.sin(a) * e * d * 1.5, c.b.y + Math.cos(a * 0.75) * e * d * 0.9, e * 240 - 40, Math.sin(c.t * 0.8 + i) * 0.4 * e, Math.sin(c.t * 0.6 + i * 2) * 0.5 * e, (r[3] - 0.5) * 1.2 * e, w, w * c.ratio, clamp(u * 9) * clamp((1 - u) * 5), 0.15];
  },
  rain: (i, c) => {
    const r = c.r, u = (r[0] + c.t * (0.05 + r[3] * 0.05)) % 1, w = c.size * (0.55 + r[2] * 0.6);
    return [(r[1] - 0.5) * c.W * 1.15, (0.62 - u * 1.24) * c.H, r[2] * 500 - 380, Math.sin(c.t * 0.9 + i) * 0.5, Math.sin(c.t * 0.7 + i * 1.7) * 0.6, (r[3] - 0.5) * 0.9, w, w * c.ratio, clamp(u * 8) * clamp((1 - u) * 8), 0.2];
  },
  /* hanging in the air all round the anchor, breathing */
  scatter: (i, c) => {
    const r = c.r, a = i * 2.39996, d = Math.sqrt((i + 0.6) / c.n), w = c.size * (0.6 + r[2] * 0.7);
    return [c.b.x + Math.cos(a) * d * c.W * 0.56, c.b.y + Math.sin(a) * d * c.H * 0.56 + Math.sin(c.t * 0.6 + i) * 9, r[2] * 460 - 340, Math.sin(c.t * 0.5 + i) * 0.22, Math.cos(c.t * 0.4 + i * 2) * 0.3, (r[3] - 0.5) * 0.5, w, w * c.ratio, 1, 0.1];
  },
  /* angry: circling fast and close, grows with progress */
  swarm: (i, c) => {
    const r = c.r, k = 0.35 + c.p * 0.65, a = i * 2.39996 + c.t * (0.5 + r[0] * 0.8) * (r[3] > 0.5 ? 1 : -1), d = 0.35 + 0.75 * r[1], w = c.size * (0.65 + r[2] * 0.6);
    return [c.b.x + Math.cos(a) * d * c.W * 0.46, c.b.y + Math.sin(a * 1.13) * d * c.H * 0.5, Math.sin(a * 0.7 + i) * 330 - 60, Math.sin(c.t * 2 + i) * 0.3, Math.cos(a) * 0.7, Math.sin(c.t * 1.6 + i * 3) * 0.3, w, w * c.ratio, r[2] < k ? 1 : 0, 0.15];
  },
  /* cards become tiles of a picture: data-shape="#svg-id", a picture address, or text:HELLO */
  shape: (i, c) => {
    const q = c.points && c.points.list[i];
    if (!q) { const a = i * 2.4; return [c.b.x + Math.cos(a) * c.b.w * 0.75, c.b.y + Math.sin(a) * c.b.h * 0.75, -500, 0, 0, a, 30, 40, 0, 0]; }
    const s = Math.min(c.b.w / c.points.w, c.b.h / c.points.h), w = c.points.gap * s * 0.93;
    return [c.b.x + q[0] * s, c.b.y - q[1] * s + Math.sin(c.t * 1.4 + q[0] * 0.03) * 4, Math.sin(c.t * 1.1 + i) * 11, Math.sin(c.t * 0.7 + i) * 0.16, Math.sin(c.t * 0.9 + i * 2) * 0.24, 0, w, w * Math.min(1.12, c.ratio), 1, 0];
  },
  helix: (i, c) => {
    const n = Math.min(c.n, 36); if (i >= n) return gone(c);
    const u = (i / n + c.t * 0.014 + c.p * 0.3) % 1, a = u * TAU * 3.1, R = Math.min(c.W * 0.4, Math.max(c.b.w * 0.5 + c.size * 0.9, 260)), z = Math.cos(a) * R * 0.75 - 160, w = c.size * 1.25;
    return [c.b.x + Math.sin(a) * R, c.b.y + (u - 0.5) * c.H * 1.45, z, 0, a, 0.05, w, w * c.ratio, clamp(u * 9) * clamp((1 - u) * 9), -0.35];
  },
  ring: (i, c) => {
    const n = Math.min(c.n, 20); if (i >= n) return gone(c);
    const R = c.b.w * 0.5, a = (i / n) * TAU + c.t * 0.22 + c.p * 2.4, w = ((R * TAU) / n) * 0.86;
    return [c.b.x + Math.sin(a) * R, c.b.y - Math.cos(a) * c.b.h * 0.16, Math.cos(a) * R * 0.8 - R * 0.35, -0.1, a, 0, w, w * c.ratio, 1, -w / R];
  },
  grid: (i, c) => {
    const cols = c.cols || Math.max(2, Math.round(c.b.w / (c.size * 1.18))), g = c.b.w / cols, w = g * 0.88, h = w * c.ratio, rows = Math.max(1, Math.floor(c.b.h / (h * 1.12)));
    if (i >= cols * rows) return gone(c);
    return [c.b.x + ((i % cols) - (cols - 1) / 2) * g, c.b.y + ((rows - 1) / 2 - ((i / cols) | 0)) * h * 1.12, Math.max(0, Math.sin(c.t * 1.2 - i * 0.7)) * 14, 0, Math.sin(c.t * 0.6 + i) * 0.04, 0, w, h, 1, 0];
  },
  /* a neat pile, squared up. A mess that became tidy */
  stack: (i, c) => {
    const n = Math.min(c.n, 24); if (i >= n) return gone(c, c.size);
    const k = n - 1 - i, w = Math.min(c.b.w, c.b.h / c.ratio), up = Math.min(7, (c.H * 0.2) / n);
    return [c.b.x + (c.r[0] - 0.5) * 5, c.b.y - k * up * 0.7, -k * 9, -0.72, 0, (c.r[1] - 0.5) * 0.05 + 0.12, w, w * c.ratio, 1, 0];
  },
  fan: (i, c) => {
    const n = c.W < 700 ? 7 : 11; if (i >= n) return gone(c);
    const k = i - (n - 1) / 2, R = c.W * 0.9 + 300, a = k * (c.W < 700 ? 0.17 : 0.1), h = Math.min(c.b.h, c.W * 0.42);
    return [c.b.x + Math.sin(a) * R, c.b.y - R + Math.cos(a) * R + Math.sin(c.t + k) * 5, -Math.abs(k) * 6 + i * 3, -0.1, k * -0.05, -a, h / c.ratio, h, 1, 0.12];
  },
  tunnel: (i, c) => {
    const K = 8, L = Math.ceil(c.n / K), z = ((((i / K) | 0) + c.t * 0.35 + c.p * 5) % L) / L * 3300 - 2700, R = Math.max(c.W, c.H) * 0.52, a = ((i % K) / K) * TAU + 0.39, w = R * 0.6;
    return [Math.cos(a) * R * 1.15, Math.sin(a) * R * 0.8, z, Math.sin(a) * -1.2, Math.cos(a) * -1.2, 0, w, w * c.ratio, clamp((z + 2700) / 900) * clamp((560 - z) / 200), 0];
  },
  ribbon: (i, c) => {
    const n = Math.min(c.n, 40), u = (i / n + c.t * 0.018 + c.p * 0.25) % 1, f = u * TAU * 1.6 + c.t * 0.4, w = ((c.W * 1.5) / n) * 1.05; if (i >= n) return gone(c);
    return [(u - 0.5) * c.W * 1.5, c.b.y + Math.sin(f) * c.b.h * 0.34, Math.cos(f) * 200 - 80, Math.cos(f) * 0.3, Math.sin(f) * 0.7, -Math.cos(f) * 0.36, w, w * c.ratio, 1, -0.35];
  },
  /* blown past the visitor */
  burst: (i, c) => { const a = i * 2.399, d = c.W * (0.9 + c.r[0]); return [c.b.x + Math.cos(a) * d, c.b.y + Math.sin(a) * d * 0.8, 700, c.r[1] * 2, c.r[2] * 2, c.r[3] * 3, c.size, c.size * c.ratio, 0, 0]; },
  /* one card lands exactly in each [data-slot] inside the anchor */
  slots: (i, c) => { const s = c.slots[i]; return s ? [s.x, s.y, 0, 0, 0, 0, s.w, s.h, 1, 0] : gone(c); },
};

/* turn any picture, drawing or word into evenly spaced tile positions */
const packed = new Map();
export async function pack(doc, what, n, ratio = 1) {
  const key = what + "|" + n + "|" + ratio, tall = clamp(ratio, 0.3, 1.12); if (packed.has(key)) return packed.get(key);
  const S = 220, c = doc.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  c.width = c.height = S;
  if (what.startsWith("text:")) {
    const t = what.slice(5), f = doc.defaultView.getComputedStyle(doc.body).fontFamily; x.font = "800 100px " + f; const k = Math.min((S * 0.96) / x.measureText(t).width, (S * 0.96) / 80);
    x.font = "800 " + 100 * k + "px " + f; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, S / 2, S / 2);
  } else {
    let src = what;
    if (what[0] === "#") { const e = doc.querySelector(what), s = e.cloneNode(true); s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); s.removeAttribute("class"); s.removeAttribute("style"); const vb = e.viewBox && e.viewBox.baseVal; s.setAttribute("width", (vb && vb.width) || 200); s.setAttribute("height", (vb && vb.height) || 200); src = "data:image/svg+xml," + encodeURIComponent(s.outerHTML); }
    const im = new Image(); if (!/^data|^blob/.test(src)) im.crossOrigin = "anonymous"; im.src = src; await im.decode().catch(() => {});
    const w = im.naturalWidth || 1, h = im.naturalHeight || 1, k = S / Math.max(w, h); x.drawImage(im, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
  }
  const d = x.getImageData(0, 0, S, S).data, a = (px, py) => { px |= 0; py |= 0; return px < 0 || py < 0 || px >= S || py >= S ? 0 : d[(py * S + px) * 4 + 3]; };
  const fill = (g) => { const o = []; const h = g * (tall > 0.85 ? 0.9 : tall * 1.08); for (let y = h / 2, r = 0; y < S; y += h, r++) for (let q = (r % 2 ? g : g / 2); q < S; q += g) { let s = 0; for (const [u, v] of [[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]]) s += a(q + u * g, y + v * h) > 110 ? 1 : 0; if (s >= 3) o.push([q - S / 2, y - S / 2]); } return o; };
  let lo = 3, hi = 90; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; fill(m).length > n ? (lo = m) : (hi = m); }
  const list = fill(hi); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [u, v] of list) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; list.sort((p, q) => p[1] - q[1] + (p[0] - q[0]) * 0.3);
  const out = { list: list.map(([u, v]) => [u - cx, v - cy]), w: x1 - x0 + hi, h: y1 - y0 + hi * tall, gap: hi };
  if (!list.length) console.warn("[living] nothing solid to fill in shape", what.slice(0, 60));
  packed.set(key, out); return out;
}

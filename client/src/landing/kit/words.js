/* words that act out what they say. Every act is driven by scroll (its beat or track), so it plays backwards too.
   data-act="drop"    letters fall one by one and bounce
   data-act="slam"    the word arrives in slices from both sides and locks together
   data-act="light"   words light up one at a time as you read
   data-act="strike"  a hand-drawn line crosses the word out
   data-act="rise"    lines come up out of a soft blur, once
   data-act="shake"   the letters rattle, harder as you go on
   data-act="swell"   letters grow heavier from the first to the last (variable fonts)
   data-act="count" data-start="0" data-end="240"
   data-act="type"    types itself
   The full text stays readable for screen readers and search. */
import { clamp, smooth, outCubic, back } from "./core.js";
const split = (el, by) => {
  const doc = el.ownerDocument, out = [];
  if (!el.hasAttribute("aria-label") && by !== "words") { el.setAttribute("aria-label", el.textContent.trim().replace(/\s+/g, " ")); if (!/^(H\d|P|A|BUTTON)$/.test(el.tagName)) el.setAttribute("role", "text"); }
  const walk = (n) => [...n.childNodes].forEach((c) => {
    if (c.nodeType === 3) {
      const f = doc.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach((w) => {
        if (!w) return; if (/^\s+$/.test(w)) return f.append(" ");
        const s = doc.createElement("span"); s.className = "w";
        if (by === "words") { s.textContent = w; out.push(s); } else { s.setAttribute("aria-hidden", "true"); for (const k of w) { const l = doc.createElement("span"); l.className = "l"; l.textContent = k; s.append(l); out.push(l); } }
        f.append(s);
      });
      c.replaceWith(f);
    } else if (c.nodeType === 1 && c.tagName !== "BR" && c.tagName !== "svg") walk(c);
  });
  walk(el); return out;
};
export function words(P, el) {
  const act = el.dataset.act, api = { name: "words:" + act, el };
  if (act === "rise") { api.step = () => { const r = P.rect(el), b = P.beatOf(el); if ((b ? b.on : r.top < P.h * 0.86 && r.bottom > 0)) { el.classList.add("is-in"); if (!b) api.step = null; } else if (b) el.classList.remove("is-in"); }; return api; }
  if (act === "strike") {
    const s = el.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 100 20"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("aria-hidden", "true"); s.classList.add("strike");
    s.innerHTML = `<path pathLength="1" d="${el.dataset.path || "M1 11C14 7 30 13 47 9S80 8 99 11"}"/>`; el.append(s);
    const line = s.firstChild, auto = el.dataset.after; let on = 0;
    api.step = (T, dt) => { const p = auto != null ? (on = clamp(on + (T > +auto && P.near(el, 0) ? dt / 0.5 : 0))) : P.progress(el); line.style.strokeDashoffset = 1 - (P.calm ? 1 : smooth(p)); el.classList.toggle("is-struck", p > 0.9 || P.calm); }; return api;
  }
  if (act === "slam") {
    const n = +el.dataset.slices || 7, txt = el.textContent; el.setAttribute("aria-label", txt.trim()); el.setAttribute("role", "text"); el.textContent = "";
    const base = el.ownerDocument.createElement("span"); base.className = "slam-base"; base.textContent = txt; base.setAttribute("aria-hidden", "true"); el.append(base);
    const parts = Array.from({ length: n }, (_, i) => { const s = el.ownerDocument.createElement("span"); s.className = "slam-slice"; s.textContent = txt; s.setAttribute("aria-hidden", "true"); s.style.clipPath = `inset(${(i / n) * 100 - 0.2}% -20% ${100 - ((i + 1) / n) * 100 - 0.2}% -20%)`; el.append(s); return s; });
    api.step = () => { if (!P.near(el, 0.1)) return; const p = P.calm ? 1 : clamp(P.progress(el) / (+el.dataset.by || 0.55)); parts.forEach((s, i) => { const k = outCubic(clamp((p - i * 0.045) / 0.62)); s.style.transform = `translate3d(${(1 - k) * (i % 2 ? 1 : -1) * P.w * 1.05}px,0,0)`; }); el.style.setProperty("--hit", p > 0.985 ? 1 : 0); el.classList.toggle("is-hit", p > 0.985); }; return api;
  }
  if (act === "count") { const a = +(el.dataset.start || 0), z = +(el.dataset.end || 100), full = el.textContent; api.step = () => { if (!P.near(el, 0)) return; const v = P.calm && !el.dataset.end ? full : Math.round(a + (z - a) * (P.calm ? 1 : P.progress(el))).toLocaleString(el.ownerDocument.documentElement.lang || undefined); if (el.textContent !== v) el.textContent = v; }; return api; }
  if (act === "type") { const t = el.dataset.text || el.textContent; el.setAttribute("aria-label", t); let n0 = -1; api.step = () => { if (!P.near(el, 0)) return; const n = P.calm ? t.length : Math.round(clamp(P.progress(el) / 0.8) * t.length); if (n !== n0) { n0 = n; el.textContent = t.slice(0, n) || "\u200b"; el.classList.toggle("is-typing", n < t.length); } }; return api; }
  const L = split(el, act === "light" ? "words" : "letters"), n = L.length;
  if (P.calm) { el.classList.add("is-in"); return api; }
  api.step = (T) => {
    if (!P.near(el, 0.1)) return; const p = P.progress(el);
    if (act === "light") { const lo = +(el.dataset.dim || 0.16); L.forEach((s, i) => (s.style.opacity = (lo + (1 - lo) * smooth(clamp(p * (n + 5) - i) )).toFixed(3))); return; }
    if (act === "swell") { L.forEach((s, i) => (s.style.fontVariationSettings = `"wght" ${Math.round(200 + 700 * smooth(clamp(p * 1.7 - (i / n) * 0.7)))}`)); return; }
    if (act === "shake") { const f = p * +(el.dataset.force || 1); L.forEach((s, i) => (s.style.transform = `translate3d(${Math.sin(T * 47 + i * 5) * 5 * f}px,${Math.cos(T * 53 + i * 3) * 7 * f}px,0) rotate(${Math.sin(T * 41 + i * 7) * 7 * f}deg)`)); return; }
    /* drop */ const by = +(el.dataset.by || 0.7); L.forEach((s, i) => { const k = clamp((p / by - (i / n) * 0.62) / 0.38), b = k < 1 ? Math.abs(Math.cos(k * 7.85)) * (1 - k) : 0; s.style.opacity = clamp(k * 8); s.style.transform = `translate3d(0,${-b * P.h * 0.5}px,0) rotate(${(1 - k) * (i % 2 ? 50 : -40)}deg)`; });
  };
  return api;
}

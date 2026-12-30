/* Living: put data- attributes on ordinary html, then Living.mount(element). See references/engine.md */
import * as core from "./core.js";
import { photo } from "./photo.js";
import { cards } from "./cards.js";
import { FORMS } from "./shapes.js";
import { wave } from "./wave.js";
import { words } from "./words.js";
import { sky, portal, grow, demo, friend, status, tilt } from "./scenes.js";
const PARTS = { photo, cards, wave, act: words, portal, grow, demo, friend, status, tilt };
export const version = "1.0.0";
export const tools = core;
export const formation = (name, fn) => { FORMS[name] = fn; };
/* part(name, factory): your own scene. factory(page, element) => { step(time, dt), stop() }. Used with data-<name>. */
export const part = (name, fn) => { PARTS[name] = fn; };
export function mount(root = document.body, options = {}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (root.__livingPage) root.__livingPage.destroy();
  const P = core.createPage(root, options); root.__livingPage = P;
  for (const [name, fn] of Object.entries(PARTS)) for (const el of P.all(`[data-${name}]`)) {
    if (name === "tilt" && el.hasAttribute("data-photo")) continue;
    try { const p = fn(P, el); if (p) P.add(p); } catch (e) { console.error("[living] could not start", name, el, e); }
  }
  for (const el of P.all("[data-float]:not([data-tilt])")) P.add(tilt(P, el));
  const s = sky(P); if (s) P.add(s);
  P.get = (name, el) => P.parts.find((p) => (p.name || "").startsWith(name) && (!el || p.el === el || (typeof el === "string" && p.el && p.el.matches(el))));
  P.step(0.016); P.start(); root.classList.add("is-ready");
  return P;
}
/* <script src="living.js" data-auto></script> starts by itself */
const me = typeof document !== "undefined" && document.currentScript;
if (me && me.hasAttribute("data-auto")) { const go = () => mount(document.querySelector("[data-living]") || document.body); document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go(); }

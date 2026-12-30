/* living photo: one still picture, moved from the inside.
   <div data-photo="#rig"><img src="hero.webp" alt="..."></div>
   <script type="application/json" id="rig">{ "size":[2400,1350], "parts":[ ... ] }</script>
   The rig says where things are and what they do. Positions are in the picture's own pixels.
   The <img> is what loads first and what stays if WebGL or motion is off. */
import { clamp, spring, pull, nums, program, image } from "./core.js";
const MAXP = 14, MAXE = 4, MAXL = 4;
const VS = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
const FS = `precision highp float;varying vec2 v;uniform sampler2D photo,awake,still,depth,iris;uniform vec2 Z,view;uniform float T,hasStill,hasDepth,relief;
uniform vec4 A[${MAXP}],B[${MAXP}];uniform float C[${MAXP}];uniform int n;
uniform vec4 E[${MAXE}],G[${MAXE}],H[${MAXE}],K[${MAXE}];uniform int m;
uniform vec4 L[${MAXL}];uniform vec3 Lc[${MAXL}];uniform int q;uniform vec3 lid;
vec2 rot(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return vec2(p.x*k+p.y*s,-p.x*s+p.y*k)+c;}
/* an eye: the lids part along the line from one corner to the other */
float eye(inout vec2 p,vec4 e,vec4 g,float fold,float soft,out vec2 at,out float sd,out float up){vec2 c=(e.xy+e.zw)*.5,d=e.zw-e.xy;float l=length(d)*.5;d/=2.*l;vec2 nn=vec2(d.y,-d.x),r=p-c;float x=dot(r,d)/l,y=dot(r,nn)/l;at=vec2(x,y);
 float t=clamp(x,-1.,1.),k=max(0.,1.-t*t),ex=mix(1.,.5,g.w),U=g.x*g.y*pow(k,ex),D=g.x*g.z*pow(k,ex);up=step((U-D)*.5,y);float ed=up>.5?y-U:-y-D;sd=ed*l/(1.+.5*g.x*abs(t));if(abs(x)>1.)sd=length(vec2((abs(x)-1.)*l,sd));
 if(fold>0.&&sd>0.){float f=exp(-max(0.,ed)*1.9)*smoothstep(1.35,.8,abs(x))*fold;if(up>.5)p-=nn*l*U*f;else p+=nn*l*D*f;}return 1.-smoothstep(-soft,soft*.4,sd);}
void main(){vec2 p=v*Z,p0=p;float hold=hasStill>.5?texture2D(still,v).r:0.;
 if(hasDepth>.5)p+=(texture2D(depth,v).r-.5)*view*relief;
 vec4 sw=vec4(0.);
 for(int i=0;i<${MAXP};i++){if(i>=n)break;vec4 a=A[i],b=B[i];float d=length((p-a.xy)/a.zw);if(d>1.)continue;float w=smoothstep(1.,C[i],d);
  if(b.x<.5)p=mix(p,b.zw+(p-b.zw)/(1.+b.y),w);
  else if(b.x<1.5)p=mix(p,rot(p,b.zw,-b.y),w);
  else if(b.x<2.5)p-=w*b.y*b.zw;
  else if(b.x<3.5)p+=w*b.y*vec2(sin(p.y*b.z+T*b.w),sin(p.x*b.z*.7+T*b.w*1.3)*.5);
  else sw=max(sw,vec4(w*b.y,0.,0.,0.));}
 p=mix(p,p0,hold);
 vec2 at[${MAXE}];float sd[${MAXE}],up[${MAXE}],in_[${MAXE}];vec2 pe=p;
 for(int i=0;i<${MAXE};i++){if(i>=m)break;vec2 a_;float s_,u_;in_[i]=eye(p,E[i],G[i],H[i].x,H[i].y<.5?length(E[i].zw-E[i].xy)*.09:1.2,a_,s_,u_);at[i]=a_;sd[i]=s_;up[i]=u_;}
 vec4 c=texture2D(photo,p/Z);if(sw.x>0.)c=mix(c,texture2D(awake,p/Z),clamp(sw.x,0.,1.));
 float lum=dot(c.rgb,vec3(.333));
 for(int i=0;i<${MAXE};i++){if(i>=m)break;float o=G[i].x;if(o<.02)continue;float l=length(E[i].zw-E[i].xy)*.5,s=sd[i];
  if(H[i].x>0.&&s>-1.&&s<l*.6){float en=smoothstep(.96,.5,abs(at[i].x)),wd=l*.075*(.35+.65*en),sk=1.-smoothstep(wd*.35,wd*1.9,s);c.rgb=mix(c.rgb,lid*(.72+.42*lum)*mix(1.,.72,up[i]),smoothstep(.04,.3,o)*sk*en*.94);}
  if(in_[i]<.004)continue;vec3 ir;
  if(H[i].y<.5){ir=texture2D(awake,(p-H[i].zw)/Z).rgb;}
  else{vec2 z=(pe-K[i].xy)/K[i].z-H[i].zw;float nr=exp(-dot(z*vec2(2.6,1.3),z*vec2(2.6,1.3)));z.x*=mix(1.1,.65,K[i].w*nr);ir=texture2D(iris,.5+z*.4).rgb;}
  float ul=up[i]>.5?-s:1e3;float sh=l*.24;float dk=H[i].y<.5?1.-smoothstep(.55,.95,o):1.;ir*=mix(1.,mix(.45,1.,smoothstep(0.,sh,ul)),dk);ir*=mix(1.,mix(.7,1.,smoothstep(0.,l*.07,-s)),dk);
  c.rgb=mix(c.rgb,ir*c.a,in_[i]);}
 for(int i=0;i<${MAXL};i++){if(i>=q)break;float d=length(p0-L[i].xy)/L[i].z,f=L[i].w*exp(-d*d*2.);c.rgb=c.rgb*(1.+f*.18)+Lc[i]*f*(lum*1.4)*.6*c.a;}
 gl_FragColor=vec4(min(c.rgb,vec3(c.a)),c.a);}`;
const KIND = { breathe: 0, tilt: 1, twitch: 1, sway: 1, nudge: 2, lift: 2, ripple: 3, swap: 4 };
const DEF = {
  breathe: { amount: 0.025, every: 4.4 }, tilt: { amount: 0.05, follow: 0.02, when: "awake", stiffness: 26, damping: 0.62 },
  twitch: { amount: 0.2, every: [2.4, 7], stiffness: 120, damping: 0.24 }, sway: { amount: 0.03, every: 5 },
  nudge: { amount: 5, every: [3, 9], dir: [0, 1], stiffness: 320, damping: 0.16 }, lift: { amount: 14, dir: [0, -1], when: "awake", stiffness: 34, damping: 0.7 },
  ripple: { amount: 2, scale: 0.02, speed: 1.2 }, swap: { amount: 1, when: "awake", stiffness: 50, damping: 1 },
};
const rnd = (e) => (Array.isArray(e) ? e[0] + Math.random() * (e[1] - e[0]) : e * (0.7 + Math.random() * 0.6));

export function photo(P, el) {
  const img = el.querySelector("img");
  const api = { name: "photo", el, rig: null, ready: false, awake: 0, wake() {}, setRig() {}, twitch() {} };
  if (!img) return api;
  let canvas = null, begun = false, far = 0;
  let gl, prog, rig, parts = [], eyes = [], lights = [], dead = false;
  const S = { gx: spring(), gy: spring(), vx: spring(), vy: spring() };
  let hold = 0, peek = 0, nextPeek = 5, near = 0, was = 0, scrollWake = nums(el.dataset.wake, null), poked = 0;

  const setRig = (r) => {
    rig = api.rig = Object.assign({ parts: [], lights: [], wake: {} }, r);
    parts = rig.parts.filter((p) => p.does !== "eye").slice(0, MAXP).map((p) => ({ ...DEF[p.does], ...p, s: spring(), next: 1 + Math.random() * 3, ph: Math.random() * 6.28 }));
    eyes = rig.parts.filter((p) => p.does === "eye").slice(0, MAXE).map((p) => ({ up: 0.6, down: 0.34, round: 0, ...p, s: spring(), blink: 0 }));
    lights = (rig.lights || []).slice(0, MAXL).map((l) => ({ radius: 300, strength: 0.5, does: "hold", color: "#ffd9a0", ...l, s: spring() }));
  };
  api.setRig = setRig;
  const tex = (unit, im, name, alpha) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!alpha);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.uniform1i(prog.u(name), unit);
  };
  const fit = (im) => { /* phones refuse very large textures */
    const max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), P.phone ? 2048 : 4096), w = im.naturalWidth, h = im.naturalHeight;
    if (Math.max(w, h) <= max) return im;
    const k = max / Math.max(w, h), c = el.ownerDocument.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c;
  };
  /* Set up when the picture is about to be seen, let go of the graphics memory when it is long gone. */
  const begin = async () => {
    begun = true; far = 0;
    canvas = el.ownerDocument.createElement("canvas"); canvas.className = "photo-canvas"; canvas.setAttribute("aria-hidden", "true");
    const mine = canvas, q = el.dataset.photo;
    let r = {};
    if (q) r = q.trim()[0] === "{" ? JSON.parse(q) : q[0] === "#" ? JSON.parse(el.ownerDocument.querySelector(q).textContent) : await (await fetch(q)).json();
    if (!api.rig.parts.length) setRig(r);
    if (dead || mine !== canvas) return;
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    prog = program(gl, VS, FS);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog.p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const want = [["photo", el.dataset.src || img.currentSrc || img.src, 1], ["awake", rig.awake, 1], ["still", rig.still, 0], ["depth", rig.depth, 0], ["iris", rig.iris, 0]];
    const got = await Promise.all(want.map(([, s]) => (s ? image(s).catch((e) => (console.warn("[living]", e.message), null)) : null)));
    if (dead || !got[0] || mine !== canvas) return;
    if (!rig.size) rig.size = [got[0].naturalWidth, got[0].naturalHeight];
    want.forEach(([n, , al], i) => tex(i, got[i] ? fit(got[i]) : blank(el), n, al));
    gl.uniform1f(prog.u("hasStill"), got[2] ? 1 : 0); gl.uniform1f(prog.u("hasDepth"), got[3] ? 1 : 0);
    if (rig.awake && !got[1]) eyes = eyes.filter((e) => e.iris);
    gl.disable(gl.BLEND);
    api.ready = true;
    if (P.calm) draw(0, 0);
  };
  const start = () => begin().catch((e) => console.warn("[living] photo:", e.message));
  const release = () => { const x = gl && gl.getExtension("WEBGL_lose_context"); x && x.loseContext(); gl = null; api.ready = false; begun = false; canvas && canvas.remove(); canvas = null; el.classList.remove("is-alive"); };
  const blank = (e) => { const c = e.ownerDocument.createElement("canvas"); c.width = c.height = 2; return c; };

  /* wake(seconds, how): how 1 = one eye, 2 = fully awake */
  api.wake = (sec = 3, how = 2) => { if (sec > hold) { if (hold < 0.2) parts.forEach((p) => p.does === "twitch" && (p.s.v += p.amount * 22)); hold = sec; peek = how === 1 ? 1 : 0; } };
  api.twitch = (name, force = 1) => parts.forEach((p) => (!name || p.name === name) && (p.does === "twitch" || p.does === "nudge" || p.does === "tilt") && (p.s.v += p.amount * 40 * force));
  if (rig === undefined) setRig({});
  P.on(el, "click", () => { if (rig.wake && rig.wake.click !== false && api.ready) { poked++; api.wake(rig.wake?.hold ?? 3.6, 2); api.twitch("", 1); P.emit("poke", { times: poked }, el); } });

  const setArr = (name, i, ...x) => { const u = prog.u(name + "[" + i + "]"); x.length === 4 ? gl.uniform4f(u, ...x) : x.length === 3 ? gl.uniform3f(u, ...x) : gl.uniform1f(u, x[0]); };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const draw = (T, dt) => {
    const [ZW, ZH] = rig.size, r = P.rect(el), W = rig.wake || {};
    const cw = Math.max(2, Math.min(rig.maxWidth || 1800, Math.round(r.width * Math.min(1.5, P.win.devicePixelRatio || 1) * P.quality))), ch = Math.max(2, Math.round((cw * ZH) / ZW));
    if (canvas.width !== cw) { canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, cw, ch); }
    const k = r.width / ZW || 1, c = W.at || [ZW / 2, ZH / 2], seen = P.pointer.seen, mx = seen ? (P.pointer.x - r.left) / k : c[0] - ZW * 9, my = seen ? (P.pointer.y - r.top) / k : c[1];
    /* what wakes it: the visitor's pointer, the scroll, a poke, or simply time */
    hold = Math.max(0, hold - dt);
    const d = Math.hypot(mx - c[0], my - c[1]), R = W.near ?? ZW * 0.1;
    if (W.near !== 0) { if (d < R && !near) { near = 1; api.wake(W.hold ?? 2.6, W.first === "both" ? 2 : 1); } if (d > R * 1.4) near = 0; }
    if (W.peek !== false && T > nextPeek) { nextPeek = T + rnd(W.peek || [9, 16]); if (T > 3) api.wake(1.5, 1); }
    let up = hold > 0.25 ? (peek ? 1 : 2) : 0;
    if (scrollWake) { const t = P.trackOf(el), p = t ? t.p : 0; if (p > scrollWake[0] && p < (scrollWake[1] ?? 2)) up = 2; }
    if (W.always) up = 2;
    api.awake = up;
    if (!!up !== !!was) P.emit(up ? "wake" : "sleep", { how: up }, el);
    el.classList.toggle("is-awake", up === 2); was = up;
    const ax = !seen ? 0 : clamp((mx - c[0]) / (ZW * 0.25), -1, 1), ay = !seen ? 0 : clamp((my - c[1]) / (ZH * 0.4), -1, 1);
    pull(S.gx, up ? ax : 0, 90, 0.8, dt); pull(S.gy, up ? ay : 0.2, 90, 0.8, dt);
    pull(S.vx, !seen ? 0 : clamp((mx - ZW / 2) / ZW, -1, 1), 30, 0.9, dt); pull(S.vy, !seen ? 0 : clamp((my - ZH / 2) / ZH, -1, 1), 30, 0.9, dt);
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u("Z"), ZW, ZH); gl.uniform1f(prog.u("T"), T);
    gl.uniform2f(prog.u("view"), P.calm ? 0 : S.vx.x + Math.sin(T * 0.35) * 0.25, P.calm ? 0 : S.vy.x * 0.6 + Math.cos(T * 0.28) * 0.15); gl.uniform1f(prog.u("relief"), rig.relief ?? 30);
    gl.uniform1i(prog.u("n"), parts.length); gl.uniform1i(prog.u("m"), eyes.length); gl.uniform1i(prog.u("q"), lights.length);
    gl.uniform3f(prog.u("lid"), ...hex(rig.lid || "#75686a"));
    parts.forEach((p, i) => {
      const act = p.when === "awake" ? up === 2 : p.when === "peek" ? up > 0 : p.when === "asleep" ? !up : p.when === "never" ? false : true;
      let x = 0; const pv = p.pivot || p.at;
      if (p.does === "breathe") { const s = Math.sin((T / p.every) * 6.283 * (up === 2 ? 1.25 : 1) + (p.phase || 0)); x = p.amount * (s * 0.5 + 0.5) * (0.92 + 0.08 * Math.sin(T * 0.31)); }
      else if (p.does === "sway") x = p.amount * (Math.sin((T / p.every) * 6.283 + p.ph) * 0.7 + Math.sin((T / p.every) * 10.1 + p.ph * 2) * 0.3) * (act ? 1 : 0.3);
      else if (p.does === "ripple") x = p.amount * (act ? 1 : 0);
      else if (p.does === "tilt" || p.does === "lift" || p.does === "swap") x = pull(p.s, act ? p.amount + (p.follow || 0) * S.gx.x : 0, p.stiffness, p.damping, dt);
      else { if (act && T > p.next) { p.next = T + rnd(p.every); p.s.v += p.amount * (p.does === "nudge" ? 14 : 30) * (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.6); } x = clamp(pull(p.s, 0, p.stiffness, p.damping, dt), -Math.abs(p.amount) * 1.4, Math.abs(p.amount) * 1.4); }
      if (P.calm) x = p.does === "swap" ? x : 0;
      setArr("A", i, p.at[0], p.at[1], p.reach[0], p.reach[1]); setArr("C", i, p.soft ?? 0.2);
      if (p.does === "nudge" || p.does === "lift") setArr("B", i, 2, x, p.dir[0], p.dir[1]);
      else if (p.does === "ripple") setArr("B", i, 3, x, p.scale, p.speed);
      else setArr("B", i, KIND[p.does] ?? 0, x, pv[0], pv[1]);
    });
    eyes.forEach((e, i) => {
      if (T > e.blink + 0.16) e.blink = eyes[0].blink > T ? eyes[0].blink : T + 2.5 + Math.random() * 4;
      const shut = T > e.blink && T < e.blink + 0.13 && up === 2;
      const want = up === 2 ? (shut ? 0 : 1) : up === 1 && (e.first || (i === 0 && !eyes.some((q) => q.first))) ? 0.82 : 0;
      if (P.calm) { e.s.x = W.always ? 1 : 0; e.s.v = 0; }
      const o = clamp(pull(e.s, P.calm ? e.s.x : want, shut ? 300 : want ? 70 : 46, 0.85, dt), 0, 1.06), L = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]) / 2, g = e.gaze ?? 0.06;
      setArr("E", i, e.from[0], e.from[1], e.to[0], e.to[1]); setArr("G", i, o, e.up, e.down, e.round);
      if (e.iris) { setArr("H", i, e.fold ?? 1, 1, S.gx.x * g * 2, S.gy.x * g * 1.5); setArr("K", i, e.iris.at[0], e.iris.at[1], e.iris.radius, e.iris.narrow ?? 0.2); }
      else setArr("H", i, e.fold ?? 0, 0, S.gx.x * g * L, S.gy.x * g * L);
    });
    lights.forEach((l, i) => {
      const f = l.does === "flicker" ? l.strength * (0.7 + 0.3 * Math.sin(T * 2.1) * Math.sin(T * 4.7)) : l.does === "follow" ? pull(l.s, d < ZW ? l.strength : 0, 30, 0.9, dt) : l.strength;
      const at = l.does === "follow" ? [mx, my] : l.at; setArr("L", i, at[0], at[1], l.radius, f); setArr("Lc", i, ...hex(l.color));
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.parentNode) { img.after(canvas); requestAnimationFrame(() => canvas && el.classList.add("is-alive")); }
  };
  api.step = (T, dt) => {
    if (!begun) { if (P.near(el, 1.2)) start(); return; }
    if (api.ready && P.near(el, 0.05)) { far = 0; if (!P.calm) draw(T, dt); return; }
    if (api.ready && !P.near(el, 3) && (far += dt) > 2) release();
  };
  api.redraw = () => api.ready && draw(P.time, 0.016);
  api.stop = () => { dead = true; release(); };
  return api;
}

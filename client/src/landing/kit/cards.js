/* the flock: one set of cards for the whole page, drawn on one canvas. Sections only say what shape it should take.
   <div data-cards="#cards"></div>
   <script type="application/json" id="cards">{ "count":84, "images":["a.webp","b.webp"], "size":120, "ratio":1.3, "radius":0.12 }</script>
   <div data-form="fountain"></div>  ... later on the page ...  <div data-form="shape" data-shape="#egg"></div>
   The anchor closest to the middle of the screen wins. Anything with data-keep is never covered. */
import { clamp, mix, smooth, program, image, json, nums } from "./core.js";
import { FORMS, pack } from "./shapes.js";
const VS = `#version 300 es
in vec2 q;in vec4 a0,a1,a2;uniform vec2 S;uniform float cam;out vec2 u;out vec3 nn,pp;flat out float id,al,k;flat out vec2 sz;
mat3 rot(vec3 r){float a=sin(r.x),b=cos(r.x),c=sin(r.y),d=cos(r.y),e=sin(r.z),f=cos(r.z);return mat3(f,e,0,-e,f,0,0,0,1)*mat3(d,0,-c,0,1,0,c,0,d)*mat3(1,0,0,0,b,a,0,-a,b);}
void main(){vec2 s=vec2(a1.z,a1.w);k=a2.w;float g=k>.5?1.5:1.;vec3 p=vec3(q*s*.5*g,0.);vec3 n=vec3(0,0,1);float b=a2.z*2.;if(abs(b)>.001){float t=q.x*g*b*.5;float r=s.x/b;p.x=sin(t)*r;p.z=(cos(t)-1.)*r;n=vec3(sin(t),0.,cos(t));}
 mat3 R=rot(vec3(a0.w,a1.xy));p=R*p+a0.xyz;nn=R*n;pp=p;if(k>.5){p.y-=18.+s.y*.10;p.z-=30.;}float w=max(.05,1.-p.z/cam);u=q*g;id=a2.x;al=a2.y;sz=s;gl_Position=vec4(p.xy/S*2.,p.z/6000.*w,w);}`;
const FS = `#version 300 es
precision highp float;in vec2 u;in vec3 nn,pp;flat in float id,al,k;flat in vec2 sz;uniform sampler2D tx;uniform vec4 grid;uniform float rad,shade,gloss,dark;out vec4 o;
void main(){float r=rad*min(sz.x,sz.y);vec2 h=sz*.5,p=abs(u)*h-(h-r);float d=length(max(p,0.))+min(max(p.x,p.y),0.)-r;
 if(k>.5){float s=min(sz.x,sz.y)*.34;float a=1.-smoothstep(-s,s*.9,d);o=vec4(0,0,0,a*a*shade*al);return;}
 float a=1.-smoothstep(-.8,.8,d/max(fwidth(d),.0001)*.8);if(a<.004)discard;
 vec3 n=normalize(nn);float f=gl_FrontFacing?-1.:1.;n*=f;vec2 c=vec2(floor(mod(id+.5,grid.x)),floor((id+.5)/grid.x)),t=u*vec2(.5,-.5)+.5;if(f<0.)t.x=1.-t.x;t=mix(vec2(.004),vec2(.996),t);
 vec3 col=texture(tx,(c+t)/grid.xy).rgb;float l=.80+.26*dot(n,normalize(vec3(-.35,.75,.6)));col*=f<0.?mix(l,.62,.5):l;
 vec3 v=normalize(vec3(0,0,1400.)-pp),e=reflect(-v,n);float s=smoothstep(.80,.99,dot(e,normalize(vec3(-.45,.8,.55))))+.35*smoothstep(.02,.0,abs(e.y-.15-e.x*.35));col+=s*gloss*.55;
 float rim=smoothstep(-2.6,-.6,d);col=mix(col,col+vec3(.30),rim*gloss*.7);col=mix(col,col*.0,dark*smoothstep(-200.,-900.,pp.z));o=vec4(col*a*al,a*al);}`;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

export function cards(P, el) {
  const cfg = Object.assign({ count: 84, phoneCount: 0, size: 120, phoneSize: 0, ratio: 1.3, radius: 0.12, shadow: 0.2, gloss: 0.5, fade: 0, back: "#ffffff", camera: 1500, images: [], cell: [256, 0], fps: 24 }, typeof P.opt.cards === "object" ? P.opt.cards : json(el, "data-cards"));
  const doc = el.ownerDocument, cv = doc.createElement("canvas"); cv.className = "cards-canvas"; cv.setAttribute("aria-hidden", "true"); el.append(cv);
  const api = { name: "cards", el, cfg, form: "", ready: false, paint() {}, faces: null };
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { el.remove(); return api; }
  const N = Math.min(240, P.phone ? cfg.phoneCount || Math.round(cfg.count * 0.65) : cfg.count), size = P.phone ? cfg.phoneSize || cfg.size * 0.72 : cfg.size;
  const rnd = seeded(cfg.seed || 7), R = Array.from({ length: N }, () => [rnd(), rnd(), rnd(), rnd()]);
  const st = R.map(() => ({ x: new Float32Array(10), v: new Float32Array(10), out: null, on: 0 }));
  const g = program(gl, VS, FS), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const strip = []; for (let i = 0; i <= 10; i++) strip.push(i / 5 - 1, -1, i / 5 - 1, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  const lq = gl.getAttribLocation(g.p, "q"); gl.enableVertexAttribArray(lq); gl.vertexAttribPointer(lq, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(), data = new Float32Array(N * 2 * 12); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  ["a0", "a1", "a2"].forEach((n, i) => { const l = gl.getAttribLocation(g.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(l, 1); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);

  /* every face on one sheet, so 200 cards cost one draw */
  const sheet = doc.createElement("canvas"), cw = cfg.cell[0], ch = cfg.cell[1] || Math.round(cw * cfg.ratio);
  let cells = 1, cols = 1, video = null, lastUp = 0;
  const upload = (src) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (!video) gl.generateMipmap(gl.TEXTURE_2D); };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, cfg.video ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const layout = (n) => { cells = Math.max(1, n); cols = Math.ceil(Math.sqrt(cells * (ch / cw))); sheet.width = cols * cw; sheet.height = Math.ceil(cells / cols) * ch; };
  /* paint(n, fn): draw the faces yourself. fn(ctx, width, height, index) */
  api.paint = (n, fn) => { layout(n); const x = sheet.getContext("2d"); for (let i = 0; i < n; i++) { x.save(); x.translate((i % cols) * cw, ((i / cols) | 0) * ch); x.beginPath(); x.rect(0, 0, cw, ch); x.clip(); fn(x, cw, ch, i); x.restore(); } video = null; upload(sheet); api.ready = true; };
  const cover = (x, im, w, h) => { const iw = im.naturalWidth || im.videoWidth, ih = im.naturalHeight || im.videoHeight, k = Math.max(w / iw, h / ih); x.drawImage(im, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k); };
  if (cfg.faces || P.opt.faces) { const f = cfg.faces || P.opt.faces; Promise.resolve(doc.fonts && doc.fonts.ready).then(() => api.paint(f.count, f.draw)); }
  else if (cfg.video) { /* a video that is itself a sheet of clips: {"video":"sheet.mp4","grid":[6,3]} */
    video = doc.createElement("video"); Object.assign(video, { muted: true, loop: true, playsInline: true, crossOrigin: "anonymous", src: cfg.video }); [cols] = cfg.grid; cells = cfg.grid[0] * cfg.grid[1];
    if (cfg.poster) image(cfg.poster).then((i) => { if (!api.ready) { upload(i); api.ready = true; } }).catch(() => {});
  } else if (cfg.sheet) image(cfg.sheet).then((i) => { [cols] = cfg.grid; cells = cfg.cells || cfg.grid[0] * cfg.grid[1]; upload(i); api.ready = true; });
  else Promise.all(cfg.images.map((s) => image(s).catch(() => null))).then((l) => { l = l.filter(Boolean); if (l.length) api.paint(l.length, (x, w, h, i) => { x.fillStyle = cfg.back; x.fillRect(0, 0, w, h); cover(x, l[i], w, h); }); else api.paint(6, (x, w, h, i) => { x.fillStyle = `hsl(${i * 57} 60% 68%)`; x.fillRect(0, 0, w, h); }); });

  const anchors = P.all("[data-form]").map((e) => ({ e, name: e.dataset.form, r: nums(e.dataset.range, null), stiff: +e.dataset.stiffness || 48, damp: +e.dataset.damping || 0.82, n: +e.dataset.count || 0, size: +e.dataset.size || 0, cols: +e.dataset.cols || 0, pts: null, slots: P.all("[data-slot]", e) }));
  anchors.forEach((a) => { if (a.e.dataset.shape) pack(doc, a.e.dataset.shape, Math.min(N, a.n || N), cfg.ratio).then((p) => (a.pts = p)); });
  const keep = P.all("[data-keep]").map((e) => ({ e, b: P.beatOf(e) }));
  let cur = null, since = 0, idle = 0;
  const loc = (e) => { const r = P.rect(e); return { x: r.left + r.width / 2 - P.w / 2, y: P.h / 2 - (r.top + r.height / 2), w: r.width, h: r.height, top: r.top, bottom: r.bottom }; };
  const pick = () => { let best = null, bd = 1e9; for (const a of anchors) { const b = P.beatOf(a.e); if (b && !b.on) continue; const p = P.progress(a.e); if (a.r) { const m = a.e.__living; const raw = m.beat ? m.beat.u : m.track ? m.track.p : p; if (raw < a.r[0] || raw > a.r[1]) continue; } const l = loc(a.e); if (l.bottom < -P.h * 0.35 || l.top > P.h * 1.1) continue; const d = Math.abs(l.y); if (d < bd) { bd = d; best = a; } } return best; };
  const order = R.map((_, i) => i), tmp = new Array(N);
  api.step = (T, dt) => {
    if (!api.ready && !video) return;
    const a = pick(), name = a ? a.name : "none";
    if (a !== cur) { cur = a; since = T; if (api.form !== name) P.emit("formation", { name }); api.form = name; }
    idle = name === "none" ? idle + dt : 0;
    cv.style.visibility = idle > 1.2 ? "hidden" : "visible";
    if (video) { if (idle > 1.2 || P.calm) { video.paused || video.pause(); } else if (video.paused) video.play().catch(() => {}); if (video.readyState > 1 && T - lastUp > 1 / cfg.fps) { lastUp = T; upload(video); api.ready = true; } }
    if (idle > 1.2 || !api.ready) return;
    const dpr = Math.min(cfg.dpr || 1.5, P.win.devicePixelRatio || 1) * P.quality, W = Math.round(P.w * dpr), H = Math.round(P.h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const fn = FORMS[name] || FORMS.none, b = a ? loc(a.e) : { x: 0, y: 0, w: 100, h: 100 }, c = { t: P.calm ? 2 : T, p: a ? P.progress(a.e) : 0, n: a && a.n ? Math.min(a.n, N) : N, W: P.w, H: P.h, b, size: (a && a.size) || size, ratio: cfg.ratio, points: a && a.pts, cols: a && a.cols, slots: a && a.slots.length ? a.slots.map(loc) : [], r: null };
    const safe = keep.filter((q) => !q.b || q.b.on).map((q) => loc(q.e)).filter((q) => q.bottom > 0 && q.top < P.h && q.w), px = P.pointer.x - P.w / 2, py = P.h / 2 - P.pointer.y;
    const k = a ? a.stiff : 40, z = a ? a.damp : 0.9;
    for (let i = 0; i < N; i++) {
      c.r = R[i]; const s = st[i], q = i < c.n ? fn(i, c) : FORMS.none(i, c), late = clamp((T - since) * 2.6 - (i / N) * 0.9, 0.04, 1); /* leave one after another, not all at once */
      let al = q[8]; const w = 1 / Math.max(0.2, 1 - q[2] / cfg.camera), sx = q[0] * w, sy = q[1] * w;
      if (al > 0 && !(name === "slots")) for (const o of safe) al *= clamp(Math.max((Math.abs(sx - o.x) - o.w / 2 - q[6] * w * 0.5) / 30, (Math.abs(sy - o.y) - o.h / 2 - q[7] * w * 0.5) / 30));
      const teleport = !s.on || ((name === "fountain" || name === "drain" || name === "rain" || name === "helix" || name === "ribbon" || name === "tunnel") && Math.hypot(q[0] - s.x[0], q[1] - s.x[1]) > P.h * 0.6 && s.x[8] < 0.06);
      for (let j = 0; j < 10; j++) { const to = j === 8 ? al : q[j]; if (teleport || P.calm) { s.x[j] = j === 8 && !P.calm ? 0 : to; s.v[j] = 0; continue; } const kk = (j === 8 ? 60 : j > 5 ? k * 1.4 : k) * late, zz = j > 5 ? 1 : z; s.v[j] += ((to - s.x[j]) * kk - s.v[j] * 2 * zz * Math.sqrt(kk)) * dt; s.x[j] += s.v[j] * dt; }
      s.on = 1;
      /* cards lean away from the visitor's hand */
      let ox = 0, oy = 0; const dx = s.x[0] - px, dy = s.x[1] - py, d = Math.hypot(dx, dy); if (d < 150 && name !== "slots") { const f = Math.pow(1 - d / 150, 2) * 46; ox = (dx / (d + 1)) * f; oy = (dy / (d + 1)) * f; }
      tmp[i] = [s.x[0] + ox, s.x[1] + oy];
    }
    order.sort((m, n) => st[m].x[2] - st[n].x[2]);
    let o = 0, cnt = 0;
    for (const i of order) { const x = st[i].x; if (x[8] < 0.01) continue; for (let sh = cfg.shadow > 0 ? 1 : 0; sh >= 0; sh--) { data.set([tmp[i][0], tmp[i][1], x[2], x[3], x[4], x[5], Math.abs(x[6]), Math.abs(x[7]), i % cells, clamp(x[8]), x[9], sh], o); o += 12; cnt++; } }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!cnt) return;
    gl.useProgram(g.p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, o));
    gl.uniform2f(g.u("S"), P.w, P.h); gl.uniform1f(g.u("cam"), cfg.camera); gl.uniform4f(g.u("grid"), cols, Math.ceil(cells / cols), 0, 0); gl.uniform1f(g.u("rad"), cfg.radius); gl.uniform1f(g.u("shade"), cfg.shadow); gl.uniform1f(g.u("gloss"), cfg.gloss); gl.uniform1f(g.u("dark"), cfg.fade);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.length / 2, cnt);
  };
  api.stop = () => { const x = gl.getExtension("WEBGL_lose_context"); x && x.loseContext(); video && video.pause(); cv.remove(); };
  return api;
}

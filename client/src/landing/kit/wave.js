/* a wave of light that wipes one world into the next.
   <div data-wave data-range="0.6 1" style="--to:#faf7f0" data-colors="#ff2e8c,#ff8c47,#ffffff,#59d1ff,#474dff"></div>
   Sits inside a pinned screen, above what is leaving. --to is the colour of the section below, so the join cannot be seen. */
import { program, mix } from "./core.js";
const VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FS = `precision highp float;varying vec2 v;uniform float w,t,as,bow,soft;uniform vec3 C[6];
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec3 pal(float x){x=clamp(x,0.,1.)*5.;return x<1.?mix(C[0],C[1],x):x<2.?mix(C[1],C[2],x-1.):x<3.?mix(C[2],C[3],x-2.):x<4.?mix(C[3],C[4],x-3.):mix(C[4],C[5],x-4.);}
void main(){vec2 q=v-.5;float n=ns(vec2(v.x*3.,v.y*2.-t*.5))*.6+ns(vec2(v.x*7.+4.,v.y*5.-t*.8))*.3;float fr=w-(v.y+q.x*q.x*bow*min(as,1.8))+n*.10,s=fr/.36;
 float b=smoothstep(0.,.10,s)*pow(1.-smoothstep(.18,1.,s),1.4);vec3 c=pal(pow(clamp(s,0.,1.),.8)+(n-.45)*.18)*b*1.1;c+=vec3(1.)*exp(-pow((s-.30)/.10,2.))*.5*smoothstep(0.,.1,s);
 float a=clamp(max(b,max(c.r,max(c.g,c.b))),0.,1.);c+=(h(gl_FragCoord.xy+t)-.5)*.02*a;gl_FragColor=vec4(min(c,vec3(1.))*soft,a*soft);}`;
const hex = (s) => { const n = parseInt(s.trim().slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export function wave(P, el) {
  const doc = el.ownerDocument, under = doc.createElement("i"), cv = doc.createElement("canvas"); under.className = "wave-under"; el.append(under, cv); el.setAttribute("aria-hidden", "true");
  let gl = null, g, bad = false, seen = -1;
  const colors = (el.dataset.colors || P.opt.wave || "#ff2e8c,#ff8c47,#ffffff,#59d1ff,#474dff,#9e19f2").split(",").map(hex); while (colors.length < 6) colors.push(colors[colors.length - 1]);
  const setup = () => { gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true }); if (!gl) return (bad = true); g = program(gl, VS, FS); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(g.p, "a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); };
  return { name: "wave", el, stop() { const x = gl && gl.getExtension("WEBGL_lose_context"); x && x.loseContext(); under.remove(); cv.remove(); },
    step(T) {
      if (!P.near(el, 0.1)) return; const p = P.progress(el);
      if (p === 0 && seen === 0) return; if (p === 1 && seen === 1) return; seen = p;
      if (P.calm) { under.style.opacity = p > 0.5 ? 1 : 0; cv.style.display = "none"; return; }
      const m = `radial-gradient(120% 150% at 50% ${mix(168, 60, p)}%,#000 ${mix(20, 96, p)}%,transparent ${mix(34, 112, p)}%)`;
      under.style.webkitMaskImage = under.style.maskImage = p >= 1 ? "none" : m; under.style.opacity = p > 0 ? 1 : 0;
      cv.style.visibility = p > 0 && p < 1 ? "visible" : "hidden"; if (p <= 0 || p >= 1) return;
      if (!gl && !bad) setup(); if (bad) return;
      const w = Math.min(1100, Math.round(P.w * 0.7 * P.quality)), h = Math.round((w * P.h) / P.w); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform1f(g.u("w"), p * 1.85); gl.uniform1f(g.u("t"), T); gl.uniform1f(g.u("as"), w / h); gl.uniform1f(g.u("bow"), +(el.dataset.bow || 1.15)); gl.uniform1f(g.u("soft"), +(el.dataset.strength || 1)); colors.slice(0, 6).forEach((c, i) => gl.uniform3f(g.u("C[" + i + "]"), ...c)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    } };
}

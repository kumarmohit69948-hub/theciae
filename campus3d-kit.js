// The 3D campus is built by code from a few shapes. Everything still goes into one material: `kind` picks its surface (brick, glass, leaves…).
import * as T from './vendor/three/0.185.1/three.module.min.js';
export { T };
export const K = { plaster: 0, grass: 1, glass: 2, brick: 3, paver: 4, asphalt: 5, tile: 6, soil: 7, water: 8, lamp: 9, line: 10, metal: 11, solar: 12, kerb: 13, door: 14, leaf: 15, crop: 16, shutter: 17, move: 20, light: 21, shine: 22, bark: 23, earth: 24, concrete: 25, straw: 26, film: 27 };
const seen = new Map(), lin = h => { let c = seen.get(h); if (!c) { const q = new T.Color(h); seen.set(h, c = [q.r, q.g, q.b]); } return c; };
export const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Kit {
  constructor(cell = 0) { this.cell = cell; this.cells = new Map(); this.bone = 0; this.at(); }
  at(x = 0, y = 0, z = 0, r = 0, k = 1) { this.x = x; this.y = y; this.z = z; this.c = Math.cos(r); this.s = Math.sin(r); this.k = k; return this; }
  // a flat polygon, corners anticlockwise seen from outside. shade = one brightness or one for each corner
  poly(pts, col, kind = 0, o = {}) {
    const { c, s, k } = this, w = pts.map(p => [(p[0] * c + p[2] * s) * k + this.x, p[1] * k + this.y, (-p[0] * s + p[2] * c) * k + this.z]);
    const far = Math.max(Math.abs(w[0][0]), Math.abs(w[0][2])) > 152, id = !this.cell ? '0' : far ? 'far' + (w[0][0] > 0 ? 1 : 0) + (w[0][2] > 0 ? 1 : 0) : Math.floor(w[0][0] / this.cell) + ',' + Math.floor(w[0][2] / this.cell); let g = this.cells.get(id); if (!g) this.cells.set(id, g = { far, p: [], n: [], c: [], k: [], b: [], i: [] });
    const a = w[0], b = w[1], d = w[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
    const at = g.p.length / 3, q = lin(col), uv = o.uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    w.forEach((p, i) => { const m = o.shade == null ? 1 : o.shade[i] ?? o.shade, r = o.n ? [o.n[i][0] * c + o.n[i][2] * s, o.n[i][1], -o.n[i][0] * s + o.n[i][2] * c] : n; g.p.push(...p); g.n.push(...r); g.c.push(q[0] * m, q[1] * m, q[2] * m); g.k.push(kind, o.seed ?? 0, ...(uv[i] || [0, 0])); g.b.push(this.bone); });
    for (let i = 1; i < w.length - 1; i++) g.i.push(at, at + i, at + i + 1);
    return this;
  }
  // box from corner to corner; `skip` leaves out faces: b bottom, t top, n s e w
  box(x0, y0, z0, x1, y1, z1, col, kind = 0, skip = 'b', o = {}) {
    const f = (id, ...p) => skip.includes(id) || this.poly(p, col, o[id] ?? kind, o);
    f('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    f('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); f('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    f('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); f('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  // flat ground, cut into pieces so that each lands in its own cell
  slab(x0, z0, x1, z1, y, col, kind, step = 30) { for (let x = x0; x < x1 - .01; x += step) for (let z = z0; z < z1 - .01; z += step) { const a = Math.min(x1, x + step), b = Math.min(z1, z + step); this.poly([[x, y, b], [a, y, b], [a, y, z], [x, y, z]], col, kind); } return this; }
  // a rod, column, cone or wheel from a to b, r0 thick at a and r1 at b
  rod(a, b, r0, r1, n, col, kind = 0, caps = true, cap = col) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map(q => q / l), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]; const m = Math.hypot(...u); u = u.map(q => q / m); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const dir = i => { const t = i / n * 6.283185; return [0, 1, 2].map(j => u[j] * Math.cos(t) + v[j] * Math.sin(t)); }, on = (p, q, r) => [p[0] + q[0] * r, p[1] + q[1] * r, p[2] + q[2] * r], A = [], B = [];
    for (let i = 0; i < n; i++) { const p = dir(i), q = dir(i + 1); A.unshift(on(a, p, r0)); B.push(on(b, p, r1)); r1 > .001 ? this.poly([on(a, p, r0), on(a, q, r0), on(b, q, r1), on(b, p, r1)], col, kind, { n: [p, q, q, p] }) : this.poly([on(a, p, r0), on(a, q, r0), b], col, kind, { n: [p, q, p] }); }
    if (caps) { this.poly(A, cap, kind); if (r1 > .001) this.poly(B, cap, kind); } return this;
  }
  // ball, squashed or cut to a dome (from = 0 keeps the top half)
  ball(x, y, z, rx, ry, rz, col, kind = 0, o = {}) {
    const { rows = 5, n = 9, from = -1, bump = 0, rnd = Math.random, dark = 1 } = o, P = [], t0 = from === 0 ? 0 : -Math.PI / 2, pole = 1 + (bump ? (rnd() - .5) * bump : 0);
    for (let j = 0; j <= rows; j++) { const f = t0 + (Math.PI / 2 - t0) * j / rows, row = []; for (let i = 0; i < n; i++) { const g = (i + (j % 2) * .5) / n * 6.283185, d = [Math.cos(f) * Math.sin(g), Math.sin(f), Math.cos(f) * Math.cos(g)], m = j === rows || (!j && from !== 0) ? pole : 1 + (bump ? (rnd() - .5) * bump : 0); row.push({ p: [x + d[0] * rx * m, y + d[1] * ry * m, z + d[2] * rz * m], d, s: dark + (1 - dark) * (d[1] * .5 + .5) }); } P.push(row); }
    const tri = (a, b, c) => this.poly([a.p, b.p, c.p], col, kind, { n: [a.d, b.d, c.d], shade: [a.s, b.s, c.s], seed: o.seed, uv: [[0, a.p[1]], [0, b.p[1]], [0, c.p[1]]] });
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n, lo = P[j], hi = P[j + 1], odd = j % 2; if (odd) { if (j) tri(lo[i], lo[e], hi[e]); if (j < rows - 1) tri(lo[i], hi[e], hi[i]); } else { if (j || from === 0) tri(lo[i], lo[e], hi[i]); if (j < rows - 1) tri(lo[e], hi[e], hi[i]); } }
    return this;
  }
  // a wheel standing in the y-z plane
  wheel(x, y, z, r, w, tyre, hub, spokes = 0) {
    if (!spokes) { this.rod([x - w / 2, y, z], [x + w / 2, y, z], r, r, 16, tyre, K.move); this.rod([x - w / 2 - .02, y, z], [x + w / 2 + .02, y, z], r * .58, r * .58, 10, hub, K.move); for (let i = 0; i < 5; i++) { const t = i * 1.2566; this.rod([x - w / 2 - .035, y + Math.sin(t) * r * .34, z + Math.cos(t) * r * .34], [x + w / 2 + .035, y + Math.sin(t) * r * .34, z + Math.cos(t) * r * .34], r * .1, r * .1, 5, tyre, K.move); } return this; }
    for (let i = 0; i < 16; i++) { const a = i * .3927, b = a + .3927; this.rod([x, y + Math.sin(a) * r, z + Math.cos(a) * r], [x, y + Math.sin(b) * r, z + Math.cos(b) * r], w, w, 4, tyre, K.move, false); }
    for (let i = 0; i < spokes; i++) { const a = i * 6.2832 / spokes; this.rod([x, y, z], [x, y + Math.sin(a) * r, z + Math.cos(a) * r], .008, .008, 3, hub, K.move, false); } return this;
  }
  geometries(skin) {
    return [...this.cells.values()].map(g => {
      const q = new T.BufferGeometry(), big = g.p.length / 3 > 65535; q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); q.setAttribute('color', new T.Float32BufferAttribute(g.c, 3)); q.setAttribute('aK', new T.Float32BufferAttribute(g.k, 4));
      if (skin) { q.setAttribute('skinIndex', new T.Uint16BufferAttribute(g.b.flatMap(b => [b, 0, 0, 0]), 4)); q.setAttribute('skinWeight', new T.Float32BufferAttribute(g.b.flatMap(() => [1, 0, 0, 0]), 4)); }
      q.setIndex(big ? new T.Uint32BufferAttribute(g.i, 1) : new T.Uint16BufferAttribute(g.i, 1)); q.computeBoundingSphere(); q.userData.far = g.far; return q;
    });
  }
}

// ---- the one material ----
const px = (w, h, f, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), c); const t = new T.CanvasTexture(c); Object.assign(t, o); return t; };
export const canvasTexture = px;
export function noiseTexture() { // smooth, tiling
  const N = 128, r = rng(7), out = new Float32Array(N * N); let amp = 1, sum = 0;
  for (const s of [8, 16, 32, 64, 128]) { const g = Array.from({ length: s * s }, r), at = (x, y) => g[(y % s) * s + x % s]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * s, v = y / N * s, i = u | 0, j = v | 0, a = u - i, b = v - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b); out[y * N + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - f) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * f); } sum += amp; amp *= .55; }
  return px(N, N, g => { const d = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(255, ((out[i] / sum - .5) * 2.1 + .5) * 255)); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); }, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 });
}
export const U = { uN: { value: null }, uMask: { value: null }, uT: { value: 0 }, uNight: { value: 0 }, uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() }, uMe: { value: new T.Vector3() }, uR: { value: 25 } };
export const HALF = 160; // the ground mask covers -160..160 m
const PAT = /* glsl */`
  int kd=int(vK.x+.5); vec3 c3=diffuseColor.rgb, em=vec3(0.); vec3 wn=normalize(vWN); vec2 wq=vec2(vW.x*abs(wn.z)+vW.z*abs(wn.x)+step(.7,abs(wn.y))*vW.x, vW.y+step(.7,abs(wn.y))*vW.z);
  float fw=length(fwidth(vW)), nA=texture2D(uN,vW.xz*.013).r, nB=texture2D(uN,vW.xz*.11).r; vec4 mk=texture2D(uMask,vW.xz/320.+.5);
  vec3 vd=normalize(vW-cameraPosition), rf=reflect(vd,wn); vec3 sky=mix(uHor,uZen,smoothstep(0.,.55,abs(rf.y)));
  if(kd==1){ float nC=texture2D(uN,vW.xz*.55).r; c3=mix(c3,vec3(dot(c3,vec3(.33))),.22); c3*=.68+.36*mix(nB,nC,.55); c3*=.84+.3*texture2D(uN,vW.xz*2.1).r; c3=mix(c3,vec3(.38,.32,.14),smoothstep(.5,.85,nA)*.5); if(abs(vW.x)<158.&&abs(vW.z)<158.){ c3=mix(vec3(.40,.29,.17)*(.8+.3*nB),c3,smoothstep(.35,.85,mk.r+nC*.25-.1)); } }
  else if(kd==0||kd==17){ float w=texture2D(uN,wq*.09).r, st=texture2D(uN,vec2(wq.x*.7,wq.y*.035)).r; c3*=.88+.2*w; if(abs(wn.y)<.6){ c3*=mix(.66,1.,smoothstep(0.,1.5,vW.y+w*.9-.5)); c3*=1.-.08*smoothstep(.58,.8,st); } if(kd==17) c3*=.72+.28*smoothstep(0.,.3,abs(fract(vW.y/.18)-.5)*2.); }
  else if(kd==2){ vec2 q=vec2(vK.z,vK.w); float fr=1.-step(.06,q.x)*step(q.x,.94)*step(.06,q.y)*step(q.y,.94)*step(.025,abs(q.x-.5))*step(.02,abs(q.y-.68)); float sd=vK.y, cu=step(.72,sd)*step(abs(q.x-.5),.5)*step(.32,abs(q.x-.5));
    c3=mix(c3*.35,vec3(.62,.5,.38),cu*.8); float f=.18+.6*pow(1.-abs(dot(vd,wn)),3.); em=sky*f*(1.-fr)*(1.-cu*.6); float on=step(fract(sd*7.31),.42)*uNight; em+=vec3(1.,.62,.27)*on*(1.-fr)*(.75+.35*q.y)*(1.-cu*.4); c3=mix(c3,vec3(.78,.74,.64),fr); }
  else if(kd==14){ vec2 q=vec2(vK.z*4.,vK.w); float fr=1.-step(.07,fract(q.x))*step(fract(q.x),.93)*step(.05,q.y)*step(q.y,.96)*step(.02,abs(q.y-.74)); float hd=step(abs(q.y-.45),.09)*step(abs(abs(q.x-2.)-.14),.035); em=(sky*.3+vec3(1.,.66,.32)*(.10+.75*uNight))*(1.-fr)*(1.-hd); c3=mix(c3*.3,c3,fr); c3=mix(c3,vec3(.8,.7,.4),hd); }
  else if(kd==3){ vec2 q=wq/vec2(.46,.15); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float m=1.-step(.05,f.x)*step(.12,f.y), h=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5), fa=clamp(1.3-fw*9.,0.,1.); vec3 b=c3*(.82+.3*h); b=mix(b,vec3(.62,.55,.47),m*.7); c3=mix(c3*.95,b,fa); float w=texture2D(uN,wq*.09).r; c3*=(.88+.2*w)*mix(.66,1.,smoothstep(0.,1.5,vW.y+w*.9-.5)); }
  else if(kd==4){ vec2 q=vW.xz/.4; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float m=1.-step(.07,f.x)*step(.07,f.y), h=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5), fa=clamp(1.3-fw*5.,0.,1.); c3*=mix(1.,(.88+.2*h)*(1.-.32*m),fa)*(.82+.3*nB); }
  else if(kd==5){ float nC=texture2D(uN,vW.xz*1.3).r; c3*=.72+.28*nC+.22*nB; c3*=1.-.22*smoothstep(.60,.64,texture2D(uN,vW.xz*.031+.3).r); float cr=abs(texture2D(uN,vW.xz*.05+.7).r-.5); c3*=1.-.22*(1.-smoothstep(.0,.004+fw*.05,cr))*clamp(1.-fw*6.,0.,1.); }
  else if(kd==6){ float a=abs(fract(wq.x/.36)-.5)*2., b=fract(vW.y/.17), fa=clamp(1.15-fw*11.,0.,1.); c3*=mix(.76,(.68+.32*a)*(.78+.24*b),fa)*(.8+.35*nB); }
  else if(kd==7){ float a=.5+.5*cos(vW.z*6.98), fa=clamp(1.2-fw*2.,0.,1.); c3*=mix(.85,.62+.4*a,fa)*(.75+.45*nB); }
  else if(kd==8){ float a=texture2D(uN,vW.xz*.09+uT*.012).r+texture2D(uN,vW.zx*.13-uT*.017).r-1.; float wv=.16/(1.+fw*1.5); vec3 n=normalize(vec3(a*wv,1.,a*wv*.8)); vec3 r=reflect(vd,n); float f=.12+.88*pow(1.-max(dot(-vd,n),0.),4.); vec3 s=mix(uHor,uZen,smoothstep(0.,.6,r.y)); em=s*f+uSunC*pow(max(dot(r,uSun),0.),220.)*.55; c3*=.55; }
  else if(kd==9){ em=vec3(1.,.72,.38)*uNight*2.2; }
  else if(kd==10){ c3=mix(vec3(.16),c3,(.45+.55*smoothstep(.1,.4,texture2D(uN,vW.xz*1.9).r))*.85); }
  else if(kd==11){ float a=.5+.5*sin(wq.x*22.), fa=clamp(1.2-fw*9.,0.,1.); c3*=mix(.88,.7+.36*a,fa); em=sky*.07; }
  else if(kd==12){ vec2 q=fract(vec2(vK.z*6.,vK.w*4.)); float m=1.-step(.06,q.x)*step(.06,q.y); c3=mix(c3,vec3(.55),m*.6); em=sky*.22*(1.-m); }
  else if(kd==13){ float s=step(.5,fract((vW.x+vW.z)/1.4)); c3=mix(c3,mix(vec3(.80,.77,.68),vec3(.05),s),.88)*(.72+.35*nB); }
  else if(kd==15){ float l=texture2D(uN,vec2(vW.x+vW.y*.6,vW.z-vW.y*.8)*.62).r, l2=texture2D(uN,vec2(vW.x-vW.y,vW.z+vW.y)*1.9).r; float l3=texture2D(uN,vec2(vW.x+vW.z,vW.y+vW.z*.5)*3.7).r; c3*=.3+.6*l+.5*l2*l3*2.; em=c3*.05*(1.-uNight); }
  else if(kd==16){ c3*=.6+.6*vK.w; }
  else if(kd==21){ em=diffuseColor.rgb*(.25+2.*uNight); }
  else if(kd==22){ em=sky*(.12+.4*pow(1.-abs(dot(vd,wn)),3.)); c3*=.5; }
  else if(kd==23){ float a=texture2D(uN,vec2((vW.x+vW.z)*1.1,vW.y*.16)).r, b=texture2D(uN,vec2((vW.x-vW.z)*2.6,vW.y*.5)).r; c3*=.45+.7*a+.35*(b-.4); }
  else if(kd==24){ float nC=texture2D(uN,vW.xz*.7).r, nD=texture2D(uN,vW.xz*2.3).r, t=abs(abs(vK.w-.5)-.17); c3*=.62+.3*nB+.3*nC; c3*=1.-.2*(1.-smoothstep(.0,.075,t))*step(.001,vK.w); c3*=.9+.22*nD; c3=mix(c3,vec3(.24,.27,.10),smoothstep(.55,.85,nA*.5+nC*.5)*.35); }
  else if(kd==25){ vec2 q=abs(fract(vW.xz/4.)-.5); float j=smoothstep(.492-fw*.2,.499,max(q.x,q.y)), nC=texture2D(uN,vW.xz*.9).r; c3*=(.74+.26*nB+.14*nC)*(1.-.45*j*clamp(1.2-fw*3.,0.,1.)); c3*=1.-.28*smoothstep(.62,.78,texture2D(uN,vW.xz*.045+.4).r); }
  else if(kd==26){ float a=texture2D(uN,vec2(wq.x*.5,vW.y*4.5)).r, b=texture2D(uN,vec2(vW.z*5.,vW.y*1.3+vW.x)).r; c3*=.5+.55*a+.4*b; }
  else if(kd==27){ float f=pow(1.-abs(dot(vd,wn)),2.); em=sky*(.12+.5*f); c3*=.62+.3*texture2D(uN,wq*.13).r; }
  if(vW.y<.35&&wn.y>.7&&abs(vW.x)<158.&&abs(vW.z)<158.&&kd!=20) c3*=1.-.5*mk.g;
  diffuseColor.rgb=c3;`;
const HEAD = 'varying vec4 vK; varying vec3 vW; varying vec3 vWN;\n';
export function worldMaterial() {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 aK; uniform float uT;\n' + HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vK=aK; if(aK.x>14.5&&aK.x<16.5){ float h=aK.x<15.5?aK.w*.1:aK.w*1.2; transformed.xz+=vec2(sin(uT*1.5+position.x*.35+position.z*.2),cos(uT*1.1+position.z*.3))*.07*h; }`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; vWN=mat3(modelMatrix)*objectNormal;`);
    s.fragmentShader = 'uniform sampler2D uN,uMask; uniform float uT,uNight; uniform vec3 uZen,uHor,uSun,uSunC;\n' + HEAD + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + PAT).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=em;');
  };
  m.customProgramCacheKey = () => 'campus'; return m;
}
// grass blades: one small patch repeated round the walker by the graphics chip itself
export function grassMesh(count) {
  const r = rng(3), g = new T.InstancedBufferGeometry(), p = [], h = []; for (let b = 0; b < 7; b++) { const a = b * 2.4, q = .1 + b * .09, x = Math.cos(a) * q, z = Math.sin(a) * q, dx = Math.cos(a + 1.2) * .06, dz = Math.sin(a + 1.2) * .06; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.5, .7 + (b % 3) * .15, z * 1.5); h.push(0, 0, 1); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aH', new T.Float32BufferAttribute(h, 1));
  g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, r)), 4)); g.instanceCount = count;
  const m = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 iP; attribute float aH; uniform vec3 uMe; uniform float uR,uT; uniform sampler2D uMask,uN; varying vec3 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 bs=iP.xy*uR*2., q=mod(bs-uMe.xz,uR*2.)-uR+uMe.xz; float d=distance(q,uMe.xz)/uR; float ok=step(.93,texture2D(uMask,q/320.+.5).r)*step(max(abs(q.x),abs(q.y)),149.); float nn=texture2D(uN,q*.05).r;
      float sc=(.1+.2*iP.z*iP.z)*(.55+nn)*ok*(1.-smoothstep(.7,1.,d)); float ca=cos(iP.w*6.28),sa=sin(iP.w*6.28); vec3 transformed=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca)*sc; transformed.x+=sin(uT*1.8+q.x*.4+q.y*.3)*.22*sc*aH; transformed+=vec3(q.x,.02,q.y);
      vG=mix(vec3(.13,.21,.05),mix(vec3(.30,.40,.13),vec3(.50,.45,.19),smoothstep(.5,.9,texture2D(uN,q*.013).r)),aH)*(.8+.4*iP.z);`);
    s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  };
  m.customProgramCacheKey = () => 'grass'; const o = new T.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; return o;
}
export function skyMesh() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uZen,uHor,uSun,uSunC; uniform sampler2D uN; uniform float uT,uNight; void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.7,y),.7)); float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,900.)*2.+pow(s,24.)*.16);
      if(d.y>.02){ vec2 q=d.xz/(d.y+.18); float n=texture2D(uN,q*.09+uT*.0009).r*.65+texture2D(uN,q*.31-uT*.0012).r*.35; float k=smoothstep(.52,.78,n)*smoothstep(.02,.22,d.y); c=mix(c,mix(uHor*1.05+uSunC*.12,uZen*.6,uNight*.75),k*.72); vec2 g=floor(d.xz/(d.y+.6)*430.); float r=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5); c+=vec3(.9)*step(.998,r)*uNight*(1.-k)*y; }
      gl_FragColor=linearToOutputTexel(vec4(c,1.)); }` });
  const o = new T.Mesh(new T.SphereGeometry(10, 24, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

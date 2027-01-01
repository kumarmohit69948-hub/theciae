// Realistic parts: paint, chrome, steel, rubber, wood and glass, and smooth shapes to make machines from.
// Used by the 3D campus (vehicles, farm machinery) and the hands-on laboratory benches. A finished model is one mesh, plus one for its glass.
import * as T from './vendor/three/0.185.1/three.module.min.js';
export { T };
const PI = Math.PI;
// [colour, roughness, metalness, kind]  kind: 1 wood grain, 2 lamp, 3 used paint (dust low down), 4 brushed metal, 5 grain heap, 6 cast iron
export const M = {
  paint: (c, r = .32) => [c, r, .12, 3], gloss: c => [c, .16, .1, 0], matt: c => [c, .85, 0, 0], plastic: c => [c, .48, 0, 0], metal: (c, r = .38) => [c, r, .85, 0], lamp: c => [c, .15, 0, 2],
  chrome: ['#E8ECEE', .1, 1, 0], steel: ['#B4BCBF', .34, .9, 4], dark: ['#3A4043', .5, .7, 6], iron: ['#54585A', .62, .65, 6], rubber: ['#17191A', .92, 0, 0], tread: ['#232322', .94, 0, 0], black: ['#141617', .5, .1, 0], brass: ['#C9A24B', .28, .95, 0], alu: ['#CFD4D6', .3, .92, 4],
  wood: ['#A87443', .62, 0, 1], teak: ['#7C4E2B', .5, 0, 1], grain: ['#D3A347', .9, 0, 5], leather: ['#1E1B19', .55, 0, 0], tyre: ['#1E1F1F', .9, 0, 7], shine: ['#C3C6C4', .22, 1, 8], clear: ['#C4CCBC', .22, 0, 0], tan: ['#8C5A36', .62, 0, 0], white: ['#F3F3EE', .4, 0, 0],
};
const V = (x, y, z) => new T.Vector3(x, y, z);
// smooth where faces meet gently, sharp at real edges
function crease(g, deg = 38) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, F = [], at = new Map(), a = V(), b = V(), c = V(), lim = Math.cos(deg * PI / 180), out = new Float32Array(n * 3), key = i => Math.round(p.getX(i) * 4000) + ',' + Math.round(p.getY(i) * 4000) + ',' + Math.round(p.getZ(i) * 4000);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.sub(a).cross(c.sub(a)).clone(); F.push([f, f.clone().normalize()]); for (let j = 0; j < 3; j++) { const k = key(i + j); (at.get(k) || at.set(k, []).get(k)).push(i / 3); } }
  for (let i = 0; i < n; i++) { const me = F[i / 3 | 0][1]; a.set(0, 0, 0); for (const f of at.get(key(i))) if (F[f][1].dot(me) >= lim) a.add(F[f][0]); a.normalize(); out.set([a.x, a.y, a.z], i * 3); }
  g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
}
// ---- shapes ---- (side view shapes are given as [forward z, up y] and given a width along x)
export const detail = { k: 1 };   // 1 close up, about .4 far away or on a phone
const seg = (n, least = 5) => Math.max(least, Math.round(n * detail.k)), fine = () => detail.k > .6;
export const G = {
  box(w, h, d, b = Math.min(w, h, d) * .12) { if (b < .003 || !fine()) return new T.BoxGeometry(w, h, d); const x = w / 2 - b, y = h / 2 - b, s = new T.Shape([new T.Vector2(-x, -y), new T.Vector2(x, -y), new T.Vector2(x, y), new T.Vector2(-x, y)]), g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, steps: 1, curveSegments: 2 }); g.translate(0, 0, b - d / 2); return crease(g, 50); },
  cyl: (r0, r1, h, n = 20) => new T.CylinderGeometry(r1, r0, h, seg(n)), ball: (r, n = 18) => new T.SphereGeometry(r, seg(n, 7), seg(n * .7, 5)), ring: (r, t, n = 28, arc = 2 * PI) => new T.TorusGeometry(r, t, seg(8, 4), seg(n, 9), arc),
  lathe: (p, n = 28) => crease(new T.LatheGeometry(p.map(q => new T.Vector2(Math.max(q[0], 1e-4), q[1])), seg(n, 12)), 40),
  tube: (p, r, n = 8, k = 6) => new T.TubeGeometry(p.length === 2 ? new T.LineCurve3(V(...p[0]), V(...p[1])) : new T.CatmullRomCurve3(p.map(q => V(...q)), false, 'catmullrom', .4), p.length === 2 ? 1 : (p.length - 1) * seg(k, 2), r, seg(n, 4)),
  side(s, w, b = .02, cs = 10) { if (!fine()) b = 0; if (Array.isArray(s)) s = new T.Shape(s.map(q => new T.Vector2(...q))); const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, steps: 1, curveSegments: seg(cs, 4) }); g.translate(0, 0, b - w / 2); g.rotateY(-PI / 2); return crease(g, 40); },
  arc(r0, r1, a0, a1, w, b = 0) { const s = new T.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); return G.side(s, w, b, 14); },   // angles from forward, up
  grid(f, u, v) { const g = new T.PlaneGeometry(1, 1, u, v), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + .5, p.getY(i) + .5)); g.computeVertexNormals(); return g; },
};
export class Model {
  constructor() { this.a = { p: [], n: [], c: [], s: [], b: [] }; this.g = { p: [], n: [] }; this.bone = 0; this.m = new T.Matrix4(); this.st = []; }
  push(p = [0, 0, 0], r = [0, 0, 0], k = 1) { this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(k) ? V(...k) : V(k, k, k))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  // p position, r rotation, k scale, fn(v) bends each point first, two = draw both sides
  add(geo, mat, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (o.fn) { const q = g.attributes.position, v = V(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); o.fn(v); q.setXYZ(i, v.x, v.y, v.z); } g = crease(g, o.deg || 40); }
    const k = o.k ?? 1, m = this.m.clone().multiply(new T.Matrix4().compose(V(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), Array.isArray(k) ? V(...k) : V(k, k, k))); g.applyMatrix4(m);
    const flip = m.determinant() < 0, P = g.attributes.position, N = g.attributes.normal, glass = mat === 'glass', A = glass ? this.g : this.a, col = glass ? null : new T.Color(mat[0]);
    for (const back of o.two ? [0, 1] : [0]) for (let i = 0; i < P.count; i += 3) for (const j of flip !== !!back ? [0, 2, 1] : [0, 1, 2]) { const q = i + j, e = back ? -1 : 1; A.p.push(P.getX(q), P.getY(q), P.getZ(q)); A.n.push(N.getX(q) * e, N.getY(q) * e, N.getZ(q) * e); if (!glass) { A.c.push(col.r, col.g, col.b); A.s.push(mat[1], mat[2], mat[3] || 0); A.b.push(this.bone); } }
    return this;
  }
  box(w, h, d, x, y, z, mat, r, b) { return this.add(G.box(w, h, d, b), mat, { p: [x, y, z], r }); }
  rod(a, b, r, mat, r1 = r, n = 10) { const u = V(...a), w = V(...b), d = w.clone().sub(u), g = new T.CylinderGeometry(r1, r, d.length(), seg(n, 4)); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return this.add(g, mat, { p: u.add(w).multiplyScalar(.5).toArray() }); }
  bar(a, b, w, h, mat) { const u = V(...a), q = V(...b), d = q.clone().sub(u), g = G.box(w, h, d.length(), Math.min(w, h) * .15); g.applyMatrix4(new T.Matrix4().lookAt(q, u, V(0, 1, 0))); return this.add(g, mat, { p: u.add(q).multiplyScalar(.5).toArray() }); }
  tube(p, r, mat, n = 8, k = 6) { return this.add(G.tube(p, r, n, k), mat); }
  pane(a, b, c, d) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return this.add(g, 'glass', { two: true }); }
  geometry(skin) { const { p, n, c, s, b } = this.a, g = new T.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['aS', s, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(v, q)); if (skin) { const i = new Uint16Array(b.length * 4), w = new Float32Array(b.length * 4); b.forEach((x, j) => { i[j * 4] = x; w[j * 4] = 1; }); g.setAttribute('skinIndex', new T.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); } g.computeBoundingSphere(); return g; }
  glass() { if (!this.g.p.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.g.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.g.n, 3)); g.computeBoundingSphere(); return g; }
  // plain, unmoving model
  mesh(mat = realMaterial(), gl = glassMaterial()) { const o = new T.Mesh(this.geometry(), mat); o.castShadow = o.receiveShadow = true; const q = this.glass(); if (q) o.add(new T.Mesh(q, gl)); return o; }
}
// ---- the two materials ----
let real, glass; export const night = { value: 0 };
export function realMaterial() {
  if (real) return real; real = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  real.onBeforeCompile = s => {
    s.uniforms.uNt = night; s.vertexShader = 'attribute vec3 aS; varying vec3 vS,vO; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=aS; vO=position; vUp=normal.y;');
    s.fragmentShader = `varying vec3 vS,vO; varying float vUp; uniform float uNt; float rh(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); } float rn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int sk=int(vS.z+.5); float rx=0., mx=1.; if(sk==1){ float g=rn(vO*vec3(9.,9.,2.2)*3.)+.5*rn(vO*vec3(60.,60.,6.)); float r=.5+.5*sin(g*9.+vO.x*24.); diffuseColor.rgb*=.66+.3*r+.16*rn(vO*vec3(150.,150.,12.)); }
        else if(sk==3){ float d=(1.-smoothstep(.1,1.15,vO.y))*.62*rn(vO*5.)+.13*rn(vO*1.7)+.5*max(0.,vUp)*(.35+.65*rn(vO*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.25,.16),clamp(d,0.,.6)); rx=d*.9; float cv=length(fwidth(vNormal))/max(length(fwidth(vO)),1e-5),ch=smoothstep(95.,210.,cv)*smoothstep(.45,.62,rn(vO*34.))*(1.-smoothstep(.012,.03,length(fwidth(vO)))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.13,.11),ch*.85); mx=1.; rx+=ch*.35; }
        else if(sk==4){ rx=.12*rn(vO*vec3(8.,220.,8.)); diffuseColor.rgb*=.92+.12*rn(vO*vec3(6.,160.,6.)); }
        else if(sk==5){ float a=rn(vO*170.); diffuseColor.rgb*=.5+.75*a; }
        else if(sk==6){ float a=rn(vO*26.); diffuseColor.rgb=mix(diffuseColor.rgb*(.75+.45*a),vec3(.23,.11,.05),smoothstep(.62,.9,rn(vO*7.))*.4); rx=.15*a; }
        else if(sk==7){ float a=rn(vO*13.),b=rn(vO*55.); diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.5*b),vec3(.27,.205,.135),clamp(.12+.55*a*a+.25*b-.1,0.,.62)); }
        else if(sk==8){ float a=rn(vO*vec3(16.,240.,16.)),b=rn(vO*vec3(11.,30.,11.)),e=smoothstep(.56,.8,b*.75+.25*rn(vO*90.)); diffuseColor.rgb*=.8+.24*a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.145,.10),e*.8); rx=.08+.14*a+.5*e; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vS.x+rx,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y*(1.-rx*.8);')
      .replace('#include <normal_fragment_maps>', `if(sk==3||sk==6||sk==8){ float k=sk==3?.035:sk==8?.012:.16,f=sk==6?90.:sk==8?30.:7.; vec3 o=vec3(rn(vO*f),rn(vO*f+19.),rn(vO*f+41.))-.5; normal=normalize(normal+o*k*2.*(1.-smoothstep(.004,.02,length(fwidth(vO))*f*.06))); }`)
      .replace('#include <emissivemap_fragment>', 'if(int(vS.z+.5)==2) totalEmissiveRadiance+=diffuseColor.rgb*(.12+2.4*uNt);');
  }; return real;
}
export const glassMaterial = () => glass ||= new T.MeshStandardMaterial({ color: 0x1c2a2c, roughness: .05, metalness: .25, transparent: true, opacity: .42, depthWrite: false, envMapIntensity: 1.6 });
// what shiny things reflect: an open sky with ground, or a room with lit windows
export function environment(gl, kind = 'sky') {
  const s = new T.Scene(), put = (g, c, k, p, side = T.BackSide) => { const o = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side })); o.position.set(...p); s.add(o); return o; };
  if (kind === 'sky') { const g = new T.SphereGeometry(50, 32, 24), q = g.attributes.position, c = [], a = new T.Color('#5C93C9'), h = new T.Color('#DDE6E6'), e = new T.Color('#6F7050'), t = new T.Color(); for (let i = 0; i < q.count; i++) { const y = q.getY(i) / 50; y > 0 ? t.copy(h).lerp(a, Math.min(1, y * 1.5)) : t.copy(h).lerp(e, Math.min(1, -y * 9)); c.push(t.r, t.g, t.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }))); put(new T.SphereGeometry(4, 12, 10), '#FFF0D0', 14, [22, 26, 24], T.FrontSide); for (let i = 0; i < 9; i++) { const w = i * .7; put(new T.BoxGeometry(9, 5 + i % 3 * 2, 1), i % 2 ? '#B9A88A' : '#4F6B3C', .8, [Math.sin(w) * 44, 1, Math.cos(w) * 44], T.DoubleSide); } }
  else { put(new T.BoxGeometry(12, 6, 10), '#D8D6CC', .55, [0, 1, 0]); put(new T.BoxGeometry(11.8, .1, 9.8), '#7A6A52', .5, [0, -1.9, 0], T.FrontSide); for (const x of [-3.4, 0, 3.4]) put(new T.BoxGeometry(2.4, 2.4, .1), '#EAF3FF', 5, [x, 1.4, 4.9], T.FrontSide); for (const x of [-3, 3]) put(new T.BoxGeometry(3, .1, .7), '#FFF8EA', 8, [x, 3.9, 0], T.FrontSide); put(new T.BoxGeometry(.1, 3, 3), '#55605A', .6, [-5.9, 0, 0], T.FrontSide); }
  const p = new T.PMREMGenerator(gl), r = p.fromScene(s, .03); p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return r.texture;
}

// ---- wheels ---- drawn round the origin, axle along x
export const wheel = {
  tyre(m, r, w, rim, block = 0) { const k = w / 2; m.add(G.lathe([[rim, -k * .82], [rim + (r - rim) * .5, -k * 1.02], [r * .965, -k * .9], [r, -k * .62], [r, k * .62], [r * .965, k * .9], [rim + (r - rim) * .5, k * 1.02], [rim, k * .82]], 36), M.tread, { r: [0, 0, PI / 2] }); if (block && fine()) for (let i = 0; i < block; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / block * 2 * PI; m.push([0, 0, 0], [a, 0, 0]).box(w * .5, r * .035, r * .1, s * w * .26, r * 1.004, 0, M.tread, [0, s * .35, 0], .004).pop(); } },
  car(m, r, w, col = '#A9AFB3') { const rim = r * .64; wheel.tyre(m, r, w, rim, 26); m.add(G.lathe([[rim, -w * .42], [rim * .93, -w * .36], [rim * .9, w * .3], [rim, w * .43], [rim * .97, w * .43], [rim * .86, w * .3], [rim * .86, -w * .36]], 32), M.metal(col, .28), { r: [0, 0, PI / 2] }); for (const s of [-1, 1]) { m.add(G.cyl(rim * .88, rim * .88, .01, 28), M.dark, { p: [s * w * .1, 0, 0], r: [0, 0, PI / 2] }); for (let i = 0; i < 5; i++) { m.push([0, 0, 0], [i * 2 * PI / 5, 0, 0]); for (const q of [-1, 1]) m.bar([s * w * .38, rim * .16, q * .012], [s * w * .33, rim * .93, q * rim * .17], .03, rim * .13, M.metal(col, .28)); m.pop(); } m.add(G.cyl(rim * .24, rim * .2, .03, 18), M.metal(col, .25), { p: [s * w * .4, 0, 0], r: [0, 0, -s * PI / 2] }); } },
  tractor(m, r, w, col = '#E3B83A') { const rim = r * .6, n = r > .6 ? 17 : 13; wheel.tyre(m, r * .955, w, rim); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / n * 2 * PI; m.push([0, 0, 0], [a, 0, 0]).box(w * .58, r * .075, r * .07, s * w * .25, r * .965, 0, M.tread, [0, s * .62, 0], .006).pop(); } m.add(G.lathe([[rim, -w * .42], [rim * .92, -w * .38], [rim * .9, w * .36], [rim, w * .42]], 30), M.paint(col), { r: [0, 0, PI / 2], two: true }); m.add(G.lathe([[.02, .05], [rim * .3, .05], [rim * .42, 0], [rim * .72, -.02], [rim * .93, .03]], 30), M.paint(col), { r: [0, 0, PI / 2], two: true }); for (const s of [-1, 1]) { m.add(G.cyl(rim * .24, rim * .2, w * .3, 18), M.paint(col), { p: [s * w * .1, 0, 0], r: [0, 0, -s * PI / 2] }); if (fine()) for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.add(G.cyl(.018, .018, .05, 6), M.steel, { p: [s * .05, Math.sin(a) * rim * .33, Math.cos(a) * rim * .33], r: [0, 0, PI / 2] }); } } },
  thin(m, r) { m.add(new T.TorusGeometry(r - .02, .019, seg(8, 4), seg(40, 16)), M.tread, { r: [0, PI / 2, 0] }); m.add(new T.TorusGeometry(r - .045, .011, seg(6, 4), seg(40, 16)), M.chrome, { r: [0, PI / 2, 0], k: [1, 1, 1.5] }); m.add(G.cyl(.022, .022, .09, 12), M.steel, { r: [0, 0, PI / 2] }); const n = fine() ? 28 : 14; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = a + (i % 4 < 2 ? 1 : -1), s = i % 2 ? 1 : -1; m.rod([s * .035, Math.sin(b) * .02, Math.cos(b) * .02], [0, Math.sin(a) * (r - .05), Math.cos(a) * (r - .05)], .0014, M.steel, .0014, 4); } },
  spoke(m, r, w) { const rim = r * .82; m.add(new T.TorusGeometry(r - w * .5, w * .5, seg(10), seg(40)), M.tread, { r: [0, PI / 2, 0] }); for (let i = 0; i < (fine() ? 40 : 0); i++) m.push([0, 0, 0], [i * PI / 20, 0, 0]).box(w * .7, .008, .02, 0, r, 0, M.tread, [0, i % 2 ? .4 : -.4, 0], 0).pop(); m.add(G.lathe([[rim * .985, -w * .42], [rim * .95, -w * .2], [rim * .95, w * .2], [rim * .985, w * .42], [rim * 1.02, w * .42], [rim * 1.02, -w * .42], [rim * .985, -w * .42]], 40), M.chrome, { r: [0, 0, PI / 2] }); m.add(G.cyl(.075, .075, .1, 20), M.alu, { r: [0, 0, PI / 2] }); m.add(G.cyl(.03, .03, .2, 10), M.steel, { r: [0, 0, PI / 2] }); const ns = fine() ? 32 : 16; for (let i = 0; i < ns; i++) { const a = i / ns * 2 * PI, b = a + (i % 4 < 2 ? .5 : -.5), s = i % 2 ? 1 : -1; m.rod([s * .045, Math.sin(b) * .07, Math.cos(b) * .07], [0, Math.sin(a) * rim * .96, Math.cos(a) * rim * .96], .0022, M.steel, .0022, 4); } },
};

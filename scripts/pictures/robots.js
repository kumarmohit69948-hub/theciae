// The pictures of the robotics laboratory, taken from its three benches. PROJECT.md says how to use it.
//   P = await import('./scripts/pictures/robots.js'); await P.take('robotics')
import { T } from '../../real3d.js';
import { open } from '../../handson-3d.js';
import { ROBOTS, spotNow } from '../../robot-labs.js';
const PI = Math.PI, V = (...a) => new T.Vector3(...a), dice = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
const light = new Float32Array(256).map((_, i) => (i / 255) ** 2.2), turnTo = (x, y, A, B) => { const r = Math.hypot(x, y), d = 180 / PI; return [(Math.atan2(y, x) + Math.acos((r * r + A * A - B * B) / (2 * A * r))) * d, -Math.acos((r * r - A * A - B * B) / (2 * A * B)) * d]; };

// o: id, state(s, lab, dice), cam(s) [from, to, lens degrees], focus (m), blur (m, width of the lens opening), w h size, k sharpness, n exposures, sky (share of the light that comes from the whole sky and leaves soft shade), set(view, s)
export async function shoot(name, o) {
  const l = ROBOTS.find(r => r.id === o.id), s = { v: 1, n: 0, own: {}, ok: {}, miss: {}, helped: {}, snap: {}, slips: {}, watch: { on: false, t: 0 }, done: null }, r = dice(o.seed || 7), w = o.w || 1280, h = o.h || 720, k = o.k || 2, n = o.n || 80; l.init(r, s); o.state(s, l, r);
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;width:900px;visibility:hidden'; document.body.append(host); const stage = open(l.id, l, await l.bench()); host.append(stage.el); await document.fonts.ready; await new Promise(q => setTimeout(q, 400)); stage.draw(s); stage.draw(s);
  const { gl, scene, cam, sun, paint } = stage.view, W = w * k, H = h * k, sum = new Float32Array(W * H * 3), px = new Uint8Array(W * H * 4), share = o.sky ?? .8, old = []; gl.setPixelRatio(1); gl.setSize(W, H, false);
  scene.traverse(q => { if (q.isHemisphereLight) { old.push(q.intensity); q.intensity *= 1 - share; } }); scene.environmentIntensity *= 1 - share * .45; const sky = new T.DirectionalLight('#EAF1F8', old[0] * share * (o.fill || 3)); sky.castShadow = true; sky.shadow.mapSize.set(2048, 2048); Object.assign(sky.shadow.camera, { left: sun.shadow.camera.left, right: sun.shadow.camera.right, top: sun.shadow.camera.top, bottom: sun.shadow.camera.bottom, near: .1, far: 60 }); sky.shadow.normalBias = sun.shadow.normalBias; sky.shadow.bias = -.0004; sky.target = sun.target; scene.add(sky);
  o.set?.(stage.view, s); const eye = o.cam(s), from = V(...eye[0]), to = V(...eye[1]), fwd = to.clone().sub(from).normalize(), focus = from.clone().addScaledVector(fwd, o.focus || from.distanceTo(to)), X = V().crossVectors(fwd, V(0, 1, 0)).normalize(), Y = V().crossVectors(X, fwd), P = sun.position.clone(), ray = P.clone().sub(sun.target.position), D = ray.length(), sx = V(0, 1, 0).cross(ray).normalize(), sy = ray.clone().normalize().cross(sx);
  cam.fov = eye[2]; cam.aspect = w / h; cam.up.set(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + .5) / n) * (o.blur || 0) / 2; cam.position.copy(from).addScaledVector(X, Math.cos(a) * q).addScaledVector(Y, Math.sin(a) * q); cam.lookAt(focus); cam.setViewOffset(W, H, (i * .7549) % 1 - .5, (i * .5698) % 1 - .5, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const b = a * 1.618, e = Math.sqrt((i * .618034) % 1) * (o.soft || .02) * D; sun.position.copy(P).addScaledVector(sx, Math.cos(b) * e).addScaledVector(sy, Math.sin(b) * e); sun.updateMatrixWorld();
    const y = .12 + .88 * ((i + .5) / n), c = Math.sqrt(1 - y * y), t = i * 2.39996 + .7; sky.position.copy(sun.target.position).add(V(Math.cos(t) * c, y, Math.sin(t) * c).multiplyScalar(20)); sky.updateMatrixWorld();
    paint(); const g = gl.getContext(); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px); for (let p = 0, j = 0; p < px.length; p += 4) { sum[j++] += light[px[p]]; sum[j++] += light[px[p + 1]]; sum[j++] += light[px[p + 2]]; } if (i % 8 === 7) await new Promise(q2 => setTimeout(q2));
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), out = g.createImageData(W, H), K = (o.bright || 1) / n; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 3; for (let j = 0; j < 3; j++) { const v = Math.min(1, sum[b + j] * K) ** (1 / 2.2); out.data[a + j] = 255 * (v + (o.contrast || 0) * (v - .5) * v * (1 - v) * 4); } out.data[a + 3] = 255; } g.putImageData(out, 0, 0);
  const b = await new Promise(q => c.toBlob(q, 'image/png')), a = await fetch(`http://127.0.0.1:8699/${name}.png`, { method: 'POST', body: b }); stage.close(); host.remove(); return [name, a.status, `${W}x${H}`, Math.round(b.size / 1024) + ' KB'];
}

const until = (s, l, done) => { for (let i = 0; i < 9000 && !done(); i++) l.tick(s, 1 / 60); };
const atFruit = (s, back = 0) => { s.homed = true; const [x, y] = s.t.f[0], a = turnTo(x - back, y, s.t.L1, s.t.L2); [s.a1, s.a2] = a; [s.c1, s.c2] = a; s.b1 = s.b2 = 0; s.goal = 1; };
const tuned = (s, l, r, t) => { s.ok = { k: 1, B: 1 }; s.own = { B: 1.85 }; s.pos = s.x = 10; l.act.run(s, '', r); until(s, l, () => !s.play); s.B = 1.85; l.act.run(s, '', r); s.play.t = t; };
const spraying = (s, l) => { s.th = .265; s.del = s.t.d / s.t.v - s.t.lag / 1000; l.act.spray(s); until(s, l, () => s.mv?.kind === 'spray' && s.u > 105 && spotNow(s).open.filter(Boolean).length > 1); until(s, l, () => 1); for (let i = 0; i < 3; i++) l.tick(s, 1 / 60); };
const SHOTS = {
  robotics: () => shoot('robotics', { id: 'rowbot', state: (s, l, r) => tuned(s, l, r, 9), cam: () => [[1.55, .62, -6.35], [-.12, .42, -4.55], 34], blur: .02, soft: .012 }),
  arm: () => shoot('robot-arm', { id: 'arm', w: 800, h: 500, state: s => atFruit(s, 62), cam: () => [[.02, 1.58, .78], [.36, 1.37, .03], 30], blur: .012 }),
  row: () => shoot('robot-row', { id: 'rowbot', w: 800, h: 500, state: (s, l, r) => tuned(s, l, r, 11), cam: () => [[-1.75, 1.42, -8.2], [.12, .3, -5.55], 31], blur: .012, soft: .012 }),
  spot: () => shoot('robot-spot', { id: 'spot', w: 800, h: 500, state: spraying, cam: s => { const x = spotNow(s).un / 100 - 1; return [[x - .78, 1.44, .44], [x + .03, 1.155, -.13], 32]; }, blur: .008 }),
};
export const names = Object.keys(SHOTS), take = name => SHOTS[name]();

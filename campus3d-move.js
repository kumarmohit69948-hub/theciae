// Movement without any graphics: bumping into things, walking, driving, and finding the way. Runs in node too, so it can be tested.
import { PLACES, STREETS, doorOf } from './campus-data.js';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (a, b, tau, dt) => b + (a - b) * Math.exp(-dt / tau), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dampA = (a, b, tau, dt) => a + wrap(b - a) * (1 - Math.exp(-dt / tau));
const CELL = 10;
export function makeGround(solid, pads) {
  const grid = new Map(), add = (map, o, x0, z0, x1, z1) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 1000 + j; (map.get(k) || map.set(k, []).get(k)).push(o); } }, pg = new Map();
  for (const s of solid) s.x0 != null ? add(grid, s, s.x0 - 1.5, s.z0 - 1.5, s.x1 + 1.5, s.z1 + 1.5) : add(grid, s, s.x - (s.rx || s.r) - 1.5, s.z - (s.rz || s.r) - 1.5, s.x + (s.rx || s.r) + 1.5, s.z + (s.rz || s.r) + 1.5);
  for (const p of pads) p.r ? add(pg, p, p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r) : add(pg, p, p.x0, p.z0, p.x1, p.z1);
  const at = (m, x, z) => m.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [];
  // push a circle out of whatever it overlaps; returns the push direction of each contact
  function push(p, r, extra = []) {
    const hits = []; for (let k = 0; k < 3; k++) { let any = false; for (const s of [...at(grid, p.x, p.z), ...extra]) { let nx, nz, d;
      if (s.x0 != null) { const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, l = Math.hypot(dx, dz); if (l >= r) continue; if (l > 1e-5) { nx = dx / l; nz = dz / l; d = r - l; } else { const a = [p.x - s.x0, s.x1 - p.x, p.z - s.z0, s.z1 - p.z], i = a.indexOf(Math.min(...a)); nx = [-1, 1, 0, 0][i]; nz = [0, 0, -1, 1][i]; d = r + a[i]; } }
      else if (s.rx) { const dx = p.x - s.x, dz = p.z - s.z, a = s.rx + r, b = s.rz + r, q = Math.hypot(dx / a, dz / b); if (q >= 1) continue; nx = dx / (a * a); nz = dz / (b * b); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; d = (1 - q) * Math.min(a, b) + .001; }
      else { const dx = p.x - s.x, dz = p.z - s.z, l = Math.hypot(dx, dz), m = r + s.r; if (l >= m) continue; nx = l > 1e-5 ? dx / l : 1; nz = l > 1e-5 ? dz / l : 0; d = m - l; }
      p.x += nx * (d + .001); p.z += nz * (d + .001); hits.push([nx, nz]); any = true; } if (!any) break; } return hits;
  }
  const height = (x, z) => { let y = 0; for (const p of at(pg, x, z)) { if (p.r) { const d = Math.hypot(x - p.x, z - p.z); if (d <= p.r && d >= (p.r0 || 0)) y = Math.max(y, p.y); } else if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) y = Math.max(y, p.y + (p.y1 - p.y) * (z - p.z0) / (p.z1 - p.z0)); } return y; };
  // how far a ray gets before a wall (for the camera): 0..1
  function ray(ax, ay, az, bx, by, bz) { let best = 1; const seen = new Set(), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4) + 1; for (let i = 0; i <= n; i++) for (const s of at(grid, ax + (bx - ax) * i / n, az + (bz - az) * i / n)) { if (s.x0 == null || s.h < 2.5 || seen.has(s)) continue; seen.add(s); let lo = 0, hi = 1; for (const [a, b, m, M] of [[ax, bx, s.x0 - .25, s.x1 + .25], [ay, by, -1, s.h + .25], [az, bz, s.z0 - .25, s.z1 + .25]]) { const d = b - a; if (Math.abs(d) < 1e-6) { if (a < m || a > M) { lo = 2; break; } continue; } let t = (m - a) / d, u = (M - a) / d; if (t > u) [t, u] = [u, t]; lo = Math.max(lo, t); hi = Math.min(hi, u); } if (lo <= hi && lo < best && lo > 0) best = lo; } return best; }
  return { push, height, ray };
}

export const WALK = 2, RUN = 5;
// wish = where the stick points in the world, length 0..1
export function walkStep(p, wish, run, dt, ground, extra) {
  const len = Math.min(1, Math.hypot(wish[0], wish[1])), top = run ? RUN : WALK, tx = wish[0] * top, tz = wish[1] * top, dx = tx - p.vx, dz = tz - p.vz, l = Math.hypot(dx, dz), a = (len < .05 ? 14 : p.vx * tx + p.vz * tz < 0 ? 18 : 10) * dt; if (l > a) { p.vx += dx / l * a; p.vz += dz / l * a; } else { p.vx = tx; p.vz = tz; }
  const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; for (const [nx, nz] of ground.push(p, .35, extra)) { const d = Math.min(0, p.vx * nx + p.vz * nz); p.vx -= d * nx; p.vz -= d * nz; }
  const v = Math.hypot(p.vx, p.vz); if (v > .15) { const w = wrap(Math.atan2(p.vx, p.vz) - p.yaw), m = (run ? 8 : 10) * dt; p.yaw += clamp(w, -m, m); } p.moved = Math.hypot(p.x - ox, p.z - oz); p.v = v; p.y = damp(p.y, ground.height(p.x, p.z), .06, dt);
}
// c = { gas -1..1, steer -1..1 (left is positive), hand }
export function driveStep(v, S, c, dt, ground, extra) {
  let a = 0; if (c.hand) a = -Math.sign(v.v) * S.brake; else if (c.gas > .02) a = v.v < -.1 ? S.brake : c.gas * S.acc * (1 - (v.v / S.vmax) ** 2); else if (c.gas < -.02) a = v.v > .3 ? c.gas * S.brake : c.gas * S.acc * .8 * (1 - Math.min(1, Math.abs(v.v) / S.rev)); else a = -Math.sign(v.v) * .8;
  const was = v.v; v.v += a * dt; if ((c.hand || Math.abs(c.gas) < .02) && was * v.v <= 0) v.v = 0; v.acc = damp(v.acc || 0, (v.v - was) / dt, .12, dt);
  const lim = Math.min(S.steer, Math.atan(S.L * S.lat / Math.max(v.v * v.v, .01))), want = c.steer * lim, m = S.rate * (Math.abs(want) < Math.abs(v.st) ? 1.5 : 1) * dt; v.st += clamp(want - v.st, -m, m);
  const w = v.v * Math.tan(v.st) / S.L; v.yaw = wrap(v.yaw + w * dt); v.latA = v.v * w; v.x += Math.sin(v.yaw) * v.v * dt; v.z += Math.cos(v.yaw) * v.v * dt; v.spin += v.v * dt; v.hit = 0;
  for (const d of S.circles) { const q = { x: v.x + Math.sin(v.yaw) * d, z: v.z + Math.cos(v.yaw) * d }, x = q.x, z = q.z, hits = ground.push(q, S.rad, extra); if (!hits.length) continue; v.x += q.x - x; v.z += q.z - z; const [nx, nz] = hits[0], f = Math.sign(v.v) || 1, head = Math.max(0, -(Math.sin(v.yaw) * nx + Math.cos(v.yaw) * nz) * f); v.hit = Math.max(v.hit, head * Math.abs(v.v)); v.v *= 1 - 1.12 * head * head; const t = [-nz, nx], s = Math.sign(t[0] * Math.sin(v.yaw) * f + t[1] * Math.cos(v.yaw) * f) || 1; v.yaw += clamp(wrap(Math.atan2(t[0] * s * f, t[1] * s * f) - v.yaw), -1, 1) * 1.5 * (1 - head) * dt * Math.min(1, Math.abs(v.v)); }
  const f = ground.height(v.x + Math.sin(v.yaw) * S.L, v.z + Math.cos(v.yaw) * S.L), b = ground.height(v.x, v.z); v.y = damp(v.y, b, .07, dt); v.tilt = damp(v.tilt || 0, Math.atan2(f - b, S.L), .09, dt);
}

// ---- the way there: same streets as the flat map, but round the clock tower ----
const X = x => (x - 600) * .25, Z = y => (y - 590) * .25, C = [0, -5], R = 10.25;
const LINES = STREETS.map(s => s.y != null ? { h: 1, c: Z(s.y), a: X(s.from), b: X(s.to), name: s.name } : { h: 0, c: X(s.x), a: Z(s.from), b: Z(s.to), name: s.name });
const near = (x, z) => { let best; LINES.forEach((l, i) => { const t = clamp(l.h ? x : z, l.a, l.b), p = l.h ? [t, l.c] : [l.c, t], d = Math.hypot(p[0] - x, p[1] - z); if (!best || d < best.d) best = { d, i, t, p }; }); return best; };
export function route(from, id) { // from = [x, z]; gives [[x, z]…]
  const goal = PLACES.find(p => p.id === id), d = doorOf(goal), S = near(...from), E = near(X(d[0]), Z(d[1])), nodes = new Map(), link = {}, key = p => p[0].toFixed(2) + ',' + p[1].toFixed(2);
  LINES.forEach((l, i) => { const ts = new Set([l.a, l.b]); for (const o of LINES) if (o.h !== l.h && o.c >= l.a - .01 && o.c <= l.b + .01 && l.c >= o.a - .01 && l.c <= o.b + .01) ts.add(o.c); for (const q of [S, E]) if (q.i === i) ts.add(q.t); const line = [...ts].sort((a, b) => a - b).map(t => l.h ? [t, l.c] : [l.c, t]); line.forEach((p, j) => { nodes.set(key(p), p); if (j) { const a = key(line[j - 1]), b = key(p); (link[a] ||= []).push(b); (link[b] ||= []).push(a); } }); });
  const s = key(S.p), e = key(E.p), dist = { [s]: 0 }, prev = {}, open = new Set([s]); while (open.size) { const n = [...open].reduce((m, k) => dist[k] < dist[m] ? k : m); open.delete(n); if (n === e) break; for (const m of link[n] || []) { const a = nodes.get(n), b = nodes.get(m), q = dist[n] + Math.hypot(a[0] - b[0], a[1] - b[1]); if (q < (dist[m] ?? 1e9)) { dist[m] = q; prev[m] = n; open.add(m); } } }
  const path = [nodes.get(e)]; for (let k = e; prev[k]; k = prev[k]) path.unshift(nodes.get(prev[k])); return roundTower(path);
}
export function roundTower(path) { // whatever runs through the island is bent round it, keeping left as Indian traffic does
  const fine = []; path.forEach((p, i) => { if (i) { const a = path[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 1)); for (let j = 1; j <= n; j++) fine.push([a[0] + (p[0] - a[0]) * j / n, a[1] + (p[1] - a[1]) * j / n]); } else fine.push(p); });
  const inside = p => Math.hypot(p[0] - C[0], p[1] - C[1]) < R, i = fine.findIndex(inside); if (i < 0) return path; let j = fine.length - 1; while (!inside(fine[j])) j--;
  const ang = p => Math.atan2(p[0] - C[0], p[1] - C[1]), a = ang(fine[Math.max(0, i - 1)]), endsIn = j === fine.length - 1, b = ang(endsIn ? (i ? fine[j] : fine[j]) : fine[Math.min(fine.length - 1, j + 1)]); const target = endsIn ? 0 : b; let sweep = wrap(target - a); if (!endsIn || i) while (sweep > 0) sweep -= 6.28318; if (Math.abs(sweep) < .05) sweep = 0;
  const arc = [], n = Math.max(1, Math.ceil(Math.abs(sweep) / .15)); for (let k = 0; k <= n; k++) { const t = a + sweep * k / n; arc.push([C[0] + Math.sin(t) * R, C[1] + Math.cos(t) * R]); } return [...fine.slice(0, i), ...arc, ...fine.slice(j + 1)].filter((p, k, all) => !k || Math.hypot(p[0] - all[k - 1][0], p[1] - all[k - 1][1]) > .3);
}
export const lengthOf = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);

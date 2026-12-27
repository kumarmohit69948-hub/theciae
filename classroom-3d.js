// A small WebGL2 renderer made for one room: lit boxes and cylinders plus flat textured panels.
// Sunlight through the windows is worked out per pixel, so there are no shadow maps and phones cope.
export const W = 4.6, D = 6, H = 3.4;            // half width, half depth, height (metres)
const WINS = [-2.9, 0.3, 3.5], WW = 1.1, WB = 1.0, WT = 2.75;   // window centres, half width, sill, top
// classmates: x, z, shirt, long hair, skin, hair colour
export const SEATS = [[-2.45, -.95, 0xe8e2d2, 1, 0xa9714a, 0x241c18], [1.55, -.95, 0x2c5f86, 0, 0xc48f66, 0x2b1f18], [2.45, -.95, 0xc65f3c, 1, 0x8d5a3a, 0x1c1614], [-1.55, .9, 0x5b7f3a, 0, 0xa9714a, 0x241c18], [2.45, .9, 0xe5c04a, 0, 0xc48f66, 0x33241a], [-2.45, 2.75, 0x7b5c91, 1, 0x9c6844, 0x241c18], [1.55, 2.75, 0xe8e2d2, 0, 0x8d5a3a, 0x1c1614]];
// where the teacher stands: x, z, way he faces
export const MARKS = { home: [-2.7, -4.95, .4], board: [-1.42, -5.38, .5], front: [0, -4.5, 0], aside: [-3.36, -5.62, .5] };
export const DESKS = [];
for (const z of [-1.5, 0.35, 2.2, 4.05]) for (const x of [-2, 2]) DESKS.push([x, z]);

const LIGHT = `
const float W=${W.toFixed(2)},D=${D.toFixed(2)},H=${H.toFixed(2)};
const vec3 S=vec3(-.76,.54,.36);
float win(vec2 h){float a=0.;
${WINS.map(z => `{float d=abs(h.y-(${z.toFixed(2)}));a+=smoothstep(${WW.toFixed(2)},${(WW - .07).toFixed(2)},d)*smoothstep(.02,.06,d);}`).join('\n')}
return a*smoothstep(${WB.toFixed(2)},${(WB + .07).toFixed(2)},h.x)*smoothstep(${WT.toFixed(2)},${(WT - .07).toFixed(2)},h.x);}
// sunlight blocked by the desk tops
float desk(vec3 p){if(p.y>.7)return 1.;vec3 q=p+S*((.74-p.y)/.54);float i=clamp(floor((q.z+1.5)/1.85+.5),0.,3.);
  float dx=abs(abs(q.x)-2.),dz=abs(q.z+1.5-1.85*i);return 1.-smoothstep(.95,.86,dx)*smoothstep(.33,.23,dz);}
float ao(float d,float f){return 1.-.34*(1.-max(f,0.))*exp(-max(d,0.)*3.2);}
vec3 lit(vec3 p,vec3 n,vec3 c){
  vec3 l=mix(vec3(.84,.81,.75),vec3(.76,.75,.71),.5+.5*n.y)+.1*(1.-abs(n.y));
  l+=vec3(.20,.25,.28)*exp(-(p.x+W)*.3)*(.55-.45*n.x);
  l*=ao(p.y,n.y)*ao(H-p.y,-n.y)*ao(p.x+W,n.x)*ao(W-p.x,-n.x)*ao(p.z+D,n.z)*ao(D-p.z,-n.z);
  float f=dot(n,normalize(S));
  if(f>0.&&p.x>-W){float t=(p.x+W)/.76;vec3 h=p+S*t;l+=vec3(.62,.50,.30)*win(vec2(h.y,h.z))*(.35+.65*f)*desk(p);}
  vec3 k=c*l;return mix(k,k*k*(3.-2.*k),.28);}`;
const VS = `#version 300 es
in vec3 p,n,c;in float m;uniform mat4 VP,M;out vec3 P,N,C;out float T;
void main(){vec4 w=M*vec4(p,1.);P=w.xyz;N=mat3(M)*n;C=c;T=m;gl_Position=VP*w;}`;
const FS = `#version 300 es
precision highp float;in vec3 P,N,C;in float T;out vec4 o;uniform vec3 EYE;${LIGHT}
float h1(float x){return fract(sin(x*127.1)*43758.5);}
void main(){vec3 c=C;
  if(T>1.5){o=vec4(c,1.);return;}
  float gloss=T>2.5?.35:0.;
  if(T>.5&&T<1.5){gloss=1.;float r=floor(P.x/.16);float z=P.z+h1(r)*2.;float b=floor(z/1.5);
    c*=.88+.2*h1(r+b*17.);float gx=abs(fract(P.x/.16)-.5),gz=abs(fract(z/1.5)-.5);
    float far=1.-smoothstep(3.,9.,fwidth(P.x)*600.);
    c*=1.-.28*far*max(smoothstep(.47,.5,gx),smoothstep(.496,.5,gz));}
  vec3 n=normalize(N),v=normalize(P-EYE),k=lit(P,n,c);
  if(gloss>0.){vec3 R=reflect(v,n);float fr=(.05+.6*pow(1.-abs(dot(v,n)),4.))*gloss;vec3 e=vec3(0.);   // reflected windows and lamps
    if(R.x<-.01){vec3 h=P+R*((P.x+W)/-R.x);e+=vec3(.95,1.,1.02)*win(h.yz)*step(0.,h.y);}
    if(R.y>.01){vec3 h=P+R*((H-P.y)/R.y);float lz=abs(h.z-3.2*clamp(floor(h.z/3.2+.5),-1.,1.));e+=vec3(1.)*smoothstep(.34,.1,abs(abs(h.x)-1.9))*smoothstep(1.05,.75,lz);}
    k+=e*fr;}
  if(T>3.5){float rim=pow(1.-abs(dot(v,n)),3.);k+=c*rim*.35;}   // soft edge light on people
  o=vec4(k,1.);}`;
const VQ = `#version 300 es
in vec2 a;uniform mat4 VP;uniform vec3 O,U,V;out vec3 P;out vec2 t;
void main(){P=O+U*a.x+V*a.y;t=a;gl_Position=VP*vec4(P,1.);}`;
const FQ = `#version 300 es
precision highp float;in vec3 P;in vec2 t;uniform sampler2D X;uniform vec3 N;uniform float E,A,G,L,R;out vec4 o;${LIGHT}
void main(){if(R>=0.&&floor(t.y*L)+t.x>R)discard;vec4 c=texture(X,t);o=vec4(mix(lit(P,N,c.rgb),c.rgb,E)+G,c.a*A);}`;

const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255);

// ---- shape builder ----
export class Shape {
  constructor() { this.v = []; }
  tri(a, b, c, n, col, m) { for (const p of [a, b, c]) this.v.push(...p, ...n, ...col, m); }
  quad(a, b, c, d, n, col, m = 0) { this.tri(a, b, c, n, col, m); this.tri(a, c, d, n, col, m); }
  box(x, y, z, sx, sy, sz, color, m = 0) {   // centre and full size
    const c = hex(color), X = [x - sx / 2, x + sx / 2], Y = [y - sy / 2, y + sy / 2], Z = [z - sz / 2, z + sz / 2];
    for (const s of [0, 1]) {
      const d = s ? 1 : -1;
      this.quad([X[s], Y[0], Z[0]], [X[s], Y[1], Z[0]], [X[s], Y[1], Z[1]], [X[s], Y[0], Z[1]], [d, 0, 0], c, m);
      this.quad([X[0], Y[s], Z[0]], [X[1], Y[s], Z[0]], [X[1], Y[s], Z[1]], [X[0], Y[s], Z[1]], [0, d, 0], c, m);
      this.quad([X[0], Y[0], Z[s]], [X[1], Y[0], Z[s]], [X[1], Y[1], Z[s]], [X[0], Y[1], Z[s]], [0, 0, d], c, m);
    }
    return this;
  }
  // tube along an axis; r2 gives a cone
  cyl(x, y, z, r, len, axis, color, r2 = r, seg = 20) {
    const c = hex(color), at = (a, rr, h) => { const u = Math.cos(a) * rr, v = Math.sin(a) * rr; return axis === 'x' ? [x + h, y + u, z + v] : axis === 'y' ? [x + u, y + h, z + v] : [x + u, y + v, z + h]; };
    const nn = (a, h) => { const u = Math.cos(a), v = Math.sin(a); return axis === 'x' ? [h, u, v] : axis === 'y' ? [u, h, v] : [u, v, h]; };
    for (let i = 0; i < seg; i++) {
      const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, L = len / 2, m = (a + b) / 2, e = axis === 'x' ? [1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, 1];
      this.quad(at(a, r, -L), at(b, r, -L), at(b, r2, L), at(a, r2, L), nn(m, 0), c);
      this.tri(at(0, 0, -L), at(a, r, -L), at(b, r, -L), e.map(k => -k), c, 0);
      this.tri(at(0, 0, L), at(a, r2, L), at(b, r2, L), e, c, 0);
    }
    return this;
  }
  ball(x, y, z, rx, ry, rz, color, a0 = 0, a1 = Math.PI) {   // a0..a1: slice from the top, for hair
    const c = hex(color), S = 16, R = 9, at = (i, j) => { const t = a0 + (a1 - a0) * j / R, f = i / S * 6.2832; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; };
    const put = v => this.v.push(x + v[0] * rx, y + v[1] * ry, z + v[2] * rz, ...v, ...c, 0);
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)].forEach(put);
    return this;
  }
  shift(x, y, z) { for (let i = 0; i < this.v.length; i += 10) { this.v[i] += x; this.v[i + 1] += y; this.v[i + 2] += z; } return this; }   // put a joint at the origin
  // smooth surface through rings of points; normals come from the neighbours
  skin(rows, color, m = 0) {
    const c = hex(color), n = rows.length, k = rows[0].length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const mid = rows.map(r => r.reduce((a, p) => [a[0] + p[0] / k, a[1] + p[1] / k, a[2] + p[2] / k], [0, 0, 0])), all = mid.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]);
    const N = rows.map((r, i) => r.map((p, j) => {
      const u = sub(rows[Math.min(n - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), v = sub(r[(j + 1) % k], r[(j + k - 1) % k]);
      let q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q), o = sub(p, mid[i]);
      if (l < 1e-9) { q = sub(p, all); l = Math.hypot(...q) || 1; o = q; }
      const g = q[0] * o[0] + q[1] * o[1] + q[2] * o[2] < 0 ? -1 : 1; return q.map(x => x / l * g);
    }));
    const put = (i, j) => this.v.push(...rows[i][j % k], ...N[i][j % k], ...c, m);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
    return this;
  }
  // rounded tube through points, one radius per point
  tube(pts, rs, color, m = 0, seg = 14) {
    const P = [], Q = [], sm = 5, L = pts.length, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < L - 1; i++) for (let k = 0; k < sm; k++) { const t = k / sm, g = j => pts[clampI(j, L)]; P.push([0, 1, 2].map(x => cr(g(i - 1)[x], g(i)[x], g(i + 1)[x], g(i + 2)[x], t))); Q.push(rs[i] + (rs[i + 1] - rs[i]) * t); }
    P.push(pts[L - 1]); Q.push(rs[L - 1]);
    const rows = []; let last = null;
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map(x => x / l);
      let u = last || (Math.abs(f[1]) > .9 ? [0, 0, 1] : [0, 1, 0]); const k = u[0] * f[0] + u[1] * f[1] + u[2] * f[2]; u = u.map((x, j) => x - f[j] * k); const lu = Math.hypot(...u) || 1; u = u.map(x => x / lu); last = u;
      const w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], ring = R => Array.from({ length: seg }, (_, j) => { const t = j / seg * 6.2832; return [0, 1, 2].map(x => p[x] + (u[x] * Math.cos(t) + w[x] * Math.sin(t)) * R); });
      if (i === 0) for (const e of [0, .6]) rows.push(ring(Math.max(1e-4, Q[0] * e)).map(q => q.map((x, j) => x - f[j] * Q[0] * .7 * Math.sqrt(1 - e * e))));
      rows.push(ring(Q[i]));
      if (i === P.length - 1) for (const e of [.6, 0]) rows.push(ring(Math.max(1e-4, Q[i] * e)).map(q => q.map((x, j) => x + f[j] * Q[i] * .7 * Math.sqrt(1 - e * e))));
    });
    return this.skin(rows, color, m);
  }
  // stacked oval sections: [height, half width, half depth, forward shift]
  loft(at, rings, color, m = 0, seg = 28) { return this.skin(rings.map(([y, a, b, z = 0]) => Array.from({ length: seg }, (_, j) => { const t = j / seg * 6.2832; return at(Math.cos(t) * a, y, z + Math.sin(t) * b); })), color, m); }
  // part of an egg shape, cut at a different depth in each direction: hair
  cap(at, c, rad, low, color, m = 0) { const R = 12, S = 32; return this.skin(Array.from({ length: R + 1 }, (_, i) => Array.from({ length: S }, (_, j) => { const a = j / S * 6.2832, t = Math.max(.002, low(Math.sin(a)) * i / R), q = Math.sin(t); return at(c[0] + q * Math.cos(a) * rad[0], c[1] + Math.cos(t) * rad[1], c[2] + q * Math.sin(a) * rad[2]); })), color, m); }
}
const clampI = (i, n) => Math.max(0, Math.min(n - 1, i));

// head and neck; `at` places it, facing the +z of its own space, chin at .52 and crown at .77
function buildHead(s, at, o) {
  const K = 4, skin = o.skin, dot = (x, y, z, a, b, c, col) => s.loft(at, Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return [y - Math.cos(t) * b, 0, 0, 0].map((v, j) => j === 0 ? v : j === 1 ? Math.max(1e-4, Math.sin(t) * a) : j === 2 ? Math.max(1e-4, Math.sin(t) * c) : z); }).map(r => r), col, K, 14);
  const off = (x, f) => { const old = at; at = (a, b, c) => old(a + x, b, c); f(); at = old; };
  s.loft(at, [[.4, .06, .06, -.01], [.46, .047, .05, -.012], [.53, .046, .05, -.01], [.58, .045, .05, -.01]], skin, K, 20);
  s.loft(at, [[.517, .004, .004, .05], [.52, .028, .026, .047], [.532, .05, .054, .032], [.555, .066, .078, .018], [.59, .079, .094, .007], [.625, .086, .101, .001], [.66, .09, .105, -.004], [.7, .088, .103, -.008], [.735, .073, .087, -.011], [.758, .042, .052, -.012], [.768, .003, .003, -.012]], skin, K);
  for (const k of [-1, 1]) off(k * .089, () => dot(0, .635, -.008, .012, .028, .018, skin));
  if (o.face) {
    dot(0, .612, .105, .015, .014, .017, skin); s.tube([at(0, .665, .098), at(0, .64, .107), at(0, .615, .116)], [.008, .009, .012], skin, K, 10);
    dot(0, .572, .086, .024, .006, .009, 0xa85c4c);
    for (const k of [-1, 1]) { off(k * .034, () => { dot(0, .655, .088, .0155, .0095, .011, 0xf7f3ea); dot(0, .655, .0965, .0075, .0085, .005, 0x33231a); }); s.tube([at(k * .016, .679, .099), at(k * .035, .684, .096), at(k * .053, .677, .084)], [.0045, .0055, .003], o.hair, K, 8); }
  }
  const front = o.high ? .62 : .95;
  s.cap(at, [0, .654, -.01], [.1, .133, .125], z => z > 0 ? 1.72 - (1.72 - front) * Math.min(1, z * 1.5) : 1.72 - z * .62, o.hair, K);
  if (!o.wig) s.tube([at(-.082, .69, .045), at(-.055, .735, .083), at(.005, .752, .094), at(.055, .735, .083), at(.083, .69, .045)], [.014, .022, .027, .021, .013], o.hair, K, 12);
  for (const k of [-1, 1]) s.tube([at(k * .09, .7, .03), at(k * .091, .64, .028)], [.013, .007], o.hair, K, 10);
  if (o.beard) { s.loft(at, [[.49, .006, .006, .055], [.5, .04, .032, .05], [.53, .064, .058, .038], [.565, .08, .083, .02], [.595, .087, .092, .006], [.625, .089, .07, -.012], [.65, .088, .03, -.022]], o.beard, K); s.tube([at(-.038, .583, .089), at(0, .592, .101), at(.038, .583, .089)], [.007, .011, .007], o.beard, K, 10); dot(0, .573, .101, .019, .0045, .006, 0xa85c4c); }
  if (o.moustache) s.tube([at(-.042, .58, .086), at(-.018, .59, .1), at(0, .587, .102), at(.018, .59, .1), at(.042, .58, .086)], [.004, .01, .008, .01, .004], o.hair, K, 10);
  if (o.wig) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) s.tube([at(k * .098, .672 - i * .05, .03), at(k * .108, .668 - i * .05, -.02), at(k * .09, .672 - i * .05, -.07)], [.02, .026, .02], o.hair, K, 12);
  if (o.glasses) for (const k of [-1, 1]) { s.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 6.2832; return at(k * .035 + Math.cos(a) * .023, .654 + Math.sin(a) * .019, .107 - Math.abs(Math.cos(a)) * .003); }), Array(9).fill(.0024), 0x2a2522, 0, 6); s.tube([at(k * .058, .658, .1), at(k * .092, .655, .02)], [.0022, .0022], 0x2a2522, 0, 6); if (k > 0) s.tube([at(-.012, .66, .107), at(.012, .66, .107)], [.0022, .0022], 0x2a2522, 0, 6); }
}

// classmates, seated and facing the board
function student(s, x, z, shirt, skin, hair, long, head, down, up) {
  const at = (a, b, c) => [x - a * .97, .53 + b * .97, z - c * .97], K = 4;   // turned to face the board
  buildHead(head, at, { skin, hair, face: 1 });
  s.loft((a, b, c) => [x + a, b, z - c], [[.47, .15, .12], [.52, .165, .125], [.65, .15, .105, .01], [.8, .165, .11, .015], [.9, .178, .108, .01], [.95, .15, .088], [.985, .085, .066], [1.005, .055, .055]], shirt, K);
  s.loft((a, b, c) => [x + a, b, z - c], [[.985, .062, .062], [1.015, .054, .056]], 0xfffdf5, K, 20);
  if (long) { head.tube([[x, 1.2, z + .1], [x + .01, 1.08, z + .135], [x, .93, z + .125], [x - .01, .78, z + .13]], [.045, .037, .032, .012], hair, K); head.ball(x, 1.13, z + .125, .034, .018, .03, 0xc65f3c); }
  for (const k of [-1, 1]) {
    const arm = k > 0 ? down : s;
    arm.tube([[x + k * .15, .91, z], [x + k * .215, .8, z - .04], [x + k * .2, .795, z - .2]], [.05, .047, .04], shirt, K).tube([[x + k * .2, .795, z - .2], [x + k * .15, .795, z - .37]], [.033, .025], skin, K, 12).ball(x + k * .14, .795, z - .4, .03, .02, .045, skin);
    s.tube([[x + k * .08, .52, z - .02], [x + k * .09, .52, z - .28], [x + k * .09, .42, z - .36], [x + k * .09, .1, z - .33]], [.075, .066, .056, .043], 0x34414f, K).ball(x + k * .09, .04, z - .38, .042, .04, .09, 0x2b2623);
  }
  up.tube([[x + .15, .91, z], [x + .215, 1.06, z - .02], [x + .215, 1.2, z - .03]], [.05, .046, .04], shirt, K).tube([[x + .215, 1.2, z - .03], [x + .2, 1.42, z - .05]], [.032, .024], skin, K, 12).ball(x + .198, 1.485, z - .055, .034, .05, .016, skin).tube([[x + .195, 1.5, z - .055], [x + .19, 1.565, z - .055]], [.011, .009], skin, K, 8);
  head.shift(-x, -1.01, -z - .01); down.shift(-x - .15, -.91, -z); up.shift(-x - .15, -.91, -z);
}
// the teacher, one arm towards the board; origin at the feet, facing the class
function buildTeacher(o = {}) {
  const s = new Shape(), old = !!o.coat, skin = o.skin || (old ? 0xdcae8d : 0xa9714a), coat = o.coat || 0x24594a, hair = o.hair || 0x241c18, legs = o.legs || 0x39403c, K = 4;
  const head = new Shape(), legL = new Shape(), legR = new Shape(), upper = new Shape(), fore = new Shape(), stick = new Shape(), lids = new Shape();
  const at = (x, y, z) => [x, 1 + y, z], id = (x, y, z) => [x, y, z], dark = hex(coat).reduce((a, v) => a * 256 + Math.round(v * 185), 0);
  buildHead(head, at, { ...o, skin, hair, face: 1 });
  for (const k of [-1, 1]) lids.ball(k * .034, 1.656, .0885, .0165, .0112, .0148, skin);
  for (const k of [-1, 1]) (k < 0 ? legL : legR).tube([[k * .085, .9, 0], [k * .095, .5, .012], [k * .1, .1, 0]], [.088, .066, .052], legs, K).loft((x, y, z) => [k * .1 + x, y, z], [[.004, .05, .11, .05], [.03, .054, .118, .052], [.065, .048, .09, .03], [.1, .044, .052, 0]], 0x2a2320, 3, 18);
  // coat: old-style coats are longer
  s.loft(id, [...(old ? [[.5, .215, .165, -.02], [.7, .2, .15, -.012]] : [[.76, .19, .135]]), [.86, .185, .135], [1, .166, .12], [1.1, .17, .122, .004], [1.24, .192, .13, .008], [1.34, .2, .122, .004], [1.4, .176, .102], [1.44, .115, .08], [1.47, .06, .062]], coat, K, 36);
  s.loft((x, y, z) => [x * (y - 1.12) * 3, y, z], [[1.13, .05, .02, .113], [1.22, .05, .024, .12], [1.32, .05, .026, .112], [1.42, .05, .03, .075], [1.475, .045, .04, .03]], 0xfffdf5, K, 18);
  s.loft(id, [[1.45, .068, .068, -.004], [1.5, .056, .06, -.006]], 0xfffdf5, K, 24);
  for (const k of [-1, 1]) s.tube([[k * .066, 1.465, .045], [k * .075, 1.38, .108], [k * .045, 1.25, .138], [k * .006, 1.13, .134]], [.012, .019, .016, .008], dark, K, 10);
  if (old) for (const k of [-1, 1]) s.ball(k * .024, 1.465, .076, .024, .016, .012, 0x1f1d1c); else s.tube([[0, 1.46, .076], [0, 1.36, .118], [0, 1.24, .142]], [.012, .015, .02], 0xb9482e, K, 10);
  for (let i = 0; i < 3; i++) s.ball(.022, 1.09 - i * .085, .132 + i * .004, .009, .009, .005, old ? 0xc9a227 : dark);
  // free arm in two parts, and a straight arm with a wooden pointer
  const E = [.37, 1.2, .09];
  upper.tube([[.165, 1.37, 0], [.27, 1.25, .05], E], [.066, .06, .054], coat, K, 18).ball(...E, .053, .053, .053, coat);
  fore.tube([E, [.44, 1.34, .08], [.475, 1.42, .06]], [.053, .046, .041], coat, K, 18).tube([[.475, 1.42, .06], [.485, 1.443, .055]], [.037, .035], 0xfffdf5, K).ball(.505, 1.485, .048, .034, .046, .024, skin);
  for (const q of [0, 1, 2]) fore.tube([[.525 - q * .017, 1.51, .044 + q * .008], [.538 - q * .017, 1.54, .046 + q * .008], [.536 - q * .017, 1.562, .056 + q * .008]], [.0105, .0095, .008], skin, K, 8);
  fore.tube([[.482, 1.475, .06], [.474, 1.505, .08]], [.011, .009], skin, K, 8);
  stick.tube([[0, 0, 0], [.25, -.015, 0], [.47, 0, 0]], [.064, .054, .042], coat, K, 18).tube([[.47, 0, 0], [.5, 0, 0]], [.037, .035], 0xfffdf5, K).ball(.545, 0, 0, .05, .036, .03, skin).cyl(1.0, .012, .01, .009, .96, 'x', 0xc99a62, .005, 8).ball(1.48, .012, .01, .011, .011, .011, 0xb9482e);
  // arm with the book
  s.tube([[-.165, 1.37, 0], [-.245, 1.22, .01], [-.24, 1.09, .06], [-.13, 1.08, .165]], [.066, .06, .052, .04], coat, K, 18).tube([[-.13, 1.08, .165], [-.112, 1.081, .18]], [.037, .035], 0xfffdf5, K).ball(-.075, 1.085, .2, .042, .028, .03, skin);
  s.box(-.02, 1.15, .195, .19, .25, .012, 0x8c2f24, 3).box(-.02, 1.15, .18, .18, .24, .02, 0xf5eed8).box(-.02, 1.15, .167, .19, .25, .012, 0x8c2f24, 3);
  head.shift(0, -1.47, .01); lids.shift(0, -1.47, .01); legL.shift(.085, -.9, 0); legR.shift(-.085, -.9, 0); upper.shift(-.165, -1.37, 0); fore.shift(-E[0], -E[1], -E[2]);
  return { body: s, head, lids, legL, legR, upper, fore, stick, beard: !!o.beard };
}

function buildFan() { const s = new Shape(); s.cyl(0, 0, 0, .1, .09, 'y', 0xe9e4d4, .08, 28).cyl(0, -.05, 0, .06, .02, 'y', 0xc9a227); for (let b = 0; b < 3; b++) { const a = b * 2.0944, c = Math.cos(a), n = Math.sin(a), q = (d, w, y) => [c * d - n * w, y, n * d + c * w]; for (const y of [-.004, .004]) s.quad(q(.09, -.035, y), q(.09, .035, y), q(.62, .075, y + .012), q(.62, -.06, y - .012), [0, y > 0 ? 1 : -1, 0], hex(0x8a6a45)); } return s; }
function buildRoom() {
  const s = new Shape(), kids = [], wall = 0xf3ecdb, dado = 0x2f6b51, trim = 0xfbf8ef, oak = 0xc99a62, dark = 0x3b4a43;
  s.box(0, -.05, 0, 2 * W, .1, 2 * D, 0xb98a58, 1);
  s.box(0, H + .05, 0, 2 * W, .1, 2 * D, 0xfaf7ee);
  s.box(0, H / 2, -D - .05, 2 * W, H, .1, wall);
  s.box(0, H / 2, D + .05, 2 * W, H, .1, wall);
  s.box(W + .05, H / 2, 0, .1, H, 2 * D, wall);
  // window wall
  const x = -W - .1;
  s.box(x, WB / 2, 0, .2, WB, 2 * D, wall).box(x, (WT + H) / 2, 0, .2, H - WT, 2 * D, wall);
  let from = -D;
  for (const z of [...WINS, null]) {
    const to = z === null ? D : z - WW;
    s.box(x, (WB + WT) / 2, (from + to) / 2, .2, WT - WB, to - from, wall);
    if (z === null) break;
    from = z + WW;
    s.box(-W + .04, WB - .02, z, .26, .05, 2 * WW + .16, trim).box(-W + .01, WT + .03, z, .06, .08, 2 * WW + .16, trim);
    for (const k of [-WW, 0, WW]) s.box(-W - .02, (WB + WT) / 2, z + k, .07, WT - WB, .06, trim);
    s.box(-W - .02, 2.2, z, .05, .04, 2 * WW, trim);
  }
  // painted lower wall and rail
  for (const k of [-1, 1]) s.box(k * (W - .005), .42, 0, .012, .84, 2 * D, dado).box(k * (W - .015), .86, 0, .035, .05, 2 * D, trim);
  for (const k of [-1, 1]) s.box(0, .42, k * (D - .005), 2 * W, .84, .012, dado).box(0, .86, k * (D - .015), 2 * W, .05, .035, trim);
  // ceiling lights
  for (const z of [-3.2, 0, 3.2]) for (const q of [-1.9, 1.9]) s.box(q, H - .05, z, .3, .07, 1.7, 0xffffff, 2);
  // board frame, chalk ledge, chalk and duster
  s.box(0, 2.02, -D + .02, 6.2, 2.36, .05, 0xa8733c).box(0, .83, -D + .1, 6.2, .04, .16, 0x8f602f);
  s.box(-1.9, .865, -D + .1, .09, .02, .02, 0xffffff).box(-1.7, .865, -D + .12, .07, .02, .02, 0xf2d15c).box(2.4, .875, -D + .1, .2, .05, .08, 0x5a4632);
  // raised platform
  s.box(0, .06, -5.1, 2 * W - .02, .12, 1.8, 0xa87643, 1);
  // teacher's table and demonstration table
  const table = (cx, cz, w, d, c) => { s.box(cx, .9, cz, w, .05, d, c); for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(cx + a * (w / 2 - .06), .5, cz + b * (d / 2 - .06), .06, .76, .06, dark); };
  table(-3.65, -4.75, 1.3, .7, oak); table(3.65, -4.75, 1.4, .9, 0xe9e2d0);
  s.box(-3.9, .955, -4.75, .34, .06, .25, 0x2f6b51).box(-3.89, 1.01, -4.74, .32, .05, .23, 0xc9a227).box(-3.9, 1.055, -4.75, .3, .04, .22, 0xa6452f);
  s.cyl(-3.3, .985, -4.7, .045, .12, 'y', 0xf3ecdb).cyl(-3.3, 1.07, -4.7, .006, .12, 'y', 0xdca92c);
  // curtains, bookshelf, notice frames, switchboard
  for (const z of WINS) for (const k of [-1, 1]) { const c = z + k * (WW + .14); s.skin([[WT + .16, .15], [2.1, .13], [1.3, .1], [.95, .13]].map(([y, w]) => Array.from({ length: 40 }, (_, j) => { const t = j / 40, q = t < .5 ? t * 2 : 2 - t * 2; return [-W + .07 + Math.sin(q * 25) * .022 + (t < .5 ? .012 : -.012), y, c + (q - .5) * 2 * w]; })), 0xd9a441, 0); s.cyl(-W + .08, WT + .17, z, .014, 2 * WW + .7, 'z', 0x8f602f); }
  s.box(3.35, 1, D - .19, 1.9, 2, .04, 0x7d5230, 3); for (const y of [.02, .5, .98, 1.46, 1.98]) s.box(3.35, y, D - .33, 1.9, .04, .32, 0x9a6a3e, 3); for (const x of [2.4, 4.3]) s.box(x, 1, D - .33, .04, 2, .32, 0x9a6a3e, 3);
  const spine = [0xa6452f, 0x2c5f86, 0xc9a227, 0x2f6b51, 0x7b5c91, 0xd8cfb8, 0x4b4f58]; for (let r = 0; r < 4; r++) for (let x = 2.46, i = r * 5; x < 4.2 - (r % 2) * .5; i++) { const w = .035 + (i * 7 % 5) * .008, h = .27 + (i * 11 % 6) * .022; s.box(x + w / 2, .04 + r * .48 + h / 2, D - .36, w, h, .2, spine[i * 3 % 7]); x += w + .004; }
  s.box(4.15, 1.35, -D + .02, .26, .18, .03, 0xf6f3ea).box(-4.0, 2.2, -D + .02, .62, .82, .03, 0x7d5230, 3).box(-4.0, 2.2, -D + .037, .54, .74, .01, 0xf4eedd);
  s.cyl(-4.0, 2.05, -D + .045, .012, .4, 'y', 0x4d7a3a).cyl(-4.0, 2.3, -D + .045, .05, .2, 'y', 0xd9a441, .015); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) s.tube([[-4, 1.92 + i * .1, -D + .05], [-4 + k * .09, 2.0 + i * .1, -D + .05], [-4 + k * .17, 1.97 + i * .1, -D + .05]], [.008, .016, .003], 0x5d8f4c);
  for (const z of [-1.6, 1.6]) s.cyl(0, H - .14, z, .014, .28, 'y', 0xd8dad2).cyl(0, H - .03, z, .07, .05, 'y', 0xf6f3ea);
  // desks and chairs
  DESKS.forEach(([cx, cz], i) => {
    s.box(cx, .74, cz, 1.8, .035, .55, oak, 3).box(cx, .74, cz - .278, 1.8, .045, .02, 0xa87643).box(cx, .56, cz - .2, 1.7, .3, .025, 0xb5854f);
    for (const a of [-1, 1]) { s.box(cx + a * .82, .37, cz, .04, .72, .04, dark).box(cx + a * .82, .03, cz, .05, .05, .5, dark); }
    for (const a of [-.45, .45]) {
      const q = cx + a, c = 0x3d7d5f;
      s.box(q, .45, cz + .55, .4, .03, .4, c, 3).box(q, .82, cz + .755, .4, .2, .022, c, 3);
      for (const k of [-1, 1]) s.box(q + k * .18, .23, cz + .4, .03, .44, .03, dark).box(q + k * .18, .42, cz + .75, .03, .82, .03, dark);
    }
    const col = [0xa6452f, 0x2c5f86, 0xc9a227, 0x5b7f3a][i % 4];
    s.loft((a, b, c) => [cx + (i % 2 ? .97 : -.97) + a, b, cz + .32 + c], [[.02, .06, .13], [.05, .085, .17], [.25, .085, .17], [.36, .06, .13], [.39, .03, .07]], [0x2c5f86, 0xa6452f, 0x4b4f58, 0x7b5c91][i % 4], 0, 24);
    if (i % 3 !== 1) s.box(cx - .45, .772, cz, .2, .025, .28, col).box(cx + .4, .765, cz + .02, .3, .01, .22, 0xfffdf5);
  });
SEATS.forEach(([x, z, c, l, h, k]) => { const p = [new Shape(), new Shape(), new Shape()]; student(s, x, z, c, h, k, l, ...p); kids.push(p); });
  // door on the back wall
  s.box(-3.1, 1.08, D - .02, 1.1, 2.16, .06, trim).box(-3.1, 1.05, D - .05, .94, 2.04, .05, 0x7d5230).cyl(-2.74, 1.02, D - .1, .03, .05, 'z', 0xc9a227); for (const y of [.55, 1.55]) s.box(-3.1, y, D - .08, .7, .78, .02, 0x8d6038, 3);
  // plant by the window
  s.cyl(-4.15, .2, 5.4, .16, .4, 'y', 0xb0603a, .21);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .1 + i * .012; s.cyl(-4.15 + Math.cos(a) * r, .62 + i * .035, 5.4 + Math.sin(a) * r, .012, .5, 'y', 0x4d8a4a, .07, 6); }
  return { s, kids };
}

// ---- a teaching model for each discipline; `spin` is the part that turns ----
const wheel = (s, x, y, z, r, w) => s.cyl(x, y, z, r, w, 'z', 0x2a2d2b, r, 26).cyl(x, y, z, r * .6, w + .012, 'z', 0xe5b92e, r * .6, 20).cyl(x, y, z, r * .18, w + .03, 'z', 0x2a2d2b);
export const MODELS = {
  tractor() {
    const s = new Shape(), g = 0xb23a26;
    s.box(-.16, .24, 0, .44, .15, .17, g).box(-.16, .17, 0, .5, .05, .1, 0x3a3f3c).box(-.385, .24, 0, .012, .12, .14, 0x2a2d2b);
    s.box(.17, .2, 0, .3, .1, .2, 0x3a3f3c).box(.17, .27, 0, .13, .04, .15, 0x2a2d2b).box(.235, .34, 0, .03, .13, .15, 0x2a2d2b);
    for (const k of [-1, 1]) { wheel(s, .22, .2, k * .19, .2, .1); wheel(s, -.29, .11, k * .15, .11, .07); s.box(.22, .41, k * .19, .3, .02, .12, g); for (const q of [.03, .33]) s.box(q, .5, k * .13, .015, .4, .015, 0x3a3f3c); }
    s.box(.18, .7, 0, .42, .02, .36, g).cyl(-.22, .4, .05, .013, .2, 'y', 0x2a2d2b).cyl(.05, .37, 0, .06, .012, 'x', 0x2a2d2b);
    return { body: s, name: 'Four-wheel tractor' };
  },
  turbine() {
    const s = new Shape(), r = new Shape();
    s.box(0, .02, 0, 1.1, .04, .7, 0x6f9a4b).cyl(-.15, .5, 0, .035, .95, 'y', 0xf4f4ef, .018).box(-.15, .98, -.03, .06, .06, .18, 0xf4f4ef);
    for (const x of [.2, .42]) { s.box(x, .1, .1, .02, .14, .02, 0x3a3f3c); for (let i = 0; i < 6; i++) s.box(x, .13 + i * .018, .19 - i * .03, .19, .014, .034, 0x1f3f6d); }
    s.cyl(.3, .12, -.2, .12, .16, 'y', 0x9a5b38).cyl(.3, .24, -.2, .12, .08, 'y', 0xd8dcd2, .03);
    r.cyl(0, 0, 0, .035, .05, 'z', 0xdadcd4);
    for (let b = 0; b < 3; b++) { const a = b * 2.0944, n = 14; for (let i = 0; i < n; i++) { const d = .04 + i * .024, w = .035 * (1 - i / n * .7); r.box(Math.sin(a) * d, Math.cos(a) * d, 0, w, w, .01, 0xffffff); } }
    return { body: s, spin: r, at: [-.15, .98, .09], speed: 1.3, name: 'Wind, solar and biogas' };
  },
  pump() {
    const s = new Shape(), r = new Shape();
    s.box(0, .02, 0, 1.1, .04, .7, 0x8a6a45).cyl(-.2, .2, 0, .13, .12, 'z', 0x2c6f9c, .13, 28).cyl(-.2, .2, -.17, .085, .22, 'z', 0x3a3f3c).box(-.2, .07, -.1, .2, .06, .34, 0x3a3f3c);
    s.cyl(-.09, .42, 0, .035, .36, 'y', 0x9aa6a4).cyl(.09, .6, 0, .035, .4, 'x', 0x9aa6a4).cyl(-.4, .2, .0, .035, .3, 'x', 0x9aa6a4).cyl(.29, .39, 0, .03, .42, 'y', 0x7fc3dd, .02);
    s.box(.32, .08, 0, .36, .08, .56, 0xa7a294).box(.32, .115, 0, .3, .025, .5, 0x5fb0d0);
    r.cyl(0, 0, 0, .025, .03, 'z', 0xe5b92e); for (let i = 0; i < 6; i++) { const a = i * 1.0472; for (let k = 1; k < 5; k++) r.box(Math.cos(a + k * .16) * k * .024, Math.sin(a + k * .16) * k * .024, 0, .022, .022, .02, 0xe5b92e); }
    return { body: s, spin: r, at: [-.2, .2, .075], speed: -3, name: 'Centrifugal pump' };
  },
  terraces() {
    const s = new Shape();
    for (let i = 0; i < 5; i++) { const w = 1.1 - i * .19, x = -.55 + w / 2; s.box(x, .05 + i * .08, 0, w, .08, .7, 0x8f6238).box(x, .093 + i * .08, 0, w, .012, .7, 0x86ad55); for (let k = 0; k < 7; k++) s.box(-.55 + w - .07, .12 + i * .08, -.29 + k * .097, .03, .06, .03, i % 2 ? 0xc9a227 : 0x3f7d3b); }
    s.box(.5, .1, 0, .08, .02, .7, 0x5fb0d0);
    for (const [a, b] of [[.08, 0], [-.04, .07], [-.04, -.07]]) s.box(-.42 + a / 2, .52, b / 2, .012, .2, .012, 0xc99a62);
    s.cyl(-.42, .65, 0, .025, .16, 'x', 0xe5b92e).box(-.42, .62, 0, .06, .03, .05, 0x2a2d2b);
    return { body: s, name: 'Bench terraces' };
  },
  silo() {
    const s = new Shape();
    s.box(0, .02, 0, 1.1, .04, .7, 0xa7a294);
    for (const x of [-.36, -.06]) { s.cyl(x, .3, -.05, .13, .5, 'y', 0xc4ccca, .13, 28).cyl(x, .6, -.05, .14, .12, 'y', 0x8d9896, .02, 28); for (let i = 0; i < 6; i++) s.cyl(x, .1 + i * .08, -.05, .134, .008, 'y', 0x99a4a2, .134, 28); }
    s.box(-.21, .69, -.05, .5, .03, .03, 0xb23a26);
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; for (let k = 0; k < 4; k++) s.box(.32 + Math.cos(a) * .17, .05 + Math.sin(a) * .22, -.24 + k * .16, .015, .03, .015, 0xffffff); if (i % 2 === 0) s.box(.32 + Math.cos(a) * .17, .05 + Math.sin(a) * .22, 0, .012, .012, .5, 0xffffff); }
    for (const x of [.24, .32, .4]) for (let k = 0; k < 6; k++) s.cyl(x, .08, -.2 + k * .08, .01, .09, 'y', 0x3f7d3b, .035, 7);
    return { body: s, name: 'Grain bins and greenhouse' };
  },
  books() {
    const s = new Shape();
    [[.44, .06, .3, 0x2c5f86], [.4, .05, .28, 0xc9a227], [.42, .07, .29, 0xa6452f], [.36, .05, .26, 0x2f6b51]].reduce((y, [w, h, d, c], i) => { s.box(-.22 + i * .01, y + h / 2, 0, w, h, d, c).box(-.215 + i * .01, y + h / 2, .006, w - .02, h - .02, d, 0xfffdf5); return y + h; }, 0);
    s.cyl(.3, .02, 0, .13, .04, 'y', 0x7d5230).cyl(.3, .1, 0, .015, .16, 'y', 0xc9a227);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI, R = .19; s.cyl(.3, .36 - Math.cos((a + b) / 2) * R, 0, Math.sin(a) * R, R * (Math.cos(a) - Math.cos(b)), 'y', i % 4 === 1 ? 0x6f9a4b : 0x4b90b5, Math.sin(b) * R, 24); }
    return { body: s, name: 'Books and globe' };
  }
};

// ---- renderer ----
export function createRoom(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const solid = prog(VS, FS), flat = prog(VQ, FQ);
  const mesh = shape => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.v), gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 3, 12], ['c', 3, 24], ['m', 1, 36]].forEach(([n, k, o]) => { const l = gl.getAttribLocation(solid.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 40, o); });
    return { vao, buf, n: shape.v.length / 10 };
  };
  const drop = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf); } };
  const qv = gl.createVertexArray(); gl.bindVertexArray(qv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const la = gl.getAttribLocation(flat.p, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const fan = mesh(buildFan()), built = buildRoom(), room = mesh(built.s), kids = built.kids.map(p => p.map(mesh));
  const mouth = mesh(new Shape().ball(0, 0, 0, .017, .008, .006, 0x4a1c18));
  let teacher = null;
  const panels = new Map();
  let model = null;
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const moved = (x, y, z, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1]; };
  const turned = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]; };
  const MODEL_AT = [3.65, .925, -4.75];

  // panel: {o,u,v,n,glow,alpha,blend}
  function panel(id, geo, source) {
    let q = panels.get(id);
    if (!q) { q = { alpha: 1, glow: 0, hover: 0 }; panels.set(id, q); }
    if (geo) Object.assign(q, geo);
    if (source) {
      if (!q.tex) q.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, q.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    return q;
  }
  function setModel(kind) {
    if (model) { drop(model.body); drop(model.spin); }
    const m = MODELS[kind]();
    model = { body: mesh(m.body), spin: m.spin && mesh(m.spin), at: m.at, speed: m.speed || 0, name: m.name };
    return model;
  }
  function setTeacher(look) {
    if (teacher) for (const k in teacher) if (teacher[k].vao) drop(teacher[k]);
    const p = buildTeacher(look); teacher = {}; for (const k in p) teacher[k] = p[k].v ? mesh(p[k]) : p[k];
  }
  setTeacher({});
  // ---- movement ----
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const SC = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1], chain = (...m) => m.reduce(mul), lim = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = n => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
  const near = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;   // shortest turn
  const man = { x: MARKS.home[0], z: MARKS.home[1], yaw: .4, hy: 0, hp: 0, fz: -2.9, fy: 0, ax: 0, ay: 0, step: 0, stick: 0 }, seat = SEATS.map(() => ({ y: 0, p: 0, h: 0 }));
  // cast: { mark, act: idle|talk|listen, look: class|you|board|classmate number, aim: point on the board, speaker: -2 nobody, -1 teacher, 0.. classmate, hands: [], party }
  function perform(cast, cam, t, dt, still) {
    const e = k => still ? 1 : 1 - Math.exp(-dt * k), go = MARKS[cast.mark] || MARKS.home, dx = go[0] - man.x, dz = go[1] - man.z, far = Math.hypot(dx, dz), walk = far > .02 && !still;
    if (walk) { const s = Math.min(far, dt * 1.05); man.x += dx / far * s; man.z += dz / far * s; man.step += s * 7.5; } else { man.x = go[0]; man.z = go[1]; }
    man.yaw += near(man.yaw, walk && far > .15 ? Math.atan2(dx, dz) * .8 : go[2]) * e(5);
    const talk = cast.speaker === -1, eye = [man.x, 1.78, man.z], slot = Math.floor(t / 2.9);
    const look = cast.look === 'you' ? cam.pos : cast.look === 'board' && cast.aim ? (slot % 3 === 2 ? cam.pos : cast.aim) : typeof cast.look === 'number' ? [SEATS[cast.look][0], 1.15, SEATS[cast.look][1]] : cast.speaker >= 0 ? [SEATS[cast.speaker][0], 1.15, SEATS[cast.speaker][1]] : slot % 3 ? [SEATS[slot * 5 % 7][0], 1.15, SEATS[slot * 5 % 7][1]] : cam.pos;
    const lx = look[0] - eye[0], lz = look[2] - eye[2], flat = Math.hypot(lx, lz);
    man.hy += (lim(near(man.yaw, Math.atan2(lx, lz)), -1.05, 1.05) - man.hy) * e(6); man.hp += (lim(Math.atan2(eye[1] - look[1], flat), -.3, .4) + (talk ? Math.sin(t * 2.7) * .045 : cast.act === 'listen' ? Math.max(0, Math.sin(t * 3.4)) * .09 : 0) - man.hp) * e(7);
    const reach = cast.aim && !walk && far < .1; man.stick = reach ? 1 : 0;
    if (reach) { const c = Math.cos(man.yaw), s = Math.sin(man.yaw), sx = man.x + .165 * c, sz = man.z - .165 * s, wx = cast.aim[0] - sx, wy = cast.aim[1] - 1.49, wz = cast.aim[2] - sz, X = wx * c - wz * s, Z = wx * s + wz * c; man.ay += (-Math.atan2(Z, X) - man.ay) * e(7); man.ax += (Math.atan2(wy, Math.hypot(X, Z)) + (talk ? Math.sin(t * 3.1) * .012 : 0) - man.ax) * e(7); }
    man.fz += ((talk && !walk ? -.95 + Math.sin(t * 2.3) * .3 + Math.sin(t * 3.9 + 1) * .18 : -2.9) - man.fz) * e(5); man.fy += ((talk && !walk ? -.95 + Math.sin(t * 1.4) * .25 : 0) - man.fy) * e(5);
    seat.forEach((q, i) => {
      const [x, z] = SEATS[i], beat = Math.floor((t + i * 1.7) / (4 + i % 3)), pick = rnd(beat * 7 + i), aimAt = p => Math.atan2(-(p[0] - x), -(p[1] - z));
      let y = aimAt([man.x, man.z]), p = 0, w = false;
      if (cast.party) { let n = 0, d = 1e9; SEATS.forEach(([a, b], j) => { const k = Math.hypot(a - x, b - z); if (j !== i && k < d) { d = k; n = j; } }); y = pick < .75 ? aimAt(SEATS[n]) : 0; }
      else if (cast.speaker >= 0 && cast.speaker !== i) y = aimAt(SEATS[cast.speaker]);
      else if (cast.speaker !== i && !cast.hands.includes(i)) { if (pick < .34) { y = 0; p = -.34; w = true; } else if (pick < .55) y = aimAt([.6, -6]); else if (pick < .62) y = aimAt(SEATS[(i + 1) % 7]); }
      else p = cast.speaker === i ? Math.sin(t * 3 + i) * .05 : 0;
      q.y += (lim(y, -.95, .95) - q.y) * e(3 + i % 3); q.p += (p - q.p) * e(4); q.w = w;
      const up = cast.hands.includes(i) ? 1 : 0; q.h = still ? up : lim(q.h + (up ? dt * (1.5 + rnd(i) * 1.2) : -dt * 2.6), 0, 1);
    });
  }
  function basis(cam) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    return { f: [sy * cp, sp, -cy * cp], r: [cy, 0, sy], u: [-sy * sp, cp, cy * sp] };
  }
  function draw(cam, time, dt, cast, still) {
    perform(cast, cam, time, dt, still);
    const w = canvas.width, h = canvas.height, { f, r, u } = basis(cam), k = 1 / Math.tan(cam.fov / 2), a = w / h, n = .05, F = 60, p = cam.pos;
    const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], A = (F + n) / (n - F), B = 2 * F * n / (n - F);
    const X = k / a, tx = -dot(r, p), ty = -dot(u, p), tz = dot(f, p);
    const VP = [r[0] * X, u[0] * k, -f[0] * A, f[0], r[1] * X, u[1] * k, -f[1] * A, f[1], r[2] * X, u[2] * k, -f[2] * A, f[2], tx * X, ty * k, tz * A + B, -tz];
    if (cam.lift) for (const i of [1, 5, 9, 13]) VP[i] += cam.lift * VP[i + 2];   // slide the picture up, clear of a card below
    gl.viewport(0, 0, w, h); gl.clearColor(.75, .87, .93, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.VP, false, VP);
    const put = (m, M) => { gl.uniformMatrix4fv(solid.u.M, false, M); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
    gl.uniform3fv(solid.u.EYE, p); put(room, I);
    for (const z of [-1.6, 1.6]) put(fan, turned(0, H - .32, z, time * 3.2 + z));
    const root = mul(T(man.x, .12 + (man.stick ? 0 : Math.abs(Math.sin(man.step)) * .012), man.z), RY(man.yaw)), sw = Math.sin(man.step) * (Math.hypot((MARKS[cast.mark] || MARKS.home)[0] - man.x, (MARKS[cast.mark] || MARKS.home)[1] - man.z) > .03 ? .26 : 0);
    put(teacher.body, root); put(teacher.legL, chain(root, T(-.085, .9, 0), RX(sw))); put(teacher.legR, chain(root, T(.085, .9, 0), RX(-sw)));
    const hd = chain(root, T(0, 1.47, -.01), RY(man.hy), RX(man.hp)); put(teacher.head, hd);
    const chat = Math.max(0, .45 + .35 * Math.sin(time * 17) + .3 * Math.sin(time * 27.3 + 1) + .2 * Math.sin(time * 6.1));
    if (!still && cast.speaker === -1) put(mouth, chain(hd, T(0, .102, teacher.beard ? .117 : .105), SC(1, .3 + chat, 1)));
    if (!still && (time % 3.7 < .13 || time % 8.3 < .12)) put(teacher.lids, hd);
    if (man.stick) put(teacher.stick, chain(root, T(.165, 1.37, 0), RY(man.ay), RZ(man.ax)));
    else { const up = chain(root, T(.165, 1.37, 0), RX(-.12 * Math.min(0, man.fy))); put(teacher.upper, up); put(teacher.fore, chain(up, T(.205, -.17, .09), RY(man.fy), RZ(man.fz))); }
    kids.forEach(([head, down, up], i) => {
      const [x, z] = SEATS[i], q = seat[i], H = chain(T(x, 1.01, z + .01), RY(q.y), RX(q.p)); put(head, H);
      if (!still && cast.speaker === i) put(mouth, chain(H, T(0, .076, -.1), SC(.9, .3 + chat, 1)));
      const ease = q.h * q.h * (3 - 2 * q.h), at = T(x + .15, .91, z);
      if (q.h > .02) put(up, chain(at, RX(-1.45 * (1 - ease)), RZ(still ? 0 : (rnd(i + 3) - .5) * .25 + Math.sin(time * 1.9 + i * 2) * .03))); else put(down, q.w && !still ? mul(at, RY(Math.sin(time * 9 + i) * .03)) : at);
    });
    if (model) { const [x, y, z] = MODEL_AT; put(model.body, moved(x, y, z)); if (model.spin) put(model.spin, moved(x + model.at[0], y + model.at[1], z + model.at[2], time * model.speed)); }
    gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.u.VP, false, VP); gl.bindVertexArray(qv); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const q of panels.values()) {
      if (!q.tex || q.hidden) continue;
      gl.depthMask(!q.decal); gl.bindTexture(gl.TEXTURE_2D, q.tex);
      gl.uniform3fv(flat.u.U, q.u); gl.uniform3fv(flat.u.V, q.v); gl.uniform3fv(flat.u.N, q.n); gl.uniform1f(flat.u.E, q.glow); gl.uniform1f(flat.u.A, q.alpha); gl.uniform1f(flat.u.G, q.hover ? .06 : 0); gl.uniform1f(flat.u.L, q.rows || 1); gl.uniform1f(flat.u.R, q.reveal === undefined ? -1 : q.reveal);
      for (const o of q.many || [q.o]) { gl.uniform3fv(flat.u.O, o); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.depthMask(true);
  }
  // what is under the pointer: nearest clickable panel, else a spot on the floor
  function pick(cam, nx, ny) {
    ny -= cam.lift || 0;
    const { f, r, u } = basis(cam), t = Math.tan(cam.fov / 2), a = canvas.width / canvas.height;
    const d = [0, 1, 2].map(i => f[i] + r[i] * nx * t * a + u[i] * ny * t), p = cam.pos;
    let best = null, near = 1e9;
    for (const [id, q] of panels) {
      if (!q.hit || q.hidden) continue;
      const dn = d[0] * q.n[0] + d[1] * q.n[1] + d[2] * q.n[2]; if (dn >= 0) continue;
      const s = ((q.o[0] - p[0]) * q.n[0] + (q.o[1] - p[1]) * q.n[1] + (q.o[2] - p[2]) * q.n[2]) / dn; if (s <= 0 || s > near) continue;
      const e = [0, 1, 2].map(i => p[i] + d[i] * s - q.o[i]), L = v => v[0] ** 2 + v[1] ** 2 + v[2] ** 2, D2 = v => e[0] * v[0] + e[1] * v[1] + e[2] * v[2];
      const x = D2(q.u) / L(q.u), y = D2(q.v) / L(q.v);
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { near = s; best = { id, x, y }; }
    }
    if (best) return best;
    if (d[1] < -.02) { const s = -p[1] / d[1], x = p[0] + d[0] * s, z = p[2] + d[2] * s; if (Math.abs(x) < W && Math.abs(z) < D) return { id: 'floor', x, z }; }
    return null;
  }
  return { gl, panel, setModel, setTeacher, lost: () => gl.isContextLost(), draw, pick, spins: () => !!(model && model.spin) };
}

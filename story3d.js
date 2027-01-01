// The 3D picture behind the front page story (see story.js): one morning on a farm, from a dew drop at sunrise to the college in late light.
// film.js makes the light, the air and the lens; story-land.js the farm; story-drop.js the leaf; story-campus.js the college; handson-3d.js the bench.
// Metres, y up, north is -z. Everything is made here by code: no photographs and no downloaded models.
import { T, A, film, Lens, skyDome, surroundings, doneWithSkies, clouds, softShadows, weather, between, grade } from './film.js';
import { realMaterial } from './real3d.js';
import { paint, buildLand, buildScenery, buildPlot, CANAL, GATE, DISC } from './story-land.js';
import { buildDrop, TIP } from './story-drop.js';
import { thin } from './flora.js';
const PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, rest = () => new Promise(r => setTimeout(r)), $ = s => document.querySelector(s), V = a => new T.Vector3(...a);

// ---- the light of the day ---- sun, its colour and strength, sky above, sky at the horizon, sky near the sun, air, clouds, and what the ground throws back
const FIELD = { sun: [-.24, .18, -.95], col: '#FFD2A0', power: 18, zen: [.20, .46, 1.02], hor: [1.5, 1.12, .78], warm: [3.5, 2.05, .86], air: [.0015, .0075, .4, 1.5], sky: [6, .8, 0, 1], land: '#4E4A2C', landk: .3 },
  WATERS = { sun: [.75, .47, -.47], col: '#FFEBD2', power: 14, zen: [.17, .40, .98], hor: [1.32, 1.58, 1.82], warm: [1.95, 1.84, 1.62], air: [.0008, .0011, .3, 1], sky: [5, .7, .72, 1], land: '#6A6440', landk: .4 },
  WORK = { ...WATERS, sun: [.91, .37, .16], land: '#8E7A60', landk: .6 };
const day = p => p < 1.2 ? [FIELD, FIELD, 0] : p < 1.85 ? [FIELD, WATERS, step(1.2, 1.85, p)] : p < 2.25 ? [WATERS, WATERS, 0] : [WATERS, WORK, step(2.25, 2.8, p)];

// ---- where the camera stands ---- from, to, lens in degrees, and how the lens is set
const LOOK = { exposure: .74, contrast: 1.42, colour: 1.26, vignette: .26, glow: .05, warm: .025, cool: .014 },
  POSE = [
    [[TIP.x + .045, TIP.y + .006, .2], [TIP.x, TIP.y + .0035, 0], 15, { focus: .205, blur: .03, far: 1, reach: .002, x: .17 }],
    [[-1.1, 1, 3.6], [.6, .62, -8], 34, { focus: 14, blur: .0045, far: .15, reach: .3, x: .13, glow: .11, contrast: 1.5 }, [[4.5, 1.05, 3.8], [3, .62, -8]]],
    [[-7.5, 2.15, 3.3], [-11.0, .42, -4.6], 38, { focus: 9, blur: .002, far: .1, reach: .3, x: .1, exposure: .84, contrast: 1.58, colour: 1.36 }, [[-7.5, 2.3, 3.3], [-11.9, .42, -3.6]]],
    [[DISC[0] + 3.0, 1.62, 2.9], [DISC[0], .9, -2], 33, { focus: 5.7, blur: .006, far: 1, reach: .22, x: .19, exposure: .84, contrast: 1.5, colour: 1.3 }, [[DISC[0] + 4.1, 1.95, 4.8], [DISC[0], .9, -2]]],
  ], RISE = [0, .5, .3], BOX = [[1, 0, -5, 13], [1, 0, -5, 13], [-10.5, 0, -3.5, 8.5], [DISC[0], .5, DISC[2], 4.2]];
const TURN = { drill: 4.105, plough: 1.26, rotavator: 4.0 }, SAY = {
  drill: ['Sow every row at the right depth.', 'A seed drill opens furrows and drops metered seed at a set depth in evenly spaced rows, so it needs less seed than broadcasting.'],
  plough: ['Turn the soil over.', 'A mouldboard plough cuts a furrow slice and turns it over, burying weeds and stubble.'],
  rotavator: ['Make a seedbed.', 'A rotavator’s L-shaped blades, turned by the tractor’s PTO shaft, cut and mix the top 10–15 cm into a seedbed.'] };

export async function start(P) {
  const ask = new URLSearchParams(location.search), canvas = document.createElement('canvas'), touch = matchMedia('(pointer:coarse)').matches, lo = (touch || innerWidth < 800) && !ask.has('fine'), ctx = canvas.getContext('webgl2', { antialias: lo, alpha: false, powerPreference: 'high-performance' }); if (!ctx || !(ctx.getExtension('EXT_color_buffer_float') || ctx.getExtension('EXT_color_buffer_half_float'))) return null;
  // graphics built into the processor get fewer points to draw; a computer with no graphics chip at all keeps the still pictures (looked at here only, never sent)
  const info = ctx.getExtension('WEBGL_debug_renderer_info'), chip = String(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER)), weak = /intel|uhd|iris|vega|radeon\(tm\) graphics|mali|adreno|powervr/i.test(chip) && !/arc\b/i.test(chip); if (/swiftshader|llvmpipe|basic render|software/i.test(chip) && !ask.has('test')) return null;
  const gl = new T.WebGLRenderer({ canvas, context: ctx, antialias: lo }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.NoToneMapping; softShadows(lo ? 5 : 9); clouds(gl, lo ? 256 : 512);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .02, 2000), sun = new T.DirectionalLight('#fff', 5), most = ctx.getInternalformatParameter(ctx.RENDERBUFFER, ctx.RGBA16F, ctx.SAMPLES), lens = new Lens(gl, !lo, lo ? 0 : Math.min(4, most?.[0] || 0)), stop = new AbortController(); let off = false, warm = true;
  sun.castShadow = true; sun.shadow.mapSize.set(lo ? 1024 : 4096, lo ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 2; scene.add(sun, sun.target, skyDome());
  // painted metal, wood and rubber, each place with its own soft shade
  const real = realMaterial(), metal = shade => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }); m.onBeforeCompile = real.userData.film?.was || real.onBeforeCompile; m.customProgramCacheKey = () => 'real'; return film(m, { shade }); };
  const env = o => { weather(o, sun); return surroundings(gl, o.land, o.landk); };

  // ---- building, in short pieces so that the page stays quick ----
  const K = { gl, lo, rest, scene, sun, metal }; K.tex = await paint(gl, lo); await rest(); const land = await buildLand(K); await rest();
  scene.environment = env(FIELD); scene.environmentIntensity = 1; buildScenery(K, land); await rest(); await buildPlot(K, land); await rest();
  const SKIES = [], nS = lo ? 2 : 6; for (let i = 0; i <= nS; i++) { SKIES.push(i ? env(between(FIELD, WATERS, i / nS)) : scene.environment); if (i % 2) await rest(); } { scene.environment = SKIES[nS]; weather(WATERS, sun); land.trees.take(gl, sun); } await rest(); SKIES.push(...(lo ? [] : [env(between(WATERS, WORK, .5))]), env(WORK));
  const near = buildDrop(lo), side = lo ? new T.Scene() : null, sun2 = lo ? sun.clone(false) : null; if (lo) { sun2.castShadow = false; side.add(near, sun2); } else scene.add(near); near.traverse(o => { o.castShadow = o.receiveShadow = false; });
  // soft shade: only the thing itself throws it
  const bake = (o, shade, home) => { const was = [], p = home.position.clone(), a = home.rotation.y; home.position.set(0, 0, 0); home.rotation.y = 0; scene.traverse(q => { if (q.isMesh && q.castShadow) { was.push(q); q.castShadow = false; } }); o.traverse(q => { if (q.isMesh) q.castShadow = true; }); scene.updateMatrixWorld(); shade.bake(gl, scene, lo ? 24 : 48, lo ? 512 : 1024); o.traverse(q => { q.castShadow = false; }); for (const q of was) q.castShadow = true; home.position.copy(p); home.rotation.y = a; home.updateMatrixWorld(true); shade.turn(home); };
  land.gateShade.bake(gl, scene, lo ? 24 : 48, lo ? 512 : 1024); await rest(); bake(land.tractor, land.tractorShade, land.tractor); await rest();
  let kind = 'drill', turned = 0; const choose = id => { kind = id; const g = land.choose(id); if (!g.baked) { g.baked = 1; bake(g, g.shade, land.turn); } spin(); }, spin = () => { land.turn.rotation.y = TURN[kind] + turned * PI / 180; land.turn.updateMatrixWorld(true); land.machine.shade.turn(land.turn); gl.shadowMap.needsUpdate = true; }; choose('drill'); await rest();

  // ---- the bench and the college come later, when the reader is on the way ----
  let lab = null, labWait = null, college = null, collegeWait = null; const S = { valve: 55, H: .1, hook: 100, where: 'up', drain: true, tank: 60, m1: null, m2: null, t: { zero: 0 } };
  const setValve = () => { S.H = S.valve < 1 ? 0 : .062 + .088 * S.valve / 100; S.hook = S.H * 1000; S.tank = S.valve < 1 ? 0 : 40 + S.valve * 1.4; $('#stFlow').textContent = S.valve < 1 ? 'shut' : `head over the notch ${Math.round(S.H * 1000)} mm, flow about ${(1.417 * S.H ** 2.5 * 1000).toFixed(1)} litres a second`; lab?.update(S); };
  const needLab = () => labWait ||= import('./story-lab.js').then(async m => { const q = await m.build({ gl, lo, rest, metal, tex: K.tex }); q.update(S); weather(q.light, q.sun); gl.shadowMap.needsUpdate = true; q.far(); where = ''; await ready(q.scene); lab = q; setValve(); show(4); }).catch(e => { console.error(e); });
  const needCollege = () => collegeWait ||= import('./story-campus.js').then(async m => { const q = await m.build({ gl, lo, rest, metal, tex: K.tex }), e = env(q.light); weather(q.light, q.sun); q.scene.environment = e; q.scene.add(skyDome()); q.far(); where = ''; await ready(q.scene); q.sun.shadow.map = sun.shadow.map; college = q; lighten(); show(5); }).catch(e => { console.error(e); });
  const setGate = v => { const q = land.setGate(v / 100); $('#stGateOut').textContent = v < 2 ? 'shut' : `gate up ${q.mm} mm, about ${q.lps} litres a second`; gl.shadowMap.needsUpdate = true; }; setGate(35);
  // programs are made in the background, for the picture they will be drawn into
  const show = at => { if (off) return; const was = p; p = at; where = ''; paintNow(); p = was; where = ''; paintNow(); wake(); }; // drawn once out of sight, so that nothing is left to send while the reader scrolls
  const ready = async s => { try { gl.setRenderTarget(lo ? null : lens.main); await gl.compileAsync(s, cam); } catch (e) { } gl.setRenderTarget(null); };

  // ---- size and quality ----
  const cp = new T.Vector3(), ct = new T.Vector3(), a1 = new T.Vector3(), a2 = new T.Vector3(); let p = P.place(), W = 0, H = 0, still = P.still, raf = 0, seen = true, last = 0, touched = performance.now(), mx = 0, my = 0, sx = 0, sy = 0, where = '', level = 0, tried = -1, capped = false, top = false, rise = false, good = 0, times = [], tick = 0, fresh = true, gone = 0, forced = 0, shoot = null;
  const ratio = () => { if (forced) return forced; const q = Math.min(devicePixelRatio || 1, lo ? 2 : 1.5, Math.sqrt((lo ? 1.5e6 : weak ? 1.4e6 : 2.3e6) / (W * H))); return Math.max(Math.min(q, .7), q * [1, 1, .82, .68, .6][level]); }, lighten = () => { const k = [1, 1, 1, .75, .55][level]; thin(scene, k); if (college) thin(college.scene, k); fit(); };
  const size = () => { const w = P.stage.clientWidth, h = P.stage.clientHeight; if (w === W && h === H && W) return; W = w; H = h; fit(); }, fit = () => { gl.setPixelRatio(ratio()); gl.setSize(W, H, false); gl.getDrawingBufferSize(a1.isVector2 ? a1 : px); A.uPix.value.copy(px); lo ? lens.size(px.x >> 1, px.y >> 1) : lens.size(px.x, px.y); land.mirror.size(px.x, px.y); }, px = new T.Vector2();
  // slow (under 28 pictures a second)? leave out the contact shade, then draw fewer and fewer points. At about 30 a second the limit may be the
  // device itself (power saving): try one step to fewer points, and go back for good if that does not help. After a while at full speed try the better picture once more
  const judge = ms => { times.push(ms); if (times.length < 24) return; const q = times.slice(4).sort((a, b) => a - b)[10], was = tried; times = []; tried = -1;
    if (was >= 0 && q > 25 && q < 37) { level = was; capped = true; return lighten(); }
    if (rise && q > 22) { rise = false; top = true; level++; return lighten(); } rise = false;
    if (q > 36 && level < 4) { level += lo && !level ? 2 : 1; good = 0; lighten(); } else if (q > 25 && level < 2 && !capped) { tried = level; level = 2; good = 0; lighten(); } else if (q < 18 && level > 0 && !top && ++good > 5) { good = 0; rise = true; level--; lighten(); } };

  // ---- drawing ----
  const put = (s, o) => { const q = { ...LOOK, ...o, shade: o.reach && !lo && level < 1 ? [o.reach, .7, 15] : null, still }; if (shoot) return shoot(s, cam, q, lens); if (!lo) return lens.draw(s, cam, q); grade(q); if (s === scene && p < .8) { lens.draw(s, cam, { ...q, glow: .05 }); gl.autoClear = false; gl.clearDepth(); A.uDirect.value = 1; gl.render(side, cam); gl.autoClear = true; } else { A.uDirect.value = 1; gl.setRenderTarget(null); gl.render(s, cam); } A.uDirect.value = 0; };
  const box = (c, b, far = 60) => { sun.target.position.set(...c); sun.target.updateMatrixWorld(); sun.position.copy(sun.target.position).addScaledVector(A.uSun.value, far); Object.assign(sun.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 1, far: far * 2.4 }); sun.shadow.camera.updateProjectionMatrix(); gl.shadowMap.needsUpdate = true; };
  function paintNow() {
    size(); const i = Math.min(2, Math.floor(p)), f = p - i, t = P.ease(clamp((f - .2) / .6)), tall = W / H < 1, push = (x, y) => tall ? cam.setViewOffset(W, H, 0, H * (.2 + y), W, H) : cam.setViewOffset(W, H, -W * x, -H * y, W, H); cam.aspect = W / H;
    P.dark.style.opacity = Math.max(1 - Math.min(1, Math.abs(p - 3.5) / .14), 1 - Math.min(1, Math.abs(p - 4.5) / .14), p > 3.5 && p < 4.5 && !lab ? 1 : 0, p >= 4.5 && !college ? 1 : 0).toFixed(3); if (!warm) { if (p > 1.6) needLab(); if (p > 2.6) needCollege(); }
    for (const [q, name, from] of [[lab, 'lab', 3.5], [college, 'college', 4.5]]) if (p >= from && (from > 4 || p < 4.5)) { if (!q) return; if (where !== name) { where = name; weather(q.light, q.sun); gl.shadowMap.needsUpdate = true; } q.view(cam, { k: P.ease(clamp((p - from) * (from > 4 ? 2 : 1))), tall, W, H, sx, sy }); return put(q.scene, q.look); }
    const A0 = POSE[i], B0 = POSE[i + 1], [d0, d1, dk] = day(p), key = p.toFixed(4) + kind; if (where !== key) { where = key; weather(between(d0, d1, dk), sun); if (lo) { weather(between(d0, d1, dk), sun2); sun2.position.copy(A.uSun.value); } const n = SKIES.length; scene.environment = d1 === WORK ? SKIES[dk > .75 ? n - 1 : dk > .25 && !lo ? n - 2 : nS] : SKIES[Math.round(dk * nS) + (d0 === WATERS ? nS : 0)]; land.gap.visible = p >= .62; land.trees.k.value = d0 === WATERS ? 1 : dk; const c = BOX[i].map((v, j) => mix(v, BOX[i + 1][j], t)); if (!lo || t === 0 || t === 1 || !(tick % 3)) box(c, c[3]); }
    const At = tall && A0[4] || A0, Bt = tall && B0[4] || B0; cp.copy(a1.set(...At[0])).lerp(a2.set(...Bt[0]), t); ct.copy(a1.set(...At[1])).lerp(a2.set(...Bt[1]), t); cp.y += Math.sin(t * PI) * RISE[i];
    // the drop swells, lets go and falls; the eye follows it a little way, then draws back
    const fall = clamp((p - .2) / .26), y = near.hang - (near.hang - .004) * fall * fall, swell = 1 + .05 * Math.sin(A.uT.value * 1.3) * (fall ? 0 : 1) * (still ? 0 : .35); near.drop.position.set(TIP.x, y, TIP.z); near.drop.scale.set(near.R * (2 - swell), near.R * swell, near.R * (2 - swell)); near.drop.visible = fall < 1; near.visible = p < .62; if (i === 0 && fall > 0 && t < 1) { const w = Math.min(1, fall * 1.5) * (1 - t) ** 3; ct.y = mix(ct.y, y + .006, w * .8); }
    const k = Math.max(.02, cp.distanceTo(ct)); cp.x += sx * .05 * k * (p < .5 ? .5 : 1); cp.y += sy * .02 * k * (p < .5 ? .4 : 1); const zoom = mix(A0[2], B0[2], t); cam.fov = tall ? Math.min(62, zoom * 1.5) : zoom; cam.near = p < .8 ? .02 : .1; cam.far = 2000; cam.position.copy(cp); cam.lookAt(ct); push(mix(A0[3].x, B0[3].x, t), i === 0 ? (1 - t) * (tall ? .075 : -.02) : 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const a = { ...LOOK, ...A0[3] }, b = { ...LOOK, ...B0[3] }, o = {}; for (const e in a) o[e] = mix(a[e], b[e], t); o.focus = a.focus * (b.focus / a.focus) ** t;
    if (!lo && p > 1.3 && p < 2.7) land.mirror.draw(scene, cam, land.unseen ||= (() => { const a = [...land.waters]; scene.traverse(o => { if (o.userData.all) a.push(o); }); return a; })()); put(scene, o);
  }
  function loop(now) {
    raf = 0; if (off || !seen || document.hidden) return; const gap = now - last, dt = Math.min(.05, gap / 1000 || .016), want = still ? Math.round(P.place()) : P.place(), moving = Math.abs(want - p) > .0004 || Math.abs(mx - sx) + Math.abs(my - sy) > .002; if (still && !fresh && want === p) return; if (!still && gap < 10.5) { raf = requestAnimationFrame(loop); return; } tick++; if (!moving && !still && gap < 30) { raf = requestAnimationFrame(loop); return; }
    if (moving && gap < 1000 && where !== 'lab') judge(gap); last = now; fresh = false; if (still || Math.abs(want - p) > 1.6) p = want; else p += (want - p) * (1 - Math.exp(-dt / (lo ? .07 : .13))); sx += (mx - sx) * (1 - Math.exp(-dt / .35)); sy += (my - sy) * (1 - Math.exp(-dt / .35)); if (!still) A.uT.value += dt; paintNow(); if (!still && now - touched < 20000) raf = requestAnimationFrame(loop);
  }
  function wake(e) { touched = performance.now(); if (e?.type !== 'scroll') fresh = true; if (!raf && !off) raf = requestAnimationFrame(loop); }

  // ---- hands on ----
  const on = (el, e, f) => el.addEventListener(e, f, { signal: stop.signal, passive: true });
  on($('#stGate'), 'input', e => { setGate(+e.target.value); wake(); }); on($('#stValve'), 'input', e => { S.valve = +e.target.value; setValve(); gl.shadowMap.needsUpdate = true; wake(); }); on($('#stTurn'), 'input', e => { turned = +e.target.value; spin(); wake(); });
  on($('#stPick'), 'click', e => { const b = e.target.closest('[data-m]'); if (!b) return; choose(b.dataset.m); $('#stMach').textContent = SAY[kind][0]; $('#stDoes').textContent = SAY[kind][1]; for (const x of $('#stPick').children) x.setAttribute('aria-pressed', x === b); where = ''; wake(); });
  on(window, 'scroll', wake); on(window, 'resize', wake); on(document, 'visibilitychange', wake); if (matchMedia('(pointer:fine)').matches) on(window, 'pointermove', e => { if (still) return; mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; wake(); }); else on(window, 'touchstart', wake);
  const io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; clearTimeout(gone); if (seen) wake(); else if (lo) gone = setTimeout(() => { if (!off) { end(); P.rest(); } }, 45000); }, { rootMargin: '-80px 0px 0px' }); io.observe(P.stage);
  const end = () => { off = true; clearTimeout(gone); cancelAnimationFrame(raf); stop.abort(); io.disconnect(); canvas.remove(); lens.dispose(); doneWithSkies(gl); gl.dispose(); gl.forceContextLoss(); }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (off) return; end(); P.lost(); });

  // ---- first picture ----
  P.stage.prepend(canvas); size(); setValve(); weather(FIELD, sun); scene.environment = SKIES[0]; box(BOX[0], 13); near.visible = false; scene.updateMatrixWorld(); await ready(scene); if (off) return null; if (lo) await ready(side); near.look(gl, scene, V([-.045, .012, -.2]).normalize(), lo ? 384 : 768); near.visible = true;
  for (const q of [1, 2, 3]) { p = q; where = ''; paintNow(); await rest(); if (off) return null; } warm = false; where = '';
  p = still ? Math.round(P.place()) : P.place(); paintNow(); P.stage.classList.add('on'); wake(); setTimeout(() => { if (!off) needLab().then(() => off || needCollege()); }, 2500);
  if (ask.has('test')) window.st = { T, A, gl, scene, cam, lens, POSE, FIELD, WATERS, WORK, LOOK, land, near, get college() { return college; }, get lab() { return lab; }, get level() { return level; }, async show(q, time) { off = true; cancelAnimationFrame(raf); if (q > 3.4) await needLab(); if (q > 4.4) await needCollege(); if (time != null) A.uT.value = time; p = q; where = ''; paintNow(); return gl.info.render.triangles; }, paint: () => { paintNow(); }, set shoot(f) { shoot = f; }, sharp(k) { forced = k; fit(); }, sun, metal, K, env, needLab, needCollege, go() { off = false; wake(); }, end };
  return { calm(v) { still = v; mx = my = 0; wake(); } };
}

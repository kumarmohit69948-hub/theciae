// Every picture on the pages, with the place, camera and light it was taken with. PROJECT.md says how to use it.
//   const P = await import('./scripts/pictures/shots.js'); await P.take('fmpe'); await P.take('labs')
import './studio.js';
const S = studio, n = 48;
const lab = () => st.needLab(), college = () => st.needCollege();
const SHOTS = {
  // ---- from the front page story ----
  wide: () => S.snap('wide', { p: 0, t: 3, w: 1920, h: 1080, n }),
  tall: () => S.snap('tall', { p: 0, t: 3, w: 375, h: 812, k: 2, n }),
  field: () => S.snap('field', { p: 1, t: 3, w: 1920, h: 860, n }), // then crop 1780 x 796 from (140, 44)
  fmpe: () => S.snap('fmpe', { p: 2, n, cam: [[6.7, 1.35, -4.1], [2.25, .98, -8.2], 33], box: [2.15, 0, -8.6, 7], look: { focus: 6.2, blur: .006, far: 1, exposure: .84, contrast: 1.5, colour: 1.32, reach: .25 } }),
  ide: () => S.snap('ide', { p: 2, n, cam: [[-8.35, 1.75, -.1], [-11.75, .42, -3.75], 36], box: [-11.5, 0, -3.5, 7], look: { focus: 4.9, blur: .005, far: 1 } }),
  labs: async () => { await lab(); return S.snap('labs', { p: 4, n, cam: [[3.75, 1.66, 3.95], [-.02, 1.02, .02], 27], look: { focus: 5.4, blur: .004 } }); },
  campus: async () => { await college(); return S.snap('campus', { p: 5, n, w: 1920, h: 1080 }); },
  bss: async () => { await college(); return S.snap('bss', { p: 5, n, cam: [[9, 2.2, 16], [0, 13.5, -1], 30], look: { focus: 22, blur: .001 } }); },
  evening: async () => {
    await college(); const c = st.college; let was = null;
    const low = { ...c.light, sun: [.80, .15, .46], col: '#FFB274', power: 15, zen: [.16, .26, .62], hor: [1.55, 1.12, .82], warm: [3.0, 1.7, .8], air: [.0012, .0006, .35, 1] };
    return S.snap('evening', { p: 5, n, w: 1920, h: 900, set: s => { was = s.environment; S.weather(low, c.sun); s.environment = st.env(low); }, undo: () => { c.scene.environment = was; }, look: { exposure: .92, contrast: 1.45, colour: 1.3 } });
  },
  // solar panels for the pump, and a wind pump behind them
  ree: async () => {
    const day = { ...st.WATERS, sun: [.62, .52, .58], air: [.0008, .0012, .3, 1], land: '#6A5840', landk: .5 }, a = S.solar(), b = S.solar(), w = S.windpump(), hid = []; let was = null;
    a.position.set(16.6, 0, -7.4); b.position.set(22.7, 0, -7.4); w.position.set(8.6, 0, -25); w.rotation.y = .55; w.rotor.rotation.z = .1; st.scene.add(a, b, w);
    const r = await S.snap('ree', { p: 2, n, cam: [[12.4, 1.5, -.2], [15.6, 2.5, -9.2], 46], box: [17, 1, -8, 14], set: s => { was = s.environment; S.weather(day, st.sun); s.environment = st.env(day); s.traverse(o => { if (o.userData.all && o.visible) { const c = o.boundingSphere.center; if (c.x > 8.5 && c.x < 22 && c.z < -8 && c.z > -22) { hid.push(o); o.visible = false; } } }); }, look: { focus: 8.5, blur: .003, far: .5, exposure: .84, contrast: 1.5, colour: 1.3 } });
    for (const o of hid) o.visible = true; st.scene.environment = was; st.scene.remove(a, b, w); return r;
  },
  // a dumpy level on the headland
  swce: async () => {
    const l = await S.level(); l.g.position.set(9.6, .01, -1.2); l.g.rotation.y = .9; l.staff.position.set(-9, 0, 3); st.scene.add(l.g);
    const r = await S.snap('swce', { p: 2, n: 96, cam: [[11.6, 1.62, .95], [9.45, 1.36, -1.35], 31], box: [9.6, 0, -1.2, 6], look: { focus: 3.1, blur: .011, far: 1, exposure: .84, contrast: 1.5, colour: 1.3 } }); st.scene.remove(l.g); return r;
  },
  // ---- rooms (rooms.js) ----
  pfe: () => { const dish = (at, g, lid) => ({ m: 22, lm: 6, M: 13, g, f: 0, char: 0, hot: 1, wet: 0, lid, at }); return S.indoors('pfe', 'moisture', { n, set: q => q.update({ dish: { A: dish('oven', 5, false), B: dish('scale', 5, true) }, ground: true, temp: 131, mins: 0, cur: 'A', t: { M: 13 } }), cam: [[.95, 1.5, 2.0], [.1, 1.16, 0], 36], look: { focus: 2.2, blur: .006, far: 1, exposure: 1.16, contrast: 1.45, colour: 1.25 } }); },
  library: () => S.indoors('library', 'library', { n, cam: [[-.95, 1.42, 1.95], [.35, .98, -.1], 38], look: { focus: 1.75, blur: .006, far: 1, exposure: 1.1 } }),
  exams: () => S.indoors('exams', 'desks', { n, cam: [[-.75, 1.5, 5.6], [.35, 1.02, 0], 38], look: { focus: 3.2, blur: .003, far: 1, exposure: 1.12 } }),
  // the picture shown with a shared link: the field with the name on it
  share: async () => {
    const icon = new Image(); icon.src = 'assets/icon.svg'; await icon.decode(); await document.fonts.load('700 100px "DM Sans"'); await document.fonts.load('500 40px "DM Sans"');
    return S.snap('share', { p: 1, t: 3, w: 1200, h: 630, k: 2, n, over: (g, w, h) => {
      const k = w / 1200, q = g.createLinearGradient(0, 0, 760 * k, 0); q.addColorStop(0, 'rgba(9,20,15,.74)'); q.addColorStop(.55, 'rgba(9,20,15,.58)'); q.addColorStop(1, 'rgba(9,20,15,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.letterSpacing = -3 * k + 'px'; g.font = `700 ${92 * k}px "DM Sans"`; ['Free', 'agricultural', 'engineering', 'notes'].forEach((t, i) => g.fillText(t, 64 * k, (196 + i * 90) * k));
      g.letterSpacing = '0px'; g.font = `500 ${31 * k}px "DM Sans"`; g.fillText('Syllabus, virtual labs, ICAR-NET practice papers', 66 * k, 536 * k); g.drawImage(icon, 64 * k, 54 * k, 46 * k, 46 * k); g.font = `700 ${34 * k}px "DM Sans"`; g.fillText('theciae.com', 124 * k, 89 * k);
    } });
  },
};
export const names = Object.keys(SHOTS);
export const take = name => SHOTS[name]();

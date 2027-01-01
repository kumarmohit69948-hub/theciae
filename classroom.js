// 3D classroom. Courses come from courses.json, mtech.json and the live list of uploaded files,
// so a new course or a new PDF gets its room without any change here.
import { deptOf as campusDept } from './college.js';
import { createRoom, MODELS, DESKS, W, D } from './classroom-3d.js';
import { guestFor } from './classroom-guests.js';
import { LABS, suited, num } from './classroom-labs.js';
import { MATES, words, pick, pieces, plan as lessonPlan, makeQ, terms, hint, reply, aloud } from './classroom-teach.js';
import * as pdfjsLib from './vendor/pdfjs/pdf.min.js';
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;

const REPO = 'kumarmohit69948-hub/theciae', FILES_KEY = 'theciae-files-v3';   // same cache as the homepage
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const urls = p => ['/' + enc(p), `https://cdn.jsdelivr.net/gh/${REPO}@main/${enc(p)}`, `https://raw.githubusercontent.com/${REPO}/main/${enc(p)}`];
const label = f => f.split('/').pop().replace(/\.pdf$/i, '');
const word = c => c.net ? 'Topic' : 'Lecture';

// ---------- courses ----------
let courses = [], course = null, lec = null, file = null;
async function fileList() {
  try { const c = JSON.parse(sessionStorage.getItem(FILES_KEY)); if (c && Array.isArray(c.files)) return c; } catch (e) {}
  const keep = o => { try { sessionStorage.setItem(FILES_KEY, JSON.stringify(o)); } catch (e) {} return o; };
  try { const r = await fetch('/api/files'); if (r.ok) { const o = await r.json(); if (o.files && o.files.length) return keep(o); } } catch (e) {}
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`);
    if (r.ok) {
      const t = (await r.json()).tree.filter(e => e.path.startsWith('courses/'));
      return keep({ branch: 'main', files: t.filter(e => e.type === 'blob' && !/(\.gitkeep|README\.md)$/.test(e.path)).map(e => e.path), dirs: t.filter(e => e.type === 'tree').map(e => e.path) });
    }
  } catch (e) {}
  return { files: [], dirs: [], failed: true };
}
let listFailed = false;
async function loadCourses() {
  const get = f => fetch(f).then(r => r.json()).catch(() => []);
  const [ug, pg, list] = await Promise.all([get('courses.json'), get('mtech.json'), fileList()]);
  listFailed = !!list.failed;
  const by = new Map();
  for (const [data, net] of [[ug, false], [pg, true]]) for (const s of data) for (const c of s.courses)
    by.set(c.code, { code: c.code, title: c.title, group: s.section.replace('M.Tech / ICAR-NET — ', ''), net, lectures: c.lectures.map(l => ({ n: l.n, t: l.t, files: [] })), extra: [] });
  // a course folder is any "CODE - Title" folder; one that is not in the syllabus files yet still gets a room
  for (const p of [...(list.dirs || []), ...list.files]) {
    const seg = p.split('/'); let i = -1;
    for (let k = 2; k < Math.min(seg.length, 4); k++) if (by.has(seg[k].split(' - ')[0].trim())) { i = k; break; }
    if (i < 0) {
      for (let k = 2; k < Math.min(seg.length, 4); k++) {
        const m = seg[k].match(/^([A-Z]{2,5}[-\w.]*) - (.+)$/);
        if (m && !/\.\w{2,4}$/.test(seg[k])) { by.set(m[1], { code: m[1], title: m[2], group: seg[1].replace(/^M\.Tech - /, ''), net: /^M\.Tech/.test(seg[1]), lectures: [], extra: [] }); i = k; break; }
      }
      if (i < 0) continue;
    }
    const c = by.get(seg[i].split(' - ')[0].trim()), sub = seg[i + 1], n = parseInt(sub, 10), isFile = /\.\w{2,5}$/.test(seg[seg.length - 1]) && list.files.includes(p);
    let l = isNaN(n) || (isFile && seg.length === i + 2) ? null : c.lectures.find(x => x.n === n);
    if (!l && !isNaN(n) && !(isFile && seg.length === i + 2)) { l = { n, t: sub.replace(/^\d+\s*-\s*/, ''), files: [] }; c.lectures.push(l); c.lectures.sort((a, b) => a.n - b.n); }
    if (!isFile) continue;
    if (seg.length === i + 2 && /^quiz\.json$/i.test(sub)) c.quiz = p;
    else if (seg.length === i + 2 && /^flashcards\.json$/i.test(sub)) c.cards = p;
    else (l ? l.files : c.extra).push(p);
  }
  courses = [...by.values()];
  for (const c of courses) c.notes = c.extra.length + c.lectures.reduce((a, l) => a + l.files.length, 0);
}
async function json(path) { for (const u of urls(path)) try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) {} throw new Error('not loaded'); }

// ---------- the room ----------
const canvas = $('#gl');
let room = null;
try { room = createRoom(canvas); } catch (e) { console.warn(e); }
if (!room) document.body.classList.add('nogl');
const cam = { pos: [0, 1.62, 5.4], yaw: 0, pitch: -.03, fov: 1, lift: 0 };
// what the people in the room are doing; classroom-3d.js moves them to match
const cast = { mark: 'home', look: 'class', aim: null, speaker: -2, hands: [], party: false };
let dirty = true, move = null, place = 'seat', keys = new Set(), last = 0;
const small = () => innerWidth <= 900;
const BY = 2.02, BH = 2.2, BZ = -D + .05;      // board centre height, height, depth
const PAGE_H = 2.04;

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function wrap(g, text, x, y, w, lh, max) {
  const out = []; let line = '';
  for (const t of String(text).split(/\s+/)) { const n = line ? line + ' ' + t : t; if (g.measureText(n).width > w && line) { out.push(line); line = t; } else line = n; }
  out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/[\s;,.]*\S*$/, '') + '…'; }
  out.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + out.length * lh;
}
const front = (cx, cy, w, h, z) => ({ o: [cx - w / 2, cy + h / 2, z], u: [w, 0, 0], v: [0, -h, 0], n: [0, 0, 1] });
const right = (cz, cy, w, h) => ({ o: [W - .03, cy + h / 2, cz - w / 2], u: [0, 0, w], v: [0, -h, 0], n: [-1, 0, 0] });
const back = (cx, cy, w, h, z) => ({ o: [cx + w / 2, cy + h / 2, z], u: [-w, 0, 0], v: [0, -h, 0], n: [0, 0, -1] });

// chalk dust left by the duster
function slate(g, w, h) {
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,.05)'); v.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = (i * 397) % w, y = (i * 211) % h, r = 150 + i % 5 * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(235,240,225,${.02 + i % 4 * .008})`); q.addColorStop(1, 'rgba(235,240,225,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
}
let ink = null;   // chalk being written: rows shown so far
function drawBoard(instant) {
  if (!room) return;
  const [c, g] = cv(2048, 751);
  g.fillStyle = '#24483b'; g.fillRect(0, 0, 2048, 751);
  slate(g, 2048, 751);
  g.fillStyle = '#f3f2e6'; g.textBaseline = 'top';
  if (chalk) {
    // text goes on its own see-through sheet, in even rows, so it can appear as it is written
    const [k, p] = cv(2048, 751), long = chalk.t.length > 130, rh = long ? 92 : 118, x = chalk.x || 110; p.textBaseline = 'top';
    p.fillStyle = '#e8dd8a'; p.font = '600 50px "DM Sans"'; p.fillText(chalk.h, x, 40);
    p.fillStyle = '#fbfaf0'; p.font = chalk.f ? '600 94px "DM Sans"' : `italic 600 ${long ? 68 : 88}px "DM Sans"`;
    const end = Math.round((wrap(p, chalk.t, x, rh + 8, 1940 - x, rh, long ? 5 : 4) - rh - 8) / rh) + 1; let rows = end;
    if (chalk.a) { p.fillStyle = '#e8dd8a'; p.font = `600 ${long ? 58 : 70}px "DM Sans"`; wrap(p, chalk.a, x, rh * end + 14, 1940 - x, rh, 1); rows++; }
    const from = chalk.a ? end : 0; ink = calm || instant ? null : { r: from, to: rows };
    room.panel('ink', { ...front(0, BY, 6, BH, BZ + .004), glow: .7, decal: true, hidden: false, rows: 751 / rh, reveal: ink ? from : undefined }, k); if (ink) scratch((rows - from) * .55);
  } else { ink = null; if (room.inked) room.panel('ink', { hidden: true }); if (course) {
    const slim = !!file, w = slim ? 400 : 1500; g.fillStyle = '#e8dd8a'; g.font = '600 34px "DM Sans"'; g.fillText(course.code + (lec ? `, ${word(course)} ${lec.n}` : ''), 50, 46);
    g.fillStyle = '#f3f2e6'; g.font = `italic 500 ${slim ? 44 : 58}px "DM Sans"`;
    let y = wrap(g, lec ? lec.t : course.title, 50, 100, w, slim ? 52 : 68, slim ? 5 : 5);
    g.strokeStyle = 'rgba(243,242,230,.6)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(52, y + 14); g.quadraticCurveTo(200, y + 6, 340, y + 16); g.stroke();
    if (K && K.heads.length) { g.font = '500 30px "DM Sans"'; y += 44; const H = K.heads.slice(-(lec && lec.t.length > 60 ? 2 : 3)); H.forEach((t, i) => { if (y > 680) return; g.fillStyle = i === H.length - 1 ? '#e8dd8a' : '#c8dccd'; y = wrap(g, t, 50, y, w, 36, 2) + 14; }); }
    if (!file) { g.font = '500 38px "DM Sans"'; g.fillStyle = '#c8dccd'; wrap(g, listFailed ? 'The list of notes could not be loaded. Check your connection and reload.' : 'Notes for this one are coming soon. Pick another from the lecture plan on the right-hand wall.', 56, y + 48, 1300, 50, 3); }
  } else { g.font = 'italic 500 104px "DM Sans"'; g.fillText('Welcome to class.', 120, 210); g.font = '500 46px "DM Sans"'; g.fillStyle = '#c8dccd'; g.fillText('Choose a course to begin.', 126, 360); } }
  if (chalk) room.inked = true;
  room.panel('board', { ...front(0, BY, 6, BH, BZ), hit: true, glow: .45 }, c); dirty = true;
}
const poster = (id, geo, w, h, paint) => { if (!room) return; const [c, g] = cv(w, h); g.textBaseline = 'top'; paint(g, w, h); room.panel(id, { ...geo, hit: true }, c); dirty = true; };
function drawPlan() {
  poster('plan', right(-2.5, 1.85, 1.75, 2.1), 1000, 1200, (g, w, h) => {
    g.fillStyle = '#fffefa'; g.fillRect(0, 0, w, h); g.fillStyle = '#10362b'; g.fillRect(0, 0, w, 150);
    g.fillStyle = '#fff'; g.font = '600 68px "DM Sans"'; g.fillText('Lecture plan', 50, 36);
    if (!course) return;
    const done = load('theciae-progress', {})[course.code] || {}, L = course.lectures, at = Math.max(0, L.indexOf(lec)), s = Math.max(0, Math.min(at - 4, L.length - 11));
    L.slice(s, s + 11).forEach((l, i) => {
      const y = 172 + i * 91;
      if (l === lec) { g.fillStyle = '#f2b233'; g.fillRect(24, y - 8, w - 48, 86); }
      g.fillStyle = done[l.n] ? '#1e6b4e' : '#12271e'; g.font = '700 38px "DM Sans"'; g.fillText(done[l.n] ? '✓' : String(l.n), 46, y + 14);
      g.fillStyle = l.files.length ? '#12271e' : '#7d8a82'; g.font = '500 32px "DM Sans"'; wrap(g, l.t, 124, y, w - 180, 37, 2);
    });
  });
}
function drawPosters() {
  const two = (id, z, bg, fg, h1, t, ok) => poster(id, right(z, 1.8, 1.5, 1.5), 760, 760, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '600 104px "DM Sans"'; g.fillText(h1, 56, 60);
    g.font = '500 44px "DM Sans"'; wrap(g, ok ? t : 'Not added for this course yet.', 60, 210, w - 120, 58, 4);
    g.globalAlpha = .9;
    if (id === 'cards') for (const [x, y, a] of [[250, 590, -.16], [370, 580, .02], [500, 590, .17]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fffefa'; g.strokeStyle = fg; g.lineWidth = 5; g.beginPath(); g.roundRect(-85, -115, 170, 230, 14); g.fill(); g.stroke(); g.restore(); }
    else for (let i = 0; i < 4; i++) { g.strokeStyle = fg; g.lineWidth = 6; g.beginPath(); g.arc(90, 480 + i * 66, 20, 0, 7); g.stroke(); if (i === 2) { g.beginPath(); g.arc(90, 480 + i * 66, 11, 0, 7); g.fill(); } g.fillRect(140, 474 + i * 66, [380, 300, 440, 250][i], 12); }
  });
  two('cards', .1, '#f2b233', '#12271e', 'Flashcards', 'Recall it before you flip it.', !course || course.cards);
  two('quiz', 2.2, '#b9482e', '#fffefa', 'Quiz', 'Test yourself on this course.', !course || course.quiz);
  poster('courses', back(.6, 1.8, 2.6, 1.3, D - .06), 1200, 600, (g, w, h) => {
    g.fillStyle = '#10362b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2b233'; g.font = '600 100px "DM Sans"'; g.fillText('All courses', 70, 90);
    g.fillStyle = '#fff'; g.font = '500 48px "DM Sans"'; wrap(g, `${courses.length} classrooms. Tap here to change room.`, 74, 250, w - 150, 64, 3);
  });
}
function drawScenery() {
  if (!room) return;
  const [c, g] = cv(2048, 640), sky = g.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, '#8cc3e6'); sky.addColorStop(1, '#e9f3ec');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 640);
  for (const [x, y, s] of [[300, 90, 1], [900, 60, 1.3], [1500, 110, .9], [1850, 60, 1]]) { g.fillStyle = 'rgba(255,255,255,.75)'; for (const [a, b, r] of [[0, 0, 34], [40, -12, 44], [90, 0, 36], [45, 12, 40]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s * 1.5, r * s * .7, 0, 0, 7); g.fill(); } }
  for (const [col, base, amp, f] of [['#a9c3a5', 270, 34, .004], ['#7fa673', 305, 18, .007]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, base - Math.sin(x * f) * amp - Math.sin(x * f * 2.7) * amp * .4); g.lineTo(2048, 640); g.fill(); }
  g.fillStyle = '#8fb04e'; g.fillRect(0, 330, 2048, 310);
  for (let i = -40; i < 80; i++) { g.fillStyle = i % 2 ? '#7a9d3f' : '#a5bf5a'; g.beginPath(); g.moveTo(1024 + i * 22, 330); g.lineTo(1024 + i * 22 + 11, 330); g.lineTo(1024 + i * 120 + 60, 640); g.lineTo(1024 + i * 120, 640); g.fill(); }
  for (let i = 0; i < 16; i++) { const x = (i * 263) % 2048, r = 17 + i % 4 * 6; g.fillStyle = '#5c4630'; g.fillRect(x - 2, 305, 5, 30); g.fillStyle = i % 2 ? '#4c7d43' : '#5d8f4c'; g.beginPath(); g.ellipse(x, 300 - r * .4, r, r * 1.15, 0, 0, 7); g.fill(); }
  room.panel('out', { o: [-W - 7, 6.2, 14], u: [0, 0, -28], v: [0, -8.75, 0], n: [1, 0, 0], glow: 1 }, c);
  const [b, k] = cv(128, 128), rg = k.createRadialGradient(64, 64, 8, 64, 64, 64); rg.addColorStop(0, 'rgba(30,18,8,.42)'); rg.addColorStop(.55, 'rgba(30,18,8,.26)'); rg.addColorStop(1, 'rgba(30,18,8,0)'); k.fillStyle = rg; k.fillRect(0, 0, 128, 128);
  room.panel('shade', { o: [0, 0, 0], u: [2.5, 0, 0], v: [0, 0, 1.9], n: [0, 1, 0], glow: 1, decal: true, many: [...DESKS.map(([x, z]) => [x - 1.25, .006, z - .65]), ...DESKS.map(([x, z]) => [x - 1.25, .007, z + .1]), [-4.7, .126, -5.7], [2.4, .126, -5.7], [-4.25, .127, -6.05]] }, b);
}
let clockAt = -1;
function drawClock() {
  const t = new Date(), m = t.getHours() * 60 + t.getMinutes(); if (!room || m === clockAt) return; clockAt = m;
  const [c, g] = cv(256, 256); g.translate(128, 128); g.fillStyle = '#2a2d2b'; g.beginPath(); g.arc(0, 0, 124, 0, 7); g.fill(); g.fillStyle = '#fffefa'; g.beginPath(); g.arc(0, 0, 110, 0, 7); g.fill();
  g.strokeStyle = '#12271e'; g.lineCap = 'round';
  const hand = (a, r0, r1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); g.stroke(); };
  for (let i = 0; i < 12; i++) hand(i * Math.PI / 6, 92, 100, i % 3 ? 4 : 9);
  hand(m / 720 * 2 * Math.PI, 0, 54, 10); hand(m % 60 / 60 * 2 * Math.PI, 0, 82, 6);
  room.panel('clock', front(3.85, 2.75, .46, .46, -D + .02), c); dirty = true;
}
setInterval(drawClock, 5000);

// ---------- pages on the board ----------
let pdf = null, page = 1, ar = .707, job = 0, cache = new Map();
const spread = () => (ar < 1 && innerWidth / innerHeight > 1 ? 2 : 1);
async function pageCanvas(doc, n) {
  const key = n; if (cache.has(key) && cache.doc === doc) return cache.get(key);
  if (cache.doc !== doc) { cache.clear(); cache.doc = doc; }
  const run = (async () => {
    const p = await doc.getPage(n), b = p.getViewport({ scale: 1 }), px = small() ? 1500 : 1800, vp = p.getViewport({ scale: px / Math.max(b.width, b.height) }), c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp }).promise; p.cleanup(); return c;
  })();
  cache.set(key, run); run.catch(() => cache.delete(key));
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return run;
}
function hidePages() { job++; placed = []; if (room) for (const id of ['p0', 'p1']) room.panel(id, { hidden: true, o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }); dirty = true; }
let pageBox = null, placed = [], chalk = null;
async function showPage(n) {
  if (!pdf) return;
  const s = spread(), mine = ++job, doc = pdf; page = Math.max(1, Math.min(n, doc.numPages)); if (s === 2 && page % 2 === 0) page--;
  info();
  if (!room) { try { const c = await pageCanvas(doc, page); if (mine === job) $('#flat').replaceChildren(c); } catch (e) {} return; }
  try {
    const list = [page]; if (s === 2 && page < doc.numPages) list.push(page + 1);
    const cs = await Promise.all(list.map(k => pageCanvas(doc, k)));
    if (mine !== job) return;
    const area = [-.96, 2.9]; let ws = cs.map(c => c.width / c.height), h = PAGE_H; const gap = .05;
    const full = s * ws[0] + (s - 1) * gap / h; h = Math.min(h, (area[1] - area[0]) / full);
    placed = []; let x = (area[0] + area[1]) / 2 - full * h / 2; pageBox = { x: x + full * h / 2, w: full * h, h };
    ['p0', 'p1'].forEach((id, i) => { if (!cs[i]) return room.panel(id, { hidden: true, o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }); room.panel(id, { ...front(x + ws[i] * h / 2, BY, ws[i] * h, h, BZ + .03), hidden: false, hit: true, glow: .93, alpha: 1 }, cs[i]); placed[i] = { x, w: ws[i] * h, h, top: BY + h / 2 }; x += ws[i] * h + gap; });
    dirty = true; if (place === 'board') go('board');
    for (const k of [page + s, page + s + s - 1]) if (k <= doc.numPages) pageCanvas(doc, k).catch(() => {});
  } catch (e) { if (mine === job) { console.warn(e); say('This page could not be drawn. Try “Read full size”.'); } }
}
// every note in teaching order; "next" at the end of one opens the following one
const playlist = () => [...course.lectures.flatMap(l => l.files.filter(f => /\.pdf$/i.test(f)).map(f => ({ l, f }))), ...course.extra.filter(f => /\.pdf$/i.test(f)).map(f => ({ l: null, f }))];
const beside = d => { if (!course) return null; const p = playlist(); let i = p.findIndex(x => x.f === file); if (i < 0) { const n = lec ? lec.n : 0; return d > 0 ? p.find(x => x.l && x.l.n > n) : p.filter(x => x.l && x.l.n < n).pop(); } return p[i + d]; };
function info() {
  const s = spread(), end = pdf ? Math.min(page + s - 1, pdf.numPages) : 0;
  $('#pageInfo').textContent = pdf ? `Page ${page}${end > page ? '–' + end : ''} of ${pdf.numPages}` : file ? 'Opening…' : 'No notes yet';
  const more = pdf && end < pdf.numPages, less = pdf && page > 1;
  $('#next').disabled = !more && !beside(1); $('#prev').disabled = !less && !beside(-1);
  $('#next').setAttribute('aria-label', more ? 'Next page' : 'Next notes'); $('#prev').setAttribute('aria-label', less ? 'Previous page' : 'Previous notes');
  $('#read').disabled = !file; $('#play').disabled = !pdf;
}
function turn(d) {
  const s = spread(); if (lab) close();
  if (pdf && (d > 0 ? page + s <= pdf.numPages : page > 1)) return showPage(page + d * s);
  const b = beside(d); if (b) attend(b.l, b.f);
}
let opening = 0, guest, task = null;
const PORTRAYAL = 'A classroom character. The words are written by theciae from the historical record; they are not quotations.';
function setGuest() {
  const g = guestFor((lec ? lec.t : '') + ' ' + (file ? label(file) : ''), course.title); $('#goGuest').hidden = !g;
  if (g === guest) return; guest = g; if (!room) return; room.setTeacher(g ? g.look : {});
  const [c, k] = cv(900, 180); k.fillStyle = '#fffefa'; k.fillRect(0, 0, 900, 180); k.fillStyle = '#12271e'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '600 74px "DM Sans"'; k.fillText(g ? g.name : 'Class teacher', 450, 68, 840); k.fillStyle = '#4c6156'; k.font = '500 44px "DM Sans"'; k.fillText(g ? `${g.years}, ${g.who}` : 'theciae', 450, 138, 840);
  room.panel('plate', { ...front(-3.6, 1.04, 1.1, .22, -4.38), glow: .3 }, c); dirty = true;
}
async function attend(l, f, then) {
  stopClass(); lec = l; file = f === undefined ? (l && l.files.find(x => /\.pdf$/i.test(x))) || null : f; if (pdf) pdf.destroy(); else if (task) task.destroy(); pdf = task = null; pageBox = null; job++; const mine = ++opening;
  setGuest(); hidePages(); drawBoard(); drawPlan(); info(); say('');
  $('#roomTitle').textContent = `${course.code} ${course.title}`; $('#roomSub').textContent = lec ? `${word(course)} ${lec.n}: ${lec.t}` : file ? label(file) : course.group;
  document.title = `${course.title} | 3D Classroom | theciae`; $('#leaveRoom').href = `map.html#at=${campusDept(course.code)}&room=${encodeURIComponent(course.code)}`;
  history.replaceState(null, '', `?course=${encodeURIComponent(course.code)}${lec ? '&l=' + lec.n : ''}`);
  save('theciae-classroom', { code: course.code, n: lec ? lec.n : null });
  if (mode === 'plan') plan();
  if (!file) return;
  for (const url of urls(file)) {
    try {
      const t = task = pdfjsLib.getDocument({ url, isEvalSupported: false }); let doc; try { doc = await t.promise; } catch (e) { t.destroy(); throw e; }
      if (mine !== opening) return;
      pdf = doc; const v = (await doc.getPage(1)).getViewport({ scale: 1 }); ar = v.width / v.height; await showPage(1); if (then && mine === opening && !K) then(); return;
    } catch (e) { if (mine !== opening) return; }
  }
  $('#pageInfo').textContent = 'Not opened'; say('These notes could not be opened. Check your connection and try again.');
}

// ---------- class in session ----------
// Order of a class: register, recall of earlier work, the notes in small pieces with a direct question
// after each, then missed questions again before leaving (after Rosenshine, "Principles of Instruction").
let K = null, bank = [], idf = new Map();
const LEFT = Symbol('left'), talk = window.speechSynthesis;
const voice = () => { const v = talk ? talk.getVoices() : []; return v.find(x => /en[-_]IN/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)); };
if (talk) talk.getVoices();
const wait = ms => new Promise(r => setTimeout(r, ms)), bg = p => p.catch(() => {});
let audio = null; const sound = () => { try { audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume(); return audio; } catch (e) { return null; } };
function bell() { const a = sound(); if (!a) return; const t = a.currentTime; for (const [f, v] of [[1180, .09], [1770, .05], [2650, .025]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.6); } }
// chalk on slate: short bursts of filtered noise
function scratch(sec) {
  if (!K || K.mute) return; const a = sound(); if (!a) return; const n = Math.floor(a.sampleRate * sec), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); let env = 0;
  for (let i = 0; i < n; i++) { if (i % 2600 === 0) env = Math.random() < .75 ? .4 + Math.random() * .6 : 0; d[i] = (Math.random() * 2 - 1) * env * (1 - i % 2600 / 3400); }
  f.type = 'bandpass'; f.frequency.value = 3100; f.Q.value = .8; g.gain.value = .035; s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start();
}
const store = (k, fn) => { const o = load(k, {}); fn(o); return save(k, o); };
const jot = (kind, t) => store('theciae-notebook', o => { (o[course.code] = o[course.code] || []).unshift({ n: lec ? lec.n : null, kind, t, p: pdf ? page : 0, d: Date.now() }); });

// question bank: pick the unused question that shares most of its uncommon words with some text
async function loadBank(me) {
  bank = []; idf = new Map(); if (!course.quiz) return;
  try { const d = await json(course.quiz); if (K !== me) return; bank = d.filter(q => Array.isArray(q) && Array.isArray(q[1]) && q[1][q[2]] !== undefined).map(q => ({ q: q[0], o: q[1], a: q[2], w: words(q[0] + ' ' + q[1][q[2]]) })); } catch (e) {}
  for (const b of bank) for (const w of b.w) idf.set(w, (idf.get(w) || 0) + 1);
}
function pickQ(text, need) {
  const has = new Set(words(text)); let best = null, top = need;
  for (const b of bank) { if (K.used.has(b)) continue; let hit = 0, all = 0, n = 0; for (const w of b.w) { const v = 1 / Math.sqrt(idf.get(w)); all += v; if (has.has(w)) { hit += v; n++; } } const s = all ? hit / all : 0; if (n > 1 && s >= top) { top = s; best = b; } }
  return best;
}

let sweep = null;
function point(piece) {
  cast.aim = null; sweep = null; if (!room) return;
  const r = piece && placed[piece.n - page]; if (!r) { room.panel('mark', { hidden: true, ...front(0, 0, 1, 1, 0) }); room.panel('under', { hidden: true, ...front(0, 0, 1, 1, 0) }); dirty = true; return; }
  const [x0, y0, x1, y1] = piece.b, dot = col => { const [c, g] = cv(4, 4); g.fillStyle = col; g.fillRect(0, 0, 4, 4); return c; }, fresh = !room.marked; room.marked = true;
  const X = r.x + x0 * r.w, Y = r.top - y0 * r.h, w = (x1 - x0) * r.w, h = (y1 - y0) * r.h;
  room.panel('mark', { o: [X - .012, Y + .006, BZ + .036], u: [w + .024, 0, 0], v: [0, -h - .012, 0], n: [0, 0, 1], glow: 1, alpha: piece.l ? .34 : .16, decal: true, hidden: false }, fresh ? dot('#c8e02a') : null);
  room.panel('under', { o: [X, Y, BZ + .038], u: [.001, 0, 0], v: [0, -.008, 0], n: [0, 0, 1], glow: 1, alpha: .95, decal: true, hidden: true }, fresh ? dot('#b9482e') : null);
  cast.aim = [X + .02, Y - h / 2, BZ + .04]; if (piece.l) sweep = { X, Y, w, h, l: piece.l, t0: performance.now(), T: piece.t.length * 66 / (K && K.slow ? .78 : 1) }; dirty = true;
}
// a red line runs under the words as they are read
function underline(now) { const s = sweep, f = Math.min(.999, (now - s.t0) / s.T) * s.l, i = Math.floor(f), lh = s.h / s.l; room.panel('under', { hidden: false, o: [s.X, s.Y - (i + 1) * lh + .002, BZ + .038], u: [Math.max(.002, s.w * (f - i)), 0, 0] }); if (cast.aim) cast.aim = [s.X + Math.min(.5, s.w * (f - i)), s.Y - (i + .5) * lh, BZ + .04]; dirty = true; }

// ---------- speaking ----------
// only one thing is being said (or waited for) at a time; hush() ends it at once
let current = null, sayN = 0;
function hush() { const c = current; current = null; if (talk) talk.cancel(); if (c) c(null); }
const hold = ms => new Promise(res => { hush(); const done = v => { clearTimeout(t); if (current === done) current = null; res(v); }, t = setTimeout(() => done('held'), ms); current = done; });
// true: heard, false: this device gave no sound, null: interrupted
const speak = (t, who) => new Promise(res => {
  hush(); const v = voice(); if (!v) return res(false);
  const m = who >= 0 ? MATES[who] : { p: 1, r: 1 }, u = new SpeechSynthesisUtterance(t), t0 = performance.now(); u.voice = v; u.lang = v.lang; u.pitch = m.p; u.rate = m.r * (K && K.slow ? .75 : .95);
  const done = ok => { clearTimeout(g); if (current === done) current = null; res(ok); }, g = setTimeout(() => { if (current === done) { current = null; talk.cancel(); res(false); } }, 6000 + t.length * 190);   // some browsers never report the end
  u.onend = () => done(t.length < 25 || performance.now() - t0 > t.length * 12); u.onerror = () => done(false);   // "finished" at once means nothing was heard
  current = done; speak.now = u; talk.speak(u);
});
const must = me => { if (K !== me) throw LEFT; };
// {n} is the student's name: always shown, but spoken only by a voice that works on the device itself
const named = (t, n) => { t = n ? t.replace(/\{n\}/g, n) : t.replace(/^\{n\}, ?|, \{n\}(?=[.?!])|\{n\}/g, ''); return t[0].toUpperCase() + t.slice(1); };
// someone says something: who is -1 for the teacher, or a classmate's seat. shown '' keeps the caption off
async function utter(me, who, text, shown) {
  must(me); const my = ++sayN, v = voice(), cap = named(text, me.name), out = aloud(named(text, v && v.localService ? me.name : ''));
  say(shown === undefined ? (who >= 0 ? `${MATES[who].n}: ${cap}` : cap) : shown); cast.speaker = who;
  let ok = true;
  const bits = out.split(/(?<=[.!?;]) (?=\S)/).flatMap(b => b.length > 200 ? b.split(/(?<=[,:—]) /) : b).map(b => b + ' '), chunks = bits.reduce((a, b) => { if (a.length && (a[a.length - 1] + b).length < 170) a[a.length - 1] += b; else a.push(b); return a; }, []);
  if (me.voice) for (const c of chunks) { ok = await speak(c.trim(), who); if (ok !== true) break; }
  if (ok === false && me.voice && K === me) { setVoice(false, true); ok = await hold(450 + out.length * 42); } else if (!me.voice && ok) ok = await hold(450 + out.length * 42);
  if (my === sayN) { cast.speaker = -2; if (K === me && shown !== '') say(''); }
  must(me); return ok;
}
function setVoice(on, broke) { if (!K) return; K.voice = on; $('#voice').textContent = on ? 'Voice on' : 'Voice off'; $('#voice').setAttribute('aria-pressed', String(on)); if (!on && !broke) { hush(); } if (K.nudge) K.nudge(); if (broke) $('#status').textContent = 'No reading voice is available here, so the class runs with captions.'; }
function stage(t) { $('#stageInfo').textContent = t; }

// a card in front of the student; gives the value of the button pressed. A raised hand pauses it and brings it back.
async function card(me, html) {
  for (;;) {
    must(me); const el = $('#card'), draft = el.querySelector('textarea');
    if (me.hand && !me.doubting) { const c = chalk, p = place || 'ask', m = cast.mark, side = el.classList.contains('side'); el.hidden = true; el.classList.remove('side'); await doubt(me); chalk = c; point(null); hidePages(); drawBoard(true); cast.mark = m; go(p); el.classList.toggle('side', side); }
    el.innerHTML = typeof html === 'function' ? html() : html; el.hidden = false; $('#skip').disabled = true; $('#hand').disabled = !!me.doubting;
    if (draft && draft.value && el.querySelector('textarea') && !me.doubting) el.querySelector('textarea').value = draft.value;
    const v = await new Promise(res => { me.answer = res; el.onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) res(b.dataset.v); }; const f = el.querySelector('textarea,input,[data-v]:not(:disabled)'); if (f && !(small() && /TEXT|INPUT/.test(f.tagName))) f.focus({ preventScroll: true }); });
    me.answer = null; must(me); if (v === 'hand') continue;
    hush(); return v;
  }
}
function uncard() { const el = $('#card'), had = el.contains(document.activeElement); el.hidden = true; el.innerHTML = ''; $('#hand').disabled = false; $('#skip').disabled = !(K && K.teaching); if (had && K) $('#hand').focus({ preventScroll: true }); }
const button = (v, t, main) => `<button type="button" class="btn${main ? ' lime' : ''}" data-v="${v}">${t}</button>`;
function writeUp(h, t, more) { chalk = { h, t, ...more }; hidePages(); point(null); drawBoard(); }

// ---------- questions ----------
async function ask(me, b, title, again) {
  if (!again) { me.used.add(b); me.asked++; } me.qn++;
  writeUp(title, b.q); cast.mark = 'aside'; go('ask');
  const front3 = shuffle([0, 1, 2]), mates = front3.slice(0, 1 + Math.floor(Math.random() * 2)), fixed = b.o.some(o => /\babove\b|\bboth\b|\ba and b\b/i.test(o)), order = fixed ? b.o.map((_, i) => i) : shuffle(b.o.map((_, i) => i));
  if (me.qn % 3 === 2 && !me.last) await utter(me, -1, pick(me, 'you'));
  const line = bg(utter(me, -1, b.q, '')); await wait(1500); must(me); cast.hands = mates;
  let v = null, who = -1, idea = -1;
  // every third question a classmate answers first, often wrongly, and the student judges it
  if (me.qn % 3 === 0 && !again && b.o.length > 2) {
    await line; who = mates[0]; const wrong = order.filter(i => i !== b.a); idea = Math.random() < .68 ? wrong[0] : b.a;
    await utter(me, -1, `${MATES[who].n}, what do you think?`); cast.hands = []; await utter(me, who, `Sir, is it ${b.o[idea].replace(/[.]$/, '')}?`); bg(utter(me, -1, 'Do you agree?', ''));
    if (await card(me, `<h2>${esc(b.q)}</h2><p class="quote"><strong>${MATES[who].n} says:</strong> ${esc(b.o[idea])}</p><div class="acts">${button('yes', 'I agree', 1)}${button('no', 'No, I think differently')}</div>`) === 'yes') v = idea;
  }
  const out = []; let tip = '', first = true, ok;
  const opts = done => `<div class="opts">${order.map(i => `<button type="button" class="opt${done && i === b.a ? ' ok' : out.includes(i) ? ' no' : ''}" data-v="${i}"${done || out.includes(i) ? ' disabled' : ''}>${esc(b.o[i])}</button>`).join('')}</div>`;
  for (;;) {
    if (v === null) v = +await card(me, () => `<h2>${esc(b.q)}</h2>${tip}${opts()}`);
    cast.hands = []; ok = v === b.a; if (ok || !first || b.o.length < 3) break;
    // first miss: a hint, then one more try
    out.push(v); v = null; first = false; const h = hint(me, b); let say_ = pick(me, h ? 'hint' : 'cut');
    if (!h) out.push(order.find(i => i !== b.a && !out.includes(i)));
    tip = `<p class="quote"><strong>${esc(say_)}</strong>${h ? '<br>' + esc(h) : ''}</p>`; bg(utter(me, -1, say_, ''));
  }
  if (!ok) out.push(v); if (!again) { if (ok && first) me.right++; else if (ok) me.second++; } if (!(ok && first) && !again) me.missed.push(b);
  let reply_ = ok ? pick(me, first ? 'yes' : 'second') : pick(me, me.last || again ? 'told' : 'tell').replace('{a}', b.o[b.a].replace(/[.]$/, ''));
  if (who >= 0) reply_ += ' ' + pick(me, idea === b.a ? 'mateYes' : 'mateNo').replace('{m}', MATES[who].n);
  chalk.a = 'Answer: ' + b.o[b.a]; drawBoard(); bg(utter(me, -1, reply_, ''));
  await card(me, () => `<h2>${esc(b.q)}</h2>${opts(true)}<div class="acts"><span style="flex:1;align-self:center">${esc(named(reply_, me.name))}</span>${button('go', 'Continue', 1)}</div>`);
  uncard(); chalk = null; drawBoard();
}
async function write(me, title, text, kind, btn) {
  writeUp(title, text); cast.mark = 'aside'; go('ask'); bg(utter(me, -1, text, ''));
  const v = await card(me, `<h2>${esc(text)}</h2><textarea aria-label="Your answer" placeholder="One or two lines"></textarea><div class="acts">${button('ok', btn, 1)}${button('no', 'Skip')}</div>`);
  const t = $('#card textarea').value.trim(); if (v === 'ok' && t && !jot(kind, t)) say('This device did not let the page save your note.', 5000); uncard(); chalk = null; drawBoard();
}
// raised hand: the class stops, and the teacher looks for the answer in what has been taught
async function doubt(me) {
  me.hand = false; me.doubting = true; hush(); cast.look = 'you'; bg(utter(me, -1, 'Yes, {n}, what is your doubt?', ''));
  const v = await card(me, `<h2>Yes, what is your doubt?</h2><textarea aria-label="Your doubt" placeholder="Type it in a few words"></textarea><div class="acts">${button('ask', 'Ask', 1)}${me.teaching ? button('again', 'Repeat this page') : ''}${button('slow', me.slow ? 'Normal speed' : 'Speak slower')}${button('no', 'Never mind')}</div>`);
  const t = $('#card textarea').value.trim(); uncard(); if (v === 'slow') me.slow = !me.slow;
  if (t && v === 'ask') {
    const p = reply(me, t); let kept = true;
    if (p) {
      chalk = null; drawBoard(); await showPage(p.n); must(me); cast.mark = 'board'; cast.look = 'board'; go('board'); await utter(me, -1, 'Good doubt. I think this line answers it.'); point(p); bg(utter(me, -1, p.t, ''));
      kept = await card(me, `<p class="who">You asked: ${esc(t)}</p><p class="quote">${esc(p.t)}</p><p class="note">Closest line in the notes, page ${p.n}.</p><div class="acts">${button('ok', 'Clear now', 1)}${button('no', 'Still not clear, save it')}</div>`) === 'no'; uncard(); point(null);
    } else await utter(me, -1, 'I do not have that in the notes we have covered. I will save it so you can send it to theciae.');
    if (kept) { const ok = jot('doubt', t); me.doubts += ok; say(ok ? 'Saved in your notebook. You can email it from there after class.' : 'This device did not let the page save it.', 5000); }
  }
  me.doubting = false; cast.look = 'class'; return v;
}

// ---------- the scientist behind the theory ----------
async function meet(me, g, brief) {
  stage(`Guest: ${g.name}`); writeUp(`${g.name}, ${g.years}`, g.board, { f: 1, x: 330 }); cast.mark = 'home'; cast.look = 'you'; go('guest'); $('#card').classList.add('side');
  const parts = [['How it was found', g.found], ['The idea', g.idea], ['In the field', g.field]].slice(brief ? 1 : 0); let v;
  for (let i = 0; i < parts.length; i++) {
    const my = ++me.turn;   // when the voice finishes a part, the talk goes on by itself
    bg(utter(me, -1, (brief && !i ? `I am ${g.name}. ` : '') + parts[i][1], '').then(async ok => { if (ok === true) { await wait(900); if (K === me && me.turn === my && me.answer && !me.doubting) me.answer('go'); } }));
    v = await card(me, `<p class="who">${esc(g.name)}, ${esc(g.who)}</p><h2>${parts[i][0]}</h2><p>${esc(parts[i][1])}</p>${parts[i][0] === 'The idea' ? `<p class="formula">${esc(g.board)}</p>` : ''}<div class="acts">${button('go', i < parts.length - 1 ? 'Go on' : 'I am ready for a question', 1)}${button('again', 'Say that again')}${button('no', 'Skip to the notes')}</div>${i ? '' : `<p class="note">${PORTRAYAL}</p>`}`);
    me.turn++; if (v === 'again') i--; if (v === 'no') break;
  }
  uncard(); $('#card').classList.remove('side'); cast.look = 'class'; if (v !== 'no') { stage('Question'); await ask(me, { q: g.q[0], o: g.q[1], a: g.q[2], w: [] }, `${g.name} asks`); } chalk = null; drawBoard();
}

// ---------- the lesson ----------
async function teach(me, doc, start) {
  me.teaching = true; me.total = Math.max(1, doc.numPages - start + 1);
  for (let from = start; from <= doc.numPages;) {
    const s = spread(), tall = canvas.clientWidth < canvas.clientHeight; me.skip = false; cast.mark = 'board'; cast.look = 'board'; $('#skip').disabled = false;
    await showPage(from); must(me); if (room) from = page; const end = Math.min(from + s - 1, doc.numPages); stage(`Lesson: page ${from}${end > from ? '–' + end : ''} of ${doc.numPages}`);
    let list = []; for (let n = from; n <= end; n++) list.push(...await pieces(doc, n).catch(() => [])); must(me);
    me.here = list; const steps = lessonPlan(me, list), t0 = performance.now(); let heard = [], i = 0;
    go(tall ? 'ask' : 'board'); if (!me.hand) await utter(me, -1, pick(me, from === start ? 'open' : end === doc.numPages ? 'end' : 'next')); go('board');
    while (!me.skip) {
      if (me.hand) { if (await doubt(me) === 'again') i = 0; chalk = null; drawBoard(); await showPage(from); must(me); cast.mark = 'board'; cast.look = 'board'; $('#skip').disabled = false; go('board'); continue; }
      if (i < steps.length) {
        const q = steps[i]; if (q.head && me.heads[me.heads.length - 1] !== q.head) { me.heads.push(q.head); drawBoard(); }
        if (q.pre) { await utter(me, -1, q.pre); if (me.hand || me.skip) continue; q.pre = ''; }
        point(q.p); for (const p of q.all || [q.p]) if (!heard.includes(p)) heard.push(p);
        await utter(me, -1, q.say, q.own || small() ? undefined : ''); if (me.hand || me.skip) continue;
        if (q.wait) { await hold(q.wait); if (me.hand || me.skip) continue; }
        i++;
      } else if (me.voice && steps.length) { await hold(700); must(me); if (!me.hand) break; }
      else { point(null); say(steps.length ? 'Read it again if you need to, then press Next page.' : 'This page is for you to work through. Press Next page when you are done.'); await new Promise(r => { me.nudge = r; }); me.nudge = null; must(me); }
    }
    const early = me.skip && i < steps.length / 2 && performance.now() - t0 < 9000; me.skip = false; point(null); say('');
    if (!early) { me.seen += end - from + 1; for (const p of heard) if (!me.heard.includes(p)) me.heard.push(p); const text = heard.map(p => p.t).join(' '); me.text += ' ' + text; await check(me, list, text, end === doc.numPages); }
    from = end + 1;
  }
  me.teaching = false; $('#skip').disabled = true;
}
// after a page: once a class a classmate raises a doubt; then a question to the student
async function check(me, list, text, lastPage) {
  const T = terms(list).filter(x => me.heard.includes(x.p));
  if (!me.mated && T.length && (lastPage || me.seen > 1)) {
    me.mated = true; const who = [1, 2, 0][Math.floor(Math.random() * 3)], x = T[Math.floor(Math.random() * T.length)]; stage(`${MATES[who].n} has a doubt`); cast.hands = [who]; go('ask'); await wait(1300); must(me);
    await utter(me, -1, `Yes, ${MATES[who].n}?`); cast.hands = []; await utter(me, who, `Sir, can you explain ${x.k} once more?`); await utter(me, -1, 'Good question. Look here, everyone.');
    if (x.p.n < page || x.p.n >= page + spread()) await showPage(x.p.n); must(me); go('board'); point(x.p); await utter(me, -1, x.p.t, small() ? undefined : ''); await utter(me, -1, `Clear now, ${MATES[who].n}?`); await utter(me, who, 'Yes, sir. Thank you.'); point(null);
  }
  const b = pickQ(text, .5) || makeQ(me, list); if (b) { stage('Question'); await ask(me, b, 'Check'); }
  else if (!bank.length && text) { await utter(me, -1, 'Look away from the board. Name two things from this page.'); await hold(5000); must(me); await utter(me, -1, 'Now check the board. Did you get both?'); await hold(2500); must(me); }
}

async function startClass(from) {
  const at0 = load('theciae-stopped', null); close();
  const me = K = { voice: !!voice(), name: load('theciae-name', ''), used: new Set(), made: new Set(), heard: [], heads: [], asked: 0, right: 0, second: 0, missed: [], doubts: 0, qn: 0, turn: 0, seen: 0, total: 1, text: '', slow: false }, doc = pdf, L = lec, f = file;
  $('#dock').hidden = true; $('#classbar').hidden = false; $('#skip').disabled = true; setVoice(me.voice); stage('Register'); $('#hand').focus({ preventScroll: true });
  try {
    bell(); cast.party = false; cast.look = 'class'; const h = new Date().getHours(), hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', topic = L ? L.t.split(/;/)[0] : label(f);
    writeUp(L ? `${word(course)} ${L.n}` : 'Today', topic); cast.mark = 'aside'; go('ask'); await loadBank(me); must(me);
    for (let i = 0; i < 10 && !voice() && talk; i++) { await wait(100); must(me); } if (voice()) setVoice(true);   // voices can load late
    await utter(me, -1, `${hello}, class. Today: ${topic}.`);
    for (const w of shuffle([0, 1, 2]).slice(0, 2)) { await utter(me, -1, `${MATES[w].n}?`); cast.hands = [w]; await utter(me, w, 'Present, sir.'); cast.hands = []; }
    bg(utter(me, -1, me.name ? '{n}?' : 'And you? What is your name?', ''));
    const back = at0 && at0.f === f && at0.p > 1 && at0.p <= doc.numPages ? at0.p : 0;
    const v = await card(me, `<h2>${hello}${me.name ? ', ' + esc(me.name) : ''}. Attendance, please.</h2>${me.name ? '' : '<label for="nm">Your first name (optional)</label><input type="text" id="nm" maxlength="24" autocomplete="off" />'}<div class="acts">${back ? button('back', `Present, continue from page ${back}`, 1) : ''}${button('ok', back ? 'Present, start again' : 'Present', !back)}</div><p class="note">Raise your hand at any time. Your classmates are simulated characters. Your name stays on this device.</p>`);
    const nm = $('#nm') && $('#nm').value.replace(/[^\p{L}\p{M} .'-]/gu, '').trim(); if (nm) { me.name = nm; save('theciae-name', nm); } uncard();
    if (v !== 'back') {
      const before = L ? course.lectures.filter(l => l.n < L.n).pop() : null, came = before && (load('theciae-attendance', {})[course.code] || {})[before.n];
      if (came) {   // recall only what this student has been taught
        stage('Recall'); const old = bank.find(b => (came.missed || []).includes(b.q)), b = old || pickQ(before.t, .25);
        if (old) await utter(me, -1, 'Last time this question troubled you. Try it again.'); if (b) await ask(me, b, 'Recall'); else await write(me, 'Recall', `Last time: ${before.t.split(/;/)[0]}. Write one thing you remember.`, 'recall', 'Done');
      }
      if (guest) await meet(me, guest, !guestFor((L ? L.t : '') + ' ' + label(f), ''));
    }
    chalk = null; drawBoard(); await teach(me, doc, v === 'back' ? back : 1);
    const L2 = labsFor(me.text).filter(l => suited([[(L ? L.t : '') + ' ' + course.title, 1], [me.text, .3]], '').some(x => x.l === l && x.s >= .9))[0];
    if (L2) {
      stage('Practical'); writeUp('Practical', L2.example[0]); cast.mark = 'aside'; go('ask'); bg(utter(me, -1, L2.example[0], ''));
      const v = await card(me, `<h2>${esc(L2.title)}</h2><p>${esc(L2.example[0])}</p><div class="acts">${button('do', 'Do the practical', 1)}${button('no', 'Skip')}</div>`); uncard(); say('');
      if (v === 'do') { $('#classbar').hidden = true; await new Promise(res => { open('lab'); labDone = res; labOpen(L2.id); }); must(me); hush(); $('#classbar').hidden = false; }
      chalk = null; drawBoard();
    }
    stage('Before you leave'); me.last = true; const again = [...me.missed];
    for (const b of again) await ask(me, b, 'Once more', true);
    for (let i = again.length; i < 3; i++) { const b = pickQ(me.text, .5); if (!b) break; await ask(me, b, 'Exit quiz'); }
    await write(me, 'Last thing', 'What was the most important idea today, in your own words?', 'summary', 'Save to notebook');
    const full = me.seen >= me.total / 2; let kept = true;
    if (L && full) { const d = Date.now(); kept = store('theciae-attendance', o => { (o[course.code] = o[course.code] || {})[L.n] = { d, right: me.right, of: me.asked, missed: me.missed.map(b => b.q) }; }); mark(L.n, true); }
    if (full) save('theciae-stopped', null);
    bell(); stage('Class over'); go('ask'); cast.mark = 'front'; cast.party = true; const nx = beside(1);
    bg(utter(me, -1, full ? 'That is all for today. Well done, {n}.' : 'That is all for today. You skipped much of it, so please come back to it.', ''));
    const w = await card(me, `<h2>${!full ? 'Class over. You skipped most of the pages.' : L && kept ? 'Class over. You are marked present.' : 'Class over.'}</h2><p>${me.asked ? `Right at the first try: ${me.right} of ${me.asked}. ` : ''}${me.second ? `After a hint: ${me.second}. ` : ''}${me.doubts ? `${me.doubts} doubt${me.doubts > 1 ? 's' : ''} saved in your notebook. ` : ''}${full ? (kept ? '' : 'This device did not let the page save your attendance.') : 'This lecture is not ticked yet.'}</p><div class="acts">${nx ? button('next', 'Next class', 1) : ''}${button('book', 'Open notebook')}${button('stay', 'Stay in the room')}</div>`);
    stopClass();
    if (w === 'next' && nx) attend(nx.l, nx.f, startClass); else { showPage(1); go('seat'); if (w === 'book') open('book'); }
  } catch (e) { if (e !== LEFT && K === me) { console.error(e); stopClass(); showPage(1); say('The class stopped because something went wrong. You can start it again.', 7000); } }
}
function stopClass() {
  if (!K) return; const me = K; if (me.teaching && page > 1 && pdf) save('theciae-stopped', { f: file, p: page }); K = null; hush(); if (me.nudge) me.nudge(); if (me.answer) me.answer();
  Object.assign(cast, { mark: 'home', look: 'class', aim: null, speaker: -2, hands: [], party: false });
  uncard(); $('#card').classList.remove('side'); chalk = null; point(null); say(''); $('#classbar').hidden = true; $('#dock').hidden = false; if (mode === 'lab') close(); drawBoard(); dirty = true;
}
$('#play').onclick = () => { if (!pdf || K) return; if (talk) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; talk.speak(u); } sound(); startClass(); };   // phones allow sound only from inside a tap
$('#leave').onclick = () => { const p = page; stopClass(); showPage(p); go('board'); $('#play').focus(); };
$('#hand').onclick = () => { if (!K || K.doubting) return; K.hand = true; hush(); if (K.nudge) K.nudge(); if (K.answer) K.answer('hand'); };
$('#skip').onclick = () => { if (!K) return; K.skip = true; hush(); if (K.nudge) K.nudge(); };
$('#voice').onclick = () => { if (!K) return; if (!K.voice && !voice()) return say('No reading voice is available on this device.', 5000); K.mute = K.voice; setVoice(!K.voice); };
addEventListener('pagehide', stopClass);
function mark(n, on) { const p = load('theciae-progress', {}); p[course.code] = p[course.code] || {}; if (on) p[course.code][n] = 1; else delete p[course.code][n]; save('theciae-progress', p); drawPlan(); if (mode === 'plan') { plan(); const b = $(`[data-done="${n}"]`); if (b) b.focus(); } }

// ---------- moving about ----------
const fit = (w, h) => { const t = Math.tan(cam.fov / 2), a = canvas.clientWidth / canvas.clientHeight; const clear = 1 - Math.min(.4, ($('#dock').offsetHeight + 28) / canvas.clientHeight); return { d: Math.max(w / 2 / (t * a) * 1.04, h / 2 / (t * clear) * 1.03), t, clear }; };
function view(p) {
  if (p === 'board') { const one = pageBox && canvas.clientWidth / canvas.clientHeight < 1.15, b = one ? pageBox : { x: 0, w: 6.1, h: BH + .1 }, { d, t, clear } = fit(b.w, b.h); return { pos: [b.x, BY - d * t * (1 - clear), BZ + d], yaw: 0, pitch: 0 }; }
  const tall = canvas.clientWidth < canvas.clientHeight;
  if (p === 'model') return { pos: [2.6, 1.75, -3.1], yaw: Math.atan2(1.05, 1.65), pitch: -.33 };
  if (p === 'plan' || p === 'cards' || p === 'quiz') { const z = { plan: -2.5, cards: .1, quiz: 2.2 }[p], s = p === 'plan' ? 2.2 : 1.6; return { pos: [W - Math.min(3.6, fit(s, s).d), 1.75, z], yaw: Math.PI / 2, pitch: 0 }; }
  if (p === 'ask') return tall ? { pos: [0, 1.6, 4.4], yaw: 0, pitch: 0, lift: .44 } : { pos: [0, 1.6, 1.9], yaw: 0, pitch: -.1 };
  if (p === 'book' || p === 'lab') return small() ? { pos: [0, BY, BZ + fit(6.1, .1).d], yaw: 0, pitch: 0, lift: .7 } : view('board');
  if (p === 'guest') return tall ? { pos: [-2.5, 1.55, -2.95], yaw: 0, pitch: 0, lift: .58 } : { pos: [-2.05, 1.6, -2.75], yaw: -.03, pitch: -.03 };
  if (p === 'courses') return { pos: [.6, 1.7, 2.6], yaw: Math.PI, pitch: 0 };
  return { pos: [0, 1.62, 5.4], yaw: 0, pitch: -.03 };
}
function go(p, to) {
  place = p; const v = to || view(p), dy = ((v.yaw - cam.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  const len = Math.hypot(...v.pos.map((q, i) => q - cam.pos[i])) + Math.abs(dy) * 1.5;
  move = { a: { pos: [...cam.pos], yaw: cam.yaw, pitch: cam.pitch, lift: cam.lift }, b: { lift: 0, ...v, yaw: cam.yaw + dy }, t: 0, T: calm ? .001 : Math.min(1.8, .35 + len * .16) }; dirty = true; marks();
}
const marks = () => document.querySelectorAll('[data-go]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.go === place)));
const blocked = (x, z) => z < -5.4 || DESKS.some(([a, b]) => Math.abs(x - a) < 1.15 && z > b - .5 && z < b + .95) || (Math.abs(x) > 2.7 && z < -4);
function step(dt) {
  const f = (keys.has('ArrowUp') || keys.has('w')) - (keys.has('ArrowDown') || keys.has('s')), t = (keys.has('ArrowRight')) - (keys.has('ArrowLeft')), q = keys.has('d') - keys.has('a');
  if (!f && !t && !q) return false;
  move = null; place = ''; marks(); cam.yaw += t * dt * 1.6; cam.pos[1] += (1.62 - cam.pos[1]) * Math.min(1, dt * 5);
  const sx = Math.sin(cam.yaw), cz = -Math.cos(cam.yaw); walk((sx * f - cz * q) * dt * 2.6, (cz * f + sx * q) * dt * 2.6); return true;
}
function walk(dx, dz) { const L = W - .5, c = (v, m) => Math.max(-m, Math.min(m, v)), [x, , z] = cam.pos, nx = c(x + dx, L), nz = c(z + dz, D - .5), stuck = blocked(x, z); if (stuck || !blocked(nx, z)) cam.pos[0] = nx; if (stuck || !blocked(cam.pos[0], nz)) cam.pos[2] = nz; dirty = true; }
let lastDraw = 0, labAt = 0, heavy = 0, sharp = small() ? 1.6 : 2;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (step(dt)) dirty = true;
  if (move) { move.t = Math.min(1, move.t + dt / move.T); const e = move.t * move.t * (3 - 2 * move.t), { a, b } = move; cam.pos = a.pos.map((v, i) => v + (b.pos[i] - v) * e); cam.yaw = a.yaw + (b.yaw - a.yaw) * e; cam.pitch = a.pitch + (b.pitch - a.pitch) * e; cam.lift = a.lift + (b.lift - a.lift) * e; dirty = true; if (move.t === 1) move = null; }
  if (!room || room.lost()) return;
  if (ink) { ink.r += dt * 1.8; const done = ink.r >= ink.to; room.panel('ink', { reveal: done ? undefined : ink.r }); if (done) ink = null; dirty = true; }
  if (sweep && !calm) underline(now);
  // people keep moving during class; a panel covering the room on a phone pauses them
  const alive = !calm && !(small() && mode) && (K || place !== 'board') && now - lastDraw > 32;
  if (lab && !calm && now - labAt > (small() ? 120 : 45)) { labAt = now; paintLab(now / 1000); }
  if (dirty || alive) {
    dirty = false; const gap = now - lastDraw; lastDraw = now; room.draw(cam, calm ? 0 : now / 1000, Math.min(.1, gap / 1000), cast, calm);
    // slow device: draw fewer pixels
    if (alive && gap < 400) { heavy = gap > 55 ? heavy + 1 : Math.max(0, heavy - .5); if (heavy > 25 && sharp > .9) { sharp -= .3; heavy = 0; resize(); } }
  }
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, sharp); if (!w || !h) return;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); cam.fov = w / h < 1 ? 1.22 : .98;
  if (place) { const v = view(place); move = null; Object.assign(cam, { pos: v.pos, yaw: v.yaw, pitch: v.pitch, lift: v.lift || 0 }); }
  dirty = true;
}
let sp = 0; new ResizeObserver(() => { resize(); if (pdf && !K && !lab && sp && sp !== spread()) showPage(page); sp = spread(); }).observe(canvas);

let drag = null;
const at = e => { const r = canvas.getBoundingClientRect(); return room.pick(cam, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, far: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!room) return;
  if (!drag) { const h = at(e), id = h && h.id !== 'floor' ? h.id : null; canvas.classList.toggle('hot', !!id); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  if (drag.far < 7) return;
  canvas.classList.add('drag'); move = null; if (place) { place = ''; marks(); }
  const k = cam.fov / canvas.clientHeight; cam.yaw -= dx * k; cam.pitch = Math.max(-1.1, Math.min(1, cam.pitch + dy * k)); dirty = true;
});
canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('pointerup', e => {
  const d = drag; drag = null; canvas.classList.remove('drag'); if (!d || d.far >= 7 || !room) return;
  const h = at(e); if (!h) return;
  if (h.id === 'floor') { let { x, z } = h; x = Math.max(-W + .5, Math.min(W - .5, x)); z = Math.max(-5.3, Math.min(D - .5, z)); if (!blocked(x, z)) go('', { pos: [x, 1.62, z], yaw: cam.yaw, pitch: cam.pitch * .4 }); }
  else if (K) return;
  else if (h.id === 'p0' || h.id === 'p1') place === 'board' ? read() : go('board');
  else if (h.id === 'board') go('board');
  else open(h.id);
});
canvas.addEventListener('wheel', e => { e.preventDefault(); move = null; place = ''; marks(); const s = -Math.sign(e.deltaY) * .35; walk(Math.sin(cam.yaw) * s, -Math.cos(cam.yaw) * s); }, { passive: false });
const key = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
canvas.addEventListener('keydown', e => { const k = key(e); if (/^(Arrow\w+|[wasd])$/.test(k) && !e.ctrlKey && !e.metaKey) { keys.add(k); e.preventDefault(); } else if (!K && k === 'PageDown') turn(1); else if (!K && k === 'PageUp') turn(-1); });
addEventListener('keyup', e => keys.delete(key(e))); addEventListener('blur', () => keys.clear()); canvas.addEventListener('blur', () => keys.clear());

let sayT; function say(t, ms) { clearTimeout(sayT); $('#hint').textContent = t; $('#hint').hidden = !t; if (ms) $('#status').textContent = t; if (ms) sayT = setTimeout(() => say(''), ms); }

// ---------- side panel ----------
let mode = '', opener = null;
function open(m) {
  if (m !== 'courses' && !course) m = 'courses';
  if (mode === 'lab') { labStop(); }
  if (!mode) opener = document.activeElement; mode = m; $('#sheet').hidden = false; document.body.classList.add('open');
  if (room && (m !== 'courses' || course)) go(m);
  ({ guest: guestPage, courses: list, plan, cards, quiz, book, lab: () => labOpen() })[m](); $('#sheetB').scrollTop = 0; $('#sheetH').focus({ preventScroll: true });
  if (m === 'plan') { const n = $('.lec.now'); if (n) n.scrollIntoView({ block: 'center' }); }
}
function close() { if (!mode) return; mode = ''; labStop(); $('#sheet').hidden = true; document.body.classList.remove('open'); if (opener && opener.focus) opener.focus(); }
$('#sheetX').onclick = close;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#reader').open) close(); });
const head = (h, b) => { $('#sheetH').textContent = h; $('#sheetB').innerHTML = b; };

function list() {
  head('Choose a classroom', '<input class="find" type="search" placeholder="Course, code or topic" aria-label="Search courses" /><div id="found"></div>');
  const show = q => {
    q = q.trim().toLowerCase(); const m = courses.filter(c => !q || (c.code + ' ' + c.title + ' ' + c.group + ' ' + c.lectures.map(l => l.t).join(' ')).toLowerCase().includes(q)), g = new Map();
    for (const c of m) { const k = (c.net ? (/-U\d/.test(c.code) ? 'ICAR-NET: ' : 'M.Tech.: ') : '') + c.group; if (!g.has(k)) g.set(k, []); g.get(k).push(c); }
    const row = c => `<button type="button" class="row" data-code="${esc(c.code)}"><span><b>${esc(c.code)}</b>${esc(c.title)}</span><small>${c.notes ? c.notes + (c.notes > 1 ? ' notes' : ' note') : 'Coming soon'}</small></button>`;
    $('#found').innerHTML = (listFailed ? '<p class="note">The list of uploaded notes could not be loaded, so counts are missing. Reload to try again.</p>' : '') + ([...g].map(([k, cs]) => `<h3 class="group">${esc(k)}</h3>` + cs.sort((a, b) => !!b.notes - !!a.notes).map(row).join('')).join('') || '<p>No course matches that. Try a shorter word.</p>');
  };
  $('.find').oninput = e => show(e.target.value); show('');
}
function plan() {
  const done = load('theciae-progress', {})[course.code] || {}, came = load('theciae-attendance', {})[course.code] || {}, pick = f => /\.pdf$/i.test(f) ? `<button type="button" data-file="${esc(f)}"${f === file ? ' aria-current="true"' : ''}>${esc(label(f))}</button>` : `<a href="/${enc(f)}" download>${esc(label(f))} (download)</a>`;
  const y = $('#sheetB').scrollTop;
  head(course.net ? 'Topics' : 'Lectures', (course.extra.length ? `<h3 class="group">Notes for the whole course</h3><div class="files">${course.extra.map(pick).join('')}</div>` : '') +
    (course.lectures.map(l => `<div class="lec${l === lec ? ' now' : ''}${l.files.length ? '' : ' none'}"><button type="button" data-n="${l.n}"><b>${l.n}</b>${esc(l.t)}${l.files.length ? '' : ' (coming soon)'}</button><input type="checkbox" data-done="${l.n}" aria-label="Mark ${l.n} as done"${done[l.n] ? ' checked' : ''} />${came[l.n] ? `<small>Attended ${day(came[l.n].d)}${came[l.n].of ? `, ${came[l.n].right} of ${came[l.n].of} right` : ''}</small>` : ''}${l.files.length > 1 || l.files.some(f => !/\.pdf$/i.test(f)) ? `<div class="files">${l.files.map(pick).join('')}</div>` : ''}</div>`).join('') || '<p>The lecture plan for this course will be added soon.</p>') +
    '<p class="note">Tick a lecture when you finish it. Progress is saved on this device.</p>');
  $('#sheetB').scrollTop = y;
}
const day = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const KINDS = { doubt: 'Doubt', summary: 'Main idea', recall: 'Recall', practical: 'Practical', note: 'Note' };
function guestPage() {
  if (!guest) return head('Scientist', '<p>No scientist is matched to this lecture.</p>');
  const g = guest, sp = t => t.replace(/^I am [^.]*\. ?/, '');
  head(g.name, `<p class="who">${g.years}, ${esc(g.who)}</p><h3 class="group">How it was found</h3><p>${esc(g.found)}</p><p class="formula">${esc(g.board)}</p><h3 class="group">The idea</h3><p>${esc(g.idea)}</p><div class="job"><strong>In the field today</strong><p style="margin:0">${esc(g.field)}</p></div><p class="note">${PORTRAYAL}</p>`);
}
function book() {
  const all = load('theciae-notebook', {})[course.code] || [];
  const mail = e => `mailto:theciaenotes@gmail.com?subject=${encodeURIComponent(`Doubt: ${course.code}${e.n ? ' ' + word(course).toLowerCase() + ' ' + e.n : ''}`)}&body=${encodeURIComponent(e.t)}`;
  head('Notebook', '<textarea id="jot" aria-label="New note" placeholder="Write a note"></textarea><div class="bar"><span class="note">Saved on this device only</span><button type="button" class="btn lime" id="jotB">Save note</button></div>' +
    (all.map((e, i) => `<div class="entry"><small>${KINDS[e.kind]}${e.n ? `, ${word(course).toLowerCase()} ${e.n}` : ''}, ${day(e.d)}</small>${esc(e.t)}<div>${e.kind === 'doubt' ? `<a href="${esc(mail(e))}">Email this doubt</a>` : ''}<button type="button" data-rm="${i}">Delete</button></div></div>`).join('') || '<p>Your doubts and end-of-class ideas for this course collect here.</p>'));
  $('#jotB').onclick = () => { const t = $('#jot').value.trim(); if (t) { jot('note', t); book(); } };
  document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { store('theciae-notebook', o => o[course.code].splice(+b.dataset.rm, 1)); book(); });
}
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function deck(kind, title, path, none) {
  head(title, path ? '<p>Loading…</p>' : `<p>${none}</p>`); if (!path) return null;
  const c = course; try { const d = await json(path); if (c !== course || mode !== kind) return null; if (Array.isArray(d) && d.length) return shuffle(d); } catch (e) {}
  if (c === course && mode === kind) head(title, '<p>This could not be loaded. Check your connection, then open it again.</p>'); return null;
}
async function cards() {
  const d = await deck('cards', 'Flashcards', course.cards, 'Flashcards for this course have not been added yet.'); if (!d) return; let i = 0, flip = false;
  const show = () => { head('Flashcards', `<button type="button" class="card${flip ? ' back' : ''}">${esc(d[i][flip ? 1 : 0])}</button><div class="bar"><button type="button" class="btn" data-d="-1">Previous</button><span>${i + 1} of ${d.length}</span><button type="button" class="btn lime" data-d="1">Next</button></div><p class="note">Tap the card to flip it.</p>`);
    $('.card').onclick = () => { flip = !flip; show(); $('.card').focus(); };
    document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { i = (i + +b.dataset.d + d.length) % d.length; flip = false; const k = b.dataset.d; show(); $(`[data-d="${k}"]`).focus(); }); };
  show();
}
async function quiz() {
  let d = await deck('quiz', 'Quiz', course.quiz, 'A quiz for this course has not been added yet.'); if (!d) return; d = d.slice(0, 10); let i = 0, right = 0;
  const show = () => {
    if (i === d.length) { head('Quiz', `<p class="q">You got ${right} of ${d.length} right.</p><button type="button" class="btn lime" id="again">New set of questions</button>`); $('#again').onclick = quiz; $('#again').focus(); return; }
    const [q, opts, a] = d[i]; head('Quiz', `<p class="note">Question ${i + 1} of ${d.length}</p><p class="q">${esc(q)}</p>${opts.map((o, k) => `<button type="button" class="opt" data-k="${k}">${esc(o)}</button>`).join('')}<div id="after" aria-live="polite"></div>`);
    document.querySelectorAll('.opt').forEach(b => b.onclick = () => { const ok = +b.dataset.k === a; right += ok; document.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.k === a) x.classList.add('ok'); }); if (!ok) b.classList.add('no');
      $('#after').innerHTML = `<div class="bar"><span>${ok ? 'Correct.' : 'Not quite. The answer is ' + esc(opts[a]) + '.'}</span><button type="button" class="btn lime" id="nq">${i + 1 < d.length ? 'Next question' : 'See score'}</button></div>`; $('#nq').onclick = () => { i++; show(); const f = $('.opt'); if (f) f.focus(); }; $('#nq').focus(); });
  };
  show();
}
$('#sheetB').addEventListener('click', e => {
  const b = e.target.closest('button,input'); if (!b) return;
  if (b.dataset.code) return enter(b.dataset.code);
  if (b.dataset.done) return mark(+b.dataset.done, b.checked);
  if (b.dataset.n || b.dataset.file) {
    const l = b.dataset.n ? course.lectures.find(x => x.n === +b.dataset.n) : course.lectures.find(x => x.files.includes(b.dataset.file)) || null;
    attend(l, b.dataset.file); if (small()) close(); go('board'); if (!room && file) read();
  }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-open],[data-go]'); if (b) b.dataset.open ? (mode === b.dataset.open ? close() : open(b.dataset.open)) : go(b.dataset.go); });
$('#prev').onclick = () => turn(-1); $('#next').onclick = () => turn(1);

// full-size reading uses the site's own notes reader
function read() { if (!file) return; stopClass(); $('#readerF').src = 'view.html?embed=1&f=' + encodeURIComponent(file); $('#reader').showModal(); }
$('#read').onclick = read; $('#readerX').onclick = () => $('#reader').close(); $('#reader').addEventListener('close', () => { $('#readerF').src = 'about:blank'; });

// ---------- practicals: the drawing runs on the classroom board, the controls sit in the side panel ----------
let lab = null, labDone = null; const [labC, labG] = cv(1200, 440);
const deptOf = c => c.code.replace(/[^A-Z].*$/, '');
const labsFor = extra => { const r = suited([[lec ? lec.t : '', 3], [course.title, 1], [extra || '', 1]], deptOf(course)); return r.filter(x => x.s >= 1 || x.s === .5).map(x => x.l); };
function paintLab(t) {
  const g = labG; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#24483b'; g.fillRect(0, 0, 1200, 440); slate(g, 1200, 440); lab.l.draw(g, lab.v, lab.r, t);
  if (room) room.panel('board', null, labC); const c = $('.labpic'); if (c && c.offsetParent) c.getContext('2d').drawImage(labC, 0, 0); dirty = true;
}
function labStop() { if (!lab) return; lab = null; const d = labDone; labDone = null; drawBoard(); if (d) d(); else if (pdf && !K) showPage(page); }
function labOpen(id) {
  const fit_ = labsFor(K ? K.text : ''), l = LABS.find(x => x.id === id) || fit_[0] || LABS[0]; lab = { l, v: Object.fromEntries(l.inputs.map(i => [i[0], i[i.length - 1]])), rows: [], won: false }; hidePages(); if (K) point(null);
  const rest = LABS.filter(x => !fit_.includes(x)), opt = x => `<option value="${x.id}"${x === l ? ' selected' : ''}>${esc(x.title)}</option>`;
  head('Practical', `<canvas class="labpic" width="1200" height="440" role="img" aria-label="Live drawing of the practical"></canvas>
    <select class="pick" aria-label="Choose a practical">${fit_.length ? `<optgroup label="For this ${word(course).toLowerCase()} or subject">${fit_.map(opt).join('')}</optgroup>` : ''}<optgroup label="${fit_.length ? 'Other practicals' : 'All practicals'}">${rest.map(opt).join('')}</optgroup></select>
    <p>${esc(l.does)}</p>
    <div class="job"><strong>From the field</strong><p>${esc(l.example[0])}</p><button type="button" class="btn" id="eg">Set these values</button></div>
    ${l.inputs.map(i => Array.isArray(i[2]) ? `<fieldset class="ctl"><legend>${i[1]}</legend>${i[2].map(o => `<button type="button" data-k="${i[0]}" data-o="${o[1]}">${o[0]}</button>`).join('')}</fieldset>` : `<div class="ctl"><label for="r-${i[0]}">${i[1]}</label><output id="o-${i[0]}"></output><input type="range" id="r-${i[0]}" data-r="${i[0]}" min="${i[3]}" max="${i[4]}" step="${i[5]}" /></div>`).join('')}
    <h3 class="group">Result</h3><table class="res"><tbody id="res"></tbody></table>
    <div class="job" id="job" aria-live="polite"><strong id="jobH">Your task</strong><p style="margin:0">${esc(l.task[0])}</p></div>
    <h3 class="group">Working, with your numbers</h3><ol class="steps" id="steps"></ol><p class="note">${esc(l.note)}</p>
    <h3 class="group">Observation table</h3><div class="scroll" id="obs"><p class="note">Change one value at a time and record each reading.</p></div>
    <div class="bar"><button type="button" class="btn lime" id="rec">Record reading</button><button type="button" class="btn" id="keep" disabled>Save to notebook</button></div>${labDone ? '<div class="bar"><button type="button" class="btn lime" id="backClass">Back to class</button></div>' : ''}`);
  const upd = () => {
    const { v } = lab; lab.r = l.calc(v);
    for (const i of l.inputs) if (Array.isArray(i[2])) document.querySelectorAll(`[data-k="${i[0]}"]`).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.o === v[i[0]]))); else { $('#r-' + i[0]).value = v[i[0]]; $('#o-' + i[0]).textContent = num(v[i[0]]) + (i[2] ? ' ' + i[2] : ''); }
    $('#res').innerHTML = l.out(lab.r).map(([a, b, u]) => `<tr><td>${a}</td><td>${num(b)} ${u}</td></tr>`).join('');
    $('#steps').innerHTML = l.steps(v, lab.r).map(s => `<li>${esc(s)}</li>`).join('');
    const won = !!l.task[1](v, lab.r); if (won !== lab.won) { lab.won = won; $('#job').classList.toggle('won', won); $('#jobH').textContent = won ? 'Task solved. This setting works.' : 'Your task'; }
    paintLab(calm ? 0 : performance.now() / 1000);
  };
  $('.pick').onchange = e => { labOpen(e.target.value); $('.pick').focus(); };
  $('#eg').onclick = () => { Object.assign(lab.v, l.example[1]); upd(); if (K) bg(utter(K, -1, l.steps(lab.v, lab.r).pop())); };
  document.querySelectorAll('[data-r]').forEach(x => x.oninput = () => { lab.v[x.dataset.r] = +x.value; upd(); });
  document.querySelectorAll('[data-k][data-o]').forEach(x => x.onclick = () => { lab.v[x.dataset.k] = +x.dataset.o; upd(); });
  const name = (i, x) => Array.isArray(i[2]) ? i[2].find(o => o[1] === x)[0] : num(x);
  $('#rec').onclick = () => { lab.rows.push([...l.inputs.map(i => name(i, lab.v[i[0]])), ...l.out(lab.r).slice(0, 3).map(o => num(o[1]))]);
    lab.heads = [...l.inputs.map(i => i[1] + (typeof i[2] === 'string' && i[2] ? ` (${i[2]})` : '')), ...l.out(lab.r).slice(0, 3).map(o => `${o[0]} (${o[2]})`)];
    $('#obs').innerHTML = `<table class="obs"><thead><tr><th>No.</th>${lab.heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${lab.rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`; $('#keep').disabled = false; $('#keep').textContent = 'Save to notebook'; };
  $('#keep').onclick = () => { const ok = jot('practical', `${l.title}. ` + lab.rows.map((r, i) => `Reading ${i + 1}: ` + r.map((c, k) => `${lab.heads[k]} ${c}`).join(', ')).join('. ')); $('#keep').disabled = true; $('#keep').textContent = ok ? 'Saved' : 'Could not save'; };
  if ($('#backClass')) $('#backClass').onclick = close; upd();
}
const KIND = { FMPE: 'tractor', CAE: 'tractor', SWCE: 'terraces', IDE: 'pump', REE: 'turbine', ASPE: 'silo', PFE: 'silo' };
const kindOf = c => KIND[deptOf(c)] || 'books';
function enter(code, n) {
  const c = courses.find(x => x.code === code); if (!c) return false;
  stopClass();
  course = c; close(); $('#dock').hidden = false;
  if (room) { const m = room.setModel(kindOf(c)); $('#goModel').title = m.name; cam.pos = [0, 1.62, 5.4]; cam.yaw = 0; cam.pitch = -.03; cam.lift = 0; go('seat'); }
  drawPosters(); const l = c.lectures.find(x => x.n === n), first = playlist()[0];
  attend(l || (first ? first.l : c.lectures[0] || null), l ? undefined : first ? first.f : null);
  if (!room) open('plan'); else { say(file ? 'Press Start class to begin, or drag to look around and tap the floor to walk.' : playlist().length ? 'There are no notes for this lecture yet. Choose another from the lecture plan, or look around the room.' : 'This course has no notes yet, only its syllabus. Press All courses to choose another.', 6000); setTimeout(() => { if (course === c && place === 'seat' && !mode && !K) go('board'); }, 2600); }
  return true;
}

// phones can drop the graphics context; build the room again when it comes back
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => {
  try { room = createRoom(canvas); } catch (e) { return; }
  room.setModel(course ? kindOf(course) : 'tractor'); guest = undefined; clockAt = -1; drawScenery(); drawClock(); drawBoard(true); drawPosters(); drawPlan(); if (course) setGuest(); if (pdf && !chalk && !lab) showPage(page); dirty = true;
});

(async () => {
  await Promise.all(['italic 500 58px "DM Sans"', '600 68px "DM Sans"', '500 40px "DM Sans"', '700 40px "DM Sans"'].map(f => document.fonts.load(f))).catch(() => {});
  if (room) { drawScenery(); drawClock(); drawBoard(); room.setModel('tractor'); resize(); requestAnimationFrame(frame); }
  else say('This device cannot show the 3D room, but every lecture, card and quiz still works.');
  await loadCourses(); drawPosters(); drawPlan();
  const q = new URLSearchParams(location.search);
  if (!(q.get('course') && enter(q.get('course'), +q.get('l')))) open('courses');
})();

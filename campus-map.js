// The campus front: move around the map, search it, walk to a building, go inside, pick a floor, a room and a lecture.
// The address bar holds where the visitor is: #at=fmpe  #at=fmpe&floor=2  #at=fmpe&floor=2&room=FMPE5.2&l=4  #at=library&from=gate  #map
import { $, $$, esc, load, save, DEPTS, HANDS, handHref, handsIn, dept, loadCourses, loadLibrary, readHref, classHref } from './college.js';
import { WORLD, PLACES, CATS, place, doorOf, walk } from './campus-data.js';
import { campusSvg } from './campus-draw.js';

const root = $('#campus'), stage = $('#cmStage'), land = $('#cmLand'), pins = $('#cmPins'), card = $('#cmCard'), welcome = $('#cmWelcome'), inside = $('#cmInside'), say = $('#cmSay');
const phone = matchMedia('(max-width:900px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
const many = (n, one) => `${n} ${n === 1 ? one : one + 's'}`;
land.innerHTML = campusSvg(); const svg = $('svg', land);

// ---------- the view: one scale and one offset, for the drawing and the labels ----------
const V = { k: 1, x: 0, y: 0 }; let fit = 1, W = 0, H = 0, flying = 0, cat = '';
pins.innerHTML = PLACES.map(p => `<a href="${esc(p.href)}" class="cm-pin cm-${p.cat}" data-at="${p.id}">${esc(p.short)}</a>`).join('');
const pinEls = $$('.cm-pin', pins).map(el => { const p = place(el.dataset.at), top = { timetable: 28, classroom: 20, farm: -40, library: 34, bss: 24, gate: 84, technology: 28 }[p.id] ?? 14; return { el, p, x: p.x + p.w / 2, y: p.y - p.h - p.d - top }; });
function paint() {
  svg.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.k})`;
  for (const { el, x, y } of pinEls) el.style.transform = `translate(${(x * V.k + V.x).toFixed(1)}px,${(y * V.k + V.y).toFixed(1)}px) translate(-50%,-100%)`;
  root.classList.toggle('far', V.k < .45);
}
const topPad = () => phone.matches ? 58 : 60;
function clampView() {
  V.k = Math.max(fit * .85, Math.min(3, V.k));
  const mx = W / 2, my = H / 2; V.x = Math.min(mx, Math.max(mx - WORLD.w * V.k, V.x)); V.y = Math.min(my, Math.max(my - WORLD.h * V.k, V.y));
}
const home = () => ({ k: fit, x: (W - WORLD.w * fit) / 2, y: topPad() + (H - topPad() - WORLD.h * fit) / 2 });
function measure() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || (w === W && h === H)) return;
  const was = fit, first = !W, cx = (W / 2 - V.x) / V.k, cy = (H / 2 - V.y) / V.k; W = w; H = h; fit = Math.min(W / WORLD.w, (H - topPad() - 8) / WORLD.h);
  if (first || Math.abs(V.k - was) < .01) Object.assign(V, home()); else { V.x = W / 2 - cx * V.k; V.y = H / 2 - cy * V.k; clampView(); }
  paint();
}
function fly(to, ms = 420) {
  cancelAnimationFrame(flying); if (calm.matches || !ms) { Object.assign(V, to); clampView(); return paint(); }
  const a = { ...V }, t0 = performance.now();
  const step = t => { const q = Math.min(1, (t - t0) / ms), e = 1 - (1 - q) ** 3; V.k = a.k + (to.k - a.k) * e; V.x = a.x + (to.x - a.x) * e; V.y = a.y + (to.y - a.y) * e; paint(); if (q < 1) flying = requestAnimationFrame(step); };
  flying = requestAnimationFrame(step);
}
const zoomAt = (f, px = W / 2, py = H / 2, ms = 0) => { const k = Math.max(fit * .85, Math.min(3, V.k * f)), r = k / V.k, to = { k, x: px - (px - V.x) * r, y: py - (py - V.y) * r }; if (ms) return fly(to, ms); cancelAnimationFrame(flying); Object.assign(V, to); clampView(); paint(); };
const showBox = (x0, y0, x1, y1, max = 1.25) => { // keep the box clear of the card that covers the lower part of a phone
  const low = phone.matches && root.classList.contains('full') ? H * .5 : H, k = Math.min(max, (W - 60) / (x1 - x0), (low - topPad() - 40) / (y1 - y0));
  fly({ k: Math.max(k, fit * .85), x: W / 2 - (x0 + x1) / 2 * k, y: (topPad() + low) / 2 - (y0 + y1) / 2 * k });
};
new ResizeObserver(measure).observe(stage); measure();

// mouse drags anywhere; on a phone one finger scrolls the page until the full map is open, two fingers always move the map
const fingers = new Map(); let moved = 0, pinch = null;
stage.addEventListener('pointerdown', e => { if (e.target.closest('.cm-ui,.cm-inside') || e.button) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0; pinch = null; cancelAnimationFrame(flying); });
addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], r = stage.getBoundingClientRect(), now = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top };
    if (pinch) { V.x += now.x - pinch.x; V.y += now.y - pinch.y; zoomAt(now.d / pinch.d, now.x, now.y); } pinch = now;
  } else if (fingers.size === 1 && moved > 6) { stage.classList.add('drag'); V.x += dx; V.y += dy; clampView(); paint(); }
});
const lift = e => { fingers.delete(e.pointerId); pinch = null; if (!fingers.size) stage.classList.remove('drag'); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
stage.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest('.cm-inside')) e.preventDefault(); }, { passive: false });
stage.addEventListener('dragstart', e => e.preventDefault());
stage.addEventListener('wheel', e => { if (e.target.closest('.cm-inside') || !(e.ctrlKey || e.metaKey || root.classList.contains('full'))) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .004 : .0016)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
stage.addEventListener('keydown', e => {
  if (e.target !== stage) return; const d = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
  if (d) { e.preventDefault(); V.x += d[0]; V.y += d[1]; clampView(); paint(); } else if (e.key === '+' || e.key === '=') zoomAt(1.3, W / 2, H / 2, 200); else if (e.key === '-') zoomAt(1 / 1.3, W / 2, H / 2, 200); else if (e.key === '0') fly(home());
});
stage.addEventListener('click', e => {
  const z = e.target.closest('[data-zoom]'); if (z) { const v = z.dataset.zoom; if (v === 'in') zoomAt(1.45, W / 2, H / 2, 220); else if (v === 'out') zoomAt(1 / 1.45, W / 2, H / 2, 220); else fly(home()); return; }
  if (moved > 8) { e.preventDefault(); moved = 0; return; }
  const b = e.target.closest('[data-at]'); if (b && !e.target.closest('.cm-inside') && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); go({ at: b.dataset.at }); }
}, true);
// a building reached with Tab slides into view
pins.addEventListener('focusin', e => { stage.scrollLeft = stage.scrollTop = 0; const q = pinEls.find(x => x.el === e.target); if (!q || !e.target.matches(':focus-visible')) return; const x = q.x * V.k + V.x, y = q.y * V.k + V.y; if (x < 60 || x > W - 60 || y < 90 || y > H - 30) fly({ k: V.k, x: W / 2 - q.x * V.k, y: H / 2 - q.y * V.k }, 200); });
$('#cmChips').innerHTML = CATS.map(([id, n]) => `<button type="button" class="cm-chip cm-${id}" data-cat="${id}" aria-pressed="false">${n}</button>`).join('');
$('#cmChips').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = cat === b.dataset.cat ? '' : b.dataset.cat; $$('[data-cat]').forEach(x => x.setAttribute('aria-pressed', x.dataset.cat === cat)); for (const { el, p } of pinEls) el.classList.toggle('dim', !!cat && p.cat !== cat); for (const g of $$('.cm-b', land)) g.classList.toggle('dim', !!cat && place(g.dataset.at).cat !== cat); });
const clock = () => { const d = new Date(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60, hand = (a, l, w) => `<path d="M600 505L${(600 + Math.sin(a) * l).toFixed(1)} ${(505 - Math.cos(a) * l).toFixed(1)}" stroke="#22352c" stroke-width="${w}" stroke-linecap="round"/>`; $('#towerHands', land).innerHTML = hand(h * Math.PI / 6, 5.5, 2.2) + hand(m * Math.PI / 30, 8.5, 1.5); };
clock(); setInterval(clock, 30000);

// ---------- where the visitor is ----------
const FLOORS = [['g', 'Ground floor', 'Laboratories and services'], ['1', 'First floor', 'Semesters 1 to 4'], ['2', 'Second floor', 'Semesters 5 to 8'], ['3', 'Third floor', 'Electives and skill courses'], ['4', 'Fourth floor', 'M.Tech. and ICAR-NET']];
const floorOf = c => c.prog === 'mtech' ? '4' : /elective|skill/i.test(c.section) ? '3' : /[1-4]$/.test(c.section) ? '1' : '2';
const wing = c => c.prog === 'mtech' ? 'M.Tech. and ICAR-NET' : /elective/i.test(c.section) ? 'Electives' : /skill/i.test(c.section) ? 'Skill courses' : c.section;
let S = {}, courses = null, lib = null, libFailed = false, labs = null, opened = 0;
const parse = () => { const h = location.hash.slice(1); if (h === 'map') return { map: 1 }; const q = new URLSearchParams(h), at = q.get('at'); if (!place(at)) return {}; const o = { at }; for (const k of ['floor', 'room', 'l', 'from']) if (q.get(k)) o[k] = q.get(k); return o; };
const hashOf = s => s.at ? '#' + ['at', 'floor', 'room', 'l', 'from'].filter(k => s[k]).map(k => `${k}=${encodeURIComponent(s[k])}`).join('&') : s.map ? '#map' : '';
function go(next, { replace, quiet } = {}) {
  const url = location.pathname + location.search + hashOf(next); if (hashOf(next) !== location.hash) { if (replace) history.replaceState(null, '', url); else { history.pushState({ campus: 1 }, '', url); opened++; } }
  render(next, !quiet);
}
const leave = () => { if (opened > 0) { opened = Math.max(0, opened - 1); history.back(); } else go(up(S), { replace: true }); };
const up = s => s.room ? { at: s.at, floor: s.floor } : s.floor ? { at: s.at } : {};
addEventListener('popstate', () => { opened = Math.max(0, opened - 1); render(parse(), true); });
addEventListener('hashchange', () => { if (hashOf(S) !== location.hash && /^#(at=|map$)/.test(location.hash)) { render(parse(), true); const b = $('#campus').getBoundingClientRect(); if (b.bottom < 200 || b.top > innerHeight - 200) $('#campus').scrollIntoView({ behavior: 'instant' }); } });

let courseLoad;
const need = () => courseLoad ||= Promise.all([loadCourses(), new Promise(r => window.theciaeReady ? r() : (document.addEventListener('theciae-ready', r, { once: true }), setTimeout(r, 5000))).then(loadLibrary).catch(() => { libFailed = true; return { notes: [], quiz: {}, flash: {} }; }), import('./classroom-labs.js').then(m => m.LABS).catch(() => [])])
  .then(([c, l, b]) => { courses = c; lib = l; labs = b; lib.at = {}; for (const n of l.notes) (lib.at[n.code] ||= []).push(n); }).catch(e => { courseLoad = null; throw e; });
const notesOf = c => lib.at[c.code] || [];
// the lecture to open next: the first one with notes that is not ticked off yet
const nextLec = c => { const done = load('theciae-progress', {})[c.code] || {}, has = new Set(notesOf(c).map(n => n.lec)), r = c.lectures.filter(l => has.has(l.n)); return r.find(l => !done[l.n]) || r[0] || null; };

// inside a building the map behind it is out of reach of the keyboard; a full screen map hides the rest of the page
const seal = full => { for (const e of [pins, $('#cmChips'), $('.cm-zoom'), $('#cmFull')]) e.inert = !inside.hidden; stage.tabIndex = inside.hidden ? 0 : -1; $$('.skip-link,.site-header,.cm-list,.site-footer').forEach(e => { e.inert = full; }); };
function render(s, move) {
  const was = S; S = s; const p = s.at && place(s.at), full = !!(s.map || (p && phone.matches));
  root.classList.toggle('full', full); document.documentElement.classList.toggle('cm-lock', full); $('#cmFull').setAttribute('aria-expanded', full); $('#cmFull').textContent = full ? 'Close map' : 'Full map';
  measure(); if (full) stage.removeAttribute('data-embedded'); else stage.setAttribute('data-embedded', '');
  for (const { el, p: q } of pinEls) q.id === s.at ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current');
  for (const g of $$('.cm-b', land)) g.classList.toggle('on', g.dataset.at === s.at);
  welcome.hidden = !!p; card.hidden = !p; inside.hidden = !(p && s.floor); seal(full);
  if (!p) { drawRoute(null); if (was.at) { fly(home()); if (move) (pinEls.find(x => x.p.id === was.at)?.el || stage).focus({ preventScroll: true }); } return; }
  const route = s.from && place(s.from) && s.from !== s.at ? walk(place(s.from), p) : null; drawRoute(route);
  if (s.at !== was.at || s.from !== was.from || full !== !!was.fullWas) { if (route) { const xs = route.points.map(q => q[0]), ys = route.points.map(q => q[1]); showBox(Math.min(...xs) - 120, Math.min(...ys) - 170, Math.max(...xs) + 120, Math.max(...ys) + 40); } else showBox(p.x - 110, p.y - p.h - p.d - 90, p.x + p.w + 110, p.y + 80); }
  S.fullWas = full;
  const draw = () => { if (S !== s) return; if (s.room && !s.floor && courses) { const c = courses.find(x => x.code === s.room); s.floor = c ? floorOf(c) : 'g'; inside.hidden = false; seal(full); } s.room ? roomCard(p, s) : placeCard(p, s, route); if (s.floor) floorPlan(p, s, was); };
  draw(); card.scrollTop = 0;
  if (move) { const h = $('h2', card); if (h) h.focus({ preventScroll: true }); say.textContent = s.room ? '' : s.floor ? `Inside ${p.name}` : p.name; }
  if (!courses && (p.cat === 'dept' || s.floor || s.room)) need().then(() => { const f = card.contains(document.activeElement); draw(); if (f) $('h2', card)?.focus({ preventScroll: true }); }).catch(() => { if (S === s) { const b = '<p>The course list did not load. Check your connection.</p><button type="button" class="button button-primary" data-act="retry">Try again</button>'; if (s.floor) $('#cmPlan').innerHTML = b; else $('.cm-count', card)?.insertAdjacentHTML('afterend', b); } });
  if (!s.room) save('theciae-place', p.id);
}
function drawRoute(r) {
  const g = $('#route', land); if (!r) { g.innerHTML = ''; return; }
  const d = 'M' + r.points.map(p => p.join(' ')).join('L'); const [a, b] = [r.points[0], r.points.at(-1)];
  g.innerHTML = `<path d="${d}" fill="none" stroke="#fff" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><path class="cm-walk" d="${d}" pathLength="100" fill="none" stroke="#1e6b4e" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${a[0]}" cy="${a[1]}" r="9" fill="#fff" stroke="#1e6b4e" stroke-width="5"/><circle cx="${b[0]}" cy="${b[1]}" r="10" fill="#cf5236" stroke="#fff" stroke-width="3"/>`;
}

// ---------- cards ----------
const close = l => `<button type="button" class="cm-x" data-act="close" aria-label="${l}">×</button>`;
function placeCard(p, s, route) {
  const d = p.cat === 'dept', mine = d && courses ? courses.filter(c => c.dept === p.id) : [], lit = lib ? mine.filter(c => notesOf(c).length) : [];
  const count = !d ? '' : !courses ? '<p class="cm-count">Counting its courses…</p>' : `<p class="cm-count">${libFailed ? `${mine.length} courses. The notes list did not load.` : lit.length ? `<b>${lit.length} of ${mine.length} courses</b> have notes ready.` : `${mine.length} courses, syllabus only so far. No notes yet.`}</p>`;
  const from = PLACES.filter(x => x.id !== p.id), last = s.from || 'gate';
  const dir = p.id === 'gate' && !s.from ? '' : route ? `<section class="cm-dir"><h3>Walking from <select id="cmFrom" aria-label="Start from">${from.map(x => `<option value="${x.id}"${x.id === s.from ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></h3><ol>${route.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><button type="button" class="cm-text" data-act="nodir">Hide the way</button></section>` : '';
  const acts = p.id === 'gate' ? `<button type="button" class="button button-primary" data-go="library&from=gate">Walk to the library</button><button type="button" class="button button-plain" data-go="classroom&from=gate">Walk to the lecture halls</button>`
    : `${s.floor ? '<button type="button" class="button button-primary" data-act="out">Go back outside</button>' : `<button type="button" class="button button-primary" data-act="in">Go inside</button>`}${route ? '' : `<button type="button" class="button button-plain" data-act="dir" data-from="${last === p.id ? 'gate' : last}">Directions</button>`}`;
  card.innerHTML = `${close(s.floor ? 'Leave the building' : 'Close')}<p class="cm-kind">${d ? 'Department' : CATS.find(x => x[0] === p.cat)[1]}</p><h2 tabindex="-1">${esc(p.name)}</h2><p>${esc(p.about)}</p>${count}<div class="cm-acts">${acts}</div>${dir}${p.enter ? `<a class="cm-big" href="${esc(p.href)}">${esc(p.enter)} <span aria-hidden="true">→</span></a>` : d ? `<a class="cm-big" href="${esc(p.href)}">Its courses as a plain list <span aria-hidden="true">→</span></a>` : ''}`;
}
function roomCard(p, s) {
  if (!courses) { card.innerHTML = `${close('Leave the room')}<h2 tabindex="-1">${esc(s.room)}</h2><p class="cm-count">Opening the door…</p>`; return; }
  const c = courses.find(x => x.code === s.room); if (!c) { card.innerHTML = `${close('Close')}<h2 tabindex="-1">Room not found</h2><p>There is no course with the code ${esc(s.room)}.</p>`; return; }
  const ns = notesOf(c), done = load('theciae-progress', {})[c.code] || {}, nx = nextLec(c), whole = ns.filter(n => n.lec == null || !c.lectures.some(l => l.n === n.lec)), code = encodeURIComponent(c.code), word = c.prog === 'mtech' ? 'Topic' : 'Lecture';
  const read = (n, i = 0) => { const h = readHref(n); return `<a class="cm-text" href="${esc(h)}"${h.startsWith('view') ? '' : ' target="_blank" rel="noopener"'} aria-label="Read ${esc(n.title)}">Read${i ? ' ' + (i + 1) : ''}</a>`; };
  const row = l => { const n = ns.filter(x => x.lec === l.n); return `<li class="${n.length ? 'lit' : ''}${String(l.n) === s.l ? ' pick' : ''}" data-l="${l.n}"><span class="cm-n">${l.n}</span><div><p>${esc(l.t)}</p>${n.length ? `<span class="cm-lacts">${n.slice(0, 4).map((x, i) => read(x, i)).join('')}<a class="cm-text" href="${classHref(c.code, l.n)}" aria-label="${word} ${l.n} in the 3D classroom">3D classroom</a>${done[l.n] ? '<i>Done</i>' : ''}</span>` : `<span class="cm-lacts"><i>Topic only</i></span>`}</div></li>`; };
  const practice = [...handsIn(c.dept).filter(h => c.lectures.some(l => h.match.test(l.t))).map(h => [handHref(h), h.title]), ...(labs || []).filter(l => dept(c.dept).labs.includes(l.id) && c.lectures.some(x => l.match.test(x.t))).map(l => [`laboratories.html#lab=${l.id}`, l.title])].slice(0, 4);
  const also = [lib.quiz[c.code] && [`exams.html?course=${code}`, 'Practice paper'], (lib.flash[c.code] || lib.quiz[c.code]) && [`reels.html?course=${code}`, 'Revision cards'], [`library.html?course=${code}`, 'In the library'], [`course/${code}.html`, 'Syllabus page']].filter(Boolean);
  card.innerHTML = `${close('Leave the room')}<p class="cm-kind">${esc(c.code)} · ${esc(wing(c))}</p><h2 tabindex="-1">${esc(c.title)}</h2>
    <p class="cm-count">${ns.length ? `<b>${many(ns.length, 'note')} ready.</b>` : libFailed ? 'The notes list did not load.' : '<b>No notes yet.</b> You can read the topics, and send notes if you have them.'}</p>
    <div class="cm-acts">${ns.length ? `<a class="button button-primary" href="${classHref(c.code, nx && nx.n)}">${nx ? `3D classroom, ${word.toLowerCase()} ${nx.n}` : '3D classroom'}</a>` : `<a class="button button-primary" href="course/${code}.html">Read the syllabus</a><a class="button button-plain" href="mailto:theciaenotes@gmail.com?subject=${encodeURIComponent(`Notes for ${c.code} ${c.title}`)}">Send notes</a>`}</div>
    ${whole.length ? `<h3>Whole-course notes</h3><ul class="cm-whole">${whole.map(n => `<li><span>${esc(n.title)}</span>${read(n, 0)}</li>`).join('')}</ul>` : ''}
    ${c.lectures.length ? `<h3>${word}s</h3><ol class="cm-lecs">${c.lectures.map(row).join('')}</ol>` : ''}
    ${practice.length ? `<h3>Practicals for this course</h3><ul class="cm-links">${practice.map(([h, t]) => `<li><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>` : ''}
    <h3>Also for this course</h3><ul class="cm-links">${also.map(([h, t]) => `<li><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>`;
  if (s.l) requestAnimationFrame(() => { const li = $('.pick', card); if (li) card.scrollTop = li.offsetTop - card.clientHeight / 3; });
}

// ---------- inside a building ----------
const roomLink = (href, title, sub, on, extra = '') => `<li><a class="cm-room ${on ? 'lit' : 'dark'}" href="${esc(href)}" ${extra}><b>${esc(title)}</b><span>${esc(sub)}</span><i class="cm-desks" aria-hidden="true"></i></a></li>`;
const corridor = (name, rooms) => rooms.length ? `<section><ul class="cm-rooms">${rooms.join('')}</ul><h3 class="cm-corr">${esc(name)}</h3></section>` : '';
const courseRoom = (c, floor, at) => { const n = notesOf(c).length; return roomLink(hashOf({ at, floor, room: c.code }), c.title, `${c.code} · ${n ? many(n, 'note') + ' ready' : 'Syllabus only'}`, n, `data-room="${esc(c.code)}"${S.room === c.code ? ' aria-current="true"' : ''}`); };
const moreFor = k => { const m = new Map(); for (const d of DEPTS) for (const [h, t] of d.more) if (h.startsWith(k)) m.set(h, t); return [...m]; };
const handRoom = h => roomLink(handHref(h), h.title, 'Do it yourself', true), labRoom = l => roomLink(`laboratories.html#lab=${l.id}`, l.title, 'Explore with sliders', true);
function plans(p) { // [corridor name, rooms] for one floor
  const d = p.cat === 'dept' && dept(p.id), f = S.floor;
  if (d && f !== 'g') { const list = courses.filter(c => c.dept === d.id && floorOf(c) === f), by = new Map(); for (const c of list) { const w = wing(c); if (!by.has(w)) by.set(w, []); by.get(w).push(c); } return [...by].map(([w, cs]) => [w, cs.sort((a, b) => !notesOf(a).length - !notesOf(b).length).map(c => courseRoom(c, f, p.id))]); }
  if (d) return [['Laboratories', [...handsIn(d.id).map(handRoom), ...d.labs.map(id => labs.find(l => l.id === id)).filter(Boolean).map(labRoom)]], ['Field, workshop and technology', d.more.map(([h, t]) => roomLink(h, t, h.startsWith('farm') ? 'On the farm' : h.startsWith('workshop') ? 'In the workshop' : 'Technology centre', true))],
    ['Services', [roomLink(`library.html?view=books&dept=${d.id}`, 'Books', 'Free to read', true), roomLink(`library.html?dept=${d.id}`, 'Notes', lib.notes.some(n => courses.some(c => c.code === n.code && c.dept === d.id)) ? 'PDF notes' : 'No notes yet', lib.notes.some(n => courses.some(c => c.code === n.code && c.dept === d.id))), roomLink('exams.html', 'Practice papers', 'Timed, with review', true)]]];
  if (p.id === 'classroom') return DEPTS.map(x => [x.name, courses.filter(c => c.dept === x.id && notesOf(c).length).map(c => courseRoom(c, 'g', 'classroom'))]);
  if (p.id === 'laboratories') return [['Robotics laboratory', HANDS.filter(h => h.page).map(handRoom)], ...DEPTS.map(x => [x.name, [...HANDS.filter(h => h.dept === x.id && !h.page).map(handRoom), ...x.labs.map(id => labs.find(l => l.id === id)).filter(Boolean).map(labRoom)]])];
  if (p.id === 'library') return [['Books', DEPTS.map(x => roomLink(`library.html?view=books&dept=${x.id}`, x.short, 'Free books', true))], ['Reading hall', [roomLink('library.html?view=desk', 'Saved', 'Your saved books and notes', true), roomLink('library.html', 'Notes', `${lib.notes.length || 'PDF'} notes to read`, true), roomLink('reels.html', 'Revision cards', 'Short cards to swipe', true)]]];
  if (p.id === 'exams') return [['Exam halls', [roomLink('exams.html', 'Practice papers', 'Timed, with review', true), roomLink('index.html#quizzes', 'Quick quiz corner', 'Five questions each', true)]]];
  if (p.id === 'timetable') return [['Clock tower', [roomLink('timetable.html', 'My timetable', 'A suggested week', true)]]];
  if (p.id === 'notices') return [['Jobs', [roomLink('notices.html', 'Jobs and fellowships', 'Official recruitment pages', true), roomLink('links.html', 'Useful links', 'Societies, journals, universities', true)]]];
  if (p.id === 'technology') return [['Demonstration rooms', moreFor('technology').map(([h, t]) => roomLink(h, t, 'Try it', true))]];
  if (p.id === 'workshop') return [['Machine shop', moreFor('workshop').map(([h, t]) => roomLink(h, t, 'At the machine', true))]];
  if (p.id === 'farm') return [['Field stations', moreFor('farm').map(([h, t]) => roomLink(h, t, 'In the field', true))]];
  return [];
}
function floorPlan(p, s, was) {
  const d = p.cat === 'dept', plan = $('#cmPlan'), same = was.at === s.at && was.floor === s.floor && was.room !== s.room && plan.childElementCount;
  $('#cmSign').textContent = d ? `${p.name}, ${(FLOORS.find(f => f[0] === s.floor) || FLOORS[0])[1].toLowerCase()}` : p.name;
  if (!courses) { $('#cmLift').innerHTML = ''; plan.innerHTML = '<p class="cm-wait">Switching on the lights…</p>'; return; }
  const open = FLOORS.filter(f => f[0] === 'g' || courses.some(c => c.dept === p.id && floorOf(c) === f[0])); if (d && !open.some(f => f[0] === s.floor)) s.floor = 'g';
  if (same) { $$('[data-room]', plan).forEach(a => a.dataset.room === s.room ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); return; }
  $('#cmLift').innerHTML = d ? [...open].reverse().map(f => `<button type="button" data-floor="${f[0]}" ${f[0] === s.floor ? 'aria-current="true"' : ''} aria-label="${f[1]}: ${f[2]}"><b>${f[0].toUpperCase()}</b><span>${f[2]}</span></button>`).join('') : '';
  plan.innerHTML = (d && s.floor !== 'g' || p.id === 'classroom' ? '<p class="cm-key"><span><i class="on"></i> Lights on: notes ready</span><span><i></i> Lights off: syllabus only</span></p>' : '') + plans(p).map(([n, r]) => corridor(n, r)).join('') || '<p class="cm-wait">Nothing on this floor yet.</p>'; plan.scrollTop = 0;
}

// ---------- clicks in the card and inside ----------
const firstFloor = p => { if (p.cat !== 'dept' || !courses) return p.cat === 'dept' ? '1' : 'g'; const sem = load('theciae-timetable', null), c = courses.find(x => x.dept === p.id && x.section === sem) || courses.find(x => x.dept === p.id && notesOf(x).length); return c ? floorOf(c) : '1'; };
root.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'), r = e.target.closest('[data-room]'), f = e.target.closest('[data-floor]'), g = e.target.closest('[data-go]');
  if (r && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); return go({ at: S.at, floor: S.floor, room: r.dataset.room }, { replace: !!S.room }); }
  if (f) { go({ at: S.at, floor: f.dataset.floor }, { replace: true, quiet: true }); $(`[data-floor="${f.dataset.floor}"]`)?.focus(); say.textContent = f.getAttribute('aria-label'); return; }
  if (g) { const [at, from] = g.dataset.go.split('&from='); return go({ at, from }); }
  if (e.target.closest('#cmFull')) return S.map || root.classList.contains('full') ? (S.map ? leave() : go({})) : go({ map: 1 });
  if (!a) return; const act = a.dataset.act, p = place(S.at);
  if (act === 'in') { const enter = () => go({ at: S.at, floor: firstFloor(p) }); courses ? enter() : need().then(enter, enter); }
  else if (act === 'out') go({ at: S.at });
  else if (act === 'dir') go({ at: S.at, floor: undefined, from: a.dataset.from }); else if (act === 'nodir') go({ at: S.at }, { replace: true });
  else if (act === 'close') go(up(S)); else if (act === 'retry') { const s = S; S = {}; render(s, true); }
});
card.addEventListener('change', e => { if (e.target.id === 'cmFrom') { go({ at: S.at, from: e.target.value }, { replace: true, quiet: true }); $('#cmFrom')?.focus(); } });
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return; if (S.at) go(up(S)); else if (S.map) go({}); });

// ---------- search: buildings, courses, lectures and practicals in one box ----------
const box = $('#introQuery'), hits = $('#cmHits'); let index = null, found = [], cur = -1;
const words = s => (String(s).toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) || []).filter(w => !['and', 'of', 'the', 'in', 'to', 'for', 'a'].includes(w)).map(w => w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w);
async function buildIndex() {
  await need(); if (index) return; index = [];
  const add = (kind, title, sub, to, extra, rank) => index.push({ kind, title, sub, to, w: words(title), x: words(extra), rank });
  for (const p of PLACES) add('Building', p.name, p.cat === 'dept' ? 'Department' : 'On campus', { at: p.id }, p.words + ' ' + p.short, 0);
  for (const h of HANDS) add('Practical', h.title, h.page ? 'Robotics laboratory' : 'Do it yourself', handHref(h), h.does + (h.page ? ' lab robot robotics automation' : ' lab'), 1);
  add('Practical', 'Robotics laboratory', 'Three robots to set up', 'robotics.html', 'lab robot automation farm', 0);
  for (const l of labs) add('Practical', l.title, 'Laboratory', `laboratories.html#lab=${l.id}`, l.does + ' lab', 2);
  for (const [h, t] of new Map(DEPTS.flatMap(d => d.more))) add('Practical', t, h.startsWith('farm') ? 'Farm' : h.startsWith('work') ? 'Workshop' : 'Technology centre', h, 'lab', 2);
  for (const c of courses) {
    const has = new Set(notesOf(c).map(n => n.lec)), at = { at: c.dept, floor: floorOf(c), room: c.code }, n = notesOf(c).length, code = c.code.replace('-', ' ') + ' ' + c.code.replace(/[-.]/g, '');
    add('Course', c.title, `${c.code} · ${wing(c)} · ${n ? many(n, 'note') : 'syllabus only'}`, at, code + ' ' + wing(c), n ? 1 : 3);
    for (const l of c.lectures) add('Lecture', l.t, `${c.code} ${c.title}, ${l.n} · ${has.has(l.n) ? 'notes ready' : 'topic only'}`, { ...at, l: String(l.n) }, code + ' ' + c.title + ' lecture ' + l.n, has.has(l.n) ? 4 : 6);
  }
}
function look(q) {
  const ws = words(q); if (!ws.length) return []; const out = [];
  for (const i of index) { let s = 0, ok = true; for (const w of ws) { const a = i.w.some(x => x.startsWith(w)), b = !a && i.x.some(x => x.startsWith(w)); if (!a && !b) { ok = false; break; } s += a ? 3 : 1; } if (ok) out.push([s * 4 - i.rank * 2 - i.w.length * .15, i]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 7).map(x => x[1]);
}
const shut = () => { hits.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); cur = -1; };
function list() {
  const q = box.value.trim(); if (!q) return shut(); if (!index) { hits.innerHTML = '<li class="cm-none">Looking…</li>'; hits.hidden = false; return; }
  found = look(q); cur = -1; box.removeAttribute('aria-activedescendant');
  hits.innerHTML = found.map((h, i) => `<li role="option" id="cmHit${i}" data-i="${i}" aria-selected="false"><b>${esc(h.title)}</b><span>${esc(h.kind)} · ${esc(h.sub)}</span></li>`).join('') + `<li role="option" id="cmHit${found.length}" data-i="${found.length}" aria-selected="false" class="cm-all"><b>${found.length ? 'See every matching course' : 'No match here. Search all courses'}</b></li>`;
  hits.hidden = false; box.setAttribute('aria-expanded', 'true');
}
function choose(i) { const h = found[i]; shut(); if (!h) { if (!$('#resources')) { location.href = 'index.html?q=' + encodeURIComponent(box.value.trim()) + '#search'; return; } const s = $('#searchInput'); if (s) { s.value = box.value; s.dispatchEvent(new Event('input', { bubbles: true })); } if (S.at || S.map) go({}, { quiet: true }); requestAnimationFrame(() => $('#resources').scrollIntoView()); return; } if (typeof h.to === 'string') { location.href = h.to; return; } box.blur(); go(h.to); }
let wait; box.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { list(); if (!index) buildIndex().then(list).catch(() => { hits.innerHTML = '<li class="cm-none">Search did not load. Check your connection.</li>'; }); }, 90); });
box.addEventListener('focus', () => { buildIndex().catch(() => {}); if (box.value) list(); });
box.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !hits.hidden) { e.preventDefault(); return shut(); }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !hits.hidden && index) { e.preventDefault(); const n = found.length + 1; cur = (cur + (e.key === 'ArrowDown' ? 1 : cur < 0 ? 0 : -1) + n) % n; $$('[role=option]', hits).forEach((o, i) => o.setAttribute('aria-selected', i === cur)); box.setAttribute('aria-activedescendant', 'cmHit' + cur); $('#cmHit' + cur).scrollIntoView({ block: 'nearest' }); }
});
$('#introSearch').addEventListener('submit', async e => { e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(wait); const pick = cur; if (!box.value.trim()) return box.focus(); try { await buildIndex(); } catch (x) {} if (!index) return choose(99); found = look(box.value); choose(pick >= 0 ? pick : 0); });
hits.addEventListener('pointerdown', e => e.preventDefault());
hits.addEventListener('click', e => { const o = e.target.closest('[data-i]'); if (o) choose(+o.dataset.i); });
document.addEventListener('click', e => { if (!e.target.closest('#introSearch')) shut(); });
phone.addEventListener('change', () => { const s = S; S = {}; W = 0; render(s, false); });

render(parse(), false);

// Shared by every campus page: departments, courses, the notes catalogue and the weekly timetable.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

// `labs` are ids in classroom-labs.js; `more` are practicals in the farm, workshop and technology centre
export const DEPTS = [
  { id: 'fmpe', name: 'Farm Machinery and Power Engineering', short: 'Farm Machinery & Power', labs: ['plough', 'sprayer'], more: [['farm.html#seeddrill', 'Calibrate a seed drill'], ['farm.html#draft', 'Estimate the draft of an implement'], ['farm.html#season', 'Plan the sowing season'], ['farm.html#slip', 'Measure tractor wheel slip'], ['workshop.html#turning', 'Turn a shaft on the lathe'], ['workshop.html#drilling', 'Drill holes in a plate'], ['workshop.html#welding', 'Find the heat input of a weld'], ['workshop.html#bend', 'Cut the blank for a bent bracket'], ['workshop.html#pattern', 'Size a pattern for a casting'], ['technology.html#lab=drone', 'Set up a spraying drone'], ['technology.html#lab=guidance', 'Steer without overlap']] },
  { id: 'swce', name: 'Soil and Water Conservation Engineering', short: 'Soil & Water Conservation', labs: ['runoff', 'level', 'channel'], more: [['farm.html#infiltration', 'Read a double ring infiltrometer'], ['technology.html#lab=moisture', 'Read a soil sensor and decide']] },
  { id: 'ide', name: 'Irrigation and Drainage Engineering', short: 'Irrigation & Drainage', labs: ['pump', 'channel'], more: [['farm.html#infiltration', 'Read a double ring infiltrometer'], ['technology.html#lab=moisture', 'Read a soil sensor and decide'], ['technology.html#lab=solarpump', 'Size a solar pump']] },
  { id: 'pfe', name: 'Processing and Food Engineering', short: 'Processing & Food', labs: ['dryer'], more: [['technology.html#lab=grader', 'Test an AI fruit grader']] },
  { id: 'ree', name: 'Renewable Energy Engineering', short: 'Renewable Energy', labs: ['wind', 'biogas'], more: [['technology.html#lab=solarpump', 'Size a solar pump']] },
  { id: 'bss', name: 'Basic and Supporting Sciences', short: 'Basic & Supporting Sciences', labs: [], more: [] },
];
// practicals the student performs by hand (handson-labs.js holds the work itself)
export const HANDS = [
  { id: 'vnotch', title: 'Measure flow with a V-notch', dept: 'ide', does: 'Set the valve, read the hook gauge, time the tank and find the discharge coefficient.', match: /notch|weir|flow measure|measurement of (irrigation )?water|orifice/i },
  { id: 'levelling', title: 'Run a line of levels', dept: 'swce', does: 'Set up a dumpy level, centre the bubble, read the staff and close back on the bench mark.', match: /levell?ing|bench ?mark|dumpy/i },
  { id: 'seedrate', title: 'Calibrate a seed drill by hand', dept: 'fmpe', does: 'Jack up the drill, turn the wheel 50 times, weigh the seed and set the lever.', match: /seed.?drill|sowing|calibration/i },
  { id: 'moisture', title: 'Find grain moisture by oven', dept: 'pfe', does: 'Weigh, grind, dry, cool and weigh again, then work out the moisture content.', match: /moisture content|moisture (measure|determin)|equilibrium moisture/i },
  // the robotics laboratory: these live on a page of their own, and belong to two departments
  { id: 'arm', title: 'Pick a tomato with a robot arm', dept: 'bss', also: 'fmpe', page: 'robotics.html', does: 'Work out two joint angles, send them to the arm and pick a ripe fruit.', match: /robot|kinematics? chain|electrical actuation|harvesting systems using ai/i },
  { id: 'rowbot', title: 'Steer a weeding robot along a row', dept: 'bss', also: 'fmpe', page: 'robotics.html', does: 'Calibrate the camera, measure how the robot weaves and tune its steering.', match: /robot|autonomous|navigation|weeders|automatic weeding/i },
  { id: 'spot', title: 'Spray only the weeds', dept: 'fmpe', also: 'bss', page: 'robotics.html', does: 'Teach a camera to tell leaf from soil, then time the nozzles so that they hit.', match: /robot|variable.rate|machine vision|sprayer|weeds and|automatic weeding/i },
];
export const handHref = h => `${h.page || 'laboratories.html'}#do=${h.id}`, handsIn = id => HANDS.filter(h => h.dept === id || h.also === id);
const SKILL = { 1: 'fmpe', 2: 'fmpe', 3: 'fmpe', 4: 'ree', 5: 'fmpe', 6: 'fmpe', 7: 'ree', 8: 'ree', 9: 'ree', 10: 'ree', 11: 'ree', 12: 'ide', 13: 'ide', 14: 'swce', 15: 'swce', 16: 'ide', 17: 'swce', 18: 'swce', 19: 'pfe', 20: 'pfe', 21: 'pfe', 22: 'pfe', 23: 'pfe', 24: 'pfe' };
export const deptOf = code => {
  const sec = code.match(/^SEC(\d+)$/), p = code.match(/^[A-Z]+/);
  if (sec) return SKILL[sec[1]] || 'bss';
  return { FMPE: 'fmpe', SWCE: 'swce', IDE: 'ide', PFE: 'pfe', ASPE: 'pfe', REE: 'ree' }[p && p[0]] || 'bss';
};
export const dept = id => DEPTS.find(d => d.id === id);

// one flat list: { code, title, lectures:[{n,t}], prog:'btech'|'mtech', section, dept }
let courses;
export const loadCourses = () => courses ||= Promise.all([['courses.json', 'btech'], ['mtech.json', 'mtech']].map(([f, prog]) =>
  fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })
    .then(ss => ss.flatMap(s => s.courses.map(c => ({ ...c, prog, section: s.section, dept: deptOf(c.code) }))))))
  .then(x => x.flat()).catch(e => { courses = null; throw e; });

// the catalogue: { notes:[{path,url,title,code,lec}], quiz:{CODE:url}, flash:{CODE:url} }
// Same cache key and order of sources as the homepage (app.js), so a visit costs one request in all.
const REPO = 'kumarmohit69948-hub/theciae', KEY = 'theciae-files-v3';
async function tree() {
  try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Array.isArray(c.files)) return c; } catch (e) {}
  const keep = o => { try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} return o; };
  try { const r = await fetch('/api/files'); if (r.ok) { const o = await r.json(); if (o.files && o.files.length) return keep(o); } } catch (e) {}
  const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`); if (!r.ok) throw new Error('GitHub ' + r.status);
  const t = (await r.json()).tree.filter(e => e.path.startsWith('courses/'));
  return keep({ branch: 'main', files: t.filter(e => e.type === 'blob' && !/(\.gitkeep|README\.md)$/.test(e.path)).map(e => e.path), dirs: t.filter(e => e.type === 'tree').map(e => e.path) });
}
let library;
export const loadLibrary = () => library ||= tree().then(({ files }) => {
  const out = { notes: [], quiz: {}, flash: {} };
  for (const path of files) {
    const seg = path.split('/'), at = seg.findIndex((s, i) => i > 1 && i < seg.length - 1 && / - /.test(s)); if (at < 0) continue; // electives sit one folder deeper
    const code = seg[at].split(' - ')[0].trim(), name = seg[seg.length - 1], url = '/' + seg.map(encodeURIComponent).join('/');
    if (/^quiz\.json$/i.test(name)) out.quiz[code] = url;
    else if (/^flashcards\.json$/i.test(name)) out.flash[code] = url;
    else if (/\.pdf$/i.test(name)) {
      const n = seg.length - 1 > at + 1 ? parseInt(seg[at + 1], 10) : NaN, base = name.replace(/\.pdf$/i, '');
      out.notes.push({ path, url, code, lec: isNaN(n) ? null : n, title: (base.startsWith(code) ? base.slice(code.length) : base).replace(/^[\s-]*([A-Z]{1,2}\d+[a-z]?\s+-\s+)?/, '') || base });
    }
  }
  return out;
}).catch(e => { library = null; throw e; });

// phones get the full-screen reader, laptops the browser's own viewer
export const readHref = n => matchMedia('(pointer:coarse),(max-width:900px)').matches ? 'view.html?f=' + encodeURIComponent(n.path) : n.url;
export const classHref = (code, n) => `classroom.html?course=${encodeURIComponent(code)}${n ? '&l=' + n : ''}`;

// ---- weekly timetable: a suggestion worked out from the syllabus, not an official one ----
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const PERIODS = [['09:00', '09:50'], ['10:00', '10:50'], ['11:00', '11:50'], ['12:00', '12:50'], ['14:00', '15:50']];
// week[day][period] = { kind:'class'|'lab'|'study'|'test', title, sub, href, code? }
// Lectures that have notes come first; `lib` (from loadLibrary) is optional.
export function buildWeek(list, lib) {
  const cs = list.filter(c => c.lectures.length), done = load('theciae-progress', {}), used = {}, labs = [...new Set(cs.flatMap(c => (dept(c.dept) || { labs: [] }).labs))];
  const study = { kind: 'study', title: 'Library hour', sub: 'Read ahead or finish notes', href: 'library.html' };
  let k = 0, l = 0;
  const has = {}; for (const n of lib ? lib.notes : []) if (n.lec != null) (has[n.code] ||= new Set()).add(n.lec);
  const cls = () => {
    const c = cs[k++ % cs.length], p = done[c.code] || {}, todo = c.lectures.filter(x => !p[x.n]), h = has[c.code], ready = h ? todo.filter(x => h.has(x.n)) : [], left = ready.length ? ready : todo, i = used[c.code] = (used[c.code] ?? -1) + 1, x = left[i] || c.lectures[i % c.lectures.length];
    return { kind: 'class', code: c.code, title: c.title, sub: x.t, n: x.n, notes: !!(h && h.has(x.n)), href: classHref(c.code, x.n) };
  };
  return DAYS.map((d, i) => PERIODS.map((p, j) => {
    if (i === 5) return j === 0 ? { kind: 'test', title: 'Weekly test', sub: 'A timed practice paper', href: 'exams.html' } : j === 1 ? { ...study, sub: 'Go over the week’s mistakes' } : null;
    if (j < 4) return j < cs.length ? cls() : study;
    if (i === 2 || !labs.length) return study;
    const id = labs[l++ % labs.length]; return { kind: 'lab', title: 'Laboratory', id, sub: '', href: 'laboratories.html#lab=' + id };
  }));
}
// where a date falls in the week: { day, period, now:true } or the next one coming up
export function slotAt(date = new Date()) {
  const m = date.getHours() * 60 + date.getMinutes(), mins = t => +t.slice(0, 2) * 60 + +t.slice(3), day = date.getDay() - 1;
  if (day >= 0) { const last = day === 5 ? 2 : 5; for (let j = 0; j < last; j++) if (m < mins(PERIODS[j][1])) return { day, period: j, now: m >= mins(PERIODS[j][0]) }; }
  return { day: day < 0 || day === 5 ? 0 : day + 1, period: 0, now: false };
}

// ---- page furniture ----
const nav = $('#siteNav'), tog = $('#navToggle');
if (nav && tog && document.body.classList.contains('campus')) {
  const set = on => { tog.closest('.site-header').classList.toggle('nav-open', on); tog.setAttribute('aria-expanded', on); };
  tog.addEventListener('click', () => { const on = tog.getAttribute('aria-expanded') !== 'true'; set(on); if (on) $('a', nav).focus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tog.getAttribute('aria-expanded') === 'true') { set(false); tog.focus(); } });
  document.addEventListener('click', e => { if (!e.target.closest('.site-header')) set(false); });
}
const y = $('#year'); if (y && document.body.classList.contains('campus')) y.textContent = new Date().getFullYear();
// course pages: on a phone, open PDFs in the site's own reader, because many phones download them instead
if (matchMedia('(pointer:coarse),(max-width:900px)').matches) for (const a of document.querySelectorAll('.cp-files a')) {
  const m = a.getAttribute('href').match(/^(?:\.\.)?\/(courses\/.+\.pdf)$/i); if (m) a.href = '../view.html?f=' + encodeURIComponent(decodeURIComponent(m[1]));
}

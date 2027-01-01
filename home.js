// "Today on campus": one Continue button, one choice of semester, and the next class from the timetable.
import { $, esc, load, save, loadCourses, loadLibrary, classHref, buildWeek, slotAt, DAYS, PERIODS } from './college.js';
const body = $('#todayBody');
// the lesson to go back to: a class left half way first, then the lecture after the last one attended
function unfinished(courses) {
  const s = load('theciae-stopped', null), seg = s && typeof s.f === 'string' ? s.f.split('/') : [], c = courses.find(x => seg.some(p => p.split(' - ')[0].trim() === x.code));
  if (c) { const i = seg.findIndex(p => p.split(' - ')[0].trim() === c.code), n = i < seg.length - 2 ? parseInt(seg[i + 1], 10) : NaN, l = c.lectures.find(x => x.n === n); if (l) return { c, l, note: `You stopped at page ${+s.p || 1}` }; }
  const past = Object.entries(load('theciae-attendance', {})).flatMap(([code, l]) => Object.entries(l || {}).map(([n, v]) => ({ code, n: +n, d: v && v.d || 0 }))).sort((a, b) => b.d - a.d)[0];
  const k = past && courses.find(x => x.code === past.code), l = k && k.lectures.find(x => x.n > past.n); return l ? { c: k, l, note: 'Next lecture' } : null;
}
async function paint() {
  const courses = await loadCourses(), group = load('theciae-timetable', null), rows = [], go = unfinished(courses), secs = [...new Set(courses.map(c => c.section))];
  if (go) rows.push(`<a class="today-go" href="${classHref(go.c.code, go.l.n)}"><b>Continue ${esc(go.c.title)}</b><span>${esc(go.note)}. Lecture ${go.l.n}: ${esc(go.l.t.length > 70 ? go.l.t.slice(0, 68).replace(/\s+\S*$/, '') + '…' : go.l.t)}</span></a>`);
  if (secs.includes(group)) {
    const lib = await loadLibrary().catch(() => null), at = slotAt(), x = buildWeek(courses.filter(c => c.section === group), lib)[at.day][at.period];
    if (x) rows.push(`<p class="today-when">Suggested timetable: ${at.now ? 'now' : esc(DAYS[at.day])}, ${PERIODS[at.period].join(' to ')}</p><p class="today-what"><a href="${esc(x.href)}">${esc(x.title)}</a></p><p>${esc(x.sub)}</p>${lib && x.kind === 'class' ? `<p class="today-tag">${x.notes ? 'Notes ready' : 'Syllabus only: there are no notes for this class yet.'}</p>` : ''}`);
  }
  const paper = load('theciae-paper', null); if (paper && !paper.done) rows.push('<p class="today-more"><a href="exams.html">Finish your practice paper</a><span>It is saved on this device.</span></p>');
  const name = s => s.replace(/^M\.Tech \/ ICAR-NET\s*\S\s*/, '').replace(/ — /, ', ');
  rows.push(`<div class="${rows.length ? 'today-sem' : ''}"><label for="mySem">${secs.includes(group) ? 'My semester' : 'Which semester are you in?'}</label><div class="today-pick"><select id="mySem"><option value="">Choose…</option><optgroup label="B.Tech">${secs.filter(s => !/^M\.Tech/.test(s)).map(s => `<option value="${esc(s)}"${s === group ? ' selected' : ''}>${esc(name(s))}</option>`).join('')}</optgroup><optgroup label="M.Tech. and ICAR-NET">${secs.filter(s => /^M\.Tech/.test(s)).map(s => `<option value="${esc(s)}"${s === group ? ' selected' : ''}>${esc(name(s))}</option>`).join('')}</optgroup></select><a class="button" href="#courses">Show my courses</a></div></div>`);
  body.innerHTML = rows.join('');
  $('#mySem').onchange = async e => { // the timetable, the course list and the map all follow this one choice
    const v = e.target.value; save('theciae-timetable', v || null); if (v) follow(v);
    await paint(); $('#mySem').focus({ preventScroll: true });
  };
  $('.today-pick a').onclick = () => { const v = $('#mySem').value; if (v) follow(v); }; // the choice may be from an earlier visit
  function follow(v) {
    const press = q => [...document.querySelectorAll(q)].find(b => (b.dataset.v || b.dataset.disc || b.dataset.prog) === (b.dataset.prog ? (/^M\.Tech/.test(v) ? 'mtech' : 'btech') : v))?.click();
    press('.prog-tab'); press(/^M\.Tech/.test(v) ? '.disc-tab' : '#semPills .pill');
  }
}
// #tools, #about and the like: hold the section in place while the lists above it load, until the reader moves
const spot = /^#[\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
if (spot && !/^#(campus|search|home)$/.test(location.hash)) {
  const hold = new ResizeObserver(() => spot.scrollIntoView({ behavior: 'instant' })), stop = () => hold.disconnect();
  hold.observe(document.body); setTimeout(stop, 6000);
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, stop, { once: true, passive: true }));
}
const go = () => paint().catch(() => {});
if (window.theciaeReady) go(); else document.addEventListener('theciae-ready', go, { once: true });

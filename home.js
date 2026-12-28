// "Today on campus" card: the next class from the student's timetable, and anything left unfinished.
import { $, esc, load, loadCourses, loadLibrary, classHref, buildWeek, slotAt, DAYS, PERIODS } from './college.js';
const body = $('#todayBody');
async function paint() {
  const group = load('theciae-timetable', null), rows = [];
  const courses = await loadCourses(), title = c => (courses.find(x => x.code === c) || {}).title || c;
  if (group) {
    const lib = await loadLibrary().catch(() => null), list = courses.filter(c => c.section === group);
    if (list.length) {
      const at = slotAt(), x = buildWeek(list, lib)[at.day][at.period];
      if (x) rows.push(`<p class="today-when">${at.now ? 'Now' : esc(DAYS[at.day])}, ${PERIODS[at.period].join(' to ')}</p><p class="today-what"><a href="${esc(x.href)}">${esc(x.title)}</a></p><p>${esc(x.sub)}</p>${lib && x.kind === 'class' ? `<p class="today-tag">${x.notes ? 'Notes ready' : 'Syllabus only: there are no notes for this class yet.'}</p>` : ''}`);
    }
  }
  if (!rows.length) rows.push('<p>Choose your semester and your next class will show here.</p><p><a class="button button-plain" href="timetable.html">Set my timetable</a></p>');
  const past = Object.entries(load('theciae-attendance', {})).flatMap(([c, l]) => Object.entries(l || {}).map(([n, v]) => ({ c, n: +n, d: v && v.d || 0 }))).sort((a, b) => b.d - a.d)[0];
  if (past) { const c = courses.find(x => x.code === past.c), next = c && c.lectures.find(l => l.n > past.n); if (next) rows.push(`<p class="today-more"><a href="${classHref(c.code, next.n)}">Continue ${esc(title(c.code))}</a><span>Lecture ${next.n}: ${esc(next.t)}</span></p>`); }
  const paper = load('theciae-paper', null); if (paper && !paper.done) rows.push('<p class="today-more"><a href="exams.html">Finish your practice paper</a><span>It is saved on this device.</span></p>');
  body.innerHTML = rows.join('');
}
// #tools, #about and the like: hold the section in place while the lists above it load, until the reader moves
const spot = /^#[\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
if (spot) {
  const hold = new ResizeObserver(() => spot.scrollIntoView({ behavior: 'instant' })), stop = () => hold.disconnect();
  hold.observe(document.body); setTimeout(stop, 6000);
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, stop, { once: true, passive: true }));
}
const go = () => paint().catch(() => {});
if (window.theciaeReady) go(); else document.addEventListener('theciae-ready', go, { once: true });

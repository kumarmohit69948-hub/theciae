import { $, $$, esc, load, save, loadCourses, loadLibrary, buildWeek, slotAt, DAYS, PERIODS, dept } from './college.js';
import { LABS } from './classroom-labs.js';
const pick = $('#group'), grid = $('#week'), days = $('#days'), msg = $('#ttMsg');
let courses, lib, day = slotAt().day;
const short = s => s.replace(/^M\.Tech \/ ICAR-NET\s*\S\s*/, '');
const cell = (x, now) => {
  if (!x) return '<td class="off"></td>';
  const lab = x.kind === 'lab' && LABS.find(l => l.id === x.id), sub = lab ? lab.title : x.sub;
  const tag = x.kind !== 'class' || !lib ? '' : `<em class="${x.notes ? 'yes' : 'no'}">${x.notes ? 'Notes ready' : 'Syllabus only'}</em>`;
  return `<td class="k-${x.kind}${now ? ' now' : ''}"><a href="${esc(x.href)}"${now ? ' aria-current="time"' : ''}><b>${esc(x.title)}</b><span>${x.n ? `${x.n}. ` : ''}${esc(sub)}</span>${tag}</a></td>`;
};
function draw() {
  const g = pick.value || 'Semester 1', list = courses.filter(c => c.section === g), taught = list.filter(c => c.lectures.length), at = slotAt();
  $('#ttTools').hidden = false;
  if (!taught.length) { grid.innerHTML = ''; days.hidden = true; msg.innerHTML = 'These courses have no lecture plan yet, so there is no timetable to make. <a class="cg-link" href="library.html">Go to the library</a>'; return; }
  const w = buildWeek(list, lib), withNotes = taught.filter(c => lib && lib.notes.some(n => n.code === c.code)).length;
  msg.textContent = (pick.value ? '' : 'This is Semester 1. Choose your own semester and it will be remembered. ') + (lib ? `${taught.length} course${taught.length > 1 ? 's' : ''} in this timetable. ${withNotes === taught.length ? 'All of them have notes.' : withNotes ? `${withNotes} with notes so far. The others show the syllabus only.` : 'None of them have notes yet, so classes cover the syllabus topics only.'}` : 'The list of notes could not be loaded, so lectures are not marked as having notes.');
  days.hidden = false; days.innerHTML = DAYS.map((d, i) => `<button type="button" class="pill${i === day ? ' active' : ''}" aria-pressed="${i === day}" data-d="${i}">${d.slice(0, 3)}</button>`).join('');
  grid.dataset.day = day;
  grid.innerHTML = `<table><caption class="cg-vh">Suggested week for ${esc(short(g))}</caption><thead><tr><th scope="col">Time</th>${DAYS.map((d, i) => `<th scope="col" data-c="${i}">${d}</th>`).join('')}</tr></thead><tbody>${PERIODS.map((p, j) => `<tr><th scope="row">${p[0]}<span>to ${p[1]}</span></th>${w.map((r, i) => cell(r[j], at.now && at.day === i && at.period === j).replace('<td', `<td data-c="${i}"`)).join('')}</tr>${j === 3 ? '<tr class="lunch"><th scope="row">13:00</th><td colspan="6">Lunch</td></tr>' : ''}`).join('')}</tbody></table>`;
}
days.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; day = +b.dataset.d; draw(); $(`[data-d="${day}"]`, days).focus(); });
pick.addEventListener('change', () => { const ok = save('theciae-timetable', pick.value || null); draw(); if (!ok) msg.textContent += ' This browser did not let the site remember your choice.'; });
$('#ttPrint').onclick = () => print();
(async () => {
  try { courses = await loadCourses(); } catch (e) { msg.innerHTML = 'The course list could not be loaded. Check your connection and <a class="cg-link" href="timetable.html">try again</a>.'; return; }
  const secs = [...new Set(courses.map(c => c.section))], of = (p) => secs.filter(s => courses.find(c => c.section === s).prog === p && !/^Skill/.test(s));
  pick.innerHTML = '<option value="">Choose…</option>' + [['btech', 'B.Tech. syllabus'], ['mtech', 'M.Tech. and ICAR-NET syllabus']].map(([p, l]) => `<optgroup label="${l}">${of(p).map(s => `<option value="${esc(s)}">${esc(short(s))}</option>`).join('')}</optgroup>`).join('');
  pick.disabled = false; const was = load('theciae-timetable', ''); if (secs.includes(was)) pick.value = was;
  draw(); lib = await loadLibrary().catch(() => null); draw();
})();

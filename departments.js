// Departments: the text is in departments.html, the courses, notes and laboratories are filled in from the data.
import { $, $$, esc, DEPTS, HANDS, dept, loadCourses, loadLibrary, classHref } from './college.js';

const many = (n, one) => `${n} ${n === 1 ? one : one + 's'}`;
// B.Tech by semester, then electives, skill courses and M.Tech. and ICAR-NET
export function groupCourses(list) {
  const m = new Map();
  for (const c of list) {
    const s = c.section, k = c.prog === 'mtech' ? 'M.Tech. and ICAR-NET' : /elective/i.test(s) ? 'Electives (semester 8)' : /skill/i.test(s) ? 'Skill courses (semester 2)' : s;
    if (!m.has(k)) m.set(k, []); m.get(k).push(c);
  }
  const rank = k => /^Sem/.test(k) ? 0 : /^El/.test(k) ? 1 : /^Sk/.test(k) ? 2 : 3;
  return [...m].map(([name, courses]) => ({ name, courses })).sort((a, b) => rank(a.name) - rank(b.name) || (rank(a.name) ? 0 : a.name.localeCompare(b.name)));
}
export function countNotes(notes) { const n = {}; for (const x of notes) n[x.code] = (n[x.code] || 0) + 1; return n; }

export function summary(list, n) {
  const w = list.filter(c => n[c.code]), total = w.reduce((a, c) => a + n[c.code], 0), only = w.length && w.every(c => c.prog === 'mtech') ? ', all of them M.Tech. and ICAR-NET courses' : '';
  return w.length ? `${w.length} of ${list.length} courses have notes${only}. ${many(total, 'note')} in all.` : '';
}

function start() {
  const only = $('#onlyNotes'); let courses, lib, n = {}, labs, failed = false;
  const now = () => dept(location.hash.slice(1)) ? location.hash.slice(1) : DEPTS[0].id;

  const row = c => {
    const code = encodeURIComponent(c.code), k = n[c.code], syl = `course/${code}.html`;
    const acts = k ? [`<a href="${classHref(c.code)}">Class</a>`, lib.quiz[c.code] ? `<a href="exams.html?course=${code}">Practice paper</a>` : '', `<a href="${syl}">Syllabus</a>`] : [`<a href="${syl}">Syllabus</a>`];
    return `<li class="dp-row"><span class="cr-code">${esc(c.code)}</span><div class="dp-main"><a href="${k ? 'index.html#course=' + code : syl}">${esc(c.title)}</a><p>${k ? many(k, 'note') : failed ? 'Notes not checked' : 'Syllabus only'}</p></div>
      <div class="dp-acts">${acts.map(a => a.replace('</a>', `<span class="cg-vh"> for ${esc(c.title)}</span></a>`)).join('')}</div></li>`;
  };
  function draw() {
    const id = now();
    for (const s of $$('.dept')) s.hidden = s.id !== id;
    for (const a of $$('#deptNav a')) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    if (!courses) return;
    const list = courses.filter(c => c.dept === id), out = $(`#${id} .dept-data`), sum = summary(list, n), d = dept(id);
    const notice = failed ? '<div class="cg-panel dp-notice" role="alert"><p>The list of notes did not load, so this page cannot say which courses have them. The syllabus links still work.</p><button type="button" class="button button-primary" id="retry">Try again</button></div>'
      : !sum ? `<div class="cg-panel dp-notice"><p><strong>No notes yet in this department.</strong> ${list.some(c => lib.quiz[c.code]) ? '' : 'There are no practice papers either. '}You can read the syllabus of its ${list.length} courses below${d.labs.length ? ` and use its ${d.labs.length > 1 ? 'laboratories' : 'laboratory'}` : ''}. If you have notes to share, <a class="cg-link" href="mailto:theciaenotes@gmail.com?subject=${encodeURIComponent('Notes for ' + d.name)}">send them</a>.</p></div>` : `<p class="dp-sum">${sum}</p>`;
    const groups = groupCourses(only.checked ? list.filter(c => n[c.code]) : list);
    const l = d.labs.map(x => labs && labs.find(y => y.id === x)).filter(Boolean);
    const hands = HANDS.filter(h => h.dept === d.id), lab = !d.labs.length ? hands.length ? '' : '<p class="cg-note">This department has no laboratory here yet. The <a href="laboratories.html">laboratories</a> of the other departments are open to everyone.</p>'
      : l.length ? `<ul class="dp-list">${l.map(x => `<li class="dp-lab"><a href="laboratories.html#lab=${encodeURIComponent(x.id)}">${esc(x.title)}</a><p>${esc(x.does)}</p></li>`).join('')}</ul>` : '<p class="cg-note">The list did not load. Open the <a href="laboratories.html">laboratories</a> page instead.</p>';
    out.innerHTML = notice + (groups.length ? groups.map(g => `<h3>${esc(g.name)}</h3><ul class="dp-list">${g.courses.map(row).join('')}</ul>`).join('')
      : `<p class="dp-sum">${failed ? 'Notes could not be checked, so there is nothing to filter.' : 'No course here has notes, so the list is empty.'} <button type="button" class="button button-plain" id="showAll">Show all courses</button></p>`) + `<h3>Laboratories</h3>${hands.length ? `<ul class="dp-list">${hands.map(h => `<li class="dp-lab"><a href="laboratories.html#do=${h.id}">${esc(h.title)}</a><p>Do it yourself. ${esc(h.does)}</p></li>`).join('')}</ul>` : ''}${lab}<h3>In the library</h3><ul class="dp-list"><li class="dp-lab"><a href="library.html?view=books&amp;dept=${d.id}">Free books for this department</a></li></ul>` + [['farm', 'On the farm'], ['workshop', 'In the workshop'], ['technology', 'In the technology centre']].map(([k, name]) => { const m = d.more.filter(x => x[0].startsWith(k)); return m.length ? `<h3>${name}</h3><ul class="dp-list">${m.map(([h, t]) => `<li class="dp-lab"><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>` : ''; }).join('');
  }
  async function open() {
    $$('.dept-data').forEach(x => x.innerHTML = '<p class="cg-note">Loading courses…</p>');
    const [c, l, b] = await Promise.allSettled([loadCourses(), loadLibrary(), labs ? { LABS: labs } : import('./classroom-labs.js')]);
    if (c.status === 'rejected') { courses = null; $$('.dept-data').forEach(x => x.innerHTML = '<div class="cg-panel dp-notice" role="alert"><p>The course list did not load. Check your connection and try again.</p><button type="button" class="button button-primary" data-retry>Try again</button></div>'); return; }
    courses = c.value; failed = l.status === 'rejected'; lib = failed ? { notes: [], quiz: {} } : l.value; n = countNotes(lib.notes); labs = b.value?.LABS;
    draw();
  }
  only.addEventListener('change', draw);
  $('#deptMain').addEventListener('click', e => {
    if (e.target.closest('#retry,[data-retry]')) open();
    else if (e.target.closest('#showAll')) { only.checked = false; draw(); only.focus(); }
  });
  // the other departments fold away, so put the chosen one back in view
  const show = () => { draw(); if (dept(location.hash.slice(1))) $('#' + now()).scrollIntoView({ block: 'start', behavior: 'instant' }); };
  window.addEventListener('hashchange', show);
  $('#onlyWrap').hidden = false; show(); open();
}
if ($('#deptMain')) start();

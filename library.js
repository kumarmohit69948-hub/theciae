// Library: search over every PDF note, course by course, the free books, and what the student has saved.
import { $, $$, esc, load, save, DEPTS, dept, loadCourses, loadLibrary, readHref, classHref } from './college.js';
import { loadBooks, findBooks, bookCard, stacks } from './books.js';

export const PROGS = { btech: 'B.Tech.', mtech: 'M.Tech. and ICAR-NET' };
const FILLER = new Set(['a', 'an', 'and', 'of', 'the', 'in', 'on', 'for', 'to', 'with', 'note', 'pdf']);
const stem = w => /\d/.test(w) || w.length < 4 ? w : w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^sui])s$/, '$1');
const words = s => (String(s).toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) || []).map(stem);
// a code can be typed whole or in parts: swce4.5, SWCE 4.5, fmpe-u2
const codeWords = c => [...words(c), c.toLowerCase().replace(/-/g, '')];
const has = (list, w) => list.some(x => x.startsWith(w));

export function makeIndex(notes, courses) {
  const at = new Map(courses.map((c, i) => [c.code, i]));
  return {
    courses: courses.map(c => ({ c, name: [...words(c.title), ...codeWords(c.code)], topics: c.lectures.map(l => words(l.t)) })),
    notes: notes.map(n => {
      const i = at.get(n.code), c = courses[i] || { code: n.code, title: n.code, lectures: [], dept: '', prog: '' }, l = c.lectures.find(x => x.n === n.lec);
      return { n, c, order: i ?? 1e6, topic: l ? l.t : '', wt: words(n.title), wc: [...words(c.title), ...codeWords(n.code)], wl: l ? words(l.t) : [] };
    }).sort((a, b) => a.order - b.order || (a.n.lec ?? 1e3) - (b.n.lec ?? 1e3) || a.n.title.localeCompare(b.n.title, 'en', { numeric: true }))
  };
}

export function queryWords(q) {
  // "fmpe-u2" and "swce4.5" stay in one piece; anything else is split into plain words
  const all = String(q).toLowerCase().split(/\s+/).flatMap(t => /^[a-z]+-?[a-z]*\d[\d.]*$/.test(t) ? [t.replace(/-/g, '')] : words(t));
  return all.filter(w => !FILLER.has(w));
}

// every word must be somewhere in the title, course or lecture topic. title:true when the title alone has them all
export function search(index, { q = '', dept = '', prog = '', course = '' } = {}) {
  const ws = queryWords(q), ok = c => (!dept || c.dept === dept) && (!prog || c.prog === prog) && (!course || c.code === course);
  const hits = [];
  for (const e of index.notes) {
    if (!ok(e.c)) continue;
    let inTitle = 0, inCourse = 0, miss = false;
    for (const w of ws) {
      const t = has(e.wt, w), c = has(e.wc, w);
      if (t) inTitle++; if (c) inCourse++;
      if (!t && !c && !has(e.wl, w)) { miss = true; break; }
    }
    if (!miss) hits.push({ ...e, inTitle, title: ws.length > 0 && inTitle === ws.length, whole: ws.length > 0 && inCourse === ws.length });
  }
  const group = list => {
    const m = new Map();
    for (const h of list) { if (!m.has(h.n.code)) m.set(h.n.code, { c: h.c, order: h.order, rows: [] }); m.get(h.n.code).rows.push(h); }
    const gs = [...m.values()];
    for (const g of gs) { g.whole = g.rows[0].whole; g.best = Math.max(...g.rows.map(r => r.inTitle)); g.rows.sort((a, b) => b.inTitle - a.inTitle); }
    return gs.sort((a, b) => b.whole - a.whole || b.best - a.best || a.order - b.order);
  };
  // courses on the subject that have no notes, so a search never ends at nothing
  const stocked = new Set(index.notes.map(e => e.n.code));
  const bare = index.courses.filter(e => ok(e.c) && !stocked.has(e.c.code)).map(e => {
    const name = ws.every(w => has(e.name, w)), lec = name ? -1 : e.topics.findIndex(t => ws.every(w => has(t, w) || has(e.name, w)));
    return { c: e.c, name, topic: lec >= 0 ? e.c.lectures[lec].t : '' };
  }).filter(e => e.name || e.topic).sort((a, b) => b.name - a.name);
  return { count: hits.length, title: group(hits.filter(h => h.title)), other: group(hits.filter(h => !h.title)), bare };
}

export const mailFor = c => 'mailto:theciaenotes@gmail.com?subject=' + encodeURIComponent(c ? `Notes for ${c.code} ${c.title}` : 'Notes for the library');
const syllabus = c => `course/${encodeURIComponent(c.code)}.html`;
const many = (n, one, more = one + 's') => `${n.toLocaleString('en-IN')} ${n === 1 ? one : more}`;

function start() {
  const BATCH = 40, SHELF = 'theciae-library', box = $('#results'), status = $('#status'), input = $('#q'), selDept = $('#fDept'), selProg = $('#fProg'), selCourse = $('#fCourse');
  let index, lib, courses, byPath, shown = BATCH, memory = null, timer;
  const p = new URLSearchParams(location.search), get = k => (p.get(k) || '').trim();
  const st = { q: get('q'), dept: dept(get('dept')) ? get('dept') : '', prog: PROGS[get('prog')] ? get('prog') : '', course: get('course'), shelf: ['shelf', 'desk'].includes(get('view')), books: get('view') === 'books', book: get('book') };
  let data = null; // books.json

  // ---- saved notes and books ----
  const list = x => Array.isArray(x) ? x.filter(s => typeof s === 'string') : [];
  const shelf = () => { const s = memory || load(SHELF, {}) || {}; return { saved: list(s.saved), recent: list(s.recent), books: list(s.books) }; };
  const keep = s => { const ok = save(SHELF, s); memory = ok ? null : s; $('#shelfWarn').hidden = ok; return ok; };
  const live = paths => paths.map(x => byPath.get(x)).filter(Boolean);
  const opened = path => { const s = shelf(); s.recent = [path, ...s.recent.filter(x => x !== path)].slice(0, 12); keep(s); };

  // ---- pieces ----
  const row = (e, saved, showCourse) => {
    const href = readHref(e.n), tab = href.startsWith('view.html') ? '' : ' target="_blank" rel="noopener"';
    const where = e.n.lec == null ? 'Whole course' : `${e.c.prog === 'mtech' ? 'Topic' : 'Lecture'} ${e.n.lec}`, on = saved.has(e.n.path);
    return `<li class="lb-row"><div class="lb-main"><a class="lb-open" href="${esc(href)}"${tab} data-path="${esc(e.n.path)}">${esc(e.n.title)}</a>
      <p>${showCourse ? `<b>${esc(e.c.title)}</b> (${esc(e.c.code)}) · ` : ''}${where}${e.topic && !showCourse ? ': ' + esc(e.topic) : ''}</p></div>
      <button type="button" class="lb-save" aria-pressed="${on}" data-save="${esc(e.n.path)}" aria-label="Save ${esc(e.n.title)}, ${esc(e.c.code)}">${on ? 'Saved' : 'Save'}</button></li>`;
  };
  const courseLink = c => `<a href="library.html?course=${encodeURIComponent(c.code)}" data-course="${esc(c.code)}">${esc(c.title)}</a>`;
  const place = c => [c.code, c.prog === 'btech' ? 'B.Tech.' : /-U\d/.test(c.code) ? 'ICAR-NET' : 'M.Tech.', c.prog === 'btech' ? c.section.replace(/\s+—\s+/, ', ').replace(/ \(Semester 2\)/, '') : '', dept(c.dept)?.short].filter(Boolean).join(' · ');
  const bareList = (list, max = 8) => `<ul class="lb-list">${list.slice(0, max).map(({ c, topic }) => `<li class="lb-row"><div class="lb-main"><a href="${syllabus(c)}">${esc(c.title)}</a><p>${esc(place(c))}${topic ? ': ' + esc(topic) : ''}</p></div><span class="lb-tag">Syllabus only</span></li>`).join('')}</ul>`;
  const bareMore = n => n > 8 ? `<p class="cg-note">${many(n - 8, 'more course')} not listed here. See them all in <a href="departments.html${st.dept ? '#' + st.dept : ''}">departments</a>.</p>` : '';

  const coursePanel = c => {
    const n = index.notes.filter(e => e.n.code === c.code).length, code = encodeURIComponent(c.code), b = [];
    if (n) b.push(`<a class="button button-primary" href="${classHref(c.code)}">3D classroom</a>`);
    if (lib.flash[c.code] || lib.quiz[c.code]) b.push(`<a class="button button-plain" href="reels.html?course=${code}">Revision cards</a>`);
    if (lib.quiz[c.code]) b.push(`<a class="button button-plain" href="exams.html?course=${code}">Practice paper</a>`);
    b.push(`<a class="button ${n ? 'button-plain' : 'button-primary'}" href="${syllabus(c)}">Syllabus</a>`);
    if (!n) b.push(`<a class="button button-plain" href="${esc(mailFor(c))}">Send notes</a>`);
    return `<section class="cg-panel lb-course" aria-label="Chosen course"><h2>${esc(c.title)}</h2><p>${esc(place(c))}</p>
      <p>${n ? many(n, 'note') + ' in the library.' : `No notes yet for this course. ${c.lectures.length ? `Its syllabus page lists ${many(c.lectures.length, 'lecture topic')}.` : 'It has a syllabus page, but no lecture topics are listed there yet.'} If you have notes to share, send them and they can be added here.`}</p>
      <div class="lb-acts">${b.join('')}<button type="button" class="button button-plain" data-clear="course">Show all courses</button></div></section>`;
  };

  // ---- the three views ----
  const lent = () => new Set(shelf().books), noBooks = '<section class="cg-panel lb-course" role="alert"><h2>The book list did not load</h2><p>Check your connection and try again.</p><div class="lb-acts"><button type="button" class="button button-primary" id="retryBooks">Try again</button></div></section>';
  function bookStacks() {
    if (!data) { box.innerHTML = data === null ? '' : noBooks; status.textContent = data === null ? 'Loading the books…' : ''; return; }
    const ws = queryWords(st.q), mine = lent();
    if (ws.length) { const hit = findBooks(data.books.filter(b => !st.dept || b.dept === st.dept), ws); box.innerHTML = hit.map(b => bookCard(b, mine.has(b.id), 'h2')).join('') || `<section class="cg-panel lb-course"><h2>No books match “${esc(st.q)}”</h2><p>Try fewer words, or look through the shelves.</p><div class="lb-acts"><button type="button" class="button button-primary" data-clear="q">Clear the search</button></div></section>`; status.textContent = `${many(hit.length, 'book')} for “${st.q}”`; return; }
    box.innerHTML = stacks(data, st.dept, st.book, mine); status.textContent = `${many(data.books.filter(b => !st.dept || b.dept === st.dept).length, 'free title')} to read or watch`;
  }
  function catalogue() {
    const r = search(index, st), asked = queryWords(st.q).length > 0, c = st.course && courses.find(x => x.code === st.course), saved = new Set(shelf().saved), out = [];
    if (st.course && !c) out.push(`<section class="cg-panel lb-course"><h2>Course not found</h2><p>There is no course with the code ${esc(st.course)}.</p><div class="lb-acts"><button type="button" class="button button-primary" data-clear="course">Show all courses</button></div></section>`);
    if (c) out.push(coursePanel(c));
    const d = dept(st.dept), stock = d && index.notes.some(e => e.c.dept === d.id);
    if (d && !stock && !c) out.push(`<section class="cg-panel lb-course"><h2>No notes yet in ${esc(d.name)}</h2><p>There are no PDF notes for this department so far. You can read the syllabus of every course in it, or send notes you would like to share.</p>
      <div class="lb-acts"><a class="button button-primary" href="departments.html#${d.id}">See its courses</a><a class="button button-plain" href="${mailFor()}">Send notes</a></div></section>`);
    let left = shown;
    const groups = gs => gs.map(g => {
      if (left <= 0) return '';
      const rows = g.rows.slice(0, left); left -= rows.length;
      return `<section class="lb-group">${c ? '' : `<header><h3>${courseLink(g.c)}</h3><p>${esc(place(g.c))}</p></header>`}<ul class="lb-list">${rows.map(e => row(e, saved)).join('')}</ul></section>`;
    }).join('');
    const a = groups(r.title), b = groups(r.other);
    if (a) out.push(asked ? `<h2>In the title</h2>${a}` : a);
    if (b) out.push(r.title.length ? `<h2>In the course or lecture name</h2>${b}` : b);
    if (r.count > shown) out.push(`<p class="lb-more"><button type="button" class="button button-primary" id="more">Show ${Math.min(BATCH, r.count - shown)} more</button><span>${shown} of ${r.count} shown</span></p>`);
    const bk = data && asked && !st.course ? findBooks(data.books.filter(b => !st.dept || b.dept === st.dept), queryWords(st.q)) : [];
    if (bk.length) out.push(`<h2>Books on this</h2><ul class="lb-list">${bk.slice(0, 5).map(b => `<li class="lb-row"><div class="lb-main"><a href="library.html?view=books&dept=${b.dept}&book=${b.id}">${esc(b.title)}</a><p>${esc(b.by)}. ${esc(b.about)}</p></div><span class="lb-tag">${esc(b.src)}</span></li>`).join('')}</ul>${bk.length > 5 ? `<p class="cg-note"><button type="button" class="button button-plain" id="allBooks">See all ${bk.length} books</button></p>` : ''}`);
    const filtered = st.dept || st.prog || st.course;
    if (!r.count && st.q) {
      const wide = filtered ? search(index, { q: st.q }).count : 0;
      out.push(`<section class="cg-panel lb-course"><h2>No notes match “${esc(st.q)}”</h2><p>${wide ? `${many(wide, 'note')} in the whole library ${wide === 1 ? 'matches' : 'match'} it.` : 'Try fewer words, another spelling, or a course code such as SWCE4.5.'}</p>
        <div class="lb-acts">${wide ? '<button type="button" class="button button-primary" data-clear="filters">Search the whole library</button>' : ''}<button type="button" class="button button-plain" data-clear="q">Clear the search</button></div></section>`);
    } else if (!r.count && !c && !st.course && (!d || stock)) out.push('<section class="cg-panel lb-course"><h2>No notes for this choice</h2><p>There are no notes for this department and programme together.</p><div class="lb-acts"><button type="button" class="button button-primary" data-clear="filters">Clear the filters</button></div></section>');
    if (r.bare.length && !c && !st.course && (asked || !r.count)) out.push(`<h2>${asked ? 'Courses on this with no notes yet' : 'Courses you can read the syllabus of'}</h2>${bareList(r.bare)}${bareMore(r.bare.length)}`);
    box.innerHTML = out.join('');
    status.textContent = many(r.count, 'note') + (st.q ? ` for “${st.q}”` : '') + (r.count ? ` in ${many(new Set([...r.title, ...r.other].map(g => g.c.code)).size, 'course')}` : '');
  }
  function myShelf() {
    const s = shelf(), saved = new Set(s.saved), a = live(s.saved), b = live(s.recent);
    const mine = data ? s.books.map(id => data.books.find(b => b.id === id)).filter(Boolean) : [];
    box.innerHTML = `<h2>Saved books</h2>${data === undefined ? noBooks : mine.length ? mine.map(b => bookCard(b, true)).join('') : '<p class="cg-note">No books yet. Look through the <a class="cg-link" href="library.html?view=books">free books</a> and press Save this book.</p>'}
      <h2>Saved notes</h2>${a.length ? `<ul class="lb-list">${a.map(e => row(e, saved, true)).join('')}</ul>` : '<p class="cg-note">Nothing saved yet. Press Save beside any note and it will wait for you here.</p>'}
      <h2>Recently opened</h2>${b.length ? `<ul class="lb-list">${b.map(e => row(e, saved, true)).join('')}</ul>` : '<p class="cg-note">The last 12 notes you open from the library will be listed here.</p>'}
      <p class="cg-note">This list is kept in this browser only. Clearing the browser’s data empties it.</p>`;
    status.textContent = `${many(mine.length, 'book')}, ${many(a.length, 'saved note')}, ${b.length} recently opened`;
  }
  const count = () => { const s = shelf(), n = live(s.saved).length + s.books.length; $('#tabShelf').textContent = n ? `Saved (${n})` : 'Saved'; };
  function fillCourses() {
    const n = {}; index.notes.forEach(e => n[e.n.code] = (n[e.n.code] || 0) + 1);
    const pick = courses.filter(c => (!st.dept || c.dept === st.dept) && (!st.prog || c.prog === st.prog));
    const opt = c => `<option value="${esc(c.code)}">${esc(c.title)} (${esc(c.code)}${n[c.code] ? ', ' + many(n[c.code], 'note') : ''})</option>`;
    const part = (label, cs) => cs.length ? `<optgroup label="${label}">${cs.map(opt).join('')}</optgroup>` : '';
    selCourse.innerHTML = '<option value="">All courses</option>' + part('With notes', pick.filter(c => n[c.code])) + part('No notes yet', pick.filter(c => !n[c.code]));
  }
  function draw() {
    selDept.value = st.dept; selProg.value = st.prog; if (input.value.trim() !== st.q) input.value = st.q;
    fillCourses(); selCourse.value = st.course; if (selCourse.selectedIndex < 0) selCourse.value = '';
    for (const [id, on] of [['#tabAll', !st.shelf && !st.books], ['#tabBooks', st.books], ['#tabShelf', st.shelf]]) { $(id).setAttribute('aria-pressed', on); $(id).classList.toggle('active', on); }
    $('#bar').hidden = st.shelf; selProg.hidden = selCourse.hidden = st.books; input.placeholder = st.books ? 'Title, author or topic' : 'Topic, course or code'; $('#qLabel').textContent = st.books ? 'Search the books' : 'Search the notes';
    count(); st.shelf ? myShelf() : st.books ? bookStacks() : catalogue();
    const u = new URLSearchParams(); if (st.shelf) u.set('view', 'desk'); if (st.books) u.set('view', 'books'); for (const k of st.books ? ['q', 'dept', 'book'] : ['q', 'dept', 'prog', 'course']) if (st[k]) u.set(k, st[k]);
    try { history.replaceState(null, '', location.pathname + (u.size ?? [...u].length ? '?' + u : '')); } catch (e) {} // some browsers limit how often this may run
  }
  const change = o => { Object.assign(st, { shelf: false }, o); shown = BATCH; draw(); };
  const top = () => { status.focus({ preventScroll: true }); $('#bar').scrollIntoView({ block: 'start' }); };

  // ---- events ----
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => index && change({ q: input.value.trim() }), 180); });
  $('#bar').addEventListener('submit', e => { e.preventDefault(); clearTimeout(timer); if (index) change({ q: input.value.trim() }); });
  const refit = o => { const c = courses.find(x => x.code === st.course), n = { ...st, ...o }; if (!c || (n.dept && c.dept !== n.dept) || (n.prog && c.prog !== n.prog)) o.course = ''; change(o); };
  selDept.addEventListener('change', () => refit({ dept: selDept.value }));
  selProg.addEventListener('change', () => refit({ prog: selProg.value }));
  selCourse.addEventListener('change', () => change({ course: selCourse.value }));
  $('#tabAll').addEventListener('click', () => index && change({ books: false }));
  $('#tabBooks').addEventListener('click', () => index && change({ books: true, prog: '', course: '' }));
  $('#tabShelf').addEventListener('click', () => { if (index) { st.shelf = true; st.books = false; draw(); } });
  const note = e => { const a = e.target.closest('a[data-path]'); if (a && e.button < 2) { opened(a.dataset.path); if (st.shelf) setTimeout(draw, 300); } };
  box.addEventListener('click', note); box.addEventListener('auxclick', note);
  box.addEventListener('click', e => {
    const s = e.target.closest('[data-save]'), c = e.target.closest('a[data-course]'), x = e.target.closest('[data-clear]');
    if (s) {
      const path = s.dataset.save, z = shelf(), on = !z.saved.includes(path);
      z.saved = on ? [path, ...z.saved] : z.saved.filter(v => v !== path); keep(z); count();
      if (st.shelf) { myShelf(); status.focus({ preventScroll: true }); } else $$('[data-save]', box).filter(b => b.dataset.save === path).forEach(b => { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Saved' : 'Save'; });
    } else if (c && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); change({ course: c.dataset.course, q: '' }); top(); }
    else if (x) { change(x.dataset.clear === 'filters' ? { dept: '', prog: '', course: '' } : { [x.dataset.clear]: '' }); top(); }
    else if (e.target.closest('#more')) { const from = $$('.lb-open', box).length; shown += BATCH; draw(); $$('.lb-open', box)[from]?.focus({ preventScroll: true }); }
    else if (e.target.closest('#retry')) open();
    else if (e.target.closest('#retryBooks')) { data = null; books(); }
    else if (e.target.closest('#allBooks')) { change({ books: true }); top(); }
    const sp = e.target.closest('[data-book]'), bw = e.target.closest('[data-borrow]');
    if (sp) { const id = sp.dataset.book; st.book = st.book === id ? '' : id; draw(); $(`[data-book="${id}"]`)?.focus({ preventScroll: true }); const c = $('.bk-card'); if (c) c.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    if (bw) {
      const id = bw.dataset.borrow, z = shelf(), on = !z.books.includes(id), name = data.books.find(b => b.id === id).title;
      z.books = on ? [id, ...z.books] : z.books.filter(x => x !== id); keep(z); draw(); status.textContent = on ? `“${name}” is saved.` : `“${name}” is no longer saved.`;
      ($(`[data-borrow="${id}"]`) || status).focus({ preventScroll: true });
    }
  });
  window.addEventListener('storage', e => { if (e.key === SHELF && index) { if (st.shelf) draw(); else count(); } });

  // the books load on their own, so the notes never wait for them
  const books = () => loadBooks().then(d => data = d, () => data = undefined).then(() => { if (index && (st.books || st.shelf || st.q)) draw(); });

  async function open() {
    status.textContent = 'Loading the catalogue…'; box.innerHTML = '';
    try { [lib, courses] = await Promise.all([loadLibrary(), loadCourses()]); } catch (e) {
      status.textContent = '';
      box.innerHTML = '<section class="cg-panel lb-course" role="alert"><h2>The catalogue did not load</h2><p>Check your connection and try again. If it keeps failing, the list may be busy: wait a few minutes. The syllabus pages work without it.</p><div class="lb-acts"><button type="button" class="button button-primary" id="retry">Try again</button><a class="button button-plain" href="syllabus.html">Read the syllabus</a></div></section>';
      return;
    }
    index = makeIndex(lib.notes, courses); byPath = new Map(index.notes.map(e => [e.n.path, e]));
    const c = courses.find(x => x.code.toLowerCase() === st.course.toLowerCase()); if (c) st.course = c.code;
    if (input.value.trim()) st.q = input.value.trim(); // typed while loading
    draw();
  }
  input.value = st.q; selDept.innerHTML = '<option value="">All departments</option>' + DEPTS.map(d => `<option value="${d.id}">${esc(d.short)}</option>`).join('');
  selDept.value = st.dept; selProg.value = st.prog;
  open(); books();
}
if ($('#results')) start();

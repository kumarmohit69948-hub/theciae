// Timed practice papers drawn from the question banks.
// The first half is plain logic with no page access, so it can be tested in Node.
import { $, $$, esc, load, save, DEPTS, dept, loadCourses, loadLibrary } from './college.js';

const PAPER = 'theciae-paper', RECORD = 'theciae-exams';

// ---- logic ----
// options that speak about the other options ("All of these", "None", "both (b) and (c)") only make sense in the order they were written
const REF = /^\W*(all|both|none|neither|either)\b|\b(the above|of these|the others?|options?)\b|(^|\s)\([a-d]\)|^\W*\(?([a-d]|[1-4]|i{1,3}|iv)\)?\s*(and|&|or|,)\s*\(?([a-d]|[1-4]|i{1,3}|iv)\)?(\s+only)?\W*$/i;
export const keepsOrder = opts => opts.some(o => REF.test(String(o)));
export function shuffle(a, rnd = Math.random) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
export const isQuestion = q => Array.isArray(q) && typeof q[0] === 'string' && Array.isArray(q[1]) && q[1].length > 1 && Number.isInteger(q[2]) && q[2] >= 0 && q[2] < q[1].length;
// one question of a paper: { q, o: options as shown, a: index of the right one, c: course code }
export function prepare([q, opts, right], c, rnd = Math.random) {
  const order = opts.map((_, i) => i), o = keepsOrder(opts) ? order : shuffle(order, rnd);
  return { q, o: o.map(i => String(opts[i])), a: o.indexOf(right), c };
}
// banks = { CODE: [[question, options, right], ...] }. Takes one from each bank in turn, so a mixed paper is even and a short bank is made up by the rest.
export function draw(banks, n, rnd = Math.random) {
  const piles = shuffle(Object.entries(banks), rnd).map(([c, qs]) => [c, shuffle(qs.filter(isQuestion), rnd)]), out = [], asked = new Set(); // courses share questions: a paper asks each one only once
  while (out.length < n && piles.some(p => p[1].length)) for (const [c, qs] of piles) { let q; do q = qs.pop(); while (q && asked.has(q[0].trim().toLowerCase())); if (q && out.length < n) { asked.add(q[0].trim().toLowerCase()); out.push(prepare(q, c, rnd)); } }
  return shuffle(out, rnd);
}
export function newPaper({ code, title, names = {}, neg = false, per = 0, qs, now = Date.now() }) {
  const total = per * qs.length;
  return { v: 1, code, title, names, neg, per, qs, ans: qs.map(() => null), flag: qs.map(() => 0), seen: qs.map(() => 0), at: 0, start: now, end: total ? now + total * 1000 : null, spent: 0, said: [300, 60].filter(s => total <= s), done: null };
}
export function mark(p) {
  let right = 0, wrong = 0;
  p.qs.forEach((q, i) => { if (p.ans[i] == null) return; if (p.ans[i] === q.a) right++; else wrong++; });
  const max = p.qs.length;
  return { right, wrong, left: max - right - wrong, max, marks: Math.round((p.neg ? right - wrong / 3 : right) * 100) / 100 };
}
// whole seconds left, or null when there is no limit
export const secsLeft = (p, now = Date.now()) => p.end == null ? null : Math.max(0, Math.ceil((p.end - now) / 1000));
// hands the paper in at the deadline, however late we notice; true when it did
export function closeIfOver(p, now = Date.now()) {
  if (p.done || p.end == null || now < p.end) return false;
  p.done = p.end; return true;
}
export const secsUsed = p => p.end == null ? Math.round(p.spent) : Math.round((p.done - p.start) / 1000);
// the 5 minute and 1 minute calls, each made once
export function callTime(p, left) {
  const due = [300, 60].filter(s => left != null && left > 0 && left <= s && !p.said.includes(s));
  if (!due.length) return '';
  p.said.push(...due);
  const s = Math.min(...due);
  return (left > s - 5 ? '' : 'Less than ') + (s === 60 ? '1 minute' : '5 minutes') + ' left';
}
export const validPaper = p => !!(p && p.v === 1 && Array.isArray(p.qs) && p.qs.length && p.qs.every(q => q && typeof q.q === 'string' && Array.isArray(q.o) && q.o[q.a] != null)
  && [p.ans, p.flag, p.seen].every(a => Array.isArray(a) && a.length === p.qs.length) && Array.isArray(p.said) && Number.isInteger(p.at) && p.at >= 0 && p.at < p.qs.length && Number.isFinite(p.start) && (p.end === null || Number.isFinite(p.end)));
export const resultOf = p => { const m = mark(p); return { d: p.done, code: p.code, title: p.title, n: p.qs.length, right: m.right, wrong: m.wrong, marks: m.marks, max: m.max, secs: secsUsed(p) }; };
// newest first, 30 kept; the same paper is never written twice
export const addResult = (list, r) => list.some(x => x.d === r.d && x.code === r.code) ? list : [r, ...list].slice(0, 30);
export function summary(list) {
  const by = new Map();
  for (const r of [...list].sort((a, b) => b.d - a.d)) {
    const k = r.code + '|' + r.title, g = by.get(k);
    if (!g) by.set(k, { title: r.title, code: r.code, sat: 1, latest: r, best: r });
    else { g.sat++; if (r.marks / r.max > g.best.marks / g.best.max) g.best = r; }
  }
  return [...by.values()];
}

// ---- words ----
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clock = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const long = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return [h && pl(h, 'hour'), m && pl(m, 'minute'), x && !h && pl(x, 'second')].filter(Boolean).join(' ') || '0 seconds'; };
const num = n => String(n).replace('-', '−');
const pct = r => num(Math.round(r.marks / r.max * 100)) + '%';
const isMix = code => String(code).startsWith('MIX:');
// "ICAR-NET: Farm Machinery & Power, all 10 units"; it says "all" only when every unit has questions
const mixName = (list, total) => { const units = list.every(c => /-U\d+$/.test(c.code)), all = list.length === total ? 'all ' : ''; return `${units ? 'ICAR-NET' : 'M.Tech.'}: ${list[0].section.split('—').pop().trim()}, ${all}${list.length} ${units ? 'units' : 'courses'}`; };
const when = d => { const t = new Date(d), today = new Date().toDateString() === t.toDateString(), h = t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); return today ? h : t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + h; };
const LET = 'ABCDEFGH';

// ---- page ----
const root = $('#exam');
if (root) start();

function start() {
  let view = 'desk', p = null, kept = true, last = 0, filter = 'miss', courses = null, lib = null;
  const say = t => { const s = $('#say'); s.textContent = ''; setTimeout(() => { s.textContent = t; }, 50); };
  const keep = () => { kept = save(PAPER, p); const w = $('#notKept'); if (w) w.hidden = kept; };
  const drop = () => { try { localStorage.removeItem(PAPER); } catch (e) {} };
  const records = () => { const r = load(RECORD, []); return Array.isArray(r) ? r.filter(x => x && Number.isFinite(x.d) && Number.isFinite(x.marks) && x.max > 0) : []; };
  const show = (v, html, focus) => {
    view = v; document.body.classList.toggle('sitting', v === 'paper' || v === 'result'); root.innerHTML = html;
    if (focus) { scrollTo({ top: 0, behavior: 'instant' }); $('[data-focus]', root)?.focus({ preventScroll: true }); }
  };

  // yes or no question in a dialog; resolves false when closed any other way
  const dlg = $('#ask');
  function ask(title, text, yes, no) {
    dlg.innerHTML = `<form method="dialog"><h2 id="askT">${esc(title)}</h2><p id="askP">${esc(text)}</p><div class="ex-row"><button class="button button-plain" value="no" autofocus>${esc(no)}</button><button class="button button-primary" value="yes">${esc(yes)}</button></div></form>`;
    dlg.returnValue = ''; dlg.showModal();
    return new Promise(r => dlg.addEventListener('close', () => r(dlg.returnValue === 'yes'), { once: true }));
  }

  // -- hall desk --
  function desk(note = '', focus = false) {
    const old = load(PAPER, null);
    p = validPaper(old) ? old : null;
    if (p && closeIfOver(p)) { finish(); return; }
    const busy = p && !p.done;
    show('desk', `${note ? `<p class="ex-msg" role="status">${esc(note)}</p>` : ''}
      <div class="ex-desk"><div>${busy ? `<section class="cg-panel" aria-labelledby="dh"><h2 id="dh" tabindex="-1" data-focus>You have an unfinished paper</h2>
        <p class="ex-big">${esc(p.title)}</p>
        <p>${pl(p.ans.filter(a => a != null).length, 'question')} answered out of ${p.qs.length}. ${p.end == null ? 'This paper has no time limit.' : `The clock did not stop: <strong id="clock">${clock(secsLeft(p))}</strong> left.`}</p>
        <div class="ex-row"><button class="button button-primary" id="resume">Resume</button><button class="button button-plain" id="discard">Discard</button></div></section>`
      : `<section aria-labelledby="dh"><h2 id="dh" tabindex="-1" data-focus>Make your paper</h2><div id="deskForm"><p class="cg-note" role="status">Loading the list of question banks…</p></div></section>`}</div>
      <aside class="cg-note ex-about"><h2>What these papers are</h2><p>Practice papers made from this site’s own question banks. They are not university papers or ICAR papers. The length, timing and marking do not follow the pattern of any official exam.</p><p>Each paper is a fresh draw, with the options in a new order. You see the right answers at the end, without explanations.</p>
      ${p && p.done ? `<p>Your last paper is still here: ${esc(p.title)}.</p><p><button class="button button-plain" id="lastPaper">See its answers</button></p>` : ''}</aside></div>
      <section class="ex-record" id="record" aria-labelledby="rh"></section>`, focus);
    record();
    $('#resume')?.addEventListener('click', () => { if (closeIfOver(p)) return finish(); sit(); });
    $('#discard')?.addEventListener('click', async () => {
      if (!await ask('Discard this paper?', 'Your answers will be lost and nothing will be added to your record.', 'Discard', 'Keep it') || view !== 'desk') return;
      drop(); p = null; desk('Paper discarded.', true);
    });
    $('#lastPaper')?.addEventListener('click', () => result());
    if (!busy) form();
  }

  async function form() {
    try { [courses, lib] = await Promise.all([loadCourses(), loadLibrary()]); } catch (e) {
      const box = $('#deskForm'); if (!box) return;
      box.innerHTML = `<p class="cg-note" role="status">The list of question banks did not load. Check your connection and try again.</p><button class="button button-plain" id="again">Try again</button>`;
      $('#again').onclick = () => { box.innerHTML = '<p class="cg-note" role="status">Loading the list of question banks…</p>'; form(); };
      return;
    }
    const box = $('#deskForm'); if (!box) return;
    const banked = courses.filter(c => lib.quiz[c.code]), want = new URLSearchParams(location.search).get('course'), hit = banked.find(c => c.code === want), known = courses.find(c => c.code === want);
    if (!banked.length) { box.innerHTML = '<p>There are no question banks yet, so no paper can be made. <a class="cg-link" href="library.html">Read the notes in the library</a></p>'; return; }
    const pick = (name, items, def) => items.map(([v, t]) => `<label class="ex-pick"><input type="radio" name="${name}" value="${v}"${v === def ? ' checked' : ''}><span>${t}</span></label>`).join('');
    const none = DEPTS.filter(d => !banked.some(c => c.dept === d.id)).map(d => d.short);
    box.innerHTML = `${want && !hit && !isMix(want) ? `<p class="ex-msg">${known ? `${esc(want)}, ${esc(known.title)}, has no question bank yet, so there is no paper for it.` : `There is no course with the code ${esc(want)}.`} You can choose another course below${known && lib.notes.some(n => n.code === want) ? `, or <a class="cg-link" href="library.html?course=${encodeURIComponent(want)}">read its notes</a>` : ''}.</p>` : ''}
      <form class="cg-panel ex-form" id="setPaper">
        <label class="ex-f">Department<select class="cg-select" id="fDept"><option value="all">All departments</option>${DEPTS.map(d => { const n = banked.filter(c => c.dept === d.id).length; return `<option value="${d.id}"${n ? '' : ' disabled'}>${esc(d.short)} (${n ? pl(n, 'course') : 'no question banks yet'})</option>`; }).join('')}</select></label>
        <label class="ex-f">Subject or course<select class="cg-select" id="fCourse"></select></label>
        <p class="cg-note ex-hint" id="fHint"></p>
        <fieldset><legend>Questions</legend>${pick('len', [['10', '10'], ['25', '25'], ['50', '50'], ['all', 'All']], '10')}</fieldset>
        <fieldset><legend>Time for each question</legend>${pick('per', [['45', '45 s'], ['60', '60 s'], ['90', '90 s'], ['0', 'No limit']], '60')}</fieldset>
        <fieldset><legend>Wrong answers</legend>${pick('neg', [['0', 'No marks lost'], ['1', 'Lose one third of a mark']], '0')}</fieldset>
        <p id="fSum"></p>
        <div class="ex-row"><button class="button button-primary" id="go">Start the paper</button></div>
        <p class="ex-err" id="fErr" role="alert"></p>
      </form>
      <p class="cg-note">${banked.length} of ${courses.length} courses have a question bank.${none.length ? ` ${esc(none.join(' and '))} ${none.length > 1 ? 'have' : 'has'} none yet.` : ''}</p>`;
    const f = $('#setPaper'), selD = $('#fDept'), selC = $('#fCourse'), val = n => f.elements[n].value;
    // one paper over all the units of a subject: ICAR-NET units have codes like FMPE-U1, the rest are M.Tech. courses
    const mixes = DEPTS.map(d => ({ d, list: banked.filter(c => c.prog === 'mtech' && c.dept === d.id) })).filter(m => m.list.length > 1).map(m => ({ ...m, name: mixName(m.list, courses.filter(c => c.prog === 'mtech' && c.dept === m.d.id).length) }));
    const mixOf = () => isMix(selC.value) ? mixes.find(m => 'MIX:' + m.d.id === selC.value) : null;
    function fill() {
      const ok = c => selD.value === 'all' || c.dept === selD.value, grp = (t, h) => h ? `<optgroup label="${t}">${h}</optgroup>` : '';
      const opts = q => banked.filter(c => c.prog === q && ok(c)).map(c => `<option value="${esc(c.code)}">${esc(c.code)} ${esc(c.title)}</option>`).join('');
      selC.innerHTML = grp('Whole subject', mixes.filter(m => selD.value === 'all' || m.d.id === selD.value).map(m => `<option value="MIX:${m.d.id}">${esc(m.name)}</option>`).join('')) + grp('B.Tech. courses', opts('btech')) + grp('M.Tech. and ICAR-NET', opts('mtech'));
    }
    function sum() {
      const m = mixOf(), all = f.querySelector('[name=len][value=all]');
      all.disabled = !!m; if (m && all.checked) f.querySelector('[name=len][value="50"]').checked = true;
      $('#fHint').textContent = m ? `Drawn evenly from ${m.list.length} question banks, which are loaded when you start. At most 50 questions.` : '';
      const len = val('len'), per = +val('per');
      $('#fSum').textContent = (len === 'all' ? 'Every question in the bank' : `${len} questions`) + (per ? len === 'all' ? `, ${per} seconds for each` : `, ${long(per * len)} in all` : ', no time limit') + (+val('neg') ? '. One mark for a right answer, one third off for a wrong one.' : '. One mark for a right answer.');
    }
    fill(); if (hit) selC.value = hit.code; else if (mixes.some(m => 'MIX:' + m.d.id === want)) selC.value = want; sum();
    selD.onchange = () => { fill(); sum(); }; f.onchange = e => { if (e.target !== selD) sum(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const m = mixOf(), list = m ? m.list : banked.filter(c => c.code === selC.value).slice(0, 1), go = $('#go'), err = $('#fErr'); if (!list.length || go.disabled) return;
      const len = val('len'), per = +val('per'), neg = val('neg') === '1';
      go.disabled = true; go.textContent = 'Making your paper…'; err.textContent = '';
      const got = await Promise.allSettled(list.map(async c => {
        const r = await fetch(lib.quiz[c.code], { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); if (!r.ok) throw new Error(r.status);
        const b = await r.json(); if (!Array.isArray(b)) throw new Error('bank'); return [c.code, b.filter(isQuestion)];
      }));
      if (!f.isConnected) return; // the page moved on, for example a paper was opened in another tab
      const banks = Object.fromEntries(got.filter(g => g.status === 'fulfilled').map(g => g.value)), missed = list.length - Object.keys(banks).length, have = Object.values(banks).reduce((s, b) => s + b.length, 0);
      const reset = t => { go.disabled = false; go.textContent = 'Start the paper'; err.textContent = t; };
      if (!have) return reset(missed ? 'The questions did not load. Check your connection and try again.' : 'This question bank is empty. Please choose another course.');
      const n = len === 'all' ? have : Math.min(+len, have), warn = [];
      if (missed) warn.push(`${missed} of the ${list.length} question banks did not load, so the paper will leave ${missed > 1 ? 'them' : 'it'} out.`);
      if (len !== 'all' && have < +len) warn.push(`Only ${pl(have, 'question')} ${have === 1 ? 'is' : 'are'} available, so the paper will have ${have}, not ${len}.`);
      if (warn.length && (!await ask('Before you start', warn.join(' '), `Start with ${n}`, 'Go back') || !f.isConnected)) return f.isConnected ? reset('') : undefined;
      begin({ code: m ? 'MIX:' + m.d.id : list[0].code, title: m ? m.name : `${list[0].code} ${list[0].title}`, names: Object.fromEntries(list.map(c => [c.code, c.title])), neg, per, qs: draw(banks, n) });
    };
  }

  function record() {
    const box = $('#record'); if (!box) return;
    const rows = summary(records());
    const cell = r => `${num(r.marks)} of ${r.max} <span class="ex-dim">(${pct(r)})</span>`;
    box.innerHTML = `<h2 id="rh" tabindex="-1">Your record</h2>` + (rows.length ? `<div class="cg-scroll" tabindex="0" role="region" aria-labelledby="rh"><table class="cg-table"><thead><tr><th scope="col">Paper</th><th scope="col">Best</th><th scope="col">Latest</th><th scope="col">Time used</th><th scope="col">Last taken</th><th scope="col">Times taken</th></tr></thead><tbody>${rows.map(g => `<tr><th scope="row">${esc(g.title)}</th><td>${cell(g.best)}</td><td>${cell(g.latest)}</td><td>${long(g.latest.secs || 0)}</td><td>${esc(when(g.latest.d))}</td><td>${g.sat}</td></tr>`).join('')}</tbody></table></div>
      <p class="cg-note">Your last 30 papers are kept on this device only. Marks can fall below zero when wrong answers cost marks.</p><button class="button button-plain" id="clear">Clear record</button>` : '<p class="cg-note">No papers yet. Your marks will be listed here, on this device only.</p>');
    $('#clear')?.addEventListener('click', async () => {
      if (!await ask('Clear your record?', 'All the marks listed here will be removed from this device. This cannot be undone.', 'Clear record', 'Keep it')) return;
      try { localStorage.removeItem(RECORD); } catch (e) {}
      if (p && p.done) { drop(); p = null; $('#lastPaper')?.closest('p').previousElementSibling.remove(); $('#lastPaper')?.closest('p').remove(); }
      record(); $('#rh')?.focus({ preventScroll: true });
    });
  }

  // -- the paper --
  function begin(o) {
    const other = load(PAPER, null); // never write over a paper being sat in another tab
    if (validPaper(other) && !other.done && !closeIfOver(other)) return desk('Another paper is already open. Finish or discard it first.', true);
    p = newPaper(o); keep(); sit();
  }
  function sit() {
    last = Date.now();
    show('paper', `<div class="ex-top"><p class="ex-pos" id="pos"></p>${p.end == null ? '<p class="ex-clock">No limit</p>' : '<p class="ex-clock"><span class="cg-vh">Time left </span><span id="clock"></span></p>'}<button class="button button-primary" id="submit">Submit</button></div>
      <h1 class="ex-title">${esc(p.title)}</h1>
      <p class="ex-msg" id="notKept"${kept ? ' hidden' : ''}>This browser would not store the paper. Do not refresh or close this page, or you will lose your answers.</p>
      <div class="ex-sit"><div class="ex-main"><div id="qbox"></div>
        <div class="ex-row ex-nav"><button class="button button-plain" id="prev">Previous</button><button class="button button-primary" id="next">Next</button><button class="button button-plain" id="flag"></button><button class="button button-plain" id="wipe">Clear answer</button></div>
        <p class="cg-note ex-keys">Keys: 1 to 4 or A to D to choose, left and right arrows to move.</p></div>
      <details class="ex-pal"${innerWidth > 900 ? ' open' : ''}><summary>All questions <span id="count"></span></summary>
        <div class="ex-grid" id="grid">${p.qs.map((_, i) => `<button type="button" data-i="${i}">${i + 1}</button>`).join('')}</div>
        <ul class="ex-legend"><li><i class="is-done"></i>Answered</li><li><i class="is-seen"></i>Seen, no answer</li><li><i></i>Not visited</li><li><i class="is-seen is-flag"></i>Marked for review</li></ul></details></div>`);
    $('#prev').onclick = () => go(p.at - 1); $('#next').onclick = () => go(p.at + 1); $('#submit').onclick = submit;
    $('#flag').onclick = () => { if (over()) return; p.flag[p.at] = p.flag[p.at] ? 0 : 1; keep(); state(); };
    $('#wipe').onclick = () => { if (over()) return; p.ans[p.at] = null; keep(); state(); $('#qh').focus({ preventScroll: true }); say('Answer cleared'); };
    $('#grid').onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); };
    p.qs.forEach((_, i) => paint(i));
    scrollTo({ top: 0, behavior: 'instant' }); go(p.at); tick();
  }
  const over = () => { if (!closeIfOver(p)) return false; finish(); return true; };
  function go(i) {
    if (over() || i < 0 || i >= p.qs.length) return;
    const was = p.at; p.at = i; p.seen[i] = 1; keep();
    const q = p.qs[i];
    $('#qbox').innerHTML = `<h2 class="ex-q" id="qh" tabindex="-1"><span class="cg-vh">Question ${i + 1} of ${p.qs.length}. </span>${esc(q.q)}</h2><div class="ex-opts" role="group" aria-labelledby="qh">${q.o.map((o, k) => `<button type="button" class="ex-opt" data-k="${k}"><b>${LET[k]}</b><span>${esc(o)}</span></button>`).join('')}</div>`;
    $('.ex-opts').onclick = e => { const b = e.target.closest('[data-k]'); if (b) choose(+b.dataset.k); };
    $('#pos').textContent = `Question ${i + 1} of ${p.qs.length}`;
    paint(was); state();
    const h = $('#qh'); h.focus({ preventScroll: true });
    const top = h.getBoundingClientRect().top; if (top < 130 || top > innerHeight - 120) h.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function choose(k) { if (over() || k >= p.qs[p.at].o.length) return; p.ans[p.at] = k; keep(); state(); }
  function paint(i) {
    const b = $(`#grid [data-i="${i}"]`), a = p.ans[i] != null, f = !!p.flag[i]; if (!b) return;
    b.className = [a ? 'is-done' : p.seen[i] ? 'is-seen' : '', f ? 'is-flag' : ''].join(' ').trim();
    b.setAttribute('aria-label', `Question ${i + 1}, ${a ? 'answered' : p.seen[i] ? 'seen, no answer' : 'not visited'}${f ? ', marked for review' : ''}`);
    if (i === p.at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
  function state() {
    const i = p.at, end = p.qs.length - 1;
    $$('.ex-opt').forEach((b, k) => b.setAttribute('aria-pressed', p.ans[i] === k));
    $('#prev').disabled = i === 0; $('#next').disabled = i === end; $('#wipe').disabled = p.ans[i] == null;
    $('#flag').textContent = p.flag[i] ? 'Remove review mark' : 'Mark for review';
    $('#count').textContent = `(${p.ans.filter(a => a != null).length} of ${p.qs.length} answered)`;
    paint(i);
  }
  async function submit() {
    if (over()) return;
    const left = p.ans.filter(a => a == null).length, fl = p.flag.filter(Boolean).length;
    const yes = await ask('Submit this paper?', `${left ? `${pl(left, 'question')} ${left === 1 ? 'is' : 'are'} unanswered.` : 'You have answered every question.'}${fl ? ` ${fl} ${fl === 1 ? 'is' : 'are'} marked for review.` : ''} You cannot change your answers after this.`, 'Submit', 'Keep working');
    if (!yes || view !== 'paper' || over()) return;
    tick(); if (p.done) return;
    p.done = Date.now(); finish();
  }
  function finish() { // p.done is set
    if (dlg.open) dlg.close();
    keep(); const noted = save(RECORD, addResult(records(), resultOf(p)));
    result(noted ? '' : 'This browser would not store the result, so it is not in your record.');
  }

  // -- the result --
  function result(note = '') {
    const m = mark(p), miss = p.qs.map((q, i) => i).filter(i => p.ans[i] !== p.qs[i].a), codes = [...new Set(p.qs.map(q => q.c))].sort();
    filter = miss.length ? 'miss' : 'all';
    show('result', `<h1 class="ex-title" tabindex="-1" data-focus>Result: ${esc(p.title)}</h1>
      ${note ? `<p class="ex-msg">${esc(note)}</p>` : ''}
      ${p.end != null && p.done === p.end ? `<p class="ex-msg">Time ran out at ${esc(when(p.end))}, so the paper was handed in with the answers you had given by then.</p>` : ''}
      <div class="ex-score"><p class="ex-marks"><strong>${num(m.marks)}</strong> of ${pl(m.max, 'mark')}</p>
        <dl><div><dt>Right</dt><dd>${m.right}</dd></div><div><dt>Wrong</dt><dd>${m.wrong}</dd></div><div><dt>Not answered</dt><dd>${m.left}</dd></div><div><dt>Time used</dt><dd>${long(secsUsed(p))}</dd></div></dl></div>
      <p class="cg-note">${p.neg ? 'One mark for a right answer, one third of a mark off for a wrong one. ' : ''}This was a practice paper, not a university or ICAR paper.</p>
      <div class="ex-row">${miss.length ? `<button class="button button-primary" id="retry">Retry the ${miss.length} you missed</button>` : ''}<button class="button ${miss.length ? 'button-plain' : 'button-primary'}" id="fresh">New paper</button></div>
      <p class="ex-notes" id="notes"></p>
      <h2>Your answers</h2>
      <div class="cg-bar" role="group" aria-label="Show"><button class="pill" data-f="miss">Wrong or not answered (${miss.length})</button><button class="pill" data-f="all">All (${p.qs.length})</button></div>
      <ol class="ex-review" id="review"></ol>`, true);
    let noted = []; // courses that have notes; a mixed paper links them question by question
    const link = () => $$('#review [data-c]').forEach(e => { if (noted.includes(e.dataset.c)) e.innerHTML = `<a class="cg-link" href="library.html?course=${encodeURIComponent(e.dataset.c)}">Notes for ${e.innerHTML}</a>`; });
    const list = () => {
      $$('[data-f]').forEach(b => { b.classList.toggle('active', b.dataset.f === filter); b.setAttribute('aria-pressed', b.dataset.f === filter); });
      const ix = filter === 'miss' ? miss : p.qs.map((_, i) => i);
      $('#review').innerHTML = ix.map(i => {
        const q = p.qs[i], a = p.ans[i], ok = a === q.a, st = a == null ? 'Not answered' : ok ? 'Right' : 'Wrong';
        return `<li value="${i + 1}"><p class="ex-rq">${esc(q.q)}</p><p><b class="ex-st is-${a == null ? 'left' : st.toLowerCase()}">${st}</b>${a == null ? '' : ` Your answer: ${LET[a]}. ${esc(q.o[a])}`}</p>${ok ? '' : `<p>Right answer: <strong>${LET[q.a]}. ${esc(q.o[q.a])}</strong></p>`}${codes.length > 1 ? `<p class="ex-dim" data-c="${esc(q.c)}">${esc(q.c)} ${esc(p.names[q.c] || '')}</p>` : ''}</li>`;
      }).join('') || '<li class="ex-none">Every answer was right.</li>';
      link();
    };
    $$('[data-f]').forEach(b => { b.onclick = () => { filter = b.dataset.f; list(); }; }); list();
    $('#retry')?.addEventListener('click', () => {
      const t = p.title.replace(/, missed questions$/, '');
      begin({ code: p.code, title: t + ', missed questions', names: p.names, neg: p.neg, per: p.per, qs: shuffle(miss.map(i => p.qs[i])).map(q => prepare([q.q, q.o, q.a], q.c)) });
    });
    $('#fresh').onclick = () => desk('', true);
    const mine = p; // link only to notes that exist
    loadLibrary().then(l => {
      const box = $('#notes'); if (p !== mine || view !== 'result' || !box) return;
      noted = codes.filter(c => l.notes.some(n => n.code === c));
      if (codes.length > 1) link();
      else if (noted.length) box.innerHTML = `<a class="cg-link" href="library.html?course=${encodeURIComponent(codes[0])}">Read the notes for ${esc(codes[0])} ${esc(p.names[codes[0]] || '')}</a>`;
    }).catch(() => {});
  }

  // -- clock, keys, other tabs --
  function tick() {
    if (!p || p.done || (view !== 'paper' && view !== 'desk')) return;
    const now = Date.now();
    if (view === 'paper') { const gap = (now - last) / 1000; if (gap > 0 && gap < 5) p.spent += gap; last = now; } // untimed papers count only the time the page is open
    if (over()) return;
    const left = secsLeft(p), c = $('#clock'); if (left == null || !c) return;
    if (c.textContent !== clock(left)) c.textContent = clock(left);
    if (view !== 'paper') return;
    c.parentNode.classList.toggle('is-low', left <= 60);
    const t = callTime(p, left); if (t) { keep(); say(t); }
  }
  setInterval(tick, 500);
  document.addEventListener('visibilitychange', tick);
  addEventListener('pagehide', () => { if (view === 'paper' && p && !p.done && p.end == null && kept) keep(); });
  addEventListener('beforeunload', e => { if (view === 'paper' && p && !p.done && !kept) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    if (view !== 'paper' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,[contenteditable],.site-header')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(p.at + (e.key === 'ArrowLeft' ? -1 : 1)); return; }
    const k = '1234'.indexOf(e.key) >= 0 ? +e.key - 1 : /^[a-d]$/i.test(e.key) ? LET.indexOf(e.key.toUpperCase()) : -1;
    if (k >= 0 && !e.repeat && e.target.closest('#qbox')) choose(k);
  });
  // the same paper open in two tabs stays one paper
  addEventListener('storage', e => {
    if (e.key === RECORD && view === 'desk') return record();
    if ((e.key !== PAPER && e.key !== null) || view === 'result') return;
    const q = load(PAPER, null);
    if (view === 'desk') { if (!p && !validPaper(q)) return; if (p && !p.done && validPaper(q) && !q.done && q.start === p.start) { p = q; return; } if (dlg.open) dlg.close(); return desk(); }
    if (!validPaper(q)) { if (dlg.open) dlg.close(); return desk('This paper was discarded in another tab.', true); }
    const at = q.start === p.start ? p.at : q.at; p = q; p.at = at;
    if (p.done) { if (dlg.open) dlg.close(); result(); } else sit();
  });

  desk();
}

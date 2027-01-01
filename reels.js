// Revision cards: one card fills the screen. Swipe, press Next or use the arrow keys.
import { $, $$, esc, load, save, loadCourses, loadLibrary, readHref, deptOf } from './college.js';
import { isQuestion, prepare, shuffle } from './exams.js';

const ROUND = 30, feed = $('#feed'), only = new URLSearchParams(location.search).get('course');
const set = k => { const v = load(k, []); return new Set(Array.isArray(v) ? v : []); }, SAVED = 'theciae-reel-saves', KEPT = 'theciae-reel-kept', SEEN = 'theciae-reel-seen', DAYS = 'theciae-days';
const saved = set(SAVED), seen = set(SEEN), kept = load(KEPT, {}), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let deck = [], cards = new Map(), titles = {}, savedOnly = false, asked = 0, right = 0;

const FORMULAS = [ // the last item is the name on the older page, where it was another one: saved cards are found by it
  ['Water for drip irrigation', 'Litres for each plant a day = ET₀ × Kc × Sp × Sr', 'ET₀ is the reference evapotranspiration in mm a day, Kc the crop coefficient, Sp the plant spacing and Sr the row spacing, both in metres.', 'ide', 'Drip irrigation requirement'],
  ['Shaft power of a pump', 'P (kW) = 9.81 × Q × H ÷ η', 'Q is the discharge in m³/s, H the total head in metres and η the pump efficiency as a decimal.', 'ide', 'Pump shaft power'],
  ['Seed rate', 'kg/ha = plants per ha × TGW ÷ (germination × purity × 10⁶)', 'Write germination and purity as decimals. TGW is the weight of 1000 grains in grams.', 'fmpe'],
  ['Effective field capacity', 'ha/h = S × W × E ÷ 10', 'S is the speed in km/h, W the working width in metres and E the field efficiency as a decimal.', 'fmpe'],
  ['Wheel slip', 'Slip % = (1 − Va ÷ Vt) × 100', 'Va is the actual travel speed and Vt the speed of the wheel without slip.', 'fmpe'],
  ['Biogas from dung', 'About 0.04 m³ of gas from 1 kg of fresh cattle dung', 'A family plant of 2 m³ a day needs about 50 kg of dung a day at 30 to 40 °C.', 'ree'],
];
const SHOTS = { fmpe: ['fmpe', 'field'], swce: ['swce', 'field'], ide: ['ide'], pfe: ['pfe', 'labs'], ree: ['ree', 'evening'], bss: ['bss', 'library'] }, SMALL = ['fmpe', 'swce', 'ide', 'pfe', 'ree', 'bss'];
const shot = (d, i) => { const s = SHOTS[d] || SHOTS.bss, n = s[i % s.length]; return `<picture class="rv-pic"><source media="(min-width:900px)" srcset="assets/pic-${n}.webp" /><img src="assets/pic-${n}${SMALL.includes(n) ? '-s' : ''}.webp" alt="" loading="lazy" decoding="async" /></picture>`; };

async function build() {
  const [courses, lib] = await Promise.all([loadCourses(), loadLibrary().catch(() => ({ notes: [], quiz: {}, flash: {} }))]), out = [], mine = load('theciae-timetable', null);
  for (const c of courses) titles[c.code] = c.title;
  const lost = new Set([...saved].filter(id => !kept[id])); // saved on the older page, which kept only the name of a card: look through every subject once
  const some = only ? [only] : shuffle(courses.filter(c => lib.quiz[c.code] || lib.flash[c.code])).sort((a, b) => (b.section === mine) - (a.section === mine)).slice(0, lost.size ? 999 : 8).map(c => c.code); // the student's own semester first
  let missed = 0; await Promise.all(some.flatMap(code => [[lib.quiz[code], b => b.filter(isQuestion).forEach(q => out.push({ kind: 'mcq', id: 'q:' + q[0].slice(0, 50), code, q }))], [lib.flash[code], b => b.filter(f => Array.isArray(f) && f.length > 1).forEach(f => out.push({ kind: 'flash', id: 'f:' + String(f[0]).slice(0, 50), code, front: f[0], back: f[1] }))]]
    .filter(x => x[0]).map(([url, take]) => fetch(url).then(r => r.json()).then(b => Array.isArray(b) && take(b)).catch(() => { missed++; }))));
  const at = {}; for (const n of lib.notes) if (n.lec != null) (at[n.code + '/' + n.lec] ||= n);
  const topics = courses.filter(c => !only || c.code === only).flatMap(c => c.lectures.map(l => ({ kind: 'topic', id: 't:' + c.code + ':' + l.t.slice(0, 40), code: c.code, text: l.t, href: at[c.code + '/' + l.n] && readHref(at[c.code + '/' + l.n]) })));
  const sums = FORMULAS.map(([title, formula, legend, dept, old = title]) => { const c = { kind: 'formula', id: 'F:' + title, title, formula, legend, dept }; for (const id of lost) if (id.startsWith('F:') && id.endsWith(old)) { kept[c.id] = c; saved.add(c.id); } return c; });
  if (lost.size) { for (const c of [...out, ...topics]) if (lost.has(c.id)) kept[c.id] = c; save(KEPT, kept); if (!only && !missed && lib.notes.length) { for (const id of lost) if (!kept[id]) saved.delete(id); save(SAVED, [...saved]); } } // a card that is in no subject any more is let go
  out.push(...(only ? topics : shuffle(topics.filter(t => t.href)).slice(0, 60)));
  if (!only) out.push(...sums);
  const one = [...new Map(shuffle(out).map(c => [c.id, c])).values()]; // courses share questions: keep one card of each, or two copies with their options in another order would mark each other
  return [...one.filter(c => !seen.has(c.id)), ...one.filter(c => seen.has(c.id))]; // new cards first
}

const from = c => c.code ? `<p class="rv-kind">${esc(c.code)}${titles[c.code] ? ', ' + esc(titles[c.code]) : ''}</p>` : '<p class="rv-kind">Formula</p>';
const acts = c => `<div class="rv-acts"><button type="button" class="button" data-next>Next card</button><button type="button" data-save aria-pressed="${saved.has(c.id)}">${saved.has(c.id) ? 'Saved' : 'Save'}</button><button type="button" data-share>Share</button></div>`;
function body(c) {
  if (c.kind === 'mcq') { const q = c.now = prepare(c.q, c.code); return `<h2 tabindex="-1">${esc(q.q)}</h2><div class="rv-opts">${q.o.map((o, i) => `<button type="button" data-i="${i}"><b>${'ABCDEFGH'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div><p class="rv-say" role="status"></p>`; }
  if (c.kind === 'flash') return `<h2 tabindex="-1">${esc(c.front)}</h2><button type="button" class="rv-show" data-show>Show the answer</button><p class="rv-back" role="status"></p>`;
  if (c.kind === 'formula') return `<h2 tabindex="-1">${esc(c.title)}</h2><p class="rv-sum">${esc(c.formula)}</p><p>${esc(c.legend)}</p>`;
  return `<h2 tabindex="-1">${esc(c.text)}</h2><p>Can you explain this in your own words?${c.href ? ` <a href="${esc(c.href)}">Read the notes</a>` : ''}</p>`;
}
const card = (c, i) => `<section class="rv" data-id="${esc(c.id)}">${shot(c.dept || deptOf(c.code), i)}<div class="rv-body">${from(c)}${body(c)}${acts(c)}</div></section>`;
const plain = (h, html) => `<section class="rv rv-end">${shot('ree', 1)}<div class="rv-body"><h2 tabindex="-1">${h}</h2>${html}<p class="rv-legal">theciae is a free, independent study website, not a college or university. <a href="legal.html">Privacy and terms</a></p></div></section>`;

function round(list, more) {
  cards = new Map(list.map(c => [c.id, c]));
  const links = `<div class="rv-acts">${more ? `<button type="button" class="button" data-more>${more}</button>` : ''}${only ? `<a href="exams.html?course=${encodeURIComponent(only)}">Practice paper</a><a href="course/${encodeURIComponent(only)}.html">Course notes</a><a href="reels.html">All subjects</a>` : '<a href="exams.html">Practice papers</a><a href="index.html#courses">Choose a course</a>'}</div>`;
  feed.innerHTML = list.map(card).join('') + (list.length ? plain(savedOnly ? 'That is every saved card' : 'End of this round', `<p id="sum">${many(list.length, 'card')}.</p>${links}`)
    : savedOnly ? plain('Nothing saved yet', '<p>Press Save on a card and it will wait for you here.</p>') : plain('No cards here yet', `<p>${only && titles[only] ? `${esc(titles[only])} has no questions, flashcards or topics yet.` : 'There is no course with this code.'}</p>${links}`));
  feed.scrollTop = 0; $$('.rv', feed).forEach(s => watch.observe(s));
}
const next = () => savedOnly ? round([...saved].map(id => kept[id]).filter(Boolean)) : round(deck.splice(0, ROUND), deck.length ? `${Math.min(ROUND, deck.length)} more cards` : 'Start again');
const start = async () => { feed.innerHTML = '<p class="rv-wait" role="status">Getting the cards ready…</p>'; try { deck = await build(); next(); } catch (e) { feed.innerHTML = plain('The cards did not load', '<p>Check your connection and try again.</p><div class="rv-acts"><button type="button" class="button" data-again>Try again</button></div>'); } };

// a card counts as seen once it fills the screen
const watch = new IntersectionObserver(es => { for (const e of es) { if (!e.isIntersecting) continue; const id = e.target.dataset.id; if (id) seen.add(id); else if ($('#sum') && asked) $('#sum').textContent = `You answered ${right} of ${many(asked, 'question')} right.`; } save(SEEN, [...seen].slice(-900)); }, { root: feed, threshold: .6 });
const studied = () => { const d = set(DAYS), t = new Date().toISOString().slice(0, 10); if (!d.has(t)) save(DAYS, [...d.add(t)]); }; // the same list of study days as the front page
const step = (by, focus) => { const all = $$('.rv', feed), i = all.findIndex(s => s.offsetTop + s.offsetHeight > feed.scrollTop + 40), s = all[i + by]; if (!s) return; s.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }); if (focus) $('h2', s).focus({ preventScroll: true }); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; e.classList.add('show'); clearTimeout(e.t); e.t = setTimeout(() => { e.classList.remove('show'); e.hidden = true; }, 2600); }

feed.addEventListener('click', e => {
  const b = e.target.closest('button'), s = e.target.closest('.rv'), c = s && cards.get(s.dataset.id); if (!b) return;
  if (b.dataset.i != null) {
    const q = c.now, box = b.parentNode, ok = +b.dataset.i === q.a; if (box.dataset.done) return; box.dataset.done = 1;
    $$('button', box).forEach((x, i) => { x.setAttribute('aria-disabled', 'true'); if (i === q.a) { x.classList.add('is-right'); x.insertAdjacentHTML('beforeend', '<i>Right answer</i>'); } else if (x === b) { x.classList.add('is-wrong'); x.insertAdjacentHTML('beforeend', '<i>Your answer</i>'); } });
    asked++; if (ok) right++; const score = $('#score'); score.hidden = false; score.innerHTML = `${right} of ${asked}<span> right</span>`;
    $('.rv-say', s).textContent = ok ? 'Correct.' : `Not quite. The answer is ${q.o[q.a]}. This question will come back.`;
    if (!ok && !savedOnly) { const all = $$('.rv', feed), at = all[Math.min(all.indexOf(s) + 6, all.length - 1)]; at.insertAdjacentHTML('beforebegin', card(c, 0)); } // a missed question returns a few cards later
    studied();
  } else if ('show' in b.dataset) { const p = $('.rv-back', s); p.tabIndex = -1; p.textContent = c.back; p.focus({ preventScroll: true }); b.hidden = true; studied(); }
  else if ('next' in b.dataset) step(1, true);
  else if ('more' in b.dataset) { if (deck.length) next(); else start(); }
  else if ('again' in b.dataset) start();
  else if ('save' in b.dataset) {
    const on = !saved.has(c.id); if (on) { saved.add(c.id); const { now, ...rest } = c; kept[c.id] = rest; } else { saved.delete(c.id); delete kept[c.id]; }
    const ok = save(SAVED, [...saved]) && save(KEPT, kept); $$('[data-save]', s).forEach(x => { x.setAttribute('aria-pressed', on); x.textContent = on ? 'Saved' : 'Save'; }); if (!ok) toast('This browser is not letting the page save anything.');
  } else if ('share' in b.dataset) {
    const url = 'https://theciae.com/reels.html' + (c.code ? '?course=' + encodeURIComponent(c.code) : ''), text = c.kind === 'mcq' ? c.q[0] : c.front || c.text || c.title + ': ' + c.formula;
    if (navigator.share) navigator.share({ title: 'Revision cards', text, url }).catch(() => {}); else navigator.clipboard?.writeText(text + ' ' + url).then(() => toast('Copied. Paste it anywhere.'), () => toast('This browser did not let the page copy.'));
  }
});
document.addEventListener('keydown', e => { const by = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (by && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); step(by, true); } });
$('#savedOnly').onclick = e => { savedOnly = !savedOnly; e.currentTarget.setAttribute('aria-pressed', savedOnly); if (savedOnly) { deck = [...cards.values(), ...deck]; next(); } else if (deck.length) next(); else start(); $('h2', feed)?.focus({ preventScroll: true }); };
if (only) $('#close').href = `course/${encodeURIComponent(only)}.html`;
start();

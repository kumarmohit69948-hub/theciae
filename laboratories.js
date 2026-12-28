// Laboratories: the list of practicals, the bench, and the lectures each practical supports.
import { $, $$, esc, DEPTS, HANDS, dept, loadCourses, loadLibrary, classHref } from './college.js';
import { LABS } from './classroom-labs.js';
import { mountBench } from './bench.js';
import { mountHands } from './handson.js';
import { HANDS_ON } from './handson-labs.js';
const EXPLORE = { vnotch: ['#lab=channel', 'Flow in a field channel'], levelling: ['#lab=level', 'Take levels with a dumpy level'], seedrate: ['farm.html#seeddrill', 'Seed drill calibration on the farm'], moisture: ['#lab=dryer', 'Dry grain for safe storage'] };
const hand = id => HANDS.find(h => h.id === id), askedHand = () => (location.hash.match(/do=([\w-]+)/) || [])[1] || '';

const FEW = 6, lab = id => LABS.find(l => l.id === id), asked = () => { const m = location.hash.match(/lab=([^&]*)/); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return m[1]; } };
const groups = DEPTS.map(d => ({ d, labs: d.labs.map(lab).filter(Boolean) }));
let bench = null, now = null;

$('#labList').innerHTML = `<h3>Do it yourself</h3><ul>${HANDS.map(h => `<li><a href="#do=${h.id}" data-id="do:${h.id}">${esc(h.title)}</a></li>`).join('')}</ul><p class="lb-split">Explore with sliders</p>` + groups.map(({ d, labs }) => `<h3>${esc(d.short)}</h3>${labs.length ? `<ul>${labs.map(l => `<li><a href="#lab=${encodeURIComponent(l.id)}" data-id="${esc(l.id)}">${esc(l.title)}</a></li>`).join('')}</ul>` : '<p>No practical here yet.</p>'}`).join('');
$('#labPick').innerHTML = `<optgroup label="Do it yourself">${HANDS.map(h => `<option value="do:${h.id}">${esc(h.title)}</option>`).join('')}</optgroup>` + groups.map(({ d, labs }) => `<optgroup label="${esc(d.short)}">${labs.map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('') || '<option disabled>No practical here yet</option>'}</optgroup>`).join('');
$('#labPick').onchange = e => { const v = e.target.value; location.hash = v.startsWith('do:') ? 'do=' + v.slice(3) : 'lab=' + encodeURIComponent(v); };

function show(first) {
  const h = hand(askedHand()) || (first && !asked() ? HANDS[0] : null);
  if (h) {
    $('#labMiss').hidden = true; if (now === h) return; now = h; if (bench) bench.destroy(); $('#bench').innerHTML = ''; bench = mountHands($('#bench'), HANDS_ON.find(x => x.id === h.id));
    $('#labMore').innerHTML = `Finished? <a class="cg-link" href="${EXPLORE[h.id][0]}">${esc(EXPLORE[h.id][1])}</a> lets you change one thing at a time and see its effect.`; $('#labMore').hidden = false; $('#labHow').hidden = true;
    return mark('do:' + h.id, h, first);
  }
  $('#labMore').hidden = true; $('#labHow').hidden = false;
  const id = asked(), l = lab(id) || (first || !now || id ? LABS[0] : now);
  if (/^#/.test(location.hash) && location.hash.length > 1 && !/lab=|do=/.test(location.hash) && now) return;   // skip link and other anchors
  $('#labMiss').hidden = !id || !!lab(id); $('#labMiss').textContent = id && !lab(id) ? `There is no practical called “${id}”. Here is “${l.title}” instead.` : '';
  if (l === now) return; now = l;
  if (bench) bench.destroy(); bench = mountBench($('#bench'), l);
  mark(l.id, l, first);
}
function mark(key, l, first) {
  $$('#labList a').forEach(a => a.dataset.id === key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); $('#labPick').value = key;
  document.title = `${l.title} | Laboratories | theciae`; supports(l);
  if (!first) { $('#labSay').textContent = `${l.title} is on the bench.`; const top = $('#labTop').getBoundingClientRect().top; if (top < 0 || top > innerHeight * .6) $('#labTop').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}

async function supports(l) {
  const box = $('#supports'); box.innerHTML = '<p class="cg-note">Finding the lectures that use this practical…</p>';
  let cs; try { cs = await loadCourses(); } catch (e) { if (now === l) { box.innerHTML = '<p class="cg-note">The course list did not load. Check your connection.</p><button type="button" class="button button-plain">Try again</button>'; $('button', box).onclick = () => supports(l); } return; }
  if (now !== l) return;
  const list = cs.map(c => ({ c, hit: c.lectures.filter(x => l.match.test(x.t)) })).filter(x => x.hit.length).map(x => ({ ...x, s: x.hit.length + ((l.dept ? l.dept === x.c.dept : (dept(x.c.dept) || { labs: [] }).labs.includes(l.id)) ? 100 : 0) })).sort((a, b) => b.s - a.s);
  if (!list.length) { box.innerHTML = '<p class="cg-note">No lecture in the syllabus names this topic yet.</p>'; return; }
  let all = false, notes = null, failed = false;
  const row = ({ c, hit }) => { const mine = notes && notes.filter(n => n.code === c.code), has = x => !!mine && mine.some(n => n.lec === x.n), h = hit.find(has) || hit[0], got = has(h);
    return `<li><a href="${classHref(c.code, h.n)}"><b>${esc(c.title)}</b><span>Lecture ${esc(h.n)}: ${esc(h.t.length > 110 ? h.t.slice(0, 108).replace(/\s+\S*$/, '') + '…' : h.t)}</span></a><p>${esc(c.code)}, ${c.prog === 'mtech' ? 'M.Tech' : 'B.Tech'}${hit.length > 1 ? `. ${hit.length} lectures on this topic` : ''}${mine ? `. <strong>${got ? 'Notes ready' : mine.length ? 'No notes yet on this topic' : 'No notes yet, topics only'}</strong>` : ''}</p></li>`; };
  const draw = () => { box.innerHTML = `<ul class="lb-courses">${(all ? list : list.slice(0, FEW)).map(row).join('')}</ul>${failed ? '<p class="cg-note">We could not check which of these have notes. Some lectures have topics only.</p>' : ''}${list.length > FEW ? `<button type="button" class="button button-plain" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${list.length} courses`}</button>` : ''}`; const b = $('button', box); if (b) b.onclick = () => { all = !all; draw(); $('button', box).focus({ preventScroll: all }); }; };
  draw();
  try { notes = (await loadLibrary()).notes; } catch (e) { failed = true; }
  if (now === l) draw();
}

addEventListener('hashchange', () => show(false));
show(true);

// Laboratories: the list of practicals, the bench, and the lectures each practical supports.
import { $, $$, esc, DEPTS, dept, loadCourses, loadLibrary, classHref } from './college.js';
import { LABS } from './classroom-labs.js';
import { mountBench } from './bench.js';

const FEW = 6, lab = id => LABS.find(l => l.id === id), asked = () => { const m = location.hash.match(/lab=([^&]*)/); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return m[1]; } };
const groups = DEPTS.map(d => ({ d, labs: d.labs.map(lab).filter(Boolean) }));
let bench = null, now = null;

$('#labList').innerHTML = groups.map(({ d, labs }) => `<h3>${esc(d.short)}</h3>${labs.length ? `<ul>${labs.map(l => `<li><a href="#lab=${encodeURIComponent(l.id)}" data-id="${esc(l.id)}">${esc(l.title)}</a></li>`).join('')}</ul>` : '<p>No practical here yet.</p>'}`).join('');
$('#labPick').innerHTML = groups.map(({ d, labs }) => `<optgroup label="${esc(d.short)}">${labs.map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('') || '<option disabled>No practical here yet</option>'}</optgroup>`).join('');
$('#labPick').onchange = e => { location.hash = 'lab=' + encodeURIComponent(e.target.value); };

function show(first) {
  const id = asked(), l = lab(id) || (first || !now || id ? LABS[0] : now);
  if (/^#/.test(location.hash) && location.hash.length > 1 && !/lab=/.test(location.hash) && now) return;   // skip link and other anchors
  $('#labMiss').hidden = !id || !!lab(id); $('#labMiss').textContent = id && !lab(id) ? `There is no practical called “${id}”. Here is “${l.title}” instead.` : '';
  if (l === now) return; now = l;
  if (bench) bench.destroy(); bench = mountBench($('#bench'), l);
  $$('#labList a').forEach(a => a.dataset.id === l.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); $('#labPick').value = l.id;
  document.title = `${l.title} | Laboratories | theciae`; supports(l);
  if (!first) { $('#labSay').textContent = `${l.title} is on the bench.`; const top = $('#labTop').getBoundingClientRect().top; if (top < 0 || top > innerHeight * .6) $('#labTop').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}

async function supports(l) {
  const box = $('#supports'); box.innerHTML = '<p class="cg-note">Finding the lectures that use this practical…</p>';
  let cs; try { cs = await loadCourses(); } catch (e) { if (now === l) { box.innerHTML = '<p class="cg-note">The course list did not load. Check your connection.</p><button type="button" class="button button-plain">Try again</button>'; $('button', box).onclick = () => supports(l); } return; }
  if (now !== l) return;
  const list = cs.map(c => ({ c, hit: c.lectures.filter(x => l.match.test(x.t)) })).filter(x => x.hit.length).map(x => ({ ...x, s: x.hit.length + ((dept(x.c.dept) || { labs: [] }).labs.includes(l.id) ? 100 : 0) })).sort((a, b) => b.s - a.s);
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

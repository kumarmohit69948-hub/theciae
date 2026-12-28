// Workshop: stations that open after a safety check, and jobs to put in order.
import { $, $$, esc, loadLibrary } from './college.js';
import { stations } from './farm-labs.js';
import { SHOP, JOBS } from './workshop-labs.js';

// ---- safety check, remembered until the tab is closed ----
const KEY = 'theciae-shop-safe', passed = new Set((() => { try { const a = JSON.parse(sessionStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } })());
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify([...passed])); } catch (e) {} };
const PARTS = [['wear', 'What to wear'], ['check', 'Check first'], ['never', 'Never do']];

function gate(el, s, open) {
  const ready = focus => {
    el.insertAdjacentHTML('beforebegin', '<div class="ws-passed"><span>Safety check done for this session.</span><button type="button">Read it again</button></div>');
    const bar = el.previousElementSibling; $('button', bar).onclick = () => { passed.delete(s.id); keep(); bar.remove(); ask(true); };
    const b = open(); if (focus) b.focus();
  };
  const ask = focus => {
    if (focus) open().destroy();   // clears a running bench
    el.innerHTML = `<form class="ws-gate" novalidate><h3 tabindex="-1">Safety before you start</h3><p>Tick each point when you have read it and would do it. The station opens when all are ticked.</p>
      ${PARTS.map(([k, name]) => `<fieldset><legend>${name}</legend>${s.safe[k].map(x => `<label><input type="checkbox" /><span>${esc(x)}</span></label>`).join('')}</fieldset>`).join('')}
      <button class="button button-primary">Open the station</button><p class="ws-say" role="status"></p>
      <p class="ws-from">The rules of your own shop come first. These points are from:</p><ul class="st-sources">${s.safe.src.map(([n, u]) => `<li><a class="cg-link" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul></form>`;
    const form = $('form', el);
    form.onsubmit = e => {
      e.preventDefault(); const left = $$('input', form).filter(i => !i.checked);
      if (left.length) { $('.ws-say', form).textContent = left.length === 1 ? 'One point is not ticked yet.' : `${left.length} points are not ticked yet.`; left[0].focus(); return; }
      passed.add(s.id); keep(); ready(true);
    };
    if (focus) $('h3', form).focus();
  };
  if (passed.has(s.id)) ready(); else ask();
}
stations(SHOP, { base: 'How it is done in the shop', gate });

// ---- notes for this course: say plainly whether there are any ----
loadLibrary().then(l => {
  const n = l.notes.filter(x => x.code === 'FMPE2.1').length;
  $('#wsNotes').textContent = n ? `${n} ${n === 1 ? 'set' : 'sets'} of notes ${n === 1 ? 'is' : 'are'} in the library.` : 'There are no notes for it on this site yet, so each station explains its own method.';
}).catch(() => {});

// ---- put the job in order ----
const list = $('#jobList'), say = t => { $('#jobSay').textContent = t; }; let job = JOBS[0], order = [], marked = false;
$('#jobPick').innerHTML = JOBS.map(j => `<option value="${j.id}">${esc(j.title)}</option>`).join('');
const right = i => order[i] === i;
function mix() { const n = job.steps.length; order = job.steps.map((_, i) => i); do for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } while (order.filter((x, i) => x === i).length > 1); marked = false; draw(); }
function draw() {
  const last = order.length - 1;
  list.innerHTML = order.map((k, i) => { const [t, why] = job.steps[k]; return `<li draggable="true" data-i="${i}" class="${marked ? right(i) ? 'yes' : 'no' : ''}"><p>${esc(t)}${marked ? `<small>${right(i) ? 'Right place. ' + esc(why) : 'Not in its place yet'}</small>` : ''}</p><span class="mv"><button type="button" data-d="-1" aria-label="Move up: ${esc(t)}" aria-disabled="${i === 0}">↑</button><button type="button" data-d="1" aria-label="Move down: ${esc(t)}" aria-disabled="${i === last}">↓</button></span></li>`; }).join('');
  $('#jobSrc').innerHTML = `Order from <a href="${esc(job.src[1])}" target="_blank" rel="noopener">${esc(job.src[0])}</a>. Other shops and engines can differ, so the maker’s manual comes first.`;
}
function move(a, b) { const [x] = order.splice(a, 1); order.splice(b, 0, x); marked = false; draw(); say(`Moved to place ${b + 1} of ${order.length}.`); }
list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.getAttribute('aria-disabled') === 'true') return; const i = +b.closest('li').dataset.i, d = +b.dataset.d; move(i, i + d); $(`li[data-i="${i + d}"] [data-d="${d}"]`, list).focus(); });
let from = -1;
list.addEventListener('dragstart', e => { const li = e.target.closest && e.target.closest('li'); if (!li) return; from = +li.dataset.i; li.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
list.addEventListener('dragover', e => { if (from >= 0) e.preventDefault(); });
list.addEventListener('drop', e => { const li = e.target.closest('li'); if (from < 0) return; e.preventDefault(); const to = li ? +li.dataset.i : from, a = from; from = -1; if (to !== a) move(a, to); });
list.addEventListener('dragend', () => { from = -1; $$('.drag', list).forEach(x => x.classList.remove('drag')); });
$('#jobPick').onchange = e => { job = JOBS.find(j => j.id === e.target.value); mix(); say(''); };
$('#jobCheck').onclick = () => { marked = true; draw(); const n = order.filter((_, i) => right(i)).length; say(n === order.length ? 'All steps are in the right order.' : `${n} of ${order.length} steps are in the right place.`); };
$('#jobMix').onclick = () => { mix(); say('The steps are mixed again.'); };
$('#jobShow').onclick = () => { order.sort((a, b) => a - b); marked = true; draw(); say('This is the right order, with the reason for each step.'); };
mix();

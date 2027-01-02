// Laboratories: the list of practicals, the bench, and the lectures each practical supports.
import { $, $$, esc, DEPTS, HANDS, handHref } from './college.js';
import { LABS } from './classroom-labs.js';
import { mountBench } from './bench.js';
import { mountHands } from './handson.js';
import { HANDS_ON } from './handson-labs.js';
import { supports } from './lab-lectures.js';
const EXPLORE = { vnotch: ['#lab=channel', 'Flow in a field channel'], levelling: ['#lab=level', 'Take levels with a dumpy level'], seedrate: ['farm.html#seeddrill', 'Seed drill calibration on the farm'], moisture: ['#lab=dryer', 'Dry grain for safe storage'] };
const hand = id => HANDS.find(h => h.id === id), askedHand = () => (location.hash.match(/do=([\w-]+)/) || [])[1] || '';

const lab = id => LABS.find(l => l.id === id), asked = () => { const m = location.hash.match(/lab=([^&]*)/); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return m[1]; } };
const here = HANDS.filter(h => !h.page), robots = HANDS.filter(h => h.page); // the robots stand in a laboratory of their own
const groups = DEPTS.map(d => ({ d, labs: d.labs.map(lab).filter(Boolean) }));
let bench = null, now = null;

$('#labList').innerHTML = `<h3>Do it yourself</h3><ul>${here.map(h => `<li><a href="#do=${h.id}" data-id="do:${h.id}">${esc(h.title)}</a></li>`).join('')}</ul><h3>Robotics laboratory</h3><ul>${robots.map(h => `<li><a href="${esc(handHref(h))}">${esc(h.title)}</a></li>`).join('')}</ul><p class="lb-split">Explore with sliders</p>` + groups.map(({ d, labs }) => `<h3>${esc(d.short)}</h3>${labs.length ? `<ul>${labs.map(l => `<li><a href="#lab=${encodeURIComponent(l.id)}" data-id="${esc(l.id)}">${esc(l.title)}</a></li>`).join('')}</ul>` : '<p>No practical here yet.</p>'}`).join('');
$('#labPick').innerHTML = `<optgroup label="Do it yourself">${here.map(h => `<option value="do:${h.id}">${esc(h.title)}</option>`).join('')}</optgroup><optgroup label="Robotics laboratory">${robots.map(h => `<option value="go:${esc(handHref(h))}">${esc(h.title)}</option>`).join('')}</optgroup>` + groups.map(({ d, labs }) => `<optgroup label="${esc(d.short)}">${labs.map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('') || '<option disabled>No practical here yet</option>'}</optgroup>`).join('');
$('#labPick').onchange = e => { const v = e.target.value; if (v.startsWith('go:')) return void (location.href = v.slice(3)); location.hash = v.startsWith('do:') ? 'do=' + v.slice(3) : 'lab=' + encodeURIComponent(v); };

function show(first) {
  const h = hand(askedHand()) || (first && !asked() ? HANDS[0] : null);
  if (h?.page) return location.replace(handHref(h));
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
  document.title = `${l.title} | Laboratories | theciae`; supports($('#supports'), l, () => now === l);
  if (!first) { $('#labSay').textContent = `${l.title} is on the bench.`; const top = $('#labTop').getBoundingClientRect().top; if (top < 0 || top > innerHeight * .6) $('#labTop').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}

addEventListener('hashchange', () => show(false));
show(true);

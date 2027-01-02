// The robotics laboratory: three robots on the bench, and the lectures each one supports.
import { $, $$, HANDS } from './college.js';
import { mountHands } from './handson.js';
import { ROBOTS } from './robot-labs.js';
import { supports } from './lab-lectures.js';
let bench = null, now = null;

function show(first) {
  const id = (location.hash.match(/do=([\w-]+)/) || [])[1]; if (!first && !id) return;   // the skip link and other anchors
  const l = ROBOTS.find(r => r.id === id) || now || ROBOTS[0], miss = id && l.id !== id;
  $('#labMiss').hidden = !miss; $('#labMiss').textContent = miss ? `There is no robot called “${id}”. Here is “${l.title}” instead.` : ''; if (l === now) return;
  now = l; bench?.destroy(); $('#bench').innerHTML = ''; bench = mountHands($('#bench'), l); document.title = `${l.title} | Robotics laboratory | theciae`;
  $$('#robots a').forEach(a => a.dataset.id === l.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  supports($('#supports'), HANDS.find(h => h.id === l.id), () => now === l);
  if (!first) { $('#labSay').textContent = `${l.title} is on the bench.`; $('#labTop').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}
addEventListener('hashchange', () => show(false));
show(true);

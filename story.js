// The front page story: one drop of water from a leaf to the field, the canal, the seed drill, the laboratory and the campus.
// The words are ordinary HTML. This file waits until the page is ready, then draws the scene behind them; without it nothing is lost.
const $ = s => document.querySelector(s), stage = $('#stStage'), parts = [...document.querySelectorAll('.st-part')], dots = [...document.querySelectorAll('#stDots a')], calmBtn = $('#stCalm'), dark = $('#stDark');
const quiet = matchMedia('(prefers-reduced-motion:reduce)'), saver = navigator.connection?.saveData;
const kept = (() => { try { return localStorage.getItem('theciae-calm'); } catch (e) { return null; } })(); // private windows may refuse storage
let still = quiet.matches || kept === '1', scene = null, asked = false, busy = false, again = 0;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => t * t * t * (t * (t * 6 - 15) + 10);
// where the reader is: 0 at the first part, 5 at the last
function place() { const y = innerHeight / 2, c = parts.map(p => { const b = p.getBoundingClientRect(); return b.top + b.height / 2; }); if (y <= c[0]) return 0; for (let i = 1; i < c.length; i++) if (y < c[i]) return i - 1 + (y - c[i - 1]) / (c[i] - c[i - 1]); return c.length - 1; }
function mark() { const n = Math.round(place()); dots.forEach((d, i) => i === n ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')); document.body.classList.toggle('in-story', stage.parentNode.getBoundingClientRect().bottom > 80); }
addEventListener('scroll', mark, { passive: true }); mark();
const label = () => { calmBtn.textContent = still ? 'Play motion' : 'Pause motion'; };
calmBtn.onclick = () => { if (!scene) return begin(true); still = !still; try { localStorage.setItem('theciae-calm', still ? '1' : '0'); } catch (e) {} label(); scene.calm(still); };
quiet.addEventListener('change', () => { still = quiet.matches; if (scene) { label(); scene.calm(still); } });
async function begin(force) {
  if (busy || scene || asked && !force) return; asked = true; if (saver && !force) { calmBtn.hidden = false; calmBtn.textContent = 'Show 3D (about 0.3 MB)'; return; }
  busy = true; if (force) calmBtn.textContent = 'Loading…';
  const gone = () => { scene = null; asked = false; stage.classList.remove('on'); };
  try {
    const m = await import('./story3d.js');
    scene = await m.start({ stage, dark, place, still, ease, clamp,
      // the phone took the graphics away: start again once by itself, after that only when asked
      lost() { gone(); if (!again++) return void setTimeout(() => begin(true), 800); calmBtn.textContent = 'Show 3D again'; },
      // the reader has been further down the page for a while: the memory was given back, the pictures stand in until they return
      rest() { gone(); calmBtn.textContent = 'Show 3D'; watch.observe(stage); } });
    if (!scene) { calmBtn.hidden = true; return; }
    label(); calmBtn.hidden = false; for (const e of document.querySelectorAll('[data-three]')) e.hidden = false;
  } catch (e) { console.error(e); calmBtn.hidden = true; } finally { busy = false; }
}
// only when the story is really on screen: links such as #course=... go straight to the notes and never pay for the 3D
const watch = new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); const go = () => (window.requestIdleCallback || setTimeout)(() => begin(), { timeout: 1200 }); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); } }, { rootMargin: '-80px 0px 0px' });
// a link to some other part of the page: give it time to get there first
setTimeout(() => watch.observe(stage), location.hash && !/^#(s-|home|story)/.test(location.hash) ? 6000 : 0);

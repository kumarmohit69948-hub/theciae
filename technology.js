// Technology centre: opens a practical on the bench and marks which courses have notes. The rest of the page is plain HTML.
import { $, $$, loadCourses, loadLibrary } from './college.js';

const asked = () => { const m = location.hash.match(/^#lab=(.*)$/); try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return m[1]; } };
let bench = null, now = null, tries = 0;
// The bench and the practicals load only when a student opens one. A failed import is remembered by the browser, so a retry uses a new address.
const get = () => { const q = tries ? '?again=' + tries : ''; return Promise.all([import('./bench.js' + q), import('./tech-labs.js' + q)]).catch(e => { tries++; throw e; }); };

async function show() {
  const id = asked(); if (id === null) return;   // no practical asked for, or another anchor on this page
  const miss = $('#labMiss'), row = $$('.tc-open').find(a => a.dataset.lab === id); miss.hidden = true;
  if (!row) { miss.textContent = `There is no practical called “${id}” here. Choose one from the list above.`; miss.hidden = false; $('#practicals').scrollIntoView({ block: 'start', behavior: 'instant' }); return; }
  if (now !== id) {
    $('#labSay').textContent = 'Setting up the bench…';
    let m; try { m = await get(); } catch (e) {
      if (asked() !== id) return;
      $('#labSay').textContent = ''; miss.innerHTML = '<p style="margin:0 0 10px">The practical did not load. Check your connection.</p><button type="button" class="button button-plain">Try again</button>'; miss.hidden = false; $('button', miss).onclick = show; return;
    }
    if (asked() !== id) return;                  // the student chose another one meanwhile
    if (bench) bench.destroy();
    bench = m[0].mountBench($('#bench'), m[1].TECH_LABS.find(l => l.id === id), { level: 3 }); now = id;
    $$('.tc-open').forEach(a => a === row ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    document.title = `${row.textContent} | Technology centre | theciae`; $('#labSay').textContent = `${row.textContent} is on the bench.`;
  }
  $('#benchTop').scrollIntoView({ block: 'start', behavior: 'instant' });
  const h = $('#bench .bh'); if (h) h.focus({ preventScroll: true });
}
addEventListener('hashchange', show);
$$('.tc-open').forEach(a => a.addEventListener('click', () => { if (asked() === a.dataset.lab) show(); }));   // same address again: no hashchange
show();

// Say which courses have notes, once the table is near the screen. If the list cannot load, a general line stays under the table.
async function mark() {
  try {
    const [cs, lib] = await Promise.all([loadCourses(), loadLibrary()]);
    for (const a of $$('.tc-courses a')) {
      const c = cs.find(x => x.code === a.dataset.code); if (!c || !c.lectures.length) continue;
      const li = a.parentElement, old = $('.tc-none', li), n = lib.notes.filter(x => x.code === c.code).length; if (old) old.remove();   // topics have been added since the page was written
      const s = document.createElement('span'); s.className = n ? 'tc-src' : 'tc-none'; s.textContent = n ? `${n} note file${n > 1 ? 's' : ''} in the library` : 'Topics only, no notes yet'; li.append(s);
    }
    $('#noteSay').textContent = 'Notes may cover only some topics of a course. CSE6.3 lists only four module headings.';
  } catch (e) { $('#noteSay').textContent = 'We could not check which courses have notes just now. Many have topics but no notes yet.'; }
}
if ('IntersectionObserver' in window) { const o = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting)) { o.disconnect(); mark(); } }, { rootMargin: '300px' }); o.observe($('.tc-table')); } else mark();

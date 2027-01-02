// The lectures a practical supports: those whose title matches l.match, the practical's own department first. Used by laboratories.js and robotics.js.
//   supports(box, l, still)   still() says whether l is still the practical on the bench when the lists arrive
import { $, esc, dept, loadCourses, loadLibrary, classHref } from './college.js';
const FEW = 6;

export async function supports(box, l, still) {
  box.innerHTML = '<p class="cg-note">Finding the lectures that use this practical…</p>';
  let cs; try { cs = await loadCourses(); } catch (e) { if (still()) { box.innerHTML = '<p class="cg-note">The course list did not load. Check your connection.</p><button type="button" class="button button-plain">Try again</button>'; $('button', box).onclick = () => supports(box, l, still); } return; }
  if (!still()) return;
  const list = cs.map(c => ({ c, hit: c.lectures.filter(x => l.match.test(x.t)) })).filter(x => x.hit.length).map(x => ({ ...x, s: x.hit.length + ((l.dept ? l.dept === x.c.dept || l.also === x.c.dept : (dept(x.c.dept) || { labs: [] }).labs.includes(l.id)) ? 100 : 0) })).sort((a, b) => b.s - a.s);
  if (!list.length) { box.innerHTML = '<p class="cg-note">No lecture in the syllabus names this topic yet.</p>'; return; }
  let all = false, notes = null, failed = false;
  const row = ({ c, hit }) => { const mine = notes && notes.filter(n => n.code === c.code), has = x => !!mine && mine.some(n => n.lec === x.n), h = hit.find(has) || hit[0], got = has(h);
    return `<li><a href="${classHref(c.code, h.n)}"><b>${esc(c.title)}</b><span>Lecture ${esc(h.n)}: ${esc(h.t.length > 110 ? h.t.slice(0, 108).replace(/\s+\S*$/, '') + '…' : h.t)}</span></a><p>${esc(c.code)}, ${c.prog === 'mtech' ? 'M.Tech' : 'B.Tech'}${hit.length > 1 ? `. ${hit.length} lectures on this topic` : ''}${mine ? `. <strong>${got ? 'Notes ready' : mine.length ? 'No notes yet on this topic' : 'No notes yet, topics only'}</strong>` : ''}</p></li>`; };
  const draw = () => { box.innerHTML = `<ul class="lb-courses">${(all ? list : list.slice(0, FEW)).map(row).join('')}</ul>${failed ? '<p class="cg-note">We could not check which of these have notes. Some lectures have topics only.</p>' : ''}${list.length > FEW ? `<button type="button" class="button button-plain" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${list.length} courses`}</button>` : ''}`; const b = $('button', box); if (b) b.onclick = () => { all = !all; draw(); $('button', box).focus({ preventScroll: all }); }; };
  draw();
  try { notes = (await loadLibrary()).notes; } catch (e) { failed = true; }
  if (still()) draw();
}

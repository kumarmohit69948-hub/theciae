// Hands-on practicals: the student handles the apparatus, reads the instruments by eye, writes the readings and works out the result.
//
//   const h = mountHands(el, lab)   h.destroy()
//
// lab = { id, title, aim, apparatus:[..], procedure:[..], note, sources:[[name,url]],
//   init(rnd, s)         fill the state; hidden true values go in s.t
//   scene(s)             the bench as SVG inside an 800 x 400 view; [data-do="name:arg"] is tapped, [data-drag="name"] is dragged to [data-drop="arg"]
//   tools(s)             the same handling as buttons and sliders: { do, label, off } | { range, label, min, max, step, say(v) } | { hold, label }
//   act: { name(s, arg, rnd) }   change the state; may return a sentence for the student
//   tick(s, dt)          things that run by themselves; live(s) says whether anything is running
//   wake(s)              the student comes back to a saved bench: end what was running, and say so
//   panels(s)            instruments seen close up: [title, svg, description for screen readers]
//   sheet(s)             [{ title, fields }]; a field is
//        read { k, label, unit, tol, now(s), need(s), snap(s) }   checked against what the instrument shows at that moment
//        free { k, label, unit, free: true, min, max }            the student's own count; judged only at the end
//        calc { k, label, unit, tol, calc(own), how }             checked against the student's own readings, not the true value
//        a calc field may also have why(x, y, own): what a wrong answer x points to, when the right one is y
//   slips: { id: text }  what went wrong and what it did; the acts set s.slips[id]
//   judge(s)             { pass, lines: [[ok, text]] } }
// For things that move (robot-labs.js): bench() brings the lab's own 3D bench, quick: true repaints it at every frame, and
//   pull: { name(s, [x, y], solid, hold) }   [data-pull="name"] follows the finger; the point is in metres on the bench, or in the units of the plain drawing; hold lasts for one pull
// To add one: write the object in handson-labs.js or robot-labs.js and add its line to HANDS in college.js.
import { esc, load, save } from './college.js';
import { printRecord, fmt } from './bench.js';

const gen = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.28318 * r());
const CSS = `
.hands p{margin:0;line-height:1.55}.hands h2{margin:0 0 6px!important;font-size:clamp(1.45rem,3vw,1.9rem)!important}.hands h3{margin:0 0 10px!important;font-size:1.05rem!important}
.hn-top{display:flex;flex-wrap:wrap;gap:10px 20px;align-items:end;justify-content:space-between;margin-bottom:14px}.hn-top>div{flex:1 1 320px}.hn-top p{color:var(--muted)}
.hn-btn{min-height:44px;padding:0 14px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 .9rem "DM Sans",sans-serif;cursor:pointer;touch-action:manipulation}
.hn-btn:hover:not(:disabled){border-color:var(--green);color:var(--green)}.hn-btn:disabled{opacity:.5;cursor:default}.hn-btn.on{background:var(--green);border-color:var(--green);color:#fff}
.hn-proc{margin:0 0 16px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--paper)}.hn-proc summary{padding:13px 18px;font-weight:700;cursor:pointer}.hn-proc div{padding:0 18px 16px}.hn-proc ol{margin:8px 0 0;padding-left:22px;line-height:1.6}.hn-proc li{padding:2px 0}
.hn-scene{border-radius:var(--r-md);overflow:hidden;background:#e9eee4;box-shadow:var(--shadow-md);touch-action:pan-y}
.hn-scene svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}
.hn-scene [data-do],.hn-scene [data-drag]{cursor:pointer}.hn-scene [data-drag],.hn-scene [data-pull]{cursor:grab;touch-action:none}.hn-scene .held{filter:drop-shadow(0 0 5px #1e6b4e) drop-shadow(0 0 2px #1e6b4e)}
.hn-scene.real{position:relative;cursor:grab}.hn-scene.real canvas{display:block;width:100%;height:auto}.hn-lay,.hn-lay svg{position:absolute;inset:0;width:100%;height:100%}.hn-lay .hn-tags{pointer-events:none}.hn-hit{fill:transparent}.hn-scene .hn-hit[data-do]:hover,.hn-scene .hn-hit[data-drag]:hover,.hn-scene .hn-hit[data-pull]:hover{stroke:#dcec6a;stroke-width:2}.hn-scene .hn-hit.held{fill:rgba(220,236,106,.22);stroke:#1e6b4e;stroke-width:3;filter:none}.hn-tag{paint-order:stroke;stroke:rgba(255,254,246,.92);stroke-width:5px;stroke-linejoin:round;pointer-events:none}
.hn-view[hidden]{display:none}.hn-view:not([hidden]){display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 14px;margin-top:8px;font-size:.86rem;color:var(--muted)}
.hn-scene text,.hn-eyes text{font-family:"DM Sans",sans-serif;font-weight:600}
.hn-say{min-height:3.1em;margin:10px 0!important;padding:10px 14px;border-left:4px solid var(--green);background:var(--green-soft);font-weight:500}
.hn-work{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px;align-items:start;margin-top:14px}
.hn-tools{display:flex;flex-wrap:wrap;gap:8px}.hn-tools label{flex:1 1 100%;font-weight:600;font-size:.92rem}.hn-tools label span{float:right;color:var(--muted);font-weight:500}.hn-tools input[type=range]{display:block;width:100%;height:44px;margin:0;accent-color:var(--green);touch-action:pan-y}
.hn-fine{display:flex;gap:8px;align-items:center}.hn-fine input{flex:1;min-width:0}.hn-fine button{width:44px;padding:0}
.hn-eyes{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}.hn-eyes figure{position:relative;margin:0}.hn-eyes .cg-vh{top:0}.hn-eyes figcaption{margin:0 0 5px;font-weight:600;font-size:.9rem}.hn-eyes svg{display:block;width:100%;height:auto;border-radius:var(--r-sm);background:#fffef6;border:1px solid #87968c}
.hn-sheet{margin-top:30px;padding-top:22px;border-top:1px solid var(--line)}.hn-sheet h4{margin:20px 0 4px;font:700 .95rem "DM Sans",sans-serif}
.hn-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px 24px}
.hn-f{padding:8px 0}.hn-f label{display:block;font-weight:600;font-size:.9rem;line-height:1.35}.hn-f small{display:block;color:var(--muted);font-size:.8rem;line-height:1.4;font-weight:400}
.hn-in{display:flex;align-items:center;gap:8px;margin-top:5px;color:var(--muted);font-size:.9rem}.hn-in input{width:112px;height:44px;padding:0 10px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 1rem "DM Sans",sans-serif;font-variant-numeric:tabular-nums}
.hn-f.ok input{border-color:var(--green);background:var(--green-soft)}.hn-f.no input{border-color:#a4431f;background:#fbeee8}.hn-f.ok .hn-in b{color:var(--green)}
.hn-f .hn-tip{margin-top:4px;font-size:.84rem;color:#8a3c1d}
.hn-end{margin-top:24px}.hn-report{margin-top:18px;padding:18px 20px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--paper)}.hn-report.won{background:var(--green-soft);border-color:var(--green)}
.hn-report ul{margin:8px 0 0;padding-left:20px;line-height:1.6}.hn-report li{padding:3px 0}.hn-report h4{margin:16px 0 0;font:700 .95rem "DM Sans",sans-serif}
.hn-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}.hn-src{margin-top:26px;font-size:.88rem;color:var(--muted)}.hn-src ul{margin:6px 0 0;padding-left:20px;line-height:1.6}
@media(max-width:820px){.hn-work{grid-template-columns:minmax(0,1fr);gap:18px}.hn-work>div:nth-child(2){order:-1;position:sticky;top:60px;z-index:2;margin:0 -4px;padding:8px 4px;background:var(--cream)}.hn-work>div:nth-child(2) h3{display:none}
  .hn-eyes{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;overscroll-behavior-x:contain}.hn-eyes figure{flex:0 0 min(74%,300px);scroll-snap-align:start}.hn-eyes figcaption{min-height:2.5em;font-size:.82rem;line-height:1.25}.hn-eyes svg{max-height:230px}}
@media(max-height:560px){.hn-work>div:nth-child(2){position:static}}
`;
let styled = false;
export const watchPanel = s => { const t = s.watch.t, a = t % 60 * 6 * Math.PI / 180; return ['Stopwatch', `<svg viewBox="0 0 240 110"><circle cx="54" cy="57" r="42" fill="#fff" stroke="#22352c" stroke-width="5"/><path d="M54 57L${54 + Math.sin(a) * 32} ${57 - Math.cos(a) * 32}" stroke="#cf5236" stroke-width="4" stroke-linecap="round"/><rect x="48" y="4" width="12" height="10" fill="#22352c"/><rect x="112" y="32" width="118" height="48" rx="6" fill="#22352c"/><text x="171" y="65" text-anchor="middle" font-size="27" fill="#dcec6a">${t.toFixed(2)}</text></svg>`, s.watch.on ? 'The watch is running.' : `The watch shows ${t.toFixed(2)} seconds.`]; };

export function mountHands(el, lab) {
  if (!styled) { styled = true; const c = document.createElement('style'); c.textContent = CSS; document.head.append(c); }
  const KEY = 'theciae-hands-' + lab.id, ac = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { signal: ac.signal, ...o }), $ = q => el.querySelector(q);
  const frame = matchMedia('(pointer:coarse)').matches ? 30 : 0; let s, raf = 0, last = 0, painted = 0, drawn = 0, hand = null, saving = 0;
  const rnd = () => gen(s.seed + (++s.n) * 7919)();
  const fresh = () => { s = { v: 1, seed: Math.random() * 1e9 | 0, n: 0, own: {}, ok: {}, miss: {}, helped: {}, snap: {}, slips: {}, watch: { on: false, t: 0 }, done: null }; lab.init(rnd, s); };
  const keep = () => { clearTimeout(saving); saving = setTimeout(() => save(KEY, s), 150); };
  const old = load(KEY, null); if (old && old.v === 1 && old.own && old.watch && old.t) { s = old; s.watch.on = false; s.msg = lab.wake?.(s) || s.msg; } else fresh();
  const fields = () => lab.sheet(s).flatMap(g => g.fields);

  el.innerHTML = `<div class="hands">
    <div class="hn-top"><div><h2 tabindex="-1">${esc(lab.title)}</h2><p>${esc(lab.aim)}</p></div><button type="button" class="hn-btn" data-new>Start again with a new sample</button></div>
    <details class="hn-proc" open><summary>Procedure</summary><div><p><b>Apparatus:</b> ${esc(lab.apparatus.join(', '))}.</p><ol>${lab.procedure.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div></details>
    <div class="hn-scene" aria-hidden="true"></div><div class="hn-view"><span></span><button type="button" class="hn-btn" data-flat></button></div><p class="hn-say" role="status">${esc(s.msg || lab.hello || 'The bench is ready. Tap the apparatus, drag it, or use the buttons below.')}</p>
    <div class="hn-work"><div><h3>Handle the apparatus</h3><div class="hn-tools"></div></div><div><h3>Read the instruments</h3><div class="hn-eyes"></div></div></div>
    <section class="hn-sheet"><h3>Your observations and working</h3><p class="cg-note">Write what you read, then press Enter or tap away. A reading is checked against the instrument as it stands at that moment. A calculation is checked against your own readings.</p><div class="hn-groups"></div>
      <div class="hn-end"><button type="button" class="button button-primary" data-judge>Hand in my work</button><p class="cg-note hn-left" role="status"></p><div class="hn-result"></div></div></section>
    <div class="hn-src"><p>${esc(lab.note)}</p><p style="margin-top:12px"><b>Sources</b></p><ul>${lab.sources.map(([n, u]) => `<li><a class="cg-link" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul></div></div>`;
  const tell = m => { if (m) { s.msg = m; $('.hn-say').textContent = m; } };

  // ---- the bench in 3D, once it has arrived; the plain drawing until then, or for good if the device cannot show it ----
  let stage = null, asked = 0; const FLAT = 'theciae-flat-bench', gone = () => ac.signal.aborted, isFlat = () => load(FLAT, !!navigator.connection?.saveData);
  function view() { const flat = isFlat(), t = $('.hn-view'); t.firstChild.textContent = (lab.tip ? lab.tip + ' ' : '') + (stage ? 'Drag an empty part of the picture to look round.' : ''); t.lastChild.textContent = flat ? 'Show the bench in 3D' : 'Show a simple drawing'; t.hidden = !flat && !stage && !lab.tip; }
  async function solid() { const me = ++asked; if (isFlat()) { stage?.close(); stage = null; $('.hn-scene').classList.remove('real'); view(); return look(); } view(); try { const [m, own] = await Promise.all([import('./handson-3d.js'), lab.bench?.()]); if (gone() || me !== asked) return; await document.fonts?.ready; if (gone() || me !== asked) return; stage = m.open(lab.id, lab, own); if (!stage) return; stage.el.addEventListener('webglcontextlost', () => { stage = null; $('.hn-scene').classList.remove('real'); drag = null; look(); view(); }, { signal: ac.signal }); const b = $('.hn-scene'); b.classList.add('real'); b.innerHTML = '<div class="hn-lay"></div>'; b.prepend(stage.el); look(); view(); } catch (e) { stage = null; $('.hn-scene').classList.remove('real'); if (!gone()) { look(); view(); } } }
  on(window, 'resize', () => { if (stage && stage.size()) look(); });

  // ---- drawing ----
  let toolSig = '';
  function bench() {
    if (pull && stage) { const t = stage.draw(s, true); $('.hn-tags').outerHTML = t.slice(t.indexOf('<svg class')); } else if (!drag) (stage ? $('.hn-lay') : $('.hn-scene')).innerHTML = stage ? stage.draw(s) : `<svg viewBox="0 0 800 400">${lab.scene(s)}</svg>`;
    if (hand) $(`.hn-scene [data-drag="${hand}"]`)?.classList.add('held');
  }
  function look() {
    bench(); const p = lab.panels(s), box = $('.hn-eyes');
    if (box.childElementCount !== p.length) box.innerHTML = p.map(() => '<figure><figcaption></figcaption><div aria-hidden="true"></div><span class="cg-vh"></span></figure>').join('');
    p.forEach(([t, svg, d], i) => { const f = box.children[i]; if (f.firstChild.textContent !== t) f.firstChild.textContent = t; f.children[1].innerHTML = svg; if (f.lastChild.textContent !== d) f.lastChild.textContent = d; });
  }
  function tools() {
    const t = lab.tools(s), sig = t.map(x => (x.do || x.range || x.hold) + x.label).join('|'), box = $('.hn-tools');
    if (sig !== toolSig) {
      const f = document.activeElement, was = box.contains(f) ? f.dataset.t : null, at = was ? [...box.querySelectorAll('[data-t]')].indexOf(f) : -1; toolSig = sig;
      box.innerHTML = t.map(x => x.range ? `<label for="hn-r-${x.range}">${esc(x.label)}<span></span><div class="hn-fine">${x.fine ? `<button type="button" class="hn-btn" data-step="${x.range}:-1" aria-label="${esc(x.label)}, a little less">−</button>` : ''}<input type="range" id="hn-r-${x.range}" data-t="${x.range}" data-range="${x.range}" min="${x.min}" max="${x.max}" step="${x.step}">${x.fine ? `<button type="button" class="hn-btn" data-step="${x.range}:1" aria-label="${esc(x.label)}, a little more">+</button>` : ''}</div></label>` : `<button type="button" class="hn-btn" data-t="${esc(x.do)}" data-do="${esc(x.do)}">${esc(x.label)}</button>`).join('');
      if (was) ([...box.querySelectorAll('[data-t]')].find(b => b.dataset.t === was) || box.querySelectorAll('[data-t]')[Math.min(at, t.length - 1)])?.focus({ preventScroll: true });
    }
    t.forEach(x => { if (x.range) { const i = box.querySelector(`[data-range="${x.range}"]`); if (document.activeElement !== i || +i.value !== s[x.range]) i.value = s[x.range]; i.disabled = !!x.off; const v = x.say ? x.say(s[x.range]) : ''; i.closest('label').querySelector('span').textContent = v; i.setAttribute('aria-label', x.label); i.setAttribute('aria-valuetext', v || String(s[x.range])); } else { const b = [...box.querySelectorAll('[data-do]')].find(q => q.dataset.do === x.do); b.disabled = !!x.off; b.classList.toggle('on', !!x.on); } });
  }
  function sheet(next) {
    const g = lab.sheet(s), a = document.activeElement?.dataset?.k;
    $('.hn-groups').innerHTML = g.map(q => `<h4>${esc(q.title)}</h4>${q.about ? `<p class="cg-note">${esc(q.about)}</p>` : ''}<div class="hn-fields">${q.fields.map(f => { const ok = s.ok[f.k], no = s.miss[f.k] && !ok, tip = no ? s.tip?.[f.k] : ''; return `<div class="hn-f ${ok ? 'ok' : no ? 'no' : ''}"><label for="hn-${f.k}">${esc(f.label)}${f.how ? `<small>${esc(f.how)}</small>` : ''}</label><div class="hn-in"><input id="hn-${f.k}" data-k="${f.k}" inputmode="decimal" autocomplete="off" value="${esc(s.own[f.k] ?? '')}" ${ok ? 'readonly' : ''} ${tip ? `aria-invalid="true" aria-describedby="hn-t-${f.k}"` : ''}>${esc(f.unit || '')}${ok ? `<b>${s.helped[f.k] ? 'Shown' : f.free ? 'Noted' : 'Correct'}</b>` : ''}</div>${tip ? `<p class="hn-tip" id="hn-t-${f.k}">${esc(tip)}${f.calc && s.miss[f.k] >= 3 ? ` <button type="button" class="cm-text hn-btn" data-show="${f.k}">Show me</button>` : ''}</p>` : ''}</div>`; }).join('')}</div>`).join('');
    const all = fields(), left = all.filter(f => !s.ok[f.k]).length; $('[data-judge]').disabled = !!left; $('.hn-left').textContent = left ? `${left} of ${all.length} entries still to fill.` : 'Every entry is filled. You can hand it in.';
    if (next) { const q = all.slice(all.findIndex(f => f.k === next) + 1).find(f => !s.ok[f.k]); (q && $(`[data-k="${q.k}"]`) || $('[data-judge]')).focus({ preventScroll: true }); } else if (a) $(`[data-k="${a}"]`)?.focus({ preventScroll: true });
    report();
  }
  function report() {
    const r = s.done; $('.hn-result').innerHTML = !r ? '' : `<div class="hn-report ${r.pass ? 'won' : ''}" tabindex="-1"><h3>${r.pass ? 'Accepted. Your result is within the limit.' : 'Not within the limit yet.'}</h3><ul>${r.lines.map(([ok, t]) => `<li><b>${ok ? 'Good:' : 'Look at this:'}</b> ${esc(t)}</li>`).join('')}</ul>${r.slips.length ? `<h4>What happened at the bench</h4><ul>${r.slips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<div class="hn-acts"><button type="button" class="button button-primary" data-print>Print or save my lab record</button><button type="button" class="button button-plain" data-new>Do it again with a new sample</button></div></div>`;
  }
  const all = () => { tools(); look(); wake(); keep(); };

  // ---- handling ----
  function act(cmd) {
    const [name, arg] = cmd.split(':'); if (!lab.act[name] && name !== 'watch') return; hand = null; const had = lab.sheet(s).map(g => g.title).join();
    if (name === 'watch') { const w = s.watch; if (arg === 'reset') { w.t = 0; w.on = false; } else w.on = !w.on; if (lab.onWatch) tell(lab.onWatch(s, arg)); } else tell(lab.act[name](s, arg, rnd));
    if (s.redo) { for (const k of s.redo) for (const m of ['own', 'ok', 'miss', 'helped', 'snap']) delete s[m][k]; s.redo = null; s.done = null; sheet(); } else if (lab.sheet(s).map(g => g.title).join() !== had) sheet();
    all();
  }
  let drag = null, pull = null;
  const under = e => document.elementFromPoint(e.clientX, e.clientY);
  // pulling: the part keeps up with the finger, and the instruments follow a little behind
  const where = e => { if (stage) return stage.point(e.clientX, e.clientY); const b = $('.hn-scene').getBoundingClientRect(); return [(e.clientX - b.left) * 800 / b.width, (e.clientY - b.top) * 800 / b.width]; };
  const tug = () => { if (!pull) return; pull.due = 0; const m = lab.pull[pull.name](s, pull.at, !!stage, pull), now = performance.now(); if (now - painted > 80) { painted = now; look(); tools(); } else bench(); if (m) tell(m); };
  const letGo = () => { if (!pull) return; const p = pull; cancelAnimationFrame(p.due); pull = null; if (p.far < 8 && p.do) return act(p.do); tell(lab.pull[p.name](s, p.at, !!stage, p)); all(); };
  on($('.hn-scene'), 'pointerdown', e => {
    const d = e.target.closest('[data-drag]'), t = e.target.closest('[data-do]'), q = e.target.closest('[data-pull]'); if (e.button) return;
    if (q) { e.preventDefault(); hand = null; try { $('.hn-scene').setPointerCapture(e.pointerId); } catch (x) {} pull = { name: q.dataset.pull, do: q.dataset.do, id: e.pointerId, due: 0, at: where(e), x: e.clientX, y: e.clientY, far: 0 }; return; }
    if (d) { e.preventDefault(); drag = { name: d.dataset.drag, el: d, x: e.clientX, y: e.clientY, k: 800 / $('.hn-scene').clientWidth, far: 0 }; } else if (t) drag = { tap: t.dataset.do, id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, soft: true }; else if (stage) orbit = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (drag && drag.soft) { const q = drag; drag = null; tapping = q; }
  });
  let tapping = null, orbit = null;
  on(window, 'pointermove', e => { if (pull) { if (e.pointerId !== pull.id) return; pull.far = Math.max(pull.far, Math.hypot(e.clientX - pull.x, e.clientY - pull.y)); if (pull.far < 8) return; pull.at = where(e); pull.due ||= requestAnimationFrame(tug); return; } if (orbit && e.pointerId === orbit.id) { stage.turn(e.clientX - orbit.x, e.pointerType === 'touch' ? 0 : e.clientY - orbit.y); orbit.x = e.clientX; orbit.y = e.clientY; return look(); } if (!drag) { if (tapping) { tapping.far = Math.max(tapping.far, Math.hypot(e.clientX - tapping.x, e.clientY - tapping.y)); if (stage && tapping.far > 12) { orbit = { id: tapping.id, x: e.clientX, y: e.clientY }; tapping = null; } } return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (stage) stage.drag(drag.name, dx * drag.k, dy * drag.k); drag.el.setAttribute('transform', `translate(${dx * drag.k} ${dy * drag.k})`); drag.el.style.pointerEvents = 'none'; });
  on(window, 'pointerup', e => {
    if (pull) return e.pointerId === pull.id ? letGo() : undefined; orbit = null;
    if (tapping) { const t = tapping; tapping = null; const hit = under(e); if (hand && hit?.closest('[data-drop]')) return act(`${hand}:${hit.closest('[data-drop]').dataset.drop}`); if (t.far < 12 && hit?.closest('[data-do]')?.dataset.do === t.tap) act(t.tap); return; }
    if (drag) { const d = drag; drag = null; if (d.far < 8) { const drop = hand && hand !== d.name && d.el.closest('[data-drop]'); if (drop) return act(`${hand}:${drop.dataset.drop}`); hand = hand === d.name ? null : d.name; if (hand) tell('In your hand. Now tap where it should go.'); return look(); } const to = under(e)?.closest('.hn-scene [data-drop]'); return to ? act(`${d.name}:${to.dataset.drop}`) : look(); }
    if (hand && e.target.closest?.('.hn-scene')) { const to = under(e)?.closest('[data-drop]'); if (to) act(`${hand}:${to.dataset.drop}`); }
  });
  on(window, 'pointercancel', () => { letGo(); drag = tapping = orbit = null; look(); });
  on(el, 'click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('flat' in b.dataset) { save(FLAT, !isFlat()); return solid(); }
    if (b.dataset.do) act(b.dataset.do);
    else if (b.dataset.step) { const [k, d] = b.dataset.step.split(':'), t = lab.tools(s).find(x => x.range === k); s[k] = +Math.max(t.min, Math.min(t.max, s[k] + d * t.fine)).toFixed(4); if (lab.moved) tell(lab.moved(s, k)); all(); }
    else if ('new' in b.dataset) { fresh(); hand = null; toolSig = ''; tell(lab.hello || 'A new sample is on the bench.'); sheet(); all(); $('.hands h2').focus({ preventScroll: true }); $('.hands').scrollIntoView({ block: 'start', behavior: 'instant' }); }
    else if (b.dataset.show) { const f = fields().find(x => x.k === b.dataset.show), x = f.calc(s.own); if (Number.isFinite(x)) { s.own[f.k] = String(+x.toPrecision(4)); s.ok[f.k] = 1; s.helped[f.k] = 1; keep(); sheet(f.k); } }
    else if ('judge' in b.dataset) { const r = lab.judge(s); s.done = { ...r, slips: Object.keys(s.slips).map(k => lab.slips[k]).filter(Boolean) }; keep(); report(); $('.hn-report').focus({ preventScroll: true }); $('.hn-report').scrollIntoView({ block: 'nearest' }); }
    else if ('print' in b.dataset) record();
  });
  on(el, 'input', e => { const k = e.target.dataset.range; if (!k) return; s[k] = +e.target.value; if (lab.moved) tell(lab.moved(s, k)); all(); });
  // ---- checking ----
  on(el, 'keydown', e => { if (e.key === 'Enter' && e.target.dataset.k) { e.preventDefault(); check(e.target, true); } });
  on(el, 'change', e => { const t = e.target; if (t.dataset.k) setTimeout(() => gone() || check(t, false)); }); // after the next entry has the cursor, so that it keeps it
  function check(input, enter) {
    const f = fields().find(x => x.k === input.dataset.k), raw = input.value.trim().replace(',', '.'); if (!f || s.ok[f.k]) return; if (!raw) return; if (enter === false && s.own[f.k] === raw && s.miss[f.k]) return;
    const x = Number(raw); s.own[f.k] = raw; s.tip ||= {}; let bad = '';
    if (!Number.isFinite(x)) bad = 'Write a number only.';
    else if (f.free) { if (x < f.min || x > f.max) bad = `Write a number from ${f.min} to ${f.max}.`; }
    else if (f.calc) { const y = f.calc(Object.fromEntries(Object.entries(s.own).filter(([k]) => s.ok[k]).map(([k, v]) => [k, +v]))); bad = !Number.isFinite(y) ? 'Fill in the readings it needs first.' : Math.abs(x - y) <= Math.max(Math.abs(y) * (f.tol ?? .01), f.abs || 0) ? '' : f.why?.(x, y, Object.fromEntries(Object.entries(s.own).map(([k, v]) => [k, +v]))) || ((s.miss[f.k] || 0) < 1 ? 'That does not follow from your readings. Work it through again.' : Math.abs(x) > 5 * Math.abs(y) || Math.abs(x) < Math.abs(y) / 5 ? 'Check your units.' : `Check the steps: ${f.how || 'use the readings above'}.`); }
    else { const n = f.need && f.need(s); bad = n || (Math.abs(x - f.now(s)) <= f.tol + 1e-9 ? '' : (s.miss[f.k] || 0) < 1 ? 'That is not what the instrument shows. Look again.' : f.hint || 'Read the instrument again, then its smallest divisions.'); }
    if (bad) { s.miss[f.k] = (s.miss[f.k] || 0) + 1; s.tip[f.k] = bad; } else { s.ok[f.k] = 1; if (f.snap) { s.snap[f.k] = f.snap(s) ?? null; } }
    keep(); sheet(!bad && enter ? f.k : null); tools(); tell(`${f.label}: ${bad || 'Correct.'}`); if (enter && bad) $(`[data-k="${f.k}"]`)?.select();
  }

  // ---- time: runs only while something is running and the tab is open ----
  const running = () => s.watch.on || (lab.live && lab.live(s));
  function wake() { if (!raf && running() && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  function loop(now) { raf = 0; const dt = Math.min(.25, (now - last) / 1000); last = now; if (s.watch.on) s.watch.t += dt; if (lab.tick) tell(lab.tick(s, dt)); if (now - painted > (lab.quick ? 90 : 45)) { painted = now; look(); if (lab.quick) tools(); } else if (lab.quick && now - drawn > frame) { drawn = now; bench(); } if (running() && !document.hidden) raf = requestAnimationFrame(loop); else { look(); tools(); keep(); } }
  on(document, 'visibilitychange', wake);

  function record() {
    const r = s.done, val = f => `${esc(s.own[f.k])} ${esc(f.unit || '')}${s.helped[f.k] ? ' (shown)' : ''}`;
    printRecord(`<h1>${esc(lab.title)}</h1><div class="who"><span>Name:</span><span>Roll no.:</span><span>Date:</span></div><h2>Aim</h2><p>${esc(lab.aim)}</p><h2>Apparatus</h2><p>${esc(lab.apparatus.join(', '))}.</p><h2>Procedure</h2>${lab.procedure.map((p, i) => `<p>${i + 1}. ${esc(p)}</p>`).join('')}
      ${lab.sheet(s).map(g => `<div class="keep"><h2>${esc(g.title)}</h2><table><tbody>${g.fields.map(f => `<tr><td style="text-align:left;white-space:normal">${esc(f.label)}${f.how ? ' = ' + esc(f.how) : ''}</td><td>${val(f)}</td></tr>`).join('')}</tbody></table></div>`).join('')}
      <div class="keep"><h2>Result</h2>${r.lines.map(([, t]) => `<p>${esc(t)}</p>`).join('')}${r.slips.length ? `<h2>Errors made</h2>${r.slips.map(t => `<p>${esc(t)}</p>`).join('')}` : ''}</div>
      <div class="keep"><h2>Conclusion</h2>${'<div class="rule"></div>'.repeat(4)}<small>These readings come from a simulated practical on theciae.com, not from real apparatus.</small></div>`, lab.title);
  }
  sheet(); all(); solid();
  return { destroy() { ac.abort(); stage?.close(); stage = null; cancelAnimationFrame(raf); clearTimeout(saving); save(KEY, s); el.innerHTML = ''; }, state: () => s, fmt };
}

// The practical bench: puts one practical (an object shaped like those in classroom-labs.js) in any element.
//
//   const b = mountBench(el, lab, { level: 2, values: {...}, onChange(values, results) {} })
//   b.values()  b.set({...})  b.print()  b.destroy()
//
// lab = { id, title, does, inputs, calc(v), out(r), steps(v, r), note, example: [text, values], task: [text, test(v, r)], draw(g, v, r, t) }
//   inputs: [key, label, unit, min, max, step, start]  or  [key, label, [[name, value], ...], start]
//   out:    [[label, number, unit], ...]   a unit in brackets, like '(calm flow)', is treated as a remark
// example, task, steps, note and draw may be left out. Readings stay in localStorage 'theciae-lab-<id>' as input values only;
// results are worked out again from them. Set --bench-top on any parent to the height of a sticky page header.
import { esc, load, save } from './college.js';

const MAX = 40, W = 1200, H = 440;
const pick = i => Array.isArray(i[2]);
const unitOf = u => !u || /^\(/.test(u) ? '' : u;
const withUnit = (t, u) => unitOf(u) ? `${t} (${unitOf(u)})` : t;
const places = s => (String(s).split('.')[1] || '').length;
// two decimals like the working, but small values keep two figures instead of turning into 0
export const fmt = x => {
  if (typeof x !== 'number') return String(x ?? '');
  if (!Number.isFinite(x)) return 'not defined';
  const a = Math.abs(x); return x.toLocaleString('en-IN', a > 0 && a < .1 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 }).replace(/^-/, '−');
};

const CSS = `
.bench{container-type:inline-size;font-size:.95rem;line-height:1.55}
.bench p{margin:0}
.bench .bh{margin:0 0 6px;font:600 clamp(1.45rem,3vw,1.9rem)/1.15 "DM Sans",sans-serif;letter-spacing:-.02em}
.bench .bs{margin:0 0 10px;font:600 1.05rem/1.35 "DM Sans",sans-serif;letter-spacing:0}
.bench-top{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:8px 20px;margin-bottom:12px}
.bench-top>div:first-child{flex:1 1 300px}.bench-top p{color:var(--muted)}
.bench-tools{display:flex;justify-content:flex-end;gap:8px}
.bench-btn{min-height:44px;padding:0 14px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 .88rem "DM Sans",sans-serif;cursor:pointer}
.bench-btn:hover{border-color:var(--green);color:var(--green)}
.bench-btn:disabled{opacity:.55;cursor:default}
.bench-big{display:none}
.bench-board{position:sticky;top:var(--bench-top,64px);z-index:5;background:var(--cream);padding-bottom:10px}
.bench-frame{position:relative;border-radius:var(--r-md);background:#24483b;overflow:hidden;box-shadow:var(--shadow-md)}
.bench-frame canvas{display:block;width:min(100%,118vh);aspect-ratio:1200/440;margin:0 auto}
.bench-ok{position:absolute;right:8px;bottom:8px;padding:4px 10px;border-radius:var(--r-sm);background:var(--lime);color:#17221d;font:700 .82rem "DM Sans",sans-serif}
.bench-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:6px;font-size:13px;line-height:1.25}
.bench-strip span{padding-right:6px;color:var(--muted)}.bench-strip b{display:block;color:var(--ink);font-size:1rem;font-variant-numeric:tabular-nums}
.bench-cols{display:grid;gap:26px;margin-top:12px}
.bench-ctl{margin:0 0 14px;padding:0;border:0;min-width:0}
.bench-ctl,.bench-ctl *{scroll-margin-top:calc(var(--bench-top,64px) + var(--board-h,0px) + 16px)}
.bench-ctl legend,.bench-ctl label{padding:0;font-weight:600}
.bench-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.bench-num{display:flex;align-items:center;gap:8px;color:var(--muted);white-space:nowrap}
.bench-num input{width:92px;height:44px;padding:0 10px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 1rem "DM Sans",sans-serif;font-variant-numeric:tabular-nums}
.bench-ctl input[type=range]{display:block;width:100%;height:44px;margin:0;accent-color:var(--green);touch-action:pan-y;cursor:pointer}
.bench-ends{display:flex;justify-content:space-between;margin-top:-6px;color:var(--muted);font-size:13px}
.bench-seg{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.bench-seg button{flex:1 1 auto;min-height:44px;padding:6px 14px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 .92rem "DM Sans",sans-serif;cursor:pointer}
.bench-seg button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
.bench-msg{min-height:1.55em;color:var(--muted);font-size:.88rem}
.bench-msg.warn{color:#8a3c1d;font-weight:600}
.bench-res{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.bench-res th,.bench-res td{padding:9px 0;border-bottom:1px solid var(--line);text-align:left;font-weight:400}
.bench-res td{text-align:right;font-weight:700}
.bench-box{margin-top:20px;padding:16px 18px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--paper)}
.bench-box .bench-btn{margin-top:12px}
.bench-task.won{background:var(--green-soft);border-color:var(--green)}
.bench-task .st{margin-top:8px;color:var(--muted);font-size:.9rem}.bench-task.won .st{color:var(--green-deep);font-weight:700}
.bench-sec{margin-top:32px;padding-top:24px;border-top:1px solid var(--line)}
.bench-steps{margin:0;padding:0;list-style:none;font-variant-numeric:tabular-nums}
.bench-steps li{padding:7px 0;overflow-wrap:anywhere}
.bench-note{margin-top:10px!important;color:var(--muted);font-size:.9rem;max-width:72ch}
.bench-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.bench-tw{overflow-x:auto;margin-top:6px}
.bench-obs{width:100%;border-collapse:collapse;font-size:.88rem;font-variant-numeric:tabular-nums}
.bench-obs th,.bench-obs td{padding:6px 12px 6px 0;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
.bench-obs th{min-width:64px;vertical-align:bottom;white-space:normal;color:var(--muted);font-size:13px;line-height:1.3}.bench-obs th:first-child{min-width:0}
.bench-obs th:last-child,.bench-obs td:last-child{position:sticky;right:0;min-width:0;padding:2px 0 2px 8px;background:var(--cream)}
.bench-axes{display:flex;flex-wrap:wrap;gap:12px 20px}.bench-axes label{display:grid;gap:4px;font-weight:600;font-size:.9rem;max-width:100%}
.bench-axes select{height:46px;max-width:100%;padding:0 12px;border:1px solid #87968c;border-radius:var(--r-sm);background:var(--paper);color:var(--ink);font:600 .95rem "DM Sans",sans-serif}
.bench-graph{margin-top:14px;max-width:760px}.bench-graph svg{display:block;width:100%;height:auto}
@container (max-width:619px){.bench-big{display:block}
.bench.big .bench-board{position:static}.bench.big .bench-frame{overflow-x:auto}.bench.big .bench-frame canvas{width:820px}}
@container (min-width:620px){.bench-strip{display:none}}
@container (min-width:700px){.bench-cols{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:40px}}
@media(max-height:480px){.bench-board{position:static}}
.bench-record{display:none}
@media print{
html.bench-print,html.bench-print body{background:#fff!important}
html.bench-print body>*:not(.bench-record){display:none!important}
html.bench-print .bench-record{display:block;color:#000;font:11pt/1.45 "DM Sans",Arial,sans-serif}
.bench-record h1{margin:0 0 4mm;font:600 18pt/1.2 "DM Sans",sans-serif}
.bench-record h2{margin:6mm 0 2mm;font:700 11.5pt/1.3 "DM Sans",Arial,sans-serif;letter-spacing:0;break-after:avoid}
.bench-record p{margin:0 0 2mm}
.bench-record .who{display:flex;gap:8mm;margin:0 0 5mm}.bench-record .who span{flex:1;border-bottom:1px solid #000;padding-bottom:1mm}.bench-record .who span:first-child{flex:2}
.bench-record table{width:100%;border-collapse:collapse;font-size:8.5pt;line-height:1.3}
.bench-record th,.bench-record td{border:1px solid #555;padding:1.2mm 1.5mm;text-align:right;vertical-align:bottom}
.bench-record td{white-space:nowrap}.bench-record thead{display:table-header-group}.bench-record tr,.bench-record svg,.bench-record .keep{break-inside:avoid}
.bench-record svg{width:150mm;max-width:100%;height:auto}
.bench-record .blank td{height:8mm}
.bench-record .rule{height:9mm;border-bottom:1px solid #777}
.bench-record small{display:block;margin-top:6mm;font-size:8.5pt;color:#333}
@page{margin:16mm}}`;

// ---- printing: the record is a sheet of its own; everything else on the page is left out ----
let ours = false, docTitle = null;
const unprint = () => { document.documentElement.classList.remove('bench-print'); document.querySelectorAll('.bench-record').forEach(x => x.remove()); };
const untitle = () => { if (docTitle !== null) { document.title = docTitle; docTitle = null; } };
let ready = false;
function setup() {
  if (ready) return; ready = true;
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
  addEventListener('beforeprint', () => { if (!ours) unprint(); ours = false; });   // Ctrl+P later prints the page itself
  addEventListener('afterprint', untitle);
}

// one printed sheet for any practical: the hands-on ones in handson.js use it too
export function printRecord(html, title) {
  setup(); unprint(); const d = document.createElement('section'); d.className = 'bench-record'; d.innerHTML = html;
  document.body.append(d); document.documentElement.classList.add('bench-print'); untitle(); docTitle = document.title; document.title = 'Lab record, ' + title; ours = true; window.print();
}

// a quiet slate texture, painted once per size
function slate(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.scale(w / W, h / H);
  g.fillStyle = '#24483b'; g.fillRect(0, 0, W, H);
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,255,255,.05)'); v.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  return c;
}

// ---- graph ----
function ticks(lo, hi, n) {
  if (lo === hi) { const p = Math.abs(lo) * .1 || 1; lo -= p; hi += p; }
  if (lo > 0 && lo < hi * .6) lo = 0;
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(k => k * p >= raw * .999) * p, a = Math.floor(lo / s + 1e-9), b = Math.ceil(hi / s - 1e-9);
  return Array.from({ length: b - a + 1 }, (_, i) => +((a + i) * s).toPrecision(10));
}
// pts: [{x, y, g (group), tip}], names: Map(group -> label at the end of its line)
function graphSvg(pts, { w, x, y, names, print }) {
  const h = Math.round(Math.max(270, Math.min(380, w * .55))), tx = ticks(Math.min(...pts.map(p => p.x)), Math.max(...pts.map(p => p.x)), w < 480 ? 4 : 7), ty = ticks(Math.min(...pts.map(p => p.y)), Math.max(...pts.map(p => p.y)), 5);
  const end = names.size ? 16 + 7.2 * Math.max(...[...names.values()].map(s => s.length)) : 14, L = 14 + 8 * Math.max(...ty.map(t => fmt(t).length)), R = w - Math.min(end, w * .3), T = 34, B = h - 48;
  const X = v => L + (v - tx[0]) / (tx.at(-1) - tx[0]) * (R - L), Y = v => B - (v - ty[0]) / (ty.at(-1) - ty[0]) * (B - T);
  const ink = print ? '#000' : '#17221d', soft = print ? '#333' : '#5d6f66', rule = print ? '#bbb' : '#dfe3d8', mark = print ? '#000' : '#14614a';
  const t = (s, a, b, o = '') => `<text x="${a.toFixed(1)}" y="${b.toFixed(1)}" ${o}>${esc(s)}</text>`, groups = [...new Set(pts.map(p => p.g))].map(g => pts.filter(p => p.g === g).sort((a, b) => a.x - b.x));
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(`Graph of ${y} against ${x}, ${pts.length} reading${pts.length > 1 ? 's' : ''}. The values are in the observation table.`)}" font-family="DM Sans,Arial,sans-serif" font-size="13" fill="${soft}">
${ty.map(v => `<path d="M${L} ${Y(v).toFixed(1)}H${R}" stroke="${rule}"/>${t(fmt(v), L - 8, Y(v) + 4.5, 'text-anchor="end"')}`).join('')}
${tx.map(v => `<path d="M${X(v).toFixed(1)} ${B}v5" stroke="${soft}"/>${t(fmt(v), X(v), B + 20, 'text-anchor="middle"')}`).join('')}
<path d="M${L} ${T}V${B}H${R}" fill="none" stroke="${soft}"/>
${t(y, 0, 14, `font-weight="600" fill="${ink}"`)}${t(x, (L + R) / 2, h - 6, `font-weight="600" fill="${ink}" text-anchor="middle"`)}
${groups.map(g => (g.length > 1 ? `<path d="M${g.map(p => X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('L')}" fill="none" stroke="${mark}" stroke-width="2" stroke-linejoin="round"/>` : '') + g.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4.5" fill="${mark}" stroke="#fff" stroke-width="1.5"><title>${esc(p.tip)}</title></circle>`).join('') + (names.has(g[0].g) ? t(names.get(g[0].g), X(g.at(-1).x) + 9, Y(g.at(-1).y) + 4.5, `fill="${ink}"`) : '')).join('')}</svg>`;
}

let uid = 0;
export function mountBench(el, lab, options = {}) {
  setup();
  const id = 'bench' + ++uid, KEY = 'theciae-lab-' + lab.id, h = Math.min(5, options.level || 2), ac = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { signal: ac.signal, ...o });
  const q = s => el.querySelector(s), inputs = lab.inputs, numeric = inputs.filter(i => !pick(i));
  const legal = (i, x) => typeof x === 'number' && Number.isFinite(x) && (pick(i) ? i[2].some(o => o[1] === x) : x >= i[3] && x <= i[4]);
  const show = (i, x) => pick(i) ? (i[2].find(o => o[1] === x) || [''])[0] : fmt(x);
  const start = Object.fromEntries(inputs.map(i => [i[0], i[i.length - 1]]));
  let v = { ...start }, r, solved = false, everSolved = false, undo = null, gx = '', gy = 0, rows = [];
  const read = () => { const a = load(KEY, []); rows = (Array.isArray(a) ? a : []).filter(x => x && inputs.every(i => legal(i, x[i[0]]))).slice(0, MAX); };
  const take = o => { for (const i of inputs) if (o && legal(i, o[i[0]])) v[i[0]] = o[i[0]]; };
  take(options.values); r = lab.calc(v); read();

  el.innerHTML = `<div class="bench">
    <div class="bench-top"><div><h${h} class="bh" tabindex="-1">${esc(lab.title)}</h${h}>${lab.does ? `<p>${esc(lab.does)}</p>` : ''}</div></div>
    <div class="bench-live">
      <div class="bench-board">${lab.draw ? `<div class="bench-frame"><canvas role="img"></canvas><span class="bench-ok" hidden aria-hidden="true">Task solved</span></div>` : ''}<div class="bench-strip" aria-hidden="true"></div></div>
      ${lab.draw ? `<div class="bench-tools"><button type="button" class="bench-btn bench-big">Larger drawing</button><button type="button" class="bench-btn bench-pause">Pause drawing</button></div>` : ''}
      <div class="bench-cols">
        <div><h${h + 1} class="bs">Change the settings</h${h + 1}>
          ${inputs.map((i, n) => pick(i)
    ? `<fieldset class="bench-ctl"><legend>${esc(i[1])}</legend><div class="bench-seg">${i[2].map((o, k) => `<button type="button" data-i="${n}" data-o="${k}">${esc(o[0])}</button>`).join('')}</div></fieldset>`
    : `<div class="bench-ctl"><div class="bench-row"><label for="${id}n${n}">${esc(i[1])}</label><span class="bench-num"><input type="number" inputmode="decimal" id="${id}n${n}" data-n="${n}" min="${i[3]}" max="${i[4]}" step="${i[5]}" />${esc(i[2] || '')}</span></div><input type="range" data-r="${n}" min="${i[3]}" max="${i[4]}" step="${i[5]}" aria-label="${esc(i[1])}" /><div class="bench-ends" aria-hidden="true"><span>${fmt(i[3])}</span><span>${fmt(i[4])}</span></div></div>`).join('')}
          <div class="bench-bar"><button type="button" class="button button-primary" data-a="rec">Record reading</button></div><p class="bench-msg" role="status" data-m="ctl"></p>
        </div>
        <div><h${h + 1} class="bs">Results</h${h + 1}><table class="bench-res"><tbody></tbody></table>
          ${lab.example ? `<div class="bench-box"><h${h + 1} class="bs">From the field</h${h + 1}><p>${esc(lab.example[0])}</p><button type="button" class="bench-btn" data-a="eg">Set these values</button></div>` : ''}
          ${lab.task ? `<div class="bench-box bench-task"><h${h + 1} class="bs">Your task</h${h + 1}><p>${esc(lab.task[0])}</p><p class="st" role="status"></p></div>` : ''}
        </div>
      </div>
    </div>
    ${lab.steps ? `<div class="bench-sec"><h${h + 1} class="bs">Working, with your numbers</h${h + 1}><ol class="bench-steps"></ol>${lab.note ? `<p class="bench-note">${esc(lab.note)}</p>` : ''}</div>` : lab.note ? `<p class="bench-note">${esc(lab.note)}</p>` : ''}
    <div class="bench-sec"><h${h + 1} class="bs">Observation table</h${h + 1}><div class="bench-tab"></div><p class="bench-msg" role="status" data-m="obs"></p>
      <div class="bench-bar"><button type="button" class="bench-btn" data-a="clear">Clear all readings</button><button type="button" class="bench-btn" data-a="undo" hidden>Undo</button></div></div>
    <div class="bench-sec"><h${h + 1} class="bs">Graph of your readings</h${h + 1}><div class="bench-gr"></div></div>
    <div class="bench-sec"><h${h + 1} class="bs">Lab record</h${h + 1}><p class="bench-note" style="margin:0 0 12px!important">A lab record with the aim, your readings, the graph and the working, and space for your name, the date and your conclusion. To keep it as a file, choose Save as PDF in the print window.</p><button type="button" class="button button-primary" data-a="print">Print or save as PDF</button></div>
  </div>`;
  const root = q('.bench'), say = (m, t, warn) => { const p = q(`[data-m="${m}"]`); p.textContent = t; p.classList.toggle('warn', !!warn); };

  // ---- drawing: runs only while the board is on screen, the tab is open and motion is welcome ----
  const canvas = q('canvas'), g = canvas && canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  let bg = null, raf = 0, last = 0, time = 3, seen = false, paused = false, broken = false;
  const paint = () => {
    if (!g || !canvas.clientWidth) return;
    const w = Math.round(Math.min(1800, canvas.clientWidth * Math.min(2, devicePixelRatio || 1))), ht = Math.round(w * H / W);
    if (canvas.width !== w || !bg) { canvas.width = w; canvas.height = ht; bg = slate(w, ht); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(w / W, 0, 0, ht / H, 0, 0);
    g.save(); try { lab.draw(g, v, r, time); } catch (e) { if (!broken) console.error(e); broken = true; } g.restore();   // a faulty drawing must not stop the practical
  };
  const moving = () => seen && !paused && !calm.matches && !document.hidden;
  const loop = now => { raf = 0; if (!moving()) return; const gap = now - last; if (gap >= 38) { time += Math.min(gap, 100) / 1000; last = now; paint(); } raf = requestAnimationFrame(loop); };
  const wake = () => { if (moving()) { if (!raf) raf = requestAnimationFrame(loop); } else { cancelAnimationFrame(raf); raf = 0; } };
  const still = () => { if (!raf) paint(); };
  let watch, size;
  if (canvas) {
    const pause = q('.bench-pause'), motion = () => { pause.hidden = calm.matches; wake(); still(); };
    watch = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); still(); }); watch.observe(canvas);
    on(document, 'visibilitychange', wake); on(calm, 'change', motion);
    on(pause, 'click', () => { paused = !paused; pause.textContent = paused ? 'Play drawing' : 'Pause drawing'; wake(); });
    on(q('.bench-big'), 'click', e => { const b = root.classList.toggle('big'); e.currentTarget.textContent = b ? 'Smaller drawing' : 'Larger drawing'; const f = q('.bench-frame'); b ? f.setAttribute('tabindex', '0') : f.removeAttribute('tabindex'); still(); });
    motion(); if (document.fonts) document.fonts.load('600 26px "DM Sans"').then(() => { if (!ac.signal.aborted) still(); }).catch(() => {});
  }
  let gw = 0;
  size = new ResizeObserver(() => { root.style.setProperty('--board-h', q('.bench-board').offsetHeight + 'px'); still(); const w = q('.bench-gr').clientWidth; if (w !== gw) { gw = w; drawGraph(); } });

  // ---- settings and results ----
  const outs = x => lab.out(lab.calc(x), x);
  function update() {
    r = lab.calc(v); const o = lab.out(r, v);
    el.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', String(inputs[b.dataset.i][2][b.dataset.o][1] === v[inputs[b.dataset.i][0]])));
    inputs.forEach((i, n) => { if (pick(i)) return; const a = q(`[data-r="${n}"]`); a.value = v[i[0]]; a.setAttribute('aria-valuetext', `${fmt(v[i[0]])} ${i[2] || ''}`.trim()); q(`[data-n="${n}"]`).value = v[i[0]]; });
    q('.bench-res tbody').innerHTML = o.map(([a, b, u]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(fmt(b))} ${esc(u || '')}</td></tr>`).join('');
    q('.bench-strip').innerHTML = o.slice(0, 3).map(([a, b, u]) => `<span>${esc(a)}<b>${esc(fmt(b))} ${esc(unitOf(u))}</b></span>`).join('');
    if (canvas) canvas.setAttribute('aria-label', `Drawing of ${lab.title}. ` + inputs.map(i => `${i[1]} ${show(i, v[i[0]])} ${pick(i) ? '' : i[2] || ''}`.trim()).join(', '));
    if (lab.steps) q('.bench-steps').innerHTML = lab.steps(v, r).map(s => `<li>${esc(s)}</li>`).join('');
    if (lab.task) {
      solved = !!lab.task[1](v, r); everSolved ||= solved; q('.bench-task').classList.toggle('won', solved); if (canvas) q('.bench-ok').hidden = !solved;
      const s = solved ? 'Solved. This setting works.' : everSolved ? 'You solved this one. The setting on the board now does not meet it.' : 'Not solved yet.', p = q('.bench-task .st'); if (p.textContent !== s) p.textContent = s;
    }
    still(); if (options.onChange) options.onChange({ ...v }, r);
  }
  on(root, 'input', e => { const i = inputs[e.target.dataset.r]; if (!i) return; v[i[0]] = +e.target.value; say('ctl', ''); update(); });
  on(root, 'change', e => {
    const t = e.target, i = inputs[t.dataset.n];
    if (i) {
      const x = parseFloat(t.value), name = `${i[1]}: `;
      if (!Number.isFinite(x)) say('ctl', `${name}type a number from ${fmt(i[3])} to ${fmt(i[4])}.`, true);
      else { // keep to the marks of the slider
        const y = +Math.min(i[4], i[3] + Math.round((Math.min(i[4], Math.max(i[3], x)) - i[3]) / i[5]) * i[5]).toFixed(Math.max(places(i[3]), places(i[5])));
        say('ctl', x < i[3] || x > i[4] ? `${name}the range is ${fmt(i[3])} to ${fmt(i[4])}, so ${fmt(y)} is set.` : y !== x ? `${name}set to ${fmt(y)}, the nearest step of ${fmt(i[5])}.` : ''); v[i[0]] = y;
      }
      update();
    } else if (t.dataset.g === 'x') { gx = t.value; drawGraph(); q('[data-g=x]').focus(); } else if (t.dataset.g === 'y') { gy = +t.value; drawGraph(); q('[data-g=y]').focus(); }
  });

  // ---- readings ----
  const heads = () => { // a result can change its name (Rise, Fall), so the heading lists each name in use
    const all = (rows.length ? rows : [v]).map(outs); return all[0].map((_, k) => { const n = [...new Set(all.map(o => o[k][0]))]; return { names: n, head: withUnit(n.join(' or '), all[0][k][2]) }; });
  };
  const inHead = i => pick(i) ? i[1] : withUnit(i[1], i[2]);
  const table = (hs, del) => `<table class="${del ? 'bench-obs' : ''}"><thead><tr><th scope="col">No.</th>${inputs.map(i => `<th scope="col">${esc(inHead(i))}</th>`).join('')}${hs.map(x => `<th scope="col">${esc(x.head)}</th>`).join('')}${del ? '<th scope="col"><span class="cg-vh">Delete</span></th>' : ''}</tr></thead><tbody>${rows.map((x, n) => `<tr><td>${n + 1}</td>${inputs.map(i => `<td>${esc(show(i, x[i[0]]))}</td>`).join('')}${outs(x).map((o, k) => `<td>${esc((hs[k].names.length > 1 ? o[0] + ' ' : '') + fmt(o[1]))}</td>`).join('')}${del ? `<td><button type="button" class="bench-btn" data-d="${n}" aria-label="Delete reading ${n + 1}">Delete</button></td>` : ''}</tr>`).join('')}</tbody></table>`;
  function drawRows() {
    q('.bench-tab').innerHTML = rows.length ? `<div class="bench-tw" tabindex="0" role="region" aria-label="Observation table, scrolls sideways">${table(heads(), true)}</div>` : '<p class="bench-note" style="margin:0!important">No readings yet. Keep every setting the same except one, and record a reading each time you change it.</p>';
    q('[data-a=clear]').hidden = !rows.length; q('[data-a=undo]').hidden = !undo; drawGraph();
  }
  const keep = m => { const ok = save(KEY, rows); say('obs', ok ? m : m + ' This browser is not keeping your readings, so print the record before you leave.', !ok); drawRows(); return ok; };
  const acts = {
    rec() {
      const same = rows.findIndex(x => inputs.every(i => x[i[0]] === v[i[0]]));
      if (same >= 0) return say('ctl', `This setting is already reading ${same + 1}. Change one value, then record.`);
      if (rows.length >= MAX) return say('ctl', `The table is full at ${MAX} readings. Delete some to record more.`, true);
      rows.push({ ...v }); undo = null; const ok = keep(''); say('ctl', `Reading ${rows.length} recorded.` + (ok ? '' : ' This browser is not keeping it, so print the record before you leave.'), !ok);
    },
    eg() { take(lab.example[1]); say('ctl', ''); update(); },
    clear() { undo = rows; rows = []; keep('All readings cleared.'); q('[data-a=undo]').focus(); },
    undo() { rows = undo; undo = null; keep('Readings are back.'); q('[data-a=clear]').focus(); },
    print,
  };
  on(root, 'click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.o) { const i = inputs[b.dataset.i]; v[i[0]] = i[2][b.dataset.o][1]; say('ctl', ''); update(); }
    else if (b.dataset.d) { const n = +b.dataset.d; undo = rows; rows = rows.filter((_, k) => k !== n); keep(`Reading ${n + 1} deleted.`); (q(`[data-d="${Math.min(n, rows.length - 1)}"]`) || q('[data-a=undo]')).focus(); }
    else if (acts[b.dataset.a]) acts[b.dataset.a]();
  });
  on(window, 'storage', e => { if (e.key === KEY) { undo = null; read(); drawRows(); } });

  // ---- graph data: readings that share every other setting are joined; the rest stay as separate points ----
  const varied = () => inputs.filter(i => new Set(rows.map(x => x[i[0]])).size > 1);
  const xIn = () => numeric.find(i => i[0] === gx) || numeric.map(i => [new Set(rows.map(x => x[i[0]])).size, i]).sort((a, b) => b[0] - a[0])[0]?.[1];
  function plot(w, print) {
    const i = xIn(), hs = heads(); if (!i || !rows.length) return null;
    const rest = inputs.filter(j => j !== i), key = x => rest.map(j => x[j[0]]).join('|'), k = Math.min(gy, hs.length - 1);
    const pts = rows.map((x, n) => { const o = outs(x)[k]; return { x: x[i[0]], y: o[1], g: key(x), row: x, tip: `Reading ${n + 1}: ${fmt(x[i[0]])}, ${fmt(o[1])}` }; }).filter(p => typeof p.y === 'number' && Number.isFinite(p.y)); if (!pts.length) return null;
    const groups = new Set(pts.map(p => p.g)), other = varied().filter(j => j !== i), names = new Map();
    if (other.length === 1 && groups.size <= 4) for (const p of pts) names.set(p.g, show(other[0], p.row[other[0][0]]) + (pick(other[0]) || !other[0][2] ? '' : ' ' + other[0][2]));
    let msg = new Set(pts.map(p => p.x)).size < 2 ? `Record readings at different values of ${i[1].toLowerCase()} to see a line.`
      : groups.size === 1 ? 'Only one setting changed, so the line shows its effect alone.'
      : other.length === 1 ? `${other[0][1]} also changed. Each line joins readings taken at one value of it.`
      : 'More than one other setting changed, so only readings that match in all of them are joined.';
    if (hs[k].names.length > 1) msg += ` ${hs[k].names.join(' and ')} are both drawn as sizes, without a sign.`;
    return { svg: graphSvg(pts, { w, x: inHead(i), y: hs[k].head, names, print }), msg };
  }
  function drawGraph() {
    const box = q('.bench-gr'); if (!rows.length) { box.innerHTML = '<p class="bench-note" style="margin:0!important">Your readings will be drawn here.</p>'; return; }
    const i = xIn(), p = plot(Math.min(760, Math.max(280, box.clientWidth || 600)));
    box.innerHTML = `<div class="bench-axes"><label>Along the bottom<select data-g="x">${numeric.map(j => `<option value="${esc(j[0])}"${j === i ? ' selected' : ''}>${esc(inHead(j))}</option>`).join('')}</select></label><label>Up the side<select data-g="y">${heads().map((x, k) => `<option value="${k}"${k === gy ? ' selected' : ''}>${esc(x.head)}</option>`).join('')}</select></label></div>${p ? `<div class="bench-graph">${p.svg}</div><p class="bench-note">${esc(p.msg)}</p>` : '<p class="bench-note">These readings cannot be drawn.</p>'}`;
  }

  // ---- lab record ----
  function print() {
    unprint(); const x = rows.at(-1) || v, p = plot(640, true), d = document.createElement('section'); d.className = 'bench-record';
    const set = inputs.map(i => `${i[1]}: ${show(i, x[i[0]])}${pick(i) || !i[2] ? '' : i[2] === '%' ? '%' : ' ' + i[2]}`).join('; ');
    d.innerHTML = `<h1>${esc(lab.title)}</h1><div class="who"><span>Name:</span><span>Roll no.:</span><span>Date:</span></div>
      <h2>Aim</h2><p>${esc(lab.does || '')}</p>
      <h2>Observations</h2>${rows.length ? table(heads()) : table(heads()).replace('<tbody></tbody>', `<tbody class="blank">${`<tr>${'<td></td>'.repeat(1 + inputs.length + heads().length)}</tr>`.repeat(6)}</tbody>`)}
      ${p ? `<div class="keep"><h2>Graph</h2>${p.svg}<p>${esc(p.msg)}</p></div>` : ''}
      ${lab.steps ? `<div class="keep"><h2>Working for ${rows.length ? 'reading ' + rows.length : 'one setting'}</h2><p>${esc(set)}</p>${lab.steps(x, lab.calc(x)).map(s => `<p>${esc(s)}</p>`).join('')}</div>` : ''}
      ${lab.note ? `<div class="keep"><h2>Assumptions</h2><p>${esc(lab.note)}</p></div>` : ''}
      <div class="keep"><h2>Conclusion</h2>${'<div class="rule"></div>'.repeat(4)}<small>These readings come from a calculated model on theciae.com, not from measurements on a real machine or field.</small></div>`;
    document.body.append(d); document.documentElement.classList.add('bench-print'); untitle(); docTitle = document.title; document.title = 'Lab record, ' + lab.title; ours = true; window.print();
  }

  update(); drawRows(); gw = q('.bench-gr').clientWidth; size.observe(root); size.observe(q('.bench-board'));
  return {
    values: () => ({ ...v }), set(o) { take(o); update(); }, print, focus: () => q('.bh').focus({ preventScroll: true }),
    destroy() { ac.abort(); cancelAnimationFrame(raf); raf = 0; seen = false; if (watch) watch.disconnect(); size.disconnect(); unprint(); untitle(); el.innerHTML = ''; },
  };
}

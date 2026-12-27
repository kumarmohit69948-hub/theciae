// How the class teacher talks. Everything factual comes from the PDF text; the phrases here only connect it.
export const MATES = [{ n: 'Asha', p: 1.25, r: 1 }, { n: 'Ravi', p: .9, r: 1.02 }, { n: 'Meena', p: 1.35, r: .96 }, { n: 'Arjun', p: 1, r: 1.05 }, { n: 'Imran', p: .85, r: .98 }, { n: 'Priya', p: 1.3, r: 1.04 }, { n: 'Karan', p: .95, r: 1 }];   // same order as SEATS

const STOP = new Set('which what when with from that this following called known have does used more most than into their these those between about type types different introduction principle principles method methods'.split(' '));
export const words = t => [...new Set((String(t).toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !STOP.has(w)).map(w => w.replace(/(ing|es|s)$/, '')))];

const LINES = {
  open: ['Open your notes, everyone. Here is the first page.', 'Right, let us begin. Eyes on the board.', 'Settle down, please. We start here.'],
  next: ['Good. Next page.', 'Let us move on. Look at the board.', 'We go one step further now.', 'Stay with me. New page.'],
  end: ['This is the last part, so stay with me.', 'Last page. We are nearly there.'],
  define: ['First, what it means. Do not write yet, just listen.', 'Let us get the meaning clear before anything else.'],
  how: ['Now, how does it actually work? Look here.', 'Follow the working step by step.'],
  kinds: ['There are several kinds. Notice what separates one from the next.', 'Let us sort these into groups.'],
  good: ['Think like a farmer here. What do you gain, and what do you lose?', 'Weigh both sides as I go.'],
  sum: ['Now the formula. Say each symbol to yourself as we go.', 'Pens out. We need this formula.'],
  exam: ['Pens out. This part is for the exam.', 'Mark this in your notebook. Examiners like it.'],
  eg: ['Let us see it with a real example.', 'Now a case from the field.'],
  key: ['Write this down.', 'This line matters.', 'Listen to this one carefully.'],
  read: ['This part you can read faster than I can. Take a few seconds.', 'Read these lines yourself. I will wait.', 'Run your eyes over this. Then we go on.'],
  think: ['Take your time.', 'Think first, then answer.', 'No hurry. Think about it.'],
  you: ['{n}, this one is for you.', 'Let me ask you this one, {n}.', 'Your turn, {n}.'],
  yes: ['Yes, that is right.', 'Correct. Well done, {n}.', 'Exactly.', 'Right. You were listening.'],
  second: ['Yes. You got there on the second try.', 'That is it. Good that you tried again.'],
  hint: ['Not that one. Look at this line again.', 'Close, but no. Here is a hint.', 'Not quite. Think about this.'],
  cut: ['Not that one. I have removed one more. Try again.'],
  tell: ['Leave it for now. The answer is {a}. We will come back to it.', 'Many students miss this. It is {a}. I will ask you again before you leave.'],
  told: ['The answer is {a}. Revise this one tonight.'],
  mateNo: ['Good that you tried, {m}. Many people mix these up.', 'Thank you, {m}. That was worth asking about.'],
  mateYes: ['And well done, {m}.', '{m} had it as well.'],
};
export function pick(me, k) { const said = me.said = me.said || {}, L = LINES[k]; if (said[k] === undefined) said[k] = Math.floor(Math.random() * L.length); return L[said[k]++ % L.length]; }

// the page as short pieces, each with its place on the page so the board can point to it
export async function pieces(doc, n) {
  const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), out = [], lines = [];
  for (const i of (await p.getTextContent()).items) {
    if (!i.str || !i.str.trim()) continue;
    const [x, y] = v.convertToViewportPoint(i.transform[4], i.transform[5]), h = i.height || Math.abs(i.transform[3]) || 10, w = i.width, L = lines[lines.length - 1];
    if (y < v.height * .055 || y > v.height * .95) continue;   // running header and page number
    if (L && Math.abs(y - L.y) < Math.max(h, L.h) * .6 && x > L.x1 - h * 2) { const g = x - L.x1; L.cells += g > h * 1.2; L.t += (g > h * 1.2 ? ', ' : g > h * .12 ? ' ' : '') + i.str; L.x1 = Math.max(L.x1, x + w); L.h = Math.max(L.h, h); }
    else lines.push({ t: i.str, x0: x, x1: x + w, y, h, cells: 0 });
  }
  // lines closer than the usual paragraph spacing belong together; a wider gap, a bullet or a new size starts a new block
  const gaps = lines.slice(1).map((l, i) => (l.y - lines[i].y) / l.h).filter(g => g > .8 && g < 2.4).sort((a, b) => a - b), base = gaps[Math.floor(gaps.length * .2)] || 1.4, blocks = [];
  lines.forEach((l, i) => { const q = lines[i - 1], g = q ? (l.y - q.y) / l.h : 9; if (!q || g < 0 || g > base * 1.1 || Math.abs(l.h - q.h) > l.h * .12 || l.cells || q.cells || /^\s*([•▪●✦–]|\d{1,2}[.)](\s|$)|\([a-z\d]\))/.test(l.t)) blocks.push([]); blocks[blocks.length - 1].push(l); });
  for (const B of blocks) {
    let t = ''; const at = []; for (const l of B) { if (t && !/-$/.test(t)) t += ' '; at.push(t.length); t += l.t.trim(); }
    // sentences, not splitting at abbreviations, initials or decimals
    const cuts = [0]; for (const m of t.matchAll(/[.!?]["”’)]?\s+(?=[A-Z“(])/g)) { const before = t.slice(0, m.index + 1); if (!/(\b(e\.g|i\.e|etc|vs|Fig|Figs|No|Dr|Er|Mr|St|al|approx|Eq|B\.?C|A\.?D)|\b[A-Z]|^\W*\d{1,2})\.$/.test(before) && m.index + m[0].length - cuts[cuts.length - 1] > 35) cuts.push(m.index + m[0].length); }
    cuts.push(t.length);
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = cuts[k], b = cuts[k + 1], own = B.filter((l, i) => at[i] < b - 1 && (at[i + 1] ?? t.length + 1) > a), c = t.slice(a, b).replace(/[•▪●✦|]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!own.length || !/[a-z]{2}/i.test(c)) continue;
      out.push({ t: c, n, h: B[0].h, l: own.length, table: !!B[0].cells, b: [Math.min(...own.map(l => l.x0)) / v.width, (own[0].y - own[0].h) / v.height, Math.max(...own.map(l => l.x1)) / v.width, (own[own.length - 1].y + own[0].h * .3) / v.height] });
    }
  }
  // headings are short lines in larger type than the body
  const sizes = out.flatMap(q => Array(Math.ceil(q.t.length / 20)).fill(q.h)).sort((a, b) => a - b), body = sizes[sizes.length >> 1] || 10;
  let live = true;
  return out.filter(q => {
    q.head = q.h > body * 1.1 && q.t.length < 140 && !/[.;,]$/.test(q.t);
    if (/^(sources? consulted|references|further reading|bibliography|practice (mcqs?|questions?|problems?)|mcqs?|self.?test|answers?( key)?$)\b/i.test(q.t)) live = false;
    const letters = (q.t.match(/[a-z ]/gi) || []).length / q.t.length, ws = (q.t.match(/[a-z]{3,}/gi) || []).length;
    q.dull = !q.head && (q.h < body * .86 || letters < .72 || ws < 4 || q.table || /^(Q\s?\d+\b|\([a-dA-D]\))/.test(q.t) || /^(course topics?|syllabus topic|theciae|compiled|disclaimer|page \d)|\b[A-Z]{2,4}-?\d(\.\d+)? [LT]\d/i.test(q.t));   // labels, equations, small print: shown, never spoken
    return live && !(q.h < body * .97 && q.b[1] < .1 && !/[.!?]$/.test(q.t));   // small print above the title
  });
}

const KIND = [[/defin|meaning|what (is|are)|introduc|concept/i, 'define'], [/how .*work|working|mechanism|process|procedure|steps|operation/i, 'how'], [/type|kind|classif|categor/i, 'kinds'], [/advantage|disadvantage|merit|limitation|benefit/i, 'good'], [/formula|equation|deriv|calculat|law\b/i, 'sum'], [/exam|remember|key point|net pointer|pointers|revision/i, 'exam'], [/example|case|application|field/i, 'eg']];
const full = t => t.split(' ').length > 6 && /^[^a-z]/.test(t) && (/[.!?:;)]$/.test(t) || TERM.test(t));
const TERM = /^\W*([A-Z][A-Za-z0-9 ()/-]{2,38}?)\s*(?::|—|–)\s+(.{22,})$/, LABEL = /^(note|example|update|uses?|unit|units|formula|where|why|how|what|when|objective|scope|advantages?|disadvantages?|limitations?|source|remember|given|solution|step|table|fig|figure|answer|important|also|tip|result|thus|hence|ans|plan|aim|total|average|range|values?|in |for |by |the |if |as |course|syllabus|worked|correction|limits?$|methods?$|criteria|design|layout|survey|section|materials?|single|less |typical|types?$|purpose|history|path$|drawbacks?|entry|location|check|other |better|best|there |risks?$|laying|testing|outlets?$|inlets?$|sites?$|assumptions|laboratory|dimensions|slow |friction |service |q\d|\d|data|components?$|working|control loc)/i;
export const terms = list => list.filter(p => !p.head).map(p => { const m = p.t.match(TERM); return m && !LABEL.test(m[1]) && m[1].split(' ').length < 5 && !p.dull && !/^\([a-e\d]\)|[A-Z]{3,}\d/.test(m[2]) ? { k: m[1].trim(), v: m[2].trim(), p } : null; }).filter((x, i, a) => x && a.findIndex(y => y && y.k.toLowerCase() === x.k.toLowerCase()) === i);
const clip = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '').replace(/[\s—–:,-]+$/, '') + '…' : t;

// a page becomes: a heading introduced in the teacher's words, a few full sentences, then the rest to read
export function plan(me, list) {
  const parts = []; let cur = { head: null, body: [] };
  for (const p of list) if (p.head) { if (cur.head || cur.body.length) parts.push(cur); cur = { head: p, body: [] }; } else cur.body.push(p);
  parts.push(cur);
  const steps = [];
  for (const { head, body } of parts) {
    if (head) { const k = KIND.find(x => x[0].test(head.t)); steps.push({ say: head.t.replace(/[:.]$/, '') + '.' + (k && body.length ? ' ' + pick(me, k[1]) : ''), own: 1, p: head, head: clip(head.t, 60) }); }
    const good = body.filter(p => !p.dull && full(p.t)), most = parts.length > 3 ? 3 : 5, talk = good.slice(0, most), rest = body.filter(p => !talk.includes(p));
    talk.forEach((p, i) => steps.push({ say: p.t, p, pre: i === 1 && p.t.length < 160 && /\d|:|called|known as|defined/.test(p.t) && Math.random() < .5 ? pick(me, 'key') : '' }));
    const n = rest.length ? rest[0].n : 0, same = rest.filter(p => p.n === n), len = rest.reduce((a, p) => a + p.t.length, 0);
    if (len > 60) steps.push({ say: pick(me, 'read'), own: 1, wait: Math.min(9000, Math.max(2500, len * 17)), all: rest, p: { n, t: '', l: 0, b: [Math.min(...same.map(p => p.b[0])), Math.min(...same.map(p => p.b[1])), Math.max(...same.map(p => p.b[2])), Math.max(...same.map(p => p.b[3]))] } });
  }
  return steps;
}

// symbols as words, for the reading voice only
export const aloud = t => t.replace(/^\s*(\d{1,2}[.)]|\([a-z\d]\))\s+/, '').replace(/≈|~/g, ' about ').replace(/÷/g, ' divided by ').replace(/×/g, ' times ').replace(/=/g, ' equals ').replace(/≤/g, ' at most ').replace(/≥/g, ' at least ').replace(/→/g, ', then ').replace(/±/g, ' plus or minus ').replace(/°C/g, ' degrees Celsius').replace(/°/g, ' degrees').replace(/m³\/s/g, 'cubic metres per second').replace(/m³/g, 'cubic metres').replace(/m²/g, 'square metres').replace(/²/g, ' squared').replace(/³/g, ' cubed').replace(/km\/h/g, 'kilometres per hour').replace(/kW\/ha/g, 'kilowatts per hectare').replace(/(\d) ?– ?(\d)/g, '$1 to $2').replace(/_/g, ' ').replace(/____/g, 'blank').replace(/\s+/g, ' ').trim() || t;

// courses without a question bank: ask which term on the page a line describes
export function makeQ(me, list) {
  const T = terms(list).filter(x => !words(x.k).some(w => words(x.v).includes(w))); if (T.length < 3) return null;
  const free = T.filter(x => !me.made.has(x.k)); if (!free.length) return null;
  const x = free[Math.floor(Math.random() * free.length)], o = [x, ...T.filter(y => y !== x).sort(() => Math.random() - .5).slice(0, 3)]; me.made.add(x.k);
  return { q: `In these notes, which of these is described as: “${clip(x.v.replace(/[.;]$/, ''), 130)}”?`, o: o.map(y => y.k), a: 0, w: [], first: x.k[0] };
}
// the line in the notes that leads to the answer, with the answer taken out
export function hint(me, b) {
  if (b.first) return `It begins with the letter ${b.first}.`;
  const want = words(b.q), ans = String(b.o[b.a]); let best = null, top = 1;
  for (const p of me.heard) { if (p.head || /^Q\s?\d/.test(p.t) || p.t.includes(b.q.slice(0, 28))) continue; const has = new Set(words(p.t)), s = want.filter(w => has.has(w)).length; if (s > top) { top = s; best = p; } }
  if (!best) return null;
  let t = best.t; const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cut = t.replace(new RegExp(esc(ans), 'ig'), '____');
  t = cut !== t ? cut : (ans.match(/[A-Za-z]{4,}|\d[\d.,]*/g) || []).filter(w => !words(b.q).includes(words(w)[0])).reduce((s, w) => s.replace(new RegExp('\\b' + esc(w) + '\\w*', 'ig'), '____'), t);
  return t;
}
// a typed doubt: the best matching line taught so far, or nothing if none is close
export function reply(me, text) {
  const want = words(text); if (!want.length) return null; let best = null, top = 0; const all_ = [...new Set([...me.heard, ...(me.here || [])])];
  const df = w => all_.reduce((a, p) => a + words(p.t).includes(w), 0) || 1, wt = want.map(w => [w, 1 / Math.sqrt(df(w))]), all = wt.reduce((a, x) => a + x[1], 0);
  for (const p of all_) { if (p.t.length < 30 || p.head || /^Q\s?\d/.test(p.t)) continue; const has = new Set(words(p.t)), hit = wt.filter(x => has.has(x[0])), s = hit.reduce((a, x) => a + x[1], 0) / all; if ((hit.length > 1 || want.length < 3 && hit.length) && s > top) { top = s; best = p; } }
  return top >= .4 ? best : null;
}

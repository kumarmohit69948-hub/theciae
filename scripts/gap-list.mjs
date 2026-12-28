// Finds what the site is missing and prints it as a Markdown list. It changes nothing and writes no notes.
// By hand: node scripts/gap-list.mjs [--no-web]   GitHub runs it every Monday (.github/workflows/gap-list.yml).
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, read, json, files, courses, library, depts } from './site-data.mjs';

const web = !process.argv.includes('--no-web');
const n = (c, w, many = w + 's') => `${c} ${c === 1 ? w : many}`;
const page = c => `[${c.code} ${c.title}](https://theciae.com/course/${c.code}.html)`;
const known = new Map(courses.map(c => [c.code, c]));
const shown = library.notes.filter(x => known.has(x.code));
const cell = s => String(s).replace(/\|/g, '\\|');

// ---- notes ----
const count = new Map(), have = new Map();
for (const x of shown) { count.set(x.code, (count.get(x.code) || 0) + 1); if (x.lec != null) (have.get(x.code) || have.set(x.code, new Set()).get(x.code)).add(x.lec); }
const rows = courses.map(c => { const got = c.lectures.filter(l => have.get(c.code)?.has(l.n)); return { c, total: c.lectures.length, got: got.length, files: count.get(c.code) || 0, missing: c.lectures.filter(l => !got.includes(l)) }; });
const begun = rows.filter(r => r.files && r.missing.length).sort((a, b) => a.missing.length - b.missing.length || (a.c.code < b.c.code ? -1 : 1));
const empty = rows.filter(r => !r.files && r.total), noTopics = rows.filter(r => !r.total);
const lost = files.filter(f => /\.pdf$/i.test(f) && !shown.some(x => x.path === f));

// ---- question banks: [question, [options], index of the right one] ----
const bank = (kind, code) => { const f = decodeURIComponent(library[kind][code]).slice(1); try { const b = json(f); if (!Array.isArray(b)) throw new Error('it is not a list'); return { b }; } catch (e) { return { b: [], bad: `${code}: ${f.split('/').at(-1)} cannot be read (${e.message})` }; } };
const FEW = 20, noQuiz = rows.filter(r => r.files && !library.quiz[r.c.code]), noCards = rows.filter(r => r.files && !library.flash[r.c.code]), thin = [], faults = [];
for (const code of Object.keys(library.quiz)) {
  const { b, bad } = bank('quiz', code); if (bad) { faults.push(bad); continue; }
  if (b.length < FEW && known.has(code)) thin.push([known.get(code), b.length]);
  const seen = new Set(), broken = [], twice = [];
  b.forEach((q, i) => {
    if (!Array.isArray(q) || typeof q[0] !== 'string' || !Array.isArray(q[1]) || q[1].length < 2 || q[1][q[2]] == null || new Set(q[1].map(o => String(o).trim())).size < q[1].length) return broken.push(i + 1);
    const k = q[0].trim().toLowerCase(); seen.has(k) ? twice.push(i + 1) : seen.add(k);
  });
  if (broken.length) faults.push(`${code}: question ${broken.join(', ')} has a missing right answer or two identical options`);
  if (twice.length) faults.push(`${code}: question ${twice.join(', ')} repeats an earlier one`);
}
for (const code of Object.keys(library.flash)) { const { bad } = bank('flash', code); if (bad) faults.push(bad); }
thin.sort((a, b) => a[1] - b[1]);

// ---- links ----
const html = [...readdirSync(ROOT).filter(f => f.endsWith('.html')), ...readdirSync(path.join(ROOT, 'course')).filter(f => f.endsWith('.html')).map(f => 'course/' + f)];
const inside = new Map(), outside = new Map(), add = (m, k, f) => m.set(k, (m.get(k) || new Set()).add(f));
const plain = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
for (const f of html) for (const [, raw] of read(f).replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/g, '').matchAll(/<a\b[^>]*?\shref="([^"#][^"]*)"/g)) {
  const u = plain(raw); if (/^(mailto|tel|javascript|data):|\$\{/i.test(u)) continue;
  if (/^https?:/i.test(u) && !/^https:\/\/(www\.)?theciae\.com/i.test(u)) { add(outside, u.split('#')[0], f); continue; }
  const p = decodeURIComponent(new URL(u, 'https://theciae.com/' + f).pathname).slice(1) || 'index.html';
  if (!/^api\//.test(p) && !existsSync(path.join(ROOT, p))) add(inside, p, f);
}
async function dead(u) {   // only a clear "this page is gone" counts: many Indian sites refuse automatic checks
  for (let i = 0; i < 2; i++) try {
    const r = await fetch(u, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)' } }); r.body?.cancel().catch(() => {});
    return r.status === 404 || r.status === 410 ? `page not found (${r.status})` : r.ok ? '' : '?';
  } catch (e) { if (i) return e.cause?.code === 'ENOTFOUND' ? 'the website address could not be found today' : '?'; }
}
const gone = [], unsure = [], queue = web ? [...outside.keys()] : [];
await Promise.all(Array.from({ length: 40 }, async () => { for (let u; (u = queue.pop());) { const d = await dead(u); if (d === '?') unsure.push(u); else if (d) gone.push([u, d]); } }));
gone.sort((a, b) => (a[0] < b[0] ? -1 : 1));
const from = s => [...s].slice(0, 3).join(', ') + (s.size > 3 ? ` and ${s.size - 3} more` : '');

// ---- the list ----
const lectures = rows.reduce((s, r) => s + r.total, 0), done = rows.reduce((s, r) => s + r.got, 0);
const more = (title, items) => items.length ? `<details><summary>${title}</summary>\n\n${items.map(x => '- ' + x).join('\n')}\n\n</details>\n` : '';
const broken = inside.size + gone.length;
const out = [
  `This list writes itself every Monday. It only reports: nothing on the website changes because of it.\n`,
  `**Now:** ${shown.length} notes, covering ${done} of ${lectures} lectures (${Math.round(done / lectures * 100)}%). ${n(rows.filter(r => r.files).length, 'course')} of ${courses.length} have notes.\n`,
  `## Do these first\n`,
  begun.length ? `Courses closest to complete:\n\n| Course | Covered | Next lecture to add |\n|---|---|---|\n${begun.slice(0, 5).map(r => `| ${page(r.c)} | ${r.got} of ${r.total} | ${r.missing[0].n}. ${cell(r.missing[0].t)} |`).join('\n')}\n` : 'Every course that has notes is complete.\n',
  `## Departments\n`,
  `| Department | Courses with notes | Lectures covered |\n|---|---|---|\n${depts.map(d => { const r = rows.filter(x => x.c.dept === d.id); return `| ${d.name} | ${r.filter(x => x.files).length} of ${r.length} | ${r.reduce((s, x) => s + x.got, 0)} of ${r.reduce((s, x) => s + x.total, 0)} |`; }).join('\n')}\n`,
  `## Notes\n`,
  more(`${n(begun.length, 'course')} started but not complete`, begun.map(r => `${page(r.c)}: ${r.got} of ${r.total}. Missing ${r.missing.map(l => l.n).join(', ')}`)),
  more(`${n(empty.length, 'course')} with no notes`, empty.map(r => `${page(r.c)}: ${n(r.total, 'lecture')}`)),
  more(`${n(noTopics.length, 'course')} with only a title, no lecture plan`, noTopics.map(r => page(r.c))),
  more(`${n(lost.length, 'PDF')} not shown on the site, because the folder does not match a course`, lost.map(f => '`' + f + '`')),
  `## Practice questions\n`,
  noQuiz.length + noCards.length + thin.length + faults.length ? '' : 'Nothing to fix.\n',
  more(`${n(noQuiz.length, 'course')} with notes but no questions`, noQuiz.map(r => page(r.c))),
  more(`${n(noCards.length, 'course')} with notes but no flashcards`, noCards.map(r => page(r.c))),
  more(`${n(thin.length, 'course')} with fewer than ${FEW} questions`, thin.map(([c, k]) => `${page(c)}: ${n(k, 'question')}`)),
  more(`${n(faults.length, 'fault')} in the question files`, faults),
  `## Broken links\n`,
  broken ? '' : `None found${web ? '' : ' on this site. Links to other websites were not checked'}.\n`,
  more(`${n(inside.size, 'link')} to a missing page or file on this site`, [...inside].map(([p, s]) => `\`${p}\`, linked from ${from(s)}`)),
  more(`${n(gone.length, 'link')} to another website that did not work`, gone.map(([u, d]) => `${u}: ${d}. On ${from(outside.get(u))}`)),
  more(`${n(unsure.length, 'link')} could not be checked automatically`, unsure.sort().map(u => u)),
].filter(Boolean);
// kept in the text so the next run can say what changed
const now = { notes: shown.length, lectures: done, empty: empty.length, broken, faults: faults.length };
out.push(`<!-- numbers ${JSON.stringify(now)} -->`);
console.log(out.join('\n'));

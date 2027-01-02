// Rebuilds course/*.html, syllabus.html, 404.html and sitemap.xml from courses.json, mtech.json and the files in courses/.
// GitHub runs it after every upload (.github/workflows/rebuild.yml). By hand: node scripts/build-pages.mjs
// It writes only what changed. Edit this file, never the pages it makes.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, read, courses, library } from './site-data.mjs';

const NAMES = { FMPE: 'Farm Machinery & Power Engineering', ASPE: 'Agricultural Structures & Process Engineering', SWCE: 'Soil & Water Conservation Engineering', IDE: 'Irrigation & Drainage Engineering', PFE: 'Processing & Food Engineering', REE: 'Renewable Energy Engineering', CSE: 'Computer Science & Engineering', AS: 'Applied Sciences', CAE: 'Agricultural Engineering', SEC: 'Skill Enhancement', MDC: 'Multidisciplinary Course', AEC: 'Ability Enhancement Course', VAC: 'Value-Added Course', FC: 'Foundation Course' };
const deptName = code => NAMES[code.replace(/[^A-Z].*$/, '')] || 'Agricultural Engineering';
const SHORT = [['Farm Machinery & Power', 'FMPE'], ['Agricultural Structures & Process Engineering', 'ASPE'], ['Soil and Water Conservation Engineering', 'SWCE'], ['Soil & Water Conservation Engineering', 'SWCE'], ['Irrigation & Drainage Engineering', 'IDE'], ['Irrigation and Drainage Engineering', 'IDE'], ['Renewable Energy Engineering', 'REE']];
const shortSection = s => SHORT.reduce((t, [a, b]) => t.replaceAll(a, b), s.split('—').at(-1).trim());
const esc = s => String(s).replace(/[&<>"'\u00a0-\u00ff]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || `&#${c.charCodeAt(0)};`));
const data = v => JSON.stringify(v).replace(/[<>&']/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const link = p => '/' + p.split('/').map(encodeURIComponent).join('/');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const head = read('scripts/frame/header.html'), foot = read('scripts/frame/footer.html'), tags = read('scripts/frame/tags.html'), fonts = read('scripts/frame/fonts.html');   // shared frame, written by apply-menu.py
const up = h => h.replace(/href="(?!https?:|mailto:|#)/g, 'href="../');
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
${fonts}`;
const pic = (name, up = '') => `<section class="cg-head pic"><img class="cg-pic" src="${up}assets/pic-${name}.webp" alt="" ${name === 'field' ? 'width="1600" height="716"' : 'width="1280" height="720"'} />`;

const notes = new Map();   // 'CODE' and 'CODE|lecture' -> notes
for (const n of library.notes) for (const k of [n.code, `${n.code}|${n.lec}`]) notes.set(k, [...(notes.get(k) || []), n]);

// FMPE and ASPE units follow ICAR-NET; the other postgraduate courses are M.Tech. courses
const level = code => /-U\d/.test(code) ? 'ICAR-NET' : 'M.Tech.';

function coursePage(c) {
  const { code, title, lectures } = c, mtech = c.prog === 'mtech', word = mtech ? 'topic' : 'lecture';
  const prog = mtech ? level(code) : 'B.Tech. Agricultural Engineering', section = mtech ? shortSection(c.section) : c.section;
  const has = notes.has(code), whole = notes.get(`${code}|null`) || [], count = (notes.get(code) || []).length, quiz = !!library.quiz[code];
  let desc = `${code} ${title} — ${has ? `syllabus ${word}s, notes and quick revision` : 'syllabus'} for ${prog} students. ${count ? plural(count, 'note file') + ' available. ' : ''}${lectures.length ? 'Topics: ' + lectures.map(l => l.t).join('; ') : ''}`.trim();
  if (desc.length > 300) desc = desc.slice(0, 297) + '...';
  const files = list => `<span class="cp-files">${list.map(n => `<a href="${link(n.path)}" rel="noopener">${esc(n.title)}</a>`).join('')}</span>`;
  const items = lectures.map(l => {
    const f = notes.get(`${code}|${l.n}`) || [];
    return `<li><span class="cp-n">${String(l.n).padStart(2, '0')}</span><span>${esc(l.t)}</span>${f.length ? ' ' + files(f) : ''}</li>`;
  }).join('\n        ');
  const plan = (whole.length ? `<h2>Notes for the whole course</h2>\n      ${files(whole)}\n      ` : '') + (lectures.length ? `<h2>${mtech ? 'Topics' : 'Lectures'}${count ? ' and notes' : ''}</h2>\n      <ol class="cp-topics">\n        ${items}\n      </ol>` : `<p class="cp-note">The ${word} plan for this course is not ready yet.</p>`);
  const share = `https://wa.me/?text=${encodeURIComponent(`${code} ${title}: ${has ? 'free notes and syllabus' : 'syllabus'}\nhttps://theciae.com/course/${code}.html`)}`;
  const ld = `{"@context":"https://schema.org","@type":"LearningResource","name":${data(`${code} ${title}`)},"description":${data(desc)},"isAccessibleForFree":true,"provider":{"@type":"Organization","name":"theciae.com","url":"https://theciae.com"},"about":${data(deptName(code))}}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(code)} ${esc(title)} — Syllabus, Notes &amp; Revision | theciae</title>
<meta name="description" content="${esc(desc)}" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://theciae.com/course/${code}.html" />
<meta property="og:title" content="${esc(code)} ${esc(title)} — theciae" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://theciae.com/course/${code}.html" />
${FONTS}
${up(tags)}
<link rel="stylesheet" href="../styles.css" /><link rel="stylesheet" href="../college.css" />
<script type="application/ld+json">${ld}</script>
</head>
<body class="cp-body campus">
${up(head)}
<main id="main">
  ${pic(c.dept, '../')}
    <p class="cg-crumb"><a href="../index.html">Home</a> › <a href="../syllabus.html">Syllabus</a> › ${esc(code)}</p>
    <h1 class="long">${esc(title)}</h1>
    <p>${esc(code)}. ${esc(prog)}, ${esc(mtech ? deptName(code) : section)}.${has ? '' : ' There are no notes yet for this course. Its syllabus is below.'}</p>
    <div class="cp-actions">
      ${has ? `<a class="button button-primary" href="#notes">Read the notes</a>
      <a class="button button-plain" href="../classroom.html?course=${code}">3D classroom</a>` : `<a class="button button-primary" href="../library.html?view=books&amp;dept=${c.dept}">Find free books</a>`}${quiz ? `
      <a class="button button-plain" href="../reels.html?course=${code}">Revision cards</a>
      <a class="button button-plain" href="../exams.html?course=${code}">Practice paper</a>` : ''}
      <a class="button button-plain" href="${esc(share)}" target="_blank" rel="noopener">Share on WhatsApp</a>
    </div>
  </section>
  <div class="cp" id="notes">
      ${plan}
      <p class="cp-note">You can also <a href="../index.html#course=${code}">mark ${word}s as done</a>, ${has ? `<a href="../library.html?course=${code}">search these notes in the library</a>` : '<a href="../library.html">search the library</a>'} or see the <a href="../departments.html#${c.dept}">department</a>.</p>
  </div>
</main>
${up(foot)}
<script type="module" src="../college.js"></script>
<script src="../contact.js" defer></script>
</body>
</html>`;
}

function syllabusPage() {
  const groups = new Map();
  for (const c of courses) { const k = c.prog === 'mtech' ? level(c.code) + ' ' + shortSection(c.section) : c.section; groups.set(k, [...(groups.get(k) || []), c]); }
  const body = [...groups].map(([k, cs]) => `<section class="cp-group"><h2>${esc(k)}</h2><div class="cp-dir">${cs.map(c => { const n = (notes.get(c.code) || []).length; return `<a href="course/${c.code}.html"><span class="cp-code">${esc(c.code)}</span> <span>${esc(c.title)}</span>${n ? ` <b>${plural(n, 'note')}</b>` : ''}</a>`; }).join('')}</div></section>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Agricultural Engineering Syllabus: B.Tech., M.Tech. and ICAR-NET | theciae</title>
<meta name="description" content="Agricultural engineering syllabus for B.Tech., M.Tech. and ICAR-NET: every course and unit with its topics, and the notes and revision cards that are ready." />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://theciae.com/syllabus.html" />
<meta property="og:title" content="Agricultural Engineering Syllabus: B.Tech., M.Tech. and ICAR-NET" />
<meta property="og:description" content="Every course and unit with its topics, and the notes and revision cards that are ready." />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://theciae.com/syllabus.html" />
${FONTS}
${tags}
<link rel="stylesheet" href="styles.css" /><link rel="stylesheet" href="college.css" />
</head>
<body class="cp-body campus">
${head}
<main id="main">
  ${pic('field')}
    <p class="cg-crumb"><a href="index.html">Home</a> › Syllabus</p>
    <h1>Syllabus</h1>
    <p>Every B.Tech. course of the ICAR Sixth Deans’ Committee, the <span class="nb">ICAR-NET</span> units and the M.Tech. courses. Open one for its topics and notes.</p>
  </section>
  <div class="cp">
  ${body}
  </div>
</main>
${foot}
<script type="module" src="college.js"></script>
<script src="contact.js" defer></script>
</body>
</html>`;
}

// shown for an address that does not exist, at any depth, so every link starts at the top of the site
const notFound = () => `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>This page is not here | theciae</title>
<meta name="robots" content="noindex" />
${FONTS}
${tags.split('\n')[0]}
<link rel="stylesheet" href="styles.css" /><link rel="stylesheet" href="college.css" />
</head>
<body class="cp-body campus">
${head}
<main id="main">
  ${pic('field')}
    <h1>This page is not here</h1>
    <p>The address may be old, or a letter may be wrong. The notes are still here.</p>
    <div class="cp-actions"><a class="button button-primary" href="index.html#resources">Find notes</a> <a class="button button-plain" href="library.html">Search the library</a> <a class="button button-plain" href="index.html">Front page</a></div>
  </section>
</main>
${foot}
<script type="module" src="college.js"></script>
<script src="contact.js" defer></script>
</body>
</html>`.replace(/(href|src)="(?!https?:|mailto:|#|\/)/g, '$1="/');

function sitemap() {
  const url = (page, priority, freq = 'weekly') => `<url><loc>https://theciae.com/${page}</loc><changefreq>${freq}</changefreq><priority>${priority}</priority></url>`;
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [url('', '1.0'), url('syllabus.html', '0.9'), url('map.html', '0.8'), url('legal.html', '0.3', 'monthly'), url('links.html', '0.6', 'monthly'), url('notices.html', '0.8'), url('reels.html', '0.7'),
    ...['classroom', 'departments', 'laboratories', 'robotics', 'library', 'exams', 'timetable', 'farm', 'workshop', 'technology', 'campus3d', ...courses.map(c => 'course/' + c.code)].map(p => url(p + '.html', '0.8'))].join('') + '\n</urlset>\n';
}

// everything is built in memory first, so a fault leaves the old pages as they were
const out = new Map([...courses.map(c => [`course/${c.code}.html`, coursePage(c)]), ['syllabus.html', syllabusPage()], ['404.html', notFound()], ['sitemap.xml', sitemap()]]);
mkdirSync(path.join(ROOT, 'course'), { recursive: true });
let changed = 0;
for (const [f, html] of out) if (!existsSync(path.join(ROOT, f)) || read(f) !== html) { writeFileSync(path.join(ROOT, f), html); changed++; }
for (const f of readdirSync(path.join(ROOT, 'course'))) if (f.endsWith('.html') && !out.has('course/' + f)) { rmSync(path.join(ROOT, 'course', f)); changed++; }
console.log(`${courses.length} courses, ${library.notes.length} notes: ${changed} of ${out.size} pages changed`);

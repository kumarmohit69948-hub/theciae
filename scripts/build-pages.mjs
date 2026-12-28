// Rebuilds course/*.html, syllabus.html and sitemap.xml from courses.json, mtech.json and the files in courses/.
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
const head = read('scripts/frame/header.html'), foot = read('scripts/frame/footer.html');   // shared menu, written by apply-menu.py
const up = h => h.replace(/href="(?!https?:|mailto:|#)/g, 'href="../');
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500;1,9..144,600&display=swap" rel="stylesheet" />`;

const notes = new Map();   // 'CODE' and 'CODE|lecture' -> notes
for (const n of library.notes) for (const k of [n.code, `${n.code}|${n.lec}`]) notes.set(k, [...(notes.get(k) || []), n]);

function coursePage(c) {
  const { code, title, lectures } = c, mtech = c.prog === 'mtech', word = mtech ? 'topic' : 'lecture';
  const prog = mtech ? 'M.Tech / ICAR-NET' : 'B.Tech. Agricultural Engineering', section = mtech ? shortSection(c.section) : c.section;
  const has = notes.has(code), count = lectures.reduce((s, l) => s + (notes.get(`${code}|${l.n}`) || []).length, 0);
  let desc = `${code} ${title} — ${has ? `syllabus ${word}s, notes and quick revision` : 'syllabus'} for ${prog} students. ${count ? plural(count, 'note file') + ' available. ' : ''}${lectures.length ? 'Topics: ' + lectures.map(l => l.t).join('; ') : ''}`.trim();
  if (desc.length > 300) desc = desc.slice(0, 297) + '...';
  const items = lectures.map(l => {
    const f = notes.get(`${code}|${l.n}`) || [];
    return `<li><span class="cp-n">${String(l.n).padStart(2, '0')}</span>${esc(l.t)}${f.length ? ` <span class="cp-files">${f.map(n => `<a href="${link(n.path)}" rel="noopener">${esc(n.path.split('/').at(-1).replace(/\.pdf$/i, ''))}</a>`).join('')}</span>` : ''}</li>`;
  }).join('\n        ');
  const uploaded = count ? `<p class="cp-note"><strong>${plural(count, 'note file')}</strong> uploaded for this course so far - open any ${word} below to read it.</p>\n      ` : '';
  const plan = lectures.length ? `<h2>Syllabus ${word} plan</h2>\n      ${uploaded}<ol class="cp-topics">\n        ${items}\n      </ol>` : `<p class="cp-note">Detailed ${word} plan for this course is being added.</p>`;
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
<link rel="stylesheet" href="../styles.css" /><link rel="stylesheet" href="../college.css" />
<script type="application/ld+json">${ld}</script>
</head>
<body class="cp-body campus">
${up(head)}
<main class="cp">
  <nav class="cp-crumb"><a href="../index.html">Home</a> › <a href="../syllabus.html">Syllabus</a> › <span>${esc(code)}</span></nav>
  <p class="cp-eyebrow">${esc(prog)} · ${esc(section)}</p>
  <h1>${esc(title)}</h1>
  <p class="cp-meta"><span class="cp-code">${esc(code)}</span> ${esc(deptName(code))}</p>
  <div class="cp-actions">
    <a class="button button-primary" href="../index.html#course=${code}">${has ? 'Open notes &amp; files →' : 'See this course in the directory →'}</a>
    <a class="button button-plain" href="../classroom.html?course=${code}">Enter 3D classroom</a>
    <a class="button button-plain" href="../reels.html?course=${code}">▶ Study reels</a>
  </div>
  ${has ? '' : '<p class="cp-note">No notes yet for this course.</p>\n  '}${plan}
  <p class="cp-note">Follows the published ICAR syllabus; theciae is not affiliated with ICAR. Find this course's files on the <a href="../index.html#course=${code}">course directory</a>, search the <a href="../library.html?course=${code}">library</a> or see <a href="../departments.html">departments</a>.</p>
</main>
${up(foot)}
<script type="module" src="../college.js"></script>
</body>
</html>`;
}

function syllabusPage() {
  const groups = new Map();
  for (const c of courses) { const k = c.prog === 'mtech' ? 'M.Tech / ICAR-NET — ' + shortSection(c.section) : c.section; groups.set(k, [...(groups.get(k) || []), c]); }
  const body = [...groups].map(([k, cs]) => `<section class="cp-group"><h2>${esc(k)}</h2><div class="cp-dir">${cs.map(c => `<a href="course/${c.code}.html"><span class="cp-code">${esc(c.code)}</span> ${esc(c.title)}</a>`).join('')}</div></section>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Full Syllabus — B.Tech &amp; M.Tech / NET Agricultural Engineering | theciae</title>
<meta name="description" content="Complete course directory for B.Tech and M.Tech / ICAR-NET Agricultural Engineering — every course and unit with syllabus topics, notes and quick-revision reels." />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://theciae.com/syllabus.html" />
${FONTS}
<link rel="stylesheet" href="styles.css" /><link rel="stylesheet" href="college.css" />
</head>
<body class="cp-body campus">
${head}
<main class="cp">
  <p class="cp-eyebrow">COURSE DIRECTORY</p>
  <h1>Full syllabus — every course &amp; unit</h1>
  <p class="cp-meta">B.Tech. Agricultural Engineering (ICAR 6th Deans') and M.Tech / ICAR-NET. Tap any course for its topic plan, notes and revision reels.</p>
  ${body}
</main>
${foot}
<script type="module" src="college.js"></script>
</body>
</html>`;
}

function sitemap() {
  const url = (page, priority, freq = 'weekly') => `<url><loc>https://theciae.com/${page}</loc><changefreq>${freq}</changefreq><priority>${priority}</priority></url>`;
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [url('', '1.0'), url('syllabus.html', '0.9'), url('links.html', '0.6', 'monthly'), url('notices.html', '0.8'), url('reels.html', '0.7'),
    ...['classroom', 'departments', 'laboratories', 'library', 'exams', 'timetable', 'farm', 'workshop', 'technology', 'campus3d', ...courses.map(c => 'course/' + c.code)].map(p => url(p + '.html', '0.8'))].join('') + '\n</urlset>\n';
}

// everything is built in memory first, so a fault leaves the old pages as they were
const out = new Map([...courses.map(c => [`course/${c.code}.html`, coursePage(c)]), ['syllabus.html', syllabusPage()], ['sitemap.xml', sitemap()]]);
mkdirSync(path.join(ROOT, 'course'), { recursive: true });
let changed = 0;
for (const [f, html] of out) if (!existsSync(path.join(ROOT, f)) || read(f) !== html) { writeFileSync(path.join(ROOT, f), html); changed++; }
for (const f of readdirSync(path.join(ROOT, 'course'))) if (f.endsWith('.html') && !out.has('course/' + f)) { rmSync(path.join(ROOT, 'course', f)); changed++; }
console.log(`${courses.length} courses, ${library.notes.length} notes: ${changed} of ${out.size} pages changed`);

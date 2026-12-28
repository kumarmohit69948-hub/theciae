"""One menu and one footer for every campus page.
Edit NAV, NOTE or FOOT here, then run: python scripts/apply-menu.py
It rewrites the menu and footer of the pages in PAGES and saves the same frame in scripts/frame/ for
gen-seo-pages.ps1, which must be run afterwards to update syllabus.html and course/*.html."""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ['index.html', 'departments.html', 'laboratories.html', 'library.html', 'exams.html', 'timetable.html', 'farm.html', 'workshop.html', 'technology.html', 'links.html', 'notices.html']
NAV=[('departments.html','Departments'),('index.html#resources','Courses'),('classroom.html','Classroom'),('laboratories.html','Labs'),('library.html','Library'),('exams.html','Exams'),('timetable.html','Timetable'),('technology.html','Technology'),('notices.html','Careers')]
NOTE='theciae is a free, independent study website. It is not a college or university recognised by UGC, AICTE or ICAR, and it offers no admissions, degrees or certificates.'
def nav(f): return ''.join(f'<a href="{(h[10:] if f=="index.html" and h.startswith("index.html#") else h)}"{" aria-current=\"page\"" if h==f else ""}>{n}</a>' for h,n in NAV)
col=lambda t,l:f'<nav class="footer-col" aria-label="{t}"><h4>{t}</h4>'+''.join(f'<a href="{h}">{n}</a>' for h,n in l)+'</nav>'
FOOT=f'''<footer class="site-footer">
      <p class="footer-note">{NOTE}</p>
      <div class="footer-grid footer-campus">
        {col('Study',[('departments.html','Departments'),('index.html#resources','Course directory'),('syllabus.html','Course index (A–Z)'),('classroom.html','3D classroom'),('library.html','Library'),('timetable.html','Timetable')])}
        {col('Practise',[('laboratories.html','Laboratories'),('farm.html','Instructional farm'),('workshop.html','Workshop'),('technology.html','Technology centre'),('exams.html','Exam cell'),('reels.html','Study reels'),('index.html#tools','Calculators')])}
        {col('Careers and links',[('notices.html','Openings directory'),('links.html','Global resource links'),('app.html','Study app'),('index.html#about','About theciae'),('mailto:theciaenotes@gmail.com?subject=Notes%20for%20theciae','Contribute notes')])}
        <div class="footer-col"><h4>Syllabus</h4><p class="footer-fine">Courses follow the published ICAR 6th Deans’ Committee syllabus for the B.Tech. (Agricultural Engineering), as taught at recognised universities. M.Tech units follow the ICAR-NET syllabus. theciae is not affiliated with ICAR.</p></div>
      </div>
      <div class="footer-bottom"><span>© <span id="year"></span> The Concept in Agricultural Engineering</span></div>
    </footer>'''
HEAD = lambda f: f'''<header class="site-header">
      <a class="brand" href="index.html" aria-label="theciae home"><span class="brand-mark">✦</span> the<span>ciae</span>.com</a>
      <nav id="siteNav" aria-label="Main">{nav(f)}</nav>
      <button class="nav-toggle" id="navToggle" aria-label="Menu" aria-expanded="false" aria-controls="siteNav">☰</button>
      <a class="header-search" href="library.html" aria-label="Search the library"><span aria-hidden="true">⌕</span><b>Search</b></a>
    </header>'''
for f in PAGES:
    p = ROOT / f
    if not p.exists(): print('missing', f); continue
    t = p.read_bytes().decode('utf8'); nl = '\r\n' if '\r\n' in t else '\n'; t = t.replace('\r\n', '\n')
    t = re.sub(r'<header class="cp-header">.*?</header>', lambda m: HEAD(f), t, flags=re.S)
    t = re.sub(r'(<nav id="siteNav"[^>]*>).*?</nav>', lambda m: m[1] + nav(f) + '</nav>', t, flags=re.S)
    t = re.sub(r'<!--FOOTER-->|<footer class="site-footer">.*?</footer>|<footer class="cp-footer">.*?</footer>', lambda m: FOOT, t, flags=re.S)
    p.write_bytes(t.replace('\n', nl).encode('utf8')); print('ok', f)
(ROOT / 'scripts/frame').mkdir(exist_ok=True)
(ROOT / 'scripts/frame/header.html').write_text(HEAD(''), encoding='utf8')
(ROOT / 'scripts/frame/footer.html').write_text(FOOT, encoding='utf8')

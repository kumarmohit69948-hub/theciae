"""One menu, one footer and one set of share tags for every campus page.
Edit NAV, NOTE or FOOT here, then run: python scripts/apply-menu.py
It rewrites the menu, footer and share tags of the pages in PAGES, and saves the same frame in scripts/frame/ for
build-pages.mjs, which must be run afterwards to update syllabus.html and course/*.html."""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ['index.html', 'map.html', 'departments.html', 'laboratories.html', 'robotics.html', 'library.html', 'exams.html', 'timetable.html', 'farm.html', 'workshop.html', 'technology.html', 'links.html', 'notices.html', 'legal.html']
TAGS_ONLY = ['classroom.html', 'campus3d.html', 'reels.html', 'app.html']  # full-screen pages with their own menu
NAV=[('index.html#resources','Notes'),('laboratories.html','Labs'),('exams.html','Practice papers'),('map.html','Campus'),('notices.html','Jobs')]
NOTE='theciae is a free, independent study website, not a college or university. It is not recognised by or connected with UGC, AICTE, ICAR, ASRB or NTA, and gives no degree or other qualification.'
def nav(f): return ''.join(f'<a href="{(h[10:] if f=="index.html" and h.startswith("index.html#") else h)}"{" aria-current=\"page\"" if h==f else ""}>{n}</a>' for h,n in NAV)
col=lambda t,l:f'<nav class="footer-col" aria-label="{t}"><h4>{t}</h4>'+''.join(f'<a href="{h}">{n}</a>' for h,n in l)+'</nav>'
FOOT=f'''<footer class="site-footer">
      <div class="footer-grid footer-campus">
        {col('Study',[('index.html#resources','Notes'),('syllabus.html','Syllabus'),('departments.html','Departments'),('library.html','Library'),('classroom.html','3D classroom'),('timetable.html','Timetable')])}
        {col('Practise',[('laboratories.html','Laboratories'),('robotics.html','Robotics laboratory'),('exams.html','Practice papers'),('index.html#quizzes','Quick quizzes'),('reels.html','Revision cards'),('index.html#tools','Calculators'),('farm.html','Farm practicals'),('workshop.html','Workshop practicals'),('technology.html','Farm technology')])}
        {col('More',[('map.html','Campus map'),('campus3d.html','Walk the campus in 3D'),('notices.html','Jobs and fellowships'),('links.html','Useful links'),('index.html#about','About theciae'),('mailto:theciaenotes@gmail.com?subject=Notes%20for%20theciae','Send us your notes')])}
        <div class="footer-col"><h4>Which syllabus</h4><p class="footer-fine">B.Tech. courses follow the ICAR Sixth Deans’ Committee syllabus. FMPE and ASPE units follow ICAR-NET. SWCE, IDE and REE units are M.Tech. courses.</p></div>
      </div>
      <p class="footer-note">{NOTE}</p>
      <div class="footer-bottom"><span>© <span id="year"></span> The Concept in Agricultural Engineering</span><span><a href="legal.html#privacy">Privacy</a> · <a href="legal.html#terms">Terms</a> · <a href="legal.html#copyright">Copyright</a> · <a href="legal.html#contact">Contact</a></span></div>
    </footer>'''
HEAD = lambda f: f'''<header class="site-header">
      <a class="brand" href="index.html" aria-label="theciae.com home"><span class="brand-mark"></span> the<span>ciae</span>.com</a>
      <nav id="siteNav" aria-label="Main">{nav(f)}</nav>
      <button class="nav-toggle" id="navToggle" aria-label="Menu" aria-expanded="false" aria-controls="siteNav">☰</button>
      <a class="header-search" href="library.html" aria-label="Search the library"><span aria-hidden="true">⌕</span><b>Search</b></a>
    </header>'''
# the tab icon and what WhatsApp and others show with a shared link; title, text and address come from the page itself
ICON = '<link rel="icon" href="assets/icon.svg" type="image/svg+xml" />'
SHARE = '<meta property="og:image" content="https://theciae.com/assets/share.jpg" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="A red tractor beside a field of young wheat. Text: free agricultural engineering notes, theciae.com" /><meta name="twitter:card" content="summary_large_image" />'
# the web font must not hold up the first screen
FONT = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap'
FONTS = f'<link href="{FONT}" rel="stylesheet" media="print" onload="this.media=\'all\'" /><noscript><link href="{FONT}" rel="stylesheet" /></noscript>'
def tags(t):
    one = lambda p: (re.search(p, t, re.S) or [None, ''])[1].strip()
    title, text, url = one(r'<title>(.*?)</title>'), one(r'<meta name="description" content="(.*?)"'), one(r'<link rel="canonical" href="(.*?)"')
    t = re.sub(r'\n?[ \t]*(?:<link rel="icon"[^>]*>|(?:<meta (?:property="og:|name="twitter:)[^>]*>)+)', '', t)
    t = re.sub(r'(?:<link href="https://fonts\.googleapis\.com/css2[^>]*>(?:<noscript>.*?</noscript>)?)', lambda m: FONTS, t, count=1)
    block = f'''    {ICON}
    <meta property="og:title" content="{title}" /><meta property="og:description" content="{text}" /><meta property="og:type" content="website" /><meta property="og:url" content="{url}" />
    {SHARE}
  </head>'''
    return re.sub(r'\s*</head>', lambda m: '\n' + block, t, count=1)
for f in PAGES + TAGS_ONLY:
    p = ROOT / f
    if not p.exists(): print('missing', f); continue
    t = p.read_bytes().decode('utf8'); nl = '\r\n' if '\r\n' in t else '\n'; was = t = t.replace('\r\n', '\n')
    if f in PAGES:
        t = re.sub(r'(<nav id="siteNav"[^>]*>).*?</nav>', lambda m: m[1] + nav(f) + '</nav>', t, flags=re.S)
        t = re.sub(r'<footer class="site-footer">.*?</footer>', lambda m: FOOT, t, flags=re.S)
        if 'src="contact.js"' not in t: t = t.replace('</body>', '  <script src="contact.js" defer></script>\n  </body>', 1)
    t = tags(t)
    p.write_bytes(t.replace('\n', nl).encode('utf8')); print('changed' if t != was else 'same   ', f)
(ROOT / 'scripts/frame').mkdir(exist_ok=True)
for name, text in [('header', HEAD('')), ('footer', FOOT), ('tags', ICON + '\n' + SHARE), ('fonts', FONTS)]: (ROOT / f'scripts/frame/{name}.html').write_text(text, encoding='utf8', newline='\n')

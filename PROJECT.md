# theciae.com — Project Overview

A living reference for how this site is built and run. _Snapshot: 2027-01-01._

## What this is
**theciae.com** ("The Concept in Agricultural Engineering") — a free study-resource website for
**B.Tech and M.Tech / ICAR-NET Agricultural Engineering** students in India. Goal: become the go-to
notes / syllabus / notifications hub, grow Google traffic, and eventually monetize (AdSense) once traffic builds.

## Tech & infrastructure
- **Code:** static HTML/CSS/JS, **no framework**.
- **Repo:** public (the site reads its own files from it, so it must stay public). Owner-only write
  (branch protection on `main`, 2FA, no other collaborators). **No secrets are ever committed.**
- **Host:** Vercel — **auto-deploys on every merge to `main`** (~1 min). No test CI (only the Vercel deploy check).
- **Domain:** theciae.com (Namecheap, auto-renew). Connected to Vercel. Verified in Google Search Console
  (sitemap submitted). Use the apex `theciae.com`.
- **Serverless API (Vercel):** `api/upload.js` (notes), `api/delete.js`, `api/notice.js` (notice board).
  All gated by env vars **`ADMIN_PASSWORD`** + **`GITHUB_TOKEN`** — set in Vercel only, never in the repo.
  Public, read-only: `api/files.js` (list of note files + newest uploads, cached 10 min on Vercel's CDN; uses
  `GITHUB_TOKEN` when set) and `api/news.js` (homepage headlines, cached hourly).
- **Where notes are read from:** this site's own copy of `courses/` (Vercel serves them as `application/pdf`,
  inline). Fallbacks for a file uploaded in the last minute: jsDelivr, then raw GitHub.
  ⚠️ Some Indian networks (e.g. Jio/Airtel) block `raw.githubusercontent.com` — never make it the first choice.
  The browser-side GitHub API allows only 60 calls/hour per IP, so pages read `/api/files` first.
- **Contributions:** students email `theciaenotes@gmail.com` (the owner is the sole curator).

## The campus (how the site is framed)
The site is presented as an online study campus, not a college. It is **not** a recognised institution: every page
footer and the homepage say so. Never write admission, enrol, certificate, faculty or accredited, and never use
`CollegeOrUniversity` structured data. (The AICTE prior-approval notice, Advt. 09(01)/2021, is the reason for the care.)

| Facility of a real college | Here | State |
|---|---|---|
| Front page | `index.html`, `story*.js`, `film.js`, `flora.js`, `farm-machines.js`, `story.css` | Built. A 3D scroll story, then the course directory |
| Campus | `map.html`, `campus-*.js` | Built. The campus map; old `index.html#at=…` and `#map` links are sent on to it |
| Departments (6) | `departments.html` | Built. Processing & Food and Renewable Energy still have **no notes or question banks** |
| Classrooms | `classroom.html` | Built |
| Laboratories | `laboratories.html`, `handson.js`, `handson-labs.js`, `handson-3d.js`, `bench.js`, `classroom-labs.js` | Built, 4 hands-on practicals and 9 to explore with sliders. Pump test and sieve analysis would be the next hands-on ones |
| Robotics laboratory | `robotics.html`, `robotics.js`, `robot-labs.js`, `robot-3d.js` | Built, 3 robots to set up: a tomato-picking arm, a row-following weeder, a spot sprayer |
| Library | `library.html`, `books.js`, `books.json` | Built: notes, free books, saved |
| Practice papers | `exams.html` | Built. Options are always shuffled: the right answer is B in 64% of the banks |
| Timetable | `timetable.html` | Built (suggested study plan from the syllabus) |
| Instructional farm | `farm.html`, `farm-labs.js` | Built |
| Workshop | `workshop.html`, `workshop-labs.js` | Built |
| Technology centre | `technology.html`, `tech-labs.js` | Built. Status labels are dated; recheck twice a year |
| Jobs and fellowships | `notices.html` | Links to official recruitment pages |
| Drawing hall and CAD, seminar hall, student projects, machinery testing (procedures only), farmer advice | none | Not built yet |
| Hostel, sports, canteen, health centre | none | Cannot exist online; do not show them |

- `college.js` / `college.css`: shared departments, course and notes loading, timetable logic and page styles.
- **Campus map:** `campus-data.js` holds the buildings, streets and walking routes (a new building is one object in `PLACES`),
  `campus-draw.js` lays a picture of the 3D campus under them, `campus-map.js` runs the map, search, floors, rooms and directions. The address says where the visitor
  is: `map.html#at=swce&floor=2&room=SWCE4.5`. The course directory stays on `index.html`, below the story, so old links and search results still work.
- **3D campus:** `campus3d.html`, opened by "Enter in 3D" on the map. It is an extra way in; the flat map on `map.html` reaches
  every place without 3D. Built from the same `campus-data.js` (1 map unit = 0.25 m). `campus3d.js` is the start sheet and fetches the rest
  only on the button. `campus3d-kit.js` holds the shapes and the one shared material (each surface is a number in `K`), `campus3d-world.js`
  the buildings, crops and props, `campus3d-plants.js` the leaf cards for trees and crops, `real3d.js` the smooth shapes and real materials
  (metal, paint, rubber, glass), `campus3d-machines.js` the vehicles and the nine farm machines in the machinery yard, `campus3d-move.js` walking, driving, bumping and route finding, `campus3d-game.js` light, camera,
  small map, doors and controls. A new building needs its line in `PLACES` and one in `LOOK`. Three.js 0.185.1 (MIT) is vendored in
  `vendor/three/`. All shapes are made by code: no downloaded models, and nothing from any commercial game. No weapons or crime.
  Vehicles and machines are look-alike types with no brand names, logos or badges: keep it that way.
  Keep it under about 145 draw calls and 500,000 triangles (250,000 on the phone setting); `campus3d.html?test` puts `c3` on the page for checking.
- **Hands-on practicals:** `handson.js` is the bench and the checking; the top of the file explains how to write a new one.
  Each is one object in `handson-labs.js` plus one line in `HANDS` in `college.js`, and opens at `laboratories.html#do=ID`.
  The true values stay hidden. Readings are checked against the instrument, calculations against the student's own readings.
  `handson-3d.js` draws the four benches in 3D under see-through touch areas with the same `data-do`, `data-drag` and `data-drop` names.
  Each practical's `scene()` drawing must stay: it shows first, and stays for devices without 3D, data saver, or "Show a simple drawing".
- **Robotics laboratory:** three more practicals on the same bench, on a page of their own: `robotics.html#do=arm`, `#do=rowbot`, `#do=spot`. In `HANDS` they carry
  `page: 'robotics.html'` and a second department (`also`); always make their links with `handHref(h)`, and a department's list with `handsIn(id)`.
  `robot-labs.js` holds the work and the physics, `robot-3d.js` the three benches, `lab-draw.js` the small drawing helpers, `lab-lectures.js` the list of lectures a practical supports.
  The numbers of the robots are made up for teaching and each practical says so; the formulas and methods have their sources under the procedure. No real robot, maker or logo is shown.
- **Book stacks:** `books.json` lists free books and lecture courses on their publishers' sites. Link only: never copy a book, a cover
  or a figure here, and add a title only after opening its page and reading its licence. Many are non-commercial (NC), so ads must not
  sit on copied text. Recheck the links twice a year and change the `checked` date. There are no due dates and no "copies left".
- `scripts/apply-menu.py` holds the one menu and footer. Run it, then `node scripts/build-pages.mjs`, after changing either.
  The builder lists every file it finds in `courses/`, also notes that are not uploaded yet. Do not commit built pages that link to such a note.
- Elective files sit one folder deeper (`Semester 8/Electives/CODE - Title/`); every path reader must allow for it.

## Key files
- `index.html` — homepage: the 3D scroll story, then the course directory (with "Start where you are" and "New on theciae"),
  quick quizzes, calculators and the footer.
- `view.html` — full-screen PDF reader for phones and tablets (PDF.js 4.10.38 legacy build, vendored in
  `vendor/pdfjs/`, Apache-2.0). Laptops open PDFs in the browser's own viewer in a popup instead.
  Links look like `view.html?f=courses/…/file.pdf`; Back returns to `index.html#course=CODE`.
- `syllabus.html` — full course directory (generated).
- `course/*.html` — per-course SEO pages (generated; ~175).
- `links.html` — curated global + India resource directory (societies, universities, journals, exams).
- `notices.html` — **Openings Directory**: links to the official recruitment pages of ICAR institutes, ASRB/NTA,
  IIT Kharagpur, agricultural universities and fellowship schemes (no daily posting needed). An optional
  **Featured notices** section (from `notices.json`, with deadline status) appears only when something is posted.
- `app.html` — PWA-style study app (streaks, quizzes, revision cards, calculators). **noindex** (kept out of search).
- `reels.html`, `reels.js`: revision cards (questions, flashcards, formulas, topics), one to a screen. Saved and seen cards stay in the browser.
- `legal.html`: privacy, terms, copyright, contact. `404.html`: shown for a wrong address (generated).
- `classroom.html` — 3D classroom (`?course=CODE&l=N`). `classroom.js` (courses, board, class flow), `classroom-3d.js`
  (WebGL2 room, no library), `classroom-labs.js` (practicals), `classroom-guests.js` (scientists as guest teachers), `classroom.css`. New uploads and new "CODE - Title" course
  folders appear by themselves. A class runs: register, recall, notes page by page with questions from the course's
  `quiz.json`, a matching practical, exit quiz. To add a practical, add one object to `LABS` in `classroom-labs.js`.
  `classroom-teach.js` holds the teacher's phrases, turns PDF text into spoken steps, writes hints and matches typed doubts to lines in the notes. It never adds facts of its own.
  Attendance, notebook and progress stay in the student's browser (localStorage).
- **Data:** `courses.json` (B.Tech), `mtech.json` (5 M.Tech disciplines: FMPE, ASPE, SWCE, IDE, REE),
  `notices.json`, per-course `quiz.json` / `flashcards.json`.
- **Page builder:** `node scripts/build-pages.mjs` rebuilds course pages + `syllabus.html` + `404.html` + `sitemap.xml`. It reads courses and
  notes through `scripts/site-data.mjs`, which runs the site's own `college.js`. Never edit the built pages by hand.

## Front page story (1 January 2027)
- Six scenes follow one drop of water: drop, field, canal gate, machine, V-notch lab, campus. The words are ordinary HTML in `index.html`.
  `story.js` loads `story3d.js` only after the page is ready and only if the story is on screen. Data saver asks first; no WebGL keeps the still.
- `film.js` is the light, sky, haze and lens; `flora.js` the plants; `story-land.js` the field, canal and plot; `farm-machines.js` the tractor and
  implements; `story-drop.js`, `story-lab.js` and `story-campus.js` the other three scenes. The bench in the lab is the real one from `handson-3d.js`.
  All of it is made by code: no downloaded models, no photographs, no brands and no people.
- It draws only when something moves. On a slow device it lowers its sharpness by itself, and raises it again when there is time (`judge` in `story3d.js`). Keep a scene under about 450,000 triangles on a computer.
- **Look:** one typeface (DM Sans), forest ink, cool paper, one marigold accent, small corners, no lifting cards. Tokens: `styles.css`.
- **Menu:** Notes, Labs, Practice papers, Campus, Jobs. Everything else is in the footer (`scripts/apply-menu.py`).

### Retaking the pictures
Every `assets/pic-*.webp`, `story-*.webp`, `campus-*.webp` and `share.jpg` is our own render. If a scene or a building changes, make them again:
1. Run `python -m http.server 8637` in the repo, and `python scripts/pictures/receive.py FOLDER` in a second window.
2. For the map: open `localhost:8637/campus3d.html?test`, then in the console `C = await import('./scripts/pictures/campus.js'); await C.enter(); await C.aerial('campus', { k: 2, hour: 15 })`. `await C.walk()` takes `pic-walk` (map page, start page of the walk): 1440 px wide, quality 58.
3. For the other pages: open `localhost:8637/index.html?test`, wait for the scene, then `P = await import('./scripts/pictures/shots.js'); await P.take('fmpe')`. `shots.js` holds the camera and light of every picture.
4. For the robots: open `localhost:8637/404.html`, then `P = await import('./scripts/pictures/robots.js'); await P.take('robotics')`, and `row`, `arm`, `spot` the same way (800 px wide, quality 78).
5. Turn them into WebP, 1280 px wide (1600 for `campus`, `evening`, `field`, `wide`): `ffmpeg -i in.png -vf scale=1280:-2 -quality 76 pic-fmpe.webp`.

## What runs by itself (GitHub Actions, no AI)
- **Rebuild pages** (`rebuild.yml`): when notes or the syllabus change on `main`, it runs the page builder and commits the result.
  The PC task `theciae-notes-sync` only pushes notes; it no longer builds pages.
- **Weekly gap list** (`gap-list.yml`): on Mondays at 8:00 IST, `scripts/gap-list.mjs` finds missing notes, thin or faulty question
  files and broken links, and `post-gap-list.mjs` keeps one GitHub issue up to date. The repository is public, so the list is too.
- Either can be started by hand from the repository's Actions tab. GitHub pauses scheduled jobs in a public repository after 60 days
  without activity; the Actions tab has a button to turn them back on.

## Owner workflows (no coding needed)
- **Upload notes:** `theciae.com/#upload` → fill form → admin password. Files commit to `courses/`, live in ~1 min.
  (≤ ~3 MB each; PDF/DOCX/PPTX/XLSX/JPG/PNG/ZIP/JSON.)
- **Feature a notice (optional, occasional):** `theciae.com/notices.html#post` → fill form (title, institution, dates,
  official link) → admin password → saves to `notices.json`, live in ~1 min; shows on the Jobs page. Delete via the Delete button in admin mode. With no notices, the notice-board section
  stays hidden.
- **Openings directory upkeep:** recheck the recruitment links every month or two; ICAR institute sites move often.
- These `#upload` / `#post` entry points are password-protected server-side, so they are safe to leave discoverable.

## Content rules (legal + SEO + AdSense)
- Upload **only original/owned or openly-licensed** material — never pirated textbook PDFs.
- Notice board: **link to official sources**, don't re-host their PDFs. Keep the "verify on official site" disclaimer.

## Dev workflow
- Branch off `main` → edit → preview locally (`python -m http.server 8637` in the repo) → commit → push →
  open PR → merge in GitHub (Vercel auto-deploys).

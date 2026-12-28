// The site's courses and notes, read from this folder instead of the web.
// It runs the website's own college.js, so a script and a page can never disagree about which note belongs to which course.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = f => readFileSync(path.join(ROOT, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
export const json = f => JSON.parse(read(f));
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);   // the same on Windows and Linux, so pages never change back and forth

const files = readdirSync(path.join(ROOT, 'courses'), { recursive: true, withFileTypes: true })
  .filter(e => e.isFile() && !/^(\.gitkeep|README\.md)$/.test(e.name))
  .map(e => path.relative(ROOT, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort(order);
if (!files.some(f => /\.pdf$/i.test(f))) throw new Error('No notes were found in courses/. Stopping, so good pages are not replaced.');

async function siteCode() {
  const g = globalThis, old = [g.document, g.fetch];
  g.document = { querySelector: () => null, querySelectorAll: () => [], body: { classList: { contains: () => false } } };
  g.matchMedia = () => ({ matches: false });
  g.fetch = async u => ({ ok: true, json: async () => (u === '/api/files' ? { files, dirs: [] } : json(u)) });
  try {
    const m = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(read('college.js')));
    return { depts: m.DEPTS, courses: await m.loadCourses(), library: await m.loadLibrary() };
  } finally { [g.document, g.fetch] = old; delete g.matchMedia; }
}
export const { depts, courses, library } = await siteCode();
export { files };
if (courses.length < 100 || !library.notes.length) throw new Error(`Only ${courses.length} courses and ${library.notes.length} notes were found. Stopping, so good pages are not replaced.`);

// Puts the gap list on GitHub as one issue that is kept up to date, with a short comment on what changed.
// Used only by .github/workflows/gap-list.yml: node scripts/post-gap-list.mjs gap-list.md
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const TITLE = 'Weekly gap list: what the website is missing';
const LABELS = { notes: 'Notes', lectures: 'Lectures covered', empty: 'Courses with no notes', broken: 'Broken links', faults: 'Faults in question files' };
export const numbers = body => { try { return JSON.parse(body.match(/<!-- numbers (\{[^>]*\}) -->/)[1]); } catch (e) { return null; } };
export function changes(old, now) {
  if (!old) return 'The list has been updated.';
  const lines = Object.entries(LABELS).filter(([k]) => Number.isFinite(old[k]) && Number.isFinite(now[k]) && old[k] !== now[k]).map(([k, t]) => `- ${t}: ${old[k]} → ${now[k]}`);
  return lines.length ? `Since the last list:\n\n${lines.join('\n')}` : 'Checked again: the totals have not changed since the last list.';
}
if (process.argv[2]) {
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' }), file = process.argv[2], body = readFileSync(file, 'utf8');
  if (!numbers(body)) throw new Error('The gap list looks incomplete, so it was not posted.');
  // the repository is public, so only an issue this job opened itself is ever changed
  const mine = JSON.parse(gh('issue', 'list', '--state', 'open', '--author', 'app/github-actions', '--limit', '50', '--json', 'number,title,body')).find(i => i.title === TITLE);
  if (!mine) console.log(gh('issue', 'create', '--title', TITLE, '--body-file', file));
  else {
    const note = changes(numbers(mine.body), numbers(body));
    gh('issue', 'edit', String(mine.number), '--body-file', file);
    writeFileSync('gap-note.md', note); console.log(gh('issue', 'comment', String(mine.number), '--body-file', 'gap-note.md'));
  }
}

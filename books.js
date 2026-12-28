// The library's book stacks: free books that stay on their publishers' own sites. "Borrow" only remembers the title in this browser.
import { esc, DEPTS, dept } from './college.js';

let got; export const loadBooks = () => got ||= fetch('books.json').then(r => { if (!r.ok) throw new Error('books'); return r.json(); }).catch(e => { got = null; throw e; });
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const findBooks = (books, words) => words.length ? books.filter(b => { const t = plain([b.title, b.spine, b.by, b.about, b.src].join(' ')).match(/[a-z]+|\d+/g) || []; return words.every(w => t.some(x => x.startsWith(w))); }) : [];

// the open book: what it is, who wrote it, how it may be used, and the way to it
export const bookCard = (b, mine, head = 'h3') => `<article class="bk-card" id="bk-${b.id}" tabindex="-1"><div class="bk-cover" style="--c:${tint(b)}" aria-hidden="true"><b>${esc(b.spine)}</b><span>${esc(b.src)}</span></div><div><${head}>${esc(b.title)}</${head}>
  <p class="bk-by">${esc(b.by)}${b.year ? ', ' + esc(b.year) : ''}. ${esc(b.form)}.</p><p>${esc(b.about)}</p><p class="bk-lic">Licence: ${esc(b.licence)}</p>
  <div class="lb-acts"><a class="button button-primary" href="${esc(b.url)}" target="_blank" rel="noopener">${b.form === 'Lecture course' ? 'Watch' : 'Read'} at ${esc(b.src)}<span class="cg-vh">, opens in a new tab</span></a><button type="button" class="button button-plain" data-borrow="${b.id}" aria-pressed="${mine}">${mine ? 'Return to the shelf' : 'Borrow to my desk'}</button></div></div></article>`;

const COLOURS = ['#1e6b4e', '#9a4a2c', '#2c5f86', '#7a5a1c', '#5b4a7c', '#23625f', '#8a3547', '#46602a'];
const tint = b => COLOURS[[...b.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % COLOURS.length];
const spine = (b, open, mine) => `<li><button type="button" class="bk-spine" style="--c:${tint(b)};--h:${176 + b.title.length % 5 * 8}px" data-book="${b.id}" aria-expanded="${open === b.id}" ${open === b.id ? `aria-controls="bk-${b.id}"` : ''} aria-label="${esc(b.title)}, ${esc(b.by)}${mine.has(b.id) ? ', on your desk' : ''}"><span>${esc(b.spine)}</span>${mine.has(b.id) ? '<i></i>' : ''}</button></li>`;
export function stacks(data, only, open, mine) {
  return DEPTS.filter(d => !only || d.id === only).map(d => {
    const list = data.books.filter(b => b.dept === d.id), on = list.find(b => b.id === open); if (!list.length) return '';
    return `<section class="bk-case" id="case-${d.id}"><h2>${esc(dept(d.id).name)}</h2><p class="cg-note">${list.length} titles. Tap one to take it down.</p><ul class="bk-shelf">${list.map(b => spine(b, open, mine)).join('')}</ul>${on ? bookCard(on, mine.has(on.id)) : ''}</section>`;
  }).join('') + `<p class="cg-note">These books stay on their publishers’ own sites, and theciae is not connected with them. Links were checked on ${esc(data.checked)}. Each publisher sets its own terms, so read them before you copy or share.</p>`;
}

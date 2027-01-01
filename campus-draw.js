// The campus from above, as one SVG: a picture taken from the 3D campus, the street names, a live clock on the tower and a touch area for every building.
// Sizes are campus units (1200 x 1180), 25 cm each. The picture is slanted: one metre up moves 5.4 units up the page, so front walls and roofs both show.
// Retake both pictures if a building moves in campus-data.js: PROJECT.md says how.
import { WORLD, STREETS, PLACES } from './campus-data.js';
const pic = (file, x, y, w, h) => `<image href="assets/${file}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
export function campusSvg() {
  const land = [-3000, 1800, -600].map(x => pic('campus-land', x, -210, 2400, 1600)).join(''); // farmland goes on to both sides on wide screens
  const names = STREETS.filter(s => s.name !== 'Farm Lane').map(s => s.y != null ? `<text x="${s.name === 'North Avenue' ? 760 : 410}" y="${s.y + 5}">${s.name}</text>` : `<text transform="translate(${s.x + 5} ${s.name === 'Main Road' ? 705 : 700}) rotate(-90)">${s.name}</text>`).join('');
  const touch = PLACES.map(p => `<rect class="cm-b" data-at="${p.id}" x="${p.x}" y="${p.y - p.h - p.d}" width="${p.w}" height="${p.h + p.d + 6}"/>`).join('');
  return `<svg class="cm-svg" xmlns="http://www.w3.org/2000/svg" width="${WORLD.w}" height="${WORLD.h}" viewBox="0 0 ${WORLD.w} ${WORLD.h}" focusable="false"><rect x="-3000" y="-2000" width="7200" height="5200" fill="#8f9a68"/>${land}${pic('campus-aerial', -20, -20, 1240, 1210)}<g class="cm-names">${names}</g><circle cx="600" cy="505" r="10.5" fill="#fbf8ec"/><g id="towerHands"></g><g id="route"></g>${touch}</svg>`;
}

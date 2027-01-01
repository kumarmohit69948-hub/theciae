// The campus: every building, the streets between them, and what is inside. campus-map.js draws it.
// To add a building: one object in PLACES (x = left, y = front wall, w wide, d deep, h high; `on` = the street its door opens to)
// and, if it needs its own look, one painter in campus-draw.js.
export const WORLD = { w: 1200, h: 1180 };
export const STREETS = [   // y for streets that run east-west, x for roads that run north-south
  { name: 'North Avenue', y: 300, from: 40, to: 1160 },
  { name: 'Library Street', y: 570, from: 40, to: 1160 },
  { name: 'Workshop Street', y: 840, from: 40, to: 1160 },
  { name: 'Farm Lane', y: 1060, from: 500, to: 800 },
  { name: 'West Road', x: 285, from: 300, to: 840 },
  { name: 'Main Road', x: 600, from: 300, to: 1150 },
  { name: 'East Road', x: 915, from: 300, to: 840 },
];
const D = { w: 205, d: 78, h: 66, cat: 'dept' };
export const PLACES = [
  { id: 'fmpe', name: 'Farm Machinery and Power', short: 'Farm Machinery', x: 40, y: 262, ...D, on: 'North Avenue', href: 'departments.html#fmpe', about: 'Tillage, sowing, spraying and harvesting machines, and the engines and tractors that drive them.', words: 'fmpe tractor department' },
  { id: 'swce', name: 'Soil and Water Conservation', short: 'Soil & Water', x: 325, y: 262, ...D, on: 'North Avenue', href: 'departments.html#swce', about: 'Surveying, hydrology, erosion, bunds and terraces, gully control and watershed planning.', words: 'swce survey department' },
  { id: 'ide', name: 'Irrigation and Drainage', short: 'Irrigation', x: 670, y: 262, ...D, on: 'North Avenue', href: 'departments.html#ide', about: 'Fluid flow, canals, wells and pumps, sprinkler and drip systems, and field drains.', words: 'ide water pump department' },
  { id: 'pfe', name: 'Processing and Food Engineering', short: 'Processing & Food', x: 955, y: 262, ...D, on: 'North Avenue', href: 'departments.html#pfe', about: 'Drying, storage, milling, cooling and packaging: the crop after harvest.', words: 'pfe aspe food grain department' },
  { id: 'ree', name: 'Renewable Energy', short: 'Renewable Energy', x: 40, y: 532, ...D, on: 'Library Street', href: 'departments.html#ree', about: 'Solar, wind, biogas and biomass, and how to size them for a real load.', words: 'ree solar wind biogas department' },
  { id: 'library', name: 'Library', short: 'Library', cat: 'study', x: 335, y: 532, w: 185, d: 92, h: 58, on: 'Library Street', href: 'library.html', enter: 'Enter the library', about: 'Free books from FAO, USDA and open textbook publishers, and every PDF note on this site. Save what you like and it waits for you here.', words: 'books read notes stacks' },
  { id: 'classroom', name: 'Lecture halls', short: 'Lecture halls', cat: 'study', x: 680, y: 532, w: 185, d: 84, h: 56, on: 'Library Street', href: 'classroom.html', enter: 'Open the 3D classroom', about: 'Every 3D classroom that has notes ready today, from all six departments.', words: '3d classroom class lecture teacher' },
  { id: 'bss', name: 'Basic and Supporting Sciences', short: 'Basic Sciences', x: 955, y: 532, ...D, on: 'Library Street', href: 'departments.html#bss', about: 'Mathematics, physics, chemistry, statistics, computing and the general courses.', words: 'bss maths physics chemistry department' },
  { id: 'workshop', name: 'Workshop', short: 'Workshop', cat: 'labs', x: 45, y: 802, w: 195, d: 84, h: 48, on: 'Workshop Street', href: 'workshop.html', enter: 'Enter the workshop', about: 'Lathe, drilling, welding, bending and casting, with a safety check before each machine.', words: 'lathe drill weld machine' },
  { id: 'laboratories', name: 'Laboratories', short: 'Laboratories', cat: 'labs', x: 325, y: 802, w: 205, d: 84, h: 60, on: 'Workshop Street', href: 'laboratories.html', enter: 'Enter the laboratories', about: 'Handle the apparatus, read the instruments and work out the result yourself, or explore a practical with sliders.', words: 'lab practical experiment' },
  { id: 'exams', name: 'Exam hall', short: 'Exam hall', cat: 'office', x: 680, y: 802, w: 170, d: 80, h: 54, on: 'Workshop Street', href: 'exams.html', enter: 'Take a practice paper', about: 'Timed practice papers from the question banks, with marks and a review of every answer.', words: 'test practice paper quiz marks cell examination' },
  { id: 'technology', name: 'Technology centre', short: 'Technology', cat: 'labs', x: 965, y: 802, w: 185, d: 84, h: 58, on: 'Workshop Street', href: 'technology.html', enter: 'Enter the centre', about: 'Drones, soil sensors, solar pumps, guided steering and AI graders, and which of them farms really use.', words: 'drone sensor ai gps solar' },
  { id: 'timetable', name: 'Clock tower', short: 'Clock tower', cat: 'office', x: 580, y: 584, w: 40, d: 26, h: 92, on: 'Library Street', href: 'timetable.html', enter: 'See my timetable', about: 'Your suggested week, worked out from the syllabus of your semester.', words: 'timetable time week schedule' },
  { id: 'farm', name: 'Instructional farm', short: 'Farm', cat: 'labs', x: 60, y: 1140, w: 430, d: 230, h: 0, on: 'Farm Lane', door: 505, side: 'west', href: 'farm.html', enter: 'Walk onto the farm', about: 'Calibrate a seed drill, find the draft of an implement, measure wheel slip and test how fast water soaks in.', words: 'field crop tractor seed' },
  { id: 'notices', name: 'Jobs and fellowships', short: 'Jobs', cat: 'office', x: 690, y: 1024, w: 150, d: 66, h: 46, on: 'Farm Lane', href: 'notices.html', enter: 'See the official pages', about: 'Links to the official recruitment and exam pages of ICAR institutes, ASRB, NTA and universities.', words: 'job careers recruitment openings notices placement' },
  { id: 'gate', name: 'Main gate', short: 'Main gate', cat: 'office', x: 540, y: 1158, w: 120, d: 8, h: 50, on: 'Main Road', href: 'map.html', about: 'You are at the entrance. The road ahead leads past the clock tower to the departments.', words: 'entrance entry' },
];
export const place = id => PLACES.find(p => p.id === id);
export const CATS = [['dept', 'Departments'], ['study', 'Study'], ['labs', 'Labs and field'], ['office', 'Offices']];

// ---- walking: the network comes from the streets, so a new building joins it by itself ----
export const doorOf = p => { const s = STREETS.find(x => x.name === p.on); return s.y != null ? [p.door ?? p.x + p.w / 2, s.y] : [s.x, Math.min(p.y, s.to)]; };
function network() {
  const pts = new Map(), links = {}, key = (x, y) => x + ',' + y, add = (x, y) => { pts.set(key(x, y), [x, y]); return key(x, y); };
  for (const s of STREETS) {
    const across = s.y != null, at = new Set([s.from, s.to]);
    for (const o of STREETS) if ((o.y != null) !== across && (across ? o.x >= s.from && o.x <= s.to && s.y >= o.from && s.y <= o.to : o.y >= s.from && o.y <= s.to && s.x >= o.from && s.x <= o.to)) at.add(across ? o.x : o.y);
    for (const p of PLACES) if (p.on === s.name) { const d = doorOf(p); at.add(across ? d[0] : d[1]); }
    const line = [...at].sort((a, b) => a - b).map(v => across ? add(v, s.y) : add(s.x, v));
    for (let i = 1; i < line.length; i++) { (links[line[i - 1]] ||= []).push([line[i], s.name]); (links[line[i]] ||= []).push([line[i - 1], s.name]); }
  }
  return { pts, links };
}
let net;
// shortest walk between two buildings: { points: [[x,y]...], steps: ['Go north on Main Road', ...] }
export function walk(from, to) {
  net ||= network(); const a = doorOf(from).join(), b = doorOf(to).join(), dist = { [a]: 0 }, prev = {}, open = new Set([a]);
  while (open.size) {
    const n = [...open].reduce((m, k) => dist[k] < dist[m] ? k : m); open.delete(n); if (n === b) break;
    for (const [m, road] of net.links[n]) { const [p, q] = [net.pts.get(n), net.pts.get(m)], d = dist[n] + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + .01; if (d < (dist[m] ?? Infinity)) { dist[m] = d; prev[m] = [n, road]; open.add(m); } }
  }
  const legs = []; for (let k = b; prev[k]; k = prev[k][0]) legs.unshift({ a: net.pts.get(prev[k][0]), b: net.pts.get(k), road: prev[k][1] });
  const way = l => Math.abs(l.b[0] - l.a[0]) > Math.abs(l.b[1] - l.a[1]) ? (l.b[0] > l.a[0] ? 'east' : 'west') : l.b[1] > l.a[1] ? 'south' : 'north', turn = ['north', 'east', 'south', 'west'], steps = [];
  let last = null;
  for (const l of legs) { const w = way(l); if (last && last.w === w && last.road === l.road) continue; const r = last ? (turn.indexOf(w) - turn.indexOf(last.w) + 4) % 4 : 0; steps.push(last ? `${r === 1 ? 'Turn right' : r === 3 ? 'Turn left' : 'Keep going'} onto ${l.road}` : `Go ${w} on ${l.road}`); last = { w, road: l.road }; }
  if (last) { const r = to.id === 'timetable' || to.id === 'gate' ? -1 : (turn.indexOf(to.side || 'north') - turn.indexOf(last.w) + 4) % 4; steps.push(`${to.name} is ${r === 1 ? 'on your right' : r === 3 ? 'on your left' : 'straight ahead'}`); }
  const end = p => p.h ? [doorOf(p)[0], p.y] : doorOf(p);
  return { points: [end(from), ...(legs.length ? [legs[0].a, ...legs.map(l => l.b)] : [doorOf(from)]), end(to)], steps };
}

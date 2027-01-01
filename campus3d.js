// The start sheet of the 3D campus. The heavy part (campus3d-game.js and Three.js) is fetched only when somebody asks to go in.
import { $, load, save } from './college.js';
const KEY = 'theciae-campus3d', SETS = {
  shirt: [['#2D7A58', 'Green shirt'], ['#C7452E', 'Red shirt'], ['#2F66A0', 'Blue shirt'], ['#E0B23C', 'Yellow shirt'], ['#EDE8DC', 'White shirt'], ['#7A4E8C', 'Purple shirt']],
  skin: [['#8A5A3C', 'Brown skin'], ['#5E3B28', 'Dark brown skin'], ['#B47B52', 'Light brown skin'], ['#DDAE85', 'Fair skin']],
  hair: [['short', 'Short hair'], ['long', 'Long hair'], ['turban', 'Turban'], ['scarf', 'Headscarf']],
};
const me = { shirt: '#2D7A58', skin: '#8A5A3C', hair: 'short', ...load(KEY, {}).me };
for (const box of document.querySelectorAll('[data-set]')) {
  const k = box.dataset.set; if (!SETS[k].some(o => o[0] === me[k])) me[k] = SETS[k][0][0];
  box.innerHTML = SETS[k].map(([v, name]) => k === 'hair' ? `<button type="button" class="word" role="radio" data-v="${v}">${name}</button>` : `<button type="button" role="radio" data-v="${v}" aria-label="${name}" style="--c:${v}"></button>`).join('');
  const show = () => { for (const b of box.children) { const on = b.dataset.v === me[k]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } }, pick = b => { me[k] = b.dataset.v; save(KEY, { ...load(KEY, {}), me }); show(); };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b); });
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.children], b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; pick(b); b.focus(); });
  show();
}
const say = t => { $('#load').textContent = t; }, noGL = () => { say('This device or browser cannot show 3D. The flat map has every place on campus.'); $('#go').hidden = true; };
try { const c = document.createElement('canvas').getContext('webgl2'); if (!c) noGL(); else c.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { noGL(); }
let busy = false;
async function enter() {
  if (busy) return; busy = true; $('#go').disabled = true; say('Downloading the campus…');
  try { const { play } = await import('./campus3d-game.js'); await play(me, say); try { sessionStorage.setItem(KEY, '1'); } catch (e) {} $('#start').hidden = true; $('#hud').hidden = false; $('#view').tabIndex = 0; $('#view').focus(); }
  catch (e) { console.error(e); say('The 3D campus did not load. Check your connection and try again, or use the flat map.'); $('#go').disabled = false; busy = false; }
}
$('#go').addEventListener('click', enter);
// coming Back from a lecture or the library: straight to the same door, not to this sheet
let inside = false; try { inside = !!sessionStorage.getItem(KEY); } catch (e) {} if (inside && !$('#go').hidden) enter();

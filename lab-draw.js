// Small drawing helpers for the practicals: shapes as SVG text. Used by handson-labs.js and robot-labs.js.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), N = (v, d = 1) => Number(v).toFixed(d);
export const R = (x, y, w, h, c, o = '') => `<rect x="${N(x)}" y="${N(y)}" width="${N(Math.max(0, w))}" height="${N(Math.max(0, h))}" fill="${c}" ${o}/>`;
export const P = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`, L = (d, c, w = 3, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${o}/>`;
export const C = (x, y, r, c, o = '') => `<circle cx="${N(x)}" cy="${N(y)}" r="${r}" fill="${c}" ${o}/>`, T = (t, x, y, s = 20, c = '#12271e', a = 'middle') => `<text x="${N(x)}" y="${N(y)}" font-size="${s}" fill="${c}" text-anchor="${a}">${t}</text>`;
export const WATER = '#6fb4cc', STEEL = '#9aa7a5', INK = '#12271e', RED = '#cf5236', GREEN = '#1e6b4e';

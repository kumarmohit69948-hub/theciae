"""Draws the campus map on index.html (between the MAP markers). Run: python scripts/gen-campus-map.py
Each building is one line in BUILDINGS: a = left/right, b = back/front, w x d footprint, h height."""
import math, pathlib, random, sys
K, W, H, OX, OY = 27, 1500, 780, 735, -14
C = math.cos(math.pi / 6)
P = lambda u, v, z=0: (round(OX + (u - v) * C * K, 1), round(OY + (u + v) * .5 * K - z * K, 1))
out, layers = [], []
def poly(pts, fill, extra=''): return f'<path d="M{"L".join(f"{x} {y}" for x, y in pts)}Z" fill="{fill}"{extra}/>'
def shade(c, k): return '#' + ''.join(f'{max(0, min(255, int(int(c[i:i+2], 16) * k))):02x}' for i in (1, 3, 5))
def ground(a, b, w, d, fill, extra=''):
    u, v = (a + b) / 2, (b - a) / 2
    return poly([P(u - w/2, v - d/2), P(u + w/2, v - d/2), P(u + w/2, v + d/2), P(u - w/2, v + d/2)], fill, extra)
def box(u0, v0, w, d, h, wall, roof, z=0):
    u1, v1 = u0 + w, v0 + d
    return (poly([P(u0, v1, z), P(u1, v1, z), P(u1, v1, z + h), P(u0, v1, z + h)], wall)
          + poly([P(u1, v0, z), P(u1, v1, z), P(u1, v1, z + h), P(u1, v0, z + h)], shade(wall, .82))
          + poly([P(u0, v0, z + h), P(u1, v0, z + h), P(u1, v1, z + h), P(u0, v1, z + h)], roof))
def windows(u0, v0, w, d, h, floors, glass='#37616b', z=0):
    s, fh = '', h / floors
    for f in range(floors):
        lo, hi = z + f * fh + fh * .3, z + f * fh + fh * .78
        n = max(1, int(w / .9))
        for i in range(n):
            a0, a1 = u0 + w * (i + .22) / n, u0 + w * (i + .78) / n
            s += poly([P(a0, v0 + d, lo), P(a1, v0 + d, lo), P(a1, v0 + d, hi), P(a0, v0 + d, hi)], glass)
        n = max(1, int(d / .9))
        for i in range(n):
            a0, a1 = v0 + d * (i + .22) / n, v0 + d * (i + .78) / n
            s += poly([P(u0 + w, a0, lo), P(u0 + w, a1, lo), P(u0 + w, a1, hi), P(u0 + w, a0, hi)], shade(glass, .8))
    return s
def gable(u0, v0, w, d, z, rise, roof, wall):   # ridge runs along u
    m, o = v0 + d / 2, .25; u1 = u0 + w
    return (poly([P(u1, v0, z), P(u1, v0 + d, z), P(u1, m, z + rise)], shade(wall, .82))
          + poly([P(u0 - o, v0 - o, z), P(u1 + o, v0 - o, z), P(u1 + o, m, z + rise), P(u0 - o, m, z + rise)], shade(roof, .8))
          + poly([P(u0 - o, v0 + d + o, z - .1), P(u1 + o, v0 + d + o, z - .1), P(u1 + o, m, z + rise), P(u0 - o, m, z + rise)], roof))
def tree(a, b, s=1.0):
    x, y = P((a + b) / 2, (b - a) / 2); r = 11 * s
    return f'<path d="M{x} {y}v{-r*1.4:.1f}" stroke="#6b4a2f" stroke-width="{3*s:.1f}"/><circle cx="{x}" cy="{y-r*2:.1f}" r="{r:.1f}" fill="#3f7a4d"/><circle cx="{x-r*.3:.1f}" cy="{y-r*2.35:.1f}" r="{r*.55:.1f}" fill="#5b9560"/>'
CREAM, BRICK, STONE, RED, GREEN, SLATE, STEEL = '#f4ead2', '#c9805a', '#e6dcc6', '#b9573b', '#2d7a58', '#5b7076', '#cfd8d6'
def main_block(u, v):
    s = box(u, v, 9, 3.6, 3, CREAM, '#d9cba9') + windows(u, v, 9, 3.6, 3, 3) + gable(u, v, 9, 3.6, 3, 1.3, RED, CREAM)
    s += box(u + 3.2, v + 3.4, 2.6, 1.2, 3.3, '#fbf5e4', '#efe4c8') + gable(u + 3.2, v + 3.4, 2.6, 1.2, 3.3, .6, RED, '#fbf5e4')
    for i in range(4): s += poly([P(u + 3.35 + i*.72, v + 4.6, 0), P(u + 3.55 + i*.72, v + 4.6, 0), P(u + 3.55 + i*.72, v + 4.6, 2.9), P(u + 3.35 + i*.72, v + 4.6, 2.9)], '#d8c79d')
    return s
def library(u, v):
    s = box(u, v, 5, 5, 2.4, BRICK, '#e7d8b8') + windows(u, v, 5, 5, 2.4, 2, '#f0dca0')
    x, y = P(u + 2.5, v + 2.5, 2.4); r = 46
    return s + f'<path d="M{x-r} {y}a{r} {r*.5} 0 0 0 {2*r} 0v-16h{-2*r}z" fill="#d9c79f"/><path d="M{x-r} {y-16}a{r} {r} 0 0 1 {2*r} 0a{r} {r*.5} 0 0 1 {-2*r} 0z" fill="{GREEN}"/><path d="M{x-r*.55} {y-16+8}a{r*.55} {r*1.05} 0 0 1 {r*.4} {-r*.98}" stroke="#5aa17d" stroke-width="4" fill="none"/>'
def classroom(u, v):
    s = box(u, v, 5.4, 3.8, 2, STONE, '#e9e0cc') + windows(u, v, 5.4, 3.8, 2, 1) + box(u + .5, v + .4, 3.2, 2.6, 1.6, '#f7efdc', GREEN, 2) + windows(u + .5, v + .4, 3.2, 2.6, 1.6, 1, z=2)
    return s
def labs(u, v):
    s = box(u, v, 6.4, 3.4, 2.5, '#eef0ea', '#c5d0cb') + windows(u, v, 6.4, 3.4, 2.5, 2, '#2f7f93')
    for i in range(3): s += box(u + .7 + i * 1.8, v + .8, .7, .7, .5, STEEL, '#eef3f1', 2.5)
    x, y = P(u + 5.7, v + .9, 2.5)
    return s + f'<path d="M{x-13} {y}v-34h26v34a13 6 0 0 1-26 0z" fill="#8fb4bd"/><ellipse cx="{x}" cy="{y-34}" rx="13" ry="6" fill="#c3dade"/>'
def exam(u, v):
    return box(u, v, 4.6, 3.6, 2.2, CREAM, '#e2d5b5') + windows(u, v, 4.6, 3.6, 2.2, 2) + gable(u, v, 4.6, 3.6, 2.2, 1.1, SLATE, CREAM)
def tower(u, v):
    s = box(u, v, 1.7, 1.7, 5.6, BRICK, '#e7d8b8') + box(u - .15, v - .15, 2, 2, .3, CREAM, CREAM, 5.6)
    x, y = P(u + .85, v + 1.7, 4.6); s += f'<g transform="translate({x} {y}) skewY(30)"><circle r="16" fill="#fffdf2" stroke="#7c4a33" stroke-width="2.5"/><path d="M0 0V-11M0 0L7 4" stroke="#22352c" stroke-width="2.5" stroke-linecap="round"/></g>'
    x, y = P(u + 1.7, v + .85, 4.6); s += f'<g transform="translate({x} {y}) skewY(-30)"><circle r="16" fill="#efe9d6" stroke="#7c4a33" stroke-width="2.5"/><path d="M0 0V-11M0 0L7 4" stroke="#22352c" stroke-width="2.5" stroke-linecap="round"/></g>'
    a, b, c, d, t = P(u - .15, v + 1.85, 5.9), P(u + 1.85, v + 1.85, 5.9), P(u + 1.85, v - .15, 5.9), P(u - .15, v - .15, 5.9), P(u + .85, v + .85, 8)
    return s + poly([a, b, t], RED) + poly([b, c, t], shade(RED, .8))
def workshop(u, v):
    s = box(u, v, 6, 4, 1.9, '#d6b98a', '#b9b9ae') + windows(u, v, 6, 4, 1.9, 1, '#54646a')
    for i in range(3):
        a = u + i * 2
        s += poly([P(a + 2, v, 1.9), P(a + 2, v + 4, 1.9), P(a + 2, v + 4, 3), P(a + 2, v, 3)], '#7fa6b0') + poly([P(a, v, 1.9), P(a + 2, v, 3), P(a + 2, v + 4, 3), P(a, v + 4, 1.9)], SLATE) + poly([P(a, v + 4, 1.9), P(a + 2, v + 4, 1.9), P(a + 2, v + 4, 3)], '#e3cfa8')
    return s
def tech(u, v):
    s = box(u, v, 5, 4, 2.6, '#dfeae6', '#cfdcd7') + windows(u, v, 5, 4, 2.6, 2, '#1f6f86')
    for i in range(2):
        for j in range(3):
            a, b = u + .5 + j * 1.5, v + .5 + i * 1.7
            s += poly([P(a, b + 1.2, 2.7), P(a + 1.2, b + 1.2, 2.7), P(a + 1.2, b, 3.3), P(a, b, 3.3)], '#204a6e', ' stroke="#9cc0d6" stroke-width="1.2"')
    x, y = P(u + 6.4, v - .6); s += f'<path d="M{x-3} {y}L{x-1.4} {y-170}h2.8L{x+3} {y}z" fill="#f4f6f2"/><g class="mill" style="transform-origin:{x}px {y-170}px">' + ''.join(f'<path d="M{x} {y-170}l5 -14l-5 -50l-5 50z" fill="#fdfefb" transform="rotate({r} {x} {y-170})"/>' for r in (20, 140, 260)) + f'</g><circle cx="{x}" cy="{y-170}" r="4.5" fill="#cf5236"/>'
    x, y = P(u - 3.6, v + .2, 1.2)
    return s + f'<g class="drone"><path d="M{x-18} {y-5}L{x+18} {y+5}M{x+18} {y-5}L{x-18} {y+5}" stroke="#22352c" stroke-width="3"/><rect x="{x-7}" y="{y-5}" width="14" height="9" rx="3" fill="#22352c"/>' + ''.join(f'<ellipse cx="{x+i}" cy="{y+j-3}" rx="11" ry="3.4" fill="#fff" opacity=".85"/>' for i in (-18, 18) for j in (-5, 5)) + '</g>'
def careers(u, v):
    return box(u, v, 3.6, 3, 2, '#efe3c6', '#d8c79d') + windows(u, v, 3.6, 3, 2, 2) + gable(u, v, 3.6, 3, 2, 1, GREEN, '#efe3c6')
def farm(u, v):
    s = ''
    for i in range(2):   # two fields of crop rows and one ploughed
        a = u + i * 6.2
        s += poly([P(a, v), P(a + 5.8, v), P(a + 5.8, v + 6), P(a, v + 6)], ('#8a5d3b', '#a98a4a')[i])
        for r in range(8):
            t = v + .4 + r * .74; p, q = P(a + .2, t), P(a + 5.6, t)
            s += f'<path d="M{p[0]} {p[1]}L{q[0]} {q[1]}" stroke="{("#6fae4f", "#e2c04f")[i]}" stroke-width="{(7, 9)[i]}" stroke-linecap="round" stroke-dasharray="{("1 11", "none")[i]}"/>'
    g = u + 1.2   # greenhouse
    s += box(g, v - 4.2, 5, 2.4, .9, '#cfe6df', '#e6f3ee') + gable(g, v - 4.2, 5, 2.4, .9, .9, '#dff1ea', '#cfe6df')
    for i in range(1, 6): p, q = P(g + i * .83, v - 1.8, .85), P(g + i * .83, v - 3, 1.8); s += f'<path d="M{p[0]} {p[1]}L{q[0]} {q[1]}" stroke="#8fbcae" stroke-width="1.5"/>'
    x, y = P(u + 8.2, v + 3.2)
    s += f'<g><path d="M{x-24} {y-13}l27 14v-13l-13 -7v-14l-14 -7z" fill="#cf4b32"/><path d="M{x-24} {y-33}l14 -7l16 8l-14 7z" fill="#a83a26"/><path d="M{x+3} {y+1}l17 -9v-12l-17 8z" fill="#a83a26"/><circle cx="{x-15}" cy="{y-4}" r="11" fill="#22352c"/><circle cx="{x-15}" cy="{y-4}" r="4.5" fill="#e5b92e"/><circle cx="{x+6}" cy="{y+3}" r="7" fill="#22352c"/><circle cx="{x+6}" cy="{y+3}" r="2.8" fill="#e5b92e"/></g>'
    return s
# name, link, painter, a, b, w, d, label offset x,y from the front corner
BUILDINGS = [
    ('Library', 'library.html', library, -17, 17, 5, 5, 0, 0),
    ('Departments', 'departments.html', main_block, -2.5, 15, 9, 3.6, 0, 26),
    ('Laboratories', 'laboratories.html', labs, 12.5, 12.5, 6.4, 3.4, 0, 0),
    ('Exam cell', 'exams.html', exam, 25, 17.5, 4.6, 3.6, 0, 0),
    ('Timetable', 'timetable.html', tower, 4.6, 28, 1.7, 1.7, 0, 0),
    ('3D classroom', 'classroom.html', classroom, 13.2, 31, 5.4, 3.8, 0, 0),
    ('Farm', 'farm.html', farm, -16.5, 39, 12, 6, 0, -6),
    ('Workshop', 'workshop.html', workshop, .5, 46, 6, 4, 0, 0),
    ('Technology centre', 'technology.html', tech, 13.8, 47.5, 5, 4, 0, 0),
    ('Careers office', 'notices.html', careers, 26, 35, 3.6, 3, 0, 0),
]
def road(pts, w=26): 
    d = 'M' + 'L'.join('%s %s' % P((a + b) / 2, (b - a) / 2) for a, b in pts)
    return f'<path d="{d}" stroke="#e8dcc0" stroke-width="{w}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
base = f'<rect width="{W}" height="{H}" fill="#a9cd8f"/>'
random.seed(4)
base += ''.join(f'<ellipse cx="{random.randint(0, W)}" cy="{random.randint(0, H)}" rx="{random.randint(50, 130)}" ry="{random.randint(16, 40)}" fill="#9dc583"/>' for _ in range(26))
base += road([(-31, 23.5), (31, 23.5)]) + road([(7.6, 23.5), (7.6, 62)]) + road([(-3, 19.5), (-3, 23.5)], 20) + road([(22.4, 23.5), (22.4, 62)])
px, py = P(4, 30)
base += '<path d="M70 632c-14-34 40-60 110-52s72 44 36 66-132 22-146-14z" fill="#6fb4cc"/><path d="M96 626c22-22 70-24 100-12" stroke="#a9d8e4" stroke-width="4" fill="none" stroke-linecap="round"/>'
trees = [(-27, 11), (-25, 14), (-10.5, 12), (5.5, 9), (19.5, 9), (27, 12), (30, 16), (-28, 19), (-23, 21.5), (-9, 21), (-2.5, 27), (30, 26), (-2, 33), (30, 45), (-7, 53), (-30, 40), (23, 27), (-31, 31), (25, 44), (28, 53), (-20, 54), (-12, 55), (17.5, 57), (-26, 36)]
items = [(b, tree(a, b, .85 + (i % 3) * .18)) for i, (a, b) in enumerate(trees)]
labels = ''
for name, href, fn, a, b, w, d, dx, dy in BUILDINGS:
    u, v = (a + b) / 2 - w / 2, (b - a) / 2 - d / 2
    x, y = P(u + w, v + d); tw = len(name) * 11.6 + 34; x += dx; y += dy + 8
    x = min(max(x, tw / 2 + 8), W - tw / 2 - 8)
    items.append((b, f'<a href="{href}" class="bld" tabindex="-1" aria-hidden="true">{ground(a, b, w + 1.6, d + 1.6, "#cfdfae")}{fn(u, v)}</a>'))
    labels += (f'<a href="{href}" class="lab"><rect x="{x - tw/2:.1f}" y="{y:.1f}" width="{tw:.1f}" height="36" rx="6"/><text x="{x:.1f}" y="{y + 24.5:.1f}">{name}</text></a>')
body = base + ''.join(s for _, s in sorted(items, key=lambda t: t[0])) + labels
svg = f'<svg class="map" viewBox="0 0 {W} {H}" role="group" aria-label="Map of the campus. Each building is a link.">{body}</svg>'
root = pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv) > 1: pathlib.Path(sys.argv[1]).write_text('<meta charset=utf8><style>body{margin:0;font-family:DM Sans,sans-serif}.map{width:100%;display:block}.lab rect{fill:#fffefa}.lab text{font:700 20px DM Sans,sans-serif;text-anchor:middle;fill:#12271e}</style>' + svg, encoding='utf8')
else:
    f = root / 'index.html'; t = f.read_bytes().decode('utf8'); a, b = '<!--MAP-->', '<!--/MAP-->'
    i, j = t.index(a) + len(a), t.index(b); f.write_bytes((t[:i] + svg + t[j:]).encode('utf8'))
print(len(svg) // 1024, 'KB')

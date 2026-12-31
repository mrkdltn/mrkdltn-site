"""The three pictures on the home page beside Plot anything, England by likeness and Imagine a school: python scripts/home/dot_pictures.py
(by hand, after build_alike.py and build_plot.py). Real schools in their real places; no figure is written and no school is named."""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import site_meta  # noqa: E402

A, W, H, L = os.path.join(site_meta.SITE, 'assets'), 840, 440, 3
J = lambda *p: json.load(open(os.path.join(A, *p), encoding='utf-8'))
o = J('alike', 'S.json'); K = range(len(o['keys'])); n = len(o['u'])
gap = lambda i, j: sum(o['w'][k] * ((o['f'][k][i] - o['f'][k][j]) / o['sd'][k]) ** 2 for k in K)
avg = min(range(n), key=lambda i: sum(o['w'][k] * ((o['f'][k][i] - o['mean'][k]) / o['sd'][k]) ** 2 for k in K))
lit = set(sorted(range(n), key=lambda j: gap(avg, j))[1:51]); poor = o['f'][o['keys'].index('dis_pct')]
pale = lambda t: tuple(int(a + (b - a) * t) for a, b in zip((66, 84, 114), (205, 214, 226)))


def picture(name, pts, r, R):
    """pts: (x, y, colour, lit) in the picture's own units, y downwards"""
    im = Image.new('RGB', (W * L, H * L), '#0B1A2E'); d = ImageDraw.Draw(im)
    for x, y, c, on in sorted(pts, key=lambda p: p[3]):
        q = (R if on else r) * L; d.ellipse([x * L - q, y * L - q, x * L + q, y * L + q], fill='#C9A24B' if on else c, outline='#0B1A2E' if on else None, width=L)
    p = os.path.join(A, 'look', f'dots-{name}.webp'); im.resize((W, H), Image.LANCZOS).save(p, quality=82, method=6); print(name, len(pts), os.path.getsize(p) // 1024, 'KB')


def fit(xs, ys, pad=22):
    ok = [i for i in range(n) if xs[i] is not None and ys[i] is not None]; a, b, c, e = min(xs[i] for i in ok), max(xs[i] for i in ok), min(ys[i] for i in ok), max(ys[i] for i in ok); s = min((W - 2 * pad) / (b - a), (H - 2 * pad) / (e - c))
    return [(i, W / 2 + (xs[i] - (a + b) / 2) * s, H / 2 + (ys[i] - (c + e) / 2) * s) for i in ok]


x, y = J('plot', 'S_ppp.json'), J('plot', 'S_a8.json')
picture('plot', [(40 + a / 76 * (W - 70), H - 24 - (b - 25) / 59 * (H - 44), '#8596B0', 40 < a < 52 and 53 < b < 67) for a, b in zip(x, y) if a is not None and b is not None and a <= 76 and 25 <= b <= 84], 2.4, 4.6)
picture('likeness', [(X, Y, pale(min(1, poor[i] / 60)), i in lit) for i, X, Y in fit(o['x'], o['y'])], 2.1, 4.6)
picture('imagine', [(X, Y, pale(.3), i in lit) for i, X, Y in fit(o['e'], [None if v is None else -v for v in o['N']], 12)], 1.7, 4.8)

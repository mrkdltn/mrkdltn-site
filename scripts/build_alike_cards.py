"""The share pictures of /imagine/ and /likeness/: python scripts/build_alike_cards.py (by hand, after build_alike.py; they hold no figure and name no school)."""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_meta  # noqa: E402

L, sans = 2, site_meta.fonts()[1]
o = json.load(open(os.path.join(site_meta.SITE, 'assets', 'alike', 'S.json'), encoding='utf-8')); K = range(len(o['keys'])); n = len(o['u'])
near = lambda i: sorted(range(n), key=lambda j: sum((o['w'][k] ** .5 * (o['f'][k][i] - o['f'][k][j]) / o['sd'][k]) ** 2 for k in K))[1:51]


def card(slug, lines, xs, ys, at, shade):
    im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im)
    d.text((70 * L, 50 * L), 'mrkdltn.com', font=sans(30 * L, 600), fill='#FBF7EF')
    for i, t in enumerate(lines):
        d.text((66 * L, (200 + i * 84) * L), t, font=sans(76 * L, 600), fill='#FBF7EF')
    ok = [i for i in range(n) if xs[i] is not None]; x0, x1, y0, y1 = min(xs[i] for i in ok), max(xs[i] for i in ok), min(ys[i] for i in ok), max(ys[i] for i in ok); s = min(520 / (x1 - x0), 580 / (y1 - y0))
    P = lambda i: ((1165 - (x1 - x0) * s + (xs[i] - x0) * s) * L, (25 + (580 - (y1 - y0) * s) / 2 + (ys[i] - y0) * s) * L)
    lit = set(near(at)); f = o['f'][o['keys'].index('dis_pct')]
    for i in ok:
        if i not in lit:
            x, y = P(i); t = min(1, f[i] / 60) if shade else .3; r = 1.9 * L; d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(a + (b - a) * t) for a, b in zip((58, 76, 106), (200, 210, 224))))
    for i in lit:
        if xs[i] is not None:
            x, y = P(i); r = 5 * L; d.ellipse([x - r, y - r, x + r, y + r], fill='#C9A24B', outline='#0B1A2E', width=L)
    im.resize((1200, 630), Image.LANCZOS).save(os.path.join(site_meta.SITE, slug, 'card.png'), optimize=True)


avg = min(range(n), key=lambda i: sum(o['w'][k] * ((o['f'][k][i] - o['mean'][k]) / o['sd'][k]) ** 2 for k in K))
card('imagine', ['Imagine', 'a school'], o['e'], [None if v is None else -v for v in o['N']], avg, False)
card('likeness', ['England', 'by likeness'], o['x'], o['y'], avg, True)

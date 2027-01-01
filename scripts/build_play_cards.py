"""The share pictures of /hear/ and /replay/: python scripts/build_play_cards.py (by hand, after build_play.py; no figure is written and no school is named)."""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_meta  # noqa: E402

L, sans, A = 2, site_meta.fonts()[1], os.path.join(site_meta.SITE, 'assets')
J = lambda *p: json.load(open(os.path.join(A, *p), encoding='utf-8'))


def start(words):
    im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im); d.text((70 * L, 50 * L), 'mrkdltn.com', font=sans(30 * L, 600), fill='#FBF7EF')
    for i, t in enumerate(words):
        d.text((66 * L, (190 + i * 84) * L), t, font=sans(76 * L, 600), fill='#FBF7EF')
    return im, d


def save(im, k):
    im.resize((1200, 630), Image.LANCZOS).save(os.path.join(site_meta.SITE, k, 'card.png'), optimize=True)


im, d = start(['Hear the', 'school year']); v = J('hear', 'E92000001.json')['A']['2025'][:75]; lo, hi = 440, 1180
for q in range(5):
    y = (170 + q * 90) * L; d.line([520 * L, y, 1150 * L, y], fill='#33405A', width=2 * L)
for i, x in enumerate(v):
    if x is not None:
        X, Y, r = (530 + (i // 5 * 6 + i % 5) * 6.95) * L, (530 - (x - lo) / (hi - lo) * 360) * L, 5.2 * L; d.ellipse([X - r, Y - r, X + r, Y + r], fill='#C9A24B' if i % 5 == 4 else '#D9DFEA')
save(im, 'hear')
im, d = start(['Replay', 'England']); D = J('replay', 'S.json'); v = D['v'][-1]; k = 590 / (max(D['n']) - min(D['n']))
for e, n, x in sorted(((e, n, x) for e, n, x in zip(D['e'], D['n'], v) if x is not None), key=lambda q: q[2]):
    X, Y, r = (590 + (e - min(D['e'])) * k) * L, (610 - (n - min(D['n'])) * k) * L, 2.5 * L; d.ellipse([X - r, Y - r, X + r, Y + r], fill='#3E5474' if x < 600 else '#6F84A3' if x < 800 else '#A9B7CB' if x < 1000 else '#E4E9F1' if x < 1300 else '#C9A24B')
save(im, 'replay')

"""The share picture of /plot/: python scripts/build_plot_card.py (by hand, after build_plot.py; it holds no figure and names no school)."""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_meta  # noqa: E402

L, sans, D = 2, site_meta.fonts()[1], os.path.join(site_meta.SITE, 'assets', 'plot')
x, y = (json.load(open(os.path.join(D, f'S_{k}.json'))) for k in ('ppp', 'a8'))
im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im)
d.text((70 * L, 50 * L), 'mrkdltn.com', font=sans(30 * L, 600), fill='#FBF7EF')
for i, t in enumerate(['Plot', 'anything']):
    d.text((66 * L, (200 + i * 84) * L), t, font=sans(76 * L, 600), fill='#FBF7EF')
d.line([540 * L, 50 * L, 540 * L, 575 * L, 1150 * L, 575 * L], fill='#55627A', width=2 * L)
for a, b in zip(x, y):
    if a is not None and b is not None and a <= 76 and 25 <= b <= 84:
        X, Y, r = (550 + a / 76 * 590) * L, (565 - (b - 25) / 59 * 505) * L, 2.6 * L; d.ellipse([X - r, Y - r, X + r, Y + r], fill='#C9A24B' if 38 < a < 50 and 52 < b < 66 else '#7486A1')
im.resize((1200, 630), Image.LANCZOS).save(os.path.join(site_meta.SITE, 'plot', 'card.png'), optimize=True)

"""The share picture of /progress-8/: python scripts/build_p8_card.py (by hand; it holds no figure, so it does not go out of date)."""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_meta  # noqa: E402

L, sans = 2, site_meta.fonts()[1]
im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im)
t = lambda x, y, s, z, w, c, a='la': d.text((x * L, y * L), s, font=sans(z * L, w), fill=c, anchor=a)
t(70, 50, 'mrkdltn.com', 30, 600, '#FBF7EF'); t(66, 116, 'Which subjects', 82, 600, '#FBF7EF'); t(66, 206, 'would count?', 82, 600, '#FBF7EF')
t(70, 330, 'The eight slots of', 34, 450, '#B6C0CF'); t(70, 374, 'Progress 8, today', 34, 450, '#B6C0CF'); t(70, 418, 'and as proposed', 34, 450, '#B6C0CF')
Y = lambda i, g: 106 + i * 50 + sum(12 for q in g if i >= q)
A, B = (1, 2, 5), (1, 2, 4)
for a, b, new in ((0, 0, 0), (1, 1, 0), (2, 2, 0), (3, 3, 0), (4, 4, 0), (5, 5, 0), (6, 6, 0), (7, 7, 1)):
    x0, x1, y0, y1 = 850, 970, Y(a, A) + 19, Y(b, B) + 19
    pt = [((x0 + (x1 - x0) * k / 40) * L, (y0 + (y1 - y0) * (3 * (k / 40) ** 2 - 2 * (k / 40) ** 3)) * L) for k in range(41)]
    d.line(pt, fill='#C9A24B' if new else '#7C8AA2', width=(4 if new else 2) * L)
for x, g, h in ((690, A, 'Today'), (970, B, 'Proposed')):
    t(x, 58, h, 28, 600, '#FBF7EF')
    for i in range(8):
        d.rectangle([x * L, Y(i, g) * L, (x + 160) * L, (Y(i, g) + 38) * L], fill='#C9A24B' if i == 7 else '#F4F6F9')
im.resize((1200, 630), Image.LANCZOS).save(os.path.join(site_meta.SITE, 'progress-8', 'card.png'), optimize=True)

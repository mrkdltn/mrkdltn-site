"""The share picture of /class/: python scripts/build_class_card.py (by hand; it holds no figure, so it does not go out of date)."""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_meta  # noqa: E402

L, sans = 2, site_meta.fonts()[1]
im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im)
t = lambda x, y, s, z, w, c: d.text((x * L, y * L), s, font=sans(z * L, w), fill=c)
t(70, 50, 'mrkdltn.com', 30, 600, '#FBF7EF'); t(66, 104, 'If your school were', 78, 600, '#FBF7EF'); t(66, 188, 'one class of thirty', 78, 600, '#FBF7EF')


def pupil(x, y, z, c):          # the same figure as in thirty.js, in simple shapes
    k = z / 60 * L; x, y = x * L, y * L
    d.ellipse([x - 6.2 * k, y + 2 * k, x + 6.2 * k, y + 14.4 * k], fill=c)
    d.rounded_rectangle([x - 9.6 * k, y + 16.4 * k, x + 9.6 * k, y + 44.6 * k], radius=8 * k, fill=c)
    for a, b in ((-6.6, -.6), (.6, 6.6)):
        d.rounded_rectangle([x + a * k, y + 34 * k, x + b * k, y + 60 * k], radius=2 * k, fill=c)


for i in range(30):
    f, r = i // 3, i % 3
    pupil(100 + f * 104 + (62 if f > 2 else 0), 306 + r * 92, 84 + (i * 7 % 5) - 2, '#C9A24B' if f < 3 else '#5F7090')
im.resize((1200, 630), Image.LANCZOS).save(os.path.join(site_meta.SITE, 'class', 'card.png'), optimize=True)

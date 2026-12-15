"""Draw the home-screen icon of Educated Guess: a known line in white, then a guess in brass ending on a gold point.

    python3 scripts/home/app_icon.py        by hand, only if the icon changes; the files are committed

Writes site/assets/app/: icon-180.png (iPhone), icon-192.png, icon-512.png and mask-512.png (Android, which crops to its own shape).
"How well do you know your school?" has its own set, school-*.png: the hundred dots of its share card with one in brass (know.py).
"""
import os

from PIL import Image, ImageDraw

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'site', 'assets', 'app'))


def icon(size, k=1.0):
    n = size * 4
    im = Image.new('RGB', (n, n), '#0B1A2E')
    d = ImageDraw.Draw(im)

    def at(x, y):
        return n * (.5 + (x - .5) * k), n * (.5 + (y - .5) * k)

    def line(pts, colour, w):
        pts = [at(*p) for p in pts]
        w = n * w * k
        d.line(pts, fill=colour, width=round(w), joint='curve')
        for x, y in pts:
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=colour)

    def dot(p, r, colour):
        x, y = at(*p)
        r *= n * k
        d.ellipse((x - r, y - r, x + r, y + r), fill=colour)
    line([(.15, .42), (.32, .55), (.5, .70)], '#FFFFFF', .075)
    line([(.5, .70), (.80, .30)], '#C9A24B', .075)
    dot((.5, .70), .085, '#FFFFFF')
    dot((.80, .30), .125, '#C9A24B')
    dot((.80, .30), .062, '#0B1A2E')
    return im.resize((size, size), Image.LANCZOS)


def dots(size, k=1.0):
    """The share card's grid (know.py cards()): ten by ten, the 44th dot brass, the rest a shade above midnight."""
    n = size * 4
    im = Image.new('RGB', (n, n), '#0B1A2E')
    d = ImageDraw.Draw(im)
    span = .80 * k                       # the grid's width, as a share of the icon
    step, r = n * span / 10, n * span / 10 * 16 / 44
    o = n * (1 - span) / 2
    for i in range(100):
        x, y = o + step * (i % 10 + .5), o + step * (i // 10 + .5)
        d.ellipse((x - r, y - r, x + r, y + r), fill='#C9A24B' if i == 43 else '#24364F')
    return im.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, size, k in (('icon-180', 180, 1), ('icon-192', 192, 1), ('icon-512', 512, 1), ('mask-512', 512, .76)):
        icon(size, k).save(os.path.join(OUT, name + '.png'), optimize=True)
        dots(size, k).save(os.path.join(OUT, name.replace('icon', 'school').replace('mask', 'school-mask') + '.png'), optimize=True)

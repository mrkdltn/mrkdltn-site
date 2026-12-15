"""Draw the home-screen icon of Educated Guess: a known line in white, then a guess in brass ending on a gold point.

    python3 scripts/home/app_icon.py        by hand, only if the icon changes; the files are committed

Writes site/assets/app/: icon-180.png (iPhone), icon-192.png, icon-512.png and mask-512.png (Android, which crops to its own shape).
"How well do you know your school?" has its own set, school-*.png: the score ring of the game's "Can you beat" cards with a question mark (Mark, 15 Dec).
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


def ring(size, k=1.0):
    """The score ring of the game's "Can you beat" cards (draw.py): a brass arc most of the way round a dark track, a question mark inside."""
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    import site_meta
    disp, _ = site_meta.fonts()
    n = size * 4
    im = Image.new('RGB', (n, n), '#0B1A2E')
    d = ImageDraw.Draw(im)
    r, w = n * .33 * k, n * .075 * k
    b = (n / 2 - r, n / 2 - r, n / 2 + r, n / 2 + r)
    d.arc(b, 0, 360, fill='#24364F', width=round(w))
    d.arc(b, -90, -90 + 3.6 * 82, fill='#C9A24B', width=round(w))
    d.text((n / 2, n / 2 + n * .01 * k), '?', font=disp(round(n * .5 * k)), fill='#F4F1EA', anchor='mm', stroke_width=round(n * .009 * k), stroke_fill='#F4F1EA')
    return im.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, size, k in (('icon-180', 180, 1), ('icon-192', 192, 1), ('icon-512', 512, 1), ('mask-512', 512, .76)):
        icon(size, k).save(os.path.join(OUT, name + '.png'), optimize=True)
        ring(size, k).save(os.path.join(OUT, name.replace('icon', 'school').replace('mask', 'school-mask') + '.png'), optimize=True)

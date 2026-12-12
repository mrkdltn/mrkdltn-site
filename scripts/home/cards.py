"""A share card for every finding on the home page: site/assets/home/cards/<key>.png, 1200 x 630.

The figure on midnight at the left; the sentence, its bars, the source and the address on a white sheet at the right.
Drawn at each build from site/assets/home/findings.json, so a card never says anything its finding does not.
The page that carries it is functions/finding/[key].js.

    python3 scripts/home/cards.py [key ...]        redraw some or all from the built findings.json
"""
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import site_meta  # noqa: E402

HOME = os.path.join(HERE, '..', '..', 'site', 'assets', 'home')
OUT = os.path.join(HOME, 'cards')
W, H = 1200, 630
MIDNIGHT, IVORY, BRASS, SLATE, MUTED, TEXT, PALE = '#0B1A2E', '#F5F1E8', '#C9A24B', '#A8B5C8', '#55627A', '#33405A', '#C2C8D2'
PANEL, X, R, TOP, FOOT = 392, 440, 1152, 50, 586          # the panel's width; the sheet's left, right, top and bottom


def draw(f, disp, sans):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (W, H), '#FFFFFF')
    d = ImageDraw.Draw(im)
    wrap = lambda t, font: site_meta.wrap(d, t, font, R - X)
    d.rectangle([0, 0, PANEL, H], fill=MIDNIGHT)
    d.rectangle([PANEL, 0, PANEL + 3, H], fill=BRASS)
    # the figure, as large as the panel allows
    size, two = 190, f['b'].split(' → ')
    if len(two) == 2:          # a change: the face has no arrow, so one is drawn between the figures, which sit one above the other
        while max(d.textlength(t, font=disp(size)) for t in two) > PANEL - 84 or size > 150:
            size -= 4
        d.text((42, 226), two[0], font=disp(size), fill=SLATE, anchor='lm')
        d.line([(62, 312), (62, 352)], fill=BRASS, width=4)
        d.line([(48, 339), (62, 353), (76, 339)], fill=BRASS, width=4, joint='curve')
        d.text((42, 430), two[1], font=disp(size), fill=IVORY, anchor='lm')
    else:
        while d.textlength(f['b'], font=disp(size)) > PANEL - 84:
            size -= 4
        d.text((42, H // 2 - 8), f['b'], font=disp(size), fill=IVORY, anchor='lm')
    d.text((44, 50), 'Mark Dalton', font=disp(31), fill=IVORY)
    d.text((44, FOOT), 'mrkdltn.com', font=sans(22, 500), fill=SLATE, anchor='ls')
    # the sentence, its context, its bars and the source. The context often carries a caveat, so the type gives way
    # before the context does; only where nothing fits is it left to the page.
    src = wrap(f"{f['n']}. Source: {f['s']}.", sans(17, 450))
    room = FOOT - TOP - len(src) * 23 - 18
    v, plan = f['v'], None
    sizes = [(ts, cs, rows, True) for ts in (64, 58, 52, 47, 43, 39, 36, 33) for cs in (25, 22, 20) for rows in (40, 34, 29, 25)]
    for ts, cs, rows, with_ctx in sizes + [(ts, 20, rows, False) for ts in (43, 39, 36, 33, 30) for rows in (29, 25, 22)]:
        title = wrap(f['t'], disp(ts))
        th = round(len(title) * ts * 1.16)
        ctx = wrap(f['d'], sans(cs, 450)) if with_ctx else []
        need = th + (len(ctx) * round(cs * 1.4) + 16 if ctx else 0) + (len(v) * rows + 24 if v else 0)
        if need <= room and len(title) <= (3 if ts > 47 else 4 if ts > 36 else 6):
            plan = (ts, title, th, ctx, cs, rows)
            break
    assert plan, 'no room for ' + f['k']
    if not plan[3]:
        print('  card without its context:', f['k'])
    ts, title, th, ctx, cs, rows = plan
    y = TOP - round(ts * 0.16)
    for ln in title:
        d.text((X, y), ln, font=disp(ts), fill=MIDNIGHT)
        y += ts * 1.16
    y += 16
    for ln in ctx:
        d.text((X, y), ln, font=sans(cs, 450), fill=TEXT)
        y += round(cs * 1.4)
    if v:
        y += 12 if ctx else 8
        fs = min(22, rows - 7)
        lab = max(d.textlength(r[0], font=sans(fs, 650)) for r in v) + 18
        num = max(d.textlength(r[2], font=sans(fs, 650)) for r in v) + 14
        top = max(r[1] for r in v) or 1
        for label, x, shown, on in v:
            c, w = (MIDNIGHT, 650) if on else (TEXT, 450)
            m = y + rows / 2
            d.text((X, m), label, font=sans(fs, w), fill=c, anchor='lm')
            d.rectangle([X + lab, m - rows * .33, X + lab + max(3, max(0, x) / top * (R - X - lab - num)), m + rows * .33], fill=MIDNIGHT if on else PALE)
            d.text((R, m), shown, font=sans(fs, w), fill=c, anchor='rm')
            y += rows
    assert y <= FOOT - len(src) * 23, 'overruns: ' + f['k']
    for i, ln in enumerate(src):
        d.text((X, FOOT - (len(src) - 1 - i) * 23), ln, font=sans(17, 450), fill=MUTED, anchor='ls')
    return im


def main(only=None):
    import functools
    disp, sans = (functools.lru_cache(None)(g) for g in site_meta.fonts())
    F = json.load(open(os.path.join(HOME, 'findings.json'), encoding='utf-8'))['f']
    if not only:
        shutil.rmtree(OUT, ignore_errors=True)          # no card outlives its finding
    os.makedirs(OUT, exist_ok=True)
    n = 0
    for f in F:
        if only and f['k'] not in only:
            continue
        p = os.path.join(OUT, f['k'] + '.png')
        draw(f, disp, sans).quantize(64).save(p, 'PNG', optimize=True)
        n += os.path.getsize(p)
    print(f'share cards for the findings: {len(only or F)}, {n // 1024:,} KB')


if __name__ == '__main__':
    main(set(sys.argv[1:]) or None)

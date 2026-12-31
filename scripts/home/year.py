"""2026 in twelve charts (/year/2026/): the school year in England read from data published in 2026.

Called by home_data.py after draw.main, whose finished questions carry most of the figures, their sources and their
answers in words; four charts are worked out here (report cards each week, grades in each area, where pupils went after
Year 11, the length of the draft curriculum).

The page is a record of 2026, so its figures are kept in data/raw/year_2026.json, committed, and a build reads that file and
not the newest data: otherwise the first release of 2027 would put 2027 figures under these headings, or fail a test and stop
the build of the whole site. The two charts counted from report cards take every card published by 31 December 2026. To take
the figures again (a correction by the DfE, say): YEAR_FREEZE=1 python scripts/build_data.py. Every headline is tested when
that is done and it stops if one is no longer true, so the words must be rewritten when that happens.

Rules: national patterns only; no school, trust or local authority named; no cause claimed; no grade colour altered and
grade shares drawn only as the whole-number shares a table would show, with any grade under 10 schools striped; data on a
white sheet; motion builds once, on reaching a chart, and not at all with reduced motion. Pages and pictures say mrkdltn.com
only (CLAUDE.md rule 11).
"""
import collections
import csv
import datetime as dt
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import build_week as BW          # noqa: E402
from findings import r1          # noqa: E402  half up, as everywhere else on the site


def r0(v):
    return int(v + .5 + 1e-9)

YEAR = 2026
BASE = f'/year/{YEAR}/'
OUT = os.path.join(ROOT, 'site', 'year', str(YEAR))
ORIGIN = 'https://mrkdltn.com'
EMB = os.path.join(ROOT, 'site', 'embed', 'year', str(YEAR))          # the charts alone, for frames on other sites
KEPT = os.path.join(ROOT, 'data', 'raw', f'year_{YEAR}.json')
KEYS = ('cards-S-ach-low', 'fines-hol', 'time-S-pa', 'meals', 'gap1-group-S-fsm', 'results', 'ks2-fsm-rwm', 'weekday-S-abs')          # the questions used
FRAME = os.path.join(ROOT, 'site', 'colophon', 'index.html')
INK, SLATE, PALE, BRASS, STONE, IVORY, LINE, MUTED = '#0B1A2E', '#8A94A6', '#C9D0DB', '#C9A24B', '#F5F1E8', '#F5F1E8', '#E3E0D8', '#55627A'
GRADES, GCOL, DARK = BW.GRADES, BW.COLOUR, {'Expected standard', 'Needs attention'}
GSHORT = {'Exceptional': 'Exceptional', 'Strong standard': 'Strong', 'Expected standard': 'Expected', 'Needs attention': 'Needs attention', 'Urgent improvement': 'Urgent'}
# what each chart measures, said above it on the page and on its picture, which people meet on its own
MEASURE = {'every-week': 'Report cards published each week', 'grades': 'Share of report cards with each grade',
           'deprivation': 'Secondary schools graded below Expected standard for achievement', 'fines': 'Holiday penalty notices for every 1,000 pupils, England',
           'persistent': 'Secondary pupils who missed a tenth or more of sessions', 'meals': 'Secondary sessions missed, 2024/25', 'after-year-11': 'Share of pupils by destination, 2024/25 (provisional)',
           'pupil-groups': 'Secondary pupils persistently absent, autumn and spring 2025/26', 'results': 'Attainment 8 at the typical school, 2025/26 (provisional)',
           'curriculum': 'Words in the statutory statements', 'key-stage-2': 'Pupils at the expected standard in reading, writing and maths', 'fridays': 'Secondary sessions missed, 2025/26'}
MONTHS = 'January February March April May June July August September October November December'.split()


def e(s):
    return html.escape(str(s), quote=True)


def day(d):
    d = d if isinstance(d, dt.date) else dt.date.fromisoformat(str(d)[:10])
    return f'{d.day} {MONTHS[d.month - 1]} {d.year}'


def pub(src):
    """The date a source line says the data was published, as a date."""
    m = re.search(r'(?:published|version of|of) (\d{1,2}) (' + '|'.join(MONTHS) + r') (\d{4})', src)
    assert m, 'year: no date in ' + src
    return dt.date(int(m.group(3)), MONTHS.index(m.group(2)) + 1, int(m.group(1)))


def need(ok, what):
    if not ok:
        raise SystemExit(f'year: the headline "{what}" is no longer true; rewrite it in scripts/home/year.py')


# ---------- charts as SVG ----------
# A chart is a dict: kind cols | line | hbar | pair | stack, and its figures. svg() draws it for the page, png() for a card.

def fmt(v, d=1, u=''):
    return '–' if v is None else f'{r0(v):,}{u}' if d == 0 else f'{r1(v):,.1f}{u}' if d == 1 else f'{v:,.{d}f}{u}'


def svg(c, uid):
    """Two drawings of one chart: wide for screens over 700 px, narrow for phones, so text stays large on both."""
    f = {'cols': svg_cols, 'line': svg_line, 'hbar': svg_hbar, 'pair': svg_pair, 'stack': svg_stack}[c['kind']]
    return f(c, 640, 'w', uid) + f(c, 420, 'n', uid)


def _wrap(w, h, body, label, cls):
    return (f'<svg class="yr-svg {cls}" viewBox="0 0 {w} {h}" role="img" aria-label="{e(label)}" preserveAspectRatio="xMidYMid meet">'
            + body + '</svg>')


def tell(c, i, z):
    """What a mark's pop-up says (site/assets/say.js): the full name of the column or point where the chart has one, then its figure."""
    n = (c.get('full') or c['x'])[i]
    return (f'{n} | ' if n else '') + fmt(z, c.get('d', 1), c.get('u', ''))


def svg_cols(c, W, cls, uid):
    x, v, hi = c['x'], c['v'], set(c.get('hi', ()))
    H, top, bot, l, r = 360, 46, 300, 8, W - 8
    peak = max(z for z in v if z is not None) * 1.05
    step, out, nlab = (r - l) / len(v), [], 0
    for i, z in enumerate(v):
        x0 = l + i * step
        if z:
            h = (bot - top) * z / peak
            col = INK if (i in hi or not hi) else PALE
            out.append(f'<rect class="g gy" style="--i:{i}" x="{r1(x0 + step * .12):.1f}" y="{r1(bot - h):.1f}" width="{r1(step * .76):.1f}" height="{r1(h):.1f}" fill="{col}" data-tell="{e(tell(c, i, z))}"/>')
            if c.get('vals') or i in hi:
                out.append(f'<text class="v" x="{r1(x0 + step / 2):.1f}" y="{r1(bot - h - 10):.1f}" text-anchor="middle">{fmt(z, c.get("d", 1), c.get("u", ""))}</text>')
        if x[i]:
            nlab += 1
            if not (len(v) > 12 and W < 600 and nlab % 2 == 0):          # every other month on a phone
                out.append(f'<text class="t" x="{0 if i == 0 and len(v) > 12 else r1(x0 + step / 2):.1f}" y="{bot + 30}" text-anchor="{"start" if i == 0 and len(v) > 12 else "middle"}">{e(x[i])}</text>')
    out.append(f'<line class="ax" x1="{l}" x2="{r}" y1="{bot + .5}" y2="{bot + .5}"/>')
    if c.get('e'):
        out.append(f'<text class="t{" s" if W < 600 and len(c["e"]) > 38 else ""}" x="{(l + r) / 2}" y="{H - 2}" text-anchor="middle">{e(c["e"])}</text>')
    return _wrap(W, H + 6, ''.join(out), c['alt'], cls)


def svg_line(c, W, cls, uid):
    x, v = c['x'], c['v']
    H, top, bot, l, r = 360, 50, 292, 30, W - 50
    vals = [z for z in v if z is not None]
    lo, hi = min(0, min(vals)), max(vals) * 1.12
    X = lambda i: l + (r - l) * i / (len(v) - 1)
    Y = lambda z: bot - (bot - top) * (z - lo) / (hi - lo)
    segs, cur = [], []
    for i, z in enumerate(v):
        if z is None:
            if cur:
                segs.append(cur)
            cur = []
        else:
            cur.append((X(i), Y(z)))
    if cur:
        segs.append(cur)
    out = [f'<line class="ax" x1="{l}" x2="{r}" y1="{bot + .5}" y2="{bot + .5}"/>']
    for s in segs:
        d = 'M' + ' L'.join(f'{r1(a):.1f},{r1(b):.1f}' for a, b in s)
        out.append(f'<path class="g gl" pathLength="1" d="{d}" fill="none" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    mark = sorted({c.get('from', 0), v.index(max(vals)), len(v) - 1} | set(c.get('mark', ())))
    for i in mark:
        z = v[i]
        if z is None:
            continue
        last = i == len(v) - 1
        out.append(f'<circle class="g gd" cx="{r1(X(i)):.1f}" cy="{r1(Y(z)):.1f}" r="7" fill="{BRASS if last else INK}" stroke="#fff" stroke-width="2"/>')
        anc = 'end' if last else 'start' if i == 0 else 'middle'
        nb = [v[j] for j in (i - 1, i + 1) if 0 <= j < len(v) and v[j] is not None]
        up = any(n > z for n in nb)
        below = up and Y(z) + 40 < bot
        side = up and not below and 0 < i          # no room under it: to its left
        xx = X(i) - 14 if side else X(i) + (8 if i == 0 else -8 if last else 0)
        yy = Y(z) + 8 if side else Y(z) + 38 if below else Y(z) - 16
        out.append(f'<text class="v" x="{r1(xx):.1f}" y="{r1(yy):.1f}" text-anchor="{"end" if side else anc}">{fmt(z, c.get("d", 1), c.get("u", ""))}</text>')
    for i, z in enumerate(v):          # an unseen target on every point, for the pop-up
        if z is not None:
            out.append(f'<circle cx="{r1(X(i)):.1f}" cy="{r1(Y(z)):.1f}" r="16" fill="transparent" data-tell="{e(tell(c, i, z))}"/>')
    for i in sorted({0, len(v) - 1} | {j for j in c.get('ticks', ()) if min(X(j) - l, r - X(j)) > 120}):
        anc = 'start' if i == 0 else 'end' if i == len(v) - 1 else 'middle'
        out.append(f'<text class="t" x="{r1(X(i) - (10 if i == 0 else -10 if i == len(v) - 1 else 0)):.1f}" y="{bot + 32}" text-anchor="{anc}">{e(x[i])}</text>')
    return _wrap(W, H, ''.join(out), c['alt'], cls)


def svg_hbar(c, W, cls, uid):
    x, v, hi = c['x'], c['v'], set(c.get('hi', ()))
    row, r = 66, W - 90
    H = row * len(v) + 8
    peak = max(v) * 1.02
    out = []
    for i, (a, z) in enumerate(zip(x, v)):
        y = i * row
        w = r * z / peak
        out.append(f'<text class="t b" x="0" y="{y + 22}">{e(a)}</text>')
        out.append(f'<rect class="g gx" style="--i:{i}" x="0" y="{y + 32}" width="{r1(w):.1f}" height="24" fill="{INK if (i in hi or not hi) else PALE}" data-tell="{e(tell(c, i, z))}"/>')
        out.append(f'<text class="v" x="{r1(w + 10):.1f}" y="{y + 53}">{fmt(z, c.get("d", 1), c.get("u", ""))}</text>')
    return _wrap(W, H, ''.join(out), c['alt'], cls)


def svg_pair(c, W, cls, uid):
    x, a, b = c['x'], c['a'], c['b']
    row, r = 86 if W > 600 else 96, W - 100
    H = row * len(x) + 52
    peak = max(a + b) * 1.02
    out = [f'<rect x="0" y="0" width="22" height="16" fill="{INK}"/><text class="t" x="30" y="15">{e(c["la"])}</text>',
           f'<rect x="200" y="0" width="22" height="16" fill="#fff" stroke="{SLATE}" stroke-width="2"/><text class="t" x="230" y="15">{e(c["lb"])}</text>']
    for i, (n, p, q) in enumerate(zip(x, a, b)):
        y = 62 + i * row
        out.append(f'<text class="t b" x="0" y="{y}">{e(n)}</text>')
        out.append(f'<rect class="g gx" style="--i:{i}" x="0" y="{y + 10}" width="{r1(r * p / peak):.1f}" height="22" fill="{INK}" data-tell="{e(n)} | {e(c["la"])}: {p:,}"/>')
        out.append(f'<text class="v" x="{r1(r * p / peak + 10):.1f}" y="{y + 30}">{p:,}</text>')
        out.append(f'<rect class="g gx" style="--i:{i}" x="1" y="{y + 40}" width="{r1(max(r * q / peak - 2, 1)):.1f}" height="16" fill="#fff" stroke="{SLATE}" stroke-width="2" data-tell="{e(n)} | {e(c["lb"])}: {q:,}"/>')
        out.append(f'<text class="t s" x="{r1(r * q / peak + 10):.1f}" y="{y + 55}">{q:,}</text>')
    return _wrap(W, H, ''.join(out), c['alt'], cls)


def svg_stack(c, W, cls, uid):
    """Rows of grade shares: whole-number shares only (as the tables show), a grade under 10 schools striped."""
    row, pid = 90, f'yr-hz-{uid}-{cls}'
    keyrows = 2 if W > 600 else 3
    H = row * len(c['rows']) + 34 * keyrows + 30
    out = [f'<defs><pattern id="{pid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
           f'<rect width="8" height="8" fill="#fff"/><rect width="4" height="8" fill="{SLATE}"/></pattern></defs>']
    per = 3 if W > 600 else 2
    for j, g in enumerate(GRADES):          # the key
        x, y = (j % per) * (W / per), (j // per) * 34
        out.append(f'<rect x="{x:.0f}" y="{y}" width="18" height="18" fill="{GCOL[g]}"/><text class="t" x="{x + 26:.0f}" y="{y + 16}">{GSHORT[g]}</text>')
    for i, (lab, cells) in enumerate(c['rows']):
        y, x = 34 * keyrows + 34 + i * row, 0.0
        out.append(f'<text class="t b" x="0" y="{y}">{e(lab)}</text>')
        tot = sum(p for _, p, _ in cells)
        for g, p, small in cells:
            w = W * p / tot
            fill = f'url(#{pid})' if small else GCOL[g]
            out.append(f'<rect class="g gx" style="--i:{i}" x="{r1(x):.1f}" y="{y + 12}" width="{r1(w):.1f}" height="44" fill="{fill}" data-tell="{e(lab)} | {GSHORT[g]}: {'fewer than 10 schools' if small else str(p) + '%'}"/>')
            if p >= (9 if W > 600 else 12) and not small:
                out.append(f'<text class="v in{" dk" if g in DARK else ""}" x="{r1(x + w / 2):.1f}" y="{y + 42}" text-anchor="middle">{p}%</text>')
            x += w
    return _wrap(W, H, ''.join(out), c['alt'], cls)


# ---------- the same charts as pictures ----------

def png(c, path, n, title, when, measure):
    """1200 x 630: mrkdltn.com and the claim on midnight, the chart on a white sheet."""
    from PIL import Image, ImageDraw
    import week_viz as V
    disp, sans = V._fonts()
    W, H, k = 1200, 630, 2
    im = Image.new('RGB', (W * k, H * k), INK)
    d = ImageDraw.Draw(im)
    d.text((56 * k, 54 * k), 'mrkdltn.com', font=disp(28 * k), fill=IVORY)
    d.text((56 * k, 128 * k), f'{YEAR} in twelve charts · {n} of 12', font=sans(21 * k, 650), fill=BRASS, anchor='ls')
    f, words, lines = disp(40 * k), title.split(), ['']
    for w in words:
        t = (lines[-1] + ' ' + w).strip()
        if d.textlength(t, font=f) > 470 * k and lines[-1]:
            lines.append(w)
        else:
            lines[-1] = t
    while len(lines) > 6:
        f = disp(int(f.size / k - 3) * k)
        lines, cur = [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) > 470 * k and cur:
                lines.append(cur)
                cur = w
            else:
                cur = t
        lines.append(cur)
    y = 190
    for t in lines:
        d.text((56 * k, y * k), t, font=f, fill=IVORY, anchor='ls')
        y += f.size / k * 1.22
    d.text((56 * k, 584 * k), when, font=sans(20 * k, 500), fill='#A8B5C8', anchor='ls')
    # the white sheet
    sx, sy, sw, sh = 580, 40, 580, 550
    d.rectangle([sx * k, sy * k, (sx + sw) * k, (sy + sh) * k], fill='#FFFFFF')
    size = 20
    while d.textlength(measure, font=sans(size * k, 600)) > (sw - 68) * k:
        size -= 1
    d.text(((sx + 34) * k, (sy + 42) * k), measure, font=sans(size * k, 600), fill=INK, anchor='ls')
    box = (sx + 34, sy + 72, sx + sw - 34, sy + sh - 40)
    {'cols': png_cols, 'line': png_line, 'hbar': png_hbar, 'pair': png_pair, 'stack': png_stack}[c['kind']](d, c, box, k, sans)
    im.resize((W, H), Image.LANCZOS).save(path, 'PNG', optimize=True)


def png_cols(d, c, box, k, sans):
    l, t, r, b = box
    b -= 40
    v, x, hi = c['v'], c['x'], set(c.get('hi', ()))
    peak, step = max(z for z in v if z is not None) * 1.08, (r - l) / len(v)
    for i, z in enumerate(v):
        x0 = l + i * step
        if z:
            h = (b - t - 30) * z / peak
            d.rectangle([(x0 + step * .12) * k, (b - h) * k, (x0 + step * .88) * k, b * k], fill=INK if (i in hi or not hi) else PALE)
            if c.get('vals') or i in hi:
                d.text(((x0 + step / 2) * k, (b - h - 10) * k), fmt(z, c.get('d', 1), c.get('u', '')), font=sans(22 * k, 650), fill=INK, anchor='ms')
        if x[i] and i % c.get('every', 1) == 0:
            d.text(((x0 + step / 2) * k, (b + 30) * k), x[i], font=sans(19 * k, 500), fill=MUTED, anchor='ms')
    d.line([(l * k, b * k), (r * k, b * k)], fill=SLATE, width=2 * k)
    if c.get('e'):
        d.text((((l + r) / 2) * k, (b + 62) * k), c['e'], font=sans(19 * k, 500), fill=MUTED, anchor='ms')


def png_line(d, c, box, k, sans):
    l, t, r, b = box
    l, r, b, t = l + 10, r - 10, b - 40, t + 30
    v = c['v']
    vals = [z for z in v if z is not None]
    lo, hi = min(0, min(vals)), max(vals) * 1.12
    X = lambda i: l + (r - l) * i / (len(v) - 1)
    Y = lambda z: b - (b - t) * (z - lo) / (hi - lo)
    d.line([(l * k, b * k), (r * k, b * k)], fill=SLATE, width=2 * k)
    seg = []
    for i, z in enumerate(v + [None]):
        if z is None:
            if len(seg) > 1:
                d.line([(a * k, q * k) for a, q in seg], fill=INK, width=5 * k, joint='curve')
            seg = []
        else:
            seg.append((X(i), Y(z)))
    for i in sorted({c.get('from', 0), v.index(max(vals)), len(v) - 1} | set(c.get('mark', ()))):
        z = v[i]
        last = i == len(v) - 1
        up = any(v[j] is not None and v[j] > z for j in (i - 1, i + 1) if 0 <= j < len(v))
        if up:
            d.ellipse([(X(i) - 8) * k, (Y(z) - 8) * k, (X(i) + 8) * k, (Y(z) + 8) * k], fill=BRASS if last else INK, outline='#fff', width=2 * k)
            d.text(((X(i) + (4 if i == 0 else -14)) * k, (Y(z) + (34 if Y(z) + 40 < b else 8)) * k), fmt(z, c.get('d', 1), c.get('u', '')), font=sans(22 * k, 650), fill=INK, anchor='ls' if i == 0 else 'rs')
            continue
        d.ellipse([(X(i) - 8) * k, (Y(z) - 8) * k, (X(i) + 8) * k, (Y(z) + 8) * k], fill=BRASS if last else INK, outline='#fff', width=2 * k)
        d.text(((X(i) + (6 if i == 0 else -6 if last else 0)) * k, (Y(z) - 18) * k), fmt(z, c.get('d', 1), c.get('u', '')), font=sans(22 * k, 650), fill=INK, anchor='rs' if last else 'ls' if i == 0 else 'ms')
    d.text((l * k, (b + 32) * k), c['x'][0], font=sans(19 * k, 500), fill=MUTED, anchor='ls')
    d.text((r * k, (b + 32) * k), c['x'][-1], font=sans(19 * k, 500), fill=MUTED, anchor='rs')


def png_hbar(d, c, box, k, sans):
    l, t, r, b = box
    x, v, hi = c['x'], c['v'], set(c.get('hi', ()))
    row = min(74, (b - t) / len(v))
    peak = max(v) * 1.02
    for i, (a, z) in enumerate(zip(x, v)):
        y = t + i * row
        w = (r - l - 90) * z / peak
        d.text((l * k, (y + 20) * k), a, font=sans(20 * k, 600), fill=INK, anchor='ls')
        d.rectangle([l * k, (y + 30) * k, (l + w) * k, (y + 54) * k], fill=INK if (i in hi or not hi) else PALE)
        d.text(((l + w + 10) * k, (y + 51) * k), fmt(z, c.get('d', 1), c.get('u', '')), font=sans(21 * k, 650), fill=INK, anchor='ls')


def png_pair(d, c, box, k, sans):
    l, t, r, b = box
    x, a, bb = c['x'], c['a'], c['b']
    d.rectangle([l * k, t * k, (l + 16) * k, (t + 14) * k], fill=INK)
    d.text(((l + 22) * k, (t + 13) * k), c['la'], font=sans(16 * k, 500), fill=MUTED, anchor='ls')
    d.rectangle([(l + 170) * k, t * k, (l + 186) * k, (t + 14) * k], fill='#fff', outline=SLATE, width=2 * k)
    d.text(((l + 192) * k, (t + 13) * k), c['lb'], font=sans(16 * k, 500), fill=MUTED, anchor='ls')
    t += 36
    row = (b - t - 10) / len(x)
    peak = max(a + bb) * 1.02
    for i, (n, p, q) in enumerate(zip(x, a, bb)):
        y = t + i * row
        d.text((l * k, (y + 13) * k), n, font=sans(16 * k, 600), fill=INK, anchor='ls')
        d.rectangle([(l + 190) * k, (y + 1) * k, (l + 190 + (r - l - 190) * p / peak) * k, (y + 15) * k], fill=INK)
        d.rectangle([(l + 190) * k, (y + 18) * k, (l + 190 + max((r - l - 190) * q / peak, 1)) * k, (y + 28) * k], fill='#fff', outline=SLATE, width=2 * k)


def png_stack(d, c, box, k, sans):
    l, t, r, b = box
    import week_viz as V
    rows = c['rows']
    for j, g in enumerate(GRADES):          # the key
        x, y = l + (j % 3) * 172, t + (j // 3) * 26
        d.rectangle([x * k, y * k, (x + 16) * k, (y + 16) * k], fill=GCOL[g])
        d.text(((x + 22) * k, (y + 14) * k), GSHORT[g], font=sans(16 * k, 500), fill=MUTED, anchor='ls')
    t += 66
    row = (b - t) / len(rows)
    for i, (lab, cells) in enumerate(rows):
        y = t + i * row
        d.text((l * k, (y + 18) * k), lab, font=sans(19 * k, 600), fill=INK, anchor='ls')
        tot, x = sum(p for _, p, _ in cells), l
        for g, p, small in cells:
            w = (r - l) * p / tot
            d.rectangle([x * k, (y + 28) * k, (x + w) * k, (y + 62) * k], fill=SLATE if small else GCOL[g])
            if p >= 9 and not small:
                d.text(((x + w / 2) * k, (y + 53) * k), f'{p}%', font=sans(20 * k, 700), fill=INK if g in DARK else '#FFFFFF', anchor='ms')
            x += w


# ---------- the twelve ----------

def chart_q(q, kind, **kw):
    """A chart from one of Educated Guess's finished questions."""
    return {**dict(kind=kind, x=q['x'], v=q['v'], d=q['d'], u=q['u'], e=q.get('e', ''), alt=q['q']), **kw}


def figures(Q):
    """Every figure the page takes from data that moves on after the year, in one record."""
    eng = collections.defaultdict(collections.Counter)
    for r in csv.DictReader(open(os.path.join(ROOT, 'data', 'raw', 'ks4_destinations.csv'), encoding='utf-8')):
        for g in json.loads(r['groups']):
            if len(g[0]) == 1 and g[0][0] < 5:
                eng[g[0][0]][g[2]] += 1
    went = [eng[i].most_common(1)[0][0] for i in range(5)]
    J, I = [json.load(open(os.path.join(ROOT, 'site', 'curriculum', 'data', f'{n}.json'), encoding='utf-8')) for n in ('change', 'index')]
    S = [dict(name=s['name'], dw=s['stages']['all']['dw'], cw=s['stages']['all']['cw']) for s in J['subjects'] if s['key'] != 'rshe']
    return dict(kept=BW.today_london().isoformat(), questions={k: {f: Q[k].get(f) for f in ('x', 'v', 'd', 'u', 'e', 'q', 's', 'l', 'n')} for k in KEYS},
                destinations=went, curriculum=sorted(S, key=lambda s: -s['dw']), draft={f: I['draft'][f] for f in ('release', 'commit_date')})


def twelve(K, recs):
    C, Q = [], K['questions']

    def add(slug, title, chart, read, src, link, cta, when, note=''):
        C.append(dict(slug=slug, title=title, chart=chart, read=read, src=src, link=link, cta=cta, when=when, note=note))

    # 1. report cards each week of the year
    wk = collections.Counter(BW.monday(BW.D(r['pub'])) for r in recs if r['pub'][:4] == str(YEAR))
    w, weeks = dt.date(YEAR, 1, 5), []
    while w.year == YEAR and w <= max(wk):
        weeks.append(w)
        w += dt.timedelta(days=7)
    v = [wk.get(w, 0) for w in weeks]
    tot, big = sum(v), max(range(len(v)), key=lambda i: v[i])
    first = min(r['pub'] for r in recs)
    need(v[big] >= 10 and tot > 1000, 'thousands of report cards')
    lab = [MONTHS[w.month - 1][:3] if (i == 0 or weeks[i - 1].month != w.month) else '' for i, w in enumerate(weeks)]
    add('every-week', f'{tot:,} report cards were published in {YEAR}',
        dict(kind='cols', x=lab, full=[f'Week of {w.day} {MONTHS[w.month - 1]}' for w in weeks], v=v, hi=[big], d=0, alt=f'Report cards published each week of {YEAR}'),
        f'The busiest week was that of {day(weeks[big])}, with {v[big]:,}. The quiet weeks are the school holidays. The first report cards were published in {MONTHS[int(first[5:7]) - 1]} {first[:4]}.',
        f'Ofsted, management information and the reports published each day, read to {day(max(r["pub"] for r in recs))}; the Explorer’s own count',
        BW.BASE, 'See this week’s report cards', 'All year', 'A week runs from Monday by the date each report card was published.')
    # 2. grades in each area, every report card to date
    rows, exp = [], []
    for code, name in BW.AREAS[:6]:
        n = collections.Counter(r['g'].get(code) for r in recs if r['g'].get(code) in GRADES)
        t = sum(n.values())
        cells = [(g, max(1, round(100 * n[g] / t)) if n[g] else 0, 0 < n[g] < 10) for g in GRADES]
        rows.append((name, [z for z in cells if z[1]]))
        exp.append((name, 100 * n['Expected standard'] / t, max(GRADES, key=lambda g: n[g])))
    need(all(m == 'Expected standard' for _, _, m in exp), 'Expected standard is the most common grade in every area')
    lo, hi = min(exp, key=lambda z: z[1]), max(exp, key=lambda z: z[1])
    add('grades', 'Expected standard was the most common grade in every area',
        dict(kind='stack', rows=rows, alt='The share of each grade in six evaluation areas, every report card to date'),
        f'Its share ranged from {r0(lo[1])}% of grades for {lo[0].lower()} to {r0(hi[1])}% for {hi[0].lower()}. The chart counts published grades; it is not a judgement on any school.',
        f'Ofsted report cards published to {day(max(r["pub"] for r in recs))}; the Explorer’s own count', BW.BASE, 'See the grades week by week', 'All year',
        'Every report card since the first. Shares are whole numbers, so a row may not add to exactly 100%.')
    # 3. grades and deprivation
    q = Q['cards-S-ach-low']
    need(q['v'][-1] > 2 * q['v'][0], 'below Expected for achievement is far more common in the most deprived fifth')
    add('deprivation', 'Secondary schools serving the most deprived areas were far more often graded below Expected standard for achievement',
        chart_q(q, 'cols', vals=True, d=0), f"{r0(q['v'][0])}% of secondary schools in the least deprived fifth were graded below Expected standard for achievement, against {r0(q['v'][-1])}% in the most deprived fifth. The chart describes a pattern; it does not say why.", q['s'], '/explorer/areas/#context', 'See grades in context', 'All year', q['n'])
    # 4. holiday fines
    q = Q['fines-hol']
    vals = [z for z in q['v'] if z is not None]
    need(q['v'][-1] == max(vals), 'holiday penalty notices at their highest in the years shown')
    add('fines', f'Penalty notices for term-time holidays were at their highest since at least {q["x"][0]}',
        chart_q(q, 'line', d=0, u='', mark=[q['x'].index('2018/19'), q['v'].index(min(vals))], ticks=[q['x'].index('2018/19')]),
        f'{r0(q["v"][-1])} penalty notices for term-time holidays for every 1,000 pupils in {q["x"][-1]}, against {r0(q["v"][q["x"].index("2018/19")])} in 2018/19 and {r0(min(vals))} in {q["x"][q["v"].index(min(vals))]}, a year of partial school closures.', q['s'], q['l'], 'See penalty notices by region', 'January', q['n'])
    # 5. persistent absence over time
    q = Q['time-S-pa']
    i18, ilast = q['x'].index('2018/19'), len(q['v']) - 1
    peak = max(z for z in q['v'] if z is not None)
    need(q['v'][-1] < q['v'][-2] < peak and q['v'][-1] > 1.4 * q['v'][i18], 'persistent absence falling but well above 2018/19')
    add('persistent', 'Persistent absence in secondary schools fell again, but stayed far above 2018/19',
        chart_q(q, 'line', mark=[i18], ticks=[i18]),
        f'{r1(q["v"][-1]):.1f}% of secondary pupils were persistently absent in {q["x"][-1]}, down from {r1(peak):.1f}% in {q["x"][q["v"].index(peak)]} but against {r1(q["v"][i18]):.1f}% in 2018/19. A pupil is persistently absent who misses a tenth or more of sessions.', q['s'], q['l'], 'See absence over time', 'March', q['n'])
    # 6. absence and free school meals
    q = Q['meals']
    need(all(a < b for a, b in zip(q['v'], q['v'][1:])), 'absence higher at every step of free school meals')
    add('meals', 'Absence was higher at every step as more pupils were eligible for free school meals',
        chart_q(q, 'cols', vals=True), f"In {re.search(r'\d{4}/\d\d', q['s']).group()}, {r1(q['v'][0]):.1f}% of sessions were missed in the fifth of secondary schools with the fewest pupils eligible for free school meals, and {r1(q['v'][-1]):.1f}% in the fifth with the most.", q['s'], q['l'], 'Explore the pattern', 'March', q['n'])
    # 7. after Year 11
    N = ['Further education college', 'School sixth form', 'Sixth-form college', 'Apprenticeship', 'Work']
    v = K['destinations']
    o = sorted(range(5), key=lambda i: -v[i])
    need(o[0] == 0 and v[0] + v[1] + v[2] > 75, 'most went on to a college or sixth form, a college first')
    add('after-year-11', 'Most young people went on to a college or a sixth form after Year 11',
        dict(kind='hbar', x=[N[i] for i in o], v=[v[i] for i in o], d=1, u='%', hi=[0, 1, 2], alt='Where pupils went after Year 11, England'),
        f'{r0(v[0])}% went to a further education college and {r0(v[1])}% to a school sixth form. {r0(v[3])}% started an apprenticeship.',
        'DfE, Key stage 4 destination measures, academic year 2024/25 (provisional), published 15 October 2026', '/working/', 'See it for any school in Show Your Working', 'October',
        'Pupils who finished Year 11 in state-funded mainstream schools in summer 2024, and what they did for at least six months of the following year. The shares do not add to 100%: other education, and pupils with no lasting destination on record, are not shown.')
    # 8. persistent absence by pupil group
    q = Q['gap1-group-S-fsm']
    o = sorted(range(len(q['v'])), key=lambda i: -q['v'][i])
    need(q['x'][o[0]] == 'EHC plan', 'pupils with an EHC plan most often persistently absent')
    add('pupil-groups', 'Pupils with an education, health and care plan were the most often persistently absent',
        dict(kind='hbar', x=[q['x'][i] for i in o], v=[q['v'][i] for i in o], d=1, u='%', hi=[0], alt='Persistent absence by pupil group, secondary schools'),
        f'{r1(q["v"][o[0]]):.1f}% of secondary pupils with an EHC plan missed a tenth or more of sessions, against {r1(q["v"][q["x"].index("No identified SEN")]):.1f}% of pupils with no identified SEN. A pupil can be in more than one group.',
        q['s'], q['l'], 'See pupil groups by area', 'October', 'State-funded secondary schools in England, autumn and spring terms of 2025/26.')
    # 9. results and disadvantage
    q = Q['results']
    need(all(a > b for a, b in zip(q['v'], q['v'][1:])), 'Attainment 8 lower at every step of disadvantage')
    add('results', 'GCSE results were lower at every step as more of a year group was disadvantaged',
        chart_q(q, 'cols', vals=True), f"Attainment 8 at the typical school was {r1(q['v'][0]):.1f} in the fifth with the fewest disadvantaged pupils in the GCSE year group, and {r1(q['v'][-1]):.1f} in the fifth with the most (2025/26, provisional).", q['s'], q['l'], 'Explore every secondary school', 'October', q['n'])
    # 10. the draft curriculum
    S = K['curriculum']
    need(all(s['dw'] > s['cw'] for s in S), 'the draft is longer in every subject')
    x = max(S, key=lambda s: s['dw'] / s['cw'])
    add('curriculum', 'The draft national curriculum was longer than the current one in every subject',
        dict(kind='pair', x=[s['name'] for s in S], a=[s['dw'] for s in S], b=[s['cw'] for s in S], la='Draft (2028)', lb='Current', alt='Words in the statutory statements, draft and current, by subject'),
        f'Counted in words of statutory statements, all key stages together. {x["name"]} grows most: {x["dw"]:,} words against {x["cw"]:,}. A word count measures length only, not difficulty or time in class.',
        f"Draft national curriculum (2028), dataset version {K['draft']['release']} of {day(K['draft']['commit_date'])}; the national curriculum in England, gov.uk", '/curriculum/', 'Open the Curriculum Explorer', 'November',
        'Relationships, sex and health education is left out, because the current version is guidance outside the national curriculum. Vocabulary lists and phonics are left out.')
    # 11. key stage 2
    q = Q['ks2-fsm-rwm']
    need(all(a > b for a, b in zip(q['v'], q['v'][1:])), 'key stage 2 lower at every step of free school meals')
    add('key-stage-2', 'At key stage 2 too, results were lower at every step as more pupils were eligible for free school meals',
        chart_q(q, 'cols', vals=True), f"At the typical school, {r0(q['v'][0])}% of pupils met the expected standard in reading, writing and maths in the fifth with the fewest pupils eligible for free school meals, and {r0(q['v'][-1])}% in the fifth with the most (2025/26).", q['s'], q['l'], 'Find a primary school', 'December', q['n'].replace('state-funded schools', 'state-funded mainstream schools'))
    # 12. the school week
    q = Q['weekday-S-abs']
    need(q['v'].index(max(q['v'])) == 4, 'Friday the most missed day')
    add('fridays', 'Friday was the most missed day of the week in secondary schools',
        dict(chart_q(q, 'cols', vals=True), hi=[4]), f"In 2025/26, {r1(q['v'][4]):.1f}% of secondary sessions were missed on Fridays, against {r1(min(q['v'][:4])):.1f}% to {r1(max(q['v'][:4])):.1f}% from Monday to Thursday.", q['s'], q['l'], 'See the school week, day by day', 'December', q['n'])
    for z in C:
        z['note'] = z['note'].replace(', so your line is not measured there', '').replace(' your ', ' the ').replace('eligible pupils today', 'eligible pupils in January 2026')
        assert not re.search(r'\b(your|draw|guess)\b', z['note'] + z['read'], re.I), 'year: words from the game in ' + z['slug']
    for z in C[3:]:
        z['date'] = pub(z['src'])
        z['from'] = f'Source: DfE, {day(z["date"])}'
    for z in C[:3]:
        z['from'] = 'Source: Ofsted report cards, ' + day('2026-10-06' if z['slug'] == 'deprivation' else max(r['pub'] for r in recs))
    assert '6 October 2026' in C[2]['src'], 'year: the date on the deprivation card'
    assert [z['date'] for z in C[3:]] == sorted(z['date'] for z in C[3:]), 'year: the charts after the first three are not in date order'
    return C


# ---------- the page ----------

def frame(title, desc, canon, image, alt, robots=''):
    t = open(FRAME, encoding='utf-8').read()
    head, rest = t.split('<main id="main">', 1)
    foot = rest.split('</main>', 1)[1]
    for pat, rep in [(r'<title>[^<]*</title>', f'<title>{e(title)} · mrkdltn.com</title>'),
                     (r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(desc)}">'),
                     (r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{ORIGIN}{canon}">'),
                     (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{e(title)}">'),
                     (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{e(desc)}">'),
                     (r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{ORIGIN}{canon}">'),
                     (r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{ORIGIN}{image}">'),
                     (r'<meta property="og:image:type" content="[^"]*">', '<meta property="og:image:type" content="image/png">'),
                     (r'<meta property="og:image:alt" content="[^"]*">', f'<meta property="og:image:alt" content="{e(alt)}">')]:
        head, n = re.subn(pat, lambda m: rep, head, count=1)
        assert n, 'year: the Colophon page has no ' + pat
    head = head.replace('<link rel="stylesheet" href="/assets/site.css">', '<link rel="stylesheet" href="/assets/site.css">\n<link rel="stylesheet" href="/assets/year.css">' + robots, 1)
    foot = foot.replace('</body>', '<script src="/assets/year.js" defer></script>\n</body>', 1)
    return head.replace('<body class="stone">', '<body class="stone yr">', 1) + '<main id="main">\n', foot


def page(C, built, kept):
    title = f'{YEAR} in twelve charts'
    desc = f'The school year in England in {YEAR}, read from the data published this year: report cards, absence, results, destinations and the draft curriculum. Every figure has its source.'
    head, foot = frame(title, desc, BASE, BASE + 'card.png', f'{title}: the school year in England, from mrkdltn.com')
    head = head.replace('</head>', f'<meta name="dcterms.modified" content="{built.isoformat()}">\n<link rel="stylesheet" href="/assets/chartbar.css">\n<link rel="stylesheet" href="/assets/look/look.css">\n</head>', 1)
    foot = foot.replace('<script src="/assets/year.js" defer></script>', '<script src="/assets/chartbar.js" defer></script>\n<script src="/assets/year.js" defer></script>\n<script src="/assets/look/look.js" defer></script>', 1)
    h = [head, f'<div class="band midnight yr-hero"><div class="wrap"><p class="label">mrkdltn.com</p><h1>{YEAR} in twelve charts</h1>'
         f'<p class="yr-dek">The school year in England, read from the data published in {YEAR}. Each chart states what the figures show, with its source and date. None of them names a school or says why.</p>'
         '<ol class="yr-toc">' + ''.join(f'<li><a href="#{c["slug"]}"><span>{i}</span>{e(c["title"])}</a></li>' for i, c in enumerate(C, 1)) + '</ol></div></div>',
         '<div class="wrap yr-body">']
    for i, c in enumerate(C, 1):
        h.append(f'<section class="yr-sheet" id="{c["slug"]}" aria-labelledby="{c["slug"]}-h">'
                 f'<p class="yr-k"><span>{i} of 12</span> · {e(c["when"])}</p><h2 id="{c["slug"]}-h">{e(c["title"])}</h2>'
                 f'<figure class="yr-fig"><figcaption>{e(MEASURE[c["slug"]])}</figcaption>{svg(c["chart"], i)}</figure>'
                 f'<p class="yr-read">{e(c["read"])}</p>'
                 + (f'<p class="yr-note">{e(c["note"])}</p>' if c['note'] else '')
                 + f'<p class="yr-src"><b>Source.</b> {e(c["src"])}.</p>'
                 f'<p class="yr-act"><a class="btn" href="{e(c["link"])}">{e(c["cta"])}</a>'
                 f'<a class="btn quiet" href="{BASE}card-{c["slug"]}.png" download="mrkdltn-{YEAR}-{c["slug"]}.png">Picture (PNG)</a>'
                 f'<button type="button" class="btn quiet yr-copy" data-url="{ORIGIN}{BASE}{c["slug"]}/">Copy link</button>'
                 f'<button type="button" class="btn quiet yr-emb" data-path="/embed{BASE}{c["slug"]}/" data-title="{e(c["title"])}">Embed</button></p></section>')
    h.append(f'<p class="yr-foot">A record of {YEAR}: figures as published by {day(kept)}, and report cards published by the end of the year. Independent of the DfE and Ofsted. '
             'More on how the figures are made in each Explorer’s method section.</p></div>\n</main>')
    return ''.join(h) + foot


def stub(c, n):
    """/year/2026/<slug>/: the chart's own title and picture for LinkedIn, then on to the chart on the page."""
    canon = f'{BASE}{c["slug"]}/'
    head, foot = frame(c['title'], c['read'], canon, f'{BASE}card-{c["slug"]}.png', f'Chart {n} of 12: {c["title"]}', robots='\n<meta name="robots" content="noindex">')
    head = head.replace(f'<link rel="canonical" href="{ORIGIN}{canon}">', f'<link rel="canonical" href="{ORIGIN}{canon}">\n<meta http-equiv="refresh" content="0; url={BASE}#{c["slug"]}">', 1)
    return head + f'<div class="wrap yr-body"><p><a href="{BASE}#{c["slug"]}">{e(c["title"])}</a></p></div>\n</main>' + foot


def embed(c, n):
    """/embed/year/2026/<slug>/: the chart alone, for a frame on someone else's page (Embed, 26 December 2026).
    _headers lets only /embed/ be framed. Same drawing, reading, note and source as the page; mrkdltn.com at the foot."""
    note = f'<p class="yr-note">{e(c["note"])}</p>' if c['note'] else ''
    return ('<!DOCTYPE html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f'<title>{e(c["title"])} · mrkdltn.com</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="{ORIGIN}{BASE}{c["slug"]}/">\n'
            '<base target="_blank">\n<link rel="stylesheet" href="/assets/site.css">\n<link rel="stylesheet" href="/assets/year.css">\n<link rel="stylesheet" href="/assets/embed.css">\n'
            '</head>\n<body class="yr md-emb">\n<main class="md-emb-sheet">\n'
            f'<p class="md-emb-k">{YEAR} in twelve charts · {n} of 12</p>\n<h1 class="md-emb-h">{e(c["title"])}</h1>\n'
            f'<figure class="yr-fig"><figcaption>{e(MEASURE[c["slug"]])}</figcaption>{svg(c["chart"], n)}</figure>\n<p class="yr-read">{e(c["read"])}</p>\n{note}\n<p class="yr-src"><b>Source.</b> {e(c["src"])}.</p>\n'
            f'<p class="md-emb-foot"><a href="{ORIGIN}{BASE}#{c["slug"]}">mrkdltn.com</a> · <a href="{ORIGIN}{BASE}">All twelve charts</a></p>\n'
            '</main>\n<script src="/assets/year.js" defer></script>\n<script src="/assets/embed.js" defer></script>\n</body>\n</html>\n')


def cover(path, C):
    from PIL import Image, ImageDraw
    import week_viz as V
    disp, sans = V._fonts()
    W, H, k = 1200, 630, 2
    im = Image.new('RGB', (W * k, H * k), INK)
    d = ImageDraw.Draw(im)
    d.text((56 * k, 54 * k), 'mrkdltn.com', font=disp(28 * k), fill=IVORY)
    d.text((56 * k, 300 * k), f'{YEAR}', font=disp(170 * k), fill=IVORY, anchor='ls')
    d.text((56 * k, 380 * k), 'in twelve charts', font=disp(60 * k), fill=IVORY, anchor='ls')
    d.text((56 * k, 450 * k), 'The school year in England, read from the data', font=sans(24 * k, 500), fill='#A8B5C8', anchor='ls')
    for i in range(12):          # twelve small sheets
        x, y = 720 + (i % 3) * 140, 60 + (i // 3) * 130
        d.rectangle([x * k, y * k, (x + 116) * k, (y + 104) * k], fill='#FFFFFF')
        d.text(((x + 12) * k, (y + 30) * k), str(i + 1), font=sans(20 * k, 700), fill=BRASS, anchor='ls')
        for j in range(5):
            hgt = 14 + ((i * 7 + j * 11) % 5) * 9
            d.rectangle([(x + 14 + j * 19) * k, (y + 92 - hgt) * k, (x + 28 + j * 19) * k, (y + 92) * k], fill=INK if j == (i % 5) else PALE)
    im.resize((W, H), Image.LANCZOS).save(path, 'PNG', optimize=True)


def main(Q, rc=None, today=None):
    if os.environ.get('YEAR_FREEZE') or not os.path.exists(KEPT):
        K = figures(Q)
        with open(KEPT, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(K, f, ensure_ascii=False, indent=1)
    K = json.load(open(KEPT, encoding='utf-8'))
    recs = [r for r in BW.load(BW.RAW, rc)[0] if r['pub'][:10] <= f'{YEAR}-12-31']
    C = twelve(K, recs)
    os.makedirs(OUT, exist_ok=True)
    built = today or BW.today_london()
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(page(C, built, K['kept']))
    for n, c in enumerate(C, 1):
        os.makedirs(os.path.join(OUT, c['slug']), exist_ok=True)
        with open(os.path.join(OUT, c['slug'], 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(stub(c, n))
        d = os.path.join(EMB, c['slug']); os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(embed(c, n))
        png(c['chart'], os.path.join(OUT, f'card-{c["slug"]}.png'), n, c['title'], c['from'], MEASURE[c['slug']])
    cover(os.path.join(OUT, 'card.png'), C)
    print(f'year in charts: {len(C)} charts, {", ".join(c["slug"] for c in C)}')
    return C

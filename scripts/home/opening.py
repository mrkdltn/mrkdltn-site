"""The home page's opening section: every secondary school with a report card and results, beside its 50 similar schools.

Called by home_data.py on every build. Writes site/assets/home/open.json, one small file that site/assets/look/opening.js
draws twice over from the same dots, as a hill (how far each school is from its 50) and as a map with height, and returns
the figures for the marks in site/index.html, so the sentence above the dots is never typed by hand.

National patterns only. A school's own figures are shown when it is pointed at, as published, with no comment.
"""
import collections
import datetime as dt
import json
import math
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, '..', '..', 'site'))
NAMES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']


def grid(lat, lng):
    """Latitude and longitude to the National Grid (transverse Mercator), good to about 100 m: well inside a dot."""
    r = math.pi / 180; a, b, F = 6377563.396, 6356256.909, .9996012717
    e2, n, f, f0, k = 1 - b * b / a / a, (a - b) / (a + b), lat * r, 49 * r, (lng + 2) * r
    s, c, t = math.sin(f), math.cos(f), math.tan(f); v = a * F / math.sqrt(1 - e2 * s * s)
    rho = a * F * (1 - e2) / (1 - e2 * s * s) ** 1.5; h2, d, q = v / rho - 1, f - f0, f + f0
    M = b * F * ((1 + n + 1.25 * n * n) * d - 3 * n * (1 + n) * math.sin(d) * math.cos(q) + 1.875 * n * n * math.sin(2 * d) * math.cos(2 * q))
    return (400000 + v * c * k + v / 6 * c ** 3 * (v / rho - t * t) * k ** 3,
            -100000 + M + v / 2 * s * c * k * k + v / 24 * s * c ** 3 * (5 - t * t + 9 * h2) * k ** 4)


def simple(r, tol):
    """Douglas and Peucker's rule: drop a point that lies within tol of the line between its neighbours."""
    keep, todo = {0, len(r) - 1}, [(0, len(r) - 1)]
    while todo:
        i, j = todo.pop(); (x, y), (X, Y) = r[i], r[j]; L = math.hypot(X - x, Y - y); far, at = tol, None
        for k in range(i + 1, j):
            d = abs((X - x) * (r[k][1] - y) - (Y - y) * (r[k][0] - x)) / L if L else math.hypot(r[k][0] - x, r[k][1] - y)
            if d > far:
                far, at = d, k
        if at:
            keep.add(at); todo += [(i, at), (at, j)]
    return [r[k] for k in sorted(keep)]


def outline():
    """England's own outline, in units of 100 m. The constituencies' edges do not all meet point for point, so they are painted on squares of 600 m
    and the edge of the paint is followed round: every ring closes, whatever the boundaries do."""
    G = json.load(open(os.path.join(SITE, 'attendance', 'data', 'pcon_geo.json'), encoding='utf-8')); c = 3; W, H = G['w'] // c + 4, G['h'] // c + 4
    im = Image.new('1', (W, H)); dr = ImageDraw.Draw(im)
    for z in G['pcons'].values():
        for q in z['p']:
            dr.polygon([(x / c + 1, y / c + 1) for x, y in zip(q[::2], q[1::2])], fill=1, outline=1)
    px, nxt = im.load(), collections.defaultdict(list)
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if px[x, y]:          # an edge wherever paint meets no paint, always with the paint on the same hand
                for out, a, b in ((px[x, y - 1], (x, y), (x + 1, y)), (px[x + 1, y], (x + 1, y), (x + 1, y + 1)), (px[x, y + 1], (x + 1, y + 1), (x, y + 1)), (px[x - 1, y], (x, y + 1), (x, y))):
                    if not out:
                        nxt[a].append(b)
    rings = []
    while nxt:
        first = p = next(iter(nxt)); ring = [p]
        while True:
            q = nxt[p].pop()
            if not nxt[p]:
                del nxt[p]
            p = q; ring.append(p)
            if p == first:
                break
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2 * (c * G['unit'] / 1000) ** 2
        if area > 12:          # square kilometres: leaves out the smallest islands
            rings.append([round((o + (v - 1) * c * G['unit']) / 100) for z in simple(ring, .9)[:-1] for o, v in ((G['x0'], z[0]), (G['y0'], z[1]))])
    return sorted(rings, key=len, reverse=True)


def main():
    d = json.load(open(os.path.join(SITE, 'explorer', 'data', 'ks4.json'), encoding='utf-8'))['data']; las, rows = {}, []
    for i, u in enumerate(d['urn']):
        g = d['g_ach'][i]
        if g is None or g > 4 or None in (d['a8'][i], d['ss_mean'][i], d['lat'][i], d['lng'][i]):
            continue
        e, n = grid(d['lat'][i], d['lng'][i])
        rows.append([int(u), d['name'][i].replace('\ufffd', 'à'), las.setdefault(d['la'][i], len(las)), d['a8'][i], d['ss_mean'][i], g,
                     d['insp_date'][i][:7], round(e / 100), round(n / 100)])
    with open(os.path.join(SITE, 'assets', 'home', 'open.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'la': list(las), 's': rows, 'o': outline()}, f, ensure_ascii=False, separators=(',', ':'))
    above = sum(r[3] > r[4] for r in rows)
    both = [g for g in range(5) if any(r[3] > r[4] for r in rows if r[5] == g) and any(r[3] < r[4] for r in rows if r[5] == g)]
    lead = 'Every grade has' if len(both) == 5 else f'{len(both)} of the five grades have'
    return {'open-n': f'{len(rows):,}',
            'open-fd': f'{lead} schools on both sides of their 50 similar schools. <span>{above:,} of {len(rows):,} inspected secondary schools had higher results than their 50.</span>',
            'open-to': dt.date.fromisoformat(max(r[6] for r in rows) + '-01').strftime('%B %Y')}

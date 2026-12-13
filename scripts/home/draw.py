"""Educated Guess (first called Draw it yourself): three national patterns a day, each answered by drawing a line before seeing the real one.

The questions come from draw_bank.py. This file gives each its scale, its scoring and its answer in words, and writes
  site/assets/home/draw/index.json      the first day, how many days the calendar runs before it starts again, the questions in all
  site/assets/home/draw/d/<n>.json      the three questions of the calendar's day n (0 is the first day)
  site/assets/home/draw.json            the three first asked, which keep their own addresses (/guess/absence/, meals, results)
  site/assets/home/guess/*.png           share cards: one for the day, one for each of those three. None shows an answer.
  site/assets/home/draw/beat/<s>.png    the card of a link that says "can you beat this score?", one for each score from 0 to 100
read by site/assets/draw.js; the pages that carry the cards are functions/guess/[key].js.

The calendar is data/raw/draw_schedule.csv, committed, so that everyone has the same three on the same day and a build never
changes a day. A question that drops out of the bank is replaced by one the calendar does not use. To draw up a new calendar:
    python3 scripts/home/draw.py --schedule      (it changes every day's questions: only before the game starts, or for a new run)

Scoring: 100 less the average miss, as a share of z, the miss that scores 0. z is twice the average miss of a flat line, so a flat
line scores 50; where the pattern itself is nearly flat, z is at least 15% of the scale and a flat line scores more, as it should. With one value missing, the average of the others takes
the place of the flat line, and z is at least the spread of the figures.
"""
import csv
import json
import os
import sys
import zlib

import draw_bank as D
import findings as F

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
HOME = os.path.join(ROOT, 'site', 'assets', 'home')
OUT, PLAN = os.path.join(HOME, 'draw'), os.path.join(ROOT, 'data', 'raw', 'draw_schedule.csv')
START = '2026-12-13'          # the calendar's day 0; set to the launch day before going live, and never moved after it
FIRST = ('absence', 'meals', 'results')
OPEN = ['weekday-S-abs', 'spread-a8', 'gap1-S-pa-london']          # the first day's three
TOPS = [.4, .8, 1.2, 1.6, 2, 2.4, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 60, 80, 100, 120, 160, 200, 400, 800, 1200, 1600, 2000, 2400, 4000, 6000, 8000, 12000, 16000, 20000]
HITS = [.01, .02, .05, .1, .2, .5, 1, 2, 3, 5, 10, 20, 50, 100, 200]
FIXED = {'absence': 16, 'meals': 20}
WEEK = dict(zip(('Mon', 'Tue', 'Wed', 'Thu', 'Fri'), ('on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday')), **{m[:3]: 'in ' + m for m in F.MONTHS}, **{f'KS{i}': f'at key stage {i}' for i in range(1, 5)})
NTH = {'2nd': 'in the 2nd group', '3rd': 'in the middle group', '4th': 'in the 4th group'}
GRADE = {v: k for k, v in D.GSH.items()}


def show(q, v):
    return F.n0(v) if q['w'] == 'words' else f"{F.r1(v):.1f}{q['u']}" if q['d'] == 1 else F.p2(v) if q['d'] == 2 else f"{int(v + .5 + 1e-9)}{q['u']}"


def place(q, x):
    if x in GRADE:
        return ('where the lowest grade is ' if q['k'].startswith('next-') else 'at ') + GRADE[x]
    if q['e'].startswith('Deprivation'):
        return {'Least': 'in the least deprived fifth', 'Most': 'in the most deprived fifth'}.get(x) or NTH[x]
    return {'Fewest': 'in the schools with the fewest', 'Most': 'in those with the most', 'Smallest': 'in the smallest schools', 'Largest': 'in the largest'}.get(x) or NTH.get(x) or WEEK.get(x) or x


def listed(t):
    """on Monday, Tuesday and Wednesday"""
    w = t[0].split(' ')[0] + ' '
    if len(t) > 1 and all(x.startswith(w) for x in t):
        t = t[:1] + [x[len(w):] for x in t[1:]]
    return ', '.join(t[:-1]) + ' and ' + t[-1] if len(t) > 1 else t[0]


def tell(q):
    """The answer in words, from the figures as they are shown: nothing is called highest that only ties for it."""
    k, g, x = q['kind'], q['g'], q['x']
    if k == 'gap':
        i, s = q['m'], [show(q, v) for v in q['v']]
        up, down, tie = sum(v > q['v'][i] and t != s[i] for v, t in zip(q['v'], s)), sum(v < q['v'][i] and t != s[i] for v, t in zip(q['v'], s)), s.count(s[i]) - 1
        nth = lambda n: {1: '', 2: '2nd ', 3: '3rd '}.get(n, f'{n}th ')
        rank = f"the {nth(up + 1)}highest" if up <= down else f"the {nth(down + 1)}lowest"
        return f"It is {s[i]}{' words' if q['w'] == 'words' else ''}, {'equal to ' if tie else ''}{rank} of the {len(s)} shown."
    pts = [(n, v, show(q, v)) for n, v in list(zip(x, q['v']))[g - 1:] if v is not None]
    a, z, vs = pts[0], pts[-1], [p[1] for p in pts]
    hi, lo = max(pts, key=lambda p: p[1]), min(pts, key=lambda p: p[1])
    both = lambda p: listed([place(q, n) for n, _, s in pts if s == p[2]])
    wide, ends = (hi[1] - lo[1]) / hi[1], abs(z[1] - a[1]) / hi[1]
    flat = wide <= .05 or (wide <= .08 and ends <= .04)
    if k == 'time':
        it = 'The gap' if q['f'] == 'gap' else 'It'
        when = lambda p: listed([n for n, _, s in pts if s == p[2]])
        if hi[2] not in (a[2], z[2]):
            return f"{it} went from {a[2]} in {a[0]} to a high of {hi[2]} in {when(hi)}, and was {z[2]} in {z[0]}."
        if lo[2] not in (a[2], z[2]):
            return f"{it} went from {a[2]} in {a[0]} to a low of {lo[2]} in {when(lo)}, and was {z[2]} in {z[0]}."
        return f"{it} {'was the same at each end, ' + a[2] if a[2] == z[2] else ('rose' if z[1] > a[1] else 'fell') + ' from ' + a[2]} in {a[0]} {'and' if a[2] == z[2] else 'to ' + z[2] + ' in'} {z[0]}."
    if k == 'spread':
        unit = '' if 'Attainment' in q['e'] else '%'
        return f"The largest group is {' and '.join(n + unit for n, _, s in pts if s == hi[2])}, with {hi[2]} of schools."
    if flat and k != 'time':
        return f"There is little pattern: it is between {lo[2]} and {hi[2]} throughout."
    if k == 'week' and sum(p[2] == lo[2] for p in pts) == len(pts) - 1 > 2:
        return f"It is {hi[2]} {place(q, hi[0])} and {lo[2]} on every other day."
    if k == 'week':
        return f"It is highest {both(hi)}, at {hi[2]}, and lowest {both(lo)}, at {lo[2]}."
    up = z[1] > a[1]
    ends = f"from {a[2]} {place(q, a[0])} to {z[2]} {place(q, z[0])}"
    if all(m < n for m, n in zip(vs, vs[1:])) or all(m > n for m, n in zip(vs, vs[1:])):
        return f"It is {'higher' if up else 'lower'} at every step, {ends}."
    inside = [p for p in (hi, lo) if p[2] not in (a[2], z[2])]
    if len(inside) == 2:
        return f"It goes {ends}. It is highest {both(hi)}, at {hi[2]}, and lowest {both(lo)}, at {lo[2]}."
    if len(inside) == 1 and abs(z[1] - a[1]) > .15 * hi[1] and min(abs(inside[0][1] - a[1]), abs(inside[0][1] - z[1])) < .07 * hi[1]:
        return f"It is {'higher' if up else 'lower'} overall, {ends}, though not at every step."
    if a[2] == z[2] or (hi[2] not in (a[2], z[2]) and lo[2] in (a[2], z[2])):
        p, w = (hi, 'highest') if hi[2] not in (a[2], z[2]) else (lo, 'lowest')
        return f"It goes {ends}, and is {w} {both(p)}, at {p[2]}."
    if lo[2] not in (a[2], z[2]):
        return f"It goes {ends}, and is lowest {both(lo)}, at {lo[2]}."
    return f"It is {'higher' if up else 'lower'} overall, {ends}, though not at every step."


def finish(q):
    q = dict(q, v=[None if x is None else round(x, 4) for x in q['v']])
    drawn = [x for x in q['v'][q['g']:] if x is not None]
    if q['w'] == 'points' and q['kind'] != 'gap':
        q['top'] = 90
    else:          # a round number above the answer, by a margin that differs from question to question, so that it gives nothing away
        need = max(x for x in q['v'] if x is not None) * (1.35, 1.7, 2.1)[zlib.crc32(q['k'].encode()) % 3]
        q['top'] = FIXED.get(q['k']) or next(t for t in TOPS if t >= need)
        if q['u'] == '%':
            q['top'] = min(100, q['top'])
        if q['w'] == 'points':
            q['top'] = min(90, q['top'])
    gap = q['kind'] == 'gap'
    if gap:
        rest = [x for i, x in enumerate(q['v']) if i != q['m']]
        drawn, base, wide = [q['v'][q['m']]], sum(rest) / len(rest), max(q['v']) - min(q['v'])
    else:
        base, wide = q['v'][q['g'] - 1], .15 * q['top']
    miss = sum(abs(x - base) for x in drawn) / len(drawn)
    q['z'] = round(max(2 * miss, wide), 4)
    q['fl'] = round(100 * (1 - miss / q['z']))
    q['h'] = max(h for h in HITS if h <= max(.01, .15 * q['z'] if gap else .035 * q['top']))
    one = q['w'].replace('points', 'point').replace('notices', 'notice').replace('words', 'word')
    q['hw'] = 'half a percentage point' if q['h'] == .5 and q['u'] == '%' else f"{q['h']:g} {one if q['h'] == 1 else q['w']}"
    q['a'] = tell(q)
    q['t'] = 'gap' if gap else 'bars' if q['f'] in D.BARS else 'line'
    if q['t'] == 'bars':
        q['how'] = q['how'].replace('Draw the share of schools in each', 'Set the share of schools in each').replace('Draw the', 'Set the')
    if gap:
        q['base'] = round(base, 4)
    if q['f'] == 'spread':          # every school is in one band, so the bars make a whole and the page keeps a running total
        assert abs(sum(q['v']) - 100) < .1, q['k']
        q['all'] = 1
    return {k: q[k] for k in ('k', 'q', 'how', 'x', 'v', 'g', 'top', 'u', 'w', 'd', 'e', 'z', 'fl', 'h', 'hw', 'a', 'n', 's', 'l', 'c', 't', 'm', 'base', 'all') if k in q}


def worth(q):
    """Left out: a question whose figures, as shown, are all the same, and England among the regions."""
    return len({show(q, v) for v in q['v'][q['g'] - 1:] if v is not None}) > 1 and q['k'] not in ('region-P-abs-england', 'region-S-pa-england')


def schedule(Q):
    """Each family spread evenly through the calendar, three families a day."""
    left = [q for q in Q if q['k'] not in OPEN and q['k'] not in FIRST]
    by = {}
    for q in sorted(left, key=lambda q: zlib.crc32(q['k'].encode())):
        by.setdefault(q['f'], []).append(q['k'])
    fam = {q['k']: q['f'] for q in Q}
    look = {q['k']: 'gap' if q['kind'] == 'gap' else 'bars' if q['f'] in D.BARS else k for k, q in ((q['k'], q) for q in Q)}          # at most one of each a day, and any number of lines
    line = [k for _, k in sorted(((i + (zlib.crc32(f.encode()) % 97) / 97) / len(ks), k) for f, ks in by.items() for i, k in enumerate(ks))]
    days = [list(OPEN)]
    while len(line) >= 3:
        d = []
        for k in line:
            if look[k] not in {look[x] for x in d} and fam[k] not in {fam[x] for x in d} and not (fam[k] in {fam[x] for x in days[-1]} and len({fam[x] for x in line}) > 6):
                d.append(k)
            if len(d) == 3:
                break
        if len(d) < 3:
            break
        for k in d:
            line.remove(k)
        days.append(d)
    with open(PLAN, 'w', encoding='utf-8', newline='\n') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['day', 'q1', 'q2', 'q3'])
        w.writerows([i] + d for i, d in enumerate(days))
    print(f'calendar: {len(days)} days; not used: {", ".join(line) or "none"}')


def cards(Q):
    """1200 x 630: the question on midnight, and its chart with the line still to be drawn."""
    from PIL import Image, ImageDraw
    import cards as C
    disp, sans = C.site_meta.fonts()
    daily = dict(Q[0], k='daily', q='Three patterns a day. Make your guess, then see what happened.')
    for q in [daily] + Q:
        im = Image.new('RGB', (C.W, C.H), '#FFFFFF')
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, 560, C.H], fill=C.MIDNIGHT)
        d.rectangle([560, 0, 563, C.H], fill=C.BRASS)
        d.text((44, 50), 'Mark Dalton', font=disp(31), fill=C.IVORY)
        d.text((44, C.FOOT), 'mrkdltn.com/guess', font=sans(22, 500), fill=C.SLATE, anchor='ls')
        size = 54
        while len(C.site_meta.wrap(d, q['q'], disp(size), 470)) > 6:
            size -= 2
        lines = C.site_meta.wrap(d, q['q'], disp(size), 470)
        y = 330 - len(lines) * size * 0.58
        d.text((44, y - 34), 'Educated Guess', font=sans(24, 650), fill=C.BRASS, anchor='ls')
        for ln in lines:
            d.text((44, y), ln, font=disp(size), fill=C.IVORY)
            y += size * 1.16
        l, r, t, b, n = 660, 1140, 70, 500, len(q['x']) - 1
        X, Y = (lambda i: l + (r - l) * i / n), (lambda v: b - (b - t) * v / q['top'])
        a = q['g'] - 1
        d.rectangle([X(a), t, r, b], fill='#F6F3EC')
        for v in ([0, 20, 40, 60, 80] if q['top'] == 90 else [q['top'] * i // 4 for i in range(5)]):
            d.line([l, Y(v), r, Y(v)], fill='#D8DDE5' if v else C.MUTED, width=2)
            d.text((l - 14, Y(v)), f"{v}{q['u']}", font=sans(20, 450), fill=C.MUTED, anchor='rm')
        d.text(((X(a) + r) / 2, t + 24), 'Draw your line here' if X(a) < 750 else 'Draw your line', font=sans(26, 650), fill='#7A5C14', anchor='mm')
        if a:
            d.line([(X(i), Y(q['v'][i])) for i in range(a + 1)], fill=C.MIDNIGHT, width=7, joint='curve')
        d.ellipse([X(a) - 11, Y(q['v'][a]) - 11, X(a) + 11, Y(q['v'][a]) + 11], fill=C.MIDNIGHT)
        for i in sorted({0, a, n}):
            d.text((X(i) + (20 if i == n and not q['e'] else 0), b + 16), q['x'][i], font=sans(20, 450), fill=C.MUTED, anchor='lt' if i == 0 else 'rt' if i == n else 'mt')
        d.text(((l + r) / 2, b + 62), q['e'] or 'Absence in secondary schools, England', font=sans(20, 450), fill=C.MUTED, anchor='mm')
        im.quantize(64).save(os.path.join(OUT, q['k'] + '.png'), 'PNG', optimize=True)


def beat_cards():
    """One card for each score from 0 to 100, for a link that says: can you beat this?"""
    from PIL import Image, ImageDraw
    import cards as C
    disp, sans = C.site_meta.fonts()
    os.makedirs(os.path.join(OUT, 'beat'), exist_ok=True)
    for s in range(101):
        im = Image.new('RGB', (C.W, C.H), C.MIDNIGHT)
        d = ImageDraw.Draw(im)
        d.text((64, 60), 'Mark Dalton', font=disp(31), fill=C.IVORY)
        d.text((64, 232), 'Educated Guess', font=sans(26, 650), fill=C.BRASS, anchor='ls')
        d.text((64, 262), 'Can you', font=disp(104), fill=C.IVORY)
        d.text((64, 372), f'beat {s}?', font=disp(104), fill=C.IVORY)
        d.text((64, C.FOOT), 'Three patterns in England’s schools, every day', font=sans(24, 500), fill=C.SLATE, anchor='ls')
        k, r = 3, 178          # the ring is drawn large and reduced, for a clean edge
        g = Image.new('RGB', (420 * k, 420 * k), C.MIDNIGHT)
        e, b = ImageDraw.Draw(g), [(210 - r) * k, (210 - r) * k, (210 + r) * k, (210 + r) * k]
        e.arc(b, 0, 360, fill='#24364F', width=40 * k)
        if s:
            e.arc(b, -90, -90 + 3.6 * s, fill='#C9A24B' if s >= 75 else '#4E9488' if s >= 50 else '#8A94A6', width=40 * k)
        im.paste(g.resize((420, 420), Image.LANCZOS), (706, 105))
        d.text((916, 312), str(s), font=disp(150), fill=C.IVORY, anchor='mm')
        im.quantize(64).save(os.path.join(OUT, 'beat', f'{s}.png'), 'PNG', optimize=True)


def team_card():
    """The card for an invitation to a team. It names no team: the server never sees which one it is, and a name typed by a
    visitor never goes on a card. The table is a drawing and gives no scores."""
    from PIL import Image, ImageDraw
    import cards as C
    disp, sans = C.site_meta.fonts()
    im = Image.new('RGB', (C.W, C.H), C.MIDNIGHT)
    d = ImageDraw.Draw(im)
    d.text((64, 60), 'Mark Dalton', font=disp(31), fill=C.IVORY)
    d.text((64, 232), 'Educated Guess', font=sans(26, 650), fill=C.BRASS, anchor='ls')
    d.text((64, 262), 'Join my', font=disp(104), fill=C.IVORY)
    d.text((64, 372), 'team', font=disp(104), fill=C.IVORY)
    d.text((64, C.FOOT), 'Three questions a day about England’s schools. Who comes closest?', font=sans(24, 500), fill=C.SLATE, anchor='ls')
    for i, (w, c) in enumerate(((440, '#C9A24B'), (372, '#4E9488'), (318, '#4E9488'), (214, '#8A94A6'))):
        y = 132 + 92 * i
        d.text((646, y + 28), str(i + 1), font=disp(46), fill=C.IVORY, anchor='mm')
        d.rectangle([690, y, 690 + 446, y + 56], fill='#24364F')
        d.rectangle([690, y, 690 + w, y + 56], fill=c)
    im.quantize(64).save(os.path.join(OUT, 'team.png'), 'PNG', optimize=True)


def save(path, o):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(o, f, ensure_ascii=False, separators=(',', ':'))


def main(ks4, rc, plan=False):
    """After findings.main: some questions take their figures from the findings."""
    Q = [q for q in D.build(ks4, rc) if worth(q)]
    if plan:
        schedule(Q)
    by = {q['k']: finish(q) for q in Q}
    with open(PLAN, encoding='utf-8') as f:
        days = [[r['q1'], r['q2'], r['q3']] for r in csv.DictReader(f)]
    used = {k for d in days for k in d}
    spare, gone = [k for k in by if k not in used and k not in FIRST], 0
    os.makedirs(os.path.join(OUT, 'd'), exist_ok=True)
    for i, d in enumerate(days):
        for j, k in enumerate(d):
            if k not in by:
                gone += 1
                d[j] = spare.pop(0) if spare else FIRST[gone % 3]
                print(f'  draw: day {i}: {k} has dropped out of the data; {d[j]} takes its place')
        save(os.path.join(OUT, 'd', f'{i}.json'), [by[k] for k in d])
    save(os.path.join(OUT, 'index.json'), {'start': START, 'days': len(days), 'n': len(by)})
    first = [by[k] for k in FIRST]
    save(os.path.join(HOME, 'draw.json'), first)
    cards(first)
    beat_cards()
    team_card()
    print(f'educated guess: {len(by)} questions, {len(days)} days of three')
    return by


if __name__ == '__main__':
    def cols(p):
        j = F.J('site/explorer/data/' + p)
        return [{c: ('' if j['data'][c][i] is None else j['codes'][c][j['data'][c][i]] if c in j['codes'] else str(j['data'][c][i])) for c in j['cols']} for i in range(j['n'])]
    os.chdir(ROOT)
    a, b = cols('ks4.json'), cols('rc.json')
    F.OUT = os.devnull
    F.main(a, b)
    main(a, b, '--schedule' in sys.argv)

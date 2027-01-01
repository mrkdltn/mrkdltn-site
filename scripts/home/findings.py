#!/usr/bin/env python3
"""The home page's findings: several hundred short statements worked out from the Explorers' own data on every build, one
shown to each visitor per visit (site/assets/finding.js), each with a link to the place in a tool where it can be read.

Called by scripts/home/home_data.py, after the Explorers' data is built. Writes site/assets/home/findings.json.

Rules, kept here in code so that a new data release cannot break them:
- A sentence is written only if the figures behind it pass the test beside it (a fall is a fall, a lead is a lead). When the
  data stops supporting a statement, it drops out of the next build.
- Comparisons and ranks are made on unrounded figures; a figure is rounded once, when written. A difference is rounded from
  the unrounded values (as on the Attendance Explorer).
- No school or trust is ever named. A local authority or county is named only for lower absence, for a fall or for a narrow
  gap: the front page does not single one out for the opposite. A local authority needs ten schools of the phase.
- A lead or a lowest place must still show once the figures are rounded; no finding rests on a tie. A share that differs
  between groups of report cards must pass a two-proportion test (z of 2 or more). No percentage of report cards rests on
  fewer than 30 schools, and no finding on fewer than 10 schools counted.
- Every sentence is also drawn on a share card and may be read alone, months later: it says when, who is counted, and nothing
  that only the line of context puts right. Where the figure shown large is a change, it carries a sign.
- 'Typical' always means the median school.
- Nothing is worded as a cause or a judgement.
- Keys (k) are steady from build to build: the visitor's browser remembers them, and /?f=<key> opens one.

Each record: k key, g family (visits running never show the same family twice), n tool, b the figure, t the finding, d a line
of context, v bars [[label, value, shown, marked]], s source, u link, c the link's words.
"""
import collections
import csv
import datetime
import json
import os
import re
import statistics
import sys
from html import escape
from urllib.parse import quote

OUT = 'site/assets/home/findings.json'
ATT, OFS, CUR, VER = 'Attendance Explorer', 'Ofsted Explorer', 'Curriculum Explorer', 'Verbatim'
MONTHS = 'January February March April May June July August September October November December'.split()
F, SEEN = [], set()
COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
med = statistics.median


def J(p):
    return json.load(open(p, encoding='utf-8'))


def rows(p):
    return csv.DictReader(open(p, encoding='utf-8', newline=''))


def day(iso):
    y, m, d = map(int, iso.split('-'))
    return f'{d} {MONTHS[m - 1]} {y}'


def r1(x):
    """One decimal place, halves away from zero, as the Explorers' pages round."""
    return (1 if x >= 0 else -1) * int(abs(x) * 10 + 0.5 + 1e-9) / 10


def d1(x):
    return f'{r1(x):.1f}'


def p1(x):
    return d1(x) + '%'


def p2(x):
    return f'{x:.2f}%'


def p0(x):
    return f'{int(x + 0.5 + 1e-9)}%'


def share(x):
    """A whole-number share that never rounds a small one to nought."""
    return 'fewer than 1%' if 0 < x < 1 else p0(x)


def pts(x):
    v = r1(abs(x))
    return f'{v:.1f} percentage point' + ('' if v == 1 else 's')


def n0(x):
    return f'{x:,}'


def cap(s):
    return s[0].upper() + s[1:]


def yr(y):
    y = int(y)
    return f'{y}/{(y + 1) % 100:02d}'


def bars(items, fmt, mark=None):
    """[(label, value)] to chart rows; `mark` is the label of the one the sentence is about."""
    return [[l, round(v, 3), fmt(v), l == mark] for l, v in items]


def differ(h1, n1, h2, n2):
    """Two shares of counts far enough apart not to be chance (z of 2 or more)."""
    q = (h1 + h2) / (n1 + n2)
    se = (q * (1 - q) * (1 / n1 + 1 / n2)) ** 0.5
    return se > 0 and abs(h1 / n1 - h2 / n2) / se >= 2


def add(k, g, tool, big, title, text, src, url, cta, v=None):
    assert k not in SEEN, k
    SEEN.add(k)
    if g in ('place', 'placegap', 'thisyear', 'region', 'poverty', 'groups'):
        x = [float(z) for z in re.findall(r'(\d+\.\d)%', text)[:2]]
        z = re.search(r'(\d+\.\d) percentage point', title + ' ' + (text if g != 'region' else '')) or re.match(r'[−+](\d+\.\d) pts$', big)
        if len(x) == 2 and z and 0.05 < abs(abs(x[0] - x[1]) - float(z[1])) < 0.15:
            text += ' The difference is taken before rounding.'
    F.append({'k': k, 'g': g, 'n': tool, 'b': big, 't': title, 'd': text, 's': src, 'u': url, 'c': cta, 'v': v or []})


PH = {'P': 'primary', 'S': 'secondary', 'X': 'special'}
WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
ENG = 'E92000001'


def rn(n):
    """A region's name in a sentence."""
    return n if n in ('London', 'Yorkshire and The Humber') else 'the ' + n


# ---------- attendance this year and last, from the DfE's fortnightly data ----------
_size = None


def la_sizes():
    global _size
    if _size is None:
        _size = collections.Counter((r['la'], r['phase']) for r in rows('data/raw/attendance/schools.csv') if r['open'] == '1')
    return _size


def kept_days(y0):
    """England's days with four-fifths of the year's usual sessions, by phase (build_attendance.full_days)."""
    sys.path.insert(0, 'scripts')
    import build_attendance as A
    e = A.load(f'data/raw/attendance/pulse_{y0}.csv')[ENG]
    return {p: A.full_days(e[p]) for p in 'PSX'}


def in_year():
    P = J('site/attendance/data/pulse.json')
    y0, y1 = P['years'][-2:]
    src = f"DfE, Pupil attendance in schools, {yr(y0)}, school days added up, without those when few schools were open"
    raw = collections.defaultdict(dict)
    for r in rows(f'data/raw/attendance/pulse_{y0}.csv'):
        if r['code'] == ENG or r['code'].startswith('E12'):
            raw[(r['code'], r['phase'])][r['date']] = r
    kept = kept_days(y0)

    def by_day(code, p, col):
        t = [[0, 0] for _ in WD]
        for d, r in raw[(code, p)].items():
            i = datetime.date.fromisoformat(d).weekday()
            if d in kept[p] and i < 5 and int(r['poss'] or 0):
                t[i][0] += int(r[col] or 0)
                t[i][1] += int(r['poss'])
        return [100 * a / b for a, b in t]

    what = {'abs': 'absence', 'ill': 'absence for illness', 'hol_u': 'unauthorised holiday absence', 'unauth': 'unauthorised absence'}
    for p in 'PSX':
        for col, w in what.items():
            v = by_day(ENG, p, col)
            hi, lo = max(range(5), key=v.__getitem__), min(range(5), key=v.__getitem__)
            f = p2 if v[hi] < 1.5 else p1
            if v[hi] < 1.15 * v[lo] or (p, col) == ('P', 'unauth'):
                continue
            add(f'weekday-{p}-{col}', 'weekday', ATT, f(v[hi]), f'{cap(w)} in {PH[p]} schools peaks on a {WD[hi]}.',
                f'{f(v[hi])} of sessions on {WD[hi]}s in {yr(y0)}, against {f(v[lo])} on {WD[lo]}s.', src,
                f'/attendance/areas/?tab=weeks#area={ENG}&phase={p}', 'See the school week, day by day', bars(list(zip(WD, v)), f, WD[hi]))
    gap = {}
    for a in P['areas']:
        if a['l'] == 'region':
            v = by_day(a['c'], 'S', 'abs')
            gap[a['n']] = (v[4] - v[2], v[4], v[2], a['c'])
    o = sorted(gap, key=lambda n: -gap[n][0])
    for tag, n, w in (('most', o[0], 'widest'),):
        g, fr, we, c = gap[n]
        if g > 0:
            add(f'friday-region-{tag}', 'weekday', ATT, d1(g) + ' pts', f'The gap between Fridays and midweek is {w} in {rn(n)}.',
                f'In secondary schools there, {p1(fr)} of sessions were missed on Fridays in {yr(y0)} and {p1(we)} on Wednesdays.', src,
                f'/attendance/areas/?tab=weeks#area={c}&phase=S', f'See the week in {rn(n)}', bars([(x, gap[x][0]) for x in o], d1, n))
    to, pub = day(P['release']['to']), f"DfE, Pupil attendance in schools, published {day(P['release']['published'])}"
    for p in 'PSX':
        a, b = P['ytd'][ENG][str(y1)][p], P['ytd'][ENG][str(y0)][p]
        for col, w in what.items():
            x, z = a[col] / 100, b[col] / 100
            f = p2 if max(x, z) < 1.5 else p1
            ch = f(abs(x - z))[:-1]
            if f(x) != f(z) and abs(x - z) >= 0.05 and (col == 'abs' or abs(x - z) > 0.03 * z):
                add(f'ytd-{p}-{col}', 'thisyear', ATT, ('−' if x < z else '+') + ch + ' pts', f"Up to {to}, {w} in {PH[p]} schools was {'lower' if x < z else 'higher'} than a year earlier.",
                    f'{f(x)} of sessions missed this school year, against {f(z)} at the same point last year.', pub,
                    f"/attendance/areas/?tab={'reasons' if col in ('ill', 'hol_u') else 'overview'}#area={ENG}&phase={p}", 'Follow this year',
                    bars([('Last year', z), ('This year', x)], f, 'This year'))

    def moved(code, p):
        u, w = P['ytd'][code][str(y1)].get(p), P['ytd'][code][str(y0)].get(p)
        return (u['abs'] / 100, w['abs'] / 100) if u and w else None
    size = la_sizes()
    for p in 'PS':
        R = {a['n']: moved(a['c'], p) + (a['c'],) for a in P['areas'] if a['l'] == 'region'}
        n = min(R, key=lambda q: R[q][0] - R[q][1])
        x, z, c = R[n]
        down = sum(v[0] < v[1] for v in R.values())
        if z - x > 0.05 and p1(x) != p1(z):
            add(f'ytd-region-{p}', 'thisyear', ATT, '−' + d1(z - x) + ' pts', f'{cap(rn(n))} had the largest fall of any region in {PH[p]} absence up to {to}.',
                f"Down from {p1(z)} at the same point last year to {p1(x)}. It fell in {'every region' if down == 9 else f'{COUNT[down]} of the nine regions'}.", pub,
                f'/attendance/areas/?tab=areas#area={c}&phase={p}', f'See {rn(n)} this year', bars([('Last year', z), ('This year', x)], p1, 'This year'))
        every = [(a['n'], a['c']) + moved(a['c'], p) for a in P['areas'] if a['l'] == 'la' and moved(a['c'], p)]          # the page's own count takes in every one
        L = [t for t in every if size[(t[1], p)] >= 10]
        L.sort(key=lambda t: t[2] - t[3])
        fell = sum(t[2] < t[3] for t in every)
        for n, c, x, z in L[:6]:
            if z - x >= 0.3:
                add(f'ytd-la-{p}-{c}', 'placenow', ATT, '−' + d1(z - x) + ' pts', f'{n} is among the places where {PH[p]} absence had fallen most by {to}, compared with a year earlier.',
                    f'{p1(x)} of sessions missed this school year, against {p1(z)} at the same point last year. It is lower in {fell} of the {len(every)} local authorities compared.', pub,
                    f'/attendance/areas/#area={c}&phase={p}', f'Follow {n}', bars([('Last year', z), ('This year', x)], p1, 'This year'))


# ---------- attendance: the long view, regions, poverty, pupil groups, grades ----------
MEAS = (('abs', 0, 'overall absence', 'of sessions missed'), ('pa', 2, 'persistent absence', 'of pupils missing a tenth or more of sessions'),
        ('sev', 4, 'severe absence', 'of pupils missing half or more of sessions'))


def attendance_long(B, T):
    last, base, ys = str(B['fy_last']), '2018', T['fy']
    jl, jb = ys.index(last), ys.index(base)
    full = f"DfE, Absence rates by school level, {yr(last)}, published {day(B['release']['full_year']['published'])}"
    U = '/attendance/patterns/'
    place = ['lowest', 'second lowest', 'third lowest', 'fourth lowest', 'middle', 'fourth highest', 'third highest', 'second highest', 'highest']
    for p in 'PSX':
        E, R = T['regions'][p]['England'], {n: v for n, v in T['regions'][p].items() if n != 'England'}
        for m, i, w, unit in MEAS:
            s = {y: E[j][i] / 100 for j, y in enumerate(ys)}
            a, b = s[base], s[last]
            rise = b / a
            ttl = (f'{cap(w)} in {PH[p]} schools in {yr(last)} was {d1(rise)} times what it was before the pandemic.' if rise >= 1.25 else
                   f"{cap(w)} in {PH[p]} schools in {yr(last)} was {'still above' if b > a else 'back below'} its level before the pandemic.")
            add(f'long-{p}-{m}', 'long', ATT, f'{d1(rise)}×' if rise >= 1.25 else p1(b), ttl, f'{p1(b)} {unit} in {yr(last)}, against {p1(a)} in {yr(base)}.', full,
                U + '?tab=time', 'See the years side by side', bars([(yr(y), s[y]) for y in ys if int(y) >= 2016], p1, yr(last)))
            pk = max(ys, key=s.get)
            if int(pk) > 2020 and pk != last and s[pk] - b > 0.1 and b > a:
                back = 100 * (s[pk] - b) / (s[pk] - a)
                add(f'recover-{p}-{m}', 'long', ATT, p0(back), f'{cap(w)} in {PH[p]} schools had come {p0(back)} of the way back from its peak to its {yr(base)} level by {yr(last)}.',
                    f'From {p1(a)} in {yr(base)} it rose to {p1(s[pk])} in {yr(pk)}, and stood at {p1(b)} in {yr(last)}.', full, U + '?tab=time', 'See the years side by side',
                    bars([(yr(base), a), (yr(pk), s[pk]), (yr(last), b)], p1, yr(last)))
            elif pk == last and i == 4 and B['bench']['E'][p]['2025AS'][4] > B['bench']['E'][p]['2024AS'][4]:          # not if the newer, two-term figures have turned
                add(f'peak-{p}-{m}', 'long', ATT, p1(b), f'{cap(w)} in {PH[p]} schools in {yr(last)} was the highest since this series began.', f'{p1(b)} {unit} in {yr(last)}. In {yr(ys[0])}, the first year, it was {p1(s[ys[0]])}.', full,
                    U + '?tab=time', 'See the years side by side', bars([(yr(y), s[y]) for y in ys], p1, yr(last)))
            now, was = {n: R[n][jl][i] / 100 for n in R}, {n: R[n][jb][i] / 100 for n in R}
            o, ow, ch = sorted(now, key=now.get), sorted(was, key=was.get), {n: now[n] - was[n] for n in R}
            if p1(now[o[0]]) != p1(now[o[1]]):
              add(f'region-low-{p}-{m}', 'region', ATT, p1(now[o[0]]), f'{cap(rn(o[0]))} had the lowest {w} of any region in {PH[p]} schools in {yr(last)}.',
                f'{p1(now[o[0]])} {unit} in {yr(last)}. The highest of the nine regions is at {p1(now[o[-1]])}.' + (f' In {yr(base)} the lowest was {rn(ow[0])}.' if ow[0] != o[0] else ''),
                full, U + '?tab=regions', 'Compare the regions', bars([(n, now[n]) for n in o], p1, o[0]))
            c = min(ch, key=ch.get)
            if ch[c] > 0 and m != 'sev':
                add(f'region-rise-{p}-{m}', 'region', ATT, '+' + d1(ch[c]) + ' pts', f'By {yr(last)} no region was back to its {yr(base)} level of {w} in {PH[p]} schools.',
                    f'{cap(rn(c))} was closest, {pts(ch[c])} above. Across England the rise is {pts(b - a)}.', full, U + '?tab=regions', 'Compare the regions',
                    bars([(n, ch[n]) for n in sorted(ch, key=ch.get)], lambda x: '+' + d1(x), c))
            for n in R:
                q0, q1 = ow.index(n), o.index(n)
                alone = all(sum(p1(t[z]) == p1(t[n]) for z in R) == 1 for t in (now, was))          # no place in an order that rests on a tie
                if q0 - q1 >= 3 and p != 'X' and alone:
                    add(f"region-move-{p}-{m}-{re.sub('[^a-z]+', '-', n.lower())}", 'region', ATT, f'{q0 + 1} → {q1 + 1}',
                        f'{cap(rn(n))} went from {place[q0]} to {place[q1]} of the nine regions for {w} in {PH[p]} schools between {yr(base)} and {yr(last)}.',
                        f'{p1(was[n])} in {yr(base)} and {p1(now[n])} in {yr(last)}. England went from {p1(a)} to {p1(b)}.', full, U + '?tab=regions', 'Compare the regions',
                        bars([(x, now[x]) for x in o], p1, n))
    five = ['Fewest', '2nd', '3rd', '4th', 'Most']
    for p in 'PS':
        g = T['gradient'][p]['rate']
        for m, i, w, unit in MEAS:
            v, u = [r[jl][i] / 100 for r in g], [r[jb][i] / 100 for r in g]
            if all(v[x] < v[x + 1] for x in range(4)):
                add(f'fsm-{p}-{m}', 'poverty', ATT, f'{d1(v[4] / v[0])}×', f'{cap(PH[p])} schools with more pupils eligible for free school meals have higher {w}, at every step from fewest to most.',
                    f'Schools in five equal groups: {p1(v[0])} {unit} where fewest are eligible, {p1(v[4])} where most are, in {yr(last)}.', full, U + '?tab=overview', 'Explore the pattern',
                    bars(list(zip(five, v)), p1, 'Most'))
            gn, gw = v[4] - v[0], u[4] - u[0]
            if abs(gn - gw) > 0.2:
                add(f'fsmgap-{p}-{m}', 'poverty', ATT, d1(gn) + ' pts', f"The gap in {w} between the {PH[p]} schools with most and fewest pupils eligible for free school meals {'widened' if gn > gw else 'narrowed'} between {yr(base)} and {yr(last)}.",
                    f'It was {pts(gw)} in {yr(base)} and {pts(gn)} in {yr(last)}, comparing the top and bottom fifths of schools. Schools are grouped by their share of eligible pupils today.', full, U + '?tab=overview', 'Explore the pattern',
                    bars([(yr(base), gw), (yr(last), gn)], d1, yr(last)))


def pupil_groups(G):
    per = G['release']
    src = f"DfE, {per['title']}, {per['release'][-7:]}, published {day(per['published'])}"
    lab = {'fsm': ('pupils eligible for free school meals', 'nfsm', 'other pupils', 'Free school meals', 'Not eligible'),
           'ehcp': ('pupils with an education, health and care plan', 'nosen', 'pupils with no identified SEN', 'EHC plan', 'No SEN'),
           'sen': ('pupils on SEN support', 'nosen', 'pupils with no identified SEN', 'SEN support', 'No SEN')}
    nm = {'A': 'all schools', 'P': 'primary schools', 'S': 'secondary schools'}
    for p in 'PS':
        e = G['england'][p]
        for k, (who, o, other, l1, l2) in lab.items():
            url = f'/attendance/group/?k=a&id=E08000025&tab=pupils&g={k}' + (f'&phase={p}' if p != 'A' else '')
            for i, m, w, unit in ((0, 'abs', 'absence', 'of sessions'), (1, 'pa', 'persistent absence', 'of pupils'), (2, 'sev', 'severe absence', 'of pupils')):
                a, b = e[k]['2025AS'][i] / 100, e[o]['2025AS'][i] / 100
                add(f'group-{p}-{k}-{m}', 'groups', ATT, f'{d1(a / b)}×', f'{cap(w)} among {who} is {d1(a / b)} times that of {other}.' if p == 'A' else f'In {nm[p]}, {w} among {who} is {d1(a / b)} times that of {other}.',
                    f'{p1(a)} {unit} against {p1(b)}, over the autumn and spring terms of 2025/26.', src, url, 'See pupil groups, with Birmingham as an example', bars([(l1, a), (l2, b)], p1, l1))
                if i < 2 and p != 'A':
                    g0, g1 = (e[k]['2018AS'][i] - e[o]['2018AS'][i]) / 100, a - b
                    if abs(g1 - g0) > 0.3:
                        add(f'groupgap-{p}-{k}-{m}', 'groups', ATT, d1(g1) + ' pts', f"The gap in {w} between {who} and {other} has {'grown' if g1 > g0 else 'shrunk'} in {nm[p]}.",
                            f'It was {pts(g0)} in the autumn and spring of 2018/19 and {pts(g1)} in 2025/26.', src, url, 'See pupil groups, with Birmingham as an example',
                            bars([('2018/19', g0), ('2025/26', g1)], d1, '2025/26'))


GN = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']


def by_grade(T, two):
    for p in 'PSX':
        for m, w in (('abs', 'absence'), ('pa', 'persistent absence')):
            g = [(n, x[m][1] / 100) for n, x in zip(GN, T['grades'][p]) if m in x and x['n'] >= 30]
            if len(g) >= 3 and all(g[i][1] < g[i + 1][1] for i in range(len(g) - 1)):
                add(f'grade-{p}-{m}', 'grades', ATT, p1(g[0][1]), f'In {PH[p]} schools, {w} is higher at each step down Ofsted’s attendance and behaviour grades.',
                    f'The typical school graded {g[0][0]} has {p1(g[0][1])}; the typical one graded {g[-1][0]} has {p1(g[-1][1])}. Grades given to fewer than 30 schools are left out. The grade covers behaviour too, and inspectors see absence figures.',
                    f"{two}; Ofsted grades to {day(T['grades_to'])}", '/attendance/patterns/?tab=overview', 'See the spread in each grade', bars(g, p1, g[0][0]))


def contexts(two):
    """Absence in five equal groups of schools, lined up by what the school census says about them."""
    ph = {r['urn']: r['phase'] for r in rows('data/raw/attendance/schools.csv') if r['open'] == '1'}
    cx = {r['urn']: r for r in rows('data/raw/attendance/school_context.csv')}
    S = {r['urn']: [int(r['missed'] or 0), int(r['poss'] or 0), int(r['pa_n'] or 0), int(r['enrol'])] for r in rows('data/raw/attendance/school_absence.csv')
         if r['period'] == '2025AS' and r['urn'] in ph and int(r['enrol'] or 0) >= 10}
    src, U = two + '; school census, January 2026', '/attendance/patterns/?tab=overview'

    def pool(us):
        a = [sum(S[u][i] for u in us) for i in range(4)]
        return 100 * a[0] / a[1], 100 * a[2] / a[3]
    FS = {'pupils': ('size', 'in larger schools', ('Smallest', 'Largest')),
          'sen_pct': ('the share of pupils on SEN support', 'where more pupils are on SEN support', ('Lowest', 'Highest')), 'ehcp_pct': ('the share of pupils with an EHC plan', 'where more pupils have an EHC plan', ('Lowest', 'Highest'))}
    term = 'over the autumn and spring terms of 2025/26'
    for p in 'PS':
        us = [u for u in S if ph[u] == p]
        inc = [u for u in us if u in cx]
        for f, (w, where, (l1, l5)) in FS.items():
            o = sorted((u for u in inc if cx[u][f] != ''), key=lambda u: (float(cx[u][f]), u))
            q = [pool(o[len(o) * i // 5:len(o) * (i + 1) // 5]) for i in range(5)]
            for i, m, nm in ((0, 'abs', 'absence'), (1, 'pa', 'persistent absence')):
                v = [x[i] for x in q]
                steps = all(v[j] < v[j + 1] for j in range(4)) or all(v[j] > v[j + 1] for j in range(4))
                d, B = v[4] - v[0], bars(list(zip([l1, '2nd', '3rd', '4th', l5], v)), p1, l5)
                low, high = f'the {l1.lower()} fifth', f'the {l5.lower()} fifth'
                if i == 1 and abs(d) >= 1.5:
                    add(f'ctx-{p}-{f}-{m}', 'context', ATT, p1(v[4]), f"{cap(nm)} in {PH[p]} schools is {'higher' if d > 0 else 'lower'} {where}{', at every step' if steps else ''}.",
                        f'Lined up by {w}, {high} of schools has {p1(v[4])} and {low} {p1(v[0])}, {term}. Nothing else is held constant.', src, U, 'Plot it yourself', B)
                elif i == 0 and abs(d) < 0.3:
                    add(f'ctx-{p}-{f}-{m}', 'context', ATT, d1(abs(d)) + ' pts', (f'The smallest and largest {PH[p]} schools have much the same absence.' if f == 'pupils' else f'{cap(PH[p])} schools with the lowest and highest {w[4:]} have much the same absence.'),
                        f'{p1(v[0])} in {low} of schools and {p1(v[4])} in {high}, {term}.', src, U, 'Plot it yourself', B)
        a, b = [pool([u for u in inc if cx[u]['rural'] == z]) for z in '10']
        for i, m, nm in ((0, 'abs', 'absence'), (1, 'pa', 'persistent absence')):
            if i == 1 and abs(a[i] - b[i]) >= 1:
                add(f'rural-{p}-{m}', 'context', ATT, p1(a[i]), f"Rural {PH[p]} schools have {'lower' if a[i] < b[i] else 'higher'} {nm} than urban ones.", f'{p1(a[i])} against {p1(b[i])}, {term}. Nothing else is held constant.', src, U,
                    'Plot it yourself', bars([('Rural', a[i]), ('Urban', b[i])], p1, 'Rural'))
        pa = sorted(100 * S[u][2] / S[u][3] for u in us)
        mid, lo, hi = med(pa), pa[len(pa) // 4], pa[3 * len(pa) // 4]
        T, tc = '/attendance/patterns/?tab=time', 'See how schools spread'
        add(f'spread-{p}', 'spread', ATT, p1(mid), f'In the typical {PH[p]} school, {p1(mid)} of pupils are persistently absent.', f'They missed a tenth or more of sessions, {term}. Half of all {PH[p]} schools fall between {p1(lo)} and {p1(hi)}.', two, T, tc,
            bars([('A quarter are below', lo), ('Typical school', mid), ('A quarter are above', hi)], p1, 'Typical school'))
        for cut in ((10, 20) if p == 'P' else (15, 30)):
            n = sum(x < cut for x in pa)
            add(f'below-{p}-{cut}', 'spread', ATT, share(100 * n / len(pa)), f'In {share(100 * n / len(pa))} of {PH[p]} schools, under {cut}% of pupils are persistently absent.', f'{n0(n)} of {n0(len(pa))} schools, {term}.', two, T, tc)
        sh = sorted((S[u][2] for u in us), reverse=True)
        run = j = 0
        while run * 2 < sum(sh):
            run += sh[j]
            j += 1
        add(f'half-{p}', 'spread', ATT, p0(100 * j / len(sh)), f'Half of all persistently absent {PH[p]} pupils are in {p0(100 * j / len(sh))} of schools.',
            f'{n0(j)} of {n0(len(sh))} schools, {term}. Large schools count for more here, so this shows where pupils are, not how schools are doing.', two, T, tc)


def kinds(B, two):
    term = 'over the autumn and spring terms of 2025/26'
    for p in 'PSX':
        o = B['bench']['E'][p]
        a, (ill, _) = o['2025AS'], B['kinds']['E'][p]
        tot, U = a[0], f'/attendance/areas/?tab=reasons#area={ENG}&phase={p}'
        for k, x, w, l in (('ill', ill, f'Illness accounts for {p0(100 * ill / tot)} of absence in {PH[p]} schools.', 'Illness'),
                           ('unauth', a[1], f'{p0(100 * a[1] / tot)} of absence in {PH[p]} schools is unauthorised.', 'Unauthorised')):
            add(f'{k}-{p}', 'kinds', ATT, p0(100 * x / tot), w, f'{p1(x / 100)} of sessions, out of {p1(tot / 100)} missed for any reason, {term}.', two, U, 'See every reason',
                bars([(l, x / 100), ('All other absence', (tot - x) / 100)], p1, l))
        x, y = 100 * o['2024'][1] / o['2024'][0], 100 * o['2018'][1] / o['2018'][0]
        if abs(x - y) >= 1:
            add(f'unauthshare-{p}', 'kinds', ATT, p0(x), f"Unauthorised absence is a {'larger' if x > y else 'smaller'} part of absence in {PH[p]} schools than before the pandemic.", f'It made up {p0(y)} of all absence in 2018/19 and {p0(x)} in 2024/25.',
                f"DfE, Absence rates by school level, 2024/25, published {day(B['release']['full_year']['published'])}", U, 'See every reason', bars([('2018/19', y), ('2024/25', x)], p0, '2024/25'))


def places(B, G, two):
    """Local authorities and counties, only ever for lower absence, a fall or a narrow gap."""
    size, E, en = la_sizes(), B['bench']['E'], G['england']
    gsrc = f"DfE, {G['release']['title']}, 2025/26, published {day(G['release']['published'])}"
    d, L = 'site/attendance/data/grp/', {}
    for f in sorted(os.listdir(d)):
        if re.fullmatch(r'[ay]-.+\.json', f):
            L.update({(f[0], k): v for k, v in J(d + f).items()})
    for p in 'PS':
        A = {c: v for (k, c), v in L.items() if k == 'a' and size[(c, p)] >= 10 and all(v['bench'].get(p, {}).get(q) for q in ('2025AS', '2024AS'))}
        now, was = {c: v['bench'][p]['2025AS'] for c, v in A.items()}, {c: v['bench'][p]['2024AS'] for c, v in A.items()}
        for m, i, w, _ in MEAS[:2]:
            U = lambda c: f'/attendance/group/?k=a&id={c}&phase={p}' + ('&m=pa' if i else '')
            eb = E[p]['2025AS'][i] / 100
            lows = sorted(A, key=lambda c: now[c][i])[:5]
            for r, c in enumerate(lows):
                n, x = A[c]['name'], now[c][i] / 100
                add(f'la-low-{p}-{m}-{c}', 'place', ATT, p1(x), (f'{cap(w)} in {PH[p]} schools was lower in {n} than in any other local authority compared, in 2025/26.' if r == 0 and p1(x) != p1(now[lows[1]][i] / 100) else f'{n} was among the local authorities with the lowest {w} in {PH[p]} schools in 2025/26.'),
                    f'{p1(x)} over the autumn and spring terms of 2025/26, against {p1(eb)} nationally. {len(A)} local authorities with ten or more schools are compared. Nothing about the places is held constant.', two, U(c), f'Explore {n}',
                    bars([(n, x), ('England', eb)], p1, n))
            step = (E[p]['2025AS'][i] - E[p]['2024AS'][i]) / 100
            verb = 'fell' if step < 0 else 'rose'
            for c in sorted(A, key=lambda c: now[c][i] - was[c][i])[:6]:
                n, x, y = A[c]['name'], now[c][i] / 100, was[c][i] / 100
                if y - x >= 0.3:
                    add(f'la-fall-{p}-{m}-{c}', 'place', ATT, '−' + d1(y - x) + ' pts', f'{cap(w)} in {PH[p]} schools in {n} fell by {pts(y - x)} between 2024/25 and 2025/26.',
                        f"From {p1(y)} to {p1(x)}, autumn and spring terms compared. {'Across England it barely changed.' if abs(step) < 0.05 else f'Across England it {verb} by {pts(abs(step))}.'}", two, U(c), f'Explore {n}',
                        bars([('2024/25', y), ('2025/26', x)], p1, '2025/26'))
        gaps = {}
        for c, v in A.items():
            pg = (v.get('pg') or {}).get(p) or {}
            x, y = [(pg.get(k, {}).get('2025AS') or [None])[0] for k in ('fsm', 'nfsm')]
            if x is not None and y is not None:
                gaps[c] = ((x - y) / 100, x / 100, y / 100, v['name'])
        eg = (en[p]['fsm']['2025AS'][0] - en[p]['nfsm']['2025AS'][0]) / 100
        for r, c in enumerate(sorted(gaps, key=lambda c: gaps[c][0])[:8]):
            g, x, y, n = gaps[c]
            add(f'la-fsmgap-{p}-{c}', 'placegap', ATT, d1(g) + ' pts', f"{n} has {'the narrowest' if r == 0 else 'one of the narrowest'} absence gap{'' if r == 0 else 's'} between {PH[p]} pupils eligible for free school meals and other pupils.",
                f'Eligible pupils missed {p1(x)} of sessions and others {p1(y)}, a gap of {pts(g)}. Across England it is {pts(eg)}. {len(gaps)} local authorities with ten or more schools are compared.', gsrc, f'/attendance/group/?k=a&id={c}&phase={p}&tab=pupils&g=fsm', f'See pupil groups in {n}',
                bars([(n, g), ('England', eg)], d1, n))
        nat, under = en[p]['all']['2025AS'][0] / 100, [c for c in gaps if gaps[c][1] < en[p]['all']['2025AS'][0] / 100]
        if len(under) > 1:
            add(f'fsm-beats-{p}', 'placegap', ATT, str(len(under)), f'In {COUNT[len(under)] if len(under) < 10 else len(under)} local authorities, {PH[p]} pupils eligible for free school meals miss less school than the average {PH[p]} pupil in England.',
                f"The average for all {PH[p]} pupils is {p1(nat)}; for those eligible for free school meals nationally it is {p1(en[p]['fsm']['2025AS'][0] / 100)}. {len(gaps)} local authorities are compared.", gsrc,
                f'/attendance/group/?k=a&id={min(under, key=lambda c: gaps[c][1])}&phase={p}&tab=pupils&g=fsm', 'See one of them')
        Y = {c: v for (k, c), v in L.items() if k == 'y' and all(v['bench'].get(p, {}).get(q) for q in ('2025AS', '2024AS')) and v['bench'][p]['2025AS'][3] >= 10}
        for c in sorted(Y, key=lambda c: Y[c]['bench'][p]['2025AS'][0] - Y[c]['bench'][p]['2024AS'][0])[:4]:
            n, x, y = Y[c]['name'], Y[c]['bench'][p]['2025AS'][0] / 100, Y[c]['bench'][p]['2024AS'][0] / 100
            if y - x >= 0.2 and p1(x) != p1(y):
                add(f'county-fall-{p}-{c}', 'place', ATT, '−' + d1(y - x) + ' pts', f'{n} is among the counties where {PH[p]} absence fell most between 2024/25 and 2025/26.', f'From {p1(y)} to {p1(x)}, a fall of {pts(y - x)}, autumn and spring terms compared. {len(Y)} counties are compared.',
                    two, f'/attendance/group/?k=y&id={c}&phase={p}', f'Explore {n}', bars([('2024/25', y), ('2025/26', x)], p1, '2025/26'))


def enforcement():
    """England only. Penalty notices for holidays and for other absence are two strands, never added together (CLAUDE.md)."""
    P = J('site/attendance/data/prm.json')
    c, last = P['cols'], str(P['latest'])
    src, U = f"DfE, Parental responsibility measures, {yr(last)}, published {day(P['published'])}", '/attendance/patterns/?tab=regions'
    Y = {k: dict(zip(c, v)) for k, v in P['areas'][ENG]['y'].items()}
    v = Y[last]
    rate = lambda w: 1000 * w['hols'] / w['enrol']
    f0 = lambda x: f'{x:.0f}'
    ks = [k for k in sorted(Y) if Y[k].get('hols') and Y[k].get('enrol')]
    if v['hols'] and v['enrol']:
        add('prm-hol', 'fines', ATT, f0(rate(v)), f'About {rate(v):.0f} penalty notices for term-time holidays were issued for every 1,000 pupils in {yr(last)}.', f"{n0(v['hols'])} across England in {yr(last)}. A family can receive more than one.", src, U, 'See the regions')
    if len(ks) > 2 and ks[-1] == last:
        x, y = rate(Y[ks[0]]), rate(v)
        add('prm-hol-change', 'fines', ATT, f'{x:.0f} → {y:.0f}', f"Penalty notices for term-time holidays {'rose' if y > x else 'fell'} between {yr(ks[0])} and {yr(last)}.", f'From {x:.0f} to {y:.0f} for every 1,000 pupils in England.', src, U, 'See the regions', bars([(yr(k), rate(Y[k])) for k in ks], f0, yr(last)))
    if v['paid'] and v['issued']:
        s = 100 * v['paid'] / v['issued']
        add('prm-paid', 'fines', ATT, p0(s), f'{p0(s)} of penalty notices for absence in {yr(last)} were recorded as paid.', f'Across England. The others were withdrawn, led to prosecution or had not been settled when the figures were collected.', src, U, 'See the regions')


# ---------- Ofsted report cards ----------
GA = {'g_ach': 'achievement', 'g_ct': 'curriculum and teaching', 'g_inc': 'inclusion', 'g_ab': 'attendance and behaviour', 'g_pd': 'personal development and wellbeing', 'g_lg': 'leadership and governance'}
SHORT = {'g_ach': 'Achievement', 'g_ct': 'Curriculum, teaching', 'g_inc': 'Inclusion', 'g_ab': 'Attendance, behaviour', 'g_pd': 'Personal development', 'g_lg': 'Leadership'}
UP, LOW = set(GN[:2]), set(GN[3:])


def cards(rc):
    to = max(r['insp_date'] for r in rc if r.get('insp_date'))
    src = f'Ofsted report cards, inspections to {day(to)}; the Explorer’s own count'
    AREAS, WEEK = '/explorer/areas/', '/explorer/week/'

    def got(S, k, hit):
        g = [r for r in S if r.get(k) in GN]
        h = sum(r[k] in hit for r in g)
        return (100 * h / len(g) if g else 0), len(g), h
    by = {}
    for ph in ('Primary', 'Secondary', 'Special'):
        pn = ph.lower()
        S = by[ph] = [r for r in rc if r['phase'] == ph]
        U, cta = (AREAS, 'See report cards area by area') if ph == 'Secondary' else (WEEK, 'See report cards by phase and grade')
        for tag, hit, w in (('up', UP, 'Strong standard or Exceptional'), ('low', LOW, 'below Expected standard')):
            D = {k: got(S, k, hit) for k in GA}
            if min(x[1] for x in D.values()) < 30:
                continue
            o = sorted(D, key=lambda k: -D[k][0])
            chart = lambda m: bars([(SHORT[k], D[k][0]) for k in o], share, SHORT[m])
            for pos, k, other, near in (('most', o[0], o[-1], o[1]), ('least', o[-1], o[0], o[-2])):
                v, n, h = D[k]
                if h < 10 or D[other][2] < 10 or abs(v - D[near][0]) < 1:
                    continue
                add(f'card-{ph}-{tag}-{pos}', 'cards', OFS, share(v), f'{cap(GA[k])} is the area where {pn} schools are {pos} often graded {w}.', f'{n0(h)} of {n0(n)} schools, or {share(v)}. For {GA[other]} it is {share(D[other][0])}.', src, U, cta, chart(k))
            for k in o[1:-1]:
                v, n, h = D[k]
                if tag == 'up':
                    add(f'card-{ph}-{tag}-{k}', 'cards', OFS, p0(v), f'Of {pn} schools with a report card, {p0(v)} are graded Strong standard or Exceptional for {GA[k]}.', f'{n0(h)} of {n0(n)} schools.', src, U, cta, chart(k))
        al = [r for r in S if all(r.get(k) in GN for k in GA)]
        for tag, test, ttl in (('same', lambda r: len({r[k] for k in GA}) == 1, 'have the same grade in all six main areas'), ('nolow', lambda r: not any(r[k] in LOW for k in GA), 'are at Expected standard or above in all six main areas'),
                               ('exc', lambda r: any(r[k] == 'Exceptional' for k in GA), 'are graded Exceptional in at least one main area'), ('mix', lambda r: any(r[k] in UP for k in GA) and any(r[k] in LOW for k in GA), 'have both a grade above Expected standard and one below it')):
            h = sum(map(test, al))
            if h < 10:
                continue
            s = share(100 * h / len(al))
            add(f'card-{ph}-{tag}', 'cards', OFS, s, f'Of {pn} schools with a report card, {s} {ttl}.', f'{n0(h)} of the {n0(len(al))} with a grade in all six areas.', src, AREAS + '#together' if ph == 'Secondary' else WEEK, 'See how grades travel together' if ph == 'Secondary' else cta)
        if ph != 'Secondary':          # the page on areas together and in context covers secondary schools only
            continue
        for a in GA:
            A = [r for r in al if r[a] in LOW]
            if len(A) < 30:
                continue
            D = {b: 100 * sum(r[b] in LOW for r in A) / len(A) for b in GA if b != a}
            o = sorted(D, key=lambda z: -D[z])
            add(f'pair-{ph}-{a}', 'pairs', OFS, p0(D[o[0]]), f"When a {pn} school is below Expected standard for {GA[a]}, {GA[o[0]]} {'usually is too' if D[o[0]] > 60 else 'is the area most likely to be too'}.",
                f'That is true of {p0(D[o[0]])} of the {n0(len(A))} schools. For {GA[o[-1]]} it is {p0(D[o[-1]])}.', src, AREAS + '#together', 'See how grades travel together', bars([(SHORT[k], D[k]) for k in o], p0, SHORT[o[0]]))
        for k in GA:
            q = [got([r for r in S if str(r.get('idaci_q') or '').split('.')[0] == str(i)], k, LOW) for i in range(1, 6)]
            if min(x[1] for x in q) < 30 or min(x[2] for x in q) < 10:
                continue
            out = sum(1 for r in S if r.get(k) in GN) - sum(x[1] for x in q)
            v = [x[0] for x in q]
            chart = bars(list(zip(['Least deprived', '2nd', '3rd', '4th', 'Most deprived'], v)), p0, 'Most deprived')
            args = (src + '; deprivation of the neighbourhoods pupils live in (IDACI)', AREAS + '#context', 'Look at grades in context', chart)
            if v[4] > v[0] and differ(q[4][2], q[4][1], q[0][2], q[0][1]):
                ratio = 'more than twice as often as' if v[4] > 2.1 * v[0] else 'more often than'
                add(f'dep-{ph}-{k}', 'deprivation', OFS, p0(v[4]), f'For {GA[k]}, {pn} schools with pupils from the most deprived neighbourhoods are graded below Expected standard {ratio} those with pupils from the least deprived.',
                    f"{p0(v[4])} of schools in the most deprived fifth against {p0(v[0])} in the least deprived{', rising at each step' if all(v[i] < v[i + 1] for i in range(4)) else ''}. {n0(out)} schools with no deprivation figure are left out. Nothing else is held constant.", *args)
            elif abs(v[4] - v[0]) < 4:
                add(f'dep-{ph}-{k}', 'deprivation', OFS, p0(v[4]), f'For {GA[k]}, {pn} schools are graded below Expected standard about as often whether their pupils’ neighbourhoods are the most or the least deprived.', f'{p0(v[4])} in the most deprived fifth and {p0(v[0])} in the least deprived.', *args)
    for k in GA:
        a, b = got(by['Primary'], k, UP), got(by['Secondary'], k, UP)
        if abs(a[0] - b[0]) >= 4 and differ(a[2], a[1], b[2], b[1]):
            w, l = ('Primary', 'secondary') if a[0] > b[0] else ('Secondary', 'primary')
            add(f'phase-{k}', 'cards', OFS, p0(max(a[0], b[0])), f'Of schools with a report card, {w.lower()} schools are graded Strong standard or Exceptional for {GA[k]} more often than {l} schools.', f'{p0(a[0])} of {n0(a[1])} primary schools and {p0(b[0])} of {n0(b[1])} secondary schools.', src, WEEK,
                'See report cards by phase and grade', bars([('Primary', a[0]), ('Secondary', b[0])], p0, w))


# ---------- results ----------
def fifths(v, get):
    return [med([get(x) for x in v[len(v) * i // 5:len(v) * (i + 1) // 5]]) for i in range(5)]


def results(ks4):
    f = lambda r, k: float(r[k]) if r.get(k) not in (None, '') else None
    S = [r for r in ks4 if f(r, 'a8') is not None]
    src, X, cta = 'DfE, Key stage 4 performance 2025/26 (provisional)', '/explorer/explore/', 'Explore every secondary school'
    slug = lambda t: re.sub('[^a-z]+', '-', t.lower()).strip('-')
    Q = ('A quarter are below', 'Typical school', 'A quarter are above')
    for m, w, fm, u in (('a8', 'Attainment 8', d1, X), ('em5', 'grade 5 or above in English and maths', p0, X + 'em5/'), ('dis_a8', 'Attainment 8 for disadvantaged pupils', d1, X + 'dis_a8/')):
        D = collections.defaultdict(list)
        for r in S:
            if f(r, m) is not None and r['region']:
                D[r['region']].append(f(r, m))
        M = {g: med(v) for g, v in D.items()}
        o = sorted(M, key=lambda g: -M[g])
        add(f'ks4-region-{m}', 'results', OFS, fm(M[o[0]]), f'On {w}, the typical secondary school in {rn(o[0])} is ahead of its counterpart in every other region.', f'It stands at {fm(M[o[0]])}. The lowest of the nine regions is at {fm(M[o[-1]])}.', src, u, cta, bars([(g, M[g]) for g in o], fm, o[0]))
        for g in (o if m != 'dis_a8' else []):
            v = sorted(D[g])
            a, b = v[len(v) // 4], v[3 * len(v) // 4]
            ttl = f'In half of the secondary schools in {rn(g)}, between {p0(a)} and {p0(b)} of pupils gain grade 5 or above in English and maths.' if m == 'em5' else f'Half of the secondary schools in {rn(g)} sit between {d1(a)} and {d1(b)} on {w}.'
            add(f'ks4-within-{m}-{slug(g)}', 'resultsregion', OFS, fm(M[g]), ttl, f'The typical school is at {fm(M[g])}. {n0(len(v))} schools are counted.', src, f'{X}{m}/{slug(g)}/', f'Explore schools in {rn(g)}', bars(list(zip(Q, (a, M[g], b))), fm, Q[1]))
    allm = med([f(r, 'a8') for r in S])
    B = [(f(r, 'dis_a8'), f(r, 'nondis_a8')) for r in S if f(r, 'dis_a8') is not None and f(r, 'nondis_a8') is not None]
    up, over = sum(a >= b for a, b in B), sum(a > allm for a, b in B)
    add('ks4-inside', 'results', OFS, n0(up), f'In {n0(up)} secondary schools in England, disadvantaged pupils do at least as well at GCSE as their classmates.', f'Out of {n0(len(B))} where both groups have a published Attainment 8 figure; selective schools are included. In the typical school the gap is {d1(med([b - a for a, b in B]))} points.', src, X + 'dis_a8/', 'Explore disadvantaged pupils’ results')
    add('ks4-over', 'results', OFS, n0(over), f'In {n0(over)} secondary schools, disadvantaged pupils score higher than the typical school does for all its pupils.', f'{p0(100 * over / len(B))} of the {n0(len(B))} schools with a figure. The typical school’s Attainment 8 is {d1(allm)}.', src, X + 'dis_a8/', 'Explore disadvantaged pupils’ results')
    for k, w in (('dis_pct', 'disadvantaged pupils'), ('ehc_pct', 'pupils with an EHC plan'), ('sensup_pct', 'pupils on SEN support')):
        v = fifths(sorted((r for r in S if f(r, k) is not None), key=lambda r: (f(r, k), r['urn'])), lambda r: f(r, 'a8'))
        d, st = v[4] - v[0], all(v[i] < v[i + 1] for i in range(4)) or all(v[i] > v[i + 1] for i in range(4))
        add(f'ks4-ctx-{k}', 'results', OFS, d1(v[4]), f"GCSE results are {'higher' if d > 0 else 'lower'} in secondary schools with more {w}{', at every step' if st else ''}." if abs(d) >= 2 else f'Secondary schools with many and few {w} have much the same GCSE results.',
            f'Attainment 8 at the typical school is {d1(v[0])} in the fifth of schools with the smallest share and {d1(v[4])} in the fifth with the largest. Nothing else is held constant.', src, X + ('dis_pct/' if k == 'dis_pct' else ''), cta, bars(list(zip(['Smallest', '2nd', '3rd', '4th', 'Largest'], v)), d1, 'Largest'))
    sim, sc = src + '; similar schools worked out by the Explorer', 'See the gaps to similar schools'
    G = [r for r in S if f(r, 'ss_diff') is not None]
    near = sum(abs(f(r, 'ss_diff')) <= 2 for r in G)
    add('ks4-similar', 'similar', OFS, p0(100 * near / len(G)), f'{p0(100 * near / len(G))} of secondary schools are within two Attainment 8 points of the average of the 50 schools most like them.', f'{n0(near)} of {n0(len(G))} schools, each set beside the average of its own 50.', sim, X + 'ss_diff/', sc)
    for tag, side, half, way, hit in (('ahead', lambda v: v < allm, 'lower', 'above', lambda d: d > 0), ('behind', lambda v: v >= allm, 'upper', 'below', lambda d: d < 0)):
        A = [r for r in G if side(f(r, 'a8'))]
        h = sum(hit(f(r, 'ss_diff')) for r in A)
        add(f'ks4-hidden-{tag}', 'similar', OFS, p0(100 * h / len(A)), f'{p0(100 * h / len(A))} of secondary schools in the {half} half for GCSE results are {way} the average of schools like them.', f'{n0(h)} of {n0(len(A))} schools, on Attainment 8 against the 50 schools most like each one.', sim, X + 'ss_diff/', sc)
    for k, w in GA.items():
        for tag, hit, words_, gr in (('below', lambda x: x < -2, 'more than two points behind similar schools', LOW), ('above', lambda x: x > 2, 'more than two points ahead of similar schools', UP)):
            A = [r for r in G if hit(f(r, 'ss_diff')) and r.get(k) in GN]
            if len(A) >= 30:
                h = sum(r[k] in gr for r in A)
                add(f'ks4-grade-{k}-{tag}', 'similargrade', OFS, p0(100 * h / len(A)), f"Of secondary schools with a report card and Attainment 8 {words_}, {p0(100 * h / len(A))} are graded {'below Expected standard' if tag == 'below' else 'Strong standard or Exceptional'} for {w}.",
                    f'{n0(h)} of {n0(len(A))} schools. Each is set beside the average of the 50 schools most like it.', src + '; Ofsted report cards; similar schools worked out by the Explorer', '/explorer/areas/#results', 'See results beside grades')
    Y = collections.defaultdict(dict)
    for r in rows('data/raw/ks4_years.csv'):
        if r['a8'] and r['pupils'] and float(r['pupils']) >= 60:
            Y[r['urn']][r['year']] = float(r['a8'])
    d = [abs(v['2026'] - v['2025']) for v in Y.values() if '2026' in v and '2025' in v]
    add('ks4-year', 'results', OFS, d1(med(d)) + ' pts', f'The typical secondary school’s Attainment 8 moved by {d1(med(d))} points in a year.', f'Up or down, 2024/25 to 2025/26, across {n0(len(d))} schools with 60 or more pupils. {p0(100 * sum(x >= 5 for x in d) / len(d))} moved by five points or more.',
        'DfE, Key stage 4 performance, 2024/25 (final) and 2025/26 (provisional)', X, cta)
    tr = [v for v in Y.values() if all(y in v for y in ('2024', '2025', '2026'))]
    two = sum(v['2024'] < v['2025'] < v['2026'] for v in tr)
    add('ks4-two-rises', 'results', OFS, p0(100 * two / len(tr)), f'Attainment 8 rose two years running in {p0(100 * two / len(tr))} of secondary schools.', f'{n0(two)} of {n0(len(tr))} schools with 60 or more pupils, from 2023/24 to 2025/26.', 'DfE, Key stage 4 performance, 2023/24 and 2024/25 (final), 2025/26 (provisional)', X, cta)


def primary():
    g = lambda r, k: float(r[k]) if re.fullmatch(r'-?\d+(\.\d+)?', r.get(k) or '') else None
    S = [r for r in rows('data/raw/ks2/ks2_schools.csv') if (g(r, 'telig') or 0) >= 11]
    src, U, c = 'DfE, Key stage 2 attainment 2025/26 (revised), state-funded schools with 11 or more Year 6 pupils', '/explorer/', 'Find a primary school'
    std = 'the expected standard in reading, writing and maths'
    v = sorted(g(r, 'rwm') for r in S if g(r, 'rwm') is not None)
    q = [('A quarter are below', v[len(v) // 4]), ('Typical school', med(v)), ('A quarter are above', v[3 * len(v) // 4])]
    add('ks2-spread', 'primary', OFS, p0(med(v)), f'In the typical primary school, {p0(med(v))} of Year 6 pupils meet {std}.', f'Half of primary schools fall between {p0(q[0][1])} and {p0(q[2][1])}.', src, U, c, bars(q, p0, 'Typical school'))
    T = {'read': 'reading', 'writ': 'writing', 'mat': 'maths'}
    B = [r for r in S if all(g(r, k) is not None for k in T)]
    M = {k: med([g(r, k) for r in B]) for k in T}
    for a, b in (('read', 'mat'), ('read', 'writ'), ('mat', 'writ')):
        n = sum(g(r, a) > g(r, b) for r in B)
        add(f'ks2-{a}-{b}', 'primary', OFS, p0(100 * n / len(B)), f'In {p0(100 * n / len(B))} of primary schools, more pupils meet the expected standard in {T[a]} than in {T[b]}.', f'{n0(n)} of {n0(len(B))} schools; in {p0(100 * sum(g(r, a) < g(r, b) for r in B) / len(B))} it is the other way round and in the rest the two are equal. In the typical school it is {p0(M[a])} for {T[a]} and {p0(M[b])} for {T[b]}.', src, U, c, bars([(cap(T[k]), M[k]) for k in (a, b)], p0, cap(T[a])))
    d = [abs(g(r, 'rwm') - g(r, 'rwm_25')) for r in S if g(r, 'rwm') is not None and g(r, 'rwm_25') is not None and min(g(r, 'telig'), g(r, 'telig_25') or 0) >= 25]
    add('ks2-swing', 'primary', OFS, f'{med(d):.0f} pts', f'A typical primary school’s key stage 2 result moves by {med(d):.0f} percentage points from one year to the next.', f'Up or down, 2024/25 to 2025/26, across {n0(len(d))} schools with 25 or more Year 6 pupils in both years, on {std}.', src, U, c)
    cx = {r['ks2_urn'] or r['urn']: r for r in rows('data/raw/ks2/ks2_model.csv')}          # a school that became an academy has a new number: join on the one its results carry
    for k, w in (('fsm', 'pupils eligible for free school meals'), ('sen', 'pupils on SEN support')):
        o = sorted((float(cx[r['urn']][k]), r['urn'], g(r, 'rwm')) for r in S if r['urn'] in cx and cx[r['urn']][k] and g(r, 'rwm') is not None)
        v = fifths(o, lambda t: t[2])
        e = v[4] - v[0]
        add(f'ks2-ctx-{k}', 'primary', OFS, p0(v[4]), f"Key stage 2 results are {'lower' if e < 0 else 'higher'} in primary schools with more {w}." if abs(e) >= 3 else f'Primary schools with many and few {w} have much the same key stage 2 results.',
            f'At the typical school in the fifth with the largest share, {p0(v[4])} of pupils meet {std}; in the fifth with the smallest, {p0(v[0])}. Nothing else is held constant.', src, U, c, bars(list(zip(['Smallest', '2nd', '3rd', '4th', 'Largest'], v)), p0, 'Largest'))


# ---------- the words inspectors use ----------
# The words worth a visitor's time, chosen by hand from the lists the Verbatim page draws; the figures are always the page's own.
TELLING = set("""above national|accurate|achieve highly|ambitious|beginning|below national|broadly|carefully|consistently|deep understanding|early stage|enough|excellence|exceptionally|exemplary|expertly|extensive|extremely well|flourish|generally|
high expectations|high standards|high-quality|highly|highly effective|highly inclusive|highly positive|however|improved|issues|leaders ensure|limited|many pupils|most children|most pupils|often|positive start|precisely|pupils achieve well|rapid|
regularly|remarkable|robust|significantly|skilfully|sufficient|suitable|sustained|thrive|too many pupils|typically|variable|weaknesses|well below|wide range""".replace('\n', '').split('|'))
NEXT = {'teaching_quality': 'the quality and consistency of teaching', 'assessment': 'checking understanding and closing gaps', 'foundational': 'reading, writing, language and number', 'send': 'SEND and adapting teaching', 'disadvantage': 'support for disadvantaged pupils',
        'attendance': 'attendance and punctuality', 'behaviour': 'behaviour and attitudes', 'leadership': 'leadership oversight and governance', 'staff_development': 'staff expertise and training', 'parents_partnerships': 'links with parents and partners'}


def words():
    L = J('site/explorer/verbatim/data/language.json')
    S, areas, names = L['summary'], [a[0] for a in L['areas']], dict(L['areas'])
    src, V = f"Ofsted, {n0(S['reports'])} report cards published to {day(S['cutoff'])}; the Explorer’s own count", '/explorer/verbatim/'
    add('words-total', 'words', VER, n0(S['sentences']), f"Inspectors have written {n0(S['sentences'])} sentences in {n0(S['reports'])} report cards.", f"Every one published up to {day(S['cutoff'])} is counted, and all of them can be searched.", src, V, 'Search the words inspectors use')
    used, pc = collections.Counter(), lambda x: p0(x) if x >= 0.5 else '<1%'
    for ph, who in (('Primary and secondary', ''), ('Secondary', 'secondary '), ('Primary', 'primary ')):
        for a in areas:
            for q in L['distinctive'][ph][a]:
                if q['status'] != 'run':
                    continue
                for side in ('up', 'down'):
                    g1, g2 = (q['higher'], q['lower']) if side == 'up' else (q['lower'], q['higher'])
                    got = []
                    for w in q[side]:
                        t, x, y = w[0], 100 * w[2], 100 * w[3]
                        if side == 'down':
                            x, y = y, x
                        if t.lower() not in TELLING or used[t] or x < 8 or x < 1.8 * y or any(t in z or z in t for z in got) or len(got) >= 2:
                            continue
                        used[t] += 1
                        got.append(t)
                        add(f"word-{ph.split()[0] if who else 'All'}-{a}-{g1[:4]}-{g2[:4]}-{re.sub('[^a-z]+', '-', t.lower()).strip('-')}", 'words', VER, p0(x), f'“{cap(t)}” appears in {p0(x)} of {who}report card sections on {names[a].lower()} graded {g1}, and in {pc(y) if y >= 0.5 else "under 1%"} of those graded {g2}.',
                            f'Counted across {who or "primary and secondary "}reports: {n0(int(q["n_hi" if side == "up" else "n_lo"]))} sections graded {g1} and {n0(int(q["n_lo" if side == "up" else "n_hi"]))} graded {g2}.', src, f'{V}#q={quote(t)}&in={areas.index(a) + 1}', f'Search “{t}” in every report', bars([(g1, x), (g2, y)], pc, g1))
    T = L['themes']
    ok = [v['theme'] for v in T['validation'] if not v['warn'] and v['theme'] in NEXT]         # only themes the hand check found reliable
    val = {tuple(r[:4]): (100 * r[6], int(r[4])) for r in T['rows'] if isinstance(r[6], float)}
    N, nc = V + '#nextsteps', 'See what schools are asked to do next'
    for k in ok:
        a, b = [val[('all reports', z, 'All', k)][0] for z in ('Primary', 'Secondary')]
        if abs(a - b) >= 4:
            hi, lo = ('Primary', 'secondary') if a > b else ('Secondary', 'primary')
            add(f'next-phase-{k}', 'nextsteps', VER, p0(max(a, b)), f'{hi} schools are asked to work on {NEXT[k]} more often than {lo} schools.', f'It comes up in the next steps of {p0(a)} of primary reports and {p0(b)} of secondary reports.', src, N, nc, bars([('Primary', a), ('Secondary', b)], p0, hi))
        q = [(g, val.get(('lowest area grade', 'All phases', g, k))) for g in GN[1:]]
        if not all(x and x[1] >= 30 for _, x in q):          # a grade withheld could break the pattern
            continue
        q = [(g, x[0]) for g, x in q]
        if len(q) >= 3 and all(q[i][1] < q[i + 1][1] for i in range(len(q) - 1)) and q[-1][1] >= 1.5 * q[0][1]:
            add(f'next-grade-{k}', 'nextsteps', VER, p0(q[-1][1]), f'Schools whose lowest grade is lower are more likely to be asked to work on {NEXT[k]}.', f'It comes up in {p0(q[-1][1])} of reports where the lowest grade is {q[-1][0]}, against {p0(q[0][1])} where it is {q[0][0]}.', src, N, nc, bars(q, p0, q[-1][0]))
    top = sorted(((val[('all reports', 'All phases', 'All', k)][0], k) for k in ok), reverse=True)
    add('next-top', 'nextsteps', VER, p0(top[0][0]), f'Schools are asked to work on {NEXT[top[0][1]]} more than on anything else.', f'It comes up in the next steps of {p0(top[0][0])} of reports, followed by {NEXT[top[1][1]]} ({p0(top[1][0])}).', src, N, nc, bars([(cap(NEXT[k]), x) for x, k in top[:5]], p0, cap(NEXT[top[0][1]])))
    it = L['next_steps']['items_per_report_by_lowest_grade']
    if all(it[GN[i]] < it[GN[i + 1]] for i in range(1, 4)):
        add('next-count', 'nextsteps', VER, d1(it[GN[4]]), 'Schools whose lowest grade is lower are given more next steps.', f'An average of {d1(it[GN[4]])} where the lowest grade is Urgent improvement, against {d1(it[GN[1]])} where it is Strong standard.', src, N, nc, bars(list(it.items()), d1, GN[4]))


# ---------- the draft national curriculum ----------
# 'grammar', 'spelling' and 'phonics' are left out: today's appendices on both are not among the statements counted
WORDS = {'climate': r'climat\w+', 'misinformation': r'misinformation|disinformation', 'debate': r'debat\w*', 'evidence': r'evidence', 'democracy': r'democra\w+', 'poetry': r'poe(?:try|ms?)', 'Shakespeare': r'shakespeare\w*', 'handwriting': r'handwriting',
         'fluency': r'fluen\w+', 'vocabulary': r'vocabulary', 'data': r'data', 'algorithm': r'algorithm\w*', 'artificial intelligence': r'artificial intelligence|AI', 'online': r'online', 'digital': r'digital\w*', 'sustainable': r'sustainab\w+', 'empire': r'empires?', 'migration': r'migrat\w+', 'money': r'money',
         'safely': r'safe\w*', 'resilience': r'resilien\w+', 'creativity': r'creativ\w+', 'confidence': r'confiden\w+', 'enjoyment': r'enjoy\w*', 'reasoning': r'reasoning', 'bias': r'bias\w*', 'biodiversity': r'biodivers\w+', 'energy': r'energy', 'evolution': r'evol(?:ution\w*|ve[ds]?)',
         'rehearse': r'rehears\w+', 'audience': r'audiences?', 'culture': r'cultur\w+', 'identity': r'identit\w+', 'rights': r'rights', 'argument': r'arguments?', 'drama': r'drama\w*', 'local': r'local\w*', 'textiles': r'textiles?', 'food': r'food\w*', 'explain': r'expla(?:in\w*|nations?)', 'discuss': r'discuss\w*', 'compare': r'compar\w+', 'evaluate': r'evaluat\w+', 'Britain': r'brit(?:ain|ish)'}


def curriculum():
    C, I, T = J('site/curriculum/data/change.json'), J('site/curriculum/data/index.json'), J('site/curriculum/data/threads.json')
    src = f"Draft national curriculum (2028), version {I['draft']['release']} of {day(I['draft']['commit_date'])}, beside the current programmes of study (DfE)"
    KN = {'KS1': 'key stage 1', 'KS2': 'key stage 2', 'KS3': 'key stage 3', 'KS4': 'key stage 4'}
    low = lambda n: n if n in ('English', 'RSHE') else n[0].lower() + n[1:]
    texts, rank = {}, []
    for s in C['subjects']:
        key, nm = s['key'], s['name']
        if key == 'rshe':          # its guidance sits outside the national curriculum today, so there is nothing to set it beside
            continue
        D = J(f'site/curriculum/data/{key}.json')
        texts[key] = tuple([x['t'] for x in D[z] if not (x.get('k') or x.get('ns'))] for z in 'dc') + (nm,)          # not the word lists or the non-statutory items
        a = s['stages']['all']
        # Today's English appendices (spelling, grammar) are statutory but not among the statements counted, and the draft writes
        # much of them into its own; so nothing is said about how English grows, or what is new in it, at key stages 1 and 2.
        apx = key == 'english'
        if key != 'citizenship' and not apx:          # no statutory primary citizenship today
            rank.append((a['dw'] / a['cw'], nm, key, a))
        for ks, v in s['stages'].items():
            if ks == 'all' or not v['cw'] or v['dn'] < 12 or apx and ks in ('KS1', 'KS2'):
                continue
            r, U = v['dw'] / v['cw'], f'/curriculum/?s={key}&ks={ks}'
            if r >= 1.5 or r <= 0.9:
                size = f'run to {d1(r)} times the words of' if r >= 1.5 else f"are {p0(abs(100 * (r - 1)))} {'longer' if r > 1 else 'shorter'}, in words, than"
                add(f'cur-words-{key}-{ks}', 'curriculum', CUR, f'{d1(r)}×' if r >= 1.5 else ('+' if r > 1 else '−') + p0(abs(100 * (r - 1))), f'The draft’s statutory {low(nm)} statements at {KN[ks]} {size} today’s.', f"{n0(v['dw'])} words, against {n0(v['cw'])}." + (' The draft’s word lists are not counted.' if key == 'languages' else ''), src, U, f'Read {low(nm)} side by side',
                    bars([('Today', v['cw']), ('Draft', v['dw'])], n0, 'Draft'))
            nw = 100 * v['new'] / v['dn']
            if nw >= 50 and v['dn'] >= 20:
                add(f'cur-new-{key}-{ks}', 'curriculum', CUR, p0(nw), f'The Explorer’s matching finds no close counterpart today for {p0(nw)} of the draft’s {low(nm)} statements at {KN[ks]}.', f"{v['new']} of {v['dn']} statements, matched by wording and meaning. A check by hand found a counterpart for about a quarter of statements like these, so read it as an upper limit.", src, U, 'See which are new')
            on = lambda q: 100 * (s['stages'][q]['kept'] + s['stages'][q]['reworked']) / s['stages'][q]['dn']          # as the page's own heading counts it
            if v['dn'] >= 20 and on(ks) >= 70 and ks == max((q for q in KN if q in s['stages'] and s['stages'][q]['dn'] >= 20), key=on):
                add(f'cur-kept-{key}-{ks}', 'curriculum', CUR, p0(on(ks)), f'By the Explorer’s matching, {p0(on(ks))} of the draft’s {low(nm)} statements at {KN[ks]} carry over or rework today’s.', f"{v['kept'] + v['reworked']} of {v['dn']} statements, matched by computer on wording and meaning, so some matches will be wrong. {v['kept']} stay close to today’s wording.", src, U, 'See the statements side by side')
    rank.sort(reverse=True)
    for tag, (r, nm, key, a), w in (('most', rank[0], 'most'),):
        add(f'cur-grow-{tag}', 'curriculum', CUR, f'{d1(r)}×', f'Of the {len(rank)} subjects compared, {low(nm)} grows {w} in length in the draft national curriculum.', f"Its statutory statements go from {n0(a['cw'])} words to {n0(a['dw'])}. Word lists in languages are not counted; with them, languages would grow most. English, citizenship and RSHE are left out, as today’s documents cannot be set beside the draft like for like. The six that grow most are shown.", src, f'/curriculum/?s={key}&tab=all', 'Compare every subject', bars([(n, x) for x, n, _, _ in rank[:6]], lambda x: f'{x:.1f}×', nm))
    fam = {f['key']: f['name'] for f in T['families']}
    note = 'Themes are found by published lists of words, so a few statements will be missed or included loosely. RSHE is left out. The Explorer’s own totals for the draft include it, so they can be higher.'
    for t in T['threads']:
        dr, cu = collections.Counter(), collections.Counter()
        rs = sum(x['f'] == 'rshe' and x['v'] == 'd' and t['key'] in x['th'] for x in T['rows'])
        for x in T['rows']:          # each statement once, however many key stages it covers
            if x['f'] != 'rshe' and t['key'] in x['th']:
                (dr if x['v'] == 'd' else cu)[x['f']] += 1
        d, c, U, tn = sum(dr.values()), sum(cu.values()), f"/curriculum/threads/?t={t['key']}", t['name']
        na, nb = [sum(len(v[i]) for v in texts.values()) for i in (0, 1)]
        if c and d / c >= 1.15 * na / nb:          # more than the draft's own growth in statements
            add(f"thread-{t['key']}", 'threads', CUR, f'{c} → {d}', f'{tn}: {n0(d)} statements in the draft curriculum touch on this theme, against {n0(c)} today.', f'The draft has {n0(na)} statements in all and today’s curriculum {n0(nb)}. {note}', src, U, 'Follow the thread', bars([('Today', c), ('Draft', d)], n0, 'Draft'))
        top = dr.most_common(5)
        if len(top) >= 3 and top[0][1] > max(top[1][1], rs) and t['key'] != 'reading':          # 'in every subject' is that theme's own name
            add(f"thread-top-{t['key']}", 'threads', CUR, n0(top[0][1]), f'{tn}: {low(fam[top[0][0]])} carries more of this theme in the draft than any other subject.', f'{n0(top[0][1])} of the {n0(d)} draft statements that touch on it. {note}', src, U, 'Follow the thread', bars([(fam[k], v) for k, v in top], n0, fam[top[0][0]]))
    A, B = [(k, t) for k, v in texts.items() for t in v[0]], [(k, t) for k, v in texts.items() for t in v[1]]
    for w, rx in WORDS.items():
        z = re.compile(r'\b(?:' + rx + r')\b', 0 if 'AI' in rx else re.I)
        hd, hc = [k for k, t in A if z.search(t)], [k for k, t in B if z.search(t)]
        d, c = len(hd), len(hc)
        rd, rc_ = 1000 * d / len(A), 1000 * c / len(B)
        up, flat = d >= 6 and rd >= 1.5 * rc_, c >= 10 and abs(d - c) <= 0.1 * c
        if not up and not flat:
            continue
        k, n = collections.Counter(hd).most_common(1)[0]
        word = 'AI' if w == 'artificial intelligence' else cap(w)          # the draft writes the letters, never the two words
        ttl = (f'The draft curriculum mentions AI in {d} statements. Today’s statutory statements never do.' if word == 'AI' else f'“{word}” or a close form of it appears in {d} statements of the draft curriculum and in none of today’s statutory statements.') if not c else f'“{cap(w)}” has a bigger place in the draft curriculum than in today’s.' if up else f'“{cap(w)}” is in about as many statements as today, in a draft curriculum with {d1(len(A) / len(B))} times as many.'
        add(f"curword-{re.sub('[^a-z]+', '-', w.lower())}", 'curwords', CUR, f'{c} → {d}', ttl, f"{d} of {n0(len(A))} draft statements use {'the term' if word == 'AI' else 'the word or a close form of it'}, against {c} of {n0(len(B))} today. {texts[k][2]} has the most in the draft, with {n}. RSHE is left out.", src, f'/curriculum/?s={k}', f'Open {low(texts[k][2])}',
            bars([('Today', c), ('Draft', d)], n0, 'Draft'))


# ---------- the lenses of Explore: staffing, class size, support, exclusions, places (added 30 December 2026) ----------
EXP = 'Explore'
# measure: (family, sentence subject, how a year is written, decimals, sign, the lens, its link's words, least change worth a sentence)
def _nov(y): return f'November {y}'
def _jan(y): return f'January {y + 1}'
def _may(y): return f'May {y + 1}'
OVER = {
    'ptr': ('staffing', '{P} schools had {v} pupils for every teacher', _nov, 1, '', 'staffing', 'See staffing', .3),
    'ta': ('staffing', '{P} schools had {v} teaching assistants for every 100 teachers', _nov, 0, '', 'staffing', 'See staffing', 1.5),
    'stay': ('staffing', '{v} of teachers were still at the same {p} school a year later', yr, 1, '%', 'staffing', 'See who stays', 1),
    'sick': ('staffing', '{v} working days were lost to sickness for each teacher in {p} schools', yr, 1, '', 'staffing', 'See staffing', .3),
    'susp': ('exclusions', 'There were {v} suspensions for every 100 pupils in {p} schools', yr, 1, '', 'attendance', 'See suspensions', .3),
    'once': ('exclusions', '{v} of pupils in {p} schools were suspended at least once', yr, 1, '%', 'attendance', 'See suspensions', .3),
    'perm': ('exclusions', 'There were {v} permanent exclusions for every 10,000 pupils in {p} schools', yr, 1, '', 'attendance', 'See exclusions', .3),
    'csz': ('classes', 'The average {p} class had {v} pupils', _jan, 1, '', 'classes', 'See class sizes', .3),
    'c30': ('classes', '{v} of {p} pupils were in a class of more than 30', _jan, 1, '%', 'classes', 'See class sizes', .5),
    'fill': ('spaces', '{v} of places in {p} schools were not filled', _may, 1, '%', 'places', 'See places', .5),
}


def explore():
    """England's figures on Explore's lenses: now against the first year held, the nine regions in order, special educational
    needs, and the pupils who have both SEN and free school meals. No cause and no direction is called good or bad."""
    D = 'site/one/data/'
    C, E, DD = J(D + 'core.json'), J(f'{D}a/{ENG}.json'), J('data/raw/lens/double.json')
    code = {'ptr': 'work', 'ta': 'work', 'stay': 'work', 'sick': 'work', 'susp': 'exc', 'once': 'exc', 'perm': 'exc', 'csz': 'cls', 'c30': 'cls', 'fill': 'cap'}

    def src(k):
        n, d = C['src'][k][:2]
        return f'DfE, {n}' + (f', published {day(d)}' if d and len(d) == 10 else '')

    def link(lens, ph):
        return f'/one/?p={ENG}&l={lens}&ph={ph}'
    for ph, w in (('P', 'primary'), ('S', 'secondary')):
        for m, (g, say, when, dp, z, lens, cta, least) in OVER.items():
            v = {int(y): x for y, x in (E[ph].get(m) or {}).items() if y.isdigit()}
            if len(v) < 4 or (m == 'stay' and max(v) != C['last'][m]):
                continue
            fmt = (lambda x: (d1(x) if dp else p0(x)[:-1]) + z)
            ys = sorted(v)
            a, b = ys[0], ys[-1]
            if abs(v[a] - v[b]) >= least and fmt(v[a]) != fmt(v[b]):
                show = [y for y in ys if (b - y) % (2 if len(ys) > 8 else 1) == 0 or y == a][-8:]
                line = say.format(P=w.capitalize(), p=w, v=fmt(v[b]))
                line = line[0].upper() + line[1:]
                add(f'exp-{m}-then-{ph}', g, EXP, fmt(v[b]), f'{line} in {when(b)}, {"up" if v[b] > v[a] else "down"} from {fmt(v[a])} in {when(a)}.', f'State schools in England. The latest year is {"higher" if v[b] > v[ys[-2]] else "lower"} than the one before it, when it was {fmt(v[ys[-2]])}.' if fmt(v[b]) != fmt(v[ys[-2]]) else 'State schools in England. The latest figure is the same as the year before.', src(code[m]), link(lens, ph), cta, bars([(when(y), v[y]) for y in show], fmt, when(b)))
            # the nine regions, in order, where the highest and the lowest both stand clear once rounded
            if m in ('ptr', 'ta', 'csz', 'fill'):
                r = sorted(((J(f'{D}a/{c}.json')[ph].get(m) or {}).get(str(b)), n[0]) for c, n in C['names'].items() if c.startswith('E12'))
                if len(r) == 9 and r[0][0] is not None and fmt(r[0][0]) != fmt(r[1][0]) and fmt(r[-1][0]) != fmt(r[-2][0]):
                    what = {'ptr': f'the fewest pupils for every teacher in {w} schools', 'ta': f'the fewest teaching assistants for every 100 teachers in {w} schools', 'csz': f'the smallest average {w} class', 'fill': f'the smallest share of {w} places not filled'}[m]
                    add(f'exp-{m}-region-{ph}', 'lensregion', EXP, fmt(r[0][0]), f'{cap(rn(r[0][1]))} had {what} of any region in {when(b)}.', f'{fmt(r[0][0])}, against {fmt(r[-1][0])} in {rn(r[-1][1])} and {fmt(v[b])} in England.', src(code[m]), link(lens, ph), cta, bars([(n, x) for x, n in r], fmt, r[0][1]))
        need = E[ph].get('need')
        if need and d1(need[0][1]) != d1(need[1][1]):
            N = {'slcn': 'Speech, language and communication', 'semh': 'Social, emotional and mental health', 'spld': 'Specific learning difficulty', 'mld': 'Moderate learning difficulty', 'asd': 'Autism'}
            if all(k in N for k, _ in need[:5]):
                add(f'exp-need-{ph}', 'support', EXP, p1(need[0][1]), f'{N[need[0][0]]} is the most common main need among {w} pupils with special educational needs.', f'It is the main need of {p1(need[0][1])} of all pupils in England’s state {w} schools, January 2026, on SEN support or with a plan.', src('sen'), link('inclusion', ph), 'See the needs behind support', bars([(N[k], x) for k, x in need[:5]], p1, N[need[0][0]]))
        d = DD[ENG][ph]
        both, sen, fsm, no = d['who']
        add(f'exp-both-{ph}', 'double', EXP, p1(both), f'{p1(both)} of {w} pupils in England have special educational needs and are eligible for free school meals.', f'January 2026. {p1(d["fsm"][0])} of pupils with SEN are eligible, against {p1(d["fsm"][1])} of pupils without.', src('dd'), link('inclusion', ph), 'See double disadvantage', bars([('Both', both), ('SEN only', sen), ('Free school meals only', fsm), ('Neither', no)], p1, 'Both'))
        r = [x[0] for x in d['res']]
        f = p0 if ph == 'P' else d1
        what = 'met the expected standard in reading, writing and maths at the end of primary school in 2025/26' if ph == 'P' else 'on average in Attainment 8 in 2025/26'
        add(f'exp-both-res-{ph}', 'double', EXP, f(r[0]), (f'{f(r[0])} of disadvantaged pupils with special educational needs {what}, against {f(r[3])} of pupils with neither.' if ph == 'P' else f'Disadvantaged pupils with special educational needs scored {f(r[0])} {what}, against {f(r[3])} for pupils with neither.'), f'England. Pupils with SEN who are not disadvantaged: {f(r[1])}. Disadvantaged pupils without SEN: {f(r[2])}. Disadvantaged means eligible for free school meals in the past six years, or in care.', src('dd' + ph), link('inclusion', ph), 'See double disadvantage', bars([('Disadvantaged, with SEN', r[0]), ('With SEN only', r[1]), ('Disadvantaged only', r[2]), ('Neither', r[3])], f, 'Disadvantaged, with SEN'))
        t = [(y, n) for y, n in E[ph]['fore']]
        top = max(t, key=lambda q: q[1])
        if t[-1][1] < t[0][1] * .98 and top[0] == t[0][0] or 1 < [y for y, _ in t].index(top[0]) < len(t) - 1:
            m1 = lambda x: f'{x / 1e6:.2f}m'
            lead = f'Pupils in state {w} schools are forecast to fall from {m1(t[0][1])} in {yr(t[0][0])} to {m1(t[-1][1])} in {yr(t[-1][0])}.' if top[0] == t[0][0] else f'Pupils in state {w} schools are forecast to peak in {yr(top[0])}, at {m1(top[1])}.'
            add(f'exp-fore-{ph}', 'spaces', EXP, m1(t[-1][1] if top[0] == t[0][0] else top[1]), lead, f'Local authorities’ own forecasts for England, added together. By {yr(t[-1][0])} they expect {n0(t[-1][1])}.', src('cap'), link('places', ph), 'See places', bars([(yr(y), n) for y, n in t], m1, yr(t[-1][0] if top[0] == t[0][0] else top[0])))


def first():
    """The finding written into the page itself, for a reader without JavaScript; finding.js replaces it."""
    f = next((x for x in F if x['k'] == 'long-S-sev'), F[0])
    e = lambda t: escape(t, quote=True)
    return (f'<p class="fd-b">{e(f["b"])}</p><div class="fd-w"><h2 class="fd-t">{e(f["t"])}</h2><p class="fd-d">{e(f["d"])}</p>'
            f'<p class="fd-s">{e(f["s"])}</p><p class="fd-a"><a class="btn" href="{e(f["u"])}">{e(f["c"])}</a></p></div>')


def main(ks4, rc):
    F.clear()
    SEEN.clear()
    B, T, G = [J(f'site/attendance/data/{x}.json') for x in ('bench', 'patterns', 'pg')]
    two = f"DfE, Absence by school, {B['release']['autumn_spring']['release'][0].lower() + B['release']['autumn_spring']['release'][1:]}, published {day(B['release']['autumn_spring']['published'])}"
    in_year()
    attendance_long(B, T)
    pupil_groups(G)
    by_grade(T, two)
    contexts(two)
    kinds(B, two)
    places(B, G, two)
    enforcement()
    cards(rc)
    results(ks4)
    primary()
    words()
    curriculum()
    explore()
    bad = [f['k'] for f in F if re.search(r'\bnan\b|None|[{}]', f['t'] + f['d'] + f['b'])]
    if bad:
        raise SystemExit(f'findings: unfinished text in {bad[:5]}')
    json.dump({'built': datetime.date.today().isoformat(), 'f': F}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'findings: {len(F)} for the home page ({os.path.getsize(OUT) // 1024} KB)', dict(collections.Counter(f['g'] for f in F)))
    return F

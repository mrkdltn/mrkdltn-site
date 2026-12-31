"""Show Your Working: any school's published figures beside the country's, as a story to tap through (site/working/, site/assets/working.js).

  site/assets/home/working/<urn % 128>.json   {urn: record}, fetched for the one school a visitor has chosen
  site/assets/home/working/m.json             England, the dates of the releases, and the story for England alone
  site/assets/home/working/card.png           the share card, which names no school

A record: n name, p phase, t town, l local authority,
  a [absence, a year earlier, its similar schools, how many of them, England, how many of them had lower absence], hundredths of a point
  w [free school meals, English as an additional language, special educational needs], % of pupils; -1 where that is fewer than 10 pupils
  h overall absence in each full school year of m.json's `fy`, hundredths of a point, None where there is none (six years or more, or not written)
  r {k measure, v, w last year, s similar schools, e England, y [years], d [each similar school's figure],
     b key stage 2 only: [this school, its similar schools, England] for reading, writing and maths}
  i absence through illness [this school, its similar schools or None, England], hundredths of a point, the same terms as `a`
  k GCSE subjects, secondaries: [[name, entries per 100 pupils, the same across its similar schools], ...] the most popular first, outside
    English, maths and science; then `u`, the one few similar schools offer: [name, entries per 100, schools offering it, schools counted]
  r.h key stage 2 only: the higher standard [this school, its similar schools or None, England]
  d where its Year 11 went: [[destinations merged, %, England %], ...], largest first, 0-5 as named in working.js
  c [inspection date, publication date or '', [six grades as numbers]]
  g up to three strengths [figure, title, sentence, source]
  q up to two questions to look into next [title, sentence, link, link text, source]

Rules. A strength is written only when its test passes on unrounded figures, and the tests allow for small numbers: results and
persistent absence must clear the band that chance alone would give a group of that size. A strength never rests on being better than
England alone: that test (dropped 19 December 2026) was passed by 26-28% of the schools with the fewest pupils on free school meals and
almost none of those with the most, and was the whole reason the latter were likelier to be told that nothing stood out. Nothing is written for a school whose
figures show none; the page says so and asks the visitor instead. A question never says a school should have done better: it says
how many similar schools had a lower or higher figure (not where most of them did) and links to them. Ofsted's grades are shown as published, with no comment,
and are never used as a strength or a question. Rates only; nothing for fewer than 10 pupils; no cause is given for anything.
"""
import collections
import csv
import datetime as dt
import glob
import json
import os
import re
import shutil

import mine as M

OUT = os.path.join(M.SITE, 'assets', 'home', 'working')
SHARDS = 128
KIND = {'P': 'primary', 'S': 'secondary', 'X': 'special'}


EDITION = 'Spring 2027'          # the words of the story belong to this term: a new edition needs new words, not only new data
WHY = {          # the test each strength has passed, as the page states it; keep in step with the tests below
    'high': 'At least six in ten similar schools had higher absence, and the gap from the group was 0.3 percentage points or more.',
    'fell': 'The fall was 0.3 percentage points or more, at a school with at least 50 pupils in both years.',
    'pafell': 'The fall was bigger than chance would usually give a school of this size (1.96 standard errors).',
    'pa': 'The gap was bigger than chance would usually give a school of this size (1.96 standard errors).',
    'faster': 'The fall was bigger than England’s by more than chance would usually give a school of this size (1.96 standard errors).',
    'band': 'The gap was wider than the band the Ofsted Explorer treats as in line. That band is wider for smaller year groups.',
    'bandyr': 'The rise was wider than the band the Ofsted Explorer treats as in line. That band is wider for smaller year groups.',
    'long': 'The fall was half a percentage point or more.',
    'none': 'Here, none did.',
}


def r1(v):
    """to one decimal place, halves up, as the rest of the site rounds"""
    return int(abs(v) * 10 + .5 + 1e-9) / 10 * (1 if v >= 0 else -1)


def pc(v):
    return f'{r1(v / 100):.1f}%'


def pts(v):
    return f"{'+' if v > 0 else '−'}{abs(r1(v)):.1f}"


def whole(v):
    return f'{int(v + .5 + 1e-9)}%'


def chance(p, *ns):
    """1.96 standard errors of a share (hundredths of a point) at these numbers of pupils"""
    q = min(max(p / 10000, .02), .98)
    return 19600 * sum(q * (1 - q) / n for n in ns) ** .5


def fy(y):
    return f'{y}/{int(y[2:]) + 1}'


def absence(s, rec, now, was, E, where, B):
    h, w, m = s['h'].get(now), s['h'].get(was), B['min_enrol']
    if not h or h[0] < m:
        return [], []
    w = w if w and w[0] >= m else None
    nn = [where[u]['h'][now][1] for u in map(str, s.get('nn') or []) if u in where and (where[u]['h'].get(now) or [0])[0] >= m]
    sim, good, ask = s.get('sim'), [], []
    low, high, n = sum(v < h[1] for v in nn), sum(v > h[1] for v in nn), len(nn)
    rec['a'] = [h[1], w[1] if w else None, sim[0] if sim else None, n, E[s['ph']][now][0], low]
    if h[1] > 0 and h[4] is not None:
        rec['i'] = [h[4], s['simk'][0] if s.get('simk') else None, B['kinds']['E'][s['ph']][0]]
    T = f"the autumn and spring terms of {now[:4]}/{int(now[2:4]) + 1}"
    BOTH = f"the autumn and spring terms of {was[:4]}/{int(was[2:4]) + 1} and {now[:4]}/{int(now[2:4]) + 1}"
    src = f"DfE, Absence by school, {T[4:]}"
    if sim and n >= 10 and high / n >= .6 and r1((sim[0] - h[1]) / 100) >= .3:
        good.append((2 + high / n, 'a', [f'{high}/{n}', f'{high} of {n} similar schools had higher absence.', f'Here {pc(h[1])} of sessions were missed, against {pc(sim[0])} across those schools, over {T}.', src, 'high']))
    if w and min(h[0], w[0]) >= 50 and r1((w[1] - h[1]) / 100) >= .3:
        f = (w[1] - h[1]) / 100
        good.append((1.6 + min(f, 3) / 2, 'a', [pts(-f), f'Absence fell by {r1(f):.1f} percentage points in a year.', f'From {pc(w[1])} of sessions to {pc(h[1])}, comparing {BOTH}.', src, 'fell']))
    if w and min(h[0], w[0]) >= 50 and w[3] - h[3] > chance((w[3] + h[3]) / 2, h[0], w[0]):
        f = (w[3] - h[3]) / 100
        good.append((1.9 + min(f, 12) / 10, 'a', [pts(-f), f'Persistent absence fell by {r1(f):.1f} percentage points.', f'{pc(h[3])} of pupils missed a tenth or more of sessions, against {pc(w[3])} a year earlier, comparing {BOTH}.', src, 'pafell']))
    if sim and h[0] >= 50 and sim[2] - h[3] > chance(sim[2], h[0]):
        good.append((1.8, 'a', [pc(h[3]), 'Persistent absence is lower than at similar schools.', f'{pc(h[3])} of pupils missed a tenth or more of sessions, against {pc(sim[2])} across {n} similar schools, over {T}.', src, 'pa']))
    y0, y1 = '2022', B['fy_last']
    a, z = s['h'].get(y0), s['h'].get(y1)
    if a and z and min(a[0], z[0]) >= 50:
        f, e = a[3] - z[3], E[s['ph']][y0][2] - E[s['ph']][y1][2]
        if f > 0 and f - e > chance((a[3] + z[3]) / 2, a[0], z[0]):
            good.append((1.7, 'a', [pts(-f / 100), 'Persistent absence has fallen faster than in England.', f"From {pc(a[3])} of pupils in {fy(y0)} to {pc(z[3])} in {fy(y1)}, a fall of {r1(f / 100):.1f} points. Across England’s {KIND[s['ph']]} schools it was {r1(e / 100):.1f}.", 'DfE, Pupil absence in schools, full years', 'faster']))
    long = [(s['h'].get(y) or [0, None])[1] if (s['h'].get(y) or [0])[0] >= m else None for y in B['fy']]
    if sum(v is not None for v in long) >= 6 and long[-1] is not None:
        rec['h'] = long
    c = s.get('ctx')
    if c and None not in c[:4] and c[4] >= 50:
        rec['w'] = [v if v * c[4] / 100 >= 9.5 else -1 for v in (c[0], c[1], round(c[2] + c[3], 1))]
    if n >= 10 and 0 < low <= .6 * n:
        ask.append([f"{low} of {n} similar schools had lower absence.", 'Who are they, and what could you swap notes on?' if low > 1 else 'Which one is it, and what could you swap notes on?', 'ax', 'See the similar schools', src])
    elif n >= 10 and low:
        ask.append([f"There are {n} schools like this one to swap notes with on attendance.", 'They have the most similar pupils. Some will have tried something worth borrowing.', 'ax', 'See the similar schools', src])
    return good, ask


def similar(good, ask, rec, unit, name, src, v, w, sim, h, vals, years, ahead):
    """results: one measure against its 50 similar schools and against last year; h is the band chance alone would give"""
    fmt = (lambda x: f'{r1(x):.1f}') if unit == '' else whole
    up, d = sum(x > v for x in vals), v - sim
    if d > h:
        beat = sum(x < v for x in vals)
        good.append((2.4 + d / h / 4, 'r', [pts(d) if unit == '' else fmt(v), f'{name[0]} are above those of similar schools' + (', for the second year running.' if ahead else '.'), f"{fmt(v)} {name[1]} in {years[0]}, against an average of {fmt(sim)}. That is higher than {beat} of the {len(vals)} schools most like it.", src, 'band']))
    if w is not None and v - w > h:
        good.append((2.2 + (v - w) / h / 4, 'r', [pts(v - w) if unit == '' else f'+{int(v + .5) - int(w + .5)}', f'{name[0]} are up on the year before.', f'{fmt(v)} {name[1]} in {years[0]}, against {fmt(w)} in {years[1]}.', src, 'bandyr']))
    if 0 < up <= .6 * len(vals):
        ask.append([f"{up} of {len(vals)} similar schools had {'a higher Attainment 8' if unit == '' else 'a higher figure in reading, writing and maths'}.", 'Similar pupils, different answers. Who would you ring first?', 'oe', 'See who they are', src])
    elif up:
        ask.append([f"Somewhere in these {len(vals)} similar schools is a phone call worth making about results.", 'Similar pupils, different answers. Who would you ring first?', 'oe', 'See who they are', src])


def leavers():
    """{urn: [[destinations, %, England %], ...]}, already put together by the rule of 10 in scripts/fetch_ks4_destinations.py"""
    p = os.path.join(M.ROOT, 'data', 'raw', 'ks4_destinations.csv')
    return {r['urn']: json.loads(r['groups']) for r in M.raw('ks4_destinations.csv')} if os.path.exists(p) else {}


NAMES = {'Art & Design': 'Art and design', 'D & T': 'Design and technology', 'Dance: General': 'Dance', 'French Language': 'French', 'Food Technology': 'Food',
         'Music Studies (General)': 'Music', 'Psychology (General)': 'Psychology', 'Speech & Drama': 'Drama', 'Sports Studies': 'PE', 'Media Studies': 'Media studies',
         'Religious Studies': 'Religious studies', 'Computer Science': 'Computer science', 'Business Studies': 'Business', 'Electronics (Physics)': 'Electronics',
         'Engineering Studies': 'Engineering', 'Classical Civilisation': 'Classical civilisation', 'Ancient History': 'Ancient history', 'Greek (Classic)': 'Classical Greek'}
CORE = {'English Language', 'English Literature', 'Maths (General)', 'Statistics', 'Biology', 'Chemistry (General)', 'Physics (General)', 'Science Double Award', 'Community Development'}
HOME = {'Arabic', 'Bengali', 'Chinese', 'Greek', 'Gujarati', 'Hebrew Language', 'Italian', 'Japanese Language', 'Persian Language', 'Polish', 'Portuguese', 'Punjabi', 'Russian', 'Turkish', 'Urdu',
        'Other Classical Languages'}          # often sat by pupils who speak them at home, so never singled out as unusual


def subjects():
    """{urn: {k, u}} from data/raw/ks4_subjects.json, where a subject with fewer than 10 entries has already been left out"""
    D = json.load(open(os.path.join(M.ROOT, 'data', 'raw', 'ks4_subjects.json'), encoding='utf-8'))
    out = {}
    for u, v in D['s'].items():
        n, rows = v[0], [(D['subj'][r[0]], min(100, 100 * r[1] / v[0]), *(r[2:] or (None, None, 0))) for r in v[2]]
        rows = sorted((r for r in rows if r[0] not in CORE), key=lambda r: -r[1])
        if n < 30 or len(rows) < 3:
            continue
        o = {'k': [[NAMES.get(r[0], r[0]), round(r[1]), round(r[2]) if r[4] >= 30 else None] for r in rows[:3]]}
        rare = [r for r in rows if r[0] not in HOME and r[4] >= 30 and r[3] <= .4 * r[4] and r[1] >= 5]
        if rare:
            r = min(rare, key=lambda r: (r[3], -r[1]))
            o['u'] = [NAMES.get(r[0], r[0]), round(r[1]), r[3], r[4]]
        out[u] = o
    return out


def pick(good):
    """the strongest three, at most two about the same thing, in order"""
    out, n = [], collections.Counter()
    for _, kind, s in sorted(good, key=lambda g: -g[0]):
        if n[kind] < 2 and s[0] not in [o[0] for o in out] and len(out) < 3:
            out.append(s)
            n[kind] += 1
    return out


def main(ks4, rc):
    B, P = M.J('attendance', 'data', 'bench.json'), M.J('attendance', 'data', 'pulse.json')
    now = B['latest']
    was, E = f'{int(now[:4]) - 1}{now[4:]}', B['bench']['E']
    where, S = {}, {}
    good, ask = collections.defaultdict(list), collections.defaultdict(list)
    for p in glob.glob(os.path.join(M.SITE, 'attendance', 'data', 'sch', '*.json')):
        where.update(json.load(open(p, encoding='utf-8')))
    for u, s in where.items():
        S[u] = {'n': s['n'], 'p': M.PHASE.get(s['ph'], ''), 't': s['town'], 'l': B['la_names'].get(s['la'], '')}
        g, q = absence(s, S[u], now, was, E, where, B)
        good[u] += g
        ask[u] += q
    for r in list(ks4) + list(rc):
        S.setdefault(r['urn'], {'n': r['name'], 'p': r.get('phase') or 'Secondary', 't': r.get('town') or r.get('la') or '', 'l': r.get('la') or ''})
    # GCSE
    num, A8 = M.num, {r['urn']: M.num(r['a8']) for r in ks4 if (M.num(r['pupils']) or 0) >= 10}
    near = {r['urn']: r['nn'].split() for r in M.raw('ks4_model_v3.csv')}
    src = 'DfE, Key stage 4 performance, 2025/26 (provisional); similar schools from the Ofsted Explorer'
    for r in ks4:
        u, v = r['urn'], A8.get(r['urn'])
        if v is None:
            continue
        vals = [A8[x] for x in near.get(u, []) if A8.get(x) is not None]
        sim, w = num(r['ss_mean']), num(r['a8_25']) if (num(r['pupils_25']) or 0) >= 10 else None
        S[u]['r'] = {'k': 'a8', 'v': v, 'w': w, 's': sim, 'e': round(v - num(r['nat_diff']), 1), 'y': ['2025/26', '2024/25'], 'd': vals}
        if sim is not None and num(r['ss_h']) and len(vals) >= 30:
            similar(good[u], ask[u], S[u], '', ('GCSE results', 'on Attainment 8'), src, v, w, sim, num(r['ss_h']), vals, ['2025/26', '2024/25'], r['a8_band25'] in ('Above', 'Well above'))
        e, es, eh = num(r['em5']), num(r['em5_ss']), num(r['em5_h'])
        if e is not None and es is not None and eh and e - es > eh:
            good[u].append((2.0, 'r', [whole(e), 'More pupils gained grade 5 in English and maths than at similar schools.', f'{whole(e)} gained grade 5 or above in both in 2025/26, against {whole(es)} at similar schools.', src, 'band']))
    # after Year 11
    went, before = leavers(), {r['urn']: r['pred'] for r in M.raw('attendance', 'schools.csv')}
    for u, s in S.items():
        d = went.get(u) or went.get(before.get(u))
        if d and s['p'] == 'Secondary':
            s['d'] = d
    for u, o in subjects().items():
        if u in S and S[u]['p'] == 'Secondary':
            S[u].update(o)
    # key stage 2
    meta = M.J('explorer', 'data', 'ks2', 'meta.json')
    years = [meta['year'].split()[0], meta['last_year']]
    K2 = {}
    for p in glob.glob(os.path.join(M.SITE, 'explorer', 'data', 'ks2', '[0-9]*.json')):
        K2.update(json.load(open(p, encoding='utf-8')))
    src = f"DfE, Key stage 2 attainment, {meta['year'].replace(' revised', ' (revised)')}; similar schools from the Ofsted Explorer"
    for u, k in K2.items():
        if u not in S or k.get('r') is None or 'r' in S[u] or (k.get('n') or 0) < 10:
            continue
        vals, ss = [x[1] for x in k.get('nn') or [] if x[1] is not None], k.get('ss')
        S[u]['r'] = {'k': 'rwm', 'v': k['r'], 'w': k.get('r24'), 's': ss[0] if ss else None, 'e': meta['national']['r'], 'y': years, 'd': vals}
        if None not in [k.get(x) for x in ('rd', 'wr', 'ma', 'srd', 'swr', 'sma')]:
            S[u]['r']['b'] = [[k[x], k['s' + x], meta['national'][x]] for x in ('rd', 'wr', 'ma')]
        if k.get('hi') is not None:
            S[u]['r']['h'] = [k['hi'], k.get('shi'), meta['national']['hi']]
        row = [x for x in k.get('R') or [] if x[0] == '50 similar schools']
        if not ss or not row or len(vals) < 30:
            continue
        h = (row[0][4] - row[0][3]) / 2
        ahead = any(x[0].startswith('Last year') and x[5] in ('Above', 'Well above') for x in k['R'])
        similar(good[u], ask[u], S[u], '%', ('Key stage 2 results', 'of pupils met the expected standard in reading, writing and maths'), src, k['r'], k.get('r24'), ss[0], h, vals, years, ahead)
        sub = [(k[a] - k[b], n, k[a], k[b]) for a, b, n in (('rd', 'srd', 'Reading'), ('wr', 'swr', 'Writing'), ('ma', 'sma', 'Maths')) if k.get(a) is not None and k.get(b) is not None]
        if sub and max(sub)[0] > h:
            d, n, a, b = max(sub)
            good[u].append((2.1, 'r', [whole(a), f'{n} stands out against similar schools.', f'{whole(a)} of pupils met the expected standard in {n.lower()} in {years[0]}, against {whole(b)} at similar schools.', src, 'band']))
    # report cards
    pub = {}
    for r in M.raw('reports_daily.csv'):
        if (r['published'] or '') > pub.get(r['urn'], ('',))[0]:
            pub[r['urn']] = (r['published'], r['insp_date'])
    done, clear, seen = collections.Counter(), collections.Counter(), 0
    for r in rc:
        g = [M.GRADES.index(r[k]) if r.get(k) in M.GRADES else -1 for k in M.AREAS]
        if max(g) < 0:
            continue
        p = pub.get(r['urn'], ('', ''))
        S[r['urn']]['c'] = [r['insp_date'], p[0] if p[1] == r['insp_date'] else '', g]
        seen += 1
        if min(g) >= 0:
            ph = (r.get('phase') or 'Secondary')[:1]
            done[ph] += 1
            clear[ph] += max(g) <= 2
    n = collections.Counter()
    for u, s in S.items():
        s['g'], s['q'] = pick(good[u]), ask[u][:2]
        n[len(s['g'])] += 1
    # England
    who = {}          # every school of the phase in the same file, pooled
    for k, w in M.PHASE.items():
        C = [s['ctx'] for s in where.values() if s['ph'] == k and s.get('ctx') and None not in s['ctx'][:4]]
        who[w] = [round(sum(f(c) * c[4] for c in C) / sum(c[4] for c in C), 2) for f in (lambda c: c[0], lambda c: c[1], lambda c: c[2] + c[3])]
    y1, y0 = str(P['years'][-1]), str(P['years'][-2])
    Y = P['ytd']['E92000001']
    cards = {w: [clear[k], done[k]] for k, w in (('P', 'Primary'), ('S', 'Secondary')) if done[k] >= 30}
    doc = {'ed': EDITION, 'why': WHY, 'y': {w: [Y[y1][k]['abs'], Y[y0][k]['abs']] for k, w in [('A', 'All')] + list(M.PHASE.items())}, 'to': P['release']['to'], 'ypub': P['release']['published'],
           'cn': seen, 'ct': max(v[0] for v in pub.values()), 'cc': cards, 'who': who, 'fy': B['fy'], 'fe': {w: [E[k][y][0] for y in B['fy']] for k, w in M.PHASE.items()}, 'close': '2027-02-07',
           'E': {'n': 'England', 'p': '', 't': '', 'l': '', 'h': [E['A'][y][0] for y in B['fy']], 'a': [E['A'][now][0], E['A'][was][0], None, 0, None, 0], 'g': [], 'q': []}}
    long = {k: (E[k]['2022'], E[k][B['fy_last']]) for k in 'PS'}
    for k, w in (('S', 'secondary'), ('P', 'primary')):
        a, z = long[k]
        f = (a[2] - z[2]) / 100
        if f >= .5:
            doc['E']['g'].append([pts(-f), f'Persistent absence in {w} schools has fallen by {r1(f):.1f} percentage points.', f"{pc(z[2])} of pupils missed a tenth or more of sessions in {B['fy_last']}/{int(B['fy_last'][2:]) + 1}, against {pc(a[2])} in 2022/23.", 'DfE, Pupil absence in schools, full years', 'long'])
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    sh = collections.defaultdict(dict)
    for u, s in S.items():
        sh[int(u) % SHARDS][u] = s
    size = 0
    for k, v in [(str(i), sh[i]) for i in range(SHARDS)] + [('m', doc)]:
        p = os.path.join(OUT, k + '.json')
        json.dump(v, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
        size += os.path.getsize(p)
    card()
    print(f'show your working: {len(S):,} schools, {size // 1024:,} KB; strengths found: ' + ', '.join(f'{k} for {n[k]:,}' for k in sorted(n)))


def fitted(sans, text, size, width):
    """The heaviest weight at the largest size that keeps the text inside the width."""
    while size > 40 and sans(size, 900).getlength(text) > width:
        size -= 5
    return sans(size, 900)


def card():
    """1200 x 630: the edition's year written in dots, the way the story opens"""
    from PIL import Image, ImageDraw
    import cards as C
    _, sans = C.site_meta.fonts()
    k = 2
    im = Image.new('RGB', (C.W * k, C.H * k), '#1C4587')
    d = ImageDraw.Draw(im)
    mask = Image.new('L', (C.W, C.H), 0)
    ImageDraw.Draw(mask).text((600, 316), EDITION[-4:], font=fitted(sans, EDITION[-4:], 470, 1130), fill=255, anchor='mm')
    step = 17
    for j, y in enumerate(range(20, C.H, step)):
        for i, x in enumerate(range(20, C.W, step)):
            if mask.getpixel((x, y)) > 120:
                c = ('#EDBB3C', '#EDBB3C', '#EDBB3C', '#9CCBEA', '#FFFFFF')[(i * 7 + j * 11 + i * j) % 5]
                d.ellipse([(x - 7) * k, (y - 7) * k, (x + 7) * k, (y + 7) * k], fill=c)
    d.text((64 * k, 92 * k), 'Show your working.', font=sans(64 * k, 800), fill='#FFFFFF', anchor='ls')
    d.text((64 * k, 584 * k), 'Pick any school in England. Guess, then see the sums.', font=sans(28 * k, 600), fill='#FFFFFF', anchor='ls')
    d.text(((C.W - 64) * k, 584 * k), 'mrkdltn.com/working', font=sans(26 * k, 600), fill='#EDBB3C', anchor='rs')
    im.resize((C.W, C.H), Image.LANCZOS).quantize(128).save(os.path.join(OUT, 'card.png'), optimize=True)

    door()


def door():
    """The same dots as a small drawing, for the way in on the home page."""
    from PIL import Image, ImageDraw
    import cards as C
    _, sans = C.site_meta.fonts()
    mask = Image.new('L', (1040, 360), 0)
    ImageDraw.Draw(mask).text((520, 180), EDITION[-4:], font=fitted(sans, EDITION[-4:], 455, 1010), fill=255, anchor='mm')
    col = collections.defaultdict(str)
    for j, y in enumerate(range(9, 360, 17)):
        for i, x in enumerate(range(9, 1040, 17)):
            if mask.getpixel((x, y)) > 120:
                col[('#EDBB3C', '#EDBB3C', '#EDBB3C', '#9CCBEA', '#FFFFFF')[(i * 7 + j * 11 + i * j) % 5]] += f'M{x} {y}h0'
    with open(os.path.join(OUT, 'dots.svg'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 360" fill="none" stroke-width="14" stroke-linecap="round">' + ''.join(f'<path stroke="{c}" d="{d}"/>' for c, d in col.items()) + '</svg>')


if __name__ == '__main__':
    def cols(p):
        j = M.J(*p)
        return [{c: ('' if j['data'][c][i] is None else j['codes'][c][j['data'][c][i]] if c in j['codes'] else str(j['data'][c][i])) for c in j['cols']} for i in range(j['n'])]
    main(cols(('explorer', 'data', 'ks4.json')), cols(('explorer', 'data', 'rc.json')))

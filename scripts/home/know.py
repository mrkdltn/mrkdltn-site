"""How well do you know your school?, a round of Educated Guess about one school the player chooses (site/guess/school/).

  site/assets/home/know/<urn % 128>.json   {urn: record}, fetched for the one school chosen
  site/assets/home/know/m.json             England, every local authority, the years and the sources
  site/assets/home/draw/school.png, own/<score>.png    share cards; none names a school

The questions are put together from these figures in site/assets/know.js, which also scores them by the rule in draw.py. A record:
  n name, p phase (P, S, X), t town, l local authority code
  c [free school meals, first language other than English, SEN support], % of pupils in the January census
  h overall absence in each full year of m.fy, %, null where there is none; years before a school was renumbered, as when it became an academy, are the one school it replaced
  a [similar schools with higher overall absence, with lower, how many] in the latest two terms
  q [persistent absence in those terms, its similar schools together], %
  r GCSE [Attainment 8, its similar schools' average, England, local authority]; k key stage 2 [reading, writing, maths], % at the expected standard
  b [similar schools with lower results, with higher, how many]: Attainment 8, or reading, writing and maths together

Published figures only. Nothing for a school with fewer than 10 pupils in the figure; a pupil group is left out where it, or the rest of
the school, is fewer than 10 pupils; a local authority needs three schools. Severe absence and report-card grades are never asked about.
The page states figures and passes no verdict on a school. Which school a player chooses is kept in their browser and never sent.
"""
import collections
import datetime as dt
import glob
import json
import os
import shutil

import mine as M

OUT = os.path.join(M.SITE, 'assets', 'home', 'know')
DRAW = os.path.join(M.SITE, 'assets', 'home', 'draw')
SHARDS = 128          # know.js divides by the same number
MIN = 10


def when(d):
    d = dt.date.fromisoformat(d)
    return f'{d.day} {d:%B %Y}'


def yr(y):
    return f'{y[:4]}/{(int(y[:4]) + 1) % 100:02d}'


def counts(v, others):
    """[lower, higher, all] on unrounded figures"""
    return [sum(x < v for x in others), sum(x > v for x in others), len(others)]


def main(ks4, rc):
    import draw_bank as D
    B = M.J('attendance', 'data', 'bench.json')
    now, E = B['latest'], B['bench']['E']
    years = sorted(y for y in E['S'] if y.isdigit())
    fy = [str(y) for y in range(int(years[0]), int(years[-1]) + 1)]
    pct = lambda v: round(v / 100, 4)
    at = {}
    for p in glob.glob(os.path.join(M.SITE, 'attendance', 'data', 'sch', '*.json')):
        at.update(json.load(open(p, encoding='utf-8')))
    ok = lambda u, y: (u in at and (at[u]['h'].get(y) or [0])[0] >= MIN)
    S = {}
    for u, s in at.items():
        r = S[u] = {'n': s['n'], 'p': s['ph'], 't': s['town'], 'l': s['la']}
        h = [pct(s['h'][y][1]) if ok(u, y) else None for y in fy]
        if sum(v is not None for v in h) >= 4:
            r['h'] = h
        if ok(u, now):
            near = [at[str(x)]['h'][now][1] for x in s.get('nn') or [] if ok(str(x), now)]
            if len(near) >= 15:
                low, high, n = counts(s['h'][now][1], near)
                r['a'] = [high, low, n]
            r['q'] = [pct(s['h'][now][3]), pct(s['sim'][2]) if s.get('sim') else None]
    # who the pupils are
    tot = collections.defaultdict(lambda: [[0, 0], [0, 0], [0, 0]])
    for r in M.raw('attendance', 'school_context.csv'):
        u, n = r['urn'], int(r['pupils'] or 0)
        if u not in S:
            continue
        c = []
        for i, k in enumerate(('fsm_pct', 'eal_pct', 'sen_pct')):
            v = M.num(r[k])
            if v is not None:
                tot[S[u]['p']][i][0] += v * n
                tot[S[u]['p']][i][1] += n
            c.append(v if v is not None and MIN <= v * n / 100 <= n - MIN else None)
        if sum(v is not None for v in c) >= 2:
            S[u]['c'] = c
    # GCSE
    code = {v: k for k, v in B['la_names'].items()}
    A8 = {r['urn']: M.num(r['a8']) for r in ks4 if M.num(r['a8']) is not None and (M.num(r['pupils']) or 0) >= MIN}
    la = collections.defaultdict(list)
    for r in ks4:
        if r['urn'] in A8:
            la[r['la']].append((A8[r['urn']], M.num(r['pupils'])))
    mean = {k: round(sum(a * n for a, n in v) / sum(n for _, n in v), 2) for k, v in la.items() if len(v) >= 3}
    near = {r['urn']: r['nn'].split() for r in M.raw('ks4_model_v3.csv')}
    for r in ks4:
        u = r['urn']
        if u not in A8:
            continue
        s = S.setdefault(u, {'n': r['name'], 'p': 'S', 't': r.get('town') or r['la'], 'l': code.get(r['la'], '')})
        sim, gap = M.num(r['ss_mean']), M.num(r['nat_diff'])
        if sim is not None and gap is not None:
            s['r'] = [A8[u], sim, round(A8[u] - gap, 1), mean.get(r['la'])]
        o = [A8[x] for x in near.get(u, []) if x in A8]
        if len(o) >= 30:
            s['b'] = counts(A8[u], o)
    # key stage 2
    meta, K = M.J('explorer', 'data', 'ks2', 'meta.json'), {}
    for p in glob.glob(os.path.join(M.SITE, 'explorer', 'data', 'ks2', '[0-9]*.json')):
        K.update(json.load(open(p, encoding='utf-8')))
    for u, k in K.items():
        if u not in S or 'r' in S[u] or (k.get('n') or 0) < MIN:
            continue
        v = [k.get('rd'), k.get('wr'), k.get('ma')]
        if None not in v:
            S[u]['k'] = v
        o = [x[1] for x in k.get('nn') or [] if x[1] is not None]
        if k.get('r') is not None and len(o) >= 30:
            S[u]['b'] = counts(k['r'], o)
    num = lambda s: sum(k in s for k in ('c', 'h', 'a', 'q')) + sum(k in s for k in ('r', 'k', 'b'))
    S = {u: s for u, s in S.items() if num(s) >= 3}
    rel, cen = B['release'], M.J('..', 'data', 'raw', 'attendance', 'context_release.json')
    two = f'autumn and spring terms of {yr(now)}'
    doc = {'fy': [yr(y) for y in fy], 'two': two,
           'E': {p: {'h': [pct(E[p][y][0]) if y in E[p] else None for y in fy], 'q': pct(E[p][now][2]), 'c': [round(a / n, 1) for a, n in tot[p]] if all(n for _, n in tot[p]) else None} for p in 'PSX'},
           'k': [meta['national'][x] for x in ('rd', 'wr', 'ma')], 'ky': meta['year'].split()[0],
           'la': {c: [n, {p: pct(B['bench'][c][p][now][2]) for p in 'PSX' if c in B['bench'] and (B['bench'][c].get(p, {}).get(now) or [0] * 4)[3] >= 3}] for c, n in B['la_names'].items()},
           's': {'c': f"DfE, Schools, pupils and their characteristics, published {when(cen['census']['published'])}, and Special educational needs in England, published {when(cen['sen']['published'])}; January 2026 census",
                 'h': f"DfE, Absence rates by school level, {yr(years[-1])}, published {when(rel['full_year']['published'])}",
                 'a': f"DfE, Absence by school, {two}, published {when(rel['autumn_spring']['published'])}",
                 'r': D.K4SRC, 'k': f"DfE, Key stage 2 attainment, {meta['year'].replace(' revised', ' (revised)')}, published {when(meta['release']['performance']['published'])}"}}
    doc['v'] = '|'.join([years[-1], now, cen['census']['published'], rel['autumn_spring']['published'], '2025/26p', meta['release']['performance']['published']])          # a new release starts every school afresh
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
    cards()
    print(f"know your school: {len(S):,} schools, {size // 1024:,} KB; " + ', '.join(f"{n:,} with {k}" for k, n in sorted(collections.Counter(min(5, num(s)) for s in S.values()).items())) + ' questions')


def cards():
    """1200 x 630: a hundred dots. The card for a score fills that many of them, so it shows the score and no fact about a school."""
    from PIL import Image, ImageDraw
    import cards as C
    disp, sans = C.site_meta.fonts()
    os.makedirs(os.path.join(DRAW, 'own'), exist_ok=True)
    for s in [None] + list(range(101)):
        im = Image.new('RGB', (C.W, C.H), C.MIDNIGHT)
        d = ImageDraw.Draw(im)
        d.text((64, 60), 'mrkdltn.com', font=disp(31), fill=C.IVORY)
        if s is None:
            d.text((64, 196), 'Educated Guess', font=sans(26, 650), fill=C.BRASS, anchor='ls')
            for i, t in enumerate(('How well', 'do you know', 'your school?')):
                d.text((64, 222 + 98 * i), t, font=disp(90), fill=C.IVORY)
        else:
            d.text((64, 196), 'How well do I know my school?', font=sans(30, 650), fill=C.BRASS, anchor='ls')
            d.text((64, 214), f'{s}', font=disp(190), fill=C.IVORY)
            d.text((64, 474), 'out of 100. And you?', font=disp(56), fill=C.IVORY, anchor='ls')
        d.text((64, C.FOOT), 'Guess the figures for any school in England', font=sans(24, 500), fill=C.SLATE, anchor='ls')
        k = 3
        g = Image.new('RGB', (440 * k, 440 * k), C.MIDNIGHT)
        e = ImageDraw.Draw(g)
        on = '#C9A24B' if s is None or s >= 75 else '#4E9488' if s >= 50 else '#8A94A6'
        for i in range(100):
            x, y = (22 + 44 * (i % 10)) * k, (22 + 44 * (i // 10)) * k
            lit = i == 43 if s is None else i < s
            e.ellipse([x - 16 * k, y - 16 * k, x + 16 * k, y + 16 * k], fill=on if lit else '#24364F')
        im.paste(g.resize((440, 440), Image.LANCZOS), (700, 95))
        im.quantize(64).save(os.path.join(DRAW, 'school.png' if s is None else os.path.join('own', f'{s}.png')), 'PNG', optimize=True)


if __name__ == '__main__':
    def cols(p):
        j = M.J(*p)
        return [{c: ('' if j['data'][c][i] is None else j['codes'][c][j['data'][c][i]] if c in j['codes'] else str(j['data'][c][i])) for c in j['cols']} for i in range(j['n'])]
    main(cols(('explorer', 'data', 'ks4.json')), cols(('explorer', 'data', 'rc.json')))

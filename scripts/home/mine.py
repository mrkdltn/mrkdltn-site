"""'Your school' on the home page: a small record for every school and local authority, read by site/assets/mine.js.

  site/assets/home/mine/<urn % 128>.json   {urn: record}, fetched for the one school a visitor has chosen
  site/assets/home/mine/la.json            every local authority, and the dates of the releases behind it all

A school's record: n name, p phase, t town, l local authority code, o 1 if it has an Ofsted Explorer page,
  a [this period, a year earlier, its similar schools, how many of them] overall absence in hundredths of a point
  r [measure, this year, its 50 similar schools, England, last year] results
  c [inspection date, publication date or '', [six grades as numbers]] its report card
A local authority's: n name, a {phase: [this period, a year earlier]}, y {phase: [this year so far, same point last year]},
  c report cards published, w {publication date: how many} for the last 120 days.

Rates only, never pupil counts; nothing for a school with fewer than 10 pupils in the figure, nor for an area with fewer than
three schools of the phase. Which school a visitor chooses is kept in their browser and never sent.
"""
import collections
import csv
import datetime as dt
import glob
import json
import os
import shutil

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SITE = os.path.join(ROOT, 'site')
OUT = os.path.join(SITE, 'assets', 'home', 'mine')
SHARDS = 128
GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']
AREAS = ['g_ach', 'g_ct', 'g_inc', 'g_ab', 'g_pd', 'g_lg']
PHASE = {'P': 'Primary', 'S': 'Secondary', 'X': 'Special'}


def J(*p):
    return json.load(open(os.path.join(SITE, *p), encoding='utf-8'))


def raw(*p):
    return csv.DictReader(open(os.path.join(ROOT, 'data', 'raw', *p), encoding='utf-8-sig', newline=''))


def num(v):
    return float(v) if v not in (None, '') else None


def main(ks4, rc):
    B, P = J('attendance', 'data', 'bench.json'), J('attendance', 'data', 'pulse.json')
    now, was = B['latest'], f"{int(B['latest'][:4]) - 1}{B['latest'][4:]}"
    S, code = {}, {v: k for k, v in B['la_names'].items()}
    for p in glob.glob(os.path.join(SITE, 'attendance', 'data', 'sch', '*.json')):
        for u, s in json.load(open(p, encoding='utf-8')).items():
            r = S[u] = {'n': s['n'], 'p': PHASE.get(s['ph'], ''), 't': s['town'], 'l': s['la']}
            h = s['h'].get(now)
            if h and h[0] >= B['min_enrol']:
                w = s['h'].get(was)
                r['a'] = [h[1], w[1] if w and w[0] >= B['min_enrol'] else None, s['sim'][0] if s.get('sim') else None, len(s.get('nn') or [])]
    pub = {}
    for r in raw('reports_daily.csv'):
        if (r['published'] or '') > pub.get(r['urn'], ('',))[0]:
            pub[r['urn']] = (r['published'], r['insp_date'])
    for r in list(ks4) + list(rc):
        s = S.setdefault(r['urn'], {'n': r['name'], 'p': r.get('phase') or 'Secondary', 't': r.get('town') or r.get('la') or '', 'l': code.get(r.get('la'), '')})
        s['o'] = 1
    for r in ks4:
        if num(r['a8']) is not None and (num(r['pupils']) or 0) >= 10:
            S[r['urn']]['r'] = ['a8', num(r['a8']), num(r['ss_mean']), round(num(r['a8']) - num(r['nat_diff']), 1) if num(r['nat_diff']) is not None else None, num(r['a8_25'])]
    meta = J('explorer', 'data', 'ks2', 'meta.json')
    for p in glob.glob(os.path.join(SITE, 'explorer', 'data', 'ks2', '[0-9]*.json')):
        for u, k in json.load(open(p, encoding='utf-8')).items():
            if u in S and k.get('r') is not None and 'r' not in S[u]:
                S[u]['r'] = ['rwm', k['r'], (k.get('ss') or [None])[0], meta['national']['r'], k.get('r25')]
    total, recent = collections.Counter(), collections.defaultdict(collections.Counter)
    last = max(v[0] for v in pub.values())
    since = (dt.date.fromisoformat(last) - dt.timedelta(days=120)).isoformat()
    for r in rc:
        s, p = S[r['urn']], pub.get(r['urn'], ('', ''))
        g = [GRADES.index(r[k]) if r.get(k) in GRADES else -1 for k in AREAS]
        if max(g) >= 0:
            s['c'] = [r['insp_date'], p[0] if p[1] == r['insp_date'] else '', g]
            total[s['l']] += 1
            if s['c'][1] > since:
                recent[s['l']][s['c'][1]] += 1
    y1, y0 = str(P['years'][-1]), str(P['years'][-2])
    size = collections.Counter((s['l'], s['p'][:1]) for s in S.values() if 'a' in s)
    A = {}
    for c, name in B['la_names'].items():
        b, y = B['bench'].get(c, {}), P['ytd'].get(c, {})
        a = {'n': name, 'a': {}, 'y': {}, 'c': total[c], 'w': dict(recent[c])}
        for ph, w in PHASE.items():
            v = b.get(ph, {})
            if v.get(now) and v[now][3] >= 3:
                a['a'][ph] = [v[now][0], v[was][0] if v.get(was) and v[was][3] >= 3 else None]
            if size[(c, w[:1])] >= 3 or w == 'Special' and v.get(now) and v[now][3] >= 3:
                t, u = y.get(y1, {}).get(ph), y.get(y0, {}).get(ph)
                if t and u:
                    a['y'][ph] = [t['abs'], u['abs']]
        A[c] = a
    E = P['ytd']['E92000001']
    rel = B['release']['autumn_spring']
    M = {'a': {'k': now, 'pub': rel['published'], 'e': {ph: B['bench']['E'][ph][now][0] for ph in PHASE}},
         'y': {'to': P['release']['to'], 'pub': P['release']['published'], 'e': {ph: [E[y1][ph]['abs'], E[y0][ph]['abs']] for ph in PHASE}},
         'r': {'a8': 'Key stage 4 performance 2025/26 (provisional)', 'rwm': f"Key stage 2 attainment {meta['year'].replace(' revised', ' (revised)')}"},
         'ry': {'a8': ['2025/26', '2024/25'], 'rwm': [meta['year'].split()[0], meta['last_year']]}, 'c': last}
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    sh = collections.defaultdict(dict)
    for u, s in S.items():
        sh[int(u) % SHARDS][u] = s
    n = 0
    for k, v in [(str(i), sh[i]) for i in range(SHARDS)] + [('la', {'m': M, 'la': A})]:
        p = os.path.join(OUT, k + '.json')
        json.dump(v, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
        n += os.path.getsize(p)
    print(f'your school: {len(S):,} schools and {len(A)} local authorities, {n // 1024:,} KB')


if __name__ == '__main__':
    def cols(p):
        j = J(*p)
        return [{c: ('' if j['data'][c][i] is None else j['codes'][c][j['data'][c][i]] if c in j['codes'] else str(j['data'][c][i])) for c in j['cols']} for i in range(j['n'])]
    main(cols(('explorer', 'data', 'ks4.json')), cols(('explorer', 'data', 'rc.json')))

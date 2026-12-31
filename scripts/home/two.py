"""Two children, one birthday (/two/): two neighbourhoods, and the schools near each (site/assets/home/two/).

Called by home_data.py in every build. Neighbourhood figures and the postcode lookup are fetched by scripts/fetch_neighbourhoods.py;
school figures are the ones the two Explorers use. Writes
  m/<n>.json   the neighbourhoods, in 128 files by the last digits of the code (SHARDS here and in two.js must agree)
  pc/<AB1>.json  for each first half of a postcode, the second halves in each neighbourhood (so the page fetches a file by the first half only)
  map.json     outlines (units of 50 m) and town names, for the map (two-map.js); drawn here, with no map service
  list.json    names and districts, for the button that picks another pair; core.json, England's figures.
Rules: the schools are the nearest five primaries and nearest three secondaries to the middle of the neighbourhood, whoever goes to them,
pooled by pupils; no school is commented on; figures published only for whole districts (age 5) or council areas (phonics, times tables) are shown only for two different ones, and say so; pooled groups under 10 pupils are left out; no cause is claimed.
"""
import csv, gzip, json, math, os, re, shutil
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
RAW = os.path.join(ROOT, 'data', 'raw')
OUT = os.path.join(ROOT, 'site', 'assets', 'home', 'two')
SHARDS, NP, NS, ENG = 128, 5, 3, 'E92000001'


def rows(*p):
    with open(os.path.join(RAW, *p), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def pool(ss, k, w):
    """A share pooled over schools by the pupils it is a share of; None where that is under 10 pupils."""
    q = [(s[k], s[w]) for s in ss if s.get(k) is not None and s.get(w)]
    n = sum(b for _, b in q)
    return round(sum(a * b for a, b in q) / n, 3) if n >= 10 else None


def schools():
    geo = {r['urn']: (int(r['e']) * 100, int(r['n']) * 100) for r in rows('attendance', 'school_geo.csv')}
    ab = rows('attendance', 'school_absence.csv'); last = max(r['period'] for r in ab)
    ab = {r['urn']: (float(r['pa_n']), float(r['enrol'])) for r in ab if r['period'] == last}
    res = {r['urn']: r for r in rows('ks2', 'ks2_schools.csv')}
    tch = {r['urn']: (float(r['fte']), float(r['stay']), float(r['left'])) for r in rows('places', 'teachers.csv')}
    P, S = {}, {}
    def put(d, u, **k):
        a, t = ab.get(u), tch.get(u); d[u] = dict(k, u=u, to=100 * (1 - t[1] / t[0]) if t else None, lv=100 * t[2] / t[0] if t else None, te=t[0] if t else None, xy=geo.get(u), pa=100 * a[0] / a[1] if a else None, en=a[1] if a else None)
    for r in rows('ks2', 'ks2_model.csv'):
        q = res.get(r['ks2_urn'] or r['urn']) or res.get(r['urn']) or {}
        put(P, r['urn'], name=q.get('name', ''), r=num(q.get('rwm')), c=num(q.get('telig')), f=num(r['fsm']), n=num(r['pupils']), nn=r['nn'].split())
    for r in rows('ks4_model_v3.csv'):
        put(S, r['urn'], name=r['name'], r=num(r['em5']), c=num(r['pupils']), f=num(r['dis_pct']), n=num(r['pupils']), nn=r['nn'].split(), sel=r['selective'] == 'Selective')
    for d in (P, S):                      # the 50 schools most like each one, pooled
        for s in d.values():
            s['sim'] = pool([d[u] for u in s['nn'] if u in d], 'r', 'c')
    return P, S, last


def nearest(d, k):
    ok = [s for s in d.values() if s['xy'] and s['r'] is not None and s['c'] and s['sim'] is not None and s['f'] is not None]
    grid = {}
    for s in ok:
        grid.setdefault((s['xy'][0] // 5000, s['xy'][1] // 5000), []).append(s)
    def f(e, n):
        cx, cy, rad = e // 5000, n // 5000, 1
        while True:
            c = [s for i in range(cx - rad, cx + rad + 1) for j in range(cy - rad, cy + rad + 1) for s in grid.get((i, j), ())]
            c = sorted((math.hypot(s['xy'][0] - e, s['xy'][1] - n), s['u'], s) for s in c)
            if len(c) >= k and c[k - 1][0] <= rad * 5000:
                return [(x, s) for x, _, s in c[:k]]
            rad += 1
    return f


def main():
    P, S, last = schools(); np, ns = nearest(P, NP), nearest(S, NS)
    M, eng = {}, None
    area = {r['code']: (r['district'], r['area']) for r in rows('places', 'msoa_area.csv')}
    council = {r['code']: r for r in rows('places', 'council.csv')}
    cn = {'Kingston upon Hull, City of': 'Hull', 'Bristol, City of': 'Bristol', 'Herefordshire, County of': 'Herefordshire', 'St. Helens': 'St Helens', 'Isle of Wight': 'the Isle of Wight', 'East Riding of Yorkshire': 'the East Riding of Yorkshire', 'City of London': 'the City of London'}
    def council_of(ld, la):          # published for whole districts (age 5) and council areas (phonics, times tables) only, so shown only for two different ones
        d, a = (council.get(c) or {'name': 'the Isles of Scilly'} for c in (ld, la))
        return {'ld': ld, 'dn': cn.get(d['name'], d['name']), 'la': la, 'ln': cn.get(a['name'], a['name']), **{k: float(r[k]) for k, r in (('gld', d), ('ph', a), ('mtc', a)) if r.get(k)}}
    keep = ['low', 'lm', 'lm_ci', 'lf', 'lf_ci', 'inc', 'inc_ci', 'price', 'he']
    for r in rows('places', 'msoa.csv'):
        d = {k: num(r[k]) for k in keep if r[k] != ''}
        if r['code'] == ENG:
            eng = dict(d, **{k: v for k, v in council_of(ENG, ENG).items() if k in ('gld', 'ph', 'mtc')}); continue
        d.update(t=r['name'], d=r['district'], x=int(r['e']), y=int(r['n']), **council_of(*area[r['code']]))
        for key, near in (('p', np(int(r['e']), int(r['n']))), ('s', ns(int(r['e']), int(r['n'])))):
            ss = [s for _, s in near]
            d[key] = {'f': pool(ss, 'f', 'n'), 'pa': pool(ss, 'pa', 'en'), 'r': pool(ss, 'r', 'c'), 'sim': pool(ss, 'sim', 'c'),
                      'km': round(near[-1][0] / 1000, 1), 'sch': [[int(s['u']), s['name'], s['xy'][0], s['xy'][1]] for s in ss]}
            if any(s.get('sel') for s in ss):
                d[key]['sel'] = 1
            if key == 's':
                d[key].update(to=pool(ss, 'to', 'te'), lv=pool(ss, 'lv', 'te'))
        M[r['code']] = d
    assert len(M) == 6856 and eng, len(M)
    for key, d in (('p', P), ('s', S)):
        v = list(d.values()); eng[key] = {'f': pool(v, 'f', 'n'), 'pa': pool(v, 'pa', 'en'), 'r': pool(v, 'r', 'c')}
    eng['s'].update(to=pool(list(S.values()), 'to', 'te'), lv=pool(list(S.values()), 'lv', 'te'))
    with open(os.path.join(RAW, 'places', 'teaching.json'), encoding='utf-8') as f:
        h = json.load(f)['hours']; eng['hours'] = {k: h[k] for k in ('Mathematics', 'English', 'Physics')}
    v = sorted(m['price'] for m in M.values()); eng['price_mid'] = v[len(v) // 2]
    v = sorted(m['inc'] for m in M.values()); eng['inc_mid'] = v[len(v) // 2]
    shutil.rmtree(OUT, ignore_errors=True)
    for x in ('m', 'pc'):
        os.makedirs(os.path.join(OUT, x))
    def dump(o, *p):
        with open(os.path.join(OUT, *p), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(o, f, ensure_ascii=False, separators=(',', ':'))
    sh = {}
    for c, d in M.items():
        sh.setdefault(int(c[3:]) % SHARDS, {})[c] = d
    for i, d in sh.items():
        dump(d, 'm', '%d.json' % i)
    dump(eng, 'core.json')
    ds = sorted({d['d'] for d in M.values()}); ix = {d: i for i, d in enumerate(ds)}
    dump({'d': ds, 'm': [[c, d['t'], ix[d['d']]] for c, d in sorted(M.items())]}, 'list.json')
    with gzip.open(os.path.join(RAW, 'places', 'map.json.gz'), 'rt', encoding='utf-8') as f:
        mp = json.load(f)
    big = {'London': 0, 'Birmingham': 1, 'Manchester': 2, 'Liverpool': 3, 'Leeds': 4, 'Newcastle upon Tyne': 5, 'Bristol': 6, 'Norwich': 7, 'Plymouth': 8, 'Nottingham': 9, 'Southampton': 10, 'Sheffield': 11}
    towns = [['London', 10600, 3608, 99999]] + [[re.sub(r' \(.*\)$', '', t[0])] + t[1:] for t in mp['t'] if t[3] >= 60]
    towns.sort(key=lambda t: (big.get(t[0], 99), -t[3]))
    dump({'n': [M[c]['t'] for c in sorted(M)], 'c': [int(c[3:]) for c in sorted(M)], 'g': [mp['m'][c] for c in sorted(M)], 't': towns}, 'map.json')
    n = 0
    with gzip.open(os.path.join(RAW, 'places', 'postcodes.gz'), 'rt') as f:
        for line in f:
            a, *g = line.strip().split('|'); g = [x.split(':') for x in g if x.split(':')[0] in M]; n += 1
            dump(dict(g), 'pc', a + '.json')
    print('two children: %d neighbourhoods, %d first halves of postcodes, absence %s' % (len(M), n, last))
    return M, eng


if __name__ == '__main__':
    main()

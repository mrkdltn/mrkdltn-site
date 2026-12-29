"""One figure for each measure: the unified view (/one/) and the two Explorers it draws from must show the same number, school by school and
area by area, in what the school did, its similar schools and its comparisons. Run after a build: python scripts/test_one_figure.py"""
import glob, json, sys
J = lambda p: json.load(open(p, encoding='utf-8'))
def many(p):
    o = {}
    for f in glob.glob(p): o.update(J(f))
    return o
L, K, A = many('site/one/data/s/*.json'), many('site/explorer/data/ks2/[0-9]*.json'), many('site/attendance/data/sch/*.json')
d = J('site/explorer/data/ks4.json')['data']; Q = {str(u): {k: d[k][i] for k in ('a8', 'em5', 'ss_mean', 'em5_ss')} for i, u in enumerate(d['urn'])}
n = bad = 0; left = []
def same(what, a, b):
    global n, bad
    if a is None and b is None: return
    n += 1
    if a is None or b is None or f'{a:.1f}' != f'{b:.1f}':
        bad += 1; left.append((what, a, b))
for u, r in L.items():
    g = lambda k, i: (r['v'].get(k) or [None, None])[i]
    if u in Q:
        for k, a, b in (('a8', 'a8', 'ss_mean'), ('em5', 'em5', 'em5_ss')): same((u, k), g(k, 0), Q[u][a]); same((u, k, 'similar'), g(k, 1), Q[u][b])
    if r['p'] == 'P' and u in K:
        for k, a, b in (('rwm', 'r', 'ss'), ('read', 'rd', 'srd'), ('writ', 'wr', 'swr'), ('mat', 'ma', 'sma')):
            s = K[u].get(b); same((u, k), g(k, 0), K[u].get(a)); same((u, k, 'similar'), g(k, 1), s[0] if isinstance(s, list) else s)
    if u in A and '2025AS' in A[u]['h']:
        for k, j, i in (('abs2', 1, 0), ('pa2', 3, 2)):
            if g(k, 0) is None: continue
            same((u, k), g(k, 0), A[u]['h']['2025AS'][j] / 100)
            if r['k'] and A[u].get('ofs') and A[u].get('sim'): same((u, k, 'similar'), g(k, 1), A[u]['sim'][i] / 100)
B = {f.replace('\\', '/').split('/')[-1][:-5]: J(f) for f in glob.glob('site/attendance/data/bench/E0*.json')}
E = J('site/attendance/data/core.json')['bench']['E']; C = J('site/one/data/core.json'); X = J('site/explorer/data/areas.json')
for z in C['names']:
    h = C['heads'].get(z, {})
    for p in 'PS':
        t = E if z == 'E92000001' else (B.get(z) or {}).get(z) or B.get(z) or {}
        t = (t.get('bench') or t).get(p, {}).get('2025AS') if isinstance(t, dict) else None
        if t:
            for k, i in (('abs2', 0), ('pa2', 2)):          # an area with one school of a phase is left without a figure here
                if h.get(p, {}).get(k) is not None: same((z, p, k), h.get(p, {}).get(k), t[i] / 100)
    for p, k in (('P', 'rwm'), ('S', 'a8'), ('S', 'em5')): same((z, k), h.get(p, {}).get(k), X.get(z, {}).get(k))
print(f'{n:,} figures compared, {bad} differ'); print(left[:12]); sys.exit(bad > 0)

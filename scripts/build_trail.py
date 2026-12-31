"""Data for the pages that are listed nowhere (site/assets/trail.js). Called by build_data.py, after Verbatim's files are made; writes site/assets/trail/ (gitignored).

where.json  every open state school: name, phase, local authority, place (from GIAS). For namesakes, the edge, first light, the postcard.
edge.json   for each phase, the schools furthest from the next school of that phase, in a straight line.
coin.json   Attainment 8 in 2024, 2025 and 2026 where 2025 moved by three points or more. No school is named or can be looked up from it here.
word.json   sentences from published report cards with one word taken out. Never a name: any sentence with a capital inside it is left out.
"""
import csv, glob, json, math, os, re

OUT = os.path.join('site', 'assets', 'trail')
RAW = os.path.join('data', 'raw')
A = os.path.join(RAW, 'attendance')


def rows(*p):
    with open(os.path.join(*p), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def dump(f, o):
    with open(os.path.join(OUT, f), 'w', encoding='utf-8', newline='\n') as h:
        json.dump(o, h, ensure_ascii=False, separators=(',', ':'))


def where():
    from build_attendance import en_to_lonlat
    geo = {r['urn']: (int(r['e']), int(r['n'])) for r in rows(A, 'school_geo.csv') if r['e'] and r['n']}
    S = [r for r in rows(A, 'schools.csv') if r['open'] == '1' and r['urn'] in geo]
    names = {r['code']: r['name'] for r in rows(A, 'areas.csv')}
    las = sorted({r['la'] for r in S})
    at = {c: i for i, c in enumerate(las)}
    ll = [en_to_lonlat(geo[r['urn']][0] * 100, geo[r['urn']][1] * 100) for r in S]
    with open(os.path.join(A, 'schools_release.json'), encoding='utf-8') as f:
        rel = json.load(f)
    dump('where.json', {'u': [int(r['urn']) for r in S], 'n': [r['name'] for r in S], 'p': ''.join(r['phase'] for r in S), 'la': [at[r['la']] for r in S],
                        'e': [geo[r['urn']][0] for r in S], 'N': [geo[r['urn']][1] for r in S], 'lng': [round(q[0] * 100) for q in ll], 'lat': [round(q[1] * 100) for q in ll],
                        'las': [[c, names[c]] for c in las], 'gias': rel.get('gias') or rel.get('gias_date') or ''})
    return S, geo, names


def edge(S, geo, names):
    out = {}
    for ph in 'PS':
        P = [(geo[r['urn']], r) for r in S if r['phase'] == ph]
        cell = {}
        for q in P:
            cell.setdefault((q[0][0] // 100, q[0][1] // 100), []).append(q)
        far = []
        for (e, n), r in P:
            best, k, cx, cy = (1e9, None), 0, e // 100, n // 100
            while k * 100 <= best[0] + 100 and k < 80:         # rings of 10 km squares, until no nearer school can be left
                for x in range(cx - k, cx + k + 1):
                    for y in range(cy - k, cy + k + 1):
                        if max(abs(x - cx), abs(y - cy)) == k:
                            for (a, b), q in cell.get((x, y), ()):
                                if q is not r:
                                    best = min(best, (math.hypot(a - e, b - n), q['urn']), key=lambda z: z[0])
                k += 1
            far.append((best[0], r, best[1]))
        far.sort(key=lambda z: -z[0])
        by = {r['urn']: r for _, r in P}
        out[ph] = {'n': len(P), 'mid': round(far[len(far) // 2][0] / 16.09344, 2),
                   'top': [[int(r['urn']), r['name'], names[r['la']], geo[r['urn']][0], geo[r['urn']][1], round(d / 16.09344, 1), by[u]['name'], geo[u][0], geo[u][1]] for d, r, u in far[:10]]}
    dump('edge.json', out)


def coin():
    y = {}
    for r in rows(RAW, 'ks4_years.csv'):
        if r['a8'] and r['pupils'] and float(r['pupils']) >= 30:
            y.setdefault(r['urn'], {})[r['year']] = round(float(r['a8']), 1)
    T = sorted([q['2024'], q['2025'], q['2026']] for q in y.values() if len(q) == 3)
    M = [t for t in T if abs(t[1] - t[0]) >= 2.95]
    up, dn = [t for t in M if t[1] > t[0]], [t for t in M if t[1] < t[0]]
    dump('coin.json', {'all': len(T), 'up': up, 'dn': dn})
    return len(up), len(dn)


GROUPS = [(['Some', 'Many', 'Most', 'All'], re.compile(r'^(Some|Many|Most|All)(?= pupils\b)')), (['sometimes', 'often', 'usually', 'consistently'], re.compile(r'(?<!not )(?<!more )(?<!most )\b(sometimes|often|usually|consistently)\b'))]


def word():
    S = []
    for f in sorted(glob.glob(os.path.join('site', 'explorer', 'verbatim', 'data', 'snip', '*.json'))):
        with open(f, encoding='utf-8') as h:
            S += json.load(h)
    seen, out = set(), []
    for t, ph, sc, g, _ in S:
        t = t.strip()
        if sc == 9 or g == 4 or t in seen or not 7 <= len(t.split()) <= 26 or not t.endswith('.') or re.search(r'[A-Z]', t[1:].replace('English', '')) or re.search(r'[\d()\[\];:]', t):
            continue
        hit = [(i, m) for i, (_, p) in enumerate(GROUPS) for m in p.finditer(t)]
        if len(hit) != 1:
            continue
        seen.add(t)
        i, m = hit[0]
        out.append([t[:m.start()], t[m.end():], i, GROUPS[i][0].index(m.group(1)), sc, g])
    with open(os.path.join('site', 'explorer', 'verbatim', 'data', 'language.json'), encoding='utf-8') as f:
        q = json.load(f)['summary']
    dump('word.json', {'cut': q['cutoff'], 'groups': [g for g, _ in GROUPS], 'q': out})
    return len(out)


def main():
    os.makedirs(OUT, exist_ok=True)
    w = where()
    edge(*w)
    print(f'trail: {len(w[0])} schools placed, coin {coin()}, {word()} sentences')


if __name__ == '__main__':
    main()

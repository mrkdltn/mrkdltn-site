"""The unified view's data (/one/, a mock-up): data/raw/lens/ and the report cards, cut into small files under site/one/data/."""
import collections, gzip, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RAW, OUT, OE = (os.path.join(ROOT, *p) for p in (('data', 'raw', 'lens'), ('site', 'one', 'data'), ('site', 'explorer', 'data')))
SHARDS = 256          # the same number is in site/one/one.js
G = ('g_ach', 'g_ct', 'g_ab', 'g_inc', 'g_pd', 'g_lg', 'g_ey', 'g_p16', 'g_sg')
EN = 'E92000001'


def cards():
    o = {}
    for n in ('ks4', 'rc'):
        d = json.load(open(os.path.join(OE, n + '.json'), encoding='utf-8')); c, D = d['codes'], d['data']
        for i, u in enumerate(D['urn']):
            g = {}
            for k in G:
                v = D[k][i] if k in D else None
                v = c[k][v] if isinstance(v, int) and v >= 0 else v
                if v and v != 'Not applicable':
                    g[k[2:]] = v
            if g:
                o[str(u)] = [D['insp_date'][i], g]
    return o


def dump(p, o):
    p = os.path.join(OUT, p); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(o, f, ensure_ascii=False, separators=(',', ':'))


def main():
    S = json.load(gzip.open(os.path.join(RAW, 'schools.json.gz'))); A = json.load(gzip.open(os.path.join(RAW, 'areas.json.gz'))); E = json.load(open(os.path.join(RAW, 'early.json')))
    C, last, area, names = cards(), A['last'], A['area'], A['names']
    for k, d in E.items():
        last[k] = 2025
        for z, t in d['v'].items():
            if z in area and z in names:
                area[z].setdefault('P', {})[k] = t
    A['src']['early'] = ['Early years foundation stage profile, phonics and multiplication tables check, 2025/26', E['mtc']['pub'], 'https://explore-education-statistics.service.gov.uk/find-statistics/early-years-foundation-stage-profile-results']
    A['src']['card'] = ['Ofsted report cards published since November 2025', None, 'https://reports.ofsted.gov.uk/']
    shard, inside, tally = collections.defaultdict(dict), collections.defaultdict(list), collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(collections.Counter)))
    for u, r in S.items():
        c = C.get(u)
        if c:
            r['card'] = c
            for z in (r['la'], names.get(r['la'], [0, 0, EN])[2], EN):
                for k, v in c[1].items():
                    tally[z][r['p']][k][v] += 1; tally[z]['A'][k][v] += 1
        shard[int(u) % SHARDS][u] = r
        inside[r['la']].append([u, r['n'], r['p'], {k: v[0] for k, v in r['v'].items() if v[0] is not None}])
    for i, d in shard.items():
        dump(f's/{i}.json', d)
    heads = {}
    for z in names:          # the Isles of Scilly has one school, so an empty record
        d = area.get(z, {})
        heads[z] = {p: {k: v.get('h', v.get(str(last.get(k)))) for k, v in m.items() if k in last and isinstance(v, dict)} for p, m in d.items()}
        o = {p: m for p, m in d.items()}
        o['cards'] = {p: {k: [sum(c.values()), dict(c)] for k, c in q.items() if sum(c.values()) >= 10} for p, q in tally[z].items()}
        if names[z][1] == 'la':
            o['in'] = sorted(inside[z], key=lambda r: r[1].lower())
        dump(f'a/{z}.json', o)
    dump('core.json', {'names': names, 'dist': A['dist'], 'last': last, 'src': A['src'], 'heads': heads})
    las = sorted(z for z in names if names[z][1] == 'la')
    dump('list.json', {'la': las, 's': [[int(u), r['n'], las.index(r['la']) if r['la'] in las else -1, r['p']] for u, r in sorted(S.items(), key=lambda q: q[1]['n'])]})
    print('unified view:', len(S), 'schools,', len(heads), 'areas')


if __name__ == '__main__':
    main()

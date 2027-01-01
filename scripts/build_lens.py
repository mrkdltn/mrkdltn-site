"""The unified view's data (/one/): data/raw/lens/ and the report cards, cut into small files under site/one/data/."""
import collections, csv, glob, gzip, json, os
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


def explorers():
    """{urn: {measure: figure for its similar schools}} {urn: how many} and each school's own absence, as the two Explorers show them. A chart and a headline on one page
    must not differ, and pooling the group again here did (by up to 4 points for a primary: the Explorer averages the 50 schools, this pooled pupils)."""
    o, k, own, was, joined, near = collections.defaultdict(dict), {}, {}, {}, {}, {}          # near: which schools they are; was: the same two terms a year earlier; joined: its trust and the month it joined
    d = json.load(open(os.path.join(OE, 'ks4.json'), encoding='utf-8'))['data']
    for i, u in enumerate(d['urn']):
        for m, c in (('a8', 'ss_mean'), ('em5', 'em5_ss')):
            if d[c][i] is not None:
                o[str(u)][m] = d[c][i]; k[str(u)] = 50
    for f in glob.glob(os.path.join(OE, 'nn', '*.json')):
        near.update((('S', u), [int(q) for q in v]) for u, v in json.load(open(f, encoding='utf-8')).items() if u in k)
    for f in glob.glob(os.path.join(OE, 'ks2', '[0-9]*.json')):
        for u, r in json.load(open(f, encoding='utf-8')).items():
            if r.get('ss'):
                o[u]['rwm'] = r['ss'][0]; k[u] = len(r['nn']); near['P', u] = [q[0] for q in r['nn']]          # by phase: an all-through school has a list of each kind
                o[u].update({m: r[c] for m, c in (('read', 'srd'), ('writ', 'swr'), ('mat', 'sma')) if r.get(c) is not None})
    for f in glob.glob(os.path.join(ROOT, 'site', 'attendance', 'data', 'sch', '*.json')):
        for u, r in json.load(open(f, encoding='utf-8')).items():
            if u in k:          # a school the Attendance Explorer matches in its own way (20 schools) is another group, so no figure is given
                s = r['sim'] if r.get('sim') and r.get('ofs') else [None] * 3
                o[u].update(abs2=s[0] and round(s[0] / 100, 6), pa2=s[2] and round(s[2] / 100, 6))
            h = r['h'].get('2025AS')
            if h:
                own[u] = {'abs2': round(h[1] / 100, 6), 'pa2': round(h[3] / 100, 6)}
                b = r['h'].get('2024AS')
                if b:
                    was[u] = {'abs2': round(b[1] / 100, 6), 'pa2': round(b[3] / 100, 6)}
            if r.get('tname') and r.get('tj'):
                joined[u] = [r['tname'], r['tj']]
    return o, k, own, was, joined, near


def card(heads, last):
    """The page's share picture: every local authority on four lenses, from the build's own figures. No place is named."""
    from PIL import Image, ImageDraw
    import site_meta
    sans, L = site_meta.fonts()[1], 2          # drawn at twice the size, then made smaller, so the marks are smooth
    im = Image.new('RGB', (1200 * L, 630 * L), '#0B1A2E'); d = ImageDraw.Draw(im); t = lambda x, y, s, z, w, c, a='la': d.text((x * L, y * L), s, font=sans(z * L, w), fill=c, anchor=a)
    t(70, 50, 'mrkdltn.com', 30, 600, '#FBF7EF'); t(66, 104, 'Explore any school', 76, 600, '#FBF7EF'); t(66, 184, 'or area in England', 76, 600, '#FBF7EF')
    las = [h for z, h in heads.items() if z[:3] in ('E06', 'E07', 'E08', 'E09')]
    for i, (n, k) in enumerate((('Achievement', 'a8'), ('Attendance', 'abs2'), ('Staffing', 'ptr'), ('Money', 'nff'))):
        v = sorted(x for h in las if (x := h.get('S', {}).get(k)) is not None); lo, hi = v[len(v) // 50], v[-1 - len(v) // 50]; y = 322 + i * 58; X = lambda q: 330 + 800 * min(1, max(0, (q - lo) / (hi - lo)))
        t(70, y, n, 30, 500, '#FBF7EF', 'lm'); d.line([330 * L, y * L, 1130 * L, y * L], fill='#33405A', width=2 * L)
        for q in v:
            d.line([X(q) * L, (y - 13) * L, X(q) * L, (y + 13) * L], fill='#8E9BB0', width=2 * L)
        x = X(heads[EN]['S'][k]); d.polygon([((x + a) * L, (y + b) * L) for a, b in ((0, -19), (15, 0), (0, 19), (-15, 0))], fill='#C9A24B')
    t(70, 572, 'Each line is a local authority. The diamond is England.', 26, 450, '#B6C0CF', 'lm')
    im.resize((1200, 630), Image.LANCZOS).save(os.path.join(OUT, 'card.png'), optimize=True)


def main():
    S = json.load(gzip.open(os.path.join(RAW, 'schools.json.gz'))); A = json.load(gzip.open(os.path.join(RAW, 'areas.json.gz'))); E = json.load(open(os.path.join(RAW, 'early.json')))
    C, last, area, names = cards(), A['last'], A['area'], A['names']
    for k, d in E.items():
        last[k] = 2025
        for z, t in d['v'].items():
            if z in area and z in names:
                area[z].setdefault('P', {})[k] = t
    W = json.load(open(os.path.join(RAW, 'more.json')))          # neighbourhoods, class sizes and children outside school (fetch_lens_more.py)
    for k, v in W['v'].items():
        k, ps = (k[:-1], k[-1]) if k[-1] in 'PS' else (k, 'PS')
        last[k] = 2025
        for z, t in v.items():
            for p in ps:
                area.setdefault(z, {}).setdefault(p, {})[k] = t
    for p in 'PS':
        v = sorted(W['nb'][u][0] for u, r in S.items() if r['p'] == p and u in W['nb'])
        A['dist'][p]['idaci'] = [round(v[min(len(v) - 1, int(len(v) * q))], 5) for q in (.02, .1, .25, .5, .75, .9, .98)] + [len(v)]
    DD = json.load(open(os.path.join(RAW, 'double.json')))          # disadvantage and special educational needs together (fetch_double.py)
    last['both'] = last['fsen'] = 2025
    for z, d in DD.items():
        for p, t in d.items():
            if 'who' in t and z in names:
                area.setdefault(z, {}).setdefault(p, {}).update(both={'2025': t['who'][0]}, fsen={'2025': t['fsm'][0]})
    # suspensions and exclusions: the DfE's own figure for an area (fetch_behaviour.py). Adding up the school-level file lost every school that closed or
    # changed hands before the census, because it has suspensions there and no pupils: Sheffield came out at 33.4 and not 35.9
    B = json.load(gzip.open(os.path.join(RAW, '..', 'behaviour.json.gz')))
    for z, d in B['P'].items():
        for p in 'PS':
            if z not in names or 'y' not in d.get(p, {}):
                continue
            m = area.setdefault(z, {}).setdefault(p, {})
            for i, k in enumerate(('susp', 'once', 'perm')):
                v = {str(y): t[i] for y, t in zip(B['years'], d[p]['y']) if y >= 2014 and t and t[i] and t[i] > 0}
                m.pop(k, None)
                if v:
                    m[k] = v
    R = json.load(open(os.path.join(RAW, 'results.json'), encoding='utf-8'))          # primary results: the DfE's own figure for an area
    for z, ys in R['P'].items():
        if z in names:
            d = area.setdefault(z, {}).setdefault('P', {})
            for k in ('rwm', 'read', 'writ', 'mat'):
                t = {y: v[k] for y, v in sorted(ys.items()) if k in v}
                if t:
                    d[k] = t if k == 'rwm' else {str(last[k]): t[str(last[k])]} if str(last[k]) in t else d.get(k, {})
    # one file of area results for the Ofsted Explorer's comparisons, so both tools show the same number
    top = lambda z, p, k: area.get(z, {}).get(p, {}).get(k, {}).get(str(last[k]))
    dump(os.path.join('..', '..', 'explorer', 'data', 'areas.json'), {z: {k: v for p, k in (('P', 'rwm'), ('S', 'a8'), ('S', 'em5')) if (v := top(z, p, k)) is not None} for z in names})
    A['src']['early'] = ['Early years foundation stage profile, phonics and multiplication tables check, 2025/26', E['mtc']['pub'], 'https://explore-education-statistics.service.gov.uk/find-statistics/early-years-foundation-stage-profile-results']
    for k, n, s in (('gld', 'Early years foundation stage profile, 2025/26', 'early-years-foundation-stage-profile-results'), ('ph', 'Phonics screening check, 2025/26', 'phonics-screening-check-attainment'),
                    ('mtc', 'Multiplication tables check, 2025/26', 'multiplication-tables-check-attainment')):          # three releases on three days, for What changed here
        A['src'][k] = [n, E[k]['pub'], 'https://explore-education-statistics.service.gov.uk/find-statistics/' + s]
    ees = 'https://explore-education-statistics.service.gov.uk/find-statistics/'
    A['src'].update(imd=['English Indices of Deprivation 2025, MHCLG', '2025-10-30', 'https://www.gov.uk/government/statistics/english-indices-of-deprivation-2025'], cls=['Schools, pupils and their characteristics: class sizes, 2025/26', '2026-06-04', ees + 'school-pupils-and-their-characteristics'],
                    ehe=['Elective home education, autumn term 2025/26', '2026-01-15', ees + 'elective-home-education'], cme=['Children missing education, autumn term 2025/26', '2026-01-15', ees + 'children-missing-education'],
                    nnk=['Participation in education, training and NEET age 16 to 17, 2025/26', '2026-07-02', ees + 'participation-in-education-training-and-neet-age-16-to-17-by-local-authority'])
    A['src'].update(dd=['Special educational needs in England: free school meals by type of provision, January 2026', '2026-06-11', ees + 'special-educational-needs-in-england'],
                    ddP=['Key stage 2 attainment by disadvantage and SEN, 2025/26 revised', '2026-12-10', ees + 'key-stage-2-attainment'], ddS=['Key stage 4 performance by disadvantage and SEN, 2025/26 provisional', '2026-10-15', ees + 'key-stage-4-performance'])
    A['src']['card'] = ['Ofsted report cards published since November 2025', None, 'https://reports.ofsted.gov.uk/']
    shard, inside, tally = collections.defaultdict(dict), collections.defaultdict(list), collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(collections.Counter)))
    SIM, SIZE, OWN, WAS, JOINED, NEAR = explorers()
    for u, r in S.items():
        for m, v in SIM.get(u, {}).items():
            if m in r['v']:
                r['v'][m][1] = v
        for m, v in OWN.get(u, {}).items():
            if m in r['v'] and r['v'][m][0] is not None:
                r['v'][m][0] = v
        for m, v in WAS.get(u, {}).items():          # for What changed here
            if (r['v'].get(m) or [None])[0] is not None:
                r['t'][m] = [2024, [v, r['v'][m][0]]]
        if u in JOINED:
            r['tr'] = JOINED[u]
        if u in W['nb']:
            r['nb'] = W['nb'][u][1:2] + W['nb'][u][3:]; r['v']['idaci'] = [W['nb'][u][0], None]          # the tenth overall, then for each of the seven domains
        r['k'] = SIZE.get(u, r.get('k', 0))
        if (r['p'], u) in NEAR:
            r['nn'] = NEAR[r['p'], u]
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
        if z in DD:
            o['dd'] = DD[z]
        if z in W['tenths']:
            o['nb'] = W['tenths'][z]
        if names[z][1] == 'la':
            o['in'] = sorted(inside[z], key=lambda r: r[1].lower())
        dump(f'a/{z}.json', o)
    dump('core.json', {'names': names, 'dist': A['dist'], 'last': last, 'src': A['src'], 'heads': heads})
    card(heads, last)
    las = sorted(z for z in names if names[z][1] == 'la')
    GEO = {r['urn']: (int(r['e']), int(r['n'])) for r in csv.DictReader(open(os.path.join(ROOT, 'data', 'raw', 'attendance', 'school_geo.csv'), encoding='utf-8')) if r['e'] and r['n']}
    SELECT = {r['urn'] for r in csv.DictReader(open(os.path.join(ROOT, 'data', 'raw', 'ks4_model_v3.csv'), encoding='utf-8')) if r['selective'].lower() == 'selective'}
    # the 50 similar schools: names once for each phase, then a file for each measure, fetched when it is looked at
    for p, ks in (('S', ('a8', 'em5', 'abs2', 'pa2', 'susp', 'ppp', 'sup', 'ehc', 'ptr', 'stay', 'nff')), ('P', ('rwm', 'read', 'writ', 'mat', 'abs2', 'pa2', 'ppp', 'sup', 'ehc', 'ptr', 'stay', 'nff'))):
        us = sorted((u for u in S if S[u]['p'] == p), key=int)
        dump(f'near/{p}.json', {'u': [int(u) for u in us], 'n': [S[u]['n'] for u in us], 'la': [las.index(S[u]['la']) if S[u]['la'] in las else -1 for u in us], 'las': las})
        at = {'e': [GEO.get(u, (None, None))[0] for u in us], 'n': [GEO.get(u, (None, None))[1] for u in us], 'sz': [(S[u].get('pl') or [None] * 3)[2] for u in us]}          # for a reader's own group: where (100 m on the National Grid) and how many pupils
        if p == 'S':
            at['sel'] = [1 if u in SELECT else 0 for u in us]
        dump(f'near/{p}_at.json', at)
        for k in ks:
            dump(f'near/{p}_{k}.json', [(S[u]['v'].get(k) or [None])[0] for u in us])
    # where the page opens: a secondary school with a report card, results and similar schools, picked at random
    dump('open.json', [int(u) for u, r in S.items() if r['p'] == 'S' and len((r.get('card') or [0, {}])[1]) > 5 and 'nn' in r and (r['v'].get('a8') or [None])[0] is not None])
    dump('list.json', {'la': las, 's': [[int(u), r['n'], las.index(r['la']) if r['la'] in las else -1, r['p']] for u, r in sorted(S.items(), key=lambda q: q[1]['n'])]})
    print('unified view:', len(S), 'schools,', len(heads), 'areas')


if __name__ == '__main__':
    main()

"""Data for the pages that are listed nowhere (site/assets/trail.js). Called by build_data.py, after Verbatim's files are made; writes site/assets/trail/ (gitignored).

where.json  every open state school: name, phase, local authority, place (from GIAS). For namesakes, the edge, first light, the postcard.
edge.json   for each phase, the schools furthest from the next school of that phase, in a straight line.
coin.json   Attainment 8 in 2024, 2025 and 2026 where 2025 moved by three points or more. No school is named or can be looked up from it here.
word.json   sentences from published report cards with one word taken out. Never a name: any sentence with a capital inside it is left out.
more.json   small sets for eight pages: England by year (dot to dot), pupils by year group (the lava lamp), stations (the train window), the statutory
            spelling lists, words inspectors use (the fridge), the first day beside today, the middle of England, and local authorities (higher or lower).
days.json   for each open school with one on record, the date it opened, in days since 1 January 1800, and whether that was as a new school (1),
            on becoming an academy (2) or something else (0). r: which of all the schools are in a rural place (1).
jigsaw.json the outline of every local authority, by region.
tide.json   England on a grid of 2.5 km squares: how far each is from the sea, in tenths of a square. Wales and Scotland are land, not sea.
fake.json   findings with one word turned round, so that they are false (find the fake). Written by late(), after the findings.
Raw files for these are in data/raw/trail/ (fetch_trail.py).
"""
import csv, datetime, glob, gzip, json, math, os, re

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


DFE = 'https://explore-education-statistics.service.gov.uk/find-statistics/'
# dot to dot: phase, measure, what it is, how it is written, decimals, the source; years are the ones they began in
DOTS = [('P', 'ph', 'Year 1 pupils who met the standard in the phonics check', '%', 1, 'Phonics screening check attainment', 'phonics-screening-check-attainment'),
        ('S', 'abs', 'Sessions missed in secondary schools', '%', 1, 'Pupil absence in schools in England', 'pupil-absence-in-schools-in-england'),
        ('P', 'ptr', 'Pupils for each teacher in primary schools', '', 1, 'School workforce in England', 'school-workforce-in-england'),
        ('S', 'ptr', 'Pupils for each teacher in secondary schools', '', 1, 'School workforce in England', 'school-workforce-in-england'),
        ('S', 'susp', 'Suspensions for every 100 secondary pupils', '', 1, 'Suspensions and permanent exclusions in England', 'suspensions-and-permanent-exclusions-in-england'),
        ('P', 'met', 'Families offered their first choice of primary school', '%', 1, 'Primary and secondary school applications and offers', 'primary-and-secondary-school-applications-and-offers'),
        ('S', 'met', 'Families offered their first choice of secondary school', '%', 1, 'Primary and secondary school applications and offers', 'primary-and-secondary-school-applications-and-offers')]
# the fridge: words picked by hand; each must be one that inspectors use, in at least ten of the sentences on Verbatim
GLUE = 'the the the a a and and and of of to to in in is is are was with for from at not all we they their it this but when where every our'
FRIDGE = ('children pupils school teachers learning reading writing music books words day time home hands heart world future wellbeing knowledge language phonics playground lunchtimes '
          'friends stories confidence kindness calm warm quiet small deep bright strong proud happy ready secure clear careful gentle curious joyful wide new quick slow early '
          'learn read write listen speak share grow play sing remember recall thrive settle build begin notice explore move carry keep find feel know enjoy celebrate change '
          'swiftly carefully quickly sometimes always together beyond between before after through purposeful orderly typically consistently ambitious thoughtful routines gaps expectations '
          'corridors classroom assemblies trips visitors families staff leaders curriculum').split()


def lens_england():
    with gzip.open(os.path.join(RAW, 'lens', 'areas.json.gz'), 'rt', encoding='utf-8') as f:
        A = json.load(f)
    with open(os.path.join(RAW, 'lens', 'early.json'), encoding='utf-8') as f:
        A['area']['E92000001']['P']['ph'] = json.load(f)['ph']['v']['E92000001']
    return A['area']['E92000001']


def years():
    out = []
    with open(os.path.join(RAW, 'trail', 'year_groups.csv'), encoding='utf-8', newline='') as f:
        r = list(csv.reader(f))
    Y = [[int(v) for v in x[1:]] for x in r[1:]]
    y0 = int(r[1][0][:4])
    assert [int(x[0][:4]) for x in r[1:]] == list(range(y0, y0 + len(Y)))
    L = lens_england()
    for ph, k, n, u, d, src, slug in DOTS:
        q = [[int(y), round(v, d)] for y, v in sorted(L[ph][k].items()) if y.isdigit() and v is not None]
        out.append({'n': n, 'u': u, 'v': q, 's': src, 'h': DFE + slug, 'k': 'entry' if k == 'met' else 'year'})
    pop = 'Schools, pupils and their characteristics'
    for i, n in ((0, 'Children in Reception'), (7, 'Pupils in Year 7')):
        out.append({'n': n + ' in state-funded schools', 'u': 'n', 'v': [[y0 + j, v[i]] for j, v in enumerate(Y)], 's': pop, 'h': DFE + 'school-pupils-and-their-characteristics', 'k': 'year'})
    return out, {'from': y0, 'v': Y}


TOWN = ('Daventry', 4573, 2626)          # a town near the answer, to say where it is


def middle(S, geo):
    """the point with as many pupils to its north as its south, and as many to its east as its west"""
    P = {r['urn']: int(r['pupils']) for r in rows(A, 'school_context.csv') if r['pupils']}
    out = {}
    for k in ('PSX', 'P', 'S'):
        L = [r for r in S if r['phase'] in k and r['urn'] in P]
        T = sum(P[r['urn']] for r in L)
        at = []
        for j in (0, 1):
            c = 0
            for v, w in sorted((geo[r['urn']][j], P[r['urn']]) for r in L):
                c += w
                if c * 2 >= T:
                    at.append(v)
                    break
        n, te, tn = TOWN
        dx, dy = at[0] - te, at[1] - tn
        far = math.hypot(dx, dy) / 16.09344
        assert far < 12, 'the middle has moved: name another town'
        way = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][round(math.degrees(math.atan2(dy, dx)) / 45) % 8]
        side = [sum(P[r['urn']] for r in L if f(geo[r['urn']])) for f in (lambda g: g[1] > at[1], lambda g: g[1] < at[1], lambda g: g[0] > at[0], lambda g: g[0] < at[0])]
        out[k] = {'e': at[0], 'N': at[1], 'pupils': T, 'n': len(L), 'side': side, 'near': [n, round(far), way]}
    return out


def places(S, names):
    """the measures of higher or lower, for each local authority with ten schools or more"""
    C = {r['urn']: r for r in rows(A, 'school_context.csv') if r['pupils']}
    T = {}
    for r in S:
        c = C.get(r['urn'])
        if c:
            t = T.setdefault(r['la'], [0, 0, 0, 0, 0, 0])
            n = int(c['pupils'])
            for i, v in enumerate((1, n, n * float(c['fsm_pct'] or 0), n * float(c['eal_pct'] or 0), 1 if r['phase'] == 'P' else 0, n if r['phase'] == 'P' else 0)):
                t[i] += v
    out = []
    for z, t in sorted(T.items()):
        if t[0] >= 10:
            out.append([names[z], t[0], t[1], round(t[2] / t[1], 1), round(t[3] / t[1], 1), round(t[5] / t[4])])
    return out


def letter():
    """England's absence, all state-funded schools: the last full year and this one so far, as the DfE gives them (pulse_ytd.csv)"""
    R = {r['year']: r for r in rows(A, 'pulse_ytd.csv') if r['code'] == 'E92000001' and r['phase'] == 'A'}
    Y = sorted(R)
    pc = lambda y: round(100 * int(R[y]['abs']) / int(R[y]['poss']), 2)
    return {'last': [Y[-2], pc(Y[-2])], 'now': [Y[-1], pc(Y[-1])]}


def first(S):
    with open(os.path.join(RAW, 'trail', 'first_day.json'), encoding='utf-8') as f:
        F = json.load(f)
    with open(os.path.join('site', 'explorer', 'data', 'rc.json'), encoding='utf-8') as f:
        rc = json.load(f)
    D = json.loads(rc['data']) if isinstance(rc['data'], str) else rc['data']
    cd = rc['codes']['g_ach']
    bad = {cd.index('Needs attention'), cd.index('Urgent improvement')}
    grades = {cd.index(k) for k in ('Exceptional', 'Strong standard', 'Expected standard')} | bad
    raw = [r for r in rows(RAW, 'ofsted_rc.csv')]
    then = [r for r in raw if r['phase'] == 'Secondary' and r['g_ach'] in ('Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement')]
    b = lambda l: [sum(r['g_ach'] in ('Needs attention', 'Urgent improvement') for r in l), len(l)]
    F['then'] = {'cards': len(raw), 'graded': len(then), 'below': b(then)[0]}
    ph = rc['codes'].get('phase')
    sec = [g for p, g in zip(D['phase'], D['g_ach']) if (ph[p] if ph and isinstance(p, int) else p) == 'Secondary' and g in grades]
    F['now'] = {'cards': rc['n'], 'graded': len(sec), 'below': sum(g in bad for g in sec)}
    F['schools'] = len(S)
    return F


def days(S):
    day = {r['urn']: (r['open_date'], r['opened_as']) for r in rows(RAW, 'gias_slim.csv') if r['open_date']}
    i, d, new = [], [], []
    for j, r in enumerate(S):
        if r['urn'] in day:
            t, how = day[r['urn']]
            i.append(j)
            d.append((datetime.date.fromisoformat(t[:10]) - datetime.date(1800, 1, 1)).days)
            new.append('1' if how in ('New Provision', 'Academy Free School', 'Free Special School', 'New Nursery School') else '2' if how == 'Academy Converter' else '0')
    C = {r['urn']: r['rural'] for r in rows(A, 'school_context.csv')}
    dump('days.json', {'i': i, 'd': d, 'c': ''.join(new), 'r': ''.join('1' if C.get(r['urn']) == '1' else '0' for r in S)})
    return len(i)


def fridge():
    c, S = {}, 0
    for f in glob.glob(os.path.join('site', 'explorer', 'verbatim', 'data', 'snip', '*.json')):
        with open(f, encoding='utf-8') as h:
            for t in json.load(h):
                S += 1
                for w in set(re.findall(r"(?<![A-Za-z'’-])[a-z]+(?![A-Za-z'’-])", t[0])):
                    c[w] = c.get(w, 0) + 1
    keep = [w for w in FRIDGE if c.get(w, 0) >= 10]
    lost = [w for w in FRIDGE if w not in keep]
    if lost:
        print('trail: left off the fridge, too rare in report cards:', ' '.join(lost))
    return {'n': S, 'glue': [w for w in GLUE.split() if c.get(w, 0) >= 10], 'w': keep}


def jigsaw(names):
    with open(os.path.join(RAW, 'trail', 'la_shapes.json'), encoding='utf-8') as f:
        L = json.load(f)['la']
    reg = {r['code']: r['region'] for r in rows(A, 'areas.csv') if r['level'] == 'la'}
    rn = {r['code']: r['name'] for r in rows(A, 'areas.csv') if r['level'] == 'region'}
    dump('jigsaw.json', {'r': [[z, rn[z]] for z in sorted(set(reg.values()), key=lambda z: rn[z])], 'la': [[z, names[z], reg[z], L[z]] for z in sorted(L, key=lambda z: names[z])]})


def tide():
    from PIL import Image, ImageDraw
    from build_attendance import en_to_lonlat
    K, W, H = 25, 232, 268          # units of 100 m to a square
    with open(os.path.join(RAW, 'trail', 'la_shapes.json'), encoding='utf-8') as f:
        L = json.load(f)
    u = L['unit'] / 100
    im = Image.new('L', (W * 4, H * 4), 0)
    d = ImageDraw.Draw(im)
    for rings in L['la'].values():
        for q in rings:
            d.polygon([((q[i] * u - 800) * 4 / K, H * 4 - q[i + 1] * u * 4 / K) for i in range(0, len(q), 2)], fill=255, outline=255)
    eng = [p > 127 for p in im.resize((W, H), Image.BOX).tobytes()]
    with open(os.path.join('site', 'explorer', 'data', 'gb.json'), encoding='utf-8') as f:
        G = [x for x in json.load(f)['features'] if x['properties']['name'] != 'Ireland']
    im = Image.new('L', (900, 1200), 0)          # the rest of Great Britain, from its longitude and latitude
    d = ImageDraw.Draw(im)
    for x in G:
        g = x['geometry']
        for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
            d.polygon([((a + 7) * 100, (61 - b) * 100) for a, b in poly[0]], fill=255)
    gb = im.load()
    sea, far = [], []
    for y in range(H):
        for x in range(W):
            if not eng[y * W + x]:
                a, b = en_to_lonlat((800 + (x + .5) * K) * 100, (H - y - .5) * K * 100)
                i, j = int((a + 7) * 100), int((61 - b) * 100)
                near = any(0 <= i + p < 900 and 0 <= j + q < 1200 and gb[i + p, j + q] for p in (-4, 0, 4) for q in (-3, 0, 3))          # a little wider than the outline, so no sliver of sea runs along a border
                (far if near and (a < -2.6 and 51.6 < b < 53.42 or b > 54.96 and a < -1.99) else sea).append((x, y))
    edge = [(x, y) for x, y in sea if any(0 <= x + p < W and 0 <= y + q < H and eng[(y + q) * W + x + p] for p in (-1, 0, 1) for q in (-1, 0, 1))]
    F = set(far)
    out = []
    for y in range(H):
        for x in range(W):
            if eng[y * W + x]:
                m = min((x - p) ** 2 + (y - q) ** 2 for p, q in edge)
                out.append(min(255, 1 + round(10 * math.sqrt(m) - 5)))
            else:
                out.append(1 if (x, y) in F else 0)
    run = []
    for v in out:          # runs of the same value, to keep the file small
        v = min(v, 120)
        if run and run[-2] == v:
            run[-1] += 1
        else:
            run += [v, 1]
    dump('tide.json', {'w': W, 'h': H, 'r': run})


# find the fake: one of these words is turned round, only where it stands once and none of the others is there too
TURN = [('higher', 'lower'), ('more often', 'less often'), ('highest', 'lowest'), ('rose', 'fell'), ('risen', 'fallen'), ('peaks', 'dips'), ('the most', 'the fewest'), ('largest', 'smallest'), ('longer', 'shorter'), ('wider', 'narrower'), ('above', 'below'), ('grown', 'shrunk'), ('larger', 'smaller')]
SAFE = re.compile(r'\b(more than|less than|at least|most (common|likely|pupils|schools|of)|grade \d+ or above|or above|below Expected|above or below)\b', re.I)


def late():
    with open(os.path.join('site', 'assets', 'home', 'findings.json'), encoding='utf-8') as f:
        F = json.load(f)['f']
    flip = {a: b for p in TURN for a, b in (p, p[::-1])}
    true, fake = [], []          # nothing with a share in it is turned round: “fell in 21% of schools” might happen to be so
    for f in F:
        if f['g'] in ('words', 'curwords', 'place', 'placenow', 'placegap', 'cards') or len(f['t']) > 150:          # true ones that read well alone; none about one place
            continue
        true.append([f['k'], f['t'], f['d'], f['u'], f['c'], f['s'], f['g']])
        w = [m for m in re.finditer(r'\b(' + '|'.join(flip) + r')\b', f['t'])]
        if len(w) == 1 and not re.search(r'\d ?%|\d+ (secondary|primary)', f['t']) and not SAFE.search(f['t']) and not re.search(r'[“”]|\b(not|no|nor|than any|same|as|while|but|twice|half|times)\b', f['t']):
            m = w[0]
            fake.append([len(true) - 1, f['t'][:m.start()] + flip[m.group(1)] + f['t'][m.end():]])
    dump('fake.json', {'t': true, 'f': fake})
    print(f'trail: {len(true)} findings and {len(fake)} turned round')
    return true, fake


def main():
    os.makedirs(OUT, exist_ok=True)
    w = where()
    edge(*w)
    S, geo, names = w
    dots, lava = years()
    with open(os.path.join(RAW, 'trail', 'stations.json'), encoding='utf-8') as f:
        trains = json.load(f)['lines']
    with open(os.path.join(RAW, 'trail', 'spelling.json'), encoding='utf-8') as f:
        spell = json.load(f)['words']
    dump('more.json', {'dots': dots, 'lava': lava, 'train': trains, 'spell': spell, 'fridge': fridge(), 'first': first(S), 'letter': letter(), 'middle': middle(S, geo), 'la': places(S, names)})
    jigsaw(names)
    tide()
    print('trail:', days(S), 'schools with an opening date')
    print(f'trail: {len(w[0])} schools placed, coin {coin()}, {word()} sentences')


if __name__ == '__main__':
    main()

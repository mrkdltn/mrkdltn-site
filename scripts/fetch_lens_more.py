"""Neighbourhoods, class sizes and children outside school for the unified view (/one/). By hand, after each release:

    python scripts/fetch_lens_more.py      writes data/raw/lens/more.json

- English Indices of Deprivation 2025, File 7 (MHCLG), joined to each school by the 2021 small area (LSOA) in GIAS. An area's share of children in
  income-deprived families adds the children and divides once; its counts of neighbourhoods are of small areas, by national tenth.
- Schools, pupils and their characteristics: class sizes (DfE), for areas only.
- Elective home education, Children missing education (autumn term census day) and Participation and NEET at 16 and 17 (DfE), for areas only.
Ofsted's Parent View file was looked at on 30 Dec 2026 and left out: Mark's decision, because so few parents answer and they choose themselves."""
import collections
import concurrent.futures as cf
import csv
import datetime
import gzip
import io
import json
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RAW = os.path.join(ROOT, 'data', 'raw', 'lens')
EES = 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/%s/csv'
FILES = {'imd': 'https://assets.publishing.service.gov.uk/media/691ded56d140bbbaa59a2a7d/File_7_IoD2025_All_Ranks_Scores_Deciles_Population_Denominators.csv',
         'cls': EES % '2d8a11dd-1079-4819-85e4-91c764b6e3fc', 'ehe': EES % 'af1af85d-05cf-423e-acab-75ad1023943c',
         'cme': EES % '5fd47e69-cc0b-4916-8fb6-431a4504974e', 'neet': EES % 'a7bc111a-9503-40df-99fa-764fcb13a2e9'}
DOM = [('Income Deprivation Affecting Children', 'idaci'), ('Income Decile', 'inc'), ('Employment Decile', 'emp'), ('Education, Skills and Training Decile', 'edu'), ('Health Deprivation and Disability Decile', 'hea'),
       ('Crime Decile', 'cri'), ('Barriers to Housing and Services Decile', 'bar'), ('Living Environment Decile', 'env')]


def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120) as r:
        return r.read()


def gias():
    for b in range(7):
        try:
            return get('https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/edubasealldata%s.csv' % (datetime.date.today() - datetime.timedelta(b)).strftime('%Y%m%d')).decode('cp1252')
        except OSError:
            continue
    raise SystemExit('no GIAS extract in the past week')


def num(v):
    try:
        return float(v)
    except ValueError:
        return None


def main():
    with cf.ThreadPoolExecutor(6) as x:
        G = x.submit(gias); F = {k: x.submit(get, u) for k, u in FILES.items()}
        G = G.result(); F = {k: list(csv.DictReader(io.StringIO(f.result().decode('utf-8-sig')))) for k, f in F.items()}
    names = json.load(gzip.open(os.path.join(RAW, 'areas.json.gz')))['names']; S = json.load(gzip.open(os.path.join(RAW, 'schools.json.gz')))
    code = lambda r: 'E92000001' if r['geographic_level'] == 'National' else r['region_code'] if r['geographic_level'] == 'Regional' else r['new_la_code'] if r['geographic_level'] == 'Local authority' else ''
    out = {k: collections.defaultdict(dict) for k in ('ehe', 'cme', 'nnk', 'cszP', 'cszS', 'c30P', 'c30S')}
    for k in ('ehe', 'cme'):
        for r in F[k]:
            if r['breakdown'] == 'Total' and r['time_identifier'] == 'Autumn term' and code(r) in names and num(r['rate_per_100']) is not None:
                out[k][code(r)][r['time_period'][:4]] = round(num(r['rate_per_100']), 5)
    untracked = []
    for r in F['neet']:
        if r['characteristic'] == 'Total' and r['age'] == '16 to 17' and code(r) in names and num(r['neet_nk_percent']) is not None:
            if num(r['nk_percent']) is None or num(r['nk_percent']) > 10:          # the council had lost track of over a tenth, so the figure says little (the DfE warns of this)
                untracked.append((r['la_name'], r['time_period'], r['neet_nk_percent']))
                continue
            out['nnk'][code(r)][str(int(r['time_period']) - 1)] = round(num(r['neet_nk_percent']), 5)          # the winter of the school year that began the year before
    C = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0]))          # classes, pupils, pupils in classes over 30
    for r in F['cls']:
        z, p = code(r), {'Primary': 'P', 'Secondary': 'S'}.get(r['class_type'])
        if z in names and p and num(r['pupil_count']) is not None:
            c = C[p, z][r['time_period'][:4]]
            if r['class_size'] == 'Total':
                c[0], c[1] = num(r['class_count']), num(r['pupil_count'])
            elif r['class_size'] != '1 to 30':
                c[2] += num(r['pupil_count'])
    for (p, z), ys in C.items():
        for y, (n, u, o) in ys.items():
            if n:
                out['csz' + p][z][y] = round(u / n, 5); out['c30' + p][z][y] = round(o / u * 100, 5)
    cols = list(F['imd'][0]); find = lambda *w: next(c for c in cols if all(q in c for q in w))
    DC = [find(n, 'Decile') if 'Decile' not in n else next(c for c in cols if c.startswith(n)) for n, _ in DOM]; IMD, SC, KIDS = find('(IMD)', 'Decile'), find('IDACI', 'Score'), find('aged 0-15'); L = {r['LSOA code (2021)']: r for r in F['imd']}
    g, up = list(csv.DictReader(io.StringIO(G))), collections.defaultdict(collections.Counter)
    for r in g:
        if r['GSSLACode (name)'] in names:
            up[r['DistrictAdministrative (code)']][r['GSSLACode (name)']] += 1
    up = {d: c.most_common(1)[0][0] for d, c in up.items()}          # by most of a district's schools: a school just over a border is recorded under its own council
    nb, lost = {}, 0
    for r in g:
        if r['URN'] in S:
            q = L.get(r['LSOA (code)'])
            if q:
                nb[r['URN']] = [round(float(q[SC]) * 100, 3), int(q[IMD])] + [int(q[c]) for c in DC]
            else:
                lost += 1
    a = collections.defaultdict(lambda: [0, 0, [0] * 10]); miss = collections.Counter()
    for q in F['imd']:
        z = up.get(q['Local Authority District code (2024)'])
        if not z:
            miss[q['Local Authority District name (2024)']] += 1
        for t in ({z, names[z][2], 'E92000001'} if z else {'E92000001'}):
            k = float(q[KIDS]); a[t][0] += k * float(q[SC]); a[t][1] += k; a[t][2][int(q[IMD]) - 1] += 1
    out['idaci'] = {z: {'2025': round(v[0] / v[1] * 100, 5)} for z, v in a.items()}
    json.dump({'v': out, 'nb': nb, 'tenths': {z: v[2] for z, v in a.items()}, 'dom': [k for _, k in DOM]}, open(os.path.join(RAW, 'more.json'), 'w'), separators=(',', ':'))
    print('schools', len(nb), 'without a neighbourhood', lost, '| districts not placed', dict(miss), '|', {k: (len(v), v['E92000001']) for k, v in out.items()})
    print(IMD, SC, KIDS, DC, 'left out, activity not known for over a tenth:', untracked, sep='\n')


if __name__ == '__main__':
    main()

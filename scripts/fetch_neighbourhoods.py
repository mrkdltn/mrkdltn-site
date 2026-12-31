"""Neighbourhood figures for Two children, one birthday (/two/), run by hand each January (about a minute).

A neighbourhood is a Middle layer Super Output Area (2021): 6,856 in England, about 8,000 people each, with the House of Commons
Library's names. Writes data/raw/places/msoa.csv (one row each) and postcodes.gz (every live English postcode's neighbourhood, a line for
each first half: AB1|E0200....:1AA1AB...|...), msoa_area.csv (its district, and the council area that runs education there), map.json.gz (outlines and town names),
council.csv (age 5, which the DfE publishes no lower than a district; phonics and times tables, no lower than a council area), teachers.csv (each school's teachers,
those still there a year later and those who had left state schools, three years added up) and teaching.json (who teaches which subject, published for England only). The postcode file is the ONS's; no postcode a visitor types is ever sent to it.
"""
import concurrent.futures as cf, csv, gzip, io, json, os, re, sys, urllib.request, zipfile
import openpyxl
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'places')
ONS = 'https://www.ons.gov.uk/file?uri='
FT = 'https://fingertips.phe.org.uk/api/all_data/csv/by_indicator_id?indicator_ids=%d&child_area_type_id=3'
POST = 'https://www.arcgis.com/sharing/rest/content/items/b5c0908cd47a4bbea9ff559a6f183d82/data'          # November 2026
GEO = 'https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/MSOA_2021_EW_BSC_V3_RUC/FeatureServer/0/query?where=MSOA21CD+LIKE+%%27E%%25%%27&outFields=MSOA21CD,BNG_E,BNG_N&returnGeometry=false&f=json&resultOffset=%d&resultRecordCount=2000&orderByFields=MSOA21CD'
TOWNS = 'https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/BUA_2022_GB/FeatureServer/0/query?where=1%%3D1&outFields=*&returnGeometry=false&f=json&resultOffset=%d&resultRecordCount=2000&orderByFields=BUA22CD'
NAMES = 'https://houseofcommonslibrary.github.io/msoanames/MSOA-Names-Latest2.csv'
INCOME = ONS + '/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/smallareaincomeestimatesformiddlelayersuperoutputareasenglandandwales/financialyearending2023/datasetfinal.xlsx'
HOUSE = ONS + '/peoplepopulationandcommunity/housing/datasets/medianhousepricesbymiddlelayersuperoutputarea/yearendingmarch2026/medianpricepaidformsoa.xlsx'
COUNTY = 'https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/LAD24_CTY24_EN_LU/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=false&f=json'
SAME = {'E08000038': 'E08000016', 'E08000039': 'E08000019'}          # Barnsley and Sheffield have new codes in some files
EES = 'https://content.explore-education-statistics.service.gov.uk/api/data-set-files?publicationId=%s&latestOnly=true&pageSize=40&page=%d'
SET = 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/%s/csv'
TUNDRA = 'https://www.officeforstudents.org.uk/media/3687/msoa_to_tundra_sep19.csv'


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (compatible; mrkdltn.com open data)'}), timeout=110).read()


def names():
    return {r['msoa21cd']: {'name': r['msoa21hclnm'], 'district': r['localauthorityname']} for r in csv.DictReader(io.StringIO(get(NAMES).decode('utf-8-sig')))}


def geo():
    o, i = {}, 0
    while True:
        f = json.loads(get(GEO % i)).get('features', [])
        for x in f:
            a = x['attributes']; o[a['MSOA21CD']] = {'e': a['BNG_E'], 'n': a['BNG_N']}
        i += len(f)
        if not f:
            return o


def shapes():
    """Outlines for the map (ONS super generalised boundaries, in units of 50 m) and the middles of the built-up areas for its labels."""
    q = GEO.replace('returnGeometry=false', 'returnGeometry=true&outSR=27700&geometryPrecision=0'); m, i = {}, 0
    while True:
        f = json.loads(get(q % i)).get('features', [])
        for x in f:
            rs = []
            for r in x['geometry']['rings']:
                p = []
                for a, b in r[:-1]:
                    c = (round(a / 50), round(b / 50))
                    if not p or p[-1] != c:
                        p.append(c)
                if len(p) > 2:
                    rs.append([p[0][0], p[0][1]] + [v for (a, b), (c, d) in zip(p, p[1:]) for v in (c - a, d - b)])
            m[x['attributes']['MSOA21CD']] = rs
        i += len(f)
        if not f:
            break
    t, i = [], 0
    while True:
        f = json.loads(get(TOWNS % i)).get('features', [])
        t += [x['attributes'] for x in f]; i += len(f)
        if not f:
            break
    t = [[a['BUA22NM'], round(a['BNG_E'] / 50), round(a['BNG_N'] / 50), round(a['Shape__Area'] / 1e4)] for a in t if a['BUA22CD'].startswith('E')]
    t.sort(key=lambda r: -r[3])
    with open(os.path.join(OUT, 'map.json.gz'), 'wb') as f:
        f.write(gzip.compress(json.dumps({'m': m, 't': t}, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0))
    print('outlines', len(m), 'towns', len(t), t[:3], flush=True)
    return {}


def fing(iid, keys, period):
    o = {}
    for r in csv.DictReader(io.StringIO(get(FT % iid).decode('utf-8-sig'))):
        if r['Area Type'] == 'MSOA' and r['Sex'] in keys and r['Value'] and r['Time period'] == period:
            k = keys[r['Sex']]; d = o.setdefault(r['Area Code'], {}); d[k] = round(float(r['Value']), 3)
            if k != 'low':
                d[k + '_ci'] = round((float(r['Upper CI 95.0 limit']) - float(r['Lower CI 95.0 limit'])) / 2, 3)
        elif r['Area Type'] == 'England' and r['Sex'] in keys and r['Time period'] == period:
            o.setdefault('E92000001', {})[keys[r['Sex']]] = round(float(r['Value']), 3)
    return o


def income():
    ws = openpyxl.load_workbook(io.BytesIO(get(INCOME)), read_only=True, data_only=True)['Net income before housing costs']
    o, h = {}, None
    for r in ws.iter_rows(values_only=True):
        if r[0] == 'MSOA code':
            h = [str(c) for c in r]; vi = next(i for i, c in enumerate(h) if i > 5 and 'onfidence' not in c); lo = next(i for i, c in enumerate(h) if c.startswith('Lower')); up = next(i for i, c in enumerate(h) if c.startswith('Upper'))
        elif h and str(r[0]).startswith('E02'):
            o[r[0]] = {'inc': round(r[vi]), 'inc_ci': round((r[up] - r[lo]) / 2)}
    return o


def house():
    ws = openpyxl.load_workbook(io.BytesIO(get(HOUSE)), read_only=True, data_only=True)['1a']; o = {}
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 2:
            ci = [str(c) for c in r].index('Year ending Mar 2026')
        elif i > 2 and str(r[2]).startswith('E02') and isinstance(r[ci], (int, float)):
            o[r[2]] = {'price': round(r[ci])}
    return o


def he():
    o = {}
    for r in csv.reader(io.StringIO(get(TUNDRA).decode('cp1252'))):
        if r and r[0].startswith('E02') and r[3].endswith('%') and float(r[2].replace(',', '')) >= 50:
            o[r[0]] = {'he': float(r[3][:-1]), 'he_n': int(r[2].replace(',', ''))}
    return o


def post():
    z = zipfile.ZipFile(io.BytesIO(get(POST))); out, area = {}, {}
    cty = {a['attributes']['LAD24CD']: a['attributes']['CTY24CD'] for a in json.loads(get(COUNTY))['features'] if a['attributes']['CTY24CD'].startswith('E10')}
    for r in csv.DictReader(io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.endswith('.csv'))), encoding='latin-1')):
        if r['doterm'].strip() or not r['msoa21cd'].startswith('E02'):
            continue
        area[r['msoa21cd']] = (SAME.get(r['ladcd'], r['ladcd']), SAME.get(r['ladcd'], cty.get(r['ladcd'], r['ladcd'])))
        a, b = r['pcds'].split(); out.setdefault(a, {}).setdefault(r['msoa21cd'], []).append(b)
    t = '\n'.join(a + '|' + '|'.join(m + ':' + ''.join(sorted(v)) for m, v in sorted(d.items())) for a, d in sorted(out.items()))
    with open(os.path.join(OUT, 'postcodes.gz'), 'wb') as f:
        f.write(gzip.compress(t.encode(), 9, mtime=0))
    with open(os.path.join(OUT, 'msoa_area.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['code', 'district', 'area']); w.writerows([c, *v] for c, v in sorted(area.items()))
    print('postcodes', sum(len(v) for d in out.values() for v in d.values()), 'first halves', len(out), flush=True)
    return {}


def dataset(pub, title):
    """A DfE data set by its title: its rows for the latest year, and the release it came from."""
    d = [d for i in (1, 2) for d in json.loads(get(EES % (pub, i)))['results'] if d['title'].strip() == title]; assert len(d) == 1, (title, len(d))
    return list(csv.DictReader(io.StringIO(get(SET % d[0]['id']).decode('utf-8-sig')))), d[0]


COUNCIL = {          # publication, data set, the rows for all children, the count that reached it (or the average) and the count of children
    'gld': ('fcda2962-82a6-4052-afa2-ea398c53c85f', '1 Headline measures by child characteristics', {'sex': 'Total', 'breakdown_topic': 'Total'}, 'gld_children_count', 'children_count'),
    'ph': ('5becb18e-852b-4cdf-e2e8-08dcc3489646', 'Phonics screening check attainment by region and local authority', {'year_group': 'Year 1'}, 'expected_standard_pupil_count', 'eligible_pupil_count'),
    'mtc': ('13484f09-40e7-4b8b-7558-08da5f64dcf1', 'Regional and LA by pupil characteristics', {}, 'mtc_score_average', None)}
SPLITS = ('sex', 'fsm_status', 'disadvantage_status', 'ethnicity_major', 'ethnicity_minor', 'first_language', 'sen_provision')


def council():
    out = {}
    with cf.ThreadPoolExecutor(3) as ex:
        got = dict(zip(COUNCIL, ex.map(lambda c: dataset(c[0], c[1]), COUNCIL.values())))
    for k, (pub, title, want, top, bot) in COUNCIL.items():
        R, d = got[k]; per = max(r['time_period'] for r in R); n = 0
        want = dict({c: 'Total' for c in SPLITS if c in R[0]}, **want); assert all(c in R[0] for c in want), k
        for r in R:
            if r['time_period'] != per or any(r[c] != v for c, v in want.items()) or r['geographic_level'] not in ('Local authority district' if k == 'gld' else 'Local authority', 'National') or r['country_code'] != 'E92000001':
                continue
            code, nm = ('lad_code', 'lad_name') if k == 'gld' else ('new_la_code', 'la_name')
            c = 'E92000001' if r['geographic_level'] == 'National' else SAME.get(r[code], r[code])
            try:
                a, b = float(r[top]), float(r[bot or 'eligible_pupil_count'])
            except ValueError:
                continue
            if b < 10 or (bot and min(a, b - a) < 10):
                continue
            o = out.setdefault(c, {'name': r[nm] or 'England'}); v = round(100 * a / b, 4) if bot else a
            assert k not in o or o[k] == v, (k, c, o[k], v); o[k] = v; n += 1
        print(k, per, d['release']['title'], n, flush=True)
    with open(os.path.join(OUT, 'council.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['code', 'name', *COUNCIL]); w.writerows([c, o['name'], *[o.get(k, '') for k in COUNCIL]] for c, o in sorted(out.items()))
    return {}


def teachers():
    """Teacher turnover: who was still at the same school a year later, and who had left state schools. A year when over half of a school's teachers are down as leaving state schools
    altogether (about 9% do in England) is left out: it looks like a missing return, and it would swamp the schools it is pooled with."""
    pub = 'b318967f-2931-472a-93f2-fbed1e181e6a'; R, d = dataset(pub, 'Teacher turnover - school level')
    ys = sorted({r['time_period'] for r in R})[-3:]; out, odd = {}, 0
    for r in R:
        if r['time_period'] in ys:
            n, stay, left = (float(r[k]) for k in ('teacher_fte_in_census_year', 'remained_in_the_same_school', 'left_the_state_funded_system'))
            if n and left > n / 2:
                odd += 1; continue
            o = out.setdefault(r['school_urn'], [0, 0, 0]); o[0] += n; o[1] += stay; o[2] += left
    with open(os.path.join(OUT, 'teachers.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['urn', 'fte', 'stay', 'left']); w.writerows([u, round(a, 1), round(b, 1), round(c, 1)] for u, (a, b, c) in sorted(out.items()) if a)
    S, e = dataset(pub, 'Subjects taught and Specialist teachers and hours'); per = max(r['time_period'] for r in S)
    hrs = {r['subject']: float(r['hours_percentage']) for r in S if r['time_period'] == per and r['year_group'] == '7 to 13' and r['qualified_status'] == 'Qualified teacher'
           and r['highest_subject_qualification'] == 'Any relevant post A level qualification' and r['hours_percentage'].replace('.', '').isdigit()}
    with open(os.path.join(OUT, 'teaching.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'stay_years': ys, 'subject_year': per, 'hours': hrs}, f, indent=1, sort_keys=True, ensure_ascii=False)
    print('teachers', ys, len(out), 'school-years left out', odd, '| subjects', per, len(hrs), flush=True)
    return {}


def main():
    if 'dfe' in sys.argv:
        with cf.ThreadPoolExecutor(2) as ex:
            [f.result() for f in [ex.submit(council), ex.submit(teachers)]]
        return
    jobs = [names, geo, lambda: fing(93094, {'Persons': 'low'}, '2025'), lambda: fing(93283, {'Male': 'lm', 'Female': 'lf'}, '2019 - 23'), income, house, he]
    if 'nopost' not in sys.argv:
        jobs.append(post)
    jobs += [shapes, council, teachers]
    with cf.ThreadPoolExecutor(8) as ex:
        res = [f.result() for f in [ex.submit(j) for j in jobs]]
    base = {c for c in res[1]}; assert len(base) == 6856, len(base)
    rows = {c: {} for c in base | {'E92000001'}}
    for d in res:
        for c, v in d.items():
            if c in rows:
                rows[c].update(v)
    keys = ['name', 'district', 'e', 'n', 'low', 'lm', 'lm_ci', 'lf', 'lf_ci', 'inc', 'inc_ci', 'price', 'he', 'he_n']
    with open(os.path.join(OUT, 'msoa.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['code'] + keys); w.writerows([c] + [rows[c].get(k, '') for k in keys] for c in sorted(rows))
    print({k: sum(k in v for v in rows.values()) for k in keys}); print(rows['E92000001'])


if __name__ == '__main__':
    main()

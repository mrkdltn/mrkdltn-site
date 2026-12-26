#!/usr/bin/env python3
"""Fetch the figures for "Two children, one birthday" (/two/): one published average at each age, for every local authority and England.

By hand, each January (DfE's autumn releases are then all out). Needs openpyxl for the house price file.
  python3 scripts/fetch_two_children.py            every measure
  python3 scripts/fetch_two_children.py ks2 pay    only these

Sources: DfE, Explore education statistics (early years profile, phonics, multiplication tables, key stage 2, key stage 4, longer term
destinations); DWP children in low income families and ONS life expectancy, both through DHSC's Fingertips; ONS Annual Survey of Hours and
Earnings through Nomis; ONS house price to earnings. All Open Government Licence v3.0. Absence is read at build from data/raw/attendance.

Writes data/raw/places/two_<measure>.csv (code, name, group, value, period) and two_meta.json. group: all, fsm (eligible for free school
meals; for age 20 to 21, the DfE's disadvantaged group), m and f for life expectancy. Rule of 10: a share is left out where the group, those counted or those
not counted number fewer than 10, before anything is written. Shares are worked out from the DfE's counts where the file has exact ones.
"""
import concurrent.futures as cf, csv, io, json, os, re, sys, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'places')
UA = {'User-Agent': 'mrkdltn.com (open data; https://mrkdltn.com/)'}
API = 'https://content.explore-education-statistics.service.gov.uk/api/data-set-files?publicationId=%s&latestOnly=true&pageSize=40'
CSV = 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/%s/csv'
T, F = 'Total', 'FSM eligible'
SAME = {'E08000038': 'E08000016', 'E08000039': 'E08000019'}          # Barnsley and Sheffield have new codes in some files; the site keeps the old ones
# measure: publication, data set title, the row filter, the free-school-meals (or disadvantage) column and its value, numerator, denominator or published share
DFE = {
    'eyfs': ('fcda2962-82a6-4052-afa2-ea398c53c85f', '1 Headline measures by child characteristics', {'sex': T}, None, 'gld_children_count', 'children_count'),
    'phonics': ('5becb18e-852b-4cdf-e2e8-08dcc3489646', 'Phonics screening check attainment by region and local authority',
                {'sex': T, 'disadvantage_status': T, 'ethnicity_major': T, 'ethnicity_minor': T, 'first_language': T, 'sen_provision': T, 'year_group': 'Year 1'}, ('fsm_status', F), 'expected_standard_pupil_count', 'eligible_pupil_count'),
    'tables': ('13484f09-40e7-4b8b-7558-08da5f64dcf1', 'Regional and LA by pupil characteristics',
               {'sex': T, 'disadvantage_status': T, 'ethnicity_major': T, 'ethnicity_minor': T, 'first_language': T, 'sen_provision': T}, ('fsm_status', F), 'mtc_score_average', None),
    'ks2': ('8b7474f9-5870-4ecc-7557-08da5f64dcf1', 'Attainment by region, local authority and pupil characteristics',
            {'sex': T, 'subject': 'Reading, writing and maths', 'disadvantage_status': T, 'ethnicity_major': T, 'ethnicity_minor': T, 'first_language': T, 'sen_provision': T, 'establishment_type_group': 'All state funded'}, ('fsm_status', F), 'expected_standard_pupil_count', 'eligible_pupil_count'),
    'gcse': ('c8756008-ed50-4632-9b96-01b5ca002a43', 'Key stage 4 accountability metrics in all state-funded schools to local authority level and all pupil characteristics',
             {k: T for k in ('sex', 'ethnicity_major', 'ethnicity_minor', 'sen_provision', 'sen_status', 'sen_primary_need', 'disadvantage_status', 'first_language', 'prior_attainment', 'ks2_scaled_score_group', 'mobility', 'young_carer', 'school_admission_type', 'school_religious_character')},
             ('fsm_status', F), 'engmath_95_total', 'pupil_count'),
    'uni': ('2ee2b32a-3fa0-42bb-c9c2-08d82a49a1d0', 'Local authority longer term destinations',
            {'sex': T, 'ethnicity_major': T, 'breakdown_topic': T, 'destination_year': '5th year', 'destination_description': 'Higher education', 'establishment_type_group': 'State-funded mainstream schools'},
            ('disadvantage_status', 'Disadvantaged'), 'pupil_percent', 'cohort_count'),
}


def get(u, ua=UA, t=300):
    return urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=t)


def num(x):
    try:
        return float(str(x).replace(',', ''))
    except ValueError:
        return None


def dfe(k):
    pub, title, want, fsm, top, bot = DFE[k]
    d = [d for d in json.load(get(API % pub))['results'] if d['title'].strip() == title]
    assert len(d) == 1, (k, 'data set title changed')
    d = d[0]; best, keep = '', []
    f = io.TextIOWrapper(get(CSV % d['id'], t=900), encoding='utf-8-sig', newline='')
    head = next(csv.reader([f.readline()])); ix = {c: i for i, c in enumerate(head)}
    miss = [c for c in want if c not in ix]; assert not miss, (k, miss)
    pre = [v for v in want.values() if v != T]
    for line in f:
        p = line.lstrip('"')[:6]
        if p < best or any(v not in line for v in pre):
            continue
        r = next(csv.reader([line]))
        if any(r[ix[c]] != v for c, v in want.items()):
            continue
        lvl = r[ix['geographic_level']]
        if lvl not in ('Local authority', 'National') or (lvl == 'National' and r[ix['country_code']] != 'E92000001'):
            continue
        if p > best:
            best, keep = p, []
        keep.append(r)
    out, held, size = {}, 0, {}
    for r in keep:
        g = lambda c: r[ix[c]]
        code = g('new_la_code') if g('geographic_level') == 'Local authority' else 'E92000001'
        if k == 'eyfs':
            b = (g('breakdown_topic'), g('breakdown')); grp = 'all' if b[0] == T else 'fsm' if b[0] == 'Free school meal eligibility' and b[1].lower() == 'eligible for free school meals' else None
        else:
            grp = {T: 'all', fsm[1]: 'fsm'}.get(g(fsm[0]))
        a, n = num(g(top)), num(g(bot)) if bot else num(g('eligible_pupil_count'))
        if grp is None:
            continue
        if a is None or n is None:
            held += 1; continue
        if k == 'uni':
            v, hit = a, a * n / 100
        elif bot is None:
            v, hit = a, 10
        else:
            v, hit = 100 * a / n if n else 0, a
        if n < 10 or (k != 'tables' and (hit < 9.5 or n - hit < 9.5)):
            held += 1; continue
        key = (code, grp); assert key not in out or abs(out[key][1] - v) < 1e-6, (k, key, out[key], v)
        out[key] = (g('la_name') or 'England', round(v, 4)); size[key] = n
    if k == 'uni':          # this file has no England row: every authority pooled, by the size of its year group
        for grp in ('all', 'fsm'):
            ks = [q for q in out if q[1] == grp]
            out[('E92000001', grp)] = ('England', round(sum(out[q][1] * size[q] for q in ks) / sum(size[q] for q in ks), 4))
    print(k, d['release']['title'], best, len(out), 'rows,', held, 'left out', flush=True)
    return k, [(c, n, g, v, best) for (c, g), (n, v) in out.items()], {'title': title, 'release': d['release']['title'], 'published': d['published'][:10], 'period': best}


def finger(k):
    iid = {'low': 93700, 'life': 90366}[k]
    rows = list(csv.DictReader(io.TextIOWrapper(get('https://fingertips.phe.org.uk/api/all_data/csv/by_indicator_id?indicator_ids=%d&child_area_type_id=502&parent_area_type_id=15' % iid), encoding='utf-8-sig')))
    last = max(r['Time period Sortable'] for r in rows); out = {}
    for r in rows:
        if r['Time period Sortable'] == last and not r['Category Type'] and (r['Area Type'].startswith('Counties & UAs') or r['Area Code'] == 'E92000001') and num(r['Value']) is not None:
            out[(r['Area Code'], {'Persons': 'all', 'Male': 'm', 'Female': 'f'}[r['Sex']])] = (r['Area Name'], round(float(r['Value']), 4))
    per = [r['Time period'] for r in rows if r['Time period Sortable'] == last][0]
    print(k, per, len(out), flush=True)
    return k, [(c, n, g, v, per) for (c, g), (n, v) in out.items()], {'title': rows[0]['Indicator Name'], 'period': per}


def pay(k):
    """Median gross annual pay of full-time employees who live in the area; a figure the ONS marks as unreliable is left blank there."""
    u = ('https://www.nomisweb.co.uk/api/v01/dataset/NM_30_1.data.csv?geography=2092957699TYPE423,2092957699TYPE424,2092957699&date=latest&sex=8&item=2&pay=7&measures=20100,20701'
         '&select=date_name,geography_name,geography_code,measures_name,obs_value')
    rows = list(csv.DictReader(io.TextIOWrapper(get(u), encoding='utf-8-sig'))); val, cv = {}, {}
    for r in rows:
        if r['OBS_VALUE'] and r['GEOGRAPHY_CODE'][0] == 'E':
            (val if r['MEASURES_NAME'] == 'Value' else cv)[r['GEOGRAPHY_CODE']] = (r['GEOGRAPHY_NAME'], float(r['OBS_VALUE']))
    per = rows[0]['DATE_NAME']; bad = [c for c in val if c in cv and cv[c][1] > 20]
    print(k, per, len(val), 'cv over 20%:', bad, flush=True)
    return k, [(c, n, 'all', v, per) for c, (n, v) in val.items() if c not in bad], {'title': 'Annual Survey of Hours and Earnings, resident analysis', 'period': per}


def house(k):
    import openpyxl
    b = get('https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/housing/datasets/ratioofhousepricetoresidencebasedearningslowerquartileandmedian/current/aff2ratioofhousepricetoresidencebasedearnings.xlsx',
            {'User-Agent': 'Mozilla/5.0 (compatible; mrkdltn.com open data)'}).read()
    wb = openpyxl.load_workbook(io.BytesIO(b), read_only=True, data_only=True); out, per = {}, None
    for ws in wb.worksheets:
        rows = list(ws.iter_rows(values_only=True)); title = str(rows[0][0])
        if 'edian' not in title or 'atio' not in title or 'uartile' in title:
            continue
        h = next((i for i, r in enumerate(rows[:8]) if r and any(re.fullmatch(r'20\d\d', str(c or '').strip()) for c in r)), None)
        if h is None:
            continue
        ci = max(i for i, c in enumerate(rows[h]) if re.fullmatch(r'20\d\d', str(c or '').strip())); yr = str(rows[h][ci])
        for r in rows[h + 1:]:
            for i, c in enumerate(r[:6]):
                if isinstance(c, str) and re.fullmatch(r'E(0[6-9]|10|92)\d{6}', c) and num(r[ci]) is not None and c not in out:
                    out[c] = (r[i + 1], num(r[ci])); per = yr
    return k, [(c, n, 'all', v, per) for c, (n, v) in out.items()], {'title': 'House price to residence-based earnings ratio', 'period': per}


def main():
    want = sys.argv[1:] or list(DFE) + ['low', 'life', 'pay', 'house']; os.makedirs(OUT, exist_ok=True)
    mp = os.path.join(OUT, 'two_meta.json'); meta = json.load(open(mp, encoding='utf-8')) if os.path.exists(mp) else {}
    jobs = {**{k: dfe for k in DFE}, 'low': finger, 'life': finger, 'pay': pay, 'house': house}
    with cf.ThreadPoolExecutor(6) as ex:
        for ft in cf.as_completed([ex.submit(jobs[k], k) for k in want]):
            try:
                k, rows, m = ft.result()
            except Exception as e:
                print('FAILED', repr(e)[:300], flush=True); continue
            with open(os.path.join(OUT, 'two_%s.csv' % k), 'w', newline='', encoding='utf-8') as fo:
                w = csv.writer(fo, lineterminator='\n'); w.writerow(['code', 'name', 'group', 'value', 'period']); w.writerows(sorted((SAME.get(r[0], r[0]),) + tuple(r[1:]) for r in rows))
            meta[k] = m
    with open(mp, 'w', encoding='utf-8', newline='\n') as fo:
        json.dump(meta, fo, indent=1, sort_keys=True)


if __name__ == '__main__':
    main()

"""The DfE's own primary results for England, each region and each local authority, for the merged pages (/one/) and the
Ofsted Explorer's comparisons (30 December 2026). Before this the two tools worked an area's figure out from its schools in
two different ways, so a council could read 59% in one and 60.2% in the other. The published figure is now the only one.

    python scripts/fetch_results_areas.py        run by hand after each key stage 2 and key stage 4 release

Writes data/raw/lens/results.json: {"src", "P": {code: {year: {"rwm": 63, ...}}}, "S": England only}. A year is the calendar
year it starts in (2025 is 2025/26). Primary rates are the DfE's counts of pupils, those who met the standard over those
eligible, kept to five places and rounded once on screen. They are not taken from the performance tables' own England row, which the Explorer used until now: checked on
30 December 2026, that row is the exact rate cut short and not rounded (63.8% is given as 63) in 11 of 12 cases, while its
1,804 council figures are rounded properly.
Attainment 8 and English and maths stay as both tools already had them: mainstream schools pooled, because every school's
gap from England rests on that average. The DfE's figure for all state-funded schools is kept here for England so that the
page can give it beside the other.
"""
import csv, gzip, io, json, os, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
API = 'https://api.education.gov.uk/statistics/v1/data-sets/'
SETS = {'S': ('b3e19901-5d2b-b676-bb4c-e60937d74725', 'Key stage 4 performance', 'key-stage-4-performance'),
        'P': ('c62e9901-7b35-7272-9fd1-30ab9a527e10', 'Key stage 2 attainment', 'key-stage-2-attainment')}
YEARS = {'202324': '2023', '202425': '2024', '202526': '2025'}
SUBJ = {'Reading, writing and maths': 'rwm', 'Reading': 'read', 'Writing': 'writ', 'Maths': 'mat'}


def rows(ident):
    q = urllib.request.Request(API + ident + '/csv', headers={'User-Agent': 'open-data-reader/1.0', 'Accept-Encoding': 'gzip'})
    b = urllib.request.urlopen(q, timeout=300).read()
    return csv.DictReader(io.StringIO((gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b).decode('utf-8-sig')))


def code(r):
    return {'National': r['country_code'], 'Regional': r.get('region_code'), 'Local authority': r.get('new_la_code')}.get(r['geographic_level'])


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def main():
    out = {'src': {p: {'set': s, 'title': t, 'page': 'https://explore-education-statistics.service.gov.uk/find-statistics/' + u} for p, (s, t, u) in SETS.items()}, 'S': {}, 'P': {}}
    for r in rows(SETS['S'][0]):
        y, c = YEARS.get(r['time_period']), code(r)
        if not y or c != 'E92000001' or r['establishment_type_group'] != 'All state-funded' or r['breakdown_topic'] != 'Total':
            continue
        n = num(r['pupil_count'])
        if n and n >= 10:
            v = {k: round(z / n * m, 5) for k, f, m in (('a8', 'attainment8_sum', 1), ('em5', 'engmath_95_total', 100)) if (z := num(r[f])) is not None}
            assert c + y not in SEEN, (c, y); SEEN.add(c + y)
            out['S'].setdefault(c, {})[y] = v
            out['src']['S'].setdefault('version', {})[y] = r['version']
    for r in rows(SETS['P'][0]):
        y, c, k = YEARS.get(r['time_period']), code(r), SUBJ.get(r['subject'])
        if not y or not c or not k or r['establishment_type_group'] != 'All state funded' or r['sex'] != 'Total' or r['young_carer'] != 'Total':
            continue
        n, m, h = (num(r[f]) for f in ('eligible_pupil_count', 'expected_standard_pupil_count', 'higher_standard_pupil_count'))
        if n and n >= 10 and m is not None:
            d = out['P'].setdefault(c, {}).setdefault(y, {}); assert k not in d, (c, y, k)
            d[k] = round(m / n * 100, 5); assert abs(d[k] - num(r['expected_standard_pupil_percent'])) <= .5001, (c, y, k)
            if c == 'E92000001' and h is not None:
                d[k + '_hi'] = round(h / n * 100, 5)
            out['src']['P'].setdefault('version', {})[y] = r['version']
    json.dump(out, open(os.path.join(ROOT, 'data', 'raw', 'lens', 'results.json'), 'w', encoding='utf-8', newline='\n'), separators=(',', ':'))
    for p in 'SP':
        print(p, len(out[p]), 'areas; England', out[p]['E92000001'], out['src'][p]['version'])


SEEN = set()
if __name__ == '__main__':
    main()

"""Double disadvantage for the unified view (/one/): pupils who are disadvantaged and have special educational needs. Run by hand:

    python -I scripts/fetch_double.py            (downloads about 2.5 GB in all, keeping only the rows it needs)
    python -I scripts/fetch_double.py <folder>   (reads size.csv, ks2.csv and ks4.csv from a folder instead)

The DfE crosses the two only for local authorities, regions and England, never for one school, so a school's page shows its authority's figures and says so.
  size  Special educational needs in England, January 2026: every pupil on roll by SEN provision and eligibility for free school meals.
  ks2   Key stage 2 attainment, 2025/26 revised: reading, writing and maths by disadvantage and SEN.
  ks4   Key stage 4 performance, 2025/26 provisional: Attainment 8 and grade 5 in English and maths by disadvantage and SEN.
The first counts pupils eligible for free school meals now; the results count those eligible at any time in the past six years, or in care. They are kept
apart and labelled. A group of fewer than 10 pupils is dropped here. Writes data/raw/lens/double.json. Dates: SIZE June, KS4 October, KS2 December.
"""
import csv, io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
AT = 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/%s/csv'
SETS = {'size': ('cc76697b-a44f-4a33-b45f-569e841006d9', lambda t: 'Parliamentary' not in t), 'ks2': ('9628aad9-a372-4de3-ba88-6461f6133ca3', lambda t: 'Reading, writing and maths' in t),
        'ks4': ('c572683f-7e6d-4c1a-8d7d-296a96fb1e99', lambda t: True)}
YEAR, LEAST = '202526', 10
SEN = {'SEN support / SEN without an EHC plan': 'sup', 'Education, health and care plan': 'ehc', 'No SEN provision': 'no', 'No identified SEN': 'no', 'All SEN provision': 'all'}
ONLY = ('sex', 'ethnicity_major', 'ethnicity_minor', 'first_language', 'fsm_status', 'mobility', 'young_carer', 'sen_primary_need', 'school_admission_type', 'school_religious_character', 'prior_attainment', 'ks2_scaled_score_group')


def rows(k):
    if len(sys.argv) > 1:
        src = open(os.path.join(sys.argv[1], k + '.csv'), encoding='utf-8-sig', newline='')
    else:
        import gzip
        q = urllib.request.urlopen(urllib.request.Request(AT % SETS[k][0], headers={'User-Agent': 'Mozilla/5.0', 'Accept-Encoding': 'gzip'}), timeout=300)
        src = io.TextIOWrapper(gzip.GzipFile(fileobj=q) if q.headers.get('Content-Encoding') == 'gzip' else q, encoding='utf-8-sig', newline='')
    head = next(src)
    return list(csv.DictReader([head] + [t for t in src if t.lstrip('"').startswith(YEAR) and SETS[k][1](t)]))


code = lambda r: r['new_la_code'] or r['region_code'] or r['country_code'] if r['geographic_level'] != 'National' else r['country_code']
num = lambda s: float(s) if s.replace('.', '', 1).isdigit() else None


def main():
    with ThreadPoolExecutor(3) as t:
        size, ks2, ks4 = t.map(rows, SETS)
    out, C = {}, {}
    for r in size:
        p = {'State-funded primary': 'P', 'State-funded secondary': 'S'}.get(r['phase_type_grouping'])
        if p and r['sen_primary_need'] == 'Total':
            C.setdefault((code(r), p), {})[SEN.get(r['sen_provision'], 'T'), r['fsm_eligibility'][:3]] = num(r['pupil_count'])
    for (z, p), c in C.items():
        g = lambda s, f: c.get((s, f)) or 0
        all_, sen, both = g('T', 'Tot'), g('sup', 'Tot') + g('ehc', 'Tot'), g('sup', 'Eli') + g('ehc', 'Eli')
        no = g('no', 'Tot')
        if both < LEAST or not no:
            continue
        # the four groups of the whole roll, then how common free school meals are among pupils with and without SEN
        out.setdefault(z, {})[p] = {'who': [round(100 * n / all_, 5) for n in (both, sen - both, g('no', 'Eli'), no - g('no', 'Eli'))], 'fsm': [round(100 * both / sen, 5), round(100 * g('no', 'Eli') / no, 5)]}
    for p, rs in (('P', ks2), ('S', ks4)):
        D = {}
        for r in rs:
            if all(r.get(c, 'Total') == 'Total' for c in ONLY) and r['sen_provision'] in SEN and r['disadvantage_status'] != 'Total':
                n = num(r['eligible_pupil_count' if p == 'P' else 'pupil_count'])
                if n and n >= LEAST:
                    a = [num(r['expected_standard_pupil_count'])] if p == 'P' else [num(r['attainment8_sum']), num(r['engmath_95_total'])]
                    if None not in a:
                        D.setdefault(code(r), {})[('d' if r['disadvantage_status'] == 'Disadvantaged' else 'n') + SEN[r['sen_provision']]] = [round(a[0] / n * (100 if p == 'P' else 1), 5)] + ([round(100 * a[1] / n, 5)] if p == 'S' else [])
        for z, d in D.items():
            if all(k in d for k in ('dall', 'nall', 'dno', 'nno')):          # in the order both, SEN only, disadvantaged only, neither; then the two kinds of support
                out.setdefault(z, {}).setdefault(p, {})['res'] = [d[k] for k in ('dall', 'nall', 'dno', 'nno')]
                out[z][p]['kind'] = [d.get(k) for k in ('dsup', 'nsup', 'dehc', 'nehc')]
    json.dump(out, open(os.path.join(ROOT, 'data', 'raw', 'lens', 'double.json'), 'w', encoding='utf-8', newline='\n'), separators=(',', ':'), sort_keys=True)
    print(len(out), 'areas;', {p: [sum(k in out[z].get(p, {}) for z in out) for k in ('who', 'res')] for p in 'PS'}); print('England', out['E92000001'])


main()

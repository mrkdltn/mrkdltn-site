#!/usr/bin/env python3
"""Fetch the DfE's key stage 2 school-level results for the Ofsted Explorer's primary pages.

Sources (Open Government Licence v3.0), DfE statistics API, publication "Key stage 2 attainment":
  Key stage 2 institutional level - Schools (performance)            019afee4-e5d0-72f9-9a8f-d7a1a56eac1d
  Key stage 2 institution level - Schools (School information)       019afee4-ba17-73cb-85e0-f88c101bb734
  Key stage 2 institutional level - Local authority (performance)    019afee5-4791-7467-a788-c163fd9b57de (England row)
The data sets keep their ids from release to release; the version read is recorded in ks2_release.json.

  python3 scripts/fetch_ks2.py

Writes data/raw/ks2/:
  ks2_schools.csv   one row per school in the school information file. Values are as the DfE published them,
                    suppression codes included (c = small cohort, x = not available, z = not applicable); nothing
                    is turned into a number here. Columns:
                      urn, laestab, name, la, nftype (DfE school type code), agerange, telig (eligible pupils at
                      the end of KS2, 2024/25), ptmobn (% of them non-mobile), urn_ac and open_ac (the academy
                      that replaced the school after the census, and its opening date; 0 and z where none)
                      2024/25: rwm, rwm_hi (% expected / higher standard, reading writing and maths), read, writ, mat
                      (% expected standard), read_ss, mat_ss (average scaled score)
                      2023/24: rwm_24, rwm_hi_24, read_ss_24, mat_ss_24
                      2022/23: rwm_23, read_ss_23, mat_ss_23, read_pr_23, mat_pr_23 (KS1-to-KS2 progress scores)
  ks2_national.csv  England, all state-funded schools, the same measures for 2022/23 to 2024/25
  ks2_release.json  what was read and when it was published
No pupil-group rows (disadvantaged, sex, first language, prior attainment group) are kept: the page never shows them.
"""
import csv, gzip, io, json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'raw', 'ks2')
API = 'https://api.education.gov.uk/statistics/v1/data-sets/'
PERF, INFO, LA = '019afee4-e5d0-72f9-9a8f-d7a1a56eac1d', '019afee4-ba17-73cb-85e0-f88c101bb734', '019afee5-4791-7467-a788-c163fd9b57de'
UA = 'mrkdltn.com Ofsted Explorer (open data; https://mrkdltn.com/explorer/)'

# (time period, subject, indicator) -> column
WANT = {
    ('202425', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm',
    ('202425', 'Reading, writing and maths', 'higher_standard_pupil_percent'): 'rwm_hi',
    ('202425', 'Reading', 'expected_standard_pupil_percent'): 'read',
    ('202425', 'Writing', 'expected_standard_pupil_percent'): 'writ',
    ('202425', 'Maths', 'expected_standard_pupil_percent'): 'mat',
    ('202425', 'Reading', 'average_scaled_score'): 'read_ss',
    ('202425', 'Maths', 'average_scaled_score'): 'mat_ss',
    ('202324', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm_24',
    ('202324', 'Reading, writing and maths', 'higher_standard_pupil_percent'): 'rwm_hi_24',
    ('202324', 'Reading', 'average_scaled_score'): 'read_ss_24',
    ('202324', 'Maths', 'average_scaled_score'): 'mat_ss_24',
    ('202223', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm_23',
    ('202223', 'Reading', 'average_scaled_score'): 'read_ss_23',
    ('202223', 'Maths', 'average_scaled_score'): 'mat_ss_23',
    ('202223', 'Reading', 'progress_measure_score'): 'read_pr_23',
    ('202223', 'Maths', 'progress_measure_score'): 'mat_pr_23',
}
RES = list(dict.fromkeys(WANT.values()))
INFO_COLS = [('school_urn', 'urn'), ('school_laestab', 'laestab'), ('school_name', 'name'), ('la_name', 'la'),
             ('nftype', 'nftype'), ('agerange', 'agerange'), ('telig', 'telig'), ('ptmobn', 'ptmobn'),
             ('urn_ac', 'urn_ac'), ('open_ac', 'open_ac')]


def get(url, accept='application/json'):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': accept})
    raw = urllib.request.urlopen(req, timeout=900).read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw


def rows(ds):
    text = get(API + ds + '/csv', 'text/csv').decode('utf-8-sig', errors='replace')
    return csv.DictReader(io.StringIO(text))


def meta(ds):
    d = json.loads(get(API + ds))
    v = d['latestVersion']
    first = min(x['published'][:10] for x in json.loads(get(API + ds + '/versions'))['results'])
    return {'id': ds, 'title': d['title'], 'version': v['version'], 'published': v['published'][:10], 'first_published': first,
            'time_periods': v['timePeriods']}


def main():
    os.makedirs(OUT, exist_ok=True)
    release = {k: meta(ds) for k, ds in (('performance', PERF), ('school_information', INFO), ('national', LA))}
    res = {}
    for r in rows(PERF):
        if r['breakdown'] != 'Total' or r['breakdown_topic'] != 'All pupils':
            continue
        for (tp, subj, ind), col in WANT.items():
            if r['time_period'] == tp and r['subject'] == subj:
                res.setdefault(r['school_urn'], {})[col] = r[ind]
    n = 0
    with open(os.path.join(OUT, 'ks2_schools.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow([c for _, c in INFO_COLS] + RES)
        for r in sorted(rows(INFO), key=lambda r: int(r['school_urn'])):
            x = res.get(r['school_urn'], {})
            w.writerow([r[s] for s, _ in INFO_COLS] + [x.get(c, '') for c in RES])
            n += 1
    nat = {}
    for r in rows(LA):
        if r['geographic_level'] != 'National' or r['establishment_type_group'] != 'All state funded' \
                or r['breakdown'] != 'Total' or r['breakdown_topic'] != 'All pupils':
            continue
        for ind in ('expected_standard_pupil_percent', 'higher_standard_pupil_percent', 'average_scaled_score'):
            nat[(r['time_period'], r['subject'], ind)] = r[ind]
    with open(os.path.join(OUT, 'ks2_national.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['time_period', 'subject', 'indicator', 'value'])
        for k in sorted(nat):
            w.writerow(list(k) + [nat[k]])
    with open(os.path.join(OUT, 'ks2_release.json'), 'w') as f:
        json.dump(release, f, indent=1)
    print(f'ks2_schools.csv: {n} schools; ks2_national.csv: {len(nat)} figures')


if __name__ == '__main__':
    main()

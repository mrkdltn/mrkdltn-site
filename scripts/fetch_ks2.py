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
                      urn, laestab, name, la, nftype (DfE school type code), agerange, telig (eligible pupils at the end
                      of KS2, 2025/26), telig_25 and telig_24 (the same for the two years before), ptmobn (% non-mobile),
                      ks1_aps (key stage 1 average points score of the 2025/26 Year 6, assessed in 2022), read_cov, writ_cov,
                      mat_cov (% of them counted in each progress score), urn_ac and open_ac (the academy that replaced the
                      school after the census, and its opening date; 0 and z where none)
                      2025/26: rwm, rwm_hi (% expected / higher standard, reading writing and maths), read, writ, mat
                      (% expected standard), read_ss, mat_ss (average scaled score); read_pr, read_lo, read_hi and the same
                      for writ and mat (KS1-to-KS2 progress score and its 95% confidence interval)
                      2024/25 and 2023/24: rwm_25, rwm_24
  ks2_national.csv  England, all state-funded schools, the same measures for 2023/24 to 2025/26
  ks2_release.json  what was read and when it was published
No pupil-group rows (disadvantaged, sex, first language, prior attainment group) are kept: the page never shows them.
"""
import csv, gzip, io, json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'raw', 'ks2')
API = 'https://api.education.gov.uk/statistics/v1/data-sets/'
PERF, INFO, LA = '019afee4-e5d0-72f9-9a8f-d7a1a56eac1d', '019afee4-ba17-73cb-85e0-f88c101bb734', '019afee5-4791-7467-a788-c163fd9b57de'
AREAS = 'c62e9901-7b35-7272-9fd1-30ab9a527e10'          # attainment by region and local authority, with counts
UA = 'mrkdltn.com Ofsted Explorer (open data; https://mrkdltn.com/explorer/)'

# (time period, subject, indicator) -> column
WANT = {
    ('202526', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm',
    ('202526', 'Reading, writing and maths', 'higher_standard_pupil_percent'): 'rwm_hi',
    ('202526', 'Reading', 'expected_standard_pupil_percent'): 'read',
    ('202526', 'Writing', 'expected_standard_pupil_percent'): 'writ',
    ('202526', 'Maths', 'expected_standard_pupil_percent'): 'mat',
    ('202526', 'Reading', 'average_scaled_score'): 'read_ss',
    ('202526', 'Maths', 'average_scaled_score'): 'mat_ss',
    ('202425', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm_25',
    ('202324', 'Reading, writing and maths', 'expected_standard_pupil_percent'): 'rwm_24',
}
for _s, _c in (('Reading', 'read'), ('Writing', 'writ'), ('Maths', 'mat')):
    WANT[('202526', _s, 'progress_measure_score')] = _c + '_pr'
    WANT[('202526', _s, 'progress_measure_lower_conf_interval')] = _c + '_lo'
    WANT[('202526', _s, 'progress_measure_upper_conf_interval')] = _c + '_hi'
RES = list(dict.fromkeys(WANT.values()))
INFO_COLS = [('school_urn', 'urn'), ('school_laestab', 'laestab'), ('school_name', 'name'), ('la_name', 'la'),
             ('nftype', 'nftype'), ('agerange', 'agerange'), ('published_eligible_pupil_number', 'telig'),
             ('eligible_pupil_count_minus1year', 'telig_25'), ('eligible_pupil_count_minus2years', 'telig_24'),
             ('percent_eligible_pupils_nonmobile', 'ptmobn'), ('cohort_level_key_stage_1_average_points_score', 'ks1_aps'),
             ('reading_progress_measure_coverage', 'read_cov'), ('writing_progress_measure_coverage', 'writ_cov'),
             ('maths_progress_measure_coverage', 'mat_cov'), ('urn_ac', 'urn_ac'), ('open_ac', 'open_ac')]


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
    major = v['version'].split('.')[0]   # first published: the first version of this year's release, not of the data set
    first = min(x['published'][:10] for x in json.loads(get(API + ds + '/versions'))['results'] if x['version'].split('.')[0] == major)
    return {'id': ds, 'title': d['title'], 'version': v['version'], 'published': v['published'][:10], 'first_published': first,
            'time_periods': v['timePeriods']}


def national(it):
    nat = {}
    for r in it:
        if r['geographic_level'] != 'National' or r['time_period'] not in ('202324', '202425', '202526') or r['establishment_type_group'] != 'All state funded' or r['sex'] != 'Total' or r['young_carer'] != 'Total':
            continue
        for ind, top, foot, m in (('expected_standard_pupil_percent', 'expected_standard_pupil_count', 'eligible_pupil_count', 100), ('higher_standard_pupil_percent', 'higher_standard_pupil_count', 'eligible_pupil_count', 100),
                                  ('average_scaled_score', 'scaled_scores_total', 'scaled_scores_eligible_pupil_count', 1)):
            try:
                nat[(r['time_period'], r['subject'], ind)] = round(float(r[top]) / float(r[foot]) * m, 4)
            except (ValueError, ZeroDivisionError):
                nat[(r['time_period'], r['subject'], ind)] = r[ind]
    return nat


def main():
    os.makedirs(OUT, exist_ok=True)
    release = {k: meta(ds) for k, ds in (('performance', PERF), ('school_information', INFO), ('national', AREAS))}
    if release['performance']['time_periods']['end'] != '2025/26':
        raise SystemExit('the DfE file now ends in another year: change the years in this script first')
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
        for r in sorted((x for x in rows(INFO) if x['time_period'] == '202526'), key=lambda r: int(r['school_urn'])):
            x = res.get(r['school_urn'], {})
            w.writerow([r[s] for s, _ in INFO_COLS] + [x.get(c, '') for c in RES])
            n += 1
    # England from the DfE's counts of pupils, not the performance tables' own England row, which is cut short and not rounded
    # (63.8% is given as 63; see fetch_results_areas.py). A scaled score is the published total over the pupils with one.
    nat = national(rows(AREAS))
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

#!/usr/bin/env python3
"""Fetch two or more years of school-level key stage 4 results, so a school's results can be read year beside year.

Source (Open Government Licence v3.0): Department for Education, "Key stage 4 performance" (Explore Education
Statistics), data set "Performance tables schools data", read through the EES public API. The data set holds
2023/24 (final), 2024/25 (final) and 2025/26 (provisional) at school level; the version of each year is kept.

  python3 scripts/fetch_ks4_years.py

Writes data/raw/ks4_years.csv: one row per state-funded mainstream school and year, all pupils only
(breakdown "Total"): year (2025 = 2024/25), version (Final or Provisional), urn, pupils (end of KS4),
a8 (Attainment 8), em5 (% grade 5 or above in English and maths). Empty where the DfE published no figure
(it writes z, x or c). Special schools, independent schools and 14 to 16 colleges are left out, as the
Explorer leaves them out. The file is about 14 MB compressed (76 MB as text) and is read in memory; only the rows kept are written.
Run it after each KS4 release (provisional in October, final in February), then python3 scripts/build_data.py.
"""
import csv, gzip, io, json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'raw', 'ks4_years.csv')
API = 'https://api.education.gov.uk/statistics/v1'
PUB = 'c8756008-ed50-4632-9b96-01b5ca002a43'   # Key stage 4 performance
TITLE = 'Performance tables schools data'
UA = 'mrkdltn.com Ofsted Explorer (open data; https://mrkdltn.com/)'
NOT_MAINSTREAM = ('special', 'independent', 'further education')


def get(url, timeout=300):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=timeout)


def val(v):
    try:
        float(v)
        return v
    except ValueError:
        return ''


def main():
    sets = json.load(get(f'{API}/publications/{PUB}/data-sets?pageSize=20', 60))['results']
    ds = next((d for d in sets if d['title'] == TITLE), None)
    if not ds:
        raise SystemExit(f'no data set called "{TITLE}": has the publication changed?')
    lv = ds['latestVersion']
    print(TITLE, lv['version'], lv['published'][:10], lv['timePeriods'])
    body = get(f'{API}/data-sets/{ds["id"]}/csv').read()   # the API sends the CSV gzipped
    stream = io.BytesIO(gzip.decompress(body) if body[:2] == b'\x1f\x8b' else body)
    rows, years = [], {}
    for r in csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig', newline='')):
        if r['breakdown_topic'] != 'Total' or r['geographic_level'] != 'School':
            continue
        if any(w in r['establishment_type_group'].lower() for w in NOT_MAINSTREAM):
            continue
        y = int(r['time_period'][:4]) + 1
        years[y] = r['version']
        rows.append([y, r['version'], r['school_urn'], val(r['pupil_count']), val(r['attainment8_average']), val(r['engmath_95_percent'])])
    rows.sort(key=lambda x: (x[0], int(x[2])))
    with open(OUT, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['year', 'version', 'urn', 'pupils', 'a8', 'em5'])
        w.writerows(rows)
    print(len(rows), 'rows;', ', '.join(f'{y - 1}/{str(y)[2:]} {v}' for y, v in sorted(years.items())))


if __name__ == '__main__':
    main()

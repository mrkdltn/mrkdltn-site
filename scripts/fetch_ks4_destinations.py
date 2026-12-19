#!/usr/bin/env python3
"""Where pupils went after Year 11, for Show Your Working: the DfE's "Key stage 4 institution level destination measures".

  python3 scripts/fetch_ks4_destinations.py               from the DfE (Open Government Licence v3.0)
  python3 scripts/fetch_ks4_destinations.py file.zip      from a copy already downloaded (ZIP or CSV)

Release "Academic year 2024/25", published 15 October 2026: pupils who finished Year 11 in 2023/24, and what they did for at
least six months in 2024/25. Run each October: change SET, YEAR and PUBLISHED.

Writes data/raw/ks4_destinations.csv, one row per school, all pupils only: urn, type, cohort and the DfE's percentages as
published, suppression codes included (c = withheld by the DfE). The DfE withholds a school only below 6 pupils, and prints
shares that stand for one or two; scripts/home/working.py applies this site's own rule of 10 before anything is shown.
"""
import csv, io, os, sys, urllib.request, zipfile

SET, YEAR, PUBLISHED = 'ecbafe39-f3d4-44b2-9d0b-2e686308da1f', '202324', '2026-10-15'
URL = f'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/{SET}/csv'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'ks4_destinations.csv')
KEEP = ['overall', 'fe', 'ssf', 'sfc', 'other_edu', 'appren', 'all_work', 'all_notsust', 'all_unknown']


def text(b):
    if b[:2] == b'PK':
        z = zipfile.ZipFile(io.BytesIO(b))
        names = [n for n in z.namelist() if n.lower().endswith('.csv') and 'meta' not in n.lower()]
        hit = [n for n in names if z.open(n).readline().find(b'all_notsust') >= 0]
        if len(hit) != 1:
            raise SystemExit(f'expected one data file in the ZIP, found {hit or names}')
        b = z.read(hit[0])
    return b.decode('utf-8-sig')


def main():
    if len(sys.argv) > 1:
        b = open(sys.argv[1], 'rb').read()
    else:
        b = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'mrkdltn.com (open data)'}), timeout=300).read()
    rows, kinds = {}, set()
    for r in csv.DictReader(io.StringIO(text(b))):
        if r['time_period'] != YEAR or r['data_type'] != 'Percentage':
            continue
        kinds.add((r['breakdown_topic'], r['breakdown']))
        if r['breakdown'] not in ('Total', 'All pupils'):
            continue
        u = r['school_urn']
        if u in rows:
            raise SystemExit(f'two all-pupil rows for {u}: the file has changed shape')
        rows[u] = [u, r['establishment_type_group'], r['cohort_count']] + [r[k] for k in KEEP]
    if len(rows) < 3000:
        raise SystemExit(f'only {len(rows)} schools found; breakdowns in the file: {sorted(kinds)}')
    with open(OUT, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['urn', 'type', 'cohort'] + KEEP)
        w.writerows(rows[u] for u in sorted(rows, key=int))
    print(f'{len(rows):,} schools written')


if __name__ == '__main__':
    main()

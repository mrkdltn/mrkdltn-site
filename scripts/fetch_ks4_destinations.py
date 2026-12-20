#!/usr/bin/env python3
"""Where pupils went after Year 11, for Show Your Working: the DfE's "Key stage 4 institution level destination measures".

  python3 scripts/fetch_ks4_destinations.py               from the DfE (Open Government Licence v3.0)
  python3 scripts/fetch_ks4_destinations.py file.zip      from a copy already downloaded (ZIP or CSV)

Release "Academic year 2024/25", published 15 October 2026: pupils who finished Year 11 in 2023/24, and what they did for at
least six months in 2024/25. Run each October: change SET, YEAR and PUBLISHED.

Writes data/raw/ks4_destinations.csv: urn, groups, for state-funded mainstream schools with 30 or more leavers. groups is
[[indexes into DEST, % of the school's leavers, % across every mainstream school], ...], largest first. The figures are provisional.

The DfE withholds a school only below 6 pupils, and prints counts of one or two. The rule of 10 is applied here, so no smaller
count enters this repository: a destination with fewer than 10 pupils goes into the last group with the pupils who have no
lasting destination on record, and that group takes the smallest of the others if it would still hold fewer than 10.
"""
import csv, io, json, os, sys, urllib.request, zipfile

SET, YEAR, PUBLISHED = 'ecbafe39-f3d4-44b2-9d0b-2e686308da1f', '202324', '2026-10-15'
URL = f'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/{SET}/csv'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'ks4_destinations.csv')
DEST = ['fe', 'ssf', 'sfc', 'appren', 'all_work', 'other_edu', 'all_notsust', 'all_unknown']          # the first six are named in working.js


def text(b):
    if b[:2] == b'PK':
        z = zipfile.ZipFile(io.BytesIO(b))
        names = [n for n in z.namelist() if n.lower().endswith('.csv') and 'meta' not in n.lower()]
        hit = [n for n in names if z.open(n).readline().find(b'all_notsust') >= 0]
        if len(hit) != 1:
            raise SystemExit(f'expected one data file in the ZIP, found {hit or names}')
        b = z.read(hit[0])
    return b.decode('utf-8-sig')


def groups(n, v, eng):
    big = sorted((i for i in range(6) if v[i] >= 10), key=lambda i: -v[i])
    rest = [i for i in range(len(DEST)) if i not in big]
    while big and 0 < sum(v[i] for i in rest) < 10:
        rest.append(big.pop())
    few = sum(v[i] for i in rest)
    if not big or len(big) == 1 and not few:
        return None
    out = [[[i], round(100 * v[i] / n, 1), round(eng[i], 1)] for i in big]
    return out + [[sorted(rest), round(100 * few / n, 1), round(sum(eng[i] for i in rest), 1)]] if few else out


def main():
    if len(sys.argv) > 1:
        b = open(sys.argv[1], 'rb').read()
    else:
        b = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'mrkdltn.com (open data)'}), timeout=300).read()
    rows, kinds = {}, set()
    for r in csv.DictReader(io.StringIO(text(b))):
        if r['time_period'] != YEAR or r['data_type'] != 'Number of students' or r['establishment_type_group'] != 'State-funded mainstream schools':
            continue
        kinds.add((r['breakdown_topic'], r['breakdown']))
        if r['breakdown'] not in ('Total', 'All pupils'):
            continue
        u = r['school_urn']
        if u in rows:
            raise SystemExit(f'two all-pupil rows for {u}: the file has changed shape')
        if r['cohort_count'].isdigit() and all(r[k].isdigit() for k in DEST):
            rows[u] = int(r['cohort_count']), [int(r[k]) for k in DEST]
    if len(rows) < 3000:
        raise SystemExit(f'only {len(rows)} schools found; breakdowns in the file: {sorted(kinds)}')
    if any(sum(v) != n for n, v in rows.values()):
        raise SystemExit('the destinations do not add up to the leavers')
    pupils = sum(n for n, _ in rows.values())
    eng = [100 * sum(v[i] for _, v in rows.values()) / pupils for i in range(len(DEST))]
    G = {u: groups(n, v, eng) for u, (n, v) in rows.items() if n >= 30}
    G = {u: g for u, g in G.items() if g}
    with open(OUT, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['urn', 'groups'])
        w.writerows([u, json.dumps(G[u], separators=(',', ':'))] for u in sorted(G, key=int))
    print(f'{len(rows):,} mainstream schools read, {len(G):,} written; sustained across them {sum(eng[:6]):.2f}%')


if __name__ == '__main__':
    main()

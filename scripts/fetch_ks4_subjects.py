#!/usr/bin/env python3
"""What pupils take at GCSE, school by school, for the Ofsted Explorer: the DfE's "Subject school level exam data".

  python3 scripts/fetch_ks4_subjects.py               from the DfE (Open Government Licence v3.0)
  python3 scripts/fetch_ks4_subjects.py file.csv      from a copy already downloaded (CSV or ZIP)

Release "Key stage 4 performance, academic year 2024/25" (final data): GCSE entries in each subject at every school, with the
number of pupils at the end of key stage 4. Run when the next year's school-level subject file is published: change SET, YEAR
and PUBLISHED. Re-run after any change to the similar schools (the nn column of data/raw/ks4_model_v3.csv), because the
group figures are worked out here.

Writes data/raw/ks4_subjects.json for state-funded mainstream schools:
  subj    the subject names (the DfE's subject_discount_group, so the two GCSE art endorsements a pupil may take count once each)
  eng     for each subject, entries as a share of all pupils at the end of key stage 4 in England's mainstream schools
  s       {urn: [pupils, small, [[subject, entries, group share, group schools offering, group schools with figures], ...]]}

The rule of 10 is applied here, so no smaller count enters this repository: a subject with fewer than 10 entries at a school is
not named and has no figure, only counted in `small`. A school with fewer than 10 pupils at the end of key stage 4 is left out.
The group share is pooled over the school's similar schools from the full counts (entries over pupils), so it carries no
single small count. Entries are not pupils: a pupil entered twice in one subject group counts twice, so a share is capped at 100.
"""
import csv, io, json, os, sys, urllib.request, zipfile
from collections import defaultdict

SET, YEAR, PUBLISHED = '49abed18-1c61-489f-afc0-11f501335da1', '202425', '2026-04-23'
URL = f'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/{SET}/csv'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data', 'raw', 'ks4_subjects.json')
MODEL = os.path.join(ROOT, 'data', 'raw', 'ks4_model_v3.csv')
MAINSTREAM = {'Converter academies', 'Sponsored academies', 'Community school', 'Free schools', 'Voluntary aided school',
              'Foundation school', 'University technical colleges (UTCs)', 'Voluntary controlled school', 'Studio schools',
              'City technology college'}
MIN = 10


def text(b):
    if b[:2] == b'PK':
        z = zipfile.ZipFile(io.BytesIO(b))
        names = [n for n in z.namelist() if n.lower().endswith('.csv') and 'meta' not in n.lower()]
        if len(names) != 1:
            raise SystemExit(f'expected one data file in the ZIP, found {names}')
        b = z.read(names[0])
    return b.decode('utf-8-sig')


def main():
    if len(sys.argv) > 1:
        b = open(sys.argv[1], 'rb').read()
    else:
        b = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'mrkdltn.com (open data)'}), timeout=600).read()
    ent = defaultdict(lambda: defaultdict(int))          # urn -> subject -> entries
    pupils = {}
    for r in csv.DictReader(io.StringIO(text(b))):
        if r['time_period'] != YEAR or r['qualification_type'] != 'GCSE' or r['grade'] != 'Total exam entries':
            continue
        if r['establishment_type_group'] not in MAINSTREAM or not r['number_achieving'].isdigit() or not r['pupil_count'].isdigit():
            continue
        u = int(r['school_urn'])
        pupils[u] = int(r['pupil_count'])
        ent[u][r['subject_discount_group']] += int(r['number_achieving'])
    if len(pupils) < 2500:
        raise SystemExit(f'only {len(pupils)} schools read: has the file changed?')
    subj = sorted({s for u in ent for s in ent[u]})
    ix = {s: i for i, s in enumerate(subj)}
    allp = sum(pupils.values())
    eng = [round(min(100, 100 * sum(ent[u].get(s, 0) for u in ent) / allp), 1) for s in subj]

    nn = {}
    for r in csv.DictReader(open(MODEL, encoding='utf-8-sig')):
        if r.get('nn'):
            nn[int(r['urn'])] = [int(x) for x in r['nn'].split()]

    out = {}
    for u, p in pupils.items():
        if p < MIN:
            continue
        grp = [g for g in nn.get(u, []) if g in pupils]
        gp = sum(pupils[g] for g in grp)
        rows, small = [], 0
        for s, n in sorted(ent[u].items(), key=lambda kv: -kv[1]):
            if n < MIN:
                small += 1
                continue
            row = [ix[s], n]
            if len(grp) >= 10 and gp:
                row += [round(min(100, 100 * sum(ent[g].get(s, 0) for g in grp) / gp), 1), sum(1 for g in grp if ent[g].get(s)), len(grp)]
            rows.append(row)
        out[u] = [p, small, rows]
    # subjects most of the group enter, for 5% or more of its pupils, that this school has no figure for (none, or fewer than 10 entries)
    for u, (p, small, rows) in out.items():
        grp = [g for g in nn.get(u, []) if g in pupils]
        if len(grp) < 10:
            continue
        have = {r[0] for r in rows}
        gp = sum(pupils[g] for g in grp)
        miss = []
        for s in subj:
            k = sum(1 for g in grp if ent[g].get(s))
            share = 100 * sum(ent[g].get(s, 0) for g in grp) / gp
            if ix[s] in have or 2 * k < len(grp) or share < 5:      # most of the group, and a real share of its pupils (not a home language a few sit)
                continue
            miss.append([ix[s], round(min(100, share), 1), k, len(grp)])
        out[u].append(miss)
    meta = {'source': 'Department for Education, Key stage 4 performance 2024/25 (final), Subject school level exam data',
            'url': 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/' + SET,
            'year': '2024/25', 'published': PUBLISHED, 'licence': 'Open Government Licence v3.0'}
    json.dump({'meta': meta, 'subj': subj, 'eng': eng, 's': out}, open(OUT, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f'{len(out)} schools, {len(subj)} subjects; {sum(len(v[2]) for v in out.values())} school subjects with {MIN}+ entries -> {OUT}')


if __name__ == '__main__':
    main()

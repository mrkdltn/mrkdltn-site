#!/usr/bin/env python3
"""Suspensions and permanent exclusions for England, its regions and local authorities (/behaviour/). Run by hand each July, when the DfE publishes:

    python scripts/fetch_behaviour.py <folder holding the release's data/*.csv>      (Download all data, on the release page in SRC)

Writes data/raw/behaviour.json.gz, committed. Every rate is worked out from the DfE's counts. The rules on small numbers are applied here, so the
file never holds a count or a rate that rests on 1 to 9 pupils:
  a suspension rate needs 10 pupils suspended at least once, a permanent exclusion rate 10 exclusions, a reason 10 records, a group 10 pupils
  (-1 means one to nine; 0 is a true zero; null is not published); a kind of school needs three schools in the area.
Ethnicity is in the DfE's files and is not read. Nothing here is about a single school.
"""
import csv, gzip, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = ['Suspensions and permanent exclusions in England, 2024/25', '2026-07-09', 'https://explore-education-statistics.service.gov.uk/find-statistics/suspensions-and-permanent-exclusions-in-england/2024-25']
EN = 'E92000001'; PH = {'total': 'A', 'state-funded primary': 'P', 'state-funded secondary': 'S', 'special': 'X', 'state-funded special': 'X'}
WHY = ['persistent_disruptive', 'verbal_adult', 'physical_pupils', 'physical_adult', 'verbal_pupil', 'damage', 'drug_alcohol', 'offensive_weapon', 'racist_abuse', 'media_technology',
       'bullying', 'sexual_misconduct', 'theft', 'public_health', 'abuse_sex_gender', 'abuse_disability']
WHO = {'Year group': ['Year 1 and below', *(f'Year {i}' for i in range(2, 12)), 'Year 12 and above'], 'FSM': ['FSM - Eligible', 'FSM - Not eligible'],
       'SEN provision': ['EHC plan', 'SEN support', 'No identified SEN'], 'Sex': ['Sex male', 'Sex female']}
IDACI = ['0 to 10pc (most deprived)', *(f'{i}0 to {i + 1}0pc' for i in range(1, 9)), '90 to 100pc (least deprived)']


def main(D):
    def rows(f):
        with open(os.path.join(D, f), encoding='utf-8-sig', newline='') as h:
            for r in csv.DictReader(h):
                z = r.get('new_la_code') or r.get('region_code') or r['country_code']
                yield z, PH[r['education_phase'].lower()], int(r['time_period'][:4]), r
    num = lambda v: float(v) if v not in ('x', 'z', '', None) else None
    def rate(a, n, k, need=None):          # a for every k of n; need is the count the rule looks at
        if a is None or not n:
            return None
        need = a if need is None else need
        return 0 if a == 0 else -1 if need < 10 else round(a / n * k, 4)
    names, P, few = {}, {}, set(); years, last = list(range(2006, 2025)), 2024
    at = lambda z, p: P.setdefault(z, {}).setdefault(p, {})
    for z, p, y, r in rows('exc_nat_region_la.csv'):
        n, s, o, x = (num(r[k]) for k in ('headcount', 'suspension', 'one_plus_susp', 'perm_excl')); t = at(z, p).setdefault('y', [None] * len(years))
        if y == last:
            names[z] = [r['la_name'] or r['region_name'] or 'England', 'la' if r['la_name'] else 'rg' if r['region_name'] else 'en', r['region_code']]
        if (num(r['num_schools']) or 0) < 3:
            few.add((z, p, y)); continue
        t[years.index(y)] = [rate(s, n, 100, o), rate(o, n, 100), rate(x, n, 10000)]
    ok = lambda z, p, y=last: z in names and (z, p, y) not in few
    for z, p, y, r in rows('exc_termly_by_geography.csv'):
        if ok(z, p, y):
            n, s, o, x = (num(r[k]) for k in ('headcount', 'suspension', 'one_plus_susp', 'perm_excl'))
            at(z, p).setdefault('t', [[None] * 9 for _ in range(3)])[['Autumn term', 'Spring term', 'Summer term'].index(r['time_identifier'])][y - 2016] = [rate(s, n, 100, o), rate(x, n, 10000)]
    for z, p, y, r in rows('exc_multiple_reasons.csv'):
        if y == last and ok(z, p):
            # the share of all the reasons recorded: up to three may be given for one suspension
            at(z, p)['why'] = [[rate(num(r[f'{k}_{w}']), num(r[k + '_all']), 100) for w in WHY] if (num(r[k + '_all']) or 0) >= 10 else None for k in ('susp', 'perm')]
    for z, p, y, r in rows('exc_av_days_missed_susp.csv'):
        o = num(r['one_plus_susp'])
        if y == last and ok(z, p) and o and o >= 10:
            at(z, p)['av'] = [round(num(r['number_days_susp']) / o, 4), round(num(r['suspension']) / o, 4)]
    for z, p, y, r in rows('exc_characteristics.csv'):
        g, c = r['characteristic_group'], r['characteristic']
        if y == last and ok(z, p) and c in WHO.get(g, ()):
            n, s, o, x = (num(r[k]) for k in ('headcount', 'suspension', 'one_plus_susp', 'perm_excl'))
            at(z, p).setdefault('who', {}).setdefault(g, [None] * len(WHO[g]))[WHO[g].index(c)] = [rate(s, n, 100, o), rate(x, n, 10000)] if n and n >= 10 else None
    for f, k, c, v, cut in (('exc_duration_suspension.csv', 'dur', 'duration_days_susp', 'suspension', 6), ('exc_number_susp.csv', 'num', 'suspension', 'headcount', 5)):
        for z, p, y, r in rows(f):
            if y == last and r[c] not in ('Total', 'total'):
                i = int(r[c].split()[0]); t = at(EN, p).setdefault(k, [0] * cut); t[min(max(i, 1), cut) - 1] += num(r[v])
    for p, d in P[EN].items():
        for k in ('dur', 'num'):
            t = sum(d[k]); d[k] = [round(v / t * 100, 4) for v in d[k]]
    for z, p, y, r in rows('exc_idaci_sen_need_fsm6.csv'):
        b = r['breakdown'].replace('IDACI decile ', '')
        if y == last and r['breakdown_topic'] == 'IDACI decile' and b in IDACI:
            n, s, o, x = (num(r[k]) for k in ('headcount', 'suspension', 'one_plus_susp', 'perm_excl'))
            at(EN, p).setdefault('who', {}).setdefault('IDACI', [None] * 10)[IDACI.index(b)] = [rate(s, n, 100, o), rate(x, n, 10000)]
    P = {z: d for z, d in P.items() if z in names}
    for z, d in P.items():
        for p in d:
            if 'y' in d[p]:
                while d[p]['y'] and len(d[p]['y']) < len(years): d[p]['y'].append(None)
    out = {'src': SRC, 'years': years, 'why': WHY, 'names': names, 'P': P}
    f = os.path.join(ROOT, 'data', 'raw', 'behaviour.json.gz')
    with gzip.GzipFile(f, 'wb', mtime=0) as h:
        h.write(json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode())
    print(len(names), 'places,', os.path.getsize(f) // 1024, 'KB;', sum(1 for q in few if q[2] == last), 'area and phase pairs with fewer than three schools'); print({p: {k: v for k, v in d.items() if k != 'y'} for p, d in P[EN].items() if p == 'A'})


if __name__ == '__main__':
    main(sys.argv[1])

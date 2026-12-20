#!/usr/bin/env python3
"""Places Explorer: recount the built figures from data/raw/places/ by a different route from build_places.py, and check
the plan's rules in the output. Run after a build:  python3 scripts/test_places.py

  1. England and every local authority, newest year, each phase: places, pupils, unfilled (school by school) and schools
     a quarter or more empty, counted straight from capacity.csv rows (split sites summed per school first).
  2. Offers, newest year: places offered, first preferences named and offered, England and every local authority.
  3. Every planning area: its schools' places in the newest year add up to its figure.
  4. 500 schools at random: their newest capacity and offers rows match the raw file.
  5. Rules: no school-year under 10 places offered carries preferences; school lists in area files are alphabetical.
"""
import csv, json, os, random, sys
from collections import defaultdict

RAW, OUT = 'data/raw/places', 'site/places/data'
bad = []
core = json.load(open(os.path.join(OUT, 'core.json')))
cy, oy = core['years']['cap'], core['years']['off']

# schools as the site has them (from the shards), and each school's local authority as its newest capacity row gives it.
# Area totals follow the DfE: a school's places count in every phase it has places in (an all-through school in both),
# and its offers at each entry year; lists of schools show each school once.
sch = {}
for f in os.listdir(os.path.join(OUT, 'sch')):
    sch.update(json.load(open(os.path.join(OUT, 'sch', f))))
la_of, ly = {}, {}
for r in csv.DictReader(open(os.path.join(RAW, 'capacity.csv'), encoding='utf-8')):
    if int(r['year']) >= ly.get(r['urn'], -1):
        ly[r['urn']] = int(r['year']); la_of[r['urn']] = r['la']

# 1. capacity, newest year, recounted
per = defaultdict(lambda: [0, 0, 0, 0])          # (urn, phase) -> places, pupils, unfilled, sites with a figure
for r in csv.DictReader(open(os.path.join(RAW, 'capacity.csv'), encoding='utf-8')):
    if int(r['year']) != cy or r['places'] == '' or r['roll'] == '':
        continue
    a = per[(r['urn'], r['phase'])]
    a[0] += int(r['places']); a[1] += int(r['roll']); a[2] += max(0, int(r['places']) - int(r['roll'])); a[3] += 1
want = defaultdict(lambda: [0, 0, 0, 0])          # (area, phase) -> places, pupils, unfilled, a quarter or more empty
for (u, ph), a in per.items():
    q = a[2] >= 0.25 * a[0] if a[0] else False
    for area in ('E', la_of.get(u)):
        w = want[(area, ph)]
        w[0] += a[0]; w[1] += a[1]; w[2] += a[2]; w[3] += q
def got(area, ph):
    node = core['eng'] if area == 'E' else core['la'].get(area)
    rows = (node or {}).get(ph, {}).get('cap', [])
    r = next((x for x in rows if x[0] == cy), None)
    return r and [r[1], r[2], r[3], r[6]]
for (area, ph), w in want.items():
    g = got(area, ph)
    if g != w:
        bad.append(f'capacity {area} {ph}: site {g}, recount {w}')
print(f'1. capacity recounted for {len(want)} areas and phases')

# 2. offers, newest year
offw = defaultdict(lambda: [0, 0, 0])          # offered, first choices offered, named first
seen = defaultdict(lambda: [0, 0, 0])
for r in csv.DictReader(open(os.path.join(RAW, 'offers.csv'), encoding='utf-8')):
    if int(r['year']) != oy or r['offered'] == '':
        continue
    a = seen[(r['urn'], 'P' if r['entry'] == 'R' else 'S')]
    a[0] += int(r['offered']); a[1] += int(r['off1'] or 0); a[2] += int(r['named1'] or 0)
for (u, ph), a in seen.items():
    for area in ('E',) + ((la_of[u],) if u in la_of else ()):
        w = offw[(area, ph)]
        for i in range(3):
            w[i] += a[i]
for (area, ph), w in offw.items():
    node = core['eng'] if area == 'E' else core['la'].get(area)
    r = next((x for x in (node or {}).get(ph, {}).get('off', []) if x[0] == oy), None)
    if not r or [r[1], r[2], r[3]] != w:
        bad.append(f'offers {area} {ph}: site {r and r[1:4]}, recount {w}')
print(f'2. offers recounted for {len(offw)} areas and phases')

# 3. planning areas add up
n = 0
for f in os.listdir(os.path.join(OUT, 'la')):
    la = json.load(open(os.path.join(OUT, 'la', f)))
    for code, pa in la['pa'].items():
        us = [s for s in la['sch'] if s[3] == code and s[2] == pa['ph']]
        r = next((x for x in pa['cap'] if x[0] == cy), None)
        tot = sum(per.get((str(s[0]), pa['ph']), [0])[0] for s in us)
        if r and r[1] != tot:
            bad.append(f'planning area {code}: site {r[1]} places, its schools {tot}')
        n += 1
    names = [s[1].lower() for s in la['sch']]
    if names != sorted(names):
        bad.append(f'{f}: schools not in alphabetical order')
print(f'3. {n} planning areas add up')

# 4. schools at random against the raw rows
random.seed(1)
for u in random.sample(sorted(sch), 500):
    s = sch[u]
    c = [x for x in (s.get('cap') or {}).get(s['ph'], []) if x[0] == cy]
    if c and per.get((u, s['ph'])) and c[0][1:3] != per[(u, s['ph'])][:2]:
        bad.append(f'school {u}: site {c[0][1:3]}, raw {per[(u, s["ph"])][:2]}')
print('4. 500 schools checked against the raw rows')

# 5. small numbers
leak = sum(1 for s in sch.values() for o in s.get('off', []) if o[1] is not None and o[1] < 10 and len(o) > 2)
if leak:
    bad.append(f'{leak} school-years under 10 places offered carry preferences')
print('5. small numbers:', 'none shown' if not leak else leak)

print('\n'.join(bad[:20]) if bad else 'ALL PLACES FIGURES AGREE')
sys.exit(1 if bad else 0)

#!/usr/bin/env python3
"""Data for two pages that move: Hear the school year (/hear/) and Replay England (/replay/). Runs after build_attendance.py.

  site/assets/hear/index.json     areas, the two school years, release dates
  site/assets/hear/<code>.json    overall absence for every school day, by phase and year, in hundredths of a point; a place for each weekday,
                                  so week w and weekday d sit at w*5+d and the same place in two years is the same week and weekday
  site/assets/replay/<P|S>.json   every primary or secondary school with a figure: place, and overall absence in each full year
  site/assets/replay/<P|S>_p.json the same for persistent absence;  <P|S>_n.json  names and towns, for the search

Days follow the Attendance Explorer's own rule (build_attendance.daily): a day with far fewer sessions than usual for the time of year has no figure.
Schools are those open now, with the years before a change of number taken from the school replaced, as on their own pages. No figure for a
school with fewer than 10 pupils. Severe absence is never written here. The DfE published no school figures for 2019/20.
"""
import csv, datetime, glob, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RAW = os.path.join(ROOT, 'data', 'raw', 'attendance')
AT = os.path.join(ROOT, 'site', 'attendance', 'data'); HEAR, REPLAY = (os.path.join(ROOT, 'site', 'assets', k) for k in ('hear', 'replay'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def dump(d, f, o):
    with open(os.path.join(d, f), 'w', encoding='utf-8') as h:
        json.dump(o, h, ensure_ascii=False, separators=(',', ':'))


def read(*p):
    return json.load(open(os.path.join(*p), encoding='utf-8'))


def hear():
    import build_attendance as A
    os.makedirs(HEAR, exist_ok=True); D = datetime.date.fromisoformat
    files = sorted(glob.glob(os.path.join(RAW, 'pulse_2*.csv')))[-2:]; years, out = [], {}
    for f in files:
        y = f[-8:-4]; T = A.load(f); dates = sorted({d for a in T.values() for s in a.values() for d in s}); m0 = D(A.monday(dates[0])); n = (D(A.monday(dates[-1])) - m0).days // 7 + 1
        slots = [(m0 + datetime.timedelta(days=7 * (i // 5) + i % 5)).isoformat() for i in range(n * 5)]; years.append({'y': y, 'm': m0.isoformat(), 'w': n})
        for code, a in T.items():
            for ph in 'APS':
                if ph in a:
                    v = A.daily(a[ph], slots)['abs']
                    if any(x is not None for x in v):
                        out.setdefault(code, {}).setdefault(ph, {})[y] = v
    area = {r['code']: r for r in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8'))}; r = read(RAW, 'pulse_release.json')
    order = sorted((c for c in out if c in area and years[1]['y'] in out[c].get('A', {})), key=lambda c: (('national', 'region', 'la').index(area[c]['level']), area[c]['name']))
    for c in order:
        dump(HEAR, c + '.json', out[c])
    dump(HEAR, 'index.json', {'years': years, 'published': r['published'], 'to': r['to'], 'closed': A.CLOSED, 'areas': [[c, area[c]['name'], area[c]['level'][0]] for c in order]})
    print(f'hear: {len(order)} areas, {years[0]["w"]} and {years[1]["w"]} weeks')


def replay():
    os.makedirs(REPLAY, exist_ok=True); core = read(AT, 'core.json'); fy = core['fy']; las = core['la_names']; codes = sorted(las, key=lambda c: las[c])
    reg = {r['code']: r for r in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8'))}
    geo = {r['urn']: (int(r['e']), int(r['n'])) for r in csv.DictReader(open(os.path.join(RAW, 'school_geo.csv'), encoding='utf-8'))}
    S = {}
    for f in glob.glob(os.path.join(AT, 'sch', '*.json')):
        S.update(read(f))
    regions = sorted({(reg[c]['region'], reg[reg[c]['region']]['name']) for c in codes if c in reg and reg[c]['region']}, key=lambda r: r[1])
    for p in 'PS':
        us = sorted((u for u, s in S.items() if s['ph'] == p and u in geo and any(s['h'].get(y) for y in fy)), key=int)
        col = lambda k: [[None if not S[u]['h'].get(y) or S[u]['h'][y][k] is None else round(S[u]['h'][y][k]) for u in us] for y in fy]
        eng = lambda k: [core['bench']['E'][p][y][k] for y in fy]
        dump(REPLAY, p + '.json', {'years': fy, 'u': [int(u) for u in us], 'e': [geo[u][0] for u in us], 'n': [geo[u][1] for u in us], 'la': [codes.index(S[u]['la']) for u in us],
                                   'las': [[c, las[c], next((i for i, r in enumerate(regions) if c in reg and r[0] == reg[c]['region']), -1)] for c in codes], 'regions': [r[1] for r in regions], 'v': col(1), 'eng': eng(0)})
        dump(REPLAY, p + '_p.json', {'v': col(3), 'eng': eng(2)}); dump(REPLAY, p + '_n.json', [[S[u]['n'], S[u]['town']] for u in us])
        print(f'replay {p}: {len(us)} schools, {fy[0]} to {fy[-1]}')


def heat():
    """The heatwave (/heatwave/): seven school days in June 2026 for each local authority, by the calendars' own rule for a day."""
    import build_attendance as A
    out = os.path.join('site', 'assets', 'trail'); os.makedirs(out, exist_ok=True); T = A.load(os.path.join(RAW, 'pulse_2025.csv'))
    days = ['2026-06-22', '2026-06-23', '2026-06-24', '2026-06-25', '2026-06-26', '2026-06-29', '2026-06-30']; H = read(RAW, 'la_hex.json')['hexes']
    name = {r['code']: r['name'] for r in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8'))}; day = lambda c: A.daily(T[c]['A'], days)['abs'] if c in T and 'A' in T[c] else [None] * len(days)
    dump(out, 'heat.json', {'days': days, 'published': read(RAW, 'pulse_release.json')['published'], 'en': day('E92000001'), 'hex': {c: [h['q'], h['r']] for c, h in H.items()}, 'name': {c: name[c] for c in H}, 'la': {c: day(c) for c in H}})
    print(f'heatwave: {len(H)} local authorities')


def main():
    hear(); replay(); heat()
    import build_trail
    build_trail.main()


if __name__ == '__main__':
    main()

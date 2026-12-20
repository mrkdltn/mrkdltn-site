#!/usr/bin/env python3
"""Places Explorer: fetch the DfE's school places and admissions statistics into data/raw/places/.

  python3 scripts/fetch_places.py                      the newest releases (ids looked up each time; they change with every release)
  python3 scripts/fetch_places.py --from DIR           files already downloaded: DIR/cap_school.csv, DIR/forecast_pa.csv, DIR/apps_school.csv

Sources (Open Government Licence v3.0):
  School capacity (yearly, March): "Capacity - school" and "Local authority pupil forecasts".
  Primary and secondary school applications and offers (yearly, June): the school-level supporting file of the release,
  which is not a catalogue data set and is found on the release's /explore page.

Writes, figures unchanged, fewer columns:
  capacity.csv   urn, year, phase (P/S), places, roll, over, pa (planning area code for the school's phase), la
  offers.csv     urn, year, entry (R primary, 7 secondary), offered, pref (offers to any preference), off1, off2, off3, named (times named as
                 any preference), named1, named2, named3, other_apps, other_offers, at (the year group admitted: R, 7 or 9)
  forecasts.csv  level (P planning area, L local authority, E England), code, name, la, phase, group (entry/total), year, pupils
  check.json     England's published totals (national capacity file; national rows of the area applications file), for the build's tests
  names.csv      urn, name (the newest name either collection gives)
  release.json   each source's title, release and dates
Small numbers are not suppressed by the DfE; the build applies our rule (docs/places-explorer-plan.md).
"""
import csv, io, json, os, re, sys, urllib.request

UA = 'mrkdltn.com Places Explorer (open data; https://mrkdltn.com/)'
CAP_PUB = 'fa591a15-ae37-41b5-98f6-4ce06e5225f4'
APPS_PUB = '66c8e9db-8bf2-4b0b-b094-cfab25c20b05'
APPS_SLUG = 'primary-and-secondary-school-applications-and-offers'
LIST = 'https://content.explore-education-statistics.service.gov.uk/api/data-set-files?publicationId={}&latestOnly=true&pageSize=40'
CSV = 'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/{}/csv'
PAGE = 'https://explore-education-statistics.service.gov.uk/find-statistics/{}'
FILE = 'https://content.explore-education-statistics.service.gov.uk/api/releases/{}/files/{}'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'places')


def get(url, timeout=600):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=timeout)


def page_data(url):
    t = get(url, 120).read().decode('utf-8')
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S)
    return t, json.loads(m.group(1))['props']['pageProps']


def nxt(p):
    d = p['publicationSummary'].get('nextReleaseDate') or {}
    return f"{d['year']}-{int(d['month']):02d}" if d.get('year') and d.get('month') else None


def release_of(slug):
    _, p = page_data(PAGE.format(slug))
    r = p['releaseVersionSummary']
    return {'release': r['title'], 'published': r['published'][:10], 'next': nxt(p), 'version': r['id'], 'slug': r['slug']}


def open_csv(src):
    if isinstance(src, str) and not src.startswith('http'):
        return open(src, encoding='utf-8-sig', newline='')
    return io.TextIOWrapper(get(src), encoding='utf-8-sig', newline='')


def ints(v):
    """The DfE's count as a string of digits, or '' where it is 'z' or 'x' (not applicable, not available)."""
    v = (v or '').strip()
    if v in ('', 'z', 'x', 'c', 'u', 'low', 'n/a'):          # n/a: 37 schools' offers from another authority in 2014/15
        return ''
    return str(int(round(float(v))))


def write(name, head, rows):
    with open(os.path.join(OUT, name), 'w', newline='', encoding='utf-8') as g:
        w = csv.writer(g, lineterminator='\n')
        w.writerow(head)
        w.writerows(rows)
    print(f'{name}: {len(rows)} rows')


NAMES = {}


def name(urn, year, n):
    """Each school's name as the newest file of either collection gives it (names.csv), so it is not repeated on every row."""
    n = (n or '').strip()
    if n and (urn not in NAMES or year >= NAMES[urn][0]):
        NAMES[urn] = (year, n)


def capacity(src):
    rows = []
    for r in csv.DictReader(open_csv(src)):
        if r['geographic_level'] != 'School':
            continue
        ph = {'Primary': 'P', 'Secondary': 'S'}.get(r['education_phase'])
        if not ph or not r['school_urn'].isdigit():
            continue
        pa = r['primary_planning_area_code'] if ph == 'P' else r['secondary_planning_area_code']
        rows.append([r['school_urn'], r['time_period'][:4], ph, ints(r['school_places']), ints(r['pupils_on_roll_count']),
                     ints(r['pupils_over_capacity_count']), '' if pa == 'z' else pa, r['new_la_code']])
        name(r['school_urn'], r['time_period'], r['school_name'])
    if not rows:
        raise SystemExit('capacity: no rows read; has the file format changed?')
    rows.sort(key=lambda x: (int(x[0]), x[1]))
    write('capacity.csv', ['urn', 'year', 'phase', 'places', 'roll', 'over', 'pa', 'la'], rows)


def forecasts(src):
    rows = []
    for r in csv.DictReader(open_csv(src)):
        g = r['nc_year_group']
        group = 'entry' if g in ('Reception', 'Year 07') else 'total' if g in ('Primary total', 'Secondary total') else None
        if not group:
            continue
        lvl = r['geographic_level']
        if lvl == 'Planning area':
            row = ['P', r['planning_area_code'], r['planning_area_name'], r['new_la_code']]
        elif lvl == 'Local authority':
            row = ['L', r['new_la_code'], r['la_name'], r['new_la_code']]
        elif lvl == 'National':
            row = ['E', r['country_code'], 'England', '']
        else:
            continue
        rows.append(row + [r['education_phase'][0], group, r['time_period'][:4], ints(r['pupil_forecast_and_202425_actuals'])])
    if not rows:
        raise SystemExit('forecasts: no rows read; has the file format changed?')
    rows.sort()
    write('forecasts.csv', ['level', 'code', 'name', 'la', 'phase', 'group', 'year', 'pupils'], rows)


OFFER_COLS = ['total_number_places_offered', 'number_preferred_offers', 'number_1st_preference_offers', 'number_2nd_preference_offers',
              'number_3rd_preference_offers', 'times_put_as_any_preferred_school', 'times_put_as_1st_preference', 'times_put_as_2nd_preference',
              'times_put_as_3rd_preference', 'all_applications_from_another_LA', 'offers_to_applicants_from_another_LA']


NO_URN = {}          # year -> entry -> first preference offers in rows with no URN (new schools, second sites, Welsh, special, middle)


def offers(src):
    rows = []
    for r in csv.DictReader(open_csv(src)):
        if r.get('geographic_level') != 'School':
            continue
        entry = {'Primary': 'R', 'Secondary': '7'}.get(r['school_phase'])          # by phase: upper schools admit at Year 9 (at)
        if not entry:
            continue
        if not (r.get('school_urn') or '').isdigit():
            v = ints(r['number_1st_preference_offers'])
            at = NO_URN.setdefault(r['time_period'][:4], {})
            at[entry] = at.get(entry, 0) + (int(v) if v else 0)
            continue
        at = r['entry_year'].strip()
        rows.append([r['school_urn'], r['time_period'][:4], entry] + [ints(r[c]) for c in OFFER_COLS] + [at if at in ('R', '7', '9') else ''])
        name(r['school_urn'], r['time_period'], r['school_name'])
    if not rows:
        raise SystemExit('offers: no rows read; has the file format changed?')
    rows.sort(key=lambda x: (int(x[0]), x[1], x[2]))
    write('offers.csv', ['urn', 'year', 'entry', 'offered', 'pref', 'off1', 'off2', 'off3', 'named', 'named1', 'named2', 'named3',
                         'other_apps', 'other_offers', 'at'], rows)


def checks(cap_nat, apps_la):
    """England's own published figures, which the build's school sums must reproduce (check.json)."""
    out = {'capacity': {}, 'offers': {}}
    for r in csv.DictReader(open_csv(cap_nat)):
        ph = {'Primary': 'P', 'Secondary': 'S'}.get(r['education_phase'])
        if r['geographic_level'] == 'National' and ph:
            out['capacity'].setdefault(r['time_period'][:4], {})[ph] = {k: (int(r[k]) if r[k].isdigit() else None) for k in ('school_places', 'pupils_on_roll_count', 'unfilled_places_count', 'pupils_over_capacity_count')}
    for r in csv.DictReader(open_csv(apps_la)):
        if r['geographic_level'] == 'National':
            out['offers'].setdefault(r['time_period'][:4], {})[r['school_phase'][0]] = {k: (int(r[k]) if r[k].isdigit() else None) for k in ('first_preference_offers', 'applications_received', 'admission_numbers')}
    out['no_urn'] = NO_URN          # in England's totals but on no school's page
    json.dump(out, open(os.path.join(OUT, 'check.json'), 'w'), indent=0)
    print('check.json:', len(out['capacity']), 'capacity years,', len(out['offers']), 'offer years')


def names():
    write('names.csv', ['urn', 'name'], sorted(([u, v[1]] for u, v in NAMES.items()), key=lambda x: int(x[0])))


def main():
    os.makedirs(OUT, exist_ok=True)
    rel = {}
    if '--from' in sys.argv:
        d = sys.argv[sys.argv.index('--from') + 1]
        capacity(os.path.join(d, 'cap_school.csv'))
        forecasts(os.path.join(d, 'forecast_pa.csv'))
        offers(os.path.join(d, 'apps_school.csv'))
        names()
        checks(os.path.join(d, 'cap_nat.csv'), os.path.join(d, 'apps_la.csv'))
    else:
        files = json.load(get(LIST.format(CAP_PUB), 60))['results']
        pick = lambda title: next(f for f in files if f['title'].strip().lower() == title.lower())
        cap, fc = pick('Capacity - school'), next(f for f in files if f['title'].lower().startswith('local authority pupil forecasts'))
        nat = pick('Capacity - national')
        apps_la = next(f for f in json.load(get(LIST.format(APPS_PUB), 60))['results'] if 'Local authority' in f['meta']['geographicLevels'])
        capacity(CSV.format(cap['id']))
        forecasts(CSV.format(fc['id']))
        rel['capacity'] = dict(release_of('school-capacity'), title='School capacity', files=[cap['title'], fc['title']])
        a = release_of(APPS_SLUG)
        t, _ = page_data(PAGE.format(APPS_SLUG) + '/' + a['slug'] + '/explore')
        sup = re.findall(r'"fileId":"([0-9a-f-]{36})","extension":"csv","filename":"([^"]+)","title":"([^"]+)"', t)
        sch = next((s for s in sup if 'school level' in s[2].lower()), None)
        if not sch:
            raise SystemExit('offers: the school-level supporting file was not found on the release page')
        offers(FILE.format(a['version'], sch[0]))
        names()
        checks(CSV.format(nat['id']), CSV.format(apps_la['id']))
        rel['offers'] = dict(a, title='Primary and secondary school applications and offers', files=[sch[2]], file=sch[1])
        for v in rel.values():
            v.pop('version', None)
        json.dump(rel, open(os.path.join(OUT, 'release.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()

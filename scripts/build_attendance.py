#!/usr/bin/env python3
"""Build the Attendance Explorer's data from data/raw/attendance (see scripts/fetch_attendance.py).

Outputs (site/attendance/data/):
  pulse.json        release details, areas, the hex layout, England day by day, England week by week, and every area's year so far and latest week
  area/<code>.json  one area day by day and week by week (regions and local authorities), fetched when that area is chosen

Rates are percentages of possible sessions, held as hundredths of a point (integers; null where withheld).
A day is withheld where the area had under 80% of its usual possible sessions, and a week where it had
under 70% (holidays fall on different dates in different places, and the pupils still in school on those
days are not typical of the whole) or fewer than
MIN_SESSIONS possible sessions (about 50 pupils), so no rate rests on a handful of children.
Phases: A all, P primary, S secondary, X special. "All" is the sum of the three.

Run from the repository root: python3 scripts/build_attendance.py
"""
import csv, datetime, glob, json, os, statistics, sys

RAW = 'data/raw/attendance'
OUT = 'site/attendance/data'
COLS = ['poss', 'abs', 'auth', 'unauth', 'ill', 'hol_u', 'late', 'none']
RATES = ['abs', 'auth', 'unauth', 'ill', 'hol_u', 'late', 'none']
PH = ['A', 'P', 'S', 'X']
MIN_SESSIONS = 100
USUAL_DAY = 0.8
USUAL_WEEK = 0.7
NEARBY = 21          # days each side: a day is set against the three weeks before and after it, as well as against the year
# Days when many schools closed for a reason the DfE itself published figures through. They are shown on half the usual
# sessions, and every page that draws them says so. DfE, Pupil attendance in schools, week 26 of 2026.
CLOSED = {'days': ['2026-06-24', '2026-06-25', '2026-06-26'], 'share': 0.5, 'name': 'the heatwave of June 2026',
          'url': 'https://explore-education-statistics.service.gov.uk/find-statistics/pupil-attendance-in-schools/2026-week-26'}


def hund(x):
    """A rate in hundredths of a point, kept to two further decimal places (so 13.2476% is 1324.76). Pages show one decimal
    place by rounding once from this, and take differences from it before rounding, so both land on the true tenth."""
    r = round(x, 2)
    # a figure a hair under a half-tenth (644.997) must not round up onto it (645.00), or the page would show the next tenth
    return round(r - 0.01, 2) if r > x and round(r * 100) % 1000 == 500 else r


def rate(n, d):
    return None if not d else hund(10000 * n / d)


def rate2(n, d):
    """For the few in-year figures shown to two decimal places as stored: plain rounding."""
    return None if not d else round(10000 * n / d)


def monday(d):
    x = datetime.date.fromisoformat(d)
    return (x - datetime.timedelta(days=x.weekday())).isoformat()


def load(path):
    """{code: {phase: {date: [counts]}}}. Phase A (all schools) is the DfE's own row; where a file has none for a
    day it is the three phases summed."""
    t, own = {}, {}
    for r in csv.DictReader(open(path, encoding='utf-8')):
        v = [int(r[c] or 0) for c in COLS]
        if r['phase'] == 'A':
            own[(r['code'], r['date'])] = v
            continue
        a = t.setdefault(r['code'], {})
        a.setdefault(r['phase'], {})[r['date']] = v
        s = a.setdefault('A', {}).setdefault(r['date'], [0] * len(COLS))
        for i, x in enumerate(v):
            s[i] += x
    for (code, date), v in own.items():
        t.setdefault(code, {}).setdefault('A', {})[date] = v
    return t


def usual(series):
    """The possible sessions on a usual day (or week) for this series: the median of its upper half."""
    p = sorted(v[0] for v in series.values())
    return statistics.median(p[len(p) // 2:]) if p else 0


def usual_near(series, d, year):
    """The usual number for one day (or week): the year's own, or the weeks around it where that is lower. By June Years 11
    and 13 have left, so an ordinary day in a secondary school has about four-fifths of the year's usual sessions."""
    o = datetime.date.fromisoformat(d).toordinal()
    return min(year, usual({q: v for q, v in series.items() if abs(datetime.date.fromisoformat(q).toordinal() - o) <= NEARBY}))


def full_days(series):
    """The days with four-fifths of the year's own usual sessions: the set the averages by weekday and month on the home page
    and in Educated Guess are worked out from, so that Year 11 and 13 leaving, and the heatwave, do not change them."""
    base = usual(series)
    return {d for d, v in series.items() if keep(v, base, MIN_SESSIONS, USUAL_DAY)}


def keep(v, base, floor, share):
    return v is not None and v[0] >= floor and v[0] >= share * base


def daily(series, dates):
    base = usual(series)
    out = {k: [] for k in RATES}
    for d in dates:
        v = series.get(d)
        ok = v is not None and keep(v, usual_near(series, d, base), MIN_SESSIONS, CLOSED['share'] if d in CLOSED['days'] else USUAL_DAY)
        for i, k in enumerate(RATES):
            out[k].append(rate(v[i + 1], v[0]) if ok else None)
    return out


def weekly(series, weeks):
    w = {}
    for d, v in series.items():
        s = w.setdefault(monday(d), [0] * len(COLS))
        for i, x in enumerate(v):
            s[i] += x
    base = usual(w)
    out = {'abs': []}          # the pages draw overall absence only
    for m in weeks:
        v = w.get(m)
        ok = v is not None and keep(v, usual_near(w, m, base), MIN_SESSIONS * 5, CLOSED['share'] if m in {monday(d) for d in CLOSED['days']} else USUAL_WEEK)
        out['abs'].append(rate(v[1], v[0]) if ok else None)
    return out


def latest_week(w):
    """[index of the week, overall absence] for the last week with a figure, or None."""
    return next(([i, v] for i, v in reversed(list(enumerate(w['abs']))) if v is not None), None)


def rates_of(s):
    """Rates from one row of counts [possible, absent, ...]; None where there are too few sessions to show."""
    if s[0] < MIN_SESSIONS * 5:
        return None
    out = {k: rate(s[i + 1], s[0]) for i, k in enumerate(RATES)}
    out['x'] = {k: rate2(s[i + 1], s[0]) for i, k in enumerate(RATES)}      # as plain hundredths, for the figures shown to two decimal places
    return out


def to_date(series, last):
    """Year to date rates up to and including the date `last` (ISO), from the days added up."""
    s = [0] * len(COLS)
    for d, v in series.items():
        if d <= last:
            for i, x in enumerate(v):
                s[i] += x
    return rates_of(s)


def en_to_lonlat(E, N):
    """British National Grid easting and northing (metres) to WGS84 longitude and latitude, by the Ordnance Survey's
    published formulae: the Airy 1830 projection undone, then the standard seven-parameter shift (good to about 5 m)."""
    import math
    a, b, F0, lat0, lon0, N0, E0 = 6377563.396, 6356256.909, 0.9996012717, math.radians(49), math.radians(-2), -100000, 400000
    e2, n = 1 - b * b / (a * a), (a - b) / (a + b)
    lat, M = lat0, 0
    while N - N0 - M >= 0.00001:
        lat += (N - N0 - M) / (a * F0)
        M = b * F0 * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * (lat - lat0) - (3 * n + 3 * n * n + 2.625 * n ** 3) * math.sin(lat - lat0) * math.cos(lat + lat0)
                      + (1.875 * n * n + 1.875 * n ** 3) * math.sin(2 * (lat - lat0)) * math.cos(2 * (lat + lat0)) - 35 / 24 * n ** 3 * math.sin(3 * (lat - lat0)) * math.cos(3 * (lat + lat0)))
    sl, cl, tl = math.sin(lat), math.cos(lat), math.tan(lat)
    nu = a * F0 / math.sqrt(1 - e2 * sl * sl); rho = a * F0 * (1 - e2) / (1 - e2 * sl * sl) ** 1.5; eta2 = nu / rho - 1
    dE = E - E0
    lat = (lat - tl / (2 * rho * nu) * dE ** 2 + tl / (24 * rho * nu ** 3) * (5 + 3 * tl * tl + eta2 - 9 * tl * tl * eta2) * dE ** 4
           - tl / (720 * rho * nu ** 5) * (61 + 90 * tl * tl + 45 * tl ** 4) * dE ** 6)
    lon = (lon0 + dE / (cl * nu) - dE ** 3 / (6 * cl * nu ** 3) * (nu / rho + 2 * tl * tl) + dE ** 5 / (120 * cl * nu ** 5) * (5 + 28 * tl * tl + 24 * tl ** 4)
           - dE ** 7 / (5040 * cl * nu ** 7) * (61 + 662 * tl * tl + 1320 * tl ** 4 + 720 * tl ** 6))
    # OSGB36 to WGS84
    nu = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
    x, y, z = nu * math.cos(lat) * math.cos(lon), nu * math.cos(lat) * math.sin(lon), nu * (1 - e2) * math.sin(lat)
    tx, ty, tz, sc = 446.448, -125.157, 542.060, -20.4894e-6
    rx, ry, rz = (math.radians(v / 3600) for v in (0.1502, 0.2470, 0.8421))
    x2, y2, z2 = tx + (1 + sc) * x - rz * y + ry * z, ty + rz * x + (1 + sc) * y - rx * z, tz - ry * x + rx * y + (1 + sc) * z
    a2, b2 = 6378137.0, 6356752.3141; e22 = 1 - b2 * b2 / (a2 * a2)
    pp = math.hypot(x2, y2); lat = math.atan2(z2, pp * (1 - e22))
    for _ in range(10):
        nu = a2 / math.sqrt(1 - e22 * math.sin(lat) ** 2); lat = math.atan2(z2 + e22 * nu * math.sin(lat), pp)
    return round(math.degrees(math.atan2(y2, x2)), 4), round(math.degrees(lat), 4)


def landing():
    """The tool's front door is the school page, as the Ofsted Explorer's is (Mark, 29 November 2026): /attendance/ is
    a copy of school/index.html with its own address in the tags. Old Areas links (/attendance/#area=...) are sent on."""
    src = open('site/attendance/school/index.html', encoding='utf-8').read()
    out = src.replace('https://mrkdltn.com/attendance/school/', 'https://mrkdltn.com/attendance/')
    hop = '<script>if(/(^|[#&])area=/.test(location.hash))location.replace("/attendance/areas/"+location.search+location.hash)</script>\n</head>'
    assert out != src and out.count('</head>') == 1
    open('site/attendance/index.html', 'w', encoding='utf-8').write(out.replace('</head>', hop))


def main():
    landing()
    files = sorted(glob.glob(os.path.join(RAW, 'pulse_2*.csv')))
    if not files:
        print('attendance: no raw data, nothing built'); return
    years = [int(os.path.basename(f)[6:10]) for f in files]
    data = {y: load(f) for y, f in zip(years, files)}
    areas = list(csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8')))
    order = {'national': 0, 'region': 1, 'la': 2}
    areas.sort(key=lambda a: (order[a['level']], a['name']))
    eng = next(a['code'] for a in areas if a['level'] == 'national')
    cur = years[-1]
    days = {y: sorted(data[y][eng]['A']) for y in years}
    weeks = {y: sorted({monday(d) for d in days[y]}) for y in years}
    last = days[cur][-1]
    # the same point in each earlier year: the same number of days after 1 September
    def same_point(y):
        x = datetime.date.fromisoformat(last)
        return x.replace(year=x.year - (cur - y)).isoformat()

    os.makedirs(os.path.join(OUT, 'area'), exist_ok=True)
    release = json.load(open(os.path.join(RAW, 'pulse_release.json')))
    pulse = {'release': release, 'built': datetime.date.today().isoformat(), 'years': years, 'rates': RATES,
             'areas': [{'c': a['code'], 'n': a['name'], 'l': a['level'], 'r': a['region']} for a in areas],
             'hex': json.load(open(os.path.join(RAW, 'la_hex.json'))),
             'days': {str(y): days[y] for y in years}, 'weeks': {str(y): weeks[y] for y in years},
             'england': {}, 'weekly': {}, 'latest': {}, 'ytd': {}, 'closed': {k: CLOSED[k] for k in ('days', 'name', 'url')}}
    for y in years:
        pulse['england'][str(y)] = {p: daily(data[y][eng].get(p, {}), days[y]) for p in PH}
    n = 0
    for a in areas:
        c = a['code']
        # An area's weeks go in its own file, beside its days: pulse.json is fetched whole by every page that says how the
        # year is going, and with all 163 areas' weeks in it a slow phone waited about four seconds for it.
        wk = {str(y): {p: weekly(data[y].get(c, {}).get(p, {}), weeks[y]) for p in PH} for y in years}
        pulse['latest'][c] = {p: latest_week(wk[str(cur)][p]) for p in PH}
        if c == eng:
            pulse['weekly'][c] = wk
        pulse['ytd'][c] = {str(y): {p: to_date(data[y].get(c, {}).get(p, {}), same_point(y)) for p in PH} for y in years}
        if c != eng:
            one = {'code': c, 'name': a['name'], 'weekly': wk,
                   'daily': {str(y): {p: daily(data[y].get(c, {}).get(p, {}), days[y]) for p in PH} for y in years}}
            json.dump(one, open(os.path.join(OUT, 'area', c + '.json'), 'w'), separators=(',', ':'))
            n += 1
    # The year so far is the DfE's own year-to-date total where the fetcher has one: for this year, and for last year at
    # the same point from the version of the data set the DfE published then. Adding up the days gives a different
    # answer in a few areas, mostly for special schools, because the DfE withholds some days; it is the fallback only.
    ypath, used = os.path.join(RAW, 'pulse_ytd.csv'), 0
    if os.path.exists(ypath):
        for r in csv.DictReader(open(ypath, encoding='utf-8')):
            if r['year'] in pulse['ytd'].get(r['code'], {}) and r['phase'] in PH:
                own = rates_of([int(r[c] or 0) for c in COLS])
                if own:
                    pulse['ytd'][r['code']][r['year']][r['phase']] = own
                    used += 1
    path = os.path.join(OUT, 'pulse.json')
    json.dump(pulse, open(path, 'w'), separators=(',', ':'))
    print(f"attendance: the DfE's own year-to-date totals used for {used} area and phase figures")
    e = pulse['ytd'][eng][str(cur)]['A']
    print(f'attendance: {path} {os.path.getsize(path) // 1024} KB, {n} area files; England {cur}/{cur % 100 + 1} to {last}: '
          f"overall absence {e['abs'] / 100:.2f}%")
    share_card(pulse, eng, cur, last)
    # models of percentages stay within 0-100%
    for c in pulse['ytd']:
        for y in pulse['ytd'][c]:
            for p, v in pulse['ytd'][c][y].items():
                assert v is None or all(0 <= x <= 10000 for k, x in v.items() if k != 'x'), (c, y, p)


def share_card(pulse, eng, cur, last):
    """The image shown when an Attendance Explorer link is shared: 1200 x 630 PNG, drawn from the newest figures."""
    try:
        from PIL import Image, ImageDraw
        import build_pages
        disp, sans = build_pages.load_fonts()
    except Exception as e:                      # no Pillow: the pages still work, links just share without an image
        print('attendance: share card not drawn:', e); return
    W, H, M = 1200, 630, 64
    GROUND, INK, MUTED, BRASS, VERD, RUST = '#0B1A2E', '#F5F1E8', '#A8B5C8', '#C9A24B', '#6FA299', '#C98672'
    im = Image.new('RGB', (W, H), GROUND); d = ImageDraw.Draw(im)
    d.text((M, 56), 'ATTENDANCE EXPLORER', font=sans(22, 600), fill=BRASS)
    d.text((M, 96), 'School attendance,', font=disp(68), fill=INK); d.text((M, 172), 'day by day', font=disp(68), fill=INK)
    y = pulse['ytd'][eng][str(cur)]['A']; prev = pulse['ytd'][eng].get(str(cur - 1), {}).get('A')
    day = datetime.date.fromisoformat(last)
    d.text((M, 286), f"{y['abs'] / 100:.1f}%", font=sans(96, 600), fill=INK)
    d.text((M + 300, 306), 'of sessions missed in England', font=sans(28), fill=INK)
    d.text((M + 300, 346), f"since September, to {day.day} {day.strftime('%B %Y')}" + (f"; {prev['abs'] / 100:.1f}% a year earlier" if prev else ''), font=sans(28), fill=MUTED)
    # the year so far: one square a day, green below the average for the year and rust above
    days, vals = pulse['days'][str(cur)], pulse['england'][str(cur)]['A']['abs']
    base = datetime.date(cur, 9, 1); base -= datetime.timedelta(days=base.weekday())
    cw, x0, y0 = 22, M, 430
    for iso, v in zip(days, vals):
        if v is None:
            continue
        dt = datetime.date.fromisoformat(iso); wk, dow = (dt - base).days // 7, dt.weekday()
        d.rectangle([x0 + wk * cw, y0 + dow * cw, x0 + wk * cw + cw - 4, y0 + dow * cw + cw - 4], fill=VERD if v < y['abs'] else RUST)
    d.line([(M, H - 54), (W - M, H - 54)], fill=BRASS, width=2)
    d.text((M, H - 42), 'Every school, local authority, county, constituency and ward. Source: DfE.', font=sans(20), fill=MUTED)
    d.text((W - M, H - 42), 'mrkdltn.com/attendance', font=sans(20, 600), fill=INK, anchor='ra')
    im.save(os.path.join(OUT, 'card.png'), optimize=True)


# ---------------------------------------------------------------- schools (termly and full-year census statistics)
SHARDS = 512          # about 45 schools a file; must match SHARDS in functions/attendance/school/[urn].js
MIN_ENROL = 10          # no rate is shown for a school with fewer than 10 enrolments
SCOLS = ['enrol', 'abs', 'unauth', 'pa', 'ill', 'hol_u']
OFSTED = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']


def schools():
    apath = os.path.join(RAW, 'school_absence.csv')
    if not os.path.exists(apath):
        print('attendance: no school data, school view not built'); return
    I = lambda v: int(v) if v != '' else None
    F = lambda v: hund(float(v)) if v != '' else None          # illness and unauthorised holiday: the DfE's rates, kept to four decimal places
    rows = {}
    for r in csv.DictReader(open(apath, encoding='utf-8')):
        en, po, mi, mu, pn = I(r['enrol']), I(r['poss']), I(r['missed']), I(r['missed_unauth']), I(r['pa_n'])
        pct = lambda n, d: None if n is None or not d else hund(10000 * n / d)
        # [enrolments, sessions possible, overall, unauthorised, persistent, illness, unauthorised holiday, severe count,
        #  then the counts behind the first three, kept for pooling and never published]
        rows.setdefault(r['urn'], {})[r['period']] = [en, po, pct(mi, po), pct(mu, po), pct(pn, en), F(r['ill']), F(r['hol_u']), I(r.get('sev', '')), mi, mu, pn]
    meta = {r['urn']: r for r in csv.DictReader(open(os.path.join(RAW, 'schools.csv'), encoding='utf-8'))}
    periods = sorted({p for h in rows.values() for p in h})
    fy = [p for p in periods if not p.endswith('AS')]
    terms = [p for p in periods if p.endswith('AS')]
    latest, fy_last = terms[-1], fy[-1]
    release = json.load(open(os.path.join(RAW, 'schools_release.json')))
    if os.path.exists(os.path.join(RAW, 'pulse_release.json')):      # so every page can say how fresh each kind of figure is
        pr = json.load(open(os.path.join(RAW, 'pulse_release.json')))
        release['in_year'] = {'published': pr['published'], 'to': pr['to']}

    # Ofsted's attendance and behaviour grade, newest report card per school (stated as a fact, with its date)
    grade = {}
    for name in ('ofsted_rc.csv', 'reports_daily.csv'):
        path = os.path.join('data/raw', name)
        if os.path.exists(path):
            for r in csv.DictReader(open(path, encoding='utf-8')):
                if r.get('g_ab') in OFSTED and (r['urn'] not in grade or (r.get('insp_date') or '') > grade[r['urn']][1]):
                    grade[r['urn']] = (OFSTED.index(r['g_ab']), r.get('insp_date') or '')

    # benchmarks: pooled rates for England and each local authority, by phase and period
    def pool(urns_periods):
        e = po = ab = un = pa = 0
        for v in urns_periods:
            if v[0] is None or v[1] is None or v[2] is None:
                continue
            # the DfE's own counts, summed: sessions missed over sessions possible, absentees over enrolments
            e += v[0]; po += v[1]; ab += v[8] or 0; un += v[9] or 0; pa += v[10] or 0
        return None if not po or e < MIN_ENROL else [hund(10000 * ab / po), hund(10000 * un / po), hund(10000 * pa / e)]

    def sev(urns_periods):
        """Severe absence (half or more of sessions missed) pooled across schools, for areas, trusts and phases only.
        Never given for a single school, nor where fewer than 10 pupils are severely absent."""
        vs = [v for v in urns_periods if v[0] is not None and len(v) > 7 and v[7] is not None]
        n, e = sum(v[7] for v in vs), sum(v[0] for v in vs)
        return hund(10000 * n / e) if n >= MIN_ENROL and e and len(vs) >= MIN_SCHOOLS else None
    pool.sev = sev
    groups = {}
    for u, h in rows.items():
        m = meta[u]
        for p, v in h.items():
            groups.setdefault(('E', m['phase'], p), []).append(v)
            groups.setdefault((m['la'], m['phase'], p), []).append(v)
            groups.setdefault(('E', 'A', p), []).append(v)
    bench = {}
    for (a, ph, p), vs in groups.items():
        r = pool(vs)
        bench.setdefault(a, {}).setdefault(ph, {})[p] = r and r + [len(vs), sev(vs)]      # overall, unauthorised, persistent, schools, severe
    eng = bench['E']['A'][latest]
    print(f"attendance schools: England {latest}: overall {eng[0] / 100:.2f}%, persistent absence {eng[2] / 100:.2f}%, severe absence {eng[4] / 100:.2f}%")

    def shown(v):
        """A school's figures for one period, or None where withheld."""
        return None if v is None or v[0] is None or v[0] < MIN_ENROL or v[2] is None else [v[0]] + v[2:7]      # never the severe count

    def raw_history(u):
        """Every period under this URN, with full years extended back through single predecessors. ({period: raw}, join)."""
        out, join, seen, cur = dict(rows[u]), None, {u}, u
        while True:
            pr = meta.get(cur, {}).get('pred')
            if not pr or pr in seen or pr not in rows:
                break
            seen.add(pr)
            first = min([p for p in out if not p.endswith('AS')] or ['9999'])
            add = {p: v for p, v in rows[pr].items() if not p.endswith('AS') and p < first}
            if add:
                join = join or first
                out.update(add)
            # the two-term figures too: without this a school that changed URN had no "year earlier", and every area and trust
            # holding it compared this year with fewer schools than last (found by the figures check, 24 November 2026)
            first_as = min([p for p in out if p.endswith('AS')] or ['9999AS'])
            out.update({p: v for p, v in rows[pr].items() if p.endswith('AS') and p < first_as})
            cur = pr
        return out, join

    def history(u):
        raw, join = raw_history(u)
        return {p: shown(v) for p, v in raw.items()}, join

    # context and similar schools (scripts/model_attendance.py), where present. No expected rate is published.
    ctx, mod, model = {}, {}, None
    if os.path.exists(os.path.join(RAW, 'school_model.csv')):
        F = lambda v: float(v) if v != '' else None
        ctx = {r['urn']: [F(r['fsm_pct']), F(r['eal_pct']), F(r['sen_pct']), F(r['ehcp_pct']), int(r['pupils']), int(r['rural'])]
               for r in csv.DictReader(open(os.path.join(RAW, 'school_context.csv'), encoding='utf-8'))}
        mod = {r['urn']: r for r in csv.DictReader(open(os.path.join(RAW, 'school_model.csv'), encoding='utf-8'))}
        model = json.load(open(os.path.join(RAW, 'model.json')))
        model['release'] = json.load(open(os.path.join(RAW, 'context_release.json')))
        if model['period'] != latest:
            print(f"attendance: similar schools were matched on {model['period']} but the newest period is {latest}; re-run scripts/model_attendance.py")
    # Secondary schools take the Ofsted Explorer's 50 similar schools where it has them, so the two tools compare a
    # school with the same schools (Mark, 28 November 2026). Other schools keep the attendance match of 20.
    ofs, a8 = {}, {}
    if mod and os.path.exists(os.path.join(RAW, '..', 'ks4_model_v3.csv')):
        ks4 = list(csv.DictReader(open(os.path.join(RAW, '..', 'ks4_model_v3.csv'), encoding='utf-8')))
        ofs = {r['urn']: r['nn'].split() for r in ks4 if r.get('nn')}
        a8 = {r['urn']: float(r['a8']) for r in ks4 if r.get('a8') not in ('', None)}      # Attainment 8, as the Ofsted Explorer shows it
    # Primary schools take the Ofsted Explorer's 50 too since it added them (data/raw/ks2, 13 December 2026), with the
    # share meeting the expected standard in reading, writing and maths as their result (Mark, 20 December 2026).
    k2nn, rwm = {}, {}
    if mod and os.path.exists(os.path.join(RAW, '..', 'ks2', 'ks2_model.csv')):
        k2nn = {r['urn']: r['nn'].split() for r in csv.DictReader(open(os.path.join(RAW, '..', 'ks2', 'ks2_model.csv'), encoding='utf-8')) if r.get('nn')}
        def num(v):
            try:
                return float(v)
            except (TypeError, ValueError):
                return None                                 # suppressed or missing in the DfE file
        rwm = {r['urn']: num(r.get('rwm')) for r in csv.DictReader(open(os.path.join(RAW, '..', 'ks2', 'ks2_schools.csv'), encoding='utf-8'))}
        rwm = {u: v for u, v in rwm.items() if v is not None}
    # which schools have a page on the Ofsted Explorer (build_pages.py has already run, see build_data.py)
    oepages = set()
    for f in glob.glob('site/explorer/data/pages/*.json'):
        oepages |= set(json.load(open(f)))

    current = sorted((u for u in rows if latest in rows[u] or fy_last in rows[u]), key=int)
    current = [u for u in current if latest in rows[u]]            # the newest release defines who is listed
    out = os.path.join(OUT, 'sch')
    os.makedirs(out, exist_ok=True)
    shards = [dict() for _ in range(SHARDS)]
    las = sorted({meta[u]['la'] for u in current})
    index = {k: [] for k in ('urn', 'name', 'town', 'pc', 'la', 'ph')}
    dist = {ph: {k: [] for k in ('urn', 'la', 'enrol', 'abs', 'pa', 'chg', 'fsm', 'eal', 'sen', 'ehcp', 'abs1', 'a8', 'rwm', 'e', 'n', 'lng', 'lat')} for ph in 'PSX'}
    geo = {}
    if os.path.exists(os.path.join(RAW, 'school_geo.csv')):      # scripts/fetch_attendance_geo.py: British National Grid, units of 100 m
        geo = {r['urn']: (int(r['e']), int(r['n'])) for r in csv.DictReader(open(os.path.join(RAW, 'school_geo.csv'), encoding='utf-8'))}
    prev_as = terms[-2] if len(terms) > 1 else None

    def kinds(vs):
        """Illness and unauthorised holiday across several schools taken together: each school's rate weighted by its
        sessions possible. Three schools or more."""
        vs = [v for v in vs if v and v[1] and v[5] is not None and v[6] is not None]
        po = sum(v[1] for v in vs)
        return [hund(sum(v[5] * v[1] for v in vs) / po), hund(sum(v[6] * v[1] for v in vs) / po)] if len(vs) >= MIN_SCHOOLS and po else None
    kin = {}
    for (a, ph, p), vs in groups.items():
        if p == latest and ph != 'A':
            k = kinds(vs)
            if k:
                kin.setdefault(a, {})[ph] = k
    memo = {}

    def raw_of(x):
        if x not in memo:
            memo[x] = raw_history(x)[0] if x in rows else {}
        return memo[x]
    rank_years = [p for p in fy if p >= '2018']
    base = '2018'
    trust_n = {}
    for u in current:
        trust_n[meta[u].get('trust_id', '')] = trust_n.get(meta[u].get('trust_id', ''), 0) + 1
    for u in current:
        m = meta[u]
        h, join = history(u)
        rec = {'n': m['name'], 'ph': m['phase'], 'la': m['la'], 'town': m['town'], 'pc': m['postcode'], 'trust': m['trust'], 'tid': m.get('trust_id', ''),
               'ward': m['ward'], 'pcon': m['pcon'], 'pc_code': m['pcon_code'], 'h': {p: v for p, v in h.items() if v}}
        if m.get('trust_id'):
            rec['tname'] = tidy(m['trust']); rec['multi'] = trust_n[m['trust_id']] >= 2
            if m.get('trust_joined'):
                rec['tj'] = m['trust_joined'][:7]
            if m.get('trust_before'):
                rec['tprev'] = tidy(m['trust_before'])
        if join:
            rec['join'] = join
        if u in grade:
            rec['g'] = list(grade[u])
        if u in ctx:
            rec['ctx'] = ctx[u]
        if u in mod and h.get(latest):
            lists = ofs if m['phase'] == 'S' else k2nn if m['phase'] == 'P' else {}
            linked = u in lists
            nn = [x for x in (lists[u] if linked else mod[u]['nn'].split()) if latest in rows.get(x, {})]
            if linked:          # a primary's 50 can include middle or all-through schools, whose absence takes in older pupils:
                same = [x for x in nn if meta.get(x, {}).get('phase') == m['phase']]     # kept to the school's own phase, so
                if len(same) < len(nn):                                                  # every tab uses one group (ninth pass)
                    rec['ofsx'] = len(nn) - len(same)
                nn = same
            if linked:
                rec['ofs'] = 1
            rec['nn'] = [int(x) for x in nn]
            rec['sim'] = pool([rows[x][latest] for x in nn])
            k = kinds([rows[x][latest] for x in nn])
            if k:
                rec['simk'] = k
            # where the school stood among today's similar schools in each full year: 1 is the lowest overall absence
            rk, mine = {}, raw_of(u)
            for p in rank_years:
                v = mine.get(p)
                if not shown(v):
                    continue
                # placed on the unrounded rate (sessions missed over sessions possible), so a near-tie is not lost to rounding
                exact = lambda w: w[8] / w[1] if w[8] is not None and w[1] else w[2] / 10000
                others = [exact(w) for w in (raw_of(x).get(p) for x in nn) if shown(w)]
                if len(others) >= 10:
                    rk[p] = [1 + sum(1 for o in others if o < exact(v)), len(others) + 1]
            if len(rk) >= 2:
                rec['rk'] = rk
            ss = pool.sev([rows[x][latest] for x in nn])      # the group's severe absence, never the school's own
            if ss is not None:
                rec['simsev'] = ss
        if u in oepages:
            rec['oe'] = 1                                      # the school has a page on the Ofsted Explorer
        shards[int(u) % SHARDS][u] = rec
        for k, v in (('urn', int(u)), ('name', m['name']), ('town', m['town']), ('pc', m['postcode']), ('la', las.index(m['la'])), ('ph', m['phase'])):
            index[k].append(v)
        now = h.get(latest)
        if now and m['phase'] in dist:
            d = dist[m['phase']]
            a, b = h.get(fy_last), h.get(base)
            d['urn'].append(int(u)); d['la'].append(las.index(m['la'])); d['enrol'].append(now[0]); d['abs'].append(now[1]); d['pa'].append(now[3])
            d['chg'].append(a[1] - b[1] if a and b else None)
            y1 = h.get(prev_as)
            d['abs1'].append(y1[1] if y1 else None); d['a8'].append(a8.get(u)); d['rwm'].append(rwm.get(u))
            g = geo.get(u); ll = en_to_lonlat(g[0] * 100, g[1] * 100) if g else (None, None)
            d['e'].append(g[0] if g else None); d['n'].append(g[1] if g else None); d['lng'].append(ll[0]); d['lat'].append(ll[1])
            c = ctx.get(u, [None] * 6)
            for i, k in enumerate(('fsm', 'eal', 'sen', 'ehcp')):
                d[k].append(c[i])
    for i, sh in enumerate(shards):
        json.dump(sh, open(os.path.join(out, f'{i}.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    # Ofsted Explorer schools with no attendance page, so its Attendance button is not offered for them
    if oepages:
        cur = set(current)
        gone = sorted(int(u) for u in oepages if u not in cur)
        json.dump(gone, open('site/explorer/data/noatt.json', 'w'), separators=(',', ':'))
        print(f'attendance: {len(gone)} of the Ofsted Explorer\'s {len(oepages)} schools have no attendance page')
    json.dump({'n': len(current), 'las': las, 'data': index}, open(os.path.join(OUT, 'schools.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    # A postcode typed into a search (front.js, search.js) finds the areas around it: for each postcode sector, the local
    # authorities, constituencies and wards of the schools in it, most schools first (26 December 2026). Built from schools'
    # own postcodes, so it says where the schools near a postcode are, never where the postcode itself lies. Fetched only
    # when a search looks like a postcode. Areas with no page of their own are dropped by the page, which has the list.
    from collections import Counter
    sec = {}
    for u in current:
        m = meta[u]; parts = (m.get('postcode') or '').upper().split()
        if len(parts) != 2 or not parts[1]:
            continue
        e = sec.setdefault(parts[0] + ' ' + parts[1][0], {'a': Counter(), 'c': Counter(), 'w': Counter()})
        if m.get('la'): e['a'][m['la']] += 1
        if m['pcon_code'].startswith('E14'): e['c'][m['pcon_code']] += 1
        if m['ward_code'].startswith('E05'): e['w'][m['ward_code']] += 1
    pcsec = {k: [[c for c, _ in v[x].most_common(3)] for x in ('a', 'c', 'w')] for k, v in sorted(sec.items())}
    json.dump(pcsec, open(os.path.join(OUT, 'pcsec.json'), 'w'), separators=(',', ':'))
    for ph, d in dist.items():
        json.dump(d, open(os.path.join(OUT, f'dist_{ph}.json'), 'w'), separators=(',', ':'))
    names = {a['code']: a['name'] for a in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8'))}
    json.dump({'release': release, 'periods': periods, 'fy': fy, 'latest': latest, 'fy_last': fy_last, 'base': base, 'shards': SHARDS,
               'min_enrol': MIN_ENROL, 'cols': SCOLS, 'la_names': {c: names.get(c, c) for c in las}, 'bench': bench, 'kinds': kin},
              open(os.path.join(OUT, 'bench.json'), 'w'), separators=(',', ':'))
    # what a page needs of that file to start: England's figures and the dates. A local authority's own are in bench/<la>.json,
    # fetched for the school on screen; bench.json itself is only read by the home page's build (scripts/home)
    json.dump({'release': release, 'periods': periods, 'fy': fy, 'latest': latest, 'fy_last': fy_last, 'base': base, 'shards': SHARDS,
               'la_names': {c: names.get(c, c) for c in las}, 'min_enrol': MIN_ENROL, 'bench': {'E': bench['E']}, 'kinds': {'E': kin['E']}},
              open(os.path.join(OUT, 'core.json'), 'w'), separators=(',', ':'))
    os.makedirs(os.path.join(OUT, 'bench'), exist_ok=True)
    for c in las:
        json.dump({'bench': bench.get(c, {}), 'kinds': kin.get(c)}, open(os.path.join(OUT, 'bench', c + '.json'), 'w'), separators=(',', ':'))
    json.dump(dist['S']['urn'], open(os.path.join(OUT, 'open.json'), 'w'), separators=(',', ':'))          # the schools the front door can open on
    withheld = sum(1 for u in current if not shown(rows[u][latest]))
    print(f'attendance schools: {len(current)} schools in {SHARDS} shards; {withheld} withheld (under {MIN_ENROL} enrolments); '
          f"{sum(1 for sh in shards for r in sh.values() if 'join' in r)} with a predecessor's history joined; "
          f"{sum(1 for u in current if u in grade)} with an Ofsted attendance and behaviour grade")
    for d in dist.values():
        assert all(0 <= x <= 10000 for x in d['abs'] + d['pa'])
    groups_build(current, meta, rows, raw_history, shown, pool, periods, latest, bench, names)
    la_maps(current, meta, geo, rows, latest)
    if os.path.exists(os.path.join(RAW, 'pcon_geo.json')):      # scripts/fetch_attendance_pcon.py: constituency outlines, served as fetched
        import shutil
        shutil.copyfile(os.path.join(RAW, 'pcon_geo.json'), os.path.join(OUT, 'pcon_geo.json'))
    patterns_build(current, meta, rows, raw_history, pool, fy, ctx, model, bench, names, grade, latest)
    prm_build()


# ---------------------------------------------------------------- trusts and constituencies
G_SHARDS = 16
MIN_SCHOOLS = 3         # a pooled rate for a phase needs at least three schools
MIN_TRUST = 5           # and a trust needs at least five schools in all


PRM_COLS = ['enrol', 'issued', 'hols', 'late', 'other', 'repeat', 'paid', 'paid21', 'withdrawn', 'pros', 'unresolved', 'pros_limit', 'cm', 'cm_pros',
            'cm_improved', 'orders', 'contracts', 'contracts_acc', 'eso']


def prm_build():
    """Parental responsibility measures (penalty notices and the other legal measures) for England, regions, local
    authorities and ceremonial counties, with each area's unauthorised holiday absence beside them. Writes prm.json.
    The DfE publishes these counts unsuppressed. Here a count of 1 to 9 is written as -1 ("fewer than 10") and a figure
    the DfE marks unavailable or not collected is null. Counties are summed from their authorities before that rule."""
    path = os.path.join(RAW, 'prm.csv')
    if not os.path.exists(path):
        return
    slug = lambda t: ''.join(ch if ch.isalnum() else '-' for ch in t.lower()).strip('-')          # as groups_build names counties
    raw = {}
    for r in csv.DictReader(open(path, encoding='utf-8')):
        raw.setdefault(r['code'], {})[int(r['year'])] = [None if r[c] in ('z', 'x', '') else int(r[c]) for c in PRM_COLS]
    county = {}
    for r in csv.DictReader(open(os.path.join(RAW, 'counties.csv'), encoding='utf-8')):
        county.setdefault('y:' + slug(r['county']), []).append(r['la'])
    for cid, las in county.items():
        for y in sorted({y for la in las for y in raw.get(la, {})}):
            parts = [raw.get(la, {}).get(y) for la in las]
            if all(parts):          # every authority of the county reported that year
                raw.setdefault(cid, {})[y] = [None if any(p[i] is None for p in parts) else sum(p[i] for p in parts) for i in range(len(PRM_COLS))]
    # unauthorised holiday absence, pooled from the schools that were in each authority that year (full years)
    la_of = {r['urn']: r['la'] for r in csv.DictReader(open(os.path.join(RAW, 'schools.csv'), encoding='utf-8'))}
    hol = {}
    for r in csv.DictReader(open(os.path.join(RAW, 'school_absence.csv'), encoding='utf-8')):
        if r['period'].isdigit() and r['poss'] and r['hol_u'] != '' and r['urn'] in la_of:
            po = int(r['poss'])
            for code in (la_of[r['urn']], 'E92000001'):
                t = hol.setdefault(code, {}).setdefault(int(r['period']), [0, 0.0, 0])
                t[0] += po
                t[1] += po * float(r['hol_u'])
                t[2] += int(r['missed_unauth'] or 0)
    for cid, las in county.items():
        for la in las:
            for y, t in hol.get(la, {}).items():
                c = hol.setdefault(cid, {}).setdefault(y, [0, 0.0, 0])
                c[0] += t[0]
                c[1] += t[1]
                c[2] += t[2]
    mask = lambda i, v: v if v is None or i == 0 or v == 0 or v >= 10 else -1
    out = {}
    for code, ys in raw.items():
        rec = {'y': {str(y): [mask(i, v) for i, v in enumerate(vs)] for y, vs in sorted(ys.items()) if vs[1] is not None}}
        h = {str(y): hund(t[1] / t[0]) for y, t in sorted(hol.get(code, {}).items()) if t[0]}
        if h:
            rec['hol'] = h
            # unauthorised absence other than holiday: all unauthorised sessions less unauthorised holiday
            rec['oth'] = {str(y): hund(max(0.0, 10000 * t[2] / t[0] - t[1] / t[0])) for y, t in sorted(hol.get(code, {}).items()) if t[0]}
        if rec['y']:
            out[code[2:] if code.startswith('y:') else code] = rec
    names = {}
    for r in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8')):
        if r['code'] in out:
            names[r['code']] = r['name']
            if r['level'] == 'la' and r['region'] in out:
                out[r['code']]['reg'] = r['region']
    rel = json.load(open(os.path.join(RAW, 'prm_release.json')))
    latest = max(int(y) for y in out['E92000001']['y'])
    json.dump({'cols': PRM_COLS, 'latest': latest, 'published': rel['published'], 'names': names, 'areas': out}, open(os.path.join(OUT, 'prm.json'), 'w'), separators=(',', ':'))
    e = raw['E92000001'][latest]
    print(f"attendance enforcement: {len(out)} areas to {latest}/{(latest + 1) % 100:02d}; England {e[1]:,} penalty notices, "
          f"{100 * e[1] / e[0]:.2f} per 100 enrolments, {100 * e[2] / e[1]:.1f}% for unauthorised holiday; {os.path.getsize(os.path.join(OUT, 'prm.json')) // 1024} KB")


def tidy(name):
    """GIAS holds trust names in capitals."""
    small = {'of', 'and', 'the', 'for', 'in', 'at', 'on'}
    keep = {'CE', 'RC', 'UK', 'MAT', 'CIO', 'II', 'III', 'E-ACT', 'ARK', 'TKAT', 'DRET', 'OGAT', 'CofE'}
    out = []
    for i, w in enumerate(name.split()):
        if w in keep or not w.isupper():
            out.append(w)
        elif w.lower() in small and i:
            out.append(w.lower())
        else:
            out.append('-'.join(x[:1] + x[1:].lower() for x in w.split('-')).replace("'S", "'s"))
    return ' '.join(out)


G_KIND_SHARDS = {'t': 16, 'c': 0, 'w': 64, 'y': 0, 'a': 0}          # how many files a kind's places share; 0: a file for each place, so a page fetches only its own. The same rule is in group.js, places.js and functions/attendance/group/index.js
# Trusts are built but not published: Mark decided on 26 November 2026 that the trust pages should not go live at all.
# With this False no trust is grouped, so no trust page, search entry or data file is written. Do not set it True without him.
TRUSTS_LIVE = False
PG = ['all', 'fsm', 'nfsm', 'sen', 'ehcp', 'nosen']


def pupil_groups():
    """Absence by pupil group for England, regions and local authorities (DfE): {code: {phase: {group: {period: [enrol, poss, abs, pa]}}}}.
    Groups of fewer than 10 pupils are dropped."""
    path = os.path.join(RAW, 'la_groups.csv')
    out = {}
    if os.path.exists(path):
        for r in csv.DictReader(open(path, encoding='utf-8')):
            # a small group in which every pupil, or none, is persistently absent would tell on those pupils: leave it out
            if int(r['enrol']) >= MIN_ENROL and not (int(r['enrol']) < 50 and float(r['pa']) in (0, 10000)):
                out.setdefault(r['code'], {}).setdefault(r['phase'], {}).setdefault(r['group'], {})[r['period']] = [int(r['enrol']), int(r['poss']), hund(float(r['abs'])), hund(float(r['pa'])),
                                                                                                                 hund(float(r['sev'])) if r.get('sev') not in ('', None) and round(float(r['sev']) * int(r['enrol']) / 10000) >= 10 else None]
    return out


def pg_pool(parts):
    """Pool several areas' pupil-group figures: {phase: {group: {period: [abs, pa]}}}."""
    acc = {}
    for a in parts:
        for ph, gs in a.items():
            for g, ps in gs.items():
                for p, v in ps.items():
                    t = acc.setdefault(ph, {}).setdefault(g, {}).setdefault(p, [0, 0, 0, 0, 0])
                    t[0] += v[0]; t[1] += v[1]; t[2] += v[2] * v[1]; t[3] += v[3] * v[0]
                    t[4] = None if t[4] is None or v[4] is None else t[4] + v[4] * v[0]
    return {ph: {g: {p: [hund(t[2] / t[1]), hund(t[3] / t[0]), None if t[4] is None else hund(t[4] / t[0])] for p, t in ps.items() if t[0] >= MIN_ENROL and t[1]} for g, ps in gs.items()} for ph, gs in acc.items()}


def groups_build(current, meta, rows, raw_history, shown, pool, periods, latest, bench=None, la_names=None):
    """Trusts (t), constituencies (c), wards (w, primary schools only) and ceremonial counties (y)."""
    county = {r['la']: r['county'] for r in csv.DictReader(open(os.path.join(RAW, 'counties.csv'), encoding='utf-8'))}
    geo = json.load(open(os.path.join(RAW, 'ward_geo.json'))) if os.path.exists(os.path.join(RAW, 'ward_geo.json')) else {'districts': {}}
    ward_lad = {w: d for d, v in geo['districts'].items() for w in v['wards']}
    slug = lambda t: ''.join(ch if ch.isalnum() else '-' for ch in t.lower()).strip('-')
    la_hex = json.load(open(os.path.join(RAW, 'la_hex.json')))['hexes']
    pg = pupil_groups()
    terms = [p for p in periods if p.endswith('AS')]
    fys = [p for p in periods if not p.endswith('AS')]
    prev_as, fy_last, base = (terms[-2] if len(terms) > 1 else None), fys[-1], '2018'
    members = {}
    for u in current:
        m = meta[u]
        if TRUSTS_LIVE and m.get('trust_id'):
            members.setdefault(('t', m['trust_id']), []).append(u)
        if m['pcon_code'].startswith('E14'):
            members.setdefault(('c', m['pcon_code']), []).append(u)
        if m['ward_code'].startswith('E05'):
            members.setdefault(('w', m['ward_code']), []).append(u)
        if m['la'] in county:
            members.setdefault(('y', slug(county[m['la']])), []).append(u)
            members.setdefault(('a', m['la']), []).append(u)
    hexes = json.load(open(os.path.join(RAW, 'pcon_hex.json')))
    # An area's figure for a year is every school that was there that year, as the DfE's own area figures are. (Following
    # today's schools back, as trusts do, gave a local authority two different changes since 2018/19 on different pages.)
    then = {}
    for u in rows:
        m = meta[u]
        for key in ((('w', m['ward_code']) if m['ward_code'].startswith('E05') else None), (('c', m['pcon_code']) if m['pcon_code'].startswith('E14') else None),
                    (('a', m['la']) if m['la'] in county else None), (('y', slug(county[m['la']])) if m['la'] in county else None)):
            if key:
                then.setdefault(key, []).append(u)
    shards = {k: {} for k in G_KIND_SHARDS}
    index = {k: [] for k in ('k', 'id', 'name', 'n')}
    overview = {k: [] for k in G_KIND_SHARDS}
    ward_val = {}
    hist = {u: raw_history(u)[0] for u in current}
    key = lambda kind, g: str(sum(ord(c) for c in g) % G_KIND_SHARDS[kind]) if G_KIND_SHARDS[kind] else '-' + g
    for (kind, gid), us in sorted(members.items()):
        if kind == 't' and len(us) < 2:
            continue
        m0 = meta[us[0]]
        name = {'t': lambda: tidy(m0['trust']), 'c': lambda: m0['pcon'], 'y': lambda: county[m0['la']], 'a': lambda: (la_names or {}).get(m0['la'], m0['la']),
                'w': lambda: m0['ward'] + ', ' + (geo['districts'].get(ward_lad.get(gid), {}).get('name') or (la_names or {}).get(m0['la'], ''))}[kind]()
        big = kind != 't' or len(us) >= MIN_TRUST
        rec = {'name': name, 'n': len(us), 'pooled': big, 'bench': {}, 'schools': []}
        row = {'id': gid, 'name': name, 'n': len(us)}
        for ph in ('P' if kind == 'w' else 'PSX'):      # secondary pupils travel too far for a ward figure to mean much
            ms = [u for u in us if meta[u]['phase'] == ph]
            if big and len(ms) >= MIN_SCHOOLS:
                b = {}
                for p in periods:
                    vs = [hist[u][p] for u in ms if p in hist[u]] if kind == 't' else [rows[u][p] for u in then[(kind, gid)] if meta[u]['phase'] == ph and p in rows[u]]
                    if len(vs) >= MIN_SCHOOLS:
                        r = pool(vs)
                        if r:
                            b[p] = r + [len(vs), pool.sev(vs)]
                rec['bench'][ph] = b
                if latest in b:
                    g2 = lambda p, i: b[p][i] if p and p in b else None
                    # schools, pupils, overall, unauthorised, persistent; then the same two terms a year earlier (overall, persistent);
                    # then the newest full year and 2018/19 (overall, overall, persistent, persistent), for comparing change
                    row[ph] = [len(ms), sum(rows[u][latest][0] or 0 for u in ms if latest in rows[u])] + b[latest][:3] + [g2(prev_as, 0), g2(prev_as, 2), g2(fy_last, 0), g2(base, 0), g2(fy_last, 2), g2(base, 2),
                                                                                                                    g2(latest, 4), g2(prev_as, 4), g2(fy_last, 4), g2(base, 4)]       # then severe: newest, a year earlier, newest full year, 2018/19
        if kind == 't' and big:
            # the trust's own record: only schools that had joined by the end of December of each year, under their present URN
            rec['bench_in'] = {}
            for ph in 'PSX':
                b = {}
                for p in periods:
                    vs = [rows[u][p] for u in us if meta[u]['phase'] == ph and p in rows[u] and meta[u].get('trust_joined') and meta[u]['trust_joined'] <= p[:4] + '-12-31']
                    if len(vs) >= MIN_SCHOOLS:
                        r = pool(vs)
                        if r:
                            b[p] = r + [len(vs), pool.sev(vs)]
                if b:
                    rec['bench_in'][ph] = b
        if kind == 'a' and gid in pg:
            rec['pg'] = {ph: {g: {p: v[2:] for p, v in ps.items()} for g, ps in gs.items()} for ph, gs in pg[gid].items()}
        if kind == 'y':
            rec['pg'] = pg_pool([pg[la] for la in {meta[u]['la'] for u in us} if la in pg])
        if kind in 'ay' and rec.get('pg'):
            # per group: the newest two terms, the same two terms a year earlier, and those of 2018/19, for maps and change by pupil group
            row['pg'] = {ph: {g: [ps.get(latest), ps.get(prev_as), ps.get(base + 'AS')] for g, ps in gs.items() if ps.get(latest)} for ph, gs in rec['pg'].items()}
        if kind == 'y':
            rec['las'] = [[la, (la_names or {}).get(la, la), {ph: (bench[la].get(ph, {}).get(latest) if bench and la in bench else None) for ph in 'PSX'}]
                          for la in sorted({meta[u]['la'] for u in us}, key=lambda c: (la_names or {}).get(c, c))]
        if kind == 'w':
            rec['lad'] = ward_lad.get(gid)
            ward_val[gid] = [len(us)] + (row['P'][2:] if 'P' in row else [None] * 13)
        for u in ([] if kind == 'y' else sorted(us, key=lambda u: meta[u]['name'])):
            v = shown(rows[u].get(latest))
            rec['schools'].append([int(u), meta[u]['name'], meta[u]['phase'], meta[u]['town']] + (v[:2] + [v[3]] if v else [None, None, None])
                                  + ([meta[u].get('trust_joined', '')[:7] or None, tidy(meta[u]['trust_before']) if meta[u].get('trust_before') else None] if kind == 't' else []))
        shards[kind].setdefault(key(kind, gid), {})[gid] = rec
        for k, v in (('k', kind), ('id', gid), ('name', name), ('n', len(us))):
            index[k].append(v)
        if kind != 'w' and (kind != 't' or big):
            if kind == 'c':
                row.update(hexes['hexes'].get(gid, {}))
            if kind == 'a':
                row.update(la_hex.get(gid, {}))
            overview[kind].append(row)
    out = os.path.join(OUT, 'grp')
    os.makedirs(out, exist_ok=True)
    for f in glob.glob(os.path.join(out, '*.json')):          # clear an earlier build's files, trusts among them
        os.remove(f)
    for kind in G_KIND_SHARDS:
        if kind == 't' and not TRUSTS_LIVE:
            continue
        for i, sh in shards[kind].items():
            json.dump(sh, open(os.path.join(out, f'{kind}{i}.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
        json.dump(overview[kind], open(os.path.join(out, f'{kind}_all.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    # ward maps: one file per district, each ward with its outline and its primary schools' pooled rate where shown
    gdir = os.path.join(OUT, 'geo')
    os.makedirs(gdir, exist_ok=True)
    for code, d in geo['districts'].items():
        json.dump({'name': d['name'], 'w': d['w'], 'h': d['h'], 'wards': [{'c': w, 'n': v['n'], 'p': v['p'], 'v': ward_val.get(w)} for w, v in d['wards'].items()]},
                  open(os.path.join(gdir, code + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    eng_code = next((c for c in pg if c.startswith('E92')), None)
    json.dump({'periods': terms, 'groups': PG, 'england': {ph: {g: {p: v[2:] for p, v in ps.items()} for g, ps in gs.items()} for ph, gs in pg.get(eng_code, {}).items()},
               'release': json.load(open(os.path.join(RAW, 'groups_release.json'))) if os.path.exists(os.path.join(RAW, 'groups_release.json')) else None},
              open(os.path.join(OUT, 'pg.json'), 'w'), separators=(',', ':'))
    nomap = sum(1 for (k, g) in members if k == 'w' and g not in ward_lad)
    json.dump({'shards': G_KIND_SHARDS, 'data': index}, open(os.path.join(OUT, 'groups.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f"attendance groups: {index['k'].count('a')} local authorities, {index['k'].count('y')} counties, {index['k'].count('w')} wards ({sum(1 for v in ward_val.values() if v[1] is not None)} with a pooled primary rate, {nomap} without an outline), {index['k'].count('c')} constituencies, {index['k'].count('t')} trusts with two or more schools "
          f"({len(overview['t'])} with {MIN_TRUST} or more, which get pooled figures)")


# ---------------------------------------------------------------- patterns (the national picture)
def la_maps(current, meta, geo, rows=None, latest=None):
    """A map for each local authority: the outlines of its wards and a point for each of its schools, on one grid
    (British National Grid, units of 50 m from the authority's south-west corner). Ward outlines: ONS, OGL v3.0.
    A district is given to the authority most of its schools belong to, so a stray ward code cannot pull in another."""
    path = os.path.join(RAW, 'ward_geo.json')
    if not geo or not os.path.exists(path):
        return
    D = json.load(open(path))['districts']
    if not all('x0' in d for d in D.values()):
        print('attendance maps: ward_geo.json has no grid origins; re-run scripts/fetch_attendance_wards.py'); return
    ward_lad = {w: k for k, d in D.items() for w in d['wards']}
    votes = {}
    for u in current:
        d = ward_lad.get(meta[u]['ward_code'])
        if d:
            votes.setdefault(d, {}).setdefault(meta[u]['la'], 0)
            votes[d][meta[u]['la']] += 1
    owner = {}
    for d, v in votes.items():
        owner.setdefault(max(v, key=v.get), []).append(d)
    out = os.path.join(OUT, 'lamap')
    os.makedirs(out, exist_ok=True)
    U = 50
    for la, ds in owner.items():
        X0, Y0 = min(D[d]['x0'] for d in ds), min(D[d]['y0'] for d in ds)
        rings = []
        for d in ds:
            ox, oy = round((D[d]['x0'] - X0) / U), round((D[d]['y0'] - Y0) / U)
            for w in D[d]['wards'].values():
                for r in w['p']:
                    rings.append([v + (ox if i % 2 == 0 else oy) for i, v in enumerate(r)])
        w = max(v for r in rings for v in r[0::2]); h = max(v for r in rings for v in r[1::2])
        pts = []
        for u in current:
            if meta[u]['la'] == la and u in geo:
                x, y = round((geo[u][0] * 100 - X0) / U), round((geo[u][1] * 100 - Y0) / U)
                if -20 <= x <= w + 20 and -20 <= y <= h + 20:      # a school whose location falls outside its authority is left off the map
                    pts.append([int(u), x, y])
        json.dump({'w': w, 'h': h, 'rings': rings, 'pts': pts}, open(os.path.join(out, la + '.json'), 'w'), separators=(',', ':'))
    cpath = os.path.join(RAW, 'counties.csv')
    if os.path.exists(cpath) and rows is not None:
        slug = lambda t: ''.join(ch if ch.isalnum() else '-' for ch in t.lower()).strip('-')
        cty = {}
        for r in csv.DictReader(open(cpath, encoding='utf-8')):
            cty.setdefault(slug(r['county']), []).append(r['la'])
        for c, las in cty.items():
            ds = [d for la in las for d in owner.get(la, [])]
            if not ds:
                continue
            X0, Y0 = min(D[d]['x0'] for d in ds), min(D[d]['y0'] for d in ds)
            U2 = 100 if len(ds) > 6 else 50
            rings = []
            for d in ds:
                for w in D[d]['wards'].values():
                    for r in w['p']:
                        rings.append([round((v * U + (D[d]['x0'] - X0 if i % 2 == 0 else D[d]['y0'] - Y0)) / U2) for i, v in enumerate(r)])
            w = max(v for r in rings for v in r[0::2]); h = max(v for r in rings for v in r[1::2])
            pts = []
            for u in current:
                v = rows[u].get(latest)
                if meta[u]['la'] in las and u in geo and v and v[0] is not None and v[0] >= MIN_ENROL and v[2] is not None:
                    x, y = round((geo[u][0] * 100 - X0) / U2), round((geo[u][1] * 100 - Y0) / U2)
                    if -20 <= x <= w + 20 and -20 <= y <= h + 20:
                        pts.append([int(u), x, y, meta[u]['name'], meta[u]['phase'], v[0], v[2], v[4]])
            json.dump({'w': w, 'h': h, 'rings': rings, 'pts': pts}, open(os.path.join(out, 'y_' + c + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
        print(f'attendance maps: {len(cty)} counties with a map of their schools')
    print(f'attendance maps: {len(owner)} local authorities with a map of their schools')


def patterns_build(current, meta, rows, raw_history, pool, fy, ctx, model, bench, names, grade=None, latest=None):
    hist = {u: raw_history(u)[0] for u in current}
    out = {'fy': fy, 'model': model, 'gradient': {}, 'ridges': {}, 'regions': {}}
    _pool = pool

    def pool(vs):                 # as the area figures are: overall, unauthorised, persistent, schools, severe
        r = _pool(vs)
        return r and r + [len(vs), _pool.sev(vs)]
    # by eligibility for free school meals: schools in five equal groups by their newest census figure
    for ph in 'PS':
        us = sorted((u for u in current if meta[u]['phase'] == ph and ctx.get(u) and ctx[u][0] is not None), key=lambda u: ctx[u][0])
        q = [us[i * len(us) // 5:(i + 1) * len(us) // 5] for i in range(5)]
        out['gradient'][ph] = {'cut': [[ctx[g[0]][0], ctx[g[-1]][0]] for g in q],
                               'rate': [[pool([hist[u][p] for u in g if p in hist[u]]) for p in fy] for g in q]}
    # the whole distribution, year by year
    step = {'P': 25, 'S': 50, 'X': 100}
    top = {'P': 1200, 'S': 1800, 'X': 3600}
    for ph in 'PSX':
        us = [u for u in current if meta[u]['phase'] == ph]
        yrs = {}
        for p in fy:
            v = [hist[u][p][2] for u in us if p in hist[u] and hist[u][p][2] is not None and (hist[u][p][0] or 0) >= MIN_ENROL]
            b = [0] * (top[ph] // step[ph])
            for x in v:
                b[min(len(b) - 1, int(x // step[ph]))] += 1
            yrs[p] = {'n': len(v), 'bins': b, 'median': sorted(v)[len(v) // 2] if v else None}
        out['ridges'][ph] = {'step': step[ph], 'years': yrs}
    # regions, pooled from schools
    area = {a['code']: a for a in csv.DictReader(open(os.path.join(RAW, 'areas.csv'), encoding='utf-8'))}
    reg = {}
    for u in current:
        r = area.get(meta[u]['la'], {}).get('region')
        if r:
            reg.setdefault((r, meta[u]['phase']), []).append(u)
    for (r, ph), us in reg.items():
        out['regions'].setdefault(ph, {})[names.get(r, r)] = [pool([hist[u][p] for u in us if p in hist[u]]) for p in fy]
    for ph in 'PSX':
        out['regions'].setdefault(ph, {})['England'] = [bench['E'][ph].get(p) for p in fy]
    # absence by Ofsted's grade for attendance and behaviour: groups of schools only, ten or more, never a school
    out['grades'] = {}
    if grade and latest:
        def quart(v):
            v = sorted(v); q = lambda p: v[int((len(v) - 1) * p)] + ((len(v) - 1) * p % 1) * (v[min(len(v) - 1, int((len(v) - 1) * p) + 1)] - v[int((len(v) - 1) * p)])
            return [hund(q(0.25)), hund(q(0.5)), hund(q(0.75))]
        for ph in 'PSX':
            per = []
            for g in range(5):
                vs = [rows[u][latest] for u in current if meta[u]['phase'] == ph and u in grade and grade[u][0] == g and latest in rows[u]
                      and rows[u][latest][0] is not None and rows[u][latest][0] >= MIN_ENROL and rows[u][latest][2] is not None and rows[u][latest][4] is not None]
                per.append({'n': len(vs), 'abs': quart([v[2] for v in vs]), 'pa': quart([v[4] for v in vs])} if len(vs) >= 10 else {'n': len(vs)})
            out['grades'][ph] = per
        dates = [grade[u][1] for u in current if u in grade and grade[u][1]]
        out['grades_to'] = max(dates) if dates else None
    json.dump(out, open(os.path.join(OUT, 'patterns.json'), 'w'), separators=(',', ':'))
    print(f"attendance patterns: {os.path.getsize(os.path.join(OUT, 'patterns.json')) // 1024} KB")


if __name__ == '__main__':
    main()
    schools()

#!/usr/bin/env python3
"""Places Explorer: build site/places/data/ from data/raw/places/ (scripts/fetch_places.py). Called by build_data.py.

Plan and rules: docs/places-explorer-plan.md (Mark's yes, 20 December 2026). The ones the build enforces:
  - a school offering fewer than 10 places in a year gets its places offered and no preference breakdown that year (SMALL);
  - no ranking of schools by demand: nothing here orders schools by any figure; nearby schools go out by distance and
    the page lists them alphabetically;
  - forecasts are the local authority's, by planning area; none is made for a school.
Years are the start of the academic year: capacity 2024 is the May 2025 census (2024/25); offers 2026 is entry in
September 2026, offered in March and April 2026 (2026/27).

Writes:
  core.json        England and every local authority by phase: places, pupils, unfilled, over capacity, by year; offers by
                   year; forecasts; release dates
  sch/<urn % SHARDS>.json   each school: name, phase, place, history of places and pupils (year, places, pupils, over
                   capacity, unfilled; split sites added together), offers, its planning area's and
                   local authority's forecasts, and the ten nearest schools of its phase with their latest figures
  schools.json     the search index (the Attendance Explorer's format)
  open.json        schools a first visit may open on: an entry year with 10 or more places offered in the newest year
  la/<code>.json   a local authority: its planning areas (figures and forecasts), its schools' latest figures in
                   alphabetical order, and a map (ward outlines and school points, units of 50 m)
  pcon/<code>.json a constituency: its schools' latest figures and its outline (units of 200 m)
  pa.json          each planning area's local authority; groups.json the search index of areas; hex.json the
                   local authority hexagons (from the Attendance Explorer)
Areas hold today's schools: each school is counted in the local authority, planning area and constituency of its newest
record, in every year. A school's own history runs back through a single predecessor (an academy conversion, say), taken
from the Attendance Explorer's GIAS list, and the page says where it does.
"""
import csv, json, math, os, random

RAW = 'data/raw/places'
OUT = 'site/places/data'
SHARDS = 256          # about 80 schools a file; must match SHARDS in functions/places/school/[urn].js
SMALL = 10            # fewer places offered than this: no preference breakdown (plan, rule 4)
QUARTER = 0.25        # the share of a school's places unfilled that the DfE's own commentary counts schools above
ATT = 'data/raw/attendance'
NEAR = 10             # nearest schools of the same phase


def rows(name):
    return csv.DictReader(open(os.path.join(RAW, name), encoding='utf-8', newline=''))


def n(v):
    return int(v) if v not in ('', None) else None


def la_names():
    out = {}
    for r in rows('forecasts.csv'):
        if r['level'] == 'L':
            out[r['code']] = r['name']
    return out


def gias():
    g = {}
    for r in csv.DictReader(open('data/raw/gias_slim.csv', encoding='utf-8', newline='')):
        g[r['urn']] = r
    return g


def geo():
    p = 'data/raw/attendance/school_geo.csv'          # GIAS easting and northing, units of 100 m (fetch_attendance_geo.py)
    if not os.path.exists(p):
        return {}
    return {r['urn']: (int(r['e']), int(r['n'])) for r in csv.DictReader(open(p, encoding='utf-8'))}


def share_card(core, check):
    """The image shown when a Places Explorer link is shared: 1200 x 630 PNG, England's primary places and pupils since 2009/10,
    drawn from the newest figures. mrkdltn.com on the image, never a person's name (CLAUDE.md rule 11)."""
    try:
        from PIL import Image, ImageDraw
        import build_pages
        disp, sans = build_pages.load_fonts()
    except Exception as e:          # no Pillow: the pages still work, links just share without an image
        print('places: share card not drawn:', e); return
    rows = core['eng']['P']['cap']          # [year, places, pupils, unfilled, over, schools]
    W, H, M = 1200, 630, 64
    GROUND, INK, MUTED, BRASS, SLATE = '#0B1A2E', '#F5F1E8', '#A8B5C8', '#C9A24B', '#7D8BA3'
    im = Image.new('RGB', (W, H), GROUND); d = ImageDraw.Draw(im)
    d.text((M, 56), 'PLACES EXPLORER', font=sans(22, 600), fill=BRASS)
    d.text((M, 96), 'School places,', font=disp(64), fill=INK); d.text((M, 166), 'and who wants them', font=disp(64), fill=INK)
    # the headline is the DfE's own England figure (check.json), not our sum over schools, which differs by a few places
    pub = {int(y): v['P']['unfilled_places_count'] for y, v in check['capacity'].items() if v.get('P', {}).get('unfilled_places_count')}
    last = rows[-1]; ly = max(pub); most = pub[ly] == max(pub.values())
    d.text((M, 266), f"{pub[ly]:,}", font=sans(72, 600), fill=INK)
    d.text((M, 356), f"unfilled primary places in England, May {ly + 1}" + (f": the most since the count began in {min(pub)}/{(min(pub) + 1) % 100:02d}" if most else ''), font=sans(26), fill=MUTED)
    # places (slate) and pupils (ink), primary, since 2009/10
    x0, x1, y0, y1 = M, W - M, 446, 552
    lo = min(min(r[1], r[2]) for r in rows) * 0.97; hi = max(max(r[1], r[2]) for r in rows) * 1.01
    ys = [r[0] for r in rows]
    X = lambda y: x0 + (x1 - x0) * (y - ys[0]) / (ys[-1] - ys[0]); Y = lambda v: y1 - (y1 - y0) * (v - lo) / (hi - lo)
    for k, col, wd in ((1, SLATE, 3), (2, INK, 4)):
        pts = [(X(r[0]), Y(r[k])) for r in rows]
        d.line(pts, fill=col, width=wd, joint='curve')
    d.text((X(ys[-1]), Y(rows[-1][1]) - 12), 'places', font=sans(20), fill=MUTED, anchor='rb')
    d.text((X(ys[-1]), Y(rows[-1][2]) + 10), 'pupils', font=sans(20), fill=INK, anchor='ra')
    d.line([(M, H - 54), (W - M, H - 54)], fill=BRASS, width=2)
    d.text((M, H - 42), 'Every primary and secondary school. Source: DfE, School capacity; applications and offers.', font=sans(20), fill=MUTED)
    d.text((W - M, H - 42), 'mrkdltn.com/places', font=sans(20, 600), fill=INK, anchor='ra')
    im.save(os.path.join(OUT, 'card.png'), optimize=True)


def la_outlines(att):
    """Ward outlines for each local authority on one grid (units of 50 m from its south-west corner), as the Attendance
    Explorer's la_maps() draws them: a district goes to the authority most of its schools belong to. {la: (X0, Y0, w, h, rings)}"""
    path = os.path.join(ATT, 'ward_geo.json')
    if not os.path.exists(path) or not att:
        return {}
    D = json.load(open(path))['districts']
    ward_lad = {w: k for k, d in D.items() for w in d['wards']}
    votes = {}
    for r in att.values():
        d = ward_lad.get(r.get('ward_code'))
        if d:
            votes.setdefault(d, {}).setdefault(r['la'], 0)
            votes[d][r['la']] += 1
    owner = {}
    for d, v in votes.items():
        owner.setdefault(max(v, key=v.get), []).append(d)
    out, U = {}, 50
    for la, ds in owner.items():
        X0, Y0 = min(D[d]['x0'] for d in ds), min(D[d]['y0'] for d in ds)
        rings = []
        for d in ds:
            ox, oy = round((D[d]['x0'] - X0) / U), round((D[d]['y0'] - Y0) / U)
            for w in D[d]['wards'].values():
                for r in w['p']:
                    rings.append([v + (ox if i % 2 == 0 else oy) for i, v in enumerate(r)])
        out[la] = (X0, Y0, max(v for r in rings for v in r[0::2]), max(v for r in rings for v in r[1::2]), rings)
    return out


def areas(core, latest, cap, off, fc, pan, info, entry, names, att, XY, LAN, cy, oy, pool):
    """Local authority, planning area and constituency files, the area search index and the hexagons."""
    for d in ('la', 'pcon'):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)

    def row(u):
        """A school's latest figures: [urn, name, phase, planning area, x, y, places, pupils, offered, named first, first choices offered, open]
        (x and y filled in per map). No preference figures where fewer than SMALL places were offered."""
        ph, c, o = latest[u]
        small = not o or o[0] is None or o[0] < SMALL
        return [int(u), names.get(u, u), ph, (info.get(u) or {}).get('pa', {}).get(ph) or '', None, None,
                c[0] if c else None, c[1] if c else None, o[0] if o else None, None if small else o[4], None if small else o[1],
                1 if (att.get(u) or {}).get('open', '1') == '1' else 0]

    alpha = lambda us: sorted(us, key=lambda u: (names.get(u, u).lower(), u))
    outl = la_outlines(att)
    groups = {'id': [], 'k': [], 'name': [], 'n': [], 'la': []}
    def grp(k, i, nm, nn, la=''):
        groups['id'].append(i); groups['k'].append(k); groups['name'].append(nm); groups['n'].append(nn); groups['la'].append(la)

    # local authorities and their planning areas
    by_la = {}
    for u in latest:
        la = (info.get(u) or {}).get('la')
        if la:
            by_la.setdefault(la, []).append(u)
    pa_la, maps = {}, 0
    for la, us in by_la.items():
        rec = {'n': LAN.get(la, la), 'pa': {}}
        by_pa = {}
        for u in us:
            ph = latest[u][0]
            p = (info.get(u) or {}).get('pa', {}).get(ph)
            if p:
                by_pa.setdefault((p, ph), []).append(u)
        for (p, ph), pus in by_pa.items():
            rec['pa'][p] = dict(pool(pus, ph), n=pan.get(p, p), ph=ph, fc=fc.get(('P', p, ph)), s=len(pus))
            pa_la[p] = la
            grp('p', p, pan.get(p, p), len(pus), la)
        rows_ = [row(u) for u in alpha(us)]
        if la in outl:
            X0, Y0, w, h, rings = outl[la]
            for r in rows_:
                g = XY.get(str(r[0]))
                if g:
                    x, y = round((g[0] * 100 - X0) / 50), round((g[1] * 100 - Y0) / 50)
                    if -20 <= x <= w + 20 and -20 <= y <= h + 20:          # a school placed outside its authority is left off the map
                        r[4], r[5] = x, y
            rec['map'] = {'w': w, 'h': h, 'rings': rings}; maps += 1
        rec['sch'] = rows_
        json.dump(rec, open(os.path.join(OUT, 'la', la + '.json'), 'w'), separators=(',', ':'))
        grp('a', la, LAN.get(la, la), len(us))

    # constituencies: today's schools in each, from the Attendance Explorer's GIAS list
    pg = {}
    if os.path.exists(os.path.join(ATT, 'pcon_geo.json')):
        pg = json.load(open(os.path.join(ATT, 'pcon_geo.json')))
    by_pc, pcn = {}, {}
    for u in latest:
        r = att.get(u)
        if r and r.get('pcon_code'):
            by_pc.setdefault(r['pcon_code'], []).append(u); pcn[r['pcon_code']] = r['pcon']
    for c, us in by_pc.items():
        rec = {'n': pcn[c]}
        for ph in ('P', 'S'):
            p = pool([u for u in us if latest[u][0] == ph], ph)
            if p['cap'] or p['off']:
                rec[ph] = p
        rows_ = [row(u) for u in alpha(us)]
        shape = (pg.get('pcons') or {}).get(c)
        if shape:
            U, x0, y0 = pg['unit'], pg['x0'], pg['y0']
            xs = [v for r in shape['p'] for v in r[0::2]]; ys = [v for r in shape['p'] for v in r[1::2]]
            mx, my = min(xs), min(ys)
            rings = [[v - (mx if i % 2 == 0 else my) for i, v in enumerate(r)] for r in shape['p']]
            w, h = max(xs) - mx, max(ys) - my
            for r in rows_:
                g = XY.get(str(r[0]))
                if g:
                    x, y = round((g[0] * 100 - x0) / U) - mx, round((g[1] * 100 - y0) / U) - my
                    if -5 <= x <= w + 5 and -5 <= y <= h + 5:
                        r[4], r[5] = x, y
            rec['map'] = {'w': w, 'h': h, 'rings': rings, 'unit': U}
        rec['sch'] = rows_
        json.dump(rec, open(os.path.join(OUT, 'pcon', c + '.json'), 'w'), separators=(',', ':'))
        grp('c', c, pcn[c], len(us))
    for rg, v in core['reg'].items():
        grp('r', rg, v['n'], sum(len(by_la.get(la, [])) for la in v['las']))
    json.dump(pa_la, open(os.path.join(OUT, 'pa.json'), 'w'), separators=(',', ':'))
    json.dump({'data': groups}, open(os.path.join(OUT, 'groups.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    hp = os.path.join(ATT, 'la_hex.json')
    if os.path.exists(hp):
        h = json.load(open(hp))
        json.dump({'layout': h['layout'], 'hexes': h['hexes']}, open(os.path.join(OUT, 'hex.json'), 'w'), separators=(',', ':'))
    print(f'places areas: {len(by_la)} local authorities ({maps} with a map), {len(pa_la)} planning areas, {len(by_pc)} constituencies, {len(core["reg"])} regions')


def landing():
    """/places/ is a copy of school/index.html with its own address in the tags, as /attendance/ is (gitignored: edit the school page)."""
    src = open('site/places/school/index.html', encoding='utf-8').read()
    out = src.replace('https://mrkdltn.com/places/school/', 'https://mrkdltn.com/places/')
    assert out != src
    open('site/places/index.html', 'w', encoding='utf-8').write(out)
    # /places/england/ is the area page opened on England, likewise generated (gitignored: edit area/index.html)
    a = open('site/places/area/index.html', encoding='utf-8').read()
    e = a.replace('https://mrkdltn.com/places/area/', 'https://mrkdltn.com/places/england/').replace('<title>Areas · Places Explorer', '<title>England · Places Explorer')
    assert e != a
    os.makedirs('site/places/england', exist_ok=True)
    open('site/places/england/index.html', 'w', encoding='utf-8').write(e)


def main():
    landing()
    if not os.path.exists(os.path.join(RAW, 'capacity.csv')):
        print('places: no raw data, nothing built')
        return
    os.makedirs(os.path.join(OUT, 'sch'), exist_ok=True)
    G, XY, LAN = gias(), geo(), la_names()
    names = {r['urn']: r['name'] for r in rows('names.csv')}
    rel = json.load(open(os.path.join(RAW, 'release.json'))) if os.path.exists(os.path.join(RAW, 'release.json')) else {}
    check = json.load(open(os.path.join(RAW, 'check.json')))

    # ---- capacity: {urn: {phase: {year: [places, roll, over]}}}. An all-through school has a row for each phase.
    # info: the newest year's local authority, and the planning area for each phase
    cap, info = {}, {}
    for r in rows('capacity.csv'):
        y = int(r['year'])
        v = [n(r['places']), n(r['roll']), n(r['over'])]
        v.append(max(0, v[0] - v[1]) if None not in v[:2] else None)          # unfilled, worked out site by site as the DfE does
        at = cap.setdefault(r['urn'], {}).setdefault(r['phase'], {})
        if y in at:          # a split site: the DfE gives each site a row under the school's URN; they are added together
            at[y] = [None if a is None or b is None else a + b for a, b in zip(at[y], v)]
        else:
            at[y] = v
        i = info.setdefault(r['urn'], {'pa': {}})
        if y >= i.get('y', -1):
            i.update(y=y, la=r['la'])
        if y >= i['pa'].get(r['phase'] + 'y', -1):
            i['pa'][r['phase']] = r['pa']; i['pa'][r['phase'] + 'y'] = y
    cy = max(max(max(v) for v in p.values()) for p in cap.values())

    # ---- offers: {urn: {year: [...]}}
    off, entry, admits = {}, {}, {}
    for r in rows('offers.csv'):
        if r['at']:
            admits[(r['urn'], r['entry'])] = r['at']          # the year group admitted at that entry, as the newest year gives it
        # {urn: {entry: {year: [...]}}}: 221 schools admit at both reception and Year 7, and have both
        y = int(r['year'])
        v = [n(r[k]) for k in ('offered', 'off1', 'off2', 'off3', 'named1', 'named', 'other_apps', 'pref')]
        at = off.setdefault(r['urn'], {}).setdefault(r['entry'], {})
        if y in at:          # a second site or stream under the school's URN: added together
            at[y] = [None if a is None or b is None else a + b for a, b in zip(at[y], v)]
        else:
            at[y] = v
    oy = max(max(max(e) for e in v.values()) for v in off.values())

    # ---- forecasts: {(level, code, phase): {'entry': [[y, v]], 'total': [...]}}, names of planning areas
    fc, pan = {}, {}
    for r in rows('forecasts.csv'):
        if r['pupils'] == '':
            continue
        k = (r['level'], r['code'], r['phase'])
        fc.setdefault(k, {'entry': [], 'total': []})[r['group']].append([int(r['year']), int(r['pupils'])])
        if r['level'] == 'P':
            pan[r['code']] = r['name']
    for v in fc.values():
        for s in v.values():
            s.sort()

    # ---- tests: school sums reproduce England's published totals
    unfilled = lambda c: c[3] or 0
    # places and pupils: both phases together exactly, each phase within 0.1% (in 2021/22 one school of 630 places is
    # primary in the school file and secondary in the national one)
    for y, by in check['capacity'].items():
        y = int(y)
        tot = [0, 0, 0, 0]
        for ph, want in by.items():
            have = [p[ph][y] for p in cap.values() if y in p.get(ph, {})]
            if not have or want['school_places'] is None:
                tot = None; break
            places, roll = sum(c[0] or 0 for c in have), sum(c[1] or 0 for c in have)
            tot[0] += places; tot[1] += roll; tot[2] += want['school_places']; tot[3] += want['pupils_on_roll_count']
            assert abs(places - want['school_places']) <= 0.001 * want['school_places'], f'places {y} {ph}: {places} against {want["school_places"]}'
            assert abs(roll - want['pupils_on_roll_count']) <= 0.001 * want['pupils_on_roll_count'], f'pupils {y} {ph}: {roll} against {want["pupils_on_roll_count"]}'
            if want['unfilled_places_count']:
                u = sum(unfilled(c) for c in have)
                assert abs(u - want['unfilled_places_count']) <= 0.001 * want['unfilled_places_count'], f'unfilled {y} {ph}: {u} against {want["unfilled_places_count"]}'
        if tot:
            assert tot[0] == tot[2] and tot[1] == tot[3], f'places and pupils {y}: {tot}'
    for y, by in check['offers'].items():
        y = int(y)
        for ph, want in by.items():
            e = 'R' if ph == 'P' else '7'
            s1 = sum((o[e][y][1] or 0) for o in off.values() if y in o.get(e, {}))
            s1 += check.get('no_urn', {}).get(str(y), {}).get(e, 0)
            if want['first_preference_offers'] is not None and s1:          # the newest year exactly; earlier school files differ from England's by up to 146
                tol = 0 if y == max(int(k) for k in check['offers']) else 0.0005 * want['first_preference_offers']
                assert abs(s1 - want['first_preference_offers']) <= tol, f'first preference offers {y} {ph}: {s1} against {want["first_preference_offers"]}'

    # ---- England and local authorities, by phase and year
    def pool(urns, ph):
        out = {'cap': {}, 'off': {}}
        for u in urns:
            for y, c in cap.get(u, {}).get(ph, {}).items():
                if c[0] is None or c[1] is None:
                    continue
                a = out['cap'].setdefault(y, [0, 0, 0, 0, 0, 0])          # places, pupils, unfilled, over, schools, schools a quarter or more empty
                a[0] += c[0]; a[1] += c[1]; a[2] += unfilled(c); a[3] += c[2] or 0; a[4] += 1
                a[5] += bool(c[0] and unfilled(c) >= QUARTER * c[0])
            for y, o in off.get(u, {}).get('R' if ph == 'P' else '7', {}).items():
                if o[0] is None:
                    continue
                a = out['off'].setdefault(y, [0, 0, 0, 0])          # places offered, offers to first preferences, named first, schools
                a[0] += o[0]; a[1] += o[1] or 0; a[2] += o[4] or 0; a[3] += 1
        return {'cap': sorted([y] + v for y, v in out['cap'].items()), 'off': sorted([y] + v for y, v in out['off'].items())}

    allu = set(cap) | set(off)
    la_of = {u: (info.get(u) or {}).get('la') for u in allu}
    by_la = {}
    for u in allu:
        if la_of.get(u):
            by_la.setdefault(la_of[u], []).append(u)
    core = {'years': {'cap': cy, 'off': oy}, 'release': rel, 'small': SMALL, 'eng': {}, 'la': {}}
    for ph in ('P', 'S'):
        core['eng'][ph] = dict(pool(allu, ph), fc=fc.get(('E', 'E92000001', ph)))
    for la, us in sorted(by_la.items()):
        core['la'][la] = {'n': LAN.get(la, la)}
        for ph in ('P', 'S'):
            p = pool(us, ph)
            if p['cap'] or p['off']:
                core['la'][la][ph] = dict(p, fc=fc.get(('L', la, ph)))
    # regions: their local authorities' schools together; the forecast is their local authorities' forecasts added up
    region, rname = {}, {}
    if os.path.exists(os.path.join(ATT, 'areas.csv')):
        for r in csv.DictReader(open(os.path.join(ATT, 'areas.csv'), encoding='utf-8')):
            if r['level'] == 'la' and r['region']:
                region[r['code']] = r['region']
            elif r['level'] == 'region':
                rname[r['code']] = r['name']
    core['reg'] = {}
    for rg in sorted(set(region.values())):
        las = [la for la in by_la if region.get(la) == rg]
        core['reg'][rg] = {'n': rname.get(rg, rg), 'las': las}
        for ph in ('P', 'S'):
            sumfc = {}
            for la in las:
                for g, ser in (fc.get(('L', la, ph)) or {}).items():
                    for y, v in ser:
                        sumfc.setdefault(g, {}).setdefault(y, [0, 0]); sumfc[g][y][0] += v; sumfc[g][y][1] += 1
            f = {g: [[y, v[0]] for y, v in sorted(d.items()) if v[1] == len(las)] for g, d in sumfc.items()}          # a year counts only if every authority forecast it
            core['reg'][rg][ph] = dict(pool([u for la in las for u in by_la[la]], ph), fc=f or None)
    for la in core['la']:
        core['la'][la]['r'] = region.get(la, '')
    json.dump(core, open(os.path.join(OUT, 'core.json'), 'w'), separators=(',', ':'))
    share_card(core, check)

    # ---- one record per school
    def km(a, b):
        return math.hypot(a[0] - b[0], a[1] - b[1]) / 10          # units of 100 m

    latest = {}
    for u in allu:
        # the school's phase: its entry year where it admits pupils, else the phase it has places for
        es = off.get(u, {})
        ph = ({'R': 'P', '7': 'S'}[next(iter(es))] if len(es) == 1 else 'S' if len(es) == 2 else
              next(iter(sorted(cap.get(u, {}), key=lambda k: -max(cap[u][k]))), None))          # admits at both: an all-through school, read as secondary
        entry[u] = 'R' if ph == 'P' else '7'
        c = cap.get(u, {}).get(ph, {}).get(cy)
        o = es.get(entry[u], {}).get(oy)
        if not c and not o:
            continue
        latest[u] = (ph, c, o)
    by_ph = {}
    for u, (ph, c, o) in latest.items():
        if ph and u in XY:
            by_ph.setdefault(ph, []).append(u)

    # ---- predecessors: single predecessors from GIAS, as the Attendance Explorer reads them
    att = {}
    if os.path.exists(os.path.join(ATT, 'schools.csv')):
        att = {r['urn']: r for r in csv.DictReader(open(os.path.join(ATT, 'schools.csv'), encoding='utf-8'))}
    pred = {u: r['pred'] for u, r in att.items() if r.get('pred')}

    def joined(u, get):
        """{year: figures} under this number, run back through single predecessors for years before its first. (history, [first year, predecessor])"""
        out, join, seen, cur = dict(get(u)), None, {u}, u
        while True:
            pr = pred.get(cur)
            if not pr or pr in seen:
                break
            seen.add(pr)
            first = min(out) if out else 9999
            add = {y: v for y, v in get(pr).items() if y < first}
            if add:
                out.update(add)
                join = join or [first, int(pr), names.get(pr, pr)]
            cur = pr
        return out, join
    joins = 0

    shards, index, opens = {}, {'urn': [], 'name': [], 'town': [], 'pc': [], 'ph': []}, []
    small_years = 0
    for u in sorted(latest, key=int):
        ph, c, o = latest[u]
        g = G.get(u, {})
        i = info.get(u) or {}
        la = i.get('la') or ''
        rec = {'n': names.get(u, u), 'ph': ph, 'la': la, 'lan': LAN.get(la, ''), 'town': g.get('town', ''), 'pc': g.get('postcode', ''),
               'open': g.get('status', '').startswith('Open')}
        if u in cap:
            rec['cap'] = {}
            for k in cap[u]:          # by phase; all-through schools have both
                h, j = joined(u, lambda x: cap.get(x, {}).get(k, {}))
                rec['cap'][k] = [[y] + v for y, v in sorted(h.items())]
                if j and k == ph:
                    rec['jc'] = j          # [first year under this number, predecessor's number, its name]
        if entry[u] in off.get(u, {}):
            rec['e'] = admits.get((u, entry[u]), entry[u])
            if len(off[u]) == 2:
                rec['both'] = 1          # also admits at reception; the page says so
            o_rows = []
            h, j = joined(u, lambda x: off.get(x, {}).get(entry[u], {}))
            if j:
                rec['jo'] = j
            for y, v in sorted(h.items()):
                if v[0] is not None and v[0] < SMALL:
                    o_rows.append([y, v[0]]); small_years += 1          # places offered only
                else:
                    o_rows.append([y] + v[:7])          # offered, off1, off2, off3, named1, named, other_apps
            rec['off'] = o_rows
        pa = (i.get('pa') or {}).get(ph)
        if pa and ('P', pa, ph) in fc:
            rec['pa'] = {'c': pa, 'n': pan.get(pa, pa), 'fc': fc[('P', pa, ph)]}
        if u in XY and ph:
            me = XY[u]
            near = sorted((km(me, XY[v]), v) for v in by_ph.get(ph, []) if v != u)[:NEAR]
            rec['near'] = []
            for d, v in near:
                vph, vc, vo = latest[v]
                small = vo is None or vo[0] is None or vo[0] < SMALL
                rec['near'].append([int(v), names.get(v, v), round(d, 1), vc[0] if vc else None, vc[1] if vc else None,
                                    vo[0] if vo else None, None if small else vo[4]])
        joins += 'jc' in rec or 'jo' in rec
        shards.setdefault(int(u) % SHARDS, {})[u] = rec
        index['urn'].append(u); index['name'].append(rec['n']); index['town'].append(rec['town']); index['pc'].append(rec['pc']); index['ph'].append(ph or '')
        if rec['open'] and o and o[0] is not None and o[0] >= SMALL and c:
            opens.append(int(u))
    for k, v in shards.items():
        json.dump(v, open(os.path.join(OUT, 'sch', f'{k}.json'), 'w'), separators=(',', ':'))
    json.dump({'data': index}, open(os.path.join(OUT, 'schools.json'), 'w'), separators=(',', ':'))
    random.Random(1).shuffle(opens)
    json.dump(sorted(opens), open(os.path.join(OUT, 'open.json'), 'w'), separators=(',', ':'))
    areas(core, latest, cap, off, fc, pan, info, entry, names, att, XY, LAN, cy, oy, pool)
    print(f'places: {joins} schools with a predecessor\'s years joined')
    print(f'places: {len(latest)} schools in {len(shards)} files; capacity to {cy}/{(cy + 1) % 100:02d}, offers to {oy}/{(oy + 1) % 100:02d}; '
          f'{small_years} school-years with fewer than {SMALL} places offered shown without preferences; {len(opens)} schools a first visit may open on')


if __name__ == '__main__':
    main()

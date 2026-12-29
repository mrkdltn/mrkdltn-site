"""Figures for the unified view (/one/, a mock-up): every place through every lens. Run by hand:

    python scripts/fetch_lens.py <folder of downloaded files>

Every measure is a count over a base (pupils over teachers, days over teachers, pounds over pupils), so a school, its similar schools, its local
authority, its region and England are all worked out the same way: add the counts, add the bases, divide once. A school's figure is dropped here,
before anything is written, where it rests on too few people (RULE), so data/raw/lens/ never holds a small count; pooled figures use the full counts.

Files the folder must hold (Department for Education, Open Government Licence v3.0): see SOURCES, plus places capacity, offers and forecasts.
Writes data/raw/lens/schools.json.gz and areas.json.gz.
"""
import collections, concurrent.futures as cf, csv, gzip, json, os, pickle, re, sys, xml.etree.ElementTree as ET, zipfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RAW = os.path.join(ROOT, 'data', 'raw')
ATT = os.path.join(RAW, 'attendance')
D = sys.argv[1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]) else ''
SOURCES = {
    'work': ['School workforce in England, November 2025', '2026-06-04', 'https://explore-education-statistics.service.gov.uk/find-statistics/school-workforce-in-england/2025'],
    'exc': ['Suspensions and permanent exclusions in England, 2024/25', '2026-07-09', 'https://explore-education-statistics.service.gov.uk/find-statistics/suspensions-and-permanent-exclusions-in-england/2024-25'],
    'sen': ['Special educational needs in England, January 2026', '2026-06-11', 'https://explore-education-statistics.service.gov.uk/find-statistics/special-educational-needs-in-england/2025-26'],
    'subj': ['Key stage 4 performance, 2025/26 (provisional)', '2026-10-15', 'https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance/2025-26'],
    'p16': ['16 to 19 performance, school-level file for 2024/25', '2026-11-12', 'https://explore-education-statistics.service.gov.uk/find-statistics/16-to-19-performance/2025-26'],
    'dest': ['16-19 study leavers: destinations by institution', '2026-10-15', 'https://explore-education-statistics.service.gov.uk/find-statistics/16-18-destination-measures'],
    'cap': ['School capacity, 2024/25', '2026-03-19', 'https://explore-education-statistics.service.gov.uk/find-statistics/school-capacity'],
    'off': ['Primary and secondary school applications and offers, 2026/27 entry', '2026-06-18', 'https://explore-education-statistics.service.gov.uk/find-statistics/primary-and-secondary-school-applications-and-offers'],
    'nff': ['Schools national funding formula, 2026-27: notional allocations', '2025-11', 'https://www.gov.uk/government/publications/national-funding-formula-tables-for-schools-and-high-needs-2026-to-2027'],
    'pp': ['Pupil premium allocations, 2026-27', '2026-12', 'https://www.gov.uk/government/publications/pupil-premium-allocations-and-conditions-of-grant-2026-to-2027'],
    'cfr': ['LA and school expenditure, 2024-25', None, 'https://explore-education-statistics.service.gov.uk/find-statistics/la-and-school-expenditure/2024-25'],
    'ks4': ['Key stage 4 performance, 2025/26 (provisional)', '2026-10-15', 'https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance/2025-26'],
    'ks2': ['Key stage 2 attainment, 2025/26 (revised)', '2026-12-10', 'https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-2-attainment'],
    'abs': ['Pupil absence in schools in England', '2026-10-15', 'https://explore-education-statistics.service.gov.uk/find-statistics/pupil-absence-in-schools-in-england'],
}
# key: (least numerator, least base) for a school's own figure
RULE = {'a8': (0, 10), 'em5': (0, 10), 'rwm': (0, 10), 'read': (0, 10), 'writ': (0, 10), 'mat': (0, 10), 'abs': (0, 10), 'pa': (0, 10), 'susp': (10, 10), 'once': (10, 10),
        'sup': (10, 10), 'ehc': (10, 10), 'ptr': (0, 5), 'ta': (0, 10), 'stay': (0, 30), 'left': (0, 30), 'sick': (0, 10), 'pay': (0, 10), 'fill': (0, 1), 'first': (0, 10), 'met': (0, 10),
        'nff': (0, 1), 'ppp': (10, 10), 'aps': (0, 10), 'va': (0, 10), 'ret': (0, 10), 'he': (10, 10), 'app': (10, 10), 'job': (10, 10)}
AREA_ONLY = {'perm', 'vac', 'qts'}
POOL3 = ('stay', 'left')
SCALE = {'em5': 1, 'a8': 1, 'susp': 100, 'once': 100, 'perm': 10000}
PCT = {'abs', 'pa', 'sup', 'ehc', 'stay', 'left', 'vac', 'qts', 'fill', 'met', 'ppp', 'he', 'app', 'job', 'ta'}
NEEDS = {'Autistic spectrum disorder': 'asd', 'Hearing impairment': 'hi', 'Moderate learning difficulty': 'mld', 'Multi-sensory impairment': 'msi', 'Physical disability': 'pd',
         'Profound and multiple learning difficulty': 'pmld', 'Severe learning difficulty': 'sld', 'Social, emotional and mental health': 'semh', 'Specific learning difficulty': 'spld',
         'Speech, language and communications needs': 'slcn', 'Vision impairment': 'vi', 'Other difficulty or disability': 'oth', 'SEN support but no specialist assessment of type of need': 'nsa'}


def f(x):
    try:
        return float(str(x).replace(',', '').replace('£', '').replace('%', ''))
    except ValueError:
        return None


def rows(name, enc='utf-8-sig'):
    with open(os.path.join(D, name), encoding=enc, errors='replace', newline='') as h:
        yield from csv.DictReader(h)


def ph(t):
    t = t.lower()
    return 'P' if 'primary' in t else 'S' if 'second' in t else None


def yr(r):
    return int(r['time_period'][:4])


# Each loader returns rows of (urn, la code in the file, phase, measure, year, count, base) and anything extra
def l_ptr():
    return [(r['school_urn'], r.get('new_la_code', ''), ph(r['establishment_type_group']), 'ptr', yr(r), a, b) for r in rows('pupil-to-teacher-ratios-school-level.csv')
            if (a := f(r['pupils_fte'])) and (b := f(r['teachers_fte']))], {}


def l_size():
    o = []
    for r in rows('size-of-the-school-workforce-school-level.csv'):
        p, k, t = ph(r['school_type']), (r['school_urn'], r.get('new_la_code', '')), f(r['fte_all_teachers'])
        if p and t:
            for key, c in (('ta', 'fte_teaching_assistants'), ('qts', 'fte_all_teachers_without_qts')):
                if (a := f(r[c])) is not None:
                    o.append((*k, p, key, yr(r), a, t))
            if (h := f(r['hc_all_teachers'])):
                o.append((*k, p, '_hc', yr(r), h, t))
    return o, {}


def l_turn():
    o = []
    for r in rows('teacher-turnover-school-level.csv'):
        p, n, s, g = ph(r['establishment_type_group']), *(f(r[c]) for c in ('teacher_fte_in_census_year', 'remained_in_the_same_school', 'left_the_state_funded_system'))
        # a year when over half of a school's teachers are down as leaving state schools looks like a missing return
        if p and n and s is not None and g is not None and g <= n / 2:
            k = (r['school_urn'], r.get('new_la_code', ''), p)
            o += [(*k, 'stay', yr(r), s, n), (*k, 'left', yr(r), g, n)]
    return o, {}


def l_vac():
    return [(r['school_urn'], r.get('new_la_code', ''), p, '_vac', yr(r), (f(r['vacancy']) or 0) + (f(r['tempfilled']) or 0), 1) for r in rows('teacher-vacancies-school-level.csv')
            if (p := ph(r['establishment_type_group'])) and f(r['vacancy']) is not None], {}


def l_sick():
    return [(r['school_urn'], r.get('new_la_code', ''), p, '_days', yr(r), a, 1) for r in rows('teacher-sickness-absence-school-level.csv')
            if (p := ph(r['school_type'])) and (a := f(r['total_number_of_days_lost'])) is not None], {}


def l_pay():
    return [(r['school_urn'], r.get('new_la_code', ''), p, 'pay', yr(r), m * n, n) for r in rows('teacher-pay-swc-tps-school-level.csv')
            if (p := ph(r['establishment_type_group'])) and (m := f(r['average_mean'])) and (n := f(r['headcount_all']))], {}


def l_exc():
    o = []
    for r in rows('suspensions-and-permanent-exclusions-school-level.csv'):
        p, n = ph(r['education_phase']), f(r['headcount'])
        if p and n and r['time_identifier'] == 'Academic year':
            for key, c in (('susp', 'suspension'), ('once', 'one_plus_susp'), ('perm', 'perm_excl')):
                if (a := f(r[c])) is not None:
                    o.append((r['school_urn'], r.get('new_la_code', ''), p, key, yr(r), a, n))
    return o, {}


def l_sen():
    T, W, U = collections.defaultdict(lambda: [0, 0, 0]), collections.defaultdict(collections.Counter), {}
    M = {}
    for r in rows('school-level-data-2026.csv'):
        if r['specialist_provision_unit_type'] != 'All pupils' or not (p := ph(r['phase_type_grouping'])):
            continue
        u, n = str(int(float(r['school_urn']))), f(r['pupil_count'])
        M[u] = (r.get('new_la_code', ''), p)
        U[u] = [k[14:] for k, v in r.items() if k.startswith('provision_for_') and v == 'Yes']
        if n is None:
            continue
        s, need = r['sen_provision'], r['sen_primary_need']
        if need == 'All pupils':
            T[u][{'All pupils': 0, 'SEN support': 1}.get(s, 2)] += n
        elif s != 'All pupils':
            W[u][NEEDS[need]] += n
    o = []
    for u, (n, a, b) in T.items():
        if n:
            o += [(u, *M[u], 'sup', 2025, a, n), (u, *M[u], 'ehc', 2025, b, n)]
    return o, {'needs': {u: dict(c) for u, c in W.items()}, 'roll': {u: t[0] for u, t in T.items()}, 'unit': {u: v for u, v in U.items() if v}, 'meta': M}


def l_p16():
    o, X = [], {}
    for r in rows('schools-and-colleges-performance.csv'):
        if r['disadvantage_status'] != 'Total' or r['exam_cohort'] != 'A level':
            continue
        k = (r['school_urn'], r.get('new_la_code', ''), 'S')
        for key, v, n in (('aps', 'aps_per_entry', 'aps_per_entry_student_count'), ('ret', 'retained_percent', 'retained_student_count')):
            a, b = f(r[v]), f(r[n])
            if a is not None and b:
                o.append((*k, key, yr(r), a * b, b))
        if yr(r) == 2024 and (f(r['aps_per_entry_student_count']) or 0) >= 10:
            va = [f(r[c]) for c in ('value_added', 'value_added_lower_ci', 'value_added_upper_ci')]
            X[r['school_urn']] = {'g': r['aps_per_entry_grade'] if r['aps_per_entry_grade'] not in ('z', 'c') else '', 'va': va if None not in va else None}
    return o, {'p16': X}


def l_dest():
    o, C = [], {}
    keep = []
    for r in rows('16-19-study-leavers-institution-level-destinations.csv'):
        if r['cohort_level_group'] == 'Total' and r['breakdown'] == 'Total' and r['data_type'] == 'Number of students' and 'school' in r['establishment_type_group'].lower():
            n = f(r['cohort_count'])
            for key, c in (('he', 'he'), ('app', 'appren'), ('job', 'all_work')):
                a = f(r[c])
                if n and a is not None:
                    o.append((r['school_urn'], r.get('new_la_code', ''), 'S', key, yr(r), a, n))
    return o, {}


def l_subj():
    T, N, M = collections.defaultdict(collections.Counter), {}, {}
    for r in rows('key-stage-4-institution-level-subject-entries-and-grades-undiscounted.csv'):
        if r['qualification_type'] == 'GCSE' and r['grade'] == 'Total exam entries' and 'ndependent' not in r['establishment_type_group'] and 'pecial' not in r['establishment_type_group']:
            u = r['school_urn']; N[u] = f(r['pupil_count']); M[u] = r.get('new_la_code', '')
            T[u][r['subject'] if r['subject'] not in ('Other Modern Languages', 'Social Studies', 'Art and Design') else r['subject_discount_group']] += f(r['number_achieving']) or 0
    return [], {'subj': {u: dict(c) for u, c in T.items()}, 'year11': N, 'subjla': M}


def l_places():
    o = []
    for r in rows('pl_capacity.txt'):
        a, b, v = f(r['places']), f(r['roll']), f(r['over'])
        if a and b is not None and r['phase'] in 'PS':
            o.append((r['urn'], r['la'], r['phase'], 'fill', int(r['year']), max(a - b + (v or 0), 0), a)); o.append((r['urn'], r['la'], r['phase'], '_over', int(r['year']), v or 0, 1))
            o.append((r['urn'], r['la'], r['phase'], '_roll', int(r['year']), b, 1))
    for r in rows('pl_offers.txt'):
        a, b = f(r['named1']), f(r['offered'])
        if a is not None and b and r['entry'] in 'R7':
            p = 'P' if r['entry'] == 'R' else 'S'
            o.append((r['urn'], '', p, 'first', int(r['year']), a, b))
            if a and (m := f(r['off1'])) is not None and b >= 10:
                o.append((r['urn'], '', p, 'met', int(r['year']), m, a))
    F = collections.defaultdict(dict)
    for r in rows('pl_forecasts.txt'):
        if r['level'] in ('E', 'L') and r['group'] == 'total' and r['pupils']:
            F[r['code']].setdefault(r['phase'], []).append([int(r['year']), int(float(r['pupils']))])
    return o, {'fore': {k: {p: sorted(v) for p, v in d.items()} for k, d in F.items()}}


def l_nff():
    T = '{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'; o, X, name = [], {}, None
    for ev, e in ET.iterparse(zipfile.ZipFile(os.path.join(D, 'nff.ods')).open('content.xml'), events=('start', 'end')):
        if ev == 'start' and e.tag == T + 'table':
            name = e.get(T + 'name')
        elif ev == 'end' and e.tag == T + 'table-row':
            if name == 'NFF_all_schools':
                c = []
                for x in e:
                    c += [''.join(x.itertext())] * min(int(x.get(T + 'number-columns-repeated') or 1), 30)
                if len(c) > 15 and re.fullmatch(r'\d{6}', c[4]) and (p := ph(c[6]) or ('S' if 'through' in c[6].lower() else None)):
                    a, b, share, d, t = (f(c[i]) for i in (8, 9, 10, 11, 12))
                    if d and t and share:
                        o.append((c[4], '', p, 'nff', 2026, t, d * share / 100))
                        if a and b and not c[7].strip() and share == 100:
                            o.append((c[4], '', p, 'nff', 2025, b, a))
                        X[c[4]] = [round(t), f(c[15])]
            e.clear()
        elif ev == 'end' and e.tag == T + 'table' and name == 'NFF_all_schools':
            break
    return o, {'nff': X}


def l_pp():
    import openpyxl
    o, X = [], {}
    for i, r in enumerate(openpyxl.load_workbook(os.path.join(D, 'pp.xlsx'), read_only=True)['All_Schools'].iter_rows(values_only=True)):
        if i < 2 or not r[0]:
            continue
        r = list(r)
        if len(r) > 18 and 'ainstream' in str(r[6]) and (n := f(r[8])):
            e = f(r[17]) or 0
            o.append((str(r[0]), '', 'P' if (f(r[9]) or 0) >= (f(r[13]) or 0) else 'S', 'ppp', 2026, e, n))
            if e >= 10:
                X[str(r[0])] = round(f(r[18]) or 0)
    return o, {'pp': X}


def l_held():
    o = []
    for r in csv.DictReader(open(os.path.join(RAW, 'ks4_years.csv'), encoding='utf-8-sig')):
        n, y = f(r['pupils']), int(r['year']) - 1
        for k in ('a8', 'em5'):
            if n and (v := f(r[k])) is not None:
                o.append((r['urn'], '', 'S', k, y, v * n, n))
    for r in csv.DictReader(open(os.path.join(RAW, 'ks2', 'ks2_schools.csv'), encoding='utf-8-sig')):
        for k, c, n, y in (('rwm', 'rwm', 'telig', 2025), ('rwm', 'rwm_25', 'telig_25', 2024), ('rwm', 'rwm_24', 'telig_24', 2023), ('read', 'read', 'telig', 2025), ('writ', 'writ', 'telig', 2025), ('mat', 'mat', 'telig', 2025)):
            v, m = f(r[c]), f(r[n])
            if v is not None and m:
                o.append((r['urn'], '', 'P', k, y, v * m, m))
    S = {r['urn']: r['phase'] for r in csv.DictReader(open(os.path.join(ATT, 'schools.csv'), encoding='utf-8-sig'))}
    for r in csv.DictReader(open(os.path.join(ATT, 'school_absence.csv'), encoding='utf-8-sig')):
        p = S.get(r['urn'])
        if p in ('P', 'S'):
            two = r['period'].endswith('AS'); y = int(r['period'][:4])
            a, b, c, d = f(r['missed']), f(r['poss']), f(r['pa_n']), f(r['enrol'])
            if b and d and a is not None and c is not None and d >= 10:
                o += [(r['urn'], '', p, 'abs2' if two else 'abs', y, a, b), (r['urn'], '', p, 'pa2' if two else 'pa', y, c, d)]
    return o, {}


def council():
    X = {}
    for lv in ('la-reserves.csv', 'la-spend.csv'):
        for r in rows(lv, 'cp1252'):
            ks = {k.lstrip('ï»¿'): v for k, v in r.items()}
            c = ks['new_la_code'] or ks['region_code'] or ks['country_code'] if ks['geographic_level'] != 'National' else 'E92000001'
            if ks['geographic_level'] == 'Regional':
                c = ks['region_code']
            p = {'Primary': 'P', 'Secondary': 'S'}.get(ks['school_phase'])
            if not p or not c.startswith('E'):
                continue
            d = X.setdefault(c, {}).setdefault(p, {})
            y = int(ks['time_period'][:4])
            if 'reserves' in lv:
                if (f(ks['number_schools']) or 0) >= 3:
                    d.setdefault('def', {})[y] = f(ks['pc_schools_with_deficit']); d.setdefault('res', {})[y] = f(ks['revenue_balance_as_pc_total_income']); d['n'] = int(f(ks['number_schools']))
            elif y == 2024 and (v := f(ks['expenditure_per_pupil'])) is not None:
                d.setdefault('sp', []).append([ks['expenditure_type'], ks['expenditure_description'], round(v)])
    return X


def main():
    A = {r['code']: r for r in csv.DictReader(open(os.path.join(ATT, 'areas.csv'), encoding='utf-8-sig'))}
    S = {r['urn']: r for r in csv.DictReader(open(os.path.join(ATT, 'schools.csv'), encoding='utf-8-sig'))}
    acc, X = {}, {}
    area = collections.defaultdict(lambda: [0, 0, 0])
    L = [l_ptr, l_size, l_turn, l_vac, l_sick, l_pay, l_exc, l_sen, l_p16, l_dest, l_subj, l_places, l_nff, l_pp, l_held]
    keep = os.path.join(D, 'read.pkl')          # the files as read, kept beside them: delete it to read them again
    if os.path.exists(keep) and '--read' not in sys.argv:
        with open(keep, 'rb') as h:
            got = pickle.load(h)
    else:
        with cf.ProcessPoolExecutor(6) as ex:
            got = [q.result() for q in [ex.submit(g) for g in L]]
        with open(keep, 'wb') as h:
            pickle.dump(got, h, 5)
    if got:
        for o, x in got:
            X.update(x)
            for u, la, p, k, y, a, b in o:
                if p and y >= 2014:          # ten years or so is enough for a line
                    d = acc.setdefault((u, p), {}); q = d.get((k, y))
                    d[(k, y)] = (a + q[0], b + q[1], la) if q else (a, b, la)          # two sites or streams under one number are added together
    # sickness days and unfilled posts need the teachers from the size file
    for m in acc.values():
        for (k, y), (a, b, la) in list(m.items()):
            if k == '_days' and (h := m.get(('_hc', y))):
                m[('sick', y)] = (a, h[0], la)
            if k == '_vac' and (h := m.get(('_hc', y))):
                m[('vac', y)] = (a, h[1], la)
    hist = {}
    for (u, p), m in acc.items():
        s = S.get(u)
        for (k, y), (a, b, la) in m.items():
            c = s['la'] if s and s['la'] in A else la if la in A else None
            for z in ((c, A[c]['region'], 'E92000001') if c else ('E92000001',)):
                t = area[(z, p, k, y)]; t[0] += a; t[1] += b; t[2] += 1

    def val(k, a, b):
        k0 = k.rstrip('2')
        return round(a / b * (100 if k0 in PCT else SCALE.get(k0, 1)), 2) if b else None
    small = collections.Counter()

    def own(k, a, b, m=None, y=None):
        """A school's own figure, or None where it rests on too few people."""
        n, d = RULE[k.rstrip('2')]
        ok = b >= d and a >= n
        if ok and k == 'susp':
            o = m.get(('once', y)); ok = bool(o) and o[0] >= 10
        if not ok:
            small[k] += 1
        return val(k, a, b) if ok else None

    def chain(u):
        o, seen = [u], {u}
        while len(o) < 4 and S.get(o[-1]) and re.fullmatch(r'\d{6}', S[o[-1]]['pred'] or '') and S[o[-1]]['pred'] not in seen:
            o.append(S[o[-1]]['pred']); seen.add(o[-1])
        return o
    NN = {}
    for fn in (os.path.join(RAW, 'ks4_model_v3.csv'), os.path.join(RAW, 'ks2', 'ks2_model.csv')):
        for r in csv.DictReader(open(fn, encoding='utf-8-sig')):
            if r['nn']:
                NN[r['urn']] = r['nn'].split()
    keys = [k for k in RULE if k != 'va'] + ['abs2', 'pa2']
    merged = {}
    for u, s in S.items():
        if s['open'] == '1' and s['phase'] in ('P', 'S'):
            m = {}
            for w in reversed(chain(u)):
                # a middle or all-through school the file puts in the other phase keeps its figures; places and offers come by phase already
                m.update({q: v for q, v in acc.get((w, 'S' if s['phase'] == 'P' else 'P'), {}).items() if q[0] not in ('fill', 'first', 'met', '_roll', '_over')})
                m.update(acc.get((w, s['phase']), {}))
            merged[u] = m
    last = {k: max(y for m in merged.values() for (q, y) in m if q == k) for k in keys}

    def head(m, k):
        """Count and base for the headline: the latest year, or three years added up for who stays."""
        ys = range(last[k] - 2, last[k] + 1) if k in POOL3 else (last[k],)
        t = [m[(k, y)] for y in ys if (k, y) in m]
        return (sum(x[0] for x in t), sum(x[1] for x in t)) if t else None
    H = {k: {u: h for u, m in merged.items() if (h := head(m, k))} for k in keys}
    out, spread = {}, collections.defaultdict(list)
    for u, m in merged.items():
        s = S[u]; r = {'n': s['name'], 'p': s['phase'], 'la': s['la'], 'v': {}, 't': {}}
        grp = [g for g in NN.get(u, []) if g in merged and S[g]['phase'] == s['phase']]
        r['k'] = len(grp)
        for k in keys:
            h = H[k].get(u)
            v = own(k, *h, m, last[k]) if h else None
            g = [H[k][x] for x in grp if x in H[k]] if h else []
            sim = val(k, sum(q[0] for q in g), sum(q[1] for q in g)) if len(g) >= 10 else None
            if v is not None or (h and sim is not None):
                r['v'][k] = [v, sim]
            if v is not None:
                spread[(k, s['phase'])].append(v)
            if k not in POOL3 and k not in ('sup', 'ehc', 'read', 'writ', 'mat', 'ppp', 'abs2', 'pa2'):
                t = {y: q for y in range(2014, 2027) if (k, y) in m and (q := own(k, *m[(k, y)][:2], m, y)) is not None}
                if len(t) > 1:
                    r['t'][k] = [min(t), [t.get(y) for y in range(min(t), max(t) + 1)]]
        w, n = X['needs'].get(u), X['roll'].get(u)
        if w and n:
            r['need'] = sorted(([k, round(c / n * 100, 1)] for k, c in w.items() if c >= 10), key=lambda q: -q[1])
            r['more'] = any(0 < c < 10 for c in w.values())
        if u in X['unit']:
            r['unit'] = X['unit'][u]
        if u in X['p16']:
            r['p16'] = X['p16'][u]
        if u in X['nff']:
            r['nff'] = X['nff'][u]
        if u in X['pp']:
            r['pp'] = X['pp'][u]
        pl = [(y, m[('fill', y)][1], m[('_roll', y)][0]) for y in range(2009, 2026) if ('fill', y) in m]
        if pl:
            r['pl'] = [pl[-1][0], round(pl[-1][1]), round(pl[-1][2])]
        if (o := m.get(('first', last['first']))):
            r['of'] = [round(o[1]), round(o[0]) if o[1] >= 10 else None]
        if u in X['subj']:
            n = X['year11'][u]
            if n and n >= 10:
                q = [g for g in grp if g in X['subj'] and X['year11'].get(g)]; N = sum(X['year11'][g] for g in q)
                r['subj'] = [[k, round(c / n * 100, 1), round(sum(X['subj'][g].get(k, 0) for g in q) / N * 100, 1) if len(q) >= 10 else None] for k, c in sorted(X['subj'][u].items(), key=lambda q: -q[1]) if c >= 10][:24]
        out[u] = r
    ar = {}
    for (z, p, k, y), (a, b, n) in area.items():
        if k[0] == '_' and k != '_roll' or n < 3 or k == 'first' or (k in ('perm', 'once', 'susp', 'he', 'app', 'job', 'sup', 'ehc', 'ppp') and a < 10):
            continue
        d = ar.setdefault(z, {}).setdefault(p, {}).setdefault(k, {})
        d[y] = round(a) if k == '_roll' else val(k, a, b)
    for z, d in ar.items():
        for p, m in d.items():
            for k in POOL3:
                if k in m:
                    t = [area[(z, p, k, y)] for y in range(last[k] - 2, last[k] + 1) if (z, p, k, y) in area]
                    m[k]['h'] = val(k, sum(q[0] for q in t), sum(q[1] for q in t))
    # needs and subjects pooled for areas
    P = collections.defaultdict(lambda: [collections.Counter(), 0]); Q = collections.defaultdict(lambda: [collections.Counter(), 0])
    for u, w in X['needs'].items():
        la, p = X['meta'][u]; la = S[u]['la'] if u in S and S[u]['la'] in A else la
        for z in ((la, A[la]['region'], 'E92000001') if la in A else ('E92000001',)):
            P[(z, p)][0].update(w)
    for u, n in X['roll'].items():
        la, p = X['meta'][u]; la = S[u]['la'] if u in S and S[u]['la'] in A else la
        for z in ((la, A[la]['region'], 'E92000001') if la in A else ('E92000001',)):
            P[(z, p)][1] += n
    for u, w in X['subj'].items():
        la = S[u]['la'] if u in S and S[u]['la'] in A else X['subjla'][u]
        for z in ((la, A[la]['region'], 'E92000001') if la in A else ('E92000001',)):
            Q[z][0].update(w); Q[z][1] += X['year11'][u] or 0
    for (z, p), (w, n) in P.items():
        if n and p in ar.get(z, {}):
            ar[z][p]['need'] = sorted(([k, round(c / n * 100, 2)] for k, c in w.items() if c >= 10), key=lambda q: -q[1])
    for z, (w, n) in Q.items():
        if n and 'S' in ar.get(z, {}):
            ar[z]['S']['subj'] = [[k, round(c / n * 100, 1)] for k, c in sorted(w.items(), key=lambda q: -q[1]) if c >= 10][:60]
    for z, d in X['fore'].items():
        for p, v in d.items():
            ar.get(z, {}).get(p, {})['fore'] = v
    for z, d in council().items():
        for p, v in d.items():
            if z in ar and p in ar[z]:
                ar[z][p]['cfr'] = v
    dist = {}
    for (k, p), v in spread.items():
        v.sort(); dist.setdefault(p, {})[k] = [round(v[min(len(v) - 1, int(len(v) * q))], 2) for q in (.02, .1, .25, .5, .75, .9, .98)] + [len(v)]
    os.makedirs(os.path.join(RAW, 'lens'), exist_ok=True)
    for n, o in (('schools', out), ('areas', {'area': ar, 'dist': dist, 'last': last, 'src': SOURCES, 'names': {k: [a['name'], a['level'], a['region']] for k, a in A.items()}})):
        with open(os.path.join(RAW, 'lens', n + '.json.gz'), 'wb') as h, gzip.GzipFile(fileobj=h, mode='wb', mtime=0, filename='') as g:
            g.write(json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode())
    print('schools', len(out), 'areas', len(ar), 'last', last, '\nheld back (small numbers)', dict(small))
    E = ar['E92000001']
    for p in 'PS':
        print(p, {k: (v.get('h') or v.get(last.get(k, max(v)))) for k, v in E[p].items() if isinstance(v, dict) and k != 'cfr' and k != '_roll'})


if __name__ == '__main__':
    main()

"""The questions behind "Educated Guess" (draw.py): every national pattern in the Explorers' data that can be drawn as one line.

Each question is worked out from the data at every build, answer included, so no answer can go out of date. Rules:
- National or regional patterns only. No school, trust, local authority or constituency; nothing about cause.
- Pooled rates are exact; 'typical' means the median school. A group of report cards needs 30 schools; no grade with fewer is shown.
- Penalty notices for holidays and for other absence are never added together; only the first is asked about.
- Keys are steady: the calendar (data/raw/draw_schedule.csv) and visitors' links use them.

A question: k key, f family, q question, how what to draw, x labels, v values, g points given, u unit, w the unit of a gap,
d decimals, e what the foot shows, n note, s source, l link, c its words, kind how the answer is told (draw.py, which also adds
the scale and the scoring). Families in BARS are drawn as bars to be set one by one. A question of kind 'gap' is a list of places,
groups or subjects in alphabetical order with one figure, m, left out to be guessed; the order must never hint at it.
"""
import collections
import datetime
import re
import statistics

import findings as F

med, yr, day, rows, J = statistics.median, F.yr, F.day, F.rows, F.J
PH, ENG = {'P': 'primary', 'S': 'secondary', 'X': 'special'}, F.ENG
Q = []
BARS = {'spread', 'grades', 'cards', 'words', 'curriculum'}
SES = 'A session is half a school day.'
MEAN = {'abs': ('absence', 'the share of school sessions missed', SES),
        'unauth': ('unauthorised absence', 'the share of school sessions missed without leave', SES + ' Unauthorised absence is absence the school has not given leave for.'),
        'pa': ('persistent absence', 'the share of pupils who miss a tenth or more of sessions', SES),
        'sev': ('severe absence', 'the share of pupils who miss half or more of sessions', SES),
        'ill': ('absence for illness', 'the share of school sessions missed for illness', SES),
        'hol': ('unauthorised holiday absence', 'the share of school sessions missed for a holiday without leave', SES)}
COL = {'abs': 0, 'unauth': 1, 'pa': 2, 'sev': 4}
PCT, PP = '%', 'percentage points'
ALONE = 'Nothing else is held constant.'
BACK = 'Schools in the DfE’s latest release, followed back through earlier years.'
GAP = 'No figures were published for 2019/20, so your line is not measured there. 2020/21 was a year of partial school closures.'
A8 = 'Attainment 8 is a score out of 90 for a pupil’s grades across eight GCSE-level slots.'
K4SRC = 'DfE, Key stage 4 performance 2025/26 (provisional), published 28 October 2026'
K2SRC = f"DfE, Key stage 2 attainment 2025/26 (revised), version of {day(J('data/raw/ks2/ks2_release.json')['performance']['published'])}"
CENSUS = '; school census, January 2026'
GSH = {'Exceptional': 'Exceptional', 'Strong standard': 'Strong', 'Expected standard': 'Expected', 'Needs attention': 'Needs att.', 'Urgent improvement': 'Urgent'}


def cap(s):
    return s[0].upper() + s[1:]


def slug(s):
    return re.sub('[^a-z]+', '-', s.lower()).strip('-')


def num(r, k):
    return float(r[k]) if re.fullmatch(r'-?\d+(\.\d+)?', str(r.get(k) or '')) else None


def fifths(o, val):
    return [val(o[len(o) * i // 5:len(o) * (i + 1) // 5]) for i in range(5)]


def KS2():
    return [r for r in rows('data/raw/ks2/ks2_schools.csv') if (num(r, 'telig') or 0) >= 11]


def add(k, f, q, how, x, v, src, link, cta, note='', g=1, u=PCT, w=PP, d=1, e='', kind='group'):
    assert not any(z['k'] == k for z in Q), 'draw: two questions with the key ' + k
    assert len(x) == len(v) and v[g - 1] is not None and v[-1] is not None, 'draw: no figure at an end of ' + k
    Q.append({'k': k, 'f': f, 'q': q, 'how': how, 'x': x, 'v': v, 'g': g, 'u': u, 'w': w, 'd': d, 'e': e, 'n': note, 's': src, 'l': link, 'c': cta, 'kind': kind})


def over_time(B, T, G):
    last, P = B['fy_last'], '/attendance/patterns/?tab=time'
    src = f"DfE, Absence rates by school level, {yr(last)}, published {day(B['release']['full_year']['published'])}"
    years = [str(y) for y in range(2013, int(last) + 1)]
    g, ix = years.index('2018') + 1, {y: n for n, y in enumerate(T['fy'])}

    def line(k, f, q, is_, v, link, cta, note, more='', **kw):
        add(k, f, q, f'The line shows {is_} up to 2018/19. Draw the rest, to {yr(last)}.', [yr(y) for y in years], v, src + more, link, cta, f'{note} {GAP}', g, kind='time', **kw)
    for p in 'PSX':
        for m, i in COL.items():
            E, (w, is_, what) = B['bench']['E'][p], MEAN[m]
            line('absence' if (p, m) == ('S', 'abs') else f'time-{p}-{m}', 'time', f'What has happened to {w} in {PH[p]} schools since 2018/19?', is_, [E[y][i] / 100 if y in E else None for y in years], P, 'See absence over time',
                 f'State-funded {PH[p]} schools in England. {what}')
    for p, m in (('P', 'pa'), ('S', 'pa'), ('S', 'sev'), ('S', 'abs')):
        R = T['gradient'][p]['rate']
        line(f'gap-{p}-{m}', 'gap', f'What has happened to the gap in {MEAN[m][0]} between the {PH[p]} schools with the most and the fewest pupils eligible for free school meals?', 'the gap, in percentage points,',
             [(R[4][ix[y]][COL[m]] - R[0][ix[y]][COL[m]]) / 100 if y in ix else None for y in years], P, 'See absence over time',
             f'The fifth of {PH[p]} schools with the most eligible pupils against the fifth with the fewest, grouped by their share today. {cap(MEAN[m][0])} is {MEAN[m][1]}. {SES} {BACK}', u='', more=CENSUS)
    for p, m in (('P', 'abs'), ('S', 'pa')):
        for n, r in T['regions'][p].items():
            line(f'region-{p}-{m}-{slug(n)}', 'region', f'What has happened to {MEAN[m][0]} in {PH[p]} schools in {F.rn(n)} since 2018/19?', MEAN[m][1], [r[ix[y]][COL[m]] / 100 if y in ix else None for y in years],
                 '/attendance/patterns/?tab=regions', 'Compare the regions', f'State-funded {PH[p]} schools. {SES} {BACK}')
    per = G['release']          # pupil groups: two terms of each year
    src = f"DfE, {per['title']}, {per['release'][-7:]}, published {day(per['published'])}"
    years = [str(y) for y in range(2016, int(G['periods'][-1][:4]) + 1)]
    g, last = years.index('2018') + 1, years[-1]
    who = {'fsm': 'pupils eligible for free school meals', 'nfsm': 'pupils not eligible for free school meals', 'sen': 'pupils on SEN support', 'ehcp': 'pupils with an education, health and care plan', 'nosen': 'pupils with no identified SEN'}
    for p in 'PS':
        for k, w in who.items():
            for i, m in ((0, 'abs'), (1, 'pa')):
                E = G['england'][p][k]
                line(f'group-{p}-{k}-{m}', 'groups', f'What has happened to {MEAN[m][0]} among {w} in {PH[p]} schools since 2018/19?', MEAN[m][1], [E[y + 'AS'][i] / 100 if E.get(y + 'AS') else None for y in years],
                     f"/attendance/group/?k=a&id=E08000025&tab=pupils&g={k if k in ('fsm', 'sen', 'ehcp') else 'fsm'}&phase={p}", 'See pupil groups, with Birmingham as an example', f'England, autumn and spring terms of each year. {SES}')


def in_year():
    P = J('site/attendance/data/pulse.json')
    y0 = P['years'][-2]
    src = f'DfE, Pupil attendance in schools, {yr(y0)}, published {day(P['release']['published'])}; school days added up'
    kept = {p: s for p, s in F.kept_days(y0).items()}          # not every day the Explorer shows: see build_attendance.full_days
    raw = [r for r in rows(f'data/raw/attendance/pulse_{y0}.csv') if r['code'] == ENG]
    begin = min(r['date'] for r in raw)          # the data starts a few days into term
    few = 'Days with fewer than four-fifths of the usual sessions are left out'
    DROP = {'P': few + '.', 'X': few + '.', 'S': few + ': for secondary schools that is most of late June and July, after Year 11 leave.'}
    for p in 'PSX':
        for m, col in (('abs', 'abs'), ('ill', 'ill'), ('hol', 'hol_u'), ('unauth', 'unauth')):
            wd, mo = collections.defaultdict(lambda: [0, 0, 0]), collections.defaultdict(lambda: [0, 0, 0])
            for r in raw:
                i = datetime.date.fromisoformat(r['date']).weekday()
                if r['phase'] == p and r['date'] in kept[p] and i < 5 and int(r['poss'] or 0):
                    for t in (wd[i], mo[r['date'][:7]]):
                        t[0] += int(r[col] or 0)
                        t[1] += int(r['poss'])
                        t[2] += 1
            w, is_, what = MEAN[m]
            link, note = f'/attendance/areas/?tab=weeks#area={ENG}&phase={p}', f'State-funded {PH[p]} schools in England, {yr(y0)}, from {day(begin)}. {what} ' + DROP[p]
            v = [100 * wd[i][0] / wd[i][1] for i in range(5)]
            add(f'weekday-{p}-{m}', 'weekday', f'How does {w} in {PH[p]} schools change through the week?', f'The point is Monday: {is_}. Draw Tuesday to Friday.', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], v, src, link, 'See the school week, day by day', note,
                d=2 if max(v) < 1.5 else 1, e=f'Day of the week, {yr(y0)}', kind='week')
            ks = [k for k in sorted(mo) if mo[k][2] >= 5]
            while mo[ks[-1]][2] < .7 * len({r['date'] for r in raw if r['phase'] == p and r['date'][:7] == ks[-1]}):          # a last month with too many days left out
                ks.pop()
            v = [100 * mo[k][0] / mo[k][1] for k in ks]
            name = lambda k: F.MONTHS[int(k[5:]) - 1]
            if m != 'unauth':
                add(f'month-{p}-{m}', 'month', f'How does {w} in {PH[p]} schools change through the school year?', f'The point is {name(ks[0])} {ks[0][:4]}: {is_}. Draw the months that follow, to {name(ks[-1])}.', [name(k)[:3] for k in ks], v, src, link,
                    'See the school year, week by week', note, d=2 if max(v) < 1.5 else 1, e=f'Month, {yr(y0)}', kind='week')


def by_intake(B, T, two):
    last, U = B['fy_last'], '/attendance/patterns/?tab=overview'
    src = f"DfE, Absence rates by school level, {yr(last)}, published {day(B['release']['full_year']['published'])}"
    j = T['fy'].index(last)
    for p in 'PS':
        for m, i in COL.items():
            w, is_, what = MEAN[m]
            add('meals' if (p, m) == ('S', 'abs') else f'fsm-{p}-{m}', 'intake', f'How does {w} change as more of a {PH[p]} school’s pupils are eligible for free school meals?',
                f'{cap(PH[p])} schools are in five equal groups, from the fewest eligible pupils to the most. The first is given: {is_}. Draw the other four.', ['Fewest', '2nd', '3rd', '4th', 'Most'], [r[j][i] / 100 for r in T['gradient'][p]['rate']], src + CENSUS, U, 'Explore the pattern',
                f'State-funded {PH[p]} schools in England, {yr(last)}, grouped by their share of eligible pupils today. The figure is for all pupils in each group of schools, not only those eligible. {what} {ALONE}', e='Pupils eligible for free school meals')
    assert B['latest'] == '2025AS', 'draw: a new two-term release; change the period named in draw_bank.py and in findings.py'
    ph = {r['urn']: r['phase'] for r in rows('data/raw/attendance/schools.csv') if r['open'] == '1'}
    cx = {r['urn']: r for r in rows('data/raw/attendance/school_context.csv')}
    A = {r['urn']: r for r in rows('data/raw/attendance/school_absence.csv') if r['period'] == '2025AS' and r['urn'] in ph and int(r['enrol'] or 0) >= 10}
    FM, by = ('Fewest', 'Most'), 'share of those pupils'
    FS = {'pupils': ('as schools get larger', 'Pupils on roll', ('Smallest', 'Largest'), 'size'), 'eal_pct': ('as more of a school’s pupils have a first language other than English', 'Pupils with English as an additional language', FM, by),
          'sen_pct': ('as more of a school’s pupils are on SEN support', 'Pupils on SEN support', FM, by), 'ehcp_pct': ('as more of a school’s pupils have an education, health and care plan', 'Pupils with an EHC plan', FM, by)}
    for p in 'PS':
        for f, (q, e, (a, z), b) in FS.items():
            o = sorted((u for u in A if u in cx and ph[u] == p and cx[u][f] != ''), key=lambda u: (float(cx[u][f]), u))
            for m, n, dn in (('abs', 'missed', 'poss'), ('pa', 'pa_n', 'enrol')):
                v = fifths(o, lambda us: 100 * sum(int(A[u][n] or 0) for u in us) / sum(int(A[u][dn] or 0) for u in us))
                add(f"ctx-{p}-{f.replace('_pct', '')}-{m}", 'intake', f'How does {MEAN[m][0]} in {PH[p]} schools change {q}?', f'{cap(PH[p])} schools are in five equal groups, by {b}. The first is given: {MEAN[m][1]}. Draw the other four.', [a, '2nd', '3rd', '4th', z], v,
                    two + CENSUS, U, 'Plot it yourself', f'State-funded {PH[p]} schools in England in the DfE’s latest release, autumn and spring terms of 2025/26. The figure is for all pupils in each group of schools. {SES} {ALONE}', e=e)
    return {p: [A[u] for u in A if ph[u] == p] for p in 'PS'}


def spread(A, two, ks4):
    """How schools are spread: the share of schools in each band."""
    def bands(k, q, e, vals, cuts, unit, src, link, cta, note):
        lab = [f'<{cuts[0]}'] + [f'{a}–{b}' for a, b in zip(cuts, cuts[1:])] + [f'{cuts[-1]}+']
        n = [0] * len(lab)
        for x in vals:
            n[sum(x >= c for c in cuts)] += 1
        add(k, 'spread', q, f'Every school is in one band. The first is given: the share of schools under {cuts[0]}{unit}. Draw the share of schools in each of the others.', lab, [100 * x / len(vals) for x in n], src, link, cta,
            f'{len(vals):,} {note} Each band runs from its first figure to just below its second.', e=e, kind='spread')
    T = '/attendance/patterns/?tab=time'
    for p, ca, cp in (('P', (3, 4, 5, 6, 7), (5, 10, 15, 20, 25)), ('S', (5, 6, 7, 8, 9, 10), (10, 15, 20, 25, 30, 35))):
        where = f'state-funded {PH[p]} schools in England in the DfE’s latest release, autumn and spring terms of 2025/26.'
        bands(f'spread-{p}-abs', f'How are {PH[p]} schools spread by absence?', '% of sessions missed', [100 * int(r['missed']) / int(r['poss']) for r in A[p] if int(r['poss'] or 0)], ca, '%', two, T, 'See how schools spread', where)
        bands(f'spread-{p}-pa', f'How are {PH[p]} schools spread by persistent absence?', '% of pupils persistently absent', [100 * int(r['pa_n'] or 0) / int(r['enrol']) for r in A[p]], cp, '%', two, T, 'See how schools spread',
              where + ' A pupil is persistently absent who misses a tenth or more of sessions.')
    X, cta, n4 = '/explorer/explore/', 'Explore every secondary school', 'secondary schools in England, 2025/26 provisional; selective schools are included.'
    some = lambda S, k: [x for x in (num(r, k) for r in S) if x is not None]
    bands('spread-a8', 'How are secondary schools spread by Attainment 8?', 'Attainment 8', some(ks4, 'a8'), (30, 35, 40, 45, 50, 55, 60), '', K4SRC, X, cta, f'{n4} {A8}')
    bands('spread-em5', 'How are secondary schools spread by the share of pupils with grade 5 or above in English and maths?', '% of pupils', some(ks4, 'em5'), (20, 30, 40, 50, 60, 70), '%', K4SRC, X + 'em5/', cta, n4)
    bands('spread-rwm', 'How are primary schools spread by the share of pupils meeting the expected standard in reading, writing and maths?', '% of pupils', some(KS2(), 'rwm'), (40, 50, 60, 70, 80, 90), '%', K2SRC, '/explorer/', 'Find a primary school',
          'state-funded schools in England with 11 or more Year 6 pupils, 2025/26.')


def results(ks4):
    X, FM, by = '/explorer/explore/', ('Fewest', 'Most'), 'share of those pupils'
    M = {'a8': ('Attainment 8', '', 'points', A8, ''), 'em5': ('the share of pupils with grade 5 or above in English and maths', PCT, PP, '', 'em5/'), 'dis_a8': ('Attainment 8 for disadvantaged pupils', '', 'points', A8, 'dis_a8/')}
    C = {'dis_pct': ('as more of a secondary school’s GCSE year group is disadvantaged', 'Disadvantaged pupils in the GCSE year group', FM, by), 'eal_school': ('as more of a secondary school’s pupils have a first language other than English', 'Pupils with English as an additional language', FM, by),
         'sensup_pct': ('as more of a secondary school’s pupils are on SEN support', 'Pupils on SEN support', FM, by), 'ehc_pct': ('as more of a secondary school’s pupils have an EHC plan', 'Pupils with an EHC plan', FM, by),
         'nor': ('as secondary schools get larger', 'Pupils on roll', ('Smallest', 'Largest'), 'size')}
    few = 'Schools with no published figure for disadvantaged pupils are left out.'
    for c, (q, e, (a, z), b) in C.items():
        for m, (w, u, gw, note, path) in M.items():
            o = sorted((r for r in ks4 if num(r, m) is not None and num(r, c) is not None), key=lambda r: (num(r, c), r['urn']))
            add('results' if (c, m) == ('dis_pct', 'a8') else f"ks4-{c.split('_')[0]}-{m.replace('_', '')}", 'results', f'How does {w} change {q}?', f'Secondary schools are in five equal groups, by {b}. The first is given. Draw {w} at the typical school in the other four.',
                [a, '2nd', '3rd', '4th', z], fifths(o, lambda S: med([num(r, m) for r in S])), K4SRC, X + path, 'Explore every secondary school',
                f'{len(o):,} secondary schools in England, 2025/26 provisional; selective schools are included. The typical school is the middle one of its group. {few if m == "dis_a8" else ""} {note} {ALONE}'.replace('  ', ' ').replace('  ', ' '), u=u, w=gw, e=e)
    cx = {r['ks2_urn'] or r['urn']: r for r in rows('data/raw/ks2/ks2_model.csv')}          # join on the number its results carry
    S = [r for r in KS2() if r['urn'] in cx]
    STD = {'rwm': 'the expected standard in reading, writing and maths', 'read': 'the expected standard in reading', 'mat': 'the expected standard in maths', 'writ': 'the expected standard in writing', 'rwm_hi': 'the higher standard in reading, writing and maths'}
    C = {'fsm': ('as more of a primary school’s pupils are eligible for free school meals', 'Pupils eligible for free school meals', FM, by, STD), 'eal': ('as more of a primary school’s pupils have a first language other than English', 'Pupils with English as an additional language', FM, by, STD),
         'sen': ('as more of a primary school’s pupils are on SEN support', 'Pupils on SEN support', FM, by, ('rwm', 'rwm_hi')), 'pupils': ('as primary schools get larger', 'Pupils on roll', ('Smallest', 'Largest'), 'size', ('rwm', 'rwm_hi'))}
    for c, (q, e, (a, z), b, ms) in C.items():
        for m in ms:
            o = sorted((r for r in S if num(r, m) is not None and num(cx[r['urn']], c) is not None), key=lambda r: (num(cx[r['urn']], c), r['urn']))
            add(f"ks2-{c}-{m.replace('_', '')}", 'primary', f'How does the share of pupils meeting {STD[m]} change {q}?', f'Primary schools are in five equal groups, by {b}. The first is given. Draw the share at the typical school in the other four.', [a, '2nd', '3rd', '4th', z],
                fifths(o, lambda g: med([num(r, m) for r in g])), K2SRC + CENSUS, '/explorer/', 'Find a primary school', f'{len(o):,} state-funded schools in England with 11 or more Year 6 pupils and census figures. Results are for 2025/26 and the groups are by the January 2026 census. The typical school is the middle one of its group. {ALONE}', d=0, e=e)


def grades(rc, ks4, T, two):
    to = max(r['insp_date'] for r in rc if r.get('insp_date'))
    last = max(r['insp_date'] for r in rc if r.get('insp_date') and str(r.get('idaci_q') or '').split('.')[0] in '12345' and r.get('idaci_q'))
    src = f'Ofsted report cards, inspections to {day(last)}; the Explorer’s own count'
    for ph in ('Primary', 'Secondary'):
        S, sec = [r for r in rc if r['phase'] == ph], ph == 'Secondary'
        for k, a in F.GA.items():
            c = [[r for r in S if str(r.get('idaci_q') or '').split('.')[0] == str(i) and r.get(k) in F.GN] for i in range(1, 6)]
            for tag, hit, w in (('up', F.UP, 'Strong standard or Exceptional'), ('low', F.LOW, 'below Expected standard')):
                h = [sum(r[k] in hit for r in x) for x in c]
                if min(map(len, c)) >= 30 and min(h) >= 10:
                    add(f'cards-{ph[0]}-{k[2:]}-{tag}', 'cards', f'How does the share of {ph.lower()} schools graded {w} for {a} change with deprivation?', 'Schools with a report card are in five groups, by the neighbourhoods their pupils live in, from the least deprived to the most. The first is given. Draw the other four.',
                        ['Least', '2nd', '3rd', '4th', 'Most'], [100 * x / len(y) for x, y in zip(h, c)], src + '; deprivation of the neighbourhoods pupils live in (IDACI)', '/explorer/areas/#context' if sec else '/explorer/week/', 'Look at grades in context' if sec else 'See report cards by phase and grade',
                        f'{sum(map(len, c)):,} {ph.lower()} schools with a report card and a deprivation figure. Newer cards are counted once Ofsted publishes that figure for them. {ALONE}', d=0, e='Deprivation where pupils live')
    for p in 'PS':
        for m in ('abs', 'pa'):
            g = [(n, x[m][1] / 100) for n, x in zip(F.GN, T['grades'][p]) if m in x and x['n'] >= 30]
            if len(g) >= 3:
                add(f'grade-{p}-{m}', 'grades', f'How does {MEAN[m][0]} at the typical {PH[p]} school differ by its Ofsted grade for attendance and behaviour?', f'The first grade is given: {MEAN[m][1]}. Draw the rest.', [GSH[n] for n, _ in g], [v for _, v in g], f"{two}; Ofsted grades to {day(T['grades_to'])}",
                    '/attendance/patterns/?tab=overview', 'See the spread in each grade', f'State-funded {PH[p]} schools in England with a report card. Grades given to fewer than 30 schools are left out. The grade covers behaviour too, and inspectors see absence figures, usually earlier ones. {SES} {ALONE}', e='Grade for attendance and behaviour')
    ks2 = {r['urn']: num(r, 'rwm') for r in KS2()}
    for k, a in F.GA.items():
        for ph, R, get, w, kw, s, n in (('Secondary', ks4, lambda r: num(r, 'a8'), 'Attainment 8', dict(u='', w='points', d=1), K4SRC, ' ' + A8), ('Primary', rc, lambda r: ks2.get(r['urn']), 'the share of pupils meeting the expected standard in reading, writing and maths', dict(d=0), K2SRC, '')):
            D = collections.defaultdict(list)
            for r in R:
                if r.get(k) in F.GN and get(r) is not None and (ph == 'Secondary' or r['phase'] == ph):
                    D[r[k]].append(get(r))
            g = [(x, med(D[x])) for x in F.GN if len(D[x]) >= 30]
            if len(g) >= 3:
                add(f'bygrade-{ph[0]}-{k[2:]}', 'grades', f'How does {w} at the typical {ph.lower()} school differ by its Ofsted grade for {a}?', 'The first grade is given. Draw the rest.', [GSH[x] for x, _ in g], [v for _, v in g], f'{s}; Ofsted grades to {day(to)}',
                    '/explorer/areas/' if ph == 'Secondary' else '/explorer/week/', 'See report cards area by area' if ph == 'Secondary' else 'See report cards by phase and grade',
                    f'{sum(len(D[x]) for x, _ in g):,} {ph.lower()} schools in England with a report card and results. Grades given to fewer than 30 schools are left out. Inspectors see published results, usually an earlier year’s.{n} {ALONE}', e=f'Grade for {a}', **kw)


def asked_next():
    """How often each theme comes up in a report card's next steps, by its lowest grade: the figures are the findings' own."""
    for f in F.F:
        if f['k'].startswith('next-grade-') and len(f['v']) == 4:
            t = f['k'][11:]
            add('next-' + t.replace('_', '-'), 'words', f'How often are schools asked to work on {F.NEXT[t]}, by the lowest grade on their report card?', 'The first bar is schools whose lowest grade is Strong standard: the share of their reports where it comes up in the next steps. Draw the other three.',
                [GSH[r[0]] for r in f['v']], [r[1] for r in f['v']], f['s'], f['u'], f['c'], 'Counts reports with at least one next step. Reports with a lower lowest grade carry more next steps, so most themes come up more often. Themes are found by published lists of words, so a few will be missed or counted loosely.', d=0, e='Lowest grade on the report card')


def curriculum():
    C, I = J('site/curriculum/data/change.json'), J('site/curriculum/data/index.json')
    src = f"Draft national curriculum (2028), version {I['draft']['release']} of {day(I['draft']['commit_date'])}"
    for s in C['subjects']:
        ks = [k for k in ('KS1', 'KS2', 'KS3', 'KS4') if k in s['stages']]
        if s['key'] == 'rshe' or len(ks) < 3:
            continue
        nm = s['name'] if s['name'] == 'English' else s['name'][0].lower() + s['name'][1:]
        add(f"words-{s['key']}", 'curriculum', f'How long is the draft national curriculum for {nm} at each key stage?', f"The first bar is key stage 1: the number of words in its statutory statements. Draw the other {'three' if len(ks) == 4 else 'two'}.", ['KS' + k[2] for k in ks], [s['stages'][k]['dw'] for k in ks], src,
            f"/curriculum/?s={s['key']}", f'Open {nm} in the Curriculum Explorer', 'Words in the draft’s statutory statements. Key stages differ in length: two years, four, three and two.' + {'english': ' Drama is counted with English at key stage 3.', 'design-and-technology': ' Food and nutrition is counted with design and technology.'}.get(s['key'], ''), u='', w='words', d=0, e='Key stage', kind='week')


def missing(B, T, G, ks4, two):
    """Guess the missing value: every bar is there but one."""
    def gap(k, q, how, rows_, miss, src, link, cta, note, **kw):
        o = sorted(rows_, key=lambda z: z[0].lower())
        add('gap1-' + k, 'missing', q, how, [x for x, _ in o], [v for _, v in o], src, link, cta, note, kind='gap', **kw)
        Q[-1]['m'] = [x for x, _ in o].index(miss)
    last = B['fy_last']
    j, full = T['fy'].index(last), f"DfE, Absence rates by school level, {yr(last)}, published {day(B['release']['full_year']['published'])}"
    for p, m, miss in (('S', 'pa', 'London'), ('S', 'sev', 'London'), ('S', 'abs', 'London'), ('P', 'pa', 'South West')):
        gap(f'{p}-{m}-{slug(miss)}', f'What is {MEAN[m][0]} in {PH[p]} schools in {F.rn(miss)}?', f'The other regions are shown: {MEAN[m][1]}, {yr(last)}. Set the bar for {F.rn(miss)}.', [(n, r[j][COL[m]] / 100) for n, r in T['regions'][p].items() if n != 'England'], miss, full,
            '/attendance/patterns/?tab=regions', 'Compare the regions', f'State-funded {PH[p]} schools in the DfE’s latest release. {SES}')
    for m, miss, w, u, gw, note in (('a8', 'London', 'Attainment 8', '', 'points', A8), ('em5', 'London', 'the share of pupils with grade 5 or above in English and maths', PCT, PP, ''), ('dis_a8', 'London', 'Attainment 8 for disadvantaged pupils', '', 'points', A8),
                                    ('eal_school', 'London', 'the share of pupils with a first language other than English', PCT, PP, '')):
        D = collections.defaultdict(list)
        for x in ks4:
            if x['region'] and num(x, m) is not None:
                D[x['region']].append(num(x, m))
        gap(f"ks4-{m.replace('_', '')}-{slug(miss)}", f'What is {w} at the typical secondary school in {F.rn(miss)}?', f'The other regions are shown. Set the bar for {F.rn(miss)}.', [(n, med(v)) for n, v in D.items()], miss, K4SRC, '/explorer/explore/' + {'em5': 'em5/', 'dis_a8': 'dis_a8/'}.get(m, ''),
            'Explore every secondary school', f'{sum(map(len, D.values())):,} secondary schools, 2025/26 provisional; selective schools are included. The typical school is the middle one of its region. {note}'.strip(), u=u, w=gw)
    L = J('site/explorer/verbatim/data/language.json')
    ok = [v['theme'] for v in L['themes']['validation'] if not v['warn'] and v['theme'] in F.NEXT]
    val = {t[3]: 100 * t[6] for t in L['themes']['rows'] if tuple(t[:3]) == ('all reports', 'All phases', 'All') and isinstance(t[6], float)}
    S = {'teaching_quality': 'Teaching', 'assessment': 'Checking and gaps', 'foundational': 'Reading, writing, number', 'send': 'SEND', 'disadvantage': 'Disadvantaged pupils', 'attendance': 'Attendance', 'behaviour': 'Behaviour', 'leadership': 'Leadership', 'staff_development': 'Staff training', 'parents_partnerships': 'Parents and partners'}
    for miss in ('teaching_quality', 'attendance', 'behaviour'):
        if miss in ok:
            gap('next-' + miss.replace('_', '-'), f'How often are schools asked to work on {F.NEXT[miss]}?', 'Each bar is the share of report cards whose next steps mention a theme. Set the one that is missing.', [(S[k], val[k]) for k in ok], S[miss],
                f"Ofsted, {F.n0(L['summary']['reports'])} report cards published to {day(L['summary']['cutoff'])}; the Explorer’s own count", '/explorer/verbatim/#nextsteps', 'See what schools are asked to do next', 'Counts reports with at least one next step. Themes are found by published lists of words, so a few will be missed or counted loosely.', d=0)
    C, I = J('site/curriculum/data/change.json'), J('site/curriculum/data/index.json')
    O = [(x['name'], x['stages']['all']['dw']) for x in C['subjects'] if x['key'] != 'rshe']
    for miss in ('Science', 'Music', 'Physical education'):
        gap('words-' + slug(miss), f'How long is the draft national curriculum for {miss[0].lower() + miss[1:]}?', 'Each bar is the number of words in a subject’s statutory statements, all key stages together. Set the one that is missing.', O, miss, f"Draft national curriculum (2028), version {I['draft']['release']} of {day(I['draft']['commit_date'])}",
            f"/curriculum/?s={slug(miss)}", 'Open it in the Curriculum Explorer', 'Some subjects are not taught at every key stage. Vocabulary lists and phonics are left out, and a statement shared by the three sciences is counted once. Drama is counted with English, and food and nutrition with design and technology. Relationships, sex and health education is left out.', u='', w='words', d=0)
    per, y = G['release'], G['periods'][-1]
    who = {'fsm': 'Free school meals', 'nfsm': 'No free school meals', 'sen': 'SEN support', 'ehcp': 'EHC plan', 'nosen': 'No identified SEN'}
    say_ = {'fsm': 'pupils eligible for free school meals', 'ehcp': 'pupils with an education, health and care plan'}
    for p in 'PS':
        for k in say_:
            gap(f'group-{p}-{k}', f'What is persistent absence among {say_[k]} in {PH[p]} schools?', f"The other groups are shown: {MEAN['pa'][1]}, {yr(y[:4])}. Set the one that is missing.", [(n, G['england'][p][g][y][1] / 100) for g, n in who.items()], who[k],
                f"DfE, {per['title']}, {per['release'][-7:]}, published {day(per['published'])}", f'/attendance/group/?k=a&id=E08000025&tab=pupils&g={k}&phase={p}', 'See pupil groups, with Birmingham as an example', f'England, autumn and spring terms. A pupil can be in more than one group. {SES}')


def fines():
    P = J('site/attendance/data/prm.json')
    last, c, e = str(P['latest']), P['cols'], P['areas'][ENG]['y']
    years = [str(y) for y in range(2013, int(last) + 1)]
    Y = {y: dict(zip(c, e[y])) for y in years if y in e}
    v = [1000 * Y[y]['hols'] / Y[y]['enrol'] if y in Y and Y[y].get('hols') and Y[y].get('enrol') else None for y in years]
    f = next(i for i, x in enumerate(v) if x is not None)
    if '2018' in years[f:]:
        add('fines-hol', 'fines', 'What has happened to penalty notices for term-time holidays since 2018/19?', f'The line shows notices for every 1,000 pupils in England up to 2018/19. Draw the rest, to {yr(last)}.', [yr(y) for y in years[f:]], v[f:],
            f"DfE, Parental responsibility measures, {yr(last)}, published {day(P['published'])}", '/attendance/patterns/?tab=regions', 'See the regions', f'Penalty notices issued for holidays in term time. A family can receive more than one. {GAP}', years[f:].index('2018') + 1, u='',
            w='notices for every 1,000 pupils', d=0, kind='time')


def build(ks4, rc):
    Q.clear()
    B, T, G = [J(f'site/attendance/data/{x}.json') for x in ('bench', 'patterns', 'pg')]
    R = B['release']['autumn_spring']
    two = f"DfE, Absence by school, {R['release'][0].lower() + R['release'][1:]}, published {day(R['published'])}"
    over_time(B, T, G)
    in_year()
    spread(by_intake(B, T, two), two, ks4)
    results(ks4)
    grades(rc, ks4, T, two)
    asked_next()
    curriculum()
    missing(B, T, G, ks4, two)
    fines()
    return Q

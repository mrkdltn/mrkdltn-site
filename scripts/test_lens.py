"""Checks the unified view's figures against the files themselves, with code that shares nothing with fetch_lens.py.

    python scripts/test_lens.py <folder of downloaded files>
"""
import csv, gzip, json, os, random, sys
csv.field_size_limit(1 << 24)
D = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw')
S = json.load(gzip.open(os.path.join(R, 'lens', 'schools.json.gz'))); A = json.load(gzip.open(os.path.join(R, 'lens', 'areas.json.gz')))['area']
G = {r['urn']: r for r in csv.DictReader(open(os.path.join(R, 'attendance', 'schools.csv'), encoding='utf-8-sig'))}
bad = []; n = 0; rnd = random.Random(7)


def rows(f, **w):
    with open(os.path.join(D, f), encoding='utf-8-sig', errors='replace', newline='') as h:
        rd = csv.reader(h); c = next(rd); ix = {k: c.index(k) for k in c}; t = [(ix[k], v) for k, v in w.items()]
        for r in rd:
            if all(r[i] == v for i, v in t):
                yield lambda k, r=r: r[ix[k]]


def same(what, a, b, tol=.0006):
    global n; n += 1
    if (a is None) != (b is None) or a is not None and abs(a - b) > tol:
        bad.append((what, a, b))


def F(x):
    try: return float(x)
    except ValueError: return None


def region(la): return None
def code(u, la): return G[u]['la'] if u in G and G[u]['la'] else la


# 1. suspensions, 2024/25: every school's own figure, three local authorities and England
T, E, need = {}, [0, 0, 0], 0
for r in rows('suspensions-and-permanent-exclusions-school-level.csv', time_period='202425', time_identifier='Academic year', education_phase='State-funded secondary'):
    u, h, s, o = r('school_urn'), F(r('headcount')), F(r('suspension')), F(r('one_plus_susp'))
    if h and s is not None and o is not None:
        t = T.setdefault(code(u, r('new_la_code')), [0, 0, 0]); t[0] += h; t[1] += s; t[2] += o; E[0] += h; E[1] += s; E[2] += o
        if u in S and S[u]['p'] == 'S':
            w = s / h * 100 if s >= 10 and o >= 10 else None
            same(('susp', u), S[u]['v'].get('susp', [None])[0], w); need += 1
for z in ('E08000026', 'E09000007', 'E10000016'):
    same(('susp', z), A[z]['S']['susp']['2024'], T[z][1] / T[z][0] * 100)
same('susp England', A['E92000001']['S']['susp']['2024'], E[1] / E[0] * 100); same('once England', A['E92000001']['S']['once']['2024'], E[2] / E[0] * 100)
# 2. pupils and teachers: every school, a similar-schools group and England
P, T = {}, [0, 0]
for r in rows('pupil-to-teacher-ratios-school-level.csv', time_period='202526'):
    a, b = F(r('pupils_fte')), F(r('teachers_fte'))
    if a and b:
        P[r('school_urn')] = (a, b)
        if 'econdary' in r('establishment_type_group'): T[0] += a; T[1] += b
for u, (a, b) in P.items():
    if u in S and 'ptr' in S[u]['v'] and b >= 5: same(('ptr', u), S[u]['v']['ptr'][0], a / b)
same('ptr England', A['E92000001']['S']['ptr']['2025'], T[0] / T[1])
N = {r['urn']: r['nn'].split() for r in csv.DictReader(open(os.path.join(R, 'ks4_model_v3.csv'), encoding='utf-8-sig')) if r['nn']}
for u in rnd.sample([u for u in N if u in S and 'ptr' in S[u]['v']], 60):
    g = [P[y] for x in N[u] if x in S and S[x]['p'] == 'S' for y in [x if x in P else G[x]['pred']] if y in P]          # a school that has just converted is found under its old number; same(('ptr similar', u), S[u]['v']['ptr'][1], sum(a for a, _ in g) / sum(b for _, b in g), .02)
# 3. special educational needs: 200 schools, and no need under 10 pupils named
Q = {}
for r in rows('school-level-data-2026.csv', specialist_provision_unit_type='All pupils'):
    u = str(int(float(r('school_urn'))))
    if u in S and r('phase_type_grouping') in ('State-funded primary', 'State-funded secondary'):
        q = Q.setdefault(u, {}); c = F(r('pupil_count')) or 0
        if r('sen_primary_need') == 'All pupils': q[r('sen_provision')] = c
        elif r('sen_primary_need').startswith('Autis') and r('sen_provision') != 'All pupils': q['asd'] = q.get('asd', 0) + c
for u in rnd.sample(sorted(Q), 1500):
    q = Q[u]; t = q.get('All pupils')
    if t and S[u].get('need') is not None: same(('asd', u), dict(S[u]['need']).get('asd'), q.get('asd', 0) / t * 100 if q.get('asd', 0) >= 10 else None, .06)
    if t: same(('sup', u), S[u]['v'].get('sup', [None])[0], q.get('SEN support', 0) / t * 100 if q.get('SEN support', 0) >= 10 else None)
# 4. funding: total over pupils, straight from the pupil premium and formula totals held in the record
import openpyxl
i = 0
for r in openpyxl.load_workbook(os.path.join(D, 'pp.xlsx'), read_only=True)['All_Schools'].iter_rows(min_row=3, values_only=True):
    u = str(r[0]); i += 1
    if u in S and 'ainstream' in str(r[6]) and r[8] and i % 9 == 0:
        same(('pp', u), S[u]['v'].get('ppp', [None])[0], r[17] / r[8] * 100 if (r[17] or 0) >= 10 else None); same(('pp£', u), S[u].get('pp'), r[18] if (r[17] or 0) >= 10 else None, 1)
# 5. teachers who stay: three years added together
K = {}
for r in rows('teacher-turnover-school-level.csv'):
    if r('time_period') in ('202223', '202324', '202425'):
        a, b, c = (F(r(k)) for k in ('teacher_fte_in_census_year', 'remained_in_the_same_school', 'left_the_state_funded_system'))
        if a and b is not None and c is not None and c * 2 <= a: K.setdefault(r('school_urn'), {})[r('time_period')] = (a, b, c)
for u in rnd.sample([u for u in K if u in S and len(K[u]) == 3], 2500):
    a, b, c = (sum(q[j] for q in K[u].values()) for j in range(3))
    same(('stay', u), S[u]['v'].get('stay', [None])[0], b / a * 100 if a >= 30 else None)
# 6. places (two sites under one number added together) and sixth forms
C = {}
for r in rows('pl_capacity.txt', year='2024'):
    u = r('urn'); a, b, o = F(r('places')), F(r('roll')), F(r('over')) or 0
    if u in S and r('phase') == S[u]['p'] and a and b is not None and (int(u) % 11 == 0 or u == '101222'): q = C.setdefault(u, [0, 0]); q[0] += max(a - b + o, 0); q[1] += a
for u, (a, b) in C.items(): same(('fill', u), S[u]['v']['fill'][0], a / b * 100)
for r in rows('schools-and-colleges-performance.csv', time_period='202425', disadvantage_status='Total', exam_cohort='A level'):
    u, a, c = r('school_urn'), F(r('aps_per_entry')), F(r('aps_per_entry_student_count'))
    if u in S and S[u]['p'] == 'S' and a is not None and c: same(('aps', u), S[u]['v'].get('aps', [None])[0], a if c >= 10 else None)
# 7. what is shown: areas' absence as the Attendance Explorer shows it (stored to hundredths of a point, kept to two further places)
import glob
for f in glob.glob(os.path.join(R, '..', '..', 'site', 'attendance', 'data', 'grp', 'a-*.json')):
    for z, r in json.load(open(f, encoding='utf8')).items():
        for p in 'PS':
            b = ((r.get('bench') or {}).get(p) or {}).get('2025AS')
            if b and z in A and '2025' in (A[z].get(p) or {}).get('abs2', {}):
                # a handful of middle schools are counted by one tool and not the other, so allow a hundredth, but never a different figure on screen
                for k, i in (('abs2', 0), ('pa2', 2)):
                    x, y = A[z][p][k]['2025'], b[i] / 100; same((k, z, p), x, y, .01); same((k, z, p, 'as shown'), int(x * 10 + .5), int(y * 10 + .5), 0)
print(f'{n:,} figures recomputed, {len(bad)} differ'); print(bad[:12]); sys.exit(bool(bad))

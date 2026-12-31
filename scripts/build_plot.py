#!/usr/bin/env python3
"""Data for Plot anything (/plot/): site/assets/plot/ (gitignored). Any two published measures, every school or local authority a dot.

  <level>.json        S secondary schools, P primary schools, A local authorities: names, places, the measures held, and how closely each pair goes together
  <level>_<key>.json  one measure's figures, fetched when it is chosen

The figures are the unified view's own (scripts/build_lens.py, which must run first), so its rules on small numbers hold here too. The strength of
a pair is Spearman's rank correlation over the places with both figures; site/assets/plot.js works it out again for the pair on screen, and
scripts/check_plot.cjs compares the two. Pairs that measure the same thing are left out of that table (SAME). No cause is claimed and no
expected figure is given for any school.
"""
import bisect, csv, gzip, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RAW = os.path.join(ROOT, 'data', 'raw')
ONE = os.path.join(ROOT, 'site', 'one', 'data'); OUT = os.path.join(ROOT, 'site', 'assets', 'plot')
OFTEN = 'Only schools with at least 10 pupils counted here have a figure, so the lowest rates are missing.'
# key: name, the words for it inside a sentence (always singular), decimals, before, after, source, group, note
M = {
    'a8': ('Attainment 8', 'Attainment 8', 1, '', '', 'ks4', 'Results', 'The average score across eight GCSE-level subjects.'),
    'em5': ('Grade 5 or above in English and maths', 'the share reaching grade 5 in English and maths', 1, '', '%', 'ks4', 'Results', 'Pupils at the end of key stage 4.'),
    'dis_a8': ('Attainment 8, disadvantaged pupils', 'the Attainment 8 of disadvantaged pupils', 1, '', '', 'ks4', 'Results', 'The disadvantaged pupils in the GCSE year group only.'),
    'rwm': ('Expected standard in reading, writing and maths', 'the share meeting the expected standard in all three subjects', 0, '', '%', 'ks2', 'Results', 'Pupils at the end of key stage 2.'),
    'read': ('Reading, expected standard', 'the share meeting the standard in reading', 0, '', '%', 'ks2', 'Results', 'Pupils at the end of key stage 2.'),
    'writ': ('Writing, expected standard', 'the share meeting the standard in writing', 0, '', '%', 'ks2', 'Results', 'Teacher assessment at the end of key stage 2.'),
    'mat': ('Maths, expected standard', 'the share meeting the standard in maths', 0, '', '%', 'ks2', 'Results', 'Pupils at the end of key stage 2.'),
    'gld': ('Good level of development at 5', 'the share with a good level of development at 5', 1, '', '%', 'gld', 'Results', 'End of the reception year.'),
    'ph': ('Phonics check, year 1', 'the share meeting the phonics standard', 1, '', '%', 'ph', 'Results', 'Year 1 pupils.'),
    'mtc': ('Times tables check, average mark', 'the average times tables mark', 1, '', '', 'mtc', 'Results', 'Year 4 pupils, out of 25.'),
    'aps': ('Average points for each A level entry', 'the average A level score', 1, '', '', 'p16', 'Results', 'An A* is 60 points, a C is 30. Schools with a sixth form only.'),
    'he': ('Went on to higher education', 'the share going on to higher education', 1, '', '%', 'dest', 'Results', 'Students who finished 16 to 19 study at the school.'),
    'abs2': ('Absence, all reasons', 'absence', 1, '', '%', 'abs', 'Attendance and behaviour', 'Share of sessions missed, autumn and spring terms of 2025/26.'),
    'pa2': ('Persistent absence', 'persistent absence', 1, '', '%', 'abs', 'Attendance and behaviour', 'Pupils missing a tenth or more of sessions, autumn and spring terms of 2025/26.'),
    'susp': ('Suspensions for every 100 pupils', 'the suspension rate', 1, '', '', 'exc', 'Attendance and behaviour', 'One pupil can be suspended more than once.'),
    'once': ('Pupils suspended at least once', 'the share suspended at least once', 1, '', '%', 'exc', 'Attendance and behaviour', ''),
    'perm': ('Permanent exclusions for every 10,000 pupils', 'the permanent exclusion rate', 1, '', '', 'exc', 'Attendance and behaviour', ''),
    'ppp': ('Eligible for the pupil premium', 'the share eligible for the pupil premium', 1, '', '%', 'pp', 'Pupils', 'Pupils eligible for free school meals at any time in the past six years.'),
    'pa_index': ('Prior attainment, place among schools', 'prior attainment', 0, '', '', 'ks4', 'Pupils', 'Key stage 2 results of the GCSE year group, as a place from 0 (lowest) to 100 (highest).'),
    'ks1': ('Prior attainment, key stage 1 points', 'prior attainment', 1, '', '', 'ks2', 'Pupils', 'Average points at seven of the pupils now at the end of key stage 2.'),
    'sup': ('SEN support', 'the share on SEN support', 1, '', '%', 'sen', 'Pupils', 'Support without a plan, January 2026.'),
    'ehc': ('Education, health and care plan', 'the share with an education, health and care plan', 1, '', '%', 'sen', 'Pupils', 'January 2026.'),
    'eal': ('English as an additional language', 'the share with English as an additional language', 1, '', '%', None, 'Pupils', ''),
    'both': ('SEN and eligible for free school meals', 'the share with both SEN and free school meals', 1, '', '%', 'dd', 'Pupils', 'January 2026.'),
    'idaci': ('Children in income-deprived families', 'the share of children in income-deprived families', 0, '', '%', 'imd', 'Pupils', 'For a school, the small area it stands in, not where its pupils live.'),
    'size': ('Number of pupils', 'the number of pupils', 0, '', '', 'cap', 'School', 'Pupils on roll, May 2025.'),
    'fill': ('Places not filled', 'the share of places not filled', 1, '', '%', 'cap', 'School', 'May 2025.'),
    'first': ('First choices for each place offered', 'the number of first choices for each place', 2, '', '', 'off', 'School', 'For September 2026.'),
    'met': ('First choices met', 'the share of first choices met', 1, '', '%', 'off', 'School', 'For September 2026.'),
    'nff': ('Core funding for each pupil', 'core funding for each pupil', 0, '£', '', 'nff', 'School', 'The national formula’s notional amount for 2026-27, not what a school receives. The formula itself gives more for some of the other measures here.'),
    'csz': ('Average class', 'the average class size', 1, '', '', 'cls', 'School', 'January 2026.'),
    'c30': ('Pupils in a class of more than 30', 'the share in a class of more than 30', 1, '', '%', 'cls', 'School', 'January 2026.'),
    'ptr': ('Pupils for every teacher', 'the number of pupils for every teacher', 1, '', '', 'work', 'Staff', 'November 2025. Not the size of a class.'),
    'ta': ('Teaching assistants for every 100 teachers', 'the number of teaching assistants for every 100 teachers', 0, '', '', 'work', 'Staff', 'November 2025.'),
    'stay': ('Teachers still at the school a year later', 'the share of teachers staying', 1, '', '%', 'work', 'Staff', 'The latest three years added together.'),
    'left': ('Teachers who left state schools in the year', 'the share of teachers leaving state schools', 1, '', '%', 'work', 'Staff', 'The latest three years added together. Includes retirement.'),
    'sick': ('Days of sickness for each teacher', 'teacher sickness', 1, '', '', 'work', 'Staff', '2024/25.'),
    'pay': ('Average teacher pay', 'average teacher pay', 0, '£', '', 'work', 'Staff', 'Leaders included, November 2025. Pay is higher in and around London.'),
    'vac': ('Unfilled or temporarily filled posts for every 100 teachers', 'the vacancy rate', 2, '', '', 'work', 'Staff', 'November 2025.'),
    'qts': ('Teachers without qualified teacher status', 'the share of teachers without qualified status', 1, '', '%', 'work', 'Staff', 'November 2025.'),
    'ehe': ('Children educated at home', 'the share educated at home', 1, '', '%', 'ehe', 'Beyond the gates', 'Children the council knows about. Councils differ in how they record this.'),
    'cme': ('Children missing education', 'the share missing education', 1, '', '%', 'cme', 'Beyond the gates', 'Councils differ in how they record this.'),
    'nnk': ('Aged 16 and 17, not in education, work or training, or not known', 'the share of 16 and 17 year olds not in education, work or training, or not known', 1, '', '%', 'nnk', 'Beyond the gates', 'Winter 2025/26.'),
}
SAME = [{'a8', 'em5', 'dis_a8'}, {'rwm', 'read', 'writ', 'mat'}, {'abs2', 'pa2'}, {'susp', 'once'}, {'stay', 'left'}, {'fill', 'size'}, {'csz', 'c30'}, {'ppp', 'both', 'idaci'}, {'sup', 'both'}, {'first', 'met'}]
SCHOOL = {'S': ['a8', 'em5', 'dis_a8', 'aps', 'he', 'abs2', 'pa2', 'susp', 'once', 'ppp', 'pa_index', 'sup', 'ehc', 'eal', 'idaci', 'size', 'fill', 'first', 'met', 'nff', 'ptr', 'ta', 'stay', 'left', 'sick', 'pay'],
          'P': ['rwm', 'read', 'writ', 'mat', 'abs2', 'pa2', 'ppp', 'ks1', 'sup', 'ehc', 'eal', 'idaci', 'size', 'fill', 'first', 'met', 'nff', 'ptr', 'ta', 'stay', 'left', 'sick', 'pay']}          # suspensions are left out for primaries: only one school in fifteen has 10 pupils suspended
AREA = {'S': ['a8', 'em5', 'aps', 'he', 'abs2', 'pa2', 'susp', 'perm', 'ppp', 'sup', 'ehc', 'both', 'fill', 'met', 'nff', 'csz', 'c30', 'ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'],
        'P': ['gld', 'ph', 'mtc', 'rwm', 'abs2', 'pa2', 'susp', 'ppp', 'sup', 'ehc', 'both', 'fill', 'met', 'nff', 'csz', 'c30', 'ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'], '': ['idaci', 'ehe', 'cme', 'nnk']}
CUT = {'susp', 'once', 'ehc'}          # a school's figure needs 10 pupils


def dump(f, o):
    with open(os.path.join(OUT, f), 'w', encoding='utf-8') as h:
        json.dump(o, h, ensure_ascii=False, separators=(',', ':'))


def load(*p):
    return {r['urn']: r for r in csv.DictReader(open(os.path.join(RAW, *p), encoding='utf-8-sig'))}


def rho(oa, a, ob, b):
    """Spearman's rank correlation of the places with both figures; oa and ob are the places in order of each figure. Ties share a rank."""
    def ranks(o, v, w):
        o = [i for i in o if w[i] is not None]; r = [0.0] * len(v); i, n = 0, len(o)
        while i < n:
            j = i
            while j + 1 < n and v[o[j + 1]] == v[o[i]]:
                j += 1
            for q in range(i, j + 1):
                r[o[q]] = (i + j) / 2
            i = j + 1
        return o, r
    o, x = ranks(oa, a, b); _, y = ranks(ob, b, a); n = len(o); m = (n - 1) / 2
    if n < 30:
        return None
    sx = sum((x[i] - m) ** 2 for i in o); sy = sum((y[i] - m) ** 2 for i in o)
    return [round(sum((x[i] - m) * (y[i] - m) for i in o) / (sx * sy) ** .5, 3), n] if sx and sy else None


def put(level, head, cols, meta):
    """cols: key -> figures; writes the level's own file, with the strength of every pair, and a file for each measure."""
    ks = [k for k in cols if sum(v is not None for v in cols[k]) >= 30]; order = {k: sorted((i for i, v in enumerate(cols[k]) if v is not None), key=lambda i: cols[k][i]) for k in ks}
    base = lambda k: k[:-1] if level == 'A' and k[-1] in 'PS' else k
    go = {}
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            if base(a) == base(b) or any(base(a) in s and base(b) in s for s in SAME):
                continue
            r = rho(order[a], cols[a], order[b], cols[b])
            if r:
                go[a + '|' + b] = r
    dump(level + '.json', {**head, 'm': {k: meta[k] for k in ks}, 'go': go})
    for k in ks:
        dump(f'{level}_{k}.json', cols[k])
    top = max(go.items(), key=lambda q: abs(q[1][0]))
    print(f'plot {level}: {len(head["n"])} places, {len(ks)} measures, {len(go)} pairs; closest {top}')


def main():
    os.makedirs(OUT, exist_ok=True)
    S = json.load(gzip.open(os.path.join(RAW, 'lens', 'schools.json.gz'))); core = json.load(open(os.path.join(ONE, 'core.json'), encoding='utf-8')); names, src = core['names'], core['src']
    nb = json.load(open(os.path.join(RAW, 'lens', 'more.json')))['nb']; K4, K2 = load('ks4_model_v3.csv'), load('ks2', 'ks2_model.csv')
    num = lambda v: round(float(v), 3) if v not in ('', None) else None
    CENSUS = ['Schools, pupils and their characteristics, January 2026', None, 'https://explore-education-statistics.service.gov.uk/find-statistics/school-pupils-and-their-characteristics']
    def meta(k, school=False, end=''):
        n, q, d, a, z, s, g, w = M[k]; s = src[s] if s else CENSUS
        return {'n': n + end, 'q': q + end.replace(', ', ' in '), 'd': d, 'a': a, 'z': z, 's': s[0], 'l': s[2], 'g': g, 'w': ' '.join(x for x in (w, OFTEN if school and k in CUT else '') if x)}
    for p in 'SP':
        N = json.load(open(os.path.join(ONE, 'near', p + '.json'), encoding='utf-8')); at = json.load(open(os.path.join(ONE, 'near', p + '_at.json'))); us = [str(u) for u in N['u']]; T = K4 if p == 'S' else K2
        pa = sorted(float(T[u]['pa_index']) for u in us if u in T and T[u]['pa_index']) if p == 'S' else []
        def val(u, i, k):
            r = T.get(u)
            if k == 'size':
                return at['sz'][i]
            if k == 'idaci':
                return nb[u][0] if u in nb else None
            if k == 'eal':
                return num(r['eal_school' if p == 'S' else 'eal']) if r else None
            if k in ('dis_a8', 'ks1'):
                return num(r[k]) if r else None
            if k == 'pa_index':
                if not r or not r[k]:
                    return None
                v = float(r[k]); return round(50 * (bisect.bisect_left(pa, v) + bisect.bisect_right(pa, v)) / len(pa), 1)
            return (S[u]['v'].get(k) or [None])[0]
        las = N['las']; head = {'u': N['u'], 'n': N['n'], 'la': N['la'], 'las': [[c, names[c][0], names[names[c][2]][0]] for c in las]}
        if p == 'S':
            head['sel'] = [i for i, v in enumerate(at['sel']) if v]
        put(p, head, {k: [val(u, i, k) for i, u in enumerate(us)] for k in SCHOOL[p]}, {k: meta(k, True) for k in SCHOOL[p]})
    las = sorted((z for z in names if names[z][1] == 'la'), key=lambda z: names[z][0]); F = {z: json.load(open(os.path.join(ONE, 'a', z + '.json'), encoding='utf-8')) for z in las}; cols, ms = {}, {}
    def latest(z, p, k):
        v = (F[z].get(p) or {}).get(k)
        if isinstance(v, dict):
            y = {q: x for q, x in v.items() if q.isdigit()}; last = max((q for f in F.values() for q in ((f.get(p) or {}).get(k) or {}) if q.isdigit()), default=None)
            return v['h'] if v.get('h') is not None else y.get(last)
        return None
    for p, ks in AREA.items():
        for k in ks:
            c = [core['heads'][z].get(p or 'S', {}).get(k) if k in core['heads'][z].get(p or 'S', {}) else latest(z, p or 'S', k) for z in las]
            both = k in AREA['S'] and k in AREA['P']; key = k + p if both else k
            cols[key] = [None if v is None else round(v, 4) for v in c]; ms[key] = meta(k, end=(', secondary schools' if p == 'S' else ', primary schools') if both else '')
    put('A', {'u': las, 'n': [names[z][0] for z in las], 'la': list(range(len(las))), 'las': [[z, names[z][0], names[names[z][2]][0]] for z in las]}, cols, ms)


if __name__ == '__main__':
    main()

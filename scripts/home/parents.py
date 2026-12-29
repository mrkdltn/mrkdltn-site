"""My child's school (/parents/): a parent picks a school and a year group; site/assets/parents.js writes the page.

  site/assets/home/parents/<urn % 128>.json   {urn: record}
  site/assets/home/parents/years.json         what each year group is taught, what is dated for it, and questions to ask

A school's record: n name, p phase, t town, l local authority, y [lowest, highest year group; 0 is Reception],
  o 1 if it has an Ofsted Explorer page,
  c {d inspection date, g [[area, grade 0-4]...], s safeguarding} its report card, or v the date of its last inspection before report cards
  r [measure, this year, its 50 similar schools, England, last year, like similar, like England]   results
  a [persistent absence, similar schools, England, overall absence, how many similar, like similar, like England]
"like" is 0 close to, 1 above, -1 below: the site's own rules, so this page and a school's Explorer page never disagree.

Rules. Nothing is ranked, no school is called good or bad, and no cause is given. No figure for fewer than 10 pupils, none
for severe absence. Statements are the national curriculum's own words, picked by hand by their ids (PICK). Dates come from
policy_data.py, each with its source; only the wording for a parent is written here.
"""
import collections
import csv
import datetime as dt
import glob
import json
import math
import os
import shutil
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SITE = os.path.join(ROOT, 'site')
OUT = os.path.join(SITE, 'assets', 'home', 'parents')
SHARDS = 128
GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']
AREAS = ['g_ach', 'g_ct', 'g_inc', 'g_ab', 'g_pd', 'g_lg', 'g_ey', 'g_p16']
PHASE = {'P': 'Primary', 'S': 'Secondary', 'X': 'Special'}

# ids in site/curriculum/data/<subject>.json, side c (today's national curriculum); chosen because each reads alone
PICK = {
    1: {'english': 'c13 c50 c2', 'mathematics': 'c2 c11 c25', 'science': 'c12 c10 c18'},
    2: {'english': 'c74 c101 c107', 'mathematics': 'c32 c56 c59', 'science': 'c21 c24 c26'},
    3: {'english': 'c150 c157 c9', 'mathematics': 'c81 c97 c105', 'science': 'c45 c51 c55'},
    4: {'english': 'c150 c157 c9', 'mathematics': 'c119 c136 c138', 'science': 'c63 c65 c69'},
    5: {'english': 'c204 c213 c234', 'mathematics': 'c161 c165 c190', 'science': 'c84 c94 c96'},
    6: {'english': 'c204 c213 c234', 'mathematics': 'c205 c239 c249', 'science': 'c103 c107 c111'},
    'KS3': {'english': 'c253 c266 c285', 'mathematics': 'c301 c319 c337', 'science': 'c139 c183 c268'},
    'KS4': {'english': 'c290 c292 c301', 'mathematics': 'c400 c402 c416', 'science': 'c329 c357 c419'},
}
SPAN = {1: 'KS1', 2: 'KS1', 3: 'KS2', 4: 'KS2', 5: 'KS2', 6: 'KS2'}
NAME = {'KS1': 'Years 1 and 2', 'KS2': 'Years 3 to 6', 'KS3': 'Years 7 to 9', 'KS4': 'Years 10 and 11'}

# the policy timeline's year-group ladder, reworded for a parent; what is left out here concerns how schools are measured
TELL = {
    'gps-optional': 'The separate grammar, punctuation and spelling test in Year 6 would no longer be compulsory.',
    'new-tests': 'The Year 6 national tests (SATs) are based on the new curriculum.',
    'new-curriculum': 'Lessons follow the new national curriculum.',
    'reading-pilot': 'Some pupils take a trial of a new Year 8 reading check.',
    'reading-check': 'Every Year 8 pupil takes the new reading check.',
    'new-gcses': 'Courses begin for the first new GCSEs, including English language, English literature, maths and the sciences.',
    'more-gcses': 'Courses begin for new GCSEs in most subjects.',
    'a-levels': {2031: 'The first new A levels can be chosen.', 2032: 'New A levels can be chosen in more subjects.'},
    'v-levels': {2027: 'V Levels, a new vocational course the size of an A level, can be chosen in three subjects.', 0: 'V Levels, a new vocational course the size of an A level, can be chosen beside A levels and T Levels.'},
}
STAY = 'Pupils already on GCSE courses would stay with today’s curriculum until their exams.'

STA = ('https://www.gov.uk/guidance/primary-assessments-future-dates', 'Standards and Testing Agency, Primary assessments: future dates')
THIS = {        # what this year group has in 2026/27, and its date
    0: ('Between April and June 2027', 'The teacher completes the early years foundation stage profile', 'It sums up what your child can do at the end of Reception. It is the teacher’s judgement, not a test.', STA),
    1: ('Week of 14 June 2027', 'Phonics screening check', 'Your child reads a short list of words aloud to a teacher, to show whether they can sound words out.', STA),
    2: ('May 2027', 'Key stage 1 tests, which are optional', 'Schools choose whether to use them.', STA),
    4: ('Two weeks from 7 June 2027', 'Multiplication tables check', 'A short on-screen check of times tables up to 12 × 12.', STA),
    6: ('10 to 13 May 2027', 'Key stage 2 tests (SATs)', 'Papers in reading, maths, and grammar, punctuation and spelling. Writing is judged by the teacher.', STA),
    11: ('Summer 2027', 'GCSE exams', 'The school or exam board will give the date of each paper.', None),
}
ASK = {         # one or two questions a parent of this year group might want answered
    0: ['How is my child settling, and who do they play with?', 'What can we do at home to help with early reading?'],
    1: ['Which sounds does my child know well, and which should we practise before the phonics check in June?', 'How often will someone hear my child read?'],
    2: ['Is my child reading and writing as you would expect by the end of Year 2?', 'What is different about Year 3, and how will you prepare them?'],
    3: ['How has my child managed the move up from Year 2?', 'What should they be able to read by the end of this year?'],
    4: ['Which times tables is my child still unsure of before the check in June?', 'What are they most interested in at the moment?'],
    5: ['What does my child need to be secure in before Year 6?', 'When should we begin to visit secondary schools, and how do you help families choose?'],
    6: ['What are you doing to keep the May tests in proportion?', 'What will you tell the secondary school about my child?'],
    7: ['How has my child settled since primary school, and who is their first point of contact?', 'How do you find out what they already know, so that they do not repeat it?'],
    8: ['How is my child’s reading, and what happens if it is behind?', 'Which subjects are they enjoying, and when do they choose their GCSEs?'],
    9: ['When are GCSE choices made, and which subjects are compulsory here?', 'Which choices would keep the most doors open for my child?'],
    10: ['What does my child need to do now, not next year, to do well in their GCSEs?', 'How will you tell us if they start to fall behind?'],
    11: ['Which one or two things would most help my child between now and the summer?', 'What are the choices after Year 11, and by when do we need to apply?'],
}
GENERAL = [     # already true, for every family: (when, what, detail, source key in policy_data.SRC)
    ('Since September 2026', 'Fewer branded uniform items', 'A school can require no more than three items with its branding, or four in a secondary or middle school if one of them is a tie.', 'uni'),
    ('Since September 2026', 'Free school meals for more families', 'Every child in a household that receives Universal Credit is entitled to them. You need to apply.', 'fsm'),
    ('From 1 September 2027', 'New standards for school food', 'New rules on what schools can serve take effect. The DfE has asked schools to be ready to publish their menus online.', 'food'),
]
SEND = [
    ('By 31 December 2026', 'Every mainstream school publishes an inclusion strategy', 'It says how the school includes and supports all its pupils. Look for it on the school’s website.', 'now'),
    ('September 2029', 'A new system is expected to begin in law', 'It depends on a bill that Parliament has not yet passed. The present system stays in force until then.', 'lead'),
    ('September 2030 at the earliest', 'Existing EHC plans begin to move across', 'No existing education, health and care plan changes before then.', 'ehcp'),
]


def J(*p):
    return json.load(open(os.path.join(SITE, *p), encoding='utf-8'))


def table(*p):
    j = J(*p)
    get = lambda c, i: None if j['data'][c][i] is None else j['codes'][c][j['data'][c][i]] if c in j.get('codes', {}) else j['data'][c][i]
    return {str(j['data']['urn'][i]): {c: get(c, i) for c in j['cols']} for i in range(j['n'])}


def raw(*p):
    return csv.DictReader(open(os.path.join(ROOT, 'data', 'raw', *p), encoding='utf-8-sig', newline=''))


def like(gap, half):
    return 0 if abs(gap) <= half else 1 if gap > 0 else -1


def by_word(w):
    return 0 if 'lose' in w else 1 if 'bove' in w else -1


def years_taught(lo, hi):
    """Year groups from the ages in the register: a school for 4 to 11 runs from Reception to Year 6."""
    a, b = max(0, lo - 4 if lo > 5 else 0), min(11, hi - 5)
    return [a, b] if b >= a else None


def schools():
    B, S = J('attendance', 'data', 'bench.json'), {}
    now = B['latest']
    age = {r['urn']: (int(r['low']), int(r['high'])) for r in raw('attendance', 'school_ages.csv')}
    E = {ph: B['bench']['E'][ph][now] for ph in PHASE}
    for p in glob.glob(os.path.join(SITE, 'attendance', 'data', 'sch', '*.json')):
        for u, s in json.load(open(p, encoding='utf-8')).items():
            ys = years_taught(*age[u]) if u in age else None
            if not ys:
                continue
            r = S[u] = {'n': s['n'], 'p': PHASE[s['ph']], 't': s['town'], 'l': B['la_names'].get(s['la'], ''), 'y': ys}
            h = s['h'].get(now)
            if h and h[0] >= max(10, B['min_enrol']):
                pa, q = h[3] / 100, h[3] / 10000
                half = 196 * math.sqrt(max(q * (1 - q), 0) / h[0])
                sim, e = s['sim'][2] / 100 if s.get('sim') else None, E[s['ph']][2] / 100
                small = h[0] < 30 or not 0 < q < 1
                r['a'] = [round(pa, 2), None if sim is None else round(sim, 2), round(e, 2), round(h[1] / 100, 2), len(s.get('nn') or []),
                          None if small or sim is None else like(pa - sim, half), None if small else like(pa - e, half)]
    ks4, rc = table('explorer', 'data', 'ks4.json'), table('explorer', 'data', 'rc.json')
    has = set()
    for p in glob.glob(os.path.join(SITE, 'explorer', 'data', 'pages', '*.json')):
        has |= set(json.load(open(p, encoding='utf-8')))
    kept = [k for k in ks4.values() if k['em5'] is not None and (k['pupils'] or 0) >= 10]
    eng = sum(k['em5'] * k['pupils'] for k in kept) / sum(k['pupils'] for k in kept)
    for k in kept:
        if k['urn'] in S:
            q = k['em5'] / 100
            S[k['urn']]['r'] = ['em5', k['em5'], k['em5_ss'], round(eng, 1), k['em5_25'], by_word(k['em5_band']) if k['em5_band'] else None,
                                like(k['em5'] - eng, 196 * math.sqrt(q * (1 - q) / k['pupils']))]
    meta = J('explorer', 'data', 'ks2', 'meta.json')
    for p in glob.glob(os.path.join(SITE, 'explorer', 'data', 'ks2', '[0-9]*.json')):
        for u, k in json.load(open(p, encoding='utf-8')).items():
            if u in S and k.get('r') is not None and not k.get('c') and 'r' not in S[u]:
                R = {x[0].split()[0]: by_word(x[5]) for x in k.get('R') or []}
                S[u]['r'] = ['rwm', k['r'], (k.get('ss') or [None])[0], meta['national']['r'], k.get('r25'), R.get('50'), R.get('National')]
    for u, k in rc.items():
        g = [[i, GRADES.index(k[a])] for i, a in enumerate(AREAS) if k.get(a) in GRADES]
        if u in S and g:
            S[u]['c'] = {'d': k['insp_date'], 'g': g, 's': k.get('g_sg') or ''}
    mi = {r['urn']: max(r['o_start'], r['u_start']) for r in raw('ofsted_mi_latest.csv')}
    for u, r in S.items():
        if u in has:
            r['o'] = 1
        if 'c' not in r and mi.get(u):
            r['v'] = mi[u]
    return S, {'a': B['release']['autumn_spring'], 'k2': meta['year'], 'rc': max(k['insp_date'] for k in rc.values()),
               'mi': json.load(open(os.path.join(ROOT, 'data', 'raw', 'ofsted_mi_meta.json'), encoding='utf-8'))['as_at']}


def years():
    sys.path.insert(0, os.path.join(ROOT, 'scripts'))
    import build_policy as bp
    import policy_data as pd
    cur = {k: J('curriculum', 'data', k + '.json') for k in ('english', 'mathematics', 'science')}
    text = {k: {x['id']: x for x in d['c']} for k, d in cur.items()}
    fam = J('curriculum', 'data', 'index.json')['families']
    status = {x['id']: x for x in pd.UPCOMING}
    out = []
    for g in range(12):
        ks = None if g == 0 else 'KS1' if g < 3 else 'KS2' if g < 7 else 'KS3' if g < 10 else 'KS4'
        y = {'ks': ks, 'span': NAME.get(ks, ''), 'ask': ASK[g], 'next': []}
        if g:
            y['teach'] = {}
            for k, ids in PICK[g if g < 7 else ks].items():
                rows = [text[k][i] for i in ids.split()]
                for x in rows:          # each statement must belong to this year group, or to its key stage
                    if x['y'] and f'Y{g}' not in x['y'] or not x['y'] and ks not in x['ks']:
                        raise SystemExit(f'parents: {k} {x["id"]} is not for Year {g}')
                y['teach'][k] = [x['t'] for x in rows]
            stage = lambda x: ks in x['ks'] or x['ks'] in ('KS1-2', 'KS3-4') and int(ks[2]) in ((1, 2) if x['ks'] == 'KS1-2' else (3, 4))
            y['subj'] = []
            for f in fam:
                d = J('curriculum', 'data', f['key'] + '.json')
                if any(stage(x) for x in d['c']):
                    y['subj'].append([f['key'], f['name']])
        if g in THIS:
            w, t, d, s = THIS[g]
            y['now'] = [w, t, d] + (list(s) if s else [])
        for yr, k, st, _, i in bp.ladder(g):
            if i in TELL:
                t = TELL[i]
                t = STAY if i == 'new-curriculum' and st == 'proposed' else t if isinstance(t, str) else t.get(yr) or t[0]
                x = status[i]
                if x.get('until', x['at']) >= pd.CHECKED:
                    y['next'].append([bp.syl(yr), k, st, t, i])
        out.append(y)
    src = lambda k: [pd.SRC[k][1], pd.SRC[k][0]]
    return {'y': out, 'gen': [[a, b, c] + src(k) for a, b, c, k in GENERAL], 'send': [[a, b, c] + src(k) for a, b, c, k in SEND], 'checked': pd.CHECKED,
            'today': J('curriculum', 'data', 'index.json')['current']['url']}


def card():
    """The page's share picture: a year group to choose, and no figure, so it never goes out of date."""
    import cards
    import site_meta
    from PIL import Image, ImageDraw
    sans = site_meta.fonts()[1]
    im = Image.new('RGB', (1200, 630), cards.MIDNIGHT)
    d = ImageDraw.Draw(im)
    d.text((70, 62), 'mrkdltn.com', font=sans(30, 600), fill=cards.IVORY)
    d.text((66, 150), 'My child\u2019s school', font=sans(118, 600), fill=cards.IVORY)
    d.text((70, 338), 'Which year are they in?', font=sans(36, 450), fill=cards.SLATE)
    for i, t in enumerate(['R'] + [str(k) for k in range(1, 12)]):
        x, on = 70 + i * 89, i == 4
        d.rectangle([x, 398, x + 80, 478], fill=cards.BRASS if on else '#FFFFFF')
        d.text((x + 40, 438), t, font=sans(36, 600), fill=cards.MIDNIGHT, anchor='mm')
    d.text((70, 516), 'Five plain answers, and what to ask next', font=sans(36, 450), fill=cards.IVORY)
    im.save(os.path.join(SITE, 'assets', 'home', 'parents.png'), optimize=True)


def main():
    card()
    S, meta = schools()
    Y = years()
    Y['m'] = meta
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    sh = collections.defaultdict(dict)
    for u, r in S.items():
        sh[int(u) % SHARDS][u] = r
    n = 0
    for k, v in [(str(i), sh[i]) for i in range(SHARDS)] + [('years', Y)]:
        p = os.path.join(OUT, k + '.json')
        json.dump(v, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
        n += os.path.getsize(p)
    c = collections.Counter(k for r in S.values() for k in r)
    print(f'parents: {len(S):,} schools ({c["c"]:,} with a report card, {c["r"]:,} with results, {c["a"]:,} with absence), {n // 1024:,} KB')


if __name__ == '__main__':
    main()

"""'Draw it yourself' on the home page: the questions a visitor answers by drawing a line before seeing the real one.

Writes site/assets/home/draw.json, read by site/assets/draw.js. Each question:
  k key, q question, how what to draw, x the labels along the foot, v the real values (null where none was published),
  g how many points are given at the start, top the top of the scale, u unit ('%' or ''), w what a gap is measured in,
  a the answer in words, n the note, s the source, l the link and c its words, e the two ends of the foot (groups only).
The scale is a round number well above the answer, so that it does not give the answer away. National patterns only: no place or
school is named, and no cause is given. An answer is written from the data, and the build stops if its claim is no longer true.
"""
import json
import os

import findings as F

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'site')
OUT = os.path.join(SITE, 'assets', 'home', 'draw.json')


def J(*p):
    return json.load(open(os.path.join(SITE, *p), encoding='utf-8'))


def main(ks4):
    B, T = J('attendance', 'data', 'bench.json'), J('attendance', 'data', 'patterns.json')
    yr, r1 = F.yr, F.d1
    E, last = B['bench']['E']['S'], B['fy_last']
    years = [str(y) for y in range(2013, int(last) + 1)]
    v = [E[y][0] / 100 if y in E else None for y in years]
    base, peak = E['2018'][0] / 100, max(E[y][0] / 100 for y in years if y in E and int(y) > 2018)
    top = next(y for y in years if int(y) > 2018 and y in E and r1(E[y][0] / 100) == r1(peak))          # the first year at that figure, as shown
    src = f"DfE, Absence rates by school level, {yr(last)}, published {F.day(B['release']['full_year']['published'])}"
    Q = []
    assert base < v[-1] < peak, 'draw: the claim about absence since 2018/19 no longer holds'
    Q.append({'k': 'absence', 'q': 'What has happened to absence in secondary schools since 2018/19?',
              'how': f'The line shows the share of school sessions missed up to 2018/19. Draw the rest, to {yr(last)}.',
              'x': [yr(y) for y in years], 'v': v, 'g': years.index('2018') + 1, 'top': 16, 'u': '%', 'w': 'percentage points',
              'a': f'It rose from {r1(base)}% in 2018/19 to {r1(peak)}% in {yr(top)}, and by {yr(last)} had come down only to {r1(v[-1])}%.',
              'n': 'State-funded secondary schools in England, authorised and unauthorised absence together. A session is half a school day. No figures were published for 2019/20, so your line is not measured there. 2020/21 was a year of partial school closures.',
              's': src, 'l': '/attendance/patterns/?tab=time', 'c': 'See absence over time'})
    five = ['Fewest', '2nd', '3rd', '4th', 'Most']
    g = [r[T['fy'].index(last)][0] / 100 for r in T['gradient']['S']['rate']]
    assert all(g[i] < g[i + 1] for i in range(4)), 'draw: the claim about absence and free school meals no longer holds'
    Q.append({'k': 'meals', 'q': 'How does absence change as more of a school’s pupils are eligible for free school meals?',
              'how': 'Secondary schools are in five equal groups, from the fewest eligible pupils to the most. The first is given. Draw the other four.',
              'x': five, 'e': 'Pupils eligible for free school meals', 'v': g, 'g': 1, 'top': 20, 'u': '%', 'w': 'percentage points',
              'a': f'It is higher at every step, from {r1(g[0])}% of sessions missed in the schools with the fewest eligible pupils to {r1(g[4])}% in those with the most.',
              'n': f'State-funded secondary schools in England, {yr(last)}, grouped by their share of eligible pupils today. The figure is for all pupils in each group of schools, not only those eligible. Nothing else is held constant.',
              's': src, 'l': '/attendance/patterns/?tab=overview', 'c': 'Explore the pattern'})
    R = sorted((r for r in ks4 if r['a8'] not in ('', None) and r['dis_pct'] not in ('', None)), key=lambda r: (float(r['dis_pct']), r['urn']))
    a = F.fifths(R, lambda r: float(r['a8']))
    assert all(a[i] > a[i + 1] for i in range(4)), 'draw: the claim about Attainment 8 no longer holds'
    Q.append({'k': 'results', 'q': 'How do GCSE results change as more of a school’s pupils are disadvantaged?',
              'how': 'Secondary schools are in five equal groups, from the fewest disadvantaged pupils to the most. The first is given. Draw Attainment 8 at the typical school in the other four.',
              'x': five, 'e': 'Disadvantaged pupils', 'v': a, 'g': 1, 'top': 90, 'u': '', 'w': 'points',
              'a': f'Attainment 8 is lower at every step, from {r1(a[0])} at the typical school in the group with the fewest disadvantaged pupils to {r1(a[4])} in the group with the most.',
              'n': f'{len(R):,} secondary schools in England, 2025/26 provisional; selective schools are included. The typical school is the middle one of its group. Attainment 8 is a score out of 90 for a pupil’s grades across eight GCSE-level slots. Nothing else is held constant.',
              's': 'DfE, Key stage 4 performance 2025/26 (provisional)', 'l': '/explorer/explore/dis_pct/', 'c': 'Explore every secondary school'})
    for q in Q:
        q['v'] = [None if x is None else round(x, 4) for x in q['v']]
    json.dump(Q, open(OUT, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('draw it yourself:', [(q['k'], [None if x is None else round(x, 1) for x in q['v']]) for q in Q])


if __name__ == '__main__':
    j = J('explorer', 'data', 'ks4.json')
    main([{c: ('' if j['data'][c][i] is None else str(j['data'][c][i])) for c in ('urn', 'a8', 'dis_pct')} for i in range(j['n'])])

"""The home page's figures and its small data files, made on every build (called from build_data.py).

  site/assets/home/dots.json    every secondary school as a point: its Attainment 8, its 50 similar schools'
                                average, and its achievement grade where it has a report card
  site/assets/home/names.json   the same schools' names, in the same order, fetched only when a dot is pointed at
  site/assets/home/open.json    the opening section's dots and England's outline (opening.py)
  site/assets/home/oe.json      which schools have an Ofsted Explorer page, for the home page's search; the few
                                that the attendance search list lacks carry their name, town and postcode

and the figures in site/index.html between <!--hm:KEY--> and <!--/hm:KEY-->, so that the page never shows an
older count than the tools do. A marked key with no figure stops the build.
"""
import csv
import datetime as dt
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SITE = os.path.join(ROOT, 'site')
RAW = os.path.join(ROOT, 'data', 'raw')
OUT = os.path.join(SITE, 'assets', 'home')
PAGE = os.path.join(SITE, 'index.html')
MARK = re.compile(r'<!--hm:([a-z0-9-]+)-->(.*?)<!--/hm:\1-->', re.S)
GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']


def day(d, year=True):
    return f'{d.day} {d.strftime("%B")}' + (f' {d.year}' if year else '')


def week_figures(rc):
    sys.path.insert(0, os.path.join(ROOT, 'scripts'))
    import build_week as bw
    recs, _ = bw.load(RAW, rc)
    wk = max(bw.monday(bw.D(r['pub'])) for r in recs)
    this = [r for r in recs if bw.monday(bw.D(r['pub'])) == wk]
    last = max(bw.D(r['pub']) for r in recs)
    end = wk + dt.timedelta(days=6)
    partial = bw.today_london() <= end
    return {
        'week-n': f'{len(this):,}',
        'week-when': f'published so far in the week of {bw.span(wk, end)}.' if partial
                     else f'published in the week of {bw.span(wk, end)}.',
        'cards-n': f'{len(recs):,}',
        'cards-to': day(last),
    }


def attendance_figures():
    """The DfE's own year-to-date totals for secondary schools in England, this year and the same point last year."""
    rel = json.load(open(os.path.join(RAW, 'attendance', 'pulse_release.json'), encoding='utf-8'))
    rows = {int(r['year']): r for r in csv.DictReader(open(os.path.join(RAW, 'attendance', 'pulse_ytd.csv'), encoding='utf-8'))
            if r['code'] == 'E92000001' and r['phase'] == 'S'}
    cur = max(rows)
    rate = lambda y: 100 * int(rows[y]['abs']) / int(rows[y]['poss'])
    now, before = rate(cur), rate(cur - 1)
    if f'{now:.1f}' == f'{before:.1f}':
        change = f'the same as the {before:.1f}% at this point last year'
    else:
        change = f'against {before:.1f}% at the same point last year'
    return {'abs-now': f'{now:.1f}%', 'abs-change': change,
            'abs-to': day(dt.date.fromisoformat(rel['to'])),
            'abs-pub': day(dt.date.fromisoformat(rel['published']))}


def curriculum_figures():
    """Words of statutory statements in the draft and today, over the subjects that are in both."""
    c = json.load(open(os.path.join(SITE, 'curriculum', 'data', 'change.json'), encoding='utf-8'))
    dw = cw = 0
    for s in c['subjects']:
        # 'all' is each subject's own total: a statement that covers two key stages is counted once
        a, b = s['stages']['all']['dw'], s['stages']['all']['cw']
        if a and b:
            dw, cw = dw + a, cw + b
    d = json.load(open(os.path.join(SITE, 'curriculum', 'data', 'english.json'), encoding='utf-8'))['stages']['KS3']['d']
    return {'cur-draft': f'{dw:,}', 'cur-now': f'{cw:,}', 'cur-eng': f"{round((d['kept'] + d['reworked']) / d['n'] * 100)}%"}


def grade_figures(rc):
    """Achievement grades at every secondary school with a report card, lowest first, as the Ofsted Explorer's door shows them."""
    colour = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02']
    g = [GRADES.index(r['g_ach']) for r in rc if r['phase'] == 'Secondary' and r.get('g_ach') in GRADES]
    return {'ach-n': f'{len(g):,}', 'ach-bar': ''.join(f'<i style="flex:{g.count(k)};background:{colour[k]}"></i>' for k in (4, 3, 2, 1, 0) if g.count(k))}


def write(name, obj):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def data_files(ks4, rc):
    kept = [r for r in ks4 if r.get('ss_mean') and r.get('a8')]
    dots = [[int(r['urn']), round(float(r['ss_mean']) * 10), round(float(r['a8']) * 10),
             GRADES.index(r['g_ach']) if r.get('g_ach') in GRADES else -1]
            for r in kept]
    write('dots.json', dots)
    write('names.json', [f"{r['name']}, {r['la']}" for r in kept])
    att = set(json.load(open(os.path.join(SITE, 'attendance', 'data', 'schools.json'), encoding='utf-8'))['data']['urn'])
    att = {int(u) for u in att}
    rows = {int(r['urn']): r for r in list(ks4) + list(rc)}
    write('oe.json', {'urn': sorted(rows),
                      'only': [[u, rows[u]['name'], rows[u].get('town') or rows[u].get('la') or '', rows[u].get('postcode') or '']
                               for u in sorted(rows) if u not in att]})
    return len(dots)


def stamp(figs):
    page = open(PAGE, encoding='utf-8').read()

    def sub(m):
        if m.group(1) not in figs:
            raise SystemExit(f'site/index.html: no figure for <!--hm:{m.group(1)}-->')
        return f'<!--hm:{m.group(1)}-->{figs[m.group(1)]}<!--/hm:{m.group(1)}-->'
    new = MARK.sub(sub, page)
    if new != page:
        with open(PAGE, 'w', encoding='utf-8', newline='\n') as f:
            f.write(new)


def main(ks4, rc):
    n = data_files(ks4, rc)
    import findings
    findings.main(ks4, rc)
    import cards
    cards.main()
    import mine
    mine.main(ks4, rc)
    import draw
    Q = draw.main(ks4, rc)
    import ask
    ask.main(Q)
    import year
    year.main(Q, rc)
    import know
    know.main(ks4, rc)
    import parents
    parents.main()
    import opening
    figs = {**opening.main(), 'find': findings.first(), 'find-n': f'{len(findings.F):,}', 'dots-n': f'{n:,}', 'secondaries': f'{len(ks4):,}',
            **week_figures(rc), **attendance_figures(), **curriculum_figures(),
            **grade_figures(rc)}
    stamp(figs)
    import working
    working.main(ks4, rc)
    import two
    two.main()
    print('home page:', json.dumps({k: v for k, v in figs.items() if k != 'find'}, ensure_ascii=False))

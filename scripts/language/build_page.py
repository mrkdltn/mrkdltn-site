#!/usr/bin/env python3
"""Verbatim page data: builds site/explorer/verbatim/data/ from committed files only.

Runs on every Cloudflare build (called by scripts/build_data.py), with the standard library alone. Inputs:
  data/derived/report_language/refresh/     the monthly refresh (refresh.py; docs/report-language/verbatim-refresh.md):
                                            analyses 1, 2 (table), 3 and 5, the phrase search and the corpus counts
  data/derived/report_language/             the agreed tables of 28 November 2026 (results.md): analyses 4 and 7, the
                                            reading of analysis 2, the validation; and, until the first refresh, the
                                            refreshed tables' first version (corpus_28nov.json describes that corpus)
Outputs (gitignored, rebuilt each time):
  language.json          the figures the page draws
  search/NNN.json        phrase shards (FNV-1a 32-bit hash of the phrase, mod NSHARD; the page hashes the same way)
  snip/NNN.json          snippet sentences, CHUNK to a file, in the pool's random order
  search/meta.json       denominators and labels for the search
  csv/*.csv              every eligible phrase's z-score, one file per area (analysis 1, all three runs)
No URN, school name or school-level row is in any input or output.

  python3 scripts/language/build_page.py     # the page data, and the corpus figures written into the static pages
                                             # between <!--vb:KEY--> and <!--/vb:KEY--> (STAMPED), every build
"""
import csv, gzip, io, json, os, re, shutil, sys

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FIXED = os.path.join(REPO, 'data', 'derived', 'report_language')
REF = os.path.join(FIXED, 'refresh')
SRC = REF if os.path.exists(os.path.join(REF, 'refresh.json')) else FIXED
OUT = os.path.join(REPO, 'site', 'explorer', 'verbatim', 'data')
NSHARD = 128
CHUNK = 250
LEAN = 3.29
TOP = 12
MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
         'November', 'December']
# static pages carrying corpus figures between <!--vb:KEY--> and <!--/vb:KEY--> (written by --stamp)
STAMPED = [os.path.join(REPO, 'site', 'explorer', 'verbatim', 'index.html'),
           os.path.join(REPO, 'site', 'explorer', 'index.html'),
           os.path.join(REPO, 'site', 'index.html')]

AREAS = [('inclusion', 'Inclusion'), ('curriculum_teaching', 'Curriculum and teaching'), ('achievement', 'Achievement'),
         ('attendance_behaviour', 'Attendance and behaviour'), ('personal_development', 'Personal development and wellbeing'),
         ('early_years', 'Early years'), ('post16', 'Post-16 provision'), ('leadership_governance', 'Leadership and governance')]
LABEL = dict(AREAS)
KEY = {v: k for k, v in AREAS}
GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']
PHASES = ['Primary', 'Secondary', 'Special', 'Nursery', 'Alternative provision']


def long_date(iso):
    y, m, d = iso[:10].split('-')
    return f'{int(d)} {MONTH[int(m) - 1]} {y}'


def corpus():
    """The refreshed corpus as refresh.py describes it; before the first refresh, the corpus of 28 November 2026."""
    p = os.path.join(REF, 'refresh.json')
    return json.load(open(p if os.path.exists(p) else os.path.join(FIXED, 'corpus_28nov.json'), encoding='utf-8'))


def srcline(c):
    return 'Ofsted report cards 10 Nov 2025 to %s (OGL v3.0); mrkdltn.com/explorer/verbatim' % long_date(c['cutoff'])


def fnv1a(s):
    h = 0x811c9dc5
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xffffffff
    return h


def rows(name, base=None):
    p = os.path.join(base or SRC, name)
    f = gzip.open(p, 'rt', encoding='utf-8') if p.endswith('.gz') else open(p, encoding='utf-8')
    with f:
        return list(csv.DictReader(f))


def num(v, d=None):
    try:
        return round(float(v), d) if d is not None else float(v)
    except (TypeError, ValueError):
        return None


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'))


def search():
    sdir = os.path.join(SRC, 'search')
    meta = json.load(open(os.path.join(sdir, 'meta.json'), encoding='utf-8'))
    table = json.load(gzip.open(os.path.join(sdir, 'phrases.json.gz'), 'rt', encoding='utf-8'))
    snips = json.load(gzip.open(os.path.join(sdir, 'snippets.json.gz'), 'rt', encoding='utf-8'))
    shards = [{} for _ in range(NSHARD)]
    for p, rec in table.items():
        shards[fnv1a(p) % NSHARD][p] = rec
    for d in ('search', 'snip'):
        shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
    for i, sh in enumerate(shards):
        dump(os.path.join(OUT, 'search', '%03d.json' % i), sh)
    nchunk = -(-len(snips) // CHUNK)
    for i in range(nchunk):
        dump(os.path.join(OUT, 'snip', '%03d.json' % i), snips[i * CHUNK:(i + 1) * CHUNK])
    stop = sorted(l.strip() for l in open(os.path.join(REPO, 'scripts', 'language', 'stopwords.txt'), encoding='utf-8')
                  if l.strip() and not l.startswith('#'))
    meta = dict(meta, nshard=NSHARD, chunk=CHUNK, nchunk=nchunk, stop=stop)
    dump(os.path.join(OUT, 'search', 'meta.json'), meta)
    return meta, NSHARD + nchunk + 1


def distinctive(corp):
    """Analysis 1: for each run, area and comparison run, the TOP phrases each way with |z| >= 3.29, plus counts."""
    summ = rows('a1_summary.csv')
    out = {}
    for s in summ:
        run, area, comp = s['run'], s['area'], s['comparison']
        hi, lo = comp.split(' v ')
        out.setdefault(run, {}).setdefault(KEY[area], []).append({
            'higher': hi, 'lower': lo, 'status': s['status'], 'n_hi': s['sections_higher'], 'n_lo': s['sections_lower'],
            'eligible': int(s['eligible_phrases']) if s['eligible_phrases'] else None,
            'lean_hi': int(s['lean_higher']) if s['lean_higher'] else None,
            'lean_lo': int(s['lean_lower']) if s['lean_lower'] else None, 'up': [], 'down': []})
    idx = {(r, a, c['higher']): c for r, d in out.items() for a, cs in d.items() for c in cs}
    per_area = {k: [] for k, _ in AREAS}
    for r in rows('a1_phrases.csv.gz'):
        per_area[KEY[r['area']]].append(r)
        z = num(r['z'])
        if z is None or abs(z) < LEAN:
            continue
        c = idx[(r['run'], KEY[r['area']], r['comparison'].split(' v ')[0])]
        c['up' if z > 0 else 'down'].append([r['phrase'], round(z, 2), num(r['share_higher'], 4), num(r['share_lower'], 4),
                                             int(r['sections_higher']), int(r['sections_lower'])])
    for c in idx.values():
        c['up'] = sorted(c['up'], key=lambda x: -x[1])[:TOP]
        c['down'] = sorted(c['down'], key=lambda x: x[1])[:TOP]
    # downloads: every eligible phrase's z-score, by area
    cols = ['run', 'area', 'comparison', 'phrase', 'tokens', 'sections_higher', 'sections_lower', 'share_higher',
            'share_lower', 'log_odds', 'z', 'z_prior_250', 'z_prior_4000', 'reading']
    shutil.rmtree(os.path.join(OUT, 'csv'), ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'csv'), exist_ok=True)
    for k, rs in per_area.items():
        with open(os.path.join(OUT, 'csv', 'distinctive-%s.csv' % k.replace('_', '-')), 'w', encoding='utf-8', newline='') as fh:
            w = csv.writer(fh)
            w.writerow(cols + ['source'])
            for r in rs:
                w.writerow([r[k] for k in cols] + [srcline(corp)])
    return out, len(per_area)


def echo(last):
    """The echo table; by month, complete months only (to the last complete month before the cut-off)."""
    out = {'all': None, 'area': [], 'area_grade': [], 'month': [], 'phase': [], 'version': []}
    keep = ('sections', 'reports', 'in_force', 'in_force_lo', 'in_force_hi', 'like_for_like', 'like_for_like_lo', 'like_for_like_hi')
    for r in rows('a2_echo.csv'):
        g = r['grouping']
        rec = {k: r[k] for k in ('area', 'grade', 'phase', 'month', 'version') if r[k]}
        for k in keep:
            rec[k] = num(r[k], 3) if k not in ('sections', 'reports') else (None if r[k] == '<10' else int(r[k]))
        if g == 'all':
            out['all'] = rec
        elif g == 'month':
            if r['month'] <= last and rec['like_for_like'] is not None:
                out[g].append(rec)
        elif g in ('area', 'phase', 'version'):
            out[g].append(rec)
        elif g == 'area x grade':
            out['area_grade'].append(rec)
    return out


def themes():
    val = {r['theme']: r for r in rows('a3_validation.csv', FIXED)}
    out = []
    for r in rows('a3_themes.csv'):
        if r['grouping'] not in ('lowest area grade', 'all reports', 'areas below Expected standard'):
            continue
        if r['phase'] not in ('All phases', 'Primary', 'Secondary'):
            continue
        out.append([r['grouping'], r['phase'], r['level'], r['theme'], int(r['reports']) if r['reports'].isdigit() else None,
                    r['carrying'], num(r['share'], 4), num(r['lo'], 4), num(r['hi'], 4)])
    labels = {r['theme']: r['label'] for r in val.values()}
    v = [{'theme': t, 'label': r['label'], 'hand': int(r['hand']), 'lexicon': int(r['lexicon']), 'both': int(r['both']),
          'precision': num(r['precision'], 3), 'recall': num(r['recall'], 3), 'warn': bool(r['warning'])} for t, r in val.items()]
    return {'rows': out, 'labels': labels, 'validation': v}


def deprivation():
    return [{k: (num(r[k], 4) if k in ('estimate', 'se', 'lo', 'hi', 'p', 'p_holm') else r[k]) for k in r}
            for r in rows('a4_deprivation.csv', FIXED)]


def words_data():
    cross = [r for r in rows('a7_crosstab.csv', FIXED)]
    sp = rows('a7_spearman.csv', FIXED)
    dis = rows('a7_discordance.csv', FIXED)
    val = rows('a7_validation.csv', FIXED)
    return {'cross': cross, 'spearman': sp, 'discordance': dis, 'validation': val}


def figures(c, themes_out):
    """The corpus figures the static pages and the page's text state, formatted (refreshed each month)."""
    n = lambda v: f'{v:,}'
    a1, a3 = c['a1'], c['a3']
    share = {}
    for g, ph, lv, t, _, _, sh, _, _ in themes_out['rows']:
        if g == 'lowest area grade' and ph == 'All phases':
            share[(lv, t)] = sh
    pc = lambda lv, t: '' if share.get((lv, t)) is None else '%d%%' % round(100 * share[(lv, t)])
    ipr = a3['items_per_report_by_lowest_grade']
    periods = c['periods']
    f = {
        'reports': n(c['reports']), 'cutoff': long_date(c['cutoff']), 'sections': n(c['sections']),
        'sentences': n(c['sentences']), 'v11': n(c['by_version'].get('v1.1', 0)), 'v20': n(c['by_version'].get('v2.0', 0)),
        'a1-run': n(a1['run']), 'a1-comparisons': n(a1['comparisons']), 'a1-lean': n(a1['lean']),
        'a1-eligible': n(a1['eligible']),
        'a1-kept': ('all %s and %s (%s%%)' % (n(a1['kept_prior_250']), n(a1['kept_prior_4000']),
                                              '%.1f' % (100 * a1['kept_prior_4000'] / a1['lean']))
                    if a1['kept_prior_250'] == a1['lean'] else
                    '%s and %s' % (n(a1['kept_prior_250']), n(a1['kept_prior_4000']))),
        'ns-strong': '%.1f' % ipr.get('Strong standard', float('nan')), 'ns-urgent': '%.1f' % ipr.get('Urgent improvement', float('nan')),
        'ns-lead': '%s of reports to %s' % (pc('Strong standard', 'leadership'), pc('Urgent improvement', 'leadership')),
        'ns-staff': '%s to %s' % (pc('Strong standard', 'staff_development'), pc('Urgent improvement', 'staff_development')),
        'ns-beh': '%s to %s' % (pc('Strong standard', 'behaviour'), pc('Urgent improvement', 'behaviour')),
        'ns-other': '%.1f%%' % (100 * a3['items_other_share']), 'ns-reports': n(a3['reports_with_items']),
        'phrases': n(c['search']['phrases']),
        'first-month': '%s (%s reports)' % ('November 2025', n(c['by_month'].get('2025-11', 0))),
        'last-period': period_words(periods[-1]),
    }
    f['phase-table'] = ''.join('<tr><td>%s</td><td class="n">%s</td></tr>' % (p, n(c['by_phase'].get(p, 0))) for p in PHASES) + \
        '<tr><td><b>All</b></td><td class="n"><b>%s</b></td></tr>' % n(c['reports'])
    f['grade-table'] = ''.join('<tr><td>%s</td>%s</tr>' % (a, ''.join('<td class="n">%s</td>' % (
        v if v == '<10' else n(int(v))).replace('<', '&lt;') for v in c['grades_by_area'][a])) for _, a in AREAS)
    return f


def period_words(p):
    ms = p.split('+')
    w = lambda m: MONTH[int(m[5:7]) - 1]
    if len(ms) == 1:
        return f'{w(ms[0])} {ms[0][:4]}'
    a, b = ms[0], ms[-1]
    if a[:4] == b[:4]:
        return f'{w(a)} to {w(b)} {b[:4]}' if len(ms) > 2 else f'{w(a)} and {w(b)} {b[:4]}'
    return f'{w(a)} {a[:4]} to {w(b)} {b[:4]}' if len(ms) > 2 else f'{w(a)} {a[:4]} and {w(b)} {b[:4]}'


MARK = re.compile(r'<!--vb:([a-z0-9-]+)-->(.*?)<!--/vb:\1-->', re.S)


def stamp(f, paths=STAMPED, write=True):
    """Write the figures into each marked span of the static pages. Returns {path: [keys changed]}; a marked key with
    no figure is an error, so a page cannot silently keep an old count."""
    changed = {}
    for p in paths:
        if not os.path.exists(p):
            continue
        html = open(p, encoding='utf-8').read()
        keys = []
        def sub(m):
            k = m.group(1)
            if k not in f:
                raise SystemExit(f'{os.path.relpath(p, REPO)}: no figure for <!--vb:{k}-->')
            if m.group(2) != f[k]:
                keys.append(k)
            return f'<!--vb:{k}-->{f[k]}<!--/vb:{k}-->'
        new = MARK.sub(sub, html)
        if keys:
            changed[p] = keys
            if write:
                open(p, 'w', encoding='utf-8').write(new)
    return changed


def main(argv=None):
    if not os.path.isdir(FIXED):
        print('build_page: no report-language inputs; skipped', file=sys.stderr)
        return
    c = corpus()
    os.makedirs(OUT, exist_ok=True)
    smeta, nfiles = search()
    d, ncsv = distinctive(c)
    fixed = json.load(open(os.path.join(FIXED, 'summary.json'), encoding='utf-8'))
    th = themes()
    figs = figures(c, th)
    data = {'built': c['cutoff'],
            'summary': {k: c[k] for k in ('cutoff', 'first_inspection', 'last_complete_month', 'reports', 'sections',
                                          'sentences', 'by_version', 'by_phase')},
            'fixed': {'date': fixed['cutoff'], 'reports': fixed['reports'], 'sections': fixed['sections']},
            'refreshed': SRC == REF,
            'a1_summary': c['a1'], 'distinctive': d, 'echo': echo(c['last_complete_month']),
            'echo_reading': fixed.get('a2_reading'), 'themes': th, 'next_steps': c['a3'],
            'deprivation': deprivation(), 'words': words_data(),
            'months': c.get('a5_months'), 'areas': AREAS, 'figures': figs,
            'search': {k: smeta[k] for k in ('phrases', 'min_df', 'nshard', 'nchunk', 'snippets', 'periods')}}
    dump(os.path.join(OUT, 'language.json'), data)
    stale = stamp(figs)       # every build: the static pages always state the figures of the data they ship with
    if stale:
        print('build_page: wrote the current figures into %s (commit them)'
              % ', '.join(f'{os.path.relpath(p, REPO)} ({", ".join(k)})' for p, k in stale.items()), file=sys.stderr)
    print('build_page: %d phrases in %d search files, %d CSV, language.json (%s, %s report cards to %s)'
          % (smeta['phrases'], nfiles, ncsv, 'refreshed' if SRC == REF else 'tables of 28 November 2026',
             figs['reports'], figs['cutoff']), file=sys.stderr)


if __name__ == '__main__':
    main()

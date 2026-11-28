#!/usr/bin/env python3
"""Report Language page data: builds site/explorer/language/data/ from committed files only.

Runs on every Cloudflare build (called by scripts/build_data.py), with the standard library alone. Inputs:
  data/derived/report_language/*.csv, *.csv.gz, summary.json   the agreed aggregate tables (results.md)
  data/derived/report_language/search/                         the phrase-search tables (build_search.py)
Outputs (gitignored, rebuilt each time):
  language.json          the figures the page draws
  search/NNN.json        phrase shards (FNV-1a 32-bit hash of the phrase, mod NSHARD; the page hashes the same way)
  snip/NNN.json          snippet sentences, CHUNK to a file, in the pool's random order
  search/meta.json       denominators and labels for the search
  csv/*.csv              every eligible phrase's z-score, one file per area (analysis 1, all three runs)
No URN, school name or school-level row is in any input or output.
"""
import csv, gzip, io, json, os, shutil, sys

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SRC = os.path.join(REPO, 'data', 'derived', 'report_language')
OUT = os.path.join(REPO, 'site', 'explorer', 'language', 'data')
NSHARD = 128
CHUNK = 250
LEAN = 3.29
TOP = 12
SRCLINE = 'Ofsted report cards 10 Nov 2025 to 28 Nov 2026 (OGL v3.0); mrkdltn.com/explorer/language'

AREAS = [('inclusion', 'Inclusion'), ('curriculum_teaching', 'Curriculum and teaching'), ('achievement', 'Achievement'),
         ('attendance_behaviour', 'Attendance and behaviour'), ('personal_development', 'Personal development and wellbeing'),
         ('early_years', 'Early years'), ('post16', 'Post-16 provision'), ('leadership_governance', 'Leadership and governance')]
LABEL = dict(AREAS)
KEY = {v: k for k, v in AREAS}
GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']


def fnv1a(s):
    h = 0x811c9dc5
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xffffffff
    return h


def rows(name):
    p = os.path.join(SRC, name)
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


def distinctive():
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
                w.writerow([r[c] for c in cols] + [SRCLINE])
    return out, len(per_area)


def echo():
    out = {'all': None, 'area': [], 'area_grade': [], 'month': [], 'phase': [], 'version': []}
    keep = ('sections', 'reports', 'in_force', 'in_force_lo', 'in_force_hi', 'like_for_like', 'like_for_like_lo', 'like_for_like_hi')
    for r in rows('a2_echo.csv'):
        g = r['grouping']
        rec = {k: r[k] for k in ('area', 'grade', 'phase', 'month', 'version') if r[k]}
        for k in keep:
            rec[k] = num(r[k], 3) if k not in ('sections', 'reports') else (None if r[k] == '<10' else int(r[k]))
        if g == 'all':
            out['all'] = rec
        elif g in ('area', 'phase', 'version', 'month'):
            out[g].append(rec)
        elif g == 'area x grade':
            out['area_grade'].append(rec)
    return out


def themes():
    val = {r['theme']: r for r in rows('a3_validation.csv')}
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
            for r in rows('a4_deprivation.csv')]


def words_data():
    cross = [r for r in rows('a7_crosstab.csv')]
    sp = rows('a7_spearman.csv')
    dis = rows('a7_discordance.csv')
    val = rows('a7_validation.csv')
    return {'cross': cross, 'spearman': sp, 'discordance': dis, 'validation': val}


def main():
    if not os.path.isdir(SRC):
        print('build_page: no report-language inputs; skipped', file=sys.stderr)
        return
    os.makedirs(OUT, exist_ok=True)
    smeta, nfiles = search()
    d, ncsv = distinctive()
    summary = json.load(open(os.path.join(SRC, 'summary.json'), encoding='utf-8'))
    data = {'built': summary.get('cutoff'), 'summary': {k: summary[k] for k in ('cutoff', 'reports', 'sections', 'sentences', 'by_version')},
            'a1_summary': summary.get('a1', {}), 'distinctive': d, 'echo': echo(), 'echo_reading': summary.get('a2_reading'),
            'themes': themes(), 'deprivation': deprivation(), 'words': words_data(),
            'months': summary.get('a5_months'), 'areas': AREAS,
            'search': {k: smeta[k] for k in ('phrases', 'min_df', 'nshard', 'nchunk', 'snippets')}}
    dump(os.path.join(OUT, 'language.json'), data)
    print('build_page: %d phrases in %d search files, %d CSV, language.json' % (smeta['phrases'], nfiles, ncsv), file=sys.stderr)


if __name__ == '__main__':
    main()

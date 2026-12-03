#!/usr/bin/env python3
"""Verbatim: the monthly refresh of the descriptive tables and the phrase search (Mark's decision, 3 December 2026).

What is refreshed, by the same code and the same rules as on 28 November 2026 (docs/report-language/plan.md):
  analysis 1   every eligible phrase's z-score by area and neighbouring grades     a1_summary.csv, a1_phrases.csv.gz
  analysis 2   toolkit echo by area, grade, phase, month and version (the table)   a2_echo.csv
  analysis 3   next-steps themes on the frozen v1 lexicon, with the 28 November     a3_themes.csv, a3_items.csv
               validation warnings
  analysis 5   the months as shown (the phrase-by-month table is not drawn on the    a5_months.csv
               page and, by Mark's decision of 3 December 2026, is not kept; the
               agreed copy of 28 November, cited in results.md, stays)
  search       the phrase-search tables and example sentences (build_search.py)    search/
  corpus       counts by phase, version, area and grade                             refresh.json
What is NOT refreshed (it stays as agreed by Mark on 28 November 2026, in data/derived/report_language/): analysis 4
(the deprivation comparison and the descriptives), analysis 7 (words against data), the pre-registered reading of
analysis 2 (whether reports converge on the toolkit's wording, like for like), the validation of the lexicons, and
analysis 6 (not published). The refresh never computes a reading: any new reading on fresh data would be exploratory
and is not shown without Mark.

Months. The plan's rule is kept: a month with fewer than 100 reports joins the following one. The last complete month
is the month before the cut-off's month; later months are left out of analysis 5 and of the echo chart, and in the
search they join the last period shown (as November 2026 joined October on 28 November). One rule is added because a
later cut-off needs it: if the last group of months still has fewer than 100 reports, it joins the group before it.
On the corpus of 28 November 2026 these rules give exactly the months and periods used then.

Outputs go to data/derived/report_language/refresh/ (OUT), never over the agreed tables. Every gzip file is written
with a zero timestamp, so the same corpus gives the same bytes.

  python3 scripts/language/refresh.py --corpus DIR [--cutoff YYYY-MM-DD] [--toolkit-dir DIR] [--out DIR]

The cut-off is, in order: --cutoff; the date of the corpus job's last run (meta.json in the corpus folder); the date
of the newest read in manifest.jsonl.
"""
import argparse, collections, csv, datetime as dt, gzip, io, json, os, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analysis as A  # noqa: E402
import build_search as BS  # noqa: E402
import toolkit as tk  # noqa: E402

FIXED = A.OUT                                   # the agreed tables of 28 November 2026
OUT = os.path.join(A.OUT, 'refresh')
FIXED_DATE = '2026-11-28'
FIRST_INSPECTION = '2025-11-10'
# phrases the page quotes from the findings of 28 November 2026, with the grade each was said to lean towards
QUOTED = [('highly', 'up'), ('very well', 'up'), ('exemplary', 'up'), ('typically', 'Expected standard'),
          ('appropriate', 'Expected standard'), ('in line with', 'Expected standard'), ('however', 'Needs attention'),
          ('enough', 'Needs attention'), ('do not', 'Needs attention'), ('lack', 'Urgent improvement'),
          ('low', 'Urgent improvement'), ('capacity', 'Urgent improvement')]
# a quoted phrase made only of stop words is not counted itself (plan, step 4): the phrases that begin with it are
STOP_ONLY = {'do not'}


def month_before(ym):
    y, m = int(ym[:4]), int(ym[5:7])
    return f'{y - 1}-12' if m == 1 else f'{y}-{m - 1:02d}'


def month_groups(counts, last):
    """Groups of months up to and including `last`: a month with fewer than 100 reports joins the following one (the
    plan's rule, as analysis.month_labels applies it); a last group still under 100 joins the group before it."""
    months = sorted(m for m in counts if m <= last)
    groups, pending = [], []
    for k in months:
        pending.append(k)
        if counts[k] >= 100 or k == months[-1]:
            groups.append(pending)
            pending = []
    if len(groups) > 1 and sum(counts[k] for k in groups[-1]) < 100:
        tail = groups.pop()
        groups[-1] = groups[-1] + tail
    return groups


def cutoff_of(corpus, given=None):
    if given:
        return given
    meta = os.path.join(corpus, 'meta.json')
    if os.path.exists(meta):
        m = json.load(open(meta, encoding='utf-8'))
        if m.get('last_run_at'):
            return m['last_run_at'][:10]
    last = ''
    for line in open(os.path.join(corpus, 'manifest.jsonl'), encoding='utf-8'):
        if line.strip():
            last = max(last, (json.loads(line).get('fetched') or '')[:10])
    if not last:
        sys.exit('no cut-off: pass --cutoff')
    return last


def regzip(path):
    """Rewrite a gzip file with no name and a zero timestamp, so the bytes depend on the content only."""
    raw = gzip.open(path, 'rb').read()
    with open(path, 'wb') as fh:
        with gzip.GzipFile(filename='', mode='wb', fileobj=fh, compresslevel=9, mtime=0) as g:
            g.write(raw)


def drift(fixed_rows, new_rows):
    """For each phrase the page quotes, the (area, comparison) cells in the pooled run where it leans towards the grade
    named on 28 November, then and now. A count, not a reading: it tells Mark if a quoted example stops holding."""
    def cells(rows):
        out = collections.defaultdict(set)
        for r in rows:
            if r['run'] != 'Primary and secondary' or not r['reading'].startswith('leans towards '):
                continue
            hi, lo = r['comparison'].split(' v ')
            g = r['reading'][len('leans towards '):]
            ph = r['phrase']
            for q in STOP_ONLY:
                if ph.startswith(q + ' '):
                    ph = q
            out[(ph, g)].add((r['area'], r['comparison'], 'up' if g == hi else 'down'))
        return out
    f, n = cells(fixed_rows), cells(new_rows)
    res = []
    for p, want in QUOTED:
        def count(c):
            if want == 'up':     # "higher grades lean on": leans towards the higher grade of some comparison
                return sum(len({x for x in v if x[2] == 'up'}) for (ph, g), v in c.items() if ph == p)
            return len(c.get((p, want), ()))
        a, b = count(f), count(n)
        res.append({'phrase': p, 'towards': 'the higher grade' if want == 'up' else want, 'cells_28_nov': a,
                    'cells_now': b, 'holds': (b > 0) if a else None})
    return res


def run(corpus, out=OUT, cutoff=None, toolkit_dir=None, log=print):
    cutoff = cutoff_of(corpus, cutoff)
    last = month_before(cutoff[:7])
    if toolkit_dir:
        tk.TOOLKIT_DIR = toolkit_dir
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    A.OUT = out                                   # analysis.write_csv writes here
    fixed = json.load(open(os.path.join(FIXED, 'summary.json'), encoding='utf-8'))

    reports = A.load_corpus(corpus)
    counts = collections.Counter(r['month'] for r in reports)
    groups = month_groups(counts, last)
    if not groups:
        sys.exit(f'no complete month before the cut-off {cutoff}')
    labels = {m: '+'.join(g) for g in groups for m in g}
    after = sorted(m for m in counts if m > last)
    periods = ['+'.join(g) for g in groups[:-1]] + ['+'.join(groups[-1] + after)]
    pidx = {m: i for i, p in enumerate(periods) for m in p.split('+')}
    early = sorted(m for m in counts if m < groups[0][0])
    if early:
        sys.exit(f'months before the first group: {early}')
    log(f'{len(reports)} report cards to {cutoff}; last complete month {last}; {len(periods)} search periods')

    # analysis 1
    _, rows1, eligible = A.analysis1(reports)
    regzip(os.path.join(out, 'a1_phrases.csv.gz'))
    log('analysis 1 done')
    # analysis 2: the table only. The convergence reading stays as agreed on 28 November and is not recomputed.
    echo, _ = A.echo_measures(reports)
    real_boot = A.boot_diff
    A.boot_diff = lambda *a, **k: (float('nan'), float('nan'), float('nan'))   # no reading is computed
    try:
        A.analysis2(echo)
    finally:
        A.boot_diff = real_boot
    log('analysis 2 table done')
    # analysis 3, with the warnings from the validation of 28 November 2026
    v = fixed['validation_v1']
    warn = {r['theme']: r['warning'] for r in v['a3']['themes'] if r['warning'] and r['theme'] != 'other'}
    a3 = A.analysis3(warn=warn, corpus=corpus)
    log('analysis 3 done')
    # analysis 5
    _, mrows, _ = A.analysis5(reports, eligible, ml=labels)
    os.remove(os.path.join(out, 'a5_phrase_months.csv.gz'))   # not drawn on the page; not kept (Mark, 3 Dec 2026)
    log('analysis 5 done')
    # the phrase search
    sreps = BS.load(corpus, period_of=pidx.__getitem__)
    srep = BS.build(reports=sreps, periods=periods, out=os.path.join(out, 'search'), built=cutoff)
    log('search tables done')

    # the corpus and summary figures the page states
    summ = list(csv.DictReader(open(os.path.join(out, 'a1_summary.csv'), encoding='utf-8')))
    pooled = [r for r in summ if r['run'] == 'Primary and secondary']
    ran = [r for r in pooled if r['status'] == 'run']
    tot = lambda k: sum(int(r[k]) for r in ran)
    lean = tot('lean_higher') + tot('lean_lower')
    fixed_rows = list(csv.DictReader(gzip.open(os.path.join(FIXED, 'a1_phrases.csv.gz'), 'rt', encoding='utf-8')))
    grades = {}
    for a in A.AREAS:
        c = collections.Counter(r['sections'][a]['grade'] for r in reports if a in r['sections'])
        grades[A.AREA_LABEL[a]] = [A.sup(c[g]) for g in A.GRADES]
    smeta = json.load(open(os.path.join(out, 'search', 'meta.json'), encoding='utf-8'))
    mp = os.path.join(corpus, 'meta.json')
    cmeta = json.load(open(mp, encoding='utf-8')) if os.path.exists(mp) else {}
    res = {
        'cutoff': cutoff, 'first_inspection': FIRST_INSPECTION, 'last_complete_month': last,
        'corpus': {k: v for k, v in cmeta.items() if k in ('parser_version', 'last_run_at', 'last_mode', 'full_run_at')},
        'reports': len(reports), 'sections': sum(len(r['sections']) for r in reports),
        'sentences': sum(len(s['sentences']) for r in reports for s in r['sections'].values()),
        'by_phase': {p: sum(1 for r in reports if r['phase'] == p) for p in A.PHASES},
        'by_version': dict(sorted(collections.Counter(r['version'] for r in reports).items())),
        'by_month': dict(sorted(counts.items())),
        'grades_by_area': grades,
        'a1': {'comparisons': len(pooled), 'run': len(ran), 'eligible': tot('eligible_phrases'), 'lean': lean,
               'kept_prior_250': tot('kept_prior_250'), 'kept_prior_4000': tot('kept_prior_4000'),
               'eligible_phrases_pooled': {A.AREA_LABEL[k]: len(v) for k, v in eligible.items()}},
        'a3': a3, 'a5_months': mrows, 'periods': periods,
        'search': {k: smeta['snippets'][k] for k in ('pool_sections', 'sentences', 'phrases_with_snippets',
                                                     'phrases_with_10', 'eligible_sections')} | {'phrases': smeta['phrases']},
        'fixed': {'date': FIXED_DATE, 'reports': fixed['reports'], 'sections': fixed['sections']},
        'drift': drift(fixed_rows, rows1),
    }
    with open(os.path.join(out, 'refresh.json'), 'w', encoding='utf-8') as fh:
        json.dump(res, fh, ensure_ascii=False, indent=1, default=float)
        fh.write('\n')
    log(json.dumps({k: res[k] for k in ('cutoff', 'reports', 'sections', 'a1', 'search')}, default=float))
    return res


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--corpus', default=A.CORPUS, help='folder holding parsed/ and manifest.jsonl (and meta.json)')
    ap.add_argument('--cutoff', help='YYYY-MM-DD (default: the corpus job\'s last run)')
    ap.add_argument('--toolkit-dir', help='folder holding toolkit_v1.1.pdf and toolkit_v2.0.pdf (checksums checked)')
    ap.add_argument('--out', default=OUT)
    a = ap.parse_args(argv)
    run(a.corpus, a.out, a.cutoff, a.toolkit_dir, log=lambda s: print(s, file=sys.stderr, flush=True))


if __name__ == '__main__':
    main()

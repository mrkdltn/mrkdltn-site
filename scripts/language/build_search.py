#!/usr/bin/env python3
"""Report Language: the static phrase-search tables for /explorer/verbatim/ (implementation (a)).

Reads the parsed, name-stripped corpus (outside the repository) and writes aggregate counts plus a fixed set of
snippet sentences to data/derived/report_language/search/ (phrases.json.gz, snippets.json.gz, meta.json). Those files
are committed, because the corpus is not; the site build (scripts/language/build_page.py) expands them into the
page's shards on every Cloudflare build. Run this again only when the corpus changes.

What is counted
  Phrases are the plan's (docs/report-language/plan.md, "Preparing the text"): 1 to 3 consecutive tokens within one
  sentence, after the same preparation (lower case, placeholders and grade words removed and treated as breaks,
  numbers as "#"), stop-word-only phrases dropped. A phrase is kept if at least 10 reports use it anywhere in their
  eight graded area sections or their next steps.

  The unit is the report. For one area, a report counts if its section for that area uses the phrase, and its grade
  is that area's grade. For "all areas", a report counts if any of its graded area sections uses the phrase; for next
  steps, if any next-steps item does. Both of those are shown by the report's lowest area grade.

  Each scope is broken down by grade (5), phase (5) and period (the months of analysis 5; the few reports inspected
  in November 2026 join October). A count from 1 to 9 is written -1 ("<10"). Where a breakdown has exactly one such
  cell, the smallest other non-zero cell is written -2 ("withheld"), so the hidden one cannot be found by subtraction.

Snippets (plan, "Determinism and code": random with a fixed seed, among sections containing the phrase)
  Every section (an area section, or a report's next steps) whose cell (phase x area x grade x period) holds at least
  10 reports is put in one random order, fixed by the seed 20261128, and the first POOL sections in that order form
  the snippet pool. For each phrase and scope, the snippets are the first 10 pool sections that contain it: a simple
  random sample of the sections containing the phrase, of up to 10. Using one order for every phrase lets phrases
  share sentences, so only the pool's sentences are ever published (about 6% of the corpus), and a phrase used in
  few sections may have fewer than 10 snippets or none. A snippet is the first sentence in that section holding the
  phrase, leaving out any sentence with a capitalised word (other than its first) that fewer than 30 reports use, so
  that no snippet names a place, a unit, a partner or a person; the page cuts it to about 40 words around the phrase. It is labelled by phase, area, grade and period only.

  python3 scripts/language/build_search.py            # writes the three files
  python3 scripts/language/build_search.py --measure  # sizes only, writes nothing
"""
import argparse, collections, csv, gzip, json, os, random, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analysis as A  # noqa: E402

OUT = os.path.join(A.OUT, 'search')
MIN_DF = 10
NSNIP = 10
SEED = A.SEED
POOL = 2000          # sections in the snippet pool

SCOPES = ['all', 'inclusion', 'curriculum_teaching', 'achievement', 'attendance_behaviour', 'personal_development',
          'early_years', 'post16', 'leadership_governance', 'next_steps']
SNIP_SCOPES = SCOPES[1:]
PERIODS = ['2025-11', '2025-12+2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-09',
           '2026-10+2026-11']


def period(month):
    if month in ('2025-12', '2026-01'):
        return 1
    if month in ('2026-10', '2026-11'):
        return 9
    return PERIODS.index(month)


def load(corpus=None, period_of=None):
    """corpus: the corpus folder (default A.CORPUS); period_of: month -> period index (default period())."""
    corpus = corpus or A.CORPUS
    period_of = period_of or period
    idx = {r['urn']: r for r in csv.DictReader(open(os.path.join(corpus, 'parsed', 'index.csv'), encoding='utf-8'))
           if r['status'] == 'parsed'}
    reports = []
    for u in sorted(idx, key=int):
        rec = json.load(open(os.path.join(corpus, 'parsed', u + '.json'), encoding='utf-8'))
        low = A.lowest_grade(rec['grades'])
        r = {'phase': A.PHASES.index(rec['phase']), 'period': period_of(rec['insp_month']),
             'low': A.GRADES.index(low) if low else None, 'secs': {}}
        for a in A.AREAS:
            sec = rec['sections'].get(a)
            g = rec['grades'].get(a)
            if sec and g in A.GRADES:
                r['secs'][a] = (A.GRADES.index(g), A.prepare_paragraphs(sec['paragraphs']))
        ns = rec['sections'].get('next_steps')
        if ns and ns.get('items') and r['low'] is not None:
            r['secs']['next_steps'] = (r['low'], A.prepare_paragraphs(ns['items']))
        reports.append(r)
    return reports


CAP = re.compile(r"(?<![\w'’-])[A-Z][A-Za-z]*(?:['’-][A-Za-z]+)*")
PROPER_MIN = 30      # a capitalised word used in fewer reports than this keeps its sentence out of the snippets


def capitals(text):
    """Capitalised words other than the sentence's first: names of places, units, partners, people."""
    return {m.group(0) for m in CAP.finditer(text) if text[:m.start()].strip(" '\"‘“(")}


def sentence_phrases(st):
    return A.phrases(st['segments'])


def suppress(vals):
    """1-9 -> -1; and if exactly one cell is hidden, hide the smallest other non-zero cell too (-2)."""
    out = [(-1 if 0 < v < 10 else v) for v in vals]
    if sum(1 for v in out if v == -1) == 1:
        rest = [(v, i) for i, v in enumerate(out) if v > 0]
        if rest:
            out[min(rest)[1]] = -2
    return out


_CACHE = None


def build(measure=False, pool=POOL, reports=None, periods=None, out=None, built=None):
    """The defaults rebuild the tables of 28 November 2026. The monthly refresh (refresh.py) passes its own reports
    (loaded with its period map), period labels, output folder and cut-off date."""
    global _CACHE
    periods = periods or PERIODS
    out = out or OUT
    if reports is None:
        if _CACHE is None:
            _CACHE = load()
        reports = _CACHE
    npd = len(periods)
    print('reports', len(reports), file=sys.stderr)
    # denominators: reports per scope x grade / phase / period, and per snippet cell
    den = {s: {'n': 0, 'grade': [0] * 5, 'phase': [0] * 5, 'period': [0] * npd} for s in SCOPES}
    cell = collections.Counter()
    for r in reports:
        has_area = any(a in r['secs'] for a in A.AREAS)
        for s in SCOPES:
            if s == 'all':
                if not has_area or r['low'] is None:
                    continue
                g = r['low']
            elif s in r['secs']:
                g = r['secs'][s][0]
            else:
                continue
            d = den[s]
            d['n'] += 1; d['grade'][g] += 1; d['phase'][r['phase']] += 1; d['period'][r['period']] += 1
            if s != 'all':
                cell[(r['phase'], s, g, r['period'])] += 1
    # document frequency over all scopes, then the counts per scope for the phrases kept
    secph = []   # per report: scope -> set of phrases (computed once)
    union = collections.Counter()
    for r in reports:
        d = {}
        for s, (g, sents) in r['secs'].items():
            ph = set()
            for st in sents:
                ph |= sentence_phrases(st)
            d[s] = ph
        secph.append(d)
        u = set()
        for ph in d.values():
            u |= ph
        union.update(u)
    keep = sorted(p for p, n in union.items() if n >= MIN_DF)
    keepset = set(keep)
    del union
    print('phrases kept', len(keep), file=sys.stderr)
    counts = collections.defaultdict(dict)
    def add(p, s, g, r):
        c = counts[p].get(s)
        if c is None:
            c = counts[p][s] = [0] * (11 + npd)
        c[0] += 1; c[1 + g] += 1; c[6 + r['phase']] += 1; c[11 + r['period']] += 1
    for ri, r in enumerate(reports):
        anyarea = set()
        for s, ph in secph[ri].items():
            ph = ph & keepset
            secph[ri][s] = ph
            for p in ph:
                add(p, s, r['secs'][s][0], r)
            if s != 'next_steps':
                anyarea |= ph
        if r['low'] is not None:
            for p in anyarea:
                add(p, 'all', r['low'], r)
    # a sentence naming something few reports name (a place, a unit, a partner) is never a snippet
    capdf = collections.Counter()
    for r in reports:
        u = set()
        for g, sents in r['secs'].values():
            for st in sents:
                u |= capitals(st['text'])
        capdf.update(u)
    def quotable(st):
        return all(capdf[c] >= PROPER_MIN for c in capitals(st['text']))
    # snippets: one random order of every eligible section; the pool is the first POOL of them
    order = [(ri, s) for ri, r in enumerate(reports) for s in r['secs']
             if cell[(r['phase'], s, r['secs'][s][0], r['period'])] >= 10]
    eligible = len(order)
    random.Random(SEED).shuffle(order)
    order = order[:pool]
    sent_id = {}            # (ri, s, si) -> id, in pool order
    sents_out = []
    chosen = collections.defaultdict(lambda: collections.defaultdict(list))   # phrase -> scope -> [id]
    for ri, s in order:
        r = reports[ri]
        g, sents = r['secs'][s]
        seen = set()
        for si, st in enumerate(sents):
            if not quotable(st):
                continue
            for p in sentence_phrases(st) & keepset:
                if p in seen:
                    continue
                seen.add(p)
                targets = [s] + (['all'] if s != 'next_steps' else [])
                for key in targets:
                    lst = chosen[p][key]
                    if len(lst) < NSNIP:
                        k = (ri, s, si)
                        if k not in sent_id:
                            sent_id[k] = len(sents_out)
                            sents_out.append([st['text'], r['phase'], SCOPES.index(s), g, r['period']])
                        lst.append(sent_id[k])
    # one record per phrase: counts per scope, snippet ids per scope (scope given by its index in SCOPES)
    table = {}
    for p in keep:
        sc = {}
        for s in SCOPES:
            c = counts[p].get(s)
            if c and c[0] > 0:
                n = c[0]
                sc[SCOPES.index(s)] = [n if n >= 10 else -1] + suppress(c[1:6]) + suppress(c[6:11]) + suppress(c[11:11 + npd])
        rec = [sc]
        if p in chosen:
            rec.append({SCOPES.index(k): v for k, v in chosen[p].items()})
        table[p] = rec
    with_snip = sum(1 for p in keep if p in chosen)
    full = sum(1 for p in keep if p in chosen and len(chosen[p].get('all', chosen[p].get('next_steps', []))) >= NSNIP)
    sections_total = sum(len(r['secs']) for r in reports)
    meta = {'built': built or A.CUTOFF, 'reports': len(reports), 'phrases': len(keep), 'min_df': MIN_DF, 'scopes': SCOPES,
            'grades': A.GRADES, 'phases': A.PHASES, 'periods': list(periods), 'den': den,
            'snippets': {'per_phrase_scope': NSNIP, 'seed': SEED, 'pool_sections': len(order),
                         'sections': sections_total, 'eligible_sections': eligible, 'sentences': len(sents_out),
                         'phrases_with_snippets': with_snip, 'phrases_with_10': full}}
    rep = {k: meta['snippets'][k] for k in ('pool_sections', 'sentences', 'phrases_with_snippets', 'phrases_with_10')}
    rep['phrases'] = len(keep)
    print(json.dumps(rep), file=sys.stderr)
    if measure:
        return rep
    os.makedirs(out, exist_ok=True)
    def gz(name, obj):
        raw = json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode('utf-8')
        with open(os.path.join(out, name), 'wb') as fh:      # mtime 0: the same input gives the same bytes
            with gzip.GzipFile(filename='', mode='wb', fileobj=fh, compresslevel=9, mtime=0) as g:
                g.write(raw)
    gz('phrases.json.gz', table)
    gz('snippets.json.gz', sents_out)
    with open(os.path.join(out, 'meta.json'), 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    print('wrote', out, file=sys.stderr)
    return rep


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--measure', action='store_true')
    ap.add_argument('--pool', type=int, nargs='*', default=[POOL])
    a = ap.parse_args()
    for k in a.pool:
        build(measure=a.measure, pool=k)

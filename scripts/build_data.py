#!/usr/bin/env python3
"""Build the Ofsted Explorer's data files from the raw sources.

Inputs (data/raw/):
  ks4_model_v3.csv   secondary schools: KS4 results, context, similar-schools model, report card grades
  ks4_years.csv      optional: school-level KS4 results by year (scripts/fetch_ks4_years.py), for 2024/25 beside 2025/26
  ofsted_rc.csv      Ofsted report cards, all phases (monthly management information)
  reports_daily.csv  optional: report cards read from Ofsted's published reports since the last MI release
Outputs (site/explorer/data/):
  ks4.json, rc.json  compact column-major JSON, served compressed by Cloudflare Pages
  nn/0..31.json      similar-schools lists, sharded by URN
  it/0..127.json     inspection timing (scripts/inspection_timing.py), one record per state-funded school, sharded
                     by URN % 128 so a school page fetches only its own shard (under 5 KB compressed)
  build.json         when and from what the data was built

Format (column-major, compresses well): {"n": rows, "cols": [...], "codes": {col: [labels]}, "data": {col: [...]}}.
Grade and band columns hold an index into codes[col]. The 50 similar schools per school are not in ks4.json:
they are split by URN into nn/<urn % 32>.json ({urn: [urns]}) and fetched only for the school being viewed.
dash.js expands everything back into the same string-valued row objects the CSV loader produced, so the
Explorer's code is unchanged.

Run from the repository root: python3 scripts/build_data.py [raw_dir] [out_dir]
"""
import csv, hashlib, json, math, os, sys, datetime

RAW = sys.argv[1] if len(sys.argv) > 1 else 'data/raw'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'site/explorer/data'

GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement',
          'Not applicable', 'Met', 'Not met']
GRADE_COLS = ['g_ach', 'g_ct', 'g_inc', 'g_ab', 'g_pd', 'g_lg', 'g_sg', 'g_p16', 'g_ey']
BANDS = ['Well above', 'Above', 'Close to', 'Below', 'Well below']
# columns the Explorer never reads
KS4_DROP = {'relig', 'ss_z', 'ss_dist', 'ss_mean_25'}
# decimals kept per column (everything else numeric is kept as written)
ROUND = {'lat': 4, 'lng': 4}
NN_SHARDS = 32
IT_SHARDS = 128


def sha(path):
    """SHA-256 of an input file with line endings normalised to LF, so a Windows checkout (CRLF) gives the same
    checksum as Linux and Cloudflare (LF); on an LF file this is the plain sha256sum."""
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read().replace(b'\r\n', b'\n')).hexdigest()


def num(v):
    """Numbers as numbers, keeping the CSV's own precision; '' as None."""
    if v == '' or v is None:
        return None
    try:
        f = float(v)
    except ValueError:
        return v
    if f.is_integer() and '.' not in v and 'e' not in v.lower():
        return int(f)
    return f


def more_rows(ks4, rc, gias):
    """Open mainstream primary schools with key stage 2 results for the latest year (build_ks2.py's names.json lists
    exactly those) that are in neither the results rows nor the report cards: name as the DfE gives it, place from GIAS."""
    have = {r['urn'] for r in ks4} | {r['urn'] for r in rc}
    path = os.path.join(OUT, 'ks2', 'names.json')
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8') as f:
        names = json.load(f)
    out = []
    for urn, (name, la) in names.items():
        g = gias.get(urn)
        if urn in have or not g or g.get('status') != 'Open':
            continue
        out.append({'urn': urn, 'name': name, 'phase': 'Primary', 'region': g.get('region', ''), 'la': g.get('la') or la,
                    'mat': g.get('mat', ''), 'town': g.get('town', ''), 'postcode': g.get('postcode', '')})
    return sorted(out, key=lambda r: int(r['urn']))


def encode(rows, cols, codes, nn_index=None, numeric=()):
    out = []
    for r in rows:
        rec = []
        for c in cols:
            v = r.get(c, '')
            if c in codes:
                rec.append(None if v in ('', None) else codes[c].index(v))
            elif c == 'nn' and nn_index is not None:
                rec.append([nn_index[u] for u in v.split() if u in nn_index] if v else [])
            elif c in numeric:
                x = num(v)
                if isinstance(x, float) and c in ROUND:
                    x = round(x, ROUND[c])
                rec.append(x)
            else:
                rec.append(None if v == '' else v)
        out.append(rec)
    return out


def load(path):
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


EM_FACTORS = ['pa_index', 'nor', 'nonmob_pct', 'dis_pct', 'idaci_q', 'ehc_pct', 'sensup_pct', 'eal_school']


def _lstsq(X, y):
    """Ordinary least squares by the normal equations (small, dependency-free)."""
    k = len(X[0])
    A = [[sum(r[i] * r[j] for r in X) for j in range(k)] + [sum(r[i] * yy for r, yy in zip(X, y))] for i in range(k)]
    for c in range(k):
        p = max(range(c, k), key=lambda i: abs(A[i][c])); A[c], A[p] = A[p], A[c]
        for i in range(k):
            if i != c and A[c][c]:
                f = A[i][c] / A[c][c]; A[i] = [a - f * b for a, b in zip(A[i], A[c])]
    return [A[i][k] / A[i][i] for i in range(k)]


def _fraclogit(X, p, iters=50):
    """Fractional logit (quasi-binomial GLM) by iteratively reweighted least squares. Predictions stay between 0 and 1,
    so a percentage measure such as EM 5+ cannot be expected above 100% or below 0%."""
    beta = [0.0] * len(X[0])
    for _ in range(iters):
        eta = [sum(a * x for a, x in zip(beta, f)) for f in X]
        mu = [1 / (1 + math.exp(-e)) for e in eta]
        w = [max(u * (1 - u), 1e-6) for u in mu]
        sw = [ww ** 0.5 for ww in w]
        z = [e + (y - u) / ww for e, y, u, ww in zip(eta, p, mu, w)]
        nb = _lstsq([[x * s for x in f] for f, s in zip(X, sw)], [zz * s for zz, s in zip(z, sw)])
        done = max(abs(a - c) for a, c in zip(nb, beta)) < 1e-9
        beta = nb
        if done:
            break
    return beta


def enrich_em(ks4):
    """For each school: the mean and spread of its 50 similar schools on em5 (English and maths grade 5+), and the expected
    value from one regression on the same public factors as the Attainment 8 contextual model.
    The similar-schools groups are the Attainment 8 replica's, so these are an approximation."""
    by = {r['urn']: r for r in ks4}
    med = {}
    for f in EM_FACTORS:
        v = sorted(float(r[f]) for r in ks4 if num(r.get(f)) is not None)
        med[f] = v[len(v) // 2] if v else 0.0
    feats = lambda r: [1.0] + [float(r[f]) if num(r.get(f)) is not None else med[f] for f in EM_FACTORS]
    for m in ('em5',):
        rows = [r for r in ks4 if num(r.get(m)) is not None]
        b = _fraclogit([feats(r) for r in rows], [float(r[m]) / 100 for r in rows])
        for r in ks4:
            v = num(r.get(m))
            nb = [float(by[u][m]) for u in (r.get('nn') or '').split() if u in by and num(by[u].get(m)) is not None]
            if nb:
                mean = sum(nb) / len(nb); sd = (sum((x - mean) ** 2 for x in nb) / max(len(nb) - 1, 1)) ** 0.5
                r[m + '_ss'], r[m + '_ssd'] = f'{mean:.2f}', f'{sd:.2f}'
            else:
                r[m + '_ss'] = r[m + '_ssd'] = ''
            r[m + '_cva'] = f'{100 / (1 + math.exp(-sum(a * x for a, x in zip(b, feats(r))))):.2f}' if v is not None else ''


def enrich_years(ks4, path):
    """2024/25 beside 2025/26 (Batch 6, December 2026). From data/raw/ks4_years.csv (scripts/fetch_ks4_years.py):
    each school's 2024/25 GCSE cohort (pupils_25) and English and maths 5+ (em5_25), from its own URN or, where it
    has none for that year, its predecessor's, as a8_25 already is. Then, against the same 50 similar schools as
    2025/26 (today's list), their 2024/25 spread on Attainment 8 (a8_ssd25) and their average and spread on em5
    (em5_ss25, em5_ssd25). The Explorer reads 2024/25 with the same rules as 2025/26 from these. Returns a summary."""
    if not os.path.exists(path):
        for r in ks4:
            for c in ('pupils_25', 'em5_25', 'a8_ssd25', 'em5_ss25', 'em5_ssd25'):
                r[c] = ''
        return None
    yrs = {}
    for y in load(path):
        yrs[(y['year'], y['urn'])] = y
    by = {r['urn']: r for r in ks4}
    took_pred, mism = 0, []
    for r in ks4:
        y = yrs.get(('2025', r['urn']))
        if (y is None or y['a8'] == '') and r.get('pred'):
            p = yrs.get(('2025', r['pred'].split('.')[0]))
            if p is not None and p['a8'] != '':
                y = p; took_pred += 1
        ok = y is not None and y['a8'] != '' and num(r.get('a8_25')) is not None
        if ok and abs(float(y['a8']) - float(r['a8_25'])) > 0.051:
            mism.append(r['urn'])
        r['pupils_25'] = y['pupils'] if ok else ''
        r['em5_25'] = y['em5'] if ok else ''
    if mism:
        raise SystemExit(f'ks4_years.csv and a8_25 disagree for {len(mism)} schools, e.g. {mism[:5]}: refetch or rebuild the model file')
    sd = lambda v, m: (sum((x - m) ** 2 for x in v) / max(len(v) - 1, 1)) ** 0.5
    for r in ks4:
        nb = [by[u] for u in (r.get('nn') or '').split() if u in by]
        a = [float(x['a8_25']) for x in nb if num(x.get('a8_25')) is not None]
        e = [float(x['em5_25']) for x in nb if num(x.get('em5_25')) is not None]
        r['a8_ssd25'] = f'{sd(a, sum(a) / len(a)):.2f}' if len(a) > 1 and num(r.get('ss_diff_25')) is not None else ''
        if len(e) > 1 and num(r.get('em5_25')) is not None:
            m = sum(e) / len(e); r['em5_ss25'], r['em5_ssd25'] = f'{m:.2f}', f'{sd(e, m):.2f}'
        else:
            r['em5_ss25'] = r['em5_ssd25'] = ''
        # the 2024/25 average of the 50 must be the one the model file already holds (ss_mean_25)
        if a and num(r.get('ss_mean_25')) is not None and abs(sum(a) / len(a) - float(r['ss_mean_25'])) > 0.01:
            raise SystemExit(f'2024/25 average of the 50 differs from ss_mean_25 for {r["urn"]}')
    return {'file': os.path.basename(path), 'versions': sorted({f"{int(k[0]) - 1}/{k[0][2:]} {v['version']}" for k, v in yrs.items()}),
            'schools_2024_25': sum(1 for r in ks4 if r['pupils_25'] != ''), 'from_predecessor': took_pred}


def band(g, h, sd):
    """The similar-schools reading: Close to within the margin h, otherwise Above or Below, and Well above or Well
    below where the gap is also larger than the spread (sd) of the 50."""
    if abs(g) <= h:
        return 'Close to'
    return ('Well above' if g > sd else 'Above') if g > 0 else ('Well below' if -g > sd else 'Below')


def calibrate(ks4):
    """Similar-schools margins calibrated on how far gaps actually moved between 2024/25 and 2025/26 (Mark's decision,
    3 December 2026). The one place the similar-schools readings are decided: every page reads the columns written here.

    For each measure (a8, em5), across every school with a gap to the same 50 in both years, the squared change in the gap
    is fitted by least squares as sigma^2 x (1/n1 + 1/n2) + tau^2 (n = each year's GCSE cohort). One year's gap then has
    a standard error sqrt(sigma^2 / n + tau^2 / 2), and its margin is 1.96 times that. Writes, per school:
      ss_band, ss_z, ss_h           Attainment 8, 2025/26 (ss_band and ss_z replace the model file's pupil-level ones)
      a8_band25, a8_h25             Attainment 8, 2024/25 (five ways; ss_band_25 stays three-way for Ofsted's figure)
      em5_band, em5_h, em5_band25, em5_h25   English and maths 5+, both years
    Returns the fit, the calibration check and the before/after counts for model.json and build.json."""
    f = lambda v: float(v) if num(v) is not None else None
    def years(r, m):
        if m == 'a8':
            return ((f(r.get('ss_diff_25')), f(r.get('pupils_25')), f(r.get('a8_ssd25')), f(r.get('a8_25'))),
                    (f(r.get('ss_diff')), f(r.get('pupils')), f(r.get('ss_sd')), f(r.get('a8'))))
        e25, e26 = f(r.get('em5_25')), f(r.get('em5'))
        return ((None if e25 is None or f(r.get('em5_ss25')) is None else e25 - f(r['em5_ss25']), f(r.get('pupils_25')), f(r.get('em5_ssd25')), e25),
                (None if e26 is None or f(r.get('em5_ss')) is None else e26 - f(r['em5_ss']), f(r.get('pupils')), f(r.get('em5_ssd')), e26))
    def old_se(m, n, sd, v):   # the pupil-level margins used until 3 December 2026, for the before/after counts
        if m == 'a8':
            return math.sqrt(14.2 ** 2 / n + sd * sd / 50)
        p = min(99, max(1, v)); return math.sqrt(p * (100 - p) / n + sd * sd / 50)
    out = {'basis': 'gap to the same 50 similar schools, 2024/25 final and 2025/26 provisional', 'fit': {}, 'changed': {}}
    for m in ('a8', 'em5'):
        X, Y, pairs = [], [], []
        for r in ks4:
            a, b = years(r, m)
            if None not in a and None not in b and a[1] > 0 and b[1] > 0:
                X.append(1 / a[1] + 1 / b[1]); Y.append((b[0] - a[0]) ** 2); pairs.append((a, b))
        if len(pairs) < 500:
            raise SystemExit(f'calibrate: only {len(pairs)} schools with both years for {m}; is data/raw/ks4_years.csv missing?')
        mx, my = sum(X) / len(X), sum(Y) / len(Y)
        s2 = max(0.0, sum((x - mx) * (y - my) for x, y in zip(X, Y)) / sum((x - mx) ** 2 for x in X)); t2 = max(0.0, my - s2 * mx)
        se = lambda n: math.sqrt(s2 / n + t2 / 2)
        beyond_old = sum(abs(b[0] - a[0]) > 1.96 * math.sqrt(old_se(m, a[1], a[2], a[3]) ** 2 + old_se(m, b[1], b[2], b[3]) ** 2) for a, b in pairs)
        beyond_new = sum(abs(b[0] - a[0]) > 1.96 * math.sqrt(se(a[1]) ** 2 + se(b[1]) ** 2) for a, b in pairs)
        sizes = {}
        for lo, hi in ((0, 100), (100, 150), (150, 200), (200, 250), (250, 10 ** 6)):
            g = [(a, b) for a, b in pairs if lo <= b[1] < hi]
            if g:
                sizes[f'{lo}-{hi if hi < 10 ** 6 else ""}'] = {'schools': len(g), 'beyond': round(sum(abs(b[0] - a[0]) > 1.96 * math.sqrt(se(a[1]) ** 2 + se(b[1]) ** 2) for a, b in g) / len(g), 3)}
        out['fit'][m] = {'sigma': round(math.sqrt(s2), 3), 'tau': round(math.sqrt(t2), 3), 'schools': len(pairs),
                         'beyond_old_margins': round(beyond_old / len(pairs), 4), 'beyond_new_margins': round(beyond_new / len(pairs), 4),
                         'beyond_by_cohort': sizes, 'margin_at_180': round(1.96 * se(180), 2)}
        for yi, (bc, hc) in enumerate(((m + '_band25', m + '_h25'), ('ss_band' if m == 'a8' else 'em5_band', 'ss_h' if m == 'a8' else 'em5_h'))):
            moves = {}
            for r in ks4:
                g, n, sd, v = years(r, m)[yi]
                if None in (g, n, sd, v) or n <= 0:
                    r[bc] = r[hc] = ''
                    if bc == 'ss_band':
                        r['ss_z'] = ''
                    continue
                h = 1.96 * se(n); new = band(g, h, sd); old = band(g, 1.96 * old_se(m, n, sd, v), sd)
                r[bc], r[hc] = new, f'{h:.3f}'
                if bc == 'ss_band':
                    r['ss_z'] = f'{g / se(n):.2f}'
                moves[old + ' > ' + new] = moves.get(old + ' > ' + new, 0) + 1
            out['changed'][('2024/25 ' if yi == 0 else '2025/26 ') + m] = dict(sorted(moves.items(), key=lambda kv: -kv[1]))
    return out


def write_model(ks4, cal=None):
    """model.json: what the Explorer needs to draw how the comparisons are built. The factor means and standard
    deviations used to standardise, the published similar-schools weights, and the two contextual models' coefficients
    (Attainment 8: least squares, reproduces cva_exp; EM 5+: fractional logit, reproduces em5_cva)."""
    F = EM_FACTORS
    rows = [r for r in ks4 if all(num(r.get(f)) is not None for f in F)]
    X = [[1.0] + [float(r[f]) for f in F] for r in rows]
    st = {}
    for i, f in enumerate(F):
        v = [x[i + 1] for x in X]; m = sum(v) / len(v)
        st[f] = {'mean': m, 'sd': (sum((a - m) ** 2 for a in v) / (len(v) - 1)) ** 0.5}
    a8 = [r for r in rows if num(r.get('a8')) is not None]
    em = [r for r in rows if num(r.get('em5')) is not None]
    b_a8 = _lstsq([[1.0] + [float(r[f]) for f in F] for r in a8], [float(r['a8']) for r in a8])
    b_em = _fraclogit([[1.0] + [float(r[f]) for f in F] for r in em], [float(r['em5']) / 100 for r in em])
    model = {'factors': F, 'stats': st, 'n': len(rows),
             'weights': {'pa_index': 0.46, 'dis_pct': 0.14, 'polar4': 0.11, 'sensup_pct': 0.09, 'nonmob_pct': 0.06,
                         'idaci_q': 0.06, 'ehc_pct': 0.04, 'eal_school': 0.03, 'nor': 0.02},
             'a8': {'form': 'linear', 'coef': b_a8, 'mean_y': sum(float(r['a8']) for r in a8) / len(a8)},
             'em5': {'form': 'logit', 'coef': b_em}, 'margins': cal}
    with open(os.path.join(OUT, 'model.json'), 'w') as f:
        json.dump(model, f, separators=(',', ':'))
    return model


def write_timing(raw, out, as_at):
    """Inspection timing for every state-funded school in Ofsted's MI, read against Ofsted's published policy and the
    inspection regulations (docs/inspection-timing-rules.md). MI is the record; a report card read daily counts only
    where it is newer. Returns the totals for build.json."""
    import inspection_timing as it
    mi_path = os.path.join(raw, 'ofsted_mi_latest.csv')
    if not os.path.exists(mi_path):
        return None
    mi = load(mi_path)
    gias_path, daily_path = os.path.join(raw, 'gias_slim.csv'), os.path.join(raw, 'reports_daily.csv')
    gias = {g['urn']: g for g in load(gias_path)} if os.path.exists(gias_path) else {}
    daily = {d['urn']: d for d in load(daily_path)} if os.path.exists(daily_path) else {}
    meta_path = os.path.join(raw, 'ofsted_mi_meta.json')
    mi_as_at = json.load(open(meta_path)).get('as_at') if os.path.exists(meta_path) else None
    shards, totals, used, closed = {}, {}, 0, 0
    for r in mi:
        g = gias.get(r['urn'], {})
        if (g.get('status') or '') == 'Closed':
            closed += 1
            continue
        row, took = it.merge_daily(r, daily.get(r['urn']))
        used += took
        rec = it.classify(row, g, as_at)
        key = rec['rule'] + ('.' + rec['why'] if rec['why'] else '')
        totals[key] = totals.get(key, 0) + 1
        shards.setdefault(int(r['urn']) % IT_SHARDS, {})[r['urn']] = it.compact(rec)
    d = os.path.join(out, 'it')
    os.makedirs(d, exist_ok=True)
    # the backtest's figures for the panel's one empirical line, only for rule groups with enough inspections
    bt_path = os.path.join(raw, 'inspection_timing_backtest.json')
    emp = {}
    if os.path.exists(bt_path):
        bt = json.load(open(bt_path))
        emp = {k: dict(v, f=bt['window_from'], t=bt['window_to']) for k, v in bt['groups'].items() if v['n'] >= bt.get('min_n', 100)}
    head = {'asat': as_at.isoformat(), 'mi': mi_as_at, 'emp': emp}
    for k in range(IT_SHARDS):
        with open(os.path.join(d, f'{k}.json'), 'w') as f:
            json.dump(dict(head, s=shards.get(k, {})), f, separators=(',', ':'))
    return {'as_at': as_at.isoformat(), 'mi_as_at': mi_as_at, 'schools': sum(totals.values()),
            'closed_skipped': closed, 'daily_report_cards_used': used, 'shards': IT_SHARDS,
            'by_rule': dict(sorted(totals.items(), key=lambda kv: -kv[1]))}


SUBJ_SHARDS = 32   # also in site/explorer/subjects.js


def subjects():
    """GCSE entries by subject for each secondary school, beside its similar schools and England, in SUBJ_SHARDS files
    (subj/<urn mod SUBJ_SHARDS>.json) and subj/meta.json. The rule of 10 was applied by the fetcher."""
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'ks4_subjects.json')
    if not os.path.exists(src):
        print('subjects: no data/raw/ks4_subjects.json, skipped')
        return
    d = json.load(open(src, encoding='utf-8'))
    out = os.path.join(OUT, 'subj')
    os.makedirs(out, exist_ok=True)
    shards = [{} for _ in range(SUBJ_SHARDS)]
    for u, v in d['s'].items():
        shards[int(u) % SUBJ_SHARDS][u] = v
    for i, sh in enumerate(shards):
        with open(os.path.join(out, f'{i}.json'), 'w', encoding='utf-8') as f:
            json.dump(sh, f, separators=(',', ':'))
    with open(os.path.join(out, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump({'meta': d['meta'], 'subj': d['subj'], 'eng': d['eng']}, f, separators=(',', ':'))
    print('subjects:', len(d['s']), 'schools in', SUBJ_SHARDS, 'files')


def main():
    os.makedirs(OUT, exist_ok=True)
    ks4_path, rc_path = os.path.join(RAW, 'ks4_model_v3.csv'), os.path.join(RAW, 'ofsted_rc.csv')
    daily_path = os.path.join(RAW, 'reports_daily.csv')
    ks4, rc = load(ks4_path), load(rc_path)

    # report cards: MI is the record; daily reads add schools or newer inspections only
    daily_added, latest_published = 0, None
    if os.path.exists(daily_path):
        by = {r['urn']: r for r in rc}
        daily = load(daily_path)
        latest_published = max((d.get('published') or '' for d in daily), default='') or None
        for d in daily:
            cur = by.get(d['urn'])
            if cur is None or (d.get('insp_date') or '') > (cur.get('insp_date') or ''):
                base = cur if cur is not None else {c: '' for c in rc[0].keys()}
                merged = dict(base, **{k: v for k, v in d.items() if v != '' and k in rc[0]})
                by[d['urn']] = merged
                daily_added += 1
        rc = list(by.values())
    # Get Information about Schools: fill gaps for new schools; town and postcode for search
    gias_path = os.path.join(RAW, 'gias_slim.csv')
    gias = {g['urn']: g for g in load(gias_path)} if os.path.exists(gias_path) else {}
    in_mi = {r['urn'] for r in load(rc_path)}
    for r in rc:
        g = gias.get(r['urn'], {})
        if r['urn'] not in in_mi:  # MI is the record; GIAS only fills gaps for schools not in it yet
            for c in ('la', 'region', 'mat'):
                if not r.get(c) and g.get(c):
                    r[c] = g[c]
        r['town'], r['postcode'] = g.get('town', ''), g.get('postcode', '')
    if os.path.exists(daily_path):
        # carry newer grades onto the KS4 rows too
        k_by = {r['urn']: r for r in ks4}
        for r in rc:
            k = k_by.get(r['urn'])
            if k and (r.get('insp_date') or '') > (k.get('insp_date') or ''):
                for c in GRADE_COLS + ['insp_date']:
                    if c in k and c in r:
                        k[c] = r[c]

    # --- no figures for groups under 10 (before anything is written) ---
    import data_downloads
    suppressed = data_downloads.suppress_small_groups(ks4)

    # --- English and maths at grade 5+ and 4+: similar-schools averages and a contextual expectation ---
    enrich_em(ks4)
    years = enrich_years(ks4, os.path.join(RAW, 'ks4_years.csv'))
    cal = calibrate(ks4)
    model = write_model(ks4, cal)

    # --- ks4 ---
    cols = [c for c in ks4[0].keys() if c not in KS4_DROP]
    codes = {c: GRADES for c in cols if c in GRADE_COLS}
    codes.update({c: BANDS for c in ('ss_band', 'ss_band_25', 'a8_band25', 'em5_band', 'em5_band25') if c in cols})
    text = {'urn', 'name', 'la', 'region', 'mat', 'type', 'selective', 'pa_imputed', 'insp_date', 'nn',
            'postcode', 'pred', 'district', 'pcon'}
    numeric = [c for c in cols if c not in text and c not in codes]
    nn_index = {r['urn']: i for i, r in enumerate(ks4)}
    for c, labels in codes.items():
        bad = {r[c] for r in ks4 if r[c] not in ('', *labels)}
        if bad:
            raise SystemExit(f'unknown values in {c}: {bad}')
    ks4_out = {'cols': cols, 'codes': codes, 'rows': encode(ks4, cols, codes, None, numeric)}

    # --- report cards, all phases ---
    rcols = ['urn', 'name', 'phase', 'region', 'la', 'mat', 'town', 'postcode', 'idaci_q', 'pupils', 'insp_date'] + \
            [c for c in GRADE_COLS if c in rc[0]]
    rcodes = {c: GRADES for c in rcols if c in GRADE_COLS}
    rcodes['phase'] = sorted({r['phase'] for r in rc})
    rcodes['region'] = sorted({r['region'] for r in rc})
    for c, labels in rcodes.items():
        bad = {r.get(c, '') for r in rc if r.get(c, '') not in ('', *labels)}
        if bad:
            raise SystemExit(f'unknown values in {c}: {bad}')
    rc_out = {'cols': rcols, 'codes': rcodes, 'rows': encode(rc, rcols, rcodes, numeric=('idaci_q', 'pupils'))}

    def colmajor(obj):
        cols, rows = obj['cols'], obj['rows']
        return {'n': len(rows), 'cols': cols, 'codes': obj['codes'], 'data': {c: [r[i] for r in rows] for i, c in enumerate(cols)}}

    # similar-schools lists out of the main file, sharded by URN
    nn_dir = os.path.join(OUT, 'nn'); os.makedirs(nn_dir, exist_ok=True)
    shards = {}
    for r in ks4:
        shards.setdefault(int(r['urn']) % NN_SHARDS, {})[r['urn']] = [int(u) for u in r['nn'].split()] if r['nn'] else []
    for k in range(NN_SHARDS):
        with open(os.path.join(nn_dir, f'{k}.json'), 'w') as f:
            json.dump(shards.get(k, {}), f, separators=(',', ':'))
    i_nn = ks4_out['cols'].index('nn')
    ks4_out = {'cols': [c for c in ks4_out['cols'] if c != 'nn'], 'codes': ks4_out['codes'],
               'rows': [r[:i_nn] + r[i_nn + 1:] for r in ks4_out['rows']]}
    ks4_out, rc_out = colmajor(ks4_out), colmajor(rc_out)

    for name, obj in (('ks4.json', ks4_out), ('rc.json', rc_out)):
        with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))

    timing = write_timing(RAW, OUT, datetime.date.today())

    # primary schools' key stage 2 results (data/raw/ks2, built by hand with fetch_ks2.py and model_ks2.py): ks2/ shards
    import build_ks2
    ks2 = build_ks2.main()

    # primary schools with key stage 2 results and no report card yet: each has a page (build_pages.py), and the page
    # fetches more.json only when it needs one of them, so the Explorer's first load is unchanged
    more = more_rows(ks4, rc, gias)
    mcols = ['urn', 'name', 'phase', 'region', 'la', 'mat', 'town', 'postcode']
    mcodes = {c: sorted({r[c] for r in more if r[c]}) for c in ('phase', 'region', 'la', 'mat')}
    with open(os.path.join(OUT, 'more.json'), 'w', encoding='utf-8') as f:
        json.dump(colmajor({'cols': mcols, 'codes': mcodes, 'rows': encode(more, mcols, mcodes)}), f, ensure_ascii=False, separators=(',', ':'))
    ks2['no_report_card'] = len(more)

    # grades and context (areas page): built weekly by scripts/analysis/grades_context.py, served as it stands
    gc = os.path.join(os.path.dirname(os.path.abspath(RAW)), 'derived', 'grades_context.json')
    if os.path.exists(gc):
        import shutil
        shutil.copyfile(gc, os.path.join(OUT, 'grades_context.json'))

    rc_dates = sorted(r['insp_date'] for r in rc if r.get('insp_date'))
    downloads = data_downloads.write(ks4, rc, rcols, model, OUT)
    now = datetime.datetime.now(datetime.timezone.utc)
    mi_path = os.path.join(RAW, 'ofsted_mi_latest.csv')
    ks2_paths = [os.path.join(RAW, 'ks2', n) for n in ('ks2_schools.csv', 'ks2_model.csv', 'ks2_national.csv')]
    sources = {os.path.basename(p): sha(p) for p in (ks4_path, rc_path, daily_path, gias_path, mi_path, os.path.join(RAW, 'ks4_years.csv'), *ks2_paths) if os.path.exists(p)}
    # data version: build date plus a short fingerprint of the inputs, so two builds from the same inputs share it
    fp = hashlib.sha256(''.join(f'{k}{v}' for k, v in sorted(sources.items())).encode()).hexdigest()[:8]
    commit = os.environ.get('CF_PAGES_COMMIT_SHA', '')
    if not commit:
        try:
            import subprocess
            commit = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, timeout=10).stdout.strip()
        except Exception:
            commit = ''
    meta = {
        'built': now.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'version': now.strftime('%Y-%m-%d') + '-' + fp,
        'commit': commit or None,
        'small_groups_suppressed': suppressed,
        'secondaries': len(ks4), 'report_cards': len(rc), 'daily_reports_merged': daily_added,
        'latest_inspection': rc_dates[-1] if rc_dates else None,
        'latest_published': latest_published,
        'sources': sources,
        'downloads': downloads,
        'inspection_timing': timing,
        'ks2': ks2,
        'ks4_years': years,
        'similar_schools_margins': cal,
    }
    with open(os.path.join(OUT, 'build.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    for n in ('ks4.json', 'rc.json', 'more.json'):
        print(n, os.path.getsize(os.path.join(OUT, n)))
    print(json.dumps(meta, indent=1))

    subjects()    # what pupils take at GCSE (data/raw/ks4_subjects.json, from fetch_ks4_subjects.py)

    # a page and share image per school
    import build_pages
    build_pages.main(ks4, rc, more)
    import build_attendance   # the Attendance Explorer's data (site/attendance/data)
    build_attendance.main()
    build_attendance.schools()
    import build_lens          # the unified view (/one/)
    build_lens.main()
    import build_alike         # Imagine a school and England by likeness
    build_alike.main()
    import build_plot          # Plot anything
    build_plot.main()
    import build_behaviour     # Suspensions and exclusions
    build_behaviour.main()
    import build_play          # Hear the school year and Replay England
    build_play.main()
    # Verbatim: how Ofsted writes report cards (/explorer/verbatim/): figures and search shards from committed tables
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'language'))
    import build_page as language_page
    language_page.main()
    import build_trail          # the pages listed nowhere: after Verbatim, whose sentences one of them uses
    build_trail.main()
    # This week's report cards (/explorer/week/): a page per week of publications and a feed, from the same report cards
    import build_week
    build_week.main(rc)
    # the home page: its counts, the field of schools and the search's list of Ofsted Explorer pages
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'home'))
    import home_data
    home_data.main(ks4, rc)
    build_trail.late()          # one of them turns the home page's findings round

    import build_embeds        # one chart of a tool, for a frame on another site: copies of the tools' own pages
    build_embeds.main()

    # share cards for the main site, then fail the build if any page lacks its share tags
    import site_meta
    import check_meta
    import fingerprint
    site_meta.build()
    # long-lived assets get hashed names under /static/ (Cloudflare builds only, or FINGERPRINT=1)
    if fingerprint.main():
        raise SystemExit('fingerprint failed: see the list above')
    if check_meta.main():
        raise SystemExit('metadata check failed: see the list above')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Primary schools' 50 similar schools and contextual model for the Ofsted Explorer. Needs numpy.

Run by hand after scripts/fetch_ks2.py, or after a new census (not part of the Cloudflare build):
  python3 scripts/model_ks2.py
Reads data/raw/ks2/ks2_schools.csv and data/raw/attendance/school_context.csv (January 2026 census and SEN
statistics); writes data/raw/ks2/ks2_model.csv and ks2_model.json. Method: docs/analysis-plans/primary-results-plan.md.

Similar schools: an open replica of the DfE and Ofsted KS2 similar-schools model (technical note, 16 July 2026, table 1),
with public stand-ins. Factors standardised by the sample standard deviation across the pool, weighted squared Euclidean
distance, 50 nearest. POLAR4 and pupil-based IDACI are not public, so they are left out and the published weights of the
rest are rescaled to add to 1. Ethnicity is never used.

Prior attainment: the DfE's key stage 1 average points score of the 2025/26 Year 6 itself (assessed in summer 2022). The
official model uses KS1 results of pupils then in Years 4 and 5, which are not public by school. Where the score is missing
it is estimated from the other factors by least squares and flagged (ks1_imp = 1).

Contextual model: RWM expected standard (2025/26) as a fractional logit on the same factors, so every expected value is
between 0% and 100%. The in-line band's base is one binomial standard error at the national RWM percentage for the
median primary cohort (the rule that gives about +-4 points for secondaries' EM 5+ at 180 pupils). The four tests that
decide whether its reading is shown were written down before it was fitted (section 13 of the plan); their results are in
ks2_model.json under ctx.tests, and build_ks2.py refuses to show the reading if any fails.
"""
import csv, json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '..', 'data', 'raw')
K = 50
MAINSTREAM = {'CY', 'VA', 'VC', 'FD', 'AC', 'ACC', 'F'}
# published KS2 weights (technical note table 1); POLAR4 0.17 and IDACI 0.07 have no public stand-in
OFFICIAL = {'ks1': 0.38, 'pupils': 0.02, 'stab': 0.06, 'fsm': 0.13, 'idaci': 0.07, 'polar4': 0.17, 'ehc': 0.04, 'sen': 0.09, 'eal': 0.04}
FACTORS = ['ks1', 'fsm', 'sen', 'stab', 'ehc', 'eal', 'pupils']
LABELS = {'ks1': 'Key stage 1 average points (Year 6)', 'fsm': 'Free school meals % (whole school)', 'sen': 'SEN support %',
          'stab': 'Non-mobile % (Year 6)', 'ehc': 'EHC plan %', 'eal': 'EAL %', 'pupils': 'Pupils on roll'}
WEIGHTS = {f: OFFICIAL[f] / sum(OFFICIAL[g] for g in FACTORS) for f in FACTORS}


def fnum(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def fraclogit(X, y, iters=100):
    """The same quasi-binomial IRLS as _fraclogit in build_data.py, with numpy."""
    b = np.zeros(X.shape[1])
    for _ in range(iters):
        mu = 1 / (1 + np.exp(-X @ b))
        w = np.clip(mu * (1 - mu), 1e-9, None)
        z = X @ b + (y - mu) / w
        nb = np.linalg.solve(X.T @ (X * w[:, None]), X.T @ (w * z))
        done = np.max(np.abs(nb - b)) < 1e-10
        b = nb
        if done:
            break
    return b


def main():
    rd = lambda p: list(csv.DictReader(open(os.path.join(RAW, p), encoding='utf-8')))
    S = rd('ks2/ks2_schools.csv')
    C = {r['urn']: r for r in rd('attendance/school_context.csv')}
    nat = {(r['time_period'], r['subject'], r['indicator']): r['value'] for r in rd('ks2/ks2_national.csv')}
    p_nat = float(nat[('202526', 'Reading, writing and maths', 'expected_standard_pupil_percent')]) / 100

    # ---- today's URN for each school: itself; else the academy the DfE names (urn_ac); else its single successor in GIAS
    #      when that successor has no other predecessor (a plain conversion, not a merger). Results stay the DfE's, as published
    #      under the 2025/26 URN; the census context is today's school's.
    G = {g['urn']: g for g in rd('gias_slim.csv')}
    succ_of = {}
    for g in G.values():
        for p in g['pred'].split():
            succ_of.setdefault(p, []).append(g['urn'])
    in_ks2 = {r['urn'] for r in S}
    for r in S:
        if (fnum(r['telig_25']) or 0) < 10:   # no earlier figure where that year group was under 10
            r['rwm_25'] = ''
        u, cur = r['urn'], ''
        if u in C:
            cur = u
        elif r.get('urn_ac') not in ('', '0', None) and r['urn_ac'] in C and r['urn_ac'] not in in_ks2:
            cur = r['urn_ac']
        else:
            s = succ_of.get(u, [])
            if len(s) == 1 and s[0] in C and s[0] not in in_ks2 and G[s[0]]['pred'].split() == [u]:
                cur = s[0]
        r['cur'] = cur
    moved = sum(1 for r in S if r['cur'] and r['cur'] != r['urn'])
    print('carried to a successor URN:', moved)

    # ---- the pool: state-funded mainstream schools with a published 2025/26 RWM figure, 10 or more pupils, and census context
    pool, why = [], {'not mainstream': 0, 'no RWM figure': 0, 'cohort under 10': 0, 'no census context': 0}
    for r in S:
        if r['nftype'] not in MAINSTREAM:
            why['not mainstream'] += 1; continue
        if fnum(r['rwm']) is None:
            why['no RWM figure'] += 1; continue
        if (fnum(r['telig']) or 0) < 10:
            why['cohort under 10'] += 1; continue
        c = C.get(r['cur'], {})
        f = {'fsm': fnum(c.get('fsm_pct')), 'sen': fnum(c.get('sen_pct')), 'ehc': fnum(c.get('ehcp_pct')),
             'eal': fnum(c.get('eal_pct')), 'pupils': fnum(c.get('pupils')), 'stab': fnum(r['ptmobn'])}
        if any(f[k] is None for k in ('fsm', 'sen', 'ehc', 'eal', 'pupils')):
            why['no census context'] += 1; continue
        f['ks1'] = fnum(r['ks1_aps'])
        pool.append((r, f))
    n = len(pool)
    print('pool', n, why)

    # stability missing (a handful): the pool median, flagged
    stab_med = float(np.median([f['stab'] for _, f in pool if f['stab'] is not None]))
    stab_imp = 0
    for _, f in pool:
        if f['stab'] is None:
            f['stab'] = stab_med; f['stab_imp'] = 1; stab_imp += 1
    # prior attainment missing: least squares on the other factors, flagged
    others = [k for k in FACTORS if k != 'ks1']
    have = [f for _, f in pool if f['ks1'] is not None]
    Xo = np.array([[1.0] + [f[k] for k in others] for f in have])
    bo = np.linalg.lstsq(Xo, np.array([f['ks1'] for f in have]), rcond=None)[0]
    r2_imp = 1 - np.var(np.array([f['ks1'] for f in have]) - Xo @ bo) / np.var([f['ks1'] for f in have])
    n_imp = 0
    for _, f in pool:
        f['ks1_imp'] = 0
        if f['ks1'] is None:
            f['ks1'] = float(np.array([1.0] + [f[k] for k in others]) @ bo); f['ks1_imp'] = 1; n_imp += 1
    print(f'KS1: {n - n_imp} published, {n_imp} estimated (R2 of the estimate {r2_imp:.2f}); stability imputed {stab_imp}')

    X = np.array([[f[k] for k in FACTORS] for _, f in pool])
    mean, sd = X.mean(0), X.std(0, ddof=1)
    Z = (X - mean) / sd
    w = np.array([WEIGHTS[k] for k in FACTORS])
    sw = np.sqrt(w)
    Zw = Z * sw
    urns = [r['cur'] for r, _ in pool]
    y = np.array([float(r['rwm']) for r, _ in pool])

    # ---- 50 nearest by weighted squared Euclidean distance (blockwise, so memory stays small)
    nn = np.zeros((n, K), dtype=int)
    dist = np.zeros((n, K))
    sq = (Zw ** 2).sum(1)
    for a in range(0, n, 1000):
        b = min(n, a + 1000)
        D = sq[a:b, None] + sq[None, :] - 2 * Zw[a:b] @ Zw.T
        D[np.arange(b - a), np.arange(a, b)] = np.inf
        idx = np.argpartition(D, K, axis=1)[:, :K]
        dd = np.take_along_axis(D, idx, 1)
        o = np.argsort(dd, 1)
        nn[a:b], dist[a:b] = np.take_along_axis(idx, o, 1), np.maximum(np.take_along_axis(dd, o, 1), 0)

    # ---- contextual model: fractional logit of RWM on the standardised factors
    Xc = np.column_stack([np.ones(n), Z])
    beta = fraclogit(Xc, y / 100)
    exp_ = 100 / (1 + np.exp(-Xc @ beta))
    r2 = float(np.corrcoef(exp_, y)[0, 1] ** 2)
    resid = y - exp_
    # the tests written down before fitting (plan, section 13): five-fold cross-validation, folds by a fixed seed
    fold = np.random.default_rng(20261213).permutation(n) % 5
    cv = np.zeros(n)
    for k in range(5):
        cv[fold == k] = 100 / (1 + np.exp(-Xc[fold == k] @ fraclogit(Xc[fold != k], y[fold != k] / 100)))
    cv_r2 = float(np.corrcoef(cv, y)[0, 1] ** 2)
    tenths = [float(y[i].mean() - cv[i].mean()) for i in np.array_split(np.argsort(cv), 10)]
    tests = {'ks1_coef_positive': bool(beta[1 + FACTORS.index('ks1')] > 0), 'cv_r2_at_least_0.23': cv_r2 >= 0.23,
             'tenths_within_2_points': max(abs(t) for t in tenths) <= 2, 'within_0_100': bool(exp_.min() >= 0 and exp_.max() <= 100)}
    print(f'tests: {tests}; cross-validated R2 {cv_r2:.3f}; actual minus predicted by tenth', [round(t, 2) for t in tenths])
    cohort = np.array([float(r['telig']) for r, _ in pool])
    med = float(np.median(cohort))
    base = 100 * math.sqrt(p_nat * (1 - p_nat) / med)
    # check: year-to-year spread of RWM within schools near the median cohort, per year (difference / sqrt 2)
    d = [float(r['rwm']) - float(r['rwm_25']) for r, _ in pool if fnum(r['rwm_25']) is not None and abs(float(r['telig']) - med) <= 5]
    yy = float(np.std(d, ddof=1) / math.sqrt(2))
    # how much of the variation the similar-schools average explains (for comparison with the DfE's "about a third")
    ss_mean = np.array([y[nn[i]].mean() for i in range(n)])
    r2_ss = float(np.corrcoef(ss_mean, y)[0, 1] ** 2)
    print(f'contextual model: n {n}, pseudo-R2 {r2:.3f}, expected {exp_.min():.1f}% to {exp_.max():.1f}%; '
          f'median cohort {med:g}, base +-{base:.1f} pts; year-to-year spread near the median cohort {yy:.1f} pts (n {len(d)}); '
          f'similar-schools average explains {r2_ss:.3f}')

    col = {k: np.array([fnum(r[k]) if fnum(r[k]) is not None else np.nan for r, _ in pool]) for k in ('rwm', 'rwm_25', 'rwm_hi', 'read', 'writ', 'mat', 'read_ss', 'mat_ss')}

    def group(i, k):
        v = col[k][nn[i]]; v = v[~np.isnan(v)]
        return (float(v.mean()), float(v.std(ddof=1)) if len(v) > 1 else 0.0, int(len(v))) if len(v) else (None, None, 0)

    with open(os.path.join(RAW, 'ks2', 'ks2_model.csv'), 'w', newline='', encoding='utf-8') as fo:
        wr = csv.writer(fo)
        wr.writerow(['urn', 'ks2_urn'] + FACTORS + ['ks1_imp', 'stab_imp', 'ctx_exp', 'ss_rwm', 'ss_rwm_sd', 'ss_rwm_25', 'ss_rwm_25_sd', 'ss_rwm_25_n',
                                         'ss_rwm_hi', 'ss_read_ss', 'ss_mat_ss', 'ss_read', 'ss_writ', 'ss_mat', 'nn_dist', 'nn'])
        for i, (r, f) in enumerate(pool):
            g, g24, gh, gr, gm, ge1, ge2, ge3 = (group(i, k) for k in ('rwm', 'rwm_25', 'rwm_hi', 'read_ss', 'mat_ss', 'read', 'writ', 'mat'))
            fmt = lambda v, p=2: '' if v is None else f'{v:.{p}f}'
            wr.writerow([r['cur'], r['urn'] if r['urn'] != r['cur'] else ''] + [fmt(f[k], 2 if k != 'pupils' else 0) for k in FACTORS] +
                        [f['ks1_imp'], f.get('stab_imp', 0), f'{exp_[i]:.2f}', fmt(g[0]), fmt(g[1]), fmt(g24[0]), fmt(g24[1]), g24[2],
                         fmt(gh[0]), fmt(gr[0]), fmt(gm[0]), fmt(ge1[0]), fmt(ge2[0]), fmt(ge3[0]), f'{dist[i].mean():.3f}', ' '.join(urns[j] for j in nn[i])])
    model = {
        'method': 'docs/analysis-plans/primary-results-plan.md', 'k': K, 'n': n, 'excluded': why,
        'factors': FACTORS, 'labels': LABELS, 'official_weights': OFFICIAL, 'weights': WEIGHTS,
        'stats': {k: {'mean': float(mean[j]), 'sd': float(sd[j])} for j, k in enumerate(FACTORS)},
        'ks1': {'published': n - n_imp, 'estimated': n_imp, 'r2_estimate': round(float(r2_imp), 3)},
        'stab_imputed': stab_imp, 'carried_to_successor': moved,
        'ctx': {'form': 'logit', 'on': 'standardised factors', 'coef': [float(x) for x in beta], 'pseudo_r2': round(r2, 3),
                'min': round(float(exp_.min()), 2), 'max': round(float(exp_.max()), 2), 'resid_sd': round(float(resid.std(ddof=1)), 2),
                'cv_r2': round(cv_r2, 3), 'tenths': [round(t, 2) for t in tenths], 'tests': tests},
        'band': {'national_rwm': p_nat * 100, 'median_cohort': med, 'base': round(base, 2), 'year_to_year_sd': round(yy, 2)},
        'ss_r2': round(r2_ss, 3),
    }
    with open(os.path.join(RAW, 'ks2', 'ks2_model.json'), 'w') as fo:
        json.dump(model, fo, indent=1)


if __name__ == '__main__':
    main()

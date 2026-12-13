#!/usr/bin/env python3
"""Build the Ofsted Explorer's primary results data (key stage 2) from the committed inputs.

Inputs (data/raw/ks2/, from scripts/fetch_ks2.py and scripts/model_ks2.py):
  ks2_schools.csv, ks2_national.csv, ks2_release.json, ks2_model.csv, ks2_model.json
Outputs (site/explorer/data/ks2/):
  <urn % 128>.json  {urn: record}, one record per school with published KS2 results, keyed by today's URN. A school page
                    (or a Pages Function) fetches only its own shard.
  meta.json         national figures, the model, the reading rules, spreads across England and counts of readings
  names.json        {urn: [name, local authority]} for the similar-schools table, fetched only when it is opened

Readings are decided here, once, so every page and every count uses the same rules (method:
docs/analysis-plans/primary-results-plan.md). Small numbers: no figure for a year group under 10, and the DfE's own
suppression codes are never turned into numbers. Special schools are left out, as in the official model.

Record keys: n cohort (eligible pupils, 2025/26); r, hi, rd, wr, ma (% expected standard in RWM, % higher standard in RWM,
% expected in reading, writing, maths); rs, ms (average scaled score, reading and maths); r25, n25 (RWM and year
group size in 2024/25, only where 10 or more pupils); p (KS1-to-KS2 progress in reading, writing and maths, each [score,
lower, upper, % of pupils covered] as the DfE published it, or null); pu (the URN the DfE published the results under, where today's school has a new one); f (model factors, in
model order), ki (prior attainment estimated), ce (contextual expectation), ss [mean, sd] and s25 [mean, sd, n] (the
50 similar schools' RWM in 2025/26 and 2024/25), shi, srs, sms, srd, swr, sma (their higher standard, reading and maths scaled
scores, and expected standard in reading, writing and maths);
nn [[urn, RWM, RWM 2024/25], ...]; R the four readings [label, comparator, gap, lo, hi, reading]; c 1 where the DfE
suppressed the results (small year group) or the year group is under 10.
"""
import csv, json, math, os
from decimal import Decimal, ROUND_HALF_UP

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '..', 'data', 'raw', 'ks2')
OUT = os.path.join(HERE, '..', 'site', 'explorer', 'data', 'ks2')
SHARDS = 128
# The contextual reading is off: on the 2025/26 data the model failed one of the four tests written down before it was
# fitted (plan, sections 13 and 14). With this False, no record, meta file or page carries the contextual expectation or
# its reading; only the tests' results are in meta.json, so the page can say why. With it True the build stops unless
# every test is passed.
KS2_CONTEXT = False
MAINSTREAM = {'CY', 'VA', 'VC', 'FD', 'AC', 'ACC', 'F'}


def fnum(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def rd1(x):
    """One decimal place, halves away from zero (as the Explorer's headline figures round), after clearing float noise."""
    if x is None:
        return None
    d = Decimal(repr(round(x, 6))).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)
    return float(d) + 0.0


def pctile(v, q):
    v = sorted(v); i = (len(v) - 1) * q; lo = math.floor(i)
    return v[lo] + (v[min(lo + 1, len(v) - 1)] - v[lo]) * (i - lo)


def readings(rec, nat, band):
    """The four readings of RWM, with the Explorer's rules for percentages (app.js, EM 5+)."""
    v, n = rec['r'], rec['n']
    pp = min(99, max(1, v))
    seb = math.sqrt(pp * (100 - pp) / n)          # binomial standard error at the school's own percentage, in points
    out = []
    g = v - nat; h = 1.96 * seb
    out.append(['National average', nat, rd1(g), rd1(g - h), rd1(g + h),
                'Close to national' if abs(g) <= h else ('Above national' if g > 0 else 'Below national')])

    def ss_read(mean, sd, val, seb):
        g = val - mean; se = math.sqrt(seb ** 2 + sd ** 2 / 50); h = 1.96 * se
        b = 'Close to' if abs(g) < h else (('Well above' if g > sd else 'Above') if g > 0 else ('Well below' if -g > sd else 'Below'))
        return g, h, b
    if rec.get('ss'):
        m, sd = rec['ss']
        g, h, b = ss_read(m, sd, v, seb)
        out.append(['50 similar schools', rd1(m), rd1(g), rd1(g - h), rd1(g + h), b])
    if rec.get('ce') is not None:
        g = v - rec['ce']; thr = band['base'] * math.sqrt(band['median_cohort'] / n)
        out.append(['Contextual model', rd1(rec['ce']), rd1(g), rd1(g - thr), rd1(g + thr),
                    'In line with expectation' if abs(g) < thr else ('Above expectation' if g > 0 else 'Below expectation')])
    if rec.get('s25') and rec.get('r25') is not None and rec['s25'][2] >= 10:
        m, sd, _ = rec['s25']
        pq = min(99, max(1, rec['r25']))
        g, h, b = ss_read(m, sd, rec['r25'], math.sqrt(pq * (100 - pq) / rec['n25']))   # last year's own year group size
        out.append(['Last year, 2024/25', rd1(m), rd1(g), rd1(g - h), rd1(g + h), b])
    return out


def main():
    rd = lambda p: list(csv.DictReader(open(os.path.join(RAW, p), encoding='utf-8')))
    if not os.path.exists(os.path.join(RAW, 'ks2_schools.csv')):
        print('ks2: no inputs, skipped'); return None
    S = rd('ks2_schools.csv')
    M = {r['ks2_urn'] or r['urn']: r for r in rd('ks2_model.csv')}     # keyed by the URN the DfE published under
    model = json.load(open(os.path.join(RAW, 'ks2_model.json')))
    release = json.load(open(os.path.join(RAW, 'ks2_release.json')))
    natr = {(r['time_period'], r['subject'], r['indicator']): fnum(r['value']) for r in rd('ks2_national.csv')}
    NAT = lambda tp, subj, ind: natr.get((tp, subj, ind))
    nat = {'r': NAT('202526', 'Reading, writing and maths', 'expected_standard_pupil_percent'),
           'hi': NAT('202526', 'Reading, writing and maths', 'higher_standard_pupil_percent'),
           'rd': NAT('202526', 'Reading', 'expected_standard_pupil_percent'),
           'wr': NAT('202526', 'Writing', 'expected_standard_pupil_percent'),
           'ma': NAT('202526', 'Maths', 'expected_standard_pupil_percent'),
           'rs': NAT('202526', 'Reading', 'average_scaled_score'), 'ms': NAT('202526', 'Maths', 'average_scaled_score'),
           'r25': NAT('202425', 'Reading, writing and maths', 'expected_standard_pupil_percent')}
    band = model['band']
    if KS2_CONTEXT and not all(model['ctx']['tests'].values()):
        raise SystemExit(f"ks2: the contextual model fails its tests, so its reading cannot be shown: {model['ctx']['tests']}")
    last = lambda s: fnum(s.get('rwm_25')) if (fnum(s.get('telig_25')) or 0) >= 10 else None
    # neighbours' figures: by today's URN
    by_cur = {r['urn']: r for r in rd('ks2_model.csv')}
    res_by_cur = {}
    for s in S:
        m = M.get(s['urn'])
        if m:
            res_by_cur[m['urn']] = s

    recs, names, counts, suppressed, ks1_flags = {}, {}, {}, 0, []
    for s in S:
        if s['nftype'] not in MAINSTREAM:
            continue
        m = M.get(s['urn'])
        urn = m['urn'] if m else s['urn']
        n = fnum(s['telig'])
        if fnum(s['rwm']) is None and s['rwm'] in ('', 'z'):
            continue                                   # no KS2 year group
        if fnum(s['rwm']) is None or n is None or n < 10:
            recs[urn] = {'c': 1}; suppressed += 1
            continue
        rec = {'n': int(n)}
        for k, c in (('r', 'rwm'), ('hi', 'rwm_hi'), ('rd', 'read'), ('wr', 'writ'), ('ma', 'mat'), ('rs', 'read_ss'), ('ms', 'mat_ss')):
            x = fnum(s[c])
            if x is not None:
                rec[k] = int(x) if x.is_integer() else x
        x = last(s)
        if x is not None:
            rec['r25'], rec['n25'] = int(x) if x.is_integer() else x, int(fnum(s['telig_25']))
        pr = []
        for c in ('read', 'writ', 'mat'):
            v = [fnum(s[f'{c}_{k}']) for k in ('pr', 'lo', 'hi', 'cov')]
            pr.append(v if None not in v and n * v[3] / 100 >= 10 else None)
        if any(pr):
            rec['p'] = pr
        if m:
            if m['ks2_urn']:
                rec['pu'] = m['ks2_urn']
            rec['f'] = [fnum(m[k]) for k in model['factors']]
            rec['ki'] = int(m['ks1_imp'])
            rec['ce'] = fnum(m['ctx_exp'])
            if fnum(m['ss_rwm']) is not None:
                rec['ss'] = [fnum(m['ss_rwm']), fnum(m['ss_rwm_sd'])]
            if fnum(m['ss_rwm_25']) is not None:
                rec['s25'] = [fnum(m['ss_rwm_25']), fnum(m['ss_rwm_25_sd']), int(m['ss_rwm_25_n'])]
            for k, c in (('shi', 'ss_rwm_hi'), ('srs', 'ss_read_ss'), ('sms', 'ss_mat_ss'), ('srd', 'ss_read'), ('swr', 'ss_writ'), ('sma', 'ss_mat')):
                if fnum(m[c]) is not None:
                    rec[k] = fnum(m[c])
            nn = []
            for u in m['nn'].split():
                o = res_by_cur.get(u, {})
                nn.append([int(u), fnum(o.get('rwm')), last(o)])
            rec['nn'] = nn
        rec['R'] = readings(rec, nat['r'], band)
        if not KS2_CONTEXT:
            rec['R'] = [x for x in rec['R'] if x[0] != 'Contextual model']
            rec.pop('ce', None)
        ks1_flags.append(rec.get('ki'))
        for row in rec['R']:
            counts.setdefault(row[0], {}).setdefault(row[5], 0)
            counts[row[0]][row[5]] += 1
        recs[urn] = rec
        names[urn] = [s['name'], s['la']]

    # every expected value must sit within 0-100% (models of percentages)
    bad = [u for u, r in recs.items() if r.get('ce') is not None and not 0 <= r['ce'] <= 100]
    if bad:
        raise SystemExit(f'ks2: contextual expectations outside 0-100%: {bad[:5]}')

    os.makedirs(OUT, exist_ok=True)
    shards = {}
    for u, r in recs.items():
        shards.setdefault(int(u) % SHARDS, {})[u] = r
    for k in range(SHARDS):
        with open(os.path.join(OUT, f'{k}.json'), 'w') as f:
            json.dump(shards.get(k, {}), f, separators=(',', ':'))
    with open(os.path.join(OUT, 'names.json'), 'w', encoding='utf-8') as f:
        json.dump(names, f, ensure_ascii=False, separators=(',', ':'))
    full = [r for r in recs.values() if 'r' in r]
    spread = {}
    for k in ('r', 'hi', 'rs', 'ms'):
        v = [r[k] for r in full if r.get(k) is not None]
        spread[k] = [round(pctile(v, q), 2) for q in (0.05, 0.25, 0.5, 0.75, 0.95)]
    meta = {'year': '2025/26 revised', 'last_year': '2024/25', 'release': release, 'national': nat,
            'model': {k: model[k] for k in ('factors', 'labels', 'weights', 'official_weights', 'stats', 'ks1', 'n', 'k', 'ss_r2')},
            'ctx': model['ctx'] if KS2_CONTEXT else None, 'band': band, 'spread': spread, 'counts': counts,
            'schools': {'with_results': len(full), 'suppressed_or_under_10': suppressed,
                        'matched': sum(1 for r in full if r.get('nn')), 'ks1_published': ks1_flags.count(0),
                        'ks1_estimated': ks1_flags.count(1)},
            'shards': SHARDS}
    meta['ctx_on'] = KS2_CONTEXT
    meta['ctx_tests'] = {k: model['ctx'][k] for k in ('tests', 'cv_r2', 'tenths')}
    meta['schools']['progress'] = [sum(1 for r in full if r.get('p') and r['p'][i]) for i in range(3)]
    with open(os.path.join(OUT, 'meta.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    print('ks2:', json.dumps(meta['schools']), json.dumps(counts))
    return meta['schools']


def records(out=OUT):
    """{urn: record} from the built shards, for build_pages.py (descriptions and share cards). Empty if not built."""
    recs = {}
    for k in range(SHARDS):
        path = os.path.join(out, f'{k}.json')
        if os.path.exists(path):
            recs.update(json.load(open(path)))
    return recs


def national_rwm(out=OUT):
    path = os.path.join(out, 'meta.json')
    return json.load(open(path))['national']['r'] if os.path.exists(path) else None


if __name__ == '__main__':
    main()

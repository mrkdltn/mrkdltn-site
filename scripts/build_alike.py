#!/usr/bin/env python3
"""Data for Imagine a school (/imagine/) and England by likeness (/likeness/): site/assets/alike/<phase>.json.

Every school in the similar-schools match, with the factors it is matched on, where it is, its place on the map of likeness
(data/raw/likeness/, from scripts/model_likeness.py, by hand) and a few published results to look at afterwards. The match itself is
done on the page, with the same factors, standard deviations and published weights as the Explorers, so a real school's own
figures give its own 50 (scripts/check_alike.cjs checks that). Called by build_data.py after build_lens.py.
"""
import csv, json, os

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); RAW = os.path.join(ROOT, 'data', 'raw')
LENS = os.path.join(ROOT, 'site', 'one', 'data', 'near'); OUT = os.path.join(ROOT, 'site', 'assets', 'alike')
# the published weights (DfE and Ofsted similar-schools technical note); POLAR4 and, for primaries, IDACI are not public
KS4_W = {'pa_index': .46, 'dis_pct': .14, 'sensup_pct': .09, 'nonmob_pct': .06, 'idaci_q': .06, 'ehc_pct': .04, 'eal_school': .03, 'nor': .02}


def load(p):
    return list(csv.DictReader(open(p, encoding='utf-8-sig')))


def pool(ph):
    """The factors (keys, sd, mean, weights) and the schools of one phase: {u, f}, in order of URN."""
    if ph == 'S':
        keys, w = list(KS4_W), KS4_W
        rows = [{'u': int(r['urn']), 'f': {k: float(r[k]) for k in keys}, 'r': r} for r in load(os.path.join(RAW, 'ks4_model_v3.csv')) if all(r[k] for k in keys)]
    else:
        m = json.load(open(os.path.join(RAW, 'ks2', 'ks2_model.json'), encoding='utf-8')); keys, w = m['factors'], m['weights']
        rows = [{'u': int(r['urn']), 'f': {k: float(r[k]) for k in keys}, 'r': r} for r in load(os.path.join(RAW, 'ks2', 'ks2_model.csv')) if all(r[k] for k in keys)]
    rows.sort(key=lambda r: r['u']); n = len(rows); mean = {k: sum(r['f'][k] for r in rows) / n for k in keys}
    sd = {k: (sum((r['f'][k] - mean[k]) ** 2 for r in rows) / (n - 1)) ** .5 for k in keys}
    return {'keys': keys, 'w': {k: w[k] for k in keys}, 'sd': sd, 'mean': mean}, rows


def main():
    os.makedirs(OUT, exist_ok=True); core = json.load(open(os.path.join(ROOT, 'site', 'one', 'data', 'core.json'), encoding='utf-8'))
    geo = {r['urn']: (int(r['e']), int(r['n'])) for r in load(os.path.join(RAW, 'attendance', 'school_geo.csv')) if r['e'] and r['n']}
    ks2 = {r['urn']: r['rwm'] if r['rwm'].replace('.', '').isdigit() else None for r in load(os.path.join(RAW, 'ks2', 'ks2_schools.csv'))}
    for ph, res in (('S', ('a8', 'em5', 'pa2')), ('P', ('rwm', 'pa2'))):
        F, rows = pool(ph); N = json.load(open(os.path.join(LENS, ph + '.json'), encoding='utf-8')); at = {u: i for i, u in enumerate(N['u'])}
        if ph == 'P':          # middle and all-through schools have no primary page on /one/, but are in the match
            names = json.load(open(os.path.join(ROOT, 'site', 'explorer', 'data', 'ks2', 'names.json'), encoding='utf-8'))
            for r in rows:
                r['r']['name'], r['r']['la'] = names[str(r['u'])][:2]
                r['r']['region'] = ''
        V = {k: json.load(open(os.path.join(LENS, f'{ph}_{k}.json'))) for k in res}
        xy = {int(r['urn']): (int(r['x']), int(r['y'])) for r in load(os.path.join(RAW, 'likeness', ph + '.csv'))}
        lost = [r['u'] for r in rows if r['u'] not in xy]
        if len(lost) > len(rows) * .01:
            raise SystemExit(f'alike: {len(lost)} schools have no place on the map of likeness; run scripts/model_likeness.py')
        by_la = {v[0]: (core['names'].get(v[2]) or [''])[0] for v in core['names'].values() if v[1] == 'la'}
        las = {}; reg = lambda c: (core['names'].get(core['names'][c][2]) or [''])[0]
        def where(r):
            i = at.get(r['u'])
            if i is not None and N['la'][i] >= 0:
                c = N['las'][N['la'][i]]; return core['names'][c][0], reg(c)
            return (r['r']['la'], r['r']['region'] or by_la.get(r['r']['la'], ''))
        num = lambda v: None if v in ('', None) else round(float(v), 1)
        def val(r, k):
            i = at.get(r['u']); return V[k][i] if i is not None else num(r['r'].get(k) or (ks2.get(r['r'].get('ks2_urn') or str(r['u'])) if k == 'rwm' else None))
        W = [where(r) for r in rows]
        for w in sorted(set(W)):
            las[w] = len(las)
        o = {'keys': F['keys'], 'w': [round(F['w'][k], 5) for k in F['keys']], 'sd': [round(F['sd'][k], 5) for k in F['keys']], 'mean': [round(F['mean'][k], 3) for k in F['keys']],
             'about': json.load(open(os.path.join(RAW, 'likeness', ph + '_about.json'))), 'las': [list(w) for w in las], 'u': [r['u'] for r in rows],
             'n': [N['n'][at[r['u']]] if r['u'] in at else r['r']['name'] for r in rows], 'pg': [r['u'] for r in rows if r['u'] not in at], 'la': [las[w] for w in W],
             'e': [geo.get(str(r['u']), (None,))[0] for r in rows], 'N': [geo.get(str(r['u']), (None, None))[1] for r in rows],
             'x': [xy.get(r['u'], (None,))[0] for r in rows], 'y': [xy.get(r['u'], (None, None))[1] for r in rows],
             'f': [[int(r['f'][k]) if r['f'][k] == int(r['f'][k]) else r['f'][k] for r in rows] for k in F['keys']], 'v': {k: [val(r, k) for r in rows] for k in res},
             'sel': [i for i, r in enumerate(rows) if r['r'].get('selective', '').lower() == 'selective'],
             'src': {k: core['src'][k][0] for k in ('ks4' if ph == 'S' else 'ks2', 'abs', 'sen')},
             'en': {k: core['heads']['E92000001'][ph].get(k) for k in res}}
        json.dump(o, open(os.path.join(OUT, ph + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(f"alike {ph}: {len(rows)} schools, {len(lost)} with no place, {sum(e is None for e in o['e'])} with no location, England {o['en']}")


if __name__ == '__main__':
    main()

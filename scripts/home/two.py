"""Two children, one birthday (/two/): the figures for each local authority, one file for the page (site/assets/home/two.json).

Called by home_data.py in every build. Everything but absence comes from data/raw/places (scripts/fetch_two_children.py, run by hand each
January); absence is the attendance tool's own file. Values keep three decimal places, so the page rounds a figure once and takes every gap
from the stored values. Rules: published averages for places, never one school and never a forecast for a child; no cause is claimed; a
figure that is missing says so on the page.
"""
import csv, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
RAW = os.path.join(ROOT, 'data', 'raw')
ALL = ['low', 'eyfs', 'phonics', 'tables', 'ks2', 'gcse', 'uni', 'pay', 'house']
FSM = ['eyfs', 'phonics', 'tables', 'ks2', 'gcse', 'uni']
ENG = 'E92000001'


def main():
    v, per = {}, {}
    def put(code, key, x):
        v.setdefault(code, {})[key] = round(float(x), 3)
    for k in ALL + ['life']:
        with open(os.path.join(RAW, 'places', 'two_%s.csv' % k), encoding='utf-8') as f:
            for r in csv.DictReader(f):
                per[k] = r['period']
                put(r['code'], {'all': k, 'fsm': k + '_f', 'm': 'lm', 'f': 'lf'}[r['group']], r['value'])
    with open(os.path.join(RAW, 'attendance', 'la_groups.csv'), encoding='utf-8') as f:
        rows = [r for r in csv.DictReader(f) if r['phase'] == 'S' and r['group'] in ('all', 'fsm')]
    last = max(r['period'] for r in rows)
    for r in rows:
        if r['period'] == last and int(r['enrol']) >= 100:
            put(r['code'], 'pa' if r['group'] == 'all' else 'pa_f', float(r['pa']) / 100)
    per['pa'] = last
    with open(os.path.join(RAW, 'attendance', 'areas.csv'), encoding='utf-8') as f:
        name = {r['code']: r['name'] for r in csv.DictReader(f) if r['level'] == 'la'}
    las = {c: v[c] for c in name if 'gcse' in v.get(c, {}) and 'ks2' in v[c]}
    assert len(las) >= 150, len(las)
    assert set(ALL + [k + '_f' for k in FSM] + ['pa', 'pa_f', 'lm', 'lf']) <= set(v[ENG]), 'an England figure is missing'
    for c, d in las.items():
        for k, x in d.items():
            assert (0 < x <= 25) if k.startswith('tables') else (60 < x < 100) if k in ('lm', 'lf') else (15000 < x < 150000) if k == 'pay' else (1 < x < 45) if k == 'house' else 0 < x < 100, (c, k, x)
    out = {'per': per, 'eng': v[ENG], 'la': [dict(c=c, n=name[c], **las[c]) for c in sorted(las, key=lambda c: name[c])]}
    with open(os.path.join(ROOT, 'site', 'assets', 'home', 'two.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    miss = {k: sum(k not in d for d in las.values()) for k in ALL + ['pa', 'lm']}
    print('two children: %d local authorities; missing %s' % (len(las), {k: n for k, n in miss.items() if n}))


if __name__ == '__main__':
    main()

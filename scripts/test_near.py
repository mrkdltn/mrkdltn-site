"""The 50 similar schools Explore draws are the right 50: a secondary school's list must average to the Ofsted Explorer's own figure, and no list may be mostly of the other phase.
On 30 December 2026 all-through schools were given their primary list by mistake, and every page still loaded. Run after scripts/build_data.py."""
import glob, json, sys
J = lambda f: json.load(open(f, encoding='utf-8'))
k = J('site/explorer/data/ks4.json')['data']; a8, ss = dict(zip(k['urn'], k['a8'])), dict(zip(k['urn'], k['ss_mean']))
N = {p: set(J(f'site/one/data/near/{p}.json')['u']) for p in 'PS'}; seen = bad = 0
for f in glob.glob('site/one/data/s/*.json'):
    for u, r in J(f).items():
        if 'nn' not in r:
            continue
        seen += 1
        if sum(x in N[r['p']] for x in r['nn']) < len(r['nn']) * .2:
            bad += 1; print(u, 'has a list of the other phase')
        if r['p'] == 'S' and ss.get(u) is not None:
            v = [a8[str(x)] for x in r['nn'] if a8.get(str(x)) is not None]
            if not v or abs(sum(v) / len(v) - ss[u]) > .06:
                bad += 1; print(u, 'averages differently from the Ofsted Explorer')
print(f'{seen:,} schools with similar schools, {bad} wrong'); sys.exit(bool(bad or not seen))

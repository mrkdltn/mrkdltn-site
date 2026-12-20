"""Tests for the Curriculum Explorer's computed figures. Run: python scripts/test_curriculum.py

Each test recomputes a published figure from the statements or source lists and checks it against the
file the page reads, so a figure on the page cannot drift from its working.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, 'site', 'curriculum', 'data')
fails = []


def check(cond, msg):
    if not cond:
        fails.append(msg)


def load(name):
    return json.load(open(os.path.join(DATA, name), encoding='utf8'))


def test_change():
    import curriculum_change as cc
    out = load('change.json')
    for s in out['subjects']:
        fam = load(s['key'] + '.json')
        again = cc.compute(fam)
        check(again == s['stages'], f'change.json is stale for {s["key"]}')
        # agrees with the build's own per-stage summaries
        for k, row in again.items():
            st = fam['stages'].get(k)
            if not st:
                check(row['dn'] == 0 and row['cn'] == 0, f'{s["key"]} {k}: counts where the build has no stage')
                continue
            for mine, side, theirs in (('dn', 'd', 'n'), ('cn', 'c', 'n'), ('dw', 'd', 'w'), ('cw', 'c', 'w'), ('kept', 'd', 'kept'),
                                       ('reworked', 'd', 'reworked'), ('related', 'd', 'related'), ('new', 'd', 'new'), ('gone', 'c', 'gone')):
                check(row[mine] == st[side][theirs], f'{s["key"]} {k} {mine}: {row[mine]} against the build\'s {st[side][theirs]}')
        a = s['stages'].get('all')
        if a:
            check(a['kept'] + a['reworked'] + a['related'] + a['new'] == a['dn'], f'{s["key"]}: draft bands do not add up')
    # a hand-worked case: a statement for KS1-2 counts in both stages and once overall
    fam = {'d': [{'ks': 'KS1-2', 't': "one two three", 'b': 'new'}, {'ks': 'KS2', 't': 'four', 'b': 'kept'},
                 {'ks': 'KS2', 't': 'w', 'k': 'wordlistitem'}, {'ks': 'KS2', 't': 'title', 'k': 'wordlist'}],
           'c': [{'ks': 'KS2', 't': "it's here", 'b': 'gone'}]}
    r = cc.compute(fam)
    check(r['KS1'] == {'dn': 1, 'cn': 0, 'dw': 3, 'cw': 0, 'kept': 0, 'reworked': 0, 'related': 0, 'new': 1, 'gone': 0, 'listed': 0}, 'worked case KS1')
    check(r['KS2']['dn'] == 2 and r['KS2']['cw'] == 2 and r['KS2']['listed'] == 1 and r['KS2']['gone'] == 1, 'worked case KS2')
    check(r['all']['dn'] == 2 and r['all']['dw'] == 4, 'worked case all')


def test_languages():
    L = load('languages_lists.json')
    draft = json.load(open(os.path.join(ROOT, 'data', 'raw', 'curriculum', '2028', 'draft.json'), encoding='utf8'))
    S = {x['id']: x for x in draft['statements'] if x['subj'] == 'languages'}
    wl = [x for x in S.values() if x['kind'] == 'wordlistitem']
    gr = [x for x in S.values() if x['strand'] == 'Grammar' and x['kind'] == 'cd' and x['stat']]
    check(len(L['items']) == len(wl) == 799, f'vocabulary items: {len(L["items"])} on the page, {len(wl)} in the draft')
    check(len(L['grammar']) == len(gr) == 78, f'grammar statements: {len(L["grammar"])} on the page, {len(gr)} in the draft')
    for r in L['items']:
        x = S.get(r['id'])
        check(x is not None and x['kind'] == 'wordlistitem' and x['ks'] == r['ks'] and x['sub'] == r['cls'], f'item {r["id"]} does not match the draft')
        check(all(r[k] for k in ('en', 'fr', 'de', 'es')), f'item {r["id"]} lacks a label')
        # draft.json keeps one of the item's labels (whichever the RDF library returned first), so check it is one of the four
        check(x is not None and x['text'] in (r['en'], r['fr'], r['de'], r['es']), f'item {r["id"]}: label is not one of its four')
    for r in L['grammar']:
        x = S.get(r['id'])
        check(x is not None and x['text'] == r['text'] and x['ks'] == r['ks'], f'grammar {r["id"]} does not match the draft')
    check(L['commit'] == draft['commit'], 'languages lists and draft.json come from different commits')


def test_alignment():
    import curriculum_ks4 as k4
    K = load('ks4_vocab.json'); L = load('languages_lists.json')
    for text, want in (('chanteur (m) chanteuse (f)', {'chanteur', 'chanteuse'}), ('nuevo/a', {'nuevo', 'nueva'}), ('différent(e)', {'différent', 'différente'}),
                       ('lo / la', {'lo', 'la'}), ('dangereux/se', {'dangereux', 'dangereuse'}), ('sich weigern', {'sich weigern', 'weigern'}),
                       ('tous / toutes e.g. tous mes amis', {'tous', 'toutes'}), ('¿cuál(es)?', {'cuál', 'cuáles'})):
        got = k4.forms(text)
        check(want <= got, f'forms({text!r}) = {sorted(got)}, expected to include {sorted(want)}')
    check('cafe' not in k4.forms('café'), 'accents must be kept')
    annex = k4.load_annex()
    counts, per = k4.compute(L['items'], annex)
    check(counts == K['counts'], 'ks4_vocab.json counts are stale')
    for key, c in counts.items():
        check(c['req'] + c['other'] + c['none'] == c['n'], f'{key}: categories do not add up')
    chk = json.load(open(os.path.join(ROOT, 'data', 'raw', 'curriculum', 'ks4', 'match_check.json'), encoding='utf8'))
    for r in chk['rows']:
        lg = r['lang']; it = next(i for i in L['items'] if i['id'] == r['id'])
        check(k4.match(it[lg], annex[lg])[0] == r['rule_now'], f'hand-check item {r["item"]} has a different verdict now')


def test_threads():
    # a thread's total counts each statement once, however many key stages it is set out across
    T = load('threads.json')
    for t in T['threads']:
        for v, k in (('d', 'td'), ('c', 'tc')):
            n = sum(r['v'] == v and t['key'] in r['th'] for r in T['rows'])
            check(t[k] == n, f'thread {t["key"]} {k}: {t[k]} against {n} statements listed')


TESTS = [test_change, test_languages, test_alignment, test_threads]

if __name__ == '__main__':
    for t in TESTS:
        t()
    if fails:
        print('\n'.join('FAIL ' + f for f in fails)); sys.exit(1)
    print('all %d tests passed' % len(TESTS))

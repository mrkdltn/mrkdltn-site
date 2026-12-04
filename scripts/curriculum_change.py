"""Size of change: for every subject and key stage, how long each curriculum is and how its statements match.

    python scripts/curriculum_change.py       # reads site/curriculum/data/<family>.json, writes change.json

Every figure is counted afresh from the statements themselves (compute()), not copied from the build's
summaries, and the test (scripts/test_curriculum.py) checks the two agree. Terms:

  carried over  a draft statement whose counterpart today is near-identical (band "kept")
  reworded      a draft statement whose counterpart today says the same thing differently (band "reworked")
  related only  a draft statement on the same topic as one today, but not a counterpart
  added         a draft statement with nothing close today (band "new"; an upper bound, see the hand check)
  removed       a statement of today's curriculum with nothing close in the draft (band "gone")
  listed items  draft word list items and phonemes (languages), counted but not matched; list titles are not counted

Words are runs of letters, digits and apostrophes in the statutory statements, as the build counts them.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'site', 'curriculum', 'data')
KS = ('KS1', 'KS2', 'KS3', 'KS4')
COLS = ('cw', 'dw', 'cn', 'dn', 'kept', 'reworked', 'related', 'new', 'gone', 'listed')


def words(t):
    return len(re.findall(r"[A-Za-z0-9']+", t))


def ks_list(r):
    if r.get('y'):
        out = []
        for y in r['y']:
            n = int(y[1:]); k = 'KS1' if n <= 2 else 'KS2' if n <= 6 else 'KS3' if n <= 9 else 'KS4'
            if k not in out:
                out.append(k)
        return out
    m = re.match(r'KS(\d)(?:-(\d))?$', r['ks'])
    return ['KS%d' % i for i in range(int(m.group(1)), int(m.group(2) or m.group(1)) + 1)] if m else []


def compute(fam):
    """One subject's family file -> {stage: counts}, stage in KS1..KS4 and 'all'. A statement set out
    across two key stages counts in each, and once in 'all'."""
    out = {}
    for k in KS + ('all',):
        at = lambda r: k == 'all' or k in ks_list(r)
        d = [r for r in fam['d'] if at(r)]
        c = [r for r in fam['c'] if at(r)]
        dm = [r for r in d if not (r.get('k') or r.get('ns'))]       # matched statements
        cm = [r for r in c if not (r.get('k') or r.get('ns'))]
        row = {'dn': len(dm), 'cn': len(cm), 'dw': sum(words(r['t']) for r in dm), 'cw': sum(words(r['t']) for r in cm),
               'kept': sum(r.get('b') == 'kept' for r in dm), 'reworked': sum(r.get('b') == 'reworked' for r in dm),
               'related': sum(r.get('b') == 'related' for r in dm), 'new': sum(r.get('b') == 'new' for r in dm),
               'gone': sum(r.get('b') == 'gone' for r in cm), 'listed': sum(1 for r in d if r.get('k') in ('wordlistitem', 'phoneme'))}
        if row['dn'] or row['cn'] or row['listed']:
            out[k] = row
    return out


def main():
    idx = json.load(open(os.path.join(DATA, 'index.json'), encoding='utf8'))
    subjects = []
    for f in idx['families']:
        fam = json.load(open(os.path.join(DATA, f['key'] + '.json'), encoding='utf8'))
        subjects.append({'key': f['key'], 'name': f['name'], 'stages': compute(fam)})
    out = {'built': idx['built'], 'draft': {k: idx['draft'][k] for k in ('source', 'release', 'commit_date', 'url')},
           'current': idx['current'], 'cols': COLS, 'subjects': subjects}
    json.dump(out, open(os.path.join(DATA, 'change.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    for s in subjects:
        a = s['stages']['all']
        print('%-40s today %4d st %6d w | draft %4d st %6d w | kept %3d rew %3d rel %3d new %3d gone %3d listed %3d'
              % (s['name'], a['cn'], a['cw'], a['dn'], a['dw'], a['kept'], a['reworked'], a['related'], a['new'], a['gone'], a['listed']))


if __name__ == '__main__':
    main()

"""Cross-subject threads: themes that run through many subjects, traced in the draft and in today's curriculum.

    python scripts/curriculum_threads.py      # reads site/curriculum/data/<family>.json, writes data/threads.json

A statement belongs to a thread when it contains one of the thread's words or phrases (whole words, any
ending where a word is given with *). The lists are published on the page, so every membership can be
checked by eye. Words are chosen to avoid the commonest false friends ("present" is left out of oracy
because of "present tense" and "present data"; "work" is left out of careers because of "works of art").
Statutory statements only; the draft's word lists and phonemes are left out. Run after build_curriculum.py.
"""
import collections, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'site', 'curriculum', 'data')

THREADS = [
    ('oracy', 'Oracy and talk', 'Speaking, listening and discussion as something taught.',
     ['oracy', 'spoken', 'speak*', 'talk*', 'discuss*', 'debat*', 'oral', 'orally', 'conversation*', 'presentation*', 'listen*']),
    ('vocab', 'Vocabulary and subject language', 'Teaching the words and terms of a subject.',
     ['vocabulary', 'terminology', 'subject-specific', 'technical terms', 'key terms', 'language of']),
    ('reading', 'Reading and writing in every subject', 'Reading and writing as part of learning a subject.',
     ['read', 'reading', 'reads', 'texts', 'write', 'writing', 'written']),
    ('ai', 'AI and digital technology', 'Artificial intelligence, digital tools, data online and digital media.',
     ['AI', 'artificial intelligence', 'digital*', 'online', 'internet', 'computer', 'computers', 'computing', 'software', 'programs', 'programming']),
    ('data', 'Data, number and measurement', 'Working with data, graphs, calculation and measurement outside mathematics as well as in it.',
     ['data', 'dataset*', 'graph*', 'chart*', 'statistic*', 'calculat*', 'measur*', 'quantitative', 'numerical']),
    ('climate', 'Sustainability and climate', 'The environment, climate change and sustainable choices.',
     ['sustainab*', 'climate', 'environment*', 'biodiversity', 'carbon', 'renewable', 'net zero', 'pollution', 'conservation']),
    ('democracy', 'Democracy, rights and the law', 'How people govern themselves, rights and responsibilities, and the law.',
     ['democra*', 'rights', 'law', 'laws', 'legal', 'government*', 'parliament*', 'vote', 'voting', 'citizen*', 'justice']),
    ('health', 'Health and wellbeing', 'Physical and mental health, safety and diet.',
     ['health*', 'wellbeing', 'well-being', 'mental health', 'mental wellbeing', 'safe', 'safely', 'safety', 'diet', 'nutrition', 'exercise']),
    ('identity', 'Culture, identity and diversity', 'Cultures, communities, identities and different perspectives.',
     ['cultur*', 'identit*', 'divers*', 'heritage', 'communit*', 'perspective*', 'tradition*']),
    ('evidence', 'Evidence, sources and judgement', 'Weighing evidence, sources, bias and reliability.',
     ['evidence', 'primary source*', 'secondary source*', 'historical source*', 'sources of information', 'range of sources', 'bias', 'biased', 'misinformation', 'disinformation', 'reliab*', 'trustworth*', 'interpretation*']),
    ('careers', 'Work, money and the economy', 'Jobs, careers, industry, the economy and money.',
     ['career*', 'employ*', 'workplace', 'industr*', 'enterprise', 'economy', 'economic', 'financ*', 'money', 'business*']),
]


def rx(words):
    parts = []
    for w in words:
        if w == 'AI':
            continue
        p = re.escape(w).replace(r'\*', r'[a-z\-]*').replace(r'\ ', r'\s+')
        parts.append(r'\b' + p + (r'' if w.endswith('*') else r'\b'))
    return re.compile('|'.join(parts), re.I), ('AI' in words)


def main():
    idx = json.load(open(os.path.join(DATA, 'index.json'), encoding='utf8'))
    fams = [f['key'] for f in idx['families']]
    names = {f['key']: f['name'] for f in idx['families']}
    R = {k: rx(w) for k, _, _, w in THREADS}
    rows, cells = [], collections.defaultdict(lambda: collections.Counter())
    totals = collections.Counter()
    for fam in fams:
        d = json.load(open(os.path.join(DATA, fam + '.json'), encoding='utf8'))
        for v in ('d', 'c'):
            for r in d[v]:
                if r.get('k') or r.get('ns'):
                    continue
                kss = ks_list(r)
                for ks in kss:
                    totals[(fam, ks, v)] += 1
                hits, why = [], {}
                for k, (pat, ai) in R.items():
                    m = pat.search(r['t'])
                    a = ai and re.search(r'\bAI\b', r['t'])
                    if m or a:
                        hits.append(k)
                        why[k] = 'AI' if a else m.group(0).lower()
                        for ks in kss:
                            cells[k][(fam, ks, v)] += 1
                if hits:
                    rows.append({'f': fam, 'v': v, 'ks': r['ks'], 'y': r.get('y', []), 'st': r.get('st', ''), 't': r['t'], 'th': hits, 'why': why, 'b': r.get('b')})
    out_threads = []
    for k, name, desc, words in THREADS:
        c = cells[k]
        grid = {}
        for fam in fams:
            for ks in ('KS1', 'KS2', 'KS3', 'KS4'):
                nd, nc = totals[(fam, ks, 'd')], totals[(fam, ks, 'c')]
                if nd or nc:
                    grid[fam + '|' + ks] = [c[(fam, ks, 'd')], nd, c[(fam, ks, 'c')], nc]
        td = sum(v for (f, ks, vv), v in c.items() if vv == 'd')
        tc = sum(v for (f, ks, vv), v in c.items() if vv == 'c')
        subj_d = len({f for (f, ks, vv), v in c.items() if vv == 'd' and v})
        subj_c = len({f for (f, ks, vv), v in c.items() if vv == 'c' and v})
        out_threads.append({'key': k, 'name': name, 'desc': desc, 'words': words, 'grid': grid,
                            'td': td, 'tc': tc, 'sd': subj_d, 'sc': subj_c})
        print('%-10s draft %4d in %2d subjects | today %4d in %2d subjects' % (k, td, subj_d, tc, subj_c))
    json.dump({'threads': out_threads, 'families': [{'key': f, 'name': names[f]} for f in fams],
               'totals': {'%s|%s|%s' % k: v for k, v in totals.items()}, 'rows': rows},
              open(os.path.join(DATA, 'threads.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))


def ks_list(r):
    if r.get('y'):
        out = []
        for y in r['y']:
            n = int(y[1:]); k = 'KS1' if n <= 2 else 'KS2' if n <= 6 else 'KS3' if n <= 9 else 'KS4'
            if k not in out:
                out.append(k)
        return out
    m = re.match(r'KS(\d)(?:-(\d))?$', r['ks'])
    return ['KS%d' % i for i in range(int(m.group(1)), int(m.group(2) or m.group(1)) + 1)] if m else [r['ks']]


if __name__ == '__main__':
    main()

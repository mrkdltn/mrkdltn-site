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

# Lists revised after a blind check on 1 December 2026, and again after a second (fresh) check the same day (false friends removed: Hooke's and the distributive
# law, written methods and reading numbers in mathematics, graphemes, security measures, biological diversity,
# the reactivity of carbon, genes and environment; words added for what the reviewer found missing).
THREADS = [
    ('oracy', 'Oracy and talk', 'Speaking, listening and discussion as something taught.',
     ['oracy', 'spoken', 'speak*', 'talk*', 'discuss*', 'debat*', 'oral', 'orally', 'conversation*', 'presentation', 'presentations', 'listen*', 'aloud', 'intonation', 'to persuade', 'delivery']),
    ('vocab', 'Vocabulary and subject language', 'Teaching the words and terms of a subject.',
     ['vocabulary', 'terminology', 'subject-specific', 'technical terms', 'key terms', 'conventional terms', 'language of', 'mathematical language', 'scientific language', 'nomenclature', 'new words', 'root words', 'dictionar*', 'meaning of words', 'meanings of words', 'technical language']),
    ('reading', 'Reading and writing in every subject', 'Reading and writing as part of learning a subject (outside mathematics, where “read” and “write” are about numbers).',
     ['read', 'reading', 'reads', 'texts', 'write', 'writing', 'written', 'non-fiction', 'paragraph*', 'handwriting', 'author', 'authors', 'books', 'literature', 'quotation*', 'quoting', 'spelling', 'punctuation', 'sentence*']),
    ('ai', 'AI and digital technology', 'Artificial intelligence, digital tools, data online and digital media.',
     ['AI', 'artificial intelligence', 'digital*', 'online', 'internet', 'social media', 'computer', 'computers', 'computing', 'software', 'programs', 'programming', 'emerging technolog*']),
    ('data', 'Data, graphs and measurement', 'Collecting, presenting and interpreting data and measurements, in mathematics and beyond.',
     ['data', 'dataset*', 'graph', 'graphs', 'graphical*', 'chart', 'charts', 'statistic*', 'calculat*', 'measurement*', 'measuring', 'measured in', 'to measure', 'quantitative', 'scientific quantities', 'physical quantities', 'units', 'coordinates', 'clock', 'clocks', 'o’clock', "o'clock", 'patterns and trends', 'correlation']),
    ('climate', 'Sustainability and climate', 'The environment, climate change and sustainable choices.',
     ['sustainab*', 'climate', 'environmental', 'the environment', 'natural environment*', 'biodiversity', 'carbon emissions', 'carbon footprint', 'renewable', 'net zero', 'pollution', 'conservation']),
    ('democracy', 'Democracy, rights and the law', 'How people govern themselves, rights and responsibilities, and the law.',
     ['democra*', 'rights', 'the law', 'laws', 'rule of law', 'legal', 'government*', 'parliament*', 'vote', 'voting', 'citizen*', 'justice', 'political', 'right to']),
    ('health', 'Health and wellbeing', 'Physical and mental health, safety, diet and keeping safe in relationships.',
     ['health*', 'wellbeing', 'well-being', 'mental health', 'mental wellbeing', 'safe', 'safely', 'safety', 'diet', 'nutrition', 'exercise', 'bullying', 'harassment', 'abuse', 'harmful', 'menstrua*', 'unsafe', 'risk', 'risks', 'loneliness', 'seek help', 'seeking help', 'seek support', 'seeking support']),
    ('identity', 'Culture, identity and diversity', 'Cultures, communities, identities and different perspectives.',
     ['cultur*', 'identit*', 'cultural diversity', 'diverse communities', 'diverse backgrounds', 'heritage', 'communit*', 'perspective*', 'tradition*', 'families']),
    ('evidence', 'Evidence, sources and judgement', 'Weighing evidence, sources, bias and reliability.',
     ['evidence', 'primary source*', 'secondary source*', 'historical source*', 'sources of information', 'range of sources', 'bias', 'biased', 'misinformation', 'disinformation', 'reliab*', 'trustworth*', 'interpretation*', 'correlation', 'causation', 'historical significance', 'interpreting observations', 'inferences', 'critically']),
    ('careers', 'Work, money and the economy', 'Jobs, careers, industry, the economy and money.',
     ['career*', 'employ*', 'workplace', 'industr*', 'enterprise', 'economy', 'economic', 'financ*', 'money', 'business*', 'bills', 'budget*', 'cost of living']),
]


# a thread whose words mean something else in a subject: mathematics reads and writes numbers
EXCLUDE = {'mathematics': ('reading',)}

# phrases taken out of a statement before a thread's words are looked for: (subject or None, pattern).
# Added after the second blind check of 1 December 2026 (families of fractions and of letters, biological
# communities, identities of nuclei, laws of indices and of physics, conservation of mass and energy,
# economic abuse, listening to music, interpretation of equations and calculations).
NOT = {
    'identity': [(None, r'families\s+of\b'), (None, r'[“"‘\']families[”"’\']'), (None, r'identities\s+of\s+nuclei'),
                 ('science', r'\bcommunit[a-z]*'), ('physical-education', r'\bcommunity\b')],
    'democracy': [(None, r'laws\s+of\s+(indices|physics|motion|reflection|refraction)')],
    'climate': [(None, r'conservation\s*(of\s+(mass|energy|material|momentum|charge)|:)')],
    'careers': [('rshe', r'\beconomic\b')],
    'data': [('science', r'units?\s+of\s+(all\s+)?living')],
    'health': [('mathematics', r'\brisks?\b'), ('citizenship', r'\brisks?\b')],
    'oracy': [('music', r'\blisten[a-z]*')],
    'evidence': [('mathematics', r'\binterpretation[a-z]*'), ('science', r'quantitative\s+interpretation')],
}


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
                    if k in EXCLUDE.get(fam, ()):
                        continue
                    t = r['t']
                    for subj, pn in NOT.get(k, ()):
                        if subj in (None, fam):
                            t = re.sub(pn, ' ', t, flags=re.I)
                    m = pat.search(t)
                    a = ai and re.search(r'\bAI\b', t)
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
        # a statement set out across two key stages is in two cells of the grid but counts once in the totals
        td = sum(r['v'] == 'd' and k in r['th'] for r in rows)
        tc = sum(r['v'] == 'c' and k in r['th'] for r in rows)
        subj_d = len({f for (f, ks, vv), v in c.items() if vv == 'd' and v})
        subj_c = len({f for (f, ks, vv), v in c.items() if vv == 'c' and v})
        out_threads.append({'key': k, 'name': name, 'desc': desc, 'words': words, 'grid': grid,
                            'td': td, 'tc': tc, 'sd': subj_d, 'sc': subj_c})
        print('%-10s draft %4d in %2d subjects | today %4d in %2d subjects' % (k, td, subj_d, tc, subj_c))
    chk = os.path.join(ROOT, 'data', 'raw', 'curriculum', 'threads_check_summary.json')      # the blind hand check, kept apart
    json.dump({'check': json.load(open(chk)) if os.path.exists(chk) else None, 'threads': out_threads, 'families': [{'key': f, 'name': names[f]} for f in fams],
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

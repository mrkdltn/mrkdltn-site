"""The draft's languages lists (vocabulary and grammar), as published, for the Languages lists page.

    python scripts/curriculum_languages.py [path to a clone of the dataset]

Clones github.com/oaknational/national-curriculum-dataset at the commit recorded in draft.json if no path
is given (needs git and rdflib; see requirements-curriculum.txt). Writes site/curriculum/data/languages_lists.json.

Only what the dataset says is kept: each word list item's English, French, German and Spanish labels, its
list (topic) and word class; each grammar statement, its group and key stage, and the example the dataset
gives for each language (examples are non-statutory). Nothing is translated, judged or rated here. Every
item keeps its identifier and the line of the published file it comes from, so it can be checked at source.
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data', 'raw', 'curriculum')
OUT = os.path.join(ROOT, 'site', 'curriculum', 'data', 'languages_lists.json')
REPO = 'https://github.com/oaknational/national-curriculum-dataset'
REL = 'data/natcurric-2028/subjects/languages/languages-knowledge-taxonomy.ttl'
LANGS = ('fr', 'de', 'es')


def lines_of(path):
    """identifier -> 1-based line where its block starts in the published file"""
    out = {}
    for n, line in enumerate(open(path, encoding='utf8'), 1):
        m = re.match(r'nat:([A-Za-z0-9\-]+)\s*$', line)
        if m:
            out.setdefault(m.group(1), n)
    return out


def build(src, draft):
    import rdflib
    from rdflib.namespace import SKOS, DCTERMS, RDF
    NC = rdflib.Namespace('https://nationalcurriculum.uk/def/natcurric/')
    g = rdflib.Graph()
    path = os.path.join(src, REL)
    g.parse(path)
    line = lines_of(path)
    S = {x['id']: x for x in draft['statements'] if x['subj'] == 'languages'}
    node = {str(s).rsplit('/', 1)[-1]: s for s in set(g.subjects())}

    def labels(n):
        return {getattr(l, 'language', None): str(l) for l in g.objects(n, SKOS.prefLabel)}

    items = []
    for i, x in S.items():
        if x['kind'] != 'wordlistitem':
            continue
        lab = labels(node[i])
        parent = S.get(x['parent']) if x['parent'] else None
        items.append({'id': i, 'ks': x['ks'], 'cls': x['sub'], 'list': parent['text'] if parent else '',
                      'en': lab.get('en', ''), 'fr': lab.get('fr', ''), 'de': lab.get('de', ''), 'es': lab.get('es', ''),
                      'line': line.get(i)})
    grammar = []
    for i, x in S.items():
        if x['strand'] != 'Grammar' or x['kind'] != 'cd' or not x['stat']:
            continue
        ex = {}
        for e in g.objects(node[i], NC.hasExample):
            for d in g.objects(e, DCTERMS.description):
                lg = getattr(d, 'language', None)
                if lg in LANGS:
                    ex.setdefault(lg, []).append(str(d))
        grammar.append({'id': i, 'ks': x['ks'], 'group': x['sub'], 'stem': x['stem'] or 'Pupils should be taught to',
                        'text': x['text'], 'ex': {k: ' / '.join(v) for k, v in ex.items()}, 'line': line.get(i)})
    order = {x['id']: n for n, x in enumerate(draft['statements'])}
    items.sort(key=lambda r: order[r['id']]); grammar.sort(key=lambda r: order[r['id']])
    return items, grammar


def main():
    draft = json.load(open(os.path.join(RAW, '2028', 'draft.json'), encoding='utf8'))
    src = sys.argv[1] if len(sys.argv) > 1 else None
    if not src:
        src = tempfile.mkdtemp(prefix='ncd-')
        subprocess.run(['git', 'clone', '-q', REPO + '.git', src], check=True)
        subprocess.run(['git', '-C', src, 'checkout', '-q', draft['commit']], check=True)
    commit = subprocess.run(['git', '-C', src, 'log', '-1', '--format=%H'], capture_output=True, text=True).stdout.strip()
    if commit != draft['commit']:
        sys.exit(f'dataset is at {commit[:7]}, draft.json at {draft["commit"][:7]}: re-run fetch_curriculum.py first')
    items, grammar = build(src, draft)
    out = {'source': draft['source'], 'release': draft['release'], 'commit': commit, 'commit_date': draft['commit_date'],
           'file': f'{REPO}/blob/{commit}/{REL}', 'site': 'https://nationalcurriculum.uk/subjects/languages/by-strand/',
           'licence': draft['licence'], 'items': items, 'grammar': grammar}
    json.dump(out, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(len(items), 'items', len(grammar), 'grammar statements')


if __name__ == '__main__':
    main()

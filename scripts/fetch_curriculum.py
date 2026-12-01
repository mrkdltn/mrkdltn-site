"""Fetch the two national curricula the Curriculum Explorer tool sets side by side.

Run by hand (it needs rdflib: python -m pip install --user rdflib). Writes:

  data/raw/curriculum/2014/<subject>.html   gov.uk HTML programme of study (body only)
  data/raw/curriculum/2014/sources.json     title, URL and last-updated date of each
  data/raw/curriculum/2028/draft.json       the draft curriculum as plain statements

Sources, both Crown copyright under the Open Government Licence v3.0:
  - current: the national curriculum in England programmes of study on gov.uk (2013 to 2021)
  - draft: Draft national curriculum in England (2028), machine-readable dataset,
    github.com/oaknational/national-curriculum-dataset (release recorded in draft.json)

The draft is read from the dataset's Turtle files into a flat list of statements, so the
site build never needs an RDF library.
"""
import json, os, re, subprocess, sys, tempfile, urllib.request, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'raw', 'curriculum')
GOV = 'https://www.gov.uk/api/content/government/publications/national-curriculum-in-england-'
REPO = 'https://github.com/oaknational/national-curriculum-dataset.git'

# subject key -> gov.uk path (publication/html attachment)
CURRENT = {
    'english': 'english-programmes-of-study/national-curriculum-in-england-english-programmes-of-study',
    'mathematics': 'mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study',
    'science': 'science-programmes-of-study/national-curriculum-in-england-science-programmes-of-study',
    'history': 'history-programmes-of-study/national-curriculum-in-england-history-programmes-of-study',
    'geography': 'geography-programmes-of-study/national-curriculum-in-england-geography-programmes-of-study',
    'computing': 'computing-programmes-of-study/national-curriculum-in-england-computing-programmes-of-study',
    'languages': 'languages-progammes-of-study/national-curriculum-in-england-languages-progammes-of-study',
    'music': 'music-programmes-of-study/national-curriculum-in-england-music-programmes-of-study',
    'art-and-design': 'art-and-design-programmes-of-study/national-curriculum-in-england-art-and-design-programmes-of-study',
    'design-and-technology': 'design-and-technology-programmes-of-study/national-curriculum-in-england-design-and-technology-programmes-of-study',
    'physical-education': 'physical-education-programmes-of-study/national-curriculum-in-england-physical-education-programmes-of-study',
    'citizenship': 'citizenship-programmes-of-study/national-curriculum-in-england-citizenship-programmes-of-study-for-key-stages-3-and-4',
}


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'curriculum-compare/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode('utf8')


def fetch_current():
    d = os.path.join(OUT, '2014')
    os.makedirs(d, exist_ok=True)
    meta = {}
    for key, path in CURRENT.items():
        j = json.loads(get(GOV + path))
        body = j['details'].get('body', '')
        if len(body) < 2000:
            sys.exit(f'{key}: body too short ({len(body)}), stopping')
        with open(os.path.join(d, key + '.html'), 'w', encoding='utf8') as f:
            f.write(body)
        meta[key] = {'title': j.get('title'), 'url': 'https://www.gov.uk' + j.get('base_path', ''),
                     'updated': (j.get('public_updated_at') or '')[:10]}
        print(key, len(body), meta[key]['updated'])
    with open(os.path.join(d, 'sources.json'), 'w', encoding='utf8') as f:
        json.dump(meta, f, indent=1)


def fetch_draft(src=None):
    import rdflib
    from rdflib.namespace import RDF, RDFS, SKOS, DCTERMS
    NC = rdflib.Namespace('https://nationalcurriculum.uk/def/natcurric/')
    tmp = None
    if not src:
        tmp = tempfile.mkdtemp(prefix='ncd-')
        subprocess.run(['git', 'clone', '-q', '--depth', '1', REPO, tmp], check=True)
        src = tmp
    commit = subprocess.run(['git', '-C', src, 'log', '-1', '--format=%H %cs'],
                            capture_output=True, text=True).stdout.split()
    rel = sorted(glob.glob(os.path.join(src, 'docs', 'releases', 'natcurric-2028-*.md')))
    release = re.sub(r'^natcurric-2028-|\.md$', '', os.path.basename(rel[-1])) if rel else '?'

    files = glob.glob(os.path.join(src, 'data', 'natcurric-2028', '**', '*.ttl'), recursive=True)
    g = rdflib.Graph()
    text = {}
    for f in files:
        g.parse(f)
        text[f] = open(f, encoding='utf8').read()

    # order: where an entity's IRI is first defined in its taxonomy file
    def order(node):
        s = str(node).rsplit('/', 1)[-1]
        for f, t in text.items():
            if 'taxonomy' in f:
                i = t.find('nat:' + s + '\n')
                if i < 0:
                    i = t.find('nat:' + s + ' ')
                if i >= 0:
                    return i
        return 10 ** 9

    def lab(x):
        v = g.value(x, SKOS.prefLabel) or g.value(x, RDFS.label) or g.value(x, SKOS.notation)
        return str(v) if v is not None else ''

    def en(x, p):
        vals = [v for v in g.objects(x, p) if getattr(v, 'language', None) in (None, 'en')]
        return str(vals[0]) if vals else ''

    def status(x):
        s = g.value(x, NC.hasStatutoryStatus)
        return bool(s) and 'NonStatutory' not in str(s)

    def tier(x):
        t = g.value(x, NC.hasPupilTier)
        return 'higher' if t is not None and 'igher' in lab(t) else 'all'

    def kind(x):
        types = set(g.objects(x, RDF.type))
        if NC.WordList in types: return 'wordlist'
        if NC.Phoneme in types: return 'phoneme'
        if NC.WordListItem in types: return 'wordlistitem'
        return 'sub' if NC.SubContentDescriptor in types else 'cd'

    def code(x):
        return str(g.value(x, SKOS.notation) or '')

    def sid(x):
        return str(x).rsplit('/', 1)[-1]

    subjects = {}
    for s in g.subjects(RDF.type, NC.Subject):
        key = sid(s).replace('subject-', '')
        grp = g.value(s, NC.isSubjectOf)
        aims = sorted(g.objects(s, NC.hasAim), key=lambda a: int(g.value(a, NC.aimPosition) or 0))
        practices = []
        pg = g.value(s, NC.hasSubjectPracticeGroup)
        if pg is not None:
            for p in sorted(g.objects(pg, NC.hasSubjectPractice), key=lambda p: int(g.value(p, NC.subjectPracticePosition) or 0)):
                sts = sorted(g.objects(p, NC.hasSubjectPracticeStatement),
                             key=lambda t: int(g.value(t, NC.subjectPracticeStatementPosition) or 0))
                practices.append({'name': lab(p), 'statements': [en(t, DCTERMS.description) for t in sts]})
        schemes = {}
        for sch in g.subjects(NC.isSchemeOf, s):
            ks = code(g.value(sch, NC.coversKeyStage))
            schemes[ks] = en(sch, DCTERMS.description)
        subjects[key] = {'name': lab(s), 'group': lab(grp), 'rationale': en(s, NC.subjectRationale),
                         'aims': [lab(a) for a in aims], 'schemes': schemes, 'practices': practices}

    statements = []
    seen = set()
    for cg in g.subjects(RDF.type, NC.ContentGroup):
        holder = g.value(cg, NC.includesStrandOrSubStrand)
        if NC.SubStrand in set(g.objects(holder, RDF.type)):
            strand, sub = g.value(holder, SKOS.broader), holder
        else:
            strand, sub = holder, None
        stem = en(holder, NC.descriptorStem)
        yrs = sorted((code(y) for y in g.objects(cg, NC.coversYearGroup)), key=lambda y: int(y[1:]))
        for sch in g.objects(cg, NC.isContentGroupOf):
            subj = sid(g.value(sch, NC.isSchemeOf)).replace('subject-', '')
            ks = code(g.value(sch, NC.coversKeyStage))
            for cd in g.objects(cg, NC.includesContentDescriptor):
                rows = [(cd, None)] + [(c, cd) for c in sorted(g.objects(cd, SKOS.narrower), key=order)]
                for node, parent in rows:
                    k = (subj, ks, ','.join(yrs), sid(node))
                    if k in seen:
                        continue
                    seen.add(k)
                    statements.append({
                        'id': sid(node), 'subj': subj, 'ks': ks, 'yrs': yrs,
                        'strand': lab(strand), 'sub': lab(sub) if sub is not None else '',
                        'stem': stem, 'conn': en(node, NC.descriptorConnector),
                        'text': lab(node), 'parent': sid(parent) if parent is not None else None,
                        'kind': kind(node), 'stat': status(node), 'tier': tier(node),
                        'guidance': len(list(g.objects(node, NC.hasSupportingGuidance))),
                        'examples': len(list(g.objects(node, NC.hasExample))),
                        'o': order(node),
                    })
    statements.sort(key=lambda r: (r['subj'], r['ks'], r['yrs'], r['strand'], r['sub'], r['o']))
    for r in statements:
        del r['o']
    d = os.path.join(OUT, '2028')
    os.makedirs(d, exist_ok=True)
    out = {'source': 'Draft national curriculum in England (2028), machine-readable dataset',
           'url': 'https://github.com/oaknational/national-curriculum-dataset',
           'site': 'https://nationalcurriculum.uk/', 'release': release,
           'commit': commit[0] if commit else '', 'commit_date': commit[1] if len(commit) > 1 else '',
           'licence': 'Open Government Licence v3.0',
           'subjects': subjects, 'statements': statements}
    with open(os.path.join(d, 'draft.json'), 'w', encoding='utf8') as f:
        json.dump(out, f, ensure_ascii=False, indent=0)
    print('draft', release, len(subjects), 'subjects', len(statements), 'statements')


if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if which in ('all', 'current'):
        fetch_current()
    if which in ('all', 'draft'):
        fetch_draft(sys.argv[2] if len(sys.argv) > 2 else None)

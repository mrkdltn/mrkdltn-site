"""GCSE subject content (DfE, November 2026, published with the curriculum consultation) as statements,
matched against the draft national curriculum at key stages 3 and 4.

    python scripts/curriculum_gcse.py fetch   # the eight PDFs into data/raw/curriculum/gcse/ (and their text)
    python scripts/curriculum_gcse.py         # site/curriculum/data/gcse/<doc>.json and gcse/index.json

Needs pypdf, numpy and fastembed (requirements-curriculum.txt). Run by hand; the output is committed.

A statement is one bullet or one lettered item of the document (wrapped lines joined), with the line that
introduces its list kept as context, its section from the document's own contents list, and its tier
where the document gives one: (all), (all+) or (higher). Footnotes, page numbers and the Yes/No columns
of the science skills tables are dropped. Bullets in the aims are kept but not matched.
"""
import collections, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_curriculum as bc

ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, 'data', 'raw', 'curriculum', 'gcse')
OUT = os.path.join(ROOT, 'site', 'curriculum', 'data', 'gcse')
BASE = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/supporting_documents/gcse-{}pdf'

# document -> title, draft subjects it is set against, and the curriculum family page that holds them
DOCS = [
    ('english-language', 'English language', ['english'], 'english'),
    ('english-literature', 'English literature', ['english'], 'english'),
    ('mathematics', 'Mathematics', ['mathematics'], 'mathematics'),
    ('science-combined-sciences', 'Combined sciences', ['biology', 'chemistry', 'physics'], 'science'),
    ('science-single-sciences', 'Single sciences', ['biology', 'chemistry', 'physics'], 'science'),
    ('geography', 'Geography', ['geography'], 'geography'),
    ('computing', 'Computing', ['computing'], 'computing'),
    ('art-and-design', 'Art and design', ['art-and-design'], 'art-and-design'),
]
AIMS = re.compile(r'aims|learning outcomes|introduction', re.I)
SKIP = re.compile(r'^(introduction|contents|overall requirements)', re.I)


def fetch():
    import pypdf
    os.makedirs(RAW, exist_ok=True)
    for key, *_ in DOCS:
        path = os.path.join(RAW, key + '.pdf')
        req = urllib.request.Request(BASE.format(key), headers={'User-Agent': 'curriculum-compare/1.0'})
        with urllib.request.urlopen(req, timeout=120) as r, open(path, 'wb') as f:
            f.write(r.read())
        text = '\n'.join(p.extract_text() or '' for p in pypdf.PdfReader(path).pages)
        open(os.path.join(RAW, key + '.txt'), 'w', encoding='utf8').write(text)
        print(key, len(text))


def headings(lines):
    """Section names from the contents page: 'Name ....... 7' or 'Name 7'."""
    out, on = [], False
    for ln in lines[:120]:
        t = ln.strip()
        if t.lower() == 'contents':
            on = True; continue
        if not on:
            continue
        m = re.match(r'^(.*?)[ .…]*\s(\d{1,3})$', t)
        if m and m.group(1).strip():
            out.append(re.sub(r'\s+', ' ', m.group(1)).strip(' .'))
        elif out and not t:
            continue
        elif out and t and not m:
            break
    return out


def parse(key):
    raw = open(os.path.join(RAW, key + '.txt'), encoding='utf8').read().replace(' ', ' ')
    lines = [l.rstrip() for l in raw.split('\n')]
    heads = headings(lines)
    hset = {h.lower(): h for h in heads}
    # body starts after the contents page: the second time the first heading appears
    first = heads[0].lower() if heads else ''
    starts = [i for i, l in enumerate(lines) if l.strip().lower().startswith(first)] if first else [0]
    i0 = starts[1] if len(starts) > 1 else 0
    items, sec, top, intro, cur = [], '', '', '', None
    skip_fn = False

    def close():
        nonlocal cur
        if cur:
            t = re.sub(r'\s+', ' ', cur['t']).strip()
            t = re.sub(r'(\s(Yes|No))+\s*$', '', t)                 # science skills tables: Yes/No columns
            t = re.sub(r'\s\d+(\.\d+)+\.?\s.*$', '', t)                  # a numbered subheading run on ("21.2. Fieldwork")
            tier = re.match(r'^\((all\+|all|higher)\)\s*', t)
            if tier:
                cur['tier'] = tier.group(1); t = t[tier.end():]
            t = re.sub(r'\s*\d+$', '', t) if re.search(r'[a-z]\d+$', t) else t       # footnote markers
            if len(t) > 3:
                cur['t'] = t
                items.append(cur)
        cur = None

    body = lines[i0:]
    nxt = lambda k: next((x.strip() for x in body[k + 1:k + 4] if x.strip()), '')
    for k, ln in enumerate(body):
        t = ln.strip()
        if re.fullmatch(r'\d{1,3}', t):                     # page number
            skip_fn = False; close(); continue
        if skip_fn:
            continue
        if re.match(r'^\d{1,2} [A-Z][a-z]', t) and not re.match(r'^\d{1,2} (Making|Applying|Develop)', t):
            close(); skip_fn = True; continue                 # a footnote, to the end of the page
        if not t:
            continue
        hk = re.sub(r'\s+', ' ', t).strip(' .').lower()
        if hk in hset:
            close()
            h = hset[hk]
            m = re.match(r'^(Biology|Chemistry|Physics)\b', h)
            if m or re.match(r'^(Subject content|Scope of study|Thinking and working)', h):
                top = m.group(1) if m else ''
            sec = h; intro = ''
            continue
        b = re.match(r'^[•●▪\-–]\s*(.*)$', t)
        a = re.match(r'^([a-z])\.\s+(.*)$', t)
        nm = re.match(r'^\d+\.\s+(\((?:all\+?|higher)\).*)$', t)          # mathematics: "7. (all) divide a quantity ..."
        if b or a or nm:
            close()
            cur = {'t': (b.group(1) if b else a.group(2) if a else nm.group(1)), 'sec': sec, 'top': top, 'intro': intro}
            continue
        # an unmarked short line followed by a numbered or bulleted item is a subsection name, not more text
        if re.match(r'^[A-Z][^.;]{2,90}$', t) and re.match(r'^(\d+\.\s|[•●▪]|[a-z]\.\s)', nxt(k)):
            close(); intro = t.rstrip(':'); continue
        if cur and not re.match(r'^\d+\.\s', t) and not t.endswith(':'):
            cur['t'] += ' ' + t
            continue
        close()
        if t.endswith(':') or re.match(r'^\d+\.\s+\S', t):
            intro = re.sub(r'^\d+\.\s+', '', t).rstrip(':')
    close()
    for n, it in enumerate(items, 1):
        it['id'] = 'g%d' % n
        it['aim'] = bool(AIMS.search(it['sec'] or '')) or 'should enable students to' in (it['intro'] or '')
        it['short'] = len(it['t'].split()) < 4 and not it['aim']
    return items, heads


def band(sem, lex, side):
    """As the subject comparison's bands, with a stricter rule for reworked: GCSE statements are often
    narrower than the curriculum statement they meet. Tuned on half of a blind hand check of 120 pairs
    (1 December 2026) and tested on the other half."""
    if lex >= 0.70 or (sem >= 0.80 and lex >= 0.45):
        return 'kept'
    if sem >= 0.80 or (sem >= 0.62 and lex >= 0.20) or lex >= 0.50:
        return 'reworked'
    if sem >= 0.55 or lex >= 0.30:
        return 'related'
    return 'new' if side == 'd' else 'gone'


def build():
    draft = json.load(open(os.path.join(ROOT, 'data', 'raw', 'curriculum', '2028', 'draft.json'), encoding='utf8'))
    os.makedirs(OUT, exist_ok=True)
    import numpy as np
    index = []
    for key, title, subs, fam in DOCS:
        items, heads = parse(key)
        g = [dict(r, ksl=['KS4'], parent=None, text=(r['intro'] + ': ' + r['t']) if r['short'] and r['intro'] else r['t']) for r in items if not r['aim']]
        seen, dr = set(), []
        for r in draft['statements']:
            if r['subj'] in subs and r['ks'] in ('KS3', 'KS4') and r['kind'] in ('cd', 'sub') and r['stat']:
                k = (r['id'], r['ks'])
                if k in seen:
                    continue
                seen.add(k)
                dr.append(dict(r, ksl=[r['ks']]))
        allr = g + dr
        lex = bc.vectorise(allr)
        semo = bc.embed(allr, context=False)
        semv = bc.embed(allr)
        ng = len(g)
        LEX = lex[:ng] @ lex[ng:].T
        SEM = np.maximum(semo[:ng] @ semo[ng:].T, semv[:ng] @ semv[ng:].T)
        RANK = 0.7 * SEM + 0.3 * LEX
        # GCSE statement -> closest draft statement, key stage 4 preferred on a near tie
        for i, r in enumerate(g):
            j = bc.pick(RANK[i], dict(ksl=['KS4']), dr)
            r['m'], r['s'], r['x'] = j, round(float(SEM[i, j]), 3), round(float(LEX[i, j]), 3)
            r['b'] = band(r['s'], r['x'], 'd')
        # draft key stage 4 statement -> closest GCSE statement
        for j, r in enumerate(dr):
            if r['ks'] != 'KS4':
                continue
            i = int(RANK[:, j].argmax())
            r['m'], r['s'], r['x'] = i, round(float(SEM[i, j]), 3), round(float(LEX[i, j]), 3)
            r['b'] = band(r['s'], r['x'], 'c')
        did = {}
        out_d = []
        for j, r in enumerate(dr):
            did[j] = 'd%d' % (j + 1)
        for j, r in enumerate(dr):
            o = {'id': did[j], 'ks': r['ks'], 'st': r['strand'], 'ss': r.get('sub', ''), 't': r['text'], 'sj': r['subj']}
            if 'm' in r:
                o.update(m=g[r['m']]['id'], s=r['s'], x=r['x'], b=r['b'])
            out_d.append(o)
        gid = {r['id']: r for r in g}
        out_g = []
        for r in (gid.get(x['id'], x) for x in items):
            o = {'id': r['id'], 'sec': r['sec'], 'top': r['top'], 'in': r['intro'], 't': r['t']}
            if r.get('tier'):
                o['tier'] = r['tier']
            if r['aim']:
                o['aim'] = 1
            if 'm' in r:
                o.update(m=did[r['m']], s=r['s'], x=r['x'], b=r['b'])
            out_g.append(o)
        gm = [o for o in out_g if 'b' in o]
        cnt = collections.Counter(o['b'] for o in gm)
        ks = collections.Counter(next(d['ks'] for d in out_d if d['id'] == o['m']) for o in gm if o['b'] in ('kept', 'reworked'))
        d4 = [o for o in out_d if o['ks'] == 'KS4']
        c4 = collections.Counter(o['b'] for o in d4)
        data = {'key': key, 'name': title, 'family': fam, 'draft_subjects': subs, 'heads': heads,
                'g': out_g, 'd': out_d,
                'sum': {'n': len(gm), 'aims': sum(1 for o in out_g if o.get('aim')), 'bands': dict(cnt), 'ks': dict(ks),
                        'd4': len(d4), 'd4_bands': dict(c4)},
                'source': BASE.format(key)}
        json.dump(data, open(os.path.join(OUT, key + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        index.append({'key': key, 'name': title, 'family': fam, **data['sum']})
        print('%-28s gcse %3d  kept %3d rew %3d rel %3d new %3d | from KS3 %3d KS4 %3d | draft KS4 %3d, in GCSE %3d' % (
            key, len(gm), cnt['kept'], cnt['reworked'], cnt['related'], cnt['new'], ks['KS3'], ks['KS4'], len(d4), c4['kept'] + c4['reworked']))
    # English: a key stage 4 statement counts as in the GCSE content if either English GCSE has its counterpart
    rank = {'kept': 0, 'reworked': 1, 'related': 2, 'gone': 3}
    pair = [k for k, *_ in DOCS if k.startswith('english-')]
    if len(pair) == 2:
        A, B = (json.load(open(os.path.join(OUT, k + '.json'), encoding='utf8')) for k in pair)
        for X, Y, yname in ((A, B, 'English literature'), (B, A, 'English language')):
            yb = {r['id']: r for r in Y['d']}
            for r in X['d']:
                o = yb.get(r['id'])
                if r.get('b') and o and o.get('b') and rank[o['b']] < rank[r['b']]:
                    r['bb'], r['also'] = o['b'], yname
            X['pair'] = yname
            json.dump(X, open(os.path.join(OUT, X['key'] + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    chk = os.path.join(ROOT, 'data', 'raw', 'curriculum', 'gcse_check.json')      # the blind hand check, kept apart
    json.dump({'check': json.load(open(chk)) if os.path.exists(chk) else None, 'docs': index, 'published': '2026-11-30', 'consultation': 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/'},
              open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), separators=(',', ':'))


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'fetch':
        fetch()
    elif len(sys.argv) > 1 and sys.argv[1] == 'parse':
        for k, *_ in DOCS:
            items, heads = parse(k)
            print('==', k, len(items), 'items;', sum(1 for i in items if i['aim']), 'aims; heads', len(heads))
            for it in items[:: max(1, len(items) // 6)][:6]:
                print('   [%s|%s|%s] %s' % (it['sec'][:30], it.get('tier', ''), it['intro'][:30], it['t'][:100]))
    else:
        build()

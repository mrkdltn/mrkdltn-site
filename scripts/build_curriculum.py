#!/usr/bin/env python3
"""Build the Curriculum Explorer data: the current national curriculum beside the 2028 draft.

Inputs (data/raw/curriculum/, written by scripts/fetch_curriculum.py):
  2014/<subject>.html, 2014/sources.json   current programmes of study (gov.uk)
  2028/draft.json                           the draft, as statements
Outputs (site/curriculum/data/):
  index.json        every subject's headline measures, for the overview
  <family>.json     one subject: both curricula statement by statement, each statement's closest
                    counterpart in the other, and the measures drawn from them

Method, in brief (the page's Method tab says it in full):
  - A statement is one statutory bullet (the draft's content and sub-content descriptors).
    Word lists and phonemes in languages are counted but not matched.
  - Two measures for every pair of statements, one from each curriculum:
      meaning: cosine similarity of sentence embeddings (all-MiniLM-L6-v2, run locally through
               fastembed); a sub-statement is embedded with its parent's words before it
      wording: cosine similarity of TF-IDF vectors of word stems and pairs of stems
  - Each statement's counterpart is the statement in the other curriculum with the highest
    0.7 x meaning + 0.3 x wording, preferring the same key stage on a near tie.
  - Bands (set by reading pairs at each level; see docs/curriculum-compare-plan.md):
      carried over   wording >= 0.70, or meaning >= 0.80 and wording >= 0.45
      reworked       meaning >= 0.72, or meaning >= 0.58 and wording >= 0.20, or wording >= 0.50
      related        meaning >= 0.55 or wording >= 0.30 (shares a topic, not a counterpart)
      new / not in the draft   below that
Run by hand after fetch_curriculum.py (needs numpy and fastembed); the output is committed.
"""
import json, math, os, random, re, sys, collections, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import curriculum_parse

ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, 'data', 'raw', 'curriculum')
OUT = os.path.join(ROOT, 'site', 'curriculum', 'data')

# bands, set by reading pairs at each level (docs/curriculum-compare-plan.md)
KEEP_LEX, KEEP_SEM, KEEP_SEM_LEX = 0.70, 0.80, 0.45           # carried over
REW_SEM, REW_SEM2, REW_LEX2, REW_LEX = 0.72, 0.58, 0.20, 0.50  # reworked (retuned on the blind check of 30 Nov)
REL_SEM, REL_LEX = 0.55, 0.30                                  # related
SET_MEMBER = 0.45            # a statement read in a set must be at least this close on its own
NEAR = 0.03                  # prefer the same key stage within this much of the best
MODEL = 'sentence-transformers/all-MiniLM-L6-v2'

# family -> name, current subjects, draft subjects
FAMILIES = [
    ('english', 'English', ['english'], ['english', 'drama']),
    ('mathematics', 'Mathematics', ['mathematics'], ['mathematics']),
    ('science', 'Science', ['science'], ['biology', 'chemistry', 'physics']),
    ('history', 'History', ['history'], ['history']),
    ('geography', 'Geography', ['geography'], ['geography']),
    ('languages', 'Languages', ['languages'], ['languages']),
    ('computing', 'Computing', ['computing'], ['computing']),
    ('art-and-design', 'Art and design', ['art-and-design'], ['art-and-design']),
    ('design-and-technology', 'Design and technology', ['design-and-technology'], ['design-and-technology', 'food-and-nutrition']),
    ('music', 'Music', ['music'], ['music']),
    ('physical-education', 'Physical education', ['physical-education'], ['physical-education']),
    ('citizenship', 'Citizenship', ['citizenship'], ['citizenship']),
    ('rshe', 'Relationships, sex and health education', [], ['relationships-sex-and-health-education']),
]
KS_ORDER = ['KS1', 'KS2', 'KS3', 'KS4']
KS_MID = {'KS1': 1.5, 'KS2': 4.5, 'KS3': 8.0, 'KS4': 10.5}

STOP = set('''a an and are as at be been being but by can do does for from has have how if in into is it its
of on or so such than that the their them then there these they this those through to under up upon use used
using was were what when where which while who whom why will with within without would may might must should
also any all both each either more most other others own same some very e g eg i ie etc pupil pupils taught teach
teaching include includes including including: key stage stages year years range ways way way different
appropriate increasingly simple simply various variety well often example examples relevant number one two three
able ability begin beginning continue continuing developing develop develops understand understanding know knowing
knowledge learn learning apply applying make making them themselves its it's their's we our you your his her
about across after against along among around before behind below beneath beside between beyond during except
near over since toward towards upon via whether yet just only not no nor too'''.split())


def stem(w):
    if len(w) <= 4:
        return w
    for suf, rep in (('isations', 'ise'), ('isation', 'ise'), ('izations', 'ise'), ('ization', 'ise'),
                     ('ational', 'ate'), ('ations', 'ate'), ('ation', 'ate'), ('ising', 'ise'), ('izing', 'ise'),
                     ('nesses', ''), ('ness', ''), ('ments', ''), ('ment', ''), ('ities', ''), ('ity', ''),
                     ('ingly', ''), ('ings', ''), ('ing', ''), ('ied', 'y'), ('ies', 'y'), ('edly', ''),
                     ('ed', ''), ('ly', ''), ('es', ''), ('s', ''), ('ical', 'ic'), ('al', ''), ('ive', ''), ('er', '')):
        if w.endswith(suf) and len(w) - len(suf) >= 4 and not (suf == 's' and w.endswith(('ss', 'us', 'is'))):
            w = w[:len(w) - len(suf)] + rep
            break
    if w.endswith('e') and len(w) > 5:
        w = w[:-1]
    return w


def toks(text):
    t = text.lower().replace('’', "'").replace('‘', "'")
    t = re.sub(r"'s\b", '', t)
    ws = re.findall(r'[a-z0-9]+', t)
    out = []
    for w in ws:
        if w in STOP or (w.isdigit() and len(w) < 3):
            continue
        out.append(stem(w))
    return out


def feats(text):
    ws = toks(text)
    f = collections.Counter(ws)
    for a, b in zip(ws, ws[1:]):
        f[a + ' ' + b] += 0.5
    return f


def norm(v):
    n = math.sqrt(sum(x * x for x in v.values()))
    return {k: x / n for k, x in v.items()} if n else {}


def cos(a, b):
    if len(a) > len(b):
        a, b = b, a
    return sum(x * b.get(k, 0.0) for k, x in a.items())


def surface_map(texts):
    """stem -> its most frequent surface word, for showing words to readers."""
    c = collections.defaultdict(collections.Counter)
    for t in texts:
        for w in re.findall(r'[a-z0-9]+', t.lower().replace('’', "'")):
            if w not in STOP:
                c[stem(w)][w] += 1
    return {s: ws.most_common(1)[0][0] for s, ws in c.items()}


def stage_pos(r):
    if r['yrs']:
        ys = [int(y[1:]) for y in r['yrs']]
        return sum(ys) / len(ys)
    ks = r['ks'].split('-')[0]
    return KS_MID.get(ks, 0)


def ks_list(r):
    """Key stages a statement covers (a 'KS1-2' block covers both)."""
    if r['yrs']:
        out = []
        for y in r['yrs']:
            y = int(y[1:])
            k = 'KS1' if y <= 2 else 'KS2' if y <= 6 else 'KS3' if y <= 9 else 'KS4'
            if k not in out:
                out.append(k)
        return out
    m = re.match(r'KS(\d)(?:-(\d))?$', r['ks'])
    if not m:
        return [r['ks']]
    a, b = int(m.group(1)), int(m.group(2) or m.group(1))
    return ['KS%d' % k for k in range(a, b + 1)]


def words(t):
    return len(re.findall(r"[A-Za-z0-9']+", t))


def load():
    draft = json.load(open(os.path.join(RAW, '2028', 'draft.json'), encoding='utf8'))
    sources = json.load(open(os.path.join(RAW, '2014', 'sources.json'), encoding='utf8'))
    current, aims = {}, {}
    for subj in sources:
        body = open(os.path.join(RAW, '2014', subj + '.html'), encoding='utf8').read()
        current[subj], aims[subj] = curriculum_parse.parse(subj, body)
    return draft, sources, current, aims


def family_rows(fam, draft, current):
    key, name, cur_subj, dr_subj = fam
    cur = [dict(r, v='c') for s in cur_subj for r in current[s]]
    seen = {}
    dr = []
    for r in draft['statements']:
        if r['subj'] not in dr_subj:
            continue
        k = (r['id'], r['ks'], ','.join(r['yrs']))
        if k in seen:              # a sciences strand shared by biology, chemistry and physics
            seen[k]['subjs'].append(r['subj'])
            continue
        row = dict(r, v='d', subjs=[r['subj']])
        seen[k] = row
        dr.append(row)
    # RSHE: one content group can belong to two key stages; keep it once, under both
    merged = collections.OrderedDict()
    for r in dr:
        k = r['id']
        if k in merged and not r['yrs'] and merged[k]['ks'] != r['ks'] and r['subj'].startswith('relationships'):
            a, b = merged[k]['ks'], r['ks']
            merged[k]['ks'] = '%s-%s' % (min(a, b), max(b, a)[2:])
            continue
        merged[k + '|' + r['ks'] + ','.join(r['yrs']) if k in merged else k] = r
    dr = list(merged.values())
    return cur, dr


def vectorise(rows):
    """TF-IDF of stems and stem pairs, with 0.3 of the parent's vector; rows of unit length."""
    import numpy as np
    df = collections.Counter()
    raw = []
    for r in rows:
        f = feats(r['text'])
        raw.append(f)
        df.update(set(f))
    n = len(rows)
    vocab = {k: i for i, k in enumerate(df)}
    idf = {k: math.log((n + 1) / (c + 1)) + 1 for k, c in df.items()}
    own = np.zeros((n, max(len(vocab), 1)), dtype=np.float32)
    for i, f in enumerate(raw):
        for k, c in f.items():
            own[i, vocab[k]] = (1 + math.log(c)) * idf[k]
    own /= np.maximum(np.linalg.norm(own, axis=1, keepdims=True), 1e-9)
    byid = {r['id']: i for i, r in enumerate(rows)}
    out = own.copy()
    for i, r in enumerate(rows):
        p = r.get('parent')
        if p in byid:
            out[i] += 0.3 * own[byid[p]]
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    return out


_EMB = {}


def embed(rows, context=True):
    """Sentence embeddings; with context, a sub-statement is read with its parent's words before it."""
    import numpy as np
    from fastembed import TextEmbedding
    if 'm' not in _EMB:
        _EMB['m'] = TextEmbedding(MODEL)
    byid = {r['id']: r for r in rows}
    texts = []
    for r in rows:
        t = r['text']
        p = byid.get(r.get('parent'))
        if context and p is not None:
            t = p['text'].rstrip(':') + ' ' + t
        texts.append(t)
    e = np.array(list(_EMB['m'].embed(texts)), dtype=np.float32)
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    return e


def band(sem, lex, side):
    if lex >= KEEP_LEX or (sem >= KEEP_SEM and lex >= KEEP_SEM_LEX):
        return 'kept'
    if sem >= REW_SEM or (sem >= REW_SEM2 and lex >= REW_LEX2) or lex >= REW_LEX:
        return 'reworked'
    if sem >= REL_SEM or lex >= REL_LEX:
        return 'related'
    return 'new' if side == 'd' else 'gone'


def pick(rank, i_row, others):
    """Index of the counterpart: highest rank, preferring the same key stage on a near tie."""
    top = int(rank.argmax())
    mine = set(i_row['ksl'])
    best_same, js = -9, None
    for j, o in enumerate(others):
        if mine & set(o['ksl']) and rank[j] > best_same:
            best_same, js = rank[j], j
    if js is not None and best_same >= rank[top] - NEAR:
        top = js
    return top


def matchable(r):
    return r.get('kind') in ('cd', 'sub') and r.get('stat', True)


def boot(vals, reps=400, seed=7):
    if len(vals) < 5:
        return None
    rnd = random.Random(seed)
    n = len(vals)
    ms = sorted(sum(rnd.choice(vals) for _ in range(n)) / n for _ in range(reps))
    return [round(ms[int(reps * 0.025)] * 100, 1), round(ms[int(reps * 0.975)] * 100, 1)]


def logodds(a_counts, b_counts, surf, k=14, minc=3, zcut=1.96, prior_from=None, prior_size=500.0):
    """Words that rose (draft) and fell (current): log-odds ratio with an informative Dirichlet prior
    (Monroe, Colaresi and Quinn 2008), z-scored."""
    prior = collections.Counter()
    if prior_from is not None:
        prior.update(prior_from)      # a key stage's words judged against the whole subject's
    else:
        prior.update(a_counts)
        prior.update(b_counts)
    a0 = sum(prior.values())
    scale = prior_size / a0 if a0 else 0
    na, nb = sum(a_counts.values()), sum(b_counts.values())
    out = []
    for w, p in prior.items():
        if ' ' in w or a_counts[w] + b_counts[w] < minc or p <= 0:
            continue
        aw = p * scale
        A = scale * a0
        la = math.log((a_counts[w] + aw) / (na + A - a_counts[w] - aw))
        lb = math.log((b_counts[w] + aw) / (nb + A - b_counts[w] - aw))
        var = 1 / (a_counts[w] + aw) + 1 / (b_counts[w] + aw)
        z = (la - lb) / math.sqrt(var)
        out.append((z, w))
    out.sort()
    fmt = lambda z, w: {'w': surf.get(w, w), 'z': round(z, 2), 'd': a_counts[w], 'c': b_counts[w]}
    rose = [fmt(z, w) for z, w in reversed(out) if z > zcut][:k]
    fell = [fmt(z, w) for z, w in out if z < -zcut][:k]
    return rose, fell


def build_family(fam, draft, sources, current, aims_cur):
    key, name, cur_subj, dr_subj = fam
    cur, dr = family_rows(fam, draft, current)
    for r in cur + dr:
        r['ksl'] = ks_list(r)
        r['w'] = words(r['text'])
    mc = [r for r in cur if matchable(r)]
    md = [r for r in dr if matchable(r)]
    import numpy as np
    allr = mc + md
    lexv = vectorise(allr)
    semv = embed(allr)
    semo = embed(allr, context=False)
    nc = len(mc)
    LEX = lexv[nc:] @ lexv[:nc].T if nc else np.zeros((len(md), 0))   # draft x current
    # meaning: the better of the statements read alone and read with their parents
    SEM = np.maximum(semv[nc:] @ semv[:nc].T, semo[nc:] @ semo[:nc].T) if nc else np.zeros((len(md), 0))
    RANK = 0.7 * SEM + 0.3 * LEX

    # each side's counterpart in the other
    for rows, R, S, L, others, side in ((md, RANK, SEM, LEX, mc, 'd'), (mc, RANK.T, SEM.T, LEX.T, md, 'c')):
        for i, r in enumerate(rows):
            if not others:
                r['m'], r['s'], r['x'], r['b'] = None, 0.0, 0.0, 'new' if side == 'd' else 'gone'
                continue
            j = pick(R[i], r, others)
            r['m'], r['s'], r['x'] = others[j]['id'], round(float(S[i, j]), 3), round(float(L[i, j]), 3)
            r['b'] = band(float(S[i, j]), float(L[i, j]), side)

    # groups: a statement read together with its sub-statements. A broad statement in one curriculum is
    # often split into several narrower ones in the other; matched one to one it looks new or missing.
    # Where no single statement is a counterpart but a group is, the group becomes the counterpart
    # (shown as reworked at most, and marked as a group).
    def groups(rows):
        ids = {r['id'] for r in rows}
        kids = collections.defaultdict(list)
        for r in rows:
            if r.get('parent') in ids:
                kids[r['parent']].append(r)
        out = []
        for r in rows:
            if kids[r['id']]:
                ks_ = []
                for x in [r] + kids[r['id']]:
                    ks_ += [k for k in x['ksl'] if k not in ks_]
                out.append({'id': 'G:' + r['id'], 'head': r['id'], 'parent': None, 'ksl': ks_,
                            'text': r['text'].rstrip(' :') + ': ' + '; '.join(k['text'] for k in kids[r['id']])})
        return out
    gc, gd = groups(mc), groups(md)
    if gc and gd or (gc and md) or (gd and mc):
        lexg = vectorise(allr + gc + gd)
        Lc, Ld = lexg[len(allr):len(allr) + len(gc)], lexg[len(allr) + len(gc):]
        Ld_rows, Lc_rows = lexg[nc:len(allr)], lexg[:nc]
        Sg_c = embed(gc, context=False) if gc else None
        Sg_d = embed(gd, context=False) if gd else None
        for rows, own_sem, own_ctx, own_lex, G, Gsem, Glex, side in (
                (md, semo[nc:], semv[nc:], Ld_rows, gc, Sg_c, Lc, 'd'),
                (mc, semo[:nc], semv[:nc], Lc_rows, gd, Sg_d, Ld, 'c')):
            if not G:
                continue
            SG = np.maximum(own_sem @ Gsem.T, own_ctx @ Gsem.T)
            LG = own_lex @ Glex.T
            RG = 0.7 * SG + 0.3 * LG
            for i, r in enumerate(rows):
                if r['b'] in ('kept', 'reworked'):
                    continue
                j = pick(RG[i], r, G)
                bg = band(float(SG[i, j]), float(LG[i, j]), side)
                if bg in ('kept', 'reworked'):
                    r['m'], r['s'], r['x'], r['b'], r['g'] = G[j]['head'], round(float(SG[i, j]), 3), round(float(LG[i, j]), 3), 'reworked', 1
    # sets: a statement against the two or three closest statements of the other curriculum read together,
    # each of them at least related to it on its own. This catches a broad statement spread across sibling
    # statements. Shown as reworked, with every member listed.
    def sets_pass(rows, others, R, S, L, side):
        todo = []
        for i, r in enumerate(rows):
            if r['b'] in ('kept', 'reworked') or not others:
                continue
            order = [int(j) for j in np.argsort(-R[i])[:6] if S[i, j] >= SET_MEMBER]
            for k in (2, 3):              # sets of four were confirmed less often in the hand check
                if len(order) >= k:
                    todo.append((i, order[:k]))
        if not todo:
            return
        texts = [{'id': 'S%d' % n, 'parent': None, 'text': '; '.join(others[j]['text'].rstrip(' :') for j in js)} for n, (i, js) in enumerate(todo)]
        E = embed(texts, context=False)
        best = {}
        for n, (i, js) in enumerate(todo):
            own = semo[nc:][i] if side == 'd' else semo[:nc][i]
            ctx = semv[nc:][i] if side == 'd' else semv[:nc][i]
            sem = float(max(own @ E[n], ctx @ E[n]))
            lv = sum(lexv[(nc + j) if side == 'c' else j] for j in js)
            lv = lv / max(np.linalg.norm(lv), 1e-9)
            lex = float((lexv[nc + i] if side == 'd' else lexv[i]) @ lv)
            b = band(sem, lex, side)
            if b in ('kept', 'reworked') and (i not in best or sem > best[i][0]):
                best[i] = (sem, lex, js)
        for i, (sem, lex, js) in best.items():
            r = rows[i]
            r['m'], r['s'], r['x'], r['b'], r['g'] = others[js[0]]['id'], round(sem, 3), round(lex, 3), 'reworked', 1
            r['set'] = [others[j]['id'] for j in js]
    sets_pass(md, mc, RANK, SEM, LEX, 'd')
    sets_pass(mc, md, RANK.T, SEM.T, LEX.T, 'c')
    by = {r['id']: r for r in mc + md}

    present = [k for k in KS_ORDER if any(k in r['ksl'] for r in mc + md)]

    def side_stats(rows, k=None):
        rs = [r for r in rows if k is None or k in r['ksl']]
        c = collections.Counter(r['b'] for r in rs)
        return {'n': len(rs), 'w': sum(r['w'] for r in rs), 'kept': c['kept'], 'reworked': c['reworked'],
                'related': c['related'], 'new': c['new'], 'gone': c['gone'],
                'sim': round(100 * sum(r['s'] for r in rs) / len(rs), 1) if rs else None,
                'ci': boot([r['s'] for r in rs])}

    def overlap(d, c):
        # shared content: of each curriculum's statements, the share with a counterpart (carried over
        # or reworked) in the other; the index is the harmonic mean of the two shares, 0 to 100
        if not d['n'] or not c['n']:
            return None
        a = (d['kept'] + d['reworked']) / d['n']
        b = (c['kept'] + c['reworked']) / c['n']
        return round(200 * a * b / (a + b), 1) if a + b else 0.0

    stages = {}
    for k in [None] + present:
        d, c = side_stats(md, k), side_stats(mc, k)
        stages[k or 'all'] = {'d': d, 'c': c, 'idx': overlap(d, c) if cur_subj else None}

    # timing: where matched draft content sits against its counterpart in the current curriculum
    shifts = []
    for r in md:
        if r['b'] in ('kept', 'reworked') and r['m']:
            o = by[r['m']]
            dlt = stage_pos(r) - stage_pos(o)
            same = bool(set(r['ksl']) & set(o['ksl']))
            shifts.append({'id': r['id'], 'd': round(dlt, 1), 'same': same,
                           'from': o['ksl'][0], 'to': r['ksl'][0]})
    earlier = sum(1 for x in shifts if not x['same'] and x['d'] < 0)
    later = sum(1 for x in shifts if not x['same'] and x['d'] > 0)
    timing = {'n': len(shifts), 'earlier': earlier, 'later': later, 'same': len(shifts) - earlier - later,
              'mean': round(sum(x['d'] for x in shifts) / len(shifts), 2) if shifts else None}
    trans = collections.Counter((x['from'], x['to']) for x in shifts)
    timing['matrix'] = [{'from': a, 'to': b, 'n': n} for (a, b), n in sorted(trans.items())]

    # progression within each curriculum: how far each key stage revisits the one before,
    # and how much of each key stage is fresh (no close statement in any earlier key stage)
    SD, SC = semv[nc:], semv[:nc]

    def progression(rows, vs):
        out = []
        for i, k in enumerate(present):
            idx = [n for n, r in enumerate(rows) if k in r['ksl'] and len(r['ksl']) == 1]
            prev = [n for n, r in enumerate(rows) if present.index(k) > 0 and present[present.index(k) - 1] in r['ksl']]
            earlier_ = [n for n, r in enumerate(rows) if any(present.index(x) < present.index(k) for x in r['ksl'] if x in present)]
            if not idx:
                out.append({'ks': k, 'n': 0})
                continue
            entry = {'ks': k, 'n': len(idx), 'w': sum(rows[n]['w'] for n in idx)}
            if prev:
                sims = (vs[idx] @ vs[prev].T).max(axis=1)
                entry['build'] = round(100 * float(sims.mean()), 1)
            if earlier_:
                fresh = int(((vs[idx] @ vs[earlier_].T).max(axis=1) < REW_SEM2).sum())
                entry['fresh'] = round(100 * fresh / len(idx), 1)
            out.append(entry)
        return out

    prog = {'d': progression(md, SD), 'c': progression(mc, SC) if mc else []}

    # strand flows: current strand -> draft strand, through matched draft statements
    def strand_of(r):
        s = r.get('strand') or ''
        if r['v'] == 'd' and key == 'science':
            s = r['strand']
        return s or '(general)'
    flows = collections.Counter()
    for r in md:
        if r['b'] in ('kept', 'reworked'):
            flows[(strand_of(by[r['m']]), strand_of(r))] += 1
        else:
            flows[('(new)', strand_of(r))] += 1
    for r in mc:
        if r['b'] == 'gone':
            flows[(strand_of(r), '(not in the draft)')] += 1
    flow_list = [{'from': a, 'to': b, 'n': n} for (a, b), n in flows.most_common()]

    # strand table: each draft strand with its make-up
    strands = collections.OrderedDict()
    for r in md:
        s = strands.setdefault(strand_of(r), collections.Counter())
        s[r['b']] += 1
        s['n'] += 1
    strand_list = [{'strand': k, **v} for k, v in strands.items()]
    cstrands = collections.OrderedDict()
    for r in mc:
        s = cstrands.setdefault(strand_of(r), collections.Counter())
        s[r['b']] += 1
        s['n'] += 1
    cstrand_list = [{'strand': k, **v} for k, v in cstrands.items()]

    # words that rose and fell
    surf = surface_map([r['text'] for r in mc + md])
    ca = collections.Counter(w for r in md for w in toks(r['text']))
    cb = collections.Counter(w for r in mc for w in toks(r['text']))
    rose, fell = logodds(ca, cb, surf) if mc else ([], [])
    words_ks = {}
    for k in present:
        a_ = collections.Counter(w for r in md if k in r['ksl'] for w in toks(r['text']))
        b_ = collections.Counter(w for r in mc if k in r['ksl'] for w in toks(r['text']))
        if a_ and b_:
            rr, ff = logodds(a_, b_, surf, k=10, minc=3, zcut=1.96, prior_from=ca + cb, prior_size=100.0)
            words_ks[k] = {'rose': rr, 'fell': ff}

    # aims
    subj_meta = draft['subjects']
    d_aims = [a for s in dr_subj for a in subj_meta.get(s, {}).get('aims', [])]
    c_aims = [a for s in cur_subj for a in aims_cur.get(s, [])]
    aim_rows = [{'id': 'da%d' % i, 'text': a, 'parent': None} for i, a in enumerate(d_aims)] + \
               [{'id': 'ca%d' % i, 'text': a, 'parent': None} for i, a in enumerate(c_aims)]
    aims_out = {'d': [], 'c': []}
    if d_aims and c_aims:
        av = embed(aim_rows)
        lv = vectorise(aim_rows)
        A = av[:len(d_aims)] @ av[len(d_aims):].T
        AL = lv[:len(d_aims)] @ lv[len(d_aims):].T
        for i, a in enumerate(d_aims):
            j = int(A[i].argmax())
            aims_out['d'].append({'t': a, 'm': j, 's': round(float(A[i, j]), 3), 'b': band(float(A[i, j]), float(AL[i, j]), 'd')})
        for j, a in enumerate(c_aims):
            i = int(A[:, j].argmax())
            aims_out['c'].append({'t': a, 'm': i, 's': round(float(A[i, j]), 3), 'b': band(float(A[i, j]), float(AL[i, j]), 'c')})
    else:
        aims_out['d'] = [{'t': a, 'm': None, 's': 0, 'b': 'new'} for a in d_aims]

    # statements out (compact): short ids, d1.. for the draft and c1.. for the current curriculum
    sid = {}
    for pre, rows_ in (('d', dr), ('c', cur)):
        for n, r in enumerate(rows_, 1):
            sid[r['id']] = pre + str(n)

    def out_row(r):
        o = {'id': sid[r['id']], 'ks': r['ks'], 'y': r['yrs'], 'st': strand_of(r), 't': r['text'],
             'p': sid.get(r.get('parent'))}
        if r['v'] == 'd':
            if r.get('sub'):
                o['ss'] = r['sub']
            if r.get('conn'):
                o['cn'] = r['conn']
            if r.get('tier') == 'higher':
                o['hi'] = 1
            if not r.get('stat', True):
                o['ns'] = 1
            if r.get('kind') not in ('cd', 'sub'):
                o['k'] = r['kind']
            if len(r.get('subjs', [])) and key in ('science', 'english', 'design-and-technology'):
                o['sj'] = r['subjs']
        if 'm' in r:
            o['m'], o['s'], o['x'], o['b'] = sid.get(r['m']), r['s'], r['x'], r['b']
            if r.get('g'):
                o['g'] = 1
            if r.get('set'):
                o['set'] = [sid[x] for x in r['set']]
        return o

    # draft-only extras: word lists and phonemes, non-statutory items
    extras = collections.Counter(r['kind'] for r in dr if r.get('kind') not in ('cd', 'sub'))
    nonstat = sum(1 for r in dr if not r.get('stat', True))

    src_cur = [dict(sources[s], subj=s) for s in cur_subj]
    rationale = ' '.join(subj_meta.get(s, {}).get('rationale', '') for s in dr_subj[:1])
    schemes = {s: subj_meta.get(s, {}).get('schemes', {}) for s in dr_subj}
    practices = [dict(p, subj=s) for s in dr_subj for p in subj_meta.get(s, {}).get('practices', [])]

    data = {
        'key': key, 'name': name, 'cur_subjects': cur_subj, 'draft_subjects': dr_subj,
        'draft_names': {s: subj_meta[s]['name'] for s in dr_subj if s in subj_meta},
        'present': present, 'stages': stages, 'timing': timing, 'prog': prog,
        'flows': flow_list, 'strands': strand_list, 'cstrands': cstrand_list,
        'rose': rose, 'fell': fell, 'words_ks': words_ks, 'aims': aims_out, 'rationale': rationale,
        'schemes': schemes, 'practices': practices,
        'extras': dict(extras), 'nonstat': nonstat,
        'sources': {'current': src_cur},
        'd': [out_row(r) for r in dr], 'c': [out_row(r) for r in cur],
    }
    return data


def summary(data):
    s = data['stages']['all']
    out = {'key': data['key'], 'name': data['name'], 'present': data['present'],
           'idx': s['idx'], 'd': {k: s['d'][k] for k in ('n', 'w', 'kept', 'reworked', 'related', 'new')},
           'c': {k: s['c'][k] for k in ('n', 'w', 'kept', 'reworked', 'gone')},
           'timing': data['timing'], 'rose': [x['w'] for x in data['rose'][:5]],
           'ks': {k: {'idx': v['idx'], 'dn': v['d']['n'], 'cn': v['c']['n'], 'dw': v['d']['w'], 'cw': v['c']['w'],
                      'new': v['d']['new'], 'gone': v['c']['gone']}
                  for k, v in data['stages'].items() if k != 'all'}}
    return out


def share_card(index):
    """The image shown when a link to the tool is shared: 1200 x 630 PNG, one bar per subject."""
    from PIL import Image, ImageDraw
    import build_pages
    disp, sans = build_pages.load_fonts()
    W, H, M = 1200, 630, 64
    GROUND, INK, MUTED, BRASS = '#0B1A2E', '#F5F1E8', '#A8B5C8', '#C9A24B'
    COL = {'kept': '#F5F1E8', 'reworked': '#A8B5C8', 'related': '#55627A', 'new': '#C9A24B'}
    im = Image.new('RGB', (W, H), GROUND)
    d = ImageDraw.Draw(im)
    d.text((M, 52), 'CURRICULUM EXPLORER', font=sans(22, 600), fill=BRASS)
    d.text((M, 88), 'The draft national curriculum,', font=disp(56), fill=INK)
    d.text((M, 152), 'statement by statement', font=disp(56), fill=INK)
    fams = [f for f in index if f['c']['n']]
    fams.sort(key=lambda f: -(f['d']['kept'] + f['d']['reworked']) / max(f['d']['n'], 1))
    col_w, x0s, y0, rh = (W - 2 * M - 40) // 2, [M, M + (W - 2 * M) // 2 + 20], 248, 44
    for i, f in enumerate(fams):
        x0, y = x0s[i // 6], y0 + (i % 6) * rh
        d.text((x0, y), f['name'], font=sans(20, 600), fill=INK)
        bx, bw = x0 + 236, col_w - 236
        n = max(f['d']['n'], 1)
        x = bx
        for k in ('kept', 'reworked', 'related', 'new'):
            w = bw * f['d'].get(k, 0) / n
            if w >= 1:
                d.rectangle([x, y + 4, x + w - 2, y + 22], fill=COL[k])
            x += w
    ky = y0 + 6 * rh + 10
    kx = M
    for k, label in (('kept', 'Carried over'), ('reworked', 'Reworked'), ('related', 'Related only'), ('new', 'New in the draft')):
        d.rectangle([kx, ky + 4, kx + 16, ky + 20], fill=COL[k])
        d.text((kx + 24, ky), label, font=sans(20), fill=MUTED)
        kx += 40 + d.textlength(label, font=sans(20))
    d.line([(M, H - 54), (W - M, H - 54)], fill=BRASS, width=2)
    d.text((M, H - 42), 'Each bar: the draft’s statements by their closest match today. Contains public sector information (OGL v3.0).', font=sans(18), fill=MUTED)
    d.text((W - M, H - 42), 'mrkdltn.com', font=sans(20, 600), fill=INK, anchor='ra')
    im.save(os.path.join(os.path.dirname(OUT), 'card.png'), optimize=True)


def main():
    draft, sources, current, aims = load()
    os.makedirs(OUT, exist_ok=True)
    index = []
    for fam in FAMILIES:
        data = build_family(fam, draft, sources, current, aims)
        with open(os.path.join(OUT, fam[0] + '.json'), 'w', encoding='utf8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        index.append(summary(data))
        s = data['stages']['all']
        print('%-24s idx %5s  draft %4d (%d new)  current %4d (%d gone)' % (
            fam[0], s['idx'], s['d']['n'], s['d']['new'], s['c']['n'], s['c']['gone']))
    meta = {
        'built': datetime.date.today().isoformat(),
        'draft': {k: draft[k] for k in ('source', 'url', 'site', 'release', 'commit', 'commit_date', 'licence')},
        'current': {'source': 'National curriculum in England: programmes of study (gov.uk)',
                    'url': 'https://www.gov.uk/government/collections/national-curriculum',
                    'licence': 'Open Government Licence v3.0'},
        'bands': {'keep_lex': KEEP_LEX, 'keep_sem': KEEP_SEM, 'keep_sem_lex': KEEP_SEM_LEX,
                  'rew_sem': REW_SEM, 'rew_sem2': REW_SEM2, 'rew_lex2': REW_LEX2, 'rew_lex': REW_LEX,
                  'rel_sem': REL_SEM, 'rel_lex': REL_LEX, 'set_member': SET_MEMBER},
        'model': MODEL,
        'check': json.load(open(os.path.join(RAW, 'check.json'), encoding='utf8')) if os.path.exists(os.path.join(RAW, 'check.json')) else None,
        'families': index,
    }
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    share_card(index)


if __name__ == '__main__':
    main()

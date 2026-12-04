"""Key stage 3 vocabulary in the draft against the DfE's GCSE vocabulary annex (Annex E), for the Languages lists page.

    python scripts/curriculum_ks4.py          # fetches Annex E if missing; writes site/curriculum/data/ks4_vocab.json

Annex E of the DfE's GCSE French, German and Spanish subject content (September 2025, Open Government Licence
v3.0) lists the words the grammar annexes require. It is not a full GCSE list: each exam board writes its own,
and those lists are not published under a licence that allows reuse (docs/curriculum-explorer-licences.md),
so they are linked, not compared. Each Annex E word is tagged:

  Y    required: the word must be on every board's list
  Y†   required slot: the board chooses the word, so this exact word may or may not be on its list
  N    optional: an irregular word among the 2,000 most frequent that a board may list

Matching rule (match()): both sides are reduced to word forms by the same steps, then compared exactly.
  - text after "e.g." and gender or number labels such as (m), (f), (m/f), (mpl), (n), (pl) are dropped
  - variants split on "/", ";", "," and on gender labels ("chanteur (m) chanteuse (f)" gives two forms)
  - bracketed endings are expanded both ways: "différent(e)" gives différent and différente
  - a one or two letter ending after "/" on a word of four letters or more gives the word with its last letter
    replaced and with the ending added: "nuevo/a" gives nueva, "dangereux/se" dangereuse, "bon/ne" is left alone
    because "bon" is short, so "lo / la" stays two words
  - "…", "!", "¿", "?", "*", "(aux)" are dropped; case is ignored; accents are kept (é and e differ)
  - German "sich" and French "se" or "s'" before a verb give the verb with and without it
  An item is found when any of its forms equals any form of an Annex E entry. No lemmatising beyond this:
  an item given as an infinitive is not matched to an Annex E entry that lists only an inflected form.
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data', 'raw', 'curriculum', 'ks4')
DATA = os.path.join(ROOT, 'site', 'curriculum', 'data')
ANNEX_URL = ('https://assets.publishing.service.gov.uk/media/68c2aa12eeb238b20672a9be/'
             'French__German_and_Spanish_GCSE_subject_content_annex_E_September_2025.xlsx')
PAGE_URL = 'https://www.gov.uk/government/publications/gcse-french-german-and-spanish-subject-content'
LANGS = {'fr': 'French', 'de': 'German', 'es': 'Spanish'}
TAG = re.compile(r'\((?:m|f|n|m/f|f/m|mpl|fpl|npl|pl|m pl|f pl|sing|plural[^)]*)\)', re.I)


def forms(text):
    """Every word form a list entry stands for, by the rules in the module docstring."""
    t = str(text or '')
    t = re.split(r'\be\.g\.', t)[0]
    t = t.replace('(aux)', ' ').replace('¿', ' ').replace('?', ' ').replace('…', ' ').replace('...', ' ').replace('!', ' ').replace('¡', ' ').replace('*', ' ').replace('†', ' ')
    t = TAG.sub('|', t)
    out = set()
    for part in re.split(r'[|;,]', t):
        bits = [b.strip() for b in part.split('/')]
        base = None
        for b in bits:
            if not b:
                continue
            if base and len(base) > 3 and re.fullmatch(r'[a-zäöüßàâçéèêëîïôûùüÿñáíóú]{1,2}', b, re.I) and ' ' not in base:
                out.update({base[:-1] + b, base + b})   # nuevo/a -> nueva, dangereux/se -> dangereuse, bon/ne -> bonne
                continue
            base = b
            for w in expand(b):
                out.add(w)
    final = set()
    for w in out:
        w = re.sub(r'\s+', ' ', w).strip(" .?'’").lower()
        if not w:
            continue
        final.add(w)
        m = re.match(r"^(sich|se|s'|s’)\s*(.+)$", w)
        if m:
            final.add(m.group(2).strip())
    return final


def expand(w):
    """bracketed endings both ways: tout(e)(s) -> tout, toute, touts, toutes; Nachbar(in) -> Nachbar, Nachbarin"""
    parts = re.split(r'\(([^)]*)\)', w)
    res = ['']
    for i, p in enumerate(parts):
        if i % 2 == 0:
            res = [r + p for r in res]
        else:
            res = [r + x for r in res for x in ('', p)]
    return [r.strip() for r in res if r.strip()]


def load_annex():
    path = os.path.join(RAW, 'annex_e.xlsx')
    if not os.path.exists(path):
        os.makedirs(RAW, exist_ok=True)
        req = urllib.request.Request(ANNEX_URL, headers={'User-Agent': 'curriculum-explorer/1.0'})
        open(path, 'wb').write(urllib.request.urlopen(req, timeout=60).read())
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True)
    annex = {k: [] for k in LANGS}
    for ws in wb.worksheets:
        m = re.match(r'(French|German|Spanish)_(required|optional)_words_\((F|H)\)', ws.title)
        if not m:
            continue
        lg = {v: k for k, v in LANGS.items()}[m.group(1)]
        feature = ''
        for r in list(ws.iter_rows(values_only=True))[1:]:
            if r[0]:
                feature = str(r[0]).strip()
            if not r[1]:
                continue
            tag = str(r[4] or '').strip()
            kind = 'req' if tag == 'Y' else 'slot' if tag.startswith('Y') else 'opt'
            annex[lg].append({'head': str(r[1]).strip(), 'en': str(r[2] or '').strip(), 'pos': str(r[3] or '').strip(),
                              'tier': m.group(3), 'kind': kind, 'feature': feature, 'forms': forms(r[1])})
    return annex


RANK = {'req': 0, 'slot': 1, 'opt': 2}


def match(item_text, entries):
    """-> (category, the Annex E entries matched). Category: 'req' if any match is a required word,
    else 'other' if any match is a required slot or an optional word, else 'none'."""
    f = forms(item_text)
    hits = [e for e in entries if f & e['forms']]
    if not hits:
        return 'none', []
    return ('req' if any(e['kind'] == 'req' for e in hits) else 'other'), sorted(hits, key=lambda e: RANK[e['kind']])


def compute(items, annex):
    """Counts by language and key stage, and each item's category per language."""
    per, counts = {}, {}
    for lg in LANGS:
        for ks in ('KS2', 'KS3'):
            c = {'n': 0, 'req': 0, 'other': 0, 'none': 0}
            for it in items:
                if it['ks'] != ks:
                    continue
                cat, hits = match(it[lg], annex[lg])
                c['n'] += 1; c[cat] += 1
                per.setdefault(it['id'], {})[lg] = [cat, hits[0]['head'] if hits else '', hits[0]['kind'] if hits else '']
            counts[lg + '|' + ks] = c
    return counts, per


def main():
    L = json.load(open(os.path.join(DATA, 'languages_lists.json'), encoding='utf8'))
    annex = load_annex()
    counts, per = compute(L['items'], annex)
    sample = os.path.join(RAW, 'match_check.json')
    chk = json.load(open(sample, encoding='utf8')) if os.path.exists(sample) else None
    out = {'status': 'compared', 'annex': {'title': 'GCSE French, German and Spanish subject content, Annex E: required and optional vocabulary which the grammar annexes require',
                                           'date': 'September 2025', 'url': ANNEX_URL, 'page': PAGE_URL, 'licence': 'Open Government Licence v3.0',
                                           'accessed': '2026-12-04', 'entries': {lg: len(v) for lg, v in annex.items()}},
           'counts': counts, 'items': per, 'check': chk and chk.get('summary')}
    json.dump(out, open(os.path.join(DATA, 'ks4_vocab.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    for k, c in counts.items():
        print(k, c, '%.0f%% found' % (100 * (c['req'] + c['other']) / c['n']))


if __name__ == '__main__':
    main()

"""Look for the words behind each /policy/ entry in its source again, and say which are gone.

    python scripts/check_policy.py      needs the internet and pypdf; run before any change to the page goes out

A miss means the source has been changed or withdrawn, or its layout has: read it before touching the date.
"""
import concurrent.futures as cf
import html
import io
import json
import os
import re
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from policy_data import PAST, SRC, UNDATED, UPCOMING  # noqa: E402

norm = lambda s: re.sub(r'[\s ]+', ' ', s.replace('’', "'").replace('‘', "'")).lower()


def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
        return r.read()


def text(k):
    u = SRC[k][1]
    try:
        if u.endswith('.pdf'):
            import pypdf
            pages = [p.extract_text() for p in pypdf.PdfReader(io.BytesIO(get(u))).pages]
            return k, norm(' '.join(pages))
        out = ''
        if u.startswith('https://www.gov.uk/'):
            d = json.loads(get(u.replace('https://www.gov.uk/', 'https://www.gov.uk/api/content/')))
            x = d['details']
            out = ' '.join(f'{f} {x[f]}' for f in ('opening_date', 'closing_date') if x.get(f)) + ' '
        return k, norm(out + html.unescape(re.sub(r'<[^>]+>', ' ', get(u).decode('utf-8', 'replace'))))
    except Exception as ex:
        return k, f'!! {ex}'


if __name__ == '__main__':
    xs = UPCOMING + UNDATED + PAST
    xs = xs + [{**x, 'src': x['src2'], 'chk': x['chk2']} for x in xs if x.get('src2')]
    with cf.ThreadPoolExecutor(6) as p:
        T = dict(p.map(text, sorted({x['src'] for x in xs})))
    bad = 0
    for k, t in T.items():
        if t.startswith('!!'):
            bad += 1; print('SOURCE', k, t[:120], SRC[k][1])
    n = 0
    for x in xs:
        for c in x['chk']:
            n += 1
            if not T[x['src']].startswith('!!') and norm(c) not in T[x['src']]:
                bad += 1; print('MISSING', x.get('id') or x['t'][:50], '|', c)
    print(f'{len(T)} sources, {n} phrases looked for, {bad} problems')
    sys.exit(bool(bad))

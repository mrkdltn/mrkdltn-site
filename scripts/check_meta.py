"""Fail if any page is missing the tags it needs to share well (standard 9 in docs/site-standards.md).

    python3 scripts/check_meta.py

Every HTML page under site/ except 404.html needs og:title, og:description, og:url, og:type, og:image,
og:image:width, og:image:height, og:image:alt and twitter:card; articles (og:type article) also need
article:published_time and article:modified_time. The share image must be JPG or PNG (never WebP),
at least 1200 x 627 and under 5 MB, and must match the size the page declares. 404.html needs a real
description and must not carry a canonical. Run by build_data.py, so a missing tag fails the build.

Standards 3 and 10: every page links the Atom feed from its head; the home page carries Person
JSON-LD with sameAs to LinkedIn; every article carries Article JSON-LD with author, dates and image.
feed.xml must parse as Atom with the full text of every article, and sitemap.xml must list every
indexable page with a date. The Ofsted Explorer's school pages are not files: school_problems() checks the
records and images the Pages Function serves them from.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, '..', 'site'))
REQUIRED = ['og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:width',
            'og:image:height', 'og:image:alt', 'twitter:card']
ARTICLE = ['article:published_time', 'article:modified_time']
HOSTS = re.compile(r'^https://(?:mrkdltn\.com|[a-z0-9-]+\.mrkdltn-site\.pages\.dev)(/[^?#]*)$')
TAG = re.compile(r'<meta (?:property|name)="([^"]+)" content="([^"]*)">')
DATE = re.compile(r'^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?$')


def head(path):
    with open(path, encoding='utf-8') as f:
        t = f.read(24000)
    i = t.find('</head>')
    return t if i < 0 else t[:i]


def image_problems(url, w, h, sizes):
    probs = []
    if not re.search(r'\.(jpe?g|png)$', url, re.I):
        return [f'og:image is not JPG or PNG: {url}']
    m = HOSTS.match(url)
    if not m:
        return [f'og:image is not on this site: {url}']
    local = os.path.join(SITE, *m.group(1).strip('/').split('/'))
    if not os.path.exists(local):
        return [f'og:image file missing: {m.group(1)}']
    if local not in sizes:
        from PIL import Image
        with Image.open(local) as im:
            sizes[local] = (im.size, os.path.getsize(local))
    (iw, ih), nbytes = sizes[local]
    if (iw, ih) != (w, h):
        probs.append(f'og:image is {iw} x {ih} but the page declares {w} x {h}')
    if iw < 1200 or ih < 627:
        probs.append(f'og:image is {iw} x {ih}, smaller than 1200 x 627')
    if nbytes >= 5 * 1024 * 1024:
        probs.append(f'og:image is {nbytes} bytes, over 5 MB')
    return probs


FEED = '<link rel="alternate" type="application/atom+xml"'
LINKEDIN = 'https://www.linkedin.com/in/mrkdltn'
ATOM = '{http://www.w3.org/2005/Atom}'


def ld_problems(rel, h, tags):
    blocks = re.findall(r'(?s)<script type="application/ld\+json">(.*?)</script>', h)
    try:
        lds = [json.loads(b) for b in blocks]
    except ValueError as ex:
        return [f'JSON-LD does not parse: {ex}']
    probs = []
    if rel == 'index.html':
        ps = [d for d in lds if d.get('@type') == 'Person']
        if not ps or LINKEDIN not in ps[0].get('sameAs', []):
            probs.append('home: no Person JSON-LD with sameAs LinkedIn')
    if tags.get('og:type') == 'article':
        arts = [d for d in lds if d.get('@type') in ('Article', 'BlogPosting')]
        if not arts:
            return probs + ['no Article JSON-LD']
        a = arts[0]
        for k in ('headline', 'datePublished', 'dateModified', 'image', 'author'):
            if not a.get(k):
                probs.append(f'Article JSON-LD lacks {k}')
        if (a.get('author') or {}).get('name') != 'Mark Dalton':
            probs.append('Article JSON-LD author is not Mark Dalton')
        if a.get('datePublished') != tags.get('article:published_time') or a.get('dateModified') != tags.get('article:modified_time'):
            probs.append('Article JSON-LD dates differ from the article: tags')
    return probs


def finding_problems():
    """Every finding has its share card, at the declared size, and a key that can stand in an address."""
    home, probs = os.path.join(SITE, 'assets', 'home'), []
    if not os.path.exists(os.path.join(home, 'findings.json')):
        return ['findings.json missing: run build_data.py']
    from PIL import Image
    with open(os.path.join(home, 'findings.json'), encoding='utf-8') as f:
        keys = [x['k'] for x in json.load(f)['f']]
    for k in keys:
        card = os.path.join(home, 'cards', k + '.png')
        if not re.fullmatch(r'[A-Za-z0-9_-]{1,90}', k):
            probs.append(f'finding key not fit for an address: {k}')
        elif not os.path.exists(card):
            probs.append(f'finding without a share card: {k}')
        else:
            with Image.open(card) as im:
                if im.size != (1200, 630):
                    probs.append(f'finding card is {im.size}: {k}')
    with open(os.path.join(home, 'draw.json'), encoding='utf-8') as f:
        for q in json.load(f):
            if not os.path.exists(os.path.join(home, 'draw', q['k'] + '.png')):
                probs.append(f"drawing question without a share card: {q['k']}")
    with open(os.path.join(home, 'draw', 'index.json'), encoding='utf-8') as f:
        days = json.load(f)['days']
    for i in range(days):
        p = os.path.join(home, 'draw', 'd', f'{i}.json')
        if not os.path.exists(p) or len({q['k'] for q in json.load(open(p, encoding='utf-8'))}) != 3:
            probs.append(f'drawing game: day {i} does not have three questions')
    probs += [f'drawing game: no share card {n}' for n in ['daily', 'team'] + [f'beat/{s}' for s in range(101)] if not os.path.exists(os.path.join(home, 'draw', n + '.png'))]
    return probs


def check(path, sizes):
    rel = os.path.relpath(path, SITE).replace(os.sep, '/')
    h = head(path)
    tags = {}
    for k, v in TAG.findall(h):
        tags.setdefault(k, v)
    desc = tags.get('description', '')
    if FEED not in h:
        return ['no feed link in the head']
    if rel == '404.html':
        probs = []
        if 'rel="canonical"' in h:
            probs.append('carries a canonical')
        if len(desc.split()) < 8:
            probs.append(f'description too short: "{desc}"')
        return probs
    probs = [f'missing {t}' for t in REQUIRED if not tags.get(t)]
    if len(desc.split()) < 8:
        probs.append(f'description too short: "{desc}"')
    if tags.get('og:type') == 'article':
        probs += [f'missing {t}' for t in ARTICLE if not tags.get(t)]
        probs += [f'{t} is not an ISO date: {tags[t]}' for t in ARTICLE if tags.get(t) and not DATE.match(tags[t])]
    if tags.get('twitter:card') and tags['twitter:card'] != 'summary_large_image':
        probs.append('twitter:card is not summary_large_image')
    if tags.get('og:image') and tags.get('og:image:width', '').isdigit() and tags.get('og:image:height', '').isdigit():
        probs += image_problems(tags['og:image'], int(tags['og:image:width']), int(tags['og:image:height']), sizes)
    if 'application/ld+json' in h or rel == 'index.html' or tags.get('og:type') == 'article':
        probs += ld_problems(rel, h, tags)
    return probs


def site_problems(pages, articles):
    """feed.xml and sitemap.xml, against the pages that exist."""
    probs = []
    try:
        feed = ET.parse(os.path.join(SITE, 'feed.xml')).getroot()
    except (OSError, ET.ParseError) as ex:
        probs.append(f'feed.xml: {ex}')
    else:
        if feed.tag != ATOM + 'feed':
            probs.append('feed.xml: not an Atom feed')
        for k in ('title', 'id', 'updated', 'author'):
            if feed.find(ATOM + k) is None:
                probs.append(f'feed.xml: no {k}')
        entries = {}
        for en in feed.findall(ATOM + 'entry'):
            link = en.find(ATOM + 'link')
            entries[link.get('href') if link is not None else ''] = en
            for k in ('title', 'id', 'published', 'updated', 'content'):
                if en.find(ATOM + k) is None or not (en.find(ATOM + k).text or '').strip():
                    probs.append(f'feed.xml: an entry has no {k}')
        for url in articles:
            en = entries.get(url)
            if en is None:
                probs.append(f'feed.xml: no entry for {url}')
            elif len(en.find(ATOM + 'content').text or '') < 3000:
                probs.append(f'feed.xml: {url} is not full text')
    try:
        sm = ET.parse(os.path.join(SITE, 'sitemap.xml')).getroot()
    except (OSError, ET.ParseError) as ex:
        probs.append(f'sitemap.xml: {ex}')
    else:
        ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
        locs = {}
        for u in sm.findall(ns + 'url'):
            loc = u.find(ns + 'loc').text
            if loc in locs:
                probs.append(f'sitemap.xml: {loc} listed twice')
            lm = u.find(ns + 'lastmod')
            locs[loc] = lm.text if lm is not None else None
        for url in pages:
            if url not in locs:
                probs.append(f'sitemap.xml: missing {url}')
            elif not locs[url] or not DATE.match(locs[url]):
                probs.append(f'sitemap.xml: {url} has no date')
    return probs


def school_problems():
    """The Ofsted Explorer's school pages, served by functions/explorer/school/[urn]/[[rest]].js from the shards
    build_pages.py writes: every record needs a name and a real description, and every share image must be a
    1200 x 630 PNG under 5 MB at the place its record names. Returns (problems, the schools' addresses)."""
    import struct
    pages_dir = os.path.join(SITE, 'explorer', 'data', 'pages')
    fn = os.path.join(HERE, '..', 'functions', 'explorer', 'school', '[urn]', '[[rest]].js')
    probs, urls = [], []
    if not os.path.isdir(pages_dir):
        return ['explorer/data/pages: no school page shards'], urls
    sys.path.insert(0, HERE)
    import build_pages
    with open(fn, encoding='utf-8') as f:
        m = re.search(r'const SHARDS = (\d+);', f.read())
    if not m or int(m.group(1)) != build_pages.SHARDS:
        probs.append(f'school pages: SHARDS in the Function ({m and m.group(1)}) differs from build_pages.py ({build_pages.SHARDS})')
    for name in sorted(os.listdir(pages_dir)):
        if not name.endswith('.json'):
            continue
        k = int(name[:-5])
        with open(os.path.join(pages_dir, name), encoding='utf-8') as f:
            recs = json.load(f)
        bin_path = os.path.join(pages_dir, f'{k}.png.bin')
        blob = open(bin_path, 'rb').read() if os.path.exists(bin_path) else b''
        for urn, r in recs.items():
            where = f'explorer/school/{urn}/'
            if not r.get('o'):   # 'o': served but left out of the sitemap (primary schools with no report card yet)
                urls.append('https://mrkdltn.com/' + where)
            if int(urn) % build_pages.SHARDS != k:
                probs.append(f'{where}: in shard {k}, not {int(urn) % build_pages.SHARDS}')
            if not r.get('n'):
                probs.append(f'{where}: no name')
            if r.get('g') and not os.path.exists(os.path.join(pages_dir, 'primary.png')):
                probs.append(f'{where}: shares pages/primary.png, which was not drawn')
            if len(r.get('d', '').split()) < 8:
                probs.append(f'{where}: description too short')
            if 'i' in r:
                off, n, _ = r['i']
                png = blob[off:off + n]
                if len(png) != n or png[:8] != b'\x89PNG\r\n\x1a\n' or png[12:16] != b'IHDR':
                    probs.append(f'{where}card.png: not a whole PNG at {off}+{n} in {k}.png.bin')
                elif struct.unpack('>II', png[16:24]) != (1200, 630):
                    probs.append(f'{where}card.png: is {struct.unpack(">II", png[16:24])}, not 1200 x 630')
                elif n >= 5 * 1024 * 1024:
                    probs.append(f'{where}card.png: over 5 MB')
                if not r.get('a'):
                    probs.append(f'{where}: no image alt')
    tpl = os.path.join(SITE, 'explorer', 'school', 'index.html')
    if not os.path.exists(tpl) or '<meta name="robots" content="noindex">' not in head(tpl):
        probs.append('explorer/school/index.html: the school pages\' template is missing or not noindex')
    return probs, urls


def main():
    sizes, failures, n, pages, articles = {}, [], 0, [], []
    for root, dirs, files in os.walk(SITE):
        dirs.sort()
        for name in sorted(files):
            if name.endswith('.html'):
                n += 1
                p = os.path.join(root, name)
                rel = os.path.relpath(p, SITE).replace(os.sep, '/')
                if rel.startswith('embed/'):          # a chart for a frame on another site (Embed): no share tags or feed, but never indexed
                    if not re.search(r'<meta name="robots" content="[^"]*noindex', head(p)):
                        failures.append(f'{rel}: an embed page must be noindex')
                    continue
                for prob in check(p, sizes):
                    failures.append(f'{rel}: {prob}')
                if name == 'index.html':
                    url = 'https://mrkdltn.com/' + rel[:-len('index.html')]
                    # a page marked noindex is deliberately left out of the sitemap (site_meta.py skips it too)
                    # nor is attendance/school/, the same page as the Attendance Explorer's front door, which is listed
                    if rel != 'attendance/school/index.html' and not re.search(r'<meta name="robots" content="[^"]*noindex', head(p)):
                        pages.append(url)
                    if not rel.startswith('explorer/school/') and '<meta property="og:type" content="article">' in head(p):
                        articles.append(url)
    probs, schools = school_problems()
    failures += probs
    failures += finding_problems()
    failures += site_problems(pages + schools, articles)
    if failures:
        print(f'metadata check: {len(failures)} problems in {n} pages')
        for f in failures[:60]:
            print('  ' + f)
        if len(failures) > 60:
            print(f'  ... and {len(failures) - 60} more')
        return 1
    print(f'metadata check: {n} pages and {len(schools)} school pages served by the Function, all tags present')
    return 0


if __name__ == '__main__':
    sys.exit(main())

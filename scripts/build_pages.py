"""Build what the Ofsted Explorer's school pages are served from, and a share image for every school.

/explorer/school/<URN>/ is served by a Pages Function (functions/explorer/school/[urn].js), not by a file per
school: Cloudflare Pages allows 20,000 files on the free plan, and a page and an image per school would pass that
once primary schools' results are added. The build writes

  site/explorer/school/index.html        the one template: the Explorer, with the school's slots left empty
                                          and marked noindex (the Function takes that out for a real school)
  site/explorer/data/pages/<k>.json      per school, keyed by URN, in shard k = URN mod SHARDS: title,
                                          description, image alt, and the name, details line and first finding
                                          written into the page (prerender.py), so crawlers and readers see them
                                          without JavaScript
  site/explorer/data/pages/<k>.png.bin   the share images of that shard's schools, end to end; each school's
                                          entry gives the offset and length of its own 1200 x 630 PNG, which the
                                          Function serves at /explorer/school/<URN>/card.png

So the number of files no longer grows with the number of schools. docs/school-pages-function.md explains it.
Called from build_data.py once the rows are merged, so the pages always match the data.
The images need Pillow; if it is missing the pages still work and share the Explorer's image.

The share image states published facts only (Ofsted's grades as published, Attainment 8 beside
the similar-schools and England averages). It carries no verdict or commentary on the school.
"""
import datetime
import hashlib
import html
import json
import os
import re
import shutil

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', 'site')
EXPLORER = os.path.join(SITE, 'explorer')
FONTS = os.path.join(HERE, 'fonts')
ORIGIN = 'https://mrkdltn.com'
# must match SHARDS in functions/explorer/school/[urn].js and [urn]/card.png.js (check_meta.py checks it)
SHARDS = 256
PAGES = os.path.join(EXPLORER, 'data', 'pages')
EXPLORER_IMAGE = '/writing/ofsted-report-cards/img/explorer-card.png'

AREAS = [('g_ach', 'Achievement'), ('g_ct', 'Curriculum and teaching'), ('g_ab', 'Attendance and behaviour'),
         ('g_pd', 'Personal development and wellbeing'), ('g_inc', 'Inclusion'), ('g_lg', 'Leadership and governance'),
         ('g_ey', 'Early years'), ('g_p16', 'Post-16 provision')]
GRADE_COLOUR = {'Exceptional': '#0176E0', 'Strong standard': '#33903C', 'Expected standard': '#5CD168',
                'Needs attention': '#FF8341', 'Urgent improvement': '#CE1E02'}
GROUND, PANEL, INK, MUTED, LINE, BRASS = '#0B1A2E', '#13263F', '#F5F1E8', '#A8B5C8', '#2B3C55', '#C9A24B'


def fnum(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def long_date(iso):
    d = datetime.date.fromisoformat(iso[:10])
    return f'{d.day} {d.strftime("%B %Y")}'


PHASE_PLURAL = {'Primary': 'primary schools', 'Secondary': 'secondary schools', 'Special': 'special schools',
                'Alternative provision': 'alternative provision schools', 'Nursery': 'nursery schools'}


def describe(r):
    where = r.get('la') or 'England'
    if r.get('ks2_only'):   # a primary with key stage 2 results and no report card yet (more.json)
        return (f"{r['name']} ({where}): its key stage 2 results, read against England and its 50 most similar "
                f"schools. It has no Ofsted report card yet. Built from public data.")
    if r.get('rc_only') and (r.get('ks2') or {}).get('r') is not None:   # a primary with key stage 2 results (build_ks2.py)
        import build_ks2
        also = ' and a contextual model' if build_ks2.KS2_CONTEXT else ''
        return (f"{r['name']} ({where}): its Ofsted report card beside its key stage 2 results, read against "
                f"England{', its' if also else ' and its'} 50 most similar schools{also}. Built from public data.")
    if r.get('rc_only'):
        return (f"{r['name']} ({where}): its Ofsted report card, each area set beside other "
                f"{PHASE_PLURAL.get(r.get('phase'), 'schools')} in England and those with similarly deprived intakes. Built from public data.")
    return (f"{r['name']} ({where}): its Ofsted report card beside its GCSE results, read against "
            f"its 50 most similar schools, the national average and a contextual model. Built from public data.")


# ---------- page ----------

SLOTS = ['<p class="oe-school" data-draw="sname" role="heading" aria-level="2">—</p>',
         '<p class="oe-meta" data-draw="smeta">—</p>',
         '<div class="oe-story" data-draw="story" data-source="school neigh stats"></div>',
         '<a class="md-act" id="oe-cmp" href="/explorer/compare/">',
         '<html lang="en-GB">', '<link rel="canonical" href="https://mrkdltn.com/explorer/">']


def template_page(template):
    """The one page every school is served from. The Function fills in the school's own title, description,
    canonical, share tags, structured data, URN and pre-rendered text, and takes out the noindex. Served bare at
    /explorer/school/ it is the Explorer under noindex, so it is never listed."""
    h = template
    for slot in SLOTS:
        if slot not in h:
            raise SystemExit(f'school page template: no {slot!r}; update build_pages.py, prerender.py and the Function together')
    for pat in (r'<title>.*?</title>', r'<meta name="description" content="[^"]*">', r'<meta property="og:title" content="[^"]*">',
                r'<meta property="og:description" content="[^"]*">', r'<meta property="og:url" content="[^"]*">',
                r'<meta property="og:image" content="[^"]*">', r'<meta property="og:image:width" content="[^"]*">',
                r'<meta property="og:image:height" content="[^"]*">', r'<meta property="og:image:alt" content="[^"]*">'):
        if not re.search(pat, h):
            raise SystemExit(f'school page template: no match for {pat}')
    # the home page's one-line teaser for Verbatim stays on the home page; the options row stays on every page
    h = re.sub(r'\n[ \t]*<p class="oe-alt oe-teaser">.*?</p>', '', h, count=1)
    # the Function removes this for a school it knows; the bare template and unknown addresses stay out of search
    h = h.replace('<link rel="canonical"', '<meta name="robots" content="noindex"><link rel="canonical"', 1)  # one line: removing it leaves no gap
    return h


def entry(r, row, med, has_card):
    """One school's record in its shard. Short keys: the shards are read on every page view."""
    import prerender
    name = r['name']
    e = {'n': name, 'd': describe(r)}
    if r.get('ks2_only'):
        e['o'] = 1   # left out of the sitemap for now (Mark, 23 Dec): found through the Explorer's search and links
        if has_card:
            e['g'] = 1   # shares pages/primary.png, one image for all of them
            e['a'] = 'Ofsted Explorer: primary schools\' key stage 2 results'
    if has_card and not r.get('ks2_only'):
        e['a'] = ('Ofsted report card and key stage 2 results for ' if r.get('ks2') else 'Ofsted report card for ' if r.get('rc_only') else 'Ofsted report card and Attainment 8 for ') + name
    if row:
        p = prerender.parts(row, med)
        e['c'] = p['cls']
        e['m'] = p['meta']
        if p['verdict']:
            e['v'] = p['verdict']
        e['x'] = 1 if p['cmp'] else 0
    src = row or r
    for k, f in (('p', 'postcode'), ('t', 'town'), ('l', 'la')):
        if src.get(f):
            e[k] = src[f]
    return e


def shard(urn):
    return int(urn) % SHARDS


# ---------- share image ----------

def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= width or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur:
        lines.append(cur)
    return lines


def card(r, nat_mean, fonts):
    from PIL import Image, ImageDraw
    W, H, M = 1200, 630, 64
    im = Image.new('RGB', (W, H), GROUND)
    d = ImageDraw.Draw(im)
    disp, sans = fonts

    # masthead
    d.text((M, 50), 'OFSTED EXPLORER', font=sans(20, 650), fill=BRASS, spacing=0)
    t = 'mrkdltn.com'
    d.text((W - M - d.textlength(t, font=sans(20, 450)), 50), t, font=sans(20, 450), fill=MUTED)

    # school name, up to two lines
    y = 96
    for size in (60, 52, 46, 40):
        f = disp(size); lines = wrap(d, r['name'], f, W - 2 * M)
        if len(lines) <= 2:
            break
    lines = lines[:2]
    for ln in lines:
        d.text((M, y), ln, font=f, fill=INK); y += int(size * 1.12)
    sub = ' · '.join(x for x in (r.get('la'), r.get('phase') or 'Secondary') if x)
    d.text((M, y + 8), sub, font=sans(24, 450), fill=MUTED)
    top = y + 64
    d.line([(M, top), (M + 72, top)], fill=BRASS, width=2)

    # report card, left column
    y = top + 22
    graded = [(lab, r.get(k, '')) for k, lab in AREAS if r.get(k, '') in GRADE_COLOUR]
    if graded:
        head = 'Report card' + (f", {long_date(r['insp_date'])}" if r.get('insp_date') else '')
        d.text((M, y), head, font=sans(20, 600), fill=MUTED); y += 36
        has_sg = r.get('g_sg', '') in ('Met', 'Not met')
        room = (H - 76) - y - (26 if has_sg else 0)
        step = max(24, min(33, room // len(graded)))
        fs = 21 if step >= 30 else 19
        for lab, g in graded:
            d.rectangle([M, y + 4 + (step - 24) // 2, M + 16, y + 20 + (step - 24) // 2], fill=GRADE_COLOUR[g])
            d.text((M + 28, y + (step - 30) // 2), lab, font=sans(fs, 450), fill=INK)
            d.text((M + 404, y + (step - 30) // 2), g, font=sans(fs, 650), fill=INK)
            y += step
        sg = r.get('g_sg', '')
        if sg in ('Met', 'Not met'):
            d.text((M + 28, y), 'Safeguarding standards ' + sg.lower(), font=sans(19, 450), fill=MUTED)
    else:
        d.text((M, y), 'Report card', font=sans(20, 600), fill=MUTED)
        d.text((M, y + 38), 'Not yet inspected under', font=sans(24, 450), fill=INK)
        d.text((M, y + 70), 'the report card framework.', font=sans(24, 450), fill=INK)

    x = 720
    k2 = r.get('ks2') or {}
    if r.get('rc_only') and k2.get('r') is not None:
        # key stage 2, right column: published figures only (the school, its 50 similar schools, England)
        yy = top + 22
        d.text((x, yy), 'Reading, writing and maths', font=sans(20, 600), fill=MUTED)
        d.text((x, yy + 26), f"{k2['r']:g}%", font=disp(92), fill=INK)
        rows = []
        if k2.get('ss'):
            rows.append(('50 similar schools', f"{k2['ss'][0]:.1f}%"))
        if r.get('ks2_nat') is not None:
            rows.append(('England', f"{round(r['ks2_nat'], 1):g}%"))
        ry = yy + 138
        for lab, v in rows:
            d.text((x, ry), lab, font=sans(21, 450), fill=MUTED)
            d.text((x + 260, ry), v, font=sans(21, 650), fill=INK)
            ry += 33
        d.text((x, ry + 6), f"Expected standard, 2025/26, {k2['n']} pupils", font=sans(17, 450), fill=MUTED)
        d.line([(M, H - 64), (W - M, H - 64)], fill=LINE, width=1)
        d.text((M, H - 46), 'Built from public DfE and Ofsted data. A reading of the data, not a judgement on the school.',
               font=sans(17, 450), fill=MUTED)
        return im.quantize(colors=96, method=2, dither=0)
    if r.get('rc_only'):
        yy = top + 22
        d.text((x, yy), 'Phase', font=sans(20, 600), fill=MUTED)
        d.text((x, yy + 26), r.get('phase') or '', font=disp(60 if len(r.get('phase') or '') < 12 else 44), fill=INK)
        q = str(r.get('idaci_q') or '').split('.')[0]
        if q in ('1', '2', '3', '4', '5'):
            d.text((x, yy + 120), "Pupils' deprivation fifth", font=sans(21, 450), fill=MUTED)
            d.text((x + 260, yy + 120), f'{q} of 5', font=sans(21, 650), fill=INK)
            d.text((x, yy + 153), '1 is least deprived', font=sans(17, 450), fill=MUTED)
        d.line([(M, H - 64), (W - M, H - 64)], fill=LINE, width=1)
        d.text((M, H - 46), 'Built from public DfE and Ofsted data. A reading of the data, not a judgement on the school.',
               font=sans(17, 450), fill=MUTED)
        return im.quantize(colors=96, method=2, dither=0)

    # Attainment 8, right column
    a8, ss = fnum(r.get('a8')), fnum(r.get('ss_mean'))
    yy = top + 22
    d.text((x, yy), 'Attainment 8, 2025/26', font=sans(20, 600), fill=MUTED)
    if a8 is not None:
        d.text((x, yy + 26), f'{a8:.1f}', font=disp(92), fill=INK)
        rows = []
        if ss is not None:
            rows.append(('50 similar schools', f'{ss:.1f}'))
        if nat_mean is not None:
            rows.append(('England', f'{nat_mean:.1f}'))
        ry = yy + 138
        for lab, v in rows:
            d.text((x, ry), lab, font=sans(21, 450), fill=MUTED)
            d.text((x + 260, ry), v, font=sans(21, 650), fill=INK)
            ry += 33
        d.text((x, ry + 6), 'Provisional results', font=sans(17, 450), fill=MUTED)
    else:
        d.text((x, yy + 38), 'Not published', font=sans(24, 450), fill=INK)

    # foot
    d.line([(M, H - 64), (W - M, H - 64)], fill=LINE, width=1)
    d.text((M, H - 46), 'Built from public DfE and Ofsted data. A reading of the data, not a judgement on the school.',
           font=sans(17, 450), fill=MUTED)
    return im.quantize(colors=96, method=2, dither=0)


def primary_card(fonts):
    """The one share image for every primary school with no report card yet (pages/primary.png): no school, no figure."""
    from PIL import Image, ImageDraw
    W, H, M = 1200, 630, 64
    im = Image.new('RGB', (W, H), GROUND)
    d = ImageDraw.Draw(im)
    disp, sans = fonts
    d.text((M, 50), 'OFSTED EXPLORER', font=sans(20, 650), fill=BRASS, spacing=0)
    t = 'mrkdltn.com'
    d.text((W - M - d.textlength(t, font=sans(20, 450)), 50), t, font=sans(20, 450), fill=MUTED)
    d.text((M, 120), 'Primary schools', font=disp(72), fill=INK)
    y = 220
    for ln in wrap(d, 'Key stage 2 results for 2025/26, read against England and each school\'s 50 most similar schools.', sans(32, 450), W - 2 * M):
        d.text((M, y), ln, font=sans(32, 450), fill=INK); y += 44
    d.line([(M, y + 30), (M + 72, y + 30)], fill=BRASS, width=2)
    d.text((M, y + 56), 'Report cards are added as Ofsted publishes them.', font=sans(24, 450), fill=MUTED)
    d.line([(M, H - 64), (W - M, H - 64)], fill=LINE, width=1)
    d.text((M, H - 46), 'Built from public DfE and Ofsted data. A reading of the data, not a judgement on the school.',
           font=sans(17, 450), fill=MUTED)
    return im.quantize(colors=96, method=2, dither=0)


def load_fonts():
    from PIL import ImageFont
    cache = {}

    def disp(size):
        k = ('d', size)
        if k not in cache:
            cache[k] = ImageFont.truetype(os.path.join(FONTS, 'hanken-display.ttf'), size)
        return cache[k]

    def sans(size, weight=450):
        k = ('s', size, weight)
        if k not in cache:
            f = ImageFont.truetype(os.path.join(FONTS, 'hanken-grotesk.ttf'), size)
            try:
                f.set_variation_by_axes([weight])
            except Exception:
                pass
            cache[k] = f
        return cache[k]
    return disp, sans


# ---------- build ----------

_FONTS = None


def _draw(job):
    import io
    global _FONTS
    r, nat_mean = job
    if _FONTS is None:
        _FONTS = load_fonts()
    b = io.BytesIO()
    card(r, nat_mean, _FONTS).save(b, format='PNG', optimize=True)
    return b.getvalue()


def home_pick(template, pre):
    """The Explorer's front page opens on a school chosen at random. Chosen in the browser, it can only be shown once
    every school's data has loaded (5.5 s on a phone over 4G, 23 November 2026). So a production build chooses it,
    from the same pool as OE.pickRandom (a report card and an Attainment 8), seeded by the date, and writes it into the
    page as a school page's is written; "Show me another school" still picks in the browser. The page is rewritten in
    place, so this runs on Cloudflare builds only, or with HOME_PICK=1 (then `git checkout -- site/explorer/index.html`)."""
    import hashlib
    import prerender
    from datetime import datetime
    pool = sorted((r for r in pre.ks4 if r.get('g_ach') and prerender.ok(r.get('a8'))), key=lambda r: int(r['urn']))
    if not pool:
        return
    try:
        from zoneinfo import ZoneInfo
        day = datetime.now(ZoneInfo('Europe/London')).strftime('%Y-%m-%d')
    except Exception:  # no time-zone database (Windows without tzdata): the UTC date
        from datetime import timezone
        day = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    r = pool[int(hashlib.sha256(day.encode()).hexdigest(), 16) % len(pool)]
    h = prerender.fill(template, pre.school(r['urn']), pre.med)
    # named in a meta tag that dash.js reads; unlike oe-urn, the address stays /explorer/ until someone chooses
    h = h.replace('<link rel="canonical"', f'<meta name="oe-pick" content="{html.escape(r["urn"])}">\n<link rel="canonical"', 1)
    if 'name="oe-pick"' not in h:
        raise SystemExit('Explorer page: no canonical link to put the chosen school beside')
    with open(os.path.join(EXPLORER, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(h)
    print(f'front page: opens on {r["urn"]} ({day})')


def main(rows, rc_rows=(), more_rows=(), only=None):
    have = {r['urn'] for r in rows}
    extra = [dict(r, rc_only='yes') for r in rc_rows if r['urn'] not in have]
    have |= {r['urn'] for r in extra}
    # primary schools with key stage 2 results and no report card yet: a page each, sharing the Explorer's image
    more = [dict(r, rc_only='yes', ks2_only='yes') for r in more_rows if r['urn'] not in have]
    # primary schools' key stage 2 results (built by build_ks2.py before the pages): for the description and share card
    import build_ks2
    k2, k2nat = build_ks2.records(), build_ks2.national_rwm()
    for r in extra:
        if r['urn'] in k2 and 'r' in k2[r['urn']]:
            r['ks2'], r['ks2_nat'] = k2[r['urn']], k2nat
    for r in more:
        r['ks2'], r['ks2_nat'] = k2.get(r['urn']), k2nat
    rows = list(rows) + sorted(extra, key=lambda r: int(r['urn'])) + more
    with open(os.path.join(EXPLORER, 'index.html'), encoding='utf-8') as f:
        template = f.read()
    try:
        load_fonts()
        fonts = True
    except Exception as ex:  # Pillow missing: pages still build
        print('school pages: no share images (', ex, ')')
        fonts = False
    diffs = [(fnum(r.get('a8')), fnum(r.get('nat_diff'))) for r in rows if not r.get('rc_only')]
    nats = [a - n for a, n in diffs if a is not None and n is not None]
    nat_mean = round(sum(nats) / len(nats), 2) if nats else None

    sample = int(os.environ.get('OE_PAGES_SAMPLE') or 0)
    if os.environ.get('OE_PAGES_ONLY') and not only:  # local checks: OE_PAGES_ONLY="100000 100001"
        only = set(os.environ['OE_PAGES_ONLY'].replace(',', ' ').split())
    sampled = bool(sample and not only)  # a sample of school pages (the daily check) still builds every other page
    if sampled:
        only = {r['urn'] for r in rows[:sample]}
    # the name, details and first finding written into each page (prerender.py), from the data the browser loads
    import prerender
    try:
        pre = prerender.Rows()
    except FileNotFoundError:
        pre = None
        print('school pages: no built data yet, so no first finding in the pages')

    # the template, and nothing else, under /explorer/school/ (a folder per school from an older build is cleared)
    out = os.path.join(EXPLORER, 'school')
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(out)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(template_page(template))

    chosen = [r for r in rows if not only or r['urn'] in only]
    shards = {}
    for r in chosen:
        row = pre.school(r['urn']) if pre else None
        if row is None and r.get('ks2_only') and pre:
            row = r   # the name and details line written in, as for a report card row (prerender.meta)
        shards.setdefault(shard(r['urn']), {})[r['urn']] = (r, entry(r, row, pre.med if pre else 180, fonts))
    if os.path.isdir(PAGES):
        shutil.rmtree(PAGES)
    os.makedirs(PAGES)
    n_img = 0
    if fonts and more:
        primary_card(load_fonts()).save(os.path.join(PAGES, 'primary.png'), format='PNG', optimize=True)
    if fonts:
        # images are written shard by shard as they are drawn, so they never all sit in memory at once
        from concurrent.futures import ProcessPoolExecutor
        order = [(k, urn) for k in sorted(shards) for urn in sorted(shards[k], key=int)]
        f, cur, pos = None, None, 0
        with ProcessPoolExecutor(max_workers=os.cpu_count() or 2) as ex:
            order = [(k, u) for k, u in order if not shards[k][u][0].get('ks2_only')]   # these share the Explorer's image
            for (k, urn), png in zip(order, ex.map(_draw, [(shards[k][u][0], nat_mean) for k, u in order], chunksize=64)):
                if k != cur:
                    if f:
                        f.close()
                    f, cur, pos = open(os.path.join(PAGES, f'{k}.png.bin'), 'wb'), k, 0
                f.write(png)
                shards[k][urn][1]['i'] = [pos, len(png), hashlib.sha256(png).hexdigest()[:12]]
                pos += len(png)
                n_img += 1
        if f:
            f.close()
    size = 0
    for k, recs in shards.items():
        with open(os.path.join(PAGES, f'{k}.json'), 'w', encoding='utf-8') as f:
            json.dump({u: e for u, (r, e) in sorted(recs.items(), key=lambda t: int(t[0]))}, f, ensure_ascii=False, separators=(',', ':'))
            size += f.tell()

    if pre and not only and (os.environ.get('CF_PAGES') or os.environ.get('HOME_PICK')):
        home_pick(template, pre)

    # sitemap.xml is written by site_meta.py from school_urns() and the pages that exist, with git dates
    if not only or sampled:
        import build_explore_pages
        build_explore_pages.main([r for r in rows if not r.get('rc_only')], load_fonts() if fonts else None)
    big = max((os.path.getsize(os.path.join(PAGES, n)) for n in os.listdir(PAGES)), default=0)
    print(f'school pages: {len(chosen)} schools ({len(extra)} without results, {len(more)} without a report card) in {len(shards)} shards '
          f'({size // 1024} KB of records), {n_img} share images, largest file {big // 1024} KB, England A8 mean {nat_mean}')


def school_urns(listed=True):
    """Every URN the Function serves a page for, from the shards (site_meta.py lists them in the sitemap). With
    listed, only those meant for the sitemap: primary schools with no report card yet are left out for now."""
    urns = []
    if os.path.isdir(PAGES):
        for n in os.listdir(PAGES):
            if n.endswith('.json'):
                with open(os.path.join(PAGES, n), encoding='utf-8') as f:
                    urns += [u for u, e in json.load(f).items() if not (listed and e.get('o'))]
    return sorted(urns, key=int)


if __name__ == '__main__':
    import sys, csv
    sys.path.insert(0, HERE)
    rows = list(csv.DictReader(open(os.path.join(HERE, '..', 'data', 'raw', 'ks4_model_v3.csv'), encoding='utf-8')))
    rc = list(csv.DictReader(open(os.path.join(HERE, '..', 'data', 'raw', 'ofsted_rc.csv'), encoding='utf-8')))
    main(rows, rc, only=set(sys.argv[1:]) or None)

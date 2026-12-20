"""This week's report cards: a page per week of Ofsted report card publications, and a feed.

    python3 scripts/build_week.py        (build_data.py calls main() on every build, after the school pages)

Writes (all gitignored, rebuilt each time):
  site/explorer/week/index.html            the latest week with report cards, and the list of every week
  site/explorer/week/<YYYY-MM-DD>/index.html  one page per week, named by its Monday
  site/explorer/week/feed.xml              Atom: one entry per completed week

A week runs Monday to Sunday by the date a report card was published, which is the date readers see.
Report cards come from two sources, and each is counted once:
  ofsted_mi_latest.csv   Ofsted's monthly management information: each school's latest report card and its
                         publication date (f_pub)
  reports_daily.csv      report cards read from Ofsted's reports site each morning since that release; the date
                         is the day the report was listed. A report the MI already holds (same school, same
                         inspection date) is a republication and is not counted again.

What the pages show: counts only. National counts by grade for each evaluation area, this week beside every
report card to date (as shares), and the number by phase; then an alphabetical list of the week's schools
with links. Grades are never shown school by school here (they sit on each school's page, with its context),
and nothing ranks or singles out a school (CLAUDE.md rule 3). A count of 1 to 9 schools in a grade is shown as
"<10"; where that is the only such count in an area, the next smallest count is withheld too ("–"), so the
small one cannot be worked out by subtraction.
"""
import csv
import datetime as dt
import html
import json
import os
import re

import week_viz as V

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
RAW = os.path.join(ROOT, 'data', 'raw')
SITE = os.path.join(ROOT, 'site')
OUT = os.path.join(SITE, 'explorer', 'week')
ORIGIN = 'https://mrkdltn.com'
BASE = '/explorer/week/'
TEMPLATE = os.path.join(SITE, 'explorer', 'updates', 'index.html')

GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']
COLOUR = {'Exceptional': '#0176E0', 'Strong standard': '#33903C', 'Expected standard': '#5CD168',
          'Needs attention': '#FF8341', 'Urgent improvement': '#CE1E02'}   # Ofsted's colours, never altered
AREAS = [('g_ach', 'Achievement'), ('g_ct', 'Curriculum and teaching'), ('g_ab', 'Attendance and behaviour'),
         ('g_pd', 'Personal development and wellbeing'), ('g_inc', 'Inclusion'), ('g_lg', 'Leadership and governance'),
         ('g_ey', 'Early years'), ('g_p16', 'Post-16 provision'), ('g_sg', 'Safeguarding')]
PHASES = ['Primary', 'Secondary', 'Special', 'Alternative provision', 'Nursery']
PHASE_WORD = {'Primary': 'primary', 'Secondary': 'secondary', 'Special': 'special',
              'Alternative provision': 'alternative provision', 'Nursery': 'nursery'}
OFSTED_TYPE = {'Nursery': 20, 'Primary': 21, 'Alternative provision': 22, 'Secondary': 23, 'Special': 25}
FEED_TITLE = 'Ofsted Explorer: this week’s report cards'
EXPLORER_IMG = ('/writing/ofsted-report-cards/img/explorer-card.png', 1600, 900,
                'Ofsted Explorer: a scatter of 3,298 secondary schools, Attainment 8 against their 50 similar '
                "schools' average, coloured by Ofsted achievement grade.")
SMALL = 10


def e(s):
    return html.escape(str(s), quote=True)


def D(s):
    return dt.date.fromisoformat(s[:10])


def day(d, weekday=False, year=True):
    s = f'{d.day} {d.strftime("%B")}' + (f' {d.year}' if year else '')
    return (d.strftime('%A') + ' ' + s) if weekday else s


def span(a, b, weekday=False):
    """'23 to 29 November 2026', '30 November to 6 December 2026', '28 December 2026 to 3 January 2027'."""
    wa = (a.strftime('%A') + ' ') if weekday else ''
    wb = (b.strftime('%A') + ' ') if weekday else ''
    if a.year != b.year:
        return f'{wa}{day(a)} to {wb}{day(b)}'
    if a.month != b.month:
        return f'{wa}{a.day} {a.strftime("%B")} to {wb}{day(b)}'
    return f'{wa}{a.day} to {wb}{day(b)}'


def n_(v):
    return f'{v:,}'


def words_list(parts):
    return parts[0] if len(parts) == 1 else ', '.join(parts[:-1]) + ' and ' + parts[-1]


def today_london():
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo('Europe/London')).date()
    except Exception:
        return dt.datetime.now(dt.timezone.utc).date()


# ---------- data ----------

def load(raw=RAW, rc=None):
    """Every report card with a publication date, counted once. rc: the Explorer's merged rows (for local
    authority and whether the school has a page); read from the raw files if not given."""
    def rows(name):
        p = os.path.join(raw, name)
        return list(csv.DictReader(open(p, encoding='utf-8'))) if os.path.exists(p) else []
    mi = rows('ofsted_mi_latest.csv')
    daily = rows('reports_daily.csv')
    gias = {g['urn']: g for g in rows('gias_slim.csv')}
    if rc is None:
        rc = rows('ofsted_rc.csv') + daily
    by_rc = {}
    for r in rc:
        by_rc.setdefault(r['urn'], r)
    pages = set(by_rc)

    def la(urn):
        return (by_rc.get(urn, {}).get('la') or gias.get(urn, {}).get('la') or '').strip()

    def region(urn):
        return (by_rc.get(urn, {}).get('region') or gias.get(urn, {}).get('region') or '').strip()

    def graded(r):
        return any(r.get(c) for c, _ in AREAS)

    out, seen, mi_start = [], set(), {}
    for r in mi:
        if not r.get('f_pub') or not graded(r):
            continue
        key = (r['urn'], r.get('f_start', ''))
        seen.add(key)
        mi_start[r['urn']] = max(mi_start.get(r['urn'], ''), r.get('f_start', ''))
        out.append(dict(urn=r['urn'], name=r['name'].strip(), phase=r['phase'], la=la(r['urn']), region=region(r['urn']), insp=r.get('f_start', ''),
                        pub=r['f_pub'], src='mi', g={c: r.get(c, '') for c, _ in AREAS}, page=r['urn'] in pages))
    republished = 0
    for r in daily:
        if not r.get('published') or not graded(r):
            continue
        key = (r['urn'], r.get('insp_date', ''))
        # the MI already holds this inspection (or a later one): a republished report, counted once, when it first appeared
        if key in seen or (r.get('insp_date', '') <= mi_start.get(r['urn'], '')):
            republished += 1
            continue
        seen.add(key)
        out.append(dict(urn=r['urn'], name=r['name'].strip(), phase=r['phase'], la=la(r['urn']), region=region(r['urn']), insp=r.get('insp_date', ''),
                        pub=r['published'], src='daily', g={c: r.get(c, '') for c, _ in AREAS}, page=r['urn'] in pages))
    return out, republished


def monday(d):
    return d - dt.timedelta(days=d.weekday())


def counts(recs):
    """{area: {grade: n}} and {phase: n}."""
    a = {c: {} for c, _ in AREAS}
    for r in recs:
        for c, _ in AREAS:
            v = r['g'].get(c)
            if v and v != 'Not applicable':
                a[c][v] = a[c].get(v, 0) + 1
    p = {}
    for r in recs:
        p[r['phase']] = p.get(r['phase'], 0) + 1
    return a, p


def shown(cells):
    """Counts to show for one area this week: 1-9 become '<10'; if exactly one is, the next smallest is withheld."""
    out = {k: (('&lt;10' if 0 < v < SMALL else n_(v)), v) for k, v in cells.items()}
    small = [k for k, (_, v) in out.items() if 0 < v < SMALL]
    if len(small) == 1:
        rest = sorted((v, k) for k, (_, v) in out.items() if v >= SMALL)
        if rest:
            k = rest[0][1]
            out[k] = ('–', out[k][1])
    return {k: s for k, (s, _) in out.items()}


def share(n, total):
    if not total:
        return '–'
    if 0 < n < SMALL:
        return '&lt;10'
    p = 100 * n / total
    if n and p < 0.5:
        return '&lt;1%'
    if n < total and p >= 99.5:
        return '&gt;99%'
    return f'{p:.0f}%'


# ---------- page ----------

def chrome(title, desc, canon, lastmod, feed=True, image=None):
    """Head, header, options row and footer from the What's new page, so they stay in step with the site."""
    t = open(TEMPLATE, encoding='utf-8').read()
    head, rest = t.split('<main id="main">', 1)
    foot = rest.split('</main>', 1)[1]
    subs = [
        (r'<title>[^<]*</title>', f'<title>{e(title)} · mrkdltn.com</title>'),
        (r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(desc)}">'),
        (r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{ORIGIN}{canon}">'),
        (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{e(title)}">'),
        (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{e(desc)}">'),
        (r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{ORIGIN}{canon}">'),
        (r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{ORIGIN}{(image or EXPLORER_IMG)[0]}">'),
        (r'<meta property="og:image:width" content="[^"]*">', f'<meta property="og:image:width" content="{(image or EXPLORER_IMG)[1]}">'),
        (r'<meta property="og:image:height" content="[^"]*">', f'<meta property="og:image:height" content="{(image or EXPLORER_IMG)[2]}">'),
        (r'<meta property="og:image:alt" content="[^"]*">', f'<meta property="og:image:alt" content="{e((image or EXPLORER_IMG)[3])}">'),
        (r'<style>.*?</style>\n', ''),
    ]
    for pat, rep in subs:
        head, n = re.subn(pat, lambda m: rep, head, count=1, flags=re.S)
        if not n and not pat.startswith('<style'):
            raise SystemExit(f'week page: the template has no {pat}')
    extra = f'<meta name="dcterms.modified" content="{lastmod}">\n'
    if feed:
        extra += f'<link rel="alternate" type="application/atom+xml" title="{e(FEED_TITLE)}" href="{BASE}feed.xml">\n'
    extra += f'<link rel="stylesheet" href="{BASE}week.css">\n'
    head = head.replace('<link rel="stylesheet" href="/explorer/opts.css">', extra + '<link rel="stylesheet" href="/explorer/opts.css">', 1)
    head = head.replace(' aria-current="page">What&rsquo;s new', '>What&rsquo;s new')
    if 'week.css' not in head or 'aria-current="page"' in head.split('class="oe-opts')[1]:
        raise SystemExit('week page: could not set the head or the options row')
    foot = foot.replace('</body>', f'<script src="{BASE}week.js"></script>\n</body>', 1)
    return head + '<main id="main">\n', foot


def headline(wk, a, b, partial, total, phases):
    parts = [f'{n_(phases[p])} {PHASE_WORD.get(p, p.lower())}' for p in PHASES if phases.get(p)]
    parts += [f'{n_(v)} {k.lower()}' for k, v in phases.items() if k not in PHASES and v]
    noun = 'report card' if total == 1 else 'report cards'
    if partial:
        return (f'So far this week, from {span(a, b, weekday=True)}, Ofsted has published {n_(total)} {noun} '
                f'for state-funded schools: {words_list(parts)}.')
    return (f'Ofsted published {n_(total)} {noun} for state-funded schools in the week of {span(a, b)}: '
            f'{words_list(parts)}.')


def V_count(v):
    return '&lt;10' if 0 < v < SMALL else n_(v)


def area_card(code, label, wk_cells, td_cells):
    is_sg = code == 'g_sg'
    keys = ['Met', 'Not met'] if is_sg else GRADES
    wk = {k: wk_cells.get(k, 0) for k in keys}
    td = {k: td_cells.get(k, 0) for k in keys}
    show = shown(wk)
    wt, tt = sum(wk.values()), sum(td.values())
    rows = []
    for k in keys:
        sw = '' if is_sg else f'<i class="wk-sw" style="background:{COLOUR[k]}" aria-hidden="true"></i>'
        rows.append(f'<tr><th scope="row">{sw}{e(k)}</th><td>{show[k]}</td><td>{share(td[k], tt)}</td></tr>')
    graded = f'Graded this week: {n_(wt)}. To date: {n_(tt)}.' if code in ('g_ey', 'g_p16') else ''
    return (f'<div class="wk-area"><h3>{e(label)}</h3>'
            f'<table class="wk-t"><thead><tr><th scope="col"><span class="vh">Grade</span></th><th scope="col">This week</th>'
            f'<th scope="col">To date</th></tr></thead><tbody>{"".join(rows)}</tbody></table>'
            + (f'<p class="wk-n">{graded}</p>' if graded else '') + '</div>')


def page(wk, weeks, by_week, allrecs, today, meta, republished, current):
    a, b = wk, wk + dt.timedelta(days=6)
    recs = by_week[wk]
    to_date = [r for r in allrecs if D(r['pub']) <= b]
    wa, wp = counts(recs)
    ta, tp = counts(to_date)
    last = max(D(r['pub']) for r in recs)
    partial = today <= b
    total = len(recs)
    first = min(D(r['pub']) for r in allrecs)
    url = f'{BASE}{wk.isoformat()}/'
    canon = BASE if current else url
    title = "This week’s report cards" if current else f'Report cards published {span(a, b)}'
    head_line = headline(wk, a, last if partial else b, partial, total, wp)
    desc = head_line + ' Counts by grade and phase, and the list of schools, from Ofsted\'s published reports.'
    lastmod = (last if partial else min(today, b + dt.timedelta(days=1))).isoformat()
    card = (f'{url}card.png', 1200, 630, f'{n_(total)} Ofsted report cards published {"so far " if partial else ""}in the week of {span(a, b)}, '
            f'with a column for each of the last 20 weeks.')
    top, foot = chrome(title, desc, canon, lastmod, image=card)

    i = weeks.index(wk)
    prev_wk = weeks[i - 1] if i > 0 else None
    next_wk = weeks[i + 1] if i + 1 < len(weeks) else None
    mi_as_at = meta.get('as_at')
    daily_recs = [r for r in allrecs if r['src'] == 'daily']
    read_to = max((D(r['pub']) for r in daily_recs), default=None)

    h = [top]
    label = 'Ofsted Explorer &middot; ' + ("This week&rsquo;s report cards" if current else 'Report cards by week')
    h.append(f'<div class="band midnight article-band"><div class="wrap"><header class="article-head">'
             f'<p class="label">{label}</p>'
             f'<h1>{n_(total)} report {"card" if total == 1 else "cards"} published{" so far" if partial else ""}, week of {e(span(a, b))}</h1>'
             f'<p class="standfirst">{e(head_line)}</p></header>'
             f'<figure class="wk-hero">{V.weeks_svg(weeks, by_week, wk, monday)}{V.weeks_svg(weeks, by_week, wk, monday, 20, "wk-cols wk-cols-s")}'
             f'<figcaption>Report cards published each week<span class="wk-s-only">, last 20 weeks</span>. This week is in gold.</figcaption></figure></div></div>')
    h.append('<div class="wrap"><div class="prose prose-sheet wk">')
    status = (f'Published {span(a, last, weekday=True)}: the week is not over, and the page fills as report cards are read each morning.'
              if partial else f'The complete week, Monday to Sunday, by the date each report card was published.')
    h.append(f'<p class="wk-status">{e(status)}</p>')
    nav = []
    if prev_wk:
        nav.append(f'<a href="{BASE}{prev_wk.isoformat()}/">&larr; Week of {e(day(prev_wk))}</a>')
    nav.append(f'<a href="{BASE}#weeks">Every week</a>')
    if next_wk:
        nav.append(f'<a href="{BASE}{next_wk.isoformat()}/">Week of {e(day(next_wk))} &rarr;</a>')
    h.append('<p class="wk-nav">' + ' <span aria-hidden="true">&middot;</span> '.join(nav) + '</p>')

    # by phase
    h.append('<h2 id="phase">A square for each report card</h2>')
    h.append(f'<div class="wk-fig">{V.phase_svg(wp, PHASES)}</div>')
    rows = []
    for p in PHASES + sorted(k for k in tp if k not in PHASES):
        if not tp.get(p):
            continue
        rows.append(f'<tr><th scope="row">{e(p)}</th><td>{n_(wp.get(p, 0))}</td><td>{n_(tp[p])}</td>'
                    f'<td>{share(tp[p], len(to_date))}</td></tr>')
    rows.append(f'<tr class="wk-tot"><th scope="row">All phases</th><td>{n_(total)}</td><td>{n_(len(to_date))}</td><td>100%</td></tr>')
    h.append('<details class="wk-more"><summary>By phase, this week and to date</summary><div class="wk-scroll"><table class="wk-t wk-phase"><thead><tr><th scope="col">Phase</th><th scope="col">This week</th>'
             '<th scope="col">To date</th><th scope="col">Share to date</th></tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div></details>')

    # by grade
    h.append('<h2 id="grades">Grades across England, area by area</h2>')
    h.append(f'<p class="wk-lead">For each evaluation area, the number of this week&rsquo;s report cards at each grade, beside the share '
             f'of every report card published to {e(day(last if partial else b))} at that grade. These are national counts across every phase; '
             f'each school&rsquo;s own grades are on its page in the Explorer, read beside its context. '
             f'A count of 1 to 9 is shown as &ldquo;&lt;10&rdquo;, and where it is the only one in an area the next '
             f'smallest is withheld (&ldquo;&ndash;&rdquo;) so it cannot be worked out by subtraction.</p>')
    sg_w, sg_t = wa['g_sg'], ta['g_sg']
    sg_line = (f'<p class="wk-sg"><b>Safeguarding</b> {"was met in all " + n_(sum(sg_w.values())) + " report cards this week" if not sg_w.get("Not met") else "was met in " + V_count(sg_w.get("Met", 0)) + " and not met in " + V_count(sg_w.get("Not met", 0)) + " report cards this week"}. '
               f'To date: met in {share(sg_t.get("Met", 0), sum(sg_t.values()))}.</p>') if sum(sg_w.values()) else ''
    h.append(V.legend() + '<div class="wk-gas">' + ''.join(V.area_bars(lab, wa[c], ta[c]) for c, lab in AREAS if c != 'g_sg' and ta[c]) + '</div>' + sg_line)
    h.append('<details class="wk-more"><summary>The same figures as tables</summary><div class="wk-areas">'
             + ''.join(area_card(c, lab, wa[c], ta[c]) for c, lab in AREAS if ta[c]) + '</div></details>')

    # regions
    reg_w, reg_t = {}, {}
    for r in recs:
        reg_w[r['region']] = reg_w.get(r['region'], 0) + 1
    for r in to_date:
        reg_t[r['region']] = reg_t.get(r['region'], 0) + 1
    unknown = reg_w.get('', 0)
    h.append('<h2 id="regions">Where they were</h2>')
    h.append('<p class="wk-lead">This week&rsquo;s report cards by region, darker where there were more, with every report card to date '
             'beneath.' + (f' The region of {n_(unknown)} {"school" if unknown == 1 else "schools"} is not yet known.' if unknown else '') + '</p>')
    h.append(f'<div class="wk-fig">{V.region_svg(reg_w, reg_t, unknown)}</div>')

    # sign up
    if current:
        h.append('<section class="wk-sign" id="sign-up" aria-labelledby="wk-sign-h"><h2 id="wk-sign-h">Every Monday, by email</h2>'
                 '<p>The week&rsquo;s report cards in one short email: the number, the grades and where they were, with a link to the whole week. '
                 'No school is judged, and you can stop it with one click.</p>'
                 '<form id="wk-form" novalidate><label for="wk-email">Email address</label>'
                 '<span class="wk-in"><input type="email" id="wk-email" name="email" autocomplete="email" required>'
                 '<button type="submit" class="btn">Sign up</button></span>'
                 '<p class="wk-fine">Your address is used for this email and nothing else. '
                 f'<a href="{BASE}email/">See last week&rsquo;s email</a>.</p>'
                 '<p id="wk-form-status" role="status" aria-live="polite"></p></form></section>')

    # the schools
    h.append(f'<h2 id="schools">The week&rsquo;s schools</h2>')
    h.append(f'<p class="wk-lead">Every school with a report card published this week, in alphabetical order. '
             f'The grades are on each school&rsquo;s page, beside its results and context, and in Ofsted&rsquo;s report. '
             f'This list does not rank or compare schools.</p>')
    srows = []
    for r in sorted(recs, key=lambda r: (re.sub(r'^the\s+', '', r['name'].lower()), r['urn'])):
        name = e(r['name'])
        link = f'<a href="/explorer/school/{e(r["urn"])}/">{name}</a>' if r['page'] else name
        ofs = f'https://reports.ofsted.gov.uk/provider/{OFSTED_TYPE.get(r["phase"], 23)}/{e(r["urn"])}'
        srows.append(f'<tr><th scope="row">{link}</th><td>{e(r["phase"])}</td><td>{e(r["la"] or "–")}</td>'
                     f'<td><time datetime="{e(r["pub"])}">{e(day(D(r["pub"]), year=False))}</time></td>'
                     f'<td><a href="{ofs}" rel="noopener">Ofsted<span class="vh"> reports for {name}</span></a></td></tr>')
    h.append('<table class="wk-t wk-list"><thead><tr><th scope="col">School</th><th scope="col">Phase</th>'
             '<th scope="col">Local authority</th><th scope="col">Published</th><th scope="col">Report</th></tr></thead>'
             '<tbody>' + ''.join(srows) + '</tbody></table>')

    # copy for LinkedIn
    link = ORIGIN + url
    copy = [head_line,
            f'That makes {n_(len(to_date))} report cards published since the first, in {first.strftime("%B %Y")}.',
            'Each school\'s report card sits beside its results and context in the Ofsted Explorer, free and built from public data:',
            link]
    h.append('<h2 id="share">Copy for LinkedIn</h2>')
    h.append('<p class="wk-lead">Plain text with this week&rsquo;s figures and a link back. Figures only, no school named.</p>')
    h.append(f'<textarea class="wk-copy" id="wk-copy" readonly rows="7" aria-label="Text to copy">{e((chr(10) * 2).join(copy[:3]) + chr(10) + copy[3])}</textarea>')
    h.append(f'<figure class="wk-card"><img src="{url}card.png" width="1200" height="630" alt="{e(card[3])}" loading="lazy"></figure>')
    h.append(f'<p class="wk-act"><a class="btn quiet" href="{url}card.png" download="report-cards-{wk.isoformat()}.png">Download the picture</a> '
             '<button type="button" class="btn quiet" id="wk-copy-btn">Copy text</button> '
             '<span id="wk-copy-status" role="status" aria-live="polite"></span></p>')

    # every week
    if current:
        h.append('<h2 id="weeks">Every week</h2>')
        h.append(f'<p class="wk-lead">Each week since the first report cards were published, newest first. '
                 f'New weeks also arrive by <a href="{BASE}feed.xml">feed</a>.</p>')
        wrows = []
        for w in reversed(weeks):
            n = len(by_week[w])
            cur = ' aria-current="page"' if w == wk else ''
            wrows.append(f'<li><a href="{BASE}{w.isoformat()}/"{cur}>{e(span(w, w + dt.timedelta(days=6)))}</a> '
                         f'<span>{n_(n)}</span></li>')
        h.append('<ol class="wk-weeks" reversed>' + ''.join(wrows) + '</ol>')
    else:
        h.append(f'<p class="wk-nav"><a href="{BASE}">This week&rsquo;s report cards</a> <span aria-hidden="true">&middot;</span> '
                 f'<a href="{BASE}#weeks">Every week</a> <span aria-hidden="true">&middot;</span> <a href="{BASE}feed.xml">Feed</a></p>')

    # method and sources
    src = []
    if mi_as_at:
        src.append(f'Ofsted, {e(meta.get("title", "management information"))} (publication date of each school&rsquo;s latest report card).')
    if read_to:
        src.append(f'Ofsted, school inspection reports at reports.ofsted.gov.uk, read each morning from the day after that release; '
                   f'newest report read was published {e(day(read_to))}.')
    src.append('DfE, Get Information about Schools, for the local authority of schools new to the management information.')
    h.append('<h2 id="method">How this page is built</h2>')
    h.append(f'<p>A week runs from Monday to Sunday by the date each report card was published, which is the date readers first see it, '
             f'not the date of the inspection. Up to {e(day(D(mi_as_at)) if mi_as_at else "the latest release")}, dates come from Ofsted&rsquo;s '
             f'monthly management information. After that, they are the day the report was listed on Ofsted&rsquo;s reports site, read each '
             f'morning; those weeks may change slightly when the next monthly release arrives. A report listed again (for example after a '
             f'correction) is counted once, in the week it first appeared: {n_(republished)} such listings are left out. The management '
             f'information keeps only each school&rsquo;s latest report card, so a report card that a later one replaced is not counted.</p>')
    h.append(f'<p>&ldquo;To date&rdquo; means every report card published from the first, in {first.strftime("%B %Y")} (renewed-framework '
             f'inspections began on 10 November 2025), to the end of this week. Shares in a grade table are of the schools graded in that area: '
             f'early years and post-16 provision apply only to some schools, and safeguarding is met or not met. Shares are rounded, so they '
             f'may not sum to 100%. These are counts of published grades, not a judgement on any school.</p>')
    h.append('<p class="src"><b>Sources.</b> ' + ' '.join(src) + f' Built {e(day(today))}. Independent of Ofsted, which has not made, '
             f'checked or endorsed this page.</p>')
    h.append('<p class="cta"><a class="btn" href="/explorer/">Open the Ofsted Explorer</a></p>')
    h.append('</div></div>\n</main>')
    return ''.join(h) + foot, dict(week=wk.isoformat(), total=total, partial=partial, head=head_line, url=url, last=last.isoformat())


# ---------- the weekly email ----------

def email(wk, by_week, allrecs, today):
    """The email for one complete week, as a page that shows exactly what is sent: tables and inline styles, which
    every mail program reads, two pictures, and the same counts and small-number rules as the week page."""
    a, b = wk, wk + dt.timedelta(days=6)
    recs = by_week[wk]
    to_date = [r for r in allrecs if D(r['pub']) <= b]
    wa, wp = counts(recs)
    total = len(recs)
    url = f'{ORIGIN}{BASE}{wk.isoformat()}/'
    d = os.path.join(OUT, 'email')
    os.makedirs(d, exist_ok=True)
    main_areas = [(c, lab) for c, lab in AREAS if c not in ('g_sg', 'g_ey', 'g_p16') and wa[c]]
    V.grades_png(os.path.join(d, 'grades.png'), [(lab, wa[c]) for c, lab in main_areas])
    phases = [f'{n_(wp[p])} {PHASE_WORD.get(p, p.lower())}' for p in PHASES if wp.get(p)]
    reg = {}
    for r in recs:
        if r['region']:
            reg[r['region']] = reg.get(r['region'], 0) + 1
    top3 = sorted(reg.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
    sg = wa['g_sg']
    sg_line = ('Safeguarding was met in every one.' if not sg.get('Not met') else
               f'Safeguarding was not met in {V_count(sg["Not met"])}.')
    F = "font-family:Georgia,'Times New Roman',serif"
    S = "font-family:'Helvetica Neue',Arial,sans-serif"
    pre = f'{n_(total)} report cards in the week of {span(a, b)}. {words_list(phases)}.'
    rows_reg = ''.join(f'<tr><td style="{S};font-size:15px;color:#0B1A2E;padding:6px 0;border-bottom:1px solid #E3E0D8">{e(k)}</td>'
                       f'<td style="{S};font-size:15px;color:#0B1A2E;padding:6px 0;border-bottom:1px solid #E3E0D8;text-align:right">{n_(v)}</td></tr>'
                       for k, v in top3)
    body = f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Report cards, week of {e(span(a, b))} · mrkdltn.com</title></head>
<body style="margin:0;padding:0;background:#F1EEE7">
<div style="display:none;max-height:0;overflow:hidden">{e(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1EEE7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF">
<tr><td style="background:#0B1A2E;padding:22px 28px;border-bottom:3px solid #C9A24B">
<span style="{S};font-size:15px;font-weight:bold;color:#F5F1E8">The week in report cards</span>
<span style="{S};font-size:13px;color:#A8B5C8;float:right;padding-top:1px">Monday {e(day(b + dt.timedelta(days=1)))}</span></td></tr>
<tr><td><a href="{url}"><img src="{url}card.png" width="600" alt="{e(n_(total))} report cards published in the week of {e(span(a, b))}" style="display:block;width:100%;height:auto;border:0"></a></td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="{F};font-size:21px;line-height:1.45;color:#0B1A2E;margin:0 0 14px">Ofsted published {n_(total)} report cards for state-funded schools in the week of {e(span(a, b))}: {e(words_list(phases))}. {e(sg_line)}</p>
<p style="{F};font-size:17px;line-height:1.5;color:#33405A;margin:0 0 6px">That makes {n_(len(to_date))} published since the first, in {min(D(r['pub']) for r in allrecs).strftime('%B %Y')}.</p>
</td></tr>
<tr><td style="padding:18px 28px 0"><p style="{S};font-size:16px;font-weight:bold;color:#0B1A2E;margin:0 0 4px">The week&rsquo;s grades, area by area</p>
<p style="{S};font-size:14px;line-height:1.45;color:#55627A;margin:0 0 10px">Counts across England. Where a grade had fewer than 10 schools it is striped together with any count withheld beside it.</p>
<img src="{url.replace(f'{wk.isoformat()}/', 'email/')}grades.png" width="544" alt="This week&rsquo;s grades for each evaluation area" style="display:block;width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:22px 28px 0"><p style="{S};font-size:16px;font-weight:bold;color:#0B1A2E;margin:0 0 6px">Most report cards this week</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows_reg}</table></td></tr>
<tr><td style="padding:26px 28px 30px" align="left"><a href="{url}" style="{S};font-size:16px;font-weight:bold;color:#FFFFFF;background:#0B1A2E;text-decoration:none;padding:13px 22px;display:inline-block">See the whole week</a>
<p style="{S};font-size:14px;line-height:1.5;color:#55627A;margin:16px 0 0">Every school in the week, with links to its page in the Ofsted Explorer, where its grades sit beside its results and context.</p></td></tr>
<tr><td style="padding:18px 28px 26px;border-top:1px solid #E3E0D8">
<p style="{S};font-size:12.5px;line-height:1.55;color:#55627A;margin:0">Counts of published grades from Ofsted&rsquo;s reports, read each morning, and its management information. They are not a judgement on any school. Independent of Ofsted.<br>
You signed up for this at mrkdltn.com. <a href="{ORIGIN}{BASE}" style="color:#55627A">Stop these emails</a> with one click.</p></td></tr>
</table></td></tr></table></body></html>
"""
    with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)


# ---------- feed ----------

def feed(items, built):
    x = lambda s: html.escape(s, quote=False)
    updated = max((i['updated'] for i in items), default=built)
    out = ['<?xml version="1.0" encoding="utf-8"?>',
           '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en-GB">',
           f'<title>{x(FEED_TITLE)}</title>',
           '<subtitle>Ofsted report cards published each week, counted by phase and grade, from the Ofsted Explorer.</subtitle>',
           f'<link rel="alternate" type="text/html" href="{ORIGIN}{BASE}"/>',
           f'<link rel="self" type="application/atom+xml" href="{ORIGIN}{BASE}feed.xml"/>',
           f'<id>{ORIGIN}{BASE}feed.xml</id>',
           f'<updated>{updated}</updated>',
           f'<author><name>Mark Dalton</name><uri>{ORIGIN}/</uri></author>',
           f'<rights>© {updated[:4]} Mark Dalton</rights>']
    for i in items:
        url = ORIGIN + i['url']
        body = (f'<p>{x(i["head"])}</p><p>Counts by grade for each evaluation area, beside every report card to date, and the list of '
                f'the week\'s schools: <a href="{url}">{url}</a></p>')
        out += ['<entry>',
                f'<title>{x(i["title"])}</title>',
                f'<link rel="alternate" type="text/html" href="{url}"/>',
                f'<id>{url}</id>',
                f'<published>{i["updated"]}</published>',
                f'<updated>{i["updated"]}</updated>',
                f'<summary>{x(i["head"])}</summary>',
                f'<content type="html">{x(body)}</content>',
                '</entry>']
    out.append('</feed>')
    return '\n'.join(out) + '\n'


def main(rc=None, raw=RAW, today=None):
    recs, republished = load(raw, rc)
    if not recs:
        print('week pages: no report cards with publication dates; skipped')
        return
    today = today or today_london()
    meta_p = os.path.join(raw, 'ofsted_mi_meta.json')
    meta = json.load(open(meta_p, encoding='utf-8')) if os.path.exists(meta_p) else {}
    by_week = {}
    for r in recs:
        by_week.setdefault(monday(D(r['pub'])), []).append(r)
    weeks = sorted(by_week)
    os.makedirs(OUT, exist_ok=True)
    # remove pages of weeks that no longer exist (a re-dated report can empty a week)
    keep = {w.isoformat() for w in weeks}
    for d in os.listdir(OUT):
        if re.match(r'^\d{4}-\d{2}-\d{2}$', d) and d not in keep:
            import shutil
            shutil.rmtree(os.path.join(OUT, d))
    items = []
    for w in weeks:
        cur = w == weeks[-1]
        h, info = page(w, weeks, by_week, recs, today, meta, republished, False)
        d = os.path.join(OUT, w.isoformat()); os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(h)
        V.card_png(os.path.join(d, 'card.png'), info['total'], span(w, w + dt.timedelta(days=6)), weeks, by_week, w, info['partial'])
        if cur:
            h, cur_info = page(w, weeks, by_week, recs, today, meta, republished, True)
            with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
                f.write(h)
        if not info['partial']:
            end = w + dt.timedelta(days=6)
            items.append(dict(info, title=f'Report cards published {span(w, end)}',
                              updated=(end + dt.timedelta(days=1)).isoformat() + 'T00:00:00Z'))
    done = [w for w in weeks if today > w + dt.timedelta(days=6)]
    if done:
        email(done[-1], by_week, recs, today)
    items.reverse()
    with open(os.path.join(OUT, 'feed.xml'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(feed(items, today.isoformat() + 'T00:00:00Z'))
    print(f'week pages: {len(weeks)} weeks ({weeks[0]} to {weeks[-1]}), {len(recs)} report cards, '
          f'{republished} republished listings left out; this week {cur_info["total"]}'
          f'{" so far" if cur_info["partial"] else ""}; feed {len(items)} weeks')


if __name__ == '__main__':
    main()

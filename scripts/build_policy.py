"""What changes when (/policy/): every dated change to schools in England that has a primary source.

    python scripts/build_policy.py      writes site/policy/index.html, dates.ics, card.png and the wall chart,
                                        what-changes-when.pdf (all committed; the wall chart needs node and playwright)

Run by hand after editing scripts/policy_data.py, then scripts/check_policy.py, which looks for each entry's words in
its source again. The page itself works out what is next and what has passed from the reader's own clock
(site/assets/policy.js), so it does not need a build to stay right; it does need re-checking by a person.
The year-group part is worked out here from each change's school year, never typed.
"""
import datetime as dt
import html
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from policy_data import CHECKED, PAST, SRC, THEMES, UNDATED, UPCOMING  # noqa: E402

SITE = os.path.normpath(os.path.join(HERE, '..', 'site'))
OUT = os.path.join(SITE, 'policy')
LIVE = True      # Mark's Go, 28 December 2026; False puts noindex back
e = lambda s: html.escape(s, quote=True)
THEME = dict(THEMES)
STATUS = {'settled': ('Settled', 'In law, or decided, with its date fixed.'),
          'planned': ('Planned', 'The government or regulator has said it will happen. The date could move.'),
          'proposed': ('Proposed', 'Out for consultation. It may change or not happen.')}
PHASE = {'P': 'Primary', 'S': 'Secondary', 'F': 'After 16'}
D = dt.date.fromisoformat


def long(d):
    return f'{d.day} {d:%B %Y}'


def sy(d):
    """The school year a date falls in, by its first calendar year."""
    return d.year if d.month >= 9 else d.year - 1


def syl(y):
    return f'{y}/{(y + 1) % 100:02d}'


def mark(st):
    return f'<i class="pm pm-{st}" aria-hidden="true"></i>'


def status(st):
    return f'<span class="p-st">{mark(st)}{STATUS[st][0]}</span>'


def src(k):
    return f'<a href="{e(SRC[k][1])}" target="_blank" rel="noopener">{e(SRC[k][0])}</a>'


def last(x):
    return x.get('end') or x.get('until') or x['at']


def grid():
    years = list(range(2026, 2032))
    head = '<div class="pg-r pg-h" aria-hidden="true"><span></span>' + ''.join(f'<span>{syl(y)}</span>' for y in years) + '</div>'
    rows = ''
    for k, name in THEMES:
        cells = ''
        for y in years:
            xs = [x for x in UPCOMING if x['th'] == k and sy(D(x['at'])) == y]
            cells += '<div class="pg-c">' + ''.join(
                f'<a href="#{x["id"]}" data-id="{x["id"]}" title="{e(x["when"])}: {e(x["t"])}" aria-label="{e(x["when"])}: {e(x["t"])}. {STATUS[x["st"]][0]}">'
                f'{mark(x["st"])}<span>{e(x["short"])}</span></a>' for x in xs) + '</div>'
        rows += f'<div class="pg-r"><h3>{e(name)}</h3>{cells}</div>'
    return f'<div class="pg">{head}{rows}</div>'


def grid_title():
    """The heading over the grid, counted, never typed."""
    n = sum(sy(D(x['at'])) == 2027 for x in UPCOMING)
    words = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve'.split()
    new = sy(D(next(x['at'] for x in UPCOMING if x['id'] == 'new-curriculum')))
    return f'Up to {(words[n] if n < 13 else str(n)).lower()} changes land in {syl(2027)}, and the new curriculum follows in {syl(new)}'


def phases(x):
    if x['ph'] == 'F' and x['th'] == 'p16':
        return ''        # the subject already says After 16
    names = [PHASE[p] for p in x['ph']]
    return '<span>' + ('All phases' if len(names) == 3 else ' and '.join([names[0]] + [n.lower() for n in names[1:]])) + '</span>'


def entry(x):
    a = D(x['at'])
    dates = f'data-at="{x["at"]}" data-last="{last(x)}"' + (' data-day' if x.get('day') else '')
    out = [f'<article class="pe" id="{x["id"]}" {dates} data-th="{x["th"]}" data-ph="{x["ph"]}" data-st="{x["st"]}">',
           f'<p class="pe-w"><time datetime="{x["at"] if x.get("day") else a.strftime("%Y-%m")}">{e(x["when"])}</time></p>',
           f'<div class="pe-b"><p class="pe-m">{status(x["st"])}<span>{e(THEME[x["th"]])}</span>{phases(x)}</p>',
           f'<h3>{e(x["t"])}</h3><div class="pe-d" id="{x["id"]}-d"><p>{e(x["what"])}</p><p class="pe-n"><b>For schools</b> {e(x["means"])}</p>']
    if x.get('moved'):
        out.append(f'<p class="pe-v"><b>What moved</b> {e(x["moved"])}</p>')
    links = [f'<a href="{u}">{e(t)}</a>' for u, t in ([x['tool']] if x.get('tool') else [])]
    links += [f'<a href="{u}">Article: {e(t)}</a>' for u, t in x.get('art', [])]
    if links:
        out.append('<p class="pe-l">' + ' '.join(links) + '</p>')
    out.append(f'<p class="pe-s">Source: {src(x["src"])}{"; " + src(x["src2"]) if x.get("src2") else ""}</p></div></div></article>')
    return ''.join(out)


def listing():
    out, cur = [], None
    for x in UPCOMING:
        y = sy(D(x['at']))
        if y != cur:
            out.append(('</section>' if cur is not None else '') + f'<section class="py" data-y="{y}"><h2>{syl(y)}</h2>')
            cur = y
        out.append(entry(x))
    return ''.join(out) + '</section>'


# ---- year groups: which change each of today's year groups meets, by the year it would be in
LAST = 2032      # further off than this is guesswork: the last dated change is 2031, and more A levels follow in 2032


def ladder(g):
    """g: the year group in 2026/27 (0 is Reception). Returns [(school year, year group, status, text, id)]."""
    at = lambda k: 2026 + k - g        # the school year in which this group is in year k
    r = []
    add = lambda y, k, i, t, st=None: r.append((y, k, st or next(x['st'] for x in UPCOMING if x['id'] == i), t, i))
    if at(6) >= 2027:
        add(at(6), 6, 'gps-optional', 'The separate grammar, punctuation and spelling test would be optional.')
    if at(6) >= 2028:
        add(at(6), 6, 'new-tests', 'National curriculum tests are based on the new curriculum.')
    k28 = g + 2
    if k28 <= 9:
        add(2028, k28, 'new-curriculum', 'The new national curriculum begins.')
    elif k28 <= 11:
        add(2028, k28, 'new-curriculum', 'Pupils taking current GCSEs would be exempt from the new curriculum until their exams.', 'proposed')
    if at(8) == 2028:
        add(2028, 8, 'reading-pilot', 'Some may take the pilot of the Year 8 reading check.')
    if at(8) >= 2029:
        add(at(8), 8, 'reading-check', 'The Year 8 reading check is a requirement.')
    if at(10) >= 2028:
        add(at(10), 10, 'new-progress-8', 'Their GCSE years would count in the new Progress 8 model.')
    elif at(11) >= 2026:
        add(at(11), 11, 'progress-8-returns', 'Their GCSEs count in the current Progress 8 model' + (', the first scores since 2023/24.' if g == 11 else '.'))
    if at(10) == 2029:
        add(2029, 10, 'new-gcses', 'They start the first reformed GCSEs, including English language, English literature, mathematics and the sciences.')
    elif at(10) >= 2030:
        add(at(10), 10, 'more-gcses', 'They start reformed GCSEs across most subjects.')
    if at(12) == 2031:
        add(2031, 12, 'a-levels', 'The first reformed A levels are open to them.')
    elif at(12) >= 2032:
        add(at(12), 12, 'a-levels', 'Reformed A levels are open to them in more subjects.')
    if 2027 <= at(12) < 2031:
        add(at(12), 12, 'v-levels', 'V Levels are open to them beside A levels and T Levels' + (', in three subjects at first.' if at(12) == 2027 else '.'))
    return sorted((z for z in r if z[0] <= LAST), key=lambda z: (z[0], z[4] != 'new-curriculum'))


def groups():
    name = lambda k: 'Reception' if k == 0 else f'Year {k}'
    opts = ''.join(f'<option value="{g}"{" selected" if g == 7 else ""}>{name(g)}</option>' for g in range(12))
    out = f'<label class="pl-f"><span>Year group in 2026/27</span><select id="p-group">{opts}</select></label><div id="p-ladders" aria-live="polite">'
    for g in range(12):
        rows, prev = '', None
        for y, k, st, t, i in ladder(g):
            lab = f'<b>{name(k)}</b><span>{syl(y)}</span>' if y != prev else ''
            rows += f'<li><p class="pl-y">{lab}</p><p class="pl-t">{mark(st)}<span>{e(t)} <a href="#{i}">{STATUS[st][0]}</a></span></p></li>'
            prev = y
        out += f'<ol class="pl" data-g="{g}"{"" if g == 7 else " hidden"}>{rows}</ol>'
    return out + '</div>'


def ics():
    esc = lambda s: s.replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,')

    def fold(line):
        b, out = line.encode(), []
        while len(b) > 73:
            n = 73
            while (b[n] & 0xC0) == 0x80:
                n -= 1
            out.append(b[:n]); b = b' ' + b[n:]
        return b'\r\n'.join(out + [b]).decode()
    L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mrkdltn.com//What changes when//EN', 'X-WR-CALNAME:Schools: what changes when']
    for x in UPCOMING:
        if not x.get('day'):
            continue
        end = D(x.get('end', x['at'])) + dt.timedelta(1)
        L += ['BEGIN:VEVENT', f'UID:{x["id"]}@mrkdltn.com', f'DTSTAMP:{CHECKED.replace("-", "")}T000000Z', f'DTSTART;VALUE=DATE:{x["at"].replace("-", "")}',
              f'DTEND;VALUE=DATE:{end:%Y%m%d}', 'SUMMARY:' + esc(x['t']), 'DESCRIPTION:' + esc(f'{x["means"]} Source: {SRC[x["src"]][1]}'),
              f'URL:https://mrkdltn.com/policy/#{x["id"]}', 'TRANSP:TRANSPARENT', 'END:VEVENT']
    return '\r\n'.join(fold(l) for l in L + ['END:VCALENDAR']) + '\r\n'


def card():
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1200, 630), '#0B1A2E')
    d = ImageDraw.Draw(im)
    f = lambda n, s, w=None: _font(ImageFont, n, s, w)
    d.text((70, 62), 'What changes when', font=f('libre-caslon-display', 92), fill='#F5F1E8')
    d.text((72, 184), f'{len(UPCOMING)} dated changes to schools in England, each with its source', font=f('hanken-grotesk', 31, 450), fill='#DCE2EB')
    x0, x1, y0 = 72, 1128, 268
    years = list(range(2026, 2032)); w = (x1 - x0) / 6
    d.line((x0, y0 + 44, x1, y0 + 44), fill='#C9A24B', width=2)
    for i, y in enumerate(years):
        d.text((x0 + i * w, y0), syl(y), font=f('hanken-grotesk', 27, 600), fill='#F5F1E8')
        for j, x in enumerate([x for x in UPCOMING if sy(D(x['at'])) == y]):
            cx, cy = x0 + 13 + i * w + (j % 5) * 32, y0 + 78 + (j // 5) * 34
            b = (cx - 11, cy - 11, cx + 11, cy + 11)
            d.ellipse(b, outline='#F5F1E8', width=3, fill='#F5F1E8' if x['st'] == 'settled' else None)
            if x['st'] == 'planned':
                d.pieslice(b, 90, 270, fill='#F5F1E8')
    x = 72
    for st in STATUS:
        b = (x, 497, x + 22, 519)
        d.ellipse(b, outline='#F5F1E8', width=3, fill='#F5F1E8' if st == 'settled' else None)
        if st == 'planned':
            d.pieslice(b, 90, 270, fill='#F5F1E8')
        d.text((x + 34, 491), STATUS[st][0], font=f('hanken-grotesk', 27, 500), fill='#DCE2EB'); x += 185
    d.text((72, 562), 'mrkdltn.com', font=f('hanken-grotesk', 28, 600), fill='#C9A24B')
    im.save(os.path.join(OUT, 'card.png'), optimize=True)


def wall():
    """The A3 wall chart (scripts/policy_wall.py draws it, policy_wall.cjs prints it)."""
    with tempfile.TemporaryDirectory() as t:
        sheet = os.path.join(t, 'wall.html')
        subprocess.run([sys.executable, os.path.join(HERE, 'policy_wall.py'), sheet], check=True)
        subprocess.run(['node', os.path.join(HERE, 'policy_wall.cjs'), sheet, os.path.join(OUT, 'what-changes-when.pdf')], check=True)


def _font(F, name, size, weight):
    x = F.truetype(os.path.join(HERE, 'fonts', name + '.ttf'), size)
    if weight:
        try:
            x.set_variation_by_axes([weight])
        except Exception:
            pass
    return x


def chrome():
    """The site header and footer, copied from the About page so they never drift."""
    t = open(os.path.join(SITE, 'about', 'index.html'), encoding='utf-8').read()
    head = re.search(r'<header class="site-head.*?</header><script src="/assets/sitefind\.js[^"]*" defer></script>', t, re.S).group(0)
    foot = re.search(r'<footer class="site-foot">.*?</footer>', t, re.S).group(0)
    return head.replace(' aria-current="page"', ''), foot


def page():
    hd, ft = chrome()
    n = len(UPCOMING)
    end = max(D(x['at']) for x in UPCOMING)
    desc = f'{n} dated changes to schools in England, from the national curriculum and Progress 8 to SEND and inspection. Each says whether it is settled, planned or proposed, with its source.'
    key = ''.join(f'<li>{mark(k)}<span><b>{a}.</b> {b}</span></li>' for k, (a, b) in STATUS.items())
    first = ''.join(f'<li><a href="#{x["id"]}"><b>{e(x["when"])}</b><span>{e(x["t"])}</span></a></li>' for x in UPCOMING[:3])
    opt = lambda xs: ''.join(f'<option value="{k}">{e(v)}</option>' for k, v in xs)
    und = ''.join(f'<li><p class="pe-m"><span>{e(THEME[x["th"]])}</span></p><h3>{e(x["t"])}</h3><p>{e(x["what"])}</p><p class="pe-s">Source: {src(x["src"])}</p></li>' for x in UNDATED)
    past = ''.join(f'<li><b>{e(x["when"])}</b><span>{e(x["t"])}. <a href="{e(SRC[x["src"]][1])}" target="_blank" rel="noopener">Source</a></span></li>' for x in reversed(PAST))
    robots = '' if LIVE else '<meta name="robots" content="noindex">\n'
    return f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>What changes when in England’s schools · mrkdltn.com</title>
<meta name="description" content="{e(desc)}">
{robots}<link rel="canonical" href="https://mrkdltn.com/policy/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="mrkdltn.com">
<meta property="og:title" content="What changes when in England’s schools">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="https://mrkdltn.com/policy/">
<meta property="og:image" content="https://mrkdltn.com/policy/card.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="What changes when: changes to schools in England from 2026/27 to 2031/32, each a dot, filled if settled, half filled if planned, open if proposed.">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/atom+xml" title="Mark Dalton: writing" href="/feed.xml">
<meta name="theme-color" content="#0B1A2E">
<link rel="preload" href="/assets/fonts/libre-caslon-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/pageact.css">
<link rel="stylesheet" href="/assets/policy.css">
<link rel="stylesheet" href="/assets/look/pages.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body class="stone pol">
<a class="skip" href="#main">Skip to the content</a>
{hd}
<main id="main">
<div class="band midnight p-hero"><div class="wrap">
<h1>What changes when</h1>
<p class="p-dek">{n} dated changes to schools in England between now and {end:%B %Y}. Each one says how firm it is and links to its source.</p>
<div data-md-actions="dark"></div>
<p class="p-ics"><a href="/policy/dates.ics" download="what-changes-when.ics">Add the fixed dates to your calendar</a> <a href="/policy/what-changes-when.pdf">Wall chart to print (PDF, A3)</a></p>
<h2 class="p-nx" id="p-nx">Next</h2>
<ol class="p-next" id="p-next">{first}</ol>
</div></div>
<div class="wrap p-body">
<section class="p-sheet" aria-labelledby="h-grid"><h2 id="h-grid">{grid_title()}</h2>
<p class="p-lead">Choose any mark to read about it.</p>
<ul class="p-key">{key}</ul>
{grid()}</section>
<section class="p-sheet" id="year-groups" aria-labelledby="h-gr"><h2 id="h-gr">What each year group will meet</h2>
<p class="p-lead">Worked out from the dates below, for a pupil who moves up a year each September. It stops at 2032/33.</p>
{groups()}</section>
<section class="p-sheet" id="dates" aria-labelledby="h-d"><h2 id="h-d">Every date</h2>
<div class="p-fil" hidden><label><span>Phase</span><select id="f-ph"><option value="">All phases</option>{opt(PHASE.items())}</select></label>
<label><span>Topic</span><select id="f-th"><option value="">All topics</option>{opt(THEMES)}</select></label>
<label><span>How firm</span><select id="f-st"><option value="">All</option>{opt((k, v[0]) for k, v in STATUS.items())}</select></label></div>
<p class="p-count" id="p-count" role="status"></p>
{listing()}</section>
<section class="p-sheet" id="no-date" aria-labelledby="h-n"><h2 id="h-n">Announced, with no date yet</h2><ul class="p-und">{und}</ul></section>
<section class="p-sheet" id="already" aria-labelledby="h-p"><h2 id="h-p">What has already changed</h2><ul class="p-past">{past}</ul></section>
<section class="p-sheet" id="method" aria-labelledby="h-m"><h2 id="h-m">How this page is kept</h2>
<p>Every date comes from the Department for Education, Ofsted, Ofqual, the Standards and Testing Agency or the text of the law, never from a news report. The sources were last checked on <time datetime="{CHECKED}">{long(D(CHECKED))}</time>. Dates marked planned or proposed may move, so follow the source before you act on one.</p>
<p>It covers mainstream state schools and what follows for their pupils at 16. It leaves out most changes that fall mainly on early years settings, colleges, independent schools or children’s social care. The year-group part assumes a pupil is never held back or moved up.</p>
<p>If a date is wrong or missing, <a href="/about/#contact">please say</a>.</p></section>
</div>
</main>
{ft}
<script src="/assets/pageact.js" defer></script>
<script src="/assets/policy.js" defer></script>
</body>
</html>
'''


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    ids = [x['id'] for x in UPCOMING]
    assert len(set(ids)) == len(ids)
    UPCOMING.sort(key=lambda x: (x['at'], last(x)))
    assert all(x['at'] <= last(x) and x['src'] in SRC and x['th'] in THEME for x in UPCOMING)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(page())
    with open(os.path.join(OUT, 'dates.ics'), 'w', encoding='utf-8', newline='') as fh:
        fh.write(ics())
    card()
    wall()
    print(f'policy: {len(UPCOMING)} dated, {len(UNDATED)} undated, {len(PAST)} past, {sum(1 for x in UPCOMING if x.get("day"))} in the calendar file')

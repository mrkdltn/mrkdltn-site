"""Build site/index.html: the home page. A search over the field of schools, this week, the tools, the writing,
then four stops of a school day leading into the national picture.

Run from the repository root: python3 scripts/home/build_home.py
Not part of the Cloudflare build; the output is committed. Figures between <!--hm:KEY--> marks are
rewritten on every build by scripts/home/home_data.py. Run that (through build_data.py) after this.

Each stop is a plate (an illustration, with a short video move on wide and
tablet screens) carrying a card of text, a brass thread traced over the
image, and small badges that branch off the thread. Paths are in the plate's
own coordinates: 1600 x 900 for wide plates, 900 x 1200 for tall ones.
"""
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'site'

OFSTED_SRC = 'Ofsted, state-funded school inspections and outcomes: management information as at 31 October 2026, released 11 November 2026.'
LINKEDIN = 'https://www.linkedin.com/in/mrkdltn'

# Achievement grades of the 756 secondary schools with a report card, per 100 (Ofsted MI, 31 October 2026)
ACH = '3,18,46,30,3'

ICONS = {
    'sun': '<path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4"/><circle cx="12" cy="12" r="3.6"/>',
    'clock': '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    'chart': '<path d="M4 20h16M7 17v-5M11 17V8M15 17v-7M19 17V5"/>',
    'pen': '<path d="M4 20l1.2-4.4L15.5 5.3a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.4 18.8z"/><path d="M13.5 7.3l3.2 3.2"/>',
    'meal': '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3v11"/>',
    'search': '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    'cap': '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c1.6 1.5 3.4 2.2 5.5 2.2s3.9-.7 5.5-2.2v-4M21.5 9.5v5"/>',
    'home': '<path d="M4 11l8-6.5 8 6.5M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
    'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
}
LI_SVG = '<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>'


HMV = dict(re.findall(r'<!--hm:([a-z0-9-]+)-->(.*?)<!--/hm:', (SITE / 'index.html').read_text(encoding='utf-8')))   # the figures already in the committed page, so a rebuild keeps them until the next data build


def HM(key):
    return '<!--hm:%s-->%s<!--/hm:%s-->' % (key, HMV.get(key, '…'), key)


def e(s):
    """Escape text, leaving the build's figure marks alone."""
    return re.sub(r'&lt;!--(/?hm:[a-z0-9-]+)--&gt;', r'<!--\1-->', html.escape(s))


def icon(name):
    return '<svg viewBox="0 0 24 24" aria-hidden="true">%s</svg>' % ICONS[name]


# ---- settings ------------------------------------------------------------
# The school changes with the day (the head script picks one setting per calendar day; ?setting=<name>
# forces one). A plate listed here swaps on that setting's days; the rest stay. Keys: w, t (stills),
# alt, and optional vw, vt (clips, which day.js picks). Paths sit in HTML attributes so the build
# fingerprints them, and the two inline scripts never change (their hashes are in site/_headers).
# To add a setting: add its name to the list in ROTATION_HEAD and its plates here, then rehash.
SWAPS = {
    '00-facade': {'academy': dict(w='/assets/plates/academy-entrance.webp', t='/assets/plates/academy-entrance-v.webp',
                                  vt='/assets/video/academy-entrance-v.mp4',
                                  alt='Illustration: the glass and timber entrance of a modern secondary school in morning sun, a young tree on the forecourt.')},
    '01-corridor': {'academy': dict(w='/assets/plates/academy-corridor.webp', t='/assets/plates/academy-corridor-v.webp',
                                    vt='/assets/video/academy-corridor-v.mp4',
                                    alt='Illustration: a bright modern school corridor in morning sun, three pupils far down it seen from behind.')},
    '05-canteen': {'academy': dict(w='/assets/plates/academy-dining.webp', t='/assets/plates/academy-dining-v.webp',
                                   alt='Illustration: an empty modern dining hall at midday, sunlight falling across long tables.')},
}
ROTATION_HEAD = r'''<script>
/* The school changes with the day: one setting per calendar day, the same on every visit that day.
   ?setting=<name> shows a given setting, for checking. Each swappable <picture> carries
   data-<setting>-w, -t, -alt and optional -vw, -vt (clips); paths live in the HTML so the build can
   fingerprint them and this script's CSP hash never changes. Only the chosen pictures are fetched. */
(function () {
  var names = ['classic', 'academy'], d = new Date();
  var day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  var q = /[?&]setting=([a-z]+)/.exec(location.search);
  var name = q && names.indexOf(q[1]) >= 0 ? q[1] : names[day % names.length];
  document.documentElement.setAttribute('data-setting', name);
  function at(el, k) { return el.getAttribute('data-' + name + '-' + k); }
  // Called by an inline script straight after each <picture>, before the browser fetches it.
  window.mdSet = function () {
    var pic = document.currentScript && document.currentScript.previousElementSibling;
    if (!pic || !at(pic, 'w')) return;
    pic.querySelector('source').srcset = at(pic, 't');
    var img = pic.querySelector('img');
    img.src = at(pic, 'w'); img.alt = at(pic, 'alt');
  };   // day.js picks the matching clip from the same attributes
})();
</script>'''


DAY = ['01-corridor', '02-classroom', '03-book', '07-street']   # the stops on the page, in order; the others are kept for use
WIDE = ('01-corridor', '03-book')   # left out on phones, where This week already gives the same two subjects (front.css)

# ---- the day -------------------------------------------------------------
# path: thread in plate coordinates. It must start above the top edge and end
# below the bottom edge with vertical segments, so the joins between plates
# are straight whatever the crop.
# badges: (icon, label, (x, y) badge centre, (x, y) where the branch leaves the thread)
STOPS = [
    dict(key='00-facade', time='07:30', ground='#C9D7E6', tone='day',
         alt='Illustration: the long front of a two-storey school at sunrise, seen across a field, a path leading to the door.',
         w=dict(path='M972,372 H800 V1300', badges=[('sun', '07:30', (1150, 372), (972, 372))]),
         t=dict(path='M270,690 V842 H450 V1500', badges=[('sun', '07:30', (700, 690), (270, 690))])),
    dict(key='01-corridor', time='08:35', ground='#DDE5EC', tone='day', side='left',
         alt='Illustration: a long school corridor in morning sun, a few pupils far down it seen from behind.',
         w=dict(path='M1255,-300 V640 L930,515 V1300', badges=[('clock', '08:35', (1430, 300), (1255, 300))]),
         t=dict(path='M745,-300 V560 L560,672 V1500', badges=[('clock', '08:35', (250, 300), (745, 300))]),
         label='The corridor', h2='It starts before the first lesson.',
         body='Who is here, who is late, who has not been seen since Tuesday. The first evidence of the day is a register.',
         fig=HM('abs-now'), figsub='of sessions were missed by pupils in secondary schools in England from 7 September to ' + HM('abs-to') + ', ' + HM('abs-change') + '.',
         src='DfE, Pupil attendance in schools, published ' + HM('abs-pub') + '.',
         link=('/attendance/', 'Absence for any school or area in the Attendance Explorer', 'ex')),
    dict(key='02-classroom', time='09:50', ground='#E6EBEE', tone='day', side='left',
         alt='Illustration: a sunlit classroom with a display screen showing a grid of one hundred squares.',
         w=dict(path='M1100,-300 V262 H630 V485 H1000 V520 H1440 V1300',
                badges=[('chart', '1 in 3', (1300, 262), (1100, 262))],
                grid=(716, 276, 17, 3)),
         t=dict(path='M620,-300 V465 H270 V665 H620 V1500',
                badges=[('chart', '1 in 3', (200, 300), (620, 300))],
                grid=(362, 482, 14, 3)),
         label='The classroom', fig='249',
         body='of the 756 secondary schools with a report card were graded below Expected for achievement. That is one in three.',
         src=OFSTED_SRC,
         link=('/writing/ofsted-report-cards/', 'I checked every Ofsted report card', 'rc')),
    dict(key='03-book', time='11:15', ground='#EEEAE0', tone='day', side='right',
         alt='Illustration: an open exercise book with blank ruled pages on a desk in late-morning light.',
         w=dict(path='M800,-300 V1300', badges=[('pen', '2028', (1010, 140), (800, 140))]),
         t=dict(path='M450,-300 V1500', badges=[('pen', '2028', (700, 220), (450, 220))]),
         label='The book', h2='The work itself.',
         body='An exercise book is the most honest record a school keeps. It shows what was asked, and what came back.',
         note='A revised national curriculum is due for first teaching in September 2028. The draft is out for consultation until 7 February 2027.',
         link=('/curriculum/', 'Read the draft beside today’s curriculum', 'ex')),
    dict(key='05-canteen', time='12:30', ground='#F4EEDF', tone='day', side='left',
         alt='Illustration: an empty dining hall at midday, sunshine pouring through tall windows onto a long table.',
         w=dict(path='M720,-300 V500 L1500,596 V1300', badges=[('meal', '29.8%', (980, 300), (720, 300))]),
         t=dict(path='M770,-300 V330 L520,690 V1500', badges=[('meal', '29.8%', (300, 250), (770, 250))]),
         label='The canteen', h2='Who the school serves.',
         body='Context is not an excuse, and it is not noise. It is part of the evidence.',
         fig='29.8%', figsub='of pupils finishing key stage 4 in 2025/26 were disadvantaged, up from 28.2% a year earlier.',
         src='DfE, Key stage 4 performance 2025/26 (provisional), 15 October 2026.',
         link=('/writing/progress-8/', 'What Progress 8 does not control for', 'p8')),
    dict(key='04-office', time='14:00', ground='#EFE6D3', tone='day', side='right',
         alt='Illustration: a desk seen from above in afternoon light, a sheet of paper carrying two grids of squares.',
         w=dict(path='M640,-300 V250 H960 V665 H800 V1300',
                badges=[('search', 'Explorer', (430, 250), (640, 250))],
                sheet=[(680, 292, '4,26,62,7,1'), (812, 292, '2,16,36,42,4')]),
         t=dict(path='M625,-300 V360 H275 V840 H450 V1500',
                badges=[('search', 'Explorer', (330, 250), (625, 250))],
                sheet=[(372, 392, '4,26,62,7,1', 13), (372, 612, '2,16,36,42,4', 13)]),
         label='The office', fig2=('8', '46'),
         body='In the least deprived fifth of neighbourhoods, 10 of 120 secondary schools were graded below Expected for achievement. In the most deprived fifth, 87 of 188.',
         src=OFSTED_SRC,
         link=('/explorer/', 'Check any school against its 50 similar schools', 'ex')),
    dict(key='06-playground', time='15:20', ground='#E8D6B4', tone='day', side='left',
         alt='Illustration: a playground in afternoon sun, a few pupils seen from behind walking towards open gates.',
         w=dict(path='M1500,-300 V500 H800 V1300', badges=[('cap', '89%', (1300, 330), (1500, 330))]),
         t=dict(path='M820,-300 V650 H460 V1500', badges=[('cap', '89%', (300, 300), (820, 300))]),
         label='The playground', h2='Half past three.',
         body='What a school learns in a day leaves through the gate with the pupils it describes.',
         fig='89%', figsub='of the secondary teacher training target was met in 2025/26, up from 61% the year before.',
         src='DfE, Initial Teacher Training Census 2025/26.'),
    dict(key='07-street', time='17:30', ground='#283656', tone='night', side='right',
         alt='Illustration: open school gates onto a street of terraced houses at dusk, windows lit, hills beyond.',
         w=dict(path='M930,-300 V505 H800 V1300', badges=[('home', 'Fifths', (1120, 300), (930, 300))]),
         t=dict(path='M730,-300 V700 H560 V1500', badges=[('home', 'Fifths', (300, 400), (730, 400))]),
         label='The community', h2='Where pupils live.',
         body='Ofsted sorts schools into fifths by the deprivation of the neighbourhoods their pupils come from. Follow the line through those fifths.',
         link=('/explorer/', 'Look up any secondary school in the Ofsted Explorer', 'ex')),
]

THUMBS = {'p8': '/assets/writing/progress-8.webp', 'car': '/assets/writing/curriculum-review.webp',
          'rc': '/assets/writing/report-cards.webp', 'ex': None}


# How far each stop's thread has turned from midnight towards brass (0 = #0B1A2E, 1 = #C9A24B).
WARM = {'00-facade': 0, '01-corridor': 0, '02-classroom': 0, '03-book': 0, '05-canteen': 0.08,
        '04-office': 0.25, '06-playground': 0.62, '07-street': 1}


def thread_colour(key):
    t = WARM[key]
    a, b = (0x0B, 0x1A, 0x2E), (0xC9, 0xA2, 0x4B)
    return '#%02X%02X%02X' % tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def badges(spec):
    out = []
    for ic, lab, at, frm in spec.get('badges', []):
        out.append('<span class="bd" data-at="%d,%d" data-from="%d,%d">%s<b>%s</b></span>' % (at[0], at[1], frm[0], frm[1], icon(ic), e(lab)))
    return ''.join(out)


def art(spec, vb, cls):
    w, h = vb
    inner = '<path class="th" d="%s"/>' % spec['path']
    for ic, lab, at, frm in spec.get('badges', []):
        if frm[1] == at[1]:
            inner += '<path class="br" d="M%d,%d H%d"/>' % (frm[0], frm[1], at[0])
        else:
            inner += '<path class="br" d="M%d,%d V%d H%d"/>' % (frm[0], frm[1], at[1], at[0])
    if 'grid' in spec:
        x, y, s, g = spec['grid']
        inner += '<g class="grid" data-counts="%s" data-x="%d" data-y="%d" data-size="%d" data-gap="%d"></g>' % (ACH, x, y, s, g)
    for item in spec.get('sheet', []):
        x, y, counts = item[:3]
        s = item[3] if len(item) > 3 else 10
        g = 3 if s > 10 else 2
        span = 10 * s + 9 * g
        inner += '<rect class="ink" x="%d" y="%d" width="%d" height="%d"/>' % (x, y, min(150, span), 7 if s > 10 else 8)
        inner += '<g class="grid" data-counts="%s" data-x="%d" data-y="%d" data-size="%d" data-gap="%d"></g>' % (counts, x, y + 24, s, g)
    inner += '<circle class="tip" r="4.5"/>'
    return '<svg class="art %s" viewBox="0 0 %d %d" preserveAspectRatio="xMidYMid slice" aria-hidden="true">%s</svg>' % (cls, w, h, inner)


def picture(st, i):
    k = st['key']
    swaps = SWAPS.get(k, {})
    classic = ('<picture><source media="(orientation:portrait)" srcset="/assets/plates/%s-v.webp" width="1080" height="1440">'
               '<img src="/assets/plates/%s.webp" width="1600" height="900" alt="%s"%s></picture>') % (
        k, k, e(st['alt']), ' fetchpriority="high"' if i == 0 else ' loading="lazy"')
    if not swaps:
        return classic
    attrs = ''
    for name, sw in swaps.items():
        for f in ('w', 't', 'vw', 'vt', 'alt'):
            if f in sw:
                attrs += ' data-%s-%s="%s"' % (name, f, e(sw[f]))
    if i == 0:
        # The hero is chosen before anything is fetched: no src until mdSet() fills it; the classic copy for no script.
        attrs = ' data-classic-w="/assets/plates/%s.webp" data-classic-t="/assets/plates/%s-v.webp" data-classic-alt="%s"' % (k, k, e(st['alt'])) + attrs
        return ('<picture%s><source media="(orientation:portrait)" width="1080" height="1440"><img width="1600" height="900" alt="" fetchpriority="high"></picture>'
                '<script>mdSet()</script><noscript>%s</noscript>') % (attrs, classic.replace(' fetchpriority="high"', ''))
    return classic.replace('<picture>', '<picture%s>' % attrs, 1) + '<script>mdSet()</script>'


def plate(st, i):
    k = st['key']
    return ('<div class="plate"><div class="frame"><div class="layer">'
            '%s'
            '<video class="mv" muted playsinline preload="none" disablepictureinpicture aria-hidden="true" tabindex="-1" data-w="/assets/video/%s.mp4" data-t="/assets/video/%s-v.mp4"></video>'
            '%s%s<div class="bds w" aria-hidden="true">%s</div><div class="bds t" aria-hidden="true">%s</div></div></div>') % (
        picture(st, i), k, k,
        art(st['w'], (1600, 900), 'w'), art(st['t'], (900, 1200), 't'), badges(st['w']), badges(st['t']))


def card(st):
    out = ['<p class="pw"><span>%s</span> %s</p>' % (st['time'], e(st['label']))]
    if 'h2' in st:
        out.append('<h2>%s</h2>' % e(st['h2']))
    if 'fig' in st and 'h2' not in st:
        out.append('<p class="fig"><span data-count="%s">%s</span></p>' % (st['fig'], st['fig']))
    if 'fig2' in st:
        a, b = st['fig2']
        out.append('<p class="fig two"><span><span data-count="%s">%s</span>%%</span><span><span data-count="%s">%s</span>%%</span></p>' % (a, a, b, b))
    out.append('<p>%s</p>' % e(st['body']))
    if 'fig' in st and 'h2' in st:
        out.append('<p class="stat"><b>%s</b> %s</p>' % (e(st['fig']), e(st['figsub'])))
    if 'note' in st:
        out.append('<p class="stat">%s</p>' % e(st['note']))
    if 'src' in st:
        out.append('<p class="src">%s</p>' % e(st['src']))
    if 'link' in st:
        href, text, th = st['link']
        img = THUMBS.get(th)
        pic = ('<img src="%s" alt="" width="160" height="90" loading="lazy">' % img) if img else '<span class="ex">%s</span>' % icon('search')
        out.append('<a class="go" href="%s">%s<span>%s</span>%s</a>' % (href, pic, e(text), icon('arrow')))
    return '<div class="pc %s %s">%s</div>' % (st.get('side', 'left'), st['tone'], ''.join(out))


TRY = [('/attendance/group/?k=a&id=E08000035', 'Leeds'), ('/attendance/group/?k=y&id=cornwall', 'Cornwall'),
       ('/curriculum/?s=history&ks=KS3', 'History at key stage 3'), ('/explorer/', 'A school at random'),
       ('/guess/', 'Today’s Educated Guess')]          # the daily game had no way in from the first screen (docs/ux-tasks-2026-12.md, T8)
KEY = [('#0176E0', 'Exceptional'), ('#33903C', 'Strong standard'), ('#5CD168', 'Expected standard'),
       ('#FF8341', 'Needs attention'), ('#CE1E02', 'Urgent improvement'), ('#5E78A8', 'No report card yet')]


def mine():
    """'Your school': empty until a visitor chooses one (site/assets/mine.js). The script follows its section directly, not
    deferred, so that a returning visitor's panel is there at the first paint and nothing moves."""
    return '<section class="mine" id="mine" aria-labelledby="mine-h" hidden></section>\n<script src="/assets/mine.js"></script>'


def hero():
    return """<section class="front midnight" id="front">
  <div class="field" id="field"><canvas aria-hidden="true"></canvas><span class="field-name" id="field-name" hidden></span></div>
  <div class="wrap front-in">
    <p class="role">Secondary principal in the West Midlands</p>
    <h1><span>Leading schools.</span> <span>Challenging assumptions.</span> <span>Building what comes next.</span></h1>
    <div class="find" role="search">
      <label for="find">Find any school, area or subject</label>
      <div class="find-box">%s<input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="School, town or subject" aria-controls="find-list" aria-describedby="find-status"></div>
      <div class="find-list" id="find-list" hidden></div>
      <p class="vh" id="find-status" role="status"></p>
      <p class="try"><span>Try</span> %s</p>
      <p class="mine-ask"><button type="button" id="mine-ask-b">Choose your school or area</button> <span>This page will then open with its latest figures.</span></p>
      <p class="mine-stop"><button type="button" id="mine-stop-b">Back to the full search</button></p>
    </div>
  </div>
  <div class="wrap field-note"><p>%s secondary schools. Higher means a higher Attainment 8 score; further right, a higher average among the 50 schools most like it.</p>
    <p class="field-key"><span>Ofsted achievement grade</span>%s</p>
    <p class="field-src">DfE, Key stage 4 performance 2025/26 (provisional); Ofsted report cards to %s.</p></div>
</section>""" % (icon('search'), ' '.join('<a href="%s">%s</a>' % (h.replace('&', '&amp;'), t) for h, t in TRY), HM('dots-n'),
                 ''.join('<span><i style="background:%s"></i>%s</span>' % k for k in KEY), HM('cards-to'))


def finding():
    """One of several hundred findings (scripts/home/findings.py), a different one each visit: site/assets/finding.js."""
    return """<section class="finding" id="finding" aria-label="A finding from the data"><div class="wrap">
  <p class="fd-k"><b>A new finding every visit</b><span id="fd-n">One of %s, worked out from the Explorers’ data</span></p>
  <div class="fd" id="fd" aria-live="polite">%s</div>
</div></section>""" % (HM('find-n'), HM('find'))


def draw():
    """Educated Guess: guess a national pattern, then see the real line (scripts/home/draw.py, site/assets/draw.js)."""
    return """<section class="door" aria-labelledby="door-h"><div class="wrap">
  <div><h2 id="door-h">Show Your Working</h2>
    <p>Pick any school in England. Guess its figures, see the real ones, then see the sums behind them.</p>
    <p class="door-a"><a href="/working/">Pick a school</a><span>Autumn 2026. About two minutes.</span></p></div>
  <img src="/assets/home/working/dots.svg" width="1040" height="360" alt="" loading="lazy">
</div></section>
<section class="draw" id="draw" aria-labelledby="dr-h"><div class="wrap">
  <p class="fd-k"><b>Three a day</b><span id="dr-n">Three questions</span></p>
  <h2 class="dr-t" id="dr-h">Educated Guess: what do you think happened?</h2>
  <div class="dr" id="dr"></div>
  <noscript><style>.draw{display:none}</style></noscript>
</div></section>"""


def week():
    return """<section class="week" id="week"><div class="wrap">
  <h2 class="vh">This week</h2>
  <a class="wk" href="/explorer/week/"><span class="k">This week’s report cards</span><b>%s</b><span class="t">%s</span><span class="s">Ofsted, read each morning. See the week by phase and grade</span></a>
  <a class="wk" href="/curriculum/"><span class="k">Draft national curriculum</span><b id="cur-days" data-closes="2027-02-07">7 Feb</b><span class="t" id="cur-text">is the last day to respond. The draft runs to %s words of statutory statements, against %s today.</span><span class="s">DfE, 30 November 2026. Read the draft beside today’s</span></a>
  <a class="wk" href="/attendance/areas/"><span class="k">Absence this school year</span><b>%s</b><span class="t">of secondary sessions missed in England to %s, %s.</span><span class="s">DfE, %s. Find your area</span></a>
</div></section>""" % (HM('week-n'), HM('week-when'), HM('cur-draft'), HM('cur-now'), HM('abs-now'), HM('abs-to'), HM('abs-change'), HM('abs-pub'))


def stop(st, i):
    return ('<section class="stop%s" data-ground="%s" style="--th:%s">%s%s</div><svg class="seam" aria-hidden="true"><path class="th"/><circle class="tip" r="4.5"/></svg></section>') % (
        ' wide' if st['key'] in WIDE else '', st['ground'], thread_colour(st['key']), plate(st, i), card(st))


NATIONAL = '''<section class="national" data-ground="#0B1A2E">
  <div class="wrap"><div class="sheet">
    <svg class="lead" aria-hidden="true"><path class="th"/><circle class="tip" r="4.5"/></svg>
    <p class="label">The national picture</p>
    <h2>The ceiling is open; the floor is tilted.</h2>
    <p class="chart-title">Secondary schools graded below Expected for achievement, by the deprivation of the neighbourhoods their pupils live in.</p>
    <div class="bars"><div class="axis"></div>{cols}</div>
    <p class="legend"><span><i style="background:#FF8341"></i>Needs attention</span><span><i style="background:#CE1E02"></i>Urgent improvement</span></p>
    <p class="src">{src} 756 secondary schools with a report-card grade for achievement.</p>
    <p class="acts"><a class="btn" href="/writing/ofsted-report-cards/">Read the analysis</a><a class="btn quiet" href="/explorer/">Open the Explorer</a></p>
  </div></div>
</section>'''
COLS = [('Least deprived fifth', '10 of 120', 7.5, 0.8, 8), ('Second fifth', '33 of 139', 22.3, 1.4, 24),
        ('Middle fifth', '58 of 166', 30.1, 4.8, 35), ('Fourth fifth', '61 of 143', 38.5, 4.2, 43),
        ('Most deprived fifth', '87 of 188', 42.6, 3.7, 46)]


def national():
    cols = ''.join('<div class="col"><div class="bar" style="--na:%s;--ui:%s"><b>%d%%</b><i class="ui"></i><i class="na"></i></div><p><strong>%s</strong><br>%s</p></div>' % (na, ui, p, a, b) for a, b, na, ui, p in COLS)
    return NATIONAL.format(cols=cols, src=OFSTED_SRC)


def writing_cards(entries):
    out = []
    for href, kind, when, title, desc, note, img in entries:
        out.append('<a class="wcard" href="%s"><img src="%s" alt="" width="800" height="450" loading="lazy"><span class="b"><span class="when">%s · %s</span><span class="t">%s</span><span class="d">%s</span></span></a>' % (href, img, kind, when, title, desc))
    return '\n'.join(out)


ENTRIES = [
    ('/writing/crowded-homes/', 'Analysis', '27 November 2026', "Poorer pupils do best where homes are most crowded. Housing isn’t why.", 'Disadvantaged pupils do best where homes are most crowded. The reason has little to do with housing.', '', '/assets/writing/crowded-homes.webp'),
    ('/writing/belonging/', 'Analysis', '18 November 2026', "Behaviour has improved fast. Belonging hasn't kept pace.", 'Pupils rate behaviour far more highly than a year ago. The share who feel they belong has not risen with it.', '', '/assets/writing/belonging.webp'),
    ('/writing/ofsted-report-cards/', 'Analysis', 'November 2026', "I checked every Ofsted report card. Results alone don't explain the gap.", 'A year of report cards read against deprivation and against statistically similar schools.', '', '/assets/writing/report-cards.webp'),
]

# Each figure here has its source on the tool's own page and in its method section.
TOOLS = [
    ('/explorer/', 'Ofsted Explorer', 'How do a school’s results look beside schools like it?',
     'Any school with an Ofsted report card, and every secondary, set against England and the 50 schools most like it.',
     HM('cards-n') + ' report cards to ' + HM('cards-to')),
    ('/attendance/', 'Attendance Explorer', 'Who is missing school, and where?',
     'Absence for every state-funded school, local authority, county, constituency and ward in England.',
     'This school year to ' + HM('abs-to')),
    ('/curriculum/', 'Curriculum Explorer', 'What would the draft curriculum change?',
     'The 2028 draft beside what schools teach today, statement by statement, in every subject.',
     'Consultation closes 7 February 2027'),
    ('/explorer/verbatim/', 'Verbatim', 'What do inspectors actually write?',
     'Search any phrase in Ofsted’s report cards and see how often it is used by grade, phase and month.',
     # the figures between the vb markers are rewritten from the data by scripts/language/build_page.py on every build
     '<!--vb:reports-->4,281<!--/vb:reports--> report cards to <!--vb:cutoff-->28 November 2026<!--/vb:cutoff-->'),
]


def tool_rows():
    return '\n'.join('<a class="tool-row" href="%s"><span class="q">%s</span><span class="d"><b>%s</b>%s</span><span class="n">%s</span>%s</a>' % (
        href, e(q), e(name), e(desc), note, icon('arrow')) for href, name, q, desc, note in TOOLS)


def page():
    head = '''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mark Dalton · Leading schools. Challenging assumptions. Building what comes next.</title>
<meta name="description" content="Mark Dalton, secondary principal, FRSA, FCCT. Writing and open tools on school accountability, disadvantage and the teaching workforce in England, including the Ofsted Explorer, the Attendance Explorer, the Curriculum Explorer and Verbatim.">
<link rel="canonical" href="https://mrkdltn.com/">
<meta property="og:title" content="Mark Dalton">
<meta property="og:description" content="Leading schools. Challenging assumptions. Building what comes next. Writing and open tools on school accountability in England.">
<meta name="theme-color" content="#0B1A2E">
<link rel="preload" href="/assets/fonts/libre-caslon-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/mine.js" as="script">
%s
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/home.css">
<link rel="stylesheet" href="/assets/front.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body class="home">
<a class="skip" href="#main">Skip to the content</a>
<header class="site-head band midnight"><div class="wrap">
  <a class="brand" href="/">Mark Dalton</a>
  <nav class="nav" aria-label="Main"><a href="/writing/">Writing</a><a href="/explorer/">Ofsted<span class="nav-long"> Explorer</span></a><a href="/attendance/">Attendance<span class="nav-long"> Explorer</span></a><a href="/curriculum/">Curriculum<span class="nav-long"> Explorer</span></a><a href="#about">About</a><a href="/contact/">Contact</a><a class="nav-li" href="%s" aria-label="Mark Dalton on LinkedIn">%s</a></nav><a class="site-find" href="/find/" aria-label="Search the site" title="Search the site (press /)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/></svg></a>
</div></header><script src="/assets/sitefind.js" defer></script>
<main id="main">
''' % (ROTATION_HEAD, LINKEDIN, LI_SVG)
    stops = [next(s for s in STOPS if s['key'] == k) for k in DAY]
    body = mine() + '\n' + hero() + '\n' + finding() + '\n' + week() + '\n' + draw() + '\n' + '''<div class="paper">
<section class="wrap block" id="tools">
  <h2 class="sec-h">Ask a question of the data.</h2>
  <div class="tool-rows">
%s
  </div>
</section>
<section class="wrap block" id="writing">
  <h2 class="sec-h">Challenging assumptions.</h2>
  <div class="wcards lead-one">
%s
  </div>
  <p class="all"><a href="/writing/">All writing</a></p>
</section>
<section class="wrap block day-head"><h2 class="sec-h">The evidence in a school day.</h2></section>
</div>
''' % (tool_rows(), writing_cards(ENTRIES)) + '<div class="day" id="day">\n' + '\n'.join(stop(s, i + 1) for i, s in enumerate(stops)) + '\n' + national() + '\n</div>\n'
    about = '''<div class="paper" id="after">
<section class="wrap block about" id="about">
  <img src="/assets/img/mark-dalton.webp" srcset="/assets/img/mark-dalton-480.webp 480w, /assets/img/mark-dalton.webp 880w" sizes="(max-width:760px) 70vw, 340px" width="880" height="1100" alt="Mark Dalton" loading="lazy">
  <div class="prose">
    <p class="label">About</p>
    <h2>Leading schools.</h2>
    <p>I run a secondary school in the West Midlands, and I write about what national education policy looks like from inside one.</p>
    <p>I have led my current school, which serves one of England's most deprived communities, since 2023, through a period of substantial improvement that is the work I am proudest of. Across my career I have led schools in both regional and national trusts, mostly in communities where disadvantage shapes the daily work, and that has taught me how much of a school's improvement depends on the system around it: how it is held to account, how it is supported, and how well it grows its own teachers.</p>
    <p>Those are the problems I care most about. Accountability should be fair: measures ought to reward what matters, and context should sharpen judgement rather than lower expectations. Disadvantage should not decide a child's outcomes, and a real sense of belonging is part of how it stops doing so. And schools need more good teachers than the system currently trains and keeps.</p>
    <p>I'm always glad to hear from school and trust leaders, researchers, policymakers and journalists working on the same questions.</p>
    <p class="label">Secondary principal, West Midlands · Fellow of the Royal Society of Arts · Fellow of the Chartered College of Teaching · Teach First, 2003</p>
    <p class="acts"><a class="btn quiet lin" href="%s">%s<span>Follow on LinkedIn</span></a></p>
  </div>
</section>
<footer class="site-foot"><div class="wrap">
  <span>© 2026 mrkdltn.com. Views are my own.</span>
  <span><a href="/writing/">Writing</a> · <a href="/explorer/">Ofsted Explorer</a> · <a href="/attendance/">Attendance Explorer</a> · <a href="/curriculum/">Curriculum Explorer</a> · <a href="/explorer/verbatim/">Verbatim</a> · <a href="/colophon/">Colophon</a> · <a href="%s">LinkedIn</a></span>
</div></footer>
</div>
</main>
<script src="/assets/front.js" defer></script>
<script src="/assets/finding.js" defer></script>
<script src="/assets/draw.js" defer></script>
<script src="/assets/teams.js" defer></script>
<script src="/assets/day.js" defer></script>
</body>
</html>
''' % (LINKEDIN, LI_SVG, LINKEDIN)
    return head + body + about


if __name__ == '__main__':
    out = page()
    (SITE / 'index.html').write_text(out, encoding='utf-8', newline='\n')
    print('index.html', len(out))
    # the share-card and Open Graph tags come from one source: scripts/site_meta.py
    import sys
    sys.path.insert(0, str(ROOT / 'scripts'))
    import site_meta
    site_meta.write_heads()

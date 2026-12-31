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


TRY = [('/one/?p=random', 'A school at random'), ('/one/?p=E08000035', 'Leeds'), ('/curriculum/?s=history&ks=KS3', 'History at key stage 3'),
       ('/guess/', 'Today’s Educated Guess'), ('/year/2026/', '2026 in twelve charts'),
       ('/policy/', 'What changes when')]          # the daily game had no way in from the first screen (docs/ux-tasks-2026-12.md, T8)
KEY = [('#0176E0', 'Exceptional'), ('#33903C', 'Strong standard'), ('#5CD168', 'Expected standard'),
       ('#FF8341', 'Needs attention'), ('#CE1E02', 'Urgent improvement')]


def mine():
    """'Your school': empty until a visitor chooses one (site/assets/mine.js). The script follows its section directly, not
    deferred, so that a returning visitor's panel is there at the first paint and nothing moves."""
    return '<section class="mine" id="mine" aria-labelledby="mine-h" hidden></section>\n<script src="/assets/mine.js"></script>'


def hero():
    """The opening: one search, then every inspected secondary school beside its 50 similar schools, as a hill that turns into
    a map with height (site/assets/look/opening.js; its data and sentence are written by scripts/home/opening.py on every build)."""
    return """<section class="front midnight" id="front">
  <div class="wrap front-in">
    <p class="role"><a href="/about/">Secondary principal in the West Midlands</a></p>
    <h1>Schools, led and read by the evidence.</h1>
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
  <div class="op" id="op">
    <div class="wrap op-h">
      <div class="op-fd" aria-live="polite"><p data-v="hill">%s</p><p data-v="map" hidden>Above the map, results higher than the 50 similar schools. Below it, lower. <span>Drag to turn it.</span></p></div>
      <div class="lk night op-sw noprint"><div class="st" role="group" aria-label="Show the schools"><button type="button" data-v="hill" aria-pressed="true">As a hill</button><button type="button" data-v="map" aria-pressed="false">On the map</button></div></div>
    </div>
    <canvas role="img" aria-label="Every secondary school with a report card, as a dot"></canvas><div class="tip" hidden></div>
  </div>
  <div class="wrap op-f">
    <p class="field-key"><span>Ofsted achievement grade</span>%s</p>
    <p class="field-src">%s secondary schools with a report card and results. DfE, Attainment 8, 2025/26 (provisional); Ofsted report cards, inspections to %s. Similar schools: the 50 most like each school in the pupils it takes. Press a school to open it.</p>
  </div>
</section>""" % (icon('search'), ' '.join('<a%s href="%s">%s</a>' % (' class="rnd"' if t == 'A school at random' else '' if t == 'Leeds' else ' class="big"', h.replace('&', '&amp;'), t) for h, t in TRY),
                 HM('open-fd'), ''.join('<span><i style="background:%s"></i>%s</span>' % k for k in KEY), HM('open-n'), HM('open-to'))


def doors():
    """The three Explorers, the Ofsted Explorer first and largest, each with one figure stamped at build."""
    return """<section class="wrap doors" id="tools" aria-label="The Explorers">
  <a class="d1" href="/one/"><h2>Any place, through any lens</h2><p>From England to a single school: Ofsted’s areas, staffing, places and money.</p><span class="pic"><span class="stk" aria-hidden="true">%s</span><small>Achievement grades at %s secondary schools</small></span></a>
  <a href="/one/?p=E92000001&amp;l=attendance"><h2>Attendance</h2><p>Absence for any school or area, day by day.</p><span class="pic"><b>%s</b><small>of secondary sessions missed this school year, to %s</small></span></a>
  <a href="/curriculum/"><h2>Curriculum</h2><p>The draft curriculum beside today’s, every subject.</p><span class="pic"><b>%s</b><small>of the draft’s key stage 3 English carries over or reworks today’s</small></span></a>
</section>""" % (HM('ach-bar'), HM('ach-n'), HM('abs-now'), HM('abs-to'), HM('cur-eng'))


def finding():
    """One of several hundred findings (scripts/home/findings.py), a different one each visit: site/assets/finding.js."""
    return """<section class="finding" id="finding" aria-label="A finding from the data"><div class="wrap">
  <p class="fd-k"><b>A new finding every visit</b><span id="fd-n">One of %s, worked out from the Explorers’ data</span><a href="/ask/">Ask your own question</a></p>
  <div class="fd" id="fd" aria-live="polite">%s</div>
</div></section>""" % (HM('find-n'), HM('find'))


TILE = {
    'c': '<svg viewBox="0 0 356 28" preserveAspectRatio="xMinYMax meet" fill="#0B1A2E" aria-hidden="true"><rect x="2" y="2" width="24" height="24"/><rect x="32" y="2" width="24" height="24"/><rect x="62" y="2" width="24" height="24"/><rect x="92" y="2" width="24" height="24"/><rect x="122" y="2" width="24" height="24" fill="#C9A24B"/><rect x="152" y="2" width="24" height="24"/><rect x="182" y="2" width="24" height="24"/><rect x="212" y="2" width="24" height="24"/><rect x="242" y="2" width="24" height="24"/><rect x="272" y="2" width="24" height="24"/><rect x="302" y="2" width="24" height="24"/><rect x="332" y="2" width="24" height="24"/></svg>',
    'g': '<svg viewBox="0 0 240 72" preserveAspectRatio="xMinYMax meet" fill="none" stroke="#0B1A2E" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M4 60 48 50 92 54 132 26"/><path d="M132 26 236 8" stroke="#C9A24B" stroke-dasharray="1 13"/></svg>',
    'p': '<svg viewBox="0 0 240 72" preserveAspectRatio="xMinYMax meet" stroke="#0B1A2E" stroke-width="5" aria-hidden="true">%s</svg>' % ''.join('<path d="M%d 72V%d"%s/>' % (6 + i * 20, y, ' stroke="#C9A24B"' if i in (3, 8) else '') for i, y in enumerate([50, 30, 56, 14, 40, 58, 26, 52, 8, 44, 56, 34])),
    'y': '<svg viewBox="0 0 240 72" preserveAspectRatio="xMinYMax meet" fill="#0B1A2E" aria-hidden="true">%s</svg>' % ''.join('<rect x="%d" y="%d" width="13" height="%d"%s/>' % (4 + i * 20, 72 - h, h, ' fill="#C9A24B"' if i == 7 else '') for i, h in enumerate([20, 34, 28, 46, 40, 54, 48, 66, 58, 44, 36, 26])),
}


def dots():
    """Every school is a dot: three pages that show all of them at once. The pictures are drawn by dot_pictures.py."""
    return '''<section class="wrap dots3" id="dots" aria-labelledby="dots-h">
  <h2 id="dots-h">Every school is a dot</h2>
%s
</section>''' % '\n'.join('  <a href="/%s/"><img src="/assets/look/dots-%s.webp" width="840" height="440" alt="" loading="lazy"><span class="b"><b>%s</b><span>%s</span></span></a>' % (k, k, t, d) for k, t, d in [
        ('plot', 'Plot anything', 'Set any two measures against each other, for every school'),
        ('likeness', 'England by likeness', 'Schools placed by the pupils they take, not by where they are'),
        ('imagine', 'Imagine a school', 'Set its pupils and see the 50 real schools most like it')])


def tiles():
    """One quiet row: the games, the dates ahead and the year in charts."""
    return """<section class="wrap tiles4" id="more" aria-label="More to try">
  <a class="wide" href="/parents/"><h2>My child&rsquo;s school</h2><p>For parents: one school, one year group, five plain answers</p>%(c)s</a>
  <a class="v" href="/working/"><h2>Show Your Working</h2><p>Guess a school’s figures, then see the sums</p><img src="/assets/home/working/dots.svg" width="1040" height="360" alt="" loading="lazy"></a>
  <a href="/guess/"><h2>Educated Guess</h2><p>Three questions a day</p>%(g)s</a>
  <a href="/policy/"><h2>What changes when</h2><p>Every policy date ahead, and a wall chart</p>%(p)s</a>
  <a href="/year/2026/"><h2>2026 in twelve charts</h2><p>The year in English education</p>%(y)s</a>
</section>""" % TILE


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


def writing(entries):
    """The latest article with its picture, and the rest as a list. front.js reads .wcard and .t for the search."""
    (h, k, w, t, d, _, img), rest = entries[0], entries[1:]
    return ('<a class="wcard" href="%s"><img src="%s" alt="" width="800" height="450" loading="lazy"><span class="b"><span class="when">%s · %s</span><span class="t">%s</span><span class="d">%s</span></span></a>\n<div class="wlist">' % (h, img, k, w, t, d)
            + ''.join('<a class="wcard" href="%s"><span class="when">%s</span><span class="t">%s</span></a>' % (x[0], x[2], x[3]) for x in rest)
            + '<p class="all"><a href="/writing/">All writing</a> <a href="/school-day/">The evidence in a school day</a></p></div>')


def writing_cards(entries):
    out = []
    for href, kind, when, title, desc, note, img in entries:
        out.append('<a class="wcard" href="%s"><img src="%s" alt="" width="800" height="450" loading="lazy"><span class="b"><span class="when">%s · %s</span><span class="t">%s</span><span class="d">%s</span></span></a>' % (href, img, kind, when, title, desc))
    return '\n'.join(out)


ENTRIES = [
    ('/writing/crowded-homes/', 'Analysis', '27 November 2026', "Poorer pupils do best where homes are most crowded. Housing isn’t why.", 'Disadvantaged pupils do best where homes are most crowded. The reason has little to do with housing.', '', '/assets/writing/crowded-homes.webp'),
    ('/writing/belonging/', 'Analysis', '18 November 2026', "Behaviour has improved fast. Belonging hasn't kept pace.", 'Pupils rate behaviour far more highly than a year ago. The share who feel they belong has not risen with it.', '', '/assets/writing/belonging.webp'),
    ('/writing/ofsted-report-cards/', 'Analysis', '16 November 2026', "I checked every Ofsted report card. Results alone don't explain the gap.", 'A year of report cards read against deprivation and against statistically similar schools.', '', '/assets/writing/report-cards.webp'),
    ('/writing/progress-8/', 'Analysis', '20 September 2026', 'Progress 8: a lens refracted by context', '', '', ''),
    ('/writing/curriculum-review/', 'Leadership', '5 November 2025', 'Curriculum &amp; Assessment Review: questions every school leader should be asking now', '', '', ''),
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
<title>Mark Dalton · Schools, led and read by the evidence.</title>
<meta name="description" content="Mark Dalton, secondary principal, FRSA, FCCT. Writing and open tools on school accountability, disadvantage and the teaching workforce in England, including the Ofsted Explorer, the Attendance Explorer, the Curriculum Explorer and Verbatim.">
<link rel="canonical" href="https://mrkdltn.com/">
<meta property="og:title" content="Mark Dalton">
<meta property="og:description" content="Schools, led and read by the evidence. Writing and open tools on school accountability in England.">
<meta name="theme-color" content="#0B1A2E">
<link rel="preload" href="/assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/mine.js" as="script">
%s
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/home.css">
<link rel="stylesheet" href="/assets/front.css">
<link rel="stylesheet" href="/assets/look/look.css">
<link rel="stylesheet" href="/assets/look/home.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body class="home lk-home">
<a class="skip" href="#main">Skip to the content</a>
<header class="site-head band midnight"><div class="wrap">
  <a class="brand" href="/">Mark Dalton</a>
  <nav class="nav" aria-label="Main"><a href="/one/">Explore</a><a href="/curriculum/">Curriculum</a><a href="/writing/">Writing</a><a href="/about/">About</a><a class="nav-li" href="%s" aria-label="Mark Dalton on LinkedIn">%s</a></nav><a class="site-find" href="/find/" aria-label="Search the site" title="Search the site (press /)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/></svg></a>
</div></header><script src="/assets/sitefind.js" defer></script>
<main id="main" data-look="home">
''' % (ROTATION_HEAD, LINKEDIN, LI_SVG)
    body = mine() + '\n' + hero() + '\n' + doors() + '\n' + finding() + '\n' + dots() + '\n' + week() + '\n' + '''<section class="wrap words" id="writing">
  <h2>Challenging assumptions.</h2>
%s
</section>
''' % writing(ENTRIES) + tiles() + '\n'
    about = '''<section class="wrap about" id="about">
  <img src="/assets/img/mark-dalton-480.webp" width="480" height="600" alt="Mark Dalton" loading="lazy">
  <div><h2>Leading schools.</h2>
    <p>I run a secondary school in the West Midlands, and I write about what national education policy looks like from inside one.</p>
    <p class="acts"><a href="/about/">More about me</a> <a href="/about/#contact">Get in touch</a> <a href="%s">Follow on LinkedIn</a></p>
  </div>
</section>
<footer class="site-foot"><div class="wrap">
  <span>© 2026 mrkdltn.com. Views are my own.</span>
  <span><a href="/writing/">Writing</a> · <a href="/explorer/">Ofsted Explorer</a> · <a href="/attendance/">Attendance Explorer</a> · <a href="/curriculum/">Curriculum Explorer</a> · <a href="/explorer/verbatim/">Verbatim</a> · <a href="/colophon/">Colophon</a> · <a href="/about/#contact">Contact</a> · <a href="%s">LinkedIn</a></span>
</div></footer>
</main>
<script src="/assets/front.js" defer></script>
<script src="/assets/finding.js" defer></script>
<script src="/assets/look/look.js" defer></script>
<script src="/assets/look/opening.js" defer></script>
</body>
</html>
''' % (LINKEDIN, LINKEDIN)
    return head + body + about


def school_day():
    """The scenes of a school day with their figures, and the national chart: on the home page until December 2026."""
    p = page(); head = p[:p.index('<main id="main"')]; foot = p[p.index('<footer class="site-foot">'):p.index('</footer>') + 9]
    head = (head.replace('<title>Mark Dalton · Schools, led and read by the evidence.</title>', '<title>The evidence in a school day · Mark Dalton</title>')
            .replace('href="https://mrkdltn.com/">', 'href="https://mrkdltn.com/school-day/">').replace(' lk-home"', ' lk-day"')
            .replace('<meta property="og:title" content="Mark Dalton">', '<meta property="og:title" content="The evidence in a school day">')
            .replace('<link rel="preload" href="/assets/mine.js" as="script">\n', ''))
    head = re.sub(r'(<meta (?:name|property)="(?:og:)?description" content=")[^"]*', lambda m: m.group(1) + 'Four moments in a school day, each with the public figures behind it, and report-card grades by neighbourhood deprivation.', head)
    stops = [next(s for s in STOPS if s['key'] == k) for k in DAY]
    return head + """<main id="main">
<section class="front midnight day-top"><div class="wrap"><h1>The evidence in a school day</h1><p>Four moments, each with the public figures behind it.</p></div></section>
<div class="day" id="day">
%s
%s
</div>
<div class="paper" id="after">
%s
</div>
</main>
<script src="/assets/day.js" defer></script>
</body>
</html>
""" % ('\n'.join(stop(s, i + 1) for i, s in enumerate(stops)).replace('class="stop wide"', 'class="stop"'), national(), foot)


if __name__ == '__main__':
    out = page()
    (SITE / 'index.html').write_text(out, encoding='utf-8', newline='\n')
    print('index.html', len(out))
    (SITE / 'school-day').mkdir(exist_ok=True)
    (SITE / 'school-day' / 'index.html').write_text(school_day(), encoding='utf-8', newline='\n')
    # the share-card and Open Graph tags come from one source: scripts/site_meta.py
    import sys
    sys.path.insert(0, str(ROOT / 'scripts'))
    import site_meta
    site_meta.write_heads()

"""The wall chart behind /policy/what-changes-when.pdf: one A3 landscape sheet, drawn from scripts/policy_data.py.

    python scripts/policy_wall.py out.html      writes the sheet as a page; scripts/policy_wall.cjs prints it to PDF

build_policy.py runs both, so the sheet never falls behind the page. It is dated, because paper cannot update itself.
How firm a date is shows by how full its mark is, never by colour, so it also reads in black and white.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_policy import D, STATUS, e, last, long, mark, sy, syl  # noqa: E402
from policy_data import CHECKED, THEMES, UNDATED, UPCOMING  # noqa: E402

FONTS = os.path.normpath(os.path.join(HERE, '..', 'site', 'assets', 'fonts')).replace('\\', '/')
URL = 'https://mrkdltn.com/policy/'
THEME = dict(THEMES)
# The sheet's blocks, left to right: the school years in each, and how many columns it takes
BLOCKS = [([2026], 2), ([2027], 2), ([2028], 1), ([2029, 2030, 2031], 1)]
ONE = {'P': 'Primary', 'S': 'Secondary'}
# A QR code for URL (version 3, level M), a row of 29 squares to each number. Make a new one if URL changes.
QR = '1fcffc7f,105b3041,175b755d,17496a5d,17424a5d,104de241,1fd5557f,60b00,ec26206,163516fd,cd01c5a,41e2231,1069cba7,7a2226d,1ccffbb,123d99,1f53eb8,8865924,126b3158,2b64be7,96a9ffc,18011b,1fc44b56,10532510,174245fd,175bde1a,175fb525,105315da,1fcca7aa'


def qr():
    rows = [f'{int(r, 16):029b}' for r in QR.split(',')]
    d = ''.join(f'M{x} {y}h1v1h-1z' for y, r in enumerate(rows) for x, c in enumerate(r) if c == '1')
    return f'<svg class="qr" viewBox="0 0 29 29" role="img" aria-label="QR code for mrkdltn.com/policy" shape-rendering="crispEdges"><path d="{d}"/></svg>'


def item(x):
    tag = THEME[x['th']] + (f' · {ONE[x["ph"]]}' if x['ph'] in ONE else '')
    return (f'<li class="i"><p class="w">{mark(x["st"])}<span>{e(x["when"])}</span></p>'
            f'<p class="t"><a href="{URL}#{x["id"]}">{e((x.get("wall") or x["t"]).replace("-", chr(0x2011)))}</a></p><p class="k">{e(tag)}</p></li>')


def block(years, n, xs):
    out = f'<section class="b b{n}">'
    for y in years:
        c = [x for x in xs if sy(D(x['at'])) == y]
        half = -(-len(c) // n)
        cols = ''.join(f'<ol>{"".join(map(item, c[k:k + half]))}</ol>' for k in range(0, len(c), half))
        ours = f'<div class="ours"><p>Our own dates in {syl(y)}</p></div>' if n == 2 else ''
        out += f'<div class="y" style="flex-grow:{half}"><h2>{syl(y)}</h2><div class="cs">{cols}</div>{ours}</div>'
    return out + '</section>'


def sheet():
    xs = sorted(UPCOMING, key=lambda x: (x['at'], last(x)))
    assert {sy(D(x['at'])) for x in xs} <= {y for ys, _ in BLOCKS for y in ys}, 'a date falls outside the years on the wall chart'
    body = ''.join(block(ys, n, xs) for ys, n in BLOCKS)
    key = ''.join(f'<li>{mark(k)}<span><b>{a}</b> {b}</span></li>' for k, (a, b) in STATUS.items())
    und = ''.join(f'<li>{e(x["t"])}</li>' for x in UNDATED)
    return f'''<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>What changes when in England’s schools: wall chart</title><style>
@font-face{{font-family:Cas;src:url("file:///{FONTS}/libre-caslon-display.woff2")}}
@font-face{{font-family:Han;src:url("file:///{FONTS}/hanken-grotesk.woff2");font-weight:100 900}}
@page{{size:420mm 297mm;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
html,body{{width:420mm;height:296.8mm;background:#fff;color:#0B1A2E;font:400 11.5pt/1.27 Han}}
body{{display:flex;flex-direction:column;padding:9mm 10mm 8.5mm;overflow:hidden}}
a{{color:inherit;text-decoration:none}}ul{{list-style:none}}
header{{display:flex;align-items:flex-end;justify-content:space-between;gap:12mm;padding-bottom:4mm}}
h1{{font:400 50pt/.95 Cas;letter-spacing:-.005em}}
header>div>p{{font-size:15pt;margin-top:2.5mm;color:#33415A}}
.key{{width:158mm;font-size:11pt;line-height:1.3;color:#33415A}}
.key li{{display:flex;gap:2.4mm;margin-top:1.1mm}}.key b{{color:#0B1A2E;font-weight:650}}
.pm{{flex:none;display:inline-block;width:3.7mm;height:3.7mm;border-radius:50%;border:.55mm solid #0B1A2E;background:#fff;margin-top:.45mm}}
.pm-settled{{background:#0B1A2E}}.pm-planned{{background:linear-gradient(90deg,#0B1A2E 50%,#fff 50%)}}
main{{flex:1;min-height:0;display:grid;grid-template-columns:134fr 134fr 65fr 65fr;gap:0 5mm}}
.b{{display:flex;flex-direction:column;min-width:0;min-height:0}}
.y{{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}}
h2{{font:400 24pt/1 Cas}}
.y>h2{{background:#0B1A2E;color:#F5F1E8;padding:1.5mm 3mm 1.9mm;border-bottom:.9mm solid #C9A24B}}
.cs{{flex:1;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:5mm}}
.cs ol{{list-style:none;display:flex;flex-direction:column}}
.i{{flex:1 0 auto;padding:2.1mm 0 1.5mm}}.i+.i{{border-top:.25mm solid #CFC9BB}}
.w{{display:flex;gap:2mm;font:400 17pt/1.1 Cas}}.w .pm{{margin-top:1.05mm}}
.t{{font-size:12.6pt;line-height:1.22;font-weight:600;margin-top:.9mm;text-wrap:balance}}
.k{{font-size:10pt;color:#55627A;margin-top:.6mm;white-space:nowrap}}
.b2 .i{{flex-grow:0}}.b2 .cs{{flex:none;grid-template-rows:repeat(5,auto);grid-auto-flow:column}}.b2 .cs ol{{display:contents}}.b2 .i{{border-top:.25mm solid #CFC9BB}}.b2 .i:first-child{{border-top:0}}
.ours{{flex:1;min-height:20mm;margin-top:2.4mm;border:.3mm solid #8A93A5;padding:1.6mm 3mm;font-weight:600;font-size:11pt;color:#33415A}}
footer{{display:flex;gap:9mm;align-items:flex-start;padding-top:4.5mm}}
.und{{flex:1}}.und h2{{font-size:19pt;margin-bottom:1.6mm}}
.und ul{{columns:3;column-gap:8mm}}.und li{{break-inside:avoid;padding-bottom:.9mm;font-size:11pt}}
.now{{width:98mm;font-size:11pt;color:#33415A}}.now b{{display:block;font:650 14pt/1.2 Han;color:#0B1A2E;margin-bottom:1mm}}
.qr{{width:23mm;height:23mm;flex:none;fill:#0B1A2E}}
</style></head><body>
<header><div><h1>What changes when</h1><p>{len(xs)} dated changes to schools in England, in date order</p></div><ul class="key">{key}</ul></header>
<main>{body}</main>
<footer><section class="und"><h2>Announced, with no date yet</h2><ul>{und}</ul></section>
<div class="now"><b>mrkdltn.com/policy</b>Dates checked against official sources on {long(D(CHECKED))}. They can move, so scan for the latest and what each one means. Marked Primary or Secondary where a change is for one phase only.</div>{qr()}</footer>
</body></html>'''


if __name__ == '__main__':
    with open(sys.argv[1], 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(sheet())

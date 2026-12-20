"""Pictures for the week pages (build_week.py): drawn as SVG at build, so they need no script, and as PNG for the
Monday card and the weekly email.

Rules, as on the rest of the week pages (CLAUDE.md rule 3): counts only, no school singled out. A grade with 1 to 9
schools in a week is never drawn at its own width: those grades, and any count withheld beside them so a small one
cannot be worked out, share one striped segment, the same "<10" and "–" the tables give. Grade colours are Ofsted's,
unaltered; phases and regions are in slate, never in a grade colour, green, rust or brass. Brass marks this week only.
"""
import datetime as dt
import html
import os

GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement']
COLOUR = {'Exceptional': '#0176E0', 'Strong standard': '#33903C', 'Expected standard': '#5CD168',
          'Needs attention': '#FF8341', 'Urgent improvement': '#CE1E02'}   # Ofsted's colours, never altered
DARK_TEXT = {'Expected standard', 'Needs attention'}   # dark ink where white falls short of contrast
PHASE_COL = {'Primary': '#0B1A2E', 'Secondary': '#45566F', 'Special': '#7F8BA0', 'Alternative provision': '#AEB7C6', 'Nursery': '#D3D9E2'}
MIDNIGHT, BRASS, IVORY, SLATE, MUTED, LINE = '#0B1A2E', '#C9A24B', '#F5F1E8', '#A8B5C8', '#55627A', '#E3E0D8'
SMALL = 10
# England's nine regions as tiles, laid out roughly as on a map: (column, row)
TILES = {'North East': (1, 0), 'North West': (0, 1), 'Yorkshire and the Humber': (1, 1), 'West Midlands': (0, 2),
         'East Midlands': (1, 2), 'East of England': (2, 2), 'South West': (0, 3), 'South East': (1, 3), 'London': (2, 3)}
SHORT = {'Yorkshire and the Humber': 'Yorkshire and Humber', 'East of England': 'East of England'}


def e(s):
    return html.escape(str(s), quote=True)


def n_(v):
    return f'{v:,}'


def hidden(cells):
    """The grades not drawn at their own width this week: 1 to 9, and the count withheld beside a lone one."""
    small = [k for k, v in cells.items() if 0 < v < SMALL]
    out = set(small)
    if len(small) == 1:
        rest = sorted((v, k) for k, v in cells.items() if v >= SMALL)
        if rest:
            out.add(rest[0][1])
    return out


# ---------- the weeks, in the hero ----------

def weeks_svg(weeks, by_week, wk, monday, recent=None, cls='wk-cols'):
    """A column for every week from the first to this one, empty weeks included; this week in brass.
    recent: only that many weeks up to this one (for phones)."""
    first, last = weeks[0], weeks[-1]
    if recent:
        first, last = max(first, wk - dt.timedelta(days=7 * (recent - 1))), wk
    allw = []
    w = first
    while w <= last:
        allw.append(w)
        w += dt.timedelta(days=7)
    W, H, top, base = (1000, 150, 26, 124) if not recent else (400, 170, 30, 138)
    n = len(allw)
    step = W / n
    peak = max(len(v) for v in by_week.values())
    out = [f'<svg class="{cls}" viewBox="0 0 {W} {H}" role="img" aria-labelledby="{cls}-t">'
           f'<title id="{cls}-t">Report cards published each week from the week of {first.day} {first.strftime("%B %Y")}: '
           f'{n_(len(by_week[wk]))} in the week shown, and at most {n_(peak)} in any week.</title>']
    month = None
    for i, w in enumerate(allw):
        c = len(by_week.get(w, []))
        h = (base - top) * c / peak
        x = i * step + step * .14
        cls = 'on' if w == wk else ('after' if w > wk else '')
        if c:
            out.append(f'<rect class="{cls}" x="{x:.1f}" y="{base - h:.1f}" width="{step * .72:.1f}" height="{max(h, 1.5):.1f}"/>')
        if w == wk:
            end = x + step * .36 > W - 40
            out.append(f'<text class="v" x="{x + step * .72 if end else x + step * .36:.1f}" y="{base - h - 8:.1f}" '
                       f'text-anchor="{"end" if end else "middle"}">{n_(c)}</text>')
        m = (w + dt.timedelta(days=3)).strftime('%b')
        if m != month and (w + dt.timedelta(days=3)).day <= 7:
            month = m
            yr = (w + dt.timedelta(days=3)).year
            lab = f'{m} {yr}' if (m == 'Jan' or i == 0) and not recent else m
            out.append(f'<text class="m" x="{i * step + 2:.1f}" y="{H - 6}">{lab}</text>')
    out.append(f'<line x1="0" x2="{W}" y1="{base + .5}" y2="{base + .5}"/></svg>')
    return ''.join(out)


# ---------- phases: a square for each report card ----------

def phase_svg(phases, order):
    keys = [p for p in order if phases.get(p)] + sorted(k for k in phases if k not in order and phases[k])
    total = sum(phases[k] for k in keys)
    cols = 30 if total > 120 else 20
    s, g = 18, 4
    rows = -(-total // cols)
    W, H = cols * (s + g) - g, rows * (s + g) - g
    out = [f'<svg class="wk-waffle" viewBox="0 0 {W} {H}" role="img" aria-labelledby="wk-waf-t" style="max-width:{W}px">'
           f'<title id="wk-waf-t">A square for each of the {n_(total)} report cards: '
           + e(', '.join(f'{n_(phases[k])} {k.lower()}' for k in keys)) + '.</title>']
    i = 0
    for k in keys:
        for _ in range(phases[k]):
            x, y = (i % cols) * (s + g), (i // cols) * (s + g)
            out.append(f'<rect x="{x}" y="{y}" width="{s}" height="{s}" fill="{PHASE_COL.get(k, "#C2C8D2")}"/>')
            i += 1
    out.append('</svg>')
    key = ''.join(f'<li><i style="background:{PHASE_COL.get(k, "#C2C8D2")}"></i>{e(k)} <b>{n_(phases[k])}</b></li>' for k in keys)
    return ''.join(out) + f'<ul class="wk-key">{key}</ul>'


# ---------- grades: this week beside every report card to date ----------

def legend():
    return ('<ul class="wk-key wk-gkey">' + ''.join(
        f'<li><i style="background:{COLOUR[g]}"></i>{e(g)}</li>' for g in GRADES)
        + '<li><i class="wk-hatch"></i>Fewer than 10, or withheld</li></ul>')


def bar_row(label, cells, total, week, sub):
    """One stacked bar in an HTML row (it reflows on a phone without redrawing).
    This week: shown counts at their own width; small and withheld ones striped together (their sum the page's total
    already gives). To date: every width is the whole-number share the table shows, never the exact count, because
    one week's exact widths taken from the next would give back the counts the tables hide; a grade with fewer than
    10 schools to date is striped, as the table's "<10" is."""
    hid = hidden(cells) if week else {g for g in GRADES if 0 < cells.get(g, 0) < SMALL}
    segs, rest = [], 0
    for g in GRADES:
        v = cells.get(g, 0)
        if not v:
            continue
        if g in hid:
            rest += v
            continue
        p = 100 * v / total
        if week:
            grow, txt, tip = f'{v}', n_(v), f'{g}: {n_(v)} this week'
        else:
            r = round(p)
            grow = str(r) if r >= 1 else '0.5'
            shown_p = f'{r}%' if r >= 1 else '<1%'
            txt, tip = shown_p, f'{g}: {shown_p} of report cards to date'
        if p < 15:
            txt = ''   # a label only where it fits; every figure is in the tables
        dark = ' dk' if g in DARK_TEXT else ''
        segs.append(f'<span class="s{dark}" style="flex:{grow} 1 0;background:{COLOUR[g]}" title="{e(tip)}">'
                    f'<b>{e(txt)}</b></span>')
    if rest:
        grow = f'{total - sum(cells.get(g, 0) for g in GRADES if g not in hid)}' if week else '1'
        segs.append(f'<span class="s hz" style="flex:{grow} 1 0" title="Grades with fewer than 10 schools'
                    + (' this week, and any count withheld so a small one cannot be worked out' if week else ' to date') + '"></span>')
    return (f'<div class="wk-row"><span class="wk-rl">{e(label)}<small>{e(sub)}</small></span>'
            f'<span class="wk-bar" aria-hidden="true">{"".join(segs)}</span></div>')


def area_bars(label, wk_cells, td_cells, extra=''):
    wt, tt = sum(wk_cells.get(g, 0) for g in GRADES), sum(td_cells.get(g, 0) for g in GRADES)
    if not tt:
        return ''
    rows = (bar_row('This week', wk_cells, wt, True, f'{n_(wt)} schools') if wt else
            '<div class="wk-row"><span class="wk-rl">This week<small>none graded</small></span><span class="wk-bar wk-none"></span></div>')
    rows += bar_row('To date', td_cells, tt, False, f'{n_(tt)} schools')
    return f'<div class="wk-ga"><h3>{e(label)}</h3>{rows}{extra}</div>'


# ---------- regions ----------

def region_svg(this, todate, unknown):
    s, g = 132, 8
    W, H = 3 * (s + g) - g, 4 * (s + g) - g
    peak = max(this.values(), default=0) or 1
    out = [f'<svg class="wk-tiles" viewBox="0 0 {W} {H}" role="img" aria-labelledby="wk-reg-t">'
           f'<title id="wk-reg-t">Report cards this week by region: '
           + e(', '.join(f'{k} {n_(this.get(k, 0))}' for k in TILES)) + '.</title>']
    for k, (c, r) in TILES.items():
        v = this.get(k, 0)
        x, y = c * (s + g), r * (s + g)
        t = v / peak
        # slate, darker for more: from paper to midnight
        a = [int(round(p1 + (p2 - p1) * (.06 + .94 * t))) for p1, p2 in zip((236, 233, 226), (11, 26, 46))]
        fill = '#%02x%02x%02x' % tuple(a)
        lum = (.2126 * a[0] + .7152 * a[1] + .0722 * a[2]) / 255
        dark = lum < .5
        ink = IVORY if dark else MIDNIGHT
        sub = '#D6DCE5' if dark else '#33405A'
        name = SHORT.get(k, k)
        words = name.split(' ')
        l1, l2 = (name, '') if len(name) <= 14 else (' '.join(words[:len(words) // 2 + (len(words) > 3)]), ' '.join(words[len(words) // 2 + (len(words) > 3):]))
        out.append(f'<g><rect x="{x}" y="{y}" width="{s}" height="{s}" rx="3" fill="{fill}"/>'
                   f'<text x="{x + 12}" y="{y + 24}" fill="{ink}" class="rn">{e(l1)}</text>'
                   + (f'<text x="{x + 12}" y="{y + 42}" fill="{ink}" class="rn">{e(l2)}</text>' if l2 else '')
                   + f'<text x="{x + 12}" y="{y + s - 34}" fill="{ink}" class="rv">{n_(v)}</text>'
                   f'<text x="{x + 12}" y="{y + s - 13}" fill="{sub}" class="rt">{n_(todate.get(k, 0))} to date</text></g>')
    out.append('</svg>')
    return ''.join(out)


# ---------- PNG: the Monday card and the email's picture ----------

def _fonts():
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import site_meta
    return site_meta.fonts()


def card_png(path, total, when, weeks, by_week, wk, partial):
    """1200 x 630 for LinkedIn: the week's number and the columns of every week. No name but mrkdltn.com (rule 11)."""
    from PIL import Image, ImageDraw
    disp, sans = _fonts()
    W, H, k = 1200, 630, 2
    im = Image.new('RGB', (W * k, H * k), MIDNIGHT)
    d = ImageDraw.Draw(im)
    d.text((64 * k, 60 * k), 'mrkdltn.com', font=disp(31 * k), fill=IVORY)
    d.text((64 * k, 168 * k), 'Ofsted report cards', font=sans(26 * k, 650), fill=BRASS, anchor='ls')
    d.text((60 * k, 182 * k), n_(total), font=disp(200 * k), fill=IVORY)
    d.text((64 * k, 456 * k), ('published so far in the week of' if partial else 'published in the week of'),
           font=disp(40 * k), fill=IVORY, anchor='ls')
    d.text((64 * k, 506 * k), when, font=disp(40 * k), fill=IVORY, anchor='ls')
    d.text((64 * k, 586 * k), 'Every report card, read each morning', font=sans(24 * k, 500), fill=SLATE, anchor='ls')
    # the last 20 weeks as columns
    allw, w = [], wk - dt.timedelta(days=7 * 19)
    while w <= wk:
        allw.append(w)
        w += dt.timedelta(days=7)
    x0, x1, yb, yt = 700, 1140, 470, 120
    peak = max([len(by_week.get(w, [])) for w in allw] + [1])
    step = (x1 - x0) / len(allw)
    for i, w in enumerate(allw):
        c = len(by_week.get(w, []))
        if not c:
            continue
        h = (yb - yt) * c / peak
        x = x0 + i * step
        d.rectangle([(x + step * .14) * k, (yb - h) * k, (x + step * .86) * k, yb * k], fill=BRASS if w == wk else '#2C3E58')
    d.line([(x0 * k, (yb + 1) * k), (x1 * k, (yb + 1) * k)], fill='#4A5B74', width=2 * k)
    d.text((x0 * k, (yb + 40) * k), 'Report cards each week, last 20 weeks', font=sans(22 * k, 500), fill=SLATE, anchor='ls')
    im.resize((W, H), Image.LANCZOS).quantize(96).save(path, 'PNG', optimize=True)


def grades_png(path, rows):
    """The email's picture of the grades: for each area, this week's bar, with the small counts striped together.
    rows: [(label, {grade: n})]. Drawn 1200 wide to be shown at about 550, so its text is set large."""
    from PIL import Image, ImageDraw
    disp, sans = _fonts()
    W, k = 1200, 2
    rh, bh = 132, 60
    keys = GRADES + ['Fewer than 10, or withheld']
    H = 30 + rh * len(rows) + 150
    im = Image.new('RGB', (W * k, H * k), '#FFFFFF')
    d = ImageDraw.Draw(im)
    X0, X1 = 20, W - 20
    y = 20
    for label, cells in rows:
        t = sum(cells.get(g, 0) for g in GRADES)
        d.text((X0 * k, (y + 34) * k), label, font=sans(36 * k, 650), fill=MIDNIGHT, anchor='ls')
        d.text((X1 * k, (y + 34) * k), f'{n_(t)} schools', font=sans(30 * k, 450), fill=MUTED, anchor='rs')
        top = y + 48
        x = X0
        hid = hidden(cells)
        rest = 0
        for g in GRADES:
            v = cells.get(g, 0)
            if not v:
                continue
            if g in hid:
                rest += v
                continue
            wdt = (X1 - X0) * v / t
            d.rectangle([x * k, top * k, (x + wdt) * k, (top + bh) * k], fill=COLOUR[g])
            if wdt >= 70:
                d.text(((x + wdt / 2) * k, (top + bh / 2) * k), n_(v), font=sans(34 * k, 700),
                       fill=MIDNIGHT if g in DARK_TEXT else '#FFFFFF', anchor='mm')
            x += wdt
        if rest:
            wdt = (X1 - X0) * rest / t
            sw, sh = max(1, int(round((X1 - x) * k))), bh * k
            seg = Image.new('RGB', (sw, sh), '#E8EBF0')
            sd = ImageDraw.Draw(seg)
            for sx in range(-sh, sw, 22):
                sd.line([(sx, sh), (sx + sh, 0)], fill='#9AA4B4', width=5)
            im.paste(seg, (int(round(x * k)), top * k))
        y += rh
    # the key, on as many lines as it needs
    lx, ly, f = X0, y + 34, sans(28 * k, 450)
    for g in keys:
        wdt = 34 + d.textlength(g, font=f) / k + 30
        if lx + wdt > X1 + 30:
            lx, ly = X0, ly + 48
        if g in COLOUR:
            d.rectangle([lx * k, (ly - 24) * k, (lx + 24) * k, ly * k], fill=COLOUR[g])
        else:
            seg = Image.new('RGB', (24 * k, 24 * k), '#E8EBF0')
            sd = ImageDraw.Draw(seg)
            for sx in range(-48 * k, 24 * k, 16):
                sd.line([(sx, 24 * k), (sx + 24 * k, 0)], fill='#9AA4B4', width=4)
            im.paste(seg, (int(lx * k), int((ly - 24) * k)))
        d.text(((lx + 34) * k, ly * k), g, font=f, fill='#33405A', anchor='ls')
        lx += wdt
    im = im.crop((0, 0, W * k, int((ly + 30) * k)))
    im.resize((W, im.height // k), Image.LANCZOS).save(path, 'PNG', optimize=True)

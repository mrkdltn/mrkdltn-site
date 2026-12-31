#!/usr/bin/env python3
"""Ask the evidence (/ask/): one file of everything the page can answer with.

Called by home_data.py after findings.main and draw.main, so it holds the findings of findings.py and the questions of
draw_bank.py as this build worked them out, answers in words included. It works out no figure and writes no sentence of its own:
if a finding drops out, the page can no longer give it. Matching a typed question to an answer is done in the reader's browser by
published lists of words (site/assets/look/ask-match.js); no model reads the question or writes the answer.

A record: k key (questions start q-), n tool, q question ('' for a finding), t the answer, d context, b the figure (findings),
r rows [label, value, shown, marked], y 1 where the rows are a run of school years, e what the labels are, f decimals, p 1 for
percentages, s source, u link, c its words.
"""
import json
import os
import re

import draw
import findings

OUT = 'site/assets/home/ask.json'
YEAR = re.compile(r'20\d\d/\d\d$')


def fmt(rows):
    """Decimals and whether every figure shown is a percentage: a slide's own labels need both."""
    s = [r[2] for r in rows if r[1] is not None]
    return max((len(x.split('.')[1].rstrip('%× pts')) if '.' in x else 0) for x in s), int(all(x.endswith('%') for x in s))


def rec(k, n, q, t, d, b, rows, e, s, u, c):
    o = {'k': k, 'n': n, 'q': q, 't': t, 'd': d, 'b': b, 's': s, 'u': u, 'c': c}
    if rows and all(r[1] is None or r[1] >= 0 for r in rows):
        o['r'] = rows
        o['f'], o['p'] = fmt(rows)
        if e:
            o['e'] = e
        if len(rows) > 3 and all(YEAR.match(r[0]) for r in rows):
            o['y'] = 1
    return o


def tool(link):
    return ('Curriculum Explorer' if link.startswith('/curriculum') else 'Verbatim' if '/verbatim' in link
            else 'Attendance Explorer' if link.startswith('/attendance') else 'Ofsted Explorer')


def card():
    """The page's share picture: a question box, and no figure, so it never goes out of date."""
    import site_meta
    from PIL import Image, ImageDraw
    import cards
    sans = site_meta.fonts()[1]
    im = Image.new('RGB', (1200, 630), cards.MIDNIGHT)
    d = ImageDraw.Draw(im)
    d.text((70, 62), 'mrkdltn.com', font=sans(30, 600), fill=cards.IVORY)
    d.text((66, 150), 'Ask the evidence', font=sans(112, 600), fill=cards.IVORY)
    d.rectangle([70, 330, 1130, 440], fill='#FFFFFF')
    d.text((104, 385), 'Is absence falling?', font=sans(46, 500), fill=cards.MIDNIGHT, anchor='lm')
    d.rectangle([950, 330, 1130, 440], fill=cards.BRASS)
    d.text((1040, 385), 'Ask', font=sans(42, 600), fill=cards.MIDNIGHT, anchor='mm')
    d.text((70, 494), 'A published finding, its chart and its source', font=sans(36, 450), fill=cards.SLATE)
    im.save(os.path.join('site/assets/home', 'ask.png'), optimize=True)


def main(Q):
    """Q: the questions as draw.main finished them, by key."""
    A = [rec(f['k'], f['n'], '', f['t'], f['d'], f['b'], [[r[0], r[1], r[2], int(bool(r[3]))] for r in f['v']], '', f['s'], f['u'], f['c'])
         for f in findings.F]
    for q in Q.values():
        rows = [[x, v, 'No figure' if v is None else draw.show(q, v), int(i == q.get('m', -1))] for i, (x, v) in enumerate(zip(q['x'], q['v']))]
        note = re.sub(r',? so your line is not measured there', '', q['n'])
        A.append(rec('q-' + q['k'], tool(q['l']), q['q'], q['a'], note, '', rows, q['e'], q['s'], q['l'], q['c']))
    keys = [a['k'] for a in A]
    if len(set(keys)) != len(keys):
        raise SystemExit('ask: two answers share a key')
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'a': A}, f, ensure_ascii=False, separators=(',', ':'))
    card()
    print(f"ask the evidence: {len(A)} answers, {sum('r' in a for a in A)} with a chart")

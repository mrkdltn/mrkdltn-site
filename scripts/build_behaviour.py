#!/usr/bin/env python3
"""Data for Suspensions and exclusions (/behaviour/): site/assets/behaviour/ (gitignored), from data/raw/behaviour.json.gz (fetch_behaviour.py, where the
rules on small numbers are applied). core.json holds the names and every place's latest figures; <code>.json one place. Run with --cards to draw the
share pictures of this page and of the school table again (committed; look at them afterwards)."""
import gzip, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'site', 'assets', 'behaviour')


def load():
    return json.load(gzip.open(os.path.join(ROOT, 'data', 'raw', 'behaviour.json.gz')))


def main():
    os.makedirs(OUT, exist_ok=True); B = load()
    def dump(f, o):
        with open(os.path.join(OUT, f), 'w', encoding='utf-8') as h:
            json.dump(o, h, ensure_ascii=False, separators=(',', ':'))
    now = {p: {z: d[p]['y'][-1] for z, d in B['P'].items() if d.get(p, {}).get('y', [None])[-1]} for p in 'APSX'}
    dump('core.json', {**{k: B[k] for k in ('src', 'years', 'why', 'names')}, 'now': now})
    for z, d in B['P'].items():
        dump(z + '.json', d)
    print('behaviour:', len(B['P']), 'places')


def cards():
    from PIL import Image, ImageDraw
    sys.path.insert(0, os.path.join(ROOT, 'scripts')); import site_meta
    sans, L, B = site_meta.fonts()[1], 2, load(); PAPER, INK, GOLD, GREY = '#FBF7EF', '#0B1A2E', '#C9A24B', '#8E9BB0'
    def start(a, b):
        im = Image.new('RGB', (1200 * L, 630 * L), INK); d = ImageDraw.Draw(im); t = lambda x, y, s, z, w, c, n='la': d.text((x * L, y * L), s, font=sans(z * L, w), fill=c, anchor=n)
        t(70, 50, 'mrkdltn.com', 30, 600, PAPER); t(66, 100, a, 76, 600, PAPER); t(70, 204, b, 32, 450, '#D9DFEA'); return im, d, t
    def end(im, page):
        im.resize((1200, 630), Image.LANCZOS).save(os.path.join(ROOT, 'site', page, 'card.png'), optimize=True)
    im, d, t = start('Suspensions and exclusions', 'Why, how long, when and who: England and every local authority')
    v = [y[0] for y in B['P']['E92000001']['A']['y']]; w = 1060 / len(v)
    for i, q in enumerate(v):
        h = q / max(v) * 270; d.rectangle([(70 + i * w) * L, (560 - h) * L, (70 + (i + 1) * w - 10) * L, 560 * L], fill=GOLD if i == len(v) - 1 else GREY)
    t(70, 574, '2006/07', 26, 450, '#B6C0CF'); t(1120, 574, f'Suspensions for every 100 pupils, 2024/25: {v[-1]:.1f}', 26, 450, '#B6C0CF', 'ra'); end(im, 'behaviour')
    im, d, t = start('Make your own table', 'Any schools, any measures, ready for a slide or a spreadsheet')
    for r in range(6):          # a table with no figures and no names: lines for words, and where each would sit
        y = 300 + r * 50; d.rectangle([70 * L, (y + 32) * L, 1130 * L, (y + 33) * L], fill='#33405A'); d.rounded_rectangle([70 * L, (y + 2) * L, (70 + (290, 220, 320, 250, 200, 270)[r]) * L, (y + 18) * L], 4 * L, fill=PAPER if r == 2 else GREY)
        for c in range(4):
            x = 470 + c * 170; q = (.2, .7, .45, .9, .35, .6, .15, .8, .5, .3, .75, .4, .65, .25, .85, .55, .1, .95, .5, .7, .3, .6, .2, .45)[r * 4 + c] * 126
            d.rectangle([x * L, (y + 9) * L, (x + 126) * L, (y + 11) * L], fill='#55627A'); d.rectangle([(x + q - 3) * L, (y - 1) * L, (x + q + 3) * L, (y + 21) * L], fill=GOLD if r == 2 else GREY)
    end(im, 'table')


if __name__ == '__main__':
    cards() if '--cards' in sys.argv else main()

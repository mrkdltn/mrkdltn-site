"""The pages behind Embed for Explore, the Ofsted Explorer and the Curriculum Explorer (30 December 2026).

Each is the tool's own page, copied under /embed/ with the site's header, footer and feedback form left out and /assets/embed.js added:
the page draws as it always does, then everything but the one chart named by card= in the address is put away. So a chart on another
site can never differ from the tool's, and changes when the data does. /_headers lets only /embed/ be framed. The Attendance
Explorer's embeds are served by functions/embed/attendance/ in the same way; the year's charts are written by scripts/home/year.py.
Runs in every build, after the pages it copies; never edit the copies.
"""
import os
import re

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
PAGES = (('one', 'Explore'), ('explorer/school', 'Ofsted Explorer'), ('curriculum', 'Curriculum Explorer'), ('curriculum/gcse', 'Curriculum Explorer'), ('curriculum/threads', 'Curriculum Explorer'))


def copy(path, name):
    with open(os.path.join(SITE, *path.split('/'), 'index.html'), encoding='utf-8') as f:
        t = f.read()
    t = re.sub(r'<meta name="robots"[^>]*>', '', t)
    for a, b in ((r'<header class="site-head.*?</header>', 1), (r'<footer class="site-foot.*?</footer>', 1), (r'<section id="feedback".*?</section>', 0), (r'<script src="/assets/(?:sitefind|feedback|carry)\.js"[^>]*></script>', 0)):
        t, n = re.subn(a, '', t, flags=re.S)
        if n < b:
            raise SystemExit(f'build_embeds: {path} has no {a}')
    # not deferred: the chart's name must be on the page before the tool's own scripts start, because some rewrite the address
    t, n = re.subn(r'<html ', f'<html class="md-embed" data-embed-name="{name}" ', t, count=1)
    t, m = re.subn(r'</head>', '<meta name="robots" content="noindex">\n<link rel="stylesheet" href="/assets/embed.css">\n<script src="/assets/embed.js"></script>\n</head>', t, count=1)
    if not (n and m):
        raise SystemExit(f'build_embeds: {path} has no head to add to')
    out = os.path.join(SITE, 'embed', *path.split('/'))
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(t)


def main():
    for path, name in PAGES:
        copy(path, name)
    print('embeds:', len(PAGES), 'pages')


if __name__ == '__main__':
    main()

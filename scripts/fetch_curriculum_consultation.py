"""The DfE's own questions for the national curriculum consultation, for the "Your response" page of the Curriculum Explorer.

    python scripts/fetch_curriculum_consultation.py            read the form's pages (one every five seconds, as the site's robots.txt asks)
    python scripts/fetch_curriculum_consultation.py <folder>   read pages already saved there as p00.html, p01.html ... with pages.json

Reads only: it opens each page of the public form and never sends anything. Writes site/curriculum/data/consult.json (committed):
each part of the form with its address, and each question with its number, exact wording, choices and whether it takes a written answer.
The questions are Crown copyright, used under the Open Government Licence v3.0. Run by hand if the DfE changes the form.
"""
import datetime
import html
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.request

BASE = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/consultation/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'curriculum', 'data', 'consult.json')
# parts of the form the page offers: name on the form -> (key, subject file in site/curriculum/data, GCSE key in data/gcse)
SKIP = {'Introduction', 'The new national curriculum and GCSE content', 'Scope of this consultation', 'About you', 'Before you submit your response'}
SUBJECT = {'Art and design': 'art-and-design', 'Citizenship': 'citizenship', 'Computing': 'computing', 'Design and technology': 'design-and-technology',
           'English': 'english', 'Food and nutrition': 'design-and-technology', 'Geography': 'geography', 'History': 'history', 'Languages': 'languages',
           'Mathematics': 'mathematics', 'Music': 'music', 'Physical education': 'physical-education', 'Science': 'science'}

# the page of the consultation document (PDF, November 2026) where the DfE sets out each part, from its contents list; "the summary above" in the questions means this
DOC = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/supporting_documents/consultation-document-education-for-all-a-national-curriculum-with-ambition-for-every-child_accessiblepdf'
PAGE = {'curriculum-wide-questions': 19, 'digital-national-curriculum': 35, 'statutory-implementation-of-the-new-national-curriculum': 32, 'art-and-design': 46, 'art-and-design-gcse': 51,
        'citizenship': 55, 'computing': 61, 'computing-gcse': 66, 'design-and-technology': 70, 'english': 74, 'english-language-gcse': 81, 'english-literature-gcse': 85, 'food-and-nutrition': 89,
        'geography': 93, 'geography-gcse': 98, 'history': 102, 'languages': 108, 'mathematics': 112, 'mathematics-gcse': 117, 'music': 122, 'physical-education': 127, 'science': 132,
        'science-gcse': 138, 'religious-education': 144}


def text(x):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x))).strip()


def links(hub):
    pat = r'<a[^>]*href="(' + re.escape(BASE) + r'(?:subpage[^"]*|intro/))"[^>]*>(.*?)</a>'
    return [(h, text(x)) for h, x in re.findall(pat, hub, re.S)]


def questions(page):
    out = []
    for part in re.findall(r'<div class="cs-question-container">(.*?)(?=<div class="cs-question-container">|</form>)', page, re.S):
        leg = re.search(r'<legend[^>]*>(.*?)</legend>', part, re.S)
        if not leg:
            raise SystemExit('a question with no legend')
        m = re.match(r'(\d+)\.\s*(.*)', re.sub(r'\s*\(Required\)$', '', text(leg.group(1))))
        opts = [text(x) for x in re.findall(r'<label[^>]*>(.*?)</label>', re.sub(r'<textarea.*', '', part, flags=re.S), re.S)] if 'type="radio"' in part or 'type="checkbox"' in part else []
        q = {'n': int(m.group(1)), 'q': m.group(2)}
        if opts:
            q['o'] = [o for o in opts if o]
        if 'type="checkbox"' in part:
            q['many'] = 1
        if '<textarea' in part:
            q['t'] = 1
        out.append(q)
    return out


def main():
    if len(sys.argv) > 1:
        d = sys.argv[1]
        pages = json.load(open(os.path.join(d, 'pages.json')))
        get = lambda i, h: open(os.path.join(d, f'p{i:02}.html'), encoding='utf-8').read()
    else:
        op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        def fetch(u):
            time.sleep(5)
            return op.open(u, timeout=60).read().decode('utf-8')
        pages = links(fetch(BASE))
        get = lambda i, h: fetch(h)
    parts = []
    for i, (h, name) in enumerate(pages):
        if name in SKIP:
            continue
        qs = questions(get(i, h))
        base = re.sub(r' (programme of study|GCSE)$', '', name)
        p = {'id': re.sub(r'[^a-z0-9]+', '-', name.lower().replace(' programme of study', '')).strip('-'), 'name': name, 'url': h, 'page': PAGE[re.sub(r'[^a-z0-9]+', '-', name.lower().replace(' programme of study', '')).strip('-')], 'q': qs}
        if name.endswith(' programme of study'):
            p['kind'], p['s'] = 'pos', SUBJECT[base]
        elif name.endswith(' GCSE'):
            p['kind'] = 'gcse'
        else:
            p['kind'] = 'whole'
        parts.append(p)
    ns = [q['n'] for p in parts for q in p['q']]
    assert ns == list(range(ns[0], ns[0] + len(ns))), 'the question numbers are not in one run'
    out = {'title': 'Education for all: a national curriculum with ambition for every child', 'by': 'Department for Education',
           'read': datetime.date.today().isoformat(), 'form': BASE, 'doc': DOC, 'closes': '2027-02-07T23:59:00Z', 'parts': parts}
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(parts), 'parts,', len(ns), 'questions,', ns[0], 'to', ns[-1])


if __name__ == '__main__':
    main()

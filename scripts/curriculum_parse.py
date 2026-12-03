"""Read the current (2014) programmes of study from gov.uk HTML into statements.

A statement is one statutory bullet: a top-level list item ("Pupils should be taught to: ...")
or one of the items nested under it. Non-statutory notes, guidance and examples are left out,
as are the purpose of study, attainment targets and school-curriculum preambles; each subject's
aims are kept separately.
"""
import html, re
from html.parser import HTMLParser

SKIP_HEAD = re.compile(r'non-statutory|notes and guidance|^examples|purpose of study|attainment targets|'
                       r'school curriculum|^glossary|^information and communication|'
                       r'^scientific knowledge and conceptual|^the nature, processes|^reading and writing$', re.I)
AIMS_HEAD = re.compile(r'^aims$', re.I)
PREAMBLE_END = re.compile(r'key stage|year \d|^subject content$', re.I)


def stage_of(t):
    """Return (key stage, [years]) named by a heading, or None."""
    s = t.lower().replace('–', '-').replace('—', '-')
    m = re.search(r'years? (\d+) (?:and|to) (\d+)', s)
    if 'lower key stage 2' in s:
        return 'KS2', ['Y3', 'Y4']
    if 'upper key stage 2' in s:
        return 'KS2', ['Y5', 'Y6']
    if m and 'key stage' not in s:
        a, b = int(m.group(1)), int(m.group(2))
        k1, k2 = ks_of_year(a), ks_of_year(b)
        return (k1 if k1 == k2 else k1 + '-' + k2[2:]), ['Y%d' % y for y in range(a, b + 1)]
    m1 = re.search(r'^year (\d+)\b', s)
    if m1:
        y = int(m1.group(1))
        return ks_of_year(y), ['Y%d' % y]
    m2 = re.search(r'key stages? (\d)(?: and (\d))?', s)
    if m2:
        a = m2.group(1)
        if m2.group(2):
            return 'KS%s-%s' % (a, m2.group(2)), []
        yrs = []
        if m:
            yrs = ['Y%d' % y for y in range(int(m.group(1)), int(m.group(2)) + 1)]
        return 'KS' + a, yrs
    return None


def ks_of_year(y):
    return 'KS1' if y <= 2 else 'KS2' if y <= 6 else 'KS3' if y <= 9 else 'KS4'


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stage = None          # (ks, yrs)
        self.preamble = True
        self.skip_level = None     # heading level of a skipped section
        self.cta = 0               # depth inside div.call-to-action
        self.divs = []
        self.head = None           # (level, text) while reading a heading
        self.strand = ''
        self.top = ''              # an h2 that is not a stage (e.g. Cooking and nutrition)
        self.in_aims = False
        self.aims = []
        self.lis = []              # stack of [text, id]
        self.ul = 0
        self.out = []
        self.n = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'div':
            c = 'call-to-action' in (a.get('class') or '')
            self.divs.append(c)
            self.cta += c
        elif re.fullmatch(r'h[1-6]', tag):
            self.head = [int(tag[1]), '']
        elif tag == 'ul' or tag == 'ol':
            self.ul += 1
        elif tag == 'li':
            self.lis.append(['', None])

    def handle_endtag(self, tag):
        if tag == 'div' and self.divs:
            self.cta -= self.divs.pop()
        elif re.fullmatch(r'h[1-6]', tag) and self.head:
            self.on_heading(self.head[0], clean(self.head[1]))
            self.head = None
        elif tag in ('ul', 'ol'):
            self.ul -= 1
        elif tag == 'li' and self.lis:
            text, _ = self.lis.pop()
            # an item with children was emitted on its first child; emit leaves here
            if self.lis_emitted.get(id_key(self, len(self.lis))) is None:
                self.emit(clean(text), len(self.lis))
            self.lis_emitted.pop(id_key(self, len(self.lis)), None)

    lis_emitted = None

    def handle_data(self, d):
        if self.head is not None:
            self.head[1] += d
        elif self.lis:
            self.lis[-1][0] += d

    def handle_startendtag(self, tag, attrs):
        pass

    def on_heading(self, level, t):
        if self.cta:
            return
        st = stage_of(t)
        if self.skip_level is not None and level <= self.skip_level:
            self.skip_level = None
        self.in_aims = False
        if AIMS_HEAD.search(t):
            self.in_aims = self.preamble
            if self.preamble:
                self.skip_level = None
            else:
                self.skip_level = level
            return
        if SKIP_HEAD.search(t) and not st:
            self.skip_level = level
            return
        if self.preamble and not st and not PREAMBLE_END.search(t):
            self.skip_level = level
            return
        if st:
            self.preamble = False
            self.stage = st
            if level <= 2:
                self.top = ''
            self.strand = self.top
            return
        if t.lower() == 'subject content':
            self.preamble = False
            return
        m = re.match(r'subject content\s*[-–—]\s*(.+)$', t, re.I)
        if m:   # science: "Subject content - Biology"
            self.preamble = False
            self.top = m.group(1).strip()
            self.strand = self.top
            return
        if level <= 2 and not st:
            self.top = t
            self.strand = t
            return
        self.strand = (self.top + ' - ' + t) if self.top and self.top != t else t

    def emit(self, text, depth):
        pass


def id_key(p, depth):
    return depth


def clean(s):
    s = html.unescape(s).replace(' ', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    return s


class Parser(P):
    """Emits statements; an item's own text is the text before its nested list."""

    def __init__(self, subj):
        super().__init__()
        self.subj = subj
        self.lis_emitted = {}
        self.pending = {}   # depth -> statement id of the open parent item

    def handle_starttag(self, tag, attrs):
        if tag in ('ul', 'ol') and self.lis:
            # a nested list: emit the open parent item now, from its text so far
            depth = len(self.lis) - 1
            if depth not in self.lis_emitted or self.lis_emitted.get(depth) is None:
                sid = self.emit(clean(self.lis[-1][0]), depth)
                self.lis_emitted[depth] = sid or 0
                self.pending[depth] = sid
        super().handle_starttag(tag, attrs)

    def live(self):
        return self.skip_level is None and not self.cta and self.stage is not None and not self.preamble

    def emit(self, text, depth):
        text = text.rstrip(' ;').strip()
        if not text:
            return None
        if self.in_aims and self.skip_level is None and not self.cta:
            self.aims.append(text)
            return None
        if not self.live():
            return None
        self.n += 1
        sid = '%s-2014-%04d' % (self.subj, self.n)
        parent = self.pending.get(depth - 1) if depth > 0 else None
        ks, yrs = self.stage
        self.out.append({'id': sid, 'subj': self.subj, 'ks': ks, 'yrs': list(yrs), 'strand': self.strand,
                         'text': text, 'parent': parent, 'kind': 'sub' if parent else 'cd', 'stat': True})
        return sid


def parse(subj, body):
    p = Parser(subj)
    p.feed(body)
    p.close()
    return p.out, p.aims

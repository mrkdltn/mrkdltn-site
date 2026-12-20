#!/usr/bin/env python3
"""Verbatim: the names scan on every file the monthly refresh writes, before anything is committed.

The corpus is name-stripped when it is parsed (parse-audit.md) and checked again by check_new.py before it reaches
the bucket. This is a third check, on what would be published: every string in every output file (each phrase in the
search table, each example sentence, every cell of every CSV, every key and value of every JSON file) is scanned for

  urn            a six- or seven-digit number that is a URN in the full GIAS extract
  detector       parse.detect, the residual-name detector of the audit: titles, roles, inspector designations, known
                 given names before a capitalised word, role labels (capitalised pairs, bigram and bigram_start,
                 are accepted as a class under the rule Mark accepted on 26 November 2026, as in check_new.py)
  group_word     capitalised runs ending in Federation, Partnership, Alliance and similar (check_new.GROUP_WORD)
  trust_sentence Ofsted's fixed trust sentence naming anything but a placeholder
  gias_group     any trust, federation or sponsor name in GIAS (two words or more; dioceses kept by design)
  school         any school's GIAS name of two words or more, written as a name (each word capitalised but
                 connectives); in lower-case strings (the phrase table), any school name of three words or more
                 with a level or denomination word, since "forest school" or "first steps" is an ordinary phrase
  head           any head teacher's full name as GIAS gives it, for every school in England

Matching is on whole words. In a sentence a name counts where it is written as a name; in the lower-case phrase
table (whose phrases are each used in 10 reports or more) case is gone, so it counts in any case. A hit is accepted only if its class and string are in ACCEPTED (keyed hashes of strings read by eye and
kept by design, with the reason). Anything else fails, and the refresh commits nothing.

The output names files, classes and hashes only, never a string, because the job's log may be public. --show
prints the strings too, for reading on a trusted machine.

  python3 scripts/language/scan_names.py DIR [DIR ...] --gias-dir GIAS [--show]
"""
import argparse, collections, csv, glob, gzip, io, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check_new as C  # noqa: E402
import parse as P  # noqa: E402

ACCEPTED_FILE = os.path.join(HERE, 'scan_names_accepted.json')
ALWAYS_ACCEPTED = C.ALWAYS_ACCEPTED
NUMBER = re.compile(r'(?<![\d.,])\d{6,7}(?![\d])')


def load_gias(gias_dir):
    """(urns, groups, heads, schools) from the newest full GIAS extract."""
    files = sorted(glob.glob(os.path.join(gias_dir or '', 'edubase_*.csv')))
    if not files:
        return None
    urns, groups, heads, schools = set(), set(), set(), set()
    for r in csv.DictReader(open(files[-1], encoding='cp1252', errors='replace')):
        urns.add(r['URN'].strip())
        for c in ('Trusts (name)', 'Federations (name)', 'SchoolSponsors (name)'):
            v = (r.get(c) or '').strip()
            if (v and v.lower() not in ('not applicable', 'not in a federation') and len(C.toks(v)) >= 2
                    and not re.match(r'(?i)(?:the )?(?:arch)?diocese\b', v)):
                groups.add(v)
        f, l = (r.get('HeadFirstName') or '').strip(), (r.get('HeadLastName') or '').strip()
        if len(f) > 1 and len(l) > 1 and not NO_HEAD & set(C.toks(f'{f} {l}')):
            heads.add(f'{f} {l}')
        n = (r.get('EstablishmentName') or '').strip()
        if len(C.toks(n)) >= 2:
            schools.add(n)
    return urns, groups, heads, schools


CONNECTIVES = {'of', 'and', 'the', '&', 'for', 'de', 'la', 'le', 'in', 'on', 'upon', 'by', 'with', 'at', 'a'}
NO_HEAD = {'not', 'available', 'vacant', 'acting', 'interim', 'n/a', 'tbc', 'unknown', 'head', 'headteacher'}


class Names:
    """Find any of many names (two words or more) in a text by whole words, ignoring case; with cased=True, only where
    the text writes every word of the name but connectives with a capital, as a name is written."""

    def __init__(self, names):
        self.by_two = collections.defaultdict(set)
        for n in names:
            t = tuple(C.toks(n))
            if len(t) >= 2:
                self.by_two[t[:2]].add(t)

    def find(self, text, cased=False):
        words = C.TOKEN.findall(text)
        low = [w.lower().replace('’', "'") for w in words]
        out = set()
        for i in range(len(low) - 1):
            for cand in self.by_two.get((low[i], low[i + 1]), ()):
                if tuple(low[i:i + len(cand)]) != cand:
                    continue
                if cased and not all(w[0].isupper() or w.lower() in CONNECTIVES for w in words[i:i + len(cand)]):
                    continue
                out.add(' '.join(cand))
        return out


class Scanner:
    def __init__(self, gias, places=frozenset(), given=None):
        self.urns, groups, heads, schools = gias
        self.places, self.given = places, given
        self.groups, self.heads, self.schools = Names(groups), Names(heads), Names(schools)
        # in lower-case strings (the phrase table, phrase columns of the CSVs) only school names that cannot be an
        # ordinary phrase: three words or more with a level or denomination word, as check_new.py's other_school
        self.schools_lc = Names({n for n in schools if len(C.toks(n)) >= 3 and C.LEVEL & set(C.toks(n))})
        self.seen = {}

    def hits(self, s):
        """[(class, string)] for one string."""
        if s in self.seen:
            return self.seen[s]
        out = []
        for m in NUMBER.finditer(s):
            if m.group(0) in self.urns:
                out.append(('urn', m.group(0)))
        cased = bool(re.search(r'[A-Z]', s))
        if cased:          # sentences: the audit's pattern checks, and names only where written as names
            out += [(k, x) for k, x in P.detect(s, self.places, self.given)]
            for m in C.TRUST_SENTENCE.finditer(s):
                x = m.group(1).strip()
                rest = re.findall(r"[A-Z][\w'’&-]*", re.sub(r"\[[a-z ]+\]", ' ', x))
                if not C.TRUST_GENERIC.match(x) and any(w not in C.GENERIC_START and w != 'St' for w in rest):
                    out.append(('trust_sentence', x))
            for m in C.GROUP_WORD.finditer(s):
                run = m.group(1).split()
                while run and (run[0] in C.GENERIC_START or run[0].islower()):
                    run = run[1:]
                if len(run) >= 2 and not run[0].startswith('['):
                    out.append(('group_word', ' '.join(run)))
            out += [('school', x) for x in sorted(self.schools.find(s, cased=True))]
        else:
            out += [('school', x) for x in sorted(self.schools_lc.find(s))]
        out += [('gias_group', x) for x in sorted(self.groups.find(s, cased=cased))]
        out += [('head', x) for x in sorted(self.heads.find(s, cased=cased))]
        self.seen[s] = out
        return out


def strings(path):
    """Every string in a JSON or CSV file (gzipped or not): JSON keys and values, CSV cells."""
    op = gzip.open if path.endswith('.gz') else open
    with op(path, 'rt', encoding='utf-8') as fh:
        raw = fh.read()
    name = path[:-3] if path.endswith('.gz') else path
    if name.endswith('.json'):
        stack = [json.loads(raw)]
        while stack:
            x = stack.pop()
            if isinstance(x, str):
                yield x
            elif isinstance(x, dict):
                for k, v in x.items():
                    yield str(k)
                    stack.append(v)
            elif isinstance(x, list):
                stack.extend(x)
    elif name.endswith('.csv'):
        for row in csv.reader(io.StringIO(raw)):
            yield from row
    else:
        yield raw


def files_in(dirs):
    out = []
    for d in dirs:
        if os.path.isfile(d):
            out.append(d)
            continue
        for p in sorted(glob.glob(os.path.join(d, '**', '*'), recursive=True)):
            if os.path.isfile(p) and re.search(r'\.(?:json|csv|txt|md|html)(?:\.gz)?$', p):
                out.append(p)
    return out


def load_accepted(path=ACCEPTED_FILE):
    if not os.path.exists(path):
        return {}
    return {c: {e['hash'] for e in v} for c, v in json.load(open(path, encoding='utf-8'))['classes'].items()}


def scan(dirs, scanner, accepted=None):
    """{file: [(class, string)]} of the hits not accepted, and a Counter of all hits by class."""
    accepted = load_accepted() if accepted is None else accepted
    failing, per = {}, collections.Counter()
    for p in files_in(dirs):
        bad = set()
        for s in strings(p):
            for c, x in scanner.hits(s):
                per[c] += 1
                if c in ALWAYS_ACCEPTED or C.key(c, x) in accepted.get(c, ()):
                    continue
                bad.add((c, x))
        if bad:
            failing[p] = sorted(bad)
    return failing, per


def make_scanner(gias_dir, require=True):
    gias = load_gias(gias_dir)
    if gias is None:
        if require:
            sys.exit(f'no full GIAS extract in {gias_dir}: the names scan cannot run, so nothing is committed')
        return None
    try:
        _, _, _, _, places = P.load_reference()
    except FileNotFoundError:
        places = frozenset()
    return Scanner(gias, places, P.GIVEN - P.GIVEN_AMBIGUOUS)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('dirs', nargs='+')
    ap.add_argument('--gias-dir', default=P.GIAS_DIR)
    ap.add_argument('--show', action='store_true', help='print the strings (trusted machine only)')
    a = ap.parse_args(argv)
    sc = make_scanner(a.gias_dir)
    failing, per = scan(a.dirs, sc)
    n = len(files_in(a.dirs))
    print(f'names scan: {n} files; hits by class (accepted classes included): {dict(sorted(per.items()))}')
    for p, bad in failing.items():
        print(f'  NOT ACCEPTED {os.path.relpath(p)}: ' + ', '.join(
            f'{c} #{C.key(c, x)}' + (f' "{x}"' if a.show else '') for c, x in bad))
    if failing:
        sys.exit(f'names scan failed in {len(failing)} files: nothing may be committed')
    print('names scan passed')


if __name__ == '__main__':
    main()

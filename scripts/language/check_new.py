#!/usr/bin/env python3
"""Report Language: name checks on parsed reports, run by the corpus job before anything is uploaded.

Three checks, each the automatic form of one in docs/report-language/parse-audit.md:
  detector       the residual-name detector (parse.detect): titles, roles, inspector designations, known given
                 names, role labels, and capitalised pairs (bigram, bigram_start)
  adjacency      a word of the school's own name directly after "[the school]" (tail), "[the school] Trust" or
                 "Federation" (placeholder_group), or the school's own name left whole (own_name)
  sweep          federation, trust and sponsor names from the full GIAS extract (gias_group); the school's current
                 head as GIAS names them (head_name); other schools' GIAS names with a level or denomination word
                 (other_school); capitalised runs ending in Federation, Partnership, Alliance and similar
                 (group_word); and Ofsted's fixed trust sentence naming something other than a placeholder
                 (trust_sentence)

Each hit has a class and a string. Capitalised pairs (bigram, bigram_start) are accepted as a class: the audit read
every one and Mark accepted what they are (public figures, programmes, places). Every other hit is accepted only if
the same class and string occur in the full corpus at the last full run (the baseline, stored as keyed hashes in
meta.json), where they were read by eye and kept by design (a national programme, a cathedral). Anything else fails.

  --all --write-baseline FILE    full run: check every parsed report, write the baseline; fail on classes that the
                                 audit left at zero (FULL_ZERO)
  --urn-file FILE --baseline FILE  daily run: check only these reports against the baseline

Output names only URNs, classes and hashes, never a string from a report: the job's logs may be public.
"""
import argparse, collections, csv, glob, hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import parse as P  # noqa: E402

ALWAYS_ACCEPTED = {'bigram', 'bigram_start'}
# classes the audit of 28 November 2026 left at zero across the whole corpus: a full run fails on any of them
FULL_ZERO = {'title', 'inspector', 'role', 'given', 'label', 'tail', 'placeholder_group', 'head_name'}

LEVEL = {'primary', 'infant', 'infants', 'junior', 'nursery', 'high', 'secondary', 'grammar', 'middle', 'first',
         'catholic', 'methodist', 'cofe', 'ce', 'rc', 'c', 'e', 'church', 'england', 'academy', 'college'}
GROUP_WORD = re.compile(
    r"((?:(?:[A-Z][\w'’&.-]*|of|and|&|the|for)\s+){0,6}?[A-Z][\w'’&.-]*\s+"
    r"(?:Federation|Partnership|Alliance|Collaborative|Collaboration|Learning Community|Consortium|"
    r"(?:Education|Learning|Schools|Academy|Academies) Group|(?:Schools|Learning|Education|Teaching School) Network))\b")
GENERIC_START = {'The', 'This', 'A', 'An', 'Our', 'Their', 'Its', 'Each', 'Every', 'Local', 'New', 'Wider', 'Strong',
                 'Close', 'Effective', 'In', 'As', 'With', 'Through', 'By', 'Within', 'Across'}
TRUST_SENTENCE = re.compile(r"This school is part of (.{1,160}?), which means")
TRUST_GENERIC = re.compile(r"(?i)^(?:a|an|the|one)\s+(?:[\w-]+\s+){0,3}(?:trust|federation|group|partnership)s?$")
TOKEN = re.compile(r"[^\W_]+(?:['’][^\W_]+)*")


def key(cls, s):
    return hashlib.blake2b(f'{cls}\x00{" ".join(s.lower().split())}'.encode('utf-8'),
                           key=b'report-language-check-v1', digest_size=8).hexdigest()


def toks(s):
    return [w.lower().replace('’', "'") for w in TOKEN.findall(s)]


class Phrases:
    """Find any of many word sequences (two words or more) in a text, by tokens (lower case)."""

    def __init__(self, names):
        self.by_two = collections.defaultdict(set)
        for n in names:
            t = tuple(toks(n))
            if len(t) >= 2:
                self.by_two[t[:2]].add(t)

    def find(self, text):
        tt = toks(text)
        out = set()
        for i in range(len(tt) - 1):
            for cand in self.by_two.get((tt[i], tt[i + 1]), ()):
                if tuple(tt[i:i + len(cand)]) == cand:
                    out.add(' '.join(cand))
        return out


def load_gias(gias_dir):
    """(groups, heads, schools) from the newest full GIAS extract: group names; URN -> head's name; URN -> name."""
    files = sorted(glob.glob(os.path.join(gias_dir or '', 'edubase_*.csv')))
    if not files:
        return None
    groups, heads, schools = set(), {}, {}
    for r in csv.DictReader(open(files[-1], encoding='cp1252', errors='replace')):
        for c in ('Trusts (name)', 'Federations (name)', 'SchoolSponsors (name)'):
            v = (r.get(c) or '').strip()
            # dioceses are kept by design (parse-audit.md), as sponsors and as places
            if (v and v.lower() not in ('not applicable', 'not in a federation') and len(toks(v)) >= 2
                    and not re.match(r'(?i)(?:the )?(?:arch)?diocese\b', v)):
                groups.add(v)
        f, l = (r.get('HeadFirstName') or '').strip(), (r.get('HeadLastName') or '').strip()
        if len(f) > 1 and len(l) > 1:
            heads[r['URN']] = f'{f} {l}'
        schools[r['URN']] = (r.get('EstablishmentName') or '').strip()
    return groups, heads, schools


class Checker:
    def __init__(self, names, places, given, gias=None):
        """names: URN -> the school's own names; places: place tokens; given: given names (parse.GIVEN or wider)."""
        self.names, self.places, self.given = names, places, given
        self.gias = gias
        if gias:
            groups, self.heads, schools = gias
            self.groups = Phrases(groups)
            other = {n for n in schools.values() if len(toks(n)) >= 3 and LEVEL & set(toks(n))}
            self.other = Phrases(other)
            self.school_of = schools

    def hits(self, urn, text):
        """[(class, string)] for one report's parsed text."""
        out = [(k, s) for k, s in P.detect(text, self.places, self.given)]
        own = set(self.names.get(urn, ()))
        if self.gias and self.school_of.get(urn):
            own.add(self.school_of[urn])
        own_words = {w for n in own for w in re.findall(r"[A-Z][\w'’&.-]*", n)}
        for m in re.finditer(r"\[the school\]\s+([A-Z][\w'’&.-]*)", text):
            if m.group(1) in own_words and m.group(1) not in ('Trust', 'Federation'):
                out.append(('tail', m.group(0)))
        for m in re.finditer(r"\[the school\]\s+(?:Trust|Federation|Partnership|Alliance|Collaborative|Collaboration)\b", text):
            out.append(('placeholder_group', m.group(0)))
        low = ' '.join(toks(text))
        for n in own:
            t = ' '.join(toks(n))
            if len(t) >= 6 and re.search(r'(?<![\w\'])' + re.escape(t) + r'(?![\w\'])', low):
                out.append(('own_name', n))
        for m in TRUST_SENTENCE.finditer(text):
            x = m.group(1).strip()
            rest = re.findall(r"[A-Z][\w'’&-]*", re.sub(r"\[[a-z ]+\]", ' ', x))
            if not TRUST_GENERIC.match(x) and any(w not in GENERIC_START and w != 'St' for w in rest):
                out.append(('trust_sentence', x))
        for m in GROUP_WORD.finditer(text):
            run = m.group(1).split()
            while run and (run[0] in GENERIC_START or run[0].islower()):
                run = run[1:]
            if len(run) >= 2 and not run[0].startswith('['):
                out.append(('group_word', ' '.join(run)))
        if self.gias:
            for g in sorted(self.groups.find(text)):
                out.append(('gias_group', g))
            h = self.heads.get(urn)
            if h and re.search(r'(?<![\w-])' + re.escape(h) + r'(?![\w-])', text):
                out.append(('head_name', h))
            mine = ' '.join(toks(self.school_of.get(urn, '')))
            for o in sorted(self.other.find(text)):
                if o != mine:
                    out.append(('other_school', o))
        return out


def baseline_from(hits_by_urn):
    b = collections.defaultdict(set)
    for hits in hits_by_urn.values():
        for c, s in hits:
            if c not in ALWAYS_ACCEPTED:
                b[c].add(key(c, s))
    return {c: sorted(v) for c, v in sorted(b.items())}


def unaccepted(hits, baseline):
    """The hits neither always accepted nor in the baseline."""
    return [(c, s) for c, s in hits if c not in ALWAYS_ACCEPTED and key(c, s) not in set(baseline.get(c, ()))]


def report(hits_by_urn, failing):
    per = collections.Counter(c for hits in hits_by_urn.values() for c, _ in hits)
    print(f'checked {len(hits_by_urn)} reports; hits by class: {dict(sorted(per.items()))}')
    for u, bad in sorted(failing.items()):
        print(f'  NOT ACCEPTED urn {u}: ' + ', '.join(f'{c} #{key(c, s)}' for c, s in bad))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', required=True)
    ap.add_argument('--gias-dir', default=P.GIAS_DIR)
    ap.add_argument('--require-gias', action='store_true', help='fail if there is no full GIAS extract')
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument('--all', action='store_true')
    g.add_argument('--urn-file')
    ap.add_argument('--write-baseline', help='full run: write the baseline (JSON) here')
    ap.add_argument('--baseline', help='daily run: the baseline from the last full run (JSON, or meta.json)')
    ap.add_argument('--context', help="parse.py's corpus context, for the corpus's given names in the detector")
    a = ap.parse_args()
    _, _, names, _, places = P.load_reference()
    gias = load_gias(a.gias_dir)
    if gias is None:
        if a.require_gias:
            sys.exit(f'no full GIAS extract in {a.gias_dir}')
        print('no full GIAS extract: the GIAS sweep is skipped', file=sys.stderr)
    given = P.GIVEN - P.GIVEN_AMBIGUOUS
    if a.context:
        given = P.GivenSet(P.GIVEN, P.load_context(a.context)['given'], P.GIVEN_AMBIGUOUS)
    ch = Checker(names, places, given, gias)
    if a.all:
        idx = list(csv.DictReader(open(os.path.join(a.data, 'parsed', 'index.csv'), newline='')))
        urns = [r['urn'] for r in idx if r['status'] == 'parsed']
    else:
        urns = [l.strip() for l in open(a.urn_file) if l.strip()]
    hits = {}
    for u in urns:
        p = os.path.join(a.data, 'parsed', u + '.json')
        if os.path.exists(p):   # a document that is not a report card has no parsed file
            hits[u] = ch.hits(u, P.section_text(json.load(open(p))))
    if a.all:
        failing = {u: [(c, s) for c, s in h if c in FULL_ZERO] for u, h in hits.items()}
        failing = {u: f for u, f in failing.items() if f}
        report(hits, failing)
        if a.write_baseline:
            json.dump({'gias': gias is not None, 'classes': baseline_from(hits)}, open(a.write_baseline, 'w'), indent=0)
        if failing:
            sys.exit(f'{len(failing)} reports have hits in classes the audit left at zero: fix the parser, re-audit')
        return
    if not a.baseline or not os.path.exists(a.baseline):
        sys.exit('no baseline: run a full refresh first')
    b = json.load(open(a.baseline))
    b = b.get('check_baseline', b)
    if gias is not None and not b.get('gias'):
        print('the baseline was made without GIAS: GIAS classes are checked against an empty baseline', file=sys.stderr)
    failing = {u: unaccepted(h, b['classes']) for u, h in hits.items()}
    failing = {u: f for u, f in failing.items() if f}
    report(hits, failing)
    if failing:
        sys.exit(f'{len(failing)} new reports have name-check hits the full corpus does not accept: nothing uploaded. '
                 'Read them on a machine with the raw text (parse.py --urn URN), fix the parser and run a full refresh.')


if __name__ == '__main__':
    main()

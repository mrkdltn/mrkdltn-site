#!/usr/bin/env python3
"""Synthetic cases for the monthly Verbatim refresh: refresh.py's months and cut-off, the names scan (scan_names.py),
the search tables with other periods (build_search.py) and the figures written into the static pages (build_page.py).
Run: python3 -m pytest -q scripts/language

Every school, trust, place and person here is invented."""
import csv, gzip, json, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_page as BP  # noqa: E402
import build_search as BS  # noqa: E402
import refresh as R  # noqa: E402
import scan_names as SN  # noqa: E402

COUNTS_28NOV = {'2025-11': 124, '2025-12': 88, '2026-01': 455, '2026-02': 327, '2026-03': 400, '2026-04': 382,
                '2026-05': 385, '2026-06': 734, '2026-07': 327, '2026-09': 679, '2026-10': 372, '2026-11': 8}


class Months(unittest.TestCase):
    def test_reproduces_the_months_of_28_november(self):
        g = R.month_groups(COUNTS_28NOV, R.month_before('2026-11'))
        self.assertEqual(['+'.join(x) for x in g], ['2025-11', '2025-12+2026-01', '2026-02', '2026-03', '2026-04',
                                                    '2026-05', '2026-06', '2026-07', '2026-09', '2026-10'])

    def test_a_thin_last_month_joins_the_one_before(self):
        g = R.month_groups(COUNTS_28NOV, '2026-11')     # a cut-off in December: November has 8 reports so far
        self.assertEqual(['+'.join(x) for x in g][-3:], ['2026-07', '2026-09', '2026-10+2026-11'])
        self.assertEqual(sum(len(x) for x in g), 12)

    def test_a_thin_month_joins_the_next(self):
        g = R.month_groups({'2026-01': 50, '2026-02': 40, '2026-03': 200, '2026-04': 300}, '2026-04')
        self.assertEqual(['+'.join(x) for x in g], ['2026-01+2026-02+2026-03', '2026-04'])

    def test_month_before(self):
        self.assertEqual(R.month_before('2027-01'), '2026-12')
        self.assertEqual(R.month_before('2026-12'), '2026-11')

    def test_cutoff_order(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'manifest.jsonl'), 'w') as f:
                f.write(json.dumps({'urn': '1', 'fetched': '2026-12-02T07:00:00+00:00'}) + '\n')
            self.assertEqual(R.cutoff_of(d), '2026-12-02')
            json.dump({'last_run_at': '2026-12-03T05:51:00+00:00'}, open(os.path.join(d, 'meta.json'), 'w'))
            self.assertEqual(R.cutoff_of(d), '2026-12-03')
            self.assertEqual(R.cutoff_of(d, '2026-11-28'), '2026-11-28')

    def test_period_words(self):
        self.assertEqual(BP.period_words('2026-10+2026-11'), 'October and November 2026')
        self.assertEqual(BP.period_words('2025-12+2026-01'), 'December 2025 and January 2026')
        self.assertEqual(BP.period_words('2026-10+2026-11+2026-12'), 'October to December 2026')
        self.assertEqual(BP.period_words('2026-03'), 'March 2026')


class Drift(unittest.TestCase):
    def row(self, phrase, comp, reading):
        return {'run': 'Primary and secondary', 'area': 'Inclusion', 'comparison': comp, 'phrase': phrase, 'reading': reading}

    def test_a_quoted_phrase_that_stops_leaning_is_reported(self):
        old = [self.row('typically', 'Strong standard v Expected standard', 'leans towards Expected standard')]
        new = [self.row('typically', 'Strong standard v Expected standard', '')]
        d = {x['phrase']: x for x in R.drift(old, new)}
        self.assertIs(d['typically']['holds'], False)
        d = {x['phrase']: x for x in R.drift(old, old)}
        self.assertIs(d['typically']['holds'], True)
        self.assertIsNone(d['lack']['holds'])      # not counted on either date

    def test_a_stop_word_phrase_counts_through_the_phrases_it_begins(self):
        old = [self.row('do not always', 'Expected standard v Needs attention', 'leans towards Needs attention')]
        d = {x['phrase']: x for x in R.drift(old, old)}
        self.assertEqual(d['do not']['cells_now'], 1)


GIAS_COLS = ['URN', 'EstablishmentName', 'Trusts (name)', 'Federations (name)', 'SchoolSponsors (name)', 'HeadFirstName',
             'HeadLastName']
GIAS_ROWS = [['999991', 'Quillbrook Meadow Primary School', 'Larkspur Vale Learning Trust', 'Not applicable', '', 'Orla', 'Quenby'],
             ['999992', 'Forest School', 'Not applicable', 'Fenwick Federation of Schools', '', 'Not', 'Available'],
             ['999993', 'Holloway Brook Catholic Primary School', 'Not applicable', 'Not in a federation',
              'Diocese of Imaginaryton', 'Tamsin', 'Yarrowby']]


class NamesScan(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        with open(os.path.join(cls.tmp.name, 'edubase_20261201.csv'), 'w', encoding='cp1252', newline='') as f:
            w = csv.writer(f)
            w.writerow(GIAS_COLS)
            w.writerows(GIAS_ROWS)
        cls.sc = SN.Scanner(SN.load_gias(cls.tmp.name), frozenset({'Imaginaryton'}), None)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def classes(self, s):
        return sorted({c for c, _ in self.sc.hits(s)})

    def test_clean_sentence(self):
        self.assertEqual(self.classes('Pupils enjoy weekly forest school sessions and read widely.'), [])
        self.assertEqual(self.classes('Leaders at [the trust] check the curriculum.'), [])

    def test_finds_each_kind_of_name(self):
        self.assertIn('urn', self.classes('Reference 999991 appears here.'))
        self.assertEqual(self.classes('Reference 123456 is not a school.'), [])
        self.assertIn('school', self.classes('Pupils visit Holloway Brook Catholic Primary School each week.'))
        self.assertIn('head', self.classes('The headteacher, Orla Quenby, leads well.'))
        self.assertIn('gias_group', self.classes('The school is part of the Larkspur Vale Learning Trust.'))
        self.assertIn('gias_group', self.classes('It joined Fenwick Federation of Schools in 2024.'))
        self.assertIn('group_word', self.classes('Staff work with the Brackenmoor Teaching Partnership.'))
        self.assertIn('title', self.classes('Mrs Quenby leads the school.'))

    def test_case_and_ordinary_phrases(self):
        # a school's name written as an ordinary phrase is not a name in a sentence ...
        self.assertEqual(self.classes('The forest school area is well used.'), [])
        # ... but it is when written as a name
        self.assertIn('school', self.classes('Pupils visit Forest School each week.'))
        # in the lower-case phrase table only names that cannot be ordinary phrases count
        self.assertEqual(self.classes('forest school'), [])
        self.assertIn('school', self.classes('holloway brook catholic primary school'))
        self.assertIn('head', self.classes('orla quenby'))

    def test_placeholder_heads_and_dioceses_are_not_names(self):
        self.assertEqual(self.classes('This information is not available.'), [])
        self.assertEqual(self.classes('The Diocese of Imaginaryton supports leaders.'), [])

    def test_scans_every_file_and_honours_the_accepted_list(self):
        with tempfile.TemporaryDirectory() as d:
            with gzip.open(os.path.join(d, 'phrases.json.gz'), 'wt', encoding='utf-8') as f:
                json.dump({'read widely': [1], 'orla quenby': [2]}, f)        # a name as a key
            with open(os.path.join(d, 'table.csv'), 'w', encoding='utf-8') as f:
                f.write('phrase,z\nwell sequenced,3.4\n')
            with gzip.open(os.path.join(d, 'snippets.json.gz'), 'wt', encoding='utf-8') as f:
                json.dump([['Pupils visit Forest School each week.', 0, 1, 2, 3]], f)
            failing, _ = SN.scan([d], self.sc, accepted={})
            self.assertEqual(sorted(os.path.basename(p) for p in failing), ['phrases.json.gz', 'snippets.json.gz'])
            ok = {'school': {SN.C.key('school', 'forest school')}, 'head': {SN.C.key('head', 'orla quenby')}}
            failing, _ = SN.scan([d], self.sc, accepted=ok)
            self.assertEqual(failing, {})

    def test_no_gias_fails_closed(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(SystemExit):
                SN.make_scanner(d)


class SearchPeriods(unittest.TestCase):
    def test_counts_follow_the_periods_given(self):
        sent = {'text': 'Pupils read widely.', 'segments': [['pupils', 'read', 'widely']]}
        reps = [{'phase': 0, 'period': i % 3, 'low': 2, 'secs': {'inclusion': (2, [sent])}} for i in range(30)]
        with tempfile.TemporaryDirectory() as d:
            rep = BS.build(reports=reps, periods=['2026-10', '2026-11', '2026-12+2027-01'], out=d, built='2027-01-04')
            meta = json.load(open(os.path.join(d, 'meta.json')))
            table = json.load(gzip.open(os.path.join(d, 'phrases.json.gz'), 'rt'))
        self.assertEqual(meta['built'], '2027-01-04')
        self.assertEqual(meta['den']['inclusion']['period'], [10, 10, 10])
        rec = table['read widely'][0][str(BS.SCOPES.index('inclusion'))]
        self.assertEqual(len(rec), 1 + 5 + 5 + 3)
        self.assertEqual(rec[-3:], [10, 10, 10])
        self.assertEqual(rep['phrases'], len(table))


class Stamp(unittest.TestCase):
    def test_writes_marked_figures_and_refuses_unknown_keys(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, 'page.html')
            open(p, 'w').write('<p>All <!--vb:reports-->4,281<!--/vb:reports--> report cards to '
                               '<!--vb:cutoff-->28 November 2026<!--/vb:cutoff-->.</p>')
            ch = BP.stamp({'reports': '4,402', 'cutoff': '3 December 2026'}, [p])
            self.assertEqual(ch, {p: ['reports', 'cutoff']})
            self.assertIn('<!--vb:reports-->4,402<!--/vb:reports-->', open(p).read())
            self.assertEqual(BP.stamp({'reports': '4,402', 'cutoff': '3 December 2026'}, [p]), {})
            with self.assertRaises(SystemExit):
                BP.stamp({'reports': '1'}, [p])

    def test_every_marker_in_the_site_has_a_figure(self):
        figs = BP.figures(BP.corpus(), BP.themes())
        BP.stamp(figs, write=False)          # raises if a page marks a figure the data does not give


if __name__ == '__main__':
    unittest.main()

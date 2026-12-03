#!/usr/bin/env python3
"""Synthetic cases for the incremental corpus job: check_new.py, backfill.py's change detection and verification,
parse.py's corpus context and index merge, and upload_r2.py's guard and local-bucket dry run.
Run: python3 -m pytest -q scripts/language

Every school, trust, place and person here is invented."""
import csv, gzip, json, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backfill as B  # noqa: E402
import check_new as C  # noqa: E402
import parse as P  # noqa: E402
import upload_r2 as U  # noqa: E402

URN = '999991'
GIAS = ({'Larkspur Vale Learning Trust', 'Fenwick Federation of Schools'},
        {URN: 'Orla Quenby'},
        {URN: 'Quillbrook Meadow Primary School', '999992': 'Holloway Brook Catholic Primary School'})


def checker(gias=GIAS):
    return C.Checker({URN: {'Quillbrook Meadow Primary School'}}, {'Imaginaryton'}, P.GIVEN - P.GIVEN_AMBIGUOUS, gias)


def classes(text, gias=GIAS):
    return sorted({c for c, _ in checker(gias).hits(URN, text)})


class NameChecks(unittest.TestCase):
    def test_clean_text_has_no_hits(self):
        self.assertEqual(classes('Pupils at [the school] read widely. Leaders at [the trust] check the curriculum.'), [])

    def test_tail_beside_placeholder(self):
        self.assertIn('tail', classes('Pupils at [the school] Primary enjoy reading.'))
        self.assertNotIn('tail', classes('Pupils at [the school] Pupils enjoy reading.'))

    def test_placeholder_group(self):
        self.assertIn('placeholder_group', classes('The school joined [the school] Federation last year.'))

    def test_own_name_left_whole(self):
        self.assertIn('own_name', classes('Staff at quillbrook meadow primary school are proud.'))

    def test_detector_title_and_given(self):
        c = classes('The headteacher, Mrs Quenby, leads well. Sarah Fenwickson runs the library.')
        self.assertIn('title', c)
        self.assertIn('given', c)

    def test_sweep_gias_group_head_and_other_school(self):
        c = classes('The school works with the Larkspur Vale Learning Trust. Orla Quenby leads it. Pupils visit '
                    'Holloway Brook Catholic Primary School.')
        self.assertTrue({'gias_group', 'head_name', 'other_school'} <= set(c))
        self.assertNotIn('gias_group', classes('The school works with the Larkspur Vale Learning Trust.', gias=None))

    def test_group_word_and_trust_sentence(self):
        self.assertIn('group_word', classes('Staff train with the Brackenford Schools Partnership each term.'))
        self.assertNotIn('group_word', classes('Staff value close partnership working with the Local Partnership.'))
        self.assertIn('trust_sentence', classes('This school is part of Brackenford Learning, which means other people'))
        self.assertNotIn('trust_sentence', classes('This school is part of [the trust], which means other people'))
        self.assertNotIn('trust_sentence', classes('This school is part of a multi-academy trust, which means other'))

    def test_acceptance_against_baseline(self):
        hits = checker().hits(URN, 'Staff train with the Brackenford Schools Partnership. Pupils enjoy Quillon Day.')
        self.assertEqual([c for c, _ in C.unaccepted(hits, {})], ['group_word'])   # bigrams always accepted
        base = C.baseline_from({URN: hits})
        self.assertEqual(C.unaccepted(hits, base), [])
        other = checker().hits(URN, 'Staff train with the Ravelstone Schools Partnership.')
        self.assertEqual(len(C.unaccepted(other, base)), 1)   # same class, a string the full corpus never had

    def test_hash_hides_the_string(self):
        k = C.key('group_word', 'Brackenford Schools Partnership')
        self.assertNotIn('Brackenford', k)
        self.assertEqual(k, C.key('group_word', 'brackenford  schools partnership'))


class ChangeDetection(unittest.TestCase):
    rec = {'urn': URN, 'insp_date': '2026-01-10', 'pub': '2026-02-20', 'from': 'MI', 'pdf': 'https://x/1'}

    def t(self, **kw):
        return dict({'urn': URN, 'insp_date': '2026-01-10', 'pub': '2026-02-20', 'from': 'MI', 'pdf': ''}, **kw)

    def test_new_unchanged_and_changed(self):
        self.assertEqual(B.needs_fetch(self.t(), None), 'new')
        self.assertIsNone(B.needs_fetch(self.t(), self.rec))
        self.assertEqual(B.needs_fetch(self.t(insp_date='2026-05-01'), self.rec), 'later inspection')
        self.assertEqual(B.needs_fetch(self.t(pub='2026-03-01'), self.rec), 'new publication date')
        self.assertEqual(B.needs_fetch(self.t(**{'from': 'daily', 'pdf': 'https://x/2', 'pub': '2026-02-21'}), self.rec),
                         'new PDF address')
        # the same report, now listed by the daily reader at the same address: not re-read
        self.assertIsNone(B.needs_fetch(self.t(**{'from': 'daily', 'pdf': 'https://x/1', 'pub': '2026-02-21'}), self.rec))


PDF_TEXT = """Quillbrook Meadow Primary School
Unique reference number (URN): {urn}
Inspection report: 10 January 2026
Inclusion Strong standard
Curriculum and teaching Expected standard
Achievement Expected standard
Leadership and governance Expected standard
Safeguarding standards met
"""
MI = {'urn': URN, 'f_start': '2026-01-10', 'g_inc': 'Strong standard', 'g_ct': 'Expected standard',
      'g_ach': 'Expected standard', 'g_lg': 'Expected standard', 'g_sg': 'Met'}


class Verification(unittest.TestCase):
    t = {'urn': URN, 'insp_date': '2026-01-10', 'pdf': 'https://files.example/1', 'phase': 'Primary'}

    def run_fetch(self, docs, mi=MI):
        docs = list(docs)
        return B.fetch_verified(self.t, mi, get=lambda url, binary: docs.pop(0).encode(),
                                extract=lambda b: (b.decode(), 1), sleep=lambda s: None)

    def test_right_document(self):
        self.assertEqual(B.verify(self.t, PDF_TEXT.format(urn=URN), MI), [])

    def test_wrong_school_then_right(self):
        self.assertEqual(B.verify(self.t, PDF_TEXT.format(urn='999992'), MI)[0][0], 'urn')
        r = self.run_fetch([PDF_TEXT.format(urn='999992'), PDF_TEXT.format(urn=URN)])
        self.assertEqual(r[5], '')
        self.assertIn(URN, r[3])

    def test_wrong_school_every_time_fails(self):
        with self.assertRaises(RuntimeError):
            self.run_fetch([PDF_TEXT.format(urn='999992')] * 3)

    def test_earlier_report_fails(self):
        t = dict(self.t, insp_date='2026-06-01')
        self.assertEqual(B.verify(t, PDF_TEXT.format(urn=URN), None)[0][0], 'date')

    def test_stable_grade_difference_is_kept_with_a_note(self):
        mi = dict(MI, g_inc='Needs attention')
        r = self.run_fetch([PDF_TEXT.format(urn=URN)] * 3, mi)
        self.assertIn('g_inc', r[5])

    def test_changing_grade_difference_fails(self):
        mi = dict(MI, g_inc='Needs attention')
        with self.assertRaises(RuntimeError):
            self.run_fetch([PDF_TEXT.format(urn=URN), PDF_TEXT.format(urn=URN) + ' ', PDF_TEXT.format(urn=URN) + '  '], mi)


class Context(unittest.TestCase):
    def test_given_set_matches_like_the_plain_set(self):
        hashed = {P.ctx_hash('Orlaith')}
        g = P.GivenSet({'Sarah'}, hashed, {'Grace'})
        self.assertIn('Orlaith', g)
        self.assertNotIn('Grace', g)
        self.assertEqual(g.present_in("Pupils thank (Orlaith Quenby) and Sarah-Jane Fenwick."), {'Orlaith'})
        plain = {'Sarah', 'Orlaith'}
        text = 'Pupils thank Orlaith Quenby and Sarah Fenwickson for their work.'
        self.assertEqual(P.scrub(text, given=plain), P.scrub(text, given=P.GivenSet({'Sarah'}, hashed)))

    def test_hashed_threshold(self):
        h = P.HashedThreshold({P.ctx_hash('meadow'): 20, P.ctx_hash('brook'): 19}, 20, {'imaginaryton'})
        self.assertIn('meadow', h)
        self.assertNotIn('brook', h)
        self.assertIn('imaginaryton', h)
        self.assertIn('vale', h | {'vale'})

    def test_context_round_trip(self):
        with tempfile.TemporaryDirectory() as d:
            lines, words, given = P.corpus_counts(['Headteacher: Orlaith Quenby\nPupils read.', 'Pupils read.'])
            p = os.path.join(d, 'state', 'c.json.gz')
            P.save_context(p, lines, words, given, 2, 'v')
            c = P.load_context(p)
            self.assertEqual(c['reports'], 2)
            self.assertEqual(c['lines'][P.ctx_hash('Pupils read.')], 2)
            self.assertNotIn('Quenby', gzip.open(p, 'rt').read())

    def test_parser_version_is_stable(self):
        self.assertEqual(P.parser_version(), P.parser_version())
        self.assertEqual(len(P.parser_version()), 16)


class Upload(unittest.TestCase):
    def test_guard(self):
        for rel in ['text/999991.txt.gz', 'restricted/lead_inspector.csv', 'secrets/inspector.key',
                    'parsed/check.json', 'audit/key.csv']:
            with self.assertRaises(SystemExit):
                U.safe(rel)
        for rel in ['parsed/999991.json', 'parsed/index.csv', 'manifest.jsonl', 'meta.json', 'state/context.json.gz']:
            self.assertEqual(U.safe(rel), rel)

    def _data(self, d, urns, status=None):
        os.makedirs(os.path.join(d, 'parsed'), exist_ok=True)
        os.makedirs(os.path.join(d, 'text'), exist_ok=True)
        open(os.path.join(d, 'text', urns[0] + '.txt.gz'), 'w').write('raw')
        open(os.path.join(d, 'parsed', 'check.json'), 'w').write('{}')
        with open(os.path.join(d, 'manifest.jsonl'), 'w') as f:
            for u in urns:
                f.write(json.dumps({'urn': u}) + '\n')
        with open(os.path.join(d, 'parsed', 'index.csv'), 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=['urn', 'status'])
            w.writeheader()
            for u in urns:
                st = (status or {}).get(u, 'parsed')
                w.writerow({'urn': u, 'status': st})
                if st == 'parsed':
                    open(os.path.join(d, 'parsed', u + '.json'), 'w').write('{}')

    def test_full_then_incremental_dry_run(self):
        with tempfile.TemporaryDirectory() as root:
            bucket, run1, run2 = (os.path.join(root, x) for x in ('bucket', 'run1', 'run2'))
            os.makedirs(os.path.join(bucket, 'v1', 'parsed'))
            open(os.path.join(bucket, 'v1', 'parsed', '999990.json'), 'w').write('{}')   # an old parse, now stale
            # incremental refuses while the bucket has no meta.json
            with self.assertRaises(SystemExit):
                U.main(['pull', '--data', run1, '--local-bucket', bucket])
            self._data(run1, ['999991', '999992'])
            base = os.path.join(root, 'baseline.json')
            json.dump({'gias': True, 'classes': {}}, open(base, 'w'))
            U.main(['push', '--data', run1, '--mode', 'full', '--baseline', base, '--local-bucket', bucket])
            held = sorted(os.listdir(os.path.join(bucket, 'v1', 'parsed')))
            self.assertEqual(held, ['999991.json', '999992.json', 'index.csv'])
            self.assertFalse(os.path.exists(os.path.join(bucket, 'v1', 'text')))
            meta = json.load(open(os.path.join(bucket, 'v1', 'meta.json')))
            self.assertEqual(meta['parser_version'], P.parser_version())
            # incremental: pull state, one report re-read and no longer a report card, one new
            os.makedirs(os.path.join(bucket, 'v1', 'state'))
            open(os.path.join(bucket, 'v1', 'state', 'context.json.gz'), 'w').write('x')
            U.main(['pull', '--data', run2, '--local-bucket', bucket])
            self.assertTrue(os.path.exists(os.path.join(run2, 'parsed', 'index.csv')))
            self._data(run2, ['999991', '999992', '999993'], {'999992': 'not a report card'})
            new = os.path.join(root, 'new.txt')
            open(new, 'w').write('999992\n999993\n')
            U.main(['push', '--data', run2, '--mode', 'incremental', '--urn-file', new, '--local-bucket', bucket])
            held = sorted(os.listdir(os.path.join(bucket, 'v1', 'parsed')))
            self.assertEqual(held, ['999991.json', '999993.json', 'index.csv'])
            meta = json.load(open(os.path.join(bucket, 'v1', 'meta.json')))
            self.assertEqual(meta['last_mode'], 'incremental')
            self.assertIn('check_baseline', meta)   # kept from the full run
            # a changed parser: incremental refuses
            meta['parser_version'] = 'something-else'
            json.dump(meta, open(os.path.join(bucket, 'v1', 'meta.json'), 'w'))
            with self.assertRaises(SystemExit):
                U.main(['pull', '--data', os.path.join(root, 'run3'), '--local-bucket', bucket])


if __name__ == '__main__':
    unittest.main()


class LatestReportPdf(unittest.TestCase):
    def test_full_inspection_label_is_accepted_and_monitoring_is_not(self):
        import backfill
        page = ('<a href="https://files.ofsted.gov.uk/v1/file/111">23 June 2026 : Monitoring visit: ( PDF ) Monitoring visit, pdf - 08 October 2026</a>'
                '<a href="https://files.ofsted.gov.uk/v1/file/222">04 February 2026 : Full inspection: ( PDF ) Full inspection, pdf - 27 March 2026</a>')
        url, _ = backfill.latest_report_pdf(page)
        self.assertEqual(url, 'https://files.ofsted.gov.uk/v1/file/222')
        self.assertEqual(backfill.latest_report_pdf('<a href="https://files.ofsted.gov.uk/v1/file/1">Monitoring visit</a>'), (None, ''))

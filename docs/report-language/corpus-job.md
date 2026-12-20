# Report Language: the corpus job

`.github/workflows/report-language-corpus.yml` builds the name-stripped corpus on GitHub's machines and keeps it in the private R2 bucket `mrkdltn-report-language`, under `v1/`. Raw report text never leaves the runner. No inspector codes are made there (`parse.py --no-codes`).

## What the bucket holds

| Object | What |
| --- | --- |
| `parsed/<urn>.json` | Section text with every name removed |
| `parsed/index.csv` | The internal key: URN, dates, PDF address, checksum, parse warnings |
| `manifest.jsonl` | What was read and when, one line per school |
| `meta.json` | Parser version, last run and mode, counts, and the name-check baseline (keyed hashes only) |
| `state/context.json.gz` | The corpus context for daily runs: hashed line and word counts and hashed given names, no text |

`upload_r2.py` refuses anything else, and always refuses `text/`, `restricted/`, `secrets/` and `check.json`.

## Two modes

**Incremental** runs daily at 07:41 UTC once the branch is merged, and is the default when the workflow is run by hand. It downloads the manifest, index, meta and context; reads only report cards that are new, or whose inspection, PDF address or publication date has changed (a revised PDF, for example); parses only those; checks them; and uploads only them, with the updated index, manifest, context and meta. A quiet day reads nothing and uploads nothing.

**Full** re-reads every report card (about 3.5 hours), re-parses all of them, rebuilds the context and the name-check baseline, replaces every parsed file and deletes parsed files the new run did not make. A push of the workflow file to the `report-language` branch runs a full refresh.

## When to run full

After any change to `parse.py`. The parser version is the first 16 characters of the SHA-256 of `parse.py` itself, so any edit counts, even to a comment. Incremental mode compares it with `meta.json` and stops with "run the workflow with mode full" when they differ, or when the bucket has no `meta.json`. To run one: Actions, Report Language corpus, Run workflow, mode `full`.

A full run also happens automatically on the 3rd of each month at 02:23 UTC (once merged to main). It keeps older reports level with the corpus-wide context, which drifts slightly as reports are added or revised. Once it has finished, `verbatim-refresh.yml` rebuilds Verbatim's descriptive figures from the new corpus (`verbatim-refresh.md`).

## Why daily parses match a full run

Three inputs to the parser come from the whole corpus, not from one report: given names found in structural lines, lines that recur in 3 or more reports, and lower-case words used in 20 or more. The context stores these as keyed hashes with their counts, and a daily run adds the new reports' counts. With it, a new report parsed alone comes out byte for byte as it would in a full run over the old reports and the new together. That was checked on the local corpus with a dry run against a folder standing in for the bucket: a full run on 4,233 reports, then an incremental run adding the other 60, gave 60 files identical to the whole-corpus parse; without the context, 4 of the 60 differed. Reports already in the bucket are not re-parsed, so they keep the context of the run that made them: in the same dry run, 1 of the 4,221 earlier files would have changed had all 4,293 been parsed together. A full run brings them level. The hashes keep words out of plain sight; their key is public, so they hide nothing from someone who guesses the word.

## Every download is verified

files.ofsted.gov.uk sometimes serves the wrong document on a first request. `backfill.py` checks each PDF: it must carry the school's URN, its inspection date must not be earlier than the one expected, and its grades must agree with Ofsted's management information where the MI holds the same inspection. A failed check is downloaded again (three attempts in all). The only failure kept is a grade difference on a document that downloads identically each time: that is a difference between Ofsted's two publications, and the manifest records it as `verify_note`. Everything else goes to `errors.jsonl` on the runner and is tried again the next day. On the local corpus, all 4,293 documents pass apart from the 6 known source differences.

## The name checks

`check_new.py` runs before anything is uploaded, using the full GIAS extract the job downloads:

- **Detector:** the residual-name detector from the audit (titles, roles, inspector designations, known given names, role labels, capitalised pairs).
- **Adjacency:** a word of the school's own name directly after "[the school]", "[the school] Trust" or "Federation", or the school's own name left whole.
- **Sweep:** trust, federation and sponsor names from GIAS (dioceses kept by design); the school's head as GIAS names them; other schools' GIAS names with a level or denomination word; capitalised runs ending in Federation, Partnership, Alliance and similar; and Ofsted's fixed trust sentence naming anything but a placeholder.

Capitalised pairs are accepted as a class, under the rule Mark accepted on 26 November 2026. Any other hit is accepted only if the same class and string were in the full corpus at the last full run, which is the corpus that was read by eye. Those are kept as hashes in `meta.json`. A full run fails if it finds a title, inspector, role, given-name, label, tail, placeholder-group or head-name hit, the classes the audit left at zero. On the local corpus of 28 November the full check finds none of them.

The logs give URNs, classes and hashes only, never a string from a report.

## When it fails

| Failure | What to do |
| --- | --- |
| "parse.py has changed" or "no meta.json" | Run the workflow with mode `full` |
| Name check: "hits the full corpus does not accept" | Nothing was uploaded. On a machine with the raw text, run `backfill.py` and `parse.py --urn <URN>` for the URNs in the log and read the hit. A real name: fix the parser, add a synthetic test, run full. A kept-by-design term: a full run takes it into the baseline. |
| Full run: classes the audit left at zero | The parser has regressed. Fix it and re-audit before the next full run |
| Downloads failing | Listed in the job log's summary and retried the next day. Nothing is uploaded for them |
| Upload stops part-way | `meta.json` goes last, so the bucket keeps the earlier meta. Re-run the same mode |

## Dry runs

`upload_r2.py --local-bucket DIR` uses a folder as the bucket. `test_corpus_job.py` runs a full and then an incremental push against one, and `python3 -m pytest -q scripts/language` runs all the tests.

# Verbatim: the monthly refresh

Mark decided on 3 December 2026 that Verbatim (`/explorer/verbatim/`) should stay current as the corpus grows. The corpus job (`corpus-job.md`) adds new report cards to the private bucket every day and rebuilds the whole corpus on the 3rd of each month. After that rebuild, this refresh recomputes Verbatim's descriptive figures from the new corpus, with the same code and the same rules. The pre-registered findings stay exactly as agreed on 28 November 2026.

## What refreshes and what stays fixed

| Refreshed each month | Fixed, as agreed on 28 November 2026 |
| --- | --- |
| The phrase search: counts by grade, phase, area and month, and the example sentences. The rules are unchanged: a pool of 2,000 sections (seed 20261128), a sentence shown only where its phase × area × grade × month group has 10 or more reports, and the filter that leaves out rare capitalised names | Analysis 4: the deprivation comparison (the three outcomes, intervals and readings) and the descriptives |
| Analysis 1: every eligible phrase's z-score, and the counts in the "Words by grade" lead | Analysis 7: words against data (the correlation, the cross-table, discordance and its reading) |
| Analysis 2: the echo table by area, grade, phase, month and version (the charts) | Analysis 2's reading: the like-for-like test of change between December–February and July–October 2026 ("no clear change") |
| Analysis 3: next-steps themes on the frozen v1 lexicon, with the 28 November validation warnings | The validation of both lexicons (precision, recall, the four warned themes) |
| Analysis 5: the months as shown. The phrase-by-month table is computed but not kept: it is not drawn on the page (Mark, 3 December 2026). The agreed copy of 28 November, cited in `results.md`, stays | Analysis 6 (not published) |
| The corpus counts: report cards, sections, sentences, by phase, toolkit version, area and grade | The qualitative examples quoted from the findings ("highly", "typically", "however", "lack" and the rest) |

The refresh never computes a reading. Analysis 2's bootstrap test of change is switched off in `refresh.py`, so no new convergence verdict exists anywhere. Any reading of the newer reports would be exploratory and is not shown without Mark.

On the page:
- a note under the introduction says which figures are refreshed (with the report count and cut-off date) and which are the dated findings;
- each section carries a tag: "Refreshed monthly · N report cards to DATE" or "Pre-registered finding · agreed 28 November 2026 · 4,281 report cards";
- where a section mixes the two, the text says which is which. The echo section's lead is the fixed finding and its chart is refreshed. The lead under "Words by grade" gives refreshed counts and the dated examples. The next-steps lead gives refreshed figures and the dated description;
- each chart's source line carries the refreshed cut-off, or, for deprivation and words against data, the 28 November corpus.

## Months and the cut-off

- **Cut-off.** The date of the corpus job's last run (`last_run_at` in the bucket's `meta.json`), or `--cutoff`.
- **Last complete month.** The month before the cut-off's month.
- **Grouping.** The plan's rule is kept: a month with fewer than 100 reports joins the following one. One rule is added, because a later cut-off needs it: if the last group still has fewer than 100 reports, it joins the group before it. Months after the last complete month are left out of analysis 5 and of the echo chart. In the search they join the last period, as November 2026 joined October on 28 November. On the 28 November corpus these rules give exactly the months and periods used then (tested).
- **Publication lag.** Report cards are published a median of 54 days after the inspection (90th percentile 86 days, from the manifest). So the latest months are thin at each refresh and fill in over the next two or three. The page says so.

## Files

- `scripts/language/refresh.py`: runs the refreshed analyses (calling `analysis.py` and `build_search.py` unchanged, apart from parameters for the corpus folder, the months and the output folder) and writes everything to `data/derived/report_language/refresh/`. It never overwrites the agreed tables. Its `refresh.json` holds:
  - the cut-off, the corpus job's run dates and parser version;
  - the corpus counts and the analysis 1 and analysis 3 summaries;
  - the periods;
  - a drift check: whether each phrase quoted from the 28 November findings still leans towards the grade named, counted by cells. This is a count for Mark, not a reading.
- `scripts/language/scan_names.py` and `scan_names_accepted.json`: the names scan (below).
- `scripts/language/build_page.py` (every Cloudflare build):
  - reads `refresh/` when it holds a `refresh.json`. Otherwise it reads the agreed tables, with `corpus_28nov.json` describing that corpus;
  - always reads the fixed analyses from the agreed tables;
  - writes the corpus figures into the static pages between `<!--vb:KEY-->` and `<!--/vb:KEY-->`. These are on the Verbatim page, the Explorer home teaser ("search the words in N report cards") and the home page's Verbatim card. `build_home.py` emits the same markers, so rebuilding the home page keeps them. An unknown key stops the build, so a page cannot silently keep an old count.
- `scripts/language/upload_r2.py pull-corpus`: a read-only download of `parsed/`, the index, the manifest and `meta.json`. It fetches only objects the upload allow-list names, never `restricted/` or `secrets/`.
- `scripts/language/test_refresh.py`: synthetic tests of the months, cut-off, drift, names scan, search periods and stamping.

## The workflow (`.github/workflows/verbatim-refresh.yml`)

**Triggers:**
- `workflow_run` on "Report Language corpus" completing successfully on main;
- a backstop schedule on the 4th at 04:37 UTC (the full rebuild starts on the 3rd at 02:23, can start up to about 90 minutes late, and takes about 3.5 hours);
- `workflow_dispatch`, with a target branch and a "force" switch.

There is no push trigger. The file is separate from the corpus workflow, so changing it never starts a corpus run. Like every scheduled workflow here, it is inert until it is on main.

**Gate.** The workflow downloads only `meta.json`. It goes ahead only if:
- the bucket's `full_run_at` is newer than the corpus recorded in the last committed `refresh.json` (on main or the target branch); and
- after a `workflow_run`, the run that finished was the full rebuild.

The daily incremental runs therefore cost under a minute and do nothing.

**Steps:**
1. Pull the corpus (read only).
2. Download both toolkit PDFs from their public sources and check them against the stored SHA-256.
3. Download the full GIAS extract.
4. Run `refresh.py`.
5. Run it again with another hash seed and require identical bytes.
6. Run the names scan on every output file.
7. Build the page data, then scan the files the page serves.
8. Run the synthetic tests.
9. Write a summary: counts against 28 November, and any quoted example that no longer leans the same way.
10. Commit.

Package versions are pinned to those of the 28 November run.

**Where it commits** (Mark, 3 December 2026: keep `verbatim-data`, no unattended commits to main for now):
- the dispatch input if given, else the repository variable `VERBATIM_TARGET_BRANCH`, else `verbatim-data`;
- a branch other than main is rebuilt each time as main plus one refresh commit and force-pushed. Cloudflare then builds `https://verbatim-data.mrkdltn-site.pages.dev/explorer/verbatim/` for Mark to check, and it reaches the live site only when merged with his Go;
- main is refused unless `VERBATIM_ALLOW_MAIN=true` is also set. Both variables are Mark's to set.

## The names scan

`scan_names.py` reads every string in every output file:
- each key of the phrase table;
- each example sentence;
- every CSV cell;
- every JSON key and value.

It fails closed. Any hit not on the accepted list stops the workflow before the commit, and the log gives files, classes and keyed hashes, never the string. It looks for:

- **urn**: a six- or seven-digit number that is a URN in GIAS;
- **detector**: parse.py's residual-name detector (titles, roles, inspector designations, known given names, role labels). Capitalised pairs are accepted as a class, as in `check_new.py`, under the rule Mark accepted on 26 November 2026;
- **group_word** and **trust_sentence**: as in `check_new.py`;
- **gias_group**: every trust, federation and sponsor name in GIAS (dioceses kept by design);
- **school**: every school's GIAS name of two words or more.
  - In a sentence it counts where it is written as a name (capitalised but for connectives), so "weekly forest school sessions" passes and "visit Forest School" does not.
  - In the lower-case phrase table it counts for names of three words or more with a level or denomination word, because each phrase there is used in at least 10 reports and ordinary phrases such as "first steps" are also school names;
- **head**: every head teacher's full name in GIAS, for every school in England.

`scan_names_accepted.json` lists strings read in context and kept by design, each with the reason and date. Two are listed. "The Bridge" and "the Nest" are names of nurture provision used in 30 or more reports, and are not school names in these sentences. Both are already on the live page, and Mark confirmed them on 3 December 2026.

If the scan fails, read the hits on a trusted machine:

```bash
python3 scripts/language/scan_names.py data/derived/report_language/refresh --gias-dir DIR --show
```

- If a hit is a real name, fix the parser and run the corpus job in full.
- If it is an ordinary phrase, add it to the accepted list with its reason, for Mark to confirm.

Expect an occasional new ordinary phrase. The snippet pool is redrawn from the larger corpus each month, so the sentences change.

## Dry run on the local corpus (3 December 2026)

The local corpus (`../mrkdltn-data/report-language/parsed/`) is the corpus of 28 November: 4,281 report cards, the newest inspected on 10 November 2026. The bucket cannot be reached from a development session (no R2 credentials), so the first run on newer data will be the workflow's.

- **Reproduction.** With `--cutoff 2026-11-28`, every refreshed table is byte for byte the agreed table:
  - `a1_summary.csv`, `a2_echo.csv`, `a3_themes.csv`, `a3_items.csv`, `a5_months.csv` and the three search files;
  - the content of `a1_phrases.csv.gz`, whose agreed copy carries a gzip timestamp.

  The months and periods are those of 28 November. The drift check finds every quoted example still leaning as stated ("do not", made only of stop words, is counted through the phrases it begins, such as "do not always").
- **Determinism.** A second run with another `PYTHONHASHSEED` gave identical files. The run takes under 4 minutes on four cores.
- **Later cut-off.** With `--cutoff 2026-12-03`, the last complete month is November 2026, whose 8 reports join October (`2026-10+2026-11`), as the added rule intends. The page was built from that run and checked in the same way: every refreshed date and count moved, and the fixed ones did not.
- **Names scan.** It passes on the agreed tables and the refreshed ones: 4 capitalised pairs (accepted class), and the 2 accepted provision names.
- **Page.** The page was checked at 375 and 1,900 px. The search works, the counts show, there is no sideways scroll, every tooltip stays on screen, and there are no script errors.

## Size

Each refresh commits about 11 MB of gzipped tables:
- the phrase table, 7.5 MB;
- `a1_phrases`, 3 MB;
- the example sentences, 0.7 MB.

At one refresh a month that is roughly 135 MB a year of history, against a repository of about 85 MB today. `a5_phrase_months` (3 MB) was dropped from the refresh on Mark's decision of 3 December 2026, because the page does not draw it.

## Failures

| Failure | What to do |
| --- | --- |
| "Committing to main needs VERBATIM_ALLOW_MAIN" | Unset `VERBATIM_TARGET_BRANCH`, or Mark sets both variables |
| Gate says nothing to refresh | Normal after a daily incremental run; dispatch with `force` to refresh anyway |
| Toolkit checksum fails | A source has changed or moved: fix the download, never the checksum |
| "names scan failed" | Nothing was committed: read the hits as above |
| The two runs differ | Nothing was committed: a source of non-determinism has crept in; find it before the next run |
| Push to `verbatim-data` fails | Re-run; the branch is rebuilt from main each time |

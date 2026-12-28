# Curriculum Explorer: plan and method notes

Started 30 November 2026, the day the draft national curriculum was published. Branch `curriculum-compare`, preview only. The page is `noindex`, not in the sitemap and not linked from anywhere on the site.

## What it is

`/curriculum/` sets every statutory statement of the draft national curriculum for England (2028) beside its closest counterpart in the current national curriculum, for 12 subjects and RSHE, at each key stage. Mark asked for: side-by-side views by year and key stage, an evaluative reading of differences, where key things are similar and different, statistics of similarity and difference, a progression measure, good graphics, and a way to explore.

Tabs (the address holds `?s=<subject>&ks=<KS1..KS4|all>&tab=<tab>`):

| Tab | What it shows |
| --- | --- |
| Overview | Finding heading; figures (shared content, statements, words, new, not in the draft); "What to take away" (written from the figures); a reading (hand-written, `site/curriculum/data/notes.json`, English only so far); how the two match (stacked bars); words that rose and fell |
| Side by side | Every draft statement with its counterpart, shared words marked, filter by kind of match, search; what the draft leaves out; aims |
| Progression | Statements or words per key stage; where content sits (key stage today against key stage in the draft, a matrix, with examples); how each stage builds on the last, and how much is fresh |
| Strands | Each draft strand by kind of match; a flow from today's strands to the draft's |
| All subjects | Shared content by subject and key stage (heat table); size of each subject then and now |
| Method | Sources, rules, measures, what to bear in mind |

## Sources

- Draft: `oaknational/national-curriculum-dataset` on GitHub, release 0.1.0 (30 Nov 2026), Turtle files, Open Government Licence v3.0. Published with nationalcurriculum.uk. Attribution line in the footer.
- Current: gov.uk content API, the HTML attachment of each programme of study (12 subjects), Open Government Licence v3.0.

## Pipeline (by hand; the output is committed)

```bash
python -m pip install --user -r requirements-curriculum.txt   # rdflib, numpy, fastembed
python scripts/fetch_curriculum.py            # data/raw/curriculum/2014/*.html and 2028/draft.json
python scripts/build_curriculum.py            # site/curriculum/data/*.json (about a minute; downloads the model once)
```

The build is not part of the Cloudflare build: it needs a sentence model. Rerun both when the DfE republishes the draft (check the dataset's releases) and commit the output.

## Method decisions (for Mark to confirm or change)

1. **Unit**: a statutory bullet. Non-statutory guidance, examples, purpose of study, attainment targets left out; aims compared separately. Languages word lists and phonemes counted, not matched.
2. **Families**: science = biology + chemistry + physics; English includes drama; design and technology includes food and nutrition. RSHE has no current programme of study, so it is shown as wholly new to the national curriculum (the statutory guidance is not compared).
3. **Similarity**: meaning (all-MiniLM-L6-v2 sentence embeddings, run locally through fastembed; best of the statement alone and with its parent's words) and wording (TF-IDF cosine on stems and stem pairs). Counterpart = highest 0.7 × meaning + 0.3 × wording, same key stage preferred within 0.03.
4. **Bands**, set by reading samples in English, computing, history, art and mathematics (30 Nov):
   - carried over: wording ≥ 0.70, or meaning ≥ 0.80 and wording ≥ 0.45
   - reworked: meaning ≥ 0.72, or meaning ≥ 0.58 and wording ≥ 0.20, or wording ≥ 0.50 (retuned on the hand check; was 0.75 / 0.62 and 0.30 / 0.50)
   - related only: meaning ≥ 0.55 or wording ≥ 0.30
   - new (draft) / no close match found (current; labelled "Not in the draft" until 27 December 2026): below that
   Why both measures: bge-small separated true from false pairs poorly; MiniLM separates them well but, within one subject, almost everything scores 0.5 to 0.6 on meaning, so meaning alone overstates matches; wording alone misses rewording and can pair "joining conversations" with "joining clauses".
5. **Shared content index**: harmonic mean of the two directions' share with a counterpart (carried over or reworked), 0 to 100.
6. **Progression**: "builds on" = mean, over a key stage's statements, of the best meaning similarity to the key stage before (within one curriculum); "fresh" = share with nothing at meaning 0.62 or more in any earlier key stage. "Where content sits" = key stage of a draft statement against its counterpart's key stage today; worded as placement, not movement, because the draft often returns to earlier content (reading fluency at key stage 3).
7. **Words**: log-odds ratio with informative Dirichlet prior (Monroe, Colaresi and Quinn 2008), z beyond 1.96; a key stage is judged against the whole subject's words, and falls back to the subject list when it has fewer than four words.
8. **Colours** (no judgement): ink carried over, slate reworked, pale slate related only, brass new, open paper box not in the draft. Today slate dot, draft ink diamond.

## Hand check (30 Nov)

230 pairs drawn at random across 12 subjects, stratified by band, judged blind by two independent reviewers (Same / Reworked / Related topic only / Unrelated) who saw only the two statements and their parents. Results in `data/raw/curriculum/check.json`, pairs and judgements in `check_pairs.json`.

- With the first bands: agreement on counterpart or not 73% (kappa 0.48); when the tool said counterpart, reviewers agreed 92%; the tool found 60% of the counterparts reviewers saw. Carried over was right 40 of 40.
- The reworked rule was retuned on the odd-numbered pairs and tested on the even: held-out agreement 77%, precision 94%, recall 66%. All pairs with the published bands: agreement 77%, precision 90.5%, recall 68.8%.
- Under the published bands, reviewers found a true counterpart for 25% of "new" statements, 33% of "related only" draft statements and 40% of "not in the draft". The page says so in the Method tab and in the takeaways: read "new" and "not in the draft" as upper bounds. Most misses are a broad current statement split into narrower draft ones, which a one-to-one match cannot see.
- Built the same day at Mark's yes: **set matching**. A statement with no single counterpart is also compared with (a) a statement of the other curriculum read with its sub-statements and (b) the two or three closest statements read together, each at least 0.45 on meaning alone. If the set passes the same band rules it becomes the counterpart, shown as reworked and marked "(set)", every member listed. Parent-and-sub groups alone changed almost nothing (five statements in five subjects); sibling sets did the work.
- Second blind check (80 set matches, `check_sets.json`): covered in 63 of 80; 42 of 52 for sets of two or three (81%), 19 of 26 for sets of four (73%), so sets are capped at three. Misses were mostly a narrow statement (one spelling pattern, one grammar point, one named period) set against general ones; a stricter meaning threshold would have kept only a fifth of sets, so it was not used. The Method tab reports this.
- Effect: shared content rose (English 85, mathematics 91, science 74, languages 16); draft "new" fell most in science (99 to 85) and English (39 to 33).

## Mark's review of 1 December, and what changed

- **One scrolling page** in place of tabs, with a sticky section menu that shows where the reader is (Overview, Side by side, Progression, Strands, Draft or today?, All subjects, Method) and a permanent "Consultation closes 7 February 2027" link. Old `tab=` links scroll to the section.
- **Everything clickable lists its statements** in a panel under the chart: bars of the match chart, words that rose and fell, statements per key stage, each square of the where-content-sits grid, each strand and strand segment, each band and strand of the flow. The heat table's figures open that subject at that key stage. Side by side has a strand filter.
- **Parts**: science splits into biology, chemistry and physics (also English and drama, design and technology and food and nutrition), as the draft does. Today's statements follow the part through their counterpart, or by name at key stage 4 (Biology, Chemistry, Physics). Shared content is now worked out on the page from the statements shown, so it follows the part; progression's "builds on" and "fresh" stay whole-subject. `p=` in the address.
- **A change of subject, key stage or part** goes back to the start of the page and briefly marks the heading.
- **Hero**: slimmer; the background is drawn from the data (every statement of the draft, one mark each, coloured by its match), not generated imagery, as rule 7 requires; static, no motion.
- **Consultation**: a notice under the heading (published 30 Nov 2026, closes 11:59pm on 7 Feb 2027) with links to respond, to the consultation documents, and to the draft's own page for the subject, part and key stage chosen (nationalcurriculum.uk's paths: ks3 and ks4; year1, year3&4 for subjects set out by year; ks1 and ks2 otherwise; primary and secondary for RSHE).
- **Print and slides**: every card has Print (that card only) and Save as slide (1920 x 1080 PNG, as the Ofsted Explorer's slides: charts are drawn from their SVG, figures as tiles, take-aways as text, with sources and the consultation date on every slide).
- **Draft or today?**: a statement from the chosen subject and stage; the reader says which curriculum it is from, sees the answer, its match and its counterpart, and a running score. Carried-over statements are left out.
- Not done, and why: generated imagery in the header (rule 7). Names and the "compare another document" idea are for Mark to choose (below).

## GCSE and Threads (Mark, 1 December: "build the GCSE subject content elements too and cross subject threads")

Two more pages, with a menu across the three (Subjects · GCSE · Threads), the same hero, notice, section menu, statement lists, Print and Save as slide (shared in `site/curriculum/common.js`; the main page keeps its own copies).

- **GCSE** (`/curriculum/gcse/`, `?g=`): the eight draft GCSE subject content documents the DfE published with the consultation (art and design, computing, English language, English literature, geography, mathematics, combined sciences, single sciences), read from the PDFs by `scripts/curriculum_gcse.py` (bullets, lettered items and numbered "(all)/(all+)/(higher)" statements; sections from each document's contents; footnotes and Yes/No table columns dropped). Each GCSE statement is matched to the draft curriculum at key stage 3 or 4 (key stage 4 preferred), and each draft key stage 4 statement to the GCSE content, with the same measures and bands. For English, a key stage 4 statement counts as in the GCSE if either English GCSE has its counterpart. First readings: mathematics 86% and combined sciences 80% of GCSE content have a counterpart in the curriculum; art and design 14% and computing 26%; 35 of the draft's 70 English key stage 4 statements are in neither English GCSE, most of them oracy.
- **Threads** (`/curriculum/threads/`, `?t=`): eleven themes (oracy; vocabulary; reading and writing; AI and digital; data and measurement; sustainability; democracy and law; health; culture and identity; evidence and sources; work and the economy), traced by published word lists (`scripts/curriculum_threads.py`), checked against samples to remove false friends (present, work, mental, sources, algorithm). Each statement records the word that brought it in. Every thread is larger in the draft; AI and digital technology grows most (27 statements in 4 subjects today, 216 in 10 in the draft).
- **Hand checks (1 Dec, at Mark's yes).** GCSE: 120 pairs judged blind. First rule: agreement 68%, precision 80%, recall 65% (carried over 25 of 25; reworked only 66%). A stricter GCSE rule for reworked (meaning 0.80, or 0.62 with wording 0.20, or wording 0.50) was tuned on half and tested on the other: as published, agreement 72%, precision 87%, recall 64%. About a quarter of "new at GCSE" have a counterpart: an upper bound. Threads: 165 members judged for theme (91% about it fully or partly, 9% not: Hooke's and the distributive law, written methods, graphemes, security measures, biological diversity, carbon in the reactivity series) and 120 random statements tagged blind (the lists found 44%). Lists revised (false friends out; bullying, harassment, social media, aloud, intonation, mathematical language and others in; reading not counted in mathematics; data narrowed to data, graphs and measurement): on the same sample 98% about their theme and 78% found, flattering because revised on that sample; a fresh check is needed before quoting. Fresh check (1 Dec, at Mark's "yes more checks"): 165 further members and 160 further random statements, none from the first sample, judged blind against the revised lists: 92% about their theme (108 yes, 44 partly, 13 no) and 60% of the reviewer's themes found (58 of 97). These are the figures to quote. Weakest precision: culture and identity, 10 of 15 ("families" of fractions and handwriting letters, biological communities, identities of nuclei). Most misses: measurement and time (data), reading and writing worded without those words, and evidence. Mark then said yes to tightening: phrases set aside before matching (`NOT` in `curriculum_threads.py`: families of, handwriting "families", communities in science, identities of nuclei, laws of indices and physics, conservation of mass and energy, economic in RSHE, listening in music, risk in mathematics and citizenship, units of living organisms) and words added (measured in, units, clocks, coordinates, scientific quantities, correlation, causation, critically, inferences, spelling, punctuation, handwriting, sentences, books, authors, nomenclature, dictionaries, root words, unsafe, risk, seek help, loneliness, delivery, right to, bills, budget). Third check on fresh statements (none from either earlier sample), against the lists as published: 93% about their theme (102 yes, 52 partly, 11 no), 61% of themes found (61 of 100). These are the figures to quote. Precision held; recall barely moved, because the misses are varied (grammar and phonics as writing, recycling, recommending books aloud, device safety) and beyond a word list. Identity still weakest (11 of 15: family relationships, map perspectives, personal safety). Further gains would need a different method (the sentence model used for matching, with a hand-checked threshold), not more words. Both pages report this in Method; summaries in `data/raw/curriculum/gcse_check.json` and `threads_check_summary.json`, which the scripts embed on every build; pairs and judgements in `gcse_check_pairs.json` and `threads_check.json`.

## Year by year and downloads (1 Dec, Mark: "move on with development path")

- **Year** control (`y=` in the address) beside key stage, shown only for English, mathematics and science at key stages 1 and 2. A year shows statements set out for that year or a pair that includes it, plus any set out for the whole key stage. Headings, overview and slides name the year; timing and progression in the take-aways stay at key-stage level and say so.
- **Year by year** card in Progression: matched draft statements whose counterpart is also set out by year, placed by year today (rows) against year in the draft (columns); same year when the years overlap. Squares open their statements; the list beside it gives the six strongest matches in a different year (carried over first, then by meaning), not the furthest apart, which surfaced the weakest matches.
- **Download CSV** on Side by side, Not in the draft and All subjects, and in every list opened from a chart: statement, stage, strand, match, counterpart and its stage, both scores; the file ends with the sources and the page's address.

## Known limits

- Granularity: the draft is written in finer statements, so a broad current statement can look "not in the draft" when its content is divided up. The page says so in three places.
- English appendices 1 and 2 (spelling, grammar) are not compared; the draft writes much of that content into the statements.
- Meaning scores come from a general-purpose model; read the statements.

## Decisions for Mark

Answered by Mark on 1 December:

1. **Name**: Curriculum Explorer (renamed across the pages, scripts and share card; the address stays `/curriculum/`). Where it sits in the header, if anywhere, is still open; until then it stays unlinked and `noindex`.
2. **English reading** in `notes.json`: not approved yet. It must be approved or removed before the tool goes public.
3. **Matching rules**: accepted as they stand (bands, sets and the GCSE rule above).
4. **Appendices**: yes, add English spelling and grammar and mathematics appendix 1, as a later step (not yet built).

Still open: placement in the header, and the Go to publish.

## Next, if Mark wants them

- An independent check of 200 random pairs across subjects, scored by hand, to report agreement for each band.
- A cross-subject view of themes the draft adds everywhere (oracy, AI, sustainability).

## Round 2 (4 December 2026, branch `curriculum-explorer-2`)

Brief: a subject lead should see what the draft changes for any subject and key stage, and for languages how the lists behave across French, German and Spanish and line up with key stage 4. Mark's answers before building: no outside reviewer this round; exam board lists linked by default, ingested only under an open licence; English statement view this round.

- **Size of change** (All subjects, `scripts/curriculum_change.py`, `change.json`): words, statements, carried over, reworked, related only, new, not in the draft and listed items for every subject and key stage, with CSV. Counted afresh from the statements; `scripts/test_curriculum.py` checks them against the build's own figures.
- **Languages lists** (`/curriculum/languages/`, `scripts/curriculum_languages.py`, `languages_lists.json`): vocabulary with search (accent-blind), word class and list filters; counts by word class; grammar with each language's example and a link to the source line; CSV for each; `lang` attributes on every French, German and Spanish cell; tables stack into rows on phones.
- **Key stage 3 and GCSE** (`scripts/curriculum_ks4.py`, `ks4_vocab.json`): the only openly licensed GCSE list is the DfE's Annex E (words the grammar annexes require; partial). KS3 items found in it: French 21%, German 24%, Spanish 21%; required (on every board's list) 11.8%, 11.2%, 13.6%. Hand check of 60 items: 59 agreed (`data/raw/curriculum/ks4/match_check.json`). AQA and Pearson Edexcel lists are linked, not compared.
- **English statement view**: the existing Side by side tab already lists every English statement with its match and a CSV; the band names are now defined beside added, reworded and removed.
- **Method**: change log and a "Tell me what you see" link to `/contact/` on both pages.
- Draft spellings noticed in the Spanish list ("opportunidad", "en algún logar") are shown as published; for Mark to decide whether to raise them.

## Plan your response (28 December 2026)

`/curriculum/respond/` sets the DfE's consultation questions beside what changes in each subject. Statements, bands and counts are those of the Subjects page; the page suggests no answers and keeps notes in the browser only. `scripts/fetch_curriculum_consultation.py` reads the questions; `scripts/check_respond.cjs` uses the page as a visitor would. Ten questions are worded differently in the printed document, and the page follows the form. The consultation closes on 7 February 2027.

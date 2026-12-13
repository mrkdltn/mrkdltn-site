# Primary results in the Ofsted Explorer: method plan

Written 3 December 2026, before any model is fitted. Branch `primary-ks2` (from `primary-data`). Mark's decision of 3 December: add primary schools' key stage 2 results to the Explorer, with school-level KS1 2022/23 as the prior-attainment proxy. This plan records what the data allow, what is built and what is never claimed. `CLAUDE.md` wins wherever the two differ.

## 1. Data and years (checked on explore-education-statistics, 3 December 2026)

| Data | Source (DfE statistics API data set) | Year | Published |
| --- | --- | --- | --- |
| KS2 results, every school | Key stage 2 institutional level – Schools (performance), `019afee4-e5d0-72f9-9a8f-d7a1a56eac1d` v1.0.1 | 2022/23, 2023/24, 2024/25 | 11 Dec 2025, updated 23 Apr 2026 |
| School information (cohort, disadvantaged, EAL, SEN, mobility) | Key stage 2 institution level – Schools (School information), `019afee4-ba17-73cb-85e0-f88c101bb734` v1.0.1 | 2024/25 | as above |
| National figures | Key stage 2 institutional level – Local authority (performance), `019afee5-4791-7467-a788-c163fd9b57de` v1.0.1, England, all state-funded | 2022/23 to 2024/25 | as above |
| Whole-school context | January 2026 school census and SEN statistics (already fetched for the Attendance Explorer, `data/raw/attendance/school_context.csv`) | Jan 2026 | 4 and 11 June 2026 |

**Headline year: 2024/25 revised** (the DfE labels the rows "Final"; the release is the revised one). KS2 2025/26 school-level data is **not yet published**: the 2025/26 provisional release (10 September 2026) says "School level data will be published in December", in the "Key stage 2 attainment (revised)" release. No date is given. When it lands it brings back the KS1-to-KS2 progress measures (that cohort took KS1 in 2021/22) and cohort-matched KS1 prior attainment in the school information file (`tks1average`, `ptks1group_l/m/h`, all blank for 2024/25).

**Last year:** 2023/24 school-level results are in the same performance file, so a "last year" reading is possible.

## 2. Why there is no cohort-matched prior attainment, and the proxy

The 2024/25 Year 6 had no KS1 assessment: KS1 was cancelled in 2020/21, when they were in Year 2. So the DfE published no KS2 progress measures for 2023/24 or 2024/25, and the school information file's KS1 columns are blank. Any prior-attainment measure for these schools describes **a different cohort**, and the page says so plainly.

**The decided proxy is not published at school level.** The KS1 2022/23 release ("Key stage 1 and phonics screening check attainment", 12 October 2023) holds national, regional and local authority figures only; no data set on explore-education-statistics carries KS1 2022/23 results by school. The DfE's own similar-schools model uses KS1 for pupils then in Years 4 and 5 (the KS1 cohorts of 2021/22 and 2022/23), but from pupil-level records that are not public. The older performance-tables service (compare-school-performance) cannot be reached from this workspace, and as far as is known it has not carried KS1 results by school since 2016. **This needs Mark's decision (see section 9).**

**What is built meanwhile: the nearest public, KS1-based school measure.** The 2022/23 KS2 school-level file holds, for the 2022/23 Year 6 (KS1 in 2018/19), each school's average scaled score and its KS1-to-KS2 progress score in reading and in maths. A progress score is the pupils' average KS2 score minus the score the DfE estimated for them from their KS1 results. So

  estimated score from KS1 = average scaled score − progress score

is the school's average KS1-based starting point, in KS2 scaled-score points, for that cohort. The proxy is the mean of the reading and maths figures ("KS1-based starting point, 2022/23 Year 6"). Caveats, stated on the page and in the method:

- it describes the intake of a cohort five years older than the 2024/25 Year 6 (KS1 2018/19), as the decided KS1 2022/23 proxy would have described one four years younger;
- the two published averages cover slightly different pupils (pupils working below the test standard have no scaled score but do have a nominal score in progress; pupils without KS1 results have no progress score), so it is approximate;
- writing has no scaled score, so writing is not in it.

The code reads the proxy from one column (`ks1_proxy`) so a true KS1 2022/23 school figure can replace it without other changes.

**Missing proxy** (schools opened or reorganised since 2022/23, or with suppressed 2022/23 figures): estimated from the other factors by least squares across schools that have it, flagged "estimated" wherever it is used, as the secondary replica does for 34 schools. Coverage counts are reported in the build log and below once built.

## 3. Measures

- **Headline:** percentage of pupils meeting the expected standard in reading, writing and maths combined (RWM), 2024/25 revised.
- **Secondary, shown beside England and the similar schools' average, with no band words:** RWM at the higher standard (%), average scaled score in reading, average scaled score in maths.
- Cohort: number of eligible pupils at the end of KS2 (`telig`), shown so small cohorts are visible.
- Never shown: any figure for disadvantaged pupils or other pupil groups at school level (the groups are usually under 10 in a primary), the DfE's KS2 prior-attainment-group rows (blank for 2024/25), ethnicity of any kind.

## 4. Similar schools for primaries

The method is public: **DfE and Ofsted, Similar schools model for attainment: technical note (16 July 2026)**, Table 1, "Input variables and weightings for KS2 similar schools model". Weighted Euclidean distance on standardised factors, 50 nearest neighbours, mainstream primary schools only (no special schools, AP or PRUs). Published weights and the replica's public stand-ins:

| Official variable | Weight | Replica stand-in (public) |
| --- | --- | --- |
| Combined average KS1 reading, writing and maths | 0.38 | KS1-based starting point (section 2) |
| % pupils eligible for FSM6 | 0.13 | % pupils eligible for free school meals, whole school, January 2026 census (FSM6 is not published by school) |
| Pupil-based POLAR4 | 0.17 | not public: left out |
| Pupil-based IDACI | 0.07 | not public for most primaries (Ofsted's quintile exists only for schools with a report card): left out |
| % with SEND support | 0.09 | whole school, January 2026 |
| % pupil stability | 0.06 | non-mobile share of the 2024/25 Year 6 |
| % with an EHC plan | 0.04 | whole school, January 2026 |
| % with EAL | 0.04 | whole school, January 2026 |
| Total number of pupils | 0.02 | pupils on roll, January 2026 |

As in the secondary replica: factors standardised by the sample standard deviation across the pool; weighted squared Euclidean distance; left-out weights shared among the rest in proportion (the remaining 0.76 rescaled to 1). Pool: state-funded mainstream schools with a published 2024/25 RWM figure. 50 nearest (the official number; primary cohorts are small, so the group average is the mean of 50 schools' percentages, not pupil-weighted, as for secondaries). Ethnicity is never used.

**It is not the official list.** With POLAR4 and IDACI left out and KS1 coming from an older cohort, the replica will differ from the IDSR's group more than the secondary replica does. The page calls it "50 similar schools (open replica)" and points to the IDSR. The DfE says its own KS2 model explains about a third of the variation between primaries (four-fifths for KS4); the page says so.

## 5. Contextual model

- RWM expected %: **fractional logit** (quasi-binomial GLM fitted by IRLS, the same structure as `_fraclogit` in `build_data.py`), so every expected value is between 0% and 100%. Factors: the same as the similar-schools model (KS1 proxy, FSM, SEN support, stability, EHC, EAL, pupils). Fit across the same pool. Reported: n, pseudo-R² (squared correlation of fitted and actual), coefficients in `ks2_meta.json`.
- **In-line band, derived for primaries.** The secondary base (±4 points for EM 5+ at the median cohort of 180) is about one binomial standard error at a typical percentage for that cohort (45% at 180 pupils gives 3.7). The same rule for primaries: base = one binomial standard error at the national RWM percentage for the **median primary cohort, taken from the data** (expected around 30 pupils, which gives about ±9 points). The band scales with √(median cohort / cohort), as `OE.ctxThr` does. The base is checked against the observed year-to-year spread of RWM within schools (2023/24 to 2024/25) and reported.
- The KS1-proxy caveat sits next to the contextual reading on the page and in the method.

## 6. The four readings (RWM expected %)

1. **National:** the DfE's England figure for all state-funded schools, 2024/25. Close to national within 1.96 binomial standard errors at the school's percentage and cohort.
2. **50 similar schools (open replica):** mean of the group's 2024/25 RWM. Close to within 1.96 × √(p(1−p)/n + sd²/50); "well" above or below also needs a gap larger than one standard deviation of the group (the secondary EM 5+ rule).
3. **Contextual model:** in line within the cohort-scaled band (section 5).
4. **Last year:** the school's 2023/24 RWM against the same 50 schools' 2023/24 RWM, with the same rule, where both exist.

Readings keep the Explorer's own scale (Well above `#1E544D`, Above `#2F6F66`, Close to `#55627A`, Below `#A3402B`, Well below `#7A2617`); Ofsted grade colours are untouched.

## 7. Suppression and small numbers

- DfE suppression honoured: "c" (confidential, small cohort) and "x"/"z" are never turned into numbers.
- No figure for a cohort under 10 (checked on `telig` even where the DfE published one), and no reading for such a school.
- Small-cohort warning on every primary page where the cohort is under 20: "one pupil is worth N percentage points".
- No pupil-group figures at all (section 3).

## 8. What is never claimed

- That the replica group is the official IDSR group, or that the contextual model is a progress measure.
- That the proxy is the 2024/25 Year 6's prior attainment.
- Any judgement on a school, any school-level list of over- or under-performers, any comment on a school's grade.
- Cause: a gap is a reading of the data.

## 9. Decisions for Mark

1. **The proxy.** KS1 2022/23 is not published by school. Options: (a) keep the KS1-based starting point of the 2022/23 Year 6 (built); (b) no prior attainment until the 2025/26 revised data (December 2026), which has cohort-matched KS1 and progress measures; (c) obtain KS1 2022/23 by school some other way (it would slot into `ks1_proxy`).
2. **When 2025/26 revised lands** (December 2026): switch the headline year and use its cohort-matched KS1 prior attainment and published progress, retiring the proxy.
3. **Primaries without a report card** (about 12,000 with KS2 results): give them pages once the school pages move to a Pages Function. Data is prepared for them now.
4. **The group's name:** "50 similar schools (open replica)", as for secondaries, or a name that marks the bigger difference from the official list.
5. **IDACI and POLAR4:** leave out (built), or add an area measure from the school's own postcode (the school's area, not its pupils').

## 10. As built (3 December 2026)

- **Coverage.** 16,408 schools in the DfE file; 15,915 state-funded mainstream. Records for 15,369: 14,499 with figures, 870 with none shown (DfE suppression, or a year group under 10). 528 schools that have since converted carry their results to today's URN (DfE `urn_ac`, or a single GIAS successor that absorbed no other school). Similar schools and a contextual reading for 14,433 (66 lack census context: national reading only). KS1-based starting point published for 14,153, estimated for 280 (R² of the estimate 0.21). Of the 3,325 primaries with a report card so far, 2,844 have figures.
- **Fit.** Contextual model: pseudo-R² 0.18, expected values 13.8% to 82.7%. The similar schools' average explains 18% of the variation in RWM (the DfE reports about a third for its own KS2 model, on average scores, with pupil-level KS1 and POLAR4). The starting point alone correlates 0.28 with 2024/25 RWM (0.43 with its own 2022/23 year group's RWM). RWM for a year group of about 30 carries a binomial noise of about 8 points, which caps what any school-level model can explain.
- **Band.** Median year group 34 pupils; base ±8.3 points; observed year-to-year spread within schools of that size 9.3 points a year, which supports the base.
- **Readings across 14,499 schools.** National: close to 9,723, above 2,962, below 1,814. Similar schools: close to 10,661, well above 1,841, above 228, below 61, well below 1,642. Contextual: in line 6,613, above 4,058, below 3,762. Last year: close to 10,538, well above 1,782, above 228, below 106, well below 1,579. With year groups this small, a gap large enough to clear chance is nearly always larger than one standard deviation of the group, so "above" without "well" is rare.
- **Checks.** `scripts/test_ks2.mjs` reproduces every figure from the DfE's file, recomputes every group mean and decides all 57,598 readings again (0 failures). 20 primaries chosen at random were checked figure by figure (7 figures each) against the DfE's API, queried one school at a time: 20 of 20 match. The older performance-tables service cannot be reached from this workspace.

## 11. Mark's decision of 3 December 2026: three readings now, the contextual reading later

Primaries launch with three readings: England, the 50 similar schools (open replica) and last year. The contextual reading is held back until the DfE's 2025/26 revised KS2 school-level data is published (due December 2026), because that release brings KS1 prior attainment for the year group itself and the return of KS1-to-KS2 progress measures; a reading against an expected result built on an older year group's starting point would overstate what is known. Primaries then switch to the 2025/26 data. IDACI and POLAR4 stay out, as built. Primaries without a report card stay unpaged for now; their data is built and ready.

- `KS2_CONTEXT = False` in `scripts/build_ks2.py` keeps the contextual expectation, its reading and the KS1 stand-in's value out of every record, `meta.json`, the page, the share card, the page description and the image alt text. `model_ks2.py` still fits the model, so setting the flag to True restores them unchanged (checked: the test passes in both positions).
- The KS1 stand-in still carries its weight in the similar-schools match; the method on the page says so, because the group cannot be described honestly without it.
- `scripts/test_ks2.mjs` fails if anything of the contextual model appears while the flag is off.

## 12. Files

| Path | What |
| --- | --- |
| `scripts/fetch_ks2.py` | Fetches the DfE's KS2 institution-level files (schools' performance and information, England) into `data/raw/ks2/`. By hand after each release |
| `scripts/model_ks2.py` | The KS2 similar-schools replica and the contextual model (numpy, by hand; not part of the Cloudflare build). Writes `ks2_model.csv` and `ks2_model.json` |
| `scripts/build_ks2.py` | Called from `build_data.py` on every build: `site/explorer/data/ks2/` shards (`<urn % 128>.json`), `meta.json`, `names.json`; `records()` feeds `build_pages.py` (description, share card) |
| `scripts/test_ks2.mjs` | Reproduces every figure and decides every reading again |
| `site/explorer/primary.js`, `primary.css` | The `#ks2` section on school pages |

## 13. Amendment 1: the 2025/26 revised data (written 13 December 2026, before any model is refitted)

Mark's yes of 13 December 2026, to a preview. Branch `ks2-2026`. Where this section differs from sections 1 to 12, this section wins; those are kept as the record of the version built on 2024/25 results.

**Data.** The same three DfE data sets, version 2.0 (schools) and 2.0.1 (local authority and national), published 10 December 2026, covering 2023/24 to 2025/26. 2022/23, and with it the old KS1 stand-in, has left the files. The DfE expects a final update in spring 2027.

**Headline year** 2025/26 revised; **last year** 2024/25. The school information file now gives the size of the previous two year groups, so last year's margin uses last year's own size, and no earlier figure is shown where that year group had fewer than 10 pupils.

**Prior attainment** is the DfE's key stage 1 average points score of the 2025/26 Year 6 itself (assessed by teachers in summer 2022: English and maths equally, English being the mean of reading and writing). It replaces the stand-in with the same published weight, 0.38. The official model uses the KS1 results of pupils then in Years 4 and 5, so the replica is closer to it than before but still not the official list. Missing values are estimated from the other factors and flagged, as before. Stability is the 2025/26 Year 6's. Census factors are unchanged (January 2026). The similar schools will change for most schools.

**Contextual model.** Same form (fractional logit), same factors, with the real KS1 score. Its reading is shown only if all four hold, decided now:

1. the KS1 coefficient is positive;
2. in five-fold cross-validation the squared correlation of predicted and actual RWM is at least 0.23 (the old model's in-sample 0.18 plus 0.05);
3. in every tenth of schools by cross-validated prediction, the mean actual RWM is within 2 points of the mean prediction;
4. every expected value is between 0% and 100%.

If any fails, `KS2_CONTEXT` stays False and the page says the reading was tried and not used. The band rule is unchanged: one binomial standard error at England's RWM for the median year group, scaled by the square root of size.

**Published progress scores** (new; Mark, 13 December). The DfE's KS1-to-KS2 progress scores in reading, writing and maths for 2025/26, exactly as published, with the DfE's 95% confidence interval, beside the share of the year group they cover. England's average is 0. They are worded only by the interval: above the average for pupils with similar starting points (the whole interval above 0), below it, or not clearly different. The file's `progress_measure_description` code (1 to 5) is not used: it gives 5 to schools whose interval includes 0, which does not match the bands in the DfE's technical guide, and the guide's 2026 thresholds had not been confirmed when this was written. No score is shown where the coverage implies fewer than 10 pupils. Progress is not added to the four readings and does not enter the match or the model: it is an outcome.

**Not done.** No pupil-group figure, no list of schools by progress or by gap, no pages for primaries without a report card.

## 14. Amendment 1 as built (13 December 2026)

- **Coverage.** 16,363 schools in the DfE file. Records for 15,365: 14,475 with figures, 890 with none shown. 14,471 matched, all with a published KS1 score. Progress shown for 14,337 (reading), 14,347 (writing) and 14,334 (maths). Of 3,198 primaries with a page and a record, 3,001 have figures.
- **Similar schools.** The group's average explains 30.1% of the variation in RWM (18% before; the DfE reports about a third for its own). A school keeps a median of 5 of its former 50.
- **Contextual model: not shown.** KS1 coefficient positive: passed. Cross-validated squared correlation 0.306: passed. Expected values 20.9% to 88.2%: passed. Tenths within 2 points: **failed**. Actual minus predicted by tenth, lowest to highest: 1.95, 0.14, -1.02, -0.81, -0.72, -0.81, -0.40, -0.39, -0.11, 2.17. The limit was not changed after the result was seen. `build_ks2.py` stops if `KS2_CONTEXT` is set to True while a test fails. A model with a curved KS1 term might pass, but would be a new amendment with its own tests written first, and is Mark's to decide.
- **Checks.** `test_ks2.mjs`: 14,475 schools, 43,034 readings and 43,018 progress scores checked again, 0 failures. 20 schools chosen at random compared with the DfE's API, one school at a time: 379 figures, 0 differences.
- The home page's findings and the questions in Educated Guess that use primary results now use 2025/26. The game's calendar of questions is unchanged.

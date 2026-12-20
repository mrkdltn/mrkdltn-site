# Places Explorer: plan (for Mark's decision)

Written 20 December 2026, after Mark chose "Rolls and admissions" as the next tool. Data recon in `docs/places-data-note.md`. **Mark said "Yes, as recommended" on 20 December 2026**: a new tool at `/places/`; rules 1 to 7 as written; preview in February, live before 1 March 2027 on his Go; appeals in a second round. Every rule in `CLAUDE.md` wins over anything here.

## The question it answers

**How many children want a place at this school, and how many will there be?** For any school in England: its places against its pupils since 2009/10, how often families named it first since 2014/15, and what the local authority forecasts for its planning area to 2031/32. For any area: unfilled places, offers met, and the forecast.

Primary rolls are falling, and the files show it plainly: 685,013 unfilled primary places in 2024/25, the most since the collection began; 22% of primaries with a quarter or more of their places empty; local authorities forecasting 4.9% fewer primary pupils by 2029/30. Secondary numbers peak in 2027/28. Every head, governor, trust and parent choosing a school is reading these figures, and today they are spread across four DfE files that only a specialist opens.

## Who it is for

- **Parents choosing a school:** how many named it first, how many got their first choice, where else nearby has places.
- **Heads, governors and trusts:** the school's own line against its neighbours and its planning area's forecast, for budget and staffing.
- **Local authorities and journalists:** the area picture, comparable across England.

## What it would show

**School page** (`/places/school/<urn>/`, served by a Pages Function, as attendance school pages are):

1. Places and pupils on roll since 2009/10, with unfilled places or pupils over capacity in the latest year.
2. The entry year (reception or Year 7) since 2014/15: places offered, times named first, offers to first preferences, and applications from another local authority.
3. The planning area's forecast for the entry year and for the whole phase, from 2024/25 actuals to 2031/32, worded as the local authority's forecast.
4. Schools near here (locations already held in `data/raw/attendance/school_geo.csv`): the same figures for the nearest schools of the same phase, as a table and map, in alphabetical order.
5. Links across: the school's Ofsted Explorer and Attendance pages where they exist, and back.

**Area pages** (local authority, planning area, constituency, region): unfilled places and pupils over capacity, the share of families offered their first preference, the forecast, and a map. The local authority page reuses the Attendance Explorer's group page, hex map and chart bar.

**England:** the national story in three charts (unfilled places since 2009/10, first preferences met since 2014/15, the forecast to 2031/32), and the method.

Every chart gets the shared chart bar (table, PNG, CSV, source line). Educated Guess can take national questions from the same data later.

## Proposed rules

1. **No ranking of schools by demand.** Each school's own figures are shown, and nearby schools in alphabetical order; there is no list of the "least popular" or "emptiest" schools anywhere, by analogy with rule 3. Areas may be ordered.
2. **Words, not verdicts.** "Named first by 41 families for 60 places", never "undersubscribed" or "unpopular". No cause is claimed for low or high demand, and no Ofsted grade is set beside demand as an explanation.
3. **Forecasts are the local authority's.** Always labelled so, with the date they were made; we make no forecast of our own, for a school or an area.
4. **Small numbers.** The files count applications and places, not pupils' characteristics, and the DfE does not suppress them. Proposed: for a school offering fewer than 10 places, show places, pupils on roll and places offered, but not the preference breakdown.
5. **Offer day, not final allocation.** Every admissions figure is labelled as at national offer day.
6. **Conversions.** Lines cross an academy conversion through GIAS predecessors, and say where they do.
7. **Colours.** Places and pupils in ink and slate; unfilled places and over capacity are not good or bad, so neither takes verdigris or rust; brass for structure only; no report-card colours.

## Decisions for Mark

1. **A new tool or part of an existing one?** Recommended: a new tool, the **Places Explorer** at `/places/`, built on the Attendance Explorer's code (shards, page function, tabs, chart bar, maps). Alternative: a "Places" tab on attendance school and area pages.
2. **The small-numbers rule** (rule 4 above): fewer than 10 places offered means no preference breakdown. About 1,390 primaries.
3. **No ranking of schools by demand** (rule 1): confirm.
4. **Timing.** Recommended: a preview in February and live before secondary national offer day, Monday 1 March 2027, with 2026/27 entry figures; the 2025/26 capacity figures (March 2027) and 2027/28 offers (June 2027) then arrive as updates.
5. **Appeals.** The DfE also publishes admission appeals by school each year. Add them in a second round, or leave them out?

## Phases, once agreed

0. Done: recon (`docs/places-data-note.md`).
1. Fetchers (`scripts/fetch_places.py`: capacity, forecasts, the school-level admissions supporting file, ids looked up each time) into `data/raw/places/`; build into `site/places/data/` from `build_data.py`, with standing tests that the school files sum to the published England totals.
2. School page and its Pages Function.
3. Area pages and maps.
4. England page, method, What's new, header link (each step's preview to Mark; live only on his Go).

Checks as for the Attendance Explorer: `check_attendance.sh`-style visitor checks at 375 and 1,300 px, layout shift, no console errors, and an independent recomputation of the figures from the raw files before anything goes live.

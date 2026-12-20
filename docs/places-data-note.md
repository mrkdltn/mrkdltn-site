# School places and admissions: data note (recon)

Checked 19 and 20 December 2026 against the files themselves, downloaded from Explore Education Statistics. Every figure below was computed from those files. Companion to `docs/places-explorer-plan.md`. Nothing here is built.

## Sources, as found

| What | Publication and file | Release | Found |
| --- | --- | --- | --- |
| Places and pupils on roll, by school | School capacity (publication `fa591a15-ae37-41b5-98f6-4ce06e5225f4`), "Capacity - school" (data set `d99443e1-…`) | 2024/25, published 19 March 2026; next March 2027 | 2009/10 to 2024/25, no 2019/20. 20,166 schools in 2024/25. 58 MB |
| Sixth form, special school and resourced provision capacity, by school | Same publication, three smaller school files | As above | Sixth form from 2017/18; special and resourced provision from 2022/23 |
| Local authority pupil forecasts | Same publication, "Local authority pupil forecasts" (`64501ba1-…`) | As above | Actuals 2024/25, forecasts to 2031/32, by national curriculum year, for 192,384 planning-area rows, local authorities, regions, England. 34 MB |
| Future place demand and planned changes | Same publication, two files | As above | Planning area and local authority, to 2031/32 and 2027/28 |
| Applications and offers, by school | Primary and secondary school applications and offers (publication `66c8e9db-8bf2-4b0b-b094-cfab25c20b05`), supporting file "School level secondary and primary applications and offers 2026" (`AppsandOffers_2026_SchoolLevel29062026.csv`) | 2026/27 entry, published 18 June 2026; next June 2027 | 2014/15 to 2026/27, reception and Year 7. 19,152 schools for 2026/27. 71 MB |
| Applications and offers, by area | Same publication, data set `8747703f-…` | As above | England, regions, local authorities, 2014/15 to 2026/27 |
| National pupil projections | National pupil projections (`aa545525-…`) | July 2026; next July 2027 | England only |

Download routes that work without a key: catalogue files at `https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/{id}/csv`. **The school-level admissions file is not a catalogue data set**: it is a supporting file of the release, at `https://content.explore-education-statistics.service.gov.uk/api/releases/{release version id}/files/{file id}`, found in the `supportingFiles` list on the release's `/explore` page. As with attendance, ids change with each release, so a fetcher must look them up every time (publication id → latest data-set files; release page → supporting files) and never hold one.

Licence: Open Government Licence v3.0, stated on the release pages.

## What the checks showed

**The admissions file reproduces the national figures.** Summing schools for 2026/27 entry gives 500,512 first-preference offers in primary and 493,003 in secondary, exactly the published England totals. This becomes a standing test in the build.

**The capacity file reproduces the published headline.** Unfilled primary places in 2024/25 sum to 685,013 (13.8% of 4,951,383 places); the release states "680,000 unfilled places in primary schools, which is the highest number of unfilled places since the data collection began in 2009/10". Secondary: 512,454 unfilled (12.5%), and 29,007 pupils over capacity.

**Falling rolls, in the files.**

- Primary: 3,749 of 16,747 primary schools (22%) had a quarter or more of their places unfilled in 2024/25; the median school had 9.0% unfilled.
- Reception 2026: local authorities' admission numbers total 673,785 places, against 541,547 applications.
- Local authority forecasts: primary pupils fall from 4,363,514 (2024/25 actual) to 4,151,754 in 2029/30, 4.9% fewer. Secondary rises to 3,648,339 in 2027/28, then falls to 3,565,519 by 2031/32.

**Demand at school level.** Times named as first preference against places offered, for 2026/27 entry: the median primary had 0.98 first preferences for each place it offered and the median secondary 0.95; 51.5% of primaries and 60.6% of secondaries had fewer first preferences than places offered. This is the measure most likely to be read as "popularity", which is why the plan treats it carefully.

**Measures at school level.**

- Capacity file: places (net capacity), pupils on roll (May census), unfilled places and pupils over capacity, both as counts and percentages; primary and secondary planning area codes; phase including middle and all-through.
- Admissions file: places offered on national offer day; offers by first, second and third preference; times named as any, first, second and third preference; applications and offers from another local authority; with the DfE's own free school meals percentage, admissions policy (selective or not), denomination, setting and constituency. Reception for primaries, Year 7 for secondaries; middle and all-through schools appear by their entry year.

**Markers.** `z` means not applicable (no planning area for the other phase; nine schools with no pupils on roll recorded, `x`). The admissions file has `x` in 28 free school meals cells and `z` in the number of preferences allowed, which varies by authority. Neither file suppresses small numbers: 1,393 primaries offered fewer than 10 reception places in 2026.

**Matching.** Both files carry the URN. Against GIAS (`data/raw/gias_slim.csv`), 18,814 of 19,152 admissions schools and 19,500 of 20,166 capacity schools are open under that URN today; the rest have closed or converted since.

**History breaks at academy conversion.** Of 20,166 schools in the 2024/25 capacity file, 9,453 have all 15 years under their present URN and 18,247 have five or more. Of 19,152 schools in the 2026/27 admissions file, 11,702 go back to 2014/15 under the same URN. Long lines need predecessor schools joined through GIAS, as the Attendance Explorer already does, and the page must say when a line crosses a conversion.

## What the files cannot say

- **Offers are on national offer day only.** Final allocations after waiting lists, late applications and appeals are not published by school. Appeals are published separately, by school, in the DfE's yearly admission appeals release; not yet checked.
- **Preferences are counted within coordinated schemes.** A family can name a school several times across neighbouring authorities' schemes only through their home authority, so cross-border demand is partly hidden; the file gives applications from another authority as a count.
- **No pupil characteristics of applicants.** Who applied, from where and with what priority is not published.
- **Forecasts are local authorities' own,** collected through the School Capacity survey, not the DfE's and not ours. They stop at planning areas; there is no forecast for a single school.
- **Capacity is net capacity at the May census,** a measure of the building, not a school's published admission number or its staffing.

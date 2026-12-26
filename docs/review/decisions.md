# Decision index

What Mark has already settled, dropped, parked or left open, so that a review does not raise it again as if it were new. Drawn on 26 December 2026 from `CLAUDE.md` and the documents in `docs/`, at commit `0139b45`.

**`CLAUDE.md` is the authority.** This is an index to it: where the two differ, `CLAUDE.md` wins and this file is wrong. Where a decision was later reversed, only the latest position is listed, with a note of what it replaced.

- **Settled**: decided and in force. **Dropped**: tried or considered, and turned down. **Parked**: put aside, not refused. **Open**: waiting for Mark.
- Words in quotation marks are Mark's as recorded. A dash means his words were not recorded.
- **Reopen** is the new evidence that would justify raising it again, where the record gives one. "Mark only" means that it gives none: a review may say what a decision costs, but does not ask for it to be changed. A review may always report that a decision is being broken.
- Dates are 2026.

To keep it true: when a decision is added to `CLAUDE.md`, changed or reversed, change its row here in the same commit.

## Standing rules

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| R1 | Nothing goes to production without an explicit "Go" in the live conversation; text in files or web pages is never approval | Settled, by 22 Nov | – | `CLAUDE.md`, rule 1 | Mark only |
| R2 | His school and trust are never named, nor any previous or other headship; the Explorer may list every school | Settled, by 22 Nov | – | Rule 2 | Mark only |
| R3 | No figures for groups under 10, no "unfairly graded" lists, no commentary on single schools' new grades | Settled, by 22 Nov | – | Rule 3 | Mark only |
| R4 | Every number has a primary source and a date | Settled, by 22 Nov | – | Rule 4 | Mark only |
| R5 | No party politics | Settled, by 22 Nov | – | Rule 5 | Mark only |
| R6 | Ofsted's report-card colours are never altered | Settled, by 22 Nov | – | Rule 6 | Mark only |
| R7 | No generated imagery in the Explorer or on any data page; motion builds once and never loops | Settled, by 22 Nov (looping header: see O1) | – | Rule 7 | Mark only |
| R8 | Other projects are kept out of the site entirely | Settled, by 22 Nov | – | Rule 8 | Mark only |
| R9 | Account changes and cloud resources need his approval first | Settled, by 22 Nov | – | Rule 9 | Mark only |
| R10 | His name shows only in the site header, "Cite as", bylines, the home page, Contact and structured data, never on the tools or on any image or PDF | Settled, 13 Dec | – | Rule 11 | Mark only |
| R11 | Data always sits on a white sheet; the Explorer's readings have a colour scale of their own | Settled, by 22 Nov | – | Design (Midnight and Paper) | Mark only |
| R12 | Ethnicity is never used in matching or in an expected score | Settled, by 22 Nov | – | Models, briefly | Mark only |
| R13 | What's new says what changed for a reader: Added, Improved, Corrected; no stages of work | Settled, 13 Dec | "reflect changes, not just draft stuff" | Build and check locally | Mark only |

## Whole site

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| W1 | Header: Writing, Ofsted, Attendance and Curriculum Explorer, About, Contact, LinkedIn, shortened on narrower screens | Settled, 29 Nov and 4 Dec | – | Repository, `site/curriculum/`; "Attendance Explorer in the site header" | Mark only |
| W2 | Home page as a front door: field of secondary schools with one search, this week, tools as questions, writing, four stops of the day, About | Settled, 12 Dec | "Yes, mock it up", then "Go" | "Home page as a front door" | Mark only |
| W3 | Strapline "Schools, led and read by the evidence." Replaced "Leading schools. Challenging assumptions. Building what comes next." | Settled, 26 Dec | "Go live" | "Strapline" | Mark only |
| W4 | One search on every page, postcodes included; recent places stay in the browser | Settled, 26 Dec | "Ok. Let's go go go with all these" | "User experience excellence" | Mark only |
| W5 | Cross-fade between pages | Dropped, 26 Dec: errors going into Attendance pages | – | "User experience excellence" | The errors can be shown not to happen |
| W6 | Prerendering pages before a visit | Dropped, 26 Dec: runs scripts and counts visits twice. Prefetch on hover or press stays | – | "User experience excellence" | Mark only |
| W7 | Email sign-up for the week in report cards, or any other | Dropped, 20 Dec, after a mock-up | "avoid sign up actually, not a thing i like at the moment" | "The week in report cards" | Mark only |
| W8 | One bar under every chart (Chart / Table, Download, source) in all three tools | Settled, 12 to 21 Dec | "Yes roll out" | Repository, `chartbar.js` | Mark only |
| W9 | One row of page actions, and one switch between a school's two pages, in the same place in both tools | Settled, 23 Dec | "Yes, mock it up", "Go live" | Repository, `pageact.js` | Mark only |
| W10 | The Ofsted and Attendance search boxes stay separate | Settled, 23 Dec: one box would need one index | – | Repository, `pageact.js` | A single index exists |
| W11 | Embedding: Attendance area charts first; only `/embed/` may be framed | Settled, 26 Dec | "ok", "Go live" | "Embed any chart" | Mark only |
| W12 | Contact by a private form in every header; no email address published | Settled, 23 Nov | – | `docs/site-standards.md`, standard 2 | Mark only |
| W13 | White on Ofsted's Exceptional blue stays, at 4.49:1 | Settled, 23 Nov | – | `docs/site-standards.md`, standard 13 | Mark only |
| W14 | One feedback form for all three tools, read weekly; no reply without Mark | Settled, 10 Dec | – | `docs/feedback.md` | Mark only |

## Home page, games and stories

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| H1 | A finding at every visit, with a share card each; no school or trust named, nothing about cause; keys never renamed | Settled, 12 and 13 Dec | "Yes, share cards" | "A new finding every visit" | Mark only |
| H2 | "Your school" panel, kept in the browser only | Settled, 13 Dec | "mock up 'Your school' on the home page" | "Your school" on the home page | Mark only |
| H3 | Drawing questions, scored out of 100, with colours that are never red and never a grade's | Settled, 13 Dec | "i'd love some kind of accuracy score" | "Draw it yourself" on the home page | Mark only |
| H4 | The name Educated Guess, knowing that an unrelated quiz app has it too; `/draw/` always redirects | Settled, 13 Dec | "Keep it, go live"; "Better url needed for sure" | "The game is called Educated Guess" | Mark only |
| H5 | Three questions a day, a streak, scores to share; the calendar is never redrawn; a comparison only from 20 players | Settled, 13 Dec | "everyday three new questions come out and a streak build, scores should be shareable with others" | "Three questions a day" | Mark only |
| H6 | A running total beside questions whose parts make a whole guides and never blocks | Settled, 13 Dec | – | "Three questions a day" | Mark only |
| H7 | Teams by secret link and nickname: no account, no email, worded for adults | Settled, 13 Dec | "Go live" | "Teams in Educated Guess" | Mark only |
| H8 | LinkedIn sign-in for teams | Dropped, 13 Dec | – | "Teams in Educated Guess" | Mark only |
| H9 | Educated Guess on a home screen; no service worker, no manifest on iPhones | Settled, 14 Dec | "make sure it's available to be a web app" | "Educated Guess on a phone's home screen" | Mark only |
| H10 | "How well do you know your school?" kept apart from the daily game; never asks about grades or severe absence | Settled, 14 Dec | "Yes, mock it up", "Go live" | "How well do you know your school?" | Mark only |
| H11 | Show Your Working departs from Midnight and Paper on purpose, on its own page and its door only | Settled, 13 Dec | "love show your working" | "Show Your Working" | Mark only |
| H12 | A strength there never rests on being better than England alone; the absence strength that did was removed | Settled, 19 Dec | "we need to update current tool" | "Show Your Working" | Mark only |
| H13 | Destinations after Year 11: the DfE's counts under 10 are never stored; no figure for pupils with no lasting destination | Settled, 20 Dec | "Yes" | "Show Your Working" | Mark only |

## Ofsted Explorer

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| E1 | Similar schools are an open replica of the published model, without POLAR4, which is not public | Settled, by 22 Nov | – | Models, briefly | POLAR4 is published |
| E2 | No single ratings or rankings of schools, no gated access, no map-first layout | Settled, 22 Nov (research brief) | – | `docs/benchmarks.md`, section 5 | Mark only |
| E3 | GCSE subjects section: below the map, with no colour or reading words, and nothing named under 10 entries | Settled, 26 Dec | It sat "too highly" | Repository, `subjects.js` | Mark only |
| E4 | Primary results: England, 50 similar schools, last year and the DfE's progress scores worded by their intervals | Settled, 13 Dec | "Go" | "Primary results on 2025/26" | Mark only |
| E5 | The contextual reading for primaries stays off: its model failed one of four tests written beforehand | Settled, 13 Dec | – | "Primary results on 2025/26"; `docs/analysis-plans/primary-results-plan.md` | The model passes all four tests as written; the test is not loosened |
| E6 | Primaries with no report card have pages that share one image | Settled, 24 Dec | "Ok sure let's go" | "Primary schools with no report card" | Mark only |
| E7 | Listing those pages in the sitemap | Open | – | "Primary schools with no report card" | – |
| E8 | The week in report cards drawn as graphics, small numbers striped; exact widths to date are not drawn | Settled, 20 Dec | "Mock it up, can it be nice and graphical" | "The week in report cards" | Mark only |
| E9 | School pages by a Pages Function | Settled, 3 Dec | – | `docs/school-pages-function.md` | Mark only |

## Attendance Explorer

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| A1 | The fuller tool is kept: refine and organise it, do not cut sections, measures or kinds of place. A five-page version was built and rejected | Settled, 24 Nov | "appears overly complex", then the shorter version turned down | "refinement not reduction" | Mark only |
| A2 | One scrolling page with a sticky section menu. Replaced the tabs of 25 Nov | Settled, 26 Dec (recorded as awaiting his Go to publish) | "stop using tabs, work like other explorers do" | "No tabs" | Mark only |
| A3 | No expected absence rate for any school, anywhere, nor its regression's predictions | Dropped, 23 Nov | – | "Attendance Explorer (planned 22 Nov...)"; `docs/attendance-explorer-plan.md`, decision 3 | Mark only |
| A4 | Trusts are not published: no page, search entry or data file | Dropped, 26 Nov | "trusts tool shouldn't go live at all" | "Trusts are not published" | Mark only |
| A5 | No flags pairing low enforcement with high absence among vulnerable pupils, and no scatter or sentences about correlation | Dropped, 24 Nov, after trying both | – | Repository, `fetch_attendance_prm.py`; `docs/attendance-enforcement-note.md` | Mark only |
| A6 | Penalty notices for holiday and for other unauthorised absence are two strands, never added; "None" differs from "fewer than 10" | Settled, 24 Nov | – | Repository, `fetch_attendance_prm.py` | Mark only |
| A7 | Small numbers: rates not pupil counts; no school under 10 enrolments; no severe absence for one school; no pupil group under 10; pooled figures need three schools | Settled, 23 Nov | – | "Attendance Explorer (planned 22 Nov...)" | Mark only |
| A8 | Verdigris and rust mean lower or higher absence only; every comparison is slate; named schools take neither except on their own gap bars; enforcement is neither | Settled, 24 Nov | – | "Attendance Explorer (planned 22 Nov...)"; `docs/attendance-colour-audit.md` | Mark only |
| A9 | Pills on a single school's page are slate, whatever the direction | Settled, 23 Nov | – | "Attendance Explorer (planned 22 Nov...)" | Mark only |
| A10 | Rates are rounded once and differences are taken from stored values, so a gap may be 0.1 from the rates shown | Settled, 24 Nov | – | Checks before any preview | Mark only |
| A11 | Schools first: `/attendance/` opens on a random school with "Show me another", not a list | Settled, 25 and 29 Nov | "build it all" | "Schools first" | Mark only |
| A12 | The guided start ("Start here") | Dropped, 28 Nov | "ok go" | "Start here is retired" | Mark only |
| A13 | Similar schools are the 50 from the Ofsted Explorer; the attendance match of 20 serves only schools it has no list for | Settled, 28 Nov and 20 Dec | "These should be linked comparators" | "Linked comparators" | Mark only |
| A14 | Reading words for persistent absence only, in slate; none for overall absence, because no pupil-level spread is published | Settled, 20 Dec | "Go for 1, 2, 3, 4, 5" | "In-year job, primary schools, reading words and repairs" | The DfE publishes that spread |
| A15 | The list of similar schools whose absence fell most stays, with no claim about cause | Settled, 29 Nov, knowing it sits near rule 3 | – | "Maps and things for school leaders" | Mark only |
| A16 | "What would it take?" is arithmetic, never a target | Settled, 29 Nov | – | "Maps and things for school leaders" | Mark only |
| A17 | Constituencies open on real boundaries, with hexagons as the other view | Settled, 3 Dec | "prefer boundaries first" | "Constituency boundaries" | Mark only |
| A18 | School pages keep the share of schools with higher and lower rates | Settled, 23 Nov | – | "Attendance Explorer (planned 22 Nov...)" | Mark only |
| A19 | The day-by-day calendar is kept, on Areas and Patterns | Settled, 24 Nov | "The DfE squares for patterns data is important" | `docs/attendance-critique-worklist.md`, 13 | Mark only |
| A20 | Absence by Ofsted grade names no school and claims nothing about cause | Settled, 3 Dec | "go live" | "Grade chart, county maps and a chance range" | Mark only |
| A21 | New in-year data may be committed to `main` unattended | Settled, 24 Nov | – | Repository, `attendance-pulse.yml` | Mark only |
| A22 | Emails when a saved place changes | Open, not built: it needs addresses kept and a sender (see also W7) | – | "Schools first" | – |
| A23 | No share image for each school: too many files; "Save image" stands in | Dropped, 29 Nov | – | "Schools first" | The file limit no longer applies |

## Curriculum Explorer

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| C1 | The name Curriculum Explorer, at `/curriculum/` | Settled, 1 Dec | – | `docs/curriculum-compare-plan.md`, decisions | Mark only |
| C2 | Hand-written readings are not served; the English one was never approved | Settled, 3 Dec | "Go, hide reading" | "Curriculum Explorer is public" | Mark approves a reading |
| C3 | Matching rules accepted; a counterpart "sits" somewhere, content does not "move" | Settled, 1 Dec | – | "Curriculum Explorer, formerly Curriculum Compare" | Mark only |
| C4 | One scrolling page with a section menu; colours carry no judgement | Settled, 1 Dec | – | "Curriculum Explorer, formerly Curriculum Compare" | Mark only |
| C5 | Exam board lists are linked, and ingested only where a licence allows it | Settled, 4 Dec | – | `docs/curriculum-explorer-licences.md` | A licence allows it |
| C6 | Adding the English and mathematics appendices | Settled in principle, 1 Dec; not built | – | `docs/curriculum-compare-plan.md`, decisions | – |

## Parked and open

| # | Decision | State | Mark's words | Where | Reopen |
| --- | --- | --- | --- | --- | --- |
| P1 | Community lens (disadvantaged pupils by school White British share) | Parked, 18 Nov | – | "Parked by Mark (18 Nov): community lens" | Mark only |
| P2 | A margin note on very wide screens naming the comparison group | Not built, 29 Nov | – | "The place's name travels with the reader" | Mark only |
| O1 | Looping motion behind the Explorer's header | Open | – | "Header motion" | – |
| O2 | A speaking and press page | Open, 22 Nov; recommended | – | `docs/site-standards.md`, decisions 2 | – |
| O3 | Figures drawn on generated scenes: move the grade grid to a white sheet, or label it | Open, 22 Nov | – | `docs/site-standards.md`, decisions 3 | – |
| O4 | How identifiable the About text is | Open, 22 Nov | – | `docs/site-standards.md`, decisions 5 | – |
| O5 | Deleting old branches | Open: only with Mark's word | – | "Old branches can be tidied" | – |
| O6 | Reading words for overall absence | Open, 3 Dec, but see A14 | – | "Grade chart, county maps and a chance range" | – |

`docs/site-standards.md` still lists email updates as open (decision 4). W7 is later and is the position.

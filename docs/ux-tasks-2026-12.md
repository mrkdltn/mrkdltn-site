# Twelve tasks on a slow phone (26 December 2026)

Mark asked for "user experience excellence" (26 Dec). Before changing anything, twelve things people come to the site to do were
timed on mrkdltn.com as a visitor on a slowed phone: 390 × 844, processor four times slower, slow 4G (150 ms, 1.6 Mb/s), starting
from the home page. Script: `scripts/ux_tasks.cjs` (`node scripts/ux_tasks.cjs https://mrkdltn.com out.json`; needs Playwright).
"Screens" is how far down the page the answer sits, in phone screens of 844 px.

## Before

| Task | Result | Seconds | Taps | Screens to the answer |
| --- | --- | --- | --- | --- |
| T1 What grades did Ofsted give my school? | Done | 6.8 | 2 | **3.7** (report card is the fourth section) |
| T2 Is my school's absence high for schools like it? | Done | 6.6 | 2 | 2.1 |
| T3 Is absence in my local authority getting better? | Done | 6.9 | 2 | 0.4 |
| T4 Get that chart as a picture for governors | Done | 4.0 | 1 | 2.8 |
| T5 What report cards came out this week? | Done | 2.7 | 1 | 0.3 |
| T6 Compare my school with another nearby | Done | 3.7 | 1 | **8.2** (Compare is near the foot) |
| T7 What changes for history in the draft curriculum? | Done | 5.4 | 2 | 0.4 |
| T8 Play today's Educated Guess | **No way in** | – | – | the home page has no link to the game; it is played 4 screens down |
| T9 Absence in my constituency, from my postcode | **Fails** | – | – | a postcode finds the schools in its sector, but no constituency, local authority or ward |
| T10 From my school's report card to its attendance | Done | 3.8 | 1 | 0 |
| T11 Where do these figures come from? | Done | 2.4 | 0 | 5.4 (fine: the method sits at the foot) |
| T12 Tell the site what to improve | Done | 2.4 | 0 | 11.1 (fine: at the foot) |

Speed is not the problem. Largest contentful paint was 0.8 to 2.3 s on this slow profile, layout shift 0 to 0.09 (good is under 0.1),
no console errors, no sideways scroll. The time goes on finding things:

1. **Pages are very long on a phone.** Ofsted school page 22 screens (18,200 px); Curriculum front page 56 screens (47,300 px), most of it
   three lists of statements; Attendance school page 15 screens.
2. **The answer people came for is often low down.** The report card grades (T1), Compare (T6).
3. **Search works differently in each place.** A postcode finds nearby schools but not the areas they are in; each tool has its own
   box, and no page but the home page offers the whole site's search.
4. **Educated Guess has no way in** from the home page's first screens or the header, though it is a daily game.
5. **Small tap targets.** 6 to 20 controls under 32 px tall on the pages reached (outside running text).
6. **The Ofsted Explorer's chart bar** already looks and works as the shared one does (Chart / Table, Download, source); the difference is in
   the code, not for the reader.

## What changed (branch `ux-excellence`, preview only)

1. **One search on every page.** A magnifier at the end of the site header (`site/assets/sitefind.js`, styles at the end of `site.css`),
   `/` to open it, and `/find/` for browsers without scripts. Schools, areas, draft curriculum subjects, the main pages and the writing.
   A postcode now finds the areas the nearby schools are in (`pcsec.json`, written by `schools()` in `build_attendance.py`: each postcode
   sector's local authority, constituencies and wards, by the schools in it), in the header search and the home search alike. The last six
   places opened are kept in this browser only (`md-recent`), with "Forget these".
2. **The report card straight after the verdict on a phone** (`explorer.css`, `.oe-rch`): from 3.7 screens down to 1.3. The table of
   50 similar schools already folded to 10 rows on phones and the national picture already sat in a closed fold, so they are unchanged.
3. **Compare at the top** of an Attendance school page (`sx-cmp-go` in `chrome.js`), beside Save and Show me another.
4. **Today's Educated Guess** in the "Try" row under the home search (`TRY` in `build_home.py`).
5. **Curriculum lists** show 20 statements at a time on a phone, 80 on a wide screen (`LIM` in `curriculum.js`).
6. **Pages that feel instant**: a `Speculation-Rules` header (`/speculation.json`) has supporting browsers fetch a page on hover or press,
   never all links at once. A cross-fade between pages was tried and dropped (it threw errors on the way into Attendance pages).
7. **Clearer words when there is nothing to show**: the 404 page offers the search, filled from the words of the address; the Attendance
   pages say why a school or place may be missing and no longer mention trusts.

## After (the preview, same profile, 26 December 2026)

| Task | Before | After |
| --- | --- | --- |
| T1 Report card grades | 3.7 screens down | **1.3 screens** (measured at 375 px); time is the network's: 11.7 s on the live site and the preview alike that evening |
| T6 Compare with another school | scroll 8.2 screens to find it | **one tap** on Compare at the top, no layout shift (0.07) |
| T8 Play today's Educated Guess | no way in | **0.5 screens**, 1 tap, 2.2 s |
| T9 Constituency from a postcode | fails | **done**, 4.8 s: Southend West and Leigh, Southend-on-Sea and three wards for SS9 3NA |
| Curriculum front page on a phone | 56 screens | **39 screens** (20 statements at a time instead of 80; the rest is the method and the other cards) |
| Every other task | | unchanged in taps; no console errors on any task |

Not done here: larger tap targets across the tools (6 to 20 small controls a page) need a pass of their own, tool by tool, because many are
chart controls whose size is set with the chart.

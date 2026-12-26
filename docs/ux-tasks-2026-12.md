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
| T9 Absence in my constituency, from my postcode | **Fails** | – | – | the home search does not take postcodes (the Attendance search does) |
| T10 From my school's report card to its attendance | Done | 3.8 | 1 | 0 |
| T11 Where do these figures come from? | Done | 2.4 | 0 | 5.4 (fine: the method sits at the foot) |
| T12 Tell the site what to improve | Done | 2.4 | 0 | 11.1 (fine: at the foot) |

Speed is not the problem. Largest contentful paint was 0.8 to 2.3 s on this slow profile, layout shift 0 to 0.09 (good is under 0.1),
no console errors, no sideways scroll. The time goes on finding things:

1. **Pages are very long on a phone.** Ofsted school page 22 screens (18,200 px); Curriculum front page 56 screens (47,300 px), most of it
   three lists of statements; Attendance school page 15 screens.
2. **The answer people came for is often low down.** The report card grades (T1), Compare (T6).
3. **Search works differently in each place.** The home search takes schools, areas and subjects but not postcodes; each tool has its own
   box, and no page but the home page offers the whole site's search.
4. **Educated Guess has no way in** from the home page's first screens or the header, though it is a daily game.
5. **Small tap targets.** 6 to 20 controls under 32 px tall on the pages reached (outside running text).
6. **The Ofsted Explorer's chart bar** already looks and works as the shared one does (Chart / Table, Download, source); the difference is in
   the code, not for the reader.

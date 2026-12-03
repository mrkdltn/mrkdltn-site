# Ofsted Explorer school pages: served by a Pages Function

Since December 2026 (Mark's decision of 3 December), `/explorer/school/<URN>/` and its share image
`/explorer/school/<URN>/card.png` are served by one Pages Function instead of a file each. The addresses
did not change. The reason is Cloudflare Pages' limit of 20,000 files a site on the free plan: a page and an
image per school was 13,776 files of 15,352 in the deploy, and adding about 16,000 primary schools' results
would have taken it well over.

## How it works

The build (`scripts/build_pages.py`, called from `build_data.py`) writes three things:

| File | What |
| --- | --- |
| `site/explorer/school/index.html` | The one template: the Explorer page with the Verbatim teaser taken out and `<meta name="robots" content="noindex">` before the canonical. Served bare at `/explorer/school/`, it is the Explorer under noindex, so it is never listed. |
| `site/explorer/data/pages/<k>.json` | One record per school, keyed by URN, in shard `k = URN mod 256` (`SHARDS`). |
| `site/explorer/data/pages/<k>.png.bin` | The share images of shard `k`'s schools, end to end. |

A record has short keys because the Function reads a shard on every page view:

| Key | What | From |
| --- | --- | --- |
| `n` | School name (title, `og:title`, the heading) | the results or report-card row |
| `d` | Description (`description`, `og:description`) | `describe()` in `build_pages.py` |
| `a` | Share image alt text | `entry()` in `build_pages.py` |
| `c` | Classes on `<html>` (`oe-prd`, `oe-pre`, `oe-rconly`, `oe-nonsec`) | `prerender.parts()` |
| `m` | The details line under the name, as HTML | `prerender.meta()` |
| `v` | The first finding (the `oe-verdict` block), as HTML, if the page draws one | `prerender.verdict()` |
| `x` | 1: Compare links to `/explorer/compare/#u=<URN>`; 0: Compare hidden | `prerender.parts()` |
| `p`, `t`, `l` | Postcode, town, local authority (structured data) | the row |
| `i` | `[offset, length, hash]` of the school's PNG in `<k>.png.bin` | drawn by `card()` |

`functions/explorer/school/[urn]/[[rest]].js` handles both addresses:

- `/explorer/school/<URN>/`: reads the shard, fetches the template from the site's own files (`env.ASSETS`,
  no bindings) and fills it with `HTMLRewriter` as a stream: title, description, canonical, every `og:` tag,
  `<meta name="oe-urn">` (which `dash.js` reads to open the school), the name, details line, first finding,
  the Compare link and the `<html>` classes, a `WebPage` JSON-LD block whose `about` is the `School`, and
  the noindex taken out. Crawlers get all of it without running JavaScript.
- `/explorer/school/<URN>/card.png`: cuts the school's PNG out of its shard's `.png.bin` with a `Range`
  request (falling back to slicing the whole file), with an `ETag` from the image's hash, so a browser
  revalidates with a 304.
- `/explorer/school/<URN>` without the slash gets a 308 to the slash, as a static page did.
- A URN the Explorer does not hold, or any other path under a URN, gets the site's own 404 page with a
  404 status, as before. `HEAD` is answered as `GET` without a body.
- On a `*.mrkdltn-site.pages.dev` preview, `og:image` names the preview's own image (as `site_meta.py` does
  for other pages), so a share debugger can fetch it; the canonical stays on mrkdltn.com.

The output was checked against the old static pages: for all 6,888 schools, every element, attribute and
text of the served page matched the old file (JSON-LD aside, which is new), and every share image was
byte-for-byte the same PNG.

`site_meta.py` lists every school in the sitemap from the shards (`build_pages.school_urns()`), dated by
the latest change to the data, the template, the build scripts or the Function. `check_meta.py` checks
every record (a name, a description of eight words or more, image alt) and every image (a whole PNG,
1200 x 630, under 5 MB, at the place its record names), that `SHARDS` agrees between the build and the
Function, and that the template is noindex.

## Files and sizes (build of 3 December 2026)

| | Before | After |
| --- | --- | --- |
| Files in the deploy | 15,352 | 2,089 (plus 4 Functions) |
| of which school pages and images | 13,776 | 513 (template, 256 shards, 256 image files) |
| Largest file | | 839 KB (an image file; the limit is 25 MiB) |

The count no longer grows with the number of schools. At about 23,000 schools (today's 6,888 plus about
16,000 primaries) each shard would hold about 90 schools: about 120 KB of records and about 2 MB of images.
If shards grow past about 250 KB of records, raise `SHARDS` (512 or 1,024) in both `build_pages.py` and the
Function; `check_meta.py` fails if the two differ.

## Costs and limits

Every school page view and every share-image fetch now runs the Function, and Function requests count
against Workers' quota: 100,000 a day on the free plan (static files are free and unlimited). The
Attendance Explorer's school and area pages share that quota. If it were exhausted, Pages "fails open" by
default and serves static files only, so school pages would show the 404 page until midnight UTC. Check
**Workers & Pages > mrkdltn-site > Functions Metrics** after launch. Each request uses well under the free
plan's 10 ms of CPU: it parses one shard and streams the template.

## Adding a new phase (primary schools' results)

1. Give `build_pages.main(rows, rc_rows)` the new rows. Each needs at least `urn`, `name`, `la`, `phase`.
   Schools only in `rc_rows` are already served as report-card-only pages (`rc_only`).
2. Words: extend `describe()` for the new phase, and in `prerender.py` extend `meta()` and `verdict()` (and
   `parts()` for the classes) exactly as `app.js` and `extra.js` word them, because the page keeps the
   pre-rendered text only when the browser's own result matches it. `prerender.Rows.school()` decides
   which row a URN uses (today: the KS4 row, else the report-card row); a primary results file in the built
   data needs to be read there too.
3. Image: `card()` draws the report card on the left and Attainment 8 on the right, or phase and deprivation
   fifth for report-card-only schools. A KS2 school needs its own right-hand column (published measures
   only, no verdict). Every school with a record gets an image; there is no per-school file to budget for.
4. Nothing changes in the Function unless a new slot is filled. If the template's slots change, update
   `SLOTS` in `build_pages.py`, `prerender.fill()` and the Function together: the build stops if a slot is
   missing.
5. Check: `python3 scripts/build_data.py` (the metadata check covers every record and image), then serve
   the site with Functions (`npx wrangler@4 pages dev site --port 8788`; `python3 -m http.server` cannot run
   the Function, so school pages 404 there) and open a school of the new phase.

## Local checks

`python3 -m http.server 8765 -d site` still serves `/explorer/` and every other page, but not school pages.
For those, run `npx wrangler@4 pages dev site --port 8788 --ip 127.0.0.1` from the repository root after a
build. Local runs with `OE_PAGES_ONLY` or `OE_PAGES_SAMPLE` (the daily Action) write shards for those schools
only, and the sitemap lists only those.

## Share images: the choice made, and the others

Implemented: **the images packed into one file per shard and served by the Function.** No new Cloudflare
resource, every school keeps its own image (report card or not, and every primary to come), and the file
count stays at 256 whatever the number of schools. Cost: share-image fetches count as Function requests (only
crawlers fetch them when a link is shared, so few).

Considered:

- **(a) Static PNGs only for schools with a report card, one generic card for the rest.** Simple, but report
  cards are added every day; within the inspection cycle almost every school has one, and 20,000+ PNG files
  would pass the limit again. It would also have taken own images away from secondary schools with results
  but no report card.
- **(b) Drawing the image when it is asked for, in the Function.** Workers have no canvas. It needs Satori and
  resvg compiled to WebAssembly (about 2 to 3 MB added to the Function) and the fonts loaded on each cold start;
  drawing a 1200 x 630 PNG takes tens to hundreds of milliseconds of CPU, far over the free plan's 10 ms, so it
  needs Workers Paid ($5 a month) and the Cache API to avoid redrawing. LinkedIn takes PNG or JPEG, so SVG
  alone will not do. It would also mean keeping a JavaScript copy of the image design beside the Python one.
- **(c) Images in R2.** Clean and scalable (R2's free tier covers 10 GB and a million reads a month), but it is
  a new resource and a binding, which are Mark's to approve, and the build would need an R2 token to upload.
- **(d) Workers Paid or a paid Pages plan, with the 100,000-file limit** (`PAGES_WRANGLER_MAJOR_VERSION=4`).
  Would allow static files per school again, but costs money and only postpones the limit.
